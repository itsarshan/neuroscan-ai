"""Run every MRI image through the frozen MobileNetV2 backbone -> 1280-number feature vector."""
import sys, os, hashlib, numpy as np, onnxruntime as ort
from PIL import Image
root = sys.argv[1]
CLASSES = ['glioma_tumor', 'meningioma_tumor', 'no_tumor', 'pituitary_tumor']
MEAN = np.array([0.485, 0.456, 0.406], 'float32'); STD = np.array([0.229, 0.224, 0.225], 'float32')

def load(p):
    im = Image.open(p).convert('RGB').resize((224, 224), Image.BILINEAR)
    a = (np.asarray(im, 'float32') / 255 - MEAN) / STD
    return a.transpose(2, 0, 1)

paths, labels, seen, dup = [], [], set(), 0
for split in ['Training', 'Testing']:
    for ci, c in enumerate(CLASSES):
        d = os.path.join(root, split, c)
        for f in sorted(os.listdir(d)):
            p = os.path.join(d, f); h = hashlib.md5(open(p, 'rb').read()).hexdigest()
            if h in seen: dup += 1; continue
            seen.add(h); paths.append(p); labels.append(ci)
print('images', len(paths), 'exact duplicates removed', dup, 'per class', np.bincount(labels))
sess = ort.InferenceSession('backbone.onnx'); F, FF = [], []
for i in range(0, len(paths), 32):
    x = np.stack([load(p) for p in paths[i:i+32]])
    F.append(sess.run(['472'], {'input': x})[0]); FF.append(sess.run(['472'], {'input': x[:, :, :, ::-1].copy()})[0])
    if i % 640 == 0: print(i, flush=True)
np.savez_compressed('features.npz', X=np.concatenate(F), Xflip=np.concatenate(FF), y=np.array(labels), paths=np.array(paths))
