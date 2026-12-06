"""ScanGuard domain check: a tiny logistic-regression classifier on the SAME 1,280 backbone features,
answering "does this look like a brain MRI from our dataset, or something else?".
Negatives: 1,000 everyday photos (ImageNet sample images) + 400 synthetic images (blank, noise, gradients, text, charts).
It costs nothing extra at run time because the features are already computed for the tumor model."""
import os, sys, json, pickle, numpy as np, onnxruntime as ort
from PIL import Image, ImageDraw, ImageFilter
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(7)
MEAN = np.array([0.485, 0.456, 0.406], 'float32'); STD = np.array([0.229, 0.224, 0.225], 'float32')
def prep(im): return ((np.asarray(im.convert('RGB').resize((224, 224), Image.BILINEAR), 'float32')/255 - MEAN)/STD).transpose(2, 0, 1)
def synth(i):
    k = i % 8; W = H = int(rng.integers(160, 640))
    if k == 0: a = np.full((H, W, 3), rng.integers(0, 256), 'uint8')
    elif k == 1: a = rng.integers(0, 256, (H, W, 3)).astype('uint8')
    elif k == 2: a = np.repeat(rng.integers(0, 256, (H, W, 1)), 3, 2).astype('uint8')
    elif k == 3: g = np.linspace(0, 255, W)[None, :, None]; a = np.repeat(np.repeat(g, H, 0), 3, 2).astype('uint8')
    else:
        im = Image.new('RGB', (W, H), tuple(int(x) for x in rng.integers(0, 256, 3)) if k % 2 else (255, 255, 255)); d = ImageDraw.Draw(im)
        if k in (4, 5):
            for y in range(10, H-10, 16): d.text((10, y), ''.join(rng.choice(list('abcdefghij klmnop qrstuv wxyz 0123456789'), W//7)), fill=(0, 0, 0))
        elif k == 6:
            for _ in range(12): x0, y0 = rng.integers(0, W-20), rng.integers(0, H-20); d.rectangle([x0, y0, x0+rng.integers(10, W//2), y0+rng.integers(10, H//2)], fill=tuple(int(x) for x in rng.integers(0, 256, 3)))
        else:
            for _ in range(10): x0, y0 = rng.integers(0, W-20), rng.integers(0, H-20); r = rng.integers(8, W//3); d.ellipse([x0, y0, x0+r, y0+r], fill=tuple(int(x) for x in rng.integers(60, 256, 3)))
            im = im.convert('L').filter(ImageFilter.GaussianBlur(2)).convert('RGB')
        return im
    return Image.fromarray(a)
sess = ort.InferenceSession('backbone.onnx')
def feats(ims):
    out = []
    for i in range(0, len(ims), 32): out.append(sess.run(['472'], {'input': np.stack([prep(x) for x in ims[i:i+32]])})[0])
    return np.concatenate(out)
neg_dir = sys.argv[1]; files = sorted(f for f in os.listdir(neg_dir) if f.lower().endswith(('.jpeg', '.jpg', '.png')))
photos = []
for f in files:
    im = Image.open(os.path.join(neg_dir, f)).convert('RGB'); photos.append(im.copy()); photos.append(im.convert('L').convert('RGB'))   # colour + grayscale copy
Xn = feats(photos); Xs = feats([synth(i) for i in range(400)])
np.savez_compressed('guard_neg.npz', photos=Xn, synth=Xs); print('negatives', Xn.shape, Xs.shape, flush=True)
d = np.load('features.npz'); f = pickle.load(open('fitted.pkl', 'rb'))
Xp_tr, Xp_te = d['X'][np.concatenate([f['tr'], f['va']])], d['X'][f['te']]
pid = np.arange(len(files)); p_tr, p_te = train_test_split(pid, test_size=0.3, random_state=0)                   # split by photo, both copies stay together
ntr = np.concatenate([Xn[2*p_tr], Xn[2*p_tr+1], Xs[:280]]); nte = np.concatenate([Xn[2*p_te], Xn[2*p_te+1], Xs[280:]])
Xtr = np.concatenate([Xp_tr, np.load('features_aug.npy')[:, np.concatenate([f['tr'], f['va']])].reshape(-1, 1280), ntr]); ytr = np.r_[np.ones(len(Xtr)-len(ntr)), np.zeros(len(ntr))]
sc = StandardScaler().fit(Xtr); clf = LogisticRegression(C=0.01, max_iter=3000, class_weight='balanced').fit(sc.transform(Xtr), ytr)
pp, pn = clf.predict_proba(sc.transform(Xp_te))[:, 1], clf.predict_proba(sc.transform(nte))[:, 1]
res = dict(mri_test=int(len(pp)), neg_test=int(len(pn)), mri_accept_at_0_5=float((pp >= .5).mean()), neg_reject_at_0_5=float((pn < .5).mean()),
           mri_accept_at_0_9=float((pp >= .9).mean()), neg_reject_at_0_9=float((pn < .9).mean()), mri_min=float(pp.min()), neg_max=float(pn.max()),
           train_pos=int(ytr.sum()), train_neg=int(len(ntr)))
print(json.dumps(res, indent=1)); json.dump(res, open('guard_metrics.json', 'w'), indent=1)
w = (clf.coef_[0] / sc.scale_).astype('float32'); b = float(clf.intercept_[0] - (sc.mean_ / sc.scale_) @ clf.coef_[0])
np.save('guard_w.npy', np.r_[w, np.float32(b)])
