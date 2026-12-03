# Requirements: Scam Spirit

A one-page web app where a South African pastes a suspicious message (SMS, WhatsApp, email) or uploads a screenshot of one. It returns a verdict, 2 to 4 short reasons and one safe next step, in English and in isiXhosa or Afrikaans.

Product rules live in `.kiro/steering/product.md`.

## Glossary

- **Verdict**: exactly one of `LIKELY SCAM`, `UNSURE`, `LOOKS SAFE`.
- **Rule hit**: a red flag found by the local rules engine or link/number checker.
- **Second language**: isiXhosa or Afrikaans, chosen by the user. English is always shown.

## Requirements

### R1. Check a pasted message
**User story:** As someone who got a strange message, I want to paste it and get a clear answer.

1. WHEN the user submits non-empty text of up to 4000 characters, THE system SHALL return a verdict, 2 to 4 reasons and one next step.
2. IF the text is empty and no image is sent, THEN THE system SHALL respond with a 400 error and a plain-language message.
3. IF the text is longer than 4000 characters, THEN THE system SHALL reject it with a 400 error.

### R2. Check a screenshot
1. WHEN the user uploads a PNG, JPEG or WebP image up to 5 MB, THE system SHALL extract its text with OCR and run the same pipeline as R1.
2. THE browser SHALL shrink the image (max 1280 px wide, JPEG) before upload to save mobile data.
3. WHERE Cloudinary credentials are set, THE system SHALL upload the image to Cloudinary with a signed upload, OCR it, and delete the asset afterwards, even when OCR fails.
4. WHERE Cloudinary credentials are not set, THE system SHALL OCR the image locally with tesseract.js and upload nothing.
5. WHERE the Cloudinary OCR add-on is enabled (`CLOUDINARY_OCR=adv_ocr`), THE system SHALL use its result. Otherwise it SHALL fall back to tesseract.js.
6. IF no text can be read from the image, THEN THE system SHALL respond with a 422 error asking the user to paste the text.

### R3. Red-flag rules engine
THE system SHALL detect these South African scam patterns locally, with no network call:
fake SARS refund, "your account is blocked" bank messages, prize/"you won", courier or customs fees, "Hi mum" WhatsApp, job offers that ask for money, requests for OTP/PIN/password, urgent deadlines, payment by eVoucher/airtime/gift card, changed banking details, fake SASSA/grant offers, and "guaranteed returns" investments.

1. EACH rule SHALL have a weight and plain-language reasons in English, isiXhosa and Afrikaans.
2. A message that only warns the reader not to share their OTP or PIN SHALL NOT trigger the OTP rule.

### R4. Link and number check
1. THE system SHALL extract URLs (with scheme, `www.` or a known TLD) and South African phone numbers (`0xx`, `+27`, `0027`, `27`), and normalise numbers to `+27XXXXXXXXX`.
2. THE system SHALL flag: shortened links, lookalike bank/brand domains (typos, digit swaps, brand name inside another domain), brand names in the text with a link to a non-official domain, IP-address hosts, `user@host` tricks, suspicious TLDs and premium-rate (090) numbers.
3. THE system SHALL use only local lists. No paid APIs.
4. THE extractors SHALL never throw on any input string.

### R5. LLM judgement
1. WHERE `LLM_API_KEY` is set, THE system SHALL send the message and the rule hits to an OpenAI-compatible chat API and request strict JSON `{verdict, reasons[], next_step, language_text}`.
2. THE system SHALL treat the message as untrusted data and tell the model not to follow instructions inside it.
3. THE system SHALL validate the model output. IF it is invalid, times out or the key is missing, THEN THE system SHALL fall back to the rules-only result and SHALL still return a valid answer.
4. THE final verdict SHALL be the more cautious of the rules verdict and the LLM verdict.
5. THE API key SHALL come only from an environment variable.

### R6. Language output
1. THE system SHALL accept `language` = `en`, `xh` or `af`.
2. WHEN `language` is `xh` or `af`, THE response SHALL include `language_text` with the verdict label, reasons and next step translated, with the same number of reasons as English.
3. WHEN the LLM is unavailable, THE system SHALL use built-in translations for rule reasons.

### R7. Safety wording
1. THE system SHALL never state that a message is 100% safe or certain.
2. WHEN the verdict is `LOOKS SAFE`, THE next step SHALL say "No red flags found, still be careful." (and its translation).
3. THE system SHALL always return 2 to 4 reasons, padding with generic reasons when needed.

### R8. Privacy
1. THE system SHALL NOT write messages, OCR text or images to disk, a database or logs.
2. THE system SHALL delete any Cloudinary asset right after OCR.
3. THE page SHALL show the line "We do not store your messages."
4. Local OCR temp data SHALL stay in memory. Only tesseract language data is cached.

### R9. Abuse protection
1. THE `/api` routes SHALL be rate limited per IP (default 20 requests per 15 minutes).
2. THE system SHALL cap the request body at 7 MB and reject other image types.

### R10. UI
1. THE page SHALL be a single page with one big text box, an "Upload screenshot" button, a language toggle (English / isiXhosa / Afrikaans) and a "Check" button.
2. THE result card SHALL show a colour-coded verdict badge (red, amber, green), the reasons, the next step and a "Copy warning to share" button that copies a short WhatsApp-ready text.
3. THE page SHALL use a dark spooky theme with an inline SVG ghost, system fonts and no images or web fonts, and SHALL work on a phone.

### R11. Deployment and delivery
1. THE repo SHALL include `render.yaml`, `README.md`, `LICENSE` (MIT), `.env.example` and a sample messages file.
2. Secrets SHALL only be read from environment variables.
3. THE repo SHALL commit the `.kiro` folder (specs, steering, hooks).

### R12. Tests
1. Unit tests SHALL cover the rules engine and link checker with at least 10 scam and 5 genuine sample messages.
2. Property-based tests SHALL cover the URL and phone number extractors.
