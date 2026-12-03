import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { extractTextFromImage, parseDataUri, sign, textFromCloudinary, InputError } from '../src/ocr.js';

const PNG = `data:image/png;base64,${Buffer.from('fake-image-bytes').toString('base64')}`;
const env = { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's3cret' };

function fakeCloudinary({ uploadBody, uploadOk = true, destroyOk = true }) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, form: init.body });
    if (url.endsWith('/image/upload')) {
      return { ok: uploadOk, status: uploadOk ? 200 : 500, json: async () => uploadBody };
    }
    return { ok: destroyOk, status: destroyOk ? 200 : 500, json: async () => ({ result: 'ok' }) };
  };
  return { fetch, calls };
}

test('parseDataUri accepts png/jpeg/webp and rejects others', () => {
  assert.equal(parseDataUri(PNG).mime, 'image/png');
  assert.throws(() => parseDataUri('data:text/html;base64,AAAA'), InputError);
  assert.throws(() => parseDataUri('not a data uri'), InputError);
  assert.throws(() => parseDataUri(undefined), InputError);
});

test('parseDataUri rejects images over 5 MB with 413', () => {
  const big = `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64')}`;
  assert.throws(() => parseDataUri(big), (e) => e.status === 413);
});

test('sign matches the Cloudinary algorithm (sorted params, sha1 of string + secret)', () => {
  const expected = createHash('sha1').update('timestamp=123&type=private' + 'abc').digest('hex');
  assert.equal(sign({ type: 'private', timestamp: 123 }, 'abc'), expected);
  assert.equal(sign({ timestamp: 123, type: 'private', ocr: '' }, 'abc'), expected, 'empty values are skipped');
});

test('no Cloudinary config: local OCR only, no network', async () => {
  let fetched = false;
  const text = await extractTextFromImage(PNG, {}, {
    fetch: async () => {
      fetched = true;
    },
    localOcr: async () => 'local text',
  });
  assert.equal(text, 'local text');
  assert.equal(fetched, false);
});

test('Cloudinary OCR add-on text is used and the asset is deleted', async () => {
  const { fetch, calls } = fakeCloudinary({
    uploadBody: { public_id: 'abc123', info: { ocr: { adv_ocr: { status: 'complete', data: [{ fullTextAnnotation: { text: 'cloud text' } }] } } } },
  });
  const text = await extractTextFromImage(PNG, { ...env, CLOUDINARY_OCR: 'adv_ocr' }, {
    fetch,
    localOcr: async () => assert.fail('local OCR should not run'),
  });
  assert.equal(text, 'cloud text');
  assert.equal(calls.length, 2);
  assert.ok(calls[1].url.endsWith('/image/destroy'));
  assert.equal(calls[1].form.get('public_id'), 'abc123');
  assert.equal(calls[0].form.get('ocr'), 'adv_ocr');
  assert.ok(calls[0].form.get('signature'));
  assert.equal(calls[0].form.get('api_secret'), null, 'secret is never sent');
});

test('without add-on text: falls back to local OCR and still deletes the asset', async () => {
  const { fetch, calls } = fakeCloudinary({ uploadBody: { public_id: 'zzz' } });
  const text = await extractTextFromImage(PNG, env, { fetch, localOcr: async () => 'tess text' });
  assert.equal(text, 'tess text');
  assert.ok(calls.some((c) => c.url.endsWith('/image/destroy')));
  assert.equal(calls[0].form.get('ocr'), null);
});

test('asset is deleted even when local OCR throws', async () => {
  const { fetch, calls } = fakeCloudinary({ uploadBody: { public_id: 'zzz' } });
  await assert.rejects(
    extractTextFromImage(PNG, env, {
      fetch,
      localOcr: async () => {
        throw new Error('ocr broke');
      },
    }),
    /ocr broke/,
  );
  assert.ok(calls.some((c) => c.url.endsWith('/image/destroy')));
});

test('Cloudinary upload failure falls back to local OCR', async () => {
  const { fetch, calls } = fakeCloudinary({ uploadBody: {}, uploadOk: false });
  const text = await extractTextFromImage(PNG, env, { fetch, localOcr: async () => 'fallback' });
  assert.equal(text, 'fallback');
  assert.equal(calls.length, 1, 'nothing to delete when upload failed');
});

test('a failing delete does not break the result', async () => {
  const { fetch } = fakeCloudinary({ uploadBody: { public_id: 'q' }, destroyOk: false });
  const text = await extractTextFromImage(PNG, env, { fetch, localOcr: async () => 'ok' });
  assert.equal(text, 'ok');
});

test('textFromCloudinary ignores incomplete or missing OCR', () => {
  assert.equal(textFromCloudinary({}), '');
  assert.equal(textFromCloudinary({ info: { ocr: { adv_ocr: { status: 'pending' } } } }), '');
});
