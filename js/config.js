/* NeuroScan AI: every tunable number lives here, so it can be explained and changed in one place. */
(function (root) {
  const NS = root.NS = root.NS || {};
  NS.config = {
    appVersion: '2.7.0',
    modelVersion: 'NS-MNV2-1.0',
    modelDate: '2026-12-05',
    classes: ['Glioma', 'Meningioma', 'No tumor', 'Pituitary'],
    NO_TUMOR: 2,
    /* NeuroTrust. Tuned on the VALIDATION set only (training/tune_neurotrust.py), then measured once on the test set.
       The thresholds act on calibrated scores, not on the raw model output. */
    trust: {
      temperature: 3.725,     // temperature scaling, fitted on validation; 1 would mean "use raw scores"
      topMin: 0.70,           // calibrated score needed to name a class
      marginMin: 0.00,        // required lead over the next class. Tuning set this to 0: with calibrated scores it added nothing
      tumorHigh: 0.70,        // stage 1: combined tumor score at or above this = tumor-like features
      tumorLow: 0.30,         // stage 1: combined tumor score at or below this = no tumor-like features
      stabilityMaxShift: 0.25 // stability test: largest allowed change in any class score (design choice, not tuned)
    },
    /* ScanGuard thresholds, set from measurements on the training dataset (see docs/ARCHITECTURE.md). */
    guard: {
      maxFileMB: 25,
      minSideFail: 64, minSideWarn: 160,   // pixels on the shorter side
      blankStdFail: 5, lowContrastWarn: 15, // standard deviation of grey levels (0-255)
      blurFail: 15, blurWarn: 60,           // variance of the Laplacian on the 224 x 224 grey image
      domainFail: 0.30, domainWarn: 0.70    // "looks like a brain MRI from our dataset" score (ScanGuard classifier SG-2)
    },
    stability: { brightness: 1.08, rotateDeg: 5 },
    maxCompare: 5
  };
})(typeof self !== 'undefined' ? self : this);
