# Scam Spirit 👻

A scam-warning checker for South Africans. Paste a suspicious SMS, WhatsApp or email message, or upload a screenshot. You get a verdict (**LIKELY SCAM**, **UNSURE** or **LOOKS SAFE**), 2 to 4 short reasons and one safe next step, in English and in isiXhosa or Afrikaans.

We do not store messages or screenshots. Nothing is written to disk or a database, and any Cloudinary upload is deleted right after the text is read.

## How it works

1. **Rules engine** (`src/rules.js`) spots common SA scams: fake SARS refunds, "account blocked", "you won", courier fees, "Hi mum", job-fee offers, OTP/PIN requests, urgency, eVoucher/airtime payment, changed banking details, fake grants, "guaranteed returns".
2. **Link and number check** (`src/links.js`) finds URLs and phone numbers, then flags short links, lookalike bank domains, brand names on the wrong domain, IP links, `@` tricks, odd TLDs and premium-rate numbers. Local lists only.
3. **LLM judgement** (`src/llm.js`) gets the message and the rule hits and returns strict JSON. The final verdict is the more cautious of the rules and the LLM. If there is no key, or the LLM fails, the rules-only answer is used, with built-in translations.
4. **Screenshots** (`src/ocr.js`): upload to Cloudinary (signed, from the server), OCR, then delete the asset. Without Cloudinary credentials the image is read locally with tesseract.js and nothing is uploaded.

Spec files are in `.kiro/specs/scam-spirit/` (requirements, design, tasks). Product rules are in `.kiro/steering/product.md`.

## Run it locally

Needs Node 20 or newer (22 recommended).

```bash
npm install
cp .env.example .env     # then edit .env (optional, see below)
npm test                 # run the tests
npm start                # http://localhost:3000
```

`npm start` does not read `.env` by itself. To load it, run:

```bash
node --env-file=.env src/server.js
```

The app works with no keys at all (rules only, local OCR). Add keys to unlock the rest.

### Environment variables

| Variable | Needed for | Notes |
| --- | --- | --- |
| `LLM_API_KEY` | LLM judgement and translation | Any OpenAI-compatible API. |
| `LLM_BASE_URL` | LLM | Default `https://api.openai.com/v1`. |
| `LLM_MODEL` | LLM | Default `gpt-4o-mini`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary upload | Signed upload from the server. |
| `CLOUDINARY_OCR` | Cloudinary OCR add-on | Set to `adv_ocr` only if the add-on is enabled. Otherwise tesseract.js is used. |
| `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MIN` | Rate limit | Default 20 requests per 15 minutes per IP. |
| `PORT` | Server | Default 3000. Render sets it. |

Secrets only go in environment variables. `.env` is git-ignored.

### Try it with curl

```bash
curl -s localhost:3000/api/check \
  -H 'Content-Type: application/json' \
  -d '{"text":"SARS: You have a tax refund of R4,532. Claim now at bit.ly/sars-refund-za","language":"xh"}'
```

More examples are in `samples/messages.json` (13 scam and 5 genuine messages). Paste any of them into the page.

## Tests

```bash
npm test
```

- `test/rules.test.js`: all sample messages (scam and genuine) against the rules engine.
- `test/links.test.js`: URL, phone and link-check cases.
- `test/extract.property.test.js`: property-based tests (fast-check) for the URL and phone extractors.
- `test/pipeline.test.js`: LLM validation, fallback, "more cautious wins", 2 to 4 reasons, safe wording.
- `test/ocr.test.js`: Cloudinary signing, fallback and deletion (fake `fetch`).
- `test/app.test.js`: API validation, rate limit, error handling.

A Kiro hook (`.kiro/hooks/test-on-save.json`) runs the tests when you save a file in `src/` or `test/`.

## Deploy on Render

1. Push this repo to GitHub.
2. In Render, choose **New > Blueprint** and pick the repo. Render reads `render.yaml`.
3. Fill in the secrets it asks for (`LLM_API_KEY`, and the three Cloudinary values if you want Cloudinary).
4. Deploy. Health check is `/healthz`.

Notes:
- tesseract.js downloads English language data on first use and caches it in the temp folder. The free plan sleeps when idle, so the first screenshot after a sleep is slower.
- Render passes the real client IP through one proxy, which the rate limiter uses (`trust proxy` is set to 1).

## Privacy

- Messages, OCR text and images are never saved, and request bodies are never logged.
- Cloudinary assets are uploaded as `private` and deleted in a `finally` block, even when OCR fails. If a delete fails, a warning is logged without any content. Check your Cloudinary media library now and then to confirm it stays empty.
- The LLM provider you choose receives the message text. Pick one whose data policy you are happy with.

## Known limits

- The isiXhosa and Afrikaans built-in wording is a first draft. Please have native speakers review `src/i18n.js` before launch.
- The rules are simple pattern checks and will miss new scams. A verdict is advice, never a guarantee.
- OCR on small or blurry screenshots can be wrong. Pasting the text is more reliable.

## License

MIT. See `LICENSE`.
