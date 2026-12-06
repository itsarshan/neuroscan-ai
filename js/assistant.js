/* Educational assistant: a local knowledge base in English, Hindi and Hinglish.
   No language model is needed, so it works offline and never sends anything anywhere.
   It explains; it never diagnoses and never recommends treatment. */
(function (root) {
  const NS = root.NS = root.NS || {};
  const TOPICS = ['meaning', 'glioma', 'meningioma', 'pituitary', 'gradcam', 'uncertain', 'privacy', 'limits', 'donts'];
  const LABEL = {
    en: { meaning: 'What does this prediction mean?', glioma: 'What is glioma?', meningioma: 'What is meningioma?', pituitary: 'What is a pituitary tumor?', gradcam: 'How does Grad-CAM work?', uncertain: 'Why is the prediction uncertain?', privacy: 'How does NeuroScan protect privacy?', limits: 'What are the model limitations?', donts: 'What should I not do with this result?' },
    hi: { meaning: 'इस प्रेडिक्शन का क्या मतलब है?', glioma: 'ग्लियोमा क्या है?', meningioma: 'मेनिन्जियोमा क्या है?', pituitary: 'पिट्यूटरी ट्यूमर क्या है?', gradcam: 'Grad-CAM कैसे काम करता है?', uncertain: 'प्रेडिक्शन अनिश्चित क्यों है?', privacy: 'NeuroScan प्राइवेसी कैसे बचाता है?', limits: 'मॉडल की सीमाएँ क्या हैं?', donts: 'इस नतीजे के साथ क्या नहीं करना चाहिए?' },
    hg: { meaning: 'Is prediction ka matlab kya hai?', glioma: 'Glioma kya hota hai?', meningioma: 'Meningioma kya hota hai?', pituitary: 'Pituitary tumor kya hota hai?', gradcam: 'Grad-CAM kaise kaam karta hai?', uncertain: 'Prediction uncertain kyun hai?', privacy: 'NeuroScan privacy kaise protect karta hai?', limits: 'Model ki limitations kya hain?', donts: 'Is result ke saath kya nahi karna chahiye?' }
  };
  const NOTE = { en: 'Educational information only. Not a diagnosis and not medical advice.', hi: 'यह केवल शैक्षिक जानकारी है। यह न डायग्नोसिस है, न मेडिकल सलाह।', hg: 'Yeh sirf educational information hai. Yeh diagnosis ya medical advice nahi hai.' };
  const NAME = { en: ['glioma', 'meningioma', 'no tumor', 'pituitary tumor'], hi: ['ग्लियोमा', 'मेनिन्जियोमा', 'कोई ट्यूमर नहीं', 'पिट्यूटरी ट्यूमर'], hg: ['glioma', 'meningioma', 'no tumor', 'pituitary tumor'] };

  const KB = {
    en: {
      glioma: 'A glioma is a tumor that starts in glial cells, the support cells inside brain tissue. Gliomas range from slow-growing to aggressive. That grade cannot be read from one image; doctors use a full MRI study and usually a biopsy.',
      meningioma: 'A meningioma starts in the meninges, the membranes that cover the brain and spinal cord. Most are benign and grow slowly. It sits on the surface of the brain rather than inside the tissue, which is one way it differs from a glioma.',
      pituitary: 'A pituitary tumor grows in the pituitary gland at the base of the brain. Most are benign adenomas. The gland controls hormones and lies near the optic nerves, so doctors usually check hormone levels and vision.',
      gradcam: 'Grad-CAM asks which parts of the image pushed the model toward its answer. It takes the last feature maps of the network (a 7 x 7 grid), weights each one by how much it raises the chosen class score, and adds them up. Bright areas influenced the prediction. It is a coarse map of influence, not an outline of a tumor.',
      privacy: 'The model runs inside your browser, so your image is never uploaded. Nothing is saved after you clear the session or close the tab. Once the app is cached it works with no internet at all. The only online parts are optional: voice input and AI answers, which send typed text only, never the image.',
      limits: 'It reads one flat image, while a radiologist reads the whole 3D study. It learned from about 3,000 images from one public dataset. That dataset has no patient IDs, so similar slices from one patient may be in both training and test data, and reported accuracy is likely optimistic. It mixes up glioma and meningioma most often. Its confidence scores are raw and tend to be too high. It has had no clinical validation.',
      donts: ['Do not treat this as a diagnosis. Only a radiologist\'s report on the full study counts.', 'Do not use it on a real patient\'s scan to tell them a result.', 'Do not start, stop or change any medicine because of it.', 'Do not ignore symptoms because the model found nothing.', 'Do not share scans that show a patient\'s name or ID.'],
      meaning: {
        none: 'No scan has been analyzed yet. Open a sample or upload an MRI image, then ask again.',
        unable: 'ScanGuard stopped this image, so no reading is shown. That protects you from a meaningless answer on an image the model cannot handle.',
        negative: 'The model found no tumor-like pattern in this image. This is not an all-clear: it saw one slice and can miss things.',
        typed: c => `The model found tumor-like features and the pattern is most similar to ${c} scans it was trained on. This is a pattern match on one image, not a diagnosis.`,
        ambiguous: 'The model sees tumor-like features but cannot say which type with enough confidence. Its top classes are too close together.',
        stage1: 'The model cannot separate tumor from no tumor on this image, so it gives no reading.'
      },
      uncertain: { no: 'This reading is not marked uncertain: the top score and the gap to the next class both passed their thresholds. That still does not make it correct.', why: 'It is marked uncertain because: ', unable: 'It could not be analyzed because: ' },
      fallback: 'I can explain: what the prediction means, glioma, meningioma, pituitary tumors, Grad-CAM, why a prediction is uncertain, privacy, the model limitations, and what not to do with a result.'
    },
    hi: {
      glioma: 'ग्लियोमा वह ट्यूमर है जो दिमाग की ग्लियल कोशिकाओं से शुरू होता है। यह धीरे भी बढ़ सकता है और तेज़ी से भी। इसकी गंभीरता एक तस्वीर से तय नहीं होती; डॉक्टर पूरी एमआरआई और अक्सर बायोप्सी से पुष्टि करते हैं।',
      meningioma: 'मेनिन्जियोमा दिमाग और रीढ़ को ढकने वाली झिल्लियों (मेनिन्जेस) से शुरू होता है। ज़्यादातर मामले बिनाइन होते हैं और धीरे बढ़ते हैं। यह दिमाग की सतह पर होता है, ऊतक के अंदर नहीं।',
      pituitary: 'पिट्यूटरी ट्यूमर दिमाग के निचले हिस्से की पिट्यूटरी ग्रंथि में बनता है। ज़्यादातर बिनाइन एडेनोमा होते हैं। यह ग्रंथि हार्मोन नियंत्रित करती है और आँखों की नसों के पास होती है, इसलिए डॉक्टर हार्मोन और नज़र की जाँच करते हैं।',
      gradcam: 'Grad-CAM बताता है कि तस्वीर के किन हिस्सों ने मॉडल के जवाब को प्रभावित किया। यह नेटवर्क के आख़िरी फ़ीचर मैप (7 x 7 ग्रिड) लेता है, हर एक को उसके असर के हिसाब से वज़न देता है और जोड़ देता है। चमकीले हिस्सों ने जवाब को प्रभावित किया। यह प्रभाव का मोटा नक्शा है, ट्यूमर की सटीक सीमा नहीं।',
      privacy: 'मॉडल आपके ब्राउज़र के अंदर चलता है, इसलिए आपकी तस्वीर कहीं अपलोड नहीं होती। सेशन साफ़ करने या टैब बंद करने के बाद कुछ सेव नहीं रहता। एक बार कैश होने पर ऐप बिना इंटरनेट के चलता है। सिर्फ़ वॉइस इनपुट और AI जवाब ऑनलाइन हैं, और वे भी केवल टेक्स्ट भेजते हैं, तस्वीर नहीं।',
      limits: 'यह सिर्फ़ एक सपाट तस्वीर देखता है, जबकि रेडियोलॉजिस्ट पूरी 3D स्टडी देखता है। इसने एक सार्वजनिक डेटासेट की लगभग 3,000 तस्वीरों से सीखा है। डेटासेट में मरीज़ की पहचान नहीं है, इसलिए एक ही मरीज़ की मिलती-जुलती स्लाइस ट्रेनिंग और टेस्ट दोनों में हो सकती हैं, यानी बताई गई सटीकता असल से ज़्यादा हो सकती है। यह ग्लियोमा और मेनिन्जियोमा में सबसे ज़्यादा गलती करता है। इसका कोई क्लिनिकल परीक्षण नहीं हुआ है।',
      donts: ['इसे डायग्नोसिस न मानें। केवल रेडियोलॉजिस्ट की पूरी रिपोर्ट मान्य है।', 'किसी असली मरीज़ के स्कैन पर चलाकर उसे नतीजा न बताएँ।', 'इसके आधार पर कोई दवा शुरू, बंद या बदलें नहीं।', 'मॉडल को कुछ न मिले तो भी लक्षणों को नज़रअंदाज़ न करें।', 'ऐसे स्कैन साझा न करें जिन पर मरीज़ का नाम या आईडी हो।'],
      meaning: {
        none: 'अभी कोई स्कैन एनालाइज़ नहीं हुआ है। कोई सैंपल खोलें या एमआरआई अपलोड करें, फिर पूछें।',
        unable: 'ScanGuard ने इस तस्वीर को रोक दिया, इसलिए कोई नतीजा नहीं दिखाया गया। इससे गलत तस्वीर पर बेमतलब जवाब से बचाव होता है।',
        negative: 'मॉडल को इस तस्वीर में ट्यूमर जैसा पैटर्न नहीं मिला। इसका मतलब पूरी तरह ठीक होना नहीं है: मॉडल ने सिर्फ़ एक स्लाइस देखी है।',
        typed: c => `मॉडल को ट्यूमर जैसे लक्षण मिले और पैटर्न ${c} के स्कैन से सबसे ज़्यादा मिलता है। यह एक तस्वीर पर पैटर्न का मिलान है, डायग्नोसिस नहीं।`,
        ambiguous: 'मॉडल को ट्यूमर जैसे लक्षण दिखे, पर वह भरोसे से प्रकार नहीं बता सकता। ऊपर के दो वर्गों के स्कोर बहुत पास हैं।',
        stage1: 'मॉडल इस तस्वीर में ट्यूमर और बिना ट्यूमर का फ़र्क नहीं कर पा रहा, इसलिए कोई नतीजा नहीं देता।'
      },
      uncertain: { no: 'यह नतीजा अनिश्चित नहीं माना गया: सबसे ऊँचा स्कोर और अगले वर्ग से अंतर, दोनों सीमा से ऊपर हैं। फिर भी इसका मतलब यह नहीं कि जवाब सही ही है।', why: 'यह अनिश्चित है क्योंकि: ', unable: 'इसे एनालाइज़ नहीं किया जा सका क्योंकि: ' },
      fallback: 'मैं इन विषयों को समझा सकता हूँ: प्रेडिक्शन का मतलब, ग्लियोमा, मेनिन्जियोमा, पिट्यूटरी ट्यूमर, Grad-CAM, अनिश्चितता, प्राइवेसी, मॉडल की सीमाएँ, और नतीजे के साथ क्या नहीं करना है।'
    },
    hg: {
      glioma: 'Glioma ek tumor hai jo brain ki glial cells se shuru hota hai. Yeh slow bhi grow kar sakta hai aur aggressive bhi. Iska grade ek image se pata nahi chalta; doctor poori MRI study aur aksar biopsy se confirm karte hain.',
      meningioma: 'Meningioma brain aur spine ko cover karne wali membranes (meninges) se shuru hota hai. Zyadatar cases benign hote hain aur dheere badhte hain. Yeh brain ki surface par hota hai, tissue ke andar nahi.',
      pituitary: 'Pituitary tumor brain ke base par pituitary gland mein banta hai. Zyadatar benign adenoma hote hain. Yeh gland hormones control karti hai aur optic nerves ke paas hoti hai, isliye doctor hormones aur vision check karte hain.',
      gradcam: 'Grad-CAM batata hai ki image ke kaun se hisson ne model ke answer ko push kiya. Yeh network ke last feature maps (7 x 7 grid) leta hai, har ek ko uske asar ke hisaab se weight deta hai aur add kar deta hai. Bright areas ne prediction ko influence kiya. Yeh influence ka rough map hai, tumor ki exact boundary nahi.',
      privacy: 'Model aapke browser ke andar chalta hai, isliye aapki image kahin upload nahi hoti. Session clear karne ya tab band karne ke baad kuch save nahi rehta. Ek baar cache hone ke baad app bina internet ke chalta hai. Sirf voice input aur AI answers online hain, aur woh bhi sirf text bhejte hain, image nahi.',
      limits: 'Yeh sirf ek flat image dekhta hai, jabki radiologist poori 3D study dekhta hai. Isne ek public dataset ki lagbhag 3,000 images se seekha hai. Dataset mein patient ID nahi hai, isliye ek hi patient ki milti-julti slices training aur test dono mein ho sakti hain, matlab reported accuracy thodi zyada ho sakti hai. Glioma aur meningioma mein yeh sabse zyada confuse hota hai. Iska koi clinical validation nahi hua hai.',
      donts: ['Ise diagnosis mat samjho. Sirf radiologist ki poori report valid hai.', 'Kisi real patient ke scan par chalakar use result mat batao.', 'Iske basis par koi dawa start, stop ya change mat karo.', 'Model ko kuch na mile tab bhi symptoms ignore mat karo.', 'Aise scans share mat karo jin par patient ka naam ya ID ho.'],
      meaning: {
        none: 'Abhi koi scan analyze nahi hua hai. Koi sample kholo ya MRI upload karo, phir poocho.',
        unable: 'ScanGuard ne is image ko rok diya, isliye koi reading nahi dikhayi gayi. Isse galat image par bematlab answer se bachav hota hai.',
        negative: 'Model ko is image mein tumor jaisa pattern nahi mila. Iska matlab all-clear nahi hai: model ne sirf ek slice dekhi hai.',
        typed: c => `Model ko tumor jaise features mile aur pattern ${c} ke scans se sabse zyada match karta hai. Yeh ek image par pattern match hai, diagnosis nahi.`,
        ambiguous: 'Model ko tumor jaise features dikhe, par woh confidence ke saath type nahi bata sakta. Top do classes ke scores bahut close hain.',
        stage1: 'Model is image mein tumor aur no tumor ka farq nahi kar pa raha, isliye koi reading nahi deta.'
      },
      uncertain: { no: 'Yeh reading uncertain mark nahi hui: top score aur agli class se gap, dono threshold se upar hain. Phir bhi iska matlab yeh nahi ki answer sahi hi hai.', why: 'Yeh uncertain hai kyunki: ', unable: 'Ise analyze nahi kiya ja saka kyunki: ' },
      fallback: 'Main yeh samjha sakta hoon: prediction ka matlab, glioma, meningioma, pituitary tumor, Grad-CAM, uncertainty, privacy, model ki limitations, aur result ke saath kya nahi karna hai.'
    }
  };

  /* decision = the object from NS.trust.decide (or null when nothing has been analyzed) */
  function answer(topic, lang, decision) {
    const k = KB[lang] || KB.en; let text, list = null;
    if (topic === 'meaning') {
      const m = k.meaning;
      if (!decision) text = m.none;
      else if (decision.state === 'unable') text = m.unable;
      else if (decision.stage1.status === 'uncertain') text = m.stage1;
      else if (decision.stage1.status === 'negative') text = m.negative;
      else if (decision.stage2.status === 'typed') text = m.typed((NAME[lang] || NAME.en)[decision.stage2.cls]);
      else text = m.ambiguous;
    } else if (topic === 'uncertain') {
      if (!decision) text = k.meaning.none;
      else if (decision.state === 'available') text = k.uncertain.no;
      else { text = (decision.state === 'unable' ? k.uncertain.unable : k.uncertain.why); list = decision.reasons.slice(); }   // reasons are produced in English by NeuroTrust
    } else if (topic === 'donts') { text = ''; list = k.donts.slice(); }
    else text = k[topic] || k.fallback;
    return { text, list, note: NOTE[lang] || NOTE.en, speak: [text].concat(list || []).join(' ') };
  }

  /* Free-text question -> topic. Works for English, Hindi and Hinglish keywords. Returns null when nothing matches. */
  function match(q) {
    q = ' ' + q.toLowerCase() + ' ';
    const has = r => r.test(q);
    if (has(/glioma|ग्लियोमा/)) return 'glioma';
    if (has(/meningioma|मेनिन्जियोमा/)) return 'meningioma';
    if (has(/pituitary|पिट्यूटरी/)) return 'pituitary';
    if (has(/grad|heat ?map|cam |हीटमैप|explain/)) return 'gradcam';
    if (has(/privacy|private|upload|data safe|प्राइवेसी|safe hai|server/)) return 'privacy';
    if (has(/uncertain|unsure|not sure|confiden|अनिश्चित|pakka|sure nahi/)) return 'uncertain';
    if (has(/limit|weak|wrong|accura|reliab|trust|सीमा|galat|bharosa/)) return 'limits';
    if (has(/should (i )?not|don'?t|avoid|नहीं करना|nahi karna|mat kar/)) return 'donts';
    if (has(/mean|result|prediction|reading|मतलब|matlab|नतीजा/)) return 'meaning';
    return null;
  }
  NS.assistant = { TOPICS, LABEL, answer, match, fallback: lang => (KB[lang] || KB.en).fallback, note: lang => NOTE[lang] || NOTE.en };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS;
})(typeof self !== 'undefined' ? self : globalThis);
