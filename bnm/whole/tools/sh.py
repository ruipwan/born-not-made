import asyncio, sys, json
from playwright.async_api import async_playwright
port, out, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); shots=json.loads(sys.argv[5])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":W,"height":H}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(f"http://localhost:{port}/simulator/whole/index.html?q=high&step=1"); await pg.wait_for_timeout(5000); print(errs, await pg.inner_text("#ovStep"))
        if errs: await b.close(); return
        for name,cam,expr in shots:
            await pg.evaluate("([c,e])=>{const B=window.BNM,T=WC.T;B.setAuto(false);B.at(eval(e)/3600);B.step(1,0.02);B.setCam(c);B.settle();B.step(2,0.02);}",[cam,expr])
            el=await pg.query_selector("#vp"); await (el.screenshot(path=f"{out}/{name}.png",timeout=60000) if W>600 else pg.screenshot(path=f"{out}/{name}.png"))
        print("total display s", await pg.evaluate("TL.total"), await pg.evaluate("TL.stages.map(s=>s.name+' '+(s.d1-s.d0).toFixed(0)).join(', ')")); print("errs",errs[:6]); await b.close()
asyncio.run(main())
