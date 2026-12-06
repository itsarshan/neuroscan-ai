"""Train the classification head on frozen-backbone features.
Split: 70% train / 15% validation / 15% test (stratified, seed 42). Model chosen on validation only;
the test set is used once at the end."""
import numpy as np, json, warnings, pickle
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score
warnings.filterwarnings('ignore')
d = np.load('features.npz'); X, Xf, y = d['X'], d['Xflip'], d['y']; A = np.load('features_aug.npy')
idx = np.arange(len(y))
tr, tmp = train_test_split(idx, test_size=0.30, stratify=y, random_state=42)
va, te = train_test_split(tmp, test_size=0.50, stratify=y[tmp], random_state=42)
sc = StandardScaler().fit(X[tr])
Xtr = sc.transform(np.concatenate([X[tr], Xf[tr]] + [a[tr] for a in A])); ytr = np.tile(y[tr], 2 + len(A))
Xva = sc.transform(X[va])
cands = {
  'logreg_C0.1':  LogisticRegression(C=0.1, max_iter=2000),
  'svm_rbf_C10':  SVC(C=10, gamma='scale', probability=False),
  'mlp_512':      MLPClassifier((512,), alpha=1e-2, max_iter=60, random_state=0),
  'mlp_1024_256': MLPClassifier((1024, 256), alpha=1e-2, max_iter=60, random_state=0),
}
res = {}
for n, m in cands.items():
    m.fit(Xtr, ytr); res[n] = float(accuracy_score(y[va], m.predict(Xva))); print(f'{n:14s} val acc {res[n]:.4f}', flush=True)
json.dump(res, open('val_results.json', 'w'), indent=1)
pickle.dump({'cands': cands, 'sc': sc, 'tr': tr, 'va': va, 'te': te}, open('fitted.pkl', 'wb'))
