# Audit report, v2.6.0

Audit of NeuroScan AI v2.5 carried out on 6 Dec 2026. Every number below was measured in headless Chromium 158 on a 2-core Linux cloud machine, serving the project folder with a local static server. Nothing here was measured on Vercel, on a phone, or in Firefox or Safari. Raw results: `training/audit_results.json` and `training/browser_full_eval.json`.

The tumor model, its weights and the inference engine were not changed.

## What was found and fixed

| Area | Finding | Action |
|---|---|---|
| Buttons and links | All 31 buttons have handlers, no duplicate or missing ids, no broken internal links. External links lacked `rel="noopener"` | Added `rel="noopener noreferrer"` |
| Model inference | Works. All 455 test images were run through the real page (upload path, ScanGuard, worker, NeuroTrust) | No change needed |
| Predictions vs preprocessing | Page pipeline: 409 of 455 correct, the same as the shipped engine on Python-prepared inputs (409) and one more than the Python model (408). Detection 448, sensitivity 398 of 402, specificity 50 of 53: identical to the reported figures | No change needed. The v2.4 resize fix holds |
| Responsive layout | Sideways scroll at 320 px on all four screens (navigation, and fact lists plus the confusion-matrix caption on Research). 360 px to 1920 px were already clean | Fixed. Ten sizes now pass, 320 x 640 to 1920 x 1080, including a phone in landscape |
| Animations | The hero figure redrew about 4,000 dots on every frame, forever | The settled figure is drawn once and cached; only the dots near the scan line are redrawn, 15 times a second. With "reduce motion" set, nothing animates (0% main-thread use) |
| Dependencies | No JavaScript libraries or frameworks. One external dependency: Google Fonts | Kept. Self-hosting the fonts is still pending |
| Asset loading | The 5.6 MB model started downloading in competition with the first paint. 73 CSS rules were unused | Model load now waits for the browser to be idle (at most 1.5 s). Unused CSS removed (52.3 to 46.1 KB); before and after screenshots were pixel-identical |
| Memory | Session history kept an image URL and full result for every scan, without limit | History keeps the latest 8 entries and releases the image URL of older ones |
| Offline | Reload, model load, analysis, stability test and PDF all work with the network off | No change needed |
| PDF | Valid 2-page A4 file with both images and every section, online and offline | No change needed |
| Privacy | No image bytes leave the device. No content security policy existed, so nothing enforced that | Added a content security policy: scripts, workers and network requests only from the site itself; fonts only from Google Fonts; forms cannot submit anywhere. `vercel.json` adds `nosniff` and `no-referrer` headers |
| Accessibility | Amber text, a note in the privacy panel and one trust-strip label were below 4.5 : 1 contrast. The Analysis Studio had no level-1 heading. The assistant's text box had no visible focus ring | Fixed all three. The scripted check now finds no image without alt text, no unnamed button or link, no unlabelled input, no low-contrast text, and exactly one h1 per screen |
| Visual consistency | No differences found between screens in colour, type or spacing tokens | No change needed |
| Browser compatibility | Static review: no optional chaining, no `:has()`, no container queries, no `OffscreenCanvas`. `requestIdleCallback` (missing in Safari) has a timer fallback; `color-mix` and `aspect-ratio` have `@supports` fallbacks | Review only. Firefox and Safari were still not run |

## Measured performance

### Inference (one 224 x 224 image, Web Worker, plain JavaScript, no GPU)

| Measure | Result |
|---|---|
| Preprocessing (resize and normalise), median of 20 | 7 ms |
| Model, median of 20 warm runs | 630 ms (fastest 547, slowest 1,130) |
| First run after the model loads | 640 ms |
| All 455 test images through the page | median 578 ms, 90th percentile 674 ms, slowest 1,005 ms |

Three separate runs of the 20-image benchmark gave medians of 574, 618 and 630 ms, so read this as "about 0.6 s on this machine". A phone will be slower; that has not been measured.

### Loading

| Situation | First content on screen | Model ready | First real result on the homepage |
|---|---|---|---|
| Local server, first visit | 0.36 s | not timed separately | 1.6 s |
| Local server, repeat visit (from the offline cache, 0 KB transferred) | 0.32 s | not timed separately | 1.4 s |
| Whole connection limited to 9 Mbit/s with 165 ms delay per request, first visit | 0.5 s | 7.7 s | 8.3 s |
| Whole connection limited to 1.6 Mbit/s with 300 ms delay per request, first visit | 0.9 s | 33.9 s | 34.6 s |

The slow-connection rows used `training/throttle_server.py`, which limits every byte the server sends. The browser's own network throttling was not used for these rows because it does not slow down downloads made inside a Web Worker, which is where the model loads; with it the page wrongly appears to be ready in 3 to 6 s.

The model is 96% of the download: 5,598 KB of 5,961 KB, and it only shrinks to 5,209 KB with gzip. On a slow connection the page is readable in about a second but cannot analyse a scan for about half a minute. A smaller model would need quantization and a new accuracy check, which was out of scope for this audit.

### Memory and processor

| Measure | Result |
|---|---|
| Page JavaScript memory before any scan | 2.3 MB |
| After 8, 16 and 24 uploaded scans | 3.3, 3.3 and 3.4 MB |
| After "clear the session" | 3.3 MB |
| Main-thread use on the idle homepage | 12% (15% before the last frame-rate change) |
| Same, with "reduce motion" set | 0% |

Memory figures are for the page only. The worker holding the model was not measured; 2.87 million weights as 32-bit numbers come to about 11 MB by calculation. The 12% figure is on a machine with no graphics card, where the browser draws everything on the processor.

## NeuroTrust on the full test set, through the page

401 of 455 readings were shown as "prediction available" and 381 of those were correct (95.0%). 54 were shown as "uncertain". Of the 46 wrong readings, 26 were flagged uncertain and 20 still looked confident. ScanGuard refused none of the 455 and gave 4 blur warnings.

The Python evaluation in the README reports 404 confident, 47 wrong and 26 flagged. The small differences come from float16 weights and the JavaScript resize; neither set of figures is clinical evidence.

## Not covered by this audit

- Firefox, Safari and real phones: not available in the build environment.
- A real Vercel deployment: `vercel.json`, `.vercelignore` and the content security policy were checked locally only. After deploying, open the browser console once and confirm there are no "Content Security Policy" errors.
- Real audio output, real microphone input, the install prompt, and online AI answers: unchanged from before, see `MANUAL_TESTS.md`.
- Screen-reader testing. The accessibility checks were scripted (names, labels, headings, contrast, keyboard order), not done with a screen reader.
- Inference speed on phones and low-end laptops.
