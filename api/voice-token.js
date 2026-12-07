/* Real-time voice for Nora through the Gemini Live API. OPTIONAL and EXPERIMENTAL.

   The browser must talk to Gemini directly (a serverless function cannot hold a live audio connection open), but it must
   never see the permanent API key. So this function swaps the key for a short-lived, single-use token:
     - it can start one session, within one minute of being issued;
     - it stops working after ten minutes;
     - the model, Nora's instructions and the list of site actions are fixed HERE, inside the token. The browser cannot change them.

   Setup (optional): add GEMINI_API_KEY in Vercel. GEMINI_LIVE_MODEL overrides the model. Without the key this function says
   "not configured" and the site uses turn-based voice instead.

   GET  /api/voice-token -> { configured, model, plans }
   POST /api/voice-token    { lang, plan }  ->  { token, model, plan, locked, setup, expiresAt, maxSeconds }

   Written from Google's published documentation (ephemeral tokens, Live API WebSockets). It has not been run against the real service. */
const { tooMany, ipOf, sameSite, readBody } = require('./_shared.js');
const TEAM = require('../js/team.js');
/* Model: gemini-3.8-live is the Live model used throughout Google's Live API documentation and is listed with a free tier on the
   pricing page (checked 7 Dec 2026). GEMINI_LIVE_MODEL overrides it. If the first choice is refused, later "plans" try the others. */
const MODELS = [process.env.GEMINI_LIVE_MODEL, 'gemini-3.8-live', 'gemini-4-live', 'gemini-3.1-flash-live-preview'].filter((m, i, a) => m && /^[\w.-]{3,80}$/.test(m) && a.indexOf(m) === i);
const MODEL = MODELS[0];
const URL_TOKEN = 'https://generativelanguage.googleapis.com/v1beta/auth_tokens';
const LIMITS = { perMinute: 8, sessionSeconds: 600, startSeconds: 60, timeoutMs: 8000 };

const LANGUAGE = {
  en: 'Speak English.',
  hi: 'Speak Hindi. Keep technical names such as glioma, MRI and Grad-CAM in English.',
  hg: 'Speak Hinglish: everyday Hindi mixed with common English words.'
};
const SYSTEM = `You are Nora, the voice assistant of NeuroScan AI, a final-year student research project. NeuroScan classifies one brain MRI image as glioma, meningioma, pituitary tumor or no tumor, with a 5.7 MB model that runs inside the visitor's browser. Tested on 455 held-out images from one public dataset: tumor versus no tumor 98.5%, four-class accuracy 89.7%. These figures are dataset-specific and not clinically validated. NeuroScan is an educational and research prototype, not a medical diagnostic device.

How to talk: one or two short spoken sentences. Friendly and plain. No lists.

Operating the site: when the visitor asks to open a page, load a sample, analyze, show or hide the heatmap, zoom, run the stability test, download the report, change language, start a new scan or clear the history, call the matching function. Say that something was done only after the function result says ok is true. If ok is false, tell the visitor the reason given in the result. For resetAnalysis and clearHistory the site asks the visitor to confirm; call confirm only after the visitor clearly says yes or no.

The team of four: ${TEAM.facts()} Say nothing about them beyond this: no qualifications, experience or achievements. When asked who built NeuroScan, to meet the team, or who worked on a part of it, call showTeam and then answer in one or two sentences from these facts.

Privacy: you cannot see the visitor's scan, heatmap or result. They stay on the visitor's device. When asked to explain the result, call explainCurrentResult: the site reads the explanation aloud itself, so say nothing more afterwards. Never guess a result.

Safety: you are not a doctor. Never diagnose, never give a prognosis, never recommend or dose any treatment. If someone describes symptoms, say they should see a neurologist, and that seizures, sudden loss of vision, repeated vomiting or sudden weakness need emergency care. Ask visitors not to share names or medical history. If asked about anything other than brain tumors, MRI, machine learning or this project, say you can only help with those. Answer a general question directly, starting with the answer; do not open with a disclaimer such as "I am not a medical professional". Only when someone asks about their own health, risk or scan, say in one short sentence that you cannot assess an individual person, then give the general information. Give a number only if you are confident of it, and say it is approximate.`;

const S = (description, e) => (e ? { type: 'STRING', description, enum: e } : { type: 'STRING', description });
const fn = (name, description, properties, required) => (properties ? { name, description, parameters: { type: 'OBJECT', properties, required: required || Object.keys(properties) } } : { name, description });
/* The same allowlist as ACTIONS in js/app.js. Anything else Gemini asks for is refused by the page. */
const TOOLS = [{ functionDeclarations: [
  fn('navigateToPage', 'Open one of the site pages.', { page: S('The page to open.', ['home', 'analyze', 'research', 'technology', 'about', 'team', 'privacy']) }),
  fn('goBack', 'Go back to the previous page.'),
  fn('scrollPage', 'Scroll the current page.', { dir: S('Direction.', ['down', 'up', 'top', 'bottom']) }),
  fn('showAccuracy', 'Open the measured model results on the research page.'),
  fn('showTeam', 'Open the team page.'),
  fn('showSamples', 'Show the four public sample scans.'),
  fn('selectSample', 'Load and analyze one public sample scan.', { key: S('Sample A is glioma, B is meningioma, C is pituitary, D is notumor.', ['glioma', 'meningioma', 'pituitary', 'notumor']) }),
  fn('analyzeScan', 'Analyze the image the visitor has selected.'),
  fn('toggleHeatmap', 'Show or hide the Grad-CAM heatmap.', { on: { type: 'BOOLEAN', description: 'true shows the heatmap, false shows the original image.' } }),
  fn('changeZoom', 'Zoom the image viewer.', { dir: S('Direction.', ['in', 'out', 'reset']) }),
  fn('explainCurrentResult', 'Have the site explain the current result aloud, on the device.'),
  fn('runStabilityTest', 'Run the prediction stability test.'),
  fn('changeLanguage', 'Change the language.', { lang: S('en is English, hi is Hindi, hg is Hinglish.', ['en', 'hi', 'hg']) }),
  fn('downloadReport', 'Make and download the PDF research report on the device.'),
  fn('resetAnalysis', 'Ask the visitor to confirm starting a new scan.'),
  fn('clearHistory', 'Ask the visitor to confirm clearing the session.'),
  fn('confirm', 'Answer a pending confirmation after the visitor said yes or no.', { yes: { type: 'BOOLEAN', description: 'true if the visitor agreed.' } })
] }];

/* What a session is set up with. The same object is either locked inside the token (the browser then cannot change it)
   or, where Google does not accept that, sent by the browser as its first message. */
const setupFor = (model, lang) => ({
  model: 'models/' + model,
  responseModalities: ['AUDIO'],
  systemInstruction: { parts: [{ text: SYSTEM + '\n\n' + LANGUAGE[lang] }] },
  tools: TOOLS,
  inputAudioTranscription: {},
  outputAudioTranscription: {},
  sessionResumption: {}
});
/* Plans, tried in order until one works. The ephemeral-token documentation shows only model, responseModalities and
   sessionResumption inside the token, so it is not certain that instructions and tools may be locked there too.
     0  everything locked in the token; the browser sends only the model name          (strictest)
     1  the documented fields locked in the token; the browser sends the full setup
     2  nothing locked; the browser sends the full setup
     3+ plan 2 with the next model in MODELS
   The key never leaves this function under any plan. */
const PLANS = 3 + Math.max(0, MODELS.length - 1);
function planBody(plan, lang, now) {
  const model = MODELS[plan <= 2 ? 0 : Math.min(MODELS.length - 1, plan - 2)], full = setupFor(model, lang), { model: m, ...config } = full;
  const base = { uses: 1, expireTime: new Date(now + LIMITS.sessionSeconds * 1000).toISOString(), newSessionExpireTime: new Date(now + LIMITS.startSeconds * 1000).toISOString() };
  if (plan === 0) return { model, body: { ...base, liveConnectConstraints: { model: m, config } }, setup: { model: m }, locked: true };
  if (plan === 1) return { model, body: { ...base, liveConnectConstraints: { model: m, config: { sessionResumption: {}, responseModalities: ['AUDIO'] } } }, setup: full, locked: false };
  return { model, body: base, setup: full, locked: false };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.GEMINI_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ configured: !!key, model: MODEL, plans: PLANS });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!key) return res.status(503).json({ error: 'no_key' });
  if (!sameSite(req)) return res.status(403).json({ error: 'forbidden' });
  if (tooMany('live', ipOf(req), LIMITS.perMinute)) return res.status(429).json({ error: 'slow_down' });
  const body = readBody(req); if (!body) return res.status(400).json({ error: 'bad_json' });
  const lang = LANGUAGE[body.lang] ? body.lang : 'en', now = Date.now();
  let plan = Number.isInteger(body.plan) && body.plan >= 0 && body.plan < PLANS ? body.plan : 0;

  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), LIMITS.timeoutMs);
  try {
    for (; plan < PLANS; plan++) {
      const p = planBody(plan, lang, now);
      const resp = await fetch(URL_TOKEN, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(p.body) });
      if (resp.status === 400 || resp.status === 404) { console.error('gemini_token_plan_refused', plan, resp.status); continue; }      // Google did not accept this shape or model: try the next plan
      if (!resp.ok) { console.error('gemini_token_error', resp.status); return res.status(resp.status === 429 ? 429 : 502).json({ error: resp.status === 429 ? 'busy' : 'upstream_' + resp.status }); }
      const data = await resp.json();
      if (!data || !data.name) return res.status(502).json({ error: 'no_token' });
      return res.status(200).json({ token: data.name, model: p.model, plan, plans: PLANS, locked: p.locked, setup: p.setup, expiresAt: p.body.expireTime, maxSeconds: LIMITS.sessionSeconds });
    }
    return res.status(502).json({ error: 'no_plan_accepted' });
  } catch (e) {
    console.error('gemini_token_unreachable', e && e.name);
    return res.status(504).json({ error: 'timeout' });
  } finally { clearTimeout(timer); }
};
module.exports.TOOL_NAMES = TOOLS[0].functionDeclarations.map(f => f.name);
