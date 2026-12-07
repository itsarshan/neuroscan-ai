/* Local development server: serves the site the way Vercel does. Every page address (/analyze, /research…) returns index.html,
   and the three serverless functions in api/ are run for real, so Nora's online answers and voice services can be tried before deploying.

     GROQ_API_KEY=your_key node training/dev_server.js          then open http://localhost:8000
     GROQ_API_KEY=… GEMINI_API_KEY=… node training/dev_server.js   also enables the experimental real-time voice
     node training/dev_server.js 8765 --fake-groq                used by the automated tests: Groq and Google are replaced by stand-ins.
                                                                 /__last shows the last request sent upstream, /__mode?m=fail|429|ok changes how the stand-in answers,
                                                                 /__keys?gemini=0|1 switches the Gemini key on and off, /__google?m=docs makes the stand-in refuse tokens that lock more than the documented fields.

   Without keys (and without --fake-groq) the site works and Nora answers from the device, as on a deployment with no keys.
   Never put a key in a file in this folder. */
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = +(process.argv.find(a => /^\d+$/.test(a)) || 8000), fake = process.argv.includes('--fake-groq');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
const ROUTES = ['/analyze', '/research', '/technology', '/about', '/team', '/privacy'];
let verSuffix = '';
let last = null, mode = 'ok', google = 'any', calls = { chat: 0, stt: 0, token: 0 };
if (fake) {
  process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || 'fake-key-for-tests';
  const headers = left => ({ get: k => ({ 'x-ratelimit-limit-requests': '1000', 'x-ratelimit-remaining-requests': String(left), 'x-ratelimit-reset-requests': '1m26s', 'x-ratelimit-limit-tokens': '8000', 'x-ratelimit-remaining-tokens': '7000', 'x-ratelimit-reset-tokens': '7s', 'retry-after': mode === '429' ? '30' : null }[k.toLowerCase()] || null) });
  global.fetch = async (url, opt) => {
    const u = String(url);
    if (u.includes('auth_tokens')) { calls.token++; last = { url: u, key: opt.headers['x-goog-api-key'] ? 'present' : 'missing', body: JSON.parse(opt.body) }; const cfg = last.body.liveConnectConstraints && last.body.liveConnectConstraints.config;
      if (google === 'docs' && cfg && (cfg.systemInstruction || cfg.tools)) return { ok: false, status: 400, headers: headers(1), json: async () => ({}) };      // a Google that only accepts the documented token fields
      return mode === '429' ? { ok: false, status: 429, headers: headers(0), json: async () => ({}) } : { ok: true, status: 200, headers: headers(1), json: async () => ({ name: 'auth_tokens/stand-in-token' }) }; }
    if (u.includes('/audio/transcriptions')) { calls.stt++; last = { url: u, authorization: opt.headers.Authorization ? 'present' : 'missing', fields: Array.from(opt.body.keys()), model: opt.body.get('model'), language: opt.body.get('language'), bytes: opt.body.get('file').size };
      if (mode === '429') return { ok: false, status: 429, headers: headers(0), json: async () => ({}) }; if (mode === 'fail') return { ok: false, status: 500, headers: headers(5), json: async () => ({}) };
      return { ok: true, status: 200, headers: headers(900), json: async () => ({ text: process.env.FAKE_TRANSCRIPT || 'open research' }) }; }
    calls.chat++; last = { url: u, authorization: opt.headers.Authorization ? 'present' : 'missing', body: JSON.parse(opt.body) };
    if (mode === 'fail') return { ok: false, status: 500, headers: headers(5), json: async () => ({}) };
    if (mode === '429') return { ok: false, status: 429, headers: headers(0), json: async () => ({}) };
    const m = last.body.messages, q = m[m.length - 1].content, hi = /Devanagari/.test(m[0].content), hg = /Hinglish/.test(m[0].content);
    return { ok: true, status: 200, headers: headers(mode === 'low' ? 150 : mode === 'verylow' ? 30 : 990), json: async () => ({ model: last.body.model, choices: [{ message: { content: `STAND-IN ANSWER ${hi ? 'हिंदी' : hg ? 'hinglish' : 'english'} turn ${m.length - 1}: you asked "${q}".\n\n- first **point**\n- second point` } }] }) };
  };
}
const fns = {}; for (const f of ['ask', 'transcribe', 'voice-token']) fns['/api/' + f] = require(path.join(root, 'api', f + '.js'));
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (fake && url.pathname === '/__last') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(last)); }
  if (fake && url.pathname === '/__calls') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(calls)); }
  if (fake && url.pathname === '/__version') { verSuffix = url.searchParams.get('s') || ''; return res.end(verSuffix); }      // pretend a new deployment: the cache name gets this suffix
  if (fake && url.pathname === '/__mode') { mode = url.searchParams.get('m') || 'ok'; return res.end(mode); }
  if (fake && url.pathname === '/__google') { google = url.searchParams.get('m') || 'any'; return res.end(google); }
  if (fake && url.pathname === '/__keys') { if (url.searchParams.get('gemini') === '1') process.env.GEMINI_API_KEY = 'fake-gemini-key'; else delete process.env.GEMINI_API_KEY; if (url.searchParams.get('groq') === '0') delete process.env.GROQ_API_KEY; else if (url.searchParams.get('groq') === '1') process.env.GROQ_API_KEY = 'fake-key-for-tests'; return res.end('ok'); }
  if (fns[url.pathname]) {
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 4e6) req.destroy(); });
    if (fake && url.pathname === '/api/voice-token') req.headers['x-forwarded-for'] = '10.0.' + ((calls.token >> 8) % 250) + '.' + (calls.token % 250);      // tests ask for many tokens in a minute; the per-address limit itself is checked in test_api.js
    return req.on('end', () => { try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = raw; }
      res.status = c => { res.statusCode = c; return res; }; res.json = j => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(j)); return res; };
      Promise.resolve(fns[url.pathname](req, res)).catch(() => { res.statusCode = 500; res.end('{}'); }); });
  }
  const pathname = ROUTES.includes(url.pathname.replace(/\/+$/, '')) ? '/index.html' : decodeURIComponent(url.pathname);     // the same rewrite as vercel.json
  let file = path.normalize(path.join(root, pathname));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => { if (err) { res.statusCode = 404; return res.end('not found'); } res.setHeader('Content-Type', path.basename(file) === 'manifest.json' ? 'application/manifest+json' : TYPES[path.extname(file)] || 'application/octet-stream'); if (/sw\.js$|precache\.js$|manifest\.json$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); if (verSuffix && /precache\.js$/.test(file)) data = Buffer.from(String(data).replace(/(NS_CACHE_VERSION = '[^']+)/, '$1' + verSuffix)); res.end(data); });
}).listen(port, () => console.log(`NeuroScan on http://localhost:${port}  ·  chat: ${fake ? 'stand-in (tests)' : process.env.GROQ_API_KEY ? 'Groq, key found' : 'off, no GROQ_API_KEY'}  ·  real-time voice: ${process.env.GEMINI_API_KEY ? 'Gemini key found' : 'off'}`));
