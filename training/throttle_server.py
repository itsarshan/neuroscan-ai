"""Static file server that limits download speed and adds latency per request, so that EVERYTHING is throttled,
including the model fetched inside the Web Worker (browser devtools throttling does not reach workers).
usage: throttle_server.py <dir> <port> <mbit_per_second> <latency_ms>"""
import sys, os, time, threading, http.server, socketserver, functools
root, port, mbit, lat = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]) / 1000
BPS = mbit * 125000
LOCK = threading.Lock(); NEXT = [0.0]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, src, dst):
        time.sleep(lat)
        while True:
            buf = src.read(4096)
            if not buf: break
            with LOCK:                                   # one shared line: every connection queues for the same bytes per second
                now = time.time(); start = max(now, NEXT[0]); NEXT[0] = start + len(buf) / BPS
            if start > now: time.sleep(start - now)
            dst.write(buf)
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
S(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
