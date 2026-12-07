# Demonstration script (about 5 minutes)

For the final-year presentation. Use Chrome on a laptop with a working microphone and internet. Open the site once beforehand so the model is cached. Have a second tab ready in case the microphone is refused.

**Before you start:** open `https://<your-site>/api/ask` and check it says `"configured":true`. If it does not, Nora still works from her built-in notes; say so instead of hiding it.

| Time | Do | Say |
|---|---|---|
| 0:00 | Home page | "NeuroScan reads one brain MRI image with a 5.7 MB model that runs inside the browser. Nothing is uploaded. It is a research prototype, not a diagnostic device." |
| 0:30 | Click **analyze**, choose Sample A | "ScanGuard checks the file first. The reading is in two stages: is there a tumor-like pattern, and which type. The heatmap shows which regions influenced the model. It is not a tumor outline." |
| 1:15 | Point at the score and the 30% and 70% marks | "Scores are calibrated on validation data. When the model is unsure, NeuroTrust says 'uncertain' instead of guessing." |
| 1:35 | Upload a normal photo | "A photo is refused before the model runs. No reading is shown." |
| 1:55 | Click **say hi to nora** > **voice mode** > **start talking** | "This is Nora. The notice tells the visitor where their voice goes before the microphone is used." |
| 2:10 | Say: "Nora, research page kholo" | (page opens) "She understood Hinglish and opened the page. That command was recognised on this device. No AI model was called." |
| 2:30 | Say: "Show me a sample MRI", then "Select sample B" | "She is using the same buttons a visitor would. She confirms only after the analysis finished." |
| 2:55 | Say: "Heatmap hatao", then "Heatmap dikhao", then "Zoom in" | |
| 3:15 | Say: "Explain this result" | "This explanation is built on the device. The result is never sent to an AI company." |
| 3:35 | Say: "What is a meningioma?" | "This is a real question, so it goes as text to a language model at Groq. The answer is labelled 'online answer'." |
| 3:55 | Say: "Download the report" | "The PDF is made in the browser." |
| 4:10 | Say: "Start a new scan", then "No" | "Anything destructive needs a yes." |
| 4:25 | Press **end**. Open Nora's chat > **service status and usage** | "This shows which service is active and how much of the free allowance the provider reports. Counts marked 'estimate' are for this browser only." |
| 4:45 | Turn Wi-Fi off, analyze Sample C | "With no internet the analysis still works. Only the optional assistant services need a connection." |

**If asked "did you train the model?"** "The backbone is a pretrained MobileNetV2, used frozen. We trained the classifier on top of it with about 3,000 public MRI images."

**If asked about accuracy:** "98.5% for tumor versus no tumor and 89.7% for the exact class, on 455 test images from the same public dataset. The dataset has no patient identifiers, so those figures are probably optimistic, and nothing here is clinically validated."

**If voice fails in the room:** type the same sentences into the chat. Every command works typed.

**Do not claim:** that real-time Gemini voice was tested (it was not), that the Hindi was proof-read by a native speaker, or that it works in Safari or Firefox (not tested).
