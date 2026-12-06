/* Interface translations for the Analysis Studio: English, Hindi and Hinglish.
   Each entry is [english, hindi, hinglish]. {name} parts are filled in with numbers or names at run time.
   What is NOT translated, on purpose: the homepage, Research and About pages, tables inside the stability test and
   scan comparison, the technical details list and the PDF report (its built-in font has no Devanagari letters). */
(function (root) {
  const NS = root.NS = root.NS || {};
  const D = {
    'step.1': ['upload', 'अपलोड', 'upload'], 'step.2': ['analyze', 'विश्लेषण', 'analyze'], 'step.3': ['understand', 'समझें', 'samjho'],
    's1.head': ['bring <em>a scan.</em>', 'एक स्कैन <em>लाइए।</em>', 'ek scan <em>lao.</em>'],
    's1.drop': ['drop a brain MRI image here', 'ब्रेन एमआरआई की तस्वीर यहाँ छोड़ें', 'brain MRI image yahan drop karo'],
    's1.choose': ['choose a file', 'फ़ाइल चुनें', 'file chuno'],
    's1.fmt': ['JPG or PNG, up to 25 MB', 'JPG या PNG, अधिकतम 25 MB', 'JPG ya PNG, max 25 MB'],
    's1.samples': ['or open a public sample', 'या कोई सार्वजनिक सैंपल खोलें', 'ya koi public sample kholo'],
    's1.priv': ['Your image stays on this device. It is read and analyzed in this browser tab and is never uploaded.', 'आपकी तस्वीर इसी डिवाइस पर रहती है। इसे इसी ब्राउज़र टैब में पढ़ा और जाँचा जाता है, कहीं अपलोड नहीं किया जाता।', 'Aapki image isi device par rehti hai. Yeh isi browser tab mein read aur analyze hoti hai, kahin upload nahi hoti.'],
    'an.checking': ['checking the image.', 'तस्वीर की जाँच हो रही है।', 'image check ho rahi hai.'],
    'an.ready': ['ready when you are.', 'तैयार है।', 'ready hai.'],
    'an.readyD': ['The image passed the first checks. The brain MRI check runs during analysis.', 'तस्वीर ने शुरुआती जाँचें पास कर लीं। ब्रेन एमआरआई की जाँच विश्लेषण के दौरान होगी।', 'Image ne pehle checks pass kar liye. Brain MRI check analysis ke dauraan chalega.'],
    'an.reading': ['reading the scan.', 'स्कैन पढ़ा जा रहा है।', 'scan read ho raha hai.'],
    'an.readingD': ['Running the model on this device.', 'मॉडल इसी डिवाइस पर चल रहा है।', 'Model isi device par chal raha hai.'],
    'an.none': ['no reading given.', 'कोई नतीजा नहीं दिया गया।', 'koi reading nahi di gayi.'],
    'an.noneFile': ['This file cannot be analyzed.', 'इस फ़ाइल का विश्लेषण नहीं हो सकता।', 'Yeh file analyze nahi ho sakti.'],
    'an.noneCorrupt': ['This file is corrupted and cannot be opened.', 'यह फ़ाइल खराब है और खुल नहीं सकती।', 'Yeh file corrupt hai aur khul nahi sakti.'],
    'an.noneGuard': ['ScanGuard stopped this image before analysis.', 'ScanGuard ने इस तस्वीर को विश्लेषण से पहले रोक दिया।', 'ScanGuard ne is image ko analysis se pehle rok diya.'],
    'an.noneDomain': ['This does not look like a brain MRI the model can read.', 'यह ऐसी ब्रेन एमआरआई नहीं लगती जिसे मॉडल पढ़ सके।', 'Yeh aisi brain MRI nahi lagti jise model read kar sake.'],
    'an.noneStopped': ['ScanGuard stopped this image.', 'ScanGuard ने इस तस्वीर को रोक दिया।', 'ScanGuard ne is image ko rok diya.'],
    'an.failed': ['analysis failed.', 'विश्लेषण नहीं हो सका।', 'analysis fail ho gaya.'],
    'an.failedD': ['The model stopped with an error. Reload the page and try again.', 'मॉडल में गड़बड़ी आई। पेज दोबारा खोलकर फिर कोशिश करें।', 'Model error ke saath ruk gaya. Page reload karke phir try karo.'],
    'btn.analyze': ['analyze scan', 'स्कैन का विश्लेषण करें', 'scan analyze karo'], 'btn.loading': ['loading the model', 'मॉडल लोड हो रहा है', 'model load ho raha hai'], 'btn.analyzing': ['analyzing', 'विश्लेषण जारी है', 'analyze ho raha hai'],
    'btn.another': ['choose another image', 'दूसरी तस्वीर चुनें', 'doosri image chuno'],
    'prog.prep': ['preparing the image', 'तस्वीर तैयार हो रही है', 'image ready ho rahi hai'], 'prog.layer': ['running the model · layer {i} of {n}', 'मॉडल चल रहा है · लेयर {i} / {n}', 'model chal raha hai · layer {i} / {n}'],
    'chk.format': ['File format', 'फ़ाइल फ़ॉर्मेट', 'File format'], 'chk.integrity': ['File integrity', 'फ़ाइल की पूर्णता', 'File integrity'], 'chk.size': ['File size', 'फ़ाइल का आकार', 'File size'], 'chk.decode': ['Readable image', 'पढ़ने योग्य तस्वीर', 'Readable image'],
    'chk.res': ['Resolution', 'रेज़ोल्यूशन', 'Resolution'], 'chk.blank': ['Image content', 'तस्वीर की सामग्री', 'Image content'], 'chk.blur': ['Sharpness', 'स्पष्टता', 'Sharpness'], 'chk.domain': ['Brain MRI check', 'ब्रेन एमआरआई जाँच', 'Brain MRI check'],
    'chk.format.pass': ['{fmt}', '{fmt}', '{fmt}'],
    'chk.format.fail': ['Not a JPG or PNG image. Export the MRI slice as JPG or PNG and try again.', 'यह JPG या PNG तस्वीर नहीं है। एमआरआई स्लाइस को JPG या PNG में सेव करके फिर कोशिश करें।', 'Yeh JPG ya PNG image nahi hai. MRI slice ko JPG ya PNG mein export karke phir try karo.'],
    'chk.integrity.pass': ['Complete file', 'फ़ाइल पूरी है', 'File poori hai'], 'chk.integrity.fail': ['The file is cut short or corrupted', 'फ़ाइल अधूरी या खराब है', 'File adhoori ya corrupt hai'],
    'chk.size.pass': ['{size}', '{size}', '{size}'], 'chk.size.fail': ['{size} is over the {max} MB limit', '{size}, {max} MB की सीमा से ज़्यादा है', '{size}, {max} MB limit se zyada hai'],
    'chk.decode.pass': ['Decoded without errors', 'बिना गलती के खुल गई', 'Bina error ke khul gayi'], 'chk.decode.fail': ['The file is corrupted or is not a real image', 'फ़ाइल खराब है या असली तस्वीर नहीं है', 'File corrupt hai ya real image nahi hai'],
    'chk.res.pass': ['{dims}', '{dims}', '{dims}'], 'chk.res.warn': ['{dims} is below the {min} px the model was trained on', '{dims}, मॉडल की ट्रेनिंग के {min} px से कम है', '{dims}, model ki training ke {min} px se kam hai'],
    'chk.res.fail': ['{dims} is too small to analyze (minimum {min} px)', '{dims} बहुत छोटी है (कम से कम {min} px चाहिए)', '{dims} bahut chhoti hai (minimum {min} px chahiye)'],
    'chk.blank.pass': ['Contrast spread {std}', 'कंट्रास्ट फैलाव {std}', 'Contrast spread {std}'], 'chk.blank.warn': ['Very low contrast (spread {std})', 'बहुत कम कंट्रास्ट (फैलाव {std})', 'Bahut kam contrast (spread {std})'],
    'chk.blank.fail': ['The image is blank or almost one flat colour', 'तस्वीर खाली है या लगभग एक ही रंग की है', 'Image blank hai ya lagbhag ek hi colour ki hai'],
    'chk.blur.pass': ['Sharpness score {score}', 'स्पष्टता स्कोर {score}', 'Sharpness score {score}'], 'chk.blur.warn': ['Softer than the training images (score {score})', 'ट्रेनिंग की तस्वीरों से धुंधली (स्कोर {score})', 'Training images se soft (score {score})'],
    'chk.blur.fail': ['Too blurred to analyze (score {score}, minimum {min})', 'बहुत धुंधली है (स्कोर {score}, कम से कम {min})', 'Bahut blurred hai (score {score}, minimum {min})'],
    'chk.blur.failblank': ['Cannot be measured on a blank image', 'खाली तस्वीर पर मापा नहीं जा सकता', 'Blank image par measure nahi ho sakta'],
    'chk.domain.pass': ['Resembles the training MRI images (match {match})', 'ट्रेनिंग की एमआरआई तस्वीरों जैसी है (मिलान {match})', 'Training MRI images jaisi hai (match {match})'],
    'chk.domain.warn': ['Only partly resembles the training MRI images (match {match})', 'ट्रेनिंग की एमआरआई तस्वीरों से थोड़ी ही मिलती है (मिलान {match})', 'Training MRI images se thodi hi milti hai (match {match})'],
    'chk.domain.fail': ['This does not look like the brain MRI images the model was trained on (match {match})', 'यह उन ब्रेन एमआरआई तस्वीरों जैसी नहीं दिखती जिन पर मॉडल ट्रेन हुआ है (मिलान {match})', 'Yeh un brain MRI images jaisi nahi dikhti jin par model train hua hai (match {match})'],
    'chk.domain.pending': ['Runs during analysis', 'विश्लेषण के दौरान चलेगी', 'Analysis ke dauraan chalega'],
    'st.available': ['Prediction available', 'प्रेडिक्शन उपलब्ध', 'Prediction available'], 'st.uncertain': ['Uncertain prediction', 'अनिश्चित प्रेडिक्शन', 'Uncertain prediction'], 'st.unable': ['Unable to analyze', 'विश्लेषण संभव नहीं', 'Analyze nahi ho saka'], 'st.none': ['No result', 'कोई नतीजा नहीं', 'No result'],
    'cls.0': ['Glioma', 'ग्लियोमा', 'Glioma'], 'cls.1': ['Meningioma', 'मेनिन्जियोमा', 'Meningioma'], 'cls.2': ['No tumor', 'कोई ट्यूमर नहीं', 'No tumor'], 'cls.3': ['Pituitary', 'पिट्यूटरी', 'Pituitary'],
    'head.none': ['No tumor pattern', 'ट्यूमर का पैटर्न नहीं', 'Tumor pattern nahi'], 'head.typeUnc': ['Type uncertain', 'प्रकार अनिश्चित', 'Type uncertain'], 'head.unc': ['Uncertain', 'अनिश्चित', 'Uncertain'], 'head.low': ['{x}, low trust', '{x}, कम भरोसा', '{x}, low trust'],
    'head.unable': ['Unable to analyze', 'विश्लेषण संभव नहीं', 'Analyze nahi ho saka'],
    'd.typed': ['Most similar to {c} scans in the training data.', 'ट्रेनिंग डेटा के {c} स्कैन से सबसे ज़्यादा मिलता है।', 'Training data ke {c} scans se sabse zyada milta hai.'],
    'd.negative': ['No tumor-like features detected by the model.', 'मॉडल को ट्यूमर जैसे लक्षण नहीं मिले।', 'Model ko tumor jaise features nahi mile.'],
    'd.ambiguous': ['Tumor-like features detected by the model. Exact classification is uncertain.', 'मॉडल को ट्यूमर जैसे लक्षण मिले। सटीक प्रकार अनिश्चित है।', 'Model ko tumor jaise features mile. Exact classification uncertain hai.'],
    'd.s1unc': ['The model cannot separate tumor from no tumor on this image.', 'मॉडल इस तस्वीर में ट्यूमर और बिना ट्यूमर का फ़र्क नहीं कर पा रहा।', 'Model is image mein tumor aur no tumor ka farq nahi kar pa raha.'],
    'd.unable': ['ScanGuard stopped this image before a reading was shown.', 'ScanGuard ने नतीजा दिखाने से पहले इस तस्वीर को रोक दिया।', 'ScanGuard ne reading dikhane se pehle is image ko rok diya.'],
    'r.band': ['Combined tumor score {score} sits between the decision thresholds ({lo} and {hi})', 'कुल ट्यूमर स्कोर {score}, दोनों सीमाओं ({lo} और {hi}) के बीच है', 'Combined tumor score {score}, dono thresholds ({lo} aur {hi}) ke beech hai'],
    'r.top': ['Highest class score {score} is below the {min} threshold', 'सबसे ऊँचा वर्ग स्कोर {score}, {min} की सीमा से कम है', 'Highest class score {score}, {min} threshold se kam hai'],
    'r.gap': ['The two leading classes are only {gap} apart (needs {min})', 'ऊपर के दो वर्गों में सिर्फ़ {gap} का अंतर है ({min} चाहिए)', 'Top do classes mein sirf {gap} ka gap hai ({min} chahiye)'],
    'r.quality': ['Input quality: {label} ({detail})', 'इनपुट गुणवत्ता: {label} ({detail})', 'Input quality: {label} ({detail})'],
    'r.stability': ['Stability test: the reading changed when the image was slightly altered', 'स्थिरता जाँच: तस्वीर में हल्का बदलाव करने पर नतीजा बदल गया', 'Stability test: image thodi badalne par reading badal gayi'],
    'r.failed': ['{label}: {detail}', '{label}: {detail}', '{label}: {detail}'],
    'l.tumorScore': ['combined tumor score', 'कुल ट्यूमर स्कोर', 'combined tumor score'], 'l.stage1': ['stage 1', 'चरण 1', 'stage 1'], 'l.marks': ['marks at 30% and 70%', '30% और 70% पर निशान', '30% aur 70% par marks'],
    's1.positive': ['tumor-like features detected', 'ट्यूमर जैसे लक्षण मिले', 'tumor jaise features mile'], 's1.negative': ['no tumor-like features', 'ट्यूमर जैसे लक्षण नहीं', 'tumor jaise features nahi'], 's1.uncertain': ['uncertain', 'अनिश्चित', 'uncertain'],
    'l.classScores': ['class scores', 'वर्ग स्कोर', 'class scores'], 'l.type': ['stage 2 · type', 'चरण 2 · प्रकार', 'stage 2 · type'], 's2.ambiguous': ['Type uncertain', 'प्रकार अनिश्चित', 'Type uncertain'], 's2.na': ['Not applicable', 'लागू नहीं', 'Applicable nahi'],
    'l.quality': ['input quality', 'इनपुट गुणवत्ता', 'input quality'], 'q.pass': ['all {n} checks passed', 'सभी {n} जाँचें पास', 'saare {n} checks pass'], 'q.warn': ['passed with warnings', 'चेतावनी के साथ पास', 'warnings ke saath pass'],
    'l.time': ['read on this device in', 'इस डिवाइस पर पढ़ने का समय', 'is device par read time'],
    'btn.report': ['download report', 'रिपोर्ट डाउनलोड करें', 'report download karo'], 'btn.new': ['start a new scan', 'नया स्कैन शुरू करें', 'naya scan shuru karo'],
    'note.scores': ['Scores are calibrated on validation data. A research output, not a diagnosis.', 'स्कोर वैलिडेशन डेटा पर कैलिब्रेट किए गए हैं। यह शोध का नतीजा है, डायग्नोसिस नहीं।', 'Scores validation data par calibrated hain. Yeh research output hai, diagnosis nahi.'],
    'v.orig': ['original', 'मूल', 'original'], 'v.side': ['side by side', 'साथ-साथ', 'side by side'], 'v.heat': ['heatmap', 'हीटमैप', 'heatmap'], 'v.reset': ['reset', 'रीसेट', 'reset'], 'v.less': ['less influence', 'कम प्रभाव', 'kam influence'], 'v.more': ['more influence', 'ज़्यादा प्रभाव', 'zyada influence'],
    'a.explain': ['explain this prediction', 'इस प्रेडिक्शन को समझें', 'is prediction ko samjho'], 'a.stab': ['prediction stability test', 'स्थिरता जाँच', 'prediction stability test'], 'a.cmp': ['compare several scans', 'कई स्कैन की तुलना', 'kai scans compare karo'],
    'a.tech': ['technical details', 'तकनीकी जानकारी', 'technical details'], 'a.hist': ['session history', 'सेशन का इतिहास', 'session history'], 'a.ask': ['educational assistant', 'शैक्षिक सहायक', 'educational assistant'],
    'cam.note': ['Grad-CAM highlights the regions that influenced the model\'s prediction. It is a coarse 7 × 7 map of influence and is not a clinically validated tumor outline.', 'Grad-CAM उन हिस्सों को दिखाता है जिन्होंने मॉडल के नतीजे को प्रभावित किया। यह 7 × 7 का मोटा नक्शा है, ट्यूमर की प्रमाणित सीमा नहीं।', 'Grad-CAM un regions ko highlight karta hai jinhone model ki prediction ko influence kiya. Yeh 7 × 7 ka rough map hai, clinically validated tumor outline nahi.'],
    'btn.speak': ['read the result aloud', 'नतीजा सुनें', 'result suno'],
    'f.top': ['highest class score', 'सबसे ऊँचा वर्ग स्कोर', 'highest class score'], 'f.gap': ['gap to the next class', 'अगले वर्ग से अंतर', 'agli class se gap'], 'f.stab': ['stability test', 'स्थिरता जाँच', 'stability test'], 'f.rule': ['rule', 'नियम', 'rule'],
    'rule.text': ['a type is named only at a calibrated score of {top} or more', 'प्रकार तभी बताया जाता है जब कैलिब्रेटेड स्कोर {top} या ज़्यादा हो', 'type tabhi bataya jata hai jab calibrated score {top} ya zyada ho'],
    'stab.na': ['not run', 'नहीं चली', 'nahi chala'], 'stab.ok': ['consistent', 'स्थिर', 'consistent'], 'stab.bad': ['inconsistent', 'अस्थिर', 'inconsistent'],
    'stab.intro': ['Runs the model twice more, on a slightly brighter copy and a slightly rotated copy, and compares the three readings. Consistent predictions are not necessarily correct predictions.', 'मॉडल को दो बार और चलाता है, एक थोड़ी चमकदार और एक थोड़ी घुमाई हुई कॉपी पर, और तीनों नतीजों की तुलना करता है। स्थिर नतीजा ज़रूरी नहीं कि सही भी हो।', 'Model ko do baar aur chalata hai, ek thodi bright aur ek thodi rotated copy par, aur teeno readings compare karta hai. Consistent prediction zaroori nahi ki sahi bhi ho.'],
    'btn.runStab': ['run the test', 'जाँच चलाएँ', 'test chalao'],
    'cmp.intro': ['Reads up to five images one after another. They are treated as separate 2D images; this is not a 3D MRI analysis.', 'एक के बाद एक पाँच तक तस्वीरें पढ़ता है। इन्हें अलग-अलग 2D तस्वीरें माना जाता है; यह 3D एमआरआई विश्लेषण नहीं है।', 'Ek ke baad ek paanch tak images read karta hai. Inhe alag 2D images mana jata hai; yeh 3D MRI analysis nahi hai.'],
    'btn.cmp': ['choose up to 5 images', '5 तक तस्वीरें चुनें', '5 tak images chuno'], 'btn.cmpS': ['use the four samples', 'चारों सैंपल इस्तेमाल करें', 'chaaron samples use karo'],
    'hist.intro': ['Scans from this session. They live only in this tab\'s memory and disappear when you clear the session or close the tab.', 'इस सेशन के स्कैन। ये सिर्फ़ इस टैब की मेमोरी में हैं और सेशन साफ़ करने या टैब बंद करने पर हट जाते हैं।', 'Is session ke scans. Yeh sirf is tab ki memory mein hain aur session clear karne ya tab band karne par hat jaate hain.'],
    'btn.clear': ['clear the session', 'सेशन साफ़ करें', 'session clear karo'],
    'ask.intro': ['Answers come from a built-in knowledge base and work offline. It explains; it does not diagnose or advise treatment.', 'जवाब ऐप में मौजूद जानकारी से आते हैं और बिना इंटरनेट के चलते हैं। यह समझाता है; डायग्नोसिस या इलाज की सलाह नहीं देता।', 'Answers built-in knowledge base se aate hain aur offline chalte hain. Yeh explain karta hai; diagnosis ya treatment advice nahi deta.'],
    'ask.hello': ['Choose a question above or type your own.', 'ऊपर से कोई सवाल चुनें या अपना सवाल लिखें।', 'Upar se koi question chuno ya apna sawaal likho.'],
    'btn.ask': ['ask', 'पूछें', 'poocho'], 'btn.mic': ['speak (online)', 'बोलें (ऑनलाइन)', 'bolo (online)'], 'ask.ph': ['Type a question', 'अपना सवाल लिखें', 'Apna sawaal likho'], 'ask.listen': ['Listen', 'सुनें', 'Suno'],
    'disclaimer': ['NeuroScan is an educational and research prototype. It is not a medical diagnostic device and must not replace professional medical evaluation.', 'NeuroScan एक शैक्षिक और शोध प्रोटोटाइप है। यह मेडिकल डायग्नोस्टिक डिवाइस नहीं है और पेशेवर चिकित्सा जाँच की जगह नहीं ले सकता।', 'NeuroScan ek educational aur research prototype hai. Yeh medical diagnostic device nahi hai aur professional medical evaluation ki jagah nahi le sakta.'],
    't.cleared': ['Session cleared. No images are kept.', 'सेशन साफ़ हो गया। कोई तस्वीर नहीं रखी गई।', 'Session clear ho gaya. Koi image nahi rakhi gayi.'],
    't.wait': ['Wait for the current analysis to finish.', 'चल रहा विश्लेषण पूरा होने दें।', 'Current analysis khatam hone do.'],
    't.novoice': ['Voice is not available in this browser.', 'इस ब्राउज़र में आवाज़ उपलब्ध नहीं है।', 'Is browser mein voice available nahi hai.'],
    't.miconline': ['Voice input needs an internet connection. Type your question instead.', 'वॉइस इनपुट के लिए इंटरनेट चाहिए। सवाल टाइप करें।', 'Voice input ke liye internet chahiye. Sawaal type karo.'],
    'sp.score': ['Combined tumor score {n} percent. This is a research output, not a diagnosis.', 'कुल ट्यूमर स्कोर {n} प्रतिशत। यह शोध का नतीजा है, डायग्नोसिस नहीं।', 'Combined tumor score {n} percent. Yeh research output hai, diagnosis nahi.'],
    'sp.unable': ['NeuroScan could not analyze this image.', 'NeuroScan इस तस्वीर का विश्लेषण नहीं कर सका।', 'NeuroScan is image ko analyze nahi kar saka.']
  };
  const IDX = { en: 0, hi: 1, hg: 2 };
  const api = {
    lang: 'en', keys: Object.keys(D),
    t(key, vals) { const e = D[key]; if (!e) return null; let s = e[IDX[api.lang]] || e[0]; if (vals) s = s.replace(/\{(\w+)\}/g, (m, k) => (vals[k] != null ? vals[k] : m)); return s; },
    /* fills every element marked data-i18n (text) or data-i18n-html (trusted markup from this file) inside `scope` */
    apply(scope) {
      (scope || document).querySelectorAll('[data-i18n]').forEach(el => { const s = api.t(el.dataset.i18n); if (s != null) el.textContent = s; });
      (scope || document).querySelectorAll('[data-i18n-html]').forEach(el => { const s = api.t(el.dataset.i18nHtml); if (s != null) el.innerHTML = s; });
      (scope || document).querySelectorAll('[data-i18n-ph]').forEach(el => { const s = api.t(el.dataset.i18nPh); if (s != null) el.placeholder = s; });
    },
    /* a ScanGuard check -> its label and sentence in the current language (falls back to the English built in the check) */
    check(c) { const key = 'chk.' + c.id + '.' + c.status + (c.id === 'blur' && c.status === 'fail' && c.v && c.v.blank ? 'blank' : ''); return { label: api.t('chk.' + c.id) || c.label, detail: (c.v && !c.v.na && api.t(key, c.v)) || c.detail }; }
  };
  NS.i18n = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = NS;
})(typeof self !== 'undefined' ? self : globalThis);
