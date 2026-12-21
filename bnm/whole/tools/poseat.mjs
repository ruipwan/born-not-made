import fs from "fs"; import path from "path"; import { createRequire } from "module"; const require=createRequire(import.meta.url);
const dir=process.argv[2]; const W=require(path.resolve(dir,"whole_core.js"));
W.init(JSON.parse(fs.readFileSync(path.join(dir,"whole_geom.json"))),JSON.parse(fs.readFileSync(path.join(dir,"bake.json"))));
const T=W.T; console.log(JSON.stringify(Object.fromEntries(["hp0","hp1","bi0","air0","fill1","s1a","draw0","draw1","free","bBack","ntOut","ntDock","end"].map(k=>[k,+(T[k]/3600).toFixed(3)]))));
for(const h of process.argv.slice(3)){const S=W.state(+h*3600),f=(p)=>p?[p.x.toFixed(2),p.y.toFixed(2),p.yaw.toFixed(2)].join(","):"-";
 console.log(h,"P",f(S.P),"N3",S.nb.N3?f(S.nb.N3.pose)+" "+S.nb.N3.mode+" f"+S.nb.N3.f.toFixed(2):"-","B",f(S.tails.B),"N",f(S.tails.N),"D",f(S.tails.D));}
