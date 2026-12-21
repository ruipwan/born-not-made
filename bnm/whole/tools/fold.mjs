import fs from 'fs'; import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const dir='/home/claude/born-not-made/simulator/whole/';
const W=require(dir+'whole_core.js'); const G=JSON.parse(fs.readFileSync(dir+'whole_geom.json')); W.init(G,JSON.parse(fs.readFileSync(dir+'bake.json')));
const A=JSON.parse(fs.readFileSync(dir+'arm.json')); const K=G.tail.lean_k, hs=0.105, F=G.forms.parent;
const f32=(s)=>{const b=Buffer.from(s,'base64');return new Float32Array(b.buffer,b.byteOffset,b.length/4)};
const L=W.linkMats(W.tailArmBase(),W.FOLD); const prof=G.tail.prof; const P=F.P, m=F.m, nx=F.nx;
// inner roof of the head over a point: nearest station of the grid at the port end (row nx-1 .. ) : use the top line j=m-1 (x,z)
const roof=[]; for(let i=0;i<nx;i++) roof.push([P[(i*m+m-1)*3],P[(i*m+m-1)*3+2]]);
const roofAt=(xb)=>{let best=roof[0];for(const r of roof) if(Math.abs(r[0]-xb)<Math.abs(best[0]-xb)) best=r; return best[1]};
let zmax=-9, under=1e9, lowMargin=1e9, tailTop=1e9, n=0, beyond=0, side=1e9;
const fk=W.fkArm(W.FOLD,0); const pts=[];
for(const nme in A.parts){const p=f32(A.parts[nme].p), mm=L[nme]; if(!mm) continue; for(let i=0;i<p.length;i+=3){pts.push([mm[0]*p[i]+mm[4]*p[i+1]+mm[8]*p[i+2]+mm[12], mm[1]*p[i]+mm[5]*p[i+1]+mm[9]*p[i+2]+mm[13], mm[2]*p[i]+mm[6]*p[i+1]+mm[10]*p[i+2]+mm[14]]);}}
for(let z=fk.tip[2]; z<=fk.H[2]+0.052; z+=0.002) for(const dx of (z<fk.H[2]?[-0.0035,0.0035]:[-0.015,0.015])) pts.push([fk.H[0]+dx,0,z]);   // the tool head and the stem
for(const [x,y,z] of pts){ n++; zmax=Math.max(zmax,z); const plane=-K*(z-hs);   // x of the seam plane at this height, tail frame
  if(x>plane){ beyond++; const xb=F.a - x; under=Math.min(under, roofAt(xb)-z); if(z<hs) lowMargin=Math.min(lowMargin, -(x-plane)/Math.hypot(1,K)); }
  else { if(z<hs) lowMargin=Math.min(lowMargin,(plane-x)/Math.hypot(1,K)); let pr=prof[0]; for(const q of prof) if(Math.abs(q[0]-x)<Math.abs(pr[0]-x)) pr=q; if (x< -0.2) tailTop=Math.min(tailTop, pr[2]-z); side=Math.min(side, pr[3]-Math.abs(y)); } }
console.log(JSON.stringify({base:G.arm.base_tail, points:n, arm_top_mm:+(zmax*1000).toFixed(0), points_past_the_seam_plane:beyond, clear_under_head_roof_mm:+(under*1000).toFixed(1), clear_to_lower_face_below_sill_mm:+(lowMargin*1000).toFixed(1), clear_to_tail_side_mm:+(side*1000).toFixed(1), tip:fk.tip.map(v=>+v.toFixed(3)), port_top_mm:F.port.top_z_mm}));
