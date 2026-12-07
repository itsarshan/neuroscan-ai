/* Tests for Nora's command router (js/commands.js): which sentence maps to which action, in English, Hindi and Hinglish,
   and which sentences must NOT be treated as commands.   Run:  node training/test_commands.js */
require('../js/team.js'); const C = require('../js/commands.js'); let pass = 0, fail = 0;
const show = r => (r ? r.action + (Object.keys(r.args).length ? ' ' + JSON.stringify(r.args) : '') : 'null');
function t(text, want, state) { const r = C.parse(text, state), got = show(r); if (got === want) pass++; else { fail++; console.log(`FAIL "${text}" -> ${got}   (wanted ${want})`); } }
const nav = p => `navigateToPage {"page":"${p}"}`;
// navigation
t('Open the analysis page', nav('analyze')); t('Nora, analysis page kholo.', nav('analyze')); t('open analysis', nav('analyze')); t('take me to the studio', nav('analyze')); t('एनालिसिस पेज खोलो', nav('analyze')); t('analysis page open karo', nav('analyze'));
t('Open research', nav('research')); t('Research page open karo', nav('research')); t('research page kholo', nav('research')); t('रिसर्च पेज दिखाओ', nav('research')); t('research', nav('research')); t('go to research please', nav('research'));
t('Go to homepage', nav('home')); t('Nora, open the homepage.', nav('home')); t('home page pe jao', nav('home')); t('होम पेज खोलो', nav('home')); t('home', nav('home'));
t('Show me how the technology works', nav('technology')); t('open technology', nav('technology')); t('technology page dikhao', nav('technology')); t('टेक्नोलॉजी पेज खोलो', nav('technology'));
t('Open the About page', nav('about')); t('Tell me about the project', nav('about')); t('project ke baare mein batao', nav('about')); t('प्रोजेक्ट के बारे में बताओ', nav('about'));
t('Show me the privacy policy', nav('privacy')); t('privacy page kholo', nav('privacy')); t('प्राइवेसी पेज दिखाओ', nav('privacy'));
t('Nora, open the team page.', nav('team')); t('Team page kholo.', nav('team')); t('टीम पेज खोलो', nav('team')); t('Go back to the previous page', 'goBack'); t('wapas jao', 'goBack'); t('पीछे जाओ', 'goBack'); t('back', 'goBack');
t('Scroll down', 'scrollPage {"dir":"down"}'); t('neeche jao', 'scrollPage {"dir":"down"}'); t('नीचे स्क्रॉल करो', 'scrollPage {"dir":"down"}'); t('scroll up', 'scrollPage {"dir":"up"}'); t('Scroll to the top', 'scrollPage {"dir":"top"}'); t('sabse upar jao', 'scrollPage {"dir":"top"}'); t('scroll to the bottom', 'scrollPage {"dir":"bottom"}');
t('Show model accuracy', 'showAccuracy'); t('Show the model accuracy', 'showAccuracy'); t('accuracy dikhao', 'showAccuracy'); t('एक्यूरेसी दिखाओ', 'showAccuracy');
// the team
for (const q of ['Meet the team', 'Show me the developers', 'Who built NeuroScan?', 'Open the team section', 'NeuroScan kisne banaya hai?', 'team dikhao', 'who made this', 'yeh kisne banaya', 'टीम दिखाओ', 'इसे किसने बनाया', 'who created neuroscan']) t(q, 'showTeam');
for (const q of ['Nora, show me the team', 'Who developed NeuroScan?', 'Meet the developers']) t(q, 'showTeam');
t('Who worked on machine learning?', 'showTeam {"topic":"machine learning"}'); t('who did the testing', 'showTeam {"topic":"testing"}'); t('who designed the interface', 'showTeam {"topic":"interface"}'); t('backend kisne banaya', 'showTeam {"topic":"backend"}'); t('who worked on the cure for cancer', 'null');
t('who discovered the MRI machine and how was the first one built in the seventies', 'null'); t('what is teamwork', 'null');
// samples and analysis
t('Show me a sample MRI', 'showSamples'); t('sample dikhao', 'showSamples'); t('सैंपल दिखाओ', 'showSamples'); t('open the sample scans', 'showSamples');
t('Select sample A', 'selectSample {"key":"glioma"}'); t('load sample b', 'selectSample {"key":"meningioma"}'); t('sample C select karo', 'selectSample {"key":"pituitary"}'); t('open sample 4', 'selectSample {"key":"notumor"}'); t('सैंपल ए चुनो', 'selectSample {"key":"glioma"}'); t('sample two kholo', 'selectSample {"key":"meningioma"}'); t('use the pituitary sample', 'selectSample {"key":"pituitary"}');
t('Analyze this scan', 'analyzeScan'); t('analyse the image', 'analyzeScan'); t('is scan ko analyze karo', 'analyzeScan'); t('run the analysis', 'analyzeScan'); t('इस स्कैन को एनालाइज़ करो', 'analyzeScan'); t('analyze karo', 'analyzeScan');
// viewer
t('Show the heatmap', 'toggleHeatmap {"on":true}'); t('Heatmap dikhao.', 'toggleHeatmap {"on":true}'); t('heat map on karo', 'toggleHeatmap {"on":true}'); t('हीटमैप दिखाओ', 'toggleHeatmap {"on":true}'); t('show grad cam', 'toggleHeatmap {"on":true}'); t('turn on the visualization', 'toggleHeatmap {"on":true}');
t('Hide the heatmap', 'toggleHeatmap {"on":false}'); t('heatmap hatao', 'toggleHeatmap {"on":false}'); t('heatmap band karo', 'toggleHeatmap {"on":false}'); t('हीटमैप हटाओ', 'toggleHeatmap {"on":false}'); t('show the original MRI', 'toggleHeatmap {"on":false}'); t('original dikhao', 'toggleHeatmap {"on":false}');
t('Zoom in', 'changeZoom {"dir":"in"}'); t('zoom karo', 'changeZoom {"dir":"in"}'); t('बड़ा करो', 'changeZoom {"dir":"in"}'); t('Zoom out', 'changeZoom {"dir":"out"}'); t('chhota karo', 'changeZoom {"dir":"out"}'); t('reset the zoom', 'changeZoom {"dir":"reset"}');
// results
t('Explain this result', 'explainCurrentResult'); t('result samjhao', 'explainCurrentResult'); t('is result ka matlab batao', 'explainCurrentResult'); t('what does this result mean', 'explainCurrentResult'); t('नतीजा समझाओ', 'explainCurrentResult'); t('explain my prediction', 'explainCurrentResult');
t('Run stability test', 'runStabilityTest'); t('stability test chalao', 'runStabilityTest'); t('स्टेबिलिटी टेस्ट चलाओ', 'runStabilityTest');
t('Download the report', 'downloadReport'); t('Download my report.', 'downloadReport'); t('Download the research report', 'downloadReport'); t('report download karo', 'downloadReport'); t('pdf bana do', 'downloadReport'); t('रिपोर्ट डाउनलोड करो', 'downloadReport'); t('mujhe report chahiye', 'downloadReport');
// language
t('Hindi mein samjhao', 'changeLanguage {"lang":"hi"}'); t('speak in hindi', 'changeLanguage {"lang":"hi"}'); t('हिंदी में बताओ', 'changeLanguage {"lang":"hi"}'); t('Hinglish mein batao', 'changeLanguage {"lang":"hg"}'); t('switch to english', 'changeLanguage {"lang":"en"}'); t('english mein bolo', 'changeLanguage {"lang":"en"}');
// destructive, confirmation, stop
t('Start a new scan', 'resetAnalysis'); t('naya scan shuru karo', 'resetAnalysis'); t('नया स्कैन शुरू करो', 'resetAnalysis'); t('Clear history', 'clearHistory'); t('history saaf karo', 'clearHistory'); t('हिस्ट्री साफ़ करो', 'clearHistory'); t('delete the session', 'clearHistory');
t('yes', 'confirm {"yes":true}', { confirming: true }); t('haan kar do', 'confirm {"yes":true}', { confirming: true }); t('हाँ', 'confirm {"yes":true}', { confirming: true }); t('no', 'confirm {"yes":false}', { confirming: true }); t('nahi', 'confirm {"yes":false}', { confirming: true }); t('रहने दो', 'confirm {"yes":false}', { confirming: true }); t('cancel', 'confirm {"yes":false}', { confirming: true });
t('yes', 'null'); t('no', 'null'); t('does the heatmap show the tumor', 'null'); t('is result ko samjhao', 'explainCurrentResult');
t('Stop speaking', 'stopSpeaking'); t('stop', 'stopSpeaking'); t('chup', 'stopSpeaking'); t('बस करो', 'stopSpeaking'); t('ruko', 'stopSpeaking');
// must NOT be commands: these are questions for the assistant
for (const q of ['What is a glioma?', 'what is the research about', 'How accurate is the model?', 'why is the prediction uncertain', 'glioma kya hota hai', 'MRI कैसे काम करता है?', 'how does grad-cam work', 'is my scan safe', 'kya yeh report sahi hai',
  'what is the capital of france', 'tell me about brain tumors', 'how do I stop a seizure', 'can you explain what privacy means here', 'I stopped taking my medicine and I want to know about meningioma', 'what does the heatmap show', 'क्या हीटमैप ट्यूमर दिखाता है',
  'the home of the pituitary gland is the sella', 'thank you', 'hello nora', 'how is the stability of this model measured in the research and is that enough']) t(q, 'null');
// every answer exists in three languages with the same placeholders
let bad = 0; const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const k of Object.keys(C.SAY)) { const v = C.SAY[k]; if (v.length !== 3 || v.some(x => !x || !x.trim()) || new Set(v.map(ph)).size !== 1) { bad++; console.log('BAD ANSWER', k); } }
if (!bad) pass++; else fail++;
console.log(`command router: ${pass} passed, ${fail} failed · ${Object.keys(C.SAY).length} answers x 3 languages`); process.exit(fail ? 1 : 0);
