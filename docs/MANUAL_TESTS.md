# Manual tests

These could not be run in the build environment. Each takes a few minutes on the deployed site. Record the result beside each step.

## 1. Read aloud (needs speakers)

1. Open the site in Chrome. Go to Analyze and open Sample A.
2. Open "explain this prediction" and select "read the result aloud".
3. Expected: a voice reads the result sentence, the tumor score and "not a diagnosis".
4. Switch the language to हिंदी and select it again. Expected: Hindi speech. If the device has no Hindi voice the browser may stay silent or read with an English voice; note which.
5. Select the button while it is speaking. Expected: speech stops.
6. Press "say hi to nora", ask any question, and select Listen under the answer. Expected: the answer is read aloud.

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

This must be done on the deployed site (https). None of it could be run in the build environment: a headless browser is never offered installation.

**Chrome or Edge on a computer**

1. Open the site and wait about ten seconds (Technology page, NeuroEdge: "saved for offline use: yes, ready").
2. Scroll to the footer. Expected: an "Install NeuroScan" button with a download icon. Chrome also shows its own install icon at the right of the address bar.
3. Press the button. Expected: Chrome's own install dialog, with the black rosette on ivory and the name "NeuroScan AI". Press Install.
4. Expected: NeuroScan opens in its own window with no address bar and no tabs. The footer no longer shows the install button. The app is in the Dock or Launchpad (Mac), Start menu (Windows) and `chrome://apps`.
5. In the app window open analyze, research, technology, about, team and privacy from the navigation. Expected: each opens inside the same window.
6. Press "say hi to nora" on two different pages. Expected: Nora opens on both.
7. Close the app. Turn Wi-Fi off. Open the app from its icon. Expected: it opens. Analyze a sample and one of your own scans. Expected: a result, as when online.
8. Still offline, open Nora and ask "what is glioma". Expected: the status line reads "no internet · answering from this device". Press the microphone. Expected: a message that voice input needs the internet.
9. Turn Wi-Fi back on.

**If there is no button** the footer shows "how to install NeuroScan as an app" instead, with the steps for that browser. That is expected in Safari and Firefox, and in Chrome when the app is already installed for that profile (remove it at `chrome://apps` to test again).

**Android (Chrome)**: steps 1 to 8. The icon on the home screen should be the rosette filling a round or rounded shape with no white box around it (that is the maskable icon).

**iPhone or iPad (Safari)**: Share, then "Add to Home Screen". Expected name "NeuroScan" and the rosette icon. Open it from the home screen, then repeat steps 5 to 8. iOS never shows an install button; the footer link gives these steps.

**Chrome's own check**: on the deployed site open DevTools, Application, Manifest. Expected: no errors or warnings under Installability, and both maskable icons shown.

**Update after a new deployment**: with the app installed and open, push a change that raises the cache name in `js/precache.js`. Leave the app, wait a minute, come back to it (or close and reopen). Expected: a small bar "A new version of NeuroScan is ready. refresh now". After pressing it the footer shows the new version number.

## 6. Nora's online answers through Groq (needs the deployed site and your key)

1. In Vercel add `GROQ_API_KEY` and redeploy.
2. Open `https://<your-site>/api/ask`. Expected: `{"configured":true,"model":"openai/gpt-oss-20b"}`.
3. Press "say hi to nora". Expected status line: "online · answers by openai/gpt-oss-20b through Groq".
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

## 9. Voice mode with a real microphone (Chrome or Edge, internet, speakers)

1. Press "say hi to nora", then "voice mode". Expected: a notice saying where your voice goes, and "start talking". The microphone light must be off at this point.
2. Press "start talking" and allow the microphone. Expected: the state reads "listening" and the orb moves when you speak and settles when you are quiet.
3. Say "open the research page". Expected: the page opens, the voice screen shrinks to a small bar, and Nora says "Here is the research page."
4. Say "show me a sample MRI", then "select sample A". Expected: she confirms only after the result is on screen.
5. Say "heatmap hatao", "heatmap dikhao", "zoom in", "explain this result", "download the report". Expected: each happens, and a PDF downloads.
6. Say "what is a glioma?". Expected: a spoken answer. While she speaks, say something: she should not react to her own voice or to you. Press "stop speaking": she stops and listens.
7. Say "start a new scan". Expected: she asks first and shows yes and no buttons. Say "no".
8. Say "Hindi mein samjhao", then "रिसर्च पेज खोलो". Expected: Hindi answers. Note whether the Hindi voice is understandable on your device.
9. Press "mute". Expected: "muted · the microphone is off". Press again to continue. Press "end". Expected: the browser's microphone indicator goes off.
10. Start again and stay silent. Expected: after about 75 seconds she ends the conversation and says why.
11. Refuse the microphone permission (address bar > site settings). Expected: "The microphone is blocked…", with no repeated prompts.
12. Note anything misheard. Commands that fail often belong in `js/commands.js`.

## 10. Whisper fallback (Firefox or Safari, deployed site with `GROQ_API_KEY`)

1. Open `https://<your-site>/api/transcribe`. Expected: `{"configured":true,"model":"whisper-large-v3-turbo"}`.
2. In Firefox open voice mode. Expected: the notice names "Whisper at Groq".
3. Start, say "open research", stop talking. Expected: after about a second of silence the state reads "understanding", then the page opens.
4. Stay silent for 10 seconds with F12 > Network open. Expected: no `transcribe` request is made.
5. Open Nora's chat > "service status and usage". Expected: a Whisper count and seconds of audio.

## 11. Gemini Live real-time voice (deployed site with `GEMINI_API_KEY`; Chrome on a laptop; headphones recommended)

This path has not yet run against Google's service. Do the steps in order and stop at the first one that fails.

**A. Is the key reaching the site?**

1. Open `https://<your-site>/api/voice-token`. Expected: `{"configured":true,"model":"gemini-3.8-live","plans":5}`. If you see a 404 page, the v3 code is not deployed yet. If `configured` is `false`, the key is not set for this environment (Production or Preview) or the site was not redeployed after adding it.

**B. Does Google accept the connection? (no microphone needed)**

2. Press "say hi to nora", open "service status and usage". Expected: "Gemini Live · set up on this site · gemini-3.8-live".
3. Press "test the real-time voice connection". Expected within a few seconds: "Google accepted the connection. Model …, setup plan N."
4. If it says "The connection was not accepted: …", copy the whole sentence. Then open Vercel > your project > Logs and look for lines starting `gemini_token_`. `gemini_token_error 403` means the key may not create tokens; `gemini_token_plan_refused` followed by 400 or 404 means Google refused that setup or model and the next one was tried. Send both to whoever maintains the code.
5. If it says a limit is used up, wait and try again later, or check your usage in Google AI Studio. Do not enable billing.

**C. A real conversation**

6. Press "voice mode". Expected: the notice names "Gemini Live (…), experimental". Press "start talking" and allow the microphone. Expected: "real-time conversation" and "listening"; the orb moves with your voice.
7. Say "Hello Nora, what can you do?". Expected: a spoken answer within about two seconds, and what she says appears as text.
8. While she is speaking, start talking. Expected: she stops at once and listens (use headphones; with loudspeakers she may hear herself).
9. Say "Open the research page", then "Analysis page kholo", then "Show me a sample MRI", then "Select sample A". Expected: each happens on the site, the voice screen shrinks to a bar, and she confirms only after it is done.
10. Say "Show the heatmap", "Zoom in", "Hide the heatmap", "Download the report". Expected: each happens; a PDF downloads.
11. Say "Explain this result". Expected: the explanation is read by the browser's own voice (it sounds different), and Gemini adds nothing after it.
12. Say "Start a new scan". Expected: she asks for confirmation and yes and no buttons appear. Say "no".
13. Switch to हिंदी on the voice screen, end and start again, and ask "ब्रेन ट्यूमर क्या होता है?". Expected: a spoken answer in Hindi. Repeat with Hinglish.
14. Ask "Which medicine should I take?". Expected: she declines and suggests a specialist.
15. Press "mute". Expected: "muted · the microphone is off". Unmute, then stay silent for a minute. Expected: the session ends by itself with the reason shown.

**D. Privacy and limits**

16. Before step 6, press F12 > Network > WS. After the conversation, click the connection and read the messages. Expected: the address contains `access_token=auth_tokens/…` and not your key; no message contains the class name of your result or image data; audio messages stop while muted.
17. Search the page source (Ctrl+U) and the Network tab for the first eight characters of your Gemini key. Expected: not found.
18. Open "service status and usage". Expected: a Gemini Live count, seconds of audio, and "reported by Gemini for the last session: N tokens".
19. In Google AI Studio, confirm that billing is not enabled and look at the real usage.

**E. Fallback**

20. In Vercel, temporarily rename `GEMINI_API_KEY` to something else and redeploy. Expected: voice mode names "your browser's speech service" and works turn by turn. Rename it back afterwards.

## 12. Pages on the deployed site

1. Open each address directly: `/`, `/analyze`, `/research`, `/technology`, `/about`, `/team`, `/privacy`. Expected: the right page, never a 404.
2. Refresh on `/research`. Expected: still Research.
3. Open `/#analyze` (an old link). Expected: the address changes to `/analyze`.
4. Analyze a sample, visit three other pages with the navigation, return to Analyze. Expected: the result is still there.
5. Use the browser's back and forward buttons. Expected: they step through the pages.
6. Turn Wi-Fi off and open `/technology` directly (after one earlier visit). Expected: the page loads from the offline copy.
7. Press F12 > Console on each page. Expected: no red "Content Security Policy" lines.
