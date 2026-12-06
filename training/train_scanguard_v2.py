"""ScanGuard v2: test the brain MRI check on other MEDICAL images, then retrain it with them.
New negatives: chest X-ray and CT images from the public covid-chestxray-dataset (Cohen et al.), split by patient ID
so no patient appears in both the training and the held-out part."""
import sys, json, pickle, collections, numpy as np, onnxruntime as ort
from PIL import Image
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
MEAN = np.array([0.485, 0.456, 0.406], 'float32'); STD = np.array([0.229, 0.224, 0.225], 'float32')
def prep(p): return ((np.asarray(Image.open(p).convert('RGB').resize((224, 224), Image.BILINEAR), 'float32')/255 - MEAN)/STD).transpose(2, 0, 1)
root = sys.argv[1]; rows = [l.split('\t') for l in open(sys.argv[2]).read().split('\n') if l]
sess = ort.InferenceSession('backbone.onnx'); F = []
for i in range(0, len(rows), 32): F.append(sess.run(['472'], {'input': np.stack([prep(root + '/' + r[1]) for r in rows[i:i+32]])})[0])
Xm = np.concatenate(F); mod = np.array([r[0] for r in rows]); pat = np.array([r[2] for r in rows]); np.savez_compressed('guard_med.npz', X=Xm, mod=mod, pat=pat)
sig = lambda z: 1/(1+np.exp(-z))
old = np.load('guard_w.npy'); s_old = sig(Xm @ old[:-1] + old[-1]); res = {'v1_on_new_medical_images': {}}
for m in ('X-ray', 'CT'):
    k = mod == m; res['v1_on_new_medical_images'][m] = dict(n=int(k.sum()), rejected_below_0_30=int((s_old[k] < .3).sum()), warned_0_30_to_0_70=int(((s_old[k] >= .3) & (s_old[k] < .7)).sum()), wrongly_accepted=int((s_old[k] >= .7).sum()))
print(json.dumps(res, indent=1), flush=True)
# ---- retrain: MRI (train+val, with augmented copies) vs photos + synthetic + medical (train patients) ----
d = np.load('features.npz'); f = pickle.load(open('fitted.pkl', 'rb')); g = np.load('guard_neg.npz'); A = np.load('features_aug.npy')
trv = np.concatenate([f['tr'], f['va']]); te = f['te']
rng = np.random.default_rng(11); pats = np.array(sorted(set(pat))); rng.shuffle(pats); held = set(pats[:int(len(pats) * 0.35)]); mte = np.array([p in held for p in pat])
nph = len(g['photos']) // 2; pid = rng.permutation(nph); ptr, pte = pid[:int(nph*.7)], pid[int(nph*.7):]
ntr = np.concatenate([g['photos'][2*ptr], g['photos'][2*ptr+1], g['synth'][:280], Xm[~mte]]); nte_old = np.concatenate([g['photos'][2*pte], g['photos'][2*pte+1], g['synth'][280:]])
Xtr = np.concatenate([d['X'][trv], A[:, trv].reshape(-1, 1280), ntr]); ytr = np.r_[np.ones(len(Xtr) - len(ntr)), np.zeros(len(ntr))]
w = np.r_[np.ones(len(Xtr) - len(ntr)), np.ones(len(ntr) - (~mte).sum()), np.full((~mte).sum(), 4.0)]            # medical negatives are few, so they count more
sc = StandardScaler().fit(Xtr); clf = LogisticRegression(C=0.05, max_iter=5000, class_weight='balanced').fit(sc.transform(Xtr), ytr, sample_weight=w)
P = lambda X: clf.predict_proba(sc.transform(X))[:, 1]
pm, pn, pmed = P(d['X'][te]), P(nte_old), P(Xm[mte])
res['v2_held_out'] = dict(brain_mri_test=dict(n=int(len(pm)), accepted_0_70_or_more=int((pm >= .7).sum()), warned=int(((pm >= .3) & (pm < .7)).sum()), wrongly_rejected=int((pm < .3).sum())),
    photos_and_synthetic=dict(n=int(len(pn)), rejected=int((pn < .3).sum()), warned=int(((pn >= .3) & (pn < .7)).sum()), wrongly_accepted=int((pn >= .7).sum())),
    patients_held_out=int(len(held)), patients_trained=int(len(pats) - len(held)))
for m in ('X-ray', 'CT'):
    k = mod[mte] == m; s = pmed[k]; res['v2_held_out'][m] = dict(n=int(k.sum()), rejected=int((s < .3).sum()), warned=int(((s >= .3) & (s < .7)).sum()), wrongly_accepted=int((s >= .7).sum()))
print(json.dumps(res['v2_held_out'], indent=1)); json.dump(res, open('guard_metrics_v2.json', 'w'), indent=1)
wv = (clf.coef_[0] / sc.scale_).astype('float32'); b = float(clf.intercept_[0] - (sc.mean_ / sc.scale_) @ clf.coef_[0]); np.save('guard_w_v2.npy', np.r_[wv, np.float32(b)])
