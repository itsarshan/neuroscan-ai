/* Audio worklet for Gemini Live: turns microphone samples (already at 16 kHz) into 16-bit PCM and hands them over in 100 ms pieces.
   It also reports the loudness of each piece, which drives the orb. */
class PcmCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Int16Array(1600); this.n = 0; this.sum = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      const x = Math.max(-1, Math.min(1, ch[i])); this.buf[this.n++] = x < 0 ? x * 0x8000 : x * 0x7fff; this.sum += x * x;
      if (this.n === this.buf.length) { const out = this.buf.slice(0); this.port.postMessage({ pcm: out.buffer, level: Math.sqrt(this.sum / this.n) }, [out.buffer]); this.n = 0; this.sum = 0; }
    }
    return true;
  }
}
registerProcessor('pcm-capture', PcmCapture);
