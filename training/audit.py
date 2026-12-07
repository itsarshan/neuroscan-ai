"""Audit measurements: loading performance, inference speed, memory, idle CPU, reduced motion, accessibility, viewports.
Server on port 8765 serving the site folder. Results are printed and saved to audit_results.json."""
import asyncio, json, statistics, os
from playwright.async_api import async_playwright
BASE='http://localhost:8765/'; R={}
A11Y = """() => { const out = { imgNoAlt: [], btnNoName: [], inputNoLabel: [], headings: {}, contrast: [], tabindexPositive: 0, linksNoName: [] };
  const vis = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  document.querySelectorAll('img').forEach(i => { if (!i.hasAttribute('alt')) out.imgNoAlt.push(i.id || i.className || 'img'); });
  document.querySelectorAll('button').forEach(b => { if (!(b.textContent.trim() || b.getAttribute('aria-label'))) out.btnNoName.push(b.id || b.outerHTML.slice(0, 60)); });
  document.querySelectorAll('a').forEach(a => { if (!(a.textContent.trim() || a.getAttribute('aria-label'))) out.linksNoName.push(a.outerHTML.slice(0, 60)); });
  document.querySelectorAll('input:not([type=hidden])').forEach(i => { if (i.hidden) return; const ok = i.getAttribute('aria-label') || (i.id && document.querySelector('label[for="' + i.id + '"]')) || i.closest('label'); if (!ok) out.inputNoLabel.push(i.id); });
  out.tabindexPositive = document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').length;
  document.querySelectorAll('.view').forEach(v => { out.headings[v.dataset.view] = v.querySelectorAll('h1').length; });
  const lum = c => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const parse = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = e => { for (let n = e; n; n = n.parentElement) { const b = parse(getComputedStyle(n).backgroundColor); if (b && b.a > 0.9) return b.c; } return [246, 245, 240]; };
  const seen = new Set();
  document.querySelectorAll(document.getElementById('nora').hidden ? '.view:not([hidden]) *, header *, footer *' : '#nora *').forEach(e => { if (!vis(e) || e.closest('[aria-hidden="true"]') || e.closest('.exp-frame') || e.closest('.stage') || e.closest('svg')) return;
    const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) return;
    const cs = getComputedStyle(e), fg = parse(cs.color); if (!fg || fg.a < 0.99 || +cs.opacity < 1 || e.disabled) return; const bg = bgOf(e), l1 = lum(fg.c), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700), need = large ? 3 : 4.5;
    if (ratio < need) { const k = cs.color + '|' + bg.join(',') + '|' + (e.className || e.tagName); if (!seen.has(k)) { seen.add(k); out.contrast.push({ el: (e.className || e.tagName).toString().slice(0, 30), text: e.textContent.trim().slice(0, 28), ratio: +ratio.toFixed(2), need, size }); } } });
  return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # ---------- loading performance: cold, then repeat visit; unthrottled and with emulated mobile networks ----------
        async def load(net, label, repeat=False):
            ctx=await b.new_context(viewport={'width':1366,'height':900}); pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg)
            if repeat: 
                await pg.goto(BASE); await pg.wait_for_function("() => document.getElementById('offTxt').textContent==='yes, ready'", timeout=120000)
            if net: await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', dict(offline=False, latency=net[2], downloadThroughput=net[0]*125000, uploadThroughput=net[1]*125000))
            xfer=[]; pg.on('response', lambda r: xfer.append(r.url))
            await (pg.reload(wait_until='load') if repeat else pg.goto(BASE, wait_until='load'))
            await pg.wait_for_function("() => document.getElementById('modelTxt').textContent.includes('model ready')", timeout=180000)
            await pg.wait_for_function("() => document.getElementById('pvMs').textContent.includes('ms')", timeout=120000)
            m=await pg.evaluate("""() => { const n = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0], res = performance.getEntriesByType('resource');
              const mdl = res.find(r => r.name.endsWith('model.bin')); return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), firstContentfulPaint: fcp ? Math.round(fcp.startTime) : null,
              modelFetchEnd: mdl ? Math.round(mdl.responseEnd) : null, modelBytes: mdl ? mdl.transferSize : null, firstRealResult: Math.round(performance.now()), requests: res.length + 1, transferKB: Math.round((res.reduce((s, r) => s + (r.transferSize || 0), 0) + n.transferSize) / 1024) }; }""")
            R['load: '+label]=m; print('load', label, m, flush=True); await ctx.close()
        await load(None,'local, first visit'); await load(None,'local, repeat visit (service worker cache)', True)
        await load((9,1.5,165),'emulated fast 4G (9 Mbit/s down, 165 ms latency), first visit'); await load((1.6,0.75,300),'emulated slow 4G (1.6 Mbit/s down, 300 ms latency), first visit')
        # ---------- inference speed ----------
        ctx=await b.new_context(viewport={'width':1366,'height':900}); pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
        await pg.goto(BASE+'#analyze'); await pg.wait_for_function("() => document.getElementById('modelTxt').textContent.includes('model ready')", timeout=60000)
        sp=await pg.evaluate("""async () => { const img = await NS.guard.decode('samples/sample-glioma.jpg'); const prep = [], inf = [], tot = [];
          for (let i = 0; i < 21; i++) { const t0 = performance.now(), p = NS.guard.prepare(img), t1 = performance.now(), r = await NS_debug.infer(p.input), t2 = performance.now(); prep.push(t1 - t0); inf.push(r.ms); tot.push(t2 - t0); }
          return { first: Math.round(tot[0]), prep, inf, tot }; }""")
        md=lambda a: round(statistics.median(a[1:])); R['inference']=dict(first_run_ms=sp['first'], warm_runs=20, preprocessing_median_ms=md(sp['prep']), model_median_ms=md(sp['inf']), model_min_ms=round(min(sp['inf'][1:])), model_max_ms=round(max(sp['inf'][1:])), total_median_ms=md(sp['tot']))
        print('inference', R['inference'], flush=True)
        # ---------- memory over 24 uploads, then clear ----------
        async def heap():
            await cdp.send('HeapProfiler.collectGarbage'); m=await cdp.send('Performance.getMetrics'); return round(next(x['value'] for x in m['metrics'] if x['name']=='JSHeapUsedSize')/1048576,1)
        h0=await heap(); files=['real_mri.png','uncertain_mri.jpg','stage1_uncertain.jpg']; hs=[]
        for i in range(24):
            if await pg.is_visible('#newBtn'): await pg.click('#newBtn')
            await pg.set_input_files('#fileIn', os.path.join('training/test-images', files[i%3])); await pg.wait_for_timeout(350); await pg.click('#analyzeBtn'); await pg.wait_for_selector('#stage3:not([hidden])', timeout=30000)
            if i in (7,15,23): hs.append(await heap())
        blobs=await pg.evaluate("window.NS_debug.cur ? 1 : 0"); await pg.locator('.acc summary').nth(4).click(); nh=await pg.locator('#hist .hb').count(); await pg.click('#clearBtn'); await pg.wait_for_timeout(300); h1=await heap()
        R['memory_mb']=dict(page_heap_before=h0, after_8_scans=hs[0], after_16_scans=hs[1], after_24_scans=hs[2], history_entries_kept=nh, after_clear_session=h1); print('memory', R['memory_mb'], flush=True); await ctx.close()
        # ---------- idle CPU on the homepage (animations) ----------
        for rm in ('no-preference','reduce'):
            ctx=await b.new_context(viewport={'width':1366,'height':900}, reduced_motion=rm); pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
            await pg.goto(BASE); await pg.wait_for_function("() => document.getElementById('pvMs').textContent.includes('ms')", timeout=90000); await pg.wait_for_timeout(4000)
            g=lambda m,k: next(x['value'] for x in m['metrics'] if x['name']==k); m1=await cdp.send('Performance.getMetrics'); await pg.wait_for_timeout(5000); m2=await cdp.send('Performance.getMetrics')
            busy=round((g(m2,'TaskDuration')-g(m1,'TaskDuration'))/5*100,1); R[f'idle_main_thread_percent ({rm})']=busy
            if rm=='reduce': R['reduced_motion']=await pg.evaluate("({ revealClassOff: !document.documentElement.classList.contains('anim'), headlineAnimation: getComputedStyle(document.querySelector('.h-hero span')).animationName })")
            print('idle cpu', rm, busy, flush=True); await ctx.close()
        # ---------- accessibility + viewports ----------
        ctx=await b.new_context(viewport={'width':1366,'height':900}, bypass_csp=True); pg=await ctx.new_page(); acc={}
        await pg.goto(BASE); await pg.wait_for_function("() => document.getElementById('pvMs').textContent.includes('ms')", timeout=90000); await pg.wait_for_timeout(4500)
        async def a11y(name): acc[name]=await pg.evaluate(A11Y)
        await a11y('home'); await pg.goto(BASE+'#analyze'); await pg.wait_for_timeout(300); await a11y('analyze 1'); await pg.set_input_files('#fileIn','training/test-images/photo_a.jpg'); await pg.wait_for_timeout(600); await pg.click('#analyzeBtn'); await pg.wait_for_timeout(2500); await a11y('analyze 2 refused')
        await pg.click('#anotherBtn'); await pg.set_input_files('#fileIn','training/test-images/uncertain_mri.jpg'); await pg.wait_for_timeout(600); await pg.click('#analyzeBtn'); await pg.wait_for_selector('#stage3:not([hidden])', timeout=30000)
        for i in range(5): await pg.locator('.acc summary').nth(i).click()
        await pg.click('#stabBtn'); await pg.wait_for_selector('#stabOut .verdict', timeout=60000); await pg.wait_for_timeout(300); await a11y('analyze 3 uncertain, all sections open')
        await pg.click('.nora-btn'); await pg.wait_for_timeout(600); await pg.locator('#qgrid button').nth(8).click(); await pg.fill('#askIn','what is an MRI?'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(1200); await a11y('nora panel open'); await pg.keyboard.press('Escape')
        await pg.goto(BASE+'#research'); await pg.wait_for_timeout(4500); await a11y('research'); await pg.goto(BASE+'#about'); await pg.wait_for_timeout(4500); await a11y('about')
        await pg.goto(BASE+'technology'); await pg.wait_for_timeout(4500); await a11y('technology'); await pg.goto(BASE+'privacy'); await pg.wait_for_timeout(4500); await a11y('privacy'); await pg.goto(BASE+'team'); await pg.wait_for_timeout(4500); await a11y('team')
        await pg.evaluate("() => document.querySelector('[data-voice-open]').click()"); await pg.wait_for_timeout(900); acc['voice mode']=await pg.evaluate(A11Y.replace("document.getElementById('nora').hidden ? '.view:not([hidden]) *, header *, footer *' : '#nora *'","'#voice *'")); await pg.keyboard.press('Escape')
        R['accessibility']={k:dict(images_without_alt=v['imgNoAlt'], buttons_without_name=v['btnNoName'], links_without_name=v['linksNoName'], inputs_without_label=v['inputNoLabel'], positive_tabindex=v['tabindexPositive'], low_contrast=v['contrast']) for k,v in acc.items()}; R['h1_per_screen']=acc['home']['headings']
        for k,v in R['accessibility'].items(): print('a11y', k, {a:(b if a!='low_contrast' else b[:8]) for a,b in v.items() if b}, flush=True)
        # keyboard: tab through the studio's first stage
        await pg.goto(BASE+'#analyze'); await pg.wait_for_timeout(300); order=[]
        for i in range(14): await pg.keyboard.press('Tab'); order.append(await pg.evaluate("(()=>{const e=document.activeElement;const o=getComputedStyle(e).outlineStyle;return (e.id||e.getAttribute('data-sample')||e.getAttribute('data-lang')||e.textContent.trim().slice(0,14))+(o!=='none'?'':' [NO FOCUS RING]')})()"))
        R['keyboard_tab_order_studio']=order; print('tab order', order, flush=True)
        vp={}
        for w,h in ((320,640),(360,740),(390,844),(414,896),(768,1024),(844,390),(1024,768),(1280,720),(1440,900),(1920,1080)):
            await pg.set_viewport_size({'width':w,'height':h}); bad=[]
            for v in ('home','analyze','research','technology','about','team','privacy'):
                await pg.goto(BASE+'#'+v); await pg.wait_for_timeout(250); sw=await pg.evaluate('document.documentElement.scrollWidth')
                if sw>w: bad.append(f'{v}:{sw}')
            vp[f'{w}x{h}']=bad or 'ok'
        R['viewports_sideways_scroll']=vp; print('viewports', vp, flush=True)
        await b.close()
    json.dump(R, open('training/audit_results_latest.json','w'), indent=1)
asyncio.run(main())
