// SI, +Z up, orientation [qx,qy,qz,qw], p at the model datum (not COM).
// Quasi-static displaced volume and a force model for a separate contact
// solver. These are scenario inputs, not measured material properties.
import { flow, section, gelLevel } from './slices.mjs?v=fold1'

const {abs,min,max,PI,hypot,sqrt}=Math
const zero=[0,0,0], axes=[0,1,2]
const add=(a,b)=>a.map((x,i)=>x+b[i])
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const prod=([x,y,z])=>x*y*z
const sum=(items,f)=>items.reduce((s,it)=>s+f(it),0)
const clamp=x=>max(0,min(1,x))

export const env=Object.freeze({
  g:9.81, floor:-.015, waterZ:.0805, gelZ:gelLevel,
  waterDensity:1000, gelDensity:1000, airDensity:1.2,
  yieldPa:65, viscosity:1.5, dragCd:1.1
})

// Displacement cells describe only what the surrounding medium cannot
// enter. Bolted contents have mass and moments but no second buoyancy.
const cell=(p,size,volume=prod(size))=>({p,size,volume})
function part(name,mass,com,size,volume=prod(size)) {
  const inertia=axes.map(i=>mass*(size[(i+1)%3]**2+size[(i+2)%3]**2)/12)
  return {name,mass,com,inertia,volume,cells:volume?[cell(com,size,volume)]:[]}
}
function cylinder(name,mass,com,r,h,axis=2) {
  const V=PI*r*r*h,size=[2*r,2*r,2*r]
  size[axis]=h
  const s=part(name,mass,com,size,V)
  s.inertia=axes.map(i=>mass*(i===axis?r*r/2:(3*r*r+h*h)/12))
  if(axis===2)return s
  // Integral of each chord strip. Half and fully immersed horizontal
  // motors therefore give the same volume as slices.motorLoad.
  s.cells=[]
  const F=t=>Math.asin(t)+t*sqrt(max(0,1-t*t))
  const N=32
  for(let k=0;k<N;k++) {
    const a=-1+2*k/N,b=-1+2*(k+1)/N,d=F(b)-F(a)
    const p=add(com,[0,0,(a+b)*r/2]),sides=size.slice()
    sides[2]=r*(b-a)
    sides[1-axis]=r*d/(b-a)
    s.cells.push(cell(p,sides,h*r*r*d))
  }
  return s
}
function body(name,parts,area,cells=parts.flatMap(p=>p.cells)) {
  const mass=sum(parts,p=>p.mass)
  const volume=sum(cells,c=>c.volume)
  const com=axes.map(i=>sum(parts,p=>p.mass*p.com[i])/mass)
  const inertia=axes.map(i=>sum(parts,p=>p.inertia[i]+p.mass*(
    (p.com[(i+1)%3]-com[(i+1)%3])**2+(p.com[(i+2)%3]-com[(i+2)%3])**2)))
  const centre=axes.map(i=>sum(cells,c=>c.volume*c.p[i])/volume)
  const lo=axes.map(i=>min(...cells.map(c=>c.p[i]-c.size[i]/2)))
  const hi=axes.map(i=>max(...cells.map(c=>c.p[i]+c.size[i]/2)))
  return {name,parts,mass,volume,com,inertia,area,cells,centre,lo,hi}
}

// Integrate a uniform box below a plane. In body coordinates the wet
// fraction is the CDF of a sum of up to three uniform spans. The first
// moments use the same clipped simplices as the volume. Accumulate in
// local coordinates to avoid losing precision away from the origin.
function clip(c,k,level,out) {
  const p=c.p,s=c.size,h=level-dot(k,p)
  const a=abs(k[0])*s[0],b=abs(k[1])*s[1],d=abs(k[2])*s[2],half=.5*(a+b+d)
  if(h<=-half)return
  let f=1,x=0,y=0,z=0
  if(h<half) {
    const span=[a,b,d],m=[0,0,0]
    let i=0,j=1,l=2
    if(span[i]<span[j]){i=1;j=0}
    if(span[j]<span[l]){l=j;j=2}
    if(span[i]<span[j]){j=i;i=2}
    const A=span[i],B=span[j],C=span[l]
    if(A>=2*abs(h)+B+C) {
      // The plane intersects all four long edges. Integrate the height
      // directly. Differences of nearly equal cubic volumes would give
      // an arbitrarily large torque for a tilt of a few microradians.
      f=.5+h/A
      m[i]=(f*(f-1)+(B*B+C*C)/(12*A*A))/2
      m[j]=-B/(12*A)
      m[l]=-C/(12*A)
    }else{
      // Integrate clipped triangles over the thinnest projected span
      // analytically. No subtraction of nearly equal C-dependent caps.
      // u and v are unit-square corner offsets. t is the wet extent in
      // the last coordinate, dZ its projection, w the signed prefactor.
      f=0
      for(let mask=0;mask<4;mask++){
        const u=mask&1,v=mask>>1,r=half-abs(h)-u*A-v*B
        if(r<=0)continue
        const t=C>r?r/C:1,dZ=C*t,w=(u===v?1:-1)*t/(2*A*B)
        const df=w*(r*r-r*dZ+dZ*dZ/3)
        const moment=w*(r**3-1.5*r*r*dZ+r*dZ*dZ-dZ**3/4)/3
        f+=df
        m[i]+=moment/A+(u-.5)*df
        m[j]+=moment/B+(v-.5)*df
        m[l]+=w*t*(.5*r*r-2*r*dZ/3+dZ*dZ/4)-df/2
      }
      f=clamp(h>0?1-f:f)
    }
    x=m[0]*Math.sign(k[0])*s[0]
    y=m[1]*Math.sign(k[1])*s[1]
    z=m[2]*Math.sign(k[2])*s[2]
  }
  out[0]+=c.volume*(f*p[0]+x)
  out[1]+=c.volume*(f*p[1]+y)
  out[2]+=c.volume*(f*p[2]+z)
  out[3]+=c.volume*f
}
function rotation([x,y,z,w]) {
  const t=2/(x*x+y*y+z*z+w*w)
  if(!Number.isFinite(t))throw new Error('Expected a nonzero quaternion')
  return [
    [1-t*(y*y+z*z),t*(x*y-w*z),t*(x*z+w*y)],
    [t*(x*y+w*z),1-t*(x*x+z*z),t*(y*z-w*x)],
    [t*(x*z-w*y),t*(y*z+w*x),1-t*(x*x+y*y)]
  ]
}
const I=rotation([0,0,0,1])

// A chamber is isolated from the outer water. Pass exactly one medium
// for each body. 'air' neglects air drag and displacement. Static gel
// support is an inequality for the contact solver, never an upward force
// on an unloaded object. The returned force includes gravity and drag.
export function immersion(b,{p=zero,q,v=zero,fluid='water',level,density,yieldPa=env.yieldPa}={}) {
  if(!['air','water','gel'].includes(fluid))throw new Error('Unknown medium '+fluid)
  const gel=fluid==='gel',air=fluid==='air'
  const rho=air?0:density??(gel?env.gelDensity:env.waterDensity)
  const h=(level??(gel?env.gelZ:env.waterZ))-p[2],R=q?rotation(q):I
  const world=a=>R.map((row,i)=>dot(row,a)+p[i])
  let V=0,centre=world(b.com)
  let top=0,bottom=0
  for(let i=0;i<3;i++) {
    const k=R[2][i]
    top+=k*(k>0?b.hi[i]:b.lo[i])
    bottom+=k*(k>0?b.lo[i]:b.hi[i])
  }
  if(!air&&h>=top) {
    V=b.volume;centre=world(b.centre)
  }else if(!air&&h>bottom) {
    const sum=[0,0,0,0]
    for(const c of b.cells)clip(c,R[2],h,sum)
    V=sum[3]
    if(V>0)centre=world([sum[0]/V,sum[1]/V,sum[2]/V])
  }
  const weight=b.mass*env.g,buoyancy=rho*env.g*V,apparent=weight-buoyancy
  const fraction=clamp(V/b.volume)
  // Area is the union of projections for a folded print or an envelope
  // estimate for hardware. Scale it by wet fraction in partial immersion.
  const area=R.map(row=>dot(row.map(abs),b.area)*fraction)
  const support=gel?max(0,yieldPa)*area[2]:0
  const speed=hypot(...v),linear=gel?6*PI*env.viscosity*Math.cbrt(3*V/(4*PI)):0
  const drag=area.map((A,i)=>v[i]?-v[i]*(.5*rho*env.dragCd*A*speed+linear):0)
  return {weight,buoyancy,apparent,drag,support,fraction,centre,displaced:V,
    com:world(b.com),force:[drag[0],drag[1],drag[2]-apparent]}
}

// The seven moving solids of linkage.mjs. The end caps and pins travel
// with their bridge. A beam's annulus starts well outside its pin shaft.
function member(nodes,layer,[x,y]){
  const depth=min(layer,47-layer),bottom=layer<20
  const near=ids=>{
    let best=Infinity,name
    for(const id of ids){
      const [ax,ay]=nodes[id[0]],[bx,by]=nodes[id[1]??id[0]]
      const dx=bx-ax,dy=by-ay
      const u=id.length===1?0:clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))
      const d=(x-ax-dx*u)**2+(y-ay-dy*u)**2
      if(d<best){best=d;name=id}
    }
    return [name,best]
  }
  const bridge=id=>'AB'.includes(id[0])?'AB':'FG'.includes(id[0])?'FG':'CDE'
  if(depth>=20)return bridge(near(['AB','FG','CD','CE','DE'])[0])
  const [pin,d]=near(bottom?'ABCD':'CEFG')
  if(depth<5||depth>=17||d<.006**2)return bridge(pin)
  return near(bottom?['AC','BD']:['CF','EG'])[0]
}
function printed(job,layout) {
  // Mass and inertia integrate the centreline analytically. The compact
  // per-layer bins are only used for displacement. A sampled silhouette
  // avoids summing the same support patch on successive wet passes.
  const groups={},project=axes.map(()=>new Set()),pitch=.0012
  for(const mv of job.moves)if(mv.wet) {
    const a=sub(mv.a,layout.origin),b=sub(mv.b,layout.origin),mid=a.map((v,i)=>(v+b[i])/2)
    const id=member(layout.nodes,mv.layer,mid)
    const g=groups[id]??={v:0,first:[0,0,0],second:[0,0,0],bins:new Map()}
    const V=mv.d*section
    g.v+=V
    for(const i of axes){
      g.first[i]+=V*mid[i]
      g.second[i]+=V*(a[i]**2+a[i]*b[i]+b[i]**2)/3
    }
    const n=Math.ceil(mv.d/(pitch/2))
    for(let j=0;j<n;j++) {
      const t=(j+.5)/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=mid[2]
      const key=(mv.layer*100+Math.floor(x/.016))*100+Math.floor(y/.016)
      let c=g.bins.get(key)
      if(!c){
        c=cell([0,0,z],[.016,.016,flow.height],0)
        g.bins.set(key,c)
      }
      c.p[0]+=x*V/n;c.p[1]+=y*V/n;c.volume+=V/n
      const u=Math.round(x/pitch),v=Math.round(y/pitch)
      for(let X=u-1;X<=u+1;X++)for(let Y=v-1;Y<=v+1;Y++){
        if((X*pitch-x)**2+(Y*pitch-y)**2>(flow.width/2)**2)continue
        project[0].add(Y*1024+mv.layer)
        project[1].add(X*1024+mv.layer)
        project[2].add(X*1024+Y)
      }
    }
  }
  const parts=Object.entries(groups).map(([id,g])=>{
    const mass=g.v*flow.density,com=g.first.map(x=>x/g.v)
    const m=g.second.map((v,i)=>v*flow.density-mass*com[i]**2)
    const inertia=axes.map(i=>m[(i+1)%3]+m[(i+2)%3])
    const cells=[...g.bins.values()]
    for(const c of cells){c.p[0]/=c.volume;c.p[1]/=c.volume}
    return {name:'Link '+id,mass,volume:g.v,com,inertia,cells}
  })
  return body('Folded linkage',parts,project.map(s=>s.size*pitch*pitch))
}
function makeYoke(job) {
  const boxes=job?.boxes??[
    {offset:[0,.066,0],size:[.050,.042,.006]},
    {offset:[-.0165,0,0],size:[.017,.090,.006]},
    {offset:[0,-.066,0],size:[.050,.042,.006]}
  ]
  const V=sum(boxes,b=>prod(b.size)),scale=(job?.volume??V)/V
  const parts=boxes.map(({offset,size},i)=>{
    const volume=prod(size)*scale
    return part('Yoke '+['left','web','right'][i],volume*flow.density,offset,size,volume)
  })
  return body('Drive yoke',parts,[.174*.006,.050*.006,V/.006])
}
function drive(sign) {
  // 257 g including shoe and exposed shafts. Radius, axial extent and
  // bearing clearances match arm-shapes.mjs; 7,850 kg/m³ steel assumed.
  const name=sign<0?'Left':'Right'
  const output=.066-.035-(sign<0?.0288:.0048)
  const shaft=(id,y,r,h)=>cylinder(name+' '+id,7850*PI*r*r*h,[0,sign*y,-.021],r,h,1)
  const shafts=[shaft('input',-.020,.004,.002),shaft('encoder pin',.0195,.003,.001),
    shaft('output',-(.035+output/2),.003,output)]
  return body(name+' drive',[
    part(name+' case',.171,[0,0,-.021],[.042,.038,.042]),
    cylinder(name+' reducer',.069-sum(shafts,p=>p.mass),[0,-sign*.028,-.021],.024,.014,1),
    cylinder(name+' encoder',.007,[0,sign*.0215,-.021],.011,.003,1),
    part(name+' foot',.010,[0,0,-.0445],[.042,.038,.005]),...shafts
  ],[.055*.047,.042*.047,.042*.055])
}
function wrist(J) {
  const {HEAD:h,tools:t,MAG:m}=J.arm
  const {L,H,T}=J.r2.crank
  // D 220 g tool mass split over the dual head, bellows and crank.
  // Both the nozzle and the active cup lip terminate at the glass.
  return body('Wrist',[
    part('Wrist housing',.155,[0,0,h.h/2],[h.f,h.w,h.h]),
    part('Wrist bridge',.022,[-.040,0,.0165],[.048,.012,.009]),
    part('Socket',.013,[-.070,0,.008],[.022,.012,.008]),
    cylinder('Nozzle and bellows',.012,[0,0,-.019],.0045,.038),
    cylinder('Nozzle tip',.001,[0,0,-.0465],.00115,.017),
    cylinder('Vacuum line',.007,[-m.off,0,-(t.cup-.014)/2],.002,t.cup-.014),
    cylinder('Cup lip',.004,[-m.off,0,-t.cup+.007],.0058,.014),
    cylinder('Crank',.005,[.004+L/2,0,-H],.0028,L,0),
    cylinder('Crank tip',.001,[.004+L,0,-H-T/2],.00105,T)
  ],[.0024,.0029,.0025])
}
function chassis(D) {
  // D's 1.821 kg M1 includes the two loose motors and the yaw motor.
  // The old sealed base would float without both loose motors. Transfer
  // 600 g of the existing steel allowance inside the base, below yaw.
  const ballast=.6,mFrame=.17*.15*.006*.6*1270
  const yawMass=.245, wheels=.044
  const mShell=2*(.152*.134+.134*.094+.152*.094)*.002*1270
  const mCore=1.821-.257*2-yawMass-mFrame-mShell-wheels
  // Allocate the remaining M1 mass to the controller, turntable,
  // passive bearing, bracket, two battery posts and four skid pads.
  const smallParts=.025+.014+.021+2*(.002+2*.0015)
  const parts=[
    part('Sealed shroud',mShell,[.005,0,.047],[.152,.134,.094]),
    part('Chassis and controller',mCore-smallParts,[.005,0,.038],[.125,.108,.065],0),
    cylinder('Turntable',.025,[0,0,.0945],.053,.001),
    part('Shoulder socket',.014,[-.013,0,.111],[.014,.017,.030]),
    part('Battery shelf',.021,[.113,0,.0375],[.066,.074,.005]),
    part('Yaw motor',yawMass,[.004,0,.039],[.042,.042,.059],0),
    part('Internal steel',ballast,[.005,0,.004],[.130,.110,ballast/(7850*.130*.110)],0),
    part('Perforated footplate',mFrame,[.005,0,-.003],[.170,.150,.006],mFrame/1270),
    part('Battery',D.parts.P.mass,[.113,0,.0514],[.0603,.0693,.0228])
  ]
  for(const s of [-1,1]){
    parts.push(cylinder('Wheel '+s,.012,[.005,.080*s,-.003],.017,.008,1))
    parts.push(part('Wheel motor '+s,.010,[-.015,.063*s,.006],[.026,.012,.010],0))
    parts.push(part('Battery post '+s,.002,[.142,.033*s,.017],[.006,.006,.034]))
    for(const x of [-.068,.078])parts.push(part((x<0?'Rear':'Front')+' skid '+s,.0015,
      [x,.063*s,-.013],[.006,.006,.014]))
  }
  return body('Yaw base',parts,[.168*.105,.232*.105,.17*.15+.0693*.0603])
}

// Rigid assembly at a reference pose. R is a signed axis permutation.
// Transform every displaced cell and the principal-axis contributions.
function placed(b,at,R=I) {
  const pos=v=>add(at,R.map(row=>dot(row,v)))
  const dims=v=>R.map(row=>abs(dot(row,v)))
  return b.parts.map(p=>({...p,com:pos(p.com),inertia:dims(p.inertia),
    cells:p.cells.map(c=>cell(pos(c.p),dims(c.size),c.volume))}))
}
function assembly(J,base,link,yoke,left,right,wrist) {
  // Socket turned through +90 degrees, root points down local +X.
  // Flattened print was made facing the opposite way from this base.
  const turn=[[-1,0,0],[0,-1,0],[0,0,1]],raise=[[-1,0,0],[0,0,1],[0,1,0]]
  const A=J.arm,a=7*PI/180,b=83*PI/180
  const x=A.SF+A.L1*Math.sin(a)+A.L2*Math.cos(b)+A.STEM_F
  const z=A.SZ+A.L1*Math.cos(a)-A.L2*Math.sin(b)+A.HEAD_BOT
  return body('Complete wheeled arm',[
    ...base.parts,...placed(link,[A.SF,0,A.SZ],raise),...placed(yoke,[.024,0,.098],turn),
    ...placed(left,[A.SF,-.066,.148]),...placed(right,[A.SF,.066,.148]),
    ...placed(wrist,[x,0,z])
  ],[.038,.036,.037])
}

// Each slab follows changes of draft with constant effective horizontal
// area over the tabulated band. No flooding, slosh or compliant skin solve.
// J.hull.tail triangles clipped at each Z give cumulative outer volume,
// cumulative wetted area and the two corresponding slice centroids.
// [z, litres, area in m², x of outer volume, x of wetted skin]
const tailDraft=[
  [-.012,0,0,0,0],[-.010,.014140,.018045460,-.09174,-.10211],
  [0,.427034,.058812822,-.11949,-.12711],[.01,1.015767,.078158503,-.13076,-.12410],
  [.02,1.682082,.095710996,-.13625,-.11368],[.03,2.400342,.113398406,-.13956,-.10921],
  [.04,3.156016,.131353182,-.14176,-.10645],[.05,3.938446,.149577024,-.14327,-.10585],
  [.06,4.739677,.168031091,-.14473,-.10639],[.07,5.555208,.186688329,-.14591,-.10745],
  [.08,6.381042,.205528596,-.14650,-.10878],[.0805,6.422478,.206469548,-.14621,-.10771],
  [.0835,6.671270,.212110627,-.14604,-.10724],[.09,7.211141,.224310133,-.14550,-.10610],
  [.10,8.046513,.244747766,-.14385,-.09623],[.105,8.481687,.256508979,-.13743,-.08175],
  [.12,9.820392,.273655387,-.13240,-.15200],[.18,15.063677,.328470345,-.12531,-.17337],
  [.27,21.931935,.403627072,-.10645,-.15651],[.34,24.652532,.482598935,-.07655,-.09175]
]
function band(x,w,l,z0,z1,V) {
  return cell([x,0,(z0+z1)/2],[l,w,z1-z0],V)
}
function equipment(J) {
  return J.equip.map((e,i)=>part(e.name.split(/[:,]/)[0]+' '+(i+1),e.kg,e.c,
    e.kind==='box'?e.size:[e.size[1],e.size[0]*2,e.size[0]*2],0))
}
function parentTail(J) {
  const p=[-.145,0,.018],a=J.base
  // J's original parent has the older estimated 2.4 kg arm. Its
  // individual drives are booked here once, inside the dry tail.
  const parts=[
    part('PETG keel and shell',1.94,[-.188,0,.095],[.40,.31,.28],0),
    part('Steel plate',1.91,p,[.20,.16,.008],0),
    part('Arm chassis',1.4-.245-2*.257,add(a,[0,0,.05]),[.145,.13,.092],0),
    part('Yaw motor',.245,add(a,[.004,0,.039]),[.042,.042,.059],0),
    ...[-1,1].map(s=>part('Opposed drive '+s,.257,add(a,[.022,s*.066,.127]),[.042,.055,.047],0)),
    part('Upper links',.420,add(a,[.012,0,.198]),[.062,.045,.15],0),
    part('Forearm links',.380,add(a,[.106,0,.248]),[.14,.05,.058],0),
    part('End effector',.200,add(a,[.235,0,.182]),[.065,.04,.10],0),
    ...equipment(J),
    part('Feedstock, 2 × 370 mL',.000740*flow.density,[-.253,0,.082],[.13,.071,.142],0),
    part('Gel reserve, 90 mL',.00009*env.gelDensity,[-.236,-.056,.116],[.045,.04,.05],0),
  ]
  // The short-draft parent has the historical closed PETG hull. The new
  // kits are already on the chamber floor and have their own mass rows.
  const cells=tailDraft.slice(1).map(([z,V,,x],i)=>
    band(x,.25,.35,tailDraft[i][0],z,.001*(V-tailDraft[i][1])))
  return body('Parent tail',parts,[.06,.085,.083],cells)
}
// [height m, cumulative displaced litres, mean X of added slice m].
// Integrate the signed projection of J.quilt.outer triangles clipped at
// each Z. A submerged triangle of projected area A and depths a,b,c
// contributes -A*(a+b+c)/3. Validate waterline against the mesh in tests.
// The open rear rim spills at .105, so the table stops at this draft.
const draft=[
  [-.015,0,0],[-.010,.039424,.13716],[0,.425118,.16715],
  [.010,.994929,.18281],[.020,1.649231,.18940],[.030,2.361522,.19410],
  [.040,3.123304,.19830],[.050,3.922068,.20184],[.060,4.756240,.20551],
  [.070,5.618601,.20860],[.0775,6.283635,.21182],[.0785,6.373130,.21335],
  [.0795,6.462847,.21367],[.080,6.507802,.21390],[.0805,6.552825,.21405],
  [.090,7.423466,.21556],[.100,8.482934,.21488],[.105,9.042219,.21534]
]
const headCells=draft.slice(1).map(([z,V,x],i)=>
  band(x,.27,.38,draft[i][0],z,.001*(V-draft[i][1])))
const tables=new WeakMap()
function fillTable(J) {
  if(tables.has(J))return tables.get(J)
  const {x,z,hw}=J.hull.gel
  const A=hw.map(w=>w.slice(1).reduce((s,h,i)=>s+(x[i+1]-x[i])*(w[i]+h),0))
  const X=hw.map(w=>w.slice(1).reduce((s,h,i)=>s+(x[i+1]-x[i])*
    ((2*x[i]+x[i+1])*w[i]+(x[i]+2*x[i+1])*h)/3,0))
  // Integrate each linearly varying horizontal area over the filled
  // depth. Normalize to J's documented mass at the reference waterline.
  function integrate(level) {
    let V=0,M=0,Mx=0
    for(let i=1;i<z.length&&z[i-1]<level;i++) {
      const lo=z[i-1],d=min(z[i],level)-lo,delta=d*(A[i]-A[i-1])/(z[i]-lo)
      const v=d*(A[i-1]+delta/2)
      V+=v;M+=v*lo+d*d*(A[i-1]/2+delta/3)
      Mx+=d*(X[i-1]+.5*d*(X[i]-X[i-1])/(z[i]-lo))
    }
    return {V,centre:V?[Mx/V,0,M/V]:zero}
  }
  const factor=J.read.gel_old_L*.001/integrate(env.waterZ).V
  const query=level=>{
    const {V,centre}=integrate(level)
    return {volume:V*factor,centre}
  }
  tables.set(J,query)
  return query
}
export function heads(J,fill=env.gelZ) {
  const q=J.q.silicone,air=q.air_L*.001,skin=q.V_L*.001
  const kit=J.read.kit_N/env.g,film=.00020
  const outer=[.411,.31,.29],mid=[.190,0,.128]
  const parts=[
    part('Double wall, cuffs and webs',q.mass_kg,mid,outer,0),
    part('Keel skin',J.outline.head_add_kg,[.15,0,-.007],[.21,.147,.011],0),
    part('Trapped gel film',film*env.gelDensity,mid,outer,0),
    part('Sealed air',air*env.airDensity,mid,outer,0)
  ]
  // The intake water needed for trim is a separate load. An unfilled
  // newborn has positive buoyancy and cannot stand on the tank floor.
  const infant=body('Inflated head',[
    ...parts,part('Infant kit',kit,J.read.kseat1.pos,[.046,.032,.010],0)
  ],[.064,.079,.082],headCells)
  const folded=body('Folded head in gel',[
    part('Deposited silicone',q.mass_kg,[0,0,0],[.149,.194,.079],skin),
    part('Keel skin',J.outline.head_add_kg,[0,0,-.035],[.149,.194,.002],J.outline.head_add_kg/1070),
    part('Retained gel',.410,[0,0,0],[.149,.194,.079],.000410),
    part('Kit',kit,[0,0,-.034],[.046,.032,.010],.00001338906193634)
  ],[.194*.079,.149*.079,.149*.194])
  const {volume,centre}=fillTable(J)(fill)
  const gel=part('Chamber gel',volume*env.gelDensity,centre,[.355,.235,fill],0)
  const head=body('Gel head',[...parts,gel],[.067,.084,.091],headCells)
  return {infant,head,folded}
}
function shells(J,D,pack,fill) {
  const {head,infant,folded}=heads(J,fill)
  const tail=parentTail(J)
  const parent=body('Parent',[...tail.parts,...head.parts],[.069,.17,.174],
    [...tail.cells,...head.cells])
  // D's open-faced shell admits water around the mounted pack. Keep the
  // water displaced by skin distinct from the sealed base displacement.
  const panel=D.ballast.L*.001,air=.00209-panel
  // J's final shape is used once the D shell is registered. The mouth
  // admits water while the arm drives in. Distribute D's skin volume by
  // *wetted surface area*, never by its entire dry material inventory.
  // The D lower circuits stay air-filled, the upper circuits are pumped.
  const total=tailDraft.at(-1)[2],lower=tailDraft.find(row=>row[0]===.0835)[2]
  const tailCells=tailDraft.slice(1).map(([z,,A,,x],i)=>{
    const dA=A-tailDraft[i][2]
    const volume=dA*(.00134/total+(A<=lower?air/lower:panel/(total-lower)))
    return band(x,.27,.38,tailDraft[i][0],z,volume)
  })
  const skins=[
    part('Tail skins and webs',1.45,[-.12279,0,.141],[.425,.31,.31],0),
    part('Lower circuit air',air*env.airDensity,[-.11276,0,.040],[.38,.288,.08],0)
  ]
  const makeShell=gel=>body(gel?'Ballasted tail':'Empty tail',[
    ...skins,part(gel?'Upper circuit gel':'Upper circuit air',
      panel*(gel?env.gelDensity:env.airDensity),[-.13065,0,.201],[.38,.28,.165],0)
  ],[.058,.08,.08],tailCells)
  const shell=makeShell(true),bareShell=makeShell(false)
  const mounted=placed(pack,J.base)
  const child=body('Next pair member',[...shell.parts,...head.parts,...mounted],
    [.069,.17,.174],[...shell.cells,...head.cells,...mounted.flatMap(s=>s.cells)])
  return {head,tail,infant,folded,parent,shell,bareShell,child}
}

export function makeHydro(J,D,program,yokeJob=null) {
  const link=printed(program.jobs.Linkage,program.layout)
  const yoke=makeYoke(yokeJob),left=drive(-1),right=drive(1)
  const base=chassis(D),tool=wrist(J)
  const pack=assembly(J,base,link,yoke,left,right,tool)
  return {link,yoke,left,right,base,wrist:tool,pack,...shells(J,D,pack,env.gelZ)}
}

export {part,body}
