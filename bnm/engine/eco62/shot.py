import asyncio,sys
from playwright.async_api import async_playwright
T=[float(v) for v in sys.argv[2].split(',')];OUT=sys.argv[1];CAM=sys.argv[3] if len(sys.argv)>3 else None
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':1100,'height':900});er=[]
    pg.on('pageerror',lambda e:er.append(str(e)[:300]));pg.on('console',lambda m:er.append(m.text[:300]) if m.type=='error' else None)
    await pg.goto("http://localhost:8765/simulator/whole-eco62/",wait_until='load');await pg.wait_for_timeout(9000)
    for i,t in enumerate(T):
        r=await pg.evaluate("""([t,c])=>{STEPPED=true;if(c)document.querySelector(`[data-cam="${c}"]`).click();BNM.at(t);for(let i=0;i<2;i++)tick(1.5);const u=R3.renderer.domElement.toDataURL('image/jpeg',.85);return [['A','B','C'].map(k=>OBJ.tails[k].arm.eco.F?WHOLE_ECO.tipErr(k).toFixed(2):'-').join(' '),u]}""",[t,CAM]);import base64;open(f'{OUT}_{i}.jpg','wb').write(base64.b64decode(r[1].split(',')[1]));print(t,'tip err mm',r[0],flush=True)
    print(er[:5]);await b.close()
asyncio.run(main())
