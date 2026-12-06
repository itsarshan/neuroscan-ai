/* Local development server: serves the site AND runs api/ask.js the way Vercel does, so Nora's online answers can be tried before deploying.

     GROQ_API_KEY=your_key node training/dev_server.js          then open http://localhost:8000
     node training/dev_server.js 8765 --fake-groq                used by the automated tests: Groq is replaced by a stand-in that
                                                                 echoes the question, and the last request is shown at /__last

   Without GROQ_API_KEY (and without --fake-groq) the site works and Nora answers from the device, as on a deployment with no key. */
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = +(process.argv.find(a => /^\d+$/.test(a)) || 8000), fake = process.argv.includes('--fake-groq');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
let last = null, mode = 'ok';
if (fake) {
  process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || 'fake-key-for-tests';
  global.fetch = async (url, opt) => {
    last = { url, authorization: opt.headers.Authorization ? 'present' : 'missing', body: JSON.parse(opt.body) };
    if (mode === 'fail') return { ok: false, status: 500, json: async () => ({}) };
    const m = last.body.messages, q = m[m.length - 1].content, hi = /Devanagari/.test(m[0].content), hg = /Hinglish/.test(m[0].content);
    return { ok: true, status: 200, json: async () => ({ model: last.body.model, choices: [{ message: { content: `STAND-IN ANSWER ${hi ? 'हिंदी' : hg ? 'hinglish' : 'english'} turn ${m.length - 1}: you asked "${q}".\n\n- first **point**\n- second point` } }] }) };
  };
}
const ask = require(path.join(root, 'api', 'ask.js'));
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (fake && url.pathname === '/__last') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(last)); }
  if (fake && url.pathname === '/__mode') { mode = url.searchParams.get('m') || 'ok'; return res.end(mode); }
  if (url.pathname === '/api/ask') {
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 1e5) req.destroy(); });
    return req.on('end', () => { try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = raw; }
      res.status = c => { res.statusCode = c; return res; }; res.json = j => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(j)); return res; };
      Promise.resolve(ask(req, res)).catch(() => { res.statusCode = 500; res.end('{}'); }); });
  }
  let file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => { if (err) { res.statusCode = 404; return res.end('not found'); } res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(data); });
}).listen(port, () => console.log(`NeuroScan on http://localhost:${port}  ·  Nora online answers: ${fake ? 'stand-in (tests)' : process.env.GROQ_API_KEY ? 'Groq, key found' : 'off, no GROQ_API_KEY'}`));
