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

