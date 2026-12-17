// The same partner and each newly assembled four-axis arm continue to
// the next prepared bath. Coordinates are local to the departing cuff.
import {childMotion} from './descend.mjs?v=shared4'
import {partnerMotion} from './partner-run.mjs?v=shared4'
import {solveTip} from './reach.mjs?v=fold1'
import {linkageNodes} from './linkage.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
import {gelLevel,sharedTrace} from './twins.mjs?v=shared4'

const {cos,sin,PI,min,max}=Math
const lerp=(a,b,t)=>a+(b-a)*t
const phase=(x,a=0,b=1)=>{
  const u=min(1,max(0,(x-a)/(b-a)))
  return u*u*u*(10+u*(-15+6*u))
}
const rz=a=>[0,0,sin(a/2),cos(a/2)]
export const pitch=1.8
export const shellDock=.80
const hold=[.123,0,.130]
const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))

// Follow the original Tail Copy file, including its travel strokes and
// absolute extrusion counter. These are schematic lanes through a Z-fold.
export function readFold(lines) {
  let t=0,layer=0,e=0,p=null
  const moves=[]
  for(const line of lines){
    if(line.startsWith('; layer'))layer++
    if(!/^G[01] /.test(line))continue
    const fields=Object.fromEntries(line.split(' ').slice(1).map(s=>[s[0],Number(s.slice(1))]))
    const {X,Y,Z,F,E=e}=fields,tip=[X/1000,Y/1000,Z/1000]
    const length=p?Math.hypot(...tip.map((v,i)=>v-p[i])):0
    const dt=length*60000/F
    moves.push({a:p??tip,b:tip,t,end:t+dt,e0:e,e1:E,wet:E>e,line,layer})
    e=E;p=tip;t+=dt
  }
  if(!moves.length||!Number.isFinite(t))throw Error('Tail Copy path unavailable')
  return {moves,time:t,layers:layer,extrusion:e}
}
function atFold(path,f){
  const time=f*path.time
  let i=0,j=path.moves.length-1
  while(i<j){const m=(i+j)>>1;if(path.moves[m].end<time)i=m+1;else j=m}
  const move=path.moves[i],{a,b,t,end,e0,e1,layer}=move
  const u=end>t?(time-t)/(end-t):0
  return {i,move,tip:mix(a,b,u),e:lerp(e0,e1,u),layer}
}
function hand(c,p,ext){
  Object.assign(c,solveTip(p,ext,0,ext))
  c.crank=clearanceCrank(c.wrist)
}
// Keep the cup high until the needle is over the first bead. Lift
// straight away from the last bead before retreating to the air port.
function printFold(c,path,f){
  const u=min(1,max(0,(f-.12)/.80))
  const r=c.pass.stroke=atFold(path,u),p=r.tip,high=[p[0],p[1],.112]
  const across=phase(f,0,.06)-phase(f,.965,1)
  const down=phase(f,.06,.12)-phase(f,.92,.965)
  const q=mix(mix(hold,high,across),p,down)
  hand(c,q,down)
  r.flow=r.move.wet&&f>=.12&&f<=.92
  r.tip=q
  c.pass.ink=r.e/path.extrusion
  // The file contains equally spaced layer centres, at 2.7 to 77.5 mm.
  c.pass.clip=c.pass.ink?lerp(.0005,.0797,c.pass.ink):0
  c.pass.kf=0
}
function moveChild(c,J,motion){
  const {root,q}=motion,[x,y,a]=root,h=a+q[0],A=J.arm
  const loc=(u,v,z)=>[x+u*cos(h)-v*sin(h),y+u*sin(h)+v*cos(h),z]
  const r=A.SF+A.L1*sin(q[1])+A.L2*cos(q[2])+A.STEM_F
  const z=J.base[2]+A.SZ+A.L1*cos(q[1])-A.L2*sin(q[2])+A.HEAD_BOT
  const s=Math.SQRT1_2,t=(h+PI)/2
  const rot=[cos(t)*s,sin(t)*s,sin(t)*s,cos(t)*s]
  const assign=(id,p,orientation)=>Object.assign(c.physics[id],{p,q:orientation})
  c.nroot=root;c.cq=q;c.origin=loc(r,0,z);c.heading=h
  c.link.a=loc(.022,0,.132);c.link.heading=h+2*PI;c.link.rotation=rot
  assign('base',[x,y,J.base[2]],rz(a))
  assign('link',c.link.a,rot).articulation=linkageNodes(J,q[1],q[2])
  assign('yoke',c.mate.yoke=loc(.024,0,.103),rz(h+PI))
  assign('left',c.fab.drives[1]=loc(.022,-.066,.153),rz(h))
  assign('right',c.mate.drive=c.fab.drives[2]=loc(.022,.066,.153),rz(h))
  assign('wrist',c.origin,rz(h))
  c.fab.drives[0]=loc(.004,0,.076)
  c.physics.base.contact='Wheels'
  for(const v of Object.values(c.physics)){
    if(v.p[0]>.445){v.level=J.WL;v.fluid='water'}
  }
}

export function followGenerations(program,J,D,lines){
  const path=readFold(lines),park=program.stages.at(-1)
  const stages=[
    ['clear','Birth','Right cuff releases','The partner backs out and travels around the next head.',5,70],
    ['exit','Birth','First drive','The lower seal opens. The new arm rolls through the right cuff on its own wheels.',9,100],
    ['tail_print','Tail','Print the tail','The left arm prints the two folded skins in the vacated gel chamber.',15,path.time/.8],
    ['tail_cure','Tail','Cure in gel','The new arm waits on the glass. The partner docks at the next chamber.',3,60],
    ['tail_birth','Tail','Open the folds','Air opens the tail through the same cuff. The keel settles on the glass.',10,70],
    ['drivein','Dock','Seat the child','The child reverses through the opening and engages the two faces of the deck.',9,100],
    ['join','Dock','Take the next turn','The new arm turns with its tail and docks opposite the same partner.',11,120]
  ].map(([key,group,name,text,disp,real],i)=>({key,k:key,group,name,text,disp,real,
    pass:true,step:9+i,source:'fab',piece:'Linkage'}))
  function sample(stage,f){
    if(!stage.pass)return program.sample(stage,f)
    const c=program.sample(park,1),b=c.mate,k=stage.key
    const motion=childMotion(J,k,f),[x,y,h]=motion.root
    const pass=c.pass={...motion,gate:0,ink:0,kf:-1,clip:1,tail:null}
    b.red=partnerMotion(J,k,f)
    b.fab.docked=k==='clear'?f===0:k==='tail_cure'?f===1:stage.step>12
    moveChild(c,J,motion)
    if(k==='exit')pass.gate=phase(f,0,.12)-phase(f,.88,1)
    if(k==='tail_print')printFold(c,path,f)
    if(k==='tail_cure')Object.assign(pass,{kf:0,ink:1})
    if(k==='tail_birth'){
      pass.gate=phase(f,0,.12)-phase(f,.77,.93)
      const kf=pass.kf=131*phase(f,.065,.95)
      pass.ink=1
      pass.released=phase(kf,54,77)
      const inject=phase(f,0,.13)-phase(f,.32,.49)
      hand(c,mix(hold,[.118,0,.081],inject),0)
      c.air=inject>.98
      if(kf>=113)pass.tail=[shellDock,0,PI]
    }
    if(k==='drivein'||k==='join'){
      pass.ink=pass.released=1
      pass.tail=motion.mounted?[x-J.base[0]*cos(h),y-J.base[0]*sin(h),h]:[shellDock,0,PI]
    }
    // Tail Copy's E is a relative progress counter. Take actual material
    // volume from the two skins, and let excess liquid spill over the lip.
    pass.released??=0
    pass.volume=(pass.ink-pass.released)*program.hydro.bareShell.parts[0].volume
    const level=k==='clear'?c.level:k==='exit'?lerp(c.level,gelLevel,phase(f,0,.12)):
      min(.088,gelLevel+pass.volume/program.area)
    c.level=c.z=b.level=level
    for(const v of Object.values(c.physics))if(v.fluid==='gel')v.level=level
    return c
  }
  return {...program,successions:stages,stride:pitch,foldPath:path,sample}
}

// Register the existing tail animation in the active chamber. The
// old clip sits 409.3 mm down its lane. Keep the packed shape intact
// until it clears the lower seal, then match the open, slotted deck.
export function launch(D,k){
  const out=phase(k,43,110),open=phase(k,79,113)
  const x=lerp(-D.fr[0].head[0],shellDock-D.newpose[0],out)
  return {x,open}
}
export function settleFold(J,O,k){
  if(k<40)return
  let keel=Infinity
  for(let i=2;i<O.length;i+=3)keel=min(keel,O[i])
  // The membrane is supported by gel at first. Once released, the
  // negative-buoyancy shell settles until its keel touches the floor.
  const dz=(J.tank.zf-keel)*phase(k,40,81)
  for(let i=2;i<O.length;i+=3)O[i]+=dz
}
export function fourTrace(program){
  const assembly=sharedTrace(program)
  const rows=['; FOUR GENERATIONS · shared double wall · schematic only',
    '; Repeat this local arm program at X = 0, 1800, 3600, 5400 mm. The fourth round ends at the wrist test.',
    assembly,'; Transfers after rounds I to III. Absolute local XYZ in metres, angles in radians.']
  for(const s of program.successions){
    rows.push('M0 ; '+s.name)
    if(s.key==='tail_print'){
      rows.push('; Tail Copy schematic · XYZ mm. New extrusion counter.','G92 E0')
      for(const {line,b} of program.foldPath.moves){
        const t=solveTip(b,1,0,1)
        rows.push(line+' ; Q '+[...t.q,t.wrist].map(x=>x.toFixed(6)).join(' '))
      }
    }else for(let i=0;i<=80;i++){
      const c=program.sample(s,i/80)
      rows.push('; '+(s.real*i/80).toFixed(3)+' B dock / child base / child joints '+
        [...c.mate.red,...c.nroot,...c.cq,c.cw].map(x=>x.toFixed(6)).join(' '))
    }
  }
  return rows.join('\n')+'\n'
}
