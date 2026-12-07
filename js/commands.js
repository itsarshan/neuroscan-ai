/* Nora's command router: turns a typed or spoken sentence into ONE action from a fixed list, or into nothing.

   It is deterministic: plain pattern matching in English, Hindi (Devanagari) and Hinglish. No language model is asked,
   so it costs no API call, works offline, and cannot be talked into doing something that is not on the list.
   The actions themselves live in js/app.js (ACTIONS); this file only decides which one was meant.

   parse(text, state) -> { action, args } or null          say(key, lang, vars) -> the sentence Nora answers with */
(function (root) {
  const NS = root.NS = root.NS || {};

  /* word groups, written once and reused in the patterns below */
  const OPEN = '(?:open|go to|goto|take me to|navigate to|show me|show|visit|bring up|kholo|khol do|kholiye|kholna|open karo|open kar do|open kar|dikhao|dikha do|dikhaiye|chalo|jao|le chalo|par jao|pe jao|खोलो|खोल दो|खोलिए|दिखाओ|दिखा दो|दिखाइए|चलो|जाओ|ले चलो|ओपन करो|ओपन)';
  const PAGE = {
    home: '(?:home ?page|home|main page|start page|होम ?पेज|होम|मुख्य पृष्ठ)',
    analyze: '(?:analy[sz]is(?: page| studio)?|analy[sz]e page|studio|scan page|upload page|एनालिसिस|एनालाइज़ पेज|एनालाइज पेज|विश्लेषण|स्टूडियो)',
    research: '(?:research|रिसर्च|शोध)',
    technology: '(?:technology|tech page|how (?:it|this|the technology|neuroscan) works|टेक्नोलॉजी|तकनीक)',
    about: '(?:about(?: page| us)?|अबाउट|हमारे बारे)',
    team: '(?:team(?: page| section)?|developers page|टीम(?: पेज)?)',
    privacy: '(?:privacy(?: policy| page)?|प्राइवेसी|गोपनीयता)'
  };
  const HEAT = '(?:heat ?map|grad ?cam|gradcam|visuali[sz]ation|हीट ?मैप|ग्रैड ?कैम)';
  const ON = '(?:show|enable|turn on|display|bring back|dikhao|dikha do|on karo|on kar do|chalu karo|lagao|दिखाओ|दिखा दो|चालू करो|ऑन करो|लगाओ)';
  const OFF = '(?:hide|remove|turn off|disable|hatao|hata do|chhupao|chupao|band karo|off karo|off kar do|हटाओ|हटा दो|छुपाओ|छिपाओ|बंद करो|ऑफ करो)';
  const QUESTION = /^(?:what|why|how|when|who|which|is(?! (?:scan|image|result|report|mri|page) )|are|does|do|can you (?:explain|tell)|could you (?:explain|tell)|kya|kyu|kyun|kyon|kaise|kab|kaun|kitna|kitni|क्या|क्यों|कैसे|कब|कौन|कितना|कितनी)(?=\s|$)/;
  const SAMPLE = { a: 'glioma', b: 'meningioma', c: 'pituitary', d: 'notumor', 1: 'glioma', 2: 'meningioma', 3: 'pituitary', 4: 'notumor', one: 'glioma', two: 'meningioma', three: 'pituitary', four: 'notumor',
    ek: 'glioma', do: 'meningioma', teen: 'pituitary', char: 'notumor', glioma: 'glioma', meningioma: 'meningioma', pituitary: 'pituitary', 'no tumor': 'notumor', 'no tumour': 'notumor', notumor: 'notumor',
    'ए': 'glioma', 'बी': 'meningioma', 'सी': 'pituitary', 'डी': 'notumor', 'एक': 'glioma', 'दो': 'meningioma', 'तीन': 'pituitary', 'चार': 'notumor' };
  const has = (t, re) => new RegExp(re, 'i').test(t);

  /* lower case, no punctuation, no "nora," at the front, no filler words that carry no meaning */
  function clean(text) {
    return (' ' + String(text || '').toLowerCase().normalize('NFC').replace(/[.,!?;:"“”‘’'()।|]/g, ' ') + ' ')
      .replace(/\s(?:hey |hi |ok |okay )?(?:nora|नोरा)\s/g, ' ').replace(/\s(?:please|pls|plz|zara|jara|kripya|ज़रा|जरा|कृपया|प्लीज़|प्लीज)\s/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function parse(text, state) {
    const t = clean(text), st = state || {}; if (!t || t.length > 160) return null;      // long messages are questions, not commands
    const words = t.split(' ').length, isQ = QUESTION.test(t), act = (action, args) => ({ action, args: args || {} });

    // a pending yes/no question comes first
    if (st.confirming) {
      if (/^(?:yes|yeah|yep|yup|sure|confirm|do it|go ahead|ok|okay|haan|han|ha|haa|ji|ji haan|theek hai|thik hai|kar do|kardo|हाँ|हां|जी|जी हाँ|ठीक है|कर दो)(?: please| do it| kar do| karo)?$/.test(t)) return act('confirm', { yes: true });
      if (/^(?:no|nope|nah|cancel|don t|dont|do not|stop|nahi|nahin|na|mat karo|rehne do|rahne do|नहीं|ना|मत करो|रहने दो|कैंसल)(?: thanks| karo)?$/.test(t)) return act('confirm', { yes: false });
    }
    // stop speaking: only when it is the whole message
    if (/^(?:stop|stop speaking|stop talking|stop it|be quiet|quiet|silence|shut up|enough|chup|chup raho|chup ho jao|ruk jao|ruko|bas|bas karo|चुप|चुप रहो|रुको|रुक जाओ|बस|बस करो|स्टॉप)$/.test(t)) return act('stopSpeaking');

    // explain this result (allowed to be phrased as a question)
    if (has(t, '(?:explain|samjhao|samjha do|samjhaiye|समझाओ|समझा दो|बताओ).{0,24}(?:result|prediction|reading|scan|नतीजा|नतीजे|रिज़ल्ट|रिजल्ट|प्रेडिक्शन|स्कैन)') || has(t, '(?:result|prediction|reading|नतीजा|नतीजे|रिज़ल्ट|रिजल्ट|प्रेडिक्शन).{0,24}(?:explain|samjhao|samjha do|ka matlab|ka kya matlab|mean|समझाओ|समझा दो|का मतलब|का क्या मतलब)')
      || /^what does (?:this|my|the) (?:result|prediction|reading|scan) mean$/.test(t)) return act('explainCurrentResult');

    // the team: before the "question" filter, because "who built NeuroScan?" is a question with a fixed answer on this site
    const part = t.match(/^(?:who|which (?:person|member)|kaun|kisne|kis ne|किसने|कौन) (?:worked on|works on|did|handled|handles|was responsible for|is responsible for|looked after|designed|trained|tested|wrote|ne kiya|ne banaya|dekhta hai) (?:the )?(.{3,60})$/) || t.match(/^(.{3,40}?) (?:kisne kiya|kis ne kiya|kisne banaya|kaun dekhta hai|किसने किया|किसने बनाया)(?: hai| है)?$/);
    if (part && root.NS.TEAM && root.NS.TEAM.find(part[1])) return act('showTeam', { topic: part[1] });
    if (has(t, '(?:team|टीम) ?(?:page|पेज)') && words <= 7) return act('navigateToPage', { page: 'team' });          // "open the team page": just go there
    if (has(t, '(?:who|kisne|kis ne|kaun|kinhone|किसने|किन्होंने|कौन).{0,24}(?:built|made|created|developed|build|banaya|banayi|develop|बनाया|बनाई)') || has(t, '(?:meet|show|open|see|dikhao|kholo|दिखाओ|खोलो).{0,20}(?:the |our |your )?(?:team|developers|creators|makers|builders|टीम|डेवलपर)')
      || /^(?:the )?(?:team|developers|टीम)(?: section| page| dikhao| kholo| दिखाओ)?$/.test(t) || has(t, '(?:team|developers|टीम) (?:section|ke baare|के बारे)')) return words <= 9 ? act('showTeam') : null;

    // language: before the "question" filter, because "hindi mein samjhao" is a request, not a question
    if (has(t, '(?:hinglish|हिंग्लिश)')) return words <= 6 ? act('changeLanguage', { lang: 'hg' }) : null;
    if (has(t, '(?:hindi|हिंदी|हिन्दी)') && (has(t, '(?:mein|me|main|in|speak|switch|bolo|batao|samjhao|में|बोलो|बताओ|समझाओ)') || words <= 2)) return words <= 6 ? act('changeLanguage', { lang: 'hi' }) : null;
    if (has(t, '(?:english|अंग्रेज़ी|अंग्रेजी|इंग्लिश)') && (has(t, '(?:mein|me|main|in|speak|switch|bolo|batao|samjhao|में|बोलो|बताओ|समझाओ)') || words <= 2)) return words <= 6 ? act('changeLanguage', { lang: 'en' }) : null;

    if (isQ) return null;                                                                // "what is the research about?" is a question for Nora, not a request to navigate

    // viewer
    if ((has(t, OFF) && has(t, HEAT)) || has(t, '(?:show|dikhao|दिखाओ)?.{0,10}(?:original|ओरिजिनल|मूल)(?: mri| image| scan| तस्वीर| इमेज)?(?: dikhao| दिखाओ)?$') && words <= 6) return act('toggleHeatmap', { on: false });
    if ((has(t, ON) && has(t, HEAT)) || new RegExp('^' + HEAT + '$', 'i').test(t)) return act('toggleHeatmap', { on: true });
    if (/(?:reset (?:the )?zoom|zoom reset|normal size|actual size|ज़ूम रीसेट|जूम रीसेट)/.test(t)) return act('changeZoom', { dir: 'reset' });
    if (/(?:zoom out|chhota karo|chota karo|door karo|ज़ूम आउट|जूम आउट|छोटा करो)/.test(t)) return act('changeZoom', { dir: 'out' });
    if (/(?:zoom in|zoom karo|bada karo|paas lao|ज़ूम इन|जूम इन|ज़ूम करो|जूम करो|बड़ा करो)/.test(t)) return act('changeZoom', { dir: 'in' });

    // report
    if (has(t, '(?:download|save|generate|make|create|get|export|de do|dedo|banao|bana do|chahiye|डाउनलोड|सेव|बनाओ|बना दो|दे दो|चाहिए).{0,30}(?:report|pdf|रिपोर्ट|पीडीएफ)') || has(t, '(?:report|pdf|रिपोर्ट|पीडीएफ).{0,20}(?:download|save|de do|dedo|banao|bana do|chahiye|डाउनलोड|सेव|बनाओ|बना दो|दे दो|चाहिए)')) return act('downloadReport');

    // destructive: both ask before doing
    if (has(t, '(?:clear|delete|erase|remove|wipe|saaf|hatao|mita do|साफ़|साफ|हटाओ|मिटा दो|क्लियर|डिलीट).{0,20}(?:history|session|everything|sab kuch|हिस्ट्री|सेशन|सब कुछ)') || has(t, '(?:history|session|हिस्ट्री|सेशन).{0,16}(?:clear|delete|saaf|hatao|mita do|साफ़|साफ|हटाओ|मिटा दो|क्लियर|डिलीट)')) return act('clearHistory');
    if (/(?:(?:start|begin|open|shuru)(?: a| ek)? new scan|^new scan$|naya scan|nayi scan|reset (?:the )?(?:analysis|scan)|start over|नया स्कैन|नई स्कैन|फिर से शुरू)/.test(t)) return act('resetAnalysis');

    // samples
    const pick = t.match(/(?:sample|सैंपल|सैम्पल|नमूना)\s*(?:number |no |नंबर )?(a|b|c|d|1|2|3|4|one|two|three|four|ek|do|teen|char|ए|बी|सी|डी|एक|दो|तीन|चार)(?=\s|$)/) || t.match(/(glioma|meningioma|pituitary|no tumou?r|notumor)\s*(?:wala |ka |का |वाला )?(?:sample|सैंपल|सैम्पल)/);
    if (pick && SAMPLE[pick[1]]) return act('selectSample', { key: SAMPLE[pick[1]] });
    if (has(t, '(?:sample|सैंपल|सैम्पल|नमूना|नमूने)') && words <= 9) return act('showSamples');

    // stability and analysis
    if (has(t, '(?:stability|stable|स्थिरता|स्टेबिलिटी)') && words <= 8) return act('runStabilityTest');
    if (has(t, '(?:analy[sz]e|analyze karo|scan karo|jaanch karo|janch karo|check karo|एनालाइज़|एनालाइज|जाँच करो|जांच करो|विश्लेषण करो).{0,24}(?:scan|image|mri|picture|it|this|isko|ise|स्कैन|इमेज|इसे|इसको|तस्वीर)') || /^(?:analy[sz]e|run (?:the )?analysis|start (?:the )?analysis|analyze karo|analysis karo|analysis chalao|scan karo|एनालाइज़ करो|एनालाइज करो|विश्लेषण करो|जाँच करो|जांच करो)$/.test(t)
      || has(t, '(?:is|this|इस) ?(?:scan|image|स्कैन|इमेज) ?(?:ko|को) ?(?:analy[sz]e|check|एनालाइज़|एनालाइज|चेक)')) return act('analyzeScan');

    // moving around
    if (/(?:go back|previous page|last page|peeche jao|piche jao|wapas jao|wapas chalo|back jao|पीछे जाओ|वापस जाओ|वापस चलो|पिछला पेज|पिछले पेज)/.test(t) || /^(?:back|wapas|peeche|वापस|पीछे)$/.test(t)) return act('goBack');
    if (/(?:scroll (?:to (?:the )?)?top|top of (?:the )?page|sabse upar|bilkul upar|top par|top pe|सबसे ऊपर|बिल्कुल ऊपर)/.test(t)) return act('scrollPage', { dir: 'top' });
    if (/(?:scroll (?:to (?:the )?)?bottom|bottom of (?:the )?page|sabse neeche|sabse niche|सबसे नीचे)/.test(t)) return act('scrollPage', { dir: 'bottom' });
    if (/(?:scroll up|upar jao|upar karo|upar scroll|ऊपर जाओ|ऊपर करो|ऊपर स्क्रॉल|स्क्रॉल अप)/.test(t)) return act('scrollPage', { dir: 'up' });
    if (/(?:scroll down|scroll karo|neeche jao|niche jao|neeche karo|neeche scroll|aage dikhao|नीचे जाओ|नीचे करो|नीचे स्क्रॉल|स्क्रॉल डाउन|स्क्रॉल करो)/.test(t) || /^(?:scroll|neeche|niche|नीचे|स्क्रॉल)$/.test(t)) return act('scrollPage', { dir: 'down' });
    if (has(t, '(?:accuracy|performance metrics|model performance|results of the model|एक्यूरेसी|सटीकता)') && words <= 8) return act('showAccuracy');
    if (has(t, '(?:tell me about|about) (?:the |this )?project') || has(t, '(?:project|प्रोजेक्ट) (?:ke|के) (?:baare|bare|बारे)')) return act('navigateToPage', { page: 'about' });
    if (/(?:voice mode|voice chat|start voice|talk to me|baat karo|आवाज़ में|वॉइस मोड)/.test(t) && words <= 6) return act('openVoice');

    for (const page of ['analyze', 'research', 'technology', 'privacy', 'team', 'about', 'home']) {
      const p = PAGE[page];
      if (has(t, OPEN + '.{0,24}' + p) || has(t, p + '.{0,20}' + OPEN) || new RegExp('^(?:the )?' + p + '(?: page| pe| par| पेज| पर)?$', 'i').test(t)) return act('navigateToPage', { page });
    }
    return null;
  }

  /* What Nora says after an action. Short on purpose: these are spoken. Keys starting with x. are the honest "could not" answers. */
  const SAY = {
    'nav.home': ['Opening the homepage.', 'होमपेज खोल रही हूँ।', 'Homepage khol rahi hoon.'],
    'nav.analyze': ['Sure, opening the analysis studio.', 'ज़रूर, एनालिसिस स्टूडियो खोल रही हूँ।', 'Sure, analysis studio khol rahi hoon.'],
    'nav.research': ['Here is the research page.', 'यह रहा रिसर्च पेज।', 'Yeh raha research page.'],
    'nav.technology': ['Here is how the technology works.', 'यह रही टेक्नोलॉजी की जानकारी।', 'Yeh rahi technology ki jaankari.'],
    'nav.about': ['Here is the page about the project.', 'यह रहा प्रोजेक्ट के बारे में पेज।', 'Yeh raha project ke baare mein page.'],
    'nav.team': ['Here is the team page.', 'यह रहा टीम पेज।', 'Yeh raha team page.'],
    'nav.privacy': ['Here is the privacy page.', 'यह रहा प्राइवेसी पेज।', 'Yeh raha privacy page.'],
    'back': ['Going back.', 'पीछे जा रही हूँ।', 'Peeche ja rahi hoon.'],
    'scroll.down': ['Scrolling down.', 'नीचे कर रही हूँ।', 'Neeche kar rahi hoon.'], 'scroll.up': ['Scrolling up.', 'ऊपर कर रही हूँ।', 'Upar kar rahi hoon.'],
    'scroll.top': ['Back at the top.', 'सबसे ऊपर आ गए।', 'Sabse upar aa gaye.'], 'scroll.bottom': ['At the bottom of the page.', 'पेज के सबसे नीचे आ गए।', 'Page ke sabse neeche aa gaye.'],
    'accuracy': ['Here are the model\'s measured results on the test set.', 'यह रहे टेस्ट सेट पर मॉडल के नतीजे।', 'Yeh rahe test set par model ke results.'],
    'samples': ['Here are four public sample scans. Say, for example, "select sample A".', 'यह रहे चार सार्वजनिक सैंपल स्कैन। जैसे कहें, "सैंपल ए चुनो"।', 'Yeh rahe chaar public sample scans. Jaise bolo, "sample A select karo".'],
    'sample': ['Sample {name} is loaded and analyzed.', 'सैंपल {name} लोड होकर एनालाइज़ हो गया।', 'Sample {name} load hokar analyze ho gaya.'],
    'analyzed': ['The analysis is done. The result is on screen.', 'एनालिसिस पूरा हो गया। नतीजा स्क्रीन पर है।', 'Analysis ho gaya. Result screen par hai.'],
    'analyzed.already': ['This scan is already analyzed. The result is on screen.', 'यह स्कैन पहले ही एनालाइज़ हो चुका है। नतीजा स्क्रीन पर है।', 'Yeh scan pehle hi analyze ho chuka hai. Result screen par hai.'],
    'analyzed.unable': ['The analysis ran, but NeuroScan could not give a reading for this image.', 'एनालिसिस चला, पर NeuroScan इस इमेज के लिए कोई रीडिंग नहीं दे सका।', 'Analysis chala, par NeuroScan is image ke liye reading nahi de saka.'],
    'heat.on': ['Here is the map of the regions that influenced the model\'s reading.', 'यह रहा उन हिस्सों का नक्शा जिन्होंने मॉडल की रीडिंग पर असर डाला।', 'Yeh raha un regions ka map jinhone model ki reading ko influence kiya.'],
    'heat.off': ['Showing the original image.', 'मूल इमेज दिखा रही हूँ।', 'Original image dikha rahi hoon.'],
    'zoom.in': ['Zoomed in to {n} percent.', '{n} प्रतिशत तक ज़ूम किया।', '{n} percent tak zoom kiya.'], 'zoom.out': ['Zoomed out to {n} percent.', '{n} प्रतिशत तक ज़ूम आउट किया।', '{n} percent tak zoom out kiya.'], 'zoom.reset': ['Zoom is back to normal.', 'ज़ूम सामान्य कर दिया।', 'Zoom normal kar diya.'],
    'stab.same': ['The stability test is done. The reading stayed the same.', 'स्टेबिलिटी टेस्ट पूरा हुआ। रीडिंग वही रही।', 'Stability test ho gaya. Reading same rahi.'],
    'stab.changed': ['The stability test is done. The reading changed, so treat it with caution.', 'स्टेबिलिटी टेस्ट पूरा हुआ। रीडिंग बदल गई, इसलिए सावधानी से देखें।', 'Stability test ho gaya. Reading badal gayi, isliye dhyan se dekho.'],
    'lang': ['Okay, I will speak English.', 'ठीक है, अब मैं हिंदी में बात करूँगी।', 'Theek hai, ab main Hinglish mein baat karungi.'],
    'report': ['Your research report is ready. It was made on this device.', 'आपकी रिसर्च रिपोर्ट तैयार है। यह इसी डिवाइस पर बनी है।', 'Aapki research report ready hai. Yeh isi device par bani hai.'],
    'confirm.reset': ['This removes the current scan from the viewer. Shall I go ahead?', 'इससे मौजूदा स्कैन व्यूअर से हट जाएगा। क्या आगे बढ़ूँ?', 'Isse current scan viewer se hat jayega. Aage badhun?'],
    'confirm.clear': ['This erases every scan and the chat from this session. Shall I go ahead?', 'इससे इस सेशन के सभी स्कैन और चैट मिट जाएँगे। क्या आगे बढ़ूँ?', 'Isse is session ke saare scans aur chat mit jayenge. Aage badhun?'],
    'cancelled': ['Okay, I left it as it is.', 'ठीक है, मैंने कुछ नहीं बदला।', 'Theek hai, maine kuch change nahi kiya.'],
    'reset.done': ['Ready for a new scan.', 'नए स्कैन के लिए तैयार।', 'Naye scan ke liye ready.'], 'clear.done': ['The session is cleared.', 'सेशन साफ़ कर दिया।', 'Session clear kar diya.'],
    'stopped': ['Okay.', 'ठीक है।', 'Theek hai.'], 'voice': ['Opening voice mode.', 'वॉइस मोड खोल रही हूँ।', 'Voice mode khol rahi hoon.'],
    'x.unknownPage': ['I do not know that page.', 'मुझे वह पेज नहीं पता।', 'Mujhe woh page nahi pata.'],
    'x.noBack': ['There is no earlier page to go back to.', 'पीछे जाने के लिए कोई पिछला पेज नहीं है।', 'Peeche jaane ke liye koi previous page nahi hai.'],
    'x.busy': ['An analysis is running. Please ask again in a moment.', 'एक एनालिसिस चल रहा है। थोड़ी देर में फिर कहें।', 'Ek analysis chal raha hai. Thodi der mein phir bolo.'],
    'x.scanOpen': ['A scan is already open. Say "start a new scan" first.', 'एक स्कैन पहले से खुला है। पहले कहें "नया स्कैन शुरू करो"।', 'Ek scan pehle se open hai. Pehle bolo "naya scan shuru karo".'],
    'x.noSample': ['I could not tell which sample you meant. There are samples A, B, C and D.', 'मैं समझ नहीं पाई कौन सा सैंपल। सैंपल ए, बी, सी और डी हैं।', 'Main samajh nahi paayi kaun sa sample. Sample A, B, C aur D hain.'],
    'x.modelLoading': ['The model is still loading on this device. Please try again in a few seconds.', 'मॉडल अभी इस डिवाइस पर लोड हो रहा है। कुछ सेकंड में फिर कोशिश करें।', 'Model abhi is device par load ho raha hai. Kuch seconds mein phir try karo.'],
    'x.failed': ['That did not work, so nothing was changed.', 'यह नहीं हो पाया, इसलिए कुछ नहीं बदला।', 'Yeh nahi ho paya, isliye kuch change nahi hua.'],
    'x.noScan': ['There is no scan selected yet. Choose a sample or upload an image first.', 'अभी कोई स्कैन चुना नहीं गया है। पहले कोई सैंपल चुनें या इमेज अपलोड करें।', 'Abhi koi scan select nahi hai. Pehle sample chuno ya image upload karo.'],
    'x.refused': ['ScanGuard stopped this image, so it cannot be analyzed.', 'ScanGuard ने इस इमेज को रोक दिया, इसलिए इसका एनालिसिस नहीं हो सकता।', 'ScanGuard ne is image ko rok diya, isliye iska analysis nahi ho sakta.'],
    'x.noResult': ['There is no result for this scan yet. Say "analyze this scan" first.', 'इस स्कैन का अभी कोई नतीजा नहीं है। पहले कहें "इस स्कैन को एनालाइज़ करो"।', 'Is scan ka abhi koi result nahi hai. Pehle bolo "is scan ko analyze karo".'],
    'x.zoomMax': ['That is as far in as the viewer goes.', 'व्यूअर इससे ज़्यादा ज़ूम नहीं कर सकता।', 'Viewer isse zyada zoom in nahi kar sakta.'],
    'x.zoomMin': ['The image is already at its normal size.', 'इमेज पहले से सामान्य आकार में है।', 'Image pehle se normal size mein hai.'],
    'x.nothingToReset': ['There is no scan open, so there is nothing to reset.', 'कोई स्कैन खुला नहीं है, इसलिए रीसेट करने को कुछ नहीं है।', 'Koi scan open nahi hai, isliye reset karne ko kuch nahi hai.'],
    'x.nothingToClear': ['The session is already empty.', 'सेशन पहले से खाली है।', 'Session pehle se empty hai.'],
    'x.nothingToConfirm': ['There is nothing waiting for a yes or no.', 'अभी हाँ या ना के लिए कुछ बाकी नहीं है।', 'Abhi haan ya na ke liye kuch pending nahi hai.'],
    'x.unknown': ['I cannot do that on this site.', 'मैं इस साइट पर यह नहीं कर सकती।', 'Main is site par yeh nahi kar sakti.']
  };
  const IDX = { en: 0, hi: 1, hg: 2 };
  function say(key, lang, vars) { const e = SAY[key] || SAY['x.unknown']; let s = e[IDX[lang] || 0]; if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)); return s; }

  /* the same allowlist, described for Gemini Live function calling (js/voice-live.js and api/voice-token.js use the same names) */
  const ACTION_NAMES = ['navigateToPage', 'goBack', 'scrollPage', 'showAccuracy', 'showTeam', 'showSamples', 'selectSample', 'analyzeScan', 'toggleHeatmap', 'changeZoom', 'explainCurrentResult', 'runStabilityTest', 'changeLanguage', 'downloadReport', 'resetAnalysis', 'clearHistory', 'confirm', 'stopSpeaking'];
  NS.commands = { parse, say, clean, SAY, ACTION_NAMES };
  if (typeof module !== 'undefined') module.exports = NS.commands;
})(typeof self !== 'undefined' ? self : globalThis);
