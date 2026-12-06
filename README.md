# NeuroScan AI

**seeing beyond the scan.** A lightweight, privacy-first, explainable and uncertainty-aware brain MRI analysis research platform that runs on the user's device. Final-year engineering project.

> NeuroScan is an educational and research prototype. It is not a medical diagnostic device and must not replace professional medical evaluation.

## Run it on your computer

No install and no build step. You only need Python (or any static file server).

    cd neuroscan-ai
    python3 -m http.server 8000

Open http://localhost:8000. Opening `index.html` by double-click does not work, because browsers block the model and the worker on `file://`.

That server shows the whole site, with Nora answering from the device. To try Nora's online answers on your computer as well, use the small Node server that also runs the serverless function (Node 18 or newer, nothing to install):

    GROQ_API_KEY=your_key node training/dev_server.js

Never write the key into a file in this folder.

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

- `vercel.json` sets caching (the service worker is never cached, the model and samples for a day) and two security headers.
- `.vercelignore` keeps `training/`, `docs/` and `README.md` out of the live site. They stay in the repository.
- The content security policy is a `<meta>` tag near the top of `index.html`. If you add a script, font or API from another address, add that address there or the browser will block it.

These files were checked locally only, not on a real Vercel deployment. After the first deploy, open the site, press F12 and confirm the Console shows no red "Content Security Policy" lines, then run one sample scan.

### Nora's online answers (Groq)

1. In Vercel open the project, then Settings > Environment Variables. Add `GROQ_API_KEY` with your Groq key for the Production environment.
2. Redeploy (Deployments > the latest one > Redeploy). Environment variables only reach new deployments.
3. Check it: open `https://<your-site>/api/ask` in the browser. It should show `{"configured":true,"model":"openai/gpt-oss-20b"}`. If it shows `"configured":false`, the key is missing or the site was not redeployed.
4. Open the site, press "talk to nora" and type a question. The status line should read "online · answers by openai/gpt-oss-20b through Groq" and the answer should be labelled "online answer".

The key is read only in `api/ask.js` with `process.env.GROQ_API_KEY`. It is never in the page, the repository or a response. To use another Groq model, add a second variable `GROQ_MODEL`.

Without a key, offline, or when Groq does not answer, Nora uses her built-in knowledge base and says so in the status line.

When you change any file, raise the cache name in `js/precache.js` (now `neuroscan-v2.7.0`) so installed copies fetch the update.

## Folder structure

| Path | What it is |
|---|---|
| `index.html` | All four screens: Home, Analyze, Research, About |
| `css/styles.css` | The neuroscan. design system (see `docs/DESIGN.md`) and all screen styles |
| `js/home.js` | Homepage only: stippled hero figure, scroll reveals, ScanGuard and NeuroTrust demonstrations |
| `js/config.js` | Every threshold and version number in one place |
| `js/engine.js` | Hand-written MobileNetV2 inference + Grad-CAM (unchanged from v1) |
| `js/worker.js` | Web Worker: loads the model once, runs inference off the main thread |
| `js/scanguard.js` | Input validation: file, integrity, resolution, blank, blur, brain MRI check |
| `js/trust.js` | Dual-stage reading and NeuroTrust uncertainty logic |
| `js/assistant.js` | Nora's built-in knowledge base in English, Hindi and Hinglish (works offline) |
| `js/i18n.js` | Studio interface text in English, Hindi and Hinglish |
| `js/pdf-lite.js` | 90-line PDF writer for the research report |
| `js/app.js` | Page logic, in the order a scan moves through the app |
| `js/precache.js`, `sw.js`, `manifest.webmanifest` | Offline mode (PWA) |
| `model/` | `model.json` (layer list) and `model.bin` (2.87 M weights as 16-bit floats, 5.7 MB) |
| `samples/` | Four public test-set scans used for demonstrations |
| `api/ask.js` | Vercel serverless function: Nora's online answers through Groq (`openai/gpt-oss-20b`). Holds the only use of the API key |
| `training/` | Python training scripts, metrics files, unit tests, browser tests, test images, and `dev_server.js` for local development |
| `docs/` | `DESIGN.md`, `ARCHITECTURE.md`, `TESTING.md`, `MANUAL_TESTS.md`, `AUDIT.md` |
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

### Implemented and tested (104 automated browser checks and 25 server-function checks pass, see docs/TESTING.md)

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
| Nora, the assistant | "talk to nora" in the navigation (a floating button on phones) opens a chat panel on every screen. Quick questions and questions about the visitor's own result are answered on the device. Other typed or spoken questions go to Groq when online, with the conversation so far as context. English, Hindi and Hinglish. Microphone input, a Listen button under every answer, and spoken answers to spoken questions. A switch turns online answers off |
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

- A global "talk to nora" button and chat panel replace the assistant section that was inside Analyze.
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

- Team names on the About page. Four lines read "name to be added"; edit the list with id `team-list` in `index.html`.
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
- No clinical validation of any kind.

## Credits

- Dataset: Brain Tumor Classification (MRI), Bhuvaji et al. https://github.com/SartajBhuvaji/Brain-Tumor-Classification-DataSet
- MobileNetV2 ImageNet weights: ONNX Model Zoo.
- Non-MRI images used to train ScanGuard: ImageNet sample images, https://github.com/EliSchwartz/imagenet-sample-images, and chest X-ray and CT images from the covid-chestxray-dataset (Cohen et al.), https://github.com/ieee8023/covid-chestxray-dataset
