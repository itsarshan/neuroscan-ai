"""Final test-set evaluation of the chosen head (mlp_512) and export of its weights for the browser app."""
import numpy as np, json, pickle, os
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, recall_score, precision_score
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
CLASSES = ['Glioma', 'Meningioma', 'No tumor', 'Pituitary']
d = np.load('features.npz'); X, y = d['X'], d['y']
f = pickle.load(open('fitted.pkl', 'rb')); sc, te, m = f['sc'], f['te'], f['cands']['mlp_512']
P = m.predict_proba(sc.transform(X[te])); pred = P.argmax(1); yt = y[te]
acc = accuracy_score(yt, pred); cm = confusion_matrix(yt, pred)
print('TEST images', len(te), 'accuracy', round(acc, 4)); print(cm)
print(classification_report(yt, pred, target_names=CLASSES, digits=3))
bt, bp = (yt != 2), (pred != 2)   # binary: any tumor vs none
binm = dict(accuracy=float((bt == bp).mean()), sensitivity=float(recall_score(bt, bp)), specificity=float(recall_score(~bt, ~bp)), precision=float(precision_score(bt, bp)))
print('tumor-vs-no-tumor', {k: round(v, 4) for k, v in binm.items()})
print('svm_rbf test acc (comparison only)', round(accuracy_score(yt, f['cands']['svm_rbf_C10'].predict(sc.transform(X[te]))), 4))
# fold the scaler into layer 1: W1' = W1/scale ; b1' = b1 - mean/scale @ W1
W1, W2 = m.coefs_; b1, b2 = m.intercepts_
W1f = (W1 / sc.scale_[:, None]).astype('float32'); b1f = (b1 - (sc.mean_ / sc.scale_) @ W1).astype('float32')
h = np.maximum(X[te] @ W1f + b1f, 0); z = h @ W2 + b2; e = np.exp(z - z.max(1, keepdims=True)); P2 = e / e.sum(1, keepdims=True)
print('max |numpy - sklearn| prob diff', float(np.abs(P2 - P).max()))
os.makedirs('app', exist_ok=True)
np.concatenate([W1f.ravel(), b1f, W2.astype('float32').ravel(), b2.astype('float32')]).astype('<f4').tofile('app/head.bin')
rep = classification_report(yt, pred, target_names=CLASSES, output_dict=True)
json.dump(dict(classes=CLASSES, n_test=int(len(te)), accuracy=float(acc), confusion=cm.tolist(), report=rep, binary=binm,
               shapes=dict(inp=1280, hidden=512, out=4), val=json.load(open('val_results.json')),
               split=dict(train=int(len(f['tr'])), val=int(len(f['va'])), test=int(len(te)))), open('metrics.json', 'w'), indent=1)
fig, ax = plt.subplots(figsize=(5, 4.4)); ax.imshow(cm, cmap='Blues')
ax.set_xticks(range(4), CLASSES, rotation=30, ha='right'); ax.set_yticks(range(4), CLASSES); ax.set_xlabel('Predicted'); ax.set_ylabel('Actual')
for i in range(4):
    for j in range(4): ax.text(j, i, cm[i, j], ha='center', va='center', color='white' if cm[i, j] > cm.max()/2 else 'black')
ax.set_title(f'Test confusion matrix (accuracy {acc:.1%})'); fig.tight_layout(); fig.savefig('confusion_matrix.png', dpi=160)
