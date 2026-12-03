# Design: Scam Spirit

## Stack choices

| Choice | Why |
| --- | --- |
| Node 22 + Express | Native `fetch`, `FormData`, `node:test`. Express is familiar and small. |
| Plain HTML/CSS/JS | No build step, small download on low data. |
| Cloudinary REST via `fetch` + `crypto` | Avoids the Cloudinary SDK. One less dependency. |
| LLM via OpenAI-compatible HTTP | Works with many providers. Set `LLM_BASE_URL` and `LLM_MODEL`. No SDK. |
| `tesseract.js` | Local OCR fallback. Lazy-loaded so tests and text-only use never pay for it. |
| `express-rate-limit` | Standard per-IP limiter. |
| `fast-check` (dev) | Property-based tests. |

Runtime dependencies: `express`, `express-rate-limit`, `tesseract.js`. Dev: `fast-check`.

## Architecture

```
Browser (public/)
  paste text / pick image (resized in canvas) / pick language
        |  POST /api/check  { text? | image?, language }
        v
Express (src/app.js)  rate limit, body cap, validation, security headers
        |
        |-- image? --> src/ocr.js
        |               |-- Cloudinary signed upload (+ OCR add-on if enabled)
        |               |-- finally: Cloudinary destroy
        |               '-- fallback: tesseract.js on the in-memory buffer
        v
src/pipeline.js  runCheck({text, lang})
        |-- src/links.js  extractUrls / extractPhones / analyzeLinks
        |-- src/rules.js  analyze(text) -> hits, score, rulesVerdict
        |-- src/llm.js    judge(...) -> validated JSON or null
        |-- combine: more cautious verdict wins
        '-- src/i18n.js   labels, reasons, next steps, generics (en/xh/af)
        v
JSON { verdict, reasons[], next_step, language_text, meta }
```

## Modules

### `src/links.js`
- `extractUrls(text) -> string[]`: scheme URLs, `www.` URLs, known shortener domains and bare domains with a known TLD. Trailing punctuation is stripped. Emails are not URLs. Results are de-duplicated.
- `extractPhones(text) -> string[]`: SA numbers normalised to `+27XXXXXXXXX`, de-duplicated.
- `analyzeLinks(text, urls, phones) -> Finding[]`, with `Finding = { id, detail }`. Ids: `link_shortened`, `link_lookalike`, `link_brand_mismatch`, `link_tld`, `link_ip`, `link_at`, `phone_premium`.
- Local data: shortener list, brand list `{keys, official[]}`, suspicious TLD list.

### `src/rules.js`
- Rule: `{ id, weight, critical?, test(t, ctx) }`, where `t` is the lower-cased, whitespace-collapsed text.
- `analyze(text) -> { hits: [{id, weight, critical}], score, verdict, urls, phones }`.
- Verdict: critical hit or score >= 5 is `LIKELY SCAM`. Score 2 to 4 is `UNSURE`. Otherwise `LOOKS SAFE`.
- Sentences like "never share your OTP" are removed before the OTP rule runs.

### `src/i18n.js`
- `LABELS[verdict][lang]`, `REASONS[ruleId][lang]`, `GENERIC[verdict][lang][]`, `NEXT_STEP[verdict][lang]`.
- The isiXhosa and Afrikaans text is a first draft and needs review by native speakers (noted in README).

### `src/llm.js`
- `judge({ text, hits, lang }, env, fetchImpl) -> object | null`.
- `POST {LLM_BASE_URL}/chat/completions`, `response_format: json_object`, 20 s timeout, temperature 0.2.
- Message text is capped at 3000 characters and wrapped in `<message>` tags. The system prompt says it is data.
- `validateLlm(obj, lang)` checks the verdict enum, 1 to 6 string reasons, a string next step and, for non-English, a matching `language_text`. It rejects "100%", "definitely" and "guaranteed". Returns `null` on any problem.

### `src/pipeline.js`
`runCheck({ text, lang }, { llm, env })`:
1. `analyze(text)`.
2. If the LLM is configured, call `judge`. Otherwise, or on failure, use the rules-only answer built from `i18n`.
3. Final verdict is the more cautious one. If it equals the LLM verdict, use the LLM wording. Otherwise use rules wording.
4. Normalise: 2 to 4 reasons (pad or trim; English and translation kept the same length), cap lengths. For `LOOKS SAFE` replace the next step with the fixed "No red flags found, still be careful." text.
5. `meta = { source: 'llm' | 'rules', rules: [ids] }`. No message text.

### `src/ocr.js`
- `extractTextFromImage(dataUri, env, deps) -> string`.
- Decodes the data URI to a buffer, checks type and size.
- Cloudinary path: signed upload (`sha1` of sorted params + secret), optional `ocr=adv_ocr`, read `info.ocr.adv_ocr`, then `destroy` in `finally`.
- Fallback: tesseract.js `eng`, with `cachePath` in the OS temp dir (language data only).

### `src/app.js` and `src/server.js`
- `createApp({ runCheck, extractText })` for easy testing. `server.js` listens on `PORT`.
- Middleware: `trust proxy` (Render), security headers (CSP `default-src 'self'`), `express.json({ limit: '7mb' })`, `/api` rate limiter, static `public/`.
- Routes: `POST /api/check`, `GET /healthz`.
- No request body logging.

### API contract

Request: `{ "text": "...", "image": "data:image/jpeg;base64,...", "language": "en|xh|af" }` (one of `text` or `image`).

Response 200:
```json
{
  "verdict": "LIKELY SCAM",
  "reasons": ["...", "..."],
  "next_step": "...",
  "language_text": { "verdict": "...", "reasons": ["..."], "next_step": "..." },
  "meta": { "source": "rules", "rules": ["sars_refund", "link_shortened"] }
}
```
`language_text` is `null` for English. Errors: `{ "error": "plain message" }` with 400, 413, 422, 429 or 500.

## Frontend (`public/`)
- `index.html`: ghost SVG, textarea, upload button + hidden file input, language radios, Check button, result card, footer privacy line.
- `style.css`: dark, system fonts, large tap targets, badge colours: red `#ff5470`, amber `#ffb347`, green `#4ade80`.
- `app.js`: image shrink via canvas, `fetch`, render with `textContent` (no `innerHTML`), copy-to-share text builder with clipboard fallback.

## Privacy design
- No database, no file writes, no body logging.
- Cloudinary asset is deleted in a `finally` block.
- Errors returned to the client and logged never include message or OCR text.

## Error handling
- LLM or Cloudinary failure: degrade (rules only, local OCR). Return a valid answer.
- Bad input: 400 with plain message. Oversize: 413. Unreadable image: 422. Rate limit: 429.

## Testing strategy
- `node:test` unit tests over `samples/messages.json` (10+ scam, 5+ genuine), link checker cases, LLM validator and pipeline fallback (with fake `fetch`), API validation (with fake deps).
- `fast-check` properties: extractors never throw; generated URLs and phone numbers in noisy text are found and normalised; results are de-duplicated.
