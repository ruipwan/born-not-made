// Collision geometry shared by mounted and loose parts. Metres, radians,
// z up. A descriptor has a centre, an xyzw quaternion and half extents.
// These are external envelopes. Bearings, captive shafts and cavities inside
// a sealed module are not separate contact surfaces or displaced volumes.
import {wristShapes} from './wrist-clearance.mjs?v=pair2'
import { linkageNodes, rails, bridges, pins, profile } from './linkage.mjs?v=fold1'

const {cos, sin, PI, hypot, atan2, abs, min} = Math
const rx = a => [sin(a/2),0,0,cos(a/2)]
const rz = a => [0,0,sin(a/2),cos(a/2)]
const identity = [0,0,0,1]
function product([x,y,z,w],[u,v,k,t]) {
  return [w*u+x*t+y*k-z*v,w*v-x*k+y*t+z*u,w*k+x*v-y*u+z*t,w*t-x*u-y*v-z*k]
}
function point([a,b,c],[x,y,z,w],[u,v,k]) {
  const h=2*(y*k-z*v), i=2*(z*u-x*k), j=2*(x*v-y*u)
  return [a+u+w*h+y*j-z*i,b+v+w*i+z*h-x*j,c+k+w*j+x*i-y*h]
}
function box(id,p,w,d,h,r=identity) {
  return {id,p,r,half:[w/2,d/2,h/2]}
}
function world(shapes,origin,q) {
  return shapes.map(({id,p,r,half})=>({id,p:point(origin,q,p),r:product(q,r),half}))
}

// Seven moving bodies: AC, BD, CF, EG, AB, CDE, FG. The three edges of
// CDE leave its aperture open. Pins travel with their bridge, not the rail.
// Shafts remain inside the captive joint, including the axial running gaps.
export function linkageShapes(J,q1,q2) {
  const n=linkageNodes(J,q1,q2), out=[]
  function span(id,z,h) {
    const [u,v]=n[id[0]], [x,y]=n[id[1]]
    // The rounded F eye sits on the wrist tab. A single extended
    // rectangle adds a corner below the eye and falsely hits that tab.
    const extra=id==='FG'?0:2*profile.radius
    out.push(box('link.'+id,[(u+x)/2,(v+y)/2,z],
      hypot(x-u,y-v)+extra,profile.width,h,rz(atan2(y-v,x-u))))
  }
  for(const {span:id,z} of rails) span(id,z,profile.height)
  for(const id of bridges) span(id,0,profile.bridge)
  for(const id of 'FG')out.push(box('link.'+id+'.eye',[...n[id],0],
    2*profile.radius,2*profile.radius,profile.bridge))
  for(const {id,sign} of pins) {
    const name='link.'+id+(sign<0?'-':'+')
    const seat=profile.bridge/2,neck=.0228+.0024
    out.push(box(name+'.pin',[...n[id],sign*(seat+neck)/2],
      2*profile.shaft,2*profile.shaft,neck-seat))
    out.push(box(name+'.cap',[...n[id],sign*(neck+profile.capHeight/2)],
      2*profile.cap,2*profile.cap,profile.capHeight))
  }
  return out
}

// The flat build under the nozzle starts at heading pi. The same A-local
// collision set follows the vacuum pickup, quarter turn and installed arm.
export function placeLinkage(local,a,heading=PI,tilt=0) {
  return world(local,a,product(rz(heading-PI),rx(tilt)))
}

// top = centre of upper pickup face, heading = direction of chassis +x.
// The yaw case stays with the chassis. The opposed drives turn on its disk.
// The two input faces differ: A's captive cap ends 28.8 mm from the
// centre plane, while the other coupling meets the 4.8 mm bridge face.
export function motorShafts(i) {
  const s=i===1?-1:1, id=s<0?'left.':'right.'
  const output=.066-.035-(i===1?.0288:profile.bridge/2)
  return [
    box(id+'input',[0,-s*.020,-.021],.008,.002,.008),
    box(id+'sense',[0,s*.0195,-.021],.006,.001,.006),
    box(id+'output',[0,-s*(.035+output/2),-.021],.006,output,.006)
  ]
}
export function motorShapes(i,top,heading=0) {
  if(i===0) return world([
    box('yaw.case',[0,0,-.035],.042,.042,.040),
    box('yaw.reducer',[0,0,-.007],.050,.050,.014),
    box('yaw.encoder',[0,0,-.0575],.022,.022,.003)
  ],top,rz(heading))
  if(i!==1&&i!==2) throw new RangeError('Unknown motor index '+i)
  const s=i===1?-1:1, id=s<0?'left.':'right.'
  return world([
    box(id+'case',[0,0,-.021],.042,.038,.042),
    box(id+'reducer',[0,-s*.028,-.021],.048,.014,.048),
    box(id+'encoder',[0,s*.0215,-.021],.022,.003,.022),
    box(id+'foot',[0,0,-.0445],.042,.038,.005),
    ...motorShafts(i)
  ],top,rz(heading))
}

// Centre of the U print measured from the yaw axis, with the spine on
// the forward side. At a heading of pi this faces negative world X.
export function yokeShapes(centre,heading=0) {
  return world([
    box('yoke.left',[0,-.066,0],.050,.042,.006),
    box('yoke.right',[0,.066,0],.050,.042,.006),
    box('yoke.spine',[.0165,0,0],.017,.090,.006)
  ],centre,rz(heading))
}

// A longitudinal key bears against the straight flank of the AB plate.
// Keep the rear end buried in the bearing. The leading rim is tangent to
// the 10 mm flank at every roll angle, including the instant of handoff.
export function shoulderKey(J) {
  const a=J.arm, x=a.O1[1]-a.E[1], y=a.O1[2]-a.E[2]
  const radius=.0045, back=-.0078
  const face=a.SF-(profile.width/2*hypot(x,y)+radius*x)/y
  return {radius,length:face-back,centre:(face+back)/2}
}

// root is the axle frame [x,y,yaw], NOT the head dock. The supplied yaw
// assembly, battery and passive socket belong to this rolling body. The
// two shoulder motors are supplied separately until seated on the yoke.
export function baseShapes(J,root,q0=0,opts={}) {
  const [x,y,h]=root, z=J.base[2], origin=[x,y,z], a=h+q0
  const floor=J.tank.zf-z
  const body=[
    box('base.floor',[.005,0,-.003],.170,.150,.006),
    box('base.shroud',[.005,0,.047],.152,.134,.094),
    box('base.shelf',[.113,0,.0375],.066,.074,.005),
    box('base.board',[-.036,0,.012],.050,.094,.0018),
    box('base.battery',[.113,0,.0514],.0603,.0693,.0228),
    box('base.contact',[.0923,-.0188,.063],.0052,.0052,.0004)
  ]
  for(const s of [-1,1]) {
    const id=s<0?'base.left.':'base.right.'
    body.push(
      box(id+'support',[.142,s*.033,.0175],.006,.006,.035),
      box(id+'wheel',[.005,s*.080,floor+.017],.034,.008,.034),
      box(id+'axle',[.005,s*.072,floor+.017],.006,.016,.006),
      box(id+'chip',[-.015,s*.063,.006],.026,.012,.010),
      box(id+'rear',[-.068,s*.063,floor+.007],.006,.006,.014),
      box(id+'front',[.078,s*.063,floor+.007],.006,.006,.014))
  }
  const out=world(body,origin,rz(h))
  if(!opts.omitYaw) out.push(...motorShapes(0,point(origin,rz(h),[.004,0,.071]),h))
  // Keep the square bounds tangent to the coaxial cylinders in the
  // rolling frame. Fixed corners would add a fictitious sqrt(2) radius
  // half way through the turnover, catching the AB connector.
  const bearing=rx(-(opts.tilt??PI/2))
  const key=shoulderKey(J)
  out.push(...world([
    box('base.disk',[0,0,.0945],.106,.106,.001),
    box('base.socket',[-.013,0,.1105],.014,.017,.031),
    box('base.bearing',[-.013,0,.127],.016,.016,.016,bearing),
    box('base.key',[key.centre,0,.127],key.length,2*key.radius,2*key.radius,bearing)
  ],origin,rz(a)))
  if(!opts.omitYoke) out.push(...yokeShapes(point(origin,rz(a),[.024,0,.098]),a))
  return out
}

// origin is the underside of the head, on the nozzle axis. The fourth
// axis turns the nozzle/cup/crank together. The socket stays on the wrist.
// The tip and cup lip have their own IDs for selective contact checks.
export function toolShapes(J,origin,heading,ext=0,grip=0,crank=0,bridgeHeading=heading) {
  const {tools,MAG}=J.arm
  const d=ext*(tools.needle-tools.cup), low=tools.cup-.017
  const rest=tools.cup-.008, scale=1-.007*grip/rest
  const stem=(rest-.012)*scale, lip=.012*scale
  const moving=[
    ...wristShapes(J,crank),
    box('tool.stem',[0,0,-.008],.009,.009,.016),
    box('tool.bellows',[0,0,-.022-d/2],.0136,.0136,.012+d),
    box('tool.lower',[0,0,-(.028+low)/2-d],.007,.007,low-.028),
    box('tool.tip',[0,0,-tools.cup+.0085-d],.0028,.0028,.017),
    box('tool.cup',[-MAG.off,0,-stem/2],.004,.004,stem),
    box('tool.lip',[-MAG.off,0,-stem-lip/2],.015,.015,lip),
  ]
  return world(moving,origin,rz(heading)).concat(world([
    box('tool.bridge',[-.040,0,.0165],.048,.012,.009),
    box('tool.socket',[-.0695,0,.008],.021,.012,.008),
  ],origin,rz(bridgeHeading)))
}

export function armShapes(J,root,q,wrist=0,ext=0,grip=0,crank=0,opts={}) {
  const {SF,SZ,L1,L2,STEM_F,HEAD_BOT}=J.arm
  const [x,y,yaw]=root, [q0,q1,q2]=q, a=yaw+q0
  const axis=[x,y,J.base[2]], az=rz(a)
  const out=opts.omitBase?[]:baseShapes(J,root,q0,opts)
  if(!opts.omitDrives) for(const i of [1,2]) {
    const top=point(axis,az,[SF,(i===1?-1:1)*.066,SZ+.021])
    out.push(...motorShapes(i,top,a))
  }
  if(!opts.omitLinkage) {
    const A=point(axis,az,[SF,0,SZ])
    out.push(...placeLinkage(linkageShapes(J,q1,q2),A,a,PI/2))
  }
  if(!opts.omitTool) {
    const r=SF+L1*sin(q1)+L2*cos(q2)+STEM_F
    const h=SZ+L1*cos(q1)-L2*sin(q2)+HEAD_BOT
    out.push(...toolShapes(J,point(axis,az,[r,0,h]),a+wrist,ext,grip,crank,a))
  }
  return out
}

// Signed minimum translation depth on the 15 separating axes of two OBBs.
// Positive is penetration, zero is touching. For separated bodies the
// negative value is a projected separation, not Euclidean distance.
function axes([x,y,z,w]) {
  return [
    [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],
    [2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],
    [2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]
  ]
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function extent(half,frame,n) {
  return half[0]*abs(dot(frame[0],n))+half[1]*abs(dot(frame[1],n))+half[2]*abs(dot(frame[2],n))
}
export function obbDepth(a,b) {
  const u=axes(a.r),v=axes(b.r)
  const delta=[b.p[0]-a.p[0],b.p[1]-a.p[1],b.p[2]-a.p[2]]
  const depth=n=>extent(a.half,u,n)+extent(b.half,v,n)-abs(dot(delta,n))
  let d=Infinity
  for(let i=0;i<3;i++) d=min(d,depth(u[i]),depth(v[i]))
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const f=u[i],g=v[j]
    const axis=[f[1]*g[2]-f[2]*g[1],f[2]*g[0]-f[0]*g[2],f[0]*g[1]-f[1]*g[0]]
    const d2=dot(axis,axis)
    if(d2>1e-20) d=min(d,depth(axis)/Math.sqrt(d2))
  }
  return d
}
