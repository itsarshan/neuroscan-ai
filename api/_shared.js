/* Helpers shared by the three serverless functions (ask, transcribe, voice-token).
   A file whose name starts with "_" is not turned into an address by Vercel; it is only loaded by the others. */

/* A small per-instance rate limit. Serverless instances come and go, so this is a courtesy limit, not a guarantee. */
const hits = new Map();
function tooMany(bucket, ip, perMinute) {
  const key = bucket + ':' + ip, now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(key, list);
  if (hits.size > 1000) hits.clear();
  return list.length > perMinute;
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

/* Only this site's own pages may call the functions. */
function sameSite(req) {
  const origin = req.headers.origin, host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch (e) { return false; }
}
function readBody(req) {
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch (e) { return null; } }
  return body && typeof body === 'object' ? body : {};
}
/* Groq reports the account's remaining allowance in response headers. Pass the numbers on to the page so it can show them.
   Only numbers and durations are copied; nothing here identifies the account or the key. */
function groqLimits(headers) {
  const get = k => (headers && typeof headers.get === 'function' ? headers.get(k) : null), num = k => { const v = get(k); return v == null || v === '' || isNaN(+v) ? null : +v; };
  const out = { limitRequests: num('x-ratelimit-limit-requests'), remainingRequests: num('x-ratelimit-remaining-requests'), resetRequests: get('x-ratelimit-reset-requests') || null,
    limitTokens: num('x-ratelimit-limit-tokens'), remainingTokens: num('x-ratelimit-remaining-tokens'), resetTokens: get('x-ratelimit-reset-tokens') || null, retryAfter: num('retry-after') };
  return Object.values(out).some(v => v != null) ? out : null;
}
module.exports = { tooMany, ipOf, sameSite, readBody, groqLimits };
