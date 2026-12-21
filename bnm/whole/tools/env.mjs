import fs from "fs"; import path from "path"; import { createRequire } from "module"; const require=createRequire(import.meta.url);
const dir=process.argv[2], gd=process.argv[3]||dir; const W=require(path.resolve(dir,"whole_core.js"));
const G=JSON.parse(fs.readFileSync(path.join(gd,"whole_geom.json")));
W.init(G,JSON.parse(fs.readFileSync(path.join(dir,"bake.json"))));
const A=JSON.parse(fs.readFileSync(path.join(dir,"arm.json")));
const f32=(s)=>{const b=Buffer.from(s,"base64");return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
const P={};for(const n in A.parts){const p=f32(A.parts[n].p),o=[];for(let i=0;i<p.length;i+=27)o.push([p[i],p[i+1],p[i+2]]);P[n]=o;}
const T=W.T, a=G.forms.parent.a, env={}, envF={}, envY={}; let nf=0;
const add=(E,x,z)=>{const b=Math.round(x/0.04);E[b]=Math.max(E[b]??-9,z);};
for(let t=0;t<T.end;t+=30){const S=W.state(t);for(const k in S.arms){const ar=S.arms[k]; if(!"ABCDE".includes(k))continue; const q=ar.q, isF=Math.hypot(q[0]-W.FOLD[0],q[1]-W.FOLD[1],q[2]-W.FOLD[2])<0.02, isL=ar.low>0.5; if(isL)continue;
  const L=W.linkMats(W.tailArmBase(),q); nf++;
  for(const n in P){const M=L[n];if(!M)continue;for(const p of P[n]){const x=M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],y=M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],z=M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]; const xb=a-x; add(isF?envF:env,xb,z); const bb=Math.round(xb/0.04); if(!isF){envY[bb]=Math.max(envY[bb]??0,Math.abs(y));}}}
  const tp=ar.fk.tip; }}
const ks=[...new Set([...Object.keys(env),...Object.keys(envF)])].map(Number).sort((x,y)=>x-y);
console.log("frames",nf); for(const b of ks) console.log((b*0.04).toFixed(2),"work max z",env[b]!==undefined?(env[b]*1e3).toFixed(0):"-","fold",envF[b]!==undefined?(envF[b]*1e3).toFixed(0):"-","|y|",envY[b]!==undefined?(envY[b]*1e3).toFixed(0):"-");
