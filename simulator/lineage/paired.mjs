// A and B share a clock and a floor. B always deposits in its own local
// frame, facing A. The only common workpiece is the drive base on the glass.
import {makeFolded} from './folded.mjs?v=pair2'
import * as second from './mate.mjs?v=pair2'
import {trace} from './fabricate.mjs?v=fold1'
import {linkageNodes} from './linkage.mjs?v=fold1'
import {armShapes,baseShapes,motorShapes,linkageShapes,toolShapes,yokeShapes} from './arm-shapes.mjs?v=pair2'
const {sin,cos,PI,hypot}=Math
const zero=[0,0,0]
const rz=a=>[0,0,sin(a/2),cos(a/2)]
const rot=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b+y*d+z*a-x*c,w*c+z*d+x*b-y*a,w*d-x*a-y*b-z*c]
const add=(a,b)=>a.map((x,i)=>x+b[i])
export const drops={
  link:['liftLinkage',.98],yoke:['liftYoke',.98],
  left:['insertRight',.469],right:['insertRight',.469]
}
export function makePaired(J,D,replay=null) {
  const home=second.pairedHome?.(J)
  const A=makeFolded(J,D,home),mate=second.makeMate(J,D)
  const stages=A.stages.filter(s=>s.key!=='insertLeft').map(s=>({...s}))
  const at=k=>stages.find(s=>s.key===k)
  const set=at('setLinkage')
  const label=(k,name,text)=>Object.assign(at(k),{name,text})
  label('approach','Two joined bodies','Each tail stays joined to its own gel chamber. A makes the linkage. B makes the two motor seats as one piece.')
  label('printLinkage','Print in both chambers','The two nozzles trace separate paths in gel. The shorter U-shaped print cures while the folded linkage is still forming.')
  label('setLinkage','Cure under support','The gel supports the deposited material. Both nozzles close before the tails separate.')
  stages.splice(3,0,
    {...set,wait:false,key:'liftYoke',name:'B lifts the yoke',disp:8,real:49,group:'Lift',text:'The second cup seals against the narrow web. The yoke rises above the cuff before the tail moves.'},
    {...set,wait:false,key:'seatYoke',name:'B seats the yoke',disp:7,real:44,group:'Lift',text:'The yoke lands on the yaw disk. Its centre stays open for the shoulder pivot.'})
  label('liftLinkage','A lifts the linkage','The folded links leave the first chamber together, with the tool on the upper flange.')
  label('insertRight','Fit both drives','A takes the near motor and B the far one. Both lift from the glass and lower the motor feet onto the printed yoke.')
  // B has 460 mm of cross travel here. Keep the peak speed of each
  // quintic move within the same 80 mm/s envelope as the transfers.
  Object.assign(at('unfold'),{real:42,disp:11})
  const drives=[A.drives[0],mate.drive,A.drives[2]]
  function plan(s,f){
    const b=mate.sample(s,f),wait=s.key.endsWith('Yoke')
    const c=wait?A.sample(set,1):A.sample(s,f)
    c.mate=b
    // The seamed cuff holds each head 1.05 mm off its own keel while
    // joined. Set the head down on the glass as the tail backs away.
    for(const body of [c,b]){
      const d=hypot(body.red[0]-body.head[0],body.red[1]-body.head[1])
      const u=Math.max(0,Math.min(1,(d-.0002)/.0028))
      body.headDz=(J.tank.zf+.01395)*u*u*(3-2*u)
    }
    if(s.step<=at('insertRight').step)c.fab.drives[1]=b.drive
    c.yokeLocked=b.fab.landed.length>0
    c.yokeReady=b.fab.done.length>0
    // Bearer is fixed to the swivelling disk after a keyed seat.
    if(c.yokeLocked){
      const [x,y,h]=c.nroot
      b.yoke=[x+.024*cos(h),y+.024*sin(h),.103]
    }
    c.held={link:c.fab.vac&&!s.motor,yoke:b.holding==='Yoke',
      left:b.holding==='Left',right:c.fab.vac&&!!s.motor}
    c.fixed={link:!!c.fab.landed.length,yoke:c.yokeLocked,
      left:c.installed.includes('M2'),right:c.installed.includes('M3')}
    const [x,y,h]=c.nroot
    c.physics={
      base:{p:[x,y,J.base[2]],q:rz(h),contact:'Wheels'},
      yoke:{p:b.yoke,q:rz(h-PI),contact:c.yokeLocked?'Yaw disk':c.held.yoke?'Cup B':'Gel'},
      link:{p:c.link.a,q:rot(rz(c.link.heading-PI),[sin(c.link.tilt/2),0,0,cos(c.link.tilt/2)]),
        contact:c.fixed.link?'Shoulder':c.held.link?'Cup A':'Gel'},
      wrist:{p:A.seat.origin,q:rz(A.seat.heading),contact:c.toolOn?'Wrist latch':'Glass seal'},
      left:{p:c.fab.drives[1],q:rz(h),contact:c.fixed.left?'Yoke':c.held.left?'Cup B':'Glass'},
      right:{p:c.fab.drives[2],q:rz(h),contact:c.fixed.right?'Yoke':c.held.right?'Cup A':'Glass'}
    }
    if(s.step>=at('unfold').step)c.physics.link.articulation=linkageNodes(J,c.cq[1],c.cq[2])
    if(c.toolOn){
      const {SF,L1,L2,STEM_F,SZ,HEAD_BOT}=J.arm
      const [yaw,a,b]=c.cq,r=SF+L1*sin(a)+L2*cos(b)+STEM_F
      c.physics.wrist.p=[x+r*cos(h+yaw),y+r*sin(h+yaw),J.base[2]+SZ+L1*cos(a)-L2*sin(b)+HEAD_BOT]
      c.physics.wrist.q=rz(h+yaw+c.cw)
    }
    for(const key of ['link','yoke']) c.physics[key].fluid=inside(c,key)?'gel':'water'
    return c
  }
  function sample(s,f) {
    const c=plan(s,f)
    const tracks=replay?.nominal[s.key]
    if(tracks)for(const [key,t] of Object.entries(tracks))
      if(!c.fixed[key])applyFrame(c,key,interpolate(t,f*(t.length-1),s.real/(t.length-1)))
    return c
  }
  return {...A,home,stages,drives,plan,sample,mate,replay,
    gel:f=>second.pairedGel?.(J,f),checks:{...A.checks,...mate.checks}}
}
export function inside(c,key) {
  const [x,y]=c.physics[key].p
  return key==='link'? x>.04&&x<.33&&Math.abs(y)<.17 : key==='yoke'&&Math.abs(y-.88)<.17&&x>.45&&x<.76
}
export function interpolate(t,u,dt=0){
  const i=Math.max(0,Math.min(t.length-1,Math.floor(u))),a=t[i],b=t[i+1]??a
  const m=a.map((v,k)=>v+(b[k]-v)*(u-i))
  if(dt>0&&a!==b){
    // Use actual body velocities between clock samples. A straight
    // chord would intersect the lip while the tool accelerates.
    const v=u-i
    for(let j=0;j<3;j++)m[j]=a[j]+(b[j]-a[j])*v*v*(3-2*v)
      +dt*v*(1-v)*((1-v)*a[7+j]-v*b[7+j])
  }
  const l=hypot(...m.slice(3,7))
  for(let i=3;i<7;i++)m[i]/=l
  return m
}
export function applyFrame(c,key,a){
  const body=c.physics[key]
  body.p=a.slice(0,3);body.q=a.slice(3,7);body.v=a.slice(7,10)
  if(key==='link'){c.link.a=body.p;c.link.rotation=body.q}
  if(key==='yoke')c.mate.yoke=body.p
  if(key==='left'||key==='right')c.fab.drives[key==='left'?1:2]=body.p
  if(key===(c.shared?'right':'left'))c.mate.drive=body.p
}
export function applyDrop(c,clip,seconds) {
  const {key,samples,hz}=clip
  const a=interpolate(samples,Math.min(seconds*hz,samples.length-1))
  applyFrame(c,key,a)
  c.held[key]=false
  const carrier=(key==="yoke"||key===(c.shared?"right":"left"))?c.mate:c
  carrier.fab.vac=false
  carrier.holding=null
  c.physics[key].contact=clip.contacts[Math.min(samples.length-1,Math.floor(seconds*hz))]||'Released'
  c.physics[key].fluid=c.shared?"gel":"water"
}
export function rootOf([x,y,h]) {return [x-.115*cos(h),y-.115*sin(h),h]}
export function parentSolids(J,c) {
  return armShapes(J,rootOf(c.red),c.q,c.wrist,c.ext,c.grip,c.crank)
}
export function localSolids(J,c) {
  return {
    yoke:yokeShapes(zero,PI),link:linkageShapes(J,...c.cq.slice(1)),
    left:motorShapes(1,zero),right:motorShapes(2,zero),
    base:baseShapes(J,zero,c.cq[0],{omitYoke:true,tilt:c.link.tilt}).map(s=>({...s,p:add(s.p,[0,0,-J.base[2]])})),
    wrist:toolShapes(J,zero,0,0,c.toolGrip,c.toolCrank,-c.cw)
  }
}
export function toWorld(shapes,{p,q}) {
  const inv=[-q[0],-q[1],-q[2],q[3]]
  return shapes.map(s=>({...s,p:add(p,rot(rot(q,[...s.p,0]),inv)),r:rot(q,s.r)}))
}
export function childSolids(J,c){
  const groups=localSolids(J,c),result=[]
  for(const [k,a] of Object.entries(groups)) {
    if(k==='link'&&!c.link.ready||k==='yoke'&&!c.yokeReady)continue
    result.push(...toWorld(a,c.physics[k]))
  }
  return result
}
export function pairTrace(program){
  const B=program.mate,job=B.job
  const stages=program.stages.map(s=>s.id?{...s,id:job.id,run:job.time,end:job.moves.length}:s)
  return '; TAIL A  chamber frame (+X)\n'+trace(program)+'\n; TAIL B  chamber frame, dock 800 880 mm, yaw 180 deg\n'+
    trace({stages,jobs:B.jobs,sample:B.sample})
}
