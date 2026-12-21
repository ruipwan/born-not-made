import sys, json, asyncio
from playwright.async_api import async_playwright
async def run(b, w, h, qs):
    pg = await b.new_page(viewport={"width":w,"height":h}); errs=[]
    pg.on("console", lambda m: errs.append(m.type+": "+m.text[:300]) if m.type=="error" or (m.type=="warning" and "ReadPixels" not in m.text and "GPU stall" not in m.text) else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR: "+str(e)[:300]))
    reqs=[]; pg.on("response", lambda r: reqs.append((r.url.split('/')[-1][:40], r.status)))
    await pg.goto(f"http://localhost:8812/simulator/whole/index.html{qs}", wait_until="load", timeout=60000)
    await pg.wait_for_function("window.BNM && BNM.state && BNM.state()", timeout=60000)
    await pg.evaluate("document.querySelector('[data-speed=\"4\"]').click()")
    out=[]
    for k in ('circuit','shells','birth','parenting','arm','next'):
        await pg.evaluate(f"BNM.go('{k}',0.3); document.getElementById('play').click()")   # go pauses; click resumes play with Auto camera
        await pg.wait_for_timeout(3200)
        out.append(await pg.evaluate("[CAM, +(STATE.t/3600).toFixed(2), BNM.quality()]"))
    ov = await pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    size = await pg.evaluate("performance.getEntriesByType('resource').reduce((a,r)=>a+(r.transferSize||r.encodedBodySize||0),0)")
    print(w,h,qs or '(default)', out, 'overflow', ov, 'bytes', size, 'bad', [r for r in reqs if r[1]>=400], 'errors', errs[:8])
    await pg.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        await run(b, int(sys.argv[1]), int(sys.argv[2]), sys.argv[3] if len(sys.argv)>3 else "")
        await b.close()
asyncio.run(main())
