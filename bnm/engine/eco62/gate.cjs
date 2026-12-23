// what stands round every arm at the times of its path, as the page has it: heads, parts, gel, growing print
const fs=require('fs');const R='/home/claude/born-not-made/simulator/';const J=f=>JSON.parse(fs.readFileSync(R+'whole/'+f));const W=require(R+'whole/whole_core.js');W.init(J('whole_geom.json'),J('bake.json'),J('birth.json'),J('birth_tail.json'));const T=W.T;
const D=JSON.parse(fs.readFileSync(R+'whole-eco62/eco_path.json')),out={};const only=process.argv[2]||'ABC';
let grown=0;const G=[];for(let t=T.lp0;t<T.lp1;t+=20){const S=W.state(t);for(const k of'AB')if(S.arms[k]&&S.arms[k].draw)grown=Math.max(grown,S.arms[k].tip[2]);G.push([t,grown])}const gr=t=>{if(t<T.lp0)return 0;if(t>=T.lp1)return 1;const i=Math.min(G.length-1,Math.floor((t-T.lp0)/20)+1);return G[i][1]};
for(const k of only){const P=D[k].t,ts=[];for(let i=0;i<P.length;i++){ts.push(P[i]);const a=P[i],b=P[i+1];if(!b)continue;const d=b-a;const n=d>3?Math.min(4000,Math.ceil(d/((k==='B'&&(a<17400||a>86000&&a<88000)&&d<4000)?2:30))):1;for(let j=1;j<n;j++)ts.push(a+d*j/n)}
 out[k]=ts.filter(t=>t<T.end).map(t=>{const S=W.state(t),tl=S.tails[k],a=S.arms[k];if(!tl)return null;const loc=(x,y)=>W.toLocal(tl,[x,y,0]);const heads=[['P',S.P],['Q',W.BENCH]];if(S.nb.N&&S.nb.N.mode==='free')heads.push(['N',S.nb.N.pose,S.nb.N.s]);
  const h=heads.map(([n,p,s])=>{const l=loc(p.x,p.y);return[n,+l[0].toFixed(5),+l[1].toFixed(5),+(p.yaw-tl.yaw).toFixed(5),+(s||1).toFixed(3),n==='N'?+(p.z||0).toFixed(4):0]}).filter(h=>Math.hypot(h[1],h[2])<1.0);
  const gp=W.GRIPS.find(g=>g.arm===k&&t>=g.t0-1e-6&&t<=g.t1+1e-6);
  const parts=S.parts.map(q=>{const l=W.toLocal(tl,q.w);return{id:q.p.id,g:t<T.lp1&&/^as_(turn|link|hang)/.test(q.p.id)?1:0,c:[l[0],l[1],q.w[2]].map(v=>+v.toFixed(5)),s:q.p.size,r:q.rot3,y:q.frame.yaw-tl.yaw,own:gp&&gp.part===q.p.id?1:0}}).filter(q=>Math.hypot(q.c[0],q.c[1])<0.6);
  const tails={};for(const m of'ABC')if(m!==k&&S.tails[m]){const l=W.toLocal(tl,[S.tails[m].x,S.tails[m].y,0]);if(Math.hypot(l[0],l[1])<1.3)tails[m]=[l[0],l[1],S.tails[m].yaw-tl.yaw]}
  return{t,h,parts,tails,grown:+gr(t).toFixed(4),grip:gp?gp.part:null,must:!!(a&&(a.draw||gp||a.press)),tip:a?a.tip:null,wet:(k==='A'||(k==='B'&&h[0]&&h.some(x=>x[0]==='Q'))?S.gelA:S.gel)}}).filter(Boolean);console.log(k,out[k].length)}
fs.writeFileSync('/tmp/eco/gate_'+only+'.json',JSON.stringify(out));
