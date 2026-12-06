// Runs the SHIPPED browser engine (float16 weights, js/engine.js, js/trust.js, ScanGuard weights) over the 455 test images
// and reports the same figures as the Python evaluation. Inputs are preprocessed by Python (PIL); the browser's own
// canvas resize is not part of this check. Needs /tmp/test_in.bin and /tmp/test_y.bin.  Run: node training/eval_shipped_engine.js
const fs = require('fs'); global.self = global; const E = require('../js/engine.js'); require('../js/config.js'); require('../js/trust.js');
const model = JSON.parse(fs.readFileSync(__dirname + '/../model/model.json')), b = fs.readFileSync(__dirname + '/../model/model.bin');
const W = E.f16to32(new Uint16Array(b.buffer, b.byteOffset, b.length / 2)), yb = fs.readFileSync('/tmp/test_y.bin'), Y = new Int32Array(yb.buffer, yb.byteOffset, yb.length / 4);
const fd = fs.openSync('/tmp/test_in.bin', 'r'), N = Y.length, buf = Buffer.alloc(150528 * 4), ok = { overall: 'pass', checks: [] };
(async () => { let right = 0, det = 0, conf = 0, confRight = 0, wrongFlag = 0, wrong = 0, s1dec = 0, s1right = 0, guardPass = 0, tp = 0, fn = 0, tn = 0, fp = 0;
  for (let i = 0; i < N; i++) { fs.readSync(fd, buf, 0, buf.length, i * buf.length); const x = new Float32Array(buf.buffer, buf.byteOffset, 150528);
    const r = await E.predict(model, W, x), raw = r.probs, top = raw.indexOf(Math.max(...raw)), p = NS.trust.calibrate(raw), d = NS.trust.decide(p, ok);
    const g = model.guard; let z = W[g.b]; for (let k = 0; k < g.inp; k++) z += r.feat[k] * W[g.w + k]; if (1 / (1 + Math.exp(-z)) >= NS.config.guard.domainWarn) guardPass++;
    const isT = Y[i] !== 2, saysT = top !== 2; if (isT && saysT) tp++; else if (isT) fn++; else if (saysT) fp++; else tn++;
    if (top === Y[i]) right++; else wrong++; if (isT === saysT) det++;
    if (d.state === 'available') { conf++; if (top === Y[i]) confRight++; } else if (top !== Y[i]) wrongFlag++;
    if (d.stage1.status !== 'uncertain') { s1dec++; if ((d.stage1.status === 'positive') === isT) s1right++; } }
  console.log(JSON.stringify({ images: N, four_class_correct: right, detection_correct: det, sensitivity: [tp, tp + fn], specificity: [tn, tn + fp], confident_readings: conf, confident_and_correct: confRight, errors_total: wrong, errors_flagged_uncertain: wrongFlag, stage1_decided: s1dec, stage1_correct: s1right, scanguard_accepts_mri: guardPass }, null, 1)); })();
