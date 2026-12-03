import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractUrls, extractPhones, analyzeLinks } from '../src/links.js';

const ids = (text) => analyzeLinks(text).map((f) => f.id);

test('extractUrls: scheme, www, bare and shortener links', () => {
  assert.deepEqual(extractUrls('Go to https://example.com/a?b=1.'), ['https://example.com/a?b=1']);
  assert.deepEqual(extractUrls('see www.fnb-login.com now'), ['www.fnb-login.com']);
  assert.deepEqual(extractUrls('click bit.ly/3abcDE today'), ['bit.ly/3abcDE']);
  assert.deepEqual(extractUrls('visit sars-refund.xyz/claim!'), ['sars-refund.xyz/claim']);
});

test('extractUrls: ignores emails and plain sentences', () => {
  assert.deepEqual(extractUrls('mail john@fnb.co.za thanks'), []);
  assert.deepEqual(extractUrls('Hi there. See you at 5pm.Please bring it.'), []);
});

test('extractPhones: normalises South African formats', () => {
  assert.deepEqual(extractPhones('call 082 123 4567'), ['+27821234567']);
  assert.deepEqual(extractPhones('call +27 82 123 4567'), ['+27821234567']);
  assert.deepEqual(extractPhones('call 0027821234567 or 27821234567'), ['+27821234567']);
  assert.deepEqual(extractPhones('call 082-123-4567'), ['+27821234567']);
});

test('extractPhones: ignores long digit runs and short numbers', () => {
  assert.deepEqual(extractPhones('ref 12345678901234'), []);
  assert.deepEqual(extractPhones('R500 at 12:30'), []);
});

test('analyzeLinks: shortened link', () => {
  assert.ok(ids('Claim at bit.ly/abc').includes('link_shortened'));
});

test('analyzeLinks: lookalike bank domains', () => {
  assert.ok(ids('Login at https://fnb-secure-login.com').includes('link_lookalike'));
  assert.ok(ids('Login at https://capitecbnk.co.za/login').includes('link_lookalike'));
  assert.ok(ids('Login at https://nedbnk.co.za').includes('link_lookalike'));
  assert.ok(ids('Login at https://absa-onl1ne.com').includes('link_lookalike'));
  assert.ok(ids('Open https://5ars.gov-refund.com').includes('link_lookalike'));
  assert.ok(ids('Open https://standardbank.co.za.verify.top').includes('link_lookalike'));
});

test('analyzeLinks: official domains are fine', () => {
  assert.deepEqual(ids('Log in at https://www.fnb.co.za/login'), []);
  assert.deepEqual(ids('Track at https://www.takealot.com/orders'), []);
  assert.deepEqual(ids('See https://www.sars.gov.za/efiling'), []);
  assert.deepEqual(ids('Capitec: see https://www.capitecbank.co.za'), []);
});

test('analyzeLinks: brand in text but link elsewhere', () => {
  assert.ok(ids('FNB: update your app here https://myupdates.com/app').includes('link_brand_mismatch'));
});

test('analyzeLinks: IP host, @ trick, suspicious TLD, premium number', () => {
  assert.ok(ids('open http://192.168.4.4/login').includes('link_ip'));
  assert.ok(ids('open https://fnb.co.za@evil.example.com/x').includes('link_at'));
  assert.ok(ids('open https://prize-claim.xyz').includes('link_tld'));
  assert.ok(ids('call 090 123 4567').includes('phone_premium'));
});

test('analyzeLinks: no URLs and no phones means no findings', () => {
  assert.deepEqual(ids('See you at the braai on Saturday'), []);
});
