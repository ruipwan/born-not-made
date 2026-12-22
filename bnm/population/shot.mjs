import { createRequire } from "module"; const require=createRequire("/home/claude/bnm-society/"); let pw; for (const p of ["playwright","/usr/lib/node_modules/playwright","/usr/local/lib/node_modules/playwright","/opt/node22/lib/node_modules/playwright"]) { try { pw=require(p); break; } catch(e){} }
const base=process.argv[2]||"http://localhost:8833/simulator/population/", o="/mnt/user-data/outputs/bnm/population/";
const b=await pw.chromium.launch({args:["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
const run=async(name,vp,q,f)=>{const c=await b.newContext({viewport:vp,ignoreHTTPSErrors:true}),p=await c.newPage();p.on("console",m=>m.type()==="error"&&console.log(name,"CONSOLE",m.text(),m.location().url));p.on("pageerror",e=>console.log(name,"ERR",e.message));await p.goto(base+q);await p.waitForFunction(()=>window.__pop,null,{timeout:90000});await p.waitForTimeout(6000);if(f)await f(p);await p.screenshot({path:o+name+".png",timeout:120000});const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,__pop.sim().t/24,__pop.sim().all.length,__pop.fps()]);console.log(name,JSON.stringify(w));await c.close();};
const only=process.argv[3];const J={
 emp_start:()=>run("emp_start",{width:1300,height:800},""),
 emp_field:()=>run("emp_field",{width:1300,height:800},"?day=28"),
 emp_selected:()=>run("emp_selected",{width:1300,height:800},"?day=22",async p=>{await p.evaluate(()=>{const S=__pop.sim(),b=S.all.filter(b=>b.gen>=2&&b.log.length>=4&&b.home).pop();__pop.set({sel:b.id,speed:.25});});await p.waitForTimeout(9000);}),
 emp_result:()=>run("emp_result",{width:1300,height:1000},"",async p=>{await p.evaluate(()=>{__pop.set({play:false});document.querySelector("#how").scrollIntoView();});await p.waitForTimeout(500);}),
 emp_phone:()=>run("emp_phone",{width:390,height:844},"?day=10"),
 emp_phone2:()=>run("emp_phone2",{width:390,height:844},"?day=10",async p=>{await p.evaluate(()=>{__pop.set({play:false});document.querySelector("#how").scrollIntoView();});}),
 lap:()=>run("emp_lap",{width:1300,height:800},"?day=1",async p=>{await p.evaluate(()=>{__pop.set({play:false});const S=__pop.sim();let n=0;while(!S.all.some(b=>b.kind==="newborn"&&b.lap>S.t+.2&&b.lap<S.t+.5)&&n++<3000)S.step();for(const b of S.all)S.byId.set(b.id,b);const b=S.all.filter(b=>b.kind==="newborn"&&b.lap>S.t+.2).pop();__pop.set({sel:b.parent});});await p.waitForTimeout(9000);})};
for(const k in J)if(!only||only.split(",").includes(k))await J[k]();await b.close();
