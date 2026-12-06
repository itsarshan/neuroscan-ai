/* Web Worker: loads the model once and runs every inference off the main thread, so the page never freezes.
   Messages in:  {type:'load'}   {type:'run', id, input: Float32Array(3*224*224)}
   Messages out: {type:'progress', loaded, total}  {type:'ready', ms, bytes}  {type:'step', id, i, n}
                 {type:'result', id, probs, cam, camClass, domain, ms}        {type:'error', id, message} */
importScripts('engine.js');
let model = null, W = null;

async function fetchWeights() {
  const base = new URL('../model/', self.location.href);
  try {                                            // normal hosts: binary file, with download progress
    const r = await fetch(new URL('model.bin', base));
    if (r.ok) {
      const total = Number(r.headers.get('content-length')) || model.n * 2;
      if (r.body && r.body.getReader) {
        const reader = r.body.getReader(), chunks = []; let loaded = 0;
        for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); loaded += value.length; postMessage({ type: 'progress', loaded, total }); }
        const all = new Uint8Array(loaded); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
        if (loaded === model.n * 2) return all.buffer;
      } else { const a = await r.arrayBuffer(); if (a.byteLength === model.n * 2) return a; }
    }
  } catch (e) { /* fall through */ }
  const r = await fetch(new URL('model.txt', base));   // fallback for hosts that cannot serve .bin: same weights as base64 text
  if (!r.ok) throw new Error('model weights not found');
  const b = atob((await r.text()).trim()), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
}

async function load() {
  const t0 = performance.now();
  const mj = await fetch(new URL('../model/model.json', self.location.href));
  if (!mj.ok) throw new Error('model.json not found');
  model = await mj.json();
  const buf = await fetchWeights();
  W = BTEngine.f16to32(new Uint16Array(buf));
  postMessage({ type: 'ready', ms: Math.round(performance.now() - t0), bytes: buf.byteLength, version: model.version });
}

/* ScanGuard domain score: logistic regression on the same 1,280 features the tumor model uses. */
function domainScore(feat) {
  const g = model.guard; if (!g) return null;
  let z = W[g.b]; for (let i = 0; i < g.inp; i++) z += feat[i] * W[g.w + i];
  return 1 / (1 + Math.exp(-z));
}

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') { if (!W) await load(); else postMessage({ type: 'ready', ms: 0, bytes: model.n * 2, version: model.version }); return; }
    if (m.type === 'run') {
      if (!W) throw new Error('model not loaded');
      const t0 = performance.now(); let last = 0;
      const r = await BTEngine.predict(model, W, m.input, (i, n) => { if (i - last >= 6 || i === n) { last = i; postMessage({ type: 'step', id: m.id, i, n }); } });
      const top = r.probs.indexOf(Math.max(...r.probs));
      const cam = BTEngine.gradcam(model, W, r, top);          // real Grad-CAM for the class the model chose
      postMessage({ type: 'result', id: m.id, probs: r.probs, cam: { d: cam.d, w: cam.w, h: cam.h }, camClass: top, domain: domainScore(r.feat), ms: Math.round(performance.now() - t0) });
    }
  } catch (err) { postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
};
