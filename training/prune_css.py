"""Finds CSS rules whose selectors match nothing in the page (in any state the app can reach) and removes them.
A rule is kept if ANY of its selectors matches the DOM, or mentions a class that JavaScript adds at run time."""
import asyncio, re, sys, json
from playwright.async_api import async_playwright
DYN = ['.in','.anim','.zoomed','.mode-','.over','.busy','.done','.ready','.available','.uncertain','.unable','.pass','.warn','.fail','.pending','.msg','.hb','.verdict','.good','.bad','.tbl','.thumb','.badge','.btn','.who','.live','.on','.top','.sr','.empty','.note','.row','.danger','.sm','.ic','[aria-','[hidden]',':lang','[lang','.off',':root','html','body','*','::','.l2','.fine','.muted','.link','.toast','.stack','.checks','.dist','.nt-bars','.qgrid','.log','.exp-res']
def split_rules(css):
    out=[]; i=0; n=len(css)
    while i<n:
        j=css.find('{',i)
        if j<0: out.append(('raw',css[i:])); break
        head=css[i:j]; depth=1; k=j+1
        while k<n and depth: depth+= (css[k]=='{') - (css[k]=='}'); k+=1
        out.append(('rule',head,css[j+1:k-1])); i=k
    return out
async def main(write):
    css=open('site/css/styles.css').read()
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(bypass_csp=True); await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(1500)
        async def alive(sel):
            sel=re.sub(r'/\*.*?\*/','',sel,flags=re.S).strip()
            keep=False
            for s in sel.split(','):
                s=s.strip()
                if not s: continue
                if any(d in s for d in DYN): return True
                base=re.sub(r':(hover|focus-visible|focus|active|disabled|first-child|last-child|nth-child\([^)]*\)|not\([^)]*\)|before|after)','',s)
                try:
                    if await pg.evaluate("(s)=>!!document.querySelector(s)", base): return True
                except Exception: return True
            return keep
        removed=[]; out=[]
        for r in split_rules(css):
            if r[0]=='raw': out.append(r[1]); continue
            head,body=r[1],r[2]; h=head.strip()
            comment=''; m=re.match(r'^(\s*(/\*.*?\*/\s*)*)',head,flags=re.S); comment=m.group(1); sel=head[len(comment):]
            if sel.strip().startswith('@keyframes') or sel.strip().startswith('@font'): out.append(head+'{'+body+'}'); continue
            if sel.strip().startswith('@'):
                inner=[]; 
                for q in split_rules(body):
                    if q[0]=='raw': inner.append(q[1]); continue
                    if await alive(q[1]): inner.append(q[1]+'{'+q[2]+'}')
                    else: removed.append(sel.strip()[:30]+' > '+q[1].strip()[:60])
                if ''.join(inner).strip(): out.append(comment+sel+'{'+''.join(inner)+'}')
                continue
            if await alive(sel): out.append(head+'{'+body+'}')
            else: removed.append(sel.strip()[:80]); out.append(comment)
        await b.close()
    new=''.join(out); new=re.sub(r'\n{3,}','\n\n',new)
    print('rules removed:',len(removed),'| size',len(css),'->',len(new)); print('\n'.join(removed[:400]))
    if write: open('site/css/styles.css','w').write(new)
asyncio.run(main('--write' in sys.argv))
