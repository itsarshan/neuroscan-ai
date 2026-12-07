/* Nora's voice mode. Loaded only when a visitor opens it.

   Three layers, tried in this order, and the visitor is asked before moving from one outside service to another:
     1. "live"     real-time conversation through Gemini Live (js/voice-live.js). Optional, experimental, needs GEMINI_API_KEY.
     2. turn-based you speak, Nora answers, then she listens again. Speech becomes text through
          "browser"  the browser's own speech recogniser (Chrome, Edge), or
          "whisper"  Whisper at Groq, for browsers without one (api/transcribe.js).
        The answer is spoken by the browser's built-in voice. No audio is produced by a paid service.
     3. local      with no connection there is no speech-to-text, so voice mode says so and offers the text chat,
                   where the built-in notes and every site command keep working.

   What is done with the words is the same in every layer: js/commands.js decides on this device whether it is a site command;
   only an actual question is sent on, as text, by NS.app.ask(). A scan or a result is never sent.

   The orb is driven by real signals only: the microphone level while listening, the audio level of Nora's voice in live mode,
   and the speech engine's own word-boundary events while the browser voice speaks (its audio cannot be measured by a page). */
(function () {
  const NS = window.NS, A = NS.app, $ = id => document.getElementById(id), T = (k, v) => A.T(k, v);
  const el = $('voice'), cv = $('orb'), ctx2d = cv.getContext('2d');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const ANDROID = /Android/i.test(navigator.userAgent), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LIMITS = { quietMs: 75000, sessionMs: 15 * 60000, clipMs: 20000, waitSpeechMs: 9000, silenceMs: 1100 };
  const V = { open: false, running: false, docked: false, muted: false, state: 'idle', engine: null, svc: null, rec: null, stream: null, actx: null, an: null, buf: null,
    level: 0, pulse: 0, lastHeard: 0, startedAt: 0, token: 0, offer: null, live: null, raf: 0, said: '', consent: false };
  try { V.consent = localStorage.getItem('ns-voice-ok') === '1'; } catch (e) { /* asked again next time */ }

  /* ------------------------------------------------------------------ which speech services exist right now */
  async function services() {
    if (V.svc && Date.now() - V.svc.at < 60000 && V.svc.online === navigator.onLine) return V.svc;
    const get = u => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const online = navigator.onLine, [live, stt] = online ? await Promise.all([get('api/voice-token'), get('api/transcribe')]) : [null, null];
    V.svc = { at: Date.now(), online, live: !!(live && live.configured) && 'AudioWorklet' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && V.liveBlocked !== true, liveModel: live && live.model,
      browser: !!SR && online && V.browserBlocked !== true, whisper: !!(stt && stt.configured) && !!window.MediaRecorder && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && V.whisperBlocked !== true };
    return V.svc;
  }
  const pick = s => (s.live ? 'live' : s.browser ? 'browser' : s.whisper ? 'whisper' : null);
  const engineLabel = e => T('voice.eng.' + (e || 'none'), { model: (V.svc && V.svc.liveModel) || '' });

  /* ------------------------------------------------------------------ interface */
  function setState(s, text) {
    V.state = s; el.dataset.state = s; $('voiceState').textContent = text || T('voice.st.' + s);
    $('voiceKind').textContent = V.running ? T(V.engine === 'live' ? 'voice.kind.live' : 'voice.kind.turn') + ' · ' + engineLabel(V.engine) : '';
    $('voiceStop').disabled = s !== 'speaking'; A.renderUsage();
  }
  function showSaid(t) { V.said = t || ''; $('voiceSaid').textContent = V.said.length > 260 ? V.said.slice(0, 257) + '…' : V.said; }
  function showHeard(t) { $('voiceHeard').textContent = t ? '“' + t + '”' : ''; }
  function dock(on) { V.docked = on; el.classList.toggle('dock', on); document.documentElement.classList.toggle('voice-full', V.open && !on); $('voiceDock').setAttribute('aria-label', on ? 'Expand voice mode' : 'Show the page behind'); size(); }
  function ask(kind, text, yes) { V.offer = { kind, yes }; showSaid(text); $('voiceConfirm').hidden = false; if (V.docked) dock(false); }
  function clearAsk() { V.offer = null; $('voiceConfirm').hidden = true; }

  /* ------------------------------------------------------------------ the orb: 150 points on a ring, moved by a real level between 0 and 1 */
  const PTS = Array.from({ length: 150 }, (_, i) => ({ a: (i / 150) * Math.PI * 2, r: 0.78 + ((i * 37) % 23) / 100, s: 0.6 + ((i * 53) % 17) / 20, p: ((i * 29) % 100) / 100 }));
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(40, Math.round(r.width * d)); if (cv.width !== w) { cv.width = cv.height = w; } }
  function micLevel() {
    if (!V.an) return 0; V.an.getByteTimeDomainData(V.buf); let sum = 0;
    for (let i = 0; i < V.buf.length; i++) { const x = (V.buf[i] - 128) / 128; sum += x * x; }
    return Math.min(1, Math.sqrt(sum / V.buf.length) * 4.5);
  }
  function draw(t) {
    V.raf = 0; if (!V.open) return;
    let target = 0;
    if (V.engine === 'live' && V.live) target = V.state === 'speaking' ? V.live.outLevel() : V.muted ? 0 : V.live.inLevel();
    else if (V.state === 'listening' || V.state === 'understanding') target = V.an ? micLevel() : V.pulse;        // no analyser on Android: recogniser events set V.pulse
    else if (V.state === 'speaking') target = V.pulse;                                                          // word-boundary events from the speech engine
    V.pulse *= 0.9; V.level += (target - V.level) * 0.25;
    const w = cv.width, c = w / 2, base = w * 0.3, col = getComputedStyle(el), ink = col.getPropertyValue('--text').trim() || '#181818', sage = col.getPropertyValue('--sage').trim() || '#ADBC9F', olive = col.getPropertyValue('--olive').trim() || '#465342';
    ctx2d.clearRect(0, 0, w, w);
    const busy = V.state === 'thinking' || V.state === 'connecting' || V.state === 'acting' || V.state === 'understanding', off = V.state === 'muted' || V.state === 'disconnected' || V.state === 'error' || V.state === 'idle';
    ctx2d.strokeStyle = off ? sage : olive; ctx2d.lineWidth = Math.max(1, w / 260); ctx2d.beginPath(); ctx2d.arc(c, c, base * (0.62 + V.level * 0.1), 0, Math.PI * 2); ctx2d.stroke();
    for (const p of PTS) {
      const spin = reduce ? 0 : (busy ? t / 900 : t / 9000) * p.s, wob = reduce ? 0 : Math.sin(t / 700 + p.p * 6.28) * 0.02;
      const rad = base * (p.r + wob + V.level * 0.55 * (0.4 + p.p)), x = c + Math.cos(p.a + spin) * rad, y = c + Math.sin(p.a + spin) * rad;
      ctx2d.fillStyle = off ? sage : V.state === 'speaking' ? (p.p > 0.5 ? olive : ink) : ink; ctx2d.globalAlpha = off ? 0.55 : 0.35 + p.p * 0.6;
      ctx2d.beginPath(); ctx2d.arc(x, y, (w / 300) * (0.8 + p.p * 1.3 + V.level * 1.2), 0, Math.PI * 2); ctx2d.fill();
    }
    ctx2d.globalAlpha = 1;
    V.raf = requestAnimationFrame(draw);
  }
  function kick() { size(); if (!V.raf && V.open) V.raf = requestAnimationFrame(draw); }

  /* ------------------------------------------------------------------ microphone (only while Nora is listening) */
  async function micOn() {
    if (V.stream) return V.stream;
    V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    V.actx = V.actx || new (window.AudioContext || window.webkitAudioContext)(); if (V.actx.state === 'suspended') await V.actx.resume();
    V.src = V.actx.createMediaStreamSource(V.stream); V.an = V.actx.createAnalyser(); V.an.fftSize = 1024; V.buf = new Uint8Array(V.an.fftSize); V.src.connect(V.an);
    return V.stream;
  }
  function micOff() { if (V.src) { try { V.src.disconnect(); } catch (e) { /* already gone */ } } if (V.stream) V.stream.getTracks().forEach(t => t.stop()); V.stream = V.src = V.an = null; }

  /* ------------------------------------------------------------------ speaking with the browser's own voice */
  function sentences(text) { const out = []; (String(text).replace(/\s+/g, ' ').match(/[^.!?।]+[.!?।]*/g) || []).forEach(s => { s = s.trim(); while (s.length > 200) { const i = s.lastIndexOf(' ', 200); out.push(s.slice(0, i > 60 ? i : 200)); s = s.slice(i > 60 ? i + 1 : 200); } if (s.trim()) out.push(s.trim()); }); return out; }
  function speak(text) {
    return new Promise(resolve => {
      if (!synth || !text) return resolve(true);
      text = String(text).replace(/(^|\s)[-•*]\s+/g, '$1'); const mine = ++V.token, parts = sentences(text), want = A.speakLang(), vs = synth.getVoices();
      const voice = vs.find(x => x.lang && x.lang.toLowerCase().startsWith(want + '-in')) || vs.find(x => x.lang && x.lang.toLowerCase().startsWith(want));
      synth.cancel(); setState('speaking'); let i = 0;
      const guard = setTimeout(() => { if (mine === V.token) { synth.cancel(); resolve(true); } }, 60000);              // never get stuck in "speaking"
      const next = () => {
        if (mine !== V.token) { clearTimeout(guard); return resolve(false); }
        if (i >= parts.length) { clearTimeout(guard); return resolve(true); }
        const u = new SpeechSynthesisUtterance(parts[i++]); if (voice) u.voice = voice; u.lang = voice ? voice.lang : (want === 'hi' ? 'hi-IN' : 'en-IN'); u.rate = 1;
        u.onboundary = () => { V.pulse = 0.85; }; u.onstart = () => { V.pulse = 0.6; }; u.onend = next; u.onerror = next;
        try { synth.speak(u); } catch (e) { next(); }
      };
      next();
    });
  }
  function stopSpeaking() { V.token++; if (synth) synth.cancel(); if (V.live) V.live.stopAudio(); if (V.running && V.state === 'speaking') afterReply(); }

  /* ------------------------------------------------------------------ one turn: words in, action or answer out */
  const ACT_STAYS = ['stopSpeaking', 'confirm', 'changeLanguage'];
  async function handle(text) {
    text = String(text || '').trim(); if (!text || !V.running) return listen();
    const mine = ++V.token; V.lastHeard = Date.now(); showHeard(text); clearAsk();
    const cmd = NS.commands.parse(text, A.state());
    if (cmd && cmd.action === 'stopSpeaking') { showSaid(''); return listen(); }
    setState(cmd ? 'acting' : 'thinking');
    if (cmd && !ACT_STAYS.includes(cmd.action) && cmd.action !== 'explainCurrentResult') dock(true);               // step aside so the visitor sees the site respond
    let reply = ''; try { reply = await A.ask(text); } catch (e) { reply = NS.commands.say('x.failed', A.lang); }
    if (mine !== V.token || !V.running) return;
    showSaid(reply); if (A.state().confirming) { $('voiceConfirm').hidden = false; V.offer = { kind: 'site' }; }
    if (await speak(reply)) afterReply();                                                  // false when she was interrupted: whoever interrupted decides what happens next
  }
  function afterReply() { if (!V.running) return; const tk = V.token; setTimeout(() => { if (V.running && tk === V.token && V.state !== 'listening') listen(); }, 350); }      // tk: if a button or a new turn took over meanwhile, do not start a second listener   // short pause so the microphone does not catch the end of Nora's own voice

  function listen() {
    if (!V.running) return; if (V.muted) return setState('muted');
    if (Date.now() - V.startedAt > LIMITS.sessionMs) return end('voice.max');
    if (Date.now() - V.lastHeard > LIMITS.quietMs) return end('voice.idle');
    if (!navigator.onLine) return fail('voice.err.net', true);
    if (V.engine === 'browser') listenBrowser(); else if (V.engine === 'whisper') listenWhisper();
  }
  function stopListening() { if (V.rec) { const r = V.rec; V.rec = null; try { r.onend = r.onerror = r.onresult = null; r.abort(); } catch (e) { /* gone */ } } if (V.mr) { const m = V.mr; V.mr = null; try { m.ondataavailable = m.onstop = null; if (m.state !== 'inactive') m.stop(); } catch (e) { /* gone */ } } clearInterval(V.vad); if (V.engine !== 'live') micOff(); }

  /* layer 2a: the browser's speech recogniser */
  function listenBrowser() {
    stopListening(); const mine = V.token; let done = false;
    if (!ANDROID && navigator.mediaDevices) micOn().catch(() => null);                 // desktop: also read the level for the orb. Android cannot share the microphone with the recogniser.
    const r = V.rec = new SR(); r.lang = A.lang === 'en' ? 'en-IN' : 'hi-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onaudiostart = () => { V.pulse = 0.2; }; r.onspeechstart = () => { V.pulse = 0.9; V.lastHeard = Date.now(); };
    r.onresult = ev => { let fin = '', inter = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const tr = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += tr; else inter += tr; }
      V.pulse = 0.8; if (inter) { showHeard(inter); if (V.state === 'listening') setState('understanding'); }
      if (fin && !done) { done = true; V.rec = null; micOff(); handle(fin); } };
    r.onerror = ev => { if (done || mine !== V.token) return; const e = ev.error;
      if (e === 'not-allowed' || e === 'service-not-allowed') { done = true; return fail('voice.err.mic'); }
      if (e === 'audio-capture') { done = true; return fail('voice.err.nomic'); }
      if (e === 'network') { done = true; V.browserBlocked = true; return offerNext('voice.err.sr'); } };
    r.onend = () => { if (done || mine !== V.token || V.rec !== r) return; V.rec = null; setTimeout(() => { if (V.running && mine === V.token) listen(); }, 250); };   // nothing heard: listen again until the quiet limit
    setState('listening'); try { r.start(); } catch (e) { fail('voice.err.mic'); }
  }

  /* layer 2b: record one utterance, send it to Whisper. Nothing is uploaded unless speech was actually detected. */
  async function listenWhisper() {
    stopListening(); const mine = V.token; let stream;
    try { stream = await micOn(); } catch (e) { return fail(e && e.name === 'NotFoundError' ? 'voice.err.nomic' : 'voice.err.mic'); }
    if (mine !== V.token || !V.running) return micOff();
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '', chunks = [], t0 = Date.now(); let spoke = 0, quiet = 0, sent = false;
    const mr = V.mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      if (mine !== V.token || !V.running) return; micOff(); V.mr = null;
      if (!spoke) return setTimeout(() => { if (mine === V.token) listen(); }, 150);                                // silence: no request is made
      sent = true; setState('understanding'); const blob = new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' }), secs = (Date.now() - t0) / 1000;
      try {
        const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = rej; fr.readAsDataURL(blob); });
        const r = await fetch('api/transcribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: b64, mime: blob.type, lang: A.lang }) }), j = await r.json().catch(() => null);
        A.usageNote('whisper', r.status, j && j.limits, { sec: secs }); if (mine !== V.token) return;
        if (r.status === 429) { V.whisperBlocked = true; return offerNext('voice.err.quota'); }
        if (!r.ok || !j) throw 0; if (!j.text) return listen(); handle(j.text);
      } catch (e) { if (mine === V.token) { V.whisperBlocked = true; offerNext('voice.err.stt'); } }
    };
    mr.start(250); setState('listening');
    V.vad = setInterval(() => {
      if (mine !== V.token || V.mr !== mr) return clearInterval(V.vad);
      const lv = micLevel(), now = Date.now();
      if (lv > 0.12) { if (!spoke) spoke = now; quiet = 0; V.lastHeard = now; } else if (spoke) quiet += 80;
      if ((spoke && quiet >= LIMITS.silenceMs) || (!spoke && now - t0 > LIMITS.waitSpeechMs) || now - t0 > LIMITS.clipMs) { clearInterval(V.vad); if (!sent && mr.state !== 'inactive') mr.stop(); }
    }, 80);
  }

  /* layer 1: Gemini Live */
  async function startLive() {
    setState('connecting');
    try { await A.loadScript('js/voice-live.js'); } catch (e) { V.liveBlocked = true; return offerNext('voice.err.live'); }
    const t0 = Date.now();
    V.live = NS.voiceLive.create({
      lang: A.lang,
      onState: s => { if (!V.running) return; if (s === 'listening' && V.muted) s = 'muted'; setState(s); },
      onHeard: t => { V.lastHeard = Date.now(); showHeard(t); },
      onSaid: t => showSaid(t),
      onTool: async (name, args) => {                                                    // Gemini may only name an action on the allowlist; the page checks and runs it
        if (!NS.commands.ACTION_NAMES.includes(name)) return { ok: false, message: 'That action does not exist.' };
        setState('acting'); if (!ACT_STAYS.includes(name) && name !== 'explainCurrentResult') dock(true);
        const r = await A.run(name, args || {});
        if (r.confirm) { $('voiceConfirm').hidden = false; V.offer = { kind: 'site' }; }
        if (name === 'explainCurrentResult' && r.ok) { V.live.stopAudio(); showSaid(r.text); speak(r.text).then(ok => { if (ok && V.running) setState('listening'); }); return { ok: true, message: 'The site explained the result to the visitor on their device. Do not add anything.' }; }
        return { ok: !!r.ok, message: r.text };
      },
      onEnd: (why, info) => { A.usageNote('live', why === 'quota' ? 429 : 200, info && info.tokens != null ? { sessionTokens: info.tokens } : null, { sec: (Date.now() - t0) / 1000 }); V.live = null; V.liveDetail = info && info.detail && info.detail.reason ? String(info.detail.reason).slice(0, 140) : ''; if (!V.running || why === 'end' || why === 'switch' || why === 'error') return;
        if (why === 'idle') return end('voice.idle'); if (why === 'max') return end('voice.max'); if (why === 'mic') return fail('voice.err.mic'); V.liveBlocked = true; offerNext(why === 'quota' ? 'voice.err.quota' : 'voice.err.live'); }
    });
    try { await V.live.start(); } catch (e) { /* onEnd reports it */ }
  }

  /* ------------------------------------------------------------------ moving between layers: always asked, never silent */
  async function offerNext(reasonKey) {
    stopListening(); if (V.live) { const l = V.live; V.live = null; l.close('switch'); }
    V.svc = null; const s = await services(), next = pick(s);
    if (!V.running) return;
    if (!next) return fail(reasonKey === 'voice.err.quota' ? 'voice.err.quotaNone' : s.online ? 'voice.err.none' : 'voice.err.net', true);
    setState('error', T(reasonKey));
    ask('switch', T(reasonKey) + (reasonKey === 'voice.err.live' && V.liveDetail ? ' (' + V.liveDetail + ')' : '') + ' ' + T('voice.offer', { name: engineLabel(next) }), () => { V.engine = next; begin(); });
  }
  function fail(key, offerText) { stopListening(); if (V.live) { const l = V.live; V.live = null; l.close('error'); } V.running = false; setState('error', T(key)); showSaid(offerText ? T('voice.offer.text') : ''); showHeard(''); $('voiceConsent').hidden = true; controls(); }
  function end(key) {
    V.token++; V.running = false; stopListening(); if (synth) synth.cancel(); if (V.live) { const l = V.live; V.live = null; l.close('end'); }
    micOff(); clearAsk(); setState('disconnected', key ? T(key) : T('voice.st.disconnected')); showHeard(''); controls();
  }
  function controls() { $('voiceMute').disabled = !V.running; $('voiceEnd').textContent = T(V.running ? 'voice.end' : 'voice.close'); $('voiceStart').textContent = T(V.state === 'disconnected' || V.state === 'error' ? 'voice.again' : 'voice.start');
    $('voiceConsent').hidden = V.running; $('voiceMute').textContent = T(V.muted ? 'voice.unmute' : 'voice.mute'); $('voiceMute').setAttribute('aria-pressed', V.muted); }

  function begin() {
    V.running = true; V.muted = false; V.startedAt = V.lastHeard = Date.now(); V.token++; clearAsk(); showSaid(''); showHeard(''); controls(); kick();
    if (V.engine === 'live') startLive(); else listen();
  }
  async function start() {
    try { localStorage.setItem('ns-voice-ok', '1'); } catch (e) { /* asked again next time */ } V.consent = true;
    setState('connecting'); V.svc = null; const s = await services(); V.engine = pick(s);
    if (!V.engine) return fail(s.online ? 'voice.err.none' : 'voice.err.net', true);
    begin();
  }
  async function describe() { const s = await services(), e = pick(s); $('voiceEngine').textContent = e ? T('voice.uses', { name: engineLabel(e) }) : T(s.online ? 'voice.err.none' : 'voice.err.net'); $('voiceStart').disabled = !e; }

  /* ------------------------------------------------------------------ open, close, buttons */
  function open() {
    if (V.open) { if (V.docked) dock(false); return; }
    V.open = true; el.hidden = false; document.documentElement.classList.add('voice-on'); V.lastFocus = document.activeElement; dock(false); A.T && NS.i18n.apply(el);
    if (!V.running) { setState('idle', T('voice.st.idle')); showSaid(''); showHeard(''); controls(); describe(); }
    kick(); $('voiceStart').focus({ preventScroll: true });
  }
  function close() { end(); V.open = false; el.hidden = true; document.documentElement.classList.remove('voice-full', 'voice-on'); cancelAnimationFrame(V.raf); V.raf = 0; if (V.actx) { V.actx.close().catch(() => null); V.actx = null; } if (V.lastFocus && V.lastFocus.focus) V.lastFocus.focus({ preventScroll: true }); }
  $('voiceStart').addEventListener('click', start);
  $('voiceEnd').addEventListener('click', () => (V.running ? end() : close()));
  $('voiceStop').addEventListener('click', stopSpeaking);
  $('voiceMute').addEventListener('click', () => { if (!V.running) return; V.muted = !V.muted; controls();
    if (V.engine === 'live' && V.live) { V.live.mute(V.muted); return setState(V.muted ? 'muted' : 'listening'); }
    if (V.muted) { V.token++; stopListening(); if (synth) synth.cancel(); setState('muted'); } else { V.lastHeard = Date.now(); listen(); } });
  $('voiceDock').addEventListener('click', () => dock(!V.docked));
  $('orbBtn').addEventListener('click', () => { if (V.docked) return dock(false); if (V.state === 'speaking') stopSpeaking(); });
  $('voiceToText').addEventListener('click', () => { close(); A.openChat(); });
  $('voiceYes').addEventListener('click', () => { const o = V.offer; clearAsk(); if (o && o.kind === 'switch') return o.yes(); if (V.engine === 'live' && V.live) return V.live.sayText('yes'); V.token++; stopListening(); if (synth) synth.cancel(); handle('yes'); });
  $('voiceNo').addEventListener('click', () => { const o = V.offer; clearAsk(); if (o && o.kind === 'switch') return fail('voice.declined', true); if (V.engine === 'live' && V.live) return V.live.sayText('no'); V.token++; stopListening(); if (synth) synth.cancel(); handle('no'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && V.open && !e.defaultPrevented) { e.preventDefault(); if (V.docked || !V.running) close(); else dock(true); } });
  window.addEventListener('resize', size); window.addEventListener('ns:lang', () => { if (!V.open) return; setState(V.state); controls(); if (!V.running) describe(); if (V.rec) { V.token++; listen(); } });
  window.addEventListener('offline', () => { if (V.running && V.engine !== 'live') fail('voice.err.net', true); else if (V.open && !V.running) describe(); });
  window.addEventListener('online', () => { if (V.open && !V.running) describe(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && V.running && V.engine !== 'live') { V.token++; stopListening(); if (synth) synth.cancel(); V.muted = true; controls(); setState('muted'); } });   // tab in the background: stop listening

  NS.voice = { open, close, stopSpeaking, active: () => V.running, engineLabel: () => engineLabel(V.engine), debug: V };
})();
