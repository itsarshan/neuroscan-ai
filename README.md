# NeuroScan AI

**seeing beyond the scan.** A lightweight, privacy-first, explainable and uncertainty-aware brain MRI analysis research platform that runs on the user's device. Final-year engineering project.

> NeuroScan is an educational and research prototype. It is not a medical diagnostic device and must not replace professional medical evaluation.

## What is new in v3.3: header, logo and the team page

- **Header:** a floating capsule with the logo on the left and five lowercase links (analyze, research, technology, about, team), and a separate solid black "say hi to nora" button beside it. The logo is the home button. On phones the links fold into a "menu" button inside the capsule and the Nora button stays in the header.
- **Logo:** the wordmark is now **neuroscan.ai** with an original mark: a rosette of six interlaced ellipses around a centre point, drawn as a small SVG. The same mark is the favicon and the app icons (`icons/`). This is branding only; the site address is unchanged.
- **Team page:** the team section moved from About to its own address, `/team`, and opens straight on the heading. About keeps a short pointer to it. Spacing is tighter, supporting type is smaller, and the background grid marks are switched off on that page.
- **Nora:** "open the team page" and "team page kholo" go to `/team`. "Meet the team", "who developed NeuroScan?" and "NeuroScan kisne banaya hai?" go there and she names the four members.

## What is new in v3.2: the team

- **Team section on the About page** (`/about`, section "the team"): four full-colour portraits in a staggered four-column layout, two columns on tablets, one on phones. A compact preview with a "meet the team" link sits near the bottom of the homepage.
- **One place to edit:** `js/team.js` holds the heading, the supporting line and each member's name, role, description and photo. The pages, Nora's answers and both serverless functions read it.
- **Photos** are in `team/` as 800 x 960 WebP files (23 to 36 KB each), lazy-loaded. They were cropped to one shape with the head in the same position. Colours and faces were not edited; one photo had its plain backdrop extended a little above the hair so it matches the others.
- **Nora:** "meet the team", "show me the developers", "who built NeuroScan?", "NeuroScan kisne banaya hai?" open the section and she names the four members and their roles. "Who worked on machine learning?" names the matching member. She says only what is in `js/team.js`.

## What is new in v3.1

- **Gemini Live hardened.** The default model is `gemini-3.8-live`. You do not need to set `GEMINI_LIVE_MODEL`. If Google refuses a connection, the site tries stricter-to-looser setups and then the other Live models (`gemini-4-live`, `gemini-3.1-flash-live-preview`) by itself, and falls back to turn-by-turn voice if none is accepted.
- **Connection test.** Nora's chat > "service status and usage" > "test the real-time voice connection" asks Google for a token and opens the connection without using the microphone. It reports the model that worked, or Google's own reason for refusing.
- The status panel shows which optional services are set up, and the token count Gemini reports for the last voice session.

Real-time voice has still not been run against Google's service from the build environment, which has no key. The connection test above is the first thing to run after deploying.

## What is new in v3.0

- **Pages with their own addresses:** `/`, `/analyze`, `/research`, `/technology`, `/about`, `/privacy` (and `/team` since v3.3). Moving between them does not reload the site, so the loaded model, the open scan and a conversation with Nora are kept.
- **Voice mode:** Nora listens, answers aloud and listens again. English, Hindi and Hinglish.
- **Voice and typed commands:** "open research", "select sample B", "heatmap dikhao", "download the report" and more operate the site. They are recognised on the device with no AI request. Full list in `docs/VOICE_COMMANDS.md`.
- **Three layers, so something always works:** real-time voice through Gemini Live (optional, experimental) → turn-by-turn voice with Groq and the browser's own voice → built-in notes and commands with no cloud service at all.
- **Service status and usage** inside Nora's chat: which service is active, what the provider reports as remaining, and warnings before a free limit runs out.
- Progress, decisions and blockers for this release are in `DEVELOPMENT_PROGRESS.md`. A five-minute presentation script is in `docs/DEMO_SCRIPT.md`.

Not yet done with real services or hardware: a spoken conversation with a real microphone, Whisper and Gemini Live against the real services, and the page addresses on a real Vercel deployment. See "Feature status".

## Run it on your computer

No install and no build step. You only need Python (or any static file server).

    cd neuroscan-ai
    node training/dev_server.js

Open http://localhost:8000. This needs Node 18 or newer and installs nothing. It serves every page address the way Vercel does and runs the three functions in `api/`. (`python3 -m http.server` still shows the home page, but addresses such as `/analyze` only work with the Node server.) Opening `index.html` by double-click does not work, because browsers block the model and the worker on `file://`.

Without keys Nora answers from the device. To try her online answers and Whisper on your computer:

    GROQ_API_KEY=your_key node training/dev_server.js

Never write a key into a file in this folder. `.env.example` lists the variable names only.

## Deploy on Vercel

1. Create an empty repository on GitHub, then in this folder:

       git init
       git add .
       git commit -m "NeuroScan AI v2.7.0"
       git branch -M main
       git remote add origin https://github.com/<your-username>/<your-repository>.git
       git push -u origin main

2. On vercel.com choose Add New > Project and import the repository.
3. Framework Preset: Other. Leave Build Command and Output Directory empty. Deploy.

Or from a terminal in this folder: `npx vercel`, then `npx vercel --prod`.

Three files control the deployment:

- `vercel.json` sets caching (the service worker is never cached, the model and samples for a day), two security headers, and the rewrite that sends `/analyze`, `/research`, `/technology`, `/about`, `/team` and `/privacy` to `index.html`.
- `.vercelignore` keeps `training/`, `docs/` and `README.md` out of the live site. They stay in the repository.
- The content security policy is a `<meta>` tag near the top of `index.html`. If you add a script, font or API from another address, add that address there or the browser will block it.

These files were checked locally only, not on a real Vercel deployment. After the first deploy, open the site, press F12 and confirm the Console shows no red "Content Security Policy" lines, then run one sample scan.

### Review this release on a branch first

This release is meant to be looked at before it replaces the live site. From your repository folder, after copying the new files in:

    git checkout -b feature/nora-voice-agent
    git add -A
    git commit -m "v3.3: pages, voice mode, Gemini Live, team page, new header"
    git push -u origin feature/nora-voice-agent

Vercel builds a separate preview address for that branch and leaves the live site alone. Open the preview, run manual tests 9 and 12 in `docs/MANUAL_TESTS.md`, and merge into `main` only when you are satisfied. Environment variables must also be enabled for the Preview environment in Vercel, or Nora will answer from the device on the preview.

### Environment variables

| Name | Needed for | Required |
|---|---|---|
| `GROQ_API_KEY` | Nora's online answers and Whisper speech-to-text | No. Without it Nora uses her built-in notes |
| `GEMINI_API_KEY` | Real-time voice through Gemini Live (experimental) | No. Without it voice mode is turn by turn |
| `GEMINI_LIVE_MODEL` | A different Live model | No. Leave it unset: the default `gemini-3.8-live` is used, with automatic fallback to other Live models |
| `GROQ_MODEL`, `GROQ_STT_MODEL` | Different Groq model names | No. If you set `GROQ_MODEL`, it must be a chat model that exists at Groq, for example `openai/gpt-oss-20b` |

Do not turn on billing for these keys. The site is built to stay inside free allowances and to fall back when one runs out; what those allowances are is set by Groq and Google and can change, so check their consoles. Check status after deploying: `/api/ask`, `/api/transcribe` and `/api/voice-token` each answer `{"configured":true or false,"model":"…"}`.

### Nora's online answers (Groq)

1. In Vercel open the project, then Settings > Environment Variables. Add `GROQ_API_KEY` with your Groq key for the Production environment.
2. Redeploy (Deployments > the latest one > Redeploy). Environment variables only reach new deployments.
3. Check it: open `https://<your-site>/api/ask` in the browser. It should show `{"configured":true,"model":"openai/gpt-oss-20b"}`. If it shows `"configured":false`, the key is missing or the site was not redeployed.
4. Open the site, press "say hi to nora" and type a question. The status line should read "online · answers by openai/gpt-oss-20b through Groq" and the answer should be labelled "online answer".

The key is read only in `api/ask.js` with `process.env.GROQ_API_KEY`. It is never in the page, the repository or a response. To use another Groq model, add a second variable `GROQ_MODEL`.

Without a key, offline, or when Groq does not answer, Nora uses her built-in knowledge base and says so in the status line.

When you change any file, raise the cache name in `js/precache.js` (now `neuroscan-v3.4.1`) so installed copies fetch the update.

## Installing NeuroScan as an app (v3.4)

NeuroScan is a Progressive Web App. On the deployed site, in Chrome or Edge, the footer shows an "Install NeuroScan" button once the browser offers installation; pressing it opens the browser's own install dialog. Installed, it runs in its own window, with its own icon, and the scan analysis works with no internet.

- `manifest.json`: name "NeuroScan AI", short name "NeuroScan", standalone window, starts at `/`, ivory background and theme.
- `icons/`: the rosette in black on ivory at 192 and 512 px, the same as maskable icons (emblem inside the safe zone, for Android), `apple-touch-icon.png` (180 px), `icon.svg`, and `favicon.ico` in the site root.
- `sw.js` saves the page, styles, scripts, model weights, engine, samples, team photos and icons on the first visit. It never saves anything under `/api/`, so Nora's online answers, voice clips and tokens are never stored. An uploaded scan is read by the page and never passes through the service worker.
- The button is shown only when the browser has really offered installation (`beforeinstallprompt`). Safari and Firefox make no such offer, so there the footer shows a link with the manual steps instead. Inside the installed app neither is shown.
- After a new deployment the app fetches the new files in the background and shows "A new version of NeuroScan is ready. refresh now". It does not reload by itself, because a scan may be open.
- Offline, Nora answers from her built-in knowledge and her status line says "no internet · answering from this device". Voice input and the live voice need the internet and say so.

Installation itself has not been tested by us: see `docs/MANUAL_TESTS.md`, test 5.

## Folder structure

| Path | What it is |
|---|---|
| `index.html` | All seven pages: Home, Analyze, Research, Technology, About, Team, Privacy, plus Nora's chat panel and voice mode |
| `css/styles.css` | The neuroscan. design system (see `docs/DESIGN.md`) and all screen styles |
| `js/home.js` | Stippled hero figure, scroll reveals, and the ScanGuard and NeuroTrust demonstrations (now on the Technology page) |
| `js/commands.js` | Command router: which sentence means which site action, in three languages. Loaded when Nora is opened |
| `js/voice.js` | Voice mode: orb, conversation loop, browser and Whisper speech-to-text. Loaded when voice mode is opened |
| `js/voice-live.js`, `js/pcm-worklet.js` | Experimental real-time voice through Gemini Live. Loaded only when a Gemini key is set |
| `js/config.js` | Every threshold and version number in one place |
| `js/team.js`, `team/` | The team: heading, names, roles, descriptions and the four photographs. Edit here only |
| `js/engine.js` | Hand-written MobileNetV2 inference + Grad-CAM (unchanged from v1) |
| `js/worker.js` | Web Worker: loads the model once, runs inference off the main thread |
| `js/scanguard.js` | Input validation: file, integrity, resolution, blank, blur, brain MRI check |
| `js/trust.js` | Dual-stage reading and NeuroTrust uncertainty logic |
| `js/assistant.js` | Nora's built-in knowledge base in English, Hindi and Hinglish (works offline) |
| `js/i18n.js` | Studio interface text in English, Hindi and Hinglish |
| `js/pdf-lite.js` | 90-line PDF writer for the research report |
| `js/app.js` | Page logic: routing, the scan's path through the app, Nora's chat, the allowlist of site actions, the usage panel |
| `js/precache.js`, `sw.js`, `manifest.json`, `icons/`, `favicon.ico` | Installable app and offline mode (PWA) |
| `model/` | `model.json` (layer list) and `model.bin` (2.87 M weights as 16-bit floats, 5.7 MB) |
| `samples/` | Four public test-set scans used for demonstrations |
| `api/ask.js` | Vercel serverless function: Nora's online answers through Groq (`openai/gpt-oss-20b`). Holds the only use of the API key |
| `training/` | Python training scripts, metrics files, unit tests, browser tests, test images, and `dev_server.js` for local development |
| `api/transcribe.js` | Serverless function: speech to text through Whisper at Groq, for browsers with no speech recogniser |
| `api/voice-token.js` | Serverless function: swaps the Gemini key for a single-use, ten-minute token with Nora's instructions and tools locked in |
| `api/_shared.js` | Rate limiting and request checks shared by the three functions |
| `docs/` | `DESIGN.md`, `ARCHITECTURE.md`, `TESTING.md`, `MANUAL_TESTS.md`, `AUDIT.md`, `VOICE_COMMANDS.md`, `DEMO_SCRIPT.md` |
| `DEVELOPMENT_PROGRESS.md`, `.env.example` | Progress log for v3.0; names of the environment variables |
| `vercel.json`, `.vercelignore`, `.gitignore` | Deployment settings |

## Reported research results

Measured once on 455 held-out images from one public dataset. Dataset-specific, not clinically validated.

| Measure | Result |
|---|---|
| Tumor detection accuracy (tumor vs no tumor) | 98.5% (448 of 455) |
| Four-class accuracy | 89.7% (408 of 455) |
| Sensitivity | 99.0% (398 of 402) |
| Specificity | 94.3% (50 of 53) |
| Model size | 5.7 MB |

## Measured performance (v2.6 audit)

Headless Chromium 158 on a 2-core cloud machine. Full details and method in `docs/AUDIT.md`.

| Measure | Result |
|---|---|
| Inference, one image, median of 20 warm runs | about 0.6 s (574 to 630 ms across three runs) |
| Preprocessing | 7 ms |
| First content on screen, local server | 0.36 s |
| First real result on the homepage, local server | 1.6 s first visit, 1.4 s repeat visit from the offline cache |
| Model ready on a 9 Mbit/s connection, first visit | 7.7 s |
| Model ready on a 1.6 Mbit/s connection, first visit | 33.9 s |
| Total download | 5,961 KB, of which the model is 5,598 KB |
| Page memory after 24 scans | 3.4 MB (2.3 MB before the first) |
| All 455 test images through the real page | 409 correct, detection 448, sensitivity 398 of 402, specificity 50 of 53 |

Not measured: phones, Firefox, Safari, a real Vercel deployment.

## Feature status

### v3.0 at a glance

| | Feature | State |
|---|---|---|
| Completed | Six pages with addresses, back and forward, refresh, old `/#analyze` links | Tested in Chromium with the local Vercel-like server |
| Completed | Navigation, mobile menu, footer, restructured Home, Analyze in five steps, Research in 12 sections, Technology, About, Privacy | Tested; layouts checked at five screen sizes |
| Completed | Typed commands in three languages, 17 allowlisted actions, confirmation before destructive ones | 144 sentences and 21 browser checks |
| Completed | Usage and service status panel, quota (429) handling, 80% and 95% warnings from Groq's headers | Tested with stand-in headers |
| Completed, real hardware untested | Voice mode turn by turn with the browser's recogniser and voice | Tested with stand-in speech engines; never heard or spoken to by a person |
| Completed, real service untested | Whisper fallback | Tested end to end with Chromium's fake microphone and a stand-in for Groq |
| Experimental | Gemini Live real-time voice | Built from Google's documentation. Tested only against a simulated service. A built-in connection test and automatic fallbacks (five setups and three models) are there because the real service has not yet accepted a connection from this code |
| Pending | Real-device voice test, Firefox and Safari, a real Vercel preview, proof-reading of Hindi and Hinglish | Needs a person |

### Implemented and tested before v3.0 (re-checked: 108 browser checks, see docs/TESTING.md)

| Feature | Notes |
|---|---|
| Home, Analyze, Research, About | Hash navigation, responsive. All four screens share one identity |
| Research page | Seven numbered sections with figures built from the verified numbers: dataset unit chart, split and candidate bars, architecture diagram, confusion matrix, per-class recall and precision, NeuroTrust outcome strip, and a live 7 x 7 Grad-CAM figure computed by the real model |
| About page | Purpose, privacy (what stays and what leaves), technology, team and credits |
| Analyze: three stages | 01 upload (drop zone and samples only), 02 analyze (preview, ScanGuard result, Analyze scan button, real progress), 03 understand (viewer about 60%, results about 40%). Refused inputs stop at stage 2 with "no reading given" |
| Analyze: expandable sections | Explain this prediction, stability test, compare several scans, technical details, session history, and an "ask nora" button |
| Real model inference in a Web Worker | No simulated results anywhere; about 0.6 s per image on the test machine |
| ScanGuard | 8 checks: format (by file signature), integrity, size, decode, resolution, blank, blur, brain MRI check (SG-2, also rejects chest X-ray and CT) |
| Dual-Stage Intelligence | Stage 1 combined tumor score, stage 2 type only when confident |
| NeuroTrust | Three output states: prediction available, uncertain prediction, unable to analyze. Scores calibrated and threshold tuned on validation data |
| Interactive Grad-CAM | Grad-CAM overlay, original, side by side, opacity, zoom, pan, reset, legend. The separate heatmap-only view was removed in v2.3 to keep the viewer simple |
| Prediction stability test | Original, brightness +8%, rotation 5 degrees |
| Offline mode | Tested with the network disabled: page loads, model loads, inference runs |
| PDF research report | Generated on the device with `pdf-lite.js`, for analyzed scans. Refused inputs no longer offer a report (v2.3) |
| Nora, the assistant | "say hi to nora" in the navigation (a floating button on phones) opens a chat panel on every screen. Quick questions and questions about the visitor's own result are answered on the device. Other typed or spoken questions go to Groq when online, with the conversation so far as context. English, Hindi and Hinglish. Microphone input, a Listen button under every answer, and spoken answers to spoken questions. A switch turns online answers off |
| Multi-scan comparison | Up to 5 images, read one after another |
| Session history and Clear session | Memory only, nothing persisted |

### Partially implemented or partially verified

| Item | State | What is missing |
|---|---|---|
| ScanGuard brain MRI check (SG-2) | Retrained and tested on held-out data: 455 of 455 brain MRI accepted; 720 of 720 photos and synthetic images, 154 of 154 chest X-rays and 21 of 21 chest CT images rejected (X-ray and CT from held-out patients) | Only 21 CT images in the held-out set. Not tested on head CT or MRI of other body parts; no public set of those was reachable from the build environment |
| NeuroTrust | Temperature scaling (T = 3.725) and the 70% threshold were chosen on validation data only. On the test set: calibration error 8.1% to 2.5%; 404 of 455 readings shown as confident at 94.8% accuracy; 26 of 47 wrong readings flagged (7 before) | 21 wrong readings still look confident. The 90% coverage requirement used in tuning is a design choice. The stability-test limit (25 points) is not tuned |
| Hindi and Hinglish | The whole Analysis Studio (141 strings), the uncertainty reasons, ScanGuard messages, read-aloud sentence and assistant | Home, Research and About pages, the tables inside the stability test and scan comparison, the technical details list and the PDF report are English only. The PDF's built-in font has no Devanagari letters. Translations were written by the developer tool and should be proof-read by a Hindi speaker |
| Read aloud | The app sends the right sentence and language (en-IN or hi-IN) to the speech engine, checked with a stand-in engine | No real audio was heard: the build environment has no sound. Needs the manual check in docs/MANUAL_TESTS.md |
| Voice input | The app correctly handles a recognised sentence, checked with a stand-in recogniser | The real recogniser could not run (no microphone). Needs the manual check. Works only online and only in Chrome or Edge |
| Browser coverage | 85 automated checks in Chromium 158; ten screen sizes from 320 x 640 to 1920 x 1080 checked for sideways scroll | Firefox and Safari could not be installed in the build environment, so neither was run. Fallbacks were added for older browsers (colour mixing, aspect ratio) but are unverified. Needs the manual check |
| Offline mode | Verified with the network disabled: reload, model load, analysis, stability test and PDF report | Verified on desktop Chromium only, not on a phone or as an installed app |
| Install app button | Code present | The browser never offered installation in the test environment |
| Nora's online answers (Groq) | The page and the serverless function were tested end to end with a stand-in for Groq: the request holds only the language and the chat text; the function forwards only that, with the key from the environment, to `openai/gpt-oss-20b` | No real call to Groq was made: the build environment has no key and cannot reach Groq. The real answers, their quality, their Hindi and Hinglish, and how well the model keeps to the safety rules are unverified. Needs manual test 6 on the live site |
| Fonts | Cached after the first visit | Loaded from Google Fonts, not self-hosted; never seen rendered in the build environment |
| Demonstration samples | Four public test-set scans | They were chosen because the model reads them confidently and they pass every ScanGuard check, so they are not typical of the test set |

### Added in v2.7: Nora

- A global "say hi to nora" button and chat panel replace the assistant section that was inside Analyze.
- `api/ask.js` was rewritten for `openai/gpt-oss-20b`: multi-turn chat, a language instruction per request, limits on length and rate, and a refusal of calls from other websites.
- The page no longer sends anything about a scan to the server. Before v2.7 the optional request included the reading label and scores; that field is gone, and the function ignores any field other than `lang` and `messages`.
- What does go to Groq when online answers are on: the messages typed or spoken in the chat, and Nora's earlier online replies as context. A visitor who types their own result into the chat is sending it; the panel says so.
- Session deletion also clears the chat. The only things kept in the browser are two preferences: the language and the online-answers switch.

### Fixed in the v2.6 audit

Full list in `docs/AUDIT.md`. In short: sideways scroll at 320 px; the hero animation redrawing every dot on every frame; unlimited session history; the model download competing with first paint; 73 unused CSS rules; three low-contrast text colours; a missing heading in the studio; a missing focus ring; no content security policy; external links without `noopener`.

### Verified in v2.4

- **Preprocessing now matches training.** The browser used its own image resize, which differs from the Pillow resize used in training. On the 40 least confident test scans, 10 got a different top class in the browser than in Python. The resize is now done in JavaScript the way Pillow does it: 119 of 120 compared scans agree with Python (39 of 40 least confident), largest pixel difference 2 levels.
- **The shipped engine reproduces the reported figures.** Running the deployed JavaScript engine and float16 weights over all 455 test images (with Python-prepared inputs) gives 409 correct (Python: 408), 448 correct on detection, sensitivity 398 of 402, specificity 50 of 53.
- **Privacy.** During a full session (upload, analysis, stability test, report, chat) the only non-GET requests were chat messages to `/api/ask`; no request went from the browser to a third party except the font host; no request body contained image data or any result field. (Re-checked in v2.7 with Nora.)
- **Session deletion.** After "clear the session" the uploaded image's URL is revoked, no image element points to it, and localStorage, sessionStorage, IndexedDB and the offline cache hold nothing about the scan (localStorage keeps only the language choice).
- **PDF.** Opens as a valid 2-page A4 PDF with both images and every required section, online and offline, with no signature, diagnosis or treatment wording.

### Pending

- Fine-tuning the full network on a GPU (the backbone is frozen). Not done: this release does not retrain the tumor model.
- Weight quantization. Not attempted: the model is already 5.7 MB and accuracy would need re-validation.
- A patient-level data split. Not possible with this dataset, which has no patient identifiers.
- Evaluation on images from other hospitals and scanners.
- Proof-reading of the Hindi and Hinglish text by a fluent speaker.
- Self-hosting the fonts.
- A real conversation with Nora on the live site, in all three languages (manual test 6).
- A check of the deployment files and content security policy on a real Vercel deployment.
- Inference speed on phones.

## Known limitations

- **Possible data leakage.** Images were split by file, not by patient, because the dataset has no patient IDs. Reported accuracy is likely optimistic.
- One public dataset of about 3,000 images; single 2D slices only.
- Scores are calibrated on validation data from the same dataset. They are not probabilities of medical correctness.
- Grad-CAM is a coarse 7 x 7 influence map, not a segmentation.
- The first visit downloads 5.6 MB before a scan can be analysed: about 8 s at 9 Mbit/s and about 34 s at 1.6 Mbit/s.
- Nora's online answers are written by a general language model. They can be wrong. The function instructs it not to diagnose or advise treatment, but that is an instruction, not a guarantee.
- Voice input uses the browser's speech service: Chrome and Edge only, online only, and the audio goes to the browser vendor.
- Voice commands are matched against a fixed list of phrasings. An unusual phrasing is treated as a question.
- In turn-by-turn voice you cannot talk over Nora; press "stop speaking". Her voice is the browser's built-in one and its quality, especially for Hindi, depends on the device.
- Free allowances at Groq and Google are theirs to change. When one runs out Nora falls back and says so; she cannot raise it.
- No clinical validation of any kind.

## Credits

- Dataset: Brain Tumor Classification (MRI), Bhuvaji et al. https://github.com/SartajBhuvaji/Brain-Tumor-Classification-DataSet
- MobileNetV2 ImageNet weights: ONNX Model Zoo.
- Non-MRI images used to train ScanGuard: ImageNet sample images, https://github.com/EliSchwartz/imagenet-sample-images, and chest X-ray and CT images from the covid-chestxray-dataset (Cohen et al.), https://github.com/ieee8023/covid-chestxray-dataset
