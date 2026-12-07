# Development progress: v3.0 "pages and voice"

Branch intended for this work: `feature/nora-voice-agent`. Nothing here was merged to `main` or deployed.

## Completed

| Phase | What | Checked by |
|---|---|---|
| 1 | Baseline: v2.7.0 in the repository matched the local source file by file; its 104 browser checks and 25 function checks passed | diff, test runs |
| 2 | Six pages with their own addresses (/, /analyze, /research, /technology, /about, /privacy) in one HTML file, History API routing, old `/#analyze` links translated, Vercel rewrites, service worker routing | `voice_tests.py` section 1, `run_browser_tests.py` |
| 2 | New navigation (home, analyze, research, technology, about, talk to nora), mobile menu, footer with privacy, GitHub and credits | section 1 and 7 |
| 2 | Home shortened to eight sections; ScanGuard, NeuroTrust and NeuroEdge demonstrations moved to Technology; Research split into 12 sections; About extended to 8; Privacy page written; Analyze labelled in five steps | section 1, screenshots |
| 3 | Command router `js/commands.js`: English, Hindi, Hinglish; 17 allowlisted actions in `js/app.js`; confirmation before reset and clear | `test_commands.js` (144), section 2 |
| 4 | Voice mode `js/voice.js`: orb, nine states, continuous turn-by-turn conversation, mute, stop speaking, end, dock while the site is operated, idle and maximum-length disconnection | section 4 |
| 4 | Whisper fallback: `api/transcribe.js`, recording with silence detection, nothing uploaded when nobody spoke | `test_api.js`, section 5 (Chromium's fake microphone) |
| 5 | Gemini Live: `api/voice-token.js` (single-use token, instructions and tools locked on the server), `js/voice-live.js`, `js/pcm-worklet.js`, allowlisted function calling, one reconnection with the resumption handle | `test_api.js`, section 6 (simulated) |
| 6 | Three-layer fallback with a question before switching speech service; quota (HTTP 429) handling for chat, Whisper and Live | sections 3, 5, 6 |
| 6 | Usage and service status panel in Nora: active provider, per-service counts (estimates), provider-reported quota from Groq's headers, warnings at 80% and 95%, dashboard links | section 3 |
| 7 | Tests: 108 + 89 browser checks, 50 function checks, 144 command sentences, 232 strings in three languages, accessibility and ten screen sizes | see `docs/TESTING.md` |
| 9 | Documentation: README, ARCHITECTURE, TESTING, MANUAL_TESTS, VOICE_COMMANDS, DEMO_SCRIPT, `.env.example` | |

## Current task

None. Waiting for review.

## Pending (needs a person, a key or a device)

- A real conversation in voice mode with a real microphone and loudspeaker (manual test 9).
- Whisper against the real Groq service (manual test 10).
- Gemini Live against the real service, including whether the model name, the token request and the message formats are accepted (manual test 11).
- Page addresses and the three functions on a real Vercel deployment (manual test 12).
- Firefox, Safari, real phones.
- Proof-reading of the Hindi and Hinglish text, including Nora's spoken answers.
- Team names on the About page.

## Technical decisions

- **One HTML file, six addresses.** Reloading between pages would drop the loaded model, the open scan and a running conversation. So every address serves the same file and a 40-line router shows the right page. No framework.
- **Commands are matched by patterns, not by a model.** Free, instant, offline, and impossible to talk into something off the list. The cost is that an unusual phrasing is not understood; Nora then answers as if it were a question.
- **Questions are detected before commands** so "what is the research about?" is answered, not navigated.
- **The scan result never goes to a provider.** "Explain this result" is answered from the device in every mode. In Gemini Live the function result tells the model only that the site explained it.
- **Voice turns, not open microphone, by default.** The microphone is off while Nora speaks. That removes echo without needing echo cancellation, at the cost of not being able to talk over her (press "stop speaking" instead). Gemini Live allows talking over her.
- **The orb moves only with real signals.** Microphone level while listening; output level in Live; the speech engine's word-boundary events while the browser voice speaks, because a page cannot measure that audio. On Android the browser recogniser cannot share the microphone, so its own speech events are used there.
- **Gemini configuration is locked inside the token** on the server. The browser sends only the model name.
- **Usage numbers are split** into "this browser today (estimate)" and "reported by the provider". Gemini Live sends no quota figures over the WebSocket, so only the estimate is shown for it.
- **Dashboard links** point to the providers' consoles' front pages. Deeper links were not verified, so they were not used.
- **Free-tier care:** history cut to 8 messages, answers capped at 700 tokens, low reasoning effort, no request for silence, no audio while muted, idle and maximum session limits, service checks cached for a minute.

## Bugs found and fixed during this work

- The assistant panel ended up inside `<main>` after the page rebuild and became unclickable when the page behind it was made inert.
- The voice loop stopped after the first answer (a token counter was advanced twice).
- "is scan ko analyze karo" was mistaken for an English question because it starts with "is".
- Devanagari question words were not detected (`\b` does not work after non-Latin letters).
- Escape did not close voice mode when focus was outside it; the speech-service check was stale after going offline.
- A regular-expression feature unsupported in older Safari was removed from the voice module.
- Navigating with a full address in the tests reloaded the page and lost the session; the session-deletion check needed two new preference keys.

## Test results

See `docs/TESTING.md`. Everything automated passes. No test in this project talks to the real Groq, Google or browser speech services.

## Remaining blockers

- No Groq or Gemini key and no route to those services from the build environment.
- No audio hardware in the build environment.
- Push access to the GitHub repository was refused from this session. See the README for the three commands that create the branch.

## v3.1 (7 Dec 2026): Gemini Live finalised as far as possible without the real service

- **Model verified in Google's documentation:** `gemini-3.8-live` is the model in the Live API WebSocket guide and the capabilities guide, and the pricing page lists it with a free tier. `gemini-4-live` was released on 2 Dec 2026 and is listed as the latest Live model; its free tier was not confirmed, so it is a fallback, not the default. `GEMINI_LIVE_MODEL` does not need to be set.
- **Token request verified against the documentation:** `POST https://generativelanguage.googleapis.com/v1beta/auth_tokens`, key in `x-goog-api-key`, body with `uses`, `expireTime`, `newSessionExpireTime` and `liveConnectConstraints { model, config }`. The documentation shows only `sessionResumption` and `responseModalities` inside `config`. Whether instructions and tools may be locked there is not documented.
- **Decision:** because of that gap, the server offers five plans (lock everything; lock the documented fields; lock nothing; then two more models) and the browser moves down the list when Google refuses a connection before setup. The key stays on the server under every plan.
- **Added:** a connection test in the status panel (no microphone), service set-up lines, Gemini's reported token count, Google's own refusal reason shown to the visitor before the fallback is offered.
- **Found while checking:** the repository on GitHub has only `main` at v2.7.0. The v3 code was never pushed, so `GEMINI_API_KEY` in Vercel is not used by anything yet, and `/api/voice-token` on the live site returns "not found".
- **Still blocked:** no key and no route to Google from the build environment, so a real connection has not been made. Manual test 11 is the acceptance test.
- **Tests:** 108 + 97 browser checks, 58 function checks, 144 command sentences, 241 strings in three languages. All pass.

## v3.2 (7 Dec 2026): team section

- Added the team section to About and a compact preview to Home, built from one configuration file, `js/team.js`.
- Two briefs arrived for this section. The second replaced the first: heading "The minds behind NeuroScan.", new roles and descriptions, and portraits in full colour instead of black and white. The first version (black and white, "behind the machine") was built and tested, then changed.
- Photographs: cropped to 5:6 with the hair line near 8% and the chin near 58% of the height, saved as 800 x 960 WebP. No colour, exposure or face edits. One photograph was cropped close above the hair, so its plain backdrop was extended upward by 96 pixels before cropping.
- Not done: giving all four the same light backdrop. One photograph has a dark grey backdrop and one a light grey one. Replacing a backdrop means cutting around hair, which risks visible edges, so the originals were kept. Retaking those two against a white wall would make the row uniform.
- Nora: new allowlisted action `showTeam` (17 site actions, 17 Gemini functions). The team facts are also in the instructions of both assistants, with a rule to add nothing.
- Tests: 108 + 111 browser checks, 59 function checks, 165 command sentences. All pass.
- Bug found by a test that failed once in several runs, and fixed: pressing "no, cancel" in the third of a second after Nora finished speaking could start two listeners at once. The delayed restart now checks that nothing else has taken over.

## v3.3 (7 Dec 2026): header, logo and the team page

- Header rebuilt as a floating capsule (logo and five links) with a separate black "say hi to nora" pill. The floating phone button was removed because Nora now stays in the header at every width.
- New wordmark neuroscan.ai and an original seven-point mark (inline SVG, 0.9 KB). Favicon and the 192 and 512 px app icons were redrawn from the same points. The domain was not touched.
- Team section moved to `/team`: route added to the router, `vercel.json`, the service worker, the development server, the page list in `api/ask.js` and the Gemini function list. About keeps a pointer.
- Only one of the two screenshots mentioned in the brief arrived (the navigation mock-up). The team layout was refined from the existing section: about a third less space between heading and portraits, a smaller stagger, smaller supporting type, grid marks off on that page.
- Tests: 109 + 116 browser checks, 59 function checks, 168 command sentences, accessibility script on 11 screens. All pass.

## v3.3.1 (7 Dec 2026): logo mark

- The mark beside the wordmark was replaced with an original rosette of six interlaced ellipses. A request to use another company's emblem was declined; the new mark is our own drawing. Only the mark, the favicon and the two app icons changed.

## v3.3.2 (7 Dec 2026): one team member updated

- Name corrected to Abhayanshu Kumar and his portrait replaced with a new photograph, in `js/team.js` only. The old image file was deleted from `team/`. Role and description unchanged. No other member, page or feature was touched.

## v3.4.0 (7 Dec 2026): installable app (PWA)

- `manifest.webmanifest` renamed to `manifest.json` and updated: name "NeuroScan AI", short name "NeuroScan", description "Privacy-first, explainable brain MRI analysis powered by AI.", standalone, start `/`, scope `/`, any orientation, ivory colours, two shortcuts (analyze, team).
- Icons redrawn from the rosette geometry: 192, 512, maskable 192 and 512 (emblem within the central safe zone), apple touch icon 180, `favicon.ico`. Head links added, plus the iOS home-screen tags.
- Service worker improved, not replaced: new icons and manifest in the offline list, files fetched fresh on each new version, only plain same-origin files saved at run time, `/api/` still never saved.
- Install: footer "Install NeuroScan" button with a download icon, shown only after the browser's `beforeinstallprompt`; hidden once installed or inside the app window; otherwise a link with manual steps per browser. The older "install the app" link on the Technology page uses the same code.
- Updates: the app checks for a new deployment when it comes back into view and shows "refresh now" instead of reloading by itself.
- `vercel.json`: `manifest.json` served as `application/manifest+json`; `sw.js`, `js/precache.js` and the manifest never served stale. Rewrites and `api/` untouched.
- Nothing else changed: model, engine, ScanGuard, NeuroTrust, worker, Nora, voice, team, layout are as in v3.3.2.
- Tests: new `training/test_pwa_files.js` (13) and `training/pwa_tests.py` (29, including Chrome's own installability check: no errors). Existing suites unchanged and passing.
- NOT verified: the real install prompt, the installed window, launcher icons, Android, iOS, and updates on a real Vercel deployment. Steps are in `docs/MANUAL_TESTS.md`, test 5.

## v3.4.1 (7 Dec 2026): how Nora opens her answers

- First report from the live site: voice mode works in Brave through Whisper at Groq, and Nora's online answers work.
- Nora opened a general question ("what are the chances of a brain tumor?") with "I'm not a medical professional". Her instructions in `api/ask.js` and `api/voice-token.js` now tell her to answer general questions directly, and to say she cannot assess an individual only when someone asks about their own health, risk or scan. The rules against diagnosis, prognosis and treatment advice are unchanged, and the notice under every answer stays.
- She is also told to give a number only when confident and to call it approximate. This is an instruction to a language model, not a guarantee: her figures should still be checked before being quoted.
- Not verified: the changed wording against the real Groq model. Ask the same question again after deploying.
