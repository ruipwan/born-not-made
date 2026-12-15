import {solve,arm as reference} from './dex.mjs'
import {solveAir} from './pneumatics.mjs'
// All distances in mm. Drawing coordinates +X forward, +Y up, +Z starboard.
// Machine coordinates +X forward, +Y port, +Z up, local to the front coupling plane.
export const PI=Math.PI, TAU=PI*2, RAD=PI/180, WATER=6, AXIS=211, STATION=150
// Dimensions refer to a common fixture datum inside the basin.
export const FLOOR=-44
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function ramp(t,a=0,b=1){ const k=clamp((t-a)/(b-a));return k*k*(3-2*k) }
export const bell=(x)=>Math.sin(PI*clamp(x))**2
// Open-front double wall. Each entry specifies lower lip, rear depth
// and crown in mm. All generations share an identical mating section.
export const forms=[
  {front:410,rear:380,crown:16},
  {front:423,rear:386,crown:14},
  {front:404,rear:371,crown:18},
  {front:415,rear:378,crown:17}
]
export const genName=['I','II','III','IV']
export const dock=i=>(i-1.5)*1090
export const reach=157, bed=92, rise=68
export const length=(tail,id=0)=>tail?forms[id].rear:forms[id].front
export const radius=196,outletRadius=138
export const sweep=47
export const profile=(u,tail,id=0)=>{
  const arch=forms[id].crown*Math.sin(PI*u)
  return tail? radius*Math.sqrt(Math.max(0,1-u**3.15))+arch:
    radius+arch-(radius-outletRadius)*u**3.4
}
// A permanent oblique rim. The upper edge ends 94 mm behind the lower.
export const axial=(u,cosA,tail,id=0)=>length(tail,id)*u-(tail?0:sweep*(cosA+1)*u**4)
export const manifoldEnd=8/84, ribEnd=.96
export const channels=72, seats=9, halfGap=5.85, pass=1.30
export const resin={rho:1.08, pot:45, cure:16, bead:1.65, rate:24, step:1.32, viscosity:20}
export const bathHeight=75
// The gel level follows the active layer. The rim stays below the wrist.
export const bathLevel=(h=bed)=>clamp((h+4-(bed-3))/bathHeight,.72,1)
export const bathReference={yieldPa:9,modulusPa:64}
export const flow=PI*(resin.bead/2)**2*resin.rate
// Straight-bore estimate only. Equal bead and nozzle diameter, Newtonian
// resin, no entrance losses, hose pressure drop or static mixer resistance.
export const boreKPa=128*resin.viscosity*9.2*flow/(PI*resin.bead**4)/1000
export const bellows=u=>Math.sin(TAU*7*u)*ramp(u,0,.057)
export function folded(u,a,tail,id=0){
  const taper=tail?Math.sqrt(1-.99*Math.pow(u,6)):1-.15*u*u
  // Eighteen pleats keep the collar perimeter close to its deployed
  // length. Every other crest carries a seat. Seven folds store length.
  return (74+6.1*bellows(u)+.65*Math.sin(seats*a+u*TAU*2))*taper
    +14.72*(1-(tail?1:.27)*u**4)*Math.cos(2*seats*a)
}

// A contour program, also used by the deposition animation. No controller I/O.
// The two surface passes are separated radially by 11.7 mm. The brim contains extra
// concentric welds. Short ties leave a common manifold at either end.
export const N=288
const round=(x,n=3)=>+x.toFixed(n)
export function plan(tail,ring=true,id=1,firstOnly=false) {
  const layers=[], moves=[], area=PI*(resin.bead/2)**2
  let prev=null,volume=0, seconds=0, dist=0, c=0,priorU=0,film=0
  const yaw=(x,y)=>Math.atan2(y,12+x-arm.x)/RAD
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
    c=round(c,2)
    const dur=Math.max(.01,len/(wet?resin.rate:48),prev?Math.abs(c-prev.c)/240:0,
      prev?Math.abs(c-prev.c-(yaw(x,y)-yaw(prev.x,prev.y)))/240:0)
    seconds+=dur
    if(wet){
      // Volume follows the local strip area. At a steep bend successive
      // turns lie closer together, so the nozzle must meter less, even
      // though its outer diameter and travel speed have not changed.
      const dz=rise*(u-priorU)
      const theta=Math.atan2(-.5*(prev.y+y),reach-.5*(prev.x+x))
      const proj=len?Math.abs((x-prev.x)*Math.sin(theta)-(y-prev.y)*Math.cos(theta))/len:0
      let strip=dz||resin.step/2
      if(role==='Inner skin'||role==='Outer skin'){
        const dr=folded(u,theta,tail,id)-folded(priorU,theta,tail,id)
        strip=Math.hypot(dz,dr*proj)
      }else if(role==='Seal'||role==='Cuff')strip=(u===1?pass:strip)*proj
      const width=role==='Web'?.8:role==='Seal'||role==='Cuff'||role==='Cap'?pass:1.2
      const deposited=len*Math.min(area,width*(role==='Cap'?pass:strip))
      volume+=deposited;dist+=len
      if(role==='Inner skin'||role==='Outer skin')film+=deposited
    }
    prev={x,y,z,c:round(c,2),wet,role,vol:round(volume,6),s:seconds,dur,u}
    moves.push(prev)
  }
  // Choose axial pitch from the length of the most inclined generator.
  let u=0,flip=1
  while(true){
    const base=ring && u*rise<=4.15, closure=u===0||u===1
    const layer={start:moves.length,u,base}
    function loop(d,role){
      const start=moves.length
      for(let j=0;j<=N;j++)add(flip*TAU*j/N,u,d,j!==0,role)
      flip*=-1
      return start
    }
    if(base)for(let n=3;n>=1;n--)loop(-halfGap-n*pass,'Cuff')
    if(firstOnly&&base){layers.push({...layer,inner:0,outer:0,end:N});break}
    const sealed=tail&&u>=ribEnd
    const first=loop(-halfGap,base?'Cuff':sealed?'Seal':'Inner skin')
    if(closure||base)for(let n=1;n<=8;n++)loop(-halfGap+n*pass,'Seal')
    if(!closure&&!base&&u>=manifoldEnd&&u<ribEnd){
      for(let j=0;j<channels;j++){
        const a=(layers.length%2?1:-1)*TAU*j/channels
        add(a,u,-halfGap,false,'Travel')
        add(a,u,halfGap,true,'Web')
      }
    }
    const last=loop(halfGap,base?'Cuff':sealed?'Seal':'Outer skin')
    if(base)for(let n=1;n<=3;n++)loop(halfGap+n*pass,'Cuff')
    layer.inner=first;layer.outer=last;layer.end=moves.length-1
    layers.push(layer)
    if(u===1){
      if(tail){
        // The annular seal already runs inward to 1.55 mm. One last
        // turn at 0.6 mm closes the remaining centre without overprinting.
        for(let j=0;j<=48;j++)add(flip*j*TAU/48,1,.6,j>0,'Cap')
        layer.end=moves.length-1
      }
      break
    }
    let maxSlope=0
    // Bound the whole interval, including the steep final turn of the cap.
    let du=Math.min(1-u,resin.step/rise)
    while(true){
      maxSlope=0
      for(let j=0;j<16;j++){
        const a=j*TAU/(seats*16)
        maxSlope=Math.max(maxSlope,Math.abs(folded(u+du,a,tail,id)-folded(u,a,tail,id)))
      }
      const step=Math.hypot(rise*du,maxSlope)
      if(step<=resin.step+.0001)break
      du*=.998*resin.step/step
    }
    // Split the final interval when the remaining sliver would otherwise
    // collapse to the preceding plane at command precision.
    if(du<1-u&&1-u-du<.15*du)du=(1-u)/2
    priorU=u;u=Math.min(1,u+du)
    if(u>1-1e-6)u=1
  }
  const checks=firstOnly?null:assess(layers,tail,id)
  return {id,tail,ring,moves,layers,volume,film,seconds,dist,checks}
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
    deployed+=TAU*R*Math.hypot(axial(u+du,0,tail,id)-axial(u,0,tail,id),dR)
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
    ' F'+(Math.floor(60000/m.dur)/1000).toFixed(3)+' ; '+(m.wet?'ON':'OFF')+' V'+m.vol.toFixed(6)+' '+m.role
}
export function* program(p){
  yield '; BORN, NOT MADE / LINEAGE / '+(p.tail?'REAR':'FRONT')+(p.ring?' WITH CUFF':' NO CUFF')
  yield '; Parent '+genName[p.id-1]+' onboard arm to '+genName[p.id]+'. Relative to parent front coupling plane and fixture datum (44 mm above tank floor).'
  yield '; SIMULATION ONLY. Unverified TCP, clearances, starts, strokes and valve timing.'
  yield '; Variable dose. V is swept strip volume. Bellows 90 to 55 mm by bed height.'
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

// 72 channels in parallel communicate through the cuff. Integrate
// volume over the two surfaces instead of pressurising the open bore.
export const bands=24
// Mean deployed film from the metered passes, rounded across generations.
// Retain the thick welded collars and the measured channel spacing.
export const filmGauge=tail=>tail?.244:.262
export function gap(u,r,tail=false){
  const pitch=TAU*r/channels,edge=ramp(u,.057,.087)*(1-ramp(u,.94,ribEnd))
  // Web height and mean sagitta below follow the quilted reference.
  const skin=mix(1.2,filmGauge(tail),edge)
  return {skin,web:skin+.55*pitch*edge,outer:.5*pitch*Math.tan(27.5*RAD)*edge,
    inner:.5*pitch*Math.tan(12.5*RAD)*edge}
}
export function airCapacity(tail,id=0){
  const volumes=new Float64Array(bands),depths=new Float64Array(bands)
  for(let j=0;j<bands;j++){
    for(let k=0;k<6;k++){
      const u0=(j+k/6)/bands,u1=(j+(k+1)/6)/bands,u=(u0+u1)/2
      const r=profile(u,tail,id),g=gap(u,r,tail)
      const pitch=TAU*r/channels
      // Net mean inter-skin gap, after the wall, ribs and residual film.
      const openFraction=u<manifoldEnd?1:Math.max(0,1-.8/pitch)
      const voidMM=Math.max(0,(g.web-g.skin)*openFraction+2/3*(g.outer+g.inner)-.35)
      let area=0
      for(let n=0;n<channels;n++){
        const ca=Math.cos(n*TAU/channels)
        const dx=axial(u1,ca,tail,id)-axial(u0,ca,tail,id)
        // The gap is radial in the displayed mesh. Use axial projection.
        area+=pitch*dx
        depths[j]+=Math.max(0,WATER-AXIS-r*ca)/(channels*6)
      }
      volumes[j]+=area*voidMM/1e6
    }
  }
  return {volumes,depths}
}
// Integrate horizontal polar wedges below the waterline of a level
// deployed hull. Use the mean channel bow and the actual sloping rim.
// An open bore can flood once the lip is below the free surface.
export function displacement(id=0,water=WATER){
  const draft=AXIS-water
  if(!(draft>0))throw RangeError('Water must be below the axis')
  let dry=0,wet=0
  const n=216,steps=96
  for(let j=0;j<n;j++){
    const ca=Math.cos(TAU*(j+.5)/n)
    if(ca>=0)continue
    const threshold=(draft/ca)**2
    const strip=r=>Math.max(0,r*r-threshold)*PI/n
    dry+=12*strip(radius+1.2)
    wet+=12*(strip(radius+1.2)-strip(radius-1.2))
    for(const tail of [true,false])for(let k=0;k<steps;k++){
      const u=(k+.5)/steps,r=profile(u,tail,id),g=gap(u,r,tail)
      const dx=axial((k+1)/steps,ca,tail,id)-axial(k/steps,ca,tail,id)
      const wall=(g.skin+g.web)/2
      const outer=strip(r+wall+2*g.outer/3)
      const inner=strip(Math.max(0,r-wall-2*g.inner/3))
      dry+=dx*outer
      wet+=dx*(outer-inner)
    }
  }
  const lip=draft-outletRadius-1.2-4.6
  return {lip,dry:lip>0?dry/1e6:null,flooded:wet/1e6}
}
export const trim=forms.map((_,i)=>displacement(i))
// Mass of a reference arm and four-module set from tailcopy/build.py.
// Static load contribution at the prescribed height. Extra dead weight,
// trapped water, skin swelling, pod volume and dynamic loads are excluded.
export function supportLoad(id,spares=0){
  const armKg=2.4*(1+spares)
  return {armKg,normalN:9.81*Math.max(0,armKg-trim[id].dry)}
}
export function inflate(pressure=6.3,stiffness=1,tail=false,id=0){
  return solveAir({pressure,stiffness,...airCapacity(tail,id)})
}
export function inflation(table,k){
  const q=clamp(k)*(table.length-1),i=Math.floor(q),a=table[i],b=table[Math.min(i+1,table.length-1)]
  const s={}
  for(const key of ['p','y','v'])s[key]=a[key].map((x,j)=>mix(x,b[key][j],q-i))
  s.seconds=mix(a.seconds,b.seconds,q-i);s.freeLitres=mix(a.freeLitres,b.freeLitres,q-i)
  s.mean=s.y.reduce((x,y)=>x+y,0)/bands
  return s
}
export function sample(arr,u){
  const l=arr.length-1,x=clamp(u)*l,i=Math.floor(x)
  return mix(arr[i],arr[Math.min(i+1,l)],x-i)
}
// Original DexArm links. Position the base on a raised internal plinth.
export const arm={...reference,x:-115,y:88}
// Passive bellows schedule from the two reference lengths. During the
// wet pass the wrist translates vertically while the stem contracts.
export const printDrop=h=>mix(arm.drop,arm.short,clamp((h-bed)/rise))
export function joints(x,h,z,drop=printDrop(h)){
  return solve(x-arm.x,h-arm.y,z,drop)
}
// The cradle pivots at the pack centre. Translation only starts after
// the folded work is aligned to the bore. No impulse from an open tube.
export const releaseOffset=496
export function delivery(k){
  const lift=ramp(k,0,.33),tilt=PI/2*(1-ramp(k,.27,.56))
  const x=mix(reach,releaseOffset+rise/2,ramp(k,.56,1))-rise/2*Math.cos(tilt)
  const y=mix(bed+rise/2,AXIS,lift)-rise/2*Math.sin(tilt)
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
    const part=tail?'rear shell':'front shell'
    if(!tail&&gen===1)act=2
    say(14,'print',tail?'The first ring':'The other half',
      tail?'Inside its gel chamber, '+parent+' prints the coupling ring and rear shell of '+child+'.':
        'The same arm lays a second ring. The front shell will hold the next gel chamber.',tail)
    say(4,'cure','Held in gel','The reference cure takes sixteen hours. The gel drains back into the body.',tail)
    say(6,'release','Release','The internal slide tips the folded '+part+' and advances it through the open rim.',tail)
    say(11,'fill',tail?'The rear shell unfolds':'The front shell unfolds',
      tail?'Air from the wrist opens the folds from the ring to the tip.':
        'Air fills the channels between the skins. The centre stays open.',tail)
    if(tail){
      say(21,'build','Four modules',
        parent+' prints four locating rings as the stored drives and links settle into the carriage.',true)
      say(10,'seat','Passing on the arm',
        'The slide supports the folded arm through the opening. Its base rotates into the rear socket.',true)
      say(8,'turn','The first turn','The rear shell turns on its own rollers until the ring faces the next print.',true)
    }
  }
  say(9,'dock','Two rings meet','Nine inserts join the two shells at their widest point.')
  say(7,'live','Generation '+child,
    'The arm inside '+child+' unfolds and tests its reach. '+parent+' keeps its own arm.')
}
cue(0,0,7,'seed','The first body','A four-axis arm reaches from the rear shell into a bath of gel. The far end stays open.')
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
export const entrance=releaseOffset+12
export function bodyPose(t,id,tail){
  const cx=dock(id)
  if(!id)return {x:cx+(tail?-6:6),y:AXIS,z:STATION,yaw:tail?PI:0,tilt:0,fill:1,release:1}
  const release=P(t,id,'release',tail),fill=P(t,id,'fill',tail),turn=tail?P(t,id,'turn',true):0
  const docked=P(t,id,'dock'),exit=delivery(release)
  let x=dock(id-1)+6+exit.x,y=exit.y,z=STATION,yaw=0
  if(tail){
    // The receiver stays aligned until the chassis locks on the rail.
    const travel=ramp(turn,0,.49)
    x+=travel*312
    z-=travel*582
    yaw=PI*ramp(turn,.37,.98)
    const radius=length(true,id)/2
    x=mix(x+radius,cx-46-radius,ramp(turn,.35,1))-radius*Math.cos(yaw)
    z+=radius*Math.sin(yaw)
    x=mix(x,cx-6,ramp(docked,0,.85))
    z=docked>=.96?STATION:mix(z,STATION,ramp(docked,.12,.96))
  }else{
    x=mix(x,cx+108,ramp(docked,0,.52))
    x=mix(x,cx+6,ramp(docked,.63,.995))
  }
  // The deployed running gear constrains elevation and pitch.
  return {x,y,z,yaw,tilt:exit.tilt,fill,release}
}

// The receiver plate can only seat against a nearly open shell.
export const unready=air=>air.mean<.995||Math.min(...air.y)<.96
export function study(settings){
  const {pressure,stiffness,ring}=settings
  // The already living first body is independent of the experiment.
  const tables=forms.map((_,i)=>[false,true].map(t=>i?inflate(pressure,stiffness,t,i):inflate(6.3,1,t,i)))
  for(let i=1;i<forms.length;i++){
    for(const tail of [true,false]){
      const e=inflation(tables[i][+tail],1)
      if(unready(e))return {tables,limit:first(i,'fill',tail).end-.002,
        reason:'The '+(tail?'rear':'front')+' shell is still folded. Raise the supply pressure or soften the creases.'}
    }
    if(!ring)return {tables,limit:first(i,'dock').start+first(i,'dock').dt*.54,
      reason:'Without the reinforced cuff, the inserts have no seat. The two halves cannot latch.'}
  }
  return {tables,limit:total,reason:''}
}
