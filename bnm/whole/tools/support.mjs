import {createRequire} from "module";import fs from "fs";const require=createRequire(import.meta.url);const D="/home/claude/born-not-made/simulator/whole/";const W=require(D+"whole_core.js"),G=JSON.parse(fs.readFileSync(D+"whole_geom.json"));W.init(G,JSON.parse(fs.readFileSync(D+"bake.json")));const T=W.T;
// what is under each part that nothing holds? gap between its underside and the surface that should carry it
const drawerTop=0.121, out={};
for(let t=0;t<T.hp0;t+=2){const S=W.state(t);const list=S.parts;
 for(const q of list){if(q.seg.carried)continue;const p=q.p,bot=q.pos[2]-p.size[2]/2;let sup=null,why="";
  if(q.seg.frame[0]==="t"){sup=drawerTop;why="drawer of tail "+q.seg.frame[1]}
  else if(q.seg.frame==="b1"){ // floor of the head, tray, sheet, sockets
   sup=G.forms.parent.lid.k*0+0;why="floor";
   for(const o of list){if(o===q||o.seg.carried||o.seg.frame!=="b1")continue;const top=o.pos[2]+o.p.size[2]/2;if(Math.abs(o.pos[0]-q.pos[0])<o.p.size[0]/2&&Math.abs(o.pos[1]-q.pos[1])<o.p.size[1]/2&&top<=bot+0.0015&&top>sup){sup=top;why=o.p.kind.split(",")[0].split(" for")[0]}}}
  const gap=(bot-sup)*1000,k=p.id.replace(/\d+/,"*")+" on "+why;const e=out[k]||(out[k]={min:9e9,max:-9e9,s:0,t0:t});e.min=Math.min(e.min,gap);e.max=Math.max(e.max,gap);e.s+=2}}
for(const k in out)console.log(k.padEnd(58),"gap mm",out[k].min.toFixed(2),"to",out[k].max.toFixed(2),"for",(out[k].s/60).toFixed(1),"min, from",(out[k].t0/60).toFixed(1),"min")
