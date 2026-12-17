// The second robot uses the original arm, in its own docking frame facing
// -X. Tool paths stay in that frame. Loose solids and both bases use the
// same world coordinates as the first parent. Lengths in metres.
import {flow,section,gelLevel,toolpaths,motorLoad} from './slices.mjs?v=fold1'
import {cursor,elapsed,inspectBatch} from './fabricate.mjs?v=fold1'
import {gate,poised,solveTip} from './reach.mjs?v=fold1'
import {part,body} from './hydro.mjs?v=pair2'

const {PI,min,max}=Math
const mix=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const add=(a,b)=>a.map((v,i)=>v+b[i])
const phase=(f,a=0,b=1)=>{
  const t=min(1,max(0,(f-a)/(b-a)))
  return t*t*t*(10+t*(-15+6*t))
}
const dock=[.800,.880,PI],back=[1.110,.880,PI],lane=[1.110,.420,PI],rest=[.800,.420,PI]
const local=([x,y,z])=>[dock[0]-x,dock[1]-y,z]
const yoke={
  size:[.050,.174,.006],origin:[.622,.880,.050],target:[.376,.420,.103],
  // Leave the shoulder cap's complete swept area clear. The suction
  // land is on the narrow connecting web, displaced from the centroid.
  boxes:[
    {offset:[0,.066,0],size:[.050,.042,.006]},
    {offset:[-.0165,0,0],size:[.017,.090,.006]},
    {offset:[0,-.066,0],size:[.050,.042,.006]}
  ]
}
const pickup=[yoke.boxes[1].offset[0],0,yoke.size[2]/2]
function printJob(){
  const [cx,cy,cz]=local(yoke.origin),r=flow.width/2
  const layers=Array.from({length:Math.round(yoke.size[2]/flow.height)},(_,k)=>{
    const z=cz-yoke.size[2]/2+(k+.5)*flow.height
    const row=[]
    // The two changes of width both occur along the straight, outer
    // edge. No open-valve diagonal through the slot. The path planner
    // starts each new layer above the previous end, with the usual Z-hop.
    for(const [j,{offset:[x,y],size:[w,h]}] of yoke.boxes.entries()){
      // Odd pad counts and an even web count make both junctions
      // land on the continuous back edge of the U.
      const n=j===1?60:27,margin=j===1?.0006:r
      for(let i=0;i<n;i++){
        const v=cy-y+mix(-h/2+margin,h/2-margin,i/(n-1))
        const a=[cx-x-w/2+r,v,z],b=[cx-x+w/2-r,v,z]
        if(row.length%4)row.push(b,a)
        else row.push(a,b)
      }
    }
    return {z,chains:[row]}
  })
  return {...toolpaths(layers,'Yoke'),module:'Yoke',name:'Drive yoke',
    origin:local(add(yoke.origin,pickup)),target:add(yoke.target,pickup),yaw:0}
}
function change(a,b,t){
  return {red:blend(a.red,b.red,t),q:blend(a.q,b.q,t),grip:mix(a.grip,b.grip,t),
    wrist:mix(a.wrist,b.wrist,t),ext:mix(a.ext,b.ext,t)}
}
// The recorded stow leaves the short needle below the sill, inside the
// tail. At the raised rest angles the whole tool stays above both lips.
// This is also the end pose of the original tail separation sequence.
export function pairedHome(J){
  return {...poised(),q:[0,J.arm.A_REST,J.arm.B_REST],grip:0}
}
export function pairedGel(J,f){
  const {i0,i1}=J.stages.find(s=>s.key==='gel')
  const x=i0+(i1-1-i0)*max(0,min(1,f)),i=Math.floor(x)
  const at=n=>['q0','q1','q2'].map(k=>J.fr[k][n])
  // Rejoin the recorded motion at its first raised, stationary nozzle.
  const first=i0+36
  return x<first?blend(pairedHome(J).q,at(first),phase(x,i0,first)):
    blend(at(i),at(min(i1-1,i+1)),x-i)
}
const ready=red=>({...poised(),red})
function exit(p,f){
  const a=phase(f,0,.48),b=phase(f,.48,1)
  const tip=blend([p[0],p[1],mix(p[2],gelLevel,a)],gate,b)
  return solveTip(tip,(1-.55*a)*(1-b),null,1,dock)
}
function gripAt(cup,red,extension=1,angle=0){
  // Fixed local heading keeps the short nozzle on the outboard side
  // of the part and the load at constant heading for the entire carry.
  return solveTip([red[0]-cup[0]+.028*Math.cos(angle),red[1]-cup[1]+.028*Math.sin(angle),cup[2]+.003],0,angle,mix(1,-11/7,extension),red)
}
export function makeMate(J,D){
  const job=printJob()
  const capacity=flow.pressure*PI*flow.radius**2*flow.seal
  const check=inspectBatch(J,job,capacity)
  const drive={name:'Left',mass:.257,target:[.378,.486,.153],stock:[.485,.612,J.tank.zf+.047]}
  const home=J.stages.find(s=>s.key==='gel').i0
  const idle={...pairedHome(J),red:dock}
  const first=job.moves[0].a,last=job.moves.at(-1).b
  const high=[lane[0]-job.origin[0],lane[1]-job.origin[1],.157]
  const arrive=[job.target[0]+.190,rest[1],PI],over=[job.target[0],job.target[1],high[2]]
  const top=[drive.stock[0],drive.stock[1],.171],above=[drive.target[0],drive.target[1],.171]
  function sample(s,f){
    const k=s.key??s.k
    const before=k==='approach'||k==='printLinkage'
    const lifting=k==='liftYoke',seating=k==='seatYoke'
    const placed=!(before||k==='setLinkage'||lifting||seating&&f<.66)
    const waiting=k==='liftLinkage'||k==='seatLinkage'||k==='raiseLinkage'
    const installed=placed&&!waiting&&!seating&&(k!=='insertRight'||f>=.74)
    const fab={piece:job.id,counts:{Yoke:before?0:job.moves.length},
      volume:before?0:job.volume,done:before?[]:[job.id],landed:placed?[job.id]:[],vac:false}
    let pos=ready(dock),centre=placed?yoke.target:yoke.origin,motor=installed?drive.target:drive.stock,holding=null
    if(k==='approach')pos=change(idle,pos,phase(f))
    if(k==='printLinkage'){
      const t=elapsed(s,f)-s.approach
      if(t<0)pos=exit(first,-t/s.approach)
      else if(t<job.time){
        const hit=fab.head=cursor(job,0,job.moves.length,t)
        fab.counts.Yoke=hit.i
        fab.volume=section*hit.length
        pos=solveTip(hit.tip,1,null,1,dock)
      }else{
        fab.counts.Yoke=job.moves.length
        fab.volume=job.volume
        pos=exit(last,(t-job.time)/12)
      }
    }
    if(lifting||seating){
      let cup
      if(lifting){
        const z=f<.30?mix(.136,job.origin[2],phase(f,.10,.29)):
          mix(job.origin[2],high[2],phase(f,.32,.54))
        const red=f<.77?blend(dock,back,phase(f,.54,.77)):blend(back,lane,phase(f,.77,1))
        cup=[red[0]-job.origin[0],red[1]-job.origin[1],z]
        pos=gripAt(cup,red,phase(f,.10,.23))
        if(f<.10)pos=change(ready(dock),pos,phase(f,0,.10))
      }else{
        const move=phase(f,0,.48),release=phase(f,.69,.77)
        const red=blend(lane,arrive,move)
        cup=f<.48?blend(high,over,move):blend(over,job.target,phase(f,.48,.63)-release)
        pos=gripAt(cup,red,1-release)
        if(f>=.77)pos=change(pos,ready(rest),phase(f,.77,1))
      }
      if(lifting?f>=.30:f<.66){
        holding=job.id
        fab.vac=true
        fab.carried=cup
        centre=cup.map((v,i)=>v-pickup[i])
      }
    }
    if(waiting)pos=ready(rest)
    if(k==='insertRight'){
      const move=phase(f,.45,.62),release=phase(f,.76,.85)
      const cup=f<.28?blend(top,drive.stock,phase(f,.13,.26)):
        f<.45?blend(drive.stock,top,phase(f,.30,.45)):
        f<.62?blend(top,above,move):blend(above,drive.target,phase(f,.62,.72)-release)
      const red=[cup[0]+.167,mix(.490,.455,move),PI]
      pos=gripAt(add(cup,[0,-.006,0]),red,phase(f,.13,.22)-release,-Math.asin(.006/.028))
      if(f<.13)pos=change(ready(rest),pos,phase(f,0,.13))
      if(f>=.85){
        // First draw the wrist away from the child's upright rails. Only
        // then return the arm to the midline of its own tail.
        pos=change(pos,ready(rest),phase(f,.92,1))
        pos.red=blend(red,rest,phase(f,.85,1))
      }
      if(f>=.28&&f<.74){
        motor=cup
        holding=drive.name
        fab.vac=true
      }
      fab.weight=motorLoad(1,motor[2],J.read.wl[0],drive.mass)
    }
    if(k==='unfold'){
      const red=f<.285?blend(rest,lane,phase(f,0,.285)):f<.715?
        blend(lane,back,phase(f,.285,.715)):blend(back,dock,phase(f,.715,1))
      pos={...change(ready(dock),idle,phase(f,.715,1)),red}
    }else if(installed&&k!=='insertRight')pos=idle
    fab.docked=pos.red.every((v,i)=>Math.abs(v-dock[i])<1e-10)
    const level=k==='approach'?mix(J.fr.gel[home],gelLevel,phase(f)):gelLevel
    return {...pos,head:dock,crank:0,level,z:level,fab,yoke:centre,drive:motor,holding}
  }
  return {dock,job,jobs:{Yoke:job},yoke,drive,sample,checks:{Yoke:check},capacity}
}

// The old magazine was behind a fixed 105 mm sill. Preload the same two
// supplied assemblies on the flat floor *inside* the chamber instead. The
// pump's port rings and the battery tile underside rest on that floor. Both
// fit under the first linkage layer, even before the arm leaves the gel.
export function pairedKit(J,k,f){
  const record=J.fr, end=J.stages.find(s=>s.key==='change').i0
  const pump=J.kit.parts.find(p=>p.id==='mp6'),battery=J.kit.parts.find(p=>p.id==='lipo')
  // Port neck and O-ring section are the dimensions in Double Wall.
  const stock=[[.148,0,pump.size[2]/2+.006+.0011],[.219,0,J.kit.sets[1].half[2]]]
  const seats=[add(J.read.kseat1.pos,[0,0,.003]),[record.kx[end],record.ky[end],record.kz[end]+.003]]
  if(k==='change'||k==='print'||k==='cure')return {tiles:seats}
  if(k!=='kit')return J.stages.some(s=>s.key===k&&s.i0>end)?null:{tiles:stock}
  const i=f<.5?0:1,t=2*f-i
  const offset=[pump,battery].map(p=>add(p.rel,[0,0,p.size[2]/2]))
  const top=([x,y])=>[x,y,.069]
  const src=add(stock[i],offset[i]),dst=add(seats[i],offset[i])
  const a=top(src),b=top(dst)
  const cup=t<.36?blend(a,src,phase(t,.10,.20)-phase(t,.25,.36)):
    t<.60?blend(a,b,phase(t,.36,.60)):blend(b,dst,phase(t,.60,.76)-phase(t,.81,.91))
  const high=p=>solveTip(add(p,[.028,0,.003]),0,0,-11/7)
  const park=n=>({...poised(),q:['q0','q1','q2'].map(key=>record[key][n]),grip:0})
  const middle=high(blend(top(add(seats[0],offset[0])),top(add(stock[1],offset[1])),.5))
  let pos=high(cup)
  if(t<.10)pos=change(i?middle:park(J.stages.find(s=>s.key==='kit').i0-1),pos,phase(t,0,.10))
  if(t>.91)pos=change(pos,i?park(end):middle,phase(t,.91,1))
  const kit=t<.23?0:t<.79?1:2
  const tiles=[i?seats[0]:stock[0],stock[1]]
  if(kit)tiles[i]=kit===1?cup.map((v,j)=>v-offset[i][j]):seats[i]
  const [q0,q1,q2]=pos.q
  return {tiles,kit,kset:i+1,vac:kit===1?1:0,q0,q1,q2,wrist:pos.wrist,grip:pos.grip,
    kx:tiles[i][0],ky:tiles[i][1],kz:tiles[i][2]-.003,kyaw:0}
}

// Width added in Y to each cast substrate. Adjacent substrates meet
// exactly along their seam. The original 6 mm laps in X stay intact.
export const tileLap=p=>p.set===1?.00135:.00025
const zero=[0,0,0]
export function kitSolids(J,tiles=[zero,zero]){
  return tiles.map((origin,i)=>{
    const out=[]
    const box=(id,c,size)=>out.push({id,p:add(origin,c),half:size.map(x=>x/2),r:[0,0,0,1]})
    for(const p of J.kit.parts.filter(p=>p.set===i+1)){
      const [x,y,z]=p.rel,[w,d,h]=p.size
      box(p.id,p.rel,p.size)
      box(p.id+'.tile',[x,y,-J.kit.sets[i].half[2]+.0006],[w+.012,d+tileLap(p),.0012])
      if(p.id==='mp6')for(const dx of [-.011,.011]){
        const id='mp6.'+(dx<0?'left':'right')
        box(id+'Port',[x+dx,y,z-h/2-.003],[.0032,.0032,.006])
        box(id+'Seal',[x+dx,y,z-h/2-.006],[.009,.009,.0022])
      }
    }
    return out
  })
}
// Union of the axis-aligned silhouettes for buoyant support in the gel.
// The flat substrates, electronics and ports overlap in projection.
function area(boxes,axis){
  const a=(axis+1)%3,b=(axis+2)%3
  const cuts=boxes.flatMap(s=>[s.p[a]-s.half[a],s.p[a]+s.half[a]]).sort((u,v)=>u-v)
  let sum=0
  for(let i=1;i<cuts.length;i++){
    const x=(cuts[i]+cuts[i-1])/2
    const strips=boxes.filter(s=>Math.abs(s.p[a]-x)<=s.half[a])
      .map(s=>[s.p[b]-s.half[b],s.p[b]+s.half[b]]).sort(([u],[v])=>u-v)
    let high=-Infinity
    for(const [lo,hi] of strips){
      sum+=(cuts[i]-cuts[i-1])*max(0,hi-max(high,lo))
      high=max(high,hi)
    }
  }
  return sum
}
export function kitMass(J){
  const sets=kitSolids(J),all=sets.flat()
  const component=id=>J.kit.parts.find(p=>p.id===id)
  const volume=s=>s.id.endsWith('Port')?PI*.0016**2*.006:
    s.id.endsWith('Seal')?2*PI**2*.0034*.0011**2:8*s.half[0]*s.half[1]*s.half[2]
  const substrate=s=>s.id.endsWith('.tile')
  const pump=s=>!substrate(s)&&s.id.startsWith('mp6')
  const sum=select=>all.filter(select).reduce((v,s)=>v+volume(s),0)
  const tileDensity=component('tiles').mass/sum(substrate)
  const pumpDensity=component('mp6').mass/sum(pump)
  return sets.map((shapes,i)=>{
    const parts=shapes.map(s=>{
      const v=volume(s),m=substrate(s)?v*tileDensity:pump(s)?v*pumpDensity:component(s.id).mass
      return part(s.id,m,s.p,s.half.map(x=>x*2),v)
    })
    // The 40 and 30 mm leads and controller disk are already within
    // the sealed module envelopes. Allocate their mass only once.
    parts.push(part('Leads',component('wires').mass*(i?3:4)/7,zero,[.024,.004,.001],0))
    if(i)parts.push(part('Controller disk',component('disk').mass,
      component('codecell').rel,[.020,.020,.001],0))
    return body(i?'Battery and controller':'Pump and driver',parts,[0,1,2].map(j=>area(shapes,j)))
  })
}
