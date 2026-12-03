import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../src/rules.js';

const samples = JSON.parse(readFileSync(new URL('../samples/messages.json', import.meta.url), 'utf8'));
const scams = samples.filter((s) => s.label === 'scam');
const genuine = samples.filter((s) => s.label === 'genuine');

test('sample file has at least 10 scam and 5 genuine messages', () => {
  assert.ok(scams.length >= 10, `scams: ${scams.length}`);
  assert.ok(genuine.length >= 5, `genuine: ${genuine.length}`);
});

for (const s of scams) {
  test(`scam sample is flagged: ${s.id}`, () => {
    const r = analyze(s.text);
    assert.equal(r.verdict, s.expected, `hits: ${r.hits.map((h) => h.id).join(',')} score ${r.score}`);
    assert.notEqual(r.verdict, 'LOOKS SAFE');
    assert.ok(r.hits.length > 0);
  });
}

for (const s of genuine) {
  test(`genuine sample is not flagged: ${s.id}`, () => {
    const r = analyze(s.text);
    assert.equal(r.verdict, 'LOOKS SAFE', `hits: ${r.hits.map((h) => h.id).join(',')}`);
  });
}

test('warning not to share an OTP does not trigger the OTP rule', () => {
  const r = analyze('Never share your PIN or OTP with anyone. Your OTP is 123456.');
  assert.ok(!r.hits.some((h) => h.id === 'otp_pin'));
});

test('asking for the OTP does trigger the OTP rule and is critical', () => {
  const r = analyze('Please send me the OTP you just received');
  assert.ok(r.hits.some((h) => h.id === 'otp_pin'));
  assert.equal(r.verdict, 'LIKELY SCAM');
});

test('urgency alone is UNSURE, not LIKELY SCAM', () => {
  assert.equal(analyze('Please call me urgently when you are free').verdict, 'UNSURE');
});

test('empty and odd input does not throw and is LOOKS SAFE', () => {
  for (const v of ['', '   ', null, undefined, 42]) {
    assert.equal(analyze(v).verdict, 'LOOKS SAFE');
  }
});

test('hits are sorted by weight, highest first', () => {
  const r = analyze(samples.find((s) => s.id === 'sars-refund-link').text);
  for (let i = 1; i < r.hits.length; i++) assert.ok(r.hits[i - 1].weight >= r.hits[i].weight);
});
