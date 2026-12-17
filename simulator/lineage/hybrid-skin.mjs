// A sealed, passive sensing strip on the positive-Y leaf of the right gate.
// The donor film is supported until the press lets it go. The small jig
// represents a fixture on a station slide, not a new appendage on the child.
import {sharedShellShape} from './twins-shell.mjs?v=round12'
import {gateSection,zones} from '../../electronics/study.mjs'
import {gaugePath} from './hybrid-laser.mjs'
import {liftLead} from './lead-lip.mjs?v=shared5'

const {PI,abs,min,max,sin,hypot}=Math
const cache=new WeakMap()
function section(J) {
  if (!cache.has(J))
    cache.set(J,gateSection(J,sharedShellShape(J),sharedShellShape(J,1)))
  return cache.get(J)
}
const ease=(t,lo,hi)=>{
  const a=min(1,max(0,(t-lo)/(hi-lo)))
  return a*a*a*(10+a*(6*a-15))
}
const length=27.85, pitch=length/4
// LiftLead compresses the lower leading wall along Z during the approach.
// Fit to the actual four facets, retaining their break points in the trace.
export function filmPose(J,f,site,attach=1,lift=0){
  const row=section(J)(f),start=zones[site][0]
  const face=Math.fround(.48-J.hull.dock[0])
  const run=.027*(1-ease(attach,0,.43))
  const back=.088*ease(attach,.63,1)
  const z0=.0805
  const at=(u,v=0,h=0)=>{
    const n=max(0,min(4,2+u/pitch)),i=min(3,Math.floor(n)),t=n-i
    const p=row[start+i],q=row[start+i+1]
    const xyz=[face+run+(h-p[1]*(1-t)-q[1]*t)/1000,(p[0]*(1-t)+q[0]*t)/1000,z0+v/1000]
    return lift>0?liftLead([0,0,0],xyz,lift):xyz
  }
  return {at,back,center:at(0)}
}
// Make a planar meander, splitting each long run at the gate's creases.
// A stroke spanning two folded facets must touch both, never bridge them.
function ribbon(path,width){
  const points=[path[0]]
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[X,Y]=path[i]
    for(const k of (X>x?[-1,0,1]:[1,0,-1])){
      const v=(k*pitch-x)/(X-x)
      if(v>1e-7&&v<1-1e-7)points.push([k*pitch,y+(Y-y)*v])
    }
    if(hypot(X-x,Y-y)>1e-7)points.push([X,Y])
  }
  const v=[],idx=[]
  points.forEach(([x,y],i)=>{
    const a=points[max(0,i-1)],b=points[min(points.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],s=.5*width/hypot(dx,dy)
    v.push([x-dy*s,y+dx*s],[x+dy*s,y-dx*s])
    const j=2*i
    if(j)idx.push(j-2,j-1,j,j-1,j+1,j)
  })
  return {v,idx}
}
function sheet(w,h,r,x=0,z=0){
  const v=[],idx=[],cols=[-w/2+r,...[-pitch,0,pitch].filter(u=>abs(u-x)<w/2-r).map(u=>u-x),w/2-r]
  for(let k=1;k<=6;k++){
    const a=PI*k/12,offset=w/2-r+r*sin(a)
    cols.unshift(-offset);cols.push(offset)
  }
  for(const u of cols){
    const b=h/2-r+Math.sqrt(max(0,r*r-max(0,abs(u)-w/2+r)**2)),i=v.length
    v.push([x+u,z-b],[x+u,z+b])
    if(i)idx.push(i-2,i,i-1,i-1,i,i+1)
  }
  return {v,idx}
}
export function makeSkin(T,J){
  const group=new T.Group(),slide=new T.Group(),platen=new T.Group()
  group.name='Sealed fold gauge'
  slide.name='Transfer press'
  group.add(slide);slide.add(platen)
  const material=(tone,opacity=1)=>new T.MeshBasicMaterial({
    color:new T.Color(tone,tone,tone),side:T.DoubleSide,
    opacity,transparent:opacity<1,depthWrite:opacity===1
  })
  function add(parent,name,geometry,m,pt=[0,0,0],order=0){
    const o=new T.Mesh(geometry,m)
    o.name=name;o.renderOrder=order;o.position.set(...pt);parent.add(o)
    return o
  }
  const bends=[]
  function layer(name,data,h,m,order=10){
    const g=new T.BufferGeometry()
    const pos=new T.BufferAttribute(new Float32Array(3*data.v.length),3)
    g.setAttribute('position',pos);g.setIndex(data.idx)
    const mesh=add(group,name,g,m,undefined,order)
    mesh.frustumCulled=false
    bends.push((at,site)=>{
      const flip=site==='edge'&&name==='Resistive track'?-1:1
      for(let i=0;i<data.v.length;i++){
        const [x,z]=data.v[i]
        pos.setXYZ(i,...at(x,flip*z,h))
      }
      pos.needsUpdate=true
    })
  }
  layer('Encapsulation rim',sheet(length,14,1.4),.06,material(.9,.65))
  layer('Sensor backing',sheet(length-.6,13.4,1.15),.10,material(.015,.81),10.1)
  layer('Resistive track',ribbon(gaugePath('bend'),.47),.15,material(1.5))
  for(const sign of [-1,1])
    layer('Terminal',sheet(2.5,2.8,.24,11.55,sign*4.55),.21,material(.78))
  // Same stop as the roller in the laser cell. Keep both terminals clear.
  layer('Protective film',sheet(23.7,13.6,.95,-1.95),.21,material(.65,.065),10.3)

  const dark=material(.046),light=material(.77)
  const alloy=new T.MeshStandardMaterial({color:0xbbbbbb,roughness:.4,metalness:.22})
  const clear=material(.75,.19)
  const block=(p,name,m,x,y,z,a,b,c)=>add(p,name,new T.BoxGeometry(a,b,c),m,[x,y,z],11)
  const rod=(p,name,m,x,y,z,r,l)=>{
    const g=new T.CylinderGeometry(r,r,l,32).rotateZ(PI/2)
    return add(p,name,g,m,[x,y,z],11)
  }
  // The socket is below the active face, keeping the film visible through
  // the shoe. A rigid column extends up to the overhead station rail.
  block(platen,'Clear vacuum shoe',clear,.001,0,0,.002,.0277,.0139)
  block(platen,'Lower jaw',alloy,.0035,0,-.0065,.003,.026,.003)
  for(const sign of [-1,1]){
    block(platen,'Vacuum channel',dark,.0024,sign*.0123,0,.0008,.0008,.012)
    rod(platen,'Retainer',light,.00513,sign*.011,-.0065,.0009,.00026)
  }
  block(platen,'Socket',dark,.007,0,-.007,.004,.011,.006)
  rod(platen,'Ram',alloy,.0545,0,-.007,.0028,.091)
  rod(slide,'Slide housing',dark,.146,0,-.007,.006,.101)
  rod(slide,'Guide collar',alloy,.097,0,-.007,.0065,.004)
  const rise=J.tank.zt-.0805
  block(slide,'Overhead mount',alloy,.20,0,rise/2-.0065,.014,.014,rise+.013)
  block(slide,'Cross rail',dark,.20,0,rise+.006,.018,2*J.tank.y1+.24,.012)
  // No redraw allocation while the head is held shut.
  let last=''
  function pose(f=0,site='bend',attach=1,lift=0){
    const key=[f,site,attach,lift].join('/')
    if(key===last)return
    last=key
    const {at,center,back}=filmPose(J,f,site,attach,lift)
    for(const update of bends)update(at,site)
    slide.position.set(Math.fround(.48-J.hull.dock[0])+.00021,center[1],center[2])
    platen.position.x=center[0]-Math.fround(.48-J.hull.dock[0])+back
    slide.visible=attach<1
  }
  pose()
  return {group,pose,center:(f=0,site='bend',attach=1,lift=0)=>filmPose(J,f,site,attach,lift).center}
}
