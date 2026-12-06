# Manual tests

These could not be run in the build environment. Each takes a few minutes on the deployed site. Record the result beside each step.

## 1. Read aloud (needs speakers)

1. Open the site in Chrome. Go to Analyze and open Sample A.
2. Open "explain this prediction" and select "read the result aloud".
3. Expected: a voice reads the result sentence, the tumor score and "not a diagnosis".
4. Switch the language to हिंदी and select it again. Expected: Hindi speech. If the device has no Hindi voice the browser may stay silent or read with an English voice; note which.
5. Select the button while it is speaking. Expected: speech stops.

## 2. Voice input (needs a microphone and internet; Chrome or Edge)

1. In Analyze, analyze any sample and open "educational assistant".
2. Select "speak (online)". Allow the microphone when asked.
3. Say "what is glioma". Expected: your question appears, followed by the glioma explanation.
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

## 6. Online AI answers (optional)

1. In Vercel add `GROQ_API_KEY` and redeploy.
2. In the assistant, type a question the knowledge base does not cover, for example "how is an MRI machine cooled".
3. Expected: an answer marked "Online AI answer". Without a key: the list of topics the assistant can explain.

## 7. Fonts

1. Open the site online. Headlines should be a heavy grotesque with one italic serif phrase; notes in a monospaced face.
2. If headlines look like Arial or Times, the Google Fonts request failed.

## 8. ScanGuard on other medical images

1. Try a head CT slice and an MRI of a knee or spine, if you have public examples.
2. Record whether each is refused, warned or accepted. Accepted ones are a known gap: add them to the ScanGuard training set and re-run `training/train_scanguard_v2.py`.
