# NeuroScan AI architecture

## One scan, start to finish

1. **Choose an image** (`app.js`, `openBlob`). The file never leaves the browser.
2. **ScanGuard file checks** (`scanguard.js`, `checkFile`). Reads the first bytes to confirm a real JPEG or PNG signature, looks for the end-of-file marker, checks size.
3. **Decode and prepare** (`decode`, `prepare`, `resizeLikeTraining`). The image is stretched to 224 x 224 with a hand-written copy of Pillow's bilinear resize (the one used in training), scaled to 0-1 and normalised with the ImageNet mean and standard deviation. The browser's own resize is not used because it changed the reading on borderline scans.
4. **ScanGuard quality checks** (`assessQuality`). Resolution, grey-level spread (blank or low contrast) and variance of the Laplacian (blur), all measured on the 224 x 224 image with the Canvas API. Any failed check stops here: no reading is shown.
5. **Inference** (`worker.js` + `engine.js`). The 150,528 input values are transferred to a Web Worker. The engine runs 52 convolution layers of MobileNetV2, averages the last 7 x 7 x 1,280 feature map into 1,280 features, then applies the trained head (1,280 to 512 to 4, softmax).
6. **ScanGuard brain MRI check** (`worker.js`, `domainScore`). A logistic regression on the same 1,280 features answers "does this resemble the brain MRI images in our dataset?". Below 30% the analysis is refused; 30 to 70% is a warning.
7. **Grad-CAM** (`engine.js`, `gradcam`). For the top class, the gradient of its score with respect to each of the 1,280 feature channels is computed through the head, and the feature maps are summed with those weights. Output: a real 7 x 7 map scaled 0 to 1.
8. **Dual-stage reading and NeuroTrust** (`trust.js`, `decide`). See below.
9. **Display** (`app.js`). Results panel, viewer, optional stability test, PDF report.

## Dual-Stage Intelligence

Both stages reuse the four class scores of the one model.

- **Stage 1.** Tumor score = glioma + meningioma + pituitary scores. At or above 70%: tumor-like features detected. At or below 30%: no tumor-like features. In between: uncertain.
- **Stage 2.** Only when stage 1 is positive. The type is named if the top calibrated class score is at least 70%. (A required lead over the next class is still in the code, but tuning on validation data set it to 0.) Otherwise: "Tumor-like features detected by the model. Exact classification is uncertain."

## NeuroTrust output states

| State | When |
|---|---|
| Prediction available | Both stages confident, all ScanGuard checks pass, stability test (if run) consistent |
| Uncertain prediction | Stage 1 uncertain, stage 2 ambiguous, a ScanGuard warning, or an inconsistent stability test |
| Unable to analyze | Any ScanGuard check failed. Class scores and heatmap are hidden |

Scores shown are calibrated: each raw score is raised to the power 1/T (T = 3.725, fitted on validation data) and the four are renormalised, which equals softmax(logits / T). The raw top score is kept and shown under "explain this prediction" and in the PDF. Calibrated scores describe this dataset; they are not probabilities of medical correctness.

## Where the thresholds came from

All thresholds are in `js/config.js`.

| Threshold | Value | Basis |
|---|---|---|
| Blur fail / warn | 15 / 60 | Laplacian variance over 600 dataset images: minimum 39, 1st percentile 81, median 342 |
| Blank fail, low-contrast warn | 5 / 15 | Grey-level standard deviation over the same images: minimum 20.5 |
| Resolution fail / warn | 64 / 160 px | Smallest dataset image side: 174 px |
| Brain MRI check fail / warn | 0.30 / 0.70 | SG-2, held out: every brain MRI accepted, every photo, synthetic image, chest X-ray and chest CT rejected |
| NeuroTrust temperature | 3.725 | Minimises negative log-likelihood on the 454 validation images |
| NeuroTrust score / gap | 0.70 / 0.00 | Grid search on validation: fewest wrong readings shown as confident while at least 90% of scans get a confident reading |
| Stage 1 tumor band | 0.30 to 0.70 | Not tuned. On the test set 450 of 455 scans fall outside it, 98.9% of those correctly |
| Stability score change | 0.25 | Design choice, not tuned |

## Offline mode

`sw.js` precaches the files listed in `js/precache.js` (app, model, samples) under a versioned cache name and serves them cache-first. Old caches are deleted on activation. The page shows online/offline status and reports "Offline ready" once every listed file is in the cache. `/api/ask` is never cached.

## Privacy

| Data | Where it goes |
|---|---|
| MRI image, results, heatmap, report | Stay in the browser tab's memory. Never uploaded, never written to storage |
| Theme preference | `localStorage` on the device |
| App files and model | Cache API on the device |
| Chat messages typed or spoken to Nora, and her earlier online replies | Sent to `/api/ask`, and from there to Groq, only when online answers are switched on, the device is online and a Groq key is configured. Questions about the visitor's own result and the quick questions are answered on the device and are not sent. No image and no result field is ever sent |
| Spoken question | Handled by the browser's speech service when the Mic is used |
| Font request | Google Fonts on first visit |

## Why these choices

- **No framework.** The whole product is static files a student can read top to bottom.
- **Own inference engine.** No ML runtime to download; the forward pass and Grad-CAM are plain loops that can be explained in a viva.
- **Own PDF writer.** A general PDF library would be several times larger than the rest of the app and would need to be bundled for offline use.
- **Web Worker.** Inference takes about 0.6 to 0.9 s; in a worker the interface stays responsive and progress can be shown.

## Interface languages

`js/i18n.js` holds 141 studio strings as `[English, Hindi, Hinglish]`. Static elements carry a `data-i18n` attribute; dynamic text calls `T('key', values)`. ScanGuard checks and NeuroTrust reasons carry their numbers as data (`check.v`, `decision.codes`) so the same fact can be written in any of the three languages, while their English sentences stay on the object for the PDF. The choice is kept in `localStorage` under `ns-lang`.

## Pages and routing (v3.0)

One `index.html` holds six `<section class="view">` elements. `show()` in `js/app.js` un-hides one of them; `go()` changes the address with the History API. Nothing is reloaded, so the worker holding the model, the open scan, the chat and a voice session all survive navigation.

| Piece | Job |
|---|---|
| `vercel.json` rewrites | `/analyze`, `/research`, `/technology`, `/about`, `/privacy` all return `index.html`, so direct links and refresh work |
| `sw.js` | answers navigations to those addresses from the saved `index.html`, also offline |
| `route()` | reads the address on load and on back/forward; translates old `/#analyze` links |
| `<meta name="ns-router">` | `path` on a real host. Set to `hash` where rewrites are impossible (the chat preview), which gives `#analyze` addresses instead |

## Nora: where a sentence goes (v3.0)

```
typed or spoken sentence
        |
  js/commands.js  (on the device, fixed patterns, three languages)
        |
   +----+-------------------------+-----------------------------+
   | a site command               | about the visitor's result  | any other question
   v                              v                             v
 ACTIONS in js/app.js       js/assistant.js               api/ask.js -> Groq (text only)
 (17 names, checked args)   (built on the device)         falls back to js/assistant.js
```

`ACTIONS` is the only way Nora can touch the site. Each action checks the state first (is a scan selected, is it analyzed, is the model loaded) and returns `ok` only after the change has happened. `resetAnalysis` and `clearHistory` set a pending confirmation and do nothing until a yes arrives.

## Voice: three layers (v3.0)

| Layer | Speech to text | Thinking | Speech out | When |
|---|---|---|---|---|
| 1 real-time | Gemini Live | Gemini Live, with `ACTIONS` as function calls | Gemini Live audio | `GEMINI_API_KEY` set, visitor online. Experimental |
| 2 turn by turn | Browser recogniser, or Whisper at Groq | `js/commands.js`, then Groq GPT-OSS 20B | Browser voice | Default |
| 3 local | none (typed) | `js/commands.js`, then built-in notes | Browser voice on request | Offline, or every quota used up |

Moving down a layer is never silent: voice mode stops, says why, names the next speech service and waits for "yes". Chat answers fall back to the built-in notes automatically, and the status line says so.

Limits that keep usage small: chat history of 8 messages, answers capped at 700 tokens, 20 chat requests and 15 voice clips a minute per address, clips up to about 1 MB, no upload when nobody spoke, no audio streamed while muted, voice sessions ended after 75 s of quiet (60 s in Live) or 15 minutes (10 in Live).

## What each outside service receives (v3.0)

| Service | Receives | Never receives |
|---|---|---|
| Groq, chat | typed or transcribed messages, Nora's earlier online replies, language, page name | image, heatmap, result, scores |
| Groq, Whisper | a short audio clip of one utterance, language | anything else |
| Browser speech service | the visitor's voice while listening (sent by the browser itself) | page content |
| Gemini Live | microphone audio while unmuted; `{ok, message}` results of site actions | image, heatmap, result. "Explain this result" returns only "explained on the device" |
| Google Fonts | one request for typefaces | anything about the session |

API keys exist only in the three functions in `api/`. The browser gets a Gemini token that works once, must be used within a minute and dies after ten.
