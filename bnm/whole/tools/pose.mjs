import fs from 'fs'; import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const dir='/home/claude/born-not-made/simulator/whole/'; const W=require(dir+'whole_core.js'); W.init(JSON.parse(fs.readFileSync(dir+'whole_geom.json')),JSON.parse(fs.readFileSync(dir+'bake.json')));
const f=(p)=>p?[p.x,p.y,p.yaw].map(v=>+(+v).toFixed(3)):null;
for(const h of process.argv.slice(2).map(Number)){const S=W.state(h*3600); console.log(h,'P',f(S.P),'tP',f(S.tails.P),'N3',S.nb.N3&&[S.nb.N3.mode,+S.nb.N3.f.toFixed(2),f(S.nb.N3.pose),S.nb.N3.gap,S.nb.N3.away], 'N',f(S.tails.N),'D',f(S.tails.D));}
const T=W.T; console.log(Object.fromEntries(Object.entries(T).filter(([k,v])=>typeof v==='number').map(([k,v])=>[k,+(v/3600).toFixed(3)])));
for(const h of process.argv.slice(2).map(Number)){const S=W.state(h*3600); console.log(h,'B',f(S.tails.B),'E',f(S.tails.E));}
console.log(JSON.stringify(W.TAILS.B.path.map(p=>[+(p.t/3600).toFixed(3),+p.pose.x.toFixed(2),+p.pose.y.toFixed(2)])));
