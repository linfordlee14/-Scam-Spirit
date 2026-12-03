// Red-flag rules engine for common South African scam patterns. Runs locally.
import { extractUrls, extractPhones, analyzeLinks } from './links.js';

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

// "Never share your OTP" is advice, not a request. Remove it before testing the OTP rule.
const WARNING_SENTENCE =
  /\b(?:do not|don't|dont|never|nooit|moenie)\s+(?:share|give|send|tell|disclose|reveal|deel|gee)\b[^.!?\n]*/g;

const has = (t, re) => re.test(t);

export const RULES = [
  {
    id: 'sars_refund',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:sars|efiling|revenue service)\b/) &&
      has(t, /\b(?:refund|rebate|owed|owe you|overpaid|overpayment)\b/),
  },
  {
    id: 'bank_blocked',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:account|card|profile|banking|app)\b.{0,50}\b(?:block(?:ed)?|suspend(?:ed)?|lock(?:ed)?|deactivat\w*|frozen|restrict(?:ed)?|limited|expire[ds]?)\b/) &&
      has(t, /\b(?:verify|click|confirm|update|login|log in|reactivate|unlock|link|call)\b/),
  },
  {
    id: 'prize',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:you(?:'ve| have)? won|you are a winner|winner|congratulations|lucky draw|jackpot|you have been selected|you were selected)\b/) &&
      has(t, /\b(?:claim|prize|collect|fee|click|reward|gift|cash|r\s?\d)/),
  },
  {
    id: 'courier_fee',
    weight: 3,
    test: (t) =>
      has(t, /\b(?:parcel|package|delivery|courier|customs|shipment)\b/) &&
      has(t, /\b(?:fee|pay|payment|reschedule|redeliver|re-deliver|held|unable to deliver|on hold|r\s?\d+)\b/) &&
      has(t, /\b(?:fee|pay|payment|reschedule|redeliver|re-deliver|unable to deliver|on hold|customs|clearance)\b/),
  },
  {
    id: 'hi_mum',
    weight: 4,
    test: (t) =>
      (has(t, /^(?:hi|hello|hey|hie)\s+(?:mum|mom|mommy|mummy|dad|daddy|ma|mama)\b/) ||
        has(t, /\b(?:new number|lost my phone|phone (?:is )?(?:broke|broken|cracked|damaged)|this is my new|saved my new)\b/)) &&
      has(t, /\b(?:pay|send|transfer|urgent|bill|money|help|account|bank|airtime|voucher|r\s?\d)/),
  },
  {
    id: 'job_fee',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:job|jobs|vacancy|vacancies|hiring|recruit\w*|work from home|position|employment)\b/) &&
      has(t, /\b(?:pay|fee|deposit|registration|uniform|admin fee|medical|training fee|screening|application fee|send r)/) &&
      has(t, /\b(?:fee|deposit|registration fee|uniform|admin fee|training fee|screening fee|application fee|pay a|pay r|pay the|you must pay|send r|to secure)\b/),
  },
  {
    id: 'job_easy_money',
    weight: 2,
    test: (t) =>
      has(t, /\b(?:earn|make)\s+r?\s?\d[\d ,.]*\s*(?:k\b|a day|per day|daily|a week|weekly|per week)/) ||
      has(t, /\bwork from home\b.{0,60}\b(?:earn|income|r\s?\d)/),
  },
  {
    id: 'otp_pin',
    weight: 5,
    critical: true,
    test: (_t, _ctx, raw) => {
      const t = raw.replace(WARNING_SENTENCE, ' ');
      return (
        has(t, /\b(?:otp|one[- ]time (?:pin|password)|pin|cvv|password|verification code|banking app code|card number)\b/) &&
        has(t, /\b(?:send|share|give|reply|tell|provide|enter|forward|read out|confirm)\b/)
      );
    },
  },
  {
    id: 'urgency',
    weight: 2,
    test: (t) =>
      has(t, /\b(?:urgent|urgently|immediately|within \d+ ?(?:hours?|hrs|minutes?|mins|days?)|expires? (?:today|soon|in)|last (?:chance|warning)|act now|final notice|final warning|today only|asap|right away|before midnight)\b/),
  },
  {
    id: 'pay_voucher',
    weight: 5,
    critical: true,
    test: (t) =>
      has(t, /\b(?:e-?voucher|1voucher|ott voucher|ott|airtime|gift card|bitcoin|crypto|western union|cash ?send|e-?wallet|ewallet|steam card|itunes card)\b/) &&
      has(t, /\b(?:send|buy|pay|load|transfer|purchase|deposit|top ?up)\b/),
  },
  {
    id: 'bank_details_changed',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:new|changed|updated|change of)\s+(?:banking|bank)\s+(?:details|account)\b/) ||
      has(t, /\bour (?:banking|bank) details (?:have )?(?:changed|been updated)\b/),
  },
  {
    id: 'grant_scam',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:sassa|srd|r350|grant|loan|funeral cover|bursary)\b/) &&
      has(t, /\b(?:fee|pay|deposit|processing|admin|link|click|apply now|register now|send)\b/) &&
      has(t, /\b(?:approved|qualify|qualified|guaranteed|fee|pay|deposit|processing|admin|click|link)\b/) &&
      !has(t, /\bofficial sassa\b/),
  },
  {
    id: 'invest_scam',
    weight: 4,
    test: (t) =>
      has(t, /\b(?:guaranteed (?:returns?|profit|income)|double your money|triple your money|risk[- ]free (?:profit|returns?)|forex (?:trading )?(?:signals?|mentor)|\d{2,4}% (?:returns?|profit|daily|weekly))\b/),
  },
];

const LINK_WEIGHTS = {
  link_shortened: { weight: 3 },
  link_lookalike: { weight: 5, critical: true },
  link_brand_mismatch: { weight: 4 },
  link_tld: { weight: 2 },
  link_ip: { weight: 4 },
  link_at: { weight: 4 },
  phone_premium: { weight: 2 },
};

export function verdictFor(score, critical) {
  if (critical || score >= 5) return 'LIKELY SCAM';
  if (score >= 2) return 'UNSURE';
  return 'LOOKS SAFE';
}

/**
 * @returns {{hits: {id:string, weight:number, critical:boolean}[], score:number,
 *            verdict:string, urls:string[], phones:string[], links:{id:string,detail:string}[]}}
 */
export function analyze(text) {
  const raw = norm(typeof text === 'string' ? text : '');
  const urls = extractUrls(raw);
  const phones = extractPhones(raw);
  const links = analyzeLinks(raw, urls, phones);
  const ctx = { urls, phones, links };

  const hits = [];
  for (const rule of RULES) {
    let matched = false;
    try {
      matched = rule.test(raw, ctx, raw);
    } catch {
      matched = false;
    }
    if (matched) hits.push({ id: rule.id, weight: rule.weight, critical: Boolean(rule.critical) });
  }
  for (const f of links) {
    const w = LINK_WEIGHTS[f.id];
    if (w) hits.push({ id: f.id, weight: w.weight, critical: Boolean(w.critical) });
  }

  hits.sort((a, b) => b.weight - a.weight);
  const score = hits.reduce((n, h) => n + h.weight, 0);
  const critical = hits.some((h) => h.critical);
  return { hits, score, verdict: verdictFor(score, critical), urls, phones, links };
}
