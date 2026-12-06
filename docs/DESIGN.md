# neuroscan. design system

An original identity in the spirit of an independent research lab: short lowercase statements, a lot of empty space, numbered sections, thin rules instead of boxes, and small working demonstrations in place of feature cards. All tokens are CSS variables at the top of `css/styles.css`.

## Brand

- Wordmark: `neuroscan` in Bricolage Grotesque Semibold, lowercase, tight tracking, closed by a small ringed dot in deep olive in place of the full stop. The ring is the brand's recurring device: it marks what the model attended to.
- Tagline: seeing beyond the scan.
- Voice: marketing headlines are lowercase and end with a full stop. Body text, technical labels and medical terms use normal sentence case.

## Colour

| Token | Value | Use |
|---|---|---|
| `--bg` | #F6F5F0 | Page background |
| `--bg-2` | #EDEDE6 | Alternate section background |
| `--text` | #181818 | Text, primary buttons |
| `--muted` | #686868 | Supporting text |
| `--sage` | #ADBC9F | Accent on dark, figure highlight |
| `--olive` | #465342 | Emphasis word, privacy section, hover |
| `--amber` | #B7791F | Uncertain results only |
| `--red` | #B94A48 | Stopped or failed inputs only |

Green is not used as a "healthy" signal anywhere. A confident reading is shown in ink, not green.

## Type

| Role | Face | Notes |
|---|---|---|
| Display | Bricolage Grotesque 600 | `.h-hero`, `.h-big`, `.h-mid`; very tight tracking, line height 0.82 to 0.98, sized by both viewport width and height |
| Emphasis | Fraunces italic 300 | One phrase per headline, in olive; also the large section numerals in sage |
| Reading | Geist 400 / 500 | Body text and controls |
| Notes | Geist Mono 400 | Captions, figure labels, demo notes |

## Recurring devices

- **Ring.** A thin olive circle: in the wordmark, before notes, and on fig. 01 around the region "the model looked at".
- **Crop marks.** Four corner ticks around every image, like a specimen plate.
- **Paper.** A faint grain and sparse registration crosses, drawn as inline SVG.
- **Figures.** Fig. 01 (stippled slice) and fig. 02 (dots that never leave the frame) are drawn in code on 2D canvases and labelled as illustrations.

## Layout

- 12-column grid (`.grid12`), 24 px column gap, page gutter `clamp(20px, 4vw, 56px)`, max width 1440 px.
- Asymmetric placement: headlines start at column 1, supporting text often sits in columns 9 to 12.
- Sections are separated by space alone. The homepage has no cards, no shadows and no rules; the privacy section is the single dark, rounded plate.
- The studio, research and about screens use the same tokens with a tighter, more structured layout.

## Motion

- Hero headline lines rise once on load, while the dots of fig. 01 gather from a scattered state into the slice. Then the ring appears and a slow scan line begins.
- Sections ease in the first time they scroll into view. Content is never left hidden: a timer reveals everything after 4 seconds, and reduced-motion users get no animation.
- Fig. 01 is a 2D canvas of about 5,000 dots with a slow scan line, capped at 30 frames per second and paused when off screen. No 3D or animation library.

## Homepage sections

A hero, B three essentials (each with a working demonstration), C experience (real model on public samples), D research in numbers, E privacy, F closing, G footer. Demonstrations are labelled: "live demo" and "live status" use real code and real state; "illustrative scores" marks the one demo whose input numbers are made up.

## The studio (Analyze)

Same tokens and devices as the homepage, with more structure and less motion.

- **Stepper.** `01 upload · 02 analyze · 03 understand` in mono, with the ring marking the current stage. One stage is on screen at a time.
- **Stage 1.** A headline, a crop-marked drop zone and four round sample thumbnails. Nothing else.
- **Stage 2.** The chosen image in crop marks on the left; on the right a one-line verdict ("ready when you are." or "no reading given." in red), the ScanGuard checks as a plain list, and the Analyze scan button. Progress shows real layer counts from the worker.
- **Stage 3.** Viewer in columns 1 to 7, results in columns 9 to 12. The result headline uses the display face; the tumor score is the one large number; class scores are thin horizontal bars with the 30% and 70% thresholds as dashed ticks.
- **State colour.** Prediction available is ink. Uncertain is amber. Refused is red. Green is never used.
- **Expandable sections.** Native `<details>` elements with large lowercase titles and a plus that rotates. Thin rules are used here, and only here, to separate them.

## Research and About

Both pages reuse the homepage's section pattern: a large sage numeral, a mono note, a headline with one italic phrase, and supporting text in the right-hand columns.

- **Figures, not cards.** Every chart is inline SVG or CSS built from the verified numbers: a unit chart (one dot per ten images), proportional split and outcome strips, thin bars with a stated scale, a bubble confusion matrix where circle area is the count, and a line-drawn architecture diagram.
- **Chart colour.** Ink for the main series, sage for the secondary one, olive for what was trained or chosen. Amber and red appear only in the NeuroTrust strip, with their usual meanings (uncertain, wrong).
- **Scales are stated.** Bars that do not start at zero say so beside the chart.
- **Fig. 06 is live.** The 7 x 7 Grad-CAM grid is computed in the browser by the real model when the page opens.
- **Limitations** are set as six staggered statements with the same weight as the results.
