"""End-to-end browser tests for NeuroScan AI (Playwright + Chromium). Run a static server on the site folder first:
   node training/dev_server.js 8765 --fake-groq      (in the project folder)     then     python3 training/run_browser_tests.py"""
import asyncio, json, sys, os, subprocess
from playwright.async_api import async_playwright
BASE='http://localhost:8765/'; IN=os.path.join(os.path.dirname(__file__),'test-images'); OUT=__import__('tempfile').mkdtemp(prefix='neuroscan-tests-'); R=[]
def ok(name, cond, info=''): R.append((name, bool(cond), info)); print(('PASS ' if cond else 'FAIL ')+name+(' | '+str(info) if info else ''), flush=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1366,'height':900}, accept_downloads=True); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        reqs=[]; pg.on('request', lambda r: reqs.append((r.method, r.url, len(r.post_data or ''), r.post_data or '')))
        # stand-in speech engines: this browser has no audio or microphone, so these record what the app ASKS them to do
        await ctx.add_init_script(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stubs.js'))
        txt=lambda s: pg.inner_text(s)
        async def done(): await pg.wait_for_function("() => (document.getElementById('stBadge').textContent!=='No result' && document.getElementById('stageProg').hidden)", timeout=60000)
        async def upload(name): await pg.set_input_files('#fileIn', os.path.join(IN,name)); await pg.wait_for_timeout(700)
        # --- overview + live preview
        await pg.goto(BASE, wait_until='domcontentloaded')
        await pg.wait_for_function("() => (document.getElementById('pvMs').textContent.includes('ms'))", timeout=90000)
        ok('overview: preview shows a real model result', 'glioma' in (await txt('#pvHead')).lower(), await txt('#pvHead')+' / '+await txt('#pvMs'))
        await pg.wait_for_timeout(4300); await pg.screenshot(path=OUT+'/home.png', full_page=True)
        await pg.click('a[data-nav=technology]'); await pg.wait_for_timeout(1200); ok('routing: the navigation opens /technology without reloading', await pg.evaluate("location.pathname")=='/technology' and await pg.is_visible('#view-technology'))
        ok('technology: ScanGuard demo shows a real sharpness score', (await txt('#sgScore')).isdigit(), await txt('#sgScore')+' | '+await txt('#sgVerdict'))
        await pg.fill('#sgBlur','85'); await pg.dispatch_event('#sgBlur','input'); ok('technology: blurring the sample stops the reading', 'too blurred' in await txt('#sgVerdict'), await txt('#sgScore'))
        ok('technology: NeuroTrust demo, confident', 'prediction available: glioma' in await txt('#ntVerdict'))
        await pg.fill('#ntMix','50'); await pg.dispatch_event('#ntMix','input'); ok('technology: NeuroTrust demo, ambiguous scores abstain', 'exact classification is uncertain' in await txt('#ntVerdict'))
        ok('technology: NeuroEdge shows the model loaded on this device', 'loaded on this device' in await txt('#edgeModel'), await txt('#edgeModel'))
        await pg.click('a[data-nav=home]'); await pg.wait_for_timeout(600)
        await pg.click('[data-pv=notumor]'); await pg.wait_for_function("() => (document.getElementById('pvHead').textContent.includes('No tumor'))", timeout=30000); ok('home: experience switches sample with a real result', True, await txt('#pvTop'))
        for w in (1440,1280,768,390):
            await pg.set_viewport_size({'width':w,'height':900}); await pg.wait_for_timeout(350); sw=await pg.evaluate('document.documentElement.scrollWidth'); ok(f'home at {w}px: no sideways scroll', sw<=w, sw); await pg.screenshot(path=OUT+f'/home_{w}.png')
        await pg.set_viewport_size({'width':1366,'height':900})
        # --- studio: samples
        await pg.goto(BASE+'#studio'); await pg.wait_for_timeout(300)
        ok('studio: stage 1 only (upload); no results or viewer shown yet', await pg.is_visible('#drop') and not await pg.is_visible('#stage3') and not await pg.is_visible('#stage2'))
        exp={'glioma':'Glioma','meningioma':'Meningioma','pituitary':'Pituitary','notumor':'No tumor pattern'}
        for k,v in exp.items():
            if await pg.is_visible('#newBtn'): await pg.click('#newBtn'); await pg.wait_for_timeout(200)
            await pg.click(f'[data-sample={k}]'); await done()
            ok(f'sample {k}: prediction available = {v}', (await txt('#stBadge')).lower()=='prediction available' and v.lower() in (await txt('#resHead')).lower() and await pg.is_visible('#stage3'), await txt('#resHead')+' | '+await txt('#s1Val')+' | '+await txt('#ntMs'))
        ok('ScanGuard: 8 checks listed, all pass on sample', await pg.locator('#checks li.pass').count()==8, await pg.locator('#checks li').count())
        await pg.click('#newBtn'); await pg.click('[data-sample=meningioma]'); await done(); await pg.wait_for_timeout(900)
        ok('stage 3: viewer and results side by side', await pg.evaluate("(()=>{const a=document.querySelector('.st3-view').getBoundingClientRect(),b=document.querySelector('.st-res').getBoundingClientRect();return a.right<b.left&&a.width>b.width})()"))
        await pg.screenshot(path=OUT+'/studio.png', full_page=True)
        # --- viewer controls
        for m in ['original','side','overlay']:
            await pg.click(f'[data-mode={m}]'); ok(f'viewer mode {m}', m in await pg.get_attribute('#stage','class'))
            if m=='side': await pg.locator('.st3-view').screenshot(path=OUT+'/side.png')
        await pg.click('#zoomIn'); await pg.click('#zoomIn'); ok('zoom in', (await txt('#zoomTxt'))=='156%', await txt('#zoomTxt'))
        await pg.click('#zoomReset'); ok('reset view', (await txt('#zoomTxt'))=='100%')
        await pg.fill('#opacity','30'); await pg.dispatch_event('#opacity','input'); ok('opacity slider', '0.3' in (await pg.get_attribute('#stage','style')))
        # --- stability test
        await pg.locator('.acc summary').nth(1).click(); await pg.click('#stabBtn'); await pg.wait_for_selector('#stabOut .verdict', timeout=60000)
        ok('stability test: 3 readings + verdict', await pg.locator('#stabOut tbody tr').count()==3, (await txt('#stabOut .verdict'))[:110]); ok('stability shown in NeuroTrust', (await pg.text_content('#ntStab')) in ('consistent','inconsistent'), await txt('#ntStab'))
        # --- PDF
        async with pg.expect_download() as d: await pg.click('#pdfBtn')
        dl=await d.value; await dl.save_as(OUT+'/report.pdf'); txtp=subprocess.run(['pdftotext','-layout',OUT+'/report.pdf','-'],capture_output=True,text=True).stdout; info=subprocess.run(['pdfinfo',OUT+'/report.pdf'],capture_output=True,text=True).stdout; imgs=subprocess.run(['pdfimages','-list',OUT+'/report.pdf'],capture_output=True,text=True).stdout.count('jpeg')
        need=['NeuroScan AI','Report ID','Meningioma','Class score distribution','NeuroTrust','ScanGuard input validation','Inference time','Model version','NS-MNV2-1.0','not a medical diagnostic device','Stability test']
        ok('PDF: opens, has 2 embedded images and every required section', 'Pages:' in info and imgs==2 and all(n.lower() in txtp.lower() for n in need), 'missing: '+str([n for n in need if n.lower() not in txtp.lower()])+' | images '+str(imgs)+' | '+[l for l in info.split(chr(10)) if 'Pages' in l][0])
        ok('PDF: no signature, diagnosis or treatment wording', not any(w in txtp.lower() for w in ['signature','signed by','diagnosed with','treatment plan','prescri']))
        ok('PDF report downloaded', os.path.getsize(OUT+'/report.pdf')>20000, dl.suggested_filename+' '+str(os.path.getsize(OUT+'/report.pdf'))+' bytes')
        # --- ScanGuard rejections
        cases=[('chest_xray_heldout.jpg',True,'Brain MRI check'),('chest_ct_heldout.jpg',True,'Brain MRI check'),('photo_a.jpg',True,'Brain MRI check'),('photo_grey.jpg',True,'Brain MRI check'),('blank.png',False,'Image content'),('blurred_mri.jpg',False,'Sharpness'),('tiny_mri.png',False,'Resolution'),('corrupt.jpg',False,'File integrity'),('notes.jpg',False,'File format'),('scan.gif',False,'File format')]
        for name,needs_run,label in cases:
            await upload(name)
            if needs_run: await pg.click('#analyzeBtn'); await done()
            st=await txt('#stBadge'); failed=await pg.locator('#checks li.fail b').all_inner_texts(); dist=await pg.locator('#dist div').count()
            ok(f'ScanGuard rejects {name}', st.lower()=='unable to analyze' and label in failed and dist==0 and 'no reading given' in await txt('#anHead') and not await pg.is_visible('#stage3'), f'{st} | failed: {failed} | class bars shown: {dist}')
        await upload('uncertain_mri.jpg'); await pg.click('#analyzeBtn'); await done()
        ok('NeuroTrust: a real ambiguous scan gives Uncertain prediction with reasons', (await txt('#stBadge')).lower()=='uncertain prediction' and await pg.is_visible('#stage3') and 'Exact classification is uncertain' in await txt('#resDetail') and await pg.locator('#reasons li').count()>=1, (await txt('#reasons')).replace('\n',' ; '))
        await pg.click('#newBtn'); await upload('stage1_uncertain.jpg'); await pg.click('#analyzeBtn'); await done()
        ok('NeuroTrust: a real scan with a tumor score between the thresholds is uncertain at stage 1', (await txt('#stBadge')).lower()=='uncertain prediction' and (await txt('#s1Tag'))=='uncertain' and 'between the decision thresholds' in await txt('#reasons'), await txt('#s1Val'))
        await pg.click('#newBtn')
        await upload('real_mri.png'); ok('upload: analyze button enabled, no auto-run', await pg.is_enabled('#analyzeBtn') and 'ready' in await txt('#anHead') and await pg.is_visible('#stage2'))
        await pg.click('#analyzeBtn'); await done(); ok('uploaded PNG MRI analyzed', 'glioma' in (await txt('#resHead')).lower(), await txt('#resHead'))
        # --- compare
        await pg.locator('.acc summary').nth(2).click(); await pg.click('#cmpSamples'); await pg.wait_for_selector('#cmpOut .verdict', timeout=90000)
        ok('compare: 4 rows + agreement line', await pg.locator('#cmpOut tbody tr').count()==4, await txt('#cmpOut .verdict'))
        await pg.set_input_files('#cmpIn', [os.path.join(IN,x) for x in ['real_mri.png','photo_a.jpg','blank.png']]); await pg.wait_for_function("() => (document.querySelectorAll('#cmpOut tbody tr').length===3)", timeout=90000)
        ok('compare: mixed files, unusable ones marked Unable', await pg.locator('#cmpOut .badge.unable').count()==2, await pg.locator('#cmpOut .badge').all_inner_texts())
        await pg.locator('#cmpOut [data-open]').first.click(); await pg.wait_for_timeout(500); ok('compare: Open loads the scan in the viewer', 'glioma' in (await txt('#resHead')).lower())
        # --- nora: the assistant panel, with Groq replaced by the stand-in in training/dev_server.js --fake-groq
        import json as _j, urllib.request as _u
        srv=lambda path: _u.urlopen(BASE+path).read().decode()
        nposts=lambda: len([r for r in reqs if r[0]=='POST'])
        before=srv('__last')
        await pg.click('.st-export [data-nora-open]'); await pg.wait_for_timeout(700); last=lambda: pg.locator('#askLog .msg.a').last.inner_text()
        ok('nora: "ask nora" opens the panel and explains this result on the device', await pg.is_visible('#nora') and 'glioma' in (await last()).lower() and 'answered on this device' in await last(), (await last())[:90])
        ok('nora: explaining the result sent nothing to the server', nposts()==0 and srv('__last')==before)
        ok('nora: status shows online answers by openai/gpt-oss-20b', 'openai/gpt-oss-20b' in await txt('#noraStatus'), await txt('#noraStatus'))
        ok('nora: the rest of the page is inert while the panel is open', await pg.evaluate("document.getElementById('main').inert && document.activeElement.id==='askIn'"))
        for i in range(9): await pg.locator('#qgrid button').nth(i).click()
        ok('nora: 9 quick questions answered on the device, no request', await pg.locator('#askLog .msg.a').count()>=11 and nposts()==0)
        await pg.click('#nora [data-lang=hi]'); await pg.locator('#qgrid button').nth(1).click(); ok('nora: Hindi quick answer', 'ग्लियोमा' in await last())
        await pg.fill('#askIn','MRI मशीन कैसे काम करती है?'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(900); body=_j.loads(srv('__last'))['body']
        ok('nora: a typed Hindi question goes online and the server asks for Devanagari', 'STAND-IN ANSWER हिंदी' in await last() and 'Devanagari' in body['messages'][0]['content'], (await last())[:70])
        await pg.click('#nora [data-lang=hg]'); await pg.fill('#askIn','MRI aur CT mein kya farak hai?'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(900); body=_j.loads(srv('__last'))['body']
        ok('nora: Hinglish question, and the conversation so far is sent as context', 'STAND-IN ANSWER hinglish turn 3' in await last() and [m['role'] for m in body['messages']]==['system','user','assistant','user'], [m['role'] for m in body['messages']])
        await pg.click('#nora [data-lang=en]'); await pg.fill('#askIn','what does this prediction mean?'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(500); n1=nposts()
        ok('nora: a typed question about the result is answered on the device, not sent', 'answered on this device' in await last() and n1==2, n1)
        await pg.fill('#askIn','what is the capital of france'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(900); body=_j.loads(srv('__last'))['body']; flat=_j.dumps(body['messages'][1:]).lower()
        ok('nora: online answer is labelled, formatted safely (bold and bullets, no raw markup)', 'online answer' in await last() and await pg.locator('#askLog .msg.a').last.locator('li').count()==2 and await pg.locator('#askLog .msg.a').last.locator('strong').count()==1 and '**' not in await last())
        ok('nora: the result explained on the device is not in the history sent to Groq', 'pattern match' not in flat and 'most similar' not in flat and 'tumor score' not in flat and len(body['messages'])==6, len(body['messages']))
        sent=[_j.loads(r[3]) for r in reqs if r[0]=='POST']
        ok('nora: every request holds only "lang", "messages" and the page name', all(sorted(s.keys())==['lang','messages','page'] and s['page'] in ('home','analyze','research','technology','about','team','privacy') for s in sent) and len(sent)==3, [sorted(s.keys()) for s in sent])
        srv('__mode?m=fail'); await pg.fill('#askIn','tell me about the weather'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(900)
        ok('nora: when the online service fails she answers from the device and says so', 'I can explain' in await last() and 'did not answer' in await txt('#noraStatus'), await txt('#noraStatus'))
        srv('__mode?m=ok'); await pg.uncheck('#noraOnline'); np=nposts(); await pg.fill('#askIn','privacy kaise safe hai?'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(400)
        ok('nora: with online answers switched off nothing is sent and the built-in notes answer', nposts()==np and 'inside your browser' in await last() and 'are off' in await txt('#noraStatus'), await txt('#noraStatus'))
        await pg.check('#noraOnline'); await pg.wait_for_timeout(500); ok('nora: switching online answers back on reconnects', 'openai/gpt-oss-20b' in await txt('#noraStatus'), await txt('#noraStatus'))
        await pg.click('#noraNew'); ok('nora: new chat clears the conversation', await pg.locator('#askLog .msg').count()==1 and await pg.evaluate('NS_debug.nora.convo.length')==0)
        await pg.keyboard.press('Escape'); ok('nora: Escape closes the panel and returns focus', await pg.is_hidden('#nora') and await pg.evaluate("!document.getElementById('main').inert && document.activeElement.hasAttribute('data-nora-open')"))
        # --- interface languages
        await pg.locator('.acc summary').nth(0).click(); await pg.locator('.acc summary').nth(3).click(); await pg.click('#view-studio [data-lang=hi]'); await pg.wait_for_timeout(300)
        hi=[await txt('#stBadge'), await txt('#resHead'), await txt('#resDetail'), await txt('#pdfBtn'), await pg.locator('.acc summary').nth(0).inner_text(), await pg.locator('#checks3 li').nth(3).inner_text()]
        dev=lambda t: any('\u0900'<=c<='\u097f' for c in t)
        ok('Hindi interface: status, result, button, section title and ScanGuard checks are in Devanagari', all(dev(x) for x in hi), ' | '.join(hi)[:170])
        await pg.click('#speakBtn'); sp=await pg.evaluate('window.__spoken.slice(-1)[0]'); ok('read aloud (stubbed engine): Hindi text requested with a Hindi voice', sp and dev(sp['text']) and sp['lang']=='hi-IN', str(sp)[:120])
        await pg.click('#view-studio [data-lang=hg]'); await pg.wait_for_timeout(200); ok('Hinglish interface', 'karo' in await txt('#pdfBtn') and 'milta hai' in await txt('#resDetail'), await txt('#resDetail'))
        await pg.click('#view-studio [data-lang=en]'); await pg.wait_for_timeout(200); await pg.click('#speakBtn'); sp=await pg.evaluate('window.__spoken.slice(-1)[0]')
        ok('read aloud (stubbed engine): English result sentence requested', sp and 'glioma' in sp['text'].lower() and 'not a diagnosis' in sp['text'] and sp['lang']=='en-IN', str(sp)[:140])
        await pg.evaluate("() => { window.__say = ['what is glioma']; }"); await pg.click('.nora-btn'); await pg.wait_for_timeout(500); nq=await pg.locator('#askLog .msg.u').count(); await pg.click('#micBtn'); await pg.wait_for_timeout(1000); sp=await pg.evaluate('window.__spoken.slice(-1)[0]')
        ok('voice input (stubbed recogniser): a spoken question is asked, answered online and the answer is read aloud', await pg.locator('#askLog .msg.u').count()==nq+1 and 'what is glioma' in await last() and sp and 'STAND-IN ANSWER' in sp['text'] and '**' not in sp['text'], str(sp)[:90])
        await pg.locator('#askLog .msg.a').last.locator('.who button').click(); ok('read aloud: the Listen button under an answer speaks it', len(await pg.evaluate('window.__spoken'))>=4)
        await ctx.set_offline(True); await pg.wait_for_timeout(300); np=nposts(); await pg.fill('#askIn','what is meningioma'); await pg.press('#askIn','Enter'); await pg.wait_for_timeout(500)
        ok('nora offline: status says no internet and the question is answered from the device', 'no internet' in await txt('#noraStatus') and 'meninges' in (await last()).lower() and nposts()==np, await txt('#noraStatus'))
        await ctx.set_offline(False); await pg.wait_for_timeout(600); await pg.click('#noraClose')
        for v in ('home','research','technology','about','team','privacy'):
            await pg.evaluate('v => NS_debug.go(v)', v); await pg.wait_for_timeout(300); await pg.click('.nora-btn'); await pg.wait_for_timeout(300); vis=await pg.is_visible('#nora'); await pg.click('#noraShade', position={'x':20,'y':300}); ok(f'nora: opens from the navigation on {v} and closes on a click outside', vis and await pg.is_hidden('#nora'))
        await pg.click('header a[data-nav=studio]'); await pg.wait_for_timeout(300); ok('routing: the open scan survives visiting five other pages', await pg.is_visible('#stage3') and 'glioma' in (await txt('#resHead')).lower())
        # --- privacy: what left the browser so far
        base=BASE.rstrip('/'); posts=[r for r in reqs if r[0]!='GET']; ext=[r for r in reqs if not r[1].startswith(base) and 'fonts.g' not in r[1] and not r[1].startswith('blob:') and not r[1].startswith('data:')]
        ok('privacy: the only non-GET requests are chat messages to /api/ask', len(posts)>=4 and all(r[1].endswith('/api/ask') for r in posts), [(r[0],r[1][-30:],r[2]) for r in posts][:6])
        ok('privacy: those requests carry chat text only (no image data, no result fields, each under 4 KB)', all(r[2]<4000 and 'data:image' not in r[3] and 'base64' not in r[3] and 'reading' not in r[3] and 'confidence' not in r[3] and 'tumorProbability' not in r[3] for r in posts), max(r[2] for r in posts) if posts else 0)
        ok('privacy: no request to any third party except the font host', not ext, [r[1][:60] for r in ext][:3])
        ok('privacy: no uploaded image bytes in any request body', all(r[2]<1000 for r in reqs))
        url_before=await pg.evaluate('window.NS_debug.cur && window.NS_debug.cur.url')
        await pg.locator('.acc summary').nth(4).click(); h=await pg.locator('#hist .hb').count(); ok('session history lists scans', h>=3, h)
        await pg.click('#clearBtn'); ok('clear session resets everything', await pg.is_visible('#drop') and await pg.locator('#hist .hb').count()==0 and await pg.is_visible('#stage1'))
        st=await pg.evaluate("""async (u)=>{let alive=true; try{await fetch(u)}catch(e){alive=false}
          const srcs=['imgA','imgB','prevImg'].map(i=>document.getElementById(i).getAttribute('src')); const dbs=indexedDB.databases?await indexedDB.databases():[];
          const keys=[]; for(const n of await caches.keys()){for(const r of await (await caches.open(n)).keys()) keys.push(new URL(r.url).pathname)}
          return {alive,srcs,ls:Object.keys(localStorage),ss:Object.keys(sessionStorage),dbs:dbs.length,cached:keys,cur:window.NS_debug.cur}}""", url_before)
        ok('session deletion: the uploaded image URL is revoked and no image element still points to it', url_before and url_before.startswith('blob:') and st['alive'] is False and st['srcs']==[None,None,None] and st['cur'] is None, str(st['srcs']))
        ok('session deletion: nothing about the scan in localStorage, sessionStorage or IndexedDB', set(st['ls'])<={'ns-lang','ns-nora-online','ns-usage','ns-voice-ok'} and st['ss']==[] and st['dbs']==0, str(st['ls']))
        ok('session deletion: the offline cache holds only app files, never an uploaded image', all(('real_mri' not in k and 'uncertain' not in k and 'photo' not in k) for k in st['cached']), str(len(st['cached']))+' cached files')
        # --- research + about
        await pg.goto(BASE+'#research'); await pg.click('#benchBtn'); await pg.wait_for_function("() => (document.getElementById('benchOut').textContent.includes('median'))", timeout=60000)
        await pg.wait_for_function("() => (document.getElementById('rsWait').hidden)", timeout=60000); cells=await pg.evaluate("(()=>{const c=document.getElementById('rsGrid'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=new Set();for(let i=0;i<d.length;i+=4*997)s.add(d[i]);return s.size})()")
        ok('research: fig. 06 draws the real 7 x 7 Grad-CAM values for a sample', cells>4 and (await txt('#rsCls'))=='meningioma', await txt('#rsCls'))
        figs=await pg.evaluate("[document.querySelectorAll('#rs2 .fig-svg circle').length, document.querySelectorAll('.cmx circle').length, document.querySelectorAll('.arch-svg rect').length]"); ok('research: dataset unit chart (303 dots), confusion matrix and architecture diagram are present', figs[0]==303 and figs[1]==13 and figs[2]>=8, figs)
        nums=await txt('#view-research'); ok('research: verified figures shown unchanged', all(x in nums for x in ['98.5','89.7','99.0','94.3','455','408 of 455','3,264','237','2,118','26 of 47','154 of 154','21 of 21','119 of 120','409 of 455']), [x for x in ['98.5','89.7','99.0','94.3','408 of 455','3,264','237','2,118','26 of 47','154 of 154','21 of 21','119 of 120','409 of 455'] if x not in nums])
        ok('research: benchmark measured', True, (await txt('#benchOut')).replace('\n',' ')); await pg.screenshot(path=OUT+'/research.png', full_page=True)
        await pg.goto(BASE+'#about'); ok('about page: nine sections, four team members, repository link', await pg.is_visible('#view-about') and not await pg.is_visible('#view-home') and await pg.locator('#view-about .rs').count()==9 and await pg.locator('#view-about a[href="/team"]').count()==1 and await pg.locator('#view-about a[href="https://github.com/itsarshan/neuroscan-ai"]').count()==1); await pg.screenshot(path=OUT+'/about.png', full_page=True)
        # --- dark mode + mobile
        await pg.goto(BASE+'#analyze'); ok('nav: #analyze opens the studio', await pg.is_visible('#view-studio'))
        await pg.click('[data-sample=pituitary]'); await done(); await pg.wait_for_timeout(900); await pg.screenshot(path=OUT+'/studio_new.png')
        await pg.set_viewport_size({'width':390,'height':800}); await pg.wait_for_timeout(400)
        for v in ['home','studio','research','about']:
            await pg.goto(BASE+'#'+v); await pg.wait_for_timeout(300); w=await pg.evaluate('document.documentElement.scrollWidth'); ok(f'mobile {v}: no sideways scroll', w<=390, w)
        for mw in (360,414):
            await pg.set_viewport_size({'width':mw,'height':800}); bad=[]
            for v in ['home','analyze','research','about']:
                await pg.goto(BASE+'#'+v); await pg.wait_for_timeout(250); w=await pg.evaluate('document.documentElement.scrollWidth')
                if w>mw: bad.append((v,w))
            ok(f'mobile {mw}px: no sideways scroll on any screen', not bad, bad)
        await pg.set_viewport_size({'width':390,'height':800}); await pg.goto(BASE+'#analyze')
        if await pg.is_visible('#newBtn'): await pg.click('#newBtn')
        await pg.click('[data-sample=glioma]'); await done(); await pg.wait_for_timeout(600)
        ok('mobile: a finger on the viewer still scrolls the page (touch-action pan-y)', (await pg.evaluate("getComputedStyle(document.querySelector('.pane-b')).touchAction"))=='pan-y')
        w=await pg.evaluate('document.documentElement.scrollWidth'); ok('mobile: results stage has no sideways scroll', w<=390, w); await pg.click('#newBtn')
        await pg.goto(BASE+'#studio'); await pg.screenshot(path=OUT+'/mobile_studio.png', full_page=True)
        await pg.goto(BASE+'#home'); await pg.wait_for_timeout(300); fab=await pg.is_visible('.nora-btn') and await pg.locator('.nora-fab').count()==0 and await pg.evaluate("() => { const r = document.querySelector('.nora-btn').getBoundingClientRect(); return r.right <= innerWidth && r.top < 80; }"); await pg.click('.nora-btn'); await pg.wait_for_timeout(400)
        box=await pg.evaluate("(()=>{const n=document.getElementById('nora'),r=n.getBoundingClientRect(),f=document.getElementById('askForm').getBoundingClientRect();return [Math.round(r.width),n.scrollWidth,Math.round(f.bottom),innerHeight,document.documentElement.scrollWidth]})()")
        ok('mobile: the black nora button stays in the header and the panel fills the screen without overflow', fab and box[0]==390 and box[1]<=390 and box[2]<=box[3] and box[4]<=390, box); await pg.screenshot(path=OUT+'/mobile_nora.png'); await pg.click('#noraClose')
        await pg.set_viewport_size({'width':1366,'height':900})
        # --- offline
        await pg.goto(BASE+'#studio'); 
        try:
            await pg.wait_for_function("() => (document.getElementById('offTxt').textContent==='yes, ready')", timeout=60000); ok('offline: app reports Offline ready', True)
            await ctx.set_offline(True); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function("() => (document.getElementById('modelTxt').textContent.includes('model ready'))", timeout=60000)
            ok('offline: page and model load with the network disabled', True, await txt('#modelTxt')); ok('offline: status chip says Offline', (await txt('#netTxt'))=='offline')
            await pg.click('[data-sample=glioma]'); await done(); ok('offline: inference works on a sample', 'glioma' in (await txt('#resHead')).lower(), await txt('#resHead')+' | '+await txt('#ntMs'))
            async with pg.expect_download() as d2: await pg.click('#pdfBtn')
            dl2=await d2.value; await dl2.save_as(OUT+'/report_offline.pdf'); ok('offline: PDF report is generated with the network disabled', os.path.getsize(OUT+'/report_offline.pdf')>20000, str(os.path.getsize(OUT+'/report_offline.pdf'))+' bytes')
            await pg.locator('.acc summary').nth(1).click(); await pg.click('#stabBtn'); await pg.wait_for_selector('#stabOut .verdict', timeout=60000); ok('offline: stability test runs with the network disabled', True)
            await ctx.set_offline(False)
        except Exception as e: ok('offline mode', False, str(e)[:200])
        ok('no uncaught page errors', not errs, errs[:3])
        await b.close()
    bad=[r for r in R if not r[1]]; print(f'\n{len(R)-len(bad)} of {len(R)} checks passed'); json.dump([dict(name=a,passed=b,info=str(c)) for a,b,c in R], open(OUT+'/results.json','w'), indent=1); sys.exit(1 if bad else 0)
asyncio.run(main())
