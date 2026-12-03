// Screenshot to text. Cloudinary (signed upload, optional OCR add-on) then tesseract.js fallback.
// Nothing is written to disk. The Cloudinary asset is always deleted afterwards.
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DATA_URI = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=\r\n]+)$/;

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function parseDataUri(dataUri) {
  const m = typeof dataUri === 'string' ? dataUri.match(DATA_URI) : null;
  if (!m) throw new InputError('Please upload a PNG, JPG or WebP picture.');
  const buffer = Buffer.from(m[2], 'base64');
  if (buffer.length === 0) throw new InputError('That picture looks empty.');
  if (buffer.length > MAX_IMAGE_BYTES) throw new InputError('That picture is too big. Please try a smaller one.', 413);
  return { mime: m[1], buffer };
}

export function cloudinaryConfigured(env = process.env) {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

export function sign(params, secret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(toSign + secret).digest('hex');
}

async function cloudinaryUpload(dataUri, env, fetchImpl) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { timestamp, type: 'private' };
  if (env.CLOUDINARY_OCR) params.ocr = env.CLOUDINARY_OCR;

  const form = new FormData();
  form.set('file', dataUri);
  form.set('api_key', env.CLOUDINARY_API_KEY);
  form.set('signature', sign(params, env.CLOUDINARY_API_SECRET));
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));

  const res = await fetchImpl(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`cloudinary upload status ${res.status}`);
  return res.json();
}

async function cloudinaryDestroy(publicId, env, fetchImpl) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp, type: 'private', invalidate: 'true' };
  const form = new FormData();
  form.set('api_key', env.CLOUDINARY_API_KEY);
  form.set('signature', sign(params, env.CLOUDINARY_API_SECRET));
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  const res = await fetchImpl(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`cloudinary destroy status ${res.status}`);
}

/** Pulls text out of Cloudinary's adv_ocr add-on response, or '' if not complete. */
export function textFromCloudinary(info) {
  const ocr = info?.info?.ocr?.adv_ocr;
  if (!ocr || ocr.status !== 'complete') return '';
  const first = ocr.data?.[0];
  return String(first?.fullTextAnnotation?.text || first?.textAnnotations?.[0]?.description || '').trim();
}

async function tesseractText(buffer) {
  const { createWorker } = await import('tesseract.js');
  // cachePath holds only the public language data file, never user content.
  const worker = await createWorker('eng', 1, { cachePath: tmpdir() });
  try {
    const { data } = await worker.recognize(buffer);
    return String(data?.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

/**
 * @param {string} dataUri
 * @param {object} env
 * @param {{fetch?: Function, localOcr?: (buf: Buffer) => Promise<string>}} deps
 */
export async function extractTextFromImage(dataUri, env = process.env, deps = {}) {
  const fetchImpl = deps.fetch || fetch;
  const localOcr = deps.localOcr || tesseractText;
  const { buffer } = parseDataUri(dataUri);

  if (!cloudinaryConfigured(env)) return localOcr(buffer);

  let uploaded = null;
  try {
    try {
      uploaded = await cloudinaryUpload(dataUri, env, fetchImpl);
      const text = textFromCloudinary(uploaded);
      if (text) return text;
    } catch (err) {
      console.warn(`Cloudinary step failed: ${err.message}`);
    }
    return await localOcr(buffer);
  } finally {
    if (uploaded?.public_id) {
      try {
        await cloudinaryDestroy(uploaded.public_id, env, fetchImpl);
      } catch (err) {
        console.warn(`Cloudinary delete failed: ${err.message}`);
      }
    }
  }
}
