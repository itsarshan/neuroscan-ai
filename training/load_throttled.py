import asyncio, sys, json
from playwright.async_api import async_playwright
async def main(port, label):
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':900}); t0=asyncio.get_event_loop().time()
        await pg.goto(f'http://localhost:{port}/', wait_until='domcontentloaded', timeout=180000)
        fcp=await pg.evaluate("new Promise(r=>{const f=()=>{const e=performance.getEntriesByName('first-contentful-paint')[0]; e?r(Math.round(e.startTime)):setTimeout(f,50)}; f()})")
        await pg.wait_for_function("() => document.getElementById('modelTxt').textContent.includes('model ready')", timeout=300000); ready=await pg.evaluate('Math.round(performance.now())')
        await pg.wait_for_function("() => document.getElementById('pvMs').textContent.includes('ms')", timeout=120000); first=await pg.evaluate('Math.round(performance.now())')
        print(json.dumps({label: dict(first_contentful_paint_ms=fcp, model_ready_ms=ready, first_real_result_ms=first)})); await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2]))
