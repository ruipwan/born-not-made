// the first birth of many families: how often does it slip out at the first push, how often at the second?
import fs from "fs"; import { createRequire } from "module"; const L = createRequire(import.meta.url)("../line_run.js"); const [a,b]=process.argv.slice(2).map(Number);
const mod=await WebAssembly.compile(fs.readFileSync(new URL("../line.wasm",import.meta.url))); const imp={}; for(const i of WebAssembly.Module.imports(mod))(imp[i.module]??={})[i.name]=()=>0; const w=(await WebAssembly.instantiate(mod,imp)).exports; let r=new L.Run(w,a);
for(let s=a;s<=b;s++){ if(s>a)r.reset(s); let n=0; while(r.stage!=="joined"&&n++<60*110&&r.ok())r.tick(); console.log(s,JSON.stringify(r.log[0]||"none"),"ok",r.ok(),"t",r.t.toFixed(0)); }
