/* Hand-written neural-network inference engine (no libraries).
   Runs MobileNetV2 feature extraction + the trained classification head on plain Float32Arrays.
   Tensors are stored channel-first: data[c*H*W + y*W + x]. */
(function (root) {
  function f16to32(u16) {                       // weights are stored as 16-bit floats to halve the download
    const out = new Float32Array(u16.length);
    for (let i = 0; i < u16.length; i++) {
      const h = u16[i], s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
      out[i] = e === 0 ? s * f * 5.9604644775390625e-8 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * Math.pow(2, e - 15);
    }
    return out;
  }
  function conv(L, x, W) {
    const { k, s, g, cin, cout } = L, H = x.h, Wd = x.w;
    const pad = k === 3 ? 1 : 0, Ho = Math.floor((H + 2 * pad - k) / s) + 1, Wo = Math.floor((Wd + 2 * pad - k) / s) + 1;
    const out = new Float32Array(cout * Ho * Wo), X = x.d, hw = H * Wd, ohw = Ho * Wo;
    if (k === 1) {                               // pointwise: a matrix multiply over channels
      for (let o = 0; o < cout; o++) {
        const ob = o * ohw, wb = L.w + o * cin; out.fill(W[L.b + o], ob, ob + ohw);
        for (let c = 0; c < cin; c++) { const wv = W[wb + c], ib = c * hw; for (let p = 0; p < hw; p++) out[ob + p] += wv * X[ib + p]; }
      }
    } else {                                     // 3x3: full (first layer) or depthwise (g == cin)
      const cpg = cin / g;                       // input channels per group
      for (let o = 0; o < cout; o++) {
        const ob = o * ohw, bias = W[L.b + o], c0 = g === 1 ? 0 : o;
        for (let oy = 0; oy < Ho; oy++) for (let ox = 0; ox < Wo; ox++) {
          let acc = bias;
          for (let ci = 0; ci < cpg; ci++) {
            const ib = (c0 + ci) * hw, wb = L.w + (o * cpg + ci) * 9;
            for (let ky = 0; ky < 3; ky++) { const iy = oy * s + ky - 1; if (iy < 0 || iy >= H) continue;
              for (let kx = 0; kx < 3; kx++) { const ix = ox * s + kx - 1; if (ix < 0 || ix >= Wd) continue; acc += W[wb + ky * 3 + kx] * X[ib + iy * Wd + ix]; } }
          }
          out[ob + oy * Wo + ox] = acc;
        }
      }
    }
    if (L.relu6) for (let i = 0; i < out.length; i++) { const v = out[i]; out[i] = v < 0 ? 0 : v > 6 ? 6 : v; }
    return { d: out, c: cout, h: Ho, w: Wo };
  }
  /* input: Float32Array(3*224*224), already normalised. onStep(i, total) may return a promise (lets the page repaint). */
  async function predict(model, W, input, onStep) {
    const T = { input: { d: input, c: 3, h: 224, w: 224 } }, Ls = model.layers;
    for (let i = 0; i < Ls.length; i++) {
      const L = Ls[i];
      if (L.op === 'conv') T[L.dst] = conv(L, T[L.src], W);
      else if (L.op === 'add') { const a = T[L.a], b = T[L.b], d = new Float32Array(a.d.length); for (let j = 0; j < d.length; j++) d[j] = a.d[j] + b.d[j]; T[L.dst] = { d, c: a.c, h: a.h, w: a.w }; }
      else if (L.op === 'gap') { const x = T[L.src], hw = x.h * x.w, f = new Float32Array(x.c); for (let c = 0; c < x.c; c++) { let s = 0; for (let p = 0; p < hw; p++) s += x.d[c * hw + p]; f[c] = s / hw; } T.feat = f; }
      if (onStep) await onStep(i + 1, Ls.length);
    }
    const h = model.head, f = T.feat, hid = new Float32Array(h.hidden), z = new Float32Array(h.out);
    for (let j = 0; j < h.hidden; j++) hid[j] = W[h.b1 + j];
    for (let i = 0; i < h.inp; i++) { const v = f[i]; if (v === 0) continue; const wb = h.w1 + i * h.hidden; for (let j = 0; j < h.hidden; j++) hid[j] += v * W[wb + j]; }
    for (let k = 0; k < h.out; k++) z[k] = W[h.b2 + k];
    for (let j = 0; j < h.hidden; j++) { const v = hid[j]; if (v <= 0) continue; for (let k = 0; k < h.out; k++) z[k] += v * W[h.w2 + j * h.out + k]; }
    const mx = Math.max(...z); let sum = 0; const p = Array.from(z, v => Math.exp(v - mx)); p.forEach(v => sum += v);
    const gl = Ls.find(l => l.op === 'gap');
    return { probs: p.map(v => v / sum), feat: f, map: T[gl.src] };
  }
  /* Grad-CAM for class c. The head is  z = W2 . relu(W1 . f + b1) + b2  and f is the average of the last
     feature map A (1280 channels, 7x7). So dz_c/df_i = sum over active hidden units j of W1[i][j] * W2[j][c],
     and the heat at each position is relu( sum_i dz_c/df_i * A_i[position] ). Returns 49 values scaled 0..1. */
  function gradcam(model, W, r, c) {
    const h = model.head, f = r.feat, A = r.map, hw = A.h * A.w, act = [];
    for (let j = 0; j < h.hidden; j++) { let s = W[h.b1 + j]; for (let i = 0; i < h.inp; i++) s += f[i] * W[h.w1 + i * h.hidden + j]; if (s > 0) act.push(j); }
    const cam = new Float32Array(hw);
    for (let i = 0; i < h.inp; i++) {
      let a = 0; const wb = h.w1 + i * h.hidden;
      for (let k = 0; k < act.length; k++) a += W[wb + act[k]] * W[h.w2 + act[k] * h.out + c];
      if (a === 0) continue; const ib = i * hw;
      for (let q = 0; q < hw; q++) cam[q] += a * A.d[ib + q];
    }
    let mx = 0; for (let q = 0; q < hw; q++) { if (cam[q] < 0) cam[q] = 0; if (cam[q] > mx) mx = cam[q]; }
    if (mx > 0) for (let q = 0; q < hw; q++) cam[q] /= mx;
    return { d: cam, h: A.h, w: A.w };
  }
  const api = { f16to32, predict, gradcam };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BTEngine = api;
})(typeof self !== 'undefined' ? self : this);
