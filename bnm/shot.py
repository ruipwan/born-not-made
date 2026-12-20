import sys,asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        for name,url,wait,js in [
          ("dw_side","simulator/doublewall/?q=low",7000,"window.BNM&&(BNM.setAuto(false),BNM.go('dock',0))"),
          ("dw_tail","simulator/doublewall/?q=low",7000,"window.BNM&&(BNM.setAuto(false),BNM.go('dock',0),BNM.setCam('tailcam',true))"),
          ("lin","simulator/lineage/?v=hybrid6",9000,None)]:
            pg=await b.new_page(viewport={"width":1280,"height":800}); errs=[]
            pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto("http://localhost:8770/"+url); await pg.wait_for_timeout(wait)
            if js:
                await pg.evaluate(js); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f"shots/{name}.png"); print(name,errs[:2]); await pg.close()
        await b.close()
asyncio.run(main())
