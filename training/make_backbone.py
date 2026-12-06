"""Turn the pretrained MobileNetV2 (ImageNet) ONNX file into a feature extractor.
The `onnx` package is not installed here, so we edit the protobuf at wire level:
find the tensor feeding the final classification layer (Gemm) and add it as a graph output."""
import sys

def rv(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1
        r |= (c & 0x7F) << s; s += 7
        if not c & 0x80: return r, i

def wv(n):
    o = bytearray()
    while True:
        c = n & 0x7F; n >>= 7
        if n: o.append(c | 0x80)
        else: o.append(c); return bytes(o)

def fields(b):
    i = 0
    while i < len(b):
        st = i
        k, i = rv(b, i); f, w = k >> 3, k & 7
        if w == 0: v, i = rv(b, i)
        elif w == 2:
            l, i = rv(b, i); v = b[i:i+l]; i += l
        elif w == 5: v = b[i:i+4]; i += 4
        elif w == 1: v = b[i:i+8]; i += 8
        else: raise ValueError(w)
        yield f, w, v, b[st:i]

src, dst = sys.argv[1], sys.argv[2]
model = open(src, 'rb').read()
out = bytearray(); feat = None
for f, w, v, raw in fields(model):
    if f == 7 and w == 2:                       # ModelProto.graph
        last_ops = []
        for gf, gw, gv, _ in fields(v):
            if gf == 1:                         # GraphProto.node
                ins, outs, op = [], [], None
                for nf, nw, nv, _ in fields(gv):
                    if nf == 1: ins.append(nv.decode())
                    elif nf == 2: outs.append(nv.decode())
                    elif nf == 4: op = nv.decode()
                last_ops.append((op, ins, outs))
        gemm = [n for n in last_ops if n[0] == 'Gemm'][-1]
        feat = gemm[1][0]
        vi = b'\x0a' + wv(len(feat)) + feat.encode()          # ValueInfoProto.name
        g = v + b'\x62' + wv(len(vi)) + vi                     # GraphProto.output (field 12)
        out += b'\x3a' + wv(len(g)) + g
    else:
        out += raw
open(dst, 'wb').write(out)
print('feature tensor:', feat, '| last ops:', [n[0] for n in last_ops[-4:]])
