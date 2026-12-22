import asyncio, sys, json
from playwright.async_api import async_playwright
port,out=sys.argv[1],sys.argv[2]; V=json.loads(sys.argv[3])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=await b.new_page(viewport={"width":1500,"height":1050}); errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto(f"http://localhost:{port}/simulator/whole/index.html?q=high&step=1"); await pg.wait_for_timeout(5000)
        for name,t,pos,tg,fov in V:
            await pg.evaluate("""([t,p,g,f])=>{const T=WC.T;BNM.setAuto(false);BNM.at(eval(t)/3600);BNM.setCam('overview');BNM.settle();BNM.step(2,0.02);CAMMOVE=false;CAMSNAP=false;R3.controls.minDistance=0.01;const h=WC.HOME;R3.camera.position.set(h.x+p[0],h.y+p[1],p[2]);R3.controls.target.set(h.x+g[0],h.y+g[1],g[2]);R3.camera.fov=f;R3.camera.near=0.01;R3.camera.updateProjectionMatrix();BNM.step(1,0.02);}""",[t,pos,tg,fov])
            await (await pg.query_selector("#vp")).screenshot(path=f"{out}/{name}.png")
        print("errs",errs[:3]); await b.close()
asyncio.run(main())
