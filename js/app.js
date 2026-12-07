/* NeuroScan AI: page logic. Sections are in the order a scan moves through the app:
   routing and shell -> model worker -> ScanGuard -> analysis -> results -> viewer -> tools (stability, compare,
   assistant, session) -> report -> offline. Every result shown comes from the real model in js/worker.js. */
(function () {
  'use strict';
  const NS = window.NS, CFG = NS.config, C = CFG.classes, NT = CFG.NO_TUMOR;
  const $ = id => document.getElementById(id), $$ = sel => Array.from(document.querySelectorAll(sel));
  const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SAMPLES = { glioma: 'Sample A', meningioma: 'Sample B', pituitary: 'Sample C', notumor: 'Sample D' };
  const sampleUrl = {};                       // key -> blob URL (kept for the whole visit)
  let cur = null;                             // the scan in the viewer
  let history = [];                           // this session only, in memory
  let lang = 'en', busy = false, modelReady = false, modelInfo = null;
  const I = NS.i18n, T = (k, v) => I.t(k, v);                     // T('key') = that text in the chosen interface language

  /* ------------------------------------------------------------------ shell */
  function toast(msg, ms = 3200) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms); }
  /* Pages. One HTML file holds every page, and moving between them never reloads it, so the loaded model, the open scan
     and a running conversation with Nora all survive navigation. Each page still has its own address (/analyze, /research…):
     vercel.json sends those addresses to index.html, and the service worker does the same offline.
     Where the host cannot do that (a plain file server, the chat preview) <meta name="ns-router"> is "hash" and addresses look like #analyze. */
  const VIEWS = { home: 'Home', studio: 'Analyze', research: 'Research', technology: 'Technology', about: 'About', team: 'Team', privacy: 'Privacy' };
  const PATHS = { home: '/', studio: '/analyze', research: '/research', technology: '/technology', about: '/about', team: '/team', privacy: '/privacy' };
  const HASHMODE = ((document.querySelector('meta[name="ns-router"]') || {}).content !== 'path') || location.protocol === 'file:';
  const viewOfName = n => (n === 'analyze' ? 'studio' : VIEWS[n] ? n : null);
  const viewOfPath = p => { p = p.replace(/\/+$/, '') || '/'; return Object.keys(PATHS).find(k => PATHS[k] === p) || null; };
  let curView = null; const scrolls = {};
  function show(v, restore) {
    if (curView) scrolls[curView] = window.scrollY;
    curView = v; document.documentElement.dataset.view = v;
    $$('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
    $$('[data-nav]').forEach(a => { if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = v === 'home' ? 'neuroscan.ai' : VIEWS[v].toLowerCase() + ' · neuroscan.ai';
    $('mainNav').classList.remove('open'); $('menuBtn').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, restore ? (scrolls[v] || 0) : 0);
    if (v === 'home') previewRun(previewKey);
    if (v === 'research') researchFigure();
    window.dispatchEvent(new Event('ns:route'));
  }
  function jumpTo(id) { const t = id && $(id); if (t) setTimeout(() => t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60); return !!t; }
  /* go to a page (and optionally to a section on it) without reloading */
  function go(v, jump) {
    if (!VIEWS[v]) return false;
    if (v !== curView) {
      if (HASHMODE) { location.hash = v === 'studio' ? 'analyze' : v; if (curView !== v) show(v); }
      else { window.history.pushState({ v }, '', PATHS[v]); show(v); }
    } else if (!jump) window.scrollTo({ top: 0, behavior: 'smooth' });
    if (jump) jumpTo(jump);
    return true;
  }
  function route(restore) {
    const fromHash = viewOfName(location.hash.slice(1));
    if (HASHMODE) return show(fromHash || 'home', restore);
    if (fromHash) window.history.replaceState({ v: fromHash }, '', PATHS[fromHash]);      // old links such as /#analyze keep working
    show(fromHash || viewOfPath(location.pathname) || 'home', restore);
  }
  window.addEventListener('popstate', () => route(true));
  window.addEventListener('hashchange', () => { const v = viewOfName(location.hash.slice(1)); if (v && (v !== curView || !HASHMODE)) route(); });
  document.addEventListener('click', e => {
    const el = e.target.closest('a[href], [data-jump]'); if (!el || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const href = el.getAttribute('href'), v = href && href.charAt(0) === '/' ? viewOfPath(href) : null;
    if (v) { e.preventDefault(); go(v, el.dataset.jump); } else if (!href && el.dataset.jump) jumpTo(el.dataset.jump);
  });
  $('menuBtn').addEventListener('click', () => { const o = $('mainNav').classList.toggle('open'); $('menuBtn').setAttribute('aria-expanded', o); });
  /* the team section (About) and its short preview (Home), both built from js/team.js */
  (function renderTeam() {
    const t = NS.TEAM, title = t.heading.map((l, i) => `<span${i ? ' class="l2"' : ''}>${esc(l)}</span>`).join('');
    $('teamTitle').innerHTML = title; $('teamTitleHome').innerHTML = title; $('teamLine').textContent = t.line;
    $('team-list').innerHTML = t.members.map(m => `<li class="tm rv"><div class="tm-photo"><img src="${esc(m.photo)}" alt="Portrait of ${esc(m.name)}" width="800" height="960" loading="lazy" decoding="async"></div>
      <h3>${esc(m.name)}</h3><p class="tm-role"><span aria-hidden="true">${esc(m.no)}</span> ${esc(m.role)}</p><p class="tm-about">${esc(m.about)}</p></li>`).join('');
    $('teamStrip').innerHTML = t.members.map(m => `<li><div class="tm-photo"><img src="${esc(m.photo)}" alt="Portrait of ${esc(m.name)}" width="800" height="960" loading="lazy" decoding="async"></div><p><b>${esc(m.name)}</b><span>${esc(m.role)}</span></p></li>`).join('');
  })();
  $('appVer').textContent = 'v' + CFG.appVersion + ' · model ' + CFG.modelVersion;

  /* ------------------------------------------------------------------ model worker */
  let worker = null, seq = 0; const waiting = new Map(); let chain = Promise.resolve();
  function startWorker() {
    try { worker = new Worker('js/worker.js'); } catch (e) { return modelFailed('This browser blocked the background worker.'); }
    worker.onmessage = ev => {
      const m = ev.data;
      if (m.type === 'progress') { $('modelBar').style.width = Math.min(100, 100 * m.loaded / m.total) + '%'; $('modelTxt').textContent = 'Downloading model ' + (m.loaded / 1e6).toFixed(1) + ' of ' + (m.total / 1e6).toFixed(1) + ' MB'; }
      else if (m.type === 'ready') { modelReady = true; modelInfo = m; $('modelBar').style.width = '100%'; $('modelTxt').textContent = 'model ready · ' + (m.bytes / 1e6).toFixed(1) + ' MB · ' + m.version; $('modelStatus').classList.add('ready'); $('ntVer').textContent = m.version; $('rVer').textContent = m.version; refreshAnalyze(); previewRun(previewKey); researchFigure(); }
      else if (m.type === 'step') { const w = waiting.get(m.id); if (w && w.onStep) w.onStep(m.i, m.n); }
      else if (m.type === 'result') { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w.resolve(m); } }
      else if (m.type === 'error') { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w.reject(new Error(m.message)); } else modelFailed(m.message); }
    };
    worker.onerror = () => modelFailed('The model worker could not start.');
    worker.postMessage({ type: 'load' });
  }
  function modelFailed(why) { $('modelTxt').textContent = 'Model could not be loaded. ' + why + ' Open the site through a web server, not as a local file.'; $('pvWait').textContent = 'Model unavailable'; }
  /* one inference at a time, in order; the input buffer is transferred, so no copy is kept on the page */
  function infer(input, onStep) {
    const job = () => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve: m => { m.rawProbs = m.probs; m.probs = NS.trust.calibrate(m.probs); resolve(m); }, reject, onStep }); worker.postMessage({ type: 'run', id, input }, [input.buffer]); });   // every score shown is the calibrated one; rawProbs keeps the model's own output
    const p = chain.then(job, job); chain = p.catch(() => {}); return p;
  }

  /* ------------------------------------------------------------------ ScanGuard + loading an image */
  const ICON = { pass: '✓', warn: '!', fail: '×', pending: '…' };
  function renderChecks(checks) {
    lastChecks = checks;
    $('checks3').innerHTML = $('checks').innerHTML = checks.map(c => { const x = c.status === 'pending' ? { label: T('chk.domain'), detail: T('chk.domain.pending') } : I.check(c);
      return `<li class="${c.status}"><span class="ic" aria-hidden="true">${ICON[c.status]}</span><b>${esc(x.label)}</b><span>${esc(x.detail)}<span class="sr"> (${c.status})</span></span></li>`; }).join('');
  }
  let lastChecks = [], lastAn = null;
  /* three stages, one visible at a time: 1 upload, 2 analyze, 3 understand */
  function setStage(n) {
    [1, 2, 3].forEach(i => { $('stage' + i).hidden = i !== n; });
    $$('#steps li').forEach((li, i) => { if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); li.classList.toggle('done', i + 1 < n); });
    $$('.step-jump').forEach(b => { b.disabled = n !== 3; });
    if (!$('view-studio').hidden) window.scrollTo(0, 0);
  }
  function showViewer(on) { setStage(on ? 2 : 1); }
  /* stage 2 headline and sentence, given as translation keys so they can be re-written when the language changes */
  function an(headKey, detailKey, cls) { lastAn = [headKey, detailKey, cls]; $('anHead').textContent = T(headKey); $('anHead').className = 'h-mid' + (cls ? ' ' + cls : ''); $('anDetail').textContent = detailKey ? T(detailKey) : ''; }
  function refreshAnalyze() {
    const ok = modelReady && cur && cur.img && cur.fileOk && !cur.decision && !busy;
    $('analyzeBtn').disabled = !ok;
    $('analyzeBtn').textContent = T(!modelReady ? 'btn.loading' : busy ? 'btn.analyzing' : 'btn.analyze');
    $('analyzeBtn').hidden = !!(cur && cur.decision && cur.decision.state === 'unable') || !!(cur && !cur.fileOk && cur.checks.length);
  }
  async function openBlob(blob, name, isSample) {
    if (busy) return;
    releaseCur();
    cur = { name, isSample: !!isSample, checks: [], fileOk: false };
    showViewer(true); resetView(); clearResults(); $('fname').textContent = name; an('an.checking');
    $('imgA').removeAttribute('src'); $('imgB').removeAttribute('src'); $('prevImg').removeAttribute('src'); clearHeat($('heat'));
    cur.checks = await NS.guard.checkFile(blob); renderChecks(cur.checks);
    if (cur.checks.some(c => c.status === 'fail')) return unable('an.noneFile');
    cur.url = isSample ? sampleUrl[isSample] : URL.createObjectURL(blob);
    try { cur.img = await NS.guard.decode(cur.url); }
    catch (e) { cur.checks.push(NS.guard.decodeCheck(false)); renderChecks(cur.checks); return unable('an.noneCorrupt'); }
    cur.checks.push(NS.guard.decodeCheck(true));
    $('imgA').src = cur.url; $('imgB').src = cur.url; $('prevImg').src = cur.url;
    const prep = NS.guard.prepare(cur.img); cur.thumb = thumbOf(prep.canvas);
    cur.checks = cur.checks.concat(NS.guard.assessQuality(cur.img, prep.pixels));
    renderChecks(cur.checks.concat([{ id: 'domain', label: 'Brain MRI check', status: 'pending', detail: 'Runs during analysis' }]));
    if (cur.checks.some(c => c.status === 'fail')) return unable('an.noneGuard');
    cur.fileOk = true; refreshAnalyze();
    an('an.ready', 'an.readyD');
  }
  function unable(msg) {
    cur.quality = NS.guard.summarise(cur.checks); cur.decision = NS.trust.decide([0, 0, 0, 0], cur.quality);
    setStage(2); an('an.none', msg, 'fail'); renderDecision(); refreshAnalyze(); if (cur.thumb) pushHistory();
  }
  function thumbOf(canvas) { const t = document.createElement('canvas'); t.width = t.height = 80; t.getContext('2d').drawImage(canvas, 0, 0, 80, 80); return t.toDataURL('image/jpeg', 0.75); }
  function releaseCur() { if (cur && cur.url && !cur.isSample && !history.some(h => h.url === cur.url)) URL.revokeObjectURL(cur.url); if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  async function openSample(key) {
    if (!sampleUrl[key]) return toast('The sample image is not available yet.');
    const blob = await fetch(sampleUrl[key]).then(r => r.blob());
    await openBlob(blob, SAMPLES[key] + ' (public test-set scan)', key);
    if (cur && cur.fileOk) analyze();
  }

  /* ------------------------------------------------------------------ analysis */
  async function analyze() {
    if (!cur || !cur.fileOk || busy || !modelReady) return;
    busy = true; refreshAnalyze(); an('an.reading', 'an.readingD'); $('stageProg').hidden = false; $('stageBar').style.width = '0%'; $('stageProgTxt').textContent = T('prog.prep');
    try {
      const prep = NS.guard.prepare(cur.img);
      const res = await infer(prep.input, (i, n) => { $('stageBar').style.width = (100 * i / n) + '%'; $('stageProgTxt').textContent = T('prog.layer', { i, n }); });
      cur.result = res;
      cur.checks = cur.checks.filter(c => c.id !== 'domain').concat([NS.guard.assessDomain(res.domain)]);
      cur.quality = NS.guard.summarise(cur.checks); renderChecks(cur.checks);
      cur.decision = NS.trust.decide(res.probs, cur.quality, CFG.trust, cur.stability);
      renderDecision(); pushHistory();
      if (cur.decision.state === 'unable') { clearHeat($('heat')); an('an.none', 'an.noneDomain', 'fail'); }
      else { drawHeat($('heat'), res.cam, cur.img); setStage(3); }
    } catch (e) { setMain('unable', 'Analysis failed', 'The model stopped with an error: ' + e.message + '. Reload the page and try again.'); an('an.failed', 'an.failedD', 'fail'); }
    $('stageProg').hidden = true; busy = false; refreshAnalyze();
  }

  /* ------------------------------------------------------------------ results panel */
  function setMain(state, head, detail, reasons) {
    const label = T('st.' + state);
    $('stBadge').className = 'note st-state ' + (state === 'none' ? '' : state); $('stBadge').textContent = label;
    $('resMain').className = 'st-res ' + (state === 'none' ? '' : state);
    $('resHead').textContent = head; $('resDetail').textContent = detail;
    const r = $('reasons'); r.hidden = !(reasons && reasons.length); r.innerHTML = (reasons || []).map(x => `<li>${esc(x)}</li>`).join('');
  }
  function clearResults() {
    setMain('none', '', '');
    $('s1Tag').textContent = '–'; $('s1Fill').style.width = '0'; $('s1Val').textContent = '–'; $('qTxt').textContent = '–'; $('s1Fill').parentElement.classList.remove('uncertain');
    $('s2Tag').textContent = '–'; $('s2Txt').textContent = 'Shown when stage 1 finds tumor-like features.'; $('dist').innerHTML = '';
    $('ntTop').textContent = '–'; $('ntMargin').textContent = '–'; $('ntStab').textContent = T('stab.na'); $('ntMs').textContent = '–';
    $('pdfBtn').disabled = $('pdfBtn2').disabled = true; $('speakBtn').disabled = true; $('stabBtn').disabled = true;
    $('stabOut').innerHTML = '';
  }
  /* the decision from NeuroTrust, worded in the chosen language (the English originals stay on the object for the PDF) */
  function loc(d) {
    const cls = i => T('cls.' + i), reasons = (d.codes || []).map(c => c.k === 'quality' || c.k === 'failed' ? T('r.' + c.k, I.check(c.check)) : T('r.' + c.k, c));
    if (d.state === 'unable') return { head: T('head.unable'), detail: T('d.unable'), reasons };
    const neg = d.stage1.status === 'negative', s1u = d.stage1.status === 'uncertain', amb = d.stage2.status === 'ambiguous';
    const detail = amb ? T('d.ambiguous') : s1u ? T('d.s1unc') : neg ? T('d.negative') : T('d.typed', { c: cls(d.top).toLowerCase() });
    const head = d.state === 'available' ? (neg ? T('head.none') : cls(d.top)) : amb ? T('head.typeUnc') : s1u ? T('head.unc') : T('head.low', { x: neg ? T('head.none') : cls(d.top) });
    return { head, detail, reasons };
  }
  function renderDecision() {
    const d = cur.decision, r = cur.result, L = loc(d);
    setMain(d.state, L.head, L.detail, L.reasons);
    $('pdfBtn').disabled = $('pdfBtn2').disabled = false; $('speakBtn').disabled = false;
    if (d.state === 'unable') {          // never show a tumor reading for an input that failed validation
      $('s1Tag').textContent = 'Not run'; $('s1Fill').style.width = '0'; $('s1Val').textContent = 'Not shown'; $('s2Tag').textContent = 'Not run';
      $('s2Txt').textContent = 'Class scores are hidden because the input failed validation.'; $('dist').innerHTML = '';
      $('ntTop').textContent = '–'; $('ntMargin').textContent = '–'; $('ntMs').textContent = r ? r.ms + ' ms' : '–'; $('stabBtn').disabled = true; return;
    }
    $('s1Tag').textContent = T('s1.' + d.stage1.status);
    $('s1Fill').style.width = pct(d.tumorScore); $('s1Fill').parentElement.classList.toggle('uncertain', d.stage1.status === 'uncertain'); $('s1Val').textContent = pct(d.tumorScore); $('qTxt').textContent = cur.quality.overall === 'pass' ? T('q.pass', { n: cur.checks.length }) : T('q.warn');
    $('s2Tag').textContent = d.stage2.status === 'typed' ? T('cls.' + d.stage2.cls) : T('s2.' + d.stage2.status); $('s2Txt').textContent = L.detail;
    $('dist').innerHTML = C.map((c, i) => `<div class="${i === d.top ? 'top' : ''}"><span>${T('cls.' + i)}</span><i style="--w:${(r.probs[i] * 100).toFixed(1)}%"></i><b>${pct(r.probs[i])}</b></div>`).join('');
    $('ntTop').textContent = pct(d.topScore) + ' (' + T('cls.' + d.top) + ') · raw ' + pct(Math.max(...r.rawProbs)); $('ntMargin').textContent = pct(d.margin); $('ntMs').textContent = r.ms + ' ms';
    $('ntStab').textContent = T(cur.stability ? (cur.stability.consistent ? 'stab.ok' : 'stab.bad') : 'stab.na'); $('stabBtn').disabled = false;
    $('paneBTag').textContent = 'Grad-CAM · ' + T('cls.' + r.camClass).toLowerCase();
  }

  /* ------------------------------------------------------------------ Grad-CAM drawing + viewer */
  const RAMP = [[106, 27, 154], [216, 67, 90], [246, 166, 35], [255, 243, 163]];
  function heatColor(v) {                     // v in 0..1 -> [r,g,b,a]; low influence stays transparent
    if (v < 0.3) return [0, 0, 0, 0];
    const t = (v - 0.3) / 0.7 * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP[i], b = RAMP[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 255 * Math.min(1, 0.25 + 0.85 * (v - 0.3) / 0.7)];
  }
  function clearHeat(cv) { cv.width = cv.width; }
  function drawHeat(cv, cam, img) {
    const sc = Math.min(1, 384 / Math.max(img.naturalWidth, img.naturalHeight));
    cv.width = Math.max(8, Math.round(img.naturalWidth * sc)); cv.height = Math.max(8, Math.round(img.naturalHeight * sc));
    const t = document.createElement('canvas'); t.width = cam.w; t.height = cam.h; const id = t.getContext('2d').createImageData(cam.w, cam.h);
    for (let i = 0; i < cam.d.length; i++) { const c = heatColor(cam.d[i]); id.data[i * 4] = c[0]; id.data[i * 4 + 1] = c[1]; id.data[i * 4 + 2] = c[2]; id.data[i * 4 + 3] = c[3]; }
    t.getContext('2d').putImageData(id, 0, 0);
    const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(t, 0, 0, cv.width, cv.height);
  }
  const view = { z: 1, tx: 0, ty: 0, mode: 'overlay' };
  function applyView() {
    const st = $('stage'); st.style.setProperty('--z', view.z); st.style.setProperty('--tx', view.tx + 'px'); st.style.setProperty('--ty', view.ty + 'px');
    st.classList.toggle('zoomed', view.z > 1); $('zoomTxt').textContent = Math.round(view.z * 100) + '%';
  }
  function resetView() { view.z = 1; view.tx = 0; view.ty = 0; applyView(); }
  function zoom(by) { view.z = Math.min(5, Math.max(1, +(view.z * by).toFixed(2))); if (view.z === 1) { view.tx = 0; view.ty = 0; } clampPan(); applyView(); }
  function clampPan() { const p = $$('#stage .pane').find(x => x.offsetWidth > 0), w = p ? p.clientWidth : 400, h = p ? p.clientHeight : 400, mx = (view.z - 1) * w / 2, my = (view.z - 1) * h / 2; view.tx = Math.max(-mx, Math.min(mx, view.tx)); view.ty = Math.max(-my, Math.min(my, view.ty)); }
  $('zoomIn').addEventListener('click', () => zoom(1.25)); $('zoomOut').addEventListener('click', () => zoom(0.8)); $('zoomReset').addEventListener('click', resetView);
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => {
    view.mode = b.dataset.mode; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('stage').className = 'stage mode-' + view.mode + (view.z > 1 ? ' zoomed' : ''); clampPan(); applyView();
  }));
  $('opacity').addEventListener('input', e => $('stage').style.setProperty('--heat', e.target.value / 100));
  (function pan() {
    let drag = null; const st = $('stage');
    st.addEventListener('pointerdown', e => { if (view.z <= 1) return; drag = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (!drag) return; view.tx = drag.tx + e.clientX - drag.x; view.ty = drag.ty + e.clientY - drag.y; clampPan(); applyView(); });
    ['pointerup', 'pointercancel'].forEach(n => st.addEventListener(n, () => { drag = null; }));
    st.addEventListener('keydown', e => { if (view.z <= 1) return; const k = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key]; if (k) { e.preventDefault(); view.tx += k[0]; view.ty += k[1]; clampPan(); applyView(); } });
  })();

  /* ------------------------------------------------------------------ stability test (optional) */
  async function stabilityTest() {
    if (!cur || !cur.result || busy || cur.decision.state === 'unable') return;
    busy = true; refreshAnalyze(); $('stabBtn').disabled = true; $('stabOut').innerHTML = '<p class="note">running two more readings…</p>';
    try {
      const variants = [{ name: 'Original', probs: cur.result.probs, ms: cur.result.ms }];
      for (const v of [{ name: 'Brightness +' + Math.round((CFG.stability.brightness - 1) * 100) + '%', t: { brightness: CFG.stability.brightness } }, { name: 'Rotated ' + CFG.stability.rotateDeg + '°', t: { rotateDeg: CFG.stability.rotateDeg } }]) {
        const r = await infer(NS.guard.prepare(cur.img, v.t).input); variants.push({ name: v.name, probs: r.probs, ms: r.ms });
      }
      const s = NS.trust.stabilityVerdict(variants, CFG.trust); cur.stability = s; cur.stabilityRuns = variants;
      $('stabOut').innerHTML = `<div class="scroll-x"><table class="tbl compact"><thead><tr><th class="l">Version</th><th class="l">Top class</th>${C.map(c => `<th>${c}</th>`).join('')}<th>Time</th></tr></thead><tbody>` +
        variants.map((v, i) => `<tr><th class="l">${v.name}</th><td class="l">${C[s.tops[i]]}</td>${v.probs.map(p => `<td>${pct(p)}</td>`).join('')}<td>${v.ms} ms</td></tr>`).join('') + '</tbody></table></div>' +
        `<div class="verdict ${s.consistent ? 'good' : 'bad'}"><b>${s.consistent ? 'Consistent prediction' : 'Inconsistent prediction'}.</b> Class agreement: ${s.agree ? 'all three agree' : 'the top class changed'}. Largest score change: ${pct(s.maxShift)} (limit ${pct(CFG.trust.stabilityMaxShift)}).</div><p class="fine">Consistency does not establish correctness. A model can be consistently wrong.</p>`;
      cur.decision = NS.trust.decide(cur.result.probs, cur.quality, CFG.trust, s); renderDecision(); pushHistory(true);
    } catch (e) { $('stabOut').innerHTML = '<p class="empty">The stability test failed: ' + esc(e.message) + '</p>'; }
    busy = false; refreshAnalyze(); $('stabBtn').disabled = false;
  }
  $('stabBtn').addEventListener('click', stabilityTest);

  /* ------------------------------------------------------------------ multi-scan comparison (optional) */
  let cmpRows = [];
  async function compare(items) {             // items: [{blob, name, sample}]
    if (busy) return toast(T('t.wait')); if (!modelReady) return toast('The model is still loading.');
    if (items.length > CFG.maxCompare) { toast('Only the first ' + CFG.maxCompare + ' images are used.'); items = items.slice(0, CFG.maxCompare); }
    busy = true; refreshAnalyze(); cmpRows.forEach(r => { if (r.url && !r.sample) URL.revokeObjectURL(r.url); }); cmpRows = [];
    for (let k = 0; k < items.length; k++) {
      $('cmpOut').innerHTML = `<p class="note">reading image ${k + 1} of ${items.length}…</p>`;
      const it = items[k], row = { name: it.name, sample: it.sample }; cmpRows.push(row);
      try {
        let checks = await NS.guard.checkFile(it.blob);
        if (!checks.some(c => c.status === 'fail')) {
          row.url = it.sample ? sampleUrl[it.sample] : URL.createObjectURL(it.blob);
          try { row.img = await NS.guard.decode(row.url); } catch (e) { checks.push(NS.guard.decodeCheck(false)); }
        }
        if (row.img) {
          const prep = NS.guard.prepare(row.img); row.thumb = thumbOf(prep.canvas); checks = checks.concat(NS.guard.assessQuality(row.img, prep.pixels));
          if (!checks.some(c => c.status === 'fail')) { row.result = await infer(prep.input); checks.push(NS.guard.assessDomain(row.result.domain)); }
        }
        row.checks = checks; row.quality = NS.guard.summarise(checks); row.decision = NS.trust.decide(row.result ? row.result.probs : [0, 0, 0, 0], row.quality);
      } catch (e) { row.decision = { state: 'unable', headline: 'Unable to analyze', reasons: [e.message] }; }
    }
    busy = false; refreshAnalyze(); renderCompare();
  }
  function renderCompare() {
    const read = cmpRows.filter(r => r.decision.state !== 'unable'), tops = read.map(r => r.decision.top);
    const counts = C.map((_, i) => tops.filter(t => t === i).length), best = counts.indexOf(Math.max(...counts));
    const agree = read.length < 2 ? 'Fewer than two images could be read, so there is nothing to compare.' : counts[best] === read.length ? `All ${read.length} readable images share the top class ${C[best]}.` : `The readings disagree: ${C.map((c, i) => counts[i] ? counts[i] + ' ' + c : '').filter(Boolean).join(', ')}.`;
    $('cmpOut').innerHTML = `<div class="scroll-x"><table class="tbl compact"><thead><tr><th class="l">Image</th><th class="l">Status</th><th class="l">Top class</th><th>Tumor score</th>${C.map(c => `<th>${c}</th>`).join('')}<th>Time</th><th></th></tr></thead><tbody>` +
      cmpRows.map((r, i) => { const d = r.decision, ok = d.state !== 'unable';
        return `<tr><th class="l"><span class="row">${r.thumb ? `<img class="thumb" src="${r.thumb}" alt="">` : ''}<span>${esc(r.name.length > 22 ? r.name.slice(0, 20) + '…' : r.name)}</span></span></th><td class="l"><span class="badge ${d.state}">${{ available: 'Available', uncertain: 'Uncertain', unable: 'Unable' }[d.state]}</span></td><td class="l">${ok ? C[d.top] : '–'}</td><td>${ok ? pct(d.tumorScore) : '–'}</td>${C.map((_, j) => `<td>${ok ? pct(r.result.probs[j]) : '–'}</td>`).join('')}<td>${r.result ? r.result.ms + ' ms' : '–'}</td><td>${r.img ? `<button class="btn sm" type="button" data-open="${i}">Open</button>` : ''}</td></tr>`; }).join('') +
      `</tbody></table></div><div class="verdict ${read.length > 1 && counts[best] === read.length ? 'good' : 'bad'}">${agree}</div><p class="fine">Open shows an image and its heatmap in the viewer. Images are read separately; this is not a validated 3D analysis.</p>`;
    $$('[data-open]').forEach(b => b.addEventListener('click', () => restore(cmpRows[+b.dataset.open])));
  }
  $('cmpBtn').addEventListener('click', () => $('cmpIn').click());
  $('cmpIn').addEventListener('change', e => { const fs = Array.from(e.target.files).map(f => ({ blob: f, name: f.name })); e.target.value = ''; if (fs.length) compare(fs); });
  $('cmpSamples').addEventListener('click', async () => { const items = []; for (const k of Object.keys(SAMPLES)) if (sampleUrl[k]) items.push({ blob: await fetch(sampleUrl[k]).then(r => r.blob()), name: SAMPLES[k], sample: k }); compare(items); });

  /* ------------------------------------------------------------------ session history */
  function pushHistory(update) {
    if (!cur || !cur.thumb) return;
    if (update || history[0] === cur) { renderHistory(); return; }
    const all = [cur].concat(history.filter(h => h !== cur)); history = all.slice(0, 8);
    all.slice(8).forEach(h => { if (h.url && !h.isSample && !h.sample && h !== cur) URL.revokeObjectURL(h.url); h.img = null; h.result = null; });   // scans that fall off the list are released
    renderHistory();
  }
  function renderHistory() {
    $('hist').innerHTML = '';
    history.forEach(h => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hb';
      b.innerHTML = `<img src="${h.thumb}" alt=""><span><b>${esc(h.decision.headline)}</b><span>${esc(h.name.length > 24 ? h.name.slice(0, 22) + '…' : h.name)}</span></span>`;
      b.addEventListener('click', () => restore(h)); $('hist').appendChild(b); });
  }
  function restore(h) {                       // re-open a scan already analyzed in this session, without re-running the model
    if (busy || !h.img) return; releaseCur();
    cur = h.checks && h.decision && 'fileOk' in h ? h : Object.assign(h, { fileOk: true, isSample: h.sample || h.isSample });
    resetView(); clearResults(); $('fname').textContent = cur.name; $('imgA').src = cur.url; $('imgB').src = cur.url; $('prevImg').src = cur.url;
    renderChecks(cur.checks || []); clearHeat($('heat')); renderDecision();
    if (cur.decision.state === 'unable') { setStage(2); an('an.none', 'an.noneStopped', 'fail'); } else { if (cur.result) drawHeat($('heat'), cur.result.cam, cur.img); setStage(3); }
    refreshAnalyze(); if (!history.includes(cur)) pushHistory();
  }
  $('clearBtn').addEventListener('click', () => {
    if (busy) return toast(T('t.wait'));
    releaseCur(); history.concat(cmpRows).forEach(h => { if (h.url && !h.isSample && !h.sample) URL.revokeObjectURL(h.url); });
    history = []; cmpRows = []; cur = null; renderHistory(); renderChecks([]); clearResults(); showViewer(false);
    $('cmpOut').innerHTML = ''; noraReset(); $('fileIn').value = '';
    ['imgA', 'imgB', 'prevImg'].forEach(id => $(id).removeAttribute('src')); clearHeat($('heat'));      // nothing of the scan is left in the page
    toast(T('t.cleared'));
  });

  /* ------------------------------------------------------------------ nora, the assistant
     One chat panel for every screen. Three kinds of answer, and each is labelled in the chat:
       1. quick questions, and questions about the visitor's own result: answered here from the built-in notes
          (js/assistant.js). The online model never sees a scan or a result, so it could not answer those.
       2. any other typed or spoken question, when the site is online: sent as text to /api/ask (Groq).
       3. offline, switched off, or the service fails: back to the built-in notes.
     Only messages from kind 2 are kept in `convo`, so a result explained on the device is never sent later as chat history. */
  let pendingConfirm = null;
  const INTRO = $('askLog').innerHTML, SCAN_TOPICS = ['meaning', 'uncertain', 'donts'];
  const nora = { open: false, online: true, api: 'unknown', model: '', convo: [], downAt: 0, lastFocus: null, checking: null };
  try { if (localStorage.getItem('ns-nora-online') === '0') nora.online = false; } catch (e) { /* stays on for this visit */ }
  $('noraOnline').checked = nora.online;
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  function speak(text, l, restart) {
    if (!synth) return toast(T('t.novoice'));
    try {
      if (synth.speaking) { synth.cancel(); if (!restart) return; }
      const want = l === 'hi' ? 'hi' : 'en', u = new SpeechSynthesisUtterance(text), vs = synth.getVoices();
      const v = vs.find(x => x.lang && x.lang.toLowerCase().startsWith(want + '-in')) || vs.find(x => x.lang && x.lang.toLowerCase().startsWith(want));
      if (v) u.voice = v; u.lang = v ? v.lang : (want === 'hi' ? 'hi-IN' : 'en-IN'); u.rate = 0.95; synth.speak(u);
    } catch (e) { toast(T('t.novoice')); }
  }
  function noraStatus() {
    const k = !nora.online ? 'off' : !navigator.onLine ? 'offline' : nora.api === 'ready' ? 'online' : nora.api === 'nokey' ? 'nokey' : nora.api === 'quota' ? 'quota' : nora.api === 'down' ? 'down' : 'checking';
    $('noraStatus').textContent = T('nora.s.' + k, { model: nora.model }); $('noraStatus').dataset.state = k;
  }
  /* asks the server whether online answers are set up. No visitor data is sent. */
  function noraCheck() {
    if (!nora.online || !navigator.onLine) { noraStatus(); return Promise.resolve(); }
    if (nora.checking) return nora.checking;
    nora.api = 'unknown'; noraStatus();
    nora.checking = fetch('api/ask', { cache: 'no-store' }).then(r => r.status === 404 ? { configured: false } : r.ok ? r.json() : null).then(j => {
      if (j && typeof j.configured === 'boolean') { nora.api = j.configured ? 'ready' : 'nokey'; nora.model = j.model || ''; } else { nora.api = 'down'; nora.downAt = Date.now(); }
    }).catch(() => { nora.api = 'down'; nora.downAt = Date.now(); }).then(() => { nora.checking = null; noraStatus(); });
    return nora.checking;
  }
  async function noraCanGoOnline() {
    if (!nora.online || !navigator.onLine) return false;
    if (nora.api === 'unknown' || ((nora.api === 'down' || nora.api === 'quota') && Date.now() - nora.downAt > 60000)) await noraCheck();   // after a failure, try again a minute later
    return nora.api === 'ready';
  }
  function addMsg(cls, html, speakText, source) {
    const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html;
    if (speakText || source) { const w = document.createElement('div'); w.className = 'who';
      if (source) { const sp = document.createElement('span'); sp.textContent = source; w.appendChild(sp); }
      if (speakText) { const b = document.createElement('button'); b.type = 'button'; b.textContent = T('ask.listen'); const l = lang; b.addEventListener('click', () => speak(speakText, l)); w.appendChild(b); }
      d.appendChild(w); }
    if (cls === 'u' && window.innerHeight < 760) $('noraQuick').open = false;      // small screens: fold the quick questions away so the answer has room
    $('askLog').appendChild(d); $('askLog').scrollTop = $('askLog').scrollHeight; return d;
  }
  /* turns the model's plain text (with optional "- " bullets and **bold**) into safe markup: everything is escaped first */
  function rich(text) {
    const inline = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '$1'); let html = '', list = [];
    const flush = () => { if (list.length) { html += '<ul>' + list.map(x => `<li>${x}</li>`).join('') + '</ul>'; list = []; } };
    String(text).split('\n').forEach(raw => { const l = raw.trim(); if (!l) return flush(); const m = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (m) list.push(inline(m[1])); else { flush(); html += `<p>${inline(l.replace(/^#+\s*/, ''))}</p>`; } });
    flush(); return html;
  }
  function answerTopic(topic) {
    const a = NS.assistant.answer(topic, lang, cur && cur.decision ? cur.decision : null);
    addMsg('a', (a.text ? `<p>${esc(a.text)}</p>` : '') + (a.list ? '<ul>' + a.list.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '') + `<p class="fine">${esc(a.note)}</p>`, a.speak, T('nora.src.local'));
    return a.speak;
  }
  async function askFree(q, spoken) {
    q = String(q).trim().slice(0, 600); if (!q) return ''; addMsg('u', `<p>${esc(q)}</p>`);
    const topic = NS.assistant.match(q), aloud = t => { if (spoken === true && t) speak(t, lang, true); return t || ''; };
    /* 1. is it a request to operate the site? Decided on this device by a fixed list of phrases; no language model is asked. */
    const cmd = NS.commands ? NS.commands.parse(q, appState()) : null;
    if (cmd) { const r = await runAction(cmd.action, cmd.args); if (r.silent) return aloud(r.text); addMsg('a', `<p>${esc(r.text)}</p>`, r.text, T(r.ok ? 'nora.src.action' : 'nora.src.local')); return aloud(r.text); }
    if (topic && SCAN_TOPICS.includes(topic) && cur && cur.decision) return aloud(answerTopic(topic));     // about this visitor's result: stays on the device
    if (await noraCanGoOnline()) {
      const wait = addMsg('a', `<p class="fine">${esc(T('nora.thinking'))}</p>`), asked = lang;
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000), messages = nora.convo.concat({ role: 'user', content: q }).slice(-9);
        const r = await fetch('api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ lang: asked, page: curView === 'studio' ? 'analyze' : curView, messages }) });   // text only: no image, no result
        clearTimeout(t); const j = await r.json().catch(() => null); usageNote('groq', r.status, j && j.limits); if (!r.ok || !j || !j.answer) throw (j && j.error) || r.status;
        wait.remove(); nora.convo.push({ role: 'user', content: q }, { role: 'assistant', content: j.answer }); nora.convo = nora.convo.slice(-8);   // short history: fewer tokens per request nora.model = j.model || nora.model; noraStatus();
        const plain = j.answer.replace(/[*#`]/g, '');
        addMsg('a', rich(j.answer) + `<p class="fine">${esc(NS.assistant.note(asked))}</p>`, plain, T('nora.src.online', { model: nora.model })); return aloud(plain);
      } catch (e) { wait.remove(); nora.api = e === 'no_key' ? 'nokey' : (e === 'busy' || e === 'slow_down' || e === 429) ? 'quota' : 'down'; nora.downAt = Date.now(); noraStatus(); renderUsage(); }
    }
    if (topic) return aloud(answerTopic(topic));
    const f = NS.assistant.fallback(lang); addMsg('a', `<p>${esc(f)}</p>`, f, T('nora.src.local')); return aloud(f);
  }
  function renderQuestions() {
    $('qgrid').innerHTML = ''; NS.assistant.TOPICS.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = NS.assistant.LABEL[lang][t];
      b.addEventListener('click', () => { addMsg('u', `<p>${esc(b.textContent)}</p>`); answerTopic(t); }); $('qgrid').appendChild(b); });
  }
  function noraReset() { $('askLog').innerHTML = INTRO; I.apply($('askLog')); nora.convo = []; pendingConfirm = null; if (synth) synth.cancel(); }
  const noraRest = () => [document.querySelector('header.top'), $('main'), document.querySelector('footer'), document.querySelector('.nora-fab')].filter(Boolean);
  function noraOpen(topic) {
    if (!nora.open) {
      nora.open = true; nora.lastFocus = document.activeElement; $('nora').hidden = false; $('noraShade').hidden = false; document.documentElement.classList.add('nora-on');
      noraRest().forEach(el => { el.inert = true; });                       // keyboard and screen readers stay inside the panel while it is open
      if (nora.api === 'unknown' || nora.api === 'down') noraCheck(); else noraStatus();
      loadNoraParts(); renderUsage();
      if (window.innerHeight < 560) $('noraQuick').open = false;
      $('askIn').focus({ preventScroll: true });
    }
    if (topic && cur && cur.decision) { addMsg('u', `<p>${esc(NS.assistant.LABEL[lang][topic])}</p>`); answerTopic(topic); }
  }
  function noraClose() {
    if (!nora.open) return; nora.open = false; $('nora').hidden = true; $('noraShade').hidden = true; document.documentElement.classList.remove('nora-on');
    noraRest().forEach(el => { el.inert = false; }); if (synth) synth.cancel();
    if (nora.lastFocus && nora.lastFocus.focus) nora.lastFocus.focus({ preventScroll: true });
  }
  $$('[data-nora-open]').forEach(b => b.addEventListener('click', () => noraOpen(b.dataset.noraTopic)));
  $('noraClose').addEventListener('click', noraClose); $('noraShade').addEventListener('click', noraClose); $('noraNew').addEventListener('click', () => { noraReset(); $('askIn').focus(); });
  $('nora').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); return noraClose(); }
    if (e.key !== 'Tab') return;                                           // browsers without `inert`: keep Tab inside the panel
    const f = Array.from($('nora').querySelectorAll('button, input, summary, a[href]')).filter(x => !x.hidden && !x.disabled && x.offsetParent !== null); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  $('noraOnline').addEventListener('change', e => { nora.online = e.target.checked; try { localStorage.setItem('ns-nora-online', nora.online ? '1' : '0'); } catch (err) { /* this visit only */ } if (nora.online) noraCheck(); else noraStatus(); });
  window.addEventListener('online', () => { if (nora.open) noraCheck(); }); window.addEventListener('offline', noraStatus);
  /* one language switch for the studio and the assistant: static labels, the current checks and result, and the chat */
  function setLang(l, save) {
    lang = I.lang = l; $$('[data-lang]').forEach(x => x.setAttribute('aria-pressed', x.dataset.lang === l)); $('view-studio').lang = $('nora').lang = l === 'hi' ? 'hi' : 'en';
    I.apply($('view-studio')); I.apply($('nora')); I.apply($('voice')); $('voice').lang = $('nora').lang; noraStatus(); renderUsage(); window.dispatchEvent(new Event('ns:lang')); $('ruleTxt').textContent = T('rule.text', { top: pct(CFG.trust.topMin, 0) });
    renderQuestions(); renderChecks(lastChecks); refreshAnalyze(); if (lastAn) an.apply(null, lastAn);
    if (cur && cur.decision) renderDecision(); else clearResults();
    if (save) try { localStorage.setItem('ns-lang', l); } catch (e) { /* preference lasts for this visit only */ }
  }
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang, true)));
  $('askForm').addEventListener('submit', e => { e.preventDefault(); const q = $('askIn').value.trim(); if (!q) return; $('askIn').value = ''; askFree(q); });
  /* voice input: the browser's own speech recogniser turns speech into text; a spoken question gets a spoken answer */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) { const mic = $('micBtn'); let rec = null; mic.hidden = false;
    const end = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); mic.textContent = T('btn.mic'); };
    mic.addEventListener('click', () => {
      if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } return end(); }
      if (!navigator.onLine) return toast(T('t.miconline'));
      try { rec = new SR(); rec.lang = lang === 'en' ? 'en-IN' : 'hi-IN'; rec.onresult = ev => { const t = ev.results[0][0].transcript; end(); if (t) askFree(t, true); }; rec.onerror = () => { end(); toast(T('t.micfail')); }; rec.onend = end;
        mic.setAttribute('aria-pressed', 'true'); mic.textContent = T('nora.listening'); rec.start(); }
      catch (e) { end(); toast(T('t.micfail')); } }); }
  /* ------------------------------------------------------------------ what Nora may do on the site
     A fixed allowlist. Typed and spoken commands (js/commands.js) and Gemini Live function calls (js/voice-live.js) can only
     name one of these, with arguments checked here. Nothing else on the page can be reached, and no text from a language
     model is ever run as code. Each action reports success only after the site has actually done the thing. */
  const hasResult = () => !!(cur && cur.decision && cur.decision.state !== 'unable');
  const waitFor = (test, ms) => new Promise(res => { const t0 = Date.now(), tick = () => (test() ? res(true) : Date.now() - t0 > ms ? res(false) : setTimeout(tick, 120)); tick(); });
  const SAMPLE_KEYS = ['glioma', 'meningioma', 'pituitary', 'notumor'], say = (ok, key, vars, extra) => Object.assign({ ok, key, vars }, extra);
  function appState() {
    return { page: curView === 'studio' ? 'analyze' : curView, lang, hasImage: !!cur, analyzed: !!(cur && cur.decision), usable: hasResult(), heatmap: view.mode !== 'original', zoom: view.z,
      canReport: !!(cur && cur.decision) && !$('pdfBtn').disabled, busy, modelReady, confirming: !!pendingConfirm, speaking: !!(synth && synth.speaking) };
  }
  const ACTIONS = {
    navigateToPage(a) { const v = viewOfName(a.page); if (!v) return say(false, 'x.unknownPage'); go(v, a.section && $(a.section) ? a.section : undefined); return say(curView === v, 'nav.' + (v === 'studio' ? 'analyze' : v)); },
    goBack() { if (window.history.length < 2) return say(false, 'x.noBack'); window.history.back(); return say(true, 'back'); },
    scrollPage(a) { const d = a.dir, h = window.innerHeight * 0.8, y0 = window.scrollY; window.scrollTo({ top: d === 'top' ? 0 : d === 'bottom' ? document.documentElement.scrollHeight : y0 + (d === 'up' ? -h : h), behavior: 'smooth' });
      return say(true, 'scroll.' + (d === 'top' || d === 'up' || d === 'bottom' ? d : 'down'), null, { quiet: true }); },
    showAccuracy() { go('research', 'rs6'); return say(curView === 'research', 'accuracy'); },
    showTeam(a) { go('team'); return say(curView === 'team', null, null, { text: NS.TEAM.answer(lang, a && typeof a.topic === 'string' ? a.topic.slice(0, 80) : '') }); },                    // names and roles come from js/team.js, nothing else
    showSamples() { if (busy) return say(false, 'x.busy'); go('studio'); if (cur) return say(false, 'x.scanOpen'); jumpTo('stage1'); return say(true, 'samples'); },
    async selectSample(a) {
      const key = SAMPLE_KEYS.includes(a.key) ? a.key : null; if (!key) return say(false, 'x.noSample');
      if (busy) return say(false, 'x.busy'); if (!modelReady) return say(false, 'x.modelLoading');
      go('studio'); await openSample(key); const done = await waitFor(() => !busy && cur && cur.isSample && cur.url === sampleUrl[key] && !!cur.decision, 30000);
      return done ? say(true, 'sample', { name: 'ABCD'[['glioma', 'meningioma', 'pituitary', 'notumor'].indexOf(key)] }) : say(false, 'x.failed');
    },
    async analyzeScan() {
      if (!cur) return say(false, 'x.noScan'); if (cur.decision) { go('studio'); return say(true, 'analyzed.already'); }
      if (!cur.fileOk) return say(false, 'x.refused'); if (busy) return say(false, 'x.busy'); if (!modelReady) return say(false, 'x.modelLoading');
      go('studio'); await analyze(); return cur && cur.decision ? say(true, hasResult() ? 'analyzed' : 'analyzed.unable') : say(false, 'x.failed');
    },
    toggleHeatmap(a) { if (!hasResult()) return say(false, cur ? 'x.noResult' : 'x.noScan'); go('studio'); const b = document.querySelector('[data-mode="' + (a.on ? 'overlay' : 'original') + '"]'); b.click(); jumpTo('stage3');
      return say(view.mode === (a.on ? 'overlay' : 'original'), a.on ? 'heat.on' : 'heat.off'); },
    changeZoom(a) { if (!hasResult()) return say(false, cur ? 'x.noResult' : 'x.noScan'); go('studio'); const z0 = view.z; if (a.dir === 'reset') resetView(); else zoom(a.dir === 'in' ? 1.25 : 0.8);
      return view.z !== z0 || a.dir === 'reset' ? say(true, 'zoom.' + a.dir, { n: Math.round(view.z * 100) }) : say(false, a.dir === 'in' ? 'x.zoomMax' : 'x.zoomMin'); },
    explainCurrentResult() { if (!cur || !cur.decision) return say(false, 'x.noScan'); const t = answerTopic('meaning'); return say(true, null, null, { text: t, silent: true }); },     // built on this device from the reading; never sent anywhere
    async runStabilityTest() { if (!hasResult()) return say(false, cur ? 'x.noResult' : 'x.noScan'); if (busy) return say(false, 'x.busy'); go('studio'); const d = $('stabBtn').closest('details'); d.open = true; jumpTo('stExplore');
      await stabilityTest(); return cur && cur.stability ? say(true, cur.stability.consistent ? 'stab.same' : 'stab.changed') : say(false, 'x.failed'); },
    changeLanguage(a) { if (!['en', 'hi', 'hg'].includes(a.lang)) return say(false, 'x.unknown'); setLang(a.lang, true); return say(lang === a.lang, 'lang'); },
    downloadReport() { if (!cur || !cur.decision || $('pdfBtn').disabled) return say(false, cur ? 'x.noResult' : 'x.noScan'); try { makeReport(); return say(true, 'report'); } catch (e) { return say(false, 'x.failed'); } },
    resetAnalysis() { if (!cur) return say(false, 'x.nothingToReset'); if (busy) return say(false, 'x.busy'); pendingConfirm = 'reset'; return say(true, 'confirm.reset', null, { confirm: true }); },
    clearHistory() { if (!cur && !history.length) return say(false, 'x.nothingToClear'); if (busy) return say(false, 'x.busy'); pendingConfirm = 'clear'; return say(true, 'confirm.clear', null, { confirm: true }); },
    confirm(a) { const p = pendingConfirm; pendingConfirm = null; if (!p) return say(false, 'x.nothingToConfirm'); if (!a.yes) return say(true, 'cancelled');
      if (p === 'reset') { newScan(); go('studio'); return say(!cur, 'reset.done'); } $('clearBtn').click(); return say(!cur && !history.length, 'clear.done'); },
    stopSpeaking() { if (synth) synth.cancel(); if (NS.voice) NS.voice.stopSpeaking(); return say(true, 'stopped', null, { quiet: true }); },
    openVoice() { openVoice(); return say(true, 'voice', null, { quiet: true }); }
  };
  async function runAction(name, args) {
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, name)) return { ok: false, text: NS.commands.say('x.unknown', lang) };
    if (name !== 'confirm' && name !== 'stopSpeaking') pendingConfirm = name === 'resetAnalysis' || name === 'clearHistory' ? pendingConfirm : null;
    let r; try { r = await ACTIONS[name](args && typeof args === 'object' ? args : {}); } catch (e) { r = say(false, 'x.failed'); }
    r.action = name; if (r.text == null) r.text = NS.commands.say(r.key, lang, r.vars);
    window.dispatchEvent(new CustomEvent('ns:action', { detail: r })); return r;
  }

  /* ------------------------------------------------------------------ usage and service status (inside Nora's panel)
     Two kinds of number, kept apart on screen:
       - "this browser today": counted here. An estimate; it knows nothing about other visitors.
       - "reported by the provider": copied from the rate-limit headers of the most recent answer. Account-wide, and only as fresh as that answer.
     Nothing is shown that was not counted or reported. */
  const today = () => new Date().toISOString().slice(0, 10);
  let usage = { day: today(), groq: { n: 0, e429: 0 }, whisper: { n: 0, sec: 0, e429: 0 }, live: { n: 0, sec: 0, e429: 0 } }; const reported = {};
  try { const u = JSON.parse(localStorage.getItem('ns-usage') || 'null'); if (u && u.day === today()) usage = Object.assign(usage, u); } catch (e) { /* start from zero */ }
  function usageNote(svc, status, limits, extra) {
    if (usage.day !== today()) usage = { day: today(), groq: { n: 0, e429: 0 }, whisper: { n: 0, sec: 0, e429: 0 }, live: { n: 0, sec: 0, e429: 0 } };
    const u = usage[svc]; if (!u) return; u.n++; if (status === 429) u.e429++; if (extra && extra.sec) u.sec = Math.round((u.sec || 0) + extra.sec);
    if (limits && typeof limits === 'object') reported[svc] = Object.assign({ at: Date.now() }, limits); if (status === 429) reported[svc] = Object.assign(reported[svc] || {}, { exhausted: Date.now() });
    try { localStorage.setItem('ns-usage', JSON.stringify(usage)); } catch (e) { /* counted for this visit only */ }
    renderUsage();
  }
  let svcInfo = null, svcAt = 0, probing = false, probeOut = '';
  function loadSvcInfo() {                                                   // which optional services the site owner has set up. No visitor data is sent.
    if (!navigator.onLine || Date.now() - svcAt < 60000) return; svcAt = Date.now();
    const get = u => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([get('api/voice-token'), get('api/transcribe')]).then(([live, stt]) => { if (live || stt) { svcInfo = { live, stt }; renderUsage(); } });
  }
  async function runProbe() {
    if (probing) return; probing = true; probeOut = ''; renderUsage();
    try { await loadScript('js/voice-live.js'); const r = await NS.voiceLive.probe(lang); usageNote('live', r.quota ? 429 : 200);
      probeOut = r.ok ? T('use.probe.ok', { model: r.model, plan: r.plan }) + (r.locked ? ' ' + T('use.probe.locked') : '') : r.quota ? T('use.probe.quota') : T('use.probe.fail', { reason: r.reason || '?' });
      window.NS_lastProbe = r;
    } catch (e) { probeOut = T('use.probe.fail', { reason: 'could not load the voice module' }); }
    probing = false; renderUsage();
  }
  $('usageOut').addEventListener('click', e => { if (e.target && e.target.id === 'probeBtn') runProbe(); });
  function renderUsage() {
    const box = $('usageOut'); if (!box || !nora.open) return; loadSvcInfo();
    const active = !nora.online ? T('use.local') : !navigator.onLine ? T('use.local') : nora.api === 'ready' ? 'Groq · ' + (nora.model || 'openai/gpt-oss-20b') : T('use.local');
    const voiceNow = NS.voice && NS.voice.active() ? NS.voice.engineLabel() : T('use.none');
    const row = (name, svc, unit) => { const u = usage[svc], r = reported[svc]; let rep = T('use.norep'), warn = '';
      if (r && r.limitRequests > 0 && r.remainingRequests >= 0) { const used = 1 - r.remainingRequests / r.limitRequests; rep = T('use.rep', { left: r.remainingRequests, of: r.limitRequests, reset: r.resetRequests || '?' });
        if (used >= 0.95) warn = T('use.w95'); else if (used >= 0.8) warn = T('use.w80'); }
      if (r && r.exhausted && Date.now() - r.exhausted < 3600000) warn = T('use.w429');
      return `<li><b>${name}</b><span>${esc(T('use.est', { n: u.n }))}${unit && u.sec ? ' · ' + esc(T('use.sec', { n: u.sec })) : ''}${u.e429 ? ' · ' + esc(T('use.e429', { n: u.e429 })) : ''}</span><span>${esc(rep)}</span>${warn ? `<em class="warn">${esc(warn)}</em>` : ''}</li>`; };
    const sv = svcInfo, liveRow = r => (r && r.sessionTokens != null ? `<span>${esc(T('use.livetok', { n: r.sessionTokens }))}</span>` : '');
    const setup = sv ? `<ul class="facts use-now"><li><span>Gemini Live</span><b>${esc(sv.live && sv.live.configured ? T('use.on', { model: sv.live.model }) : T('use.off'))}</b></li><li><span>Whisper</span><b>${esc(sv.stt && sv.stt.configured ? T('use.on', { model: sv.stt.model }) : T('use.off'))}</b></li></ul>
      ${sv.live && sv.live.configured ? `<p class="use-probe"><button class="tlink sm" type="button" id="probeBtn"${probing ? ' disabled' : ''}>${esc(T(probing ? 'use.probe.run' : 'use.probe'))}</button></p>${probeOut ? `<p class="note" id="probeOut">${esc(probeOut)}</p>` : ''}` : ''}` : '';
    box.innerHTML = `<ul class="facts use-now"><li><span>${esc(T('use.chat'))}</span><b>${esc(active)}</b></li><li><span>${esc(T('use.voice'))}</span><b>${esc(voiceNow)}</b></li><li><span>${esc(T('use.mri'))}</span><b>${esc(T('use.mriv'))}</b></li></ul>
      <ul class="use-list">${row('Groq · GPT-OSS 20B', 'groq')}${row('Groq · Whisper', 'whisper', true)}${row('Gemini Live', 'live', true).replace('</li>', liveRow(reported.live) + '</li>')}</ul>
      ${setup}
      <p class="note">${esc(T('use.note'))}</p>
      <p class="note"><a class="link" href="https://console.groq.com/" rel="noopener noreferrer" target="_blank">${esc(T('use.groq'))}</a> · <a class="link" href="https://aistudio.google.com/" rel="noopener noreferrer" target="_blank">${esc(T('use.gem'))}</a></p>`;
  }

  /* ------------------------------------------------------------------ loading Nora's extra parts only when she is opened */
  const loaded = {};
  function loadScript(src) { return loaded[src] || (loaded[src] = new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => { delete loaded[src]; rej(new Error(src)); }; document.head.appendChild(el); })); }
  function loadNoraParts() { return loadScript('js/commands.js').catch(() => null); }
  async function openVoice() {
    try { await loadNoraParts(); await loadScript('js/voice.js'); } catch (e) { return toast(T('t.voiceload')); }
    if (nora.open) noraClose(); NS.voice.open();
  }
  $$('[data-voice-open]').forEach(b => b.addEventListener('click', openVoice));
  /* the small interface the voice module is allowed to use */
  NS.app = { state: appState, run: runAction, ask: q => askFree(q, 'voice'), go, T, usageNote, renderUsage, openChat: () => noraOpen(), get lang() { return lang; }, setLang: l => setLang(l, true),
    speakLang: () => (lang === 'hi' ? 'hi' : 'en'), get online() { return nora.online && navigator.onLine; }, noraApi: () => nora.api, loadScript,
    explainLocally: () => (cur && cur.decision ? NS.assistant.answer('meaning', lang, cur.decision).speak : null) };

  $('speakBtn').addEventListener('click', () => {
    if (!cur || !cur.decision) return; const d = cur.decision, L = loc(d);
    speak(d.state === 'unable' ? T('sp.unable') + ' ' + L.reasons.join('. ') : (d.state === 'uncertain' ? T('st.uncertain') + '. ' : '') + L.detail + ' ' + T('sp.score', { n: Math.round(d.tumorScore * 100) }), lang);
  });


  /* ------------------------------------------------------------------ PDF research report (made on the device) */
  function compose(img, cam, opacity) {        // square canvas: the image, optionally with the real Grad-CAM on top
    const S = 480, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d');
    cx.fillStyle = '#000'; cx.fillRect(0, 0, S, S);
    const k = Math.min(S / img.naturalWidth, S / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, x = (S - w) / 2, y = (S - h) / 2;
    cx.drawImage(img, x, y, w, h);
    if (cam) { const hc = document.createElement('canvas'); drawHeat(hc, cam, img); cx.globalAlpha = opacity; cx.drawImage(hc, x, y, w, h); cx.globalAlpha = 1; }
    return cv;
  }
  function makeReport() {
    if (!cur || !cur.decision) return;
    const d = cur.decision, r = cur.result, doc = new NS.pdf.Doc(), M = 40, W = NS.pdf.PW - 2 * M, now = new Date();
    const id = 'NS-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const navy = [14, 27, 46], teal = [42, 122, 117], grey = [94, 107, 122], amber = [154, 98, 0], red = [180, 35, 24], white = [255, 255, 255];
    const stateCol = { available: teal, uncertain: amber, unable: red }[d.state], stateTxt = { available: 'Prediction available', uncertain: 'Uncertain prediction', unable: 'Unable to analyze' }[d.state];
    doc.rect(0, 0, NS.pdf.PW, 78, navy).text(M, 36, 'NeuroScan AI', 20, true, white).text(M, 56, 'Research report · Intelligence Beyond the Scan.', 10, false, [201, 210, 222]);
    doc.text(NS.pdf.PW - M - 150, 34, 'Report ID  ' + id, 9.5, true, white).text(NS.pdf.PW - M - 150, 50, now.toLocaleString('en-GB'), 9.5, false, [201, 210, 222]);
    let y = doc.para(M, 100, 'Educational and research prototype. This is not a medical diagnostic device and this report is not a diagnosis.', W, 9.5, 1.4, amber, true) + 8;
    if (cur.img) {
      doc.image(compose(cur.img, null), M, y, 250, 250).text(M, y + 264, 'Original image', 9, true, grey);
      if (r && d.state !== 'unable') doc.image(compose(cur.img, r.cam, 0.65), M + 265, y, 250, 250).text(M + 265, y + 264, 'Grad-CAM overlay, class: ' + C[r.camClass] + '. Influence map, not a tumor outline.', 9, true, grey);
      else doc.rect(M + 265, y, 250, 250, [241, 238, 230]).text(M + 285, y + 128, 'Heatmap not generated: input failed validation', 9, false, grey);
      y += 286;
    }
    doc.rect(M, y, 4, 40, stateCol).text(M + 14, y + 14, stateTxt.toUpperCase(), 9.5, true, stateCol).text(M + 14, y + 34, d.headline, 17, true, navy); y += 54;
    y = doc.para(M, y, d.detail, W, 10.5, 1.4, navy) + 6;
    const head = t => { doc.line(M, y, M + W, y); y += 16; doc.text(M, y, t.toUpperCase(), 8.5, true, grey); y += 16; };
    const kv = (k, v) => { doc.text(M, y, k, 10, false, grey).text(M + 190, y, v, 10, true, navy); y += 15; };
    if (d.state !== 'unable') {
      head('Dual-stage reading');
      kv('Stage 1 · combined tumor score', pct(d.tumorScore) + '  (' + d.stage1.text + ')');
      kv('Stage 2 · tumor type', d.stage2.status === 'typed' ? C[d.stage2.cls] : d.stage2.status === 'ambiguous' ? 'Uncertain' : 'Not applicable'); y += 4;
      head('Class score distribution (calibrated on validation data, T = ' + CFG.trust.temperature + ')');
      C.forEach((c, i) => { doc.text(M, y, c, 10, i === d.top, navy).rect(M + 110, y - 8, 300, 8, [233, 236, 238]).rect(M + 110, y - 8, Math.max(0.5, 300 * r.probs[i]), 8, i === d.top ? teal : grey).text(M + 422, y, pct(r.probs[i]), 10, i === d.top, navy); y += 16; }); y += 4;
    }
    head('NeuroTrust uncertainty status');
    kv('Status', stateTxt);
    if (d.state !== 'unable') { kv('Highest class score / gap to next', pct(d.topScore) + ' / ' + pct(d.margin)); kv('Thresholds used', 'score ' + pct(CFG.trust.topMin, 0) + ', tumor ' + pct(CFG.trust.tumorLow, 0) + ' to ' + pct(CFG.trust.tumorHigh, 0) + ' (tuned on validation data)'); kv('Raw model score, before calibration', pct(Math.max(...r.rawProbs))); kv('Stability test', cur.stability ? (cur.stability.consistent ? 'Consistent' : 'Inconsistent') + ' (largest score change ' + pct(cur.stability.maxShift) + ')' : 'Not run'); }
    d.reasons.forEach(x => { y = doc.para(M + 10, y, '- ' + x, W - 10, 9.5, 1.35, grey); }); y += 4;
    if (y > 640) { doc.addPage(); y = 50; }
    head('ScanGuard input validation');
    (cur.checks || []).forEach(c => { doc.text(M, y, c.status.toUpperCase(), 8.5, true, c.status === 'pass' ? teal : c.status === 'warn' ? amber : red).text(M + 44, y, c.label, 10, true, navy); y = doc.para(M + 190, y, c.detail, W - 190, 9.5, 1.35, grey) + 3; }); y += 4;
    if (y > 700) { doc.addPage(); y = 50; }
    head('Run details');
    kv('Image', cur.name.length > 60 ? cur.name.slice(0, 58) + '...' : cur.name); if (cur.img) kv('Image size', cur.img.naturalWidth + ' x ' + cur.img.naturalHeight + ' px');
    kv('Inference time', r ? r.ms + ' ms, on this device' : 'Not run'); kv('Model version', (modelInfo ? modelInfo.version : CFG.modelVersion) + ' (MobileNetV2 features + 1,280-512-4 classifier)'); kv('Application version', CFG.appVersion); y += 6;
    doc.line(M, y, M + W, y); y += 16;
    doc.para(M, y, 'NeuroScan is an educational and research prototype. It is not a medical diagnostic device and must not replace professional medical evaluation. Reported test accuracy (98.5% detection, 89.7% four-class, 455 images) is specific to one public dataset and is not clinically validated. This report was generated on the user\'s device; the image was not uploaded.', W, 8.5, 1.4, grey);
    const url = URL.createObjectURL(doc.blob()), a = document.createElement('a'); a.href = url; a.download = id + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000);
    $('actNote').textContent = 'Report ' + id + '.pdf · ' + T('note.scores'); toast('Report created: ' + id + '.pdf');
    return id;
  }
  $('pdfBtn').addEventListener('click', makeReport); $('pdfBtn2').addEventListener('click', makeReport);

  /* ------------------------------------------------------------------ uploads */
  function takeFile(f) { if (!f) return; openBlob(f, f.name, false); }
  $('pickBtn').addEventListener('click', e => { e.stopPropagation(); $('fileIn').click(); });
  const newScan = () => { if (busy) return toast(T('t.wait')); cur = null; renderChecks([]); clearResults(); setStage(1); refreshAnalyze(); };   // history is kept
  $('anotherBtn').addEventListener('click', newScan); $('newBtn').addEventListener('click', newScan); $('newBtn2').addEventListener('click', newScan);
  $('fileIn').addEventListener('change', e => { takeFile(e.target.files[0]); e.target.value = ''; });
  $('analyzeBtn').addEventListener('click', analyze);
  const drop = $('drop');
  drop.addEventListener('click', e => { if (!e.target.closest('button')) $('fileIn').click(); });
  drop.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === drop) { e.preventDefault(); $('fileIn').click(); } });
  [drop, $('stage')].forEach(el => { ['dragenter', 'dragover'].forEach(n => el.addEventListener(n, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(n => el.addEventListener(n, e => { e.preventDefault(); drop.classList.remove('over'); }));
    el.addEventListener('drop', e => takeFile(e.dataTransfer.files[0])); });
  $$('[data-sample]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); openSample(b.dataset.sample); }));

  /* ------------------------------------------------------------------ overview preview (sample data, real model) */
  let previewKey = 'glioma'; const pvCache = {};
  async function previewRun(key) {
    previewKey = key; $$('[data-pv]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pv === key));
    if (!sampleUrl[key]) return; $('pvImg').src = sampleUrl[key]; $('pvOrig').src = sampleUrl[key];
    if ($('view-home').hidden || !modelReady) return;
    if (!pvCache[key]) {
      if (busy) return; $('pvWait').hidden = false; $('pvWait').textContent = 'Reading sample';
      try { const img = await NS.guard.decode(sampleUrl[key]), prep = NS.guard.prepare(img), res = await infer(prep.input);
        pvCache[key] = { img, res, d: NS.trust.decide(res.probs, NS.guard.summarise(NS.guard.assessQuality(img, prep.pixels).concat([NS.guard.assessDomain(res.domain)]))) }; }
      catch (e) { $('pvWait').textContent = 'Preview unavailable'; return; }
    }
    if (previewKey !== key) return; const p = pvCache[key]; $('pvWait').hidden = true;
    if (p.d.state === 'unable') clearHeat($('pvHeat')); else drawHeat($('pvHeat'), p.res.cam, p.img);
    $('pvBadge').className = 'badge ' + p.d.state; $('pvBadge').textContent = { available: 'prediction available', uncertain: 'uncertain prediction', unable: 'unable to analyze' }[p.d.state];
    $('pvHead').textContent = p.d.headline; $('pvDetail').textContent = p.d.detail; $('pvScore').textContent = pct(p.d.tumorScore); $('pvTop').textContent = pct(p.d.topScore) + ' · ' + C[p.d.top].toLowerCase(); $('pvMs').textContent = p.res.ms + ' ms';
  }
  $$('[data-pv]').forEach(b => b.addEventListener('click', () => previewRun(b.dataset.pv)));

  /* ------------------------------------------------------------------ research page: fig. 06, the raw 7 x 7 Grad-CAM values (real model) */
  let rsDone = false;
  async function researchFigure() {
    if (rsDone || $('view-research').hidden || !modelReady || busy || !sampleUrl.meningioma) return; rsDone = true;
    try {
      const img = await NS.guard.decode(sampleUrl.meningioma), res = await infer(NS.guard.prepare(img).input), cam = res.cam;
      $('rsOrig').src = $('rsImg').src = sampleUrl.meningioma; drawHeat($('rsHeat'), cam, img); $('rsCls').textContent = C[res.camClass].toLowerCase();
      const cv = $('rsGrid'), cx = cv.getContext('2d'), S = cv.width / cam.w; cx.fillStyle = '#0c0c0a'; cx.fillRect(0, 0, cv.width, cv.height); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '500 ' + Math.round(S * 0.26) + 'px ui-monospace, Menlo, monospace';
      for (let y = 0; y < cam.h; y++) for (let x = 0; x < cam.w; x++) { const v = cam.d[y * cam.w + x];
        cx.fillStyle = `rgba(246,245,240,${0.06 + 0.94 * v})`; cx.fillRect(x * S + 2, y * S + 2, S - 4, S - 4);
        cx.fillStyle = v > 0.55 ? '#181818' : 'rgba(246,245,240,.75)'; cx.fillText(v.toFixed(2).replace(/^0/, ''), x * S + S / 2, y * S + S / 2); }
      $('rsWait').hidden = true;
    } catch (e) { rsDone = false; $('rsWait').textContent = 'figure unavailable'; }
  }

  /* ------------------------------------------------------------------ benchmark (research page) */
  $('benchBtn').addEventListener('click', async () => {
    if (!modelReady || busy || !sampleUrl.glioma) return toast('The model is not ready yet.');
    busy = true; $('benchBtn').disabled = true; $('benchOut').innerHTML = '<li><span>result</span><b>measuring…</b></li>';
    try { const img = await NS.guard.decode(sampleUrl.glioma), times = [];
      for (let i = 0; i < 3; i++) times.push((await infer(NS.guard.prepare(img).input)).ms);
      const s = times.slice().sort((a, b) => a - b);
      $('benchOut').innerHTML = `<li><span>three runs</span><b>${times.join(' ms, ')} ms</b></li><li><span>median</span><b>${s[1]} ms</b></li><li><span>processor threads reported</span><b>${navigator.hardwareConcurrency || 'unknown'}</b></li>`;
    } catch (e) { $('benchOut').innerHTML = '<li><span>result</span><b>measurement failed</b></li>'; }
    busy = false; $('benchBtn').disabled = false; refreshAnalyze();
  });

  /* ------------------------------------------------------------------ offline mode (PWA) */
  function netState() { const on = navigator.onLine; $('netChip').classList.toggle('off', !on); $('netTxt').textContent = on ? 'online' : 'offline'; }
  window.addEventListener('online', netState); window.addEventListener('offline', netState); netState();
  async function offlineState() {
    try { const cache = await caches.open(window.NS_CACHE_VERSION), keys = await cache.keys();
      const have = new Set(keys.map(k => new URL(k.url).pathname)), need = window.NS_PRECACHE.map(p => new URL(p, location.href).pathname);
      const done = need.filter(p => have.has(p)).length;
      if (done >= need.length) { $('offTxt').textContent = 'yes, ready'; $('offChip').classList.add('good'); return true; }
      $('offTxt').textContent = 'saving ' + Math.round(100 * done / need.length) + '%'; return false;
    } catch (e) { return false; }
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      let n = 0; const tick = async () => { if (await offlineState() || ++n > 80) return; setTimeout(tick, 1500); }; tick();
      /* an installed app can stay open for days: look for a new deployment whenever it comes back into view (at most every 10 minutes) */
      let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine && Date.now() - last > 600000) { last = Date.now(); reg.update().catch(() => null); } });
    }).catch(() => { $('offTxt').textContent = 'on the deployed site only'; });
    /* a new version took over while this page was open: offer a refresh instead of reloading by surprise (a scan may be open) */
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) $('updateBar').hidden = false; });
    $('updateBtn').addEventListener('click', () => location.reload());
  } else $('offTxt').textContent = 'on the deployed site only';

  /* ------------------------------------------------------------------ installing as an app
     The "Install NeuroScan" button appears only when the browser has actually offered installation (beforeinstallprompt).
     Where the browser has no such offer (Safari, Firefox), a text link gives the manual steps instead. Nothing is shown inside the installed app. */
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
  let installEvt = null;
  function installUI() {
    const inApp = standalone(), can = !!installEvt && !inApp;
    $('installBtn').hidden = !can; $('installBtn2').hidden = !can;
    $('installHow').hidden = inApp || can || !installHelp(); $('installBox').hidden = inApp || ($('installBtn2').hidden && $('installHow').hidden);
    if ($('installHow').hidden) { $('installNote').hidden = true; $('installHow').setAttribute('aria-expanded', 'false'); }
  }
  function installHelp() {
    const ua = navigator.userAgent, ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!/^https:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return '';
    if (ios) return 'On iPhone or iPad: open this site in Safari, press the Share button, then "Add to Home Screen".';
    if (/Firefox\//.test(ua)) return /Android/.test(ua) ? 'In Firefox on Android: open the menu (three dots), then "Install" or "Add to Home screen".' : 'Firefox on a computer cannot install web apps. Open this site in Chrome or Edge, then use the install icon in the address bar.';
    if (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)) return 'In Safari on a Mac: open the File menu, then "Add to Dock".';
    if (/Edg\//.test(ua)) return 'In Edge: open the menu (three dots), then Apps, then "Install this site as an app".';
    if (/Chrome\/|Chromium\//.test(ua)) return /Android/.test(ua) ? 'In Chrome on Android: open the menu (three dots), then "Add to Home screen" or "Install app".' : 'In Chrome: use the install icon at the right end of the address bar, or the menu (three dots), then "Cast, save and share", then "Install page as app".';
    return '';
  }
  async function doInstall() { if (!installEvt) return; const e = installEvt; installEvt = null; e.prompt(); try { await e.userChoice; } catch (err) { /* dismissed */ } installUI(); }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installUI(); });
  $('installBtn').addEventListener('click', doInstall); $('installBtn2').addEventListener('click', doInstall);
  $('installHow').addEventListener('click', () => { const open = $('installNote').hidden; $('installNote').textContent = installHelp(); $('installNote').hidden = !open; $('installHow').setAttribute('aria-expanded', open); });
  window.addEventListener('appinstalled', () => { installEvt = null; installUI(); $('installBox').hidden = true; toast('NeuroScan AI is installed.'); });
  try { matchMedia('(display-mode: standalone)').addEventListener('change', installUI); } catch (e) { /* older Safari */ }
  setTimeout(installUI, 2500);                                                  // give the browser a moment to make its offer before showing the manual steps
  NS.pwa = { standalone, installUI, get canPrompt() { return !!installEvt; } };

  /* ------------------------------------------------------------------ start */
  Object.keys(SAMPLES).forEach(k => fetch('samples/sample-' + k + '.jpg').then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => {
    sampleUrl[k] = URL.createObjectURL(b); $$(`[data-simg="${k}"]`).forEach(i => { i.src = sampleUrl[k]; }); if (k === previewKey) previewRun(k); }).catch(() => {}));
  let saved = 'en'; try { const l = localStorage.getItem('ns-lang'); if (l === 'hi' || l === 'hg') saved = l; } catch (e) { /* ignore */ }
  setLang(saved); route();
  /* the 5.7 MB model starts loading only after the first screen has been painted */
  (window.requestIdleCallback || (f => setTimeout(f, 200)))(startWorker, { timeout: 1500 });
  window.NS_debug = { nora, usage: () => usage, reported, go, runAction, appState, get cur() { return cur; }, makeReport, infer };          // used by the automated tests only
})();
