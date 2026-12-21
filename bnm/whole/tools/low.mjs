import fs from "fs"; import path from "path"; import { createRequire } from "module"; const require=createRequire(import.meta.url);
const dir=process.argv[2], gd=process.argv[3];
const W=require(path.resolve(dir,"whole_core.js"));
const G=JSON.parse(fs.readFileSync(path.join(gd,"whole_geom.json"))),BAKE=JSON.parse(fs.readFileSync(path.join(dir,"bake.json")));
W.init(G,BAKE);
const A=JSON.parse(fs.readFileSync(path.join(dir,"arm.json")));
const f32=(s)=>{const b=Buffer.from(s,"base64");return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
const D=Math.PI/180, Fp=G.forms.parent, a=Fp.a, tip=Fp.xt, pt=Fp.port, WX=pt.wo_x;
const tab=(T)=>(x)=>{ if(x<=WX[0])return T[0]; if(x>=WX[WX.length-1])return T[T.length-1]; let i=1; while(WX[i]<x)i++; return T[i-1]+(T[i]-T[i-1])*(x-WX[i-1])/(WX[i]-WX[i-1]); };
const wo=(x)=>x<=a||x>=tip?0:tab(pt.wo_w)(x), lo=tab(pt.slab_lo), hi=tab(pt.slab_hi), roof=tab(pt.roof_in), sh=(x)=>0.105*Math.pow(Math.min(Math.abs(x)/a,1),Fp.p_arc);
function pts(q){const L=W.linkMats(W.tailArmBase(),q),out=[];for(const n in A.parts){const p=f32(A.parts[n].p),M=L[n];if(!M)continue;for(let i=0;i<p.length;i+=9)out.push([M[0]*p[i]+M[4]*p[i+1]+M[8]*p[i+2]+M[12],M[1]*p[i]+M[5]*p[i+1]+M[9]*p[i+2]+M[13],M[2]*p[i]+M[6]*p[i+1]+M[10]*p[i+2]+M[14]]);}
 const fk=W.fkArm(q,0); for(let z=fk.tip[2];z<=fk.H[2]+0.052;z+=0.004)for(const dx of (z<fk.H[2]?[-0.0035,0.0035]:[-0.015,0.015]))out.push([fk.H[0]+dx,0,z]); return [out,fk];}
for(const [y,j1,j2] of JSON.parse(process.argv[4])){const q=[y*D,j1*D,j2*D],[P,fk]=pts(q);
 let top=-9,under=9,rim=9,floor=9,cross=0,worst=null;
 for(const [x,yy,z] of P){top=Math.max(top,z);let sg0=0;
  for(let d=0;d<=0.9;d+=0.004){const xb=a-x+d; if(xb>=tip) break;
   if(xb<a){ if(xb>-a) floor=Math.min(floor,z-sh(xb)); under=Math.min(under,0.54-z); sg0=0; continue; }
   if(Math.abs(yy)<0.03) under=Math.min(under,roof(xb)-z);
   if(Math.abs(yy)>wo(xb)-0.004){const l=lo(xb),h=hi(xb),c=z<(l+h)/2?l-z:z-h,sg=z>(l+h)/2?1:-1; if(c<rim){rim=c;worst=[x,yy,z,d,xb,wo(xb),l,h].map(v=>+v.toFixed(3));} if(sg0&&sg!==sg0)cross++; sg0=sg;} else sg0=0; } }
 console.log(y,j1,j2,"top",(top*1e3).toFixed(0),"tip z",(fk.tip[2]*1e3).toFixed(0),"reach",(fk.tip[0]*1e3).toFixed(0),"| under",(under*1e3).toFixed(1),"rim",(rim*1e3).toFixed(1),"floor",(floor*1e3).toFixed(1),"cross",cross,JSON.stringify(worst));}
