/* Speech to text for Nora's voice mode, used only in browsers that have no speech recogniser of their own.
   A short clip of what the visitor said is sent to Whisper at Groq and comes back as text. Nothing is stored here.

   GET  /api/transcribe -> { configured, model }
   POST /api/transcribe    { audio: "<base64>", mime: "audio/webm", lang: "en" | "hi" | "hg" }  ->  { text, model, limits }

   Uses the same GROQ_API_KEY as api/ask.js. The key never leaves the server. */
const { tooMany, ipOf, sameSite, readBody, groqLimits } = require('./_shared.js');
const MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const URL_STT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const LIMITS = { base64Chars: 1400000, perMinute: 15, timeoutMs: 9000 };     // about 1 MB of audio: 30 to 60 seconds of speech
const MIME = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'mp4', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.GROQ_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ configured: !!key, model: MODEL });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!key) return res.status(503).json({ error: 'no_key' });
  if (!sameSite(req)) return res.status(403).json({ error: 'forbidden' });
  if (tooMany('stt', ipOf(req), LIMITS.perMinute)) return res.status(429).json({ error: 'slow_down' });
  const body = readBody(req); if (!body) return res.status(400).json({ error: 'bad_json' });

  const mime = String(body.mime || '').split(';')[0].trim().toLowerCase(), ext = MIME[mime];
  if (!ext) return res.status(415).json({ error: 'unsupported_audio' });
  if (typeof body.audio !== 'string' || !body.audio.length) return res.status(400).json({ error: 'no_audio' });
  if (body.audio.length > LIMITS.base64Chars) return res.status(413).json({ error: 'too_long' });
  if (!/^[A-Za-z0-9+/]+=*$/.test(body.audio)) return res.status(400).json({ error: 'bad_audio' });
  const bytes = Buffer.from(body.audio, 'base64');
  if (bytes.length < 800) return res.status(400).json({ error: 'too_short' });

  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime }), 'speech.' + ext);
  form.append('model', MODEL);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  form.append('language', body.lang === 'hi' || body.lang === 'hg' ? 'hi' : 'en');

  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), LIMITS.timeoutMs);
  try {
    const resp = await fetch(URL_STT, { method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + key }, body: form });
    const limits = groqLimits(resp.headers);
    if (!resp.ok) { console.error('groq_stt_error', resp.status); return res.status(resp.status === 429 ? 429 : 502).json({ error: resp.status === 429 ? 'busy' : 'upstream_' + resp.status, limits }); }
    const data = await resp.json();
    return res.status(200).json({ text: String((data && data.text) || '').trim().slice(0, 600), model: MODEL, limits });
  } catch (e) {
    console.error('groq_stt_unreachable', e && e.name);
    return res.status(504).json({ error: 'timeout' });
  } finally { clearTimeout(timer); }
};
