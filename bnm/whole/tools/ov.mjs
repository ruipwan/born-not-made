import {createRequire} from "module";import fs from "fs";const require=createRequire(import.meta.url);const D="/home/claude/born-not-made/simulator/whole/";const W=require(D+"whole_core.js"),G=JSON.parse(fs.readFileSync(D+"whole_geom.json"));W.init(G,JSON.parse(fs.readFileSync(D+"bake.json")));const T=W.T;
// true outlines: spindle polygons sampled, min distance
const F=G.forms.parent;function head(p,s){const o=[];for(let i=0;i<=40;i++){const x=-1+i/20,w=.205*Math.sqrt(Math.max(0,1-Math.pow(Math.abs(x),2.3)));for(const g of[1,-1])o.push(W.toWorld(p,[s*x*.47,s*g*w,0]))}return o}
const pr=G.tail.prof;function tail(p){const o=[];for(const q of pr)for(const g of[1,-1])o.push(W.toWorld(p,[q[0],g*q[3],0]));return o}
function inside(p,s,q){const l=W.toLocal(p,q);const x=Math.abs(l[0])/(s*.47);return x<1?s*.205*Math.sqrt(1-Math.pow(x,2.3))-Math.abs(l[1]):-1}
let ep=[],on=null;let mx=[9,-9,9,-9];
for(let t=T.free;t<T.end;t+=20){const S=W.state(t),n=S.nb.N;let w=-1,who="";for(const[k,pts]of[["head",head(S.P,1)],["tailA",tail(S.tails.A)],["tailB",tail(S.tails.B)]]){if(k=="tailB"&&t>T.nd0)continue;for(const q of pts){const d=inside(n.pose,n.s,q);if(d>w){w=d;who=k}}}
for(const q of [...head(S.P,1),...tail(S.tails.A),...tail(S.tails.B),...head(n.pose,n.s)]){mx=[Math.min(mx[0],q[0]),Math.max(mx[1],q[0]),Math.min(mx[2],q[1]),Math.max(mx[3],q[1])]}
if(w>.001){if(!on){on={a:t,m:w,who};ep.push(on)}on.b=t;if(w>on.m){on.m=w;on.who=who}}else on=null}
console.log("extent",mx.map(v=>v.toFixed(2)));for(const e of ep){const x=W.LPLAN().EXC.map((x,i)=>e.a>=x.t0&&e.a<x.t1+300?`exc${i} +${(e.a-x.t0).toFixed(0)} / ${(e.a-x.t1).toFixed(0)}`:"").join("");console.log((e.a/3600).toFixed(3),(e.b/3600).toFixed(3),(e.m*1000).toFixed(0)+"mm",e.who,x)}
