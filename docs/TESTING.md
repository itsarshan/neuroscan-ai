# Test results

Run on 6 Dec 2026 in headless Chromium 158 on a 2-core Linux cloud machine. Firefox and Safari were not available and were not run.

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Decision logic | `node training/test_logic.js` | 15 of 15 passed |
| Translations complete | `node training/test_i18n.js` | 141 strings x 3 languages, 0 problems |
| Engine vs Python model (40 images) | `node training/test_engine.js` | Same class on 40 of 40 |
| Shipped engine on the full test set | `node training/eval_shipped_engine.js` | 409 of 455 correct (Python: 408); detection 448; sensitivity 398 of 402; specificity 50 of 53; ScanGuard accepts 455 of 455 |
| Browser vs Python preprocessing | `python3 training/compare_preprocessing.py` | 119 of 120 scans get the same top class (39 of 40 least confident); largest pixel difference 2. With the browser's own resize it was 110 of 120 (30 of 40) |
| End-to-end browser tests | `python3 training/run_browser_tests.py` with a server on port 8765 | 85 of 85 passed (re-run after every audit fix) |
| Audit measurements | `python3 training/audit.py` with a server on port 8765 | See below and `docs/AUDIT.md`; raw output in `training/audit_results.json` |
| Full test set through the real page | `python3 training/eval_browser_full.py` (needs the 455 dataset images, not shipped) | 409 of 455 correct; detection 448; sensitivity 398 of 402; specificity 50 of 53; 401 confident, 381 of them correct; 26 of 46 wrong readings flagged |
| Loading on a slow connection | `python3 training/throttle_server.py . 8771 9 165` then `python3 training/load_throttled.py 8771 label` | Model ready in 7.7 s at 9 Mbit/s and 33.9 s at 1.6 Mbit/s |

Run every command from the project folder. Start the server with `python3 -m http.server 8765`. The engine, preprocessing and browser suites need files produced by the Python training scripts or Playwright with Chromium.

## What the 85 browser checks cover

- [x] Home: live preview, ScanGuard and NeuroTrust demonstrations, NeuroEdge status, sample switching; no sideways scroll at 1440, 1280, 768 and 390 px
- [x] Studio opens on stage 1 only; four samples give "Prediction available" with the expected class and reach stage 3
- [x] Stage 3 places the viewer left of the results, and wider; view modes, zoom, reset, opacity
- [x] Stability test: three readings and a verdict
- [x] PDF: valid 2-page file, 2 embedded images, every required section present, no signature, diagnosis or treatment wording
- [x] ScanGuard refuses, with no class scores shown: a held-out chest X-ray, a held-out chest CT, a colour photo, a greyscale photo, a blank image, a blurred MRI, a 48 x 48 MRI, a truncated JPEG, a text file renamed .jpg, a GIF
- [x] NeuroTrust: a real ambiguous scan is "Uncertain prediction" with reasons; a real scan with a tumor score between the thresholds is uncertain at stage 1
- [x] An uploaded image waits at stage 2 for the Analyze scan button
- [x] Compare: four samples; a mix of one MRI, one photo, one blank image; Open loads a scan
- [x] Assistant: 9 topics in English, Hindi answer, Hinglish typed question, off-topic fallback
- [x] Interface in Hindi (Devanagari) and Hinglish: status, result, buttons, section titles, ScanGuard messages
- [x] Read aloud, with a stand-in speech engine: the correct sentence and language code are requested in English and Hindi
- [x] Voice input, with a stand-in recogniser: a recognised sentence is answered from the knowledge base
- [x] Privacy: one optional POST for an off-topic assistant question, text only; no third-party requests except fonts; no image bytes in any request
- [x] Session deletion: image URL revoked, image elements emptied, nothing in localStorage (except the language choice), sessionStorage, IndexedDB or the offline cache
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
| Online AI answers | No API key | Test 6 |
| Real fonts | Google Fonts unreachable | Test 7 |
| ScanGuard on head CT or non-brain MRI | No public set reachable | Test 8 |
| Vercel deployment, headers and content security policy on the live site | No Vercel account in the build environment | README, "Deploy on Vercel", last paragraph |
| Inference speed on a phone | No phone | Research page, "measure on this device" button, on the phone |
| Screen reader | None available | Test 3 and 4 devices, with VoiceOver or TalkBack turned on |
