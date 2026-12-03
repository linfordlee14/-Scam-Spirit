// Link and phone number extraction and checks. Local lists only, no network.

export const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'rb.gy',
  'shorturl.at', 'tiny.cc', 'buff.ly', 'rebrand.ly', 'bit.do', 's.id', 'v.gd', 'lnkd.in',
];

export const SUSPICIOUS_TLDS = [
  'xyz', 'top', 'click', 'icu', 'buzz', 'site', 'online', 'live', 'vip', 'work', 'link',
  'tk', 'ml', 'ga', 'cf', 'gq', 'cfd', 'sbs', 'rest', 'fun', 'win', 'support',
];

// Brand keys are matched against host tokens. Official domains are the only safe hosts.
export const BRANDS = [
  { name: 'FNB', keys: ['fnb', 'firstnationalbank'], official: ['fnb.co.za'], text: ['fnb', 'first national bank'] },
  { name: 'Absa', keys: ['absa'], official: ['absa.co.za', 'absa.africa'], text: ['absa'] },
  { name: 'Standard Bank', keys: ['standardbank'], official: ['standardbank.co.za', 'standardbank.com'], text: ['standard bank'] },
  { name: 'Nedbank', keys: ['nedbank'], official: ['nedbank.co.za'], text: ['nedbank'] },
  { name: 'Capitec', keys: ['capitec', 'capitecbank'], official: ['capitecbank.co.za'], text: ['capitec'] },
  { name: 'TymeBank', keys: ['tymebank'], official: ['tymebank.co.za'], text: ['tymebank', 'tyme bank'] },
  { name: 'African Bank', keys: ['africanbank'], official: ['africanbank.co.za'], text: ['african bank'] },
  { name: 'SARS', keys: ['sars'], official: ['sars.gov.za'], text: ['sars', 'south african revenue service'] },
  { name: 'SASSA', keys: ['sassa'], official: ['sassa.gov.za'], text: ['sassa'] },
  { name: 'Takealot', keys: ['takealot'], official: ['takealot.com'], text: ['takealot'] },
  { name: 'Vodacom', keys: ['vodacom'], official: ['vodacom.co.za'], text: ['vodacom'] },
  { name: 'MTN', keys: ['mtn'], official: ['mtn.co.za', 'mtn.com'], text: ['mtn'] },
  { name: 'Telkom', keys: ['telkom'], official: ['telkom.co.za'], text: ['telkom'] },
  { name: 'Post Office', keys: ['postoffice'], official: ['postoffice.co.za'], text: ['post office', 'sapo'] },
  { name: 'PostNet', keys: ['postnet'], official: ['postnet.co.za'], text: ['postnet'] },
  { name: 'DHL', keys: ['dhl'], official: ['dhl.com'], text: ['dhl'] },
  { name: 'FedEx', keys: ['fedex'], official: ['fedex.com'], text: ['fedex'] },
];

// Second-level labels of official domains, used for typo checks.
const OFFICIAL_LABELS = [...new Set(BRANDS.flatMap((b) => b.official.map((d) => d.split('.')[0])))];

const TLD_ALT =
  'com|co\\.za|org\\.za|gov\\.za|net|org|info|biz|app|shop|store|club|cloud|page|me|cc|ws|co|' +
  SUSPICIOUS_TLDS.join('|');
const SHORT_ALT = SHORTENERS.map((s) => s.replace(/\./g, '\\.')).join('|');

const URL_RE = new RegExp(
  [
    'https?:\\/\\/[^\\s<>"\']+',
    '(?<![@\\w.-])www\\.[^\\s<>"\']+',
    `(?<![@\\w.-])(?:${SHORT_ALT})(?![\\w-])(?:\\/[^\\s<>"']*)?`,
    `(?<![@\\w.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:${TLD_ALT})(?![\\w-])(?:\\/[^\\s<>"']*)?`,
  ].join('|'),
  'gi',
);

const TRAILING = /[.,;:!?)\]}'"»”’*]+$/;

function cleanUrl(raw) {
  let s = raw;
  let prev;
  do {
    prev = s;
    s = s.replace(TRAILING, '');
  } while (s !== prev);
  return s;
}

export function extractUrls(text) {
  if (typeof text !== 'string' || !text) return [];
  const found = [];
  const seen = new Set();
  for (const m of text.matchAll(URL_RE)) {
    const url = cleanUrl(m[0]);
    if (!url || seen.has(url.toLowerCase())) continue;
    seen.add(url.toLowerCase());
    found.push(url);
  }
  return found;
}

const PHONE_RE = /(?<![\d+])(?:\+27|0027|27|0)[\s-]?\(?([1-9]\d)\)?[\s-]?(\d{3})[\s-]?(\d{4})(?!\d)/g;

export function extractPhones(text) {
  if (typeof text !== 'string' || !text) return [];
  const out = [];
  const seen = new Set();
  for (const m of text.matchAll(PHONE_RE)) {
    const n = `+27${m[1]}${m[2]}${m[3]}`;
    if (!seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

export function parseHost(url) {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`);
    return {
      host: u.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''),
      hasCredentials: Boolean(u.username || u.password),
    };
  } catch {
    return null;
  }
}

const isOfficial = (host, official) => official.some((d) => host === d || host.endsWith(`.${d}`));

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

const deLeet = (s) =>
  s.replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/[1|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's');

function secondLevelLabel(host) {
  const parts = host.split('.');
  if (parts.length >= 3 && ['co', 'org', 'gov', 'net', 'ac'].includes(parts[parts.length - 2])) {
    return parts[parts.length - 3];
  }
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

function isLookalike(host) {
  if (host.includes('xn--')) return true;
  const hostFlat = host.replace(/[-.]/g, '');
  const rawTokens = host.split(/[-.]/);
  const tokens = [...new Set([...rawTokens, ...rawTokens.map(deLeet)])];

  for (const b of BRANDS) {
    if (isOfficial(host, b.official)) continue;
    for (const key of b.keys) {
      if (tokens.some((t) => t === key || t.startsWith(key)) || (key.length >= 5 && hostFlat.includes(key))) {
        return true;
      }
    }
  }
  const label = secondLevelLabel(host);
  if (OFFICIAL_LABELS.includes(label)) return false;
  const fixed = deLeet(label);
  for (const o of OFFICIAL_LABELS) {
    if (fixed === o) return true;
    if (o.length >= 6 && levenshtein(label, o) <= 1) return true;
  }
  return false;
}

/**
 * Returns findings: [{ id, detail }]. `detail` never contains the full message.
 */
export function analyzeLinks(text, urls = extractUrls(text), phones = extractPhones(text)) {
  const findings = [];
  const add = (id, detail) => {
    if (!findings.some((f) => f.id === id)) findings.push({ id, detail });
  };
  const lower = typeof text === 'string' ? text.toLowerCase() : '';
  const mentioned = BRANDS.filter((b) => b.text.some((k) => new RegExp(`\\b${k}\\b`).test(lower)));

  for (const url of urls) {
    const p = parseHost(url);
    if (!p) continue;
    const { host } = p;

    if (SHORTENERS.some((s) => host === s)) add('link_shortened', host);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add('link_ip', host);
    if (p.hasCredentials) add('link_at', host);
    if (SUSPICIOUS_TLDS.some((t) => host.endsWith(`.${t}`))) add('link_tld', host);

    const lookalike = isLookalike(host);
    if (lookalike) add('link_lookalike', host);
    else if (mentioned.length && !mentioned.some((b) => isOfficial(host, b.official))) {
      if (!SHORTENERS.includes(host)) add('link_brand_mismatch', host);
    }
  }

  if (phones.some((n) => n.startsWith('+2790'))) add('phone_premium', 'premium');
  return findings;
}
