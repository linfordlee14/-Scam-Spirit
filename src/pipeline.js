// Combines the rules engine and the (optional) LLM into one answer.
import { analyze } from './rules.js';
import { judge as defaultJudge } from './llm.js';
import { GENERIC, LABELS, NEXT_STEP, REASONS } from './i18n.js';

const SEVERITY = { 'LOOKS SAFE': 0, UNSURE: 1, 'LIKELY SCAM': 2 };
const MAX_REASON = 160;

const clip = (s) => (s.length > MAX_REASON ? `${s.slice(0, MAX_REASON - 1).trimEnd()}…` : s);

/** Builds {reasons, translated} from rule hits, padded to at least 2 and capped at 4. */
function reasonsFromHits(hits, verdict, lang) {
  const en = [];
  const tr = [];
  for (const h of hits) {
    const r = REASONS[h.id];
    if (!r) continue;
    en.push(r.en);
    tr.push(r[lang] || r.en);
    if (en.length === 4) break;
  }
  for (const g of GENERIC[verdict]) {
    if (en.length >= 2) break;
    en.push(g.en);
    tr.push(g[lang] || g.en);
  }
  return { en, tr };
}

export function fromRules(analysis, verdict, lang) {
  const { en, tr } = reasonsFromHits(analysis.hits, verdict, lang);
  return {
    verdict,
    reasons: en,
    next_step: NEXT_STEP[verdict].en,
    language_text:
      lang === 'en'
        ? null
        : { verdict: LABELS[verdict][lang], reasons: tr, next_step: NEXT_STEP[verdict][lang] },
  };
}

/** Enforces 2 to 4 reasons, equal lengths, safe wording. Mutates a copy. */
function normalise(result, lang) {
  const out = {
    verdict: result.verdict,
    reasons: result.reasons.slice(0, 4).map(clip),
    next_step: result.next_step,
    language_text: result.language_text
      ? { ...result.language_text, reasons: result.language_text.reasons.slice(0, 4).map(clip) }
      : null,
  };

  if (out.language_text) {
    const n = Math.min(out.reasons.length, out.language_text.reasons.length);
    out.reasons = out.reasons.slice(0, n);
    out.language_text.reasons = out.language_text.reasons.slice(0, n);
  }

  // Pad to 2 reasons with generic ones.
  for (const g of GENERIC[out.verdict]) {
    if (out.reasons.length >= 2) break;
    out.reasons.push(g.en);
    if (out.language_text) out.language_text.reasons.push(g[lang] || g.en);
  }

  // The verdict label is fixed, reviewed text. Never LLM-translated: a bad
  // translation of a verdict (e.g. scam shown as "OK to proceed") is dangerous.
  if (out.language_text) {
    out.language_text.verdict = LABELS[out.verdict][lang] || LABELS[out.verdict].en;
    // For warnings, the translated next step must not contradict the label,
    // so use the fixed reviewed wording too.
    if (out.verdict !== 'LOOKS SAFE') {
      out.language_text.next_step = NEXT_STEP[out.verdict][lang] || NEXT_STEP[out.verdict].en;
    }
  }

  // Always use the fixed careful wording when the verdict is LOOKS SAFE.
  if (out.verdict === 'LOOKS SAFE') {
    out.next_step = NEXT_STEP['LOOKS SAFE'].en;
    if (out.language_text) out.language_text.next_step = NEXT_STEP['LOOKS SAFE'][lang];
  }
  return out;
}

/**
 * @param {{text: string, lang: 'en'|'xh'|'af'}} input
 * @param {{judge?: Function, env?: object}} deps
 */
export async function runCheck({ text, lang }, { judge = defaultJudge, env = process.env } = {}) {
  const analysis = analyze(text);
  const ruleIds = analysis.hits.map((h) => h.id);

  let llm = null;
  try {
    llm = await judge({ text, hits: analysis.hits, lang }, env);
  } catch {
    llm = null;
  }

  let verdict = analysis.verdict;
  let source = 'rules';
  let result;

  if (llm) {
    verdict = SEVERITY[llm.verdict] >= SEVERITY[analysis.verdict] ? llm.verdict : analysis.verdict;
    if (verdict === llm.verdict) {
      result = llm;
      source = 'llm';
    }
  }
  if (!result) result = fromRules(analysis, verdict, lang);

  // Make sure the translated verdict label is present for non-English.
  if (result.language_text && !result.language_text.verdict) {
    result.language_text.verdict = LABELS[result.verdict][lang];
  }

  return { ...normalise(result, lang), meta: { source, rules: ruleIds } };
}
