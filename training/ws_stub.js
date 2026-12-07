// Stand-in for the Gemini Live WebSocket, used by the automated tests. It records what the page sends and lets the test play Gemini's part.
(function () {
  const Real = window.WebSocket; window.__ws = null; window.__wsUrls = [];
  window.WebSocket = function (url) {
    if (!/generativelanguage/.test(url)) return new Real(url);
    const me = this; me.readyState = 0; me.sent = []; window.__ws = me; window.__wsUrls.push(url); window.__wsAll = (window.__wsAll || []).concat(me);
    me.send = d => { const m = JSON.parse(d); me.sent.push(m); if (!m.setup) return;
      if ((window.__wsReject || 0) > 0) { window.__wsReject--; return setTimeout(() => me.drop(window.__wsRejectReason || 'Request contains an invalid argument.'), 20); }      // play a Google that refuses this setup
      setTimeout(() => me.emit({ setupComplete: {} }), 20); };
    me.close = () => { me.readyState = 3; };
    me.emit = o => { if (me.onmessage) me.onmessage({ data: JSON.stringify(o) }); };
    me.drop = reason => { me.readyState = 3; if (me.onclose) me.onclose({ reason: reason || '', code: 1007 }); };
    setTimeout(() => { me.readyState = 1; if (me.onopen) me.onopen(); }, 20);
  };
})();
