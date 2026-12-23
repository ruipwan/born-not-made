// Reduced dynamics for the original Double Wall and Tail Copy tracks.
// Metres, seconds, kg, N. Shell shape and wheel paths are prescribed.
// The vertical release, subsequent free draft and glass contact are not.
import {env,heads,immersion} from './hydro.mjs?v=pair2'
import {slot} from './drive-slot.mjs?v=pair2'
import {correctedLevel} from './postures.mjs?v=pair2'
import {copyPose} from './relay.mjs?v=pair2'
import {pairedKit,kitMass} from './mate.mjs?v=pair2'
const {max,min,hypot,cos,sin,PI,abs}=Math
const clip=t=>min(1,max(0,t))
const mix=(a,b,t)=>a+t*(b-a)
const ease=t=>{t=clip(t);return t**3*(10-15*t+6*t*t)}
const phase=(f,a,b)=>ease((f-a)/(b-a))
const zero=[0,0,0]
const xy=(p,dz=0)=>[p[0],p[1],dz]
const add=(a,b)=>a.map((x,i)=>x+b[i])
const yaw=a=>[0,0,sin(a/2),cos(a/2)]
const lerpTable=(x,table)=>{
  x=max(0,min(table.length-1,x))
  const i=Math.floor(x)
  return mix(table[i],table[min(table.length-1,i+1)],x-i)
}

// The 12 mL/min outlet at 177 mm/s from the reference is only 35.4 µN.
// Changing physical time leaves the display timeline and seek points intact.
const jetLimit=env.waterDensity*12e-6/60*.177
export function paceGlide(line) {
  let t=0
  for(const s of line.sequence) {
    if(s.k==='free'){
      s.real=1600
      s.text='The new head floats on its open bowl. The outlet drives a slow glide as water enters for trim.'
    }
    if(s.k==='position'){
      s.real=2200
      s.text='The head brakes and takes on water until its keel touches glass. The parent moves into position for the tail.'
    }
    s.r0=t
    t+=s.real
  }
  line.real=t
  return line
}

// Hydrostatic roots for J.nbk keys 226–264. See tests/late.test.mjs for
// direct integration of the original outer grid under the free surface.
// During this transient the emerging shape is quite different from the
// fully open bowl. Using the latter's area here would lift the rear rim.
const dryDzMM=[-26.3,-25.6,-24.3,-24.5,-23.9,-23.6,-23.4,-23.1,-23,-22.9,
  -22.9,-22.9,-22.9,-22.6,-21.9,-20.8,-19.2,-17,-14.2,-10.8,-6.8,-2.3,
  2.7,8.1,13.7,19.4,25.1,30.7,36,40.9,45.2,48.9,51.9,54.2,55.8,56.8,57.2,57.3,57.3]
// At the first clear frame the bowl displaces 0.4 L with no correction.
// The secant stiffness closes on the clipped hydrostatic root. Damping
// is an assumed wet heave coefficient. Evaluate the critical response to
// gravity directly, so playback rate and seeking cannot change the result.
function release(k,seconds,mass,rest) {
  const A=lerpTable(k-226,dryDzMM)*.001
  const target=mix(A,rest,phase(k,260,263.3333))
  const stiffness=(mass-.400)*env.g/.0263
  const w=Math.sqrt(stiffness/mass),t=max(0,seconds),d=Math.exp(-w*t)
  const dz=target*(1-(1+w*t)*d),vz=target*w*w*t*d
  const buoyancy=mass*env.g+stiffness*(target-dz)
  return {dz,vz,buoyancy,damping:-2*mass*w*vz}
}
// For an open bowl the outside still displaces water up to the lip.
// The filling water is carried mass, not a reduction in outside volume.
function draft(body,mass,level) {
  let volume=mass/env.waterDensity
  for(const c of body.cells){
    if(volume<=c.volume)return level-(c.p[2]+(volume/c.volume-.5)*c.size[2])
    volume-=c.volume
  }
  throw Error('Head trim would overtop the rear sill')
}
// A slow jet glide requires thrust in either direction and an inlet for
// replacement water. Passive inflow into the chamber, control of trim,
// braking and purge during gel fill remain design assumptions.
function cruise(line,J,st,h,level) {
  const {s,f}=st,k=s.k
  const second=k==='position',moving=k==='free'||second
  const x0=second?.6:0,end=line.stride-J.read.nb_dock_tdx
  const dx=second?end-.6:.6,r=second?1.4:1,t=clip(f*r),rate=r/s.real
  const glideX=moving?x0+dx*ease(t):end
  const vx=moving?dx*30*t*t*(1-t)**2*rate:0
  const ax=moving?dx*60*t*(1-t)*(1-2*t)*rate**2:0
  // 1.05 mm below the parent datum the actual keel touches the glass.
  // The tail takes that small lift on final magnetic closure.
  const floor=J.tank.zf+.01395
  const seated=k==='join'?phase(f,.88,1):k==='relay_gel'?1:0
  const stop=immersion(h,{p:[0,0,floor],level}).displaced*env.waterDensity
  const u=moving?(second?.5+.5*phase(f,0,.84):.5*ease(f)):1
  const extra=second?.10*phase(f,.84,.98):moving?0:.10
  const intake=(stop-h.mass)*u+extra
  const dz=u<1?max(floor,draft(h,h.mass+intake,level)):floor*(1-seated)
  // At intake, accelerate incoming water from rest in the tank. Ignoring
  // that momentum flux would understate the jet force while taking on trim.
  const r2=second?.84:1,tf=clip(f/r2)
  const dm=moving?(stop-h.mass)*15*tf*tf*(1-tf)**2/(r2*s.real):0
  return {glideX,vx,ax:ax+dm*vx/(h.mass+intake),dz,intake,seated}
}

// Minimum z of the original tail grid during registration onto the
// deployed shell in setKey(), in mm. The mouth clears at key 117.4.
const keelMM=[-5.516,-6.365,-7.250,-8.135,-8.984,-9.766,-10.451,
  -11.017,-11.450,-11.747,-11.919,-11.989,-12,-12,-12]
function shellDrop(J,st,c,h,level){
  const k=st.s.k
  if(!c||c.mode===0)return {tailDz:0}
  if(c.mode===2) {
    // The 8 mm run of the deck edge lifts the empty tail 3 mm.
    const seated=k==='drivein'?phase(c.nroot[0]-c.tail[0],-J.base[0]-slot.run,-J.base[0]):c.x>=1849?1:0
    return {tailDz:(J.tank.zf+.012)*(1-seated),seated,grounded:!seated}
  }
  if(c.kf<117.5)return {tailDz:0}
  const distance=lerpTable(c.kf-117,keelMM)*.001-J.tank.zf
  const t=(c.kf-117.5)*(st.s.real/27)
  const load=immersion(h,{level}).apparent
  if(load<=0)return {tailDz:0,grounded:false}
  // Free sinking with quadratic drag, stopped by unilateral floor contact.
  const b=.5*env.waterDensity*env.dragCd*h.area[2],w=Math.sqrt(load*b)/h.mass
  const z=h.mass/b*(w*t+Math.log1p(Math.exp(-2*w*t))-Math.LN2)
  return {tailDz:-min(distance,z),grounded:z>=distance,
    vz:z>=distance?0:-Math.sqrt(load/b)*Math.tanh(w*t)}
}

// Convex outer silhouettes in plan. Samples are the support distances of
// all Double Wall outer vertices, rounded *out* to 1 µm on 32 directions.
// Tested against the original vertex arrays, including the ends. This is
// a conservative broad contact check, not a claim of shell FE collision.
const headH=[.443651,.448370,.439022,.414789,.375616,.325155,.265650,.203077,
  .168350,.152433,.133728,.113594,.089096,.061174,.030900,-.000560,-.031049,
  -.000560,.030900,.061174,.089096,.113594,.133728,.152448,.168350,.203074,
  .265639,.324986,.375510,.414745,.439203,.448125]
const tailH=[.032,.06143,.088498,.112165,.131522,.145825,.154524,.157284,.154,
  .157047,.181055,.229968,.290812,.341352,.378971,.402163,.41,.402163,.378971,
  .341352,.290812,.229968,.181055,.157047,.154,.157284,.154524,.145825,.131522,
  .112165,.088498,.06143]
function polygon(h) {
  // At the square rim several adjacent direction planes can coincide
  // to rounding precision. Intersect *all* half spaces to avoid inverted
  // micrometre edges becoming spurious separating axes.
  let points=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(let i=0;i<h.length;i++){
    const x=cos(i*PI/16),y=sin(i*PI/16),dst=([u,v])=>h[i]-u*x-v*y
    let a=points.at(-1),d=dst(a)
    const out=[]
    for(const b of points){
      const t=dst(b)
      if((d>=0)!==(t>=0))out.push(a.map((u,j)=>mix(u,b[j],d/(d-t))))
      if(t>=0)out.push(b)
      a=b;d=t
    }
    points=out
  }
  return points
}
export const outlines={head:polygon(headH),tail:polygon(tailH),
  // Folded arm, including the encoder edges, battery and crank tip.
  pack:[[-.080,-.076],[.010,-.090],[.034,-.090],[.051,-.088],[.091,-.076],
    [.147,-.038],[.165,-.020],[.167,-.002],[.167,.002],[.165,.020],
    [.147,.038],[.091,.076],[.051,.088],[.034,.090],[.010,.090],[-.080,.076]]}
function shape(id,points,[x,y,h]) {
  const c=cos(h),s=sin(h)
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  const v=points.map(([u,w])=>{
    const X=x+c*u-s*w,Y=y+s*u+c*w
    l=min(l,X);r=max(r,X);b=min(b,Y);t=max(t,Y)
    return [X,Y]
  })
  return {id,v,l,r,b,t}
}
function axisGap(A,B,g) {
  let a=A.at(-1)
  for(const b of A){
    const x=b[1]-a[1],y=a[0]-b[0]
    let d=Infinity
    for(const p of B)d=min(d,(p[0]-a[0])*x+(p[1]-a[1])*y)
    g=max(g,d/hypot(x,y))
    a=b
  }
  return g
}
function clearance(line,st,poses,free,open,mounted){
  const {g,dx}=st.s
  const set=[],{head,tail,pack}=outlines
  const add=(id,poly,p)=>set.push(shape(id,poly,p))
  add('tail',tail,poses.tail)
  add('head',head,poses.head)
  const mate=line.program.mate?.dock??[.8,.88,PI]
  add('B1',head,mate);add('B2',tail,mate)
  if(!mounted)add('arm',pack,poses.pack)
  if(free)add('new head',head,poses.infant)
  if(open)add('new tail',tail,poses.shell)
  if(g>0){
    const prev=[line.old[g-1][0]-dx,line.old[g-1][1],0]
    add('past head',head,prev);add('past tail',tail,prev)
    add('past B1',head,[mate[0]-line.stride,mate[1],PI])
    add('past B2',tail,[mate[0]-line.stride,mate[1],PI])
  }
  let minGap=Infinity,pair=[]
  const check=(d,a,b)=>{if(d<minGap){minGap=d;pair=[a,b]}}
  for(let i=0;i<set.length;i++){
    const a=set[i]
    check(min(a.l+dx-line.x0,line.x1-a.r-dx,line.y1-a.t,a.b+line.y1),a.id,'glass')
    for(let j=0;j<i;j++){
      const b=set[j],p=b.id+' / '+a.id
      // Docking faces share a rolled edge. Do not count that intentional
      // contact as a pass-through. The arm enters the open cuff.
      if(p==='B1 / B2'||p==='past head / past tail'||p==='past B1 / past B2'
        ||p==='arm / new tail'&&st.s.k==='drivein')continue
      const d=max(a.l-b.r,b.l-a.r,a.b-b.t,b.b-a.t)
      if(d>minGap)continue
      const gap=max(axisGap(a.v,b.v,d),axisGap(b.v,a.v,d))
      const seat=(p==='tail / head'||p==='new head / new tail')
      if(seat&&gap>=-.0011&&gap<=.003)continue
      check(gap,b.id,a.id)
    }
  }
  return {minGap,pair}
}

// Keep the source time scale in the inverse dynamics. A modest derivative
// window avoids differentiating the 0.1 mm quantisation as actuator shocks.
function reference(line,J,D,s,f,c) {
  let x=0
  if(s.source==='head')x=mix(s.i0,s.i1-1,f)
  else c??=copyPose(line,J,D,{s,f})
  const i=Math.floor(x),value=k=>mix(J.fr[k][i],J.fr[k][i+1]??J.fr[k][i],x-i)
  return {head:c?.head??[value('hdx'),value('hdy'),0],tail:c?.red??[value('tdx'),value('tdy'),0],
    pack:c?.nroot??line.waiting.nroot,shell:c?.tail??zero,level:correctedLevel(J,s,f,c?.z??value('gel')),
    kf:value('nbi'),pr:value('pr'),push:value('Fn'),waterZ:J.read.wl[i]}
}
function inertial(a,b,c,dt){
  return {v:[(c[0]-a[0])/(2*dt),(c[1]-a[1])/(2*dt),0],
    acc:[(c[0]-2*b[0]+a[0])/dt**2,(c[1]-2*b[1]+a[1])/dt**2,0]}
}
const part=(name,mass)=>({name,mass})
const sum=a=>a.reduce((x,p)=>x+p.mass,0)
function forces(id,name,parts,p,v,acc,load,contact,floor=false) {
  const mass=sum(parts),weight=mass*env.g,{buoyancy,drag}=load
  const net=weight-buoyancy-drag[2]+mass*acc[2],support=max(0,net)
  return {id,name,parts,p,v,mass,weight,buoyancy,drag,contact,support,
    drive:hypot(mass*acc[0]-drag[0],mass*acc[1]-drag[1]),
    displaced:load.displaced,fraction:load.fraction,normal:floor?support:0}
}
function fixed(id,name,b,pose,z,rate,level,contact) {
  const p=xy(pose,z),q=yaw(pose[2]),{v,acc}=rate
  const load=immersion(b,{p,q,v,level})
  return forces(id,name,b.parts,p,v,acc,load,contact,true)
}
function combine(body,also) {
  body.parts=body.parts.concat(also.parts)
  body.drag=add(body.drag,also.drag)
  const total=body.displaced/body.fraction+also.displaced/also.fraction
  for(const k of ['mass','weight','buoyancy','displaced','drive','normal','support'])body[k]+=also[k]
  body.fraction=body.displaced/total
  return body
}

// Only the wet fraction of a print has a weight and a displaced volume.
// Through the highly folded section, use a mixture of the gel and exposed
// envelopes. Inverse loads here are support *requirements*, not a solved
// soft-body contact pressure or a guaranteed feasible pressure distribution.
function opening(id,name,parts,f,volume,area,wet,exposed,p,exited=false) {
  parts=parts.map(v=>part(v.name,v.mass*f))
  const displaced=f*mix(volume,exposed,wet)
  const buoyancy=env.g*env.gelDensity*displaced
  const body=forces(id,name,parts,p,zero,zero,{buoyancy,displaced,
    fraction:displaced/volume,drag:zero},wet>0?'Lip + gel':'Gel')
  body.fluid='gel'
  body.yieldLimit=area*env.yieldPa*(1-wet)
  if(!wet&&body.support>body.yieldLimit)body.contact='Gel + floor'
  if(exited){
    body.fluid='water'
    body.contact='Lip'
  }
  return body
}
const kitCache=new WeakMap()
function kitLoads(J,s,f,level) {
  if(!kitCache.has(J))kitCache.set(J,kitMass(J))
  const state=pairedKit(J,s.k,f)
  const df=min(.001,f,1-f),dt=df*s.real||1
  const prev=df?pairedKit(J,s.k,f-df):state,next=df?pairedKit(J,s.k,f+df):state
  return kitCache.get(J).map((h,i)=>{
    const p=state.tiles[i],a=prev.tiles[i],b=next.tiles[i]
    const v=p.map((_,j)=>(b[j]-a[j])/(2*dt))
    const acc=p.map((x,j)=>(b[j]-2*x+a[j])/(dt*dt))
    const load=immersion(h,{p,v,fluid:'gel',level})
    const stock=s.k==='gel'||(s.k==='kit'&&f<i*.5+.115)
    const held=state.kit===1&&state.kset===i+1
    const tile=forces(i?'controller':'pump',i?'Battery':'Pump',h.parts,p,v,acc,
      load,held?'Cup A':stock?'Bowl':'Gel',false)
    tile.fluid='gel'
    tile.yieldLimit=load.support
    return tile
  })
}

export function lateLoads(line,J,D,st,copy,H) {
  const {s,f}=st,k=s.k
  if(s.source==='fab')throw Error('Use rigid solver during assembly')
  const c=s.source==='head'?null:copy??copyPose(line,J,D,st)
  const now=reference(line,J,D,s,f,c)
  const waterZ=now.waterZ,dt=min(f,1-f,.012)
  const before=dt?reference(line,J,D,s,f-dt):now
  const after=dt?reference(line,J,D,s,f+dt):now
  const rates=id=>inertial(before[id],now[id],after[id],dt*s.real||1)
  const bodies=[]
  const mate=line.program.mate?.dock??[.8,.88,PI]
  // Submerged print volume raises the free surface, without adding
  // an equal volume of gel to the head's inventory.
  const fill=s.source==='head' ? Math.min(now.level,J.fr.gel[line.ref.print.i0]) : now.level
  const head=heads(J,fill).head
  const separation=hypot(now.head[0]-now.tail[0],now.head[1]-now.tail[1])
  const headDz=(J.tank.zf+.01395)*phase(separation,.0002,.003)
  const A=fixed('head','Head A',head,now.head,headDz,rates('head'),waterZ,
    separation>=.003?'Keel':'Dock')
  const T=fixed('tail','Tail A',s.g?H.shell:H.tail,now.tail,0,rates('tail'),waterZ,'Wheels')
  if(s.g)combine(T,fixed('arm','Arm',H.pack,now.tail,J.base[2],rates('tail'),waterZ,'Wheels'))
  const stationary={v:zero,acc:zero}
  const B=fixed('mate','Parent B',H.parent,mate,0,stationary,waterZ,'Glass')
  const pack=fixed('pack','Arm',H.pack,now.pack,J.base[2],rates('pack'),waterZ,'Wheels')
  bodies.push(A,T,B,pack)
  const separate=['gel','kit','change','print','cure'].includes(k)
  if(separate)bodies.push(...kitLoads(J,s,f,now.level))
  let dz=0,glideX=0
  const gliding=k==='free'||!!c
  const released=k==='birth_d'&&now.kf>=226
  if(gliding||released){
    const h=H.infant
    const parts=h.parts.slice()
    let vx=0,vz=0,ax=0,transition,grounded=false,contact='Float'
    if(gliding){
      const u=cruise(line,J,st,h,waterZ)
      ;({glideX,dz,vx,ax}=u)
      const gel=(c?.gn??0)*.001*env.gelDensity
      const water=max(0,u.intake-gel)
      if(water)parts.push(part('Water in bowl',water))
      if(gel)parts.push(part('Replacement gel',gel))
      grounded=dz<=J.tank.zf+.01395+1e-8
      contact=u.seated?'Dock':grounded?'Keel':'Float'
    }else{
      const rest=draft(h,h.mass,waterZ)
      transition=release(now.kf,(now.kf-226)*s.real/(s.i1-s.i0-1)*3,h.mass,rest)
      ;({dz,vz}=transition)
    }
    const p=[J.read.nb_dock_tdx+glideX,0,dz],v=[vx,0,vz]
    now.infant=xy(p)
    const load=immersion(h,{p,v,level:waterZ})
    if(transition){
      load.buoyancy=transition.buoyancy
      load.displaced=load.buoyancy/(env.waterDensity*env.g)
      load.fraction=load.displaced/h.volume
      load.drag[2]=transition.damping
    }
    const baby=forces('infant','New head',parts,p,v,[ax,0,0],load,contact,grounded)
    if(contact==='Float'){
      baby.support=0
      baby.jetLimit=jetLimit
    }
    if(contact==='Dock'){
      pack.normal+=baby.support
      pack.support=pack.normal
    }
    bodies.push(baby)
  }else if(k==='print'||k==='cure'||k.startsWith('birth_')){
    const fWet=k==='print'?clip(now.pr):1
    const u=phase(now.kf,20,180)
    // Count the electronics once, under their own seals until the
    // curing pass ends. The head then carries them in its own pockets.
    const kit=H.folded.parts.at(-1)
    const parts=H.folded.parts.slice(0,-1)
    if(!separate)parts.push(kit)
    if(u>0){
      parts[2]=part('Retained gel',mix(.410,.200,u))
      parts.push(part('Sealed air',H.infant.parts[3].mass*u))
    }
    const b=opening('infant','New head',parts,fWet,H.folded.volume-(separate?kit.volume:0),
      H.folded.area[2],u,.0004,[.18,0,.041],now.kf>=180)
    if(now.kf>=180){
      b.displaced=mix(.0001,.00016,phase(now.kf,180,211))+.00024*phase(now.kf,211,226)
      b.buoyancy=env.waterDensity*env.g*b.displaced
      b.support=b.weight-b.buoyancy
      b.fraction=b.displaced/H.folded.volume
    }
    // Recorded design load is a reference, not a failure strength.
    // The remaining load needs to be taken by the wrist or keel support.
    if(now.kf>=180&&b.support>J.r2.lip.load_N){
      b.lipDemand=b.support
      b.review='Lip load split unverified'
    }
    b.drive=now.push
    bodies.push(b)
  }

  const drop=shellDrop(J,st,c,H.bareShell,waterZ)
  if(c?.mode===2||c?.mode===1&&c.kf>=117.5){
    const fGel=k==='ballast'?clip(c.gel):['leave','return','join','relay_gel'].includes(k)?1:0
    const {v,acc}=rates('shell')
    v[2]=drop.vz??0
    const p=xy(c.tail,drop.tailDz),h=H.bareShell
    const load=immersion(h,{p,q:yaw(c.tail[2]),v,level:waterZ})
    const parts=h.parts.slice(0,-1)
    if(fGel<1)parts.push(part('Circuit air',h.parts.at(-1).mass*(1-fGel)))
    if(fGel)parts.push(part('Circuit gel',H.shell.parts.at(-1).mass*fGel))
    const mounted=drop.seated>0
    const shell=forces('shell','New tail',parts,p,v,acc,load,
      drop.grounded?'Keel':mounted?'Axle':'Sinking',drop.grounded)
    if(mounted){
      pack.normal+=shell.support
      pack.support=pack.normal
    }else if(!drop.grounded)shell.support=0
    bodies.push(shell)
  }else if(c?.mode===1||k==='tail_print'){
    const fraction=k==='tail_print'?f:1,h=H.bareShell
    bodies.push(opening('shell','New tail',h.parts,fraction,.00134,.152*.192,
      phase(c.kf,43,117),immersion(h,{level:waterZ}).displaced,[.599,0,.041]))
  }
  const gap=clearance(line,st,now,gliding,c?.mode===2,drop.seated>=1)
  const ok=gap.minGap>=-1e-6&&bodies.every(b=>b.jetLimit===undefined||b.drive<=b.jetLimit+1e-10)
  const review=bodies.find(b=>b.review)?.review
  return {waterZ,floor:J.tank.zf,bodies,...gap,ok,review,dz,glideX,headDz,tailDz:drop.tailDz}
}
