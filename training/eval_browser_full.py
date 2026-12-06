"""End-to-end check in a real browser: every one of the 455 test images goes through the page's own pipeline
(decode, ScanGuard, training-matched resize, worker inference, calibration, NeuroTrust)."""
import asyncio, json, sys
from playwright.async_api import async_playwright
JS = """async (items) => { const out = [];
  for (const m of items) { const blob = await (await fetch('tmp_eval/' + m.file)).blob(), url = URL.createObjectURL(blob);
    let checks = await NS.guard.checkFile(blob), img = null; try { img = await NS.guard.decode(url); } catch (e) { checks.push(NS.guard.decodeCheck(false)); }
    let r = null; if (img) { const p = NS.guard.prepare(img); checks = checks.concat(NS.guard.assessQuality(img, p.pixels)); if (!checks.some(c => c.status === 'fail')) { r = await NS_debug.infer(p.input); checks.push(NS.guard.assessDomain(r.domain)); } }
    const q = NS.guard.summarise(checks), d = NS.trust.decide(r ? r.probs : [0, 0, 0, 0], q);
    out.push({ y: m.y, top: r ? r.rawProbs.indexOf(Math.max(...r.rawProbs)) : -1, state: d.state, s1: d.stage1.status, ms: r ? r.ms : null, warn: checks.filter(c => c.status === 'warn').map(c => c.id), fail: checks.filter(c => c.status === 'fail').map(c => c.id) }); URL.revokeObjectURL(url); }
  return out; }"""
async def main(lo, hi):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto('http://localhost:8765/#analyze')
        await pg.wait_for_function("() => document.getElementById('modelTxt').textContent.includes('ready')", timeout=60000)
        meta = json.load(open('site/tmp_eval/meta.json'))[lo:hi]; res = []
        for i in range(0, len(meta), 25): res += await pg.evaluate(JS, meta[i:i+25])
        json.dump(res, open(f'/tmp/browser_eval_{lo}.json', 'w')); await b.close(); print(lo, hi, len(res))
asyncio.run(main(int(sys.argv[1]), int(sys.argv[2])))
