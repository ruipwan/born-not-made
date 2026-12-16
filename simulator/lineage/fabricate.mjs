// One gel well shared by successive rigid batches. All transforms are in
// the current generation's frame. Each return ends at the docking plane.
import { flow, section, motors, motorLoad, gelLevel } from './slices.mjs?v=well1'
import { printPose, solveTip, gate, poised } from './reach.mjs?v=well1'
const {min,max,hypot,sin,cos,sqrt,PI}=Math
const mix=(a,b,u)=>a+(b-a)*u
const blend=(a,b,u)=>a.map((x,j)=>mix(x,b[j],u))
const clamp=t=>min(1,max(0,t))
const smooth=t=>{const u=clamp(t);return u*u*u*(10+u*(-15+6*u))}
const phase=(f,lo,hi)=>smooth((f-lo)/(hi-lo))
const route=(a,b,u)=>{
  const t=smooth(u)
  return {red:blend(a.red,b.red,t),q:blend(a.q,b.q,t),wrist:mix(a.wrist,b.wrist,t),
    grip:mix(a.grip,b.grip,t),ext:mix(a.ext,b.ext,t)}
}
const origin=[0,0,0],back=[-.31,0,0],lane=[-.31,-.375,0]
const rest=()=>({...poised(),red:lane})
const high=job=>job.id==='M2' ? .167 : .174
const block=(a,b,t)=>blend(a,b,smooth(t))

// End of long-stem printing to safe short-stem pose, in both directions.
// Retract as Z increases, so the wrist remains below the shell roof.
function leavePath(point,t) {
  const lift=phase(t,0,.46),exit=phase(t,.46,1)
  const p=blend([point[0],point[1],mix(point[2],.096,lift)],gate,exit)
  return solveTip(p,mix(1,.45,lift)*(1-exit))
}
function drivePose(cup,h,v) {
  const Y=-.390+.090*v,R=.324+.016*v
  const dy=cup[1]+.028*sin(h)-Y, dx=sqrt(R**2-dy**2)
  const red=[cup[0]+.028*cos(h)-dx+.115,Y,0]
  return solveTip([dx-.115,dy,cup[2]-.015],0,h,1,red)
}
function insert(program,s,f,fab) {
  const i=s.motor,m=program.drives[i],z=i===1?.188:.192
  const a=[m.stock[0],m.stock[1],z],b=[m.target[0],m.target[1],z]
  const cup=f<.25?blend(a,m.stock,phase(f,.15,.25)):f<.44?blend(m.stock,a,phase(f,.29,.44)):
    f<.62?blend(a,b,phase(f,.44,.62)):f<.78?blend(b,m.target,phase(f,.62,.74)):blend(m.target,b,phase(f,.78,.88))
  const pose=drivePose(cup,program.heading,i===1?phase(f,.44,.53):0)
  if(f<.15)return route(rest(),pose,f/.15)
  fab.drives[i]=f<.27?m.stock:f<.76?cup:m.target
  fab.weight=motorLoad(i,fab.drives[i][2],program.geometry.read.wl[0],m.mass)
  if(f>.88)return route(pose,rest(),(f-.88)/.12)
  fab.vac=f>=.27&&f<.76
  fab.cup=cup
  return pose
}

// The same compliant cup changes from +15 mm above the short needle to
// 3 mm below it. This extra stroke is an explicit design assumption.
function carry(cup,theta,red,fab,attached,extension=1) {
  const grip=mix(1,-11/7,extension)
  const p=[cup[0]+.028*cos(theta),cup[1]+.028*sin(theta),cup[2]+.003]
  if(attached){
    fab.vac=true
    fab.carried=[cup[0]+red[0],cup[1]+red[1],cup[2],theta]
  }
  return solveTip(p,0,theta,grip,red)
}
function remove(job,f,fab) {
  const [x,y,z]=job.origin
  const top=high(job),cup=[x,y,f<.30?mix(.136,z,phase(f,.10,.30)):mix(z,top,phase(f,.34,.53))]
  // The latch opens only after the bottom of the load clears the sill.
  const red=f<.77?blend(origin,back,phase(f,.53,.77)):blend(back,lane,phase(f,.77,1))
  const pos=carry(cup,0,red,fab,f>=.32,phase(f,.1,.24))
  return f<.10?route(poised(),pos,f/.1):pos
}
function deliver(job,f,fab) {
  const [x,y,z]=job.target,off=job.id==='Tab' ? .160 : job.id==='Lid' ? .174 : .178
  const top=job.id==='Lid'?mix(high(job),.183,phase(f,0,.21)):high(job)
  const turn=phase(f,0,.21),across=phase(f,.21,.55)
  const red=blend(lane,[x-off,lane[1],0],across)
  const cup=[mix(job.origin[0],off,turn),mix(job.origin[1],y-lane[1],turn),
    f<.76?mix(top,z,phase(f,.55,.74)):mix(z,top,phase(f,.78,.88))]
  if(job.id==='M1'){
    // Approach behind the battery tab. Roll in on the glass so the
    // raised bracket never has to pass through the bottom plate.
    const slide=.014*across*(1-phase(f,.71,.76))
    red[0]-=slide*cos(.9103);red[1]-=slide*sin(.9103)
    cup[2]=f<.76?mix(top,z,phase(f,.55,.71)):cup[2]
  }
  const pose=carry(cup,job.yaw*turn,red,fab,f<.76,1-phase(f,.79,.88))
  if(f>=.76)fab.landed.push(job.id)
  if(f<.88)return pose
  // First retreat above the cleared lane, then straighten the empty wrist.
  const from={...pose,red:blend(red,lane,phase(f,.88,.965))}
  return route(from,rest(),(f-.965)/.035)
}

// Check the whole bead envelope against the narrowest corner of each
// intersected cell of the same gel grid the viewer uses. The independent
// shell test also intersects the batch and exit corridor with the quilt.
export function inspectBatch(J,job,capacity) {
  const g=J.hull.gel
  let xmin=Infinity,xmax=-Infinity,ymax=0,zmin=Infinity,zmax=-Infinity
  let sx=0,sy=0,len=0
  for(const {a,b,d,wet} of job.moves)if(wet){
    xmin=min(xmin,a[0]-flow.width/2,b[0]-flow.width/2)
    xmax=max(xmax,a[0]+flow.width/2,b[0]+flow.width/2)
    ymax=max(ymax,Math.abs(a[1])+flow.width/2,Math.abs(b[1])+flow.width/2)
    zmin=min(zmin,a[2]-flow.height/2,b[2]-flow.height/2)
    zmax=max(zmax,a[2]+flow.height/2,b[2]+flow.height/2)
    sx+=d*(a[0]+b[0])*.5
    sy+=d*(a[1]+b[1])*.5
    len+=d
  }
  let width=Infinity
  for(let i=1;i<g.x.length;i++)if(g.x[i]>=xmin&&g.x[i-1]<=xmax)
    for(let j=1;j<g.z.length;j++)if(g.z[j]>=zmin&&g.z[j-1]<=zmax)
      width=min(width,g.hw[j-1][i-1],g.hw[j-1][i],g.hw[j][i-1],g.hw[j][i])
  const wall=.985*width-ymax,cover=gelLevel-zmax
  if(!(len>0 && xmin>J.read.dock_x && xmax<g.x.at(-1) && zmin>g.z[0] &&
    gelLevel<=g.z.at(-1) && cover>0 && wall>0 && Number.isFinite(width)))
    throw Error('Arm path outside the gel in the joined head: '+job.id)
  // Static dry lift, uniform density. Assume centred suction and a
  // compressive rim reaction inside the cup footprint. No added torque
  // from adhesion or an unmodelled gripper. An optimistic screen only.
  const offset=hypot(sx/len-job.origin[0],sy/len-job.origin[1])
  const weight=job.volume*flow.density*9.81
  const moment=weight*offset,limit=max(0,capacity-weight)*flow.radius
  return {wall,cover,offset,weight,moment,limit,balanced:weight<capacity&&moment<=limit}
}
const keyFor={Tab:'printSeat',Hub:'printHub',Cap:'printCap',Lid:'printLid'}
export function makeProgram(J,D,jobs,loose) {
  const base=loose.parts.M1,drives=motors(base,J.tank.zf),stages=[]
  const counts=Object.fromEntries(Object.keys(jobs).map(k=>[k,0]))
  const capacity=flow.pressure*PI*flow.radius**2*flow.seal
  let inserted=0,volume=0
  const checks={}
  const landed=[]
  function add(step) {
    stages.push({...step,source:'fab',before:{...counts},landed:[...landed],inserted,volume})
  }
  const drive=(i,name)=>{
    if(drives[i].mass*(9.81+flow.accel)>capacity)throw Error('Drive exceeds cup capacity')
    add({key:'insert'+drives[i].name,name,group:'Motors',motor:i,disp:8,real:58,
      text:'With flow off, the parent seats a supplied sealed drive in the cured housing. The head stays clear.'})
    inserted++
  }
  for(const job of Object.values(jobs)) {
    const id=job.id, name=job.name.toLowerCase(),group=inserted?'Motors':'Print arm'
    const common={piece:id,group},index=landed.length+1
    checks[id]=inspectBatch(J,job,capacity)
    if(job.volume*flow.density*(9.81+flow.accel)>capacity)throw Error('Batch exceeds static cup capacity')
    add({...common,key:keyFor[id]||'print'+id,id,start:0,end:job.moves.length,approach:12,run:job.time,
      name:'Print the '+name,disp:index===1?12:clamp(job.time/4000)*5+6,real:job.time+12,
      text:'Pass '+index+' of '+Object.keys(jobs).length+'. The arm reaches from the attached tail into the gel held inside its own head.'})
    volume+=job.volume
    counts[id]=job.moves.length
    add({...common,key:id==='M1'?'green':'set'+id,wait:true,name:'Set the '+name,disp:2,real:flow.green+10,
      text:'The valve closes. The part stays immersed until it can support its own weight.'})
    add({...common,key:'lift'+id,lift:true,name:'Lift the '+name,disp:5.5,real:32,
      text:checks[id].balanced?'The cup lifts the set part inside the head. Once it clears the sill the tail backs through the open cuff.':
        'The part clears the sill geometrically. Its off-centre load exceeds the estimated cup moment. This lift remains hypothetical.'})
    add({...common,key:'placeBatch'+id,place:true,name:'Place the '+name,disp:6,real:45,
      text:'The same arm aligns the solid section with its mating surface and releases the cup. No material flows outside the body.'})
    landed.push(id)
    if(id==='M1')drive(0,'Insert the yaw motor')
    if(id==='Cap'){drive(1,'Insert the left drive');drive(2,'Insert the right drive')}
    add({...common,group:inserted?'Motors':group,key:'redock'+id,redock:true,name:'Reconnect the tail',disp:3.6,real:36,
      text:'The empty arm returns to the head. The nozzle stays closed until both docking faces coincide.'})
  }
  add({key:'armCure',name:'Cure the five modules',group:'Motors',disp:5,real:flow.dwell,
    text:'The bond lines set before assembly. Cure time and strength remain assumptions.'})
  return {jobs,stages,drives,capacity,checks,volume,geometry:{arm:J.arm,base:J.base,read:{wl:[J.read.wl[0]]}},
    heading:base[3],empty:{...stages[0].before},first:poised(),order:D.order}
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
  const {jobs,drives}=program
  const fab={volume:s.volume,counts:{...s.before},landed:[...s.landed],piece:s.piece,
    drives:drives.map((m,i)=>i<s.inserted?m.target:m.stock),vac:false}
  const job=jobs[s.piece]
  let pos
  if(s.id){
    if(f<.20)pos=leavePath(job.moves[0].a,1-f/.20)
    else {
      const head=cursor(job,0,s.end,elapsed(s,f)-s.approach)
      fab.head=head;fab.counts[s.id]=f>=1?s.end:head.i
      fab.volume+=section*head.length
      pos=printPose(s.id,head.tip)
    }
  }else if(s.wait)pos=leavePath(job.moves.at(-1).b,clamp(f/.43))
  else if(s.lift)pos=remove(job,f,fab)
  else if(s.place)pos=deliver(job,f,fab)
  else if(s.motor!==undefined)pos=insert(program,s,f,fab)
  else if(s.redock)pos={...poised(),red:f<.50?block(lane,back,f*2):block(back,origin,2*f-1)}
  else pos=poised()
  fab.done=program.order.filter(id=>Object.values(jobs).every(j=>j.module!==id||fab.landed.includes(j.id)))
  fab.docked=pos.red[0]===0 && pos.red[1]===0 && pos.red[2]===0
  const fill=s.key==='armCure'?1-smooth(f):1
  if(fab.head?.move.wet && (!fab.docked || fab.head.tip[2]+flow.height/2>=gelLevel))
    throw Error('Open valve outside the docked head gel')
  return {...pos,head:[0,0,0],level:mix(.0805,gelLevel,fill),fab}
}
// Travel and deposition are compressed separately. The process clock and
// the optional feed-time playback still use seconds of physical motion.
export function elapsed(s,f) {
  if(!s.approach)return s.real*f
  return f<.2?s.approach*f/.2:s.approach+s.run*(f-.2)/.8
}
export function stageTime(s,t) {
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
  if(program.sample)out.push(
    '; A = printed shoulder XYZ in mm, R = socket angle in degrees.',
    '; Child B = base x y yaw. Child Q appears once both drives are installed.')
  const fix=x=>x.toFixed(4),degrees=x=>fix(x*180/Math.PI)
  for(const s of program.stages) {
    out.push('; '+s.name)
    if(!s.id||s.approach){
      const steps=s.motor!==undefined?100:20
      for(let j=0;j<=steps;j++){
        const f=(s.id ? .2 : 1)*j/steps
        const pose=program.sample ? program.sample(s,f) : sampleProgram(program.geometry,program,s,f)
        const {q,wrist,red,ext,fab}=pose
        const Q=[...q,wrist].map(degrees).join(' ')
        const B=[fix(red[0]*1e3),fix(red[1]*1e3),degrees(red[2])].join(' ')
        let mark='; '+s.key+' t '+fix(elapsed(s,f))+' Q '+Q+' B '+B+' L '+fix(55+35*ext)+' V '+Number(fab.vac)
        if(pose.link?.ready){
          const {a,tilt}=pose.link,[x,y,yaw]=pose.nroot
          mark+=' A '+a.map(v=>fix(v*1e3)).join(' ')+' R '+degrees(tilt)
          mark+=' Child B '+[fix(x*1e3),fix(y*1e3),degrees(yaw)].join(' ')
          if(pose.installed.includes('M2'))mark+=' Child Q '+[...pose.cq,pose.cw].map(degrees).join(' ')
        }
        out.push(mark)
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
