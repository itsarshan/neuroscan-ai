# Test results

Run on 6 and 7 Dec 2026 in headless Chromium 158 on a 2-core Linux cloud machine. Firefox and Safari were not available and were not run.

**What these results do and do not show.** Every outside service is replaced by a stand-in in these tests: Groq (chat and Whisper), Google (token service and the Gemini Live connection), and the browser's speech recogniser and voice. The microphone is Chromium's built-in fake device. So the tests show that NeuroScan's own code behaves as designed. They do not show that the real services accept its requests, and nobody has yet spoken to Nora or heard her. Those checks are manual tests 9 to 12.

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Decision logic | `node training/test_logic.js` | 15 of 15 passed |
| The three serverless functions, with stand-ins for Groq and Google | `node training/test_api.js` | 59 of 59 passed |
| Command router: 168 sentences in English, Hindi and Hinglish, including questions that must not be taken as commands | `node training/test_commands.js` | 168 of 168 passed; 50 answers present in three languages |
| Translations complete | `node training/test_i18n.js` | 241 strings x 3 languages, 0 problems |
| Installable-app files: offline list, manifest, icons, Vercel headers | `node training/test_pwa_files.js` | 13 of 13 passed |
| Installable app in Chromium: Chrome's own manifest and installability check, service worker, every page and a real upload offline, nothing from `/api/` saved, update to a new version | test server, then `python3 training/pwa_tests.py` | 29 of 29 passed. The install prompt and the installed window are NOT covered: see below |
| Engine vs Python model (40 images) | `node training/test_engine.js` | Same class on 40 of 40 |
| Shipped engine on the full test set | `node training/eval_shipped_engine.js` | 409 of 455 correct (Python: 408); detection 448; sensitivity 398 of 402; specificity 50 of 53; ScanGuard accepts 455 of 455 |
| Browser vs Python preprocessing | `python3 training/compare_preprocessing.py` | 119 of 120 scans get the same top class (39 of 40 least confident); largest pixel difference 2. With the browser's own resize it was 110 of 120 (30 of 40) |
| End-to-end browser tests (analysis, Nora's chat, privacy, offline) | `node training/dev_server.js 8765 --fake-groq`, then `python3 training/run_browser_tests.py` | 109 of 109 passed |
| Pages, commands, voice mode, usage panel, fallback layers | same server, then `python3 training/voice_tests.py` | 116 of 116 passed |
| Audit measurements | `python3 training/audit.py` with a server on port 8765 | See below and `docs/AUDIT.md`; raw output in `training/audit_results.json` |
| Full test set through the real page | `python3 training/eval_browser_full.py` (needs the 455 dataset images, not shipped) | 409 of 455 correct; detection 448; sensitivity 398 of 402; specificity 50 of 53; 401 confident, 381 of them correct; 26 of 46 wrong readings flagged |
| Loading on a slow connection | `python3 training/throttle_server.py . 8771 9 165` then `python3 training/load_throttled.py 8771 label` | Model ready in 7.7 s at 9 Mbit/s and 33.9 s at 1.6 Mbit/s |

Run every command from the project folder. Start the test server with `node training/dev_server.js 8765 --fake-groq`: it serves the site and runs the real `api/ask.js`, with Groq replaced by a stand-in that echoes the question. No test in this file talks to the real Groq service. The engine, preprocessing and browser suites need files produced by the Python training scripts or Playwright with Chromium.

## What the 116 page, command, voice and team checks cover

- [x] Header (v3.3): capsule with the neuroscan.ai logo and the five links in order; a separate solid black "say hi to nora" pill outside it with "nora" in the serif face; the logo goes home; favicon and footer carry the same mark; on phones the links fold into a menu and the Nora button stays in the header within the screen
- [x] Team page (v3.3): `/team` opens directly, on refresh and from the header; it starts with the team section and has its own h1; the header does not cover the heading; the grid marks are off; "team page kholo" goes there with a short confirmation; seven pages have no sideways scroll at five sizes
- [x] Accessibility script re-run on 11 screens and states, including the team page: no findings; one h1 on each of the seven pages

- [x] Team section: four members in the given order from `js/team.js`; heading and supporting line; four columns on desktop (now on `/team`) with the second and fourth portraits lower; two staggered columns at 820 px; one column at 390 px; equal 5:6 portraits in full colour with no filter, square corners and no shadow; lazy-loaded WebP files served from the site; homepage preview with four portraits, no descriptions and a working "meet the team" link
- [x] Team commands: "Who built NeuroScan?", "NeuroScan kisne banaya hai?" and "team dikhao" open the section and name the four members with their roles, in the chosen language; "Who worked on machine learning?" and similar name the matching member; none of them uses a language-model request

- [x] Each of the six addresses opens its page directly; old `/#analyze` and `/#research` links are translated; links, back, forward and refresh work without reloading the model; the active page is marked; navigation and footer contents; section counts on every page
- [x] Typed commands: navigation in English, Hinglish and Devanagari; samples; analysis; heatmap on and off through the existing viewer buttons; zoom and its limits; explain on the device; the real stability test; the PDF download; language change; go back; confirmation before "new scan" and "clear history"
- [x] Honest refusals: heatmap and report with no scan selected; zoom at its limit
- [x] A question that mentions a page is answered and not navigated; a whole run of commands made exactly one language-model request
- [x] Usage panel: active provider, estimates labelled as estimates, provider-reported quota from response headers, 80% and 95% warnings, HTTP 429 recorded and announced, commands still working with the quota used up, dashboard links, no key in the page
- [x] Voice mode (stand-in recogniser and voice): disclosure before any microphone use; five turns in a row without touching anything; the overlay docks when the site is operated; states connecting, listening, acting, thinking, speaking; not listening while speaking; stop speaking; mute and unmute; Hindi with the hi-IN recogniser and voice; microphone permission refused; end; switching to text keeps the conversation; automatic end after a quiet period; Escape
- [x] Offline: voice mode explains it needs a connection; typed commands and built-in notes still work
- [x] Whisper path (no recogniser in the browser, Chromium's fake microphone): a clip is recorded, sent, transcribed and the command runs; the request holds only audio, type and language; the orb level comes from the microphone; quota exhausted with nothing else available stops with an explanation
- [x] Gemini Live, simulated: the token request is single-use with a ten-minute life and has the instructions and 16 tools locked in; the browser connects with the token and never the key; audio is streamed as 16 kHz PCM; an allowlisted function call runs and reports back; a call that is not on the list is refused; an impossible action reports ok:false with the reason; received audio is played and its transcript shown; nothing is streamed while muted; an "interrupted" message stops her audio; quota exhaustion asks before switching to turn-by-turn voice
- [x] Gemini Live fallbacks, simulated: the connection test from the status panel; a Google that refuses instructions inside the token (the server moves to the documented token and the browser sends the full setup); a Google that refuses the first two setups at connection time (the third is used); a Google that refuses everything (the other Live models are tried, then Google's own reason is shown and turn-by-turn voice is offered); the token count Gemini reports is shown in the usage panel
- [x] Phones: menu button, menu navigation, no sideways scroll on six pages at five sizes, voice mode fits a 390 x 780 screen

## What the 108 browser checks cover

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

## Re-measured on v3.0

| Check | Result |
|---|---|
| Requests on the first homepage load | 18, the same as v2.7: the command and voice files are not loaded until Nora is opened |
| First content on screen / first real result, local first visit | 0.34 s / 1.5 s |
| Inference, median of 20 warm runs | 523 ms (510 to 755) |
| Page memory: before, after 24 scans, after clear | 2.3, 3.4, 3.4 MB |
| Idle homepage main-thread use | 9.7%; 0% with reduce motion |
| Accessibility script on 10 screens and states, including Technology, Privacy, Nora's panel and voice mode | 0 images without alt, 0 unnamed buttons or links, 0 unlabelled inputs, 0 low-contrast text, one h1 per page |
| Sideways scroll at ten sizes, 320 x 640 to 1920 x 1080, six pages | none |

The full-test-set run through the page (409 of 455) was measured on v2.6. The inference engine, preprocessing and model files are byte-for-byte unchanged since then, so it was not repeated.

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
| Installing the app: the real install prompt, the installed window with no address bar, the icon in the launcher, Android and iOS home-screen icons, an update reaching an installed copy on Vercel | A headless browser is never offered installation, and there is no phone. What was checked instead: Chrome's installability check reports no errors, and the button is wired to the prompt (shown with a stand-in event) | Test 5 |
| Nora's real answers from Groq (`openai/gpt-oss-20b`): that the call succeeds with your key, answer quality, Hindi and Hinglish, refusal of diagnosis and treatment questions | No API key and no route to Groq from the build environment | Test 6, thirteen steps |
| Real fonts | Google Fonts unreachable | Test 7 |
| ScanGuard on head CT or non-brain MRI | No public set reachable | Test 8 |
| Voice mode with a real microphone and loudspeaker; how well real speech is recognised; how the browser voice sounds | No audio hardware | Test 9 |
| Whisper at the real Groq service | No key, no route to Groq | Test 10 |
| Gemini Live at the real Google service: model name, token request, message formats, voice quality, free allowance | No key, no route to Google | Test 11 |
| Page addresses, rewrites, functions, headers and content security policy on a real Vercel deployment | No Vercel account in the build environment | Test 12 |
| Inference speed on a phone | No phone | Research page, "measure on this device" button, on the phone |
| Screen reader | None available | Test 3 and 4 devices, with VoiceOver or TalkBack turned on |
