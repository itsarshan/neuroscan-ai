"""NeuroTrust: calibrate scores and tune thresholds on the VALIDATION set only, then report once on the test set.
1. Temperature scaling: one number T, fitted on validation to minimise negative log-likelihood; calibrated p = softmax(logits / T).
   In the browser this is applied as p^(1/T), renormalised, which is the same thing.
2. Thresholds: grid search on validation for the (top score, gap) pair that leaves the fewest wrong readings among
   those shown as confident, while still giving a confident reading for at least 90% of scans."""
import numpy as np, pickle, json
d = np.load('features.npz'); f = pickle.load(open('fitted.pkl', 'rb')); m = f['cands']['mlp_512']; sc = f['sc']; y = d['y']
def logits(ix):
    h = np.maximum(sc.transform(d['X'][ix]) @ m.coefs_[0] + m.intercepts_[0], 0); return h @ m.coefs_[1] + m.intercepts_[1]
def soft(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)
def ece(P, yt, bins=10):
    conf, pred = P.max(1), P.argmax(1); e = 0
    for a in np.linspace(0, 1, bins + 1)[:-1]:
        k = (conf > a) & (conf <= a + 1 / bins)
        if k.any(): e += k.mean() * abs((pred[k] == yt[k]).mean() - conf[k].mean())
    return float(e)
va, te = f['va'], f['te']; Zv, Zt = logits(va), logits(te); yv, yt = y[va], y[te]
nll = lambda T: -np.log(soft(Zv / T)[np.arange(len(yv)), yv] + 1e-12).mean()
Ts = np.linspace(1, 12, 441); T = float(Ts[np.argmin([nll(t) for t in Ts])])
def sel(P, yt, top, gap):
    s = np.sort(P, 1); ok = (s[:, -1] >= top) & (s[:, -1] - s[:, -2] >= gap); pred = P.argmax(1); wrong = pred != yt
    return dict(confident=int(ok.sum()), coverage=float(ok.mean()), wrong_shown_confident=int((wrong & ok).sum()), wrong_flagged=int((wrong & ~ok).sum()), right_flagged=int((~wrong & ~ok).sum()),
                accuracy_confident=float((~wrong)[ok].mean()) if ok.any() else None, errors_total=int(wrong.sum()))
Pv, Pt = soft(Zv / T), soft(Zt / T)
best = None
for top in np.arange(0.50, 0.96, 0.05):
    for gap in np.arange(0.0, 0.61, 0.05):
        r = sel(Pv, yv, top, gap)
        if r['coverage'] < 0.90: continue
        key = (r['wrong_shown_confident'], -r['coverage'])
        if best is None or key < best[0]: best = (key, round(float(top), 2), round(float(gap), 2), r)
top, gap = best[1], best[2]
def stage1(P, yt, lo=0.3, hi=0.7):
    t = 1 - P[:, 2]; dec = (t >= hi) | (t <= lo); return dict(decided=int(dec.sum()), n=int(len(yt)), correct_when_decided=float((((t >= hi) == (yt != 2))[dec]).mean()))
out = dict(temperature=round(T, 3), tuned_on='validation (454 images)', top_min=top, margin_min=gap,
  validation=dict(ece_raw=ece(soft(Zv), yv), ece_calibrated=ece(Pv, yv), nll_raw=float(nll(1)), nll_calibrated=float(nll(T)), old_rule_raw_70_20=sel(soft(Zv), yv, .7, .2), new_rule=best[3]),
  test=dict(n=int(len(yt)), ece_raw=ece(soft(Zt), yt), ece_calibrated=ece(Pt, yt), accuracy_unchanged=float((Pt.argmax(1) == yt).mean()), old_rule_raw_70_20=sel(soft(Zt), yt, .7, .2), new_rule=sel(Pt, yt, top, gap), stage1_calibrated=stage1(Pt, yt), stage1_raw=stage1(soft(Zt), yt)))
print(json.dumps(out, indent=1)); json.dump(out, open('trust_metrics_v2.json', 'w'), indent=1)
