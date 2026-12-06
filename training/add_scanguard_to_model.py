"""Appends the ScanGuard classifier weights (guard_w.npy from train_scanguard.py) to the browser model files.
Run after export_backbone_js.py. Reads app/model.bin + app/model.json, writes site/model/model.bin + model.json."""
import numpy as np, json
W = np.fromfile('app/model.bin', '<f2'); m = json.load(open('app/model.json')); assert W.size == m['n']
g = np.load('guard_w.npy').astype('<f4'); off = W.size                      # 1,280 weights followed by 1 bias
np.concatenate([W, g.astype('<f2')]).tofile('site/model/model.bin')
m['guard'] = {'w': off, 'b': off + 1280, 'inp': 1280}; m['n'] = int(off + g.size); m['version'] = 'NS-MNV2-1.0'; m['date'] = '2026-12-05'
json.dump(m, open('site/model/model.json', 'w'))
