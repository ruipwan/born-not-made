// Motion planning for a single flat layout. Every generation translates
// the same layout rigidly along X. No motion state survives a seek.
import { flow, section, centres, motors, motorLoad } from './slices.mjs?v=fab1'
import { printPose } from './reach.mjs?v=fab1'
const {min,max,hypot,sin,cos,asin,atan2,sqrt,acos,PI}=Math
const mix=(a,b,u)=>a+(b-a)*u
const blend=(a,b,u)=>a.map((x,j)=>mix(x,b[j],u))
const clamp=t=>min(1,max(0,t))
const smooth=t=>{const u=clamp(t);return u*u*u*(10+u*(-15+6*u))}
const route=(a,b,u)=>{
  const t=smooth(u),red=blend(a.red,b.red,t),da=b.red[2]-a.red[2]
  red[2]=a.red[2]+atan2(sin(da),cos(da))*t
  return {red,q:blend(a.q,b.q,t),wrist:mix(a.wrist,b.wrist,t),grip:1,ext:mix(a.ext||0,b.ext||0,t)}
}
const high=id=>printPose(id,[...centres[id],.178])
const up=p=>[p[0],p[1],.192]
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]

// The vacuum lip is 28 mm behind and 15 mm above the short needle.
// Keep the cup on the motor's flat face, including during vertical travel.
// The fourth axis counters base rotation so the keyed drive never spins.
export function motorPose(J,point,h) {
  const A=J.arm,tip=add(point,A.MAG.off*cos(h),A.MAG.off*sin(h),-A.MAG.P)
  const X=-.085,R=.324,dx=tip[0]-X,dy=sqrt(R*R-dx*dx)
  const red=[X,tip[1]+dy+J.base[0],-PI/2],q0=asin(dx/R)
  const u=R-A.SF-A.STEM_F,v=tip[2]-J.base[2]-A.SZ-A.HEAD_BOT+A.tools.cup
  const d=hypot(u,v)
  const q1=atan2(u,v)-acos((A.L1**2+d*d-A.L2**2)/(2*A.L1*d))
  const q2=atan2(A.L1*cos(q1)-v,u-A.L1*sin(q1))
  return {red,q:[q0,q1,q2],wrist:h-red[2]-q0,grip:1,ext:0}
}
export function makeProgram(J,D,jobs,loose) {
  const base=loose.parts.M1, drives=motors(base,J.tank.zf), stages=[]
  const counts=Object.fromEntries(D.order.map(k=>[k,0]))
  const capacity=flow.pressure*PI*flow.radius**2*flow.seal
  let prev=null,prior=null,inserted=0,volume=0
  function addStage(step,after,id) {
    stages.push({...step,source:'fab',before:{...counts},inserted,volume,prev,prior})
    prev=after;prior=id
  }
  function ink(key,id,z,disp,name,text,group='Print arm') {
    const job=jobs[id],start=counts[id],end=job.marks.filter(m=>m.z<=z).at(-1).end
    const first=job.moves[start],last=job.moves[end-1]
    const approach=prev?24:0, run=last.t+last.duration-first.t
    const entry=printPose(id,first.a), exit=printPose(id,last.b)
    const v=(end===job.moves.length?job.length:job.moves[end].length)-first.length
    addStage({key,id,name,text,group,start,end,entry,disp,approach,run,real:run+approach},exit,id)
    counts[id]=end;volume+=v*section
  }
  function set(key,name,disp,real,after,text,group) {
    addStage({key,name,group,disp,real,text,wait:true,after},after,null)
  }
  function drive(index,label) {
    const m=drives[index],after=motorPose(J,up(m.target),base[3])
    const weight=m.mass*9.81
    if(weight+m.mass*flow.accel>capacity)throw Error('Insufficient vacuum force')
    addStage({key:'insert'+m.name,name:label,group:'Motors',motor:index,disp:8,real:46,
      text:'Flow stops. The same wrist lifts a sealed drive by vacuum, aligns its shaft and lowers it into the open seat.'},after,null)
    inserted++
  }
  ink('printM1','M1',.0048,12,'Trace the base','The parent traces the first clear layers around the drive inserts. The cup stays raised.')
  // Leave time to see a continuous first perimeter at the film rate.
  stages[0].intro=jobs.M1.moves.find(m=>!m.wet).t
  ink('printM2','M2',Infinity,11,'Print the upper arm','The nozzle follows the two upper links. It lifts between disconnected outlines.')
  ink('printP','P',Infinity,6,'Enclose the cells','The enclosure grows around three supplied cells. The cells and contacts are separate hardware.')
  ink('printM4','M4',Infinity,7,'Print the wrist','A clear collar forms around the supplied rotary tool, valve and needle.')
  ink('printM3','M3',Infinity,12,'Print the forearm','The forearm and its parallel link form in the support medium.')
  ink('printSeat','M1',.064,10,'Form the yaw seat','The nozzle leaves a well for the first motor and a small clearance for its own stem.')
  set('green','Let the seat set',3,flow.green,high('M1'),'The fresh walls must carry the insert before pickup. This hold is a material assumption.','Print arm')
  drive(0,'Insert the yaw motor')
  ink('printHub','M1',.141,12,'Print the shoulder seats','The parent resumes above the bearing and leaves two seats open on opposite sides.','Motors')
  drive(1,'Insert the left drive')
  drive(2,'Insert the right drive')
  ink('printCap','M1',Infinity,6,'Close the motor housings','The last passes close the housing around both drives. Moving interfaces must remain free.','Motors')
  set('armCure','Cure the five modules',5,flow.dwell,loose,'The structural ink must harden before the parent lifts any module. The cure time is assumed.','Motors')
  return {jobs,stages,drives,capacity,volume,geometry:{arm:J.arm,base:J.base,read:{wl:[J.read.wl[0]]}},heading:base[3],empty:{...stages[0].before},first:stages[0].entry}
}
export function cursor(job,start,end,time) {
  let a=start,b=end
  while(a+1<b){
    const mid=(a+b)>>1
    if(job.moves[mid].t<=time)a=mid
    else b=mid
  }
  const move=job.moves[a],dt=max(0,min(move.duration,time-move.t))
  const {d,ramp,peak,duration}=move,back=duration-dt
  const dist=dt<ramp ? .5*flow.accel*dt**2:back<ramp?d-.5*flow.accel*back**2:peak*(dt-.5*ramp)
  const speed=min(peak,flow.accel*min(dt,back)),t=clamp(dist/d)
  return {i:a,move,t,speed,tip:blend(move.a,move.b,t),length:move.length+(move.wet?t*d:0)}
}
export function sampleProgram(J,program,s,f) {
  const {drives,heading,jobs}=program
  const fab={volume:s.volume,counts:{...s.before},drives:drives.map((m,i)=>i<s.inserted?m.target:m.stock),vac:false}
  const {prev,prior}=s
  if(s.wait) {
    const exit=high(prior)
    const mid=s.key==='armCure'?{...exit,red:[.18,0,-.9]}:exit
    const pos=f<.16?route(prev,exit,f/.16):f<.56?route(exit,mid,(f-.16)/.40):route(mid,s.after,(f-.56)/.44)
    return {...pos,fab}
  }
  if(s.motor!==undefined){
    const {stock,target}=drives[s.motor],a=up(stock),b=up(target)
    const sample=(p,q,lo,hi)=>blend(p,q,smooth((f-lo)/(hi-lo)))
    const cup=f<.28?sample(a,stock,.13,.28):f<.5?sample(stock,a,.33,.5):
      f<.68?sample(a,b,.50,.68):f<.87?sample(b,target,.68,.83):sample(target,b,.87,1)
    const pose=motorPose(J,cup,heading)
    if(f<.13)return {...route(prev,pose,f/.13),fab}
    fab.vac=f>=.30 && f<.86
    fab.drives[s.motor]=f<.30?stock:f<.86?cup:target
    fab.cup=cup
    fab.weight=motorLoad(s.motor,fab.drives[s.motor][2],J.read.wl[0],drives[s.motor].mass)
    return {...pose,fab}
  }
  const {id,start,end,entry}=s,job=jobs[id],first=job.moves[start]
  const t=s.approach ? .20 : 0
  if(f<t) {
    const u=f/t,mid=prior?high(prior):prev
    if(u>=.70 && id==='M1' && s.inserted){
      const above=z=>({...printPose(id,[first.a[0],first.a[1],z]),grip:1})
      const pose=u<.88?route(high(id),above(.168),(u-.70)/.18):
        above(mix(.168,first.a[2],smooth((u-.88)/.12)))
      return {...pose,fab}
    }
    const pose=u<.26?route(prev,mid,u/.26):u<.70?route(mid,high(id),(u-.26)/.44):route(high(id),entry,(u-.70)/.30)
    if(prior==='M3'&&id==='M1'&&u>.26&&u<.70)
      pose.red[1]+=.020*sin(PI*(u-.26)/.44)**2
    return {...pose,fab}
  }
  const head=cursor(job,start,end,first.t+elapsed(s,f)-s.approach)
  fab.head=head;fab.counts[id]=f>=1?end:head.i
  fab.volume+=section*(head.length-first.length)
  return {...printPose(id,head.tip),grip:1,fab}
}
// Travel and deposition are compressed separately. The process clock and
// the optional feed-time playback still use seconds of physical motion.
export function elapsed(s,f) {
  if(s.intro)return f<.4?s.intro*f/.4:s.intro+(s.real-s.intro)*(f-.4)/.6
  if(!s.approach)return s.real*f
  return f<.2?s.approach*f/.2:s.approach+s.run*(f-.2)/.8
}
export function stageTime(s,t) {
  if(s.intro)return t<s.intro ? .4*t/s.intro : .4+.6*(t-s.intro)/(s.real-s.intro)
  if(!s.approach)return t/s.real
  return t<s.approach ? .2*t/s.approach:.2+.8*(t-s.approach)/s.run
}

// Review trace only. This intentionally includes chassis and joint data
// alongside the cartesian path, and stops at every non-printing operation.
export function trace(program) {
  const out=['; LINEAGE    SCHEMATIC ONLY    NOT MACHINE CODE',
    '; Station-local XYZ in mm, E cumulative mL per arm, F ceiling mm/min.',
    '; Q = yaw shoulder elbow wrist in degrees, B = chassis x y yaw in mm mm deg.',
    '; L = needle length in mm. Manual stops separate the deposition blocks.',
    '; Pose comments sample each approach, hold and motor transfer. V = cup on/off.']
  const fix=x=>x.toFixed(4),degrees=x=>fix(x*180/Math.PI)
  for(const s of program.stages) {
    out.push('; '+s.name)
    if(!s.id||s.approach){
      const steps=s.motor!==undefined?100:20
      for(let j=0;j<=steps;j++){
        const f=(s.id ? .2 : 1)*j/steps
        const {q,wrist,red,ext,fab}=sampleProgram(program.geometry,program,s,f)
        const Q=[...q,wrist].map(degrees).join(' ')
        const B=[fix(red[0]*1e3),fix(red[1]*1e3),degrees(red[2])].join(' ')
        out.push('; '+s.key+' t '+fix(elapsed(s,f))+' Q '+Q+' B '+B+' L '+fix(55+35*ext)+' V '+Number(fab.vac))
      }
    }
    if(!s.id){out.push('M0 ; '+s.key+'   '+s.real+' s');continue}
    const {moves,length}=program.jobs[s.id],first=moves[s.start]
    function line(p,e,feed,layer) {
      const {red,q,wrist,ext}=printPose(s.id,p)
      const xyz=p.map((x,j)=>'XYZ'[j]+fix(x*1000)).join(' ')
      const Q=[...q,wrist].map(degrees).join(' ')
      const B=[fix(red[0]*1e3),fix(red[1]*1e3),degrees(red[2])].join(' ')
      out.push((feed?'G1 ':'G0 ')+xyz+' E'+e.toFixed(6)+' F'+Math.round((feed?flow.feed:flow.travel)*60000)+
        ' ; '+s.id+' Z-plane '+layer+' Q '+Q+' B '+B+' L '+fix(55+35*ext))
    }
    out.push('M0 ; Align with '+s.id)
    line(first.a,s.volume*1e6,false,first.layer)
    for(let j=s.start;j<s.end;j++) {
      const m=moves[j],l=(moves[j+1]?.length??length)-first.length
      line(m.b,(s.volume+l*section)*1e6,m.wet,m.layer)
    }
  }
  return out.join('\n')+'\n'
}
