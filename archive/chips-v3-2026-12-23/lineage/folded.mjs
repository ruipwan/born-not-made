// The parent works from its own tail. A single payload stays in one
// coordinate frame from wet deposition through its first powered motion.
// Lengths in metres, angles in radians, time in seconds.
import { folded, linkageLayout, linkageLayers } from './linkage.mjs?v=fold1'
import { flow, gelLevel, section, toolpaths, motorLoad } from './slices.mjs?v=fold1'
import { solveTip, gate, poised } from './reach.mjs?v=fold1'
import { inspectBatch, cursor, elapsed } from './fabricate.mjs?v=fold1'

const { PI, cos, sin, min, max, asin, acos, atan2, hypot } = Math
const mix=(a,b,f)=>a+(b-a)*f
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const plus=(a,b)=>a.map((v,i)=>v+b[i])
const minus=(a,b)=>a.map((v,i)=>v-b[i])
const unit=x=>max(0,min(1,x))
const ease=x=>{const t=unit(x);return t*t*t*(10+t*(-15+6*t))}
const phase=(t,start,end)=>ease((t-start)/(end-start))
const zero=[0,0,0], rad=PI/180
const station=[.400,.420,PI], hinge=[station[0]-.022,station[1],.132]
const turn=110*rad, aim=PI+turn, startQ=[0,...folded], openQ=[0,20*rad,25*rad]
const stow=[0,0,71.5*rad], short=-11/7
const back=[-.310,0,0], lane=[-.310,.420,0]
const rest=()=>({...poised(),red:[0,.420,0]})
function change(a,b,t) {
  const u=ease(t)
  return {red:blend(a.red,b.red,u),q:blend(a.q,b.q,u),grip:mix(a.grip,b.grip,u),
    wrist:mix(a.wrist,b.wrist,u),ext:mix(a.ext,b.ext,u)}
}
function exit(point,t) {
  const a=phase(t,0,.48),b=phase(t,.48,1)
  return solveTip(blend([point[0],point[1],mix(point[2],gelLevel,a)],gate,b),(1-.55*a)*(1-b))
}
// The passive shoulder socket is part of the supplied motor case. Integrate
// gravity about its longitudinal pin, torsion preload and viscous damping.
// Locks at 90 degrees. This is a proposed bearing, not a new powered axis.
function spring(job,layout) {
  const m=job.volume*flow.density,dt=.001
  let y=0,z=0,I=0
  for(const mv of job.moves)if(mv.wet) {
    const a=minus(mv.a,layout.origin),b=minus(mv.b,layout.origin)
    const dm=mv.d*section*flow.density
    y+=dm*(a[1]+b[1])/2; z+=dm*(a[2]+b[2])/2
    for(const i of [1,2])I+=dm*(a[i]**2+a[i]*b[i]+b[i]**2)/3
  }
  const a=[0],preload=.205,rate=.068,damping=.090
  let w=0
  while(a.at(-1)<PI/2 && a.length<20000) {
    const q=a.at(-1),tau=preload-rate*q-9.81*(y*cos(q)-z*sin(q))-damping*w
    w+=dt*tau/I
    a.push(min(PI/2,q+dt*w))
  }
  if(a.at(-1)<PI/2) throw Error('The passive shoulder has stalled')
  const duration=(a.length-1)*dt
  return {m,I,preload,rate,damping,load:9.81*y,duration,at:f=>{
    const s=unit(f)*(a.length-1),i=Math.floor(s)
    return mix(a[i],a[i+1]??a[i],s-i)
  }}
}
// End of a constant-radius approach to a wrist held on the glass by its
// own vacuum cup. The floor remains the only external support.
export function toolSeat(J) {
  const A=J.arm
  const a=65*rad,h=J.tank.zf+A.tools.cup
  const b=asin((hinge[2]+A.L1*cos(a)+A.HEAD_BOT-h)/A.L2)
  const r=A.SF+A.L1*sin(a)+A.L2*cos(b)+A.STEM_F
  return {q:[0,a,b],r,h,origin:[station[0]+r*cos(aim),station[1]+r*sin(aim),h],heading:aim}
}
function toolApproach(J,seat,t) {
  const A=J.arm
  const u=seat.r-A.SF-A.STEM_F,v=seat.h-hinge[2]-A.HEAD_BOT+.052*(1-t)
  const d=hypot(u,v),a=atan2(u,v)-acos((A.L1**2+d*d-A.L2**2)/(2*A.L1*d))
  return [0,a,atan2(A.L1*cos(a)-v,u-A.L1*sin(a))]
}
function gripAt(cup,red,extend=1,angle=0) {
  const p=minus(plus(cup,[.028*cos(angle),.028*sin(angle),.003]),red)
  return solveTip(p,0,angle,mix(1,short,extend),red)
}
function makeJob(J,layout) {
  const layers=linkageLayers(J).map(layer=>({
    z:layer.z+layout.origin[2],
    chains:layer.chains.map(chain=>chain.map(p=>plus(p,layout.origin)))
  }))
  return {...toolpaths(layers,'Linkage'),module:'Linkage',name:'Folded arm',
    origin:plus(layout.origin,layout.pickup),target:plus(hinge,layout.pickup),yaw:0}
}
export function makeFolded(J,D,homePose=null) {
  const layout=linkageLayout(J),job=makeJob(J,layout),roll=spring(job,layout)
  const seat=toolSeat(J),hover=toolApproach(J,seat,0)
  const capacity=flow.pressure*PI*flow.radius**2*flow.seal,check=inspectBatch(J,job,capacity)
  const home=J.stages.find(s=>s.key==='gel').i0
  const idle=homePose??{...poised(),q:['q0','q1','q2'].map(k=>J.fr[k][home]),grip:0}
  const drives=[
    {name:'Yaw',mass:.245,target:[.396,.420,.076],stock:[.396,.420,.076]},
    {name:'Left',mass:.257,target:[.378,.486,.153],stock:[.260,.573,J.tank.zf+.047]},
    {name:'Right',mass:.257,target:[.378,.354,.153],stock:[.260,.263,J.tank.zf+.047]}
  ]
  const stages=[]
  function add(key,name,group,disp,real,text,opt={}){
    stages.push({key,name,group,source:'fab',disp,real,text,step:stages.length,
      piece:job.id,inserted:1,volume:stages.length>1?job.volume:0,...opt})
  }
  add('approach','Fill the joined head','Print arm',3.5,24,
    'The head and tail stay joined. One four-axis arm reaches into its own support gel.')
  add('printLinkage','Print the folded arm','Print arm',34,job.time+12,
    'The lower links, joint plates and upper links share one build. The nozzle leaves gel between the pins and the moving eyes.',
    {id:job.id,start:0,end:job.moves.length,approach:12,run:job.time})
  add('setLinkage','Cure in place','Print arm',4,flow.dwell+10,
    'One cure for the entire linkage. The rigid ink, free-running joints and holding the fold during extraction still require testing.',{wait:true})
  add('liftLinkage','Lift once','Lift',10,49,
    'The cup contacts the upper flange. The tail backs out only after the underside clears the sill. Flow stays closed.',{lift:true})
  add('seatLinkage','Seat the shoulder','Lift',9,44,
    'The parent lowers the folded linkage onto the spring socket of a supplied battery and yaw base. It releases the cup and clears the joint.',{place:true})
  add('raiseLinkage','Turn upright','Assemble',5,roll.duration,
    'The preloaded socket turns the shoulder through 90° and latches. Gravity and a damped torsion spring govern the rotation.')
  add('insertLeft','Fit the first drive','Assemble',8,58,
    'The parent carries the first sealed drive from the glass to the upright shoulder.',{motor:1})
  add('insertRight','Fit the second drive','Assemble',8,58,
    'The opposed drive seats on the other side. The parent withdraws before the new arm moves.',{motor:2,inserted:2})
  add('unfold','First movement','Unfold',7,12,
    'The two drives open the folded linkage under its own power. The tool remains on the glass.',{inserted:3})
  add('takeTool','Collect the wrist','Unfold',12,64,
    'The new base turns on its wheels. The wrist plate lowers onto its own tool. The tool cup releases the glass after docking.',{inserted:3})
  add('park','Test and fold','Unfold',9,47,
    'The new arm raises the tool, tests its fourth axis and folds. Its base turns back to face the parent.',{inserted:3})
  add('resume','Return to the head','Head',8,84,
    'The parent returns to its own chamber. The independent arm waits while the parent makes the double walls.',{inserted:3})
  const index=Object.fromEntries(stages.map(s=>[s.key,s.step]))
  const first=job.moves[0].a,last=job.moves.at(-1).b
  const lifted=[job.origin[0],job.origin[1],.174],landing=job.target
  const high=plus(lifted,lane)
  const arrive=[landing[0]-.169, .420,0]
  const over=[landing[0],landing[1],.174]
  const withdraw=gripAt(over,arrive,0)
  const hold={...poised(),red:lane}
  function sample(s,f) {
    const k=s.key,t=s.step,after=key=>t>index[key],printed=after('printLinkage')
    const fab={piece:job.id,counts:{Linkage:printed ? job.moves.length : 0},landed:[],
      done:printed?['Linkage']:[],volume:s.volume,vac:false,
      drives:drives.map((m,i)=>i<s.inserted?m.target:m.stock)}
    const link={a:layout.origin,tilt:0,heading:PI,ready:printed}
    let pos=poised(),cq=startQ,cw=0,yaw=PI,toolOn=after('takeTool')
    if(after('liftLinkage'))link.a=minus(high,layout.pickup)
    if(after('seatLinkage'))link.a=hinge
    if(after('raiseLinkage'))link.tilt=PI/2
    if(k==='approach')pos=change(idle,poised(),f)
    if(k==='printLinkage'){
      if(f<.20)pos=exit(first,1-f/.20)
      else{
        const hit=fab.head=cursor(job,0,s.end,elapsed(s,f)-s.approach)
        fab.counts.Linkage=f>=1?s.end:hit.i
        fab.volume=hit.length*section
        pos=solveTip(hit.tip,1)
      }
    }
    if(k==='setLinkage')pos=exit(last,unit(f/.46))
    if(k==='liftLinkage'){
      const z=f<.29?mix(.136,job.origin[2],phase(f,.10,.29)):mix(job.origin[2],.174,phase(f,.32,.54))
      const red=f<.77?blend(zero,back,phase(f,.54,.77)):blend(back,lane,phase(f,.77,1))
      const cup=plus([job.origin[0],job.origin[1],z],red)
      pos=gripAt(cup,red,phase(f,.1,.23))
      if(f<.1)pos=change(poised(),pos,f/.1)
      if(f>=.30){
        fab.vac=true
        link.a=minus(cup,layout.pickup)
      }
    }
    if(k==='seatLinkage'){
      const move=phase(f,.0,.48),red=blend(lane,arrive,move)
      const cup=f<.48?blend(high,over,move):blend(over,landing,phase(f,.48,.63)-phase(f,.69,.77))
      pos=gripAt(cup,red,1-phase(f,.69,.77))
      if(f<.66) {
        fab.vac=true
        link.a=minus(cup,layout.pickup)
      }else link.a=hinge
      if(f>=.77)pos=change(withdraw,rest(),(f-.77)/.23)
    }
    if(k==='raiseLinkage'){
      pos=rest()
      link.tilt=roll.at(f)
    }
    if(s.motor!==undefined){
      const i=s.motor,m=drives[i],a=[m.stock[0],m.stock[1],.171],b=[m.target[0],m.target[1],.171]
      const cup=f<.28?blend(a,m.stock,phase(f,.13,.26)):
        f<.45?blend(m.stock,a,phase(f,.30,.45)):
        f<.62?blend(a,b,phase(f,.45,.62)):
        blend(b,m.target,phase(f,.62,.72)-phase(f,.76,.85))
      // Travel past the long CF member before the input shaft enters
      // the central space between the two drive seats.
      if(i===2&&f>=.45&&f<.62)cup[1]=mix(a[1],b[1],phase(f,.49,.62))
      // Line up the right drive with the approach axis. An offset tail
      // sweeps the moving G cap too close to C when the cup withdraws.
      const red=[cup[0]-.167,i===1 ? .444 : m.target[1],0]
      // Move the cup toward the heavier reducer on the paired build.
      pos=gripAt(homePose&&i===2?plus(cup,[0,.006,0]):cup,red,phase(f,.13,.22)-phase(f,.76,.85),homePose&&i===2?-asin(.006/.028):0)
      if(f<.13)pos=change(rest(),pos,f/.13)
      if(f>=.85){
        const parked=rest()
        pos=change(pos,parked,(f-.85)/.15)
        // The right approach runs beside the upper EG flange. Start the
        // longitudinal retreat before steering back across its plane.
        if(i===2)pos.red[1]=mix(red[1],parked.red[1],phase(f,.915,1))
      }
      fab.vac=f>=.28&&f<.74
      fab.drives[i]=f<.28?m.stock:fab.vac?cup:m.target
      fab.weight=motorLoad(i,fab.drives[i][2],J.read.wl[0],m.mass)
    }
    if(k==='unfold'){
      pos=change(rest(),hold,phase(f,0,.34))
      cq=blend(startQ,openQ,phase(f,.27,1))
    }
    if(k==='takeTool'){
      pos=hold
      yaw=PI+turn*phase(f,.01,.46)
      cq=f<.68?blend(openQ,hover,phase(f,.46,.68)):
        toolApproach(J,seat,phase(f,.68,.9))
      toolOn=f>=.94
    }
    if(k==='park'){
      pos=hold
      cq=f<.29?toolApproach(J,seat,1-phase(f,0,.29)):blend(hover,stow,phase(f,.29,.72))
      yaw=aim-turn*phase(f,.73,1)
      cw=.55*(phase(f,.39,.55)-phase(f,.55,.72))
    }
    if(k==='resume'){
      cq=stow
      const red=f<.38?blend(lane,back,phase(f,0,.38)):blend(back,zero,phase(f,.38,.78))
      pos=change({...poised(),red},idle,(f-.78)/.22)
    }
    if(fab.vac && (s.place || s.lift))fab.carried=plus(link.a,layout.pickup)
    if(after('seatLinkage')||k==='seatLinkage'&&f>=.66)fab.landed.push(job.id)
    if(printed && after('raiseLinkage')){
      link.heading=yaw
      link.a=plus([station[0],station[1],.132],[.022*cos(yaw),.022*sin(yaw),0])
    }
    fab.docked=pos.red.every(v=>v===0)
    if(fab.head?.move.wet && (!fab.docked||fab.head.tip[2]+flow.height/2>=gelLevel))
      throw Error('Extrusion outside the attached gel chamber')
    const nroot=[station[0],station[1],yaw]
    if(yaw!==PI)for(const [i,{target}] of drives.entries()){
      const dx=target[0]-station[0],dy=target[1]-station[1],a=yaw-PI
      fab.drives[i]=[station[0]+dx*cos(a)-dy*sin(a),station[1]+dx*sin(a)+dy*cos(a),target[2]]
    }
    const level=mix(J.fr.gel[home],gelLevel,k==='approach'?ease(f):k==='resume'?1-ease(f):1)
    const installed=['M1','P']
    if(s.inserted===3 || (k==='insertRight'&&f>=.74))installed.push('M2','M3')
    if(toolOn)installed.push('M4')
    const parts=Object.fromEntries(D.order.map(id=>[id,[0,0,0,0,installed.includes(id)?(id==='P'?5:3):0]]))
    return {...pos,head:zero,level,z:level,fab,link,nroot,parts,installed,cq,cw,toolOn,
      toolGrip:toolOn?(-8/7)*(k==='takeTool'?1-phase(f,.94,1):0):-8/7,
      toolCrank:toolOn?(k==='takeTool'?1:k==='park'?1-phase(f,.29,.5):0):1,
      mode:0,nbx:0,early:true,gel:0,pen:0,crank:0}
  }
  return {sample,stages,drives,seat,roll,layout,checks:{Linkage:check},capacity,
    volume:job.volume,jobs:{Linkage:job},first:poised(),order:D.order}
}
