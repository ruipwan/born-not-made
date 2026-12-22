import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=await b.new_page(viewport={"width":1000,"height":700}); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto("http://localhost:8821/simulator/whole/index.html?q=high&step=1"); await pg.wait_for_timeout(4000)
        for n,e,pos,tg in [("z1","T.as0+10",(-.75,.9,.5),(-.77,1.44,.12)),("z2","T.pod_up",(-.2,.8,.45),(-.4,1.44,.1))]:
            await pg.evaluate("([e])=>{const B=BNM,T=WC.T;B.setAuto(false);B.at(eval(e)/3600);B.step(1,.02);B.setCam('close');B.settle();B.step(1,.02)}",[e])
            await pg.evaluate("([p,t])=>{R3.controls.target.set(...t);R3.camera.position.set(...p);R3.camera.lookAt(...t);CAMMOVE=false;CAMSNAP=false;BNM.step(1,.001)}",[pos,tg]); await (await pg.query_selector("#vp")).screenshot(path=f"/home/claude/work/p21/{n}.png")
        print(errs[:3]); await b.close()
asyncio.run(main())
