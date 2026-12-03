import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { InputError } from '../src/ocr.js';

function start(deps) {
  return new Promise((resolve) => {
    const server = createApp(deps).listen(0, () => resolve(server));
  });
}
const post = (server, body, raw = false) =>
  fetch(`http://127.0.0.1:${server.address().port}/api/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ? body : JSON.stringify(body),
  });

const fakeRun = async ({ text, lang }) => ({
  verdict: 'UNSURE',
  reasons: ['a', 'b'],
  next_step: 'c',
  language_text: lang === 'en' ? null : { verdict: 'x', reasons: ['a', 'b'], next_step: 'c' },
  meta: { source: 'rules', rules: [], echo: text.length },
});

let server;
before(async () => {
  server = await start({
    runCheck: fakeRun,
    extractText: async (img) => {
      if (img === 'data:image/png;base64,EMPTY') return '   ';
      if (img === 'data:image/png;base64,BAD') throw new InputError('Please upload a PNG, JPG or WebP picture.');
      return 'text from picture';
    },
    env: { RATE_LIMIT_MAX: '1000' },
  });
});
after(() => server.close());

test('POST /api/check with text returns a result', async () => {
  const res = await post(server, { text: 'hello there', language: 'af' });
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.verdict, 'UNSURE');
  assert.ok(j.language_text);
});

test('unknown language falls back to English', async () => {
  const j = await (await post(server, { text: 'hello', language: 'zz' })).json();
  assert.equal(j.language_text, null);
});

test('empty request gives 400 with a plain message', async () => {
  const res = await post(server, { text: '   ' });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /paste a message or upload/i);
});

test('text over 4000 characters gives 400', async () => {
  const res = await post(server, { text: 'a'.repeat(4001) });
  assert.equal(res.status, 400);
});

test('image path: OCR text is used', async () => {
  const j = await (await post(server, { image: 'data:image/png;base64,AAAA' })).json();
  assert.equal(j.meta.echo, 'text from picture'.length);
});

test('image with no readable text gives 422', async () => {
  const res = await post(server, { image: 'data:image/png;base64,EMPTY' });
  assert.equal(res.status, 422);
});

test('bad image type gives 400', async () => {
  const res = await post(server, { image: 'data:image/png;base64,BAD' });
  assert.equal(res.status, 400);
});

test('malformed JSON gives 400', async () => {
  const res = await post(server, '{nope', true);
  assert.equal(res.status, 400);
});

test('body over 7 MB gives 413', async () => {
  const res = await post(server, { image: 'data:image/png;base64,' + 'A'.repeat(7.5 * 1024 * 1024) });
  assert.equal(res.status, 413);
});

test('health check and security headers', async () => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/healthz`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('rate limit returns 429 after the limit', async () => {
  const limited = await start({ runCheck: fakeRun, env: { RATE_LIMIT_MAX: '3' } });
  try {
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await post(limited, { text: 'hi' })).status);
    assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  } finally {
    limited.close();
  }
});

test('unexpected errors return 500 without leaking details', async () => {
  const bad = await start({
    runCheck: async () => {
      throw new Error('secret internal detail with message text');
    },
    env: { RATE_LIMIT_MAX: '100' },
  });
  try {
    const res = await post(bad, { text: 'hello' });
    assert.equal(res.status, 500);
    assert.ok(!JSON.stringify(await res.json()).includes('secret internal'));
  } finally {
    bad.close();
  }
});
