"""Export MobileNetV2 backbone + trained head into the web app's format:
app/model.json (layer list) and app/model.bin (all weights as float16).
The onnx package is unavailable, so the ONNX protobuf is parsed at wire level."""
import json, numpy as np
from make_backbone_lib import fields
m = open('/home/claude/models/mnv2.onnx', 'rb').read()
g = [v for f, w, v, _ in fields(m) if f == 7][0]
nodes, init = [], {}
for gf, gw, gv, _ in fields(g):
    if gf == 1:
        n = dict(ins=[], outs=[], attrs={})
        for nf, nw, nv, _ in fields(gv):
            if nf == 1: n['ins'].append(nv.decode())
            elif nf == 2: n['outs'].append(nv.decode())
            elif nf == 4: n['op'] = nv.decode()
            elif nf == 5:
                name, val = None, None
                for af, aw, av, _ in fields(nv):
                    if af == 1: name = av.decode()
                    elif af == 3: val = av
                    elif af == 8: val = (val or []) + ([av] if aw == 0 else list(av))
                n['attrs'][name] = val
        nodes.append(n)
    elif gf == 5:
        dims, name, raw, fd = [], None, None, b''
        for tf, tw, tv, _ in fields(gv):
            if tf == 1: dims += [tv] if tw == 0 else list(tv)
            elif tf == 8: name = tv.decode()
            elif tf == 9: raw = tv
            elif tf == 2: dt = tv
            elif tf == 4: fd += tv
        if dt == 1: init[name] = np.frombuffer(raw if raw is not None else fd, '<f4').reshape(dims)
layers, blobs, off = [], [], 0
def put(a):
    global off
    a = np.asarray(a, '<f4').ravel(); blobs.append(a); o = off; off += a.size; return o
for i, n in enumerate(nodes):
    if n['op'] == 'Conv':
        W, B = init[n['ins'][1]], init[n['ins'][2]]; a = n['attrs']
        nxt = [x for x in nodes if x['op'] == 'Clip' and x['ins'][0] == n['outs'][0]]
        if nxt: assert float(init[nxt[0]['ins'][1]].ravel()[0]) == 0 and float(init[nxt[0]['ins'][2]].ravel()[0]) == 6
        layers.append(dict(op='conv', src=n['ins'][0], dst=(nxt[0]['outs'][0] if nxt else n['outs'][0]), relu6=bool(nxt),
                           k=a['kernel_shape'][0], s=a['strides'][0], g=a['group'], cout=W.shape[0], cin=W.shape[1] * a['group'], w=put(W), b=put(B)))
    elif n['op'] == 'Add': layers.append(dict(op='add', a=n['ins'][0], b=n['ins'][1], dst=n['outs'][0]))
    elif n['op'] == 'GlobalAveragePool': layers.append(dict(op='gap', src=n['ins'][0], dst='feat'))
hd = np.fromfile('app/head.bin', '<f4')
head = dict(inp=1280, hidden=512, out=4, w1=put(hd[:1280*512]), b1=put(hd[1280*512:1280*512+512]), w2=put(hd[1280*512+512:1280*512+512+2048]), b2=put(hd[-4:]))
allw = np.concatenate(blobs); allw.astype('<f2').tofile('app/model.bin')
json.dump(dict(layers=layers, head=head, n=int(allw.size), classes=['Glioma', 'Meningioma', 'No tumor', 'Pituitary'],
               mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]), open('app/model.json', 'w'))
print(len(layers), 'layers', allw.size, 'weights; f16 max abs err', float(np.abs(allw.astype('<f2').astype('f4') - allw).max()), 'max |w|', float(np.abs(allw).max()))
