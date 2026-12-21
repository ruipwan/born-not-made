# usage: python3 shoot.py PORT path out_prefix '[["js", "code"], ["wait", ms], ["shot","name"], ["size",w,h]]'
import sys, json, asyncio
from playwright.async_api import async_playwright
port, path, outp, steps = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        w,h = 1280,800
        for s in steps:
            if s[0]=="size": w,h=s[1],s[2]
        pg = await b.new_page(viewport={"width":w,"height":h})
        errs=[]
        pg.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error","warning") else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR: "+str(e)))
        await pg.goto(f"http://localhost:{port}/{path}", wait_until="load", timeout=60000)
        for s in steps:
            if s[0]=="js":
                r = await pg.evaluate(s[1]); 
                if r is not None: print("js->", json.dumps(r)[:4000])
            elif s[0]=="wait": await pg.wait_for_timeout(s[1])
            elif s[0]=="shot": await pg.screenshot(path=f"{outp}{s[1]}.png", full_page=(len(s)>2 and s[2]))
            elif s[0]=="click": await pg.click(s[1])
        for e in errs[:30]: print(e)
        await b.close()
asyncio.run(main())
