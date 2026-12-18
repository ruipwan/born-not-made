import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
// A common, double-ended bath. Each arm stays in its own tail frame.
// The child is transverse so both drive mounts face their respective
// parent. Its axle stays fixed during assembly.
import {makePaired,applyFrame} from './paired.mjs?v=pair2'
import {cursor,elapsed} from './fabricate.mjs?v=fold1'
import {solveTip} from './reach.mjs?v=fold1'
import {section,flow} from './slices.mjs?v=fold1'
import {makeHydro,immersion} from './hydro.mjs?v=pair2'
import {linkageNodes} from './linkage.mjs?v=fold1'
import {twinDrives,twinDrivePose} from './twins-drives.mjs?v=shared8'
import {sharedArea} from './twins-shell.mjs?v=fixed3'
import {makeTwinWrist,axleY} from './twins-wrist.mjs?v=shared8'
const {max,min,PI,sin,cos}=Math
export const gelLevel=.0805
const left=[0,0,0],right=[.48,0,PI],root=[.24,axleY,-PI/2]
const add=(a,b)=>a.map((x,i)=>x+b[i])
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const mix=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
const rz=a=>[0,0,sin(a/2),cos(a/2)]
const turn=([x,y,z],a)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]
const foldedAxis=(a,b)=>[cos(a/2)*sin(b/2),sin(a/2)*sin(b/2),sin(a/2)*cos(b/2),cos(a/2)*cos(b/2)]
const phase=(t,a=0,b=1)=>{const u=max(0,min(1,(t-a)/(b-a)));return u**3*(10+u*(-15+6*u))}
const rest=r=>solveTip([.123,0,.130],0,0,0,r)
const aside=f=>solveTip([.123,.080*(1-phase(f,.8,1)),.130],0,0,0,left)
const local=(p,r)=>r===right?[.48-p[0],-p[1],p[2]]:p
const joint=(a,b,u)=>({...a,q:blend(a.q,b.q,u),wrist:mix(a.wrist,b.wrist,u),
  grip:mix(a.grip,b.grip,u),ext:mix(a.ext,b.ext,u),error:max(a.error||0,b.error||0)})
function translate(job,d){
  const shifted=p=>add(p,d)
  return {...job,origin:shifted(job.origin),
    moves:job.moves.map(m=>({...m,a:shifted(m.a),b:shifted(m.b)})),
    beads:job.beads.map((x,i)=>x+d[i%3])}
}
// Slices describe bead centres. Keep the needle opening on the top face
// of a bead, including the first and last points of each batch.
const outlet=p=>[p[0],p[1],p[2]+flow.height/2]
// Point A's eccentric cup along the port, clear of both lips. Keep this
// heading for the whole batch so the wrist need not turn at each stroke.
const printHeading=r=>r===left?-PI/2:0
function print(job,red,s,f){
  const home=rest(red),done=s.step>1
  const fab={volume:done?job.volume:0,counts:{[job.id]:done?job.moves.length:0},
    done:done?[job.id]:[],landed:[],docked:true,vac:false}
  let pos=home
  if(s.key==='printLinkage'){
    const t=elapsed(s,f)-s.approach
    if(t<0){
      const first=outlet(job.moves[0].a)
      const high=solveTip([first[0],first[1],.106],0,printHeading(red),0,red)
      const a=phase(f,0,.10),b=phase(f,.10,.20)
      pos=joint(home,high,a)
      if(f>=.10)pos=solveTip([first[0],first[1],mix(.106,first[2],b)],b,printHeading(red),b,red)
    }else if(t<=job.time){
      const hit=fab.head=cursor(job,0,job.moves.length,t)
      hit.tip=outlet(hit.tip)
      fab.counts[job.id]=hit.i
      fab.volume=section*hit.length
      pos=solveTip(hit.tip,1,printHeading(red),1,red)
    }else{
      fab.counts[job.id]=job.moves.length;fab.volume=job.volume
      pos=exit(job,red,(t-job.time)/14)
    }
  }
  if(s.key==='setLinkage'&&red===left)pos=exit(job,red,f/.65)
  return {...pos,fab,crank:0,head:red,headDz:0,level:gelLevel,z:gelLevel}
}
function exit(job,r,u){
  const p=outlet(job.moves.at(-1).b),t=phase(u,0,.54)
  return joint(solveTip([p[0],p[1],mix(p[2],.117,t)],1-t,printHeading(r),1-t,r),rest(r),phase(u,.54,1))
}
// The 4 Hz transfer track contains instantaneous post-contact velocities.
// A single solver impulse is a poor tangent for a full quarter second.
// Fit tangents to neighbouring poses instead. Keep measured velocities
// for the force display and leave the separate 60 Hz release clips alone.
function transferFrame(track,f){
  const n=track.length-1
  if(n===0)return track[0]
  const u=min(1,max(0,f))*n,i=min(n-1,Math.floor(u)),t=u-i
  const at=(k,j)=>track[min(n,max(0,k))][j]
  const slope=(k,j)=>(8*(at(k+1,j)-at(k-1,j))+at(k-2,j)-at(k+2,j))/12
  const pose=track[i].map((a,j)=>{
    const b=track[i+1][j]
    if(j>=7)return mix(a,b,t)
    return mix(a,b,t*t*(3-2*t))+t*(1-t)*((1-t)*slope(i,j)-t*slope(i+1,j))
  })
  const len=Math.hypot(...pose.slice(3,7))
  for(let j=3;j<7;j++)pose[j]/=len
  return pose
}
export const sharedDrops={link:['seatLinkage',.435],yoke:['seatYoke',.435],
  left:['insertRight',.469],right:['insertRight',.469]}
// The cup is eccentric. Rotate the payload about its pickup point,
// keeping that point on the pad even while rolling the fourth axis.
function carry(red,from,to,offset,f){
  const a=phase(f,.435,.674),yaw=a*PI/2,release=phase(f,.82,.92)
  const t=phase(f,.115,.255)-phase(f,.28,.423)
  const init=add(from,offset),end=add(to,turn(offset,PI/2))
  const high=red===left?.172:.146
  const p=blend(init,end,a)
  p[2]=f<.28?mix(.130,init[2],t):f<.435?mix(init[2],high,phase(f,.28,.423)):
    mix(high,end[2],phase(f,.678,.79)-release)
  const tip=add(local(p,red),[.028*cos(yaw),.028*sin(yaw),.003])
  const grip=phase(f,.115,.18)-release
  let arm=solveTip(tip,0,yaw,-11/7*grip,red)
  if(f<.115)arm=joint(rest(red),arm,phase(f,0,.115))
  // Withdraw A to the side of the folded elbow before lowering the cup.
  if(f>=.92)arm=joint(arm,red===left?aside(0):rest(red),phase(f,.92,1))
  // Lift the empty wrist slightly as the cup passes back over CF.
  if(red===left&&f>.92)arm.q[2]-=.022*(phase(f,.92,.965)-phase(f,.965,1))
  const held=f>=.27&&f<.805
  return {arm,held,fixed:f>=.805,yaw,p:held?sub(p,turn(offset,yaw)):f<.27?from:to}
}
export function makeTwins(J,D,replay=null) {
  const A=makePaired(J,D),B=A.mate,w=makeTwinWrist(J)
  const shift=[-.079,-.020,0]
  const link0=add(A.layout.origin,shift),linkJob=translate(A.jobs.Linkage,shift)
  const yoke0=[.374,.029,.050],yokeJob=translate(B.job,[-.072,-yoke0[1],0])
  const yokePick=[-.0165,0,.003],plate=[.240,axleY-.024,.103],hinge=[.240,axleY-.022,.132]
  const stages=[]
  const step=(key,group,name,text,disp,real,opt={})=>stages.push({key,k:key,name,text,group,
    source:'fab',piece:'Linkage',step:stages.length,disp,real,volume:stages.length>1?linkJob.volume:0,...opt})
  step('approach','Dock','Two tails · one chamber','Both cuffs stay closed. Two four-axis wrists reach through opposite ends of one gel bath.',3,10)
  step('printLinkage','Print','Parallel deposition','A prints the captive linkage. B prints the motor seat across the same bath and retracts first.',26,linkJob.time+18,
    {id:'Linkage',start:0,end:linkJob.moves.length,run:linkJob.time,approach:18})
  step('setLinkage','Cure','Hold in gel','The two prints cure in place. Both nozzles close.',4,flow.dwell+14)
  step('seatYoke','Seats','Right arm · motor seat','B lifts the U-shaped seat, turns it a quarter turn and sets it onto the rotating disk.',10,62)
  step('seatLinkage','Shoulder','Left arm · linkage','A seats the complete linkage in one transfer. The passive bearing takes over before the cup releases.',11,68)
  step('raiseLinkage','Shoulder','Raise the shoulder','The damped spring turns the folded links upright.',6,A.roll.duration/.6)
  step('insertRight','Motors','Two simultaneous pickups','The two cups approach matching drives from opposite sides. The reducers face inward.',12,58,{motor:2})
  step('unfold','Wrist','Child · first movement','Both parent arms hold clear. The child turns its own yaw disk and picks up its wrist from the floor.',15,88)
  step('park','Test','Four axes ready','The independent arm folds between its parents. Motors, base and the wrist were supplied at the start.',4,6)
  const drives=[{...A.drives[0],target:[.24,axleY-.004,.076],stock:[.24,axleY-.004,.076]},...twinDrives]
  function plan(s,f){
    const n=s.step,a=print(linkJob,left,s,f),b=print(yokeJob,right,s,f)
    const part=w.sample(n>7?1:n===7?f:0)
    const h=root[2]+part.cq[0],ang=h+PI,centre=(v)=>add([.24,axleY,0],turn(v,h))
    let link=link0,yoke=yoke0,la=0,ya=0
    let dl=drives[1].stock,dr=drives[2].stock
    const held={link:false,yoke:false,left:false,right:false}
    const fixed={link:n>4,yoke:n>3,left:n>6,right:n>6}
    if(n>=3){
      const q=carry(right,yoke0,plate,yokePick,n===3?f:1)
      yoke=q.p;ya=q.yaw
      if(n===3){Object.assign(b,q.arm);held.yoke=q.held;fixed.yoke=q.fixed}
    }
    if(n>=4){
      const q=carry(left,link0,hinge,A.layout.pickup,n===4?f:1)
      link=q.p;la=q.yaw
      if(n===4){Object.assign(a,q.arm);held.link=q.held;fixed.link=q.fixed}
    }
    if(n===6){
      const d=twinDrivePose(f)
      Object.assign(a,d.a);Object.assign(b,d.b)
      dl=d.left;dr=d.right
      fixed.left=fixed.right=d.fixed;held.left=held.right=d.held
    }
    if(n>=7){
      yoke=centre([.024,0,.103]);link=centre([.022,0,.132]);ya=la=ang
      dl=centre([.022,-.066,.153]);dr=centre([.022,.066,.153])
    }
    if(n===5)Object.assign(a,aside(f))
    // Let the child pass B's cap while collecting the wrist.
    if(n===7)Object.assign(b,solveTip([.123,-.016*(phase(f,0,.14)-phase(f,.87,1)),.130],0,0,0,right))
    a.crank=clearanceCrank(a.wrist);b.crank=clearanceCrank(b.wrist)
    const tilt=n>5?PI/2:n===5?A.roll.at(max(0,min(1,(f-.2)/.6))):0
    const installed=['M1','P']
    if(fixed.left)installed.push('M2','M3')
    if(part.toolOn)installed.push('M4')
    const parts=Object.fromEntries(D.order.map(id=>[id,[0,0,0,0,installed.includes(id)?(id==='P'?5:3):0]]))
    a.fab.vac=held.link||held.left;b.fab.vac=held.yoke||held.right
    if(fixed.link)a.fab.landed.push('Linkage')
    if(fixed.yoke)b.fab.landed.push('Yoke')
    a.fab.drives=[drives[0].target,dl,dr]
    b.yoke=yoke;b.drive=dr;b.holding=held.yoke?'Yoke':held.right?'Right':null
    const phy=(p,q,contact)=>({p,q,contact,fluid:'gel',level:gelLevel})
    const physics={
      base:phy([.240,axleY,J.base[2]],rz(root[2]),'Bowl'),
      link:phy(link,foldedAxis(la,tilt),fixed.link?'Shoulder':held.link?'Cup A':'Gel'),
      yoke:phy(yoke,rz(ya),fixed.yoke?'Yaw disk':held.yoke?'Cup B':'Gel'),
      left:phy(dl,rz(h),fixed.left?'Yoke':held.left?'Cup A':'Bowl'),
      right:phy(dr,rz(h),fixed.right?'Yoke':held.right?'Cup B':'Bowl'),
      wrist:phy(part.origin,rz(part.heading),part.toolOn?'Wrist latch':'Bowl seal')
    }
    if(n>=7)physics.link.articulation=linkageNodes(J,part.cq[1],part.cq[2])
    return {...a,...part,installed,parts,held,fixed,physics,shared:true,mate:b,
      link:{a:link,heading:PI+la,tilt,ready:n>1,rotation:physics.link.q},
      yokeReady:n>1,yokeLocked:fixed.yoke,mode:0,nbx:0,early:true,gel:0,pen:0}
  }
  function sample(s,f) {
    const c=plan(s,f),tracks=replay?.nominal[s.key]
    if(tracks)for(const [key,t] of Object.entries(tracks))
      if(!c.fixed[key])applyFrame(c,key,transferFrame(t,f))
    setLevel(c)
    return c
  }
  const program={...A,shared:true,seat:w.seat,stages,drives,plan,sample,replay,
    jobs:{Linkage:linkJob},layout:{...A.layout,origin:link0},mate:{...B,dock:right,job:yokeJob,jobs:{Yoke:yokeJob}}}
  // Local waterplane area in m², integrated from the actual inner skin at
  // z=80.5 mm. For millimetric changes the area is treated as constant.
  // Only the six child bodies and deposited beads enter this balance.
  const area=sharedArea(J)
  const H=program.hydro=makeHydro(J,D,program,yokeJob)
  function displaced(c,poses,level){
    let occupied=0
    for(const id of ['left','right','wrist','base','link','yoke']){
      if(id==='link'&&!c.link.ready)occupied+=c.fab.volume
      else if(id==='yoke'&&!c.yokeReady)occupied+=c.mate.fab.volume
      else occupied+=immersion(H[id],{...poses[id],level}).displaced
    }
    return occupied
  }
  const start=plan(stages[0],0)
  const initialDisplaced=displaced(start,start.physics,gelLevel)
  function setLevel(c,poses=c.physics){
    let h=c.level
    for(let i=0;i<9;i++){
      const next=gelLevel+(displaced(c,poses,h)-initialDisplaced)/area
      const delta=Math.abs(next-h)
      h=next
      if(delta<1e-9)break
    }
    c.level=c.z=c.mate.level=c.mate.z=h
    for(const state of Object.values(c.physics))state.level=h
    return h
  }
  return Object.assign(program,{initialDisplaced,setLevel,area})
}

// Synchronized, offline review trace. Each arm has its own local coordinates
// and extrusion counter. The chronological interleave is not firmware input.
export function sharedTrace(program){
  const rows=[],head=program.stages.find(s=>s.key==='printLinkage')
  const start=program.stages[0].real+head.approach
  for(const [side,red,job] of [['A',left,program.jobs.Linkage],['B',right,program.mate.job]]){
    const motion=(p,volume,wet,t)=>{
      const tip=outlet(p),arm=solveTip(tip,1,printHeading(red),1,red)
      const xyz=tip.map((v,i)=>'XYZ'[i]+(v*1000).toFixed(4)).join(' ')
      const q=[...arm.q,arm.wrist].map(v=>(v*180/PI).toFixed(5)).join(' ')
      rows.push({t,line:(wet?'G1 ':'G0 ')+xyz+' E'+(volume*1e6).toFixed(6)+' F'+Math.round(60000*(wet?flow.feed:flow.travel))+
        ' ; '+side+' t '+(t+start).toFixed(5)+' Q '+q})
    }
    motion(job.moves[0].a,0,false,0)
    for(const m of job.moves)motion(m.b,section*(m.length+(m.wet?m.d:0)),m.wet,m.t+m.duration)
  }
  // Include the assistant's approach from the preceding parking bay
  // as well as the shorter approach at the first stationary chamber.
  if(program.solo){
    const chassis=v=>v.map(x=>x.toFixed(6)).join(' ')
    for(let i=0;i<=200;i++){
      const f=i/200,c=program.sample({...head,g:0},f)
      if(c.soloMode!=='printTravel')continue
      const t=elapsed(head,f)-head.approach
      const later=f<.2?program.sample({...head,g:1},f).mate.red:c.mate.red
      rows.push({t,line:'; '+(t+start).toFixed(5)+' B route, first / later rounds  '+chassis(c.mate.red)+' / '+chassis(later)})
    }
  }
  const out=['; SHARED HEAD   SCHEMATIC ONLY   NOT MACHINE CODE',
    '; Two arms on one process clock. Local nozzle XYZ mm, E mL per arm, F mm/min, t seconds from start.',
    '; A dock 0 0 mm yaw 0 deg. B dock 480 0 mm yaw 180 deg. Q yaw shoulder elbow wrist in degrees.',
    ...(program.solo?['; Dock coordinates above apply during deposition only. B returns to park before assembly.',
      '; Route poses give cuff X Y yaw in metres and radians, relative to each stationary bay.',
      '; Four-axis transfers and docking are prescribed. Electronics and station processes excluded.']:[]),
    ...rows.sort((a,b)=>a.t-b.t).map(r=>r.line)]
  let offset=start+head.run
  for(const stage of program.stages.slice(2)){
    out.push('M0 ; '+stage.name)
    const n=stage.key==='setLinkage'?1:80
    for(let i=0;i<=n;i++){
      const c=program.sample(stage,i/n)
      const joint=a=>a.map(v=>(v*180/PI).toFixed(4)).join(' ')
      const describe=a=>' Q '+joint([...a.q,a.wrist])+' V '+Number(a.fab.vac)
      out.push('; t '+(offset+stage.real*i/n).toFixed(4)+' A'+describe(c)+' B'+describe(c.mate)+
        (c.installed.includes('M2')?' C Q '+joint([...c.cq,c.cw]):'')+
        (program.solo?' A route '+c.red.map(x=>x.toFixed(6)).join(' ')+
          ' A probe deg '+(c.crank*90).toFixed(3)+' B parked '+c.mate.red.map(x=>x.toFixed(6)).join(' '):''))
    }
    offset+=stage.real
  }
  return out.join('\n')+'\n'
}
