import fs from 'fs'; import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const dir='/home/claude/born-not-made/simulator/whole/';
const W=require(dir+'whole_core.js'); const G=JSON.parse(fs.readFileSync(dir+'whole_geom.json')); W.init(G,JSON.parse(fs.readFileSync(dir+'bake.json')));
const A=JSON.parse(fs.readFileSync(dir+'arm.json'));
const f32=(s)=>{const b=Buffer.from(s,'base64');return new Float32Array(b.buffer,b.byteOffset,b.length/4)};
const L=W.linkMats(W.tailArmBase(),W.FOLD); const env={};
for(const n in A.parts){const p=f32(A.parts[n].p), m=L[n]; if(!m) continue; for(let i=0;i<p.length;i+=3){const x=m[0]*p[i]+m[4]*p[i+1]+m[8]*p[i+2]+m[12], y=m[1]*p[i]+m[5]*p[i+1]+m[9]*p[i+2]+m[13], z=m[2]*p[i]+m[6]*p[i+1]+m[10]*p[i+2]+m[14]; const d=Math.round(-x/0.02)*0.02; const e=env[d.toFixed(2)]=env[d.toFixed(2)]||{zt:-9,zb:9,w:0}; e.zt=Math.max(e.zt,z); e.zb=Math.min(e.zb,z); e.w=Math.max(e.w,Math.abs(y));}}
console.log('FOLD envelope by d (m behind face): top, bottom, halfwidth'); for(const k of Object.keys(env).sort((a,b)=>a-b)) console.log(k, env[k].zt.toFixed(3), env[k].zb.toFixed(3), env[k].w.toFixed(3));
const f=W.fkArm(W.FOLD,0); console.log('fk',JSON.stringify(f).slice(0,300), 'base',W.tailArmBase().slice(12,15), Object.keys(L));
