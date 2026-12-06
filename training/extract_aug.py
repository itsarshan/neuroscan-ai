"""Extra augmented feature passes (small rotation, zoom-crop, brightness/contrast, flip) for training images."""
import numpy as np, onnxruntime as ort
from PIL import Image, ImageEnhance
d = np.load('features.npz'); paths = d['paths']; rng = np.random.default_rng(0)
MEAN = np.array([0.485, 0.456, 0.406], 'float32'); STD = np.array([0.229, 0.224, 0.225], 'float32')
def aug(p):
    im = Image.open(p).convert('RGB'); w, h = im.size
    im = im.rotate(rng.uniform(-12, 12), Image.BILINEAR)
    s = rng.uniform(0.82, 1.0); cw, ch = int(w*s), int(h*s); x0 = rng.integers(0, w-cw+1); y0 = rng.integers(0, h-ch+1)
    im = im.crop((x0, y0, x0+cw, y0+ch)).resize((224, 224), Image.BILINEAR)
    im = ImageEnhance.Brightness(im).enhance(rng.uniform(0.8, 1.2)); im = ImageEnhance.Contrast(im).enhance(rng.uniform(0.8, 1.2))
    if rng.random() < 0.5: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return ((np.asarray(im, 'float32')/255 - MEAN)/STD).transpose(2, 0, 1)
sess = ort.InferenceSession('backbone.onnx'); K = 4; out = []
for k in range(K):
    F = []
    for i in range(0, len(paths), 32):
        F.append(sess.run(['472'], {'input': np.stack([aug(p) for p in paths[i:i+32]])})[0])
    out.append(np.concatenate(F)); print('pass', k, flush=True)
np.save('features_aug.npy', np.stack(out))
