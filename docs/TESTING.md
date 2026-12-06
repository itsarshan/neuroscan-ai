# Test results

Run on 6 Dec 2026 in headless Chromium 158 on a 2-core Linux cloud machine. Firefox and Safari were not available and were not run.

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Decision logic | `node training/test_logic.js` | 15 of 15 passed |
| Nora's serverless function, with a stand-in for Groq | `node training/test_api.js` | 25 of 25 passed |
| Translations complete | `node training/test_i18n.js` | 160 strings x 3 languages, 0 problems |
| Engine vs Python model (40 images) | `node training/test_engine.js` | Same class on 40 of 40 |
| Shipped engine on the full test set | `node training/eval_shipped_engine.js` | 409 of 455 correct (Python: 408); detection 448; sensitivity 398 of 402; specificity 50 of 53; ScanGuard accepts 455 of 455 |
| Browser vs Python preprocessing | `python3 training/compare_preprocessing.py` | 119 of 120 scans get the same top class (39 of 40 least confident); largest pixel difference 2. With the browser's own resize it was 110 of 120 (30 of 40) |
| End-to-end browser tests | `node training/dev_server.js 8765 --fake-groq`, then `python3 training/run_browser_tests.py` | 104 of 104 passed |
| Audit measurements | `python3 training/audit.py` with a server on port 8765 | See below and `docs/AUDIT.md`; raw output in `training/audit_results.json` |
| Full test set through the real page | `python3 training/eval_browser_full.py` (needs the 455 dataset images, not shipped) | 409 of 455 correct; detection 448; sensitivity 398 of 402; specificity 50 of 53; 401 confident, 381 of them correct; 26 of 46 wrong readings flagged |
| Loading on a slow connection | `python3 training/throttle_server.py . 8771 9 165` then `python3 training/load_throttled.py 8771 label` | Model ready in 7.7 s at 9 Mbit/s and 33.9 s at 1.6 Mbit/s |

Run every command from the project folder. Start the test server with `node training/dev_server.js 8765 --fake-groq`: it serves the site and runs the real `api/ask.js`, with Groq replaced by a stand-in that echoes the question. No test in this file talks to the real Groq service. The engine, preprocessing and browser suites need files produced by the Python training scripts or Playwright with Chromium.

## What the 104 browser checks cover

- [x] Home: live preview, ScanGuard and NeuroTrust demonstrations, NeuroEdge status, sample switching; no sideways scroll at 1440, 1280, 768 and 390 px
- [x] Studio opens on stage 1 only; four samples give "Prediction available" with the expected class and reach stage 3
- [x] Stage 3 places the viewer left of the results, and wider; view modes, zoom, reset, opacity
- [x] Stability test: three readings and a verdict
- [x] PDF: valid 2-page file, 2 embedded images, every required section present, no signature, diagnosis or treatment wording
- [x] ScanGuard refuses, with no class scores shown: a held-out chest X-ray, a held-out chest CT, a colour photo, a greyscale photo, a blank image, a blurred MRI, a 48 x 48 MRI, a truncated JPEG, a text file renamed .jpg, a GIF
- [x] NeuroTrust: a real ambiguous scan is "Uncertain prediction" with reasons; a real scan with a tumor score between the thresholds is uncertain at stage 1
- [x] An uploaded image waits at stage 2 for the Analyze scan button
- [x] Compare: four samples; a mix of one MRI, one photo, one blank image; Open loads a scan
- [x] Nora opens from the navigation on Home, Research and About, from "ask nora" in Analyze, and from the floating button at 390 px; closes with Escape, the close button or a click outside; focus goes into the panel and back; the page behind is inert
- [x] Nora on the device: 9 quick questions in English, a Hindi quick answer, and a typed question about the visitor's result, all with no request to the server
- [x] Nora online (stand-in Groq): Hindi and Hinglish questions carry the right language instruction; earlier online turns are sent as context; the answer is labelled with the model; bold and bullets are rendered and nothing else is treated as markup
- [x] Nora and the result: an explanation given on the device does not appear in the history sent later
- [x] Nora fallback: service failure, online answers switched off, and no internet each produce an answer from the device and the matching status line; switching back on reconnects; "new chat" clears the conversation
- [x] Interface in Hindi (Devanagari) and Hinglish: status, result, buttons, section titles, ScanGuard messages
- [x] Read aloud, with a stand-in speech engine: the correct sentence and language code are requested in English and Hindi
- [x] Voice input, with a stand-in recogniser: a recognised sentence is asked, answered, and the answer is sent to the speech engine; the Listen button under an answer speaks it
- [x] Privacy: the only non-GET requests are chat messages to `/api/ask`; each holds only `lang` and `messages`, under 4 KB, with no image bytes and no result fields; no third-party requests from the browser except fonts
- [x] Session deletion: image URL revoked, image elements emptied, nothing in localStorage (except the language choice and the online-answers switch), sessionStorage, IndexedDB or the offline cache
- [x] Phone widths 360, 390 and 414 px: no sideways scroll on any screen; the page still scrolls with a finger on the viewer
- [x] Offline, network disabled: reload, model load, sample analysis, stability test, PDF report
- [x] Research: the live 7 x 7 Grad-CAM figure is drawn from a real model run; the unit chart has 303 dots; the confusion matrix and architecture diagram are present; fourteen verified figures appear unchanged; the on-device benchmark runs
- [x] About: purpose, privacy, technology and team sections present
- [x] No uncaught JavaScript errors

## Audit measurements (v2.6)

| Check | Result |
|---|---|
| Inference, median of 20 warm runs | 630 ms (547 to 1,130); earlier runs 574 and 618 ms |
| Preprocessing, median | 7 ms |
| First content on screen / first real result, local first visit | 0.36 s / 1.6 s |
| Same, repeat visit from the offline cache | 0.32 s / 1.4 s, 0 KB transferred |
| Page memory: before, after 8, 16, 24 scans, after clear | 2.3, 3.3, 3.3, 3.4, 3.3 MB |
| Session history entries kept after 24 scans | 8 |
| Idle homepage main-thread use | 12%; 0% with reduce motion |
| Reduce motion | reveal and headline animations are off |
| Accessibility script on 6 screens and states | 0 images without alt, 0 unnamed buttons or links, 0 unlabelled inputs, 0 low-contrast text, one h1 per screen |
| Sideways scroll at 320x640, 360x740, 390x844, 414x896, 768x1024, 844x390, 1024x768, 1280x720, 1440x900, 1920x1080 | none on any of the four screens |

The accessibility script checks names, labels, headings, computed contrast and keyboard order. It is not a screen-reader test.

## Not tested, and why

| Feature | Why not | How to test |
|---|---|---|
| Read aloud, real audio | No sound device | docs/MANUAL_TESTS.md, test 1 |
| Voice input, real microphone | No microphone; recogniser needs Google's online service | Test 2 |
| Firefox, Safari, real phones | Browsers not installable (no network) | Tests 3 and 4 |
| Install app | Browser never offered it in a headless session | Test 5 |
| Nora's real answers from Groq (`openai/gpt-oss-20b`): that the call succeeds with your key, answer quality, Hindi and Hinglish, refusal of diagnosis and treatment questions | No API key and no route to Groq from the build environment | Test 6, thirteen steps |
| Real fonts | Google Fonts unreachable | Test 7 |
| ScanGuard on head CT or non-brain MRI | No public set reachable | Test 8 |
| Vercel deployment, headers and content security policy on the live site | No Vercel account in the build environment | README, "Deploy on Vercel", last paragraph |
| Inference speed on a phone | No phone | Research page, "measure on this device" button, on the phone |
| Screen reader | None available | Test 3 and 4 devices, with VoiceOver or TalkBack turned on |
