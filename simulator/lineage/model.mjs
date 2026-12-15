// All distances in mm. Drawing coordinates +X forward, +Y up, +Z starboard.
// Machine coordinates +X forward, +Y port, +Z up, local to the parent head.
export const PI=Math.PI, TAU=PI*2, RAD=PI/180, WATER=186, AXIS=200, STATION=150
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function ramp(t,a=0,b=1){ const k=clamp((t-a)/(b-a));return k*k*(3-2*k) }
export const bell=(x)=>Math.sin(PI*clamp(x))**2
// A common throat, cuff and arm let slightly different hulls interoperate.
// Lengths are mm. The aperture narrows when the throat is idle.
export const forms=[
  {head:376,tail:397,crown:9,waist:.34,lip:34,sweep:144,fork:72,span:110,sail:59,beat:1.62},
  {head:394,tail:427,crown:4,waist:.30,lip:26,sweep:172,fork:120,span:138,sail:28,beat:1.91},
  {head:362,tail:386,crown:13,waist:.37,lip:41,sweep:121,fork:41,span:149,sail:91,beat:1.43},
  {head:386,tail:416,crown:6,waist:.32,lip:30,sweep:164,fork:98,span:129,sail:67,beat:1.78}
]
export const genName=['I','II','III','IV']
export const dock=i=>(i-1.5)*1090
export const reach=136, bed=105, rise=112
export const length=(tail,id=0)=>forms[id][tail?'tail':'head']
export const profile=(u,tail,id=0)=>{
  const f=forms[id]
  if(tail)return (164-(139+(f.waist-.32)*120)*ramp(u,f.waist-.084,.945))*Math.sqrt(Math.max(.001,1-u**19))
  return 164+f.crown*.7*Math.sin(PI*u)-42*u**3.5
}
export const channels=36, seats=9, halfGap=5.85, pass=1.30
export const resin={rho:1.08, pot:45, cure:16, bead:1.65, rate:24, step:1.32, viscosity:20}
export const bathHeight=119
// The soft wall expands with the support gel. Fill only to 3 mm
// above the deposited centreline, with a minimum depth for the first pass.
export const bathLevel=(h=bed)=>clamp((h+4-(bed-3))/bathHeight,.72,1)
export const bathReference={yieldPa:9,modulusPa:64}
export const flow=PI*(resin.bead/2)**2*resin.rate
// Straight-bore estimate only. Equal bead and nozzle diameter, Newtonian
// resin, no entrance losses, hose pressure drop or static mixer resistance.
export const boreKPa=128*resin.viscosity*9.2*flow/(PI*resin.bead**4)/1000
export const bellows=u=>Math.sin(TAU*7*u)*ramp(u,0,.057)
export function folded(u,a,tail,id=0){
  const taper=tail?Math.sqrt(1-.99*Math.pow(u,6)):1-.15*u*u
  // Eighteen petals keep the collar perimeter close to its deployed
  // length. Every other crest carries a seat. Seven folds store length.
  return (73.5+11.35*bellows(u)+.95*Math.sin(seats*a+u*TAU*2)+(forms[id].crown-9)*.19*Math.sin(PI*u))*taper
    +11.7*profile(u,tail,id)/164*Math.cos(2*seats*a)
}

// A contour program, also used by the deposition animation. No controller I/O.
// The two surface passes are separated radially by 11.7 mm. The brim contains extra
// concentric welds. Short ties leave a common manifold at either end.
export const N=216
const round=(x,n=3)=>+x.toFixed(n)
export function plan(tail,ring=true,id=1,firstOnly=false) {
  const layers=[], moves=[], area=PI*(resin.bead/2)**2
  let prev=null,volume=0, seconds=0, dist=0, c=0
  function add(a,u,d,wet,role){
    const r=role==='Cap'?d:folded(u,a,tail,id)+d
    const x=round(reach-r*Math.cos(a)), y=round(-r*Math.sin(a)), z=round(bed+rise*u)
    const len=prev?Math.hypot(x-prev.x,y-prev.y,z-prev.z):0
    // Resolve the tangent against the unwrapped polar angle. Choosing
    // the nearest 180° at a sharp petal cusp can add a turn per petal.
    const bridge=role==='Web'||role==='Travel'
    const centre=a/RAD-(bridge?Math.sign(a):flip)*180
    const heading=bridge?a/RAD:wet?Math.atan2(y-prev.y,x-prev.x)/RAD:a/RAD-90
    const target=centre-90
    c=bridge?centre:heading+180*Math.round((target-heading)/180)
    const dur=Math.max(.01,len/(wet?resin.rate:48),prev?Math.abs(c-prev.c)/240:0)
    seconds+=dur
    if(wet){volume+=len*area;dist+=len}
    prev={x,y,z,c:round(c,2),wet,role,vol:round(volume),s:seconds,dur,u}
    moves.push(prev)
  }
  // Choose axial pitch from the length of the most inclined generator.
  let u=0,flip=1
  while(true){
    const base=ring && u*rise<=5.05, closure=u<.009||u>.991
    const layer={start:moves.length,u,base}
    function loop(d,role){
      const start=moves.length
      for(let j=0;j<=N;j++)add(flip*TAU*j/N,u,d,j!==0,role)
      flip*=-1
      return start
    }
    if(base)for(let n=3;n>=1;n--)loop(-halfGap-n*pass,'Cuff')
    if(firstOnly&&base){layers.push({...layer,inner:0,outer:0,end:N});break}
    const first=loop(-halfGap,base?'Cuff':'Inner skin')
    if(closure||base)for(let n=1;n<=8;n++)loop(-halfGap+n*pass,'Seal')
    if(!closure&&!base&&u>.044&&u<.96){
      for(let j=0;j<channels;j++){
        const a=(layers.length%2?1:-1)*TAU*j/channels
        add(a,u,-halfGap,false,'Travel')
        add(a,u,halfGap,true,'Web')
      }
    }
    const last=loop(halfGap,base?'Cuff':'Outer skin')
    if(base)for(let n=1;n<=3;n++)loop(halfGap+n*pass,'Cuff')
    layer.inner=first;layer.outer=last;layer.end=moves.length-1
    layers.push(layer)
    if(u===1){
      if(tail){
        for(let k=0;k<11;k++){
          for(let j=0;j<=48;j++)add(flip*j*TAU/48,1,13.6-k*1.30,j>0,'Cap')
          flip*=-1
        }
        layer.end=moves.length-1
      }
      break
    }
    let maxSlope=0
    for(let j=0;j<12;j++){
      const a=j*TAU/108, du=Math.min(.001,1-u)
      maxSlope=Math.max(maxSlope,Math.abs((folded(u+du,a,tail,id)-folded(u,a,tail,id))/du))
    }
    u=Math.min(1,u+resin.step/Math.hypot(rise,maxSlope))
    if(u>1-1e-6)u=1
  }
  const checks=firstOnly?null:assess(layers,tail,id)
  return {id,tail,ring,moves,layers,volume,seconds,dist,checks}
}
// Geometric checks on the mid-surface. No constitutive law is
// inferred from Shore hardness. Projection along the normal is a
// conservative local warning for fusion between the two skin paths.
export function assess(layers,tail,id){
  let packed=0,deployed=0,peak=0,neck=0,narrow=0,minGap=Infinity
  const da=TAU/N
  for(let i=0;i<layers.length-1;i++){
    const u=layers[i].u,du=layers[i+1].u-u,h=du*rise
    const R=profile(u,tail,id),dR=profile(u+du,tail,id)-R
    deployed+=TAU*R*Math.hypot(length(tail,id)*du,dR)
    let line=0
    for(let j=0;j<N;j++){
      const a=j*da,r=folded(u,a,tail,id),dr=folded(u+du,a,tail,id)-r,dq=folded(u,a+da,tail,id)-r
      line+=Math.hypot(r*da,dq)
      packed+=Math.hypot(dr*r*da,h*dq,h*r*da)
      if(!layers[i].base&&u>.05&&u<.96){
        const space=2*halfGap/Math.hypot(1,dr/h,dq/(r*da))
        minGap=Math.min(minGap,space)
        if(space<resin.bead)narrow++
      }
    }
    if(i===0)neck=TAU*R/line
    peak=Math.max(peak,TAU*R/line)
  }
  return {packed,deployed,neck,peak,minGap,narrow}
}
export function motion(m){
  return 'G1 X'+m.x.toFixed(3)+' Y'+m.y.toFixed(3)+' Z'+m.z.toFixed(3)+' C'+m.c.toFixed(2)+
    ' F'+(60/m.dur).toFixed(3)+' ; '+(m.wet?'ON':'OFF')+' V'+m.vol.toFixed(3)+' '+m.role
}
export function* program(p){
  yield '; BORN, NOT MADE / LINEAGE / '+(p.tail?'TAIL':'HEAD')+(p.ring?' WITH CUFF':' NO CUFF')
  yield '; Parent '+genName[p.id-1]+' onboard arm to '+genName[p.id]+'. Relative to parent head seam and tank floor.'
  yield '; SIMULATION ONLY. Unverified TCP, clearances, starts, strokes and valve timing.'
  yield '; Local mm. X forward, Y port, Z up, C tangent deg about Z. V cumulative mm3.'
  yield '; ON/OFF and V are process annotations only. No material control. Not DexArm firmware.'
  yield '; Inverse minutes per move. Requires a postprocessor and physical calibration.'
  yield 'G21 G90 G93'
  for(const m of p.moves)yield motion(m)
  yield 'G94'
  yield 'M2'
}
// Time-lapse spends extra time on the annulus. Real-time inspection bypasses it.
export function cursor(p,f,clock=null){
  const M=p.moves,L=p.layers
  let i=0,k=0,layer=0
  if(clock!==null){
    let lo=0,hi=M.length-1
    while(lo<hi){const m=(lo+hi)>>1;if(M[m].s<clock)lo=m+1;else hi=m}
    i=lo;k=clamp(1-(M[i].s-clock)/M[i].dur)
    while(layer<L.length-1&&i>L[layer].end)layer++
  }else{
    // Sample one progressively later point in each section of the path.
    // At the start, show all of the first contour before accelerating.
    const span=clamp((f-.12)/.88)
    layer=Math.min(L.length-1,Math.floor(span*L.length))
    const row=L[layer]
    // Sampling the same angular sector on successive layers avoids
    // strobing the arm at hundreds of real turns per screen second.
    const turn=Math.min(4,Math.floor(5*layer/L.length))
    const start=Math.ceil(turn*L.length/5),end=Math.ceil((turn+1)*L.length/5)
    const phase=clamp((span*L.length-start)/(end-start))
    const loop=M[row.outer+1].y<M[row.outer].y?row.outer:row.inner
    const a=f<.12?f/.12*N:f>.99999?M.length-1:loop+N*phase
    i=Math.min(Math.ceil(a),M.length-1);k=1+a-i
  }
  const m=M[i],a=M[Math.max(0,i-1)]
  return {i,m,layer,x:mix(a.x,m.x,k),y:mix(a.y,m.y,k),z:mix(a.z,m.z,k),c:mix(a.c,m.c,k),s:mix(a.s,m.s,k),vol:mix(a.vol,m.vol,k),k}
}

// A reduced longitudinal pneumatic network. Each node has compliance, a
// flow resistance to its neighbours and an inertial, damped crease.
// Dimensionless opening, gauge kPa, time in model seconds. Fixed-step
// integration makes seek, reverse and playback sample the same solution.
export const bands=24, duration=30, hz=30
export function inflate(pressure=6.3,stiffness=1,tail=false,id=0){
  const n=bands, zero=()=>new Float64Array(n)
  const p=zero(),v=zero(),y=zero(),next=zero(),states=[]
  const dt=1/360, conductance=19.5, coupling=10
  for(let tick=0;tick<=duration*360;tick++){
    const t=tick*dt
    if(tick%12===0)states.push({p:p.slice(),y:y.slice(),v:v.slice()})
    for(let j=0;j<n;j++){
      const u=j/(n-1), left=j?p[j-1]:pressure*ramp(t,0,.95), right=j<n-1?p[j+1]:p[j]
      const flux=(left-2*p[j]+right)*conductance
      const head=.00981*Math.max(0,WATER-(AXIS-(68+(profile(u,tail,id)-68)*y[j])))
      // Section mean external load, lower arc only. Dead zone at the fold.
      const crease=stiffness*(.92+.23*Math.cos(8*PI*u)+.12*Math.sin(u*7))
      const drive=ramp(p[j]-.32*head,crease,crease+3.25*stiffness)
      const stretch=(y[Math.max(0,j-1)]+y[Math.min(n-1,j+1)]-2*y[j])
      const dd=8.8*(drive-y[j])+coupling*stretch-4.25*v[j]
      v[j]+=dt*dd
      next[j]=clamp(p[j]+dt*(flux-.63*v[j])/(1+.33*y[j]),0,pressure)
    }
    p.set(next)
    for(let j=0;j<n;j++) y[j]=clamp(y[j]+dt*v[j],0,1.02)
  }
  return states
}
export function inflation(table,k){
  const q=clamp(k)*(table.length-1),i=Math.floor(q),a=table[i],b=table[Math.min(i+1,table.length-1)]
  const s={}
  for(const key of ['p','y','v'])s[key]=a[key].map((x,j)=>mix(x,b[key][j],q-i))
  s.mean=s.y.reduce((x,y)=>x+y,0)/bands
  return s
}
export function sample(arr,u){
  const l=arr.length-1,x=clamp(u)*l,i=Math.floor(x)
  return mix(arr[i],arr[Math.min(i+1,l)],x-i)
}
// Analytic inverse kinematics for the proposed arm. World Y is vertical.
export const arm={x:-76,y:138,l1:160,l2:176,wrist:32,drop:84}
export function joints(x,h,z){
  // Four independent axes. In use a passive 4:1 cam gives a drop of
  // 84 + 4 max(0, 253 - wristHeight). Invert for the desired tip height.
  // The cam disengages with the transport lock in the packed pose.
  const {x:x0,y:y0,l1,l2,wrist}=arm, drop=arm.drop+.8*Math.max(0,253-arm.drop-h)
  const yaw=-Math.atan2(z,x-x0),r=Math.hypot(x-x0,z)-wrist,dy=h+drop-y0
  const cos=(r*r+dy*dy-l1*l1-l2*l2)/(2*l1*l2)
  const elbow=-Math.acos(clamp(cos,-1,1))
  const shoulder=Math.atan2(dy,r)-Math.atan2(l2*Math.sin(elbow),l1+l2*Math.cos(elbow))
  return {drop,yaw,a:shoulder,b:shoulder+elbow,ok:Math.abs(cos)<=1}
}

// Roll about the pack centroid while still in the wide part of the head.
// Once horizontal, the pack travels along the throat instead of pivoting on it.
export function delivery(k){
  const tilt=PI/2*(1-ramp(k,.09,.51))
  const x=mix(reach,449+rise/2,ramp(k,.29,.96))-rise/2*Math.cos(tilt)
  const y=mix(bed+rise/2,AXIS,ramp(k,0,.31))-rise/2*Math.sin(tilt)
  return {tilt,x,y}
}

export const chapters=['First body','Making the arm','First birth','II → III','III → IV','Four voices']
export const score=[]
let now=0
function cue(gen,act,dt,key,title,caption,tail=false){
  // gen is the body being made. Each event has one explicit performer
  // except the ensemble coda, when all of the retained arms print.
  if(gen===1&&tail&&['print','cure','release','fill'].includes(key))act=0
  const owner=['seed','live','chorus'].includes(key)?gen:gen-1
  score.push({gen,owner,act,key,title,caption,tail,start:now,end:now+dt,dt})
  now+=dt
}
function offspring(gen,act,tempo){
  const parent=genName[gen-1],child=genName[gen]
  const say=(dt,key,title,caption,tail)=>cue(gen,act,tempo*dt,key,title,caption,tail)
  for(const tail of [true,false]){
    const part=tail?'tail':'head'
    if(!tail&&gen===1)act=2
    say(14,'print',tail?'A ring for the tail':'A mouth of its own',
      tail?'Inside its head, '+parent+' prints the cuff and folded tail of '+child+'.':
        'The same arm lays a second cuff. The last pass leaves a mouth open.',tail)
    say(4,'cure','Held in gel','Sixteen hours pass. The parent recovers the gel and connects its air line.',tail)
    say(6,'release','Through the mouth','The parent opens its throat. A pressure pulse carries the folded '+part+' out.',tail)
    say(11,'fill',tail?'A tail unfolds':'The head opens',
      tail?'Air from the wrist opens the tail from the ring out to the fin.':
        'The skin opens along thirty-six channels. The new mouth draws into shape.',tail)
    if(tail){
      say(21,'build','An arm within an arm',
        parent+' forms the new frame around a set of motors stored in its own body.',true)
      say(10,'seat','Passing on the arm',
        'The mouth draws back. The parent carries the folded arm straight into the tail.',true)
      say(8,'turn','The first turn','The new tail flexes under its own power. Its ring turns toward the next print.',true)
    }
  }
  say(9,'dock','Two rings meet','Nine seats along the seam bring the new tail and head together.')
  say(7,'live','Generation '+child,
    'The arm inside '+child+' unfolds and tests its reach. '+parent+' keeps its own arm.')
}
cue(0,0,7,'seed','The first body','One robot carries a four-axis arm in its tail. It reaches into a pocket of gel inside its head.')
for(let id=1;id<forms.length;id++)offspring(id,id===1?1:id+1,[0,1,.73,.59][id])
cue(forms.length-1,5,15,'chorus','Four voices','IV begins the next ring. One by one, the earlier generations join in, each with its own arm.',true)
export const total=now
export const at=t=>score.find(s=>s.end>t)||score.at(-1)
export const first=(id,key,tail=false)=>score.find(s=>s.gen===id&&s.key===key&&s.tail===tail)
export function progress(t,gen,key,tail=false){
  if(!gen&&key!=='seed')return 1
  const s=first(gen,key,tail)
  return t>=s.end?1:clamp((t-s.start)/s.dt)
}
export const printX=id=>dock(id-1)+6+reach
export const sourceX=id=>dock(id-1)-6
export const P=progress
export const retract=(t,id)=>ramp(P(t,id,'seat',true),0,.3)*(1-ramp(P(t,id,'turn',true),.11,.78))
export const pinch=210, entrance=238
export function mouth(t,i){
  if(i===forms.length-1)return {open:0,scale:1}
  const id=i+1
  const open=Math.max(ramp(P(t,id,'cure',true),.24,.95)*(1-ramp(P(t,id,'turn',true),.27,.98)),
    ramp(P(t,id,'cure'),.24,.95)*(1-ramp(P(t,id,'dock'),.03,.39)))
  return {open,scale:mix(1,pinch/length(false,i),retract(t,id))}
}

export function bodyPose(t,id,tail){
  const cx=dock(id)
  if(!id)return {x:cx+(tail?-6:6),y:AXIS,z:STATION,yaw:tail?PI:0,tilt:0,fill:1,release:1}
  const release=P(t,id,'release',tail),fill=P(t,id,'fill',tail),turn=tail?P(t,id,'turn',true):0
  const docked=P(t,id,'dock'),exit=delivery(release)
  let x=dock(id-1)+6+exit.x,y=exit.y,z=STATION,yaw=0
  if(tail){
    // Keep the two mouths coaxial for the transfer. Move off axis
    // before yawing so that the long caudal fin clears the parent.
    x=mix(x,sourceX(id)+entrance,ramp(P(t,id,'seat',true),0,.3))
    const travel=ramp(turn,0,.49)
    x+=travel*228
    z-=travel*625
    yaw=PI*ramp(turn,.37,.98)
    const radius=length(true,id)/2
    x=mix(x+radius,cx-120-radius,ramp(turn,.35,1))-radius*Math.cos(yaw)
    z-=radius*Math.sin(yaw)
    x=mix(x,cx-6,ramp(docked,0,.85))
    z=mix(z,STATION,ramp(docked,.12,.96))
  }else{
    x=mix(x,cx+148,ramp(fill,.54,1))
    x=mix(x,cx+6,ramp(docked,.63,.995))
  }
  const age=Math.max(0,t-first(id,'fill',tail).start)
  const load=tail?1-ramp(P(t,id,'build',true),.52,.96)+ramp(turn,.06,.4):1
  const released=ramp(fill,.14,.84)*(1-ramp(docked,0,.88))*load
  y+=released*(3.4*Math.sin(1.75*t+id)+6*Math.exp(-age*.14)*Math.sin(2.3*age))
  z+=released*2.8*Math.cos(t*.84+id)
  return {x,y,z,yaw,tilt:exit.tilt+released*.012*Math.sin(t*1.71+id),fill,release}
}


export function study(settings){
  const {pressure,stiffness,ring}=settings
  // The already living first body is independent of the experiment.
  const tables=forms.map((_,i)=>[false,true].map(t=>i?inflate(pressure,stiffness,t,i):inflate(6.3,1,t,i)))
  for(let i=1;i<forms.length;i++){
    for(const tail of [true,false]){
      const e=inflation(tables[i][+tail],1)
      if(e.mean<.94||Math.min(...e.y)<.85)return {tables,limit:first(i,'fill',tail).end-.002,
        reason:'The '+(tail?'tail':'head')+' is still folded. Raise the supply pressure or soften the creases.'}
    }
    if(!ring)return {tables,limit:first(i,'dock').start+first(i,'dock').dt*.54,
      reason:'Without the reinforced cuff, the inserts have no seat. The two halves cannot latch.'}
  }
  return {tables,limit:total,reason:''}
}
