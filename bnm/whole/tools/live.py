import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        for w,h,n in ((1200,760,"l1"),(390,780,"l2")):
            pg=await b.new_page(viewport={"width":w,"height":h}); er=[]; pg.on("pageerror",lambda e:er.append(str(e))); pg.on("console",lambda m:er.append(m.text) if m.type=="error" else None)
            await pg.goto("http://localhost:8821/simulator/whole/live.html"); await pg.wait_for_timeout(9000); print(await pg.inner_text("#ro")); print("overflow",await pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
            if n=="l1":
                r=await pg.evaluate("""()=>{const {B,W}=LIVE;const g=W.GRIPS[0];LIVE.go(W.T.c1_so0+1);while(B.t<g.t0+4)B.step(50);const o=B.ids.find(q=>q.p.id===g.part),z1=B.pose(o)[2];B.cut.A=1;const t=B.t;let n=0;while(B.t<t+.25){B.step(5);n++}const z2=B.pose(o)[2];B.cut.A=0;LIVE.draw();return [g.part,z1,z2]}"""); print("held at, after vacuum off",r)
                await pg.click("#play")
            await pg.screenshot(path=f"/home/claude/work/p15/{n}.png"); print(er[:3]); await pg.close()
        await b.close()
asyncio.run(main())
