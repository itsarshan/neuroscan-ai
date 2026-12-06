// Optional AI answers for the "Ask" section, as a Vercel serverless function.
// It needs a free Groq API key in the Vercel project: Settings > Environment Variables > GROQ_API_KEY.
// The key stays on the server and is never sent to the browser. Without a key the site still works:
// the page falls back to its built-in notes.
const MODELS = [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'].filter(Boolean);

const SYSTEM = `You are the assistant inside NeuroScan, a student research project that classifies one brain MRI image as glioma, meningioma, pituitary tumor or no tumor.
Rules:
- Give general, educational information in plain English. 120 words at most.
- You are not a doctor. Never diagnose, never state a prognosis for this person, never recommend or dose any medicine or treatment.
- The model's reading can be wrong. Say so when relevant, and tell the user that only a radiologist's report on the full study counts.
- If asked what to do or not do, give safe general steps: see a neurologist or neurosurgeon, carry the full MRI, do not self-medicate, seek emergency care for seizures, sudden vision loss, repeated vomiting or sudden weakness.
- If the question is not about brain tumors, MRI or this project, say you can only help with those.`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: 'no_key' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const question = String(body.question || '').slice(0, 300).trim();
  if (!question) return res.status(400).json({ error: 'empty question' });
  const r = body.reading;
  const context = r ? `Current reading from the model: ${String(r.label).slice(0, 20)}, model confidence ${Number(r.confidence)}%, tumor probability ${Number(r.tumorProbability)}.` : 'No scan has been read yet.';
  for (const model of MODELS) {
    try {
      const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, temperature: 0.3, max_tokens: 400, messages: [{ role: 'system', content: SYSTEM + '\n' + context }, { role: 'user', content: question }] }),
      });
      if (!resp.ok) continue;                      // model retired or rate limited: try the next one
      const data = await resp.json();
      const answer = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (answer) return res.status(200).json({ answer: String(answer).trim(), model });
    } catch (e) { /* try the next model */ }
  }
  return res.status(502).json({ error: 'no_answer' });
};
