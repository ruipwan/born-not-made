import fs from "fs"; import path from "path"; import { createRequire } from "module"; const require=createRequire(import.meta.url);
const W=require(path.resolve(".","whole_core.js")); const G=JSON.parse(fs.readFileSync("whole_geom.json")); W.init(G,JSON.parse(fs.readFileSync("bake.json")));
const A=JSON.parse(fs.readFileSync("arm.json")); const f32=(s)=>{const b=Buffer.from(s,"base64");return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
const Fp=G.forms.parent,a=Fp.a,tip=Fp.xt,pt=Fp.port,WX=pt.wo_x,LD=Fp.lid;
const tab=(T)=>(x)=>{ if(x<=WX[0])return T[0]; if(x>=WX[WX.length-1])return T[T.length-1]; let i=1; while(WX[i]<x)i++; return T[i-1]+(T[i]-T[i-1])*(x-WX[i-1])/(WX[i]-WX[i-1]); };
const wo=(x)=>x<=LD.x0||x>=tip?0:tab(pt.wo_w)(x), lo=tab(pt.slab_lo), hi=tab(pt.slab_hi), sh=(x)=>LD.r-Math.sqrt(LD.r*LD.r-Math.min(x*x,0.97*LD.r*LD.r));
for(const qd of JSON.parse(process.argv[2])){const q=qd.map(v=>v*Math.PI/180),L=W.linkMats(W.tailArmBase(),q);let wf=[9],wr=[9];
 for(const n in A.parts){const p=f32(A.parts[n].p),M=L[n];if(!M)continue;for(let i=0;i<p.length;i+=9){const x=M[0]*p[i]+M[4]*p[i+1]+M[8]*p[i+2]+M[12],y=M[1]*p[i]+M[5]*p[i+1]+M[9]*p[i+2]+M[13],z=M[2]*p[i]+M[6]*p[i+1]+M[10]*p[i+2]+M[14];
  for(let d=0;d<=0.9;d+=0.004){const xb=a-x+d;if(xb>=tip)break;if(xb<LD.x0){if(xb>-LD.x0){const c=z-sh(xb);if(c<wf[0])wf=[c,n,xb,y,z,d];}continue;}
   if(Math.abs(y)>wo(xb)-0.004){const l=lo(xb),h=hi(xb),c=z<(l+h)/2?l-z:z-h;if(c<wr[0])wr=[c,n,xb,y,z,d,wo(xb),l,h];}}}}
 console.log(qd.join(","),"floor",wf.map(v=>typeof v=="number"?+v.toFixed(3):v).join(" "),"| rim",wr.map(v=>typeof v=="number"?+v.toFixed(3):v).join(" "));}
