// Gemini relay (isi admin Vercel project ka function; naya project nahi).
// Jab Google Render server ki IP ko "User location is not supported" bole, backend Gemini call yahan se bhejta hai.
// Secret backend (private repo) me hai; yahan sirf uska SHA-256 hash, isliye public repo me rakhna safe hai.
import { createHash, timingSafeEqual } from 'node:crypto';

const GOOGLE = 'https://generativelanguage.googleapis.com';
const SECRET_HASH = Buffer.from('121c1ac91c5abff7e30929714fc23bf6b909622da0bcc693e214c47d661588b8', 'hex');
const ALLOWED = /^\/v1beta\/models(\/[\w.-]+:(generateContent|countTokens))?$/;

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  const given = createHash('sha256').update(String(req.headers['x-relay-secret'] || '')).digest();
  if (!timingSafeEqual(given, SECRET_HASH)) return res.status(401).json({ error: { message: 'relay: unauthorized' } });

  const url = new URL(req.url, 'http://x');
  const path = url.searchParams.get('__p') || '';
  url.searchParams.delete('__p');
  if (!ALLOWED.test(path)) return res.status(400).json({ error: { message: 'relay: path not allowed' } });
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: { message: 'relay: method not allowed' } });

  const qs = url.searchParams.toString();
  const body = req.method === 'POST' ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})) : undefined;
  try {
    const r = await fetch(`${GOOGLE}${path}${qs ? `?${qs}` : ''}`, {
      method: req.method,
      headers: { 'x-goog-api-key': String(req.headers['x-goog-api-key'] || ''), ...(body ? { 'content-type': 'application/json' } : {}) },
      body,
      signal: AbortSignal.timeout(55000),
    });
    res.status(r.status).setHeader('content-type', r.headers.get('content-type') || 'application/json');
    res.send(await r.text());
  } catch (e) {
    res.status(502).json({ error: { message: `relay: could not reach Google (${e.message})` } });
  }
}
