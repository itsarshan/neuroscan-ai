/* NeuroTrust + Dual-Stage Intelligence: turns four raw class scores into an honest research output.
   Pure function, no DOM, so it can be unit-tested (see training/test_logic.js).

   Stage 1: combined tumor score = glioma + meningioma + pituitary scores.
   Stage 2: name the tumor type only when the model is confident enough.
   Output state is one of: 'available' | 'uncertain' | 'unable'. */
(function (root) {
  const NS = root.NS = root.NS || {};
  function decide(probs, quality, cfg, stability) {
    const C = NS.config.classes, NT = NS.config.NO_TUMOR, t = cfg || NS.config.trust;
    const order = probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]);
    const top = order[0][1], topScore = order[0][0], margin = order[0][0] - order[1][0];
    const tumorScore = Math.min(1, Math.max(0, 1 - probs[NT]));
    const out = { state: 'available', top, topScore, margin, tumorScore, reasons: [], codes: [], stage1: {}, stage2: {} };   // reasons: English sentences; codes: the same facts as data, for translation

    if (quality && quality.overall === 'fail') {
      out.state = 'unable'; out.headline = 'Unable to analyze'; out.stage1 = { status: 'na' }; out.stage2 = { status: 'na' };
      out.detail = 'ScanGuard stopped this image before a reading was shown.';
      out.reasons = quality.checks.filter(c => c.status === 'fail').map(c => c.label + ': ' + c.detail);
      out.codes = quality.checks.filter(c => c.status === 'fail').map(c => ({ k: 'failed', check: c }));
      return out;
    }
    // ---- Stage 1: is there a tumor-like pattern at all? ----
    if (tumorScore >= t.tumorHigh) out.stage1 = { status: 'positive', text: 'Tumor-like features detected by the model' };
    else if (tumorScore <= t.tumorLow) out.stage1 = { status: 'negative', text: 'No tumor-like features detected by the model' };
    else { out.stage1 = { status: 'uncertain', text: 'The model cannot separate tumor from no tumor on this image' }; out.codes.push({ k: 'band', score: pct(tumorScore), lo: pct(t.tumorLow), hi: pct(t.tumorHigh) }); out.reasons.push('Combined tumor score ' + pct(tumorScore) + ' sits between the decision thresholds (' + pct(t.tumorLow) + ' and ' + pct(t.tumorHigh) + ')'); }

    // ---- Stage 2: which type, only if stage 1 is positive ----
    if (out.stage1.status === 'positive') {
      const confident = top !== NT && topScore >= t.topMin && margin >= t.marginMin;
      if (confident) out.stage2 = { status: 'typed', cls: top, text: 'Most similar to ' + C[top].toLowerCase() + ' scans in the training data' };
      else {
        out.stage2 = { status: 'ambiguous', cls: top, text: 'Tumor-like features detected by the model. Exact classification is uncertain.' };
        if (topScore < t.topMin) out.codes.push({ k: 'top', score: pct(topScore), min: pct(t.topMin) }); if (margin < t.marginMin) out.codes.push({ k: 'gap', gap: pct(margin), min: pct(t.marginMin) });
        if (topScore < t.topMin) out.reasons.push('Highest class score ' + pct(topScore) + ' is below the ' + pct(t.topMin) + ' threshold');
        if (margin < t.marginMin) out.reasons.push('The two leading classes are only ' + pct(margin) + ' apart (needs ' + pct(t.marginMin) + ')');
      }
    } else out.stage2 = { status: 'na', text: out.stage1.status === 'negative' ? 'Not applicable: no tumor-like features' : 'Not attempted: stage 1 is uncertain' };

    // ---- other evidence that lowers trust ----
    if (quality && quality.overall === 'warn') quality.checks.filter(c => c.status === 'warn').forEach(c => out.codes.push({ k: 'quality', check: c }));
    if (quality && quality.overall === 'warn') quality.checks.filter(c => c.status === 'warn').forEach(c => out.reasons.push('Input quality: ' + c.label.toLowerCase() + ' (' + c.detail + ')'));
    if (stability && stability.done && !stability.consistent) out.codes.push({ k: 'stability' });
    if (stability && stability.done && !stability.consistent) out.reasons.push('Stability test: the reading changed when the image was slightly altered');

    if (out.stage1.status === 'uncertain' || out.stage2.status === 'ambiguous' || out.reasons.length) out.state = 'uncertain';
    if (out.state === 'available') {
      out.headline = out.stage1.status === 'negative' ? 'No tumor pattern' : C[top];
      out.detail = out.stage1.status === 'negative' ? out.stage1.text + '.' : out.stage2.text + '.';
    } else {
      out.headline = out.stage2.status === 'ambiguous' ? 'Type uncertain' : (out.stage1.status === 'uncertain' ? 'Uncertain' : (out.stage1.status === 'negative' ? 'No tumor pattern, low trust' : C[top] + ', low trust'));
      out.detail = out.stage2.status === 'ambiguous' ? out.stage2.text : out.stage1.text + '.';
    }
    return out;
  }
  function pct(v) { return (v * 100).toFixed(1) + '%'; }

  /* Temperature scaling. The model's raw scores are overconfident, so each score is raised to the power 1/T and the
     four are renormalised (identical to softmax(logits / T)). T was fitted on the validation set only. T = 1 changes nothing. */
  function calibrate(probs, T) {
    T = T || NS.config.trust.temperature || 1; if (T === 1) return probs.slice();
    const q = probs.map(p => Math.pow(Math.max(p, 1e-12), 1 / T)), s = q.reduce((a, b) => a + b, 0); return q.map(v => v / s);
  }

  /* Stability test verdict: same top class on every variant AND no class score moved more than the limit. */
  function stabilityVerdict(runs, cfg) {
    const lim = (cfg || NS.config.trust).stabilityMaxShift, base = runs[0].probs, topOf = p => p.indexOf(Math.max(...p));
    const tops = runs.map(r => topOf(r.probs)); let maxShift = 0;
    runs.slice(1).forEach(r => r.probs.forEach((p, i) => { maxShift = Math.max(maxShift, Math.abs(p - base[i])); }));
    const agree = tops.every(x => x === tops[0]);
    return { done: true, tops, agree, maxShift, consistent: agree && maxShift <= lim };
  }
  NS.trust = { decide, stabilityVerdict, calibrate, pct };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS;
})(typeof self !== 'undefined' ? self : globalThis);
