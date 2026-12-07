# Nora: voice and typed commands

Everything here works when spoken in voice mode and when typed into the chat. Commands are recognised on the device by `js/commands.js`, a fixed list of patterns. No language model is involved, so they cost no API request and keep working offline (typed) or when a quota is used up.

You do not need the exact words. The examples show the kind of phrasing that is understood. Saying "Nora" first is optional.

| You say (English) | Hinglish | Hindi | What happens |
|---|---|---|---|
| Open the analysis page | Analysis page kholo | एनालिसिस पेज खोलो | Goes to /analyze |
| Open research | Research page open karo | रिसर्च पेज दिखाओ | Goes to /research |
| Go to homepage | Home page pe jao | होम पेज खोलो | Goes to / |
| Show me how the technology works | Technology page dikhao | टेक्नोलॉजी पेज खोलो | Goes to /technology |
| Open the About page · Tell me about the project | Project ke baare mein batao | प्रोजेक्ट के बारे में बताओ | Goes to /about |
| Show me the privacy policy | Privacy page kholo | प्राइवेसी पेज दिखाओ | Goes to /privacy |
| Go back to the previous page | Wapas jao | पीछे जाओ | Browser back |
| Scroll down · Scroll up · Scroll to the top | Neeche jao · Sabse upar jao | नीचे स्क्रॉल करो | Scrolls the page |
| Show model accuracy | Accuracy dikhao | एक्यूरेसी दिखाओ | Opens the evaluation section of /research |
| Open the team page | Team page kholo | टीम पेज खोलो | Goes to /team |
| Meet the team · Show me the developers · Who developed NeuroScan? | NeuroScan kisne banaya hai? · Team dikhao | टीम दिखाओ | Goes to /team and names the four members and their roles |
| Who worked on machine learning? · Who did the testing? | Backend kisne banaya? | | Goes to /team and names the member whose role matches |
| Show me a sample MRI | Sample dikhao | सैंपल दिखाओ | Opens the four public samples |
| Select sample A (B, C, D, or 1 to 4) | Sample C select karo | सैंपल ए चुनो | Loads and analyzes that public sample |
| Analyze this scan | Is scan ko analyze karo | इस स्कैन को एनालाइज़ करो | Runs the analysis on the selected image |
| Show the heatmap | Heatmap dikhao | हीटमैप दिखाओ | Grad-CAM overlay on |
| Hide the heatmap · Show the original | Heatmap hatao | हीटमैप हटाओ | Original image |
| Zoom in · Zoom out · Reset the zoom | Bada karo · Chhota karo | बड़ा करो · छोटा करो | Viewer zoom |
| Explain this result | Result samjhao | नतीजा समझाओ | Explained on the device from the reading |
| Run stability test | Stability test chalao | स्टेबिलिटी टेस्ट चलाओ | Runs the stability test |
| Download the report | Report download karo | रिपोर्ट डाउनलोड करो | Makes the PDF on the device |
| Hindi mein samjhao · Hinglish mein batao · Switch to English | | हिंदी में बताओ | Changes Nora's language |
| Start a new scan | Naya scan shuru karo | नया स्कैन शुरू करो | Asks "shall I go ahead?" first |
| Clear history | History saaf karo | हिस्ट्री साफ़ करो | Asks first, then clears the session |
| Yes · No (after a question) | Haan · Nahi | हाँ · नहीं | Answers the confirmation |
| Stop speaking · Stop | Chup · Ruko | रुको | Stops Nora's voice at once |

## What Nora will not treat as a command

Questions stay questions. "What is the research about?", "How accurate is the model?" and "Glioma kya hota hai?" are answered, not navigated. A message longer than 160 characters is always treated as a question.

## When something cannot be done

Nora says why instead of pretending. Examples: "There is no scan selected yet", "ScanGuard stopped this image, so it cannot be analyzed", "The image is already at its normal size". She says an action succeeded only after the site reports that it did.

## The list of actions

`navigateToPage`, `goBack`, `scrollPage`, `showAccuracy`, `showTeam`, `showSamples`, `selectSample`, `analyzeScan`, `toggleHeatmap`, `changeZoom`, `explainCurrentResult`, `runStabilityTest`, `changeLanguage`, `downloadReport`, `resetAnalysis`, `clearHistory`, `confirm`, `stopSpeaking`.

These are defined once, in `ACTIONS` in `js/app.js`. The typed and spoken router and Gemini Live function calling can only name one of them. There is no action that reads a file, runs code, or opens another website.

## Voice mode in short

- Start: "say hi to nora" > "voice mode", or the "start voice mode" button on the Technology page. Then "start talking".
- She listens, answers aloud, and listens again until you press "end", stay quiet for 75 seconds, or reach 15 minutes.
- While she speaks, the microphone is off, so she does not hear herself. Press "stop speaking" or the orb to interrupt.
- When she operates the site, the voice screen shrinks to a small bar so you can see the page. Press the orb to bring it back.
- `node training/test_commands.js` checks 168 sentences: commands in three languages, and questions that must not be taken as commands.
