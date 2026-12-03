import express from 'express';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import { runCheck as defaultRunCheck } from './pipeline.js';
import { extractTextFromImage, InputError } from './ocr.js';
import { LANGS } from './i18n.js';

export const MAX_TEXT = 4000;

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

export function createApp({
  runCheck = defaultRunCheck,
  extractText = extractTextFromImage,
  env = process.env,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render sits behind one proxy

  app.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    });
    next();
  });

  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  const limiter = rateLimit({
    windowMs: Number(env.RATE_LIMIT_WINDOW_MIN || 15) * 60 * 1000,
    limit: Number(env.RATE_LIMIT_MAX || 20),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many checks. Please wait a few minutes and try again.' },
  });

  app.use('/api', limiter, express.json({ limit: '7mb' }));

  app.post('/api/check', async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const lang = LANGS.includes(body.language) ? body.language : 'en';
      let text = typeof body.text === 'string' ? body.text.trim() : '';

      if (text.length > MAX_TEXT) {
        throw new InputError(`That message is too long. Please keep it under ${MAX_TEXT} characters.`);
      }

      if (!text && body.image) {
        text = String(await extractText(body.image, env)).trim().slice(0, MAX_TEXT);
        if (!text) {
          throw new InputError('We could not read any text in that picture. Please paste the message instead.', 422);
        }
      }
      if (!text) throw new InputError('Please paste a message or upload a screenshot.');

      res.json(await runCheck({ text, lang }, { env }));
    } catch (err) {
      next(err);
    }
  });

  app.use(express.static(publicDir, { maxAge: '1h', setHeaders: (res) => res.set('Cache-Control', 'public, max-age=3600') }));

  // Errors never include message text.
  app.use((err, _req, res, _next) => {
    if (err instanceof InputError) return res.status(err.status).json({ error: err.message });
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That upload is too big. Please try a smaller picture.' });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Sorry, we could not read that request.' });
    }
    console.error(`Unhandled error: ${err?.name || 'Error'}`);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}
