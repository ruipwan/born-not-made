// The same partner and each newly assembled four-axis arm continue to
// the next printed bath. Coordinates are local to the departing cuff.
import {childMotion} from './descend.mjs?v=shared8'
import {partnerMotion,pitch} from './partner-run.mjs?v=shared8'
import {solveTip} from './reach.mjs?v=fold1'
import {linkageNodes} from './linkage.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
import {sharedLoad} from './twins-shell.mjs?v=fixed3'
import {gelLevel,sharedTrace} from './twins.mjs?v=fixed3'

const {cos,sin,PI,min,max}=Math
const lerp=(a,b,t)=>a+(b-a)*t
const phase=(x,a=0,b=1)=>{
  const u=min(1,max(0,(x-a)/(b-a)))
  return u*u*u*(10+u*(-15+6*u))
}
const rz=a=>[0,0,sin(a/2),cos(a/2)]
export {pitch}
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
// Each arm's live valve is distinct from its cumulative material count.
export function toolMode(arm){
  if(arm.fab.vac)return 'vacuum'
  if(arm.air)return 'air'
  if(arm.pass?.stroke?.flow)return 'silicone'
  return arm.fab.head?.move?.wet?'structural ink':'closed'
}
// Keep the cup high until the needle is over the first bead. Lift
// straight away from the last bead before retreating to the air port.
function printFold(c,path,f,head=false){
  const u=min(1,max(0,(f-.12)/.80))
  // The two-arm job ends with the linkage. A alone owns both shell
  // paths. Do not advance an extrusion counter while B is still engaged.
  const b=c.mate
  if(!c.fab.docked||b.fab.docked||b.ext||b.fab.head||toolMode(b)!=='closed')
    throw Error('Shell printing requires A in the gel and B retracted')
  const r=c.pass.stroke=atFold(path,u),p=r.tip,high=[p[0],p[1],.112]
  r.arm='A'
  const across=phase(f,0,.06)-phase(f,.965,1)
  const down=phase(f,.06,.12)-phase(f,.92,.965)
  const q=mix(mix(hold,high,across),p,down)
  hand(c,q,down)
  r.flow=r.move.wet&&f>=.12&&f<=.92
  r.tip=q
  if(head){
    c.pass.dome.print=r.e/path.extrusion
    c.pass.dome.clip=c.pass.dome.print ? Math.min(.087,r.tip[2]+.00075) : 0
    return
  }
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

// Both cup and nozzle operate in the local frame of their own tail.
// The packet stays level in the gel, then settles to the glass as the
// partner tows it out. Inflation starts only after B has let go.
const berth=1.24, centre=.24, foldedX=.1875, travel=berth+centre-foldedX
function pull(c,J,f){
  const b=c.mate,p=c.pass,h=p.dome
  const out=phase(f,.20,.57),drop=phase(out,.11,.25)
  h.x=travel*out
  h.z=(J.tank.zf-.0037)*drop
  h.out=phase(h.x,.188,.333)
  h.open=phase(f,.685,.90)
  const seat=phase(f,0,.105)-phase(f,.137,.20)
  hand(c,mix(hold,[.132,0,.0785],seat),0)
  c.air=seat>.99999
  p.gate=phase(f,0,.11)-phase(out,.274,.39)
  const grasp=phase(f,0,.12)-phase(f,.57,.65)
  const retreat=phase(f,.635,.68),back=phase(f,.90,1)
  b.red=[.51+h.x+.1175*retreat-.20*back,0,PI]
  // The cup is eccentric by 28 mm. Keep its face on the same top
  // patch through the whole horizontal stroke, including the descent.
  const z=h.z+.0815
  const arm=solveTip(mix(hold,[.257,0,z],grasp),0,PI*grasp,-11/7*grasp,b.red)
  Object.assign(b,arm)
  // Lift the linkage slightly while passing the cap of the front pin.
  const arc=min(1,max(0,(b.wrist*180/PI-120)/45))
  b.crank=clearanceCrank(b.wrist)+.03*sin(PI*arc)**2
  b.fab.vac=grasp>.99999
  b.holding=b.fab.vac?'Head':null
}
export function followGenerations(program,J,D,lines,contours){
  const path=readFold(lines),headPath=readFold(contours),park=program.stages.at(-1)
  const shell=sharedLoad(J,program.hydro,program)
  const inkVolume=shell.volumes.wall-shell.volumes.air
  const stages=[
    ['clear','Exit','Right cuff releases','B backs away to give the child room to turn.',5,70],
    ['exit','Exit','First drive','The lower seal opens. The assembled arm leaves on its own wheels.',9,100],
    ['head_print','Head','Print the next head','A alone prints the folded double wall in the gel. B waits clear of the opening.',16,headPath.time/.8],
    ['head_cure','Head','Cure in gel','The folded skins stay in the bath. B rolls back to the open side.',5,57600],
    ['head_pull','Open','Release and inflate','A charges the folded cells. B takes the opposite end, draws the packet out and releases it on the glass.',21,310],
    ['head_clear','Open','Clear the new head','B backs away and circles the next set of drives. The empty head stays on the glass.',9,300],
    ['tail_print','Tail','Print the tail','A alone prints both tail skins in the same gel. B remains parked.',15,path.time/.8],
    ['tail_cure','Tail','Cure in gel','The printed tail cures. The child waits beside the opening.',3,57600],
    ['tail_birth','Tail','Open the folds','Air opens the tail through the same cuff. The keel settles on the glass.',10,70],
    ['drivein','Seat','Seat the child','The child reverses into the open tail and latches to the deck.',9,100],
    ['join','Seat','Dock to the new head','The new arm turns with its tail and docks to the left mouth.',9,120],
    ['push','Relay','Place the head','The child drives its empty head over the next set of parts. The raised front lip settles around them.',13,150],
    ['meet','Relay','Close the pair','B approaches the opposite mouth of the new head.',6,60],
    ['flood','Relay','Refill and take over','The two arms share the newly filled chamber. The child takes over the print.',6,J.stages.find(s=>s.key==='relay_gel').real]
  ].map(([key,group,name,text,disp,real],i)=>({key,k:key,group,name,text,disp,real,
    pass:true,step:program.stages.length+i,source:'fab',piece:'Linkage'}))
  function sample(stage,f){
    if(!stage.pass)return program.sample(stage,f)
    const c=program.sample(park,1),b=c.mate,k=stage.key
    const motion=childMotion(J,k,f),[x,y,h]=motion.root
    const pass=c.pass={...motion,gate:0,ink:0,kf:-1,clip:1,tail:null}
    b.red=partnerMotion(J,k,f)
    b.fab.docked=k==='clear'?f===0:k==='meet'?f===1:k==='flood'
    moveChild(c,J,motion)
    if(k==='exit')pass.gate=phase(f,0,.12)-phase(f,.88,1)
    if(k!=='clear'&&k!=='exit'){
      const packed=['head_print','head_cure','head_pull'].includes(k)
      const dome=pass.dome={x:packed?0:travel,z:packed?0:J.tank.zf-.0037,
        open:packed?0:1,out:packed?0:1,print:1,clip:1,lift:0,fill:0}
      // The schematic covers 55 x 1.5 mm. Register the envelope here,
      // then settle to the measured compressed shape before either pickup.
      dome.loft=k==='head_print'?1:k==='head_cure'?1-phase(f,.05,.88):0
      if(k==='head_print')printFold(c,headPath,f,true)
      if(k==='head_pull')pull(c,J,f)
      if(k==='push'){
        dome.x=travel+(x-J.base[0]-berth)
        dome.lift=phase(f,.03,.28)-phase(f,.84,1)
      }
      if(k==='meet'||k==='flood')dome.x=travel+pitch-berth
      if(k==='flood')dome.fill=phase(f,.06,.93)
      dome.dx=dome.x+foldedX-centre
      dome.volume=dome.print*inkVolume
      dome.dryMass=shell.parts[0].mass*dome.print
    }
    if(k==='tail_print')printFold(c,path,f)
    if(k==='tail_cure')Object.assign(pass,{kf:0,ink:1})
    if(k==='tail_birth'){
      pass.gate=phase(f,0,.12)-phase(f,.77,.93)
      const kf=pass.kf=131*phase(f,.065,.95)
      pass.ink=1
      pass.released=phase(kf,54,77)
      const inject=phase(f,0,.13)-phase(f,.32,.49)
      hand(c,mix(hold,[.118,0,.075467],inject),0)
      c.air=inject>.99999
      if(kf>=113)pass.tail=[shellDock,0,PI]
    }
    if(k==='drivein'||motion.mounted){
      pass.ink=pass.released=1
      pass.tail=motion.mounted?[x-J.base[0]*cos(h),y-J.base[0]*sin(h),h]:[shellDock,0,PI]
    }
    // Only the portion of either print still inside displaces the bath.
    pass.released??=0
    pass.volume=(pass.ink-pass.released)*program.hydro.bareShell.parts[0].volume
    const head=pass.dome?pass.dome.volume*(1-pass.dome.out):0
    const level=k==='clear'?c.level:k==='exit'?lerp(c.level,gelLevel,phase(f,0,.12)):
      min(.088,gelLevel+(pass.volume+head)/program.area)
    c.level=c.z=b.level=b.z=level
    for(const v of Object.values(c.physics))if(v.fluid==='gel')v.level=level
    return c
  }
  return {...program,successions:stages,stride:pitch,foldPath:path,headPath,shell,sample}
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
// Cutting the wheel slot leaves unused source vertices below the deck.
// Only triangles that survived clipping can touch the glass.
export function slotContact(floor,meshes,k){
  let z=Infinity
  for(const {geometry} of meshes){
    const positions=geometry.attributes.position.array,indices=geometry.index.array
    for(let i=0;i<indices.length;i++)z=min(z,positions[3*indices[i]+2])
  }
  return Number.isFinite(z)?(k<81?max(0,floor-z):floor-z):0
}
export function fourTrace(program){
  const assembly=sharedTrace(program)
  const rows=['; FOUR GENERATIONS · shared double wall · schematic only',
    '; Repeat assembly and transfer at X = 0, 2400, 4800, 7200 mm.',
    ...(program.solo?['; Permanent, open ports. The assistant is parked for all transfers.',
      '; Only the chassis and its tail travel to the next chamber. No chamber or gate actuation.']:[]),
    assembly,'; Transfers in all four rounds. Absolute local XYZ in metres, angles in radians.']
  for(const s of program.successions){
    rows.push('M0 ; '+s.name)
    if(s.key==='tail_print'||s.key==='head_print'){
      const head=s.key==='head_print'
      rows.push('; A only · B parked with flow off',
        '; '+(head?'Double Wall · E mm³':'Tail Copy · E schematic units')+' · XYZ mm · Q radians',
        'G92 E0 ; A reset')
      for(const {line,b} of (head?program.headPath:program.foldPath).moves){
        const t=solveTip(b,1,0,1)
        rows.push(line+' ; A Q '+[...t.q,t.wrist].map(x=>x.toFixed(6)).join(' '))
      }
    }else for(let i=0;i<=80;i++){
      const c=program.sample(s,i/80)
      rows.push('; '+(s.real*i/80).toFixed(3)+(program.solo?' B park / child base / child joints ':' B dock / child base / child joints ')+
        [...c.mate.red,...c.nroot,...c.cq,c.cw].map(x=>x.toFixed(6)).join(' '))
    }
  }
  return rows.join('\n')+'\n'
}
