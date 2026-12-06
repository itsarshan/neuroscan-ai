/* pdf-lite: a tiny PDF writer (about 90 lines) so reports are generated on the device with no library and no upload.
   Supports A4 pages, Helvetica / Helvetica-Bold text, filled rectangles, lines and JPEG images.
   Coordinates are in points from the TOP-left corner (the writer flips them for PDF). */
(function (root) {
  const NS = root.NS = root.NS || {}, PW = 595.28, PH = 841.89;
  const enc = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const clean = s => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/×/g, 'x').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?').replace(/([\\()])/g, '\\$1');
  const n = v => (Math.round(v * 100) / 100).toString();

  class Doc {
    constructor() { this.pages = []; this.images = []; this.addPage(); }
    addPage() { this.cur = []; this.pages.push(this.cur); return this; }
    color(c, op) { this.cur.push(c.map(v => n(v / 255)).join(' ') + ' ' + op); }
    text(x, y, str, size = 10, bold = false, c = [14, 27, 46]) { this.color(c, 'rg'); this.cur.push(`BT /${bold ? 'F2' : 'F1'} ${n(size)} Tf ${n(x)} ${n(PH - y)} Td (${clean(str)}) Tj ET`); return this; }
    /* wraps on spaces using an average character width; returns the y after the last line */
    para(x, y, str, width, size = 10, lead = 1.4, c = [14, 27, 46], bold = false) {
      const max = Math.max(8, Math.floor(width / (size * 0.5))), words = String(str).split(/\s+/); let line = '';
      for (const w of words) { if ((line + ' ' + w).trim().length > max) { this.text(x, y, line, size, bold, c); y += size * lead; line = w; } else line = (line + ' ' + w).trim(); }
      if (line) { this.text(x, y, line, size, bold, c); y += size * lead; }
      return y;
    }
    rect(x, y, w, h, c) { this.color(c, 'rg'); this.cur.push(`${n(x)} ${n(PH - y - h)} ${n(w)} ${n(h)} re f`); return this; }
    line(x1, y1, x2, y2, c = [200, 205, 212], lw = 0.6) { this.color(c, 'RG'); this.cur.push(`${n(lw)} w ${n(x1)} ${n(PH - y1)} m ${n(x2)} ${n(PH - y2)} l S`); return this; }
    /* canvas -> JPEG -> image placed at x,y with width w,h */
    image(canvas, x, y, w, h) {
      const b64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1], bin = atob(b64), bytes = enc(bin), id = this.images.length + 1;
      this.images.push({ id, bytes, w: canvas.width, h: canvas.height });
      this.cur.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(PH - y - h)} cm /Im${id} Do Q`); return this;
    }
    blob() {
      const parts = [], offs = []; let len = 0;
      const push = d => { const u = typeof d === 'string' ? enc(d) : d; parts.push(u); len += u.length; };
      const obj = (i, body, stream) => { offs[i] = len; push(`${i} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
      const nP = this.pages.length, nI = this.images.length, first = 5;      // 1 catalog, 2 pages, 3 F1, 4 F2, then images, then page+content pairs
      const pageId = k => first + nI + k * 2, total = first + nI + nP * 2 - 1;
      push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, `<< /Type /Pages /Count ${nP} /Kids [${this.pages.map((_, k) => pageId(k) + ' 0 R').join(' ')}] >>`);
      obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      this.images.forEach((im, k) => obj(first + k, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`, im.bytes));
      const xo = this.images.map((im, k) => `/Im${im.id} ${first + k} 0 R`).join(' ');
      this.pages.forEach((ops, k) => {
        const content = enc(ops.join('\n'));
        obj(pageId(k), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xo} >> >> /Contents ${pageId(k) + 1} 0 R >>`);
        obj(pageId(k) + 1, `<< /Length ${content.length} >>`, content);
      });
      const xref = len; let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i <= total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
      push(x + `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
      return new Blob(parts, { type: 'application/pdf' });
    }
  }
  NS.pdf = { Doc, PW, PH };
})(typeof self !== 'undefined' ? self : this);
