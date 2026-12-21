# usage: shoot2.py PORT out_prefix 'JSON steps' [w h] [query]
import sys, json, asyncio, time
from playwright.async_api import async_playwright
port, outp, steps = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
w = int(sys.argv[4]) if len(sys.argv) > 4 else 1280; h = int(sys.argv[5]) if len(sys.argv) > 5 else 800
qs = sys.argv[6] if len(sys.argv) > 6 else "q=low&step=1"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":w,"height":h})
        errs=[]
        pg.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error",) or (m.type=="warning" and "ReadPixels" not in m.text) else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR: "+str(e)))
        t0=time.time()
        await pg.goto(f"http://localhost:{port}/simulator/whole/index.html?{qs}", wait_until="load", timeout=60000)
        await pg.wait_for_function("window.BNM && BNM.state && BNM.state()", timeout=60000)
        print("loaded", round(time.time()-t0,1))
        for s in steps:
            if s[0]=="js":
                r = await pg.evaluate(s[1])
                if r is not None: print("js->", json.dumps(r)[:3000])
            elif s[0]=="wait": await pg.wait_for_timeout(s[1])
            elif s[0]=="shot":
                if len(s)>2 and s[2]=="vp": await pg.locator("#vp").screenshot(path=f"{outp}{s[1]}.png")
                else: await pg.screenshot(path=f"{outp}{s[1]}.png")
                print("shot", s[1], round(time.time()-t0,1))
        for e in errs[:12]: print(e[:600])
        await b.close()
asyncio.run(main())
