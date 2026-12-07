// Stand-ins for the browser's speech engines, used by the automated tests (there is no microphone or loudspeaker in the test machine).
window.__spoken = []; window.__say = []; window.__srStarts = 0; window.__srLang = [];
window.SpeechSynthesisUtterance = function (t) { this.text = t; };
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => [], cancel() { window.__cancelled = (window.__cancelled || 0) + 1; },
  speak(u) { window.__spoken.push({ text: u.text, lang: u.lang }); setTimeout(() => { u.onstart && u.onstart(); u.onboundary && u.onboundary(); }, 10); setTimeout(() => { u.onend && u.onend(); }, window.__ttsMs || 40); } } });
window.SpeechRecognition = window.webkitSpeechRecognition = function () {
  const me = this; let dead = false;
  this.start = () => { window.__srStarts++; window.__srLang.push(me.lang); const next = window.__say.shift();
    if (next && next.error) return setTimeout(() => { if (!dead && me.onerror) me.onerror({ error: next.error }); }, 30);
    if (next) setTimeout(() => { if (dead) return; me.onspeechstart && me.onspeechstart(); me.onresult && me.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: next }], { isFinal: true })] }); }, 60);
    else setTimeout(() => { if (!dead && me.onend) me.onend(); }, 400); };
  this.abort = this.stop = () => { dead = true; };
};
