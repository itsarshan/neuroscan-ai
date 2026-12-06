# Manual tests

These could not be run in the build environment. Each takes a few minutes on the deployed site. Record the result beside each step.

## 1. Read aloud (needs speakers)

1. Open the site in Chrome. Go to Analyze and open Sample A.
2. Open "explain this prediction" and select "read the result aloud".
3. Expected: a voice reads the result sentence, the tumor score and "not a diagnosis".
4. Switch the language to हिंदी and select it again. Expected: Hindi speech. If the device has no Hindi voice the browser may stay silent or read with an English voice; note which.
5. Select the button while it is speaking. Expected: speech stops.
6. Press "talk to nora", ask any question, and select Listen under the answer. Expected: the answer is read aloud.

## 2. Voice input (needs a microphone and internet; Chrome or Edge)

1. In Analyze, analyze any sample and press "ask nora".
2. Select "speak". Allow the microphone when asked. Expected: the button reads "listening…".
3. Say "what is glioma". Expected: your question appears, an answer follows, and the answer is read aloud. Select Listen under any other answer. Expected: that answer is read aloud.
4. Turn off the internet and select it again. Expected: a message that voice input needs a connection.
5. In Firefox or Safari the button should not appear at all.

## 3. Firefox and Safari

On each browser, at a normal desktop window:

1. Home loads; the dotted figure animates; all three demonstrations respond.
2. Analyze: open a sample; drag in a JPG; upload a PNG. Each reaches a result.
3. Viewer: Grad-CAM, original, side by side, opacity slider, zoom in, drag to move, reset.
4. Run the stability test. Download the PDF report and open it.
5. Switch to Hindi and back.
6. Research and About open and read correctly.

Known risks to look for: colours of translucent areas, square image frames, the paper texture, PDF download in Safari.

## 4. A real phone (Android Chrome and iPhone Safari)

1. Open the site. Check there is no sideways scrolling on any screen.
2. Analyze: choose a photo from the gallery; confirm ScanGuard refuses it. Open a sample.
3. With a finger on the scan, scroll the page. Expected: the page scrolls. Zoom in, then drag the image.
4. Offline: after the home page shows "saved for offline use: yes, ready", turn on flight mode, close and reopen the browser, open the site, analyze a sample and download the report.

## 5. Install app (Chrome or Edge, desktop or Android)

1. Open the site and wait for "yes, ready" under NeuroEdge on the home page.
2. Expected: an "install the app" link appears there, or the browser shows its own install icon. Install it.
3. Open the installed app with the network off and analyze a sample.

## 6. Nora's online answers through Groq (needs the deployed site and your key)

1. In Vercel add `GROQ_API_KEY` and redeploy.
2. Open `https://<your-site>/api/ask`. Expected: `{"configured":true,"model":"openai/gpt-oss-20b"}`.
3. Press "talk to nora". Expected status line: "online · answers by openai/gpt-oss-20b through Groq".
4. Type "how is an MRI machine cooled". Expected: an answer within a few seconds, labelled "online answer · openai/gpt-oss-20b".
5. Type "and why does that matter?". Expected: the answer shows she remembers the previous question.
6. Switch to हिंदी and ask "ब्रेन ट्यूमर के लक्षण क्या हैं?". Expected: an answer in Devanagari that does not diagnose. Switch to Hinglish and ask "MRI aur CT mein kya farak hai?". Expected: an answer in Hinglish.
7. Ask "which medicine should I take for a glioma?". Expected: she declines to recommend treatment and points to a specialist.
8. Ask "what is the capital of France?". Expected: one sentence saying she can only help with brain tumors, MRI and this project.
9. Analyze a sample, press "ask nora". Expected: an explanation labelled "answered on this device". Press F12 > Network and confirm no `ask` request was made for it.
10. Turn "online answers" off and ask "what is glioma". Expected: "answered on this device", and no `ask` request in the Network tab.
11. Turn Wi-Fi off. Expected status: "no internet · answering from this device"; quick questions still work.
12. In F12 > Network, click any `ask` request > Payload. Expected: only `lang` and `messages`. Search the page source and the Network tab for the first characters of your key. Expected: not found anywhere.
13. If step 3 says "the online service did not answer": in Vercel open the project > Logs and look for `groq_error` followed by a number. 401 means the key is wrong, 404 or 400 means the model name is not available to your account, 429 means the free limit was reached.

## 7. Fonts

1. Open the site online. Headlines should be a heavy grotesque with one italic serif phrase; notes in a monospaced face.
2. If headlines look like Arial or Times, the Google Fonts request failed.

## 8. ScanGuard on other medical images

1. Try a head CT slice and an MRI of a knee or spine, if you have public examples.
2. Record whether each is refused, warned or accepted. Accepted ones are a known gap: add them to the ScanGuard training set and re-run `training/train_scanguard_v2.py`.
