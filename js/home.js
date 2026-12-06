/* Homepage only: the stippled hero figure, the scroll reveals and the two small demonstrations.
   Nothing here touches the model. The demos call the same ScanGuard and NeuroTrust functions the studio uses. */
(function () {
  'use strict';
  const NS = window.NS, $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- fig. 01: a stippled slice, drawn in code
     About 5,000 ink dots are placed by rejection sampling inside a brain-like outline. Dot density follows
     warped concentric contours, so folds appear without drawing a single line. A slow "scan line" passes
     down the figure and briefly enlarges the dots it crosses. It is an illustration, not data. */
  (function heroFigure() {
    const cv = $('heroFig'); if (!cv) return; const cx = cv.getContext('2d');
    let seed = 20261206; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    // smooth value noise on a small lattice
    const G = 24, lat = Array.from({ length: G * G }, rnd);
    const noise = (x, y) => { x = (x % G + G) % G; y = (y % G + G) % G; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), g = (i, j) => lat[(j % G) * G + (i % G)];
      return (g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx) * (1 - sy) + (g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx) * sy; };
    const pts = [];
    function build() {
      pts.length = 0; let tries = 0;
      while (pts.length < 5200 && tries++ < 400000) {
        const x = rnd() * 2 - 1, y = rnd() * 2 - 1, ax = 0.80 * (1 + 0.09 * y), by = 0.96;
        const d = Math.pow(Math.pow(Math.abs(x) / ax, 2.5) + Math.pow(Math.abs(y) / by, 2.5), 1 / 2.5);     // 0 at centre, 1 on the outline
        if (d > 1) continue;
        const cleft = Math.abs(x) < 0.012 + 0.05 * Math.max(0, Math.abs(y) - 0.55);                         // the gap between hemispheres
        if (cleft) continue;
        const n = noise(x * 3.1 + 7, y * 3.1 + 3), n2 = noise(x * 7.3 + 1, y * 7.3 + 9);
        const rings = 0.5 + 0.5 * Math.cos(6.2832 * (d * 4.6 + 1.25 * n + 0.3 * n2));
        const rim = d > 0.9 ? 1 : 0, core = d < 0.2 ? 0.25 : 1;
        const density = rim ? 0.95 : core * (0.05 + 0.95 * Math.pow(rings, 2.6));
        if (rnd() > density) continue;
        const fx = x - 0.34, fy = y + 0.22, focus = Math.exp(-(fx * fx + fy * fy) / 0.018);                  // one region the "model" attends to
        pts.push({ x, y, r: 0.55 + rnd() * 0.75 + (rim ? 0.25 : 0), a: 0.35 + rnd() * 0.5, focus, ph: rnd() * 6.28, sx: x + (rnd() - 0.5) * 1.6, sy: y + (rnd() - 0.5) * 1.6, dl: d * 700 + rnd() * 500 });
      }
    }
    build(); pts.sort((p, q) => p.y - q.y);                                            // sorted by height so the scan line can find its dots quickly
    let W = 0, H = 0, dpr = 1, base = null, t0 = null;
    function size() { const b = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, Math.round(b.width * dpr)); H = Math.max(1, Math.round(b.height * dpr)); cv.width = W; cv.height = H; base = null; }
    const geo = () => ({ s: Math.min(W / 2.06, H / 2.12), ox: W / 2, oy: H / 2, k: W / 760 });
    function dot(c, p, g, e, glow) {
      const px = g.ox + (p.sx + (p.x - p.sx) * e) * g.s, py = g.oy + (p.sy + (p.y - p.sy) * e) * g.s, r = (p.r * (1 + 0.55 * glow) + p.focus * 1.1) * g.k;
      c.fillStyle = p.focus > 0.35 ? `rgba(70,83,66,${Math.min(1, p.a + 0.4) * e})` : `rgba(24,24,24,${Math.min(1, p.a * (0.5 + 0.45 * glow)) * (0.15 + 0.85 * e)})`;
      if (r < 1.1) c.fillRect(px - r, py - r, r * 2, r * 2); else { c.beginPath(); c.arc(px, py, r, 0, 6.2832); c.fill(); }
    }
    function ring(c, g, a) { c.strokeStyle = `rgba(70,83,66,${0.75 * a})`; c.lineWidth = Math.max(1, g.k); c.beginPath(); c.arc(g.ox + 0.34 * g.s, g.oy - 0.22 * g.s, 0.2 * g.s * (1.25 - 0.25 * a), 0, 6.2832); c.stroke(); }
    /* Three phases. 1: dots gather (every dot is redrawn, about 2.7 s). 2: the settled figure is painted once into an
       off-screen picture. 3: each frame copies that picture and redraws only the few dots under the scan line. */
    function draw(t) {
      if (t0 === null && t > 0) t0 = t; const el = reduce || t0 === null ? 1e9 : t - t0, g = geo();
      cx.clearRect(0, 0, W, H);
      if (el < 2700) { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = Math.min(1, Math.max(0, (el - p.dl) / 1500)); dot(cx, p, g, 1 - Math.pow(1 - q, 3), 0); } ring(cx, g, Math.min(1, Math.max(0, (el - 2100) / 900))); return; }
      if (!base) { base = document.createElement('canvas'); base.width = W; base.height = H; const bc = base.getContext('2d'); for (let i = 0; i < pts.length; i++) dot(bc, pts[i], g, 1, 0); ring(bc, g, 1); }
      cx.drawImage(base, 0, 0); if (reduce) return;
      const scanY = -1.25 + ((el - 2700) * 0.00016 % 1) * 2.5; if (scanY < -1.2 || scanY > 1.2) return;
      let lo = 0, hi = pts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m].y < scanY - 0.2) lo = m + 1; else hi = m; }
      for (let i = lo; i < pts.length && pts[i].y < scanY + 0.2; i++) { const dy = pts[i].y - scanY, glow = Math.exp(-(dy * dy) / 0.006); if (glow > 0.05) dot(cx, pts[i], g, 1, glow); }
      cx.strokeStyle = 'rgba(70,83,66,.35)'; cx.lineWidth = Math.max(1, g.k); cx.beginPath(); cx.moveTo(g.ox - 0.95 * g.s, g.oy + scanY * g.s); cx.lineTo(g.ox + 0.95 * g.s, g.oy + scanY * g.s); cx.stroke();
    }
    let visible = true, raf = 0, last = 0;
    function loop(t) { raf = 0; if (!visible || document.hidden || $('view-home').hidden) return; if (t - last > (t0 !== null && t - t0 > 2700 ? 66 : 33)) { last = t; draw(t); } raf = requestAnimationFrame(loop); }   // 30 frames a second while gathering, 15 for the slow scan line
    function kick() { if (reduce) return draw(0); if (!raf) raf = requestAnimationFrame(loop); }
    size(); draw(reduce ? 0 : 0.001);
    if ('ResizeObserver' in window) new ResizeObserver(() => { size(); draw(performance.now()); }).observe(cv);
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) kick(); }).observe(cv);
    document.addEventListener('visibilitychange', kick); window.addEventListener('hashchange', () => setTimeout(() => { size(); kick(); }, 0)); kick();
  })();

  /* ---------------------------------------------------------------- section reveals (content is visible without them) */
  (function reveals() {
    const els = Array.from(document.querySelectorAll('.rv'));
    if (reduce || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('anim');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => io.observe(el));
    setTimeout(() => els.forEach(el => el.classList.add('in')), 4000);     // safety net: never leave content hidden
    window.addEventListener('hashchange', () => els.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }));
  })();

  /* ---------------------------------------------------------------- 01 / scanguard: real sharpness check on a public sample */
  (function scanguardDemo() {
    const cv = $('sgCanvas'), g = NS.config.guard; if (!cv) return; const cx = cv.getContext('2d');
    $('sgWarn').textContent = g.blurWarn; $('sgFail').textContent = g.blurFail;
    const img = new Image();
    function run() {
      const v = +$('sgBlur').value / 100, S = cv.width, small = Math.max(6, Math.round(S * Math.pow(1 - v, 2.2)));   // blur by shrinking then enlarging
      const t = document.createElement('canvas'); t.width = t.height = small; const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(img, 0, 0, small, small);
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(t, 0, 0, S, S);
      const prep = NS.guard.prepare(cv), check = NS.guard.assessQuality({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight }, prep.pixels).find(c => c.id === 'blur');
      const score = NS.guard.measure(prep.pixels).blur, el = $('sgVerdict');
      $('sgScore').textContent = score.toFixed(0);
      el.className = 'verdict-l ' + (check.status === 'pass' ? '' : check.status);
      el.textContent = check.status === 'pass' ? 'sharp enough. go ahead.' : check.status === 'warn' ? 'soft. the reading would be marked uncertain.' : 'too blurred. no reading is given.';
    }
    img.onload = run; $('sgBlur').addEventListener('input', () => { if (img.complete && img.naturalWidth) run(); });
    fetch('samples/sample-meningioma.jpg').then(r => r.blob()).then(b => { img.src = URL.createObjectURL(b); }).catch(() => { $('sgVerdict').textContent = 'the sample image could not be loaded.'; });
  })();

  /* ---------------------------------------------------------------- 02 / neurotrust: illustrative scores through the real decision rules */
  (function neurotrustDemo() {
    const C = NS.config.classes, t = NS.config.trust; if (!$('ntMix')) return;
    $('ntBars').innerHTML = C.map((c, i) => `<div><span>${c.toLowerCase()}</span><i id="ntB${i}"></i><b id="ntV${i}">–</b></div>`).join('');
    $('ntRule').textContent = `dashed line: ${Math.round(t.topMin * 100)}%. a type is named only above it. the threshold was tuned on validation data.`;
    function run() {
      const m = +$('ntMix').value / 100, probs = [0.97 * (1 - m), 0.97 * m, 0.02, 0.01];                    // made-up scores, labelled as illustrative
      const d = NS.trust.decide(probs, { overall: 'pass', checks: [] }), el = $('ntVerdict');
      probs.forEach((p, i) => { $('ntB' + i).style.setProperty('--w', (p * 100).toFixed(1) + '%'); $('ntV' + i).textContent = (p * 100).toFixed(0) + '%'; });
      el.className = 'verdict-l ' + (d.state === 'available' ? '' : 'warn');
      el.textContent = d.state === 'available' ? 'prediction available: ' + C[d.top].toLowerCase() + '.' : 'tumor-like features detected. exact classification is uncertain.';
    }
    $('ntMix').addEventListener('input', run); run();
  })();

  /* ---------------------------------------------------------------- fig. 02: dots that never leave the frame (privacy illustration) */
  (function privacyFigure() {
    const cv = $('privFig'); if (!cv) return; const cx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, seed = 77;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const N = 150, P = Array.from({ length: N }, () => ({ x: 0.2 + rnd() * 0.6, y: 0.2 + rnd() * 0.6, vx: (rnd() - 0.5) * 0.0011, vy: (rnd() - 0.5) * 0.0011, r: 0.8 + rnd() * 1.6 }));
    const L = 0.12, R = 0.88;                                                   // the frame, as fractions of the canvas
    function size() { const b = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = cv.width = Math.max(1, Math.round(b.width * dpr)); H = cv.height = Math.max(1, Math.round(b.height * dpr)); }
    function draw(step) {
      cx.clearRect(0, 0, W, H); const k = W / 420;
      cx.strokeStyle = 'rgba(173,188,159,.85)'; cx.lineWidth = Math.max(1, k); const rr = 0.07 * W;
      cx.beginPath(); cx.roundRect ? cx.roundRect(L * W, L * H, (R - L) * W, (R - L) * H, rr) : cx.rect(L * W, L * H, (R - L) * W, (R - L) * H); cx.stroke();
      for (const p of P) {
        if (step) { p.x += p.vx; p.y += p.vy; if (p.x < L + 0.03 || p.x > R - 0.03) p.vx *= -1; if (p.y < L + 0.03 || p.y > R - 0.03) p.vy *= -1; }
        cx.fillStyle = 'rgba(241,242,234,.85)'; cx.beginPath(); cx.arc(p.x * W, p.y * H, p.r * k, 0, 6.2832); cx.fill();
      }
      cx.setLineDash([3 * k, 5 * k]); cx.strokeStyle = 'rgba(173,188,159,.5)'; cx.beginPath(); cx.moveTo(R * W, 0.5 * H); cx.lineTo(W, 0.5 * H); cx.stroke(); cx.setLineDash([]);   // the path out, unused
    }
    let vis = false, raf = 0, last = 0;
    function loop(t) { raf = 0; if (!vis || document.hidden || $('view-home').hidden) return; if (t - last > 33) { last = t; draw(true); } raf = requestAnimationFrame(loop); }
    const kick = () => { if (reduce) return draw(false); if (!raf) raf = requestAnimationFrame(loop); };
    size(); draw(false);
    if ('ResizeObserver' in window) new ResizeObserver(() => { size(); draw(false); }).observe(cv);
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) kick(); }).observe(cv); else { vis = true; kick(); }
    document.addEventListener('visibilitychange', kick); window.addEventListener('hashchange', () => setTimeout(() => { size(); kick(); }, 0));
  })();

  /* ---------------------------------------------------------------- 03 / neuroedge: mirror the model's real loading state */
  (function edgeStatus() {
    const src = $('modelTxt'), out = $('edgeModel'); if (!src || !out) return;
    const sync = () => { const s = src.textContent; out.textContent = /ready/i.test(s) ? s.replace(/^model ready · /i, 'loaded on this device · ') : /could not/i.test(s) ? 'could not be loaded' : s.toLowerCase(); };
    new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true }); sync();
  })();
})();
