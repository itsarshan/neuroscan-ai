"""Compares the browser's preprocessing and readings with the Python training pipeline on 120 test images
(the 40 least confident + 80 random). Reports pixel differences after resizing and how often the top class agrees."""
import asyncio, json, sys
from playwright.async_api import async_playwright
JS = """async (m) => {
  const blob = await (await fetch('tmp_eval/' + m.file)).blob(), url = URL.createObjectURL(blob), img = await NS.guard.decode(url);
  const ref = new Uint8Array(await (await fetch('tmp_eval/' + m.n + '.rgb')).arrayBuffer());
  const out = {};
  for (const mode of ['training', 'canvas']) {
    let px, input;
    if (mode === 'training') { const p = NS.guard.prepare(img); px = p.pixels; input = p.input; }
    else { const cv = document.createElement('canvas'); cv.width = cv.height = 224; const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, 224, 224); px = cx.getImageData(0, 0, 224, 224).data;
      const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225]; input = new Float32Array(3 * 50176); for (let i = 0; i < 50176; i++) for (let c = 0; c < 3; c++) input[c * 50176 + i] = (px[i * 4 + c] / 255 - mean[c]) / std[c]; }
    let mx = 0, sum = 0; for (let i = 0; i < 50176; i++) for (let c = 0; c < 3; c++) { const dd = Math.abs(px[i * 4 + c] - ref[i * 3 + c]); if (dd > mx) mx = dd; sum += dd; }
    const r = await NS_debug.infer(input); out[mode] = { maxDiff: mx, meanDiff: sum / 150528, probs: Array.from(r.probs) };
  }
  URL.revokeObjectURL(url); return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto('http://localhost:8765/#analyze')
        await pg.wait_for_function("document.getElementById('modelTxt').textContent.includes('ready')", timeout=60000)
        meta = json.load(open('site/tmp_eval/meta.json')); res = {'training': [], 'canvas': []}
        for m in meta:
            o = await pg.evaluate(JS, m)
            for k in res: res[k].append(dict(o[k], py=m['py'], border=m['border']))
        await b.close()
    am = lambda p: p.index(max(p)); summ = {}
    for k, rows in res.items():
        for grp, sel in (('all_120', rows), ('least_confident_40', [r for r in rows if r['border']]), ('random_80', [r for r in rows if not r['border']])):
            summ[f'{k}.{grp}'] = dict(n=len(sel), same_top_class_as_python=sum(am(r['probs']) == am(r['py']) for r in sel), largest_score_difference=round(max(max(abs(a - c) for a, c in zip(r['probs'], r['py'])) for r in sel), 3),
                                       mean_score_difference=round(sum(max(abs(a - c) for a, c in zip(r['probs'], r['py'])) for r in sel) / len(sel), 4), mean_pixel_difference=round(sum(r['meanDiff'] for r in sel) / len(sel), 3), max_pixel_difference=max(r['maxDiff'] for r in sel))
    print(json.dumps(summ, indent=1)); json.dump(summ, open('preprocessing_comparison.json', 'w'), indent=1)
asyncio.run(main())
