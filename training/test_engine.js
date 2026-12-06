// Checks that the JavaScript engine reproduces the Python model. Needs reference files made by evaluate_export.py
// (/tmp/ref_in.bin, ref_p.bin, ref_y.bin). Run:  node training/test_engine.js
const fs = require('fs'), E = require('../js/engine.js');
const model = JSON.parse(fs.readFileSync(__dirname + '/../model/model.json')), b = fs.readFileSync(__dirname + '/../model/model.bin');
const W = E.f16to32(new Uint16Array(b.buffer, b.byteOffset, b.length / 2));
const rd = (p, T) => { const x = fs.readFileSync(p); return new T(x.buffer.slice(x.byteOffset, x.byteOffset + x.length)); };
const IN = rd('/tmp/ref_in.bin', Float32Array), P = rd('/tmp/ref_p.bin', Float32Array), Y = rd('/tmp/ref_y.bin', Int32Array);
(async () => { let maxd = 0, agree = 0, right = 0; const N = Y.length, t0 = Date.now();
  for (let i = 0; i < N; i++) { const r = await E.predict(model, W, IN.subarray(i * 150528, (i + 1) * 150528));
    const ref = Array.from(P.subarray(i * 4, i * 4 + 4)); r.probs.forEach((v, k) => maxd = Math.max(maxd, Math.abs(v - ref[k])));
    const a = r.probs.indexOf(Math.max(...r.probs)); if (a === ref.indexOf(Math.max(...ref))) agree++; if (a === Y[i]) right++; }
  console.log(`images ${N} | same answer as Python model ${agree}/${N} | correct ${right}/${N} | max score diff ${maxd.toFixed(4)} | ${((Date.now() - t0) / N).toFixed(0)} ms/image`); })();
