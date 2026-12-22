import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=await b.new_page(viewport={"width":1000,"height":700}); errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
        await pg.goto("http://localhost:8801/simulator/whole/index.html?q=low&step=1"); await pg.wait_for_timeout(4000)
        r=await pg.evaluate("""()=>{const o=[];let last='';BNM.setAuto(true);BNM.setText(true);for(let i=0;i<=60;i++){TL.T=Math.min(TL.total-0.2,TL.total*i/60);BNM.step(1,0.02);if(CAM!==last){o.push((TL.T).toFixed(0)+'s '+CAM);last=CAM}}for(const t of ['checks','parts','feed','growth']){document.querySelector('[data-tab='+t+']').click();const x=document.querySelector('#props').innerText;o.push(t+' '+x.length+(/undefined|NaN/.test(x)?' BAD':''))}o.push(/undefined|NaN/.test(document.querySelector('#ro').innerText)?'RO BAD':'ro ok');return o}""")
        print(r); print("errs",errs[:5]); await b.close()
asyncio.run(main())
