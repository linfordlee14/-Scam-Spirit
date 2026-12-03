import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { extractUrls, extractPhones } from '../src/links.js';

const alnum = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
const label = fc
  .array(fc.constantFrom(...alnum), { minLength: 2, maxLength: 10 })
  .map((a) => a.join(''));
const tld = fc.constantFrom('com', 'co.za', 'org.za', 'net', 'xyz', 'top', 'info');
const segment = fc.array(fc.constantFrom(...alnum), { minLength: 1, maxLength: 8 }).map((a) => a.join(''));
const path = fc.array(segment, { maxLength: 3 }).map((s) => (s.length ? `/${s.join('/')}` : ''));
const trailing = fc.constantFrom('', '.', ',', '!', '?', ')', ';');
const prefix = fc.constantFrom('https://', 'http://', 'www.');

const urlArb = fc
  .tuple(prefix, label, tld, path)
  .map(([p, l, t, pa]) => `${p}${l}.${t}${pa}`);

test('property: extractUrls and extractPhones never throw and return arrays', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 300 }), (s) => {
      assert.ok(Array.isArray(extractUrls(s)));
      assert.ok(Array.isArray(extractPhones(s)));
    }),
    { numRuns: 500 },
  );
  fc.assert(
    fc.property(fc.string({ unit: 'binary', maxLength: 200 }), (s) => {
      extractUrls(s);
      extractPhones(s);
    }),
    { numRuns: 300 },
  );
});

test('property: a generated URL inside noisy text is extracted without trailing punctuation', () => {
  fc.assert(
    fc.property(urlArb, trailing, fc.constantFrom('Click', 'Visit', 'Go to'), (url, tail, lead) => {
      const found = extractUrls(`${lead} ${url}${tail} now`);
      assert.ok(found.includes(url), `expected ${url} in ${JSON.stringify(found)}`);
    }),
    { numRuns: 500 },
  );
});

test('property: bare domains with a path are extracted', () => {
  fc.assert(
    fc.property(label, tld, path, (l, t, p) => {
      const url = `${l}.${t}${p}`;
      assert.ok(extractUrls(`open ${url} please`).includes(url));
    }),
    { numRuns: 300 },
  );
});

test('property: extracted URLs are unique and appear in the text', () => {
  fc.assert(
    fc.property(fc.array(urlArb, { maxLength: 5 }), (urls) => {
      const text = urls.join(' and ');
      const found = extractUrls(text);
      assert.equal(new Set(found.map((u) => u.toLowerCase())).size, found.length);
      for (const u of found) assert.ok(text.toLowerCase().includes(u.toLowerCase()));
    }),
    { numRuns: 300 },
  );
});

// 9-digit national number: first digit 1-9, rest random
const national = fc
  .tuple(fc.integer({ min: 1, max: 9 }), fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 8, maxLength: 8 }))
  .map(([a, rest]) => `${a}${rest.join('')}`);
const sep = fc.constantFrom('', ' ', '-');
const intl = fc.constantFrom('0', '+27', '0027', '27');

test('property: SA phone numbers in any common format normalise to +27XXXXXXXXX', () => {
  fc.assert(
    fc.property(national, intl, sep, sep, sep, (n, p, s1, s2, s3) => {
      const raw = `${p}${s1}${n.slice(0, 2)}${s2}${n.slice(2, 5)}${s3}${n.slice(5)}`;
      const found = extractPhones(`please call ${raw} today`);
      assert.deepEqual(found, [`+27${n}`], `raw=${raw}`);
    }),
    { numRuns: 500 },
  );
});

test('property: phone results are always +27 followed by 9 digits and unique', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 200 }), fc.array(national, { maxLength: 3 }), (noise, nums) => {
      const text = `${noise} ${nums.map((n) => `0${n}`).join(' / ')} ${noise}`;
      const found = extractPhones(text);
      assert.equal(new Set(found).size, found.length);
      for (const f of found) assert.match(f, /^\+27[1-9]\d{8}$/);
    }),
    { numRuns: 300 },
  );
});

test('property: a number inside a longer digit run is not extracted', () => {
  fc.assert(
    fc.property(national, fc.integer({ min: 0, max: 9 }), (n, extra) => {
      assert.deepEqual(extractPhones(`ref 0${n}${extra}`), []);
    }),
    { numRuns: 200 },
  );
});
