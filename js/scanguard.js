/* ScanGuard: input validation that runs BEFORE any reading is shown.
   1. File checks      - type (by its real signature, not just its name), completeness, size, can it be decoded.
   2. Image quality    - resolution, blank / low contrast, blur. Measured with the Canvas API.
   3. Domain check     - a small classifier on the model's own features: "does this look like a brain MRI
                         from our dataset?". Brightness or greyness alone cannot answer that, so we do not pretend they can.
   Each check is { id, label, status: 'pass' | 'warn' | 'fail', detail, v }. `detail` is the English sentence (used in
   the PDF); `v` holds the numbers so js/i18n.js can write the same sentence in Hindi or Hinglish.
   Any 'fail' means no tumor reading is shown. */
(function (root) {
  const NS = root.NS = root.NS || {};
  const C = (id, label, status, detail, v) => ({ id, label, status, detail, v: v || {} });

  async function checkFile(file) {
    const g = NS.config.guard, checks = [];
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47;
    const isJpg = head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF;
    checks.push(isPng || isJpg ? C('format', 'File format', 'pass', isPng ? 'PNG' : 'JPEG', { fmt: isPng ? 'PNG' : 'JPEG' })
      : C('format', 'File format', 'fail', 'Not a JPG or PNG image. Export the MRI slice as JPG or PNG and try again.'));
    if (isPng || isJpg) {                           // a file cut short still starts correctly, so also look for its end marker
      const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 64)).arrayBuffer()); let ended = false;
      for (let i = 0; i < tail.length - 1; i++) { if (isJpg && tail[i] === 0xFF && tail[i + 1] === 0xD9) ended = true; if (isPng && tail[i] === 0x49 && tail[i + 1] === 0x45 && tail[i + 2] === 0x4E && tail[i + 3] === 0x44) ended = true; }
      checks.push(ended ? C('integrity', 'File integrity', 'pass', 'Complete file') : C('integrity', 'File integrity', 'fail', 'The file is cut short or corrupted'));
    }
    const mb = file.size / 1048576, size = mb < 0.1 ? Math.round(file.size / 1024) + ' KB' : mb.toFixed(1) + ' MB';
    checks.push(mb <= g.maxFileMB ? C('size', 'File size', 'pass', size, { size })
      : C('size', 'File size', 'fail', size + ' is over the ' + g.maxFileMB + ' MB limit', { size, max: g.maxFileMB }));
    return checks;
  }
  const decodeCheck = ok => ok ? C('decode', 'Readable image', 'pass', 'Decoded without errors') : C('decode', 'Readable image', 'fail', 'The file is corrupted or is not a real image');

  function decode(url) {                         // resolves with an <img>, rejects if the file is corrupted
    return new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => bad(new Error('decode')); im.src = url; });
  }

  /* Resize exactly the way the training code did. Training used Pillow's BILINEAR resize, which for shrinking is a
     triangle filter whose width grows with the shrink factor. A browser's own drawImage() uses a different filter, and
     on borderline scans that difference was enough to change the reading, so the resize is done here by hand.
     src: RGBA bytes (sw x sh). Returns RGBA bytes (dw x dh). Horizontal pass first, then vertical, like Pillow. */
  function resizeLikeTraining(src, sw, sh, dw, dh) {
    const tri = x => { x = Math.abs(x); return x < 1 ? 1 - x : 0; };
    const coeffs = (inN, outN) => {
      const scale = inN / outN, fs = Math.max(scale, 1), support = fs, out = [];
      for (let xx = 0; xx < outN; xx++) {
        const center = (xx + 0.5) * scale; let lo = Math.floor(center - support + 0.5), hi = Math.floor(center + support + 0.5);
        if (lo < 0) lo = 0; if (hi > inN) hi = inN;
        const w = new Float32Array(hi - lo); let sum = 0;
        for (let x = 0; x < w.length; x++) { w[x] = tri((x + lo - center + 0.5) / fs); sum += w[x]; }
        for (let x = 0; x < w.length; x++) w[x] /= sum;
        out.push({ lo, w });
      }
      return out;
    };
    const cx = coeffs(sw, dw), cy = coeffs(sh, dh), mid = new Float32Array(dw * sh * 3), dst = new Uint8ClampedArray(dw * dh * 4);
    for (let y = 0; y < sh; y++) for (let xx = 0; xx < dw; xx++) {
      const c = cx[xx]; let r = 0, g = 0, b = 0;
      for (let k = 0; k < c.w.length; k++) { const i = (y * sw + c.lo + k) * 4, w = c.w[k]; r += src[i] * w; g += src[i + 1] * w; b += src[i + 2] * w; }
      const o = (y * dw + xx) * 3; mid[o] = Math.round(r); mid[o + 1] = Math.round(g); mid[o + 2] = Math.round(b);          // Pillow keeps 8-bit values between the two passes
    }
    for (let yy = 0; yy < dh; yy++) { const c = cy[yy];
      for (let x = 0; x < dw; x++) { let r = 0, g = 0, b = 0;
        for (let k = 0; k < c.w.length; k++) { const i = ((c.lo + k) * dw + x) * 3, w = c.w[k]; r += mid[i] * w; g += mid[i + 1] * w; b += mid[i + 2] * w; }
        const o = (yy * dw + x) * 4; dst[o] = Math.round(r); dst[o + 1] = Math.round(g); dst[o + 2] = Math.round(b); dst[o + 3] = 255; } }
    return dst;
  }

  /* The model's required preprocessing: stretch to 224 x 224 with the training resize, scale to 0-1, normalise with the
     ImageNet mean and standard deviation. `transform` is only used by the stability test (brightness / rotation variants). */
  function prepare(img, transform) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 224;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    let sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    const cap = Math.min(1, 2048 / Math.max(sw, sh));                       // very large uploads are first reduced by the browser to keep memory small
    sw = Math.max(1, Math.round(sw * cap)); sh = Math.max(1, Math.round(sh * cap));
    const full = document.createElement('canvas'); full.width = sw; full.height = sh;
    const fx = full.getContext('2d', { willReadFrequently: true }); fx.fillStyle = '#000'; fx.fillRect(0, 0, sw, sh); fx.imageSmoothingQuality = 'high'; fx.drawImage(img, 0, 0, sw, sh);
    cx.putImageData(new ImageData(resizeLikeTraining(fx.getImageData(0, 0, sw, sh).data, sw, sh, 224, 224), 224, 224), 0, 0);
    full.width = full.height = 1;                                            // release the full-size copy
    if (transform && transform.rotateDeg) {
      const t = document.createElement('canvas'); t.width = t.height = 224; t.getContext('2d').drawImage(cv, 0, 0);
      cx.fillStyle = '#000'; cx.fillRect(0, 0, 224, 224); cx.translate(112, 112); cx.rotate(transform.rotateDeg * Math.PI / 180); cx.drawImage(t, -112, -112); cx.setTransform(1, 0, 0, 1, 0, 0);
    }
    const id = cx.getImageData(0, 0, 224, 224), px = id.data, gain = transform && transform.brightness ? transform.brightness : 1;
    if (gain !== 1) { for (let i = 0; i < px.length; i += 4) { px[i] = Math.min(255, px[i] * gain); px[i + 1] = Math.min(255, px[i + 1] * gain); px[i + 2] = Math.min(255, px[i + 2] * gain); } cx.putImageData(id, 0, 0); }
    const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225], N = 50176, input = new Float32Array(3 * N);
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) input[c * N + i] = (px[i * 4 + c] / 255 - mean[c]) / std[c];
    return { canvas: cv, pixels: px, input };
  }

  /* Grey-level spread (blank / low contrast) and variance of the Laplacian (blur) on the 224 x 224 image. */
  function measure(px) {
    const N = 50176, g = new Float32Array(N); let sum = 0;
    for (let i = 0; i < N; i++) { g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += g[i]; }
    const mean = sum / N; let v = 0; for (let i = 0; i < N; i++) v += (g[i] - mean) * (g[i] - mean);
    let ls = 0, ls2 = 0, n = 0;
    for (let y = 1; y < 223; y++) for (let x = 1; x < 223; x++) { const i = y * 224 + x, L = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 224] - g[i + 224]; ls += L; ls2 += L * L; n++; }
    return { std: Math.sqrt(v / N), blur: ls2 / n - (ls / n) * (ls / n) };
  }

  function assessQuality(img, px) {
    const g = NS.config.guard, m = measure(px), side = Math.min(img.naturalWidth, img.naturalHeight), dims = img.naturalWidth + ' × ' + img.naturalHeight + ' px', checks = [];
    const std = m.std.toFixed(1), score = m.blur.toFixed(0);
    checks.push(side < g.minSideFail ? C('res', 'Resolution', 'fail', dims + ' is too small to analyze (minimum ' + g.minSideFail + ' px)', { dims, min: g.minSideFail })
      : side < g.minSideWarn ? C('res', 'Resolution', 'warn', dims + ' is below the ' + g.minSideWarn + ' px the model was trained on', { dims, min: g.minSideWarn })
      : C('res', 'Resolution', 'pass', dims, { dims }));
    checks.push(m.std < g.blankStdFail ? C('blank', 'Image content', 'fail', 'The image is blank or almost one flat colour')
      : m.std < g.lowContrastWarn ? C('blank', 'Image content', 'warn', 'Very low contrast (spread ' + std + ')', { std })
      : C('blank', 'Image content', 'pass', 'Contrast spread ' + std, { std }));
    checks.push(m.std < g.blankStdFail ? C('blur', 'Sharpness', 'fail', 'Cannot be measured on a blank image', { blank: 1 })
      : m.blur < g.blurFail ? C('blur', 'Sharpness', 'fail', 'Too blurred to analyze (score ' + score + ', minimum ' + g.blurFail + ')', { score, min: g.blurFail })
      : m.blur < g.blurWarn ? C('blur', 'Sharpness', 'warn', 'Softer than the training images (score ' + score + ')', { score })
      : C('blur', 'Sharpness', 'pass', 'Sharpness score ' + score, { score }));
    return checks;
  }

  function assessDomain(score) {
    const g = NS.config.guard;
    if (score == null) return C('domain', 'Brain MRI check', 'warn', 'Not available in this build', { na: 1 });
    const match = (score * 100).toFixed(1) + '%';
    return score < g.domainFail ? C('domain', 'Brain MRI check', 'fail', 'This does not look like the brain MRI images the model was trained on (match ' + match + ')', { match })
      : score < g.domainWarn ? C('domain', 'Brain MRI check', 'warn', 'Only partly resembles the training MRI images (match ' + match + ')', { match })
      : C('domain', 'Brain MRI check', 'pass', 'Resembles the training MRI images (match ' + match + ')', { match });
  }

  function summarise(checks) {
    const overall = checks.some(c => c.status === 'fail') ? 'fail' : checks.some(c => c.status === 'warn') ? 'warn' : 'pass';
    return { overall, checks };
  }
  NS.guard = { checkFile, decodeCheck, decode, prepare, resizeLikeTraining, measure, assessQuality, assessDomain, summarise };
})(typeof self !== 'undefined' ? self : this);
