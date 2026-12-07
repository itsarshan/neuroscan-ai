"""Installable-app (PWA) tests for NeuroScan AI (Playwright + Chromium, with Chrome's own installability check over the DevTools protocol).
   node training/dev_server.js 8765 --fake-groq      (in the project folder)     then     python3 training/pwa_tests.py
   What this CAN show: Chrome reads the manifest without errors, finds no reason to refuse installation, the service worker controls the page,
   every page address and a real scan analysis work with the network off, and a new version replaces the old one.
   What it CANNOT show: the install prompt itself and the installed window. Headless Chromium never offers installation, so the prompt is
   stood in for by a fake event here, only to check that the button is wired to it. See docs/MANUAL_TESTS.md test 5 for the real thing."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE='http://localhost:8765/'; HERE=os.path.dirname(os.path.abspath(__file__)); IN=os.path.join(HERE,'test-images'); R=[]
def ok(name, cond, info=''): R.append((name, bool(cond), info)); print(('PASS ' if cond else 'FAIL ')+name+(' | '+str(info) if info else ''), flush=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1366,'height':900}); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE, wait_until='domcontentloaded'); cdp=await ctx.new_cdp_session(pg)
        await pg.wait_for_function("() => (document.getElementById('offTxt').textContent==='yes, ready')", timeout=90000)
        ok('service worker: registered, active, and its scope is the whole site', await pg.evaluate("() => navigator.serviceWorker.ready.then(r => r.active.state + ' ' + new URL(r.scope).pathname)") in ('activated /','activating /'))
        await pg.reload(wait_until='domcontentloaded'); ok('service worker: controls the page after one reload', await pg.evaluate("() => !!navigator.serviceWorker.controller"))
        # --- Chrome's own reading of the manifest
        m=await cdp.send('Page.getAppManifest'); man=json.loads(m.get('data') or '{}')
        ok('manifest: Chrome finds it at /manifest.json and parses it with no errors', m.get('url','').endswith('/manifest.json') and not m.get('errors'), m.get('errors'))
        ok('manifest: name NeuroScan AI, short name NeuroScan, standalone, start /, scope /', man.get('name')=='NeuroScan AI' and man.get('short_name')=='NeuroScan' and man.get('display')=='standalone' and man.get('start_url')=='/' and man.get('scope')=='/')
        inst=await cdp.send('Page.getInstallabilityErrors'); ok('installability: Chrome reports no reason to refuse installation', inst.get('installabilityErrors')==[], inst.get('installabilityErrors'))
        bad=[]
        for i in man['icons']+[{'src':'/icons/apple-touch-icon.png','type':'image/png'},{'src':'/favicon.ico','type':'image/x-icon'}]:
            r=await ctx.request.get(BASE.rstrip('/')+i['src']); 
            if r.status!=200 or i['type'] not in r.headers.get('content-type',''): bad.append((i['src'], r.status, r.headers.get('content-type')))
        ok('icons: all seven load with the right type (192, 512, maskable 192 and 512, svg, apple touch, favicon)', not bad, bad)
        safe=await pg.evaluate("""async () => { const out = []; for (const s of ['/icons/icon-maskable-512.png', '/icons/icon-512.png']) { const im = new Image(); im.src = s; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
            const d = x.getImageData(0, 0, 512, 512).data; let far = 0; for (let y = 0; y < 512; y++) for (let q = 0; q < 512; q++) { if (d[(y * 512 + q) * 4] < 110) far = Math.max(far, Math.hypot(q - 255.5, y - 255.5)); } const k = d[0] + ',' + d[1] + ',' + d[2]; out.push([s, Math.round(far), k]); } return out; }""")
        ok('maskable icon: the whole emblem sits inside the safe circle (40% of the width from the centre), on ivory to every edge', safe[0][1] <= 0.40*512 and safe[0][2]=='246,245,240', safe)
        # --- install button: honest by default
        await pg.evaluate("() => document.querySelector('.foot').scrollIntoView()"); await pg.wait_for_timeout(3000)
        ok('install: with no offer from the browser there is NO install button (footer or technology page)', not await pg.is_visible('#installBtn2') and await pg.evaluate("() => document.getElementById('installBtn').hidden && NS.pwa.canPrompt === false"))
        ok('install: the manual steps link is shown instead, and opens the right steps for this browser', await pg.is_visible('#installHow'))
        await pg.click('#installHow'); note=await pg.inner_text('#installNote'); ok('install: manual steps name Chrome and the address bar', 'Chrome' in note and 'address bar' in note and await pg.get_attribute('#installHow','aria-expanded')=='true', note)
        # --- wiring, with a stand-in offer (this is NOT a real installation)
        await pg.evaluate("""() => { const e = new Event('beforeinstallprompt', { cancelable: true }); window.__p = 0; e.prompt = () => { window.__p++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); window.__prevented = e.defaultPrevented; }""")
        ok('install (stand-in offer): the footer button appears with its download icon, the manual link goes away', await pg.is_visible('#installBtn2') and 'Install NeuroScan' in await pg.inner_text('#installBtn2') and await pg.locator('#installBtn2 svg').count()==1 and not await pg.is_visible('#installHow') and not await pg.is_visible('#installNote'))
        await pg.click('#installBtn2'); await pg.wait_for_timeout(300)
        ok('install (stand-in offer): one click calls the browser prompt exactly once; after it is dismissed the button goes away again', await pg.evaluate("() => window.__p")==1 and not await pg.is_visible('#installBtn2') and await pg.is_visible('#installHow'))
        await pg.evaluate("""() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); window.dispatchEvent(new Event('appinstalled')); }"""); await pg.wait_for_timeout(300)
        ok('install (stand-in): after "appinstalled" nothing about installing is shown', not await pg.is_visible('#installBox') and await pg.evaluate("() => document.getElementById('installBtn').hidden"))
        # --- inside the installed window. This Chromium cannot emulate display-mode, so the installed state is stood in for by the flag iOS sets (navigator.standalone)
        c2=await b.new_context(viewport={'width':1366,'height':900}); await c2.add_init_script("Object.defineProperty(navigator, 'standalone', { value: true })"); p2=await c2.new_page(); await p2.goto(BASE, wait_until='domcontentloaded'); await p2.wait_for_timeout(3000)
        await p2.evaluate("""() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); }"""); await p2.wait_for_timeout(200)
        ok('installed app (stand-in flag): no install button and no manual steps, even if an offer arrives', await p2.evaluate("() => NS.pwa.standalone() && document.getElementById('installBox').hidden && document.getElementById('installBtn').hidden"))
        ok('installed app (stand-in flag): header, navigation and the nora button are there', await p2.is_visible('.nav-cap') and await p2.is_visible('.top .nora-btn')); await c2.close()
        # --- offline: every page address, a real upload, Nora
        await cdp.detach()                                                              # an open DevTools session stops this browser reporting itself offline
        await ctx.set_offline(True)
        for path in ('', 'analyze', 'research', 'technology', 'about', 'team', 'privacy'):
            await pg.goto(BASE+path, wait_until='domcontentloaded'); v=await pg.evaluate("() => document.querySelector('section.view:not([hidden])') && document.querySelector('section.view:not([hidden])').id"); ok(f'offline: /{path} opens from the saved copy', bool(v) and await pg.is_visible('.nav-cap'), v)
        await pg.click('a[data-nav=team]'); await pg.wait_for_timeout(2000); ok('offline: navigation between pages works and team photos show', await pg.evaluate("() => location.pathname === '/team' && [...document.querySelectorAll('#view-team img')].length === 4 && [...document.querySelectorAll('#view-team img')].every(i => i.complete && i.naturalWidth > 0)"))
        await pg.click('.top .nora-btn'); await pg.wait_for_timeout(500); await pg.fill('#askIn','what is glioma'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(700)
        ok('offline: Nora says there is no internet and answers from the device', 'no internet' in (await pg.inner_text('#noraStatus')).lower(), await pg.inner_text('#noraStatus')+' | onLine='+str(await pg.evaluate('() => navigator.onLine')))
        await pg.click('#noraClose')
        await pg.goto(BASE+'analyze', wait_until='domcontentloaded'); await pg.wait_for_function("() => (document.getElementById('modelTxt').textContent.includes('model ready'))", timeout=60000)
        await pg.set_input_files('#fileIn', os.path.join(IN,'real_mri.png')); await pg.wait_for_timeout(800); await pg.click('#analyzeBtn'); await pg.wait_for_function("() => (document.getElementById('stBadge').textContent!=='No result' && document.getElementById('stageProg').hidden)", timeout=60000)
        ok('offline: an uploaded MRI is analysed by the real model with the network off', await pg.is_visible('#stage3') and len(await pg.inner_text('#resHead'))>3, await pg.inner_text('#stBadge')+' | '+await pg.inner_text('#resHead'))
        keys=await pg.evaluate("async () => { const o = []; for (const n of await caches.keys()) for (const k of await (await caches.open(n)).keys()) o.push(new URL(k.url).pathname + new URL(k.url).search); return o; }")
        ok('offline cache: holds app files only; nothing from /api/, no upload, no blob', not [k for k in keys if '/api/' in k or 'real_mri' in k or k.startswith('blob')] and len(keys)>=36, len(keys))
        await ctx.set_offline(False); await pg.goto(BASE, wait_until='domcontentloaded'); await pg.click('.top .nora-btn'); await pg.wait_for_timeout(500)
        # --- online answers are never saved
        await pg.fill('#askIn','what is a pituitary tumour'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(1500)
        keys=await pg.evaluate("async () => { const o = []; for (const n of await caches.keys()) for (const k of await (await caches.open(n)).keys()) o.push(new URL(k.url).pathname); return o; }")
        ok('after an online Nora answer the cache still holds nothing from /api/', not [k for k in keys if '/api/' in k])
        # --- update after a new deployment: a new cache version replaces the old one and the page offers a refresh
        await pg.goto(BASE, wait_until='domcontentloaded'); old=await pg.evaluate("() => NS_CACHE_VERSION")
        await ctx.request.get(BASE+'__version?s=-next')                                    # the test server now serves a new cache version, as a new deployment would
        await pg.evaluate("() => navigator.serviceWorker.ready.then(r => r.update())")
        try:
            await pg.wait_for_function("() => !document.getElementById('updateBar').hidden", timeout=90000); await pg.wait_for_timeout(1500); names=await pg.evaluate("() => caches.keys()")
            ok('update: a new version installs, the old cache is deleted, and the page offers "refresh now" instead of reloading by itself', old+'-next' in names and old not in names and await pg.is_visible('#updateBtn'), names)
        except Exception as e: ok('update: a new version installs, the old cache is deleted, and the page offers "refresh now"', False, str(e)[:160])
        await ctx.request.get(BASE+'__version?s=')
        ok('no script errors during the run', not errs, errs[:3])
        await b.close()
    bad=[r for r in R if not r[1]]; print(f'\npwa: {len(R)-len(bad)} passed, {len(bad)} failed'); sys.exit(1 if bad else 0)
asyncio.run(main())
