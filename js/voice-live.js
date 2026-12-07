/* Real-time voice through the Gemini Live API. OPTIONAL and EXPERIMENTAL: loaded only when the site owner has set GEMINI_API_KEY.

   How it works:
     1. api/voice-token.js gives this page a short-lived, single-use token and the setup message to send. The permanent key stays on the server.
     2. The page opens a WebSocket to Google and streams microphone audio (16 kHz, 16-bit) while the visitor is not muted.
     3. Gemini answers with audio (played here), with text transcripts (shown), and sometimes with a "tool call" naming a site action.
        The page checks the name against the allowlist and runs it; Gemini never runs anything itself.
   Google's documentation leaves open exactly how much may be locked inside the token, so the server offers several "plans"
   (strictest first) and this file moves to the next one when Google refuses a connection before it is set up.
   Free-tier care: the microphone is not streamed while muted, the session closes itself after a quiet period and after a fixed
   maximum, and one reconnection is attempted with the session-resumption handle before giving up.

   probe() makes the same connection without a microphone, to check that the key, the model and the plan are accepted. */
(function () {
  const NS = window.NS;
  const WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';
  const QUIET_MS = 60000, SETUP_MS = 9000, QUOTA = /quota|exhaust|resource|billing|rate limit|429/i;
  const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  let goodPlan = 0; try { goodPlan = Math.max(0, +sessionStorage.getItem('ns-live-plan') || 0); } catch (e) { /* start at the strictest */ }

  async function token(lang, plan) {
    try { const r = await fetch('api/voice-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, plan }) }), j = await r.json().catch(() => null); return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  }
  /* Opens one connection and waits for Google to accept the setup. Resolves { ok, ws } or { ok:false, quota, code, reason }. */
  function openSocket(tk, handle, onMessage) {
    return new Promise(resolve => {
      let done = false; const ws = new WebSocket(WS + encodeURIComponent(tk.token));
      const finish = r => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
      const timer = setTimeout(() => { try { ws.close(); } catch (e) { /* gone */ } finish({ ok: false, code: 0, reason: 'no answer to the setup message' }); }, SETUP_MS);
      ws.onopen = () => ws.send(JSON.stringify({ setup: Object.assign({}, tk.setup, handle ? { sessionResumption: { handle } } : {}) }));
      ws.onmessage = async ev => { let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text()); } catch (e) { return; }
        if (!done && m.setupComplete) return finish({ ok: true, ws }); if (done) onMessage(m); };
      ws.onerror = () => { /* onclose follows */ };
      ws.onclose = ev => { const reason = String(ev.reason || '').slice(0, 200); if (!done) finish({ ok: false, quota: QUOTA.test(reason), code: ev.code || 0, reason }); else onMessage({ __closed: { quota: QUOTA.test(reason), code: ev.code || 0, reason } }); };
    });
  }
  /* Tries the plans in order, starting from the one that worked last time. */
  async function connect(lang, handle, onMessage, log) {
    let plans = 4;
    for (let plan = goodPlan; plan < plans; plan++) {
      const t = await token(lang, plan);
      if (t.status === 429) return { ok: false, quota: true, reason: 'token service: limit reached' };
      if (!t.j || !t.j.token) return { ok: false, reason: 'token service: ' + ((t.j && t.j.error) || t.status || 'unreachable') };
      plans = t.j.plans || plans; plan = t.j.plan;                                        // the server may already have skipped plans Google refused
      const r = await openSocket(t.j, handle, onMessage); if (log) log(plan, t.j.model, r);
      if (r.ok) { goodPlan = plan; try { sessionStorage.setItem('ns-live-plan', String(plan)); } catch (e) { /* remembered for this page only */ } return Object.assign(r, { tk: t.j, plan }); }
      if (r.quota) return r;
      r.plan = plan; r.model = t.j.model; if (plan >= plans - 1) return r;
    }
    return { ok: false, reason: 'no plan was accepted' };
  }

  function create(opt) {
    const L = { ws: null, mic: null, inCtx: null, outCtx: null, node: null, an: null, anBuf: null, inLv: 0, muted: false, closed: false, ready: false, handle: null, model: null, maxMs: 600000,
      t0: 0, lastActive: 0, playAt: 0, sources: [], timer: 0, resumed: false, heard: '', said: '', speaking: false, tokens: null };
    const send = o => { if (L.ws && L.ws.readyState === 1) L.ws.send(JSON.stringify(o)); };
    const finish = why => { if (L.closed) return; L.closed = true; clearInterval(L.timer); stopAudio(); try { if (L.ws) L.ws.close(); } catch (e) { /* gone */ }
      if (L.mic) L.mic.getTracks().forEach(t => t.stop()); [L.inCtx, L.outCtx].forEach(c => { if (c) c.close().catch(() => null); }); L.mic = L.inCtx = L.outCtx = null; opt.onEnd(why, { tokens: L.tokens, model: L.model, detail: L.why }); };

    function stopAudio() { L.sources.forEach(s => { try { s.onended = null; s.stop(); } catch (e) { /* ended */ } }); L.sources = []; L.playAt = 0; L.speaking = false; }
    function play(base64, mime) {
      const rate = +((mime || '').match(/rate=(\d+)/) || [])[1] || 24000, bin = atob(base64), n = bin.length >> 1, f = new Float32Array(n);
      for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v >= 0x8000) v -= 0x10000; f[i] = v / 0x8000; }
      const buf = L.outCtx.createBuffer(1, n, rate); buf.copyToChannel(f, 0); const src = L.outCtx.createBufferSource(); src.buffer = buf; src.connect(L.an);
      const at = Math.max(L.outCtx.currentTime + 0.03, L.playAt); src.start(at); L.playAt = at + buf.duration; L.sources.push(src);
      src.onended = () => { L.sources = L.sources.filter(x => x !== src); if (!L.sources.length && L.speaking) { L.speaking = false; if (!L.closed) opt.onState('listening'); } };
      if (!L.speaking) { L.speaking = true; opt.onState('speaking'); }
    }
    async function onMessage(m) {
      if (L.closed) return;
      if (m.__closed) { if (m.__closed.quota) return finish('quota'); if (L.handle && !L.resumed) return reconnect(); return finish('closed'); }
      L.lastActive = Date.now();
      if (m.usageMetadata && m.usageMetadata.totalTokenCount != null) L.tokens = m.usageMetadata.totalTokenCount;     // what Gemini itself reports for this session
      if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.newHandle) L.handle = m.sessionResumptionUpdate.newHandle;
      if (m.goAway) reconnect();
      if (m.toolCall && Array.isArray(m.toolCall.functionCalls)) {
        const out = [];
        for (const c of m.toolCall.functionCalls.slice(0, 3)) { let r; try { r = await opt.onTool(String(c.name), c.args && typeof c.args === 'object' ? c.args : {}); } catch (e) { r = { ok: false, message: 'The site could not do that.' }; }
          out.push({ name: c.name, id: c.id, response: { result: { ok: !!r.ok, message: String(r.message || '').slice(0, 300) } } }); }
        send({ toolResponse: { functionResponses: out } });
      }
      const sc = m.serverContent; if (!sc) return;
      if (sc.interrupted) { stopAudio(); opt.onState('listening'); }                       // the visitor spoke over Nora: stop her at once
      if (sc.inputTranscription && sc.inputTranscription.text) { L.heard += sc.inputTranscription.text; opt.onHeard(L.heard.trim()); }
      if (sc.outputTranscription && sc.outputTranscription.text) { L.said += sc.outputTranscription.text; opt.onSaid(L.said.trim()); }
      if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) sc.modelTurn.parts.forEach(p => { if (p.inlineData && p.inlineData.data) play(p.inlineData.data, p.inlineData.mimeType); });
      if (sc.turnComplete) { L.heard = ''; L.said = ''; }
    }
    async function reconnect() {                                                           // once per session, with the handle Google gave us
      if (L.resumed || L.closed || !L.handle) return; L.resumed = true; L.ready = false; opt.onState('connecting'); try { L.ws.onclose = null; L.ws.close(); } catch (e) { /* gone */ }
      const r = await connect(opt.lang, L.handle, onMessage); if (L.closed) return; if (!r.ok) return finish(r.quota ? 'quota' : 'closed'); L.ws = r.ws; L.ready = true; opt.onState(L.muted ? 'muted' : 'listening');
    }

    return {
      async start() {
        opt.onState('connecting');
        try {
          L.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
          L.inCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 }); await L.inCtx.audioWorklet.addModule('js/pcm-worklet.js');
          L.outCtx = new (window.AudioContext || window.webkitAudioContext)(); L.an = L.outCtx.createAnalyser(); L.an.fftSize = 512; L.anBuf = new Uint8Array(L.an.fftSize); L.an.connect(L.outCtx.destination);
          L.node = new AudioWorkletNode(L.inCtx, 'pcm-capture'); L.inCtx.createMediaStreamSource(L.mic).connect(L.node);
          L.node.port.onmessage = e => { L.inLv = Math.min(1, e.data.level * 4.5); if (e.data.level > 0.03) L.lastActive = Date.now();
            if (L.ready && !L.muted) send({ realtimeInput: { audio: { data: b64(e.data.pcm), mimeType: 'audio/pcm;rate=16000' } } }); };   // nothing is streamed while muted
        } catch (e) { return finish('mic'); }
        const r = await connect(opt.lang, null, onMessage); if (L.closed) { if (r.ok) try { r.ws.close(); } catch (e) { /* gone */ } return; }
        if (!r.ok) { L.why = r; return finish(r.quota ? 'quota' : 'failed'); }
        L.ws = r.ws; L.model = r.tk.model; L.maxMs = Math.min(600000, (r.tk.maxSeconds || 600) * 1000); L.ready = true; L.t0 = L.lastActive = Date.now(); opt.onState('listening');
        L.timer = setInterval(() => { const now = Date.now(); if (now - L.t0 > L.maxMs) finish('max'); else if (now - L.lastActive > QUIET_MS && !L.speaking) finish('idle'); }, 2000);
      },
      mute(on) { L.muted = !!on; if (on) send({ realtimeInput: { audioStreamEnd: true } }); },
      stopAudio,
      sayText(t) { send({ realtimeInput: { text: String(t).slice(0, 200) } }); },
      inLevel: () => L.inLv,
      outLevel() { if (!L.an) return 0; L.an.getByteTimeDomainData(L.anBuf); let s = 0; for (let i = 0; i < L.anBuf.length; i++) { const x = (L.anBuf[i] - 128) / 128; s += x * x; } return Math.min(1, Math.sqrt(s / L.anBuf.length) * 4); },
      model: () => L.model, why: () => L.why,
      close(why) { finish(why || 'end'); }
    };
  }
  /* Connection test without a microphone: is the key accepted, which model and plan work, and what does Google say if not. */
  async function probe(lang) {
    const steps = [], r = await connect(lang || 'en', null, () => null, (plan, model, res) => steps.push({ plan, model, ok: res.ok, code: res.code || 0, reason: res.reason || '' }));
    if (r.ok) try { r.ws.close(); } catch (e) { /* gone */ }
    return { ok: !!r.ok, quota: !!r.quota, model: r.ok ? r.tk.model : r.model || null, plan: r.ok ? r.plan : null, locked: r.ok ? !!r.tk.locked : null, reason: r.ok ? '' : r.reason || '', steps };
  }
  NS.voiceLive = { create, probe };
})();
