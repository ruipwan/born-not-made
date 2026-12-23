// Born, Not Made | Original Lineage hybrid6 four-axis arm.
// Geometry and FK adapted directly from ruipwan/born-not-made, e3e72f43.
// Uses the active paired build (fitFolded): AC / BD / CF / EG, three bridges,
// eight pins, the printed yoke, supplied M1 drive chassis, pack and tool.
// Everything is in the original metres. The caller places the axle datum.
export function makeFour(THREE,parent,{wheels=true}={}){
  const {sin,cos,PI,hypot}=Math, root=new THREE.Group()
  root.name='Lineage / Four-axis DexArm'
  parent.add(root)
  const M4=()=>new THREE.Matrix4(), Tm=v=>M4().makeTranslation(...v)
  // doublewall/quilt.json, tailcopy/tailcopy.json, mate.mjs
  const J={"base":[-0.115,0,0.005],"tank":{"zf":-0.015},"arm":{"MAG":{"off":0.028,"P":0.015,"r":0.01,"h":0.015},"S":[0,-0.022,0.127],"E":[0,-0.0332,0.277],"W":[0,-0.172,0.218],"O1":[0,-0.005,0.301],"O2":[0,-0.058,0.307],"A_REST":0.07452837066112011,"B_REST":0.40193166956089965,"SF":0.022,"SZ":0.127,"L1":0.150417552167292,"L2":0.15081922954318522,"STEM_F":0.077,"HEAD_BOT":-0.022,"HEAD":{"f":0.03,"w":0.04,"h":0.052,"top":0.03},"tools":{"cup":0.055,"needle":0.09}},"r2":{"crank":{"L":0.12,"H":0.03,"T":0.015}}}
  const M1=[{"g":"box","c":[0.005,0.0,-0.003],"s":[0.17,0.15,0.006],"yaw":0.0,"m":"print","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"box","c":[0.005,0.0,0.047],"s":[0.152,0.134,0.094],"yaw":0.0,"m":"shroud","ro":6.2,"edge":1,"link":"B_Fix"},{"g":"box","c":[0.113,0.0,0.0375],"s":[0.066,0.074,0.005],"yaw":0.0,"m":"print","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"box","c":[0.142,-0.033,0.017],"s":[0.006,0.006,0.034],"yaw":0.0,"m":"print","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"box","c":[0.142,0.033,0.017],"s":[0.006,0.006,0.034],"yaw":0.0,"m":"print","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"cyl","c":[0.005,-0.08,0.009],"s":[0.017,0.008],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"y"},{"g":"box","c":[-0.015,-0.063,0.006],"s":[0.026,0.012,0.01],"yaw":0.0,"m":"chip","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"cyl","c":[-0.068,-0.063,-0.008],"s":[0.003,0.004],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"z"},{"g":"cyl","c":[0.078,-0.063,-0.008],"s":[0.003,0.004],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"z"},{"g":"cyl","c":[0.005,0.08,0.009],"s":[0.017,0.008],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"y"},{"g":"box","c":[-0.015,0.063,0.006],"s":[0.026,0.012,0.01],"yaw":0.0,"m":"chip","ro":6.4,"edge":1,"link":"B_Fix"},{"g":"cyl","c":[-0.068,0.063,-0.008],"s":[0.003,0.004],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"z"},{"g":"cyl","c":[0.078,0.063,-0.008],"s":[0.003,0.004],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"link":"B_Fix","axis":"z"}]
  const pack=[{"g":"box","c":[-0.0094,0.0104,0.0123],"s":[0.046,0.024,0.015],"yaw":2.3086,"m":"print","ro":6.4,"edge":1},{"g":"cyl","c":[0.0,0.0,0.0213],"s":[0.01,0.003],"yaw":0.0,"m":"steel","ro":6.4,"edge":0,"axis":"z"},{"g":"cyl","c":[-0.0188,0.0207,0.023],"s":[0.0026,0.0004],"yaw":0.0,"m":"dark","ro":6.4,"edge":0,"axis":"z"},{"g":"box","c":[0.0,0.0,0.0114],"s":[0.0693,0.0603,0.0228],"yaw":0.0,"m":"shroud","ro":6.2,"edge":1},{"g":"cyl","c":[0.0,-0.0187,0.0114],"s":[0.0094,0.0653],"yaw":0.0,"m":"cell","ro":6.4,"edge":0,"axis":"x"},{"g":"cyl","c":[0.0,0.0,0.0114],"s":[0.0094,0.0653],"yaw":0.0,"m":"cell","ro":6.4,"edge":0,"axis":"x"},{"g":"cyl","c":[0.0,0.0187,0.0114],"s":[0.0094,0.0653],"yaw":0.0,"m":"cell","ro":6.4,"edge":0,"axis":"x"}]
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
  const dock={deck:J.tank.zf}
  const SECT=null,edgeLines=()=>null
  function clayMat(hex,{rough=.32,opacity=1,side=THREE.FrontSide}={}){
    const name=opacity<1?'Clear':hex===0x4a4d52?'Black':hex===0x5a605c?'Board':'Metal'
    const m=new THREE.MeshStandardMaterial({color:hex,roughness:rough,metalness:name==='Metal'?.68:.16,
      transparent:opacity<1,opacity,side,depthWrite:opacity>=1})
    m.name=name
    return m
  }
// slices.mjs, linkage.mjs and linkmesh.mjs
function armFrames(THREE, J, root, q) {
  const M4=()=>new THREE.Matrix4(), Tm=v=>M4().makeTranslation(...v)
  const about=(p,a)=>Tm(p).multiply(M4().makeRotationX(a)).multiply(Tm(p.map(x=>-x)))
  const rxv=(v,t)=>{const c=Math.cos(t),s=Math.sin(t);return [v[0],c*v[1]-s*v[2],s*v[1]+c*v[2]]}
  const A = J.arm, a = q[1] - A.A_REST, b = q[2] - A.B_REST, Sv = A.S, E = A.E, W = A.W;
  const e2 = rxv([E[0] - Sv[0], E[1] - Sv[1], E[2] - Sv[2]], a), E2 = [Sv[0] + e2[0], Sv[1] + e2[1], Sv[2] + e2[2]];
  const w2 = rxv([W[0] - E[0], W[1] - E[1], W[2] - E[2]], b), W2 = [E2[0] + w2[0], E2[1] + w2[1], E2[2] + w2[2]];
  const Lp = [0, 1, 2].map((i) => A.O1[i] - (E[i] - Sv[i])), dE = [E2[0] - E[0], E2[1] - E[1], E2[2] - E[2]];
  const m = { B_Fix: M4(), B_Rot: M4(), In_1: about(Sv, a), Join: Tm(dE), In_2: Tm(dE).multiply(about(E, b)), EE: Tm([W2[0] - W[0], W2[1] - W[1], W2[2] - W[2]]), Out_1: about(Lp, a), Out_2: Tm(dE).multiply(about(A.O2, b)) };
  const base = root.clone().multiply(M4().makeRotationZ(Math.PI / 2)), yb = base.clone().multiply(M4().makeRotationZ(q[0])), out = {};
  for (const n in m) out[n] = n === "B_Fix" ? base : yb.clone().multiply(m[n]);
  return out;
}
const folded = [7*PI/180,83*PI/180]
const rails = [
  {span:'AC',z:-.0156},{span:'BD',z:-.0156},
  {span:'CF',z: .0156},{span:'EG',z: .0156}
]
const bridges = ['AB','CD','CE','DE','FG']
const pins = [
  ...[...'ABCD'].map(id=>({id,sign:-1})),
  ...[...'CEFG'].map(id=>({id,sign:1}))
]
const profile = Object.freeze({
  radius:.010,bore:.007,shaft:.005,cap:.008,width:.020,
  height:.0144,wall:.0024,web:.0033,bridge:.0096,capHeight:.0036
})
const add = ([x,y],[u,v]) => [x+u,y+v]
const diff = (p,q) => [p[1]-q[1],p[2]-q[2]]
function linkageNodes(J,q1,q2) {
  const {O1,O2,E:elbow,L1,L2} = J.arm
  const a=diff(O1,elbow), b=diff(O2,elbow)
  const C=[-L1*sin(q1),L1*cos(q1)], F=add(C,[-L2*cos(q2),-L2*sin(q2)])
  return {A:[0,0],B:a,C,D:add(C,a),E:add(C,b),F,G:add(F,b)}
}
const P=profile
const solids = new WeakMap(), outlines = new WeakMap()
const pi = Math.PI
const turn = 2*pi
const step = pi/16
function arc(x,y,r,a,b) {
  const point = t => ({ x:x+r*Math.cos(t), y:y+r*Math.sin(t) })
  const path = [point(a)]
  for(let t=(Math.floor(a/step+1e-8)+1)*step; t<b-1e-8; t+=step) path.push(point(t))
  path.push(point(b))
  return path
}
const circle = ([x,y],r) => arc(x,y,r,0,turn).slice(0,-1)

// Join face and side contours directly. Stacked, capped boxes would leave
// bright internal seams through the transparent material.
function solid(T) {
  const xyz=[], index=[]
  function ring(profile,z) {
    const start=xyz.length/3
    for(const p of profile) xyz.push(p.x,p.y,z)
    return start
  }
  function face(border,holes,z,side) {
    const path = loop => loop.map(p=>new T.Vector2(p.x,p.y))
    const triangles=T.ShapeUtils.triangulateShape(path(border),holes.map(path))
    const k=ring(border,z)
    for(const h of holes) ring(h,z)
    for(const [a,b,c] of triangles) {
      if(side>0) index.push(k+a,k+b,k+c)
      else index.push(k+a,k+c,k+b)
    }
  }
  function wall(a,z,b,w,inside=false) {
    const lo=ring(a,z), hi=ring(b,w)
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      if((w<z)!==inside) index.push(lo+i,hi+j,lo+j,lo+i,hi+i,hi+j)
      else index.push(lo+i,lo+j,hi+j,lo+i,hi+j,hi+i)
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  return {face,wall,finish}
}

// The end eyes run through both flanges. Between them, only the web
// crosses the middle band. The two exposed slots share its boundary.
function rail(T,length) {
  const g=solid(T), r=P.radius, half=P.height/2, web=half-P.wall
  const eyes=[[0,0],[length,0]]
  const left = R=>arc(0,0,R,pi/2,pi*1.5)
  const right= R=>arc(length,0,R,-pi/2,pi/2)
  const a=Math.asin(P.web/(2*r))
  const near=[...arc(0,0,r,-pi/2,-a),...arc(length,0,r,pi+a,pi*1.5)]
  const far=[...arc(length,0,r,pi/2,pi-a),...arc(0,0,r,a,pi/2)]
  const centre=[left(r),near,right(r),far].flatMap(p=>p.slice(0,-1))
  const edge=left(r).concat(right(r))
  const rim=left(r-.0004).concat(right(r-.0004))
  const bores=eyes.map(p=>circle(p,P.bore))
  const lips=eyes.map(p=>circle(p,P.bore+.0004))
  g.wall(centre,-web,centre,web)
  for(const path of bores) g.wall(path,-half+.00024,path,half-.00024,true)
  for(const side of [-1,1]) {
    const z=side*(half-.00024)
    for(const slot of [near,far]) g.face(slot,[],side*web,-side)
    g.wall(edge,side*web,edge,z)
    g.wall(edge,z,rim,side*half)
    for(let i=0;i<2;i++) g.wall(bores[i],z,lips[i],side*half,true)
    g.face(rim,lips,side*half,side)
  }
  return g.finish()
}

// Convex outer radius of the paired and triangular connector plates.
function rounded(p,r) {
  return p.flatMap(([x,y],i)=>{
    const [ax,ay]=p[(i+p.length-1)%p.length], [bx,by]=p[(i+1)%p.length]
    const a=Math.atan2(y-ay,x-ax)-pi/2, b=Math.atan2(by-y,bx-x)-pi/2
    return arc(x,y,r,a,a+(b-a+turn)%turn)
  })
}
function aperture(p) {
  if(p.length!==3) return []
  const lengths=p.map((_,i)=>Math.hypot(...p[(i+1)%3].map((x,j)=>x-p[(i+2)%3][j])))
  const perimeter=lengths.reduce((u,v)=>u+v,0)
  const centre=[0,1].map(j=>lengths.reduce((sum,l,i)=>sum+l*p[i][j],0)/perimeter)
  const radius=(p[1][0]*p[2][1]-p[1][1]*p[2][0])/perimeter
  if(radius<=P.radius) return []
  return p.map(([x,y])=>({x:x+(centre[0]-x)*P.radius/radius, y:y+(centre[1]-y)*P.radius/radius}))
}
function plate(T,ids,nodes) {
  const p=[...ids].map(key=>nodes[key].map((v,i)=>v-nodes[ids[0]][i]))
  const g=solid(T), edge=rounded(p,P.radius), rim=rounded(p,P.radius-.0004)
  const gap=aperture(p), half=P.bridge/2
  g.wall(edge,-half+.00024,edge,half-.00024)
  if(gap.length) g.wall(gap,-half,gap,half,true)
  for(const side of [-1,1]){
    const holes=gap.length?[gap]:[]
    for(const {id,sign} of pins) {
      if(sign!==side || !ids.includes(id)) continue
      const c=p[ids.indexOf(id)]
      const shaft=circle(c,P.shaft), cap=circle(c,P.cap), lip=circle(c,P.cap-.0005)
      const tip=side*(.0228+.0024+P.capHeight), neck=tip-side*P.capHeight
      holes.push(shaft)
      g.wall(shaft,side*half,shaft,neck)
      g.face(cap,[shaft],neck,-side)
      g.wall(cap,neck,cap,tip-side*.0003)
      g.wall(cap,tip-side*.0003,lip,tip)
      g.face(lip,[],tip,side)
    }
    g.wall(edge,side*(half-.00024),rim,side*half)
    g.face(rim,holes,side*half,side)
  }
  return g.finish()
}

function templates(T,J) {
  if(solids.has(J)) return solids.get(J)
  const n=linkageNodes(J,...folded)
  const upper=rail(T,J.arm.L1), fore=rail(T,J.arm.L2)
  const pieces=rails.map(({span,z})=>({span,z,geometry:z<0?upper:fore,rotates:true}))
  for(const span of ['AB','CDE','FG']) pieces.push({span,z:0,geometry:plate(T,span,n)})
  solids.set(J,pieces)
  return pieces
}

function createLinkMesh(THREE,material,J,edgeLines) {
  const group=new THREE.Group()
  group.name='Articulated linkage'
  group.matrixAutoUpdate=false
  const pieces=templates(THREE,J).map(({geometry,span,z,rotates})=>{
    const mesh=new THREE.Mesh(geometry,material)
    mesh.name=span
    mesh.renderOrder=6.5
    if(edgeLines) {
      const outline=outlines.get(geometry)
      if(outline) {
        const crease=outline.clone()
        crease.raycast=outline.raycast
        mesh.add(crease)
      } else {
        const crease=edgeLines(mesh,40,.18,0xdfe3ea,material.clippingPlanes)
        if(crease?.isLineSegments) outlines.set(geometry,crease)
      }
    }
    group.add(mesh)
    return {mesh,span,z,rotates}
  })
  function pose(q1,q2) {
    const n=linkageNodes(J,q1,q2)
    for(const {mesh,span,z,rotates} of pieces){
      const [u,v]=n[span[0]]
      mesh.position.set(u,v,z)
      if(rotates) mesh.rotation.z=Math.atan2(n[span[1]][1]-v,n[span[1]][0]-u)
    }
  }
  pose(...folded)
  return {group,pose}
}
// arm-shapes.mjs, hydro.mjs, chassis-view.mjs
function box(id,p,w,d,h,r=I) {
  return {id,p,r,half:[w/2,d/2,h/2]}
}
function motorShafts(i) {
  const s=i===1?-1:1, id=s<0?'left.':'right.'
  const output=.066-.035-(i===1?.0288:profile.bridge/2)
  return [
    box(id+'input',[0,-s*.020,-.021],.008,.002,.008),
    box(id+'sense',[0,s*.0195,-.021],.006,.001,.006),
    box(id+'output',[0,-s*(.035+output/2),-.021],.006,output,.006)
  ]
}
function shoulderKey(J) {
  const a=J.arm, x=a.O1[1]-a.E[1], y=a.O1[2]-a.E[2]
  const radius=.0045, back=-.0078
  const face=a.SF-(profile.width/2*hypot(x,y)+radius*x)/y
  return {radius,length:face-back,centre:(face+back)/2}
}
const steelPlate=Object.freeze({
  mass:.600, p:[-.033,0,.0055], size:[.069,.112,.600/(7850*.069*.112)]
})
function fitChassis(T,rig,J,add,box,disc) {
  const base=rig.ORG.base, motor=rig.drives[0]
  // The reference skin and the sealed M1 shroud share their top and
  // bottom planes. Keep the old transform as a datum, draw just the shroud.
  if(rig.PARTS.A_B_Fix)rig.PARTS.A_B_Fix.visible=false

  // The encoder, case and reducer are the original three meshes. The
  // output is centred on the turntable, 4 mm from the input axis.
  const steel=motor.children[1].material
  const shaft=(name,y,r,lo,hi)=>{
    const shape=new T.CylinderGeometry(r,r,hi-lo,24).rotateX(Math.PI/2)
    add(motor,shape,[0,y,(lo+hi)/2],steel).name=name
  }
  shaft('Encoder pin',-.004,.003,.015,.016)
  shaft('Reducer input',-.004,.004,.056,.057)
  shaft('Yaw spindle',0,.006,.071,.094)

  // Base-local X is lateral, -Y is forward. Mount the controller and
  // motor on the same ballast plate without entering the encoder.
  const {p:[x,y,z],size:[w,d,h]}=steelPlate
  const lower=z-h/2,top=z+h/2
  if(lower>0)box(base,y,-x,lower/2,d-.004,w-.004,lower).name='Ballast bond'
  for(const side of [-1,1]){
    box(base,.016*side,.006,(top+.016)/2,.006,.006,.016-top).name='Motor mount'
    box(base,.063*side,.015,.0005,.010,.021,.001).name='Wheel drive bond'
    for(const at of [.015,.057])
      disc(motor,.043*side,at,(top+.0111)/2,.002,.0111-top).name='Board standoff'
  }

  // The pack's centre contact sits flush in the 3 mm lid. Cut the recess
  // and end the case at the lid instead of layering three coincident faces.
  const [lid,contact,,casing]=rig.modules.P.items
  if(!casing)return
  const g=lid.mesh.geometry.parameters
  const a=g.width/2,b=g.height/2
  const plate=new T.Shape()
  plate.moveTo(-a,-b);plate.lineTo(-a,b);plate.lineTo(a,b)
  plate.lineTo(a,-b);plate.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,contact.mesh.geometry.parameters.radiusTop,0,Math.PI*2,false)
  plate.holes.push(hole)
  const cover=new T.ExtrudeGeometry(plate,{depth:g.depth,steps:1,curveSegments:10,bevelEnabled:false})
  lid.mesh.geometry.dispose()
  lid.mesh.geometry=cover.translate(0,0,-g.depth/2)
  const depth=casing.mesh.geometry.parameters.depth
  casing.offset.premultiply(new T.Matrix4().makeTranslation(0,0,-g.depth/2))
    .scale(new T.Vector3(1,1,(depth-g.depth)/depth))
  // BoxGeometry groups end with +Z and -Z. Omit the covered +Z face.
  const skin=casing.mesh.geometry,face=skin.groups[4]
  const indices=Array.from(skin.index.array)
  indices.splice(face.start,face.count)
  skin.clearGroups()
  skin.setIndex(indices)
  // The cell end contacts meet the clear walls at both ends.
  for(const side of [-1,1])
    box(lid.mesh,side*(a+.0315)/2,0,-.0107,a-.0315,.0544,.017).name='Cell contact'
}
// wrist-clearance.mjs
const I=[0,0,0,1]
const axis=.004, hub=.017, side=.01875, half=.0012
const edge=side-half, stepBase=.01025, pivotEdge=stepBase-half, kick=.039
const wristBox=(id,p,x,y,z)=>({id:'tool.'+id,p,half:[x/2,y/2,z/2],r:I})

// During a carry the folded bar would sweep through the fixed bridge
// around 75° of wrist yaw. Open it before that sector and fold it again
// beyond the socket. This periodic cam profile is C1 at all three joins.
// It drives the existing hinge. It does not rotate or lift the suction pad.
function clearanceCrank(wrist) {
  const d=(wrist*180/Math.PI%360+360)%360
  if(d<50||d>=245)return 0
  if(d<120)return .35*((d-50)/70)**2
  if(d<165) {
    const t=(d-120)/45
    return .35+.49*t*t*(3-2*t)+.45*t*(1-t)**2
  }
  const t=(d-165)/80
  return .84*(1-t*t*(3-2*t))
}

function parts(J) {
  const {HEAD,MAG}=J.arm
  const {H,L,T}=J.r2?.crank??{H:.030,L:.120,T:.015}
  const back=-(MAG.off+.0025),front=-HEAD.f/2
  const casing=[
    wristBox('head',[0,0,.0055],HEAD.f,.0172,.011),
    wristBox('collar',[0,0,.01225],.018,.018,.0025),
    wristBox('disc',[0,0,.020],2*hub,2*hub,.013),
    wristBox('cap',[0,0,(.0265+HEAD.h)/2],HEAD.f,2*hub,HEAD.h-.0265),
    wristBox('cupAnchor',[(front+back)/2,0,.0015],front-back,.005,.003),
    wristBox('cheek',[axis,.0079,-(H+.0028)/2],.0056,.0014,H+.0028),
    wristBox('pivot',[axis,(pivotEdge+.0086)/2,-H],.0056,pivotEdge-.0086,.0056)
  ]
  const arm=[
    wristBox('heel',[kick/2,stepBase,0],kick,2*half,.0056),
    wristBox('step',[kick-half,(edge+stepBase+half)/2,0],2*half,edge-stepBase-half,.0056),
    wristBox('crank',[(L+half+kick-2*half)/2,side,0],L+3*half-kick,2*half,.0056),
    wristBox('return',[L,(edge-half)/2,half],2*half,edge+half,2*half),
    wristBox('crankTip',[L,0,-T/2],2*half,2*half,T)
  ]
  return {casing,arm,H}
}

function wristShapes(J,crank=0) {
  const {casing,arm,H}=parts(J)
  const a=(crank-1)*Math.PI/2, c=Math.cos(a), s=Math.sin(a)
  const r=[0,Math.sin(a/2),0,Math.cos(a/2)]
  for(const item of arm) {
    const [x,y,z]=item.p
    item.p=[axis+x*c+z*s,y,-H-x*s+z*c]
    item.r=r
  }
  return casing.concat(arm)
}

function buildWrist(T,g,J,{cl,soft,steel,edgeLines,clip}) {
  const {casing,arm,H}=parts(J),cr=new T.Group()
  cr.position.set(axis,0,-H)
  g.add(cr)
  function draw(parent,{id,p,half:[x,y,z]}) {
    if(id==='tool.disc')return // Existing circular bearing in foldview.
    const tip=id==='tool.crankTip',pivot=id==='tool.pivot'
    const shape=tip?new T.CylinderGeometry(x,.0009,2*z,12).rotateX(Math.PI/2):
      pivot?new T.CylinderGeometry(x,x,2*y,16):new T.BoxGeometry(2*x,2*y,2*z)
    const m=new T.Mesh(shape,tip?steel:pivot?soft:cl)
    m.name=id
    m.renderOrder=6.6
    m.position.fromArray(p)
    parent.add(m)
    if(id==='tool.head'||id==='tool.cap'||id==='tool.crank')edgeLines(m,30,.25,0xdfe3ea,clip)
  }
  for(const p of casing)draw(g,p)
  for(const p of arm)draw(cr,p)
  return cr
}

// Scale this single corrugated wall from 12 to 47 mm. Its two open ends
// mate with the 4.5 and 3.5 mm stems. Separate rings leave gaps when the
// needle extends and overlap each other when the bellows is compressed.
function buildBellows(T,g,soft) {
  const points=[]
  for(let i=0;i<=24;i++) {
    const r=i===0?.0045:i===24?.0035:[.0038,.0053,.0068,.0053][i%4]
    points.push(new T.Vector2(r,i/24))
  }
  const mesh=new T.Mesh(new T.LatheGeometry(points,20).rotateX(-Math.PI/2),soft)
  mesh.name='tool.bellows'
  mesh.renderOrder=6.6
  mesh.position.z=-.016
  mesh.scale.z=.012
  g.add(mesh)
  return mesh
}
// index.html | motor solids, cup, bellows and crank
function buildOrgans(R3,ORG) {      // what stays opaque on the clear arm: the three joint motors with reducer and encoder, and the board (as on the transparent page: motor frame size an estimate, NEMA 17 class; their places follow the link meshes)
  const clip = [SECT], dark = clayMat(0x4a4d52, { rough: 0.4, clip }), steel = clayMat(0xc4c8cc, { rough: 0.25, clip }), brd = clayMat(0x5a605c, { rough: 0.6, clip });
  ORG.base = new THREE.Group(); ORG.yaw = new THREE.Group(); for (const g of [ORG.base, ORG.yaw]) { g.matrixAutoUpdate = false; R3.arm.add(g); }
  const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = 6.4; g.add(m); edgeLines(m, 30, 0.45, 0xdfe3ea, clip); return m; };
  const S = J.arm.S;
  add(ORG.base, new THREE.BoxGeometry(0.042, 0.042, 0.04), dark, 0, -0.004, 0.036);
  add(ORG.base, new THREE.CylinderGeometry(0.025, 0.025, 0.014, 28).rotateX(Math.PI / 2), steel, 0, -0.004, 0.064);
  add(ORG.base, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateX(Math.PI / 2), brd, 0, -0.004, 0.0135);
  add(ORG.base, new THREE.BoxGeometry(0.094, 0.05, 0.0018), brd, 0, 0.036, 0.012);
  for (const sg of [-1, 1]) {
    add(ORG.yaw, new THREE.BoxGeometry(0.038, 0.042, 0.042), dark, sg * 0.062, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 28).rotateZ(Math.PI / 2), steel, sg * 0.034, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateZ(Math.PI / 2), brd, sg * 0.0835, S[1], S[2]);
  }
}
const HEAD1 = { CUP_P: 0.008 };      // the cup lip stands 8 mm above the nozzle tip (short stem), so a tile set on the cup leaves the nozzle above the bowl floor
function oneHead() {      // origin at the head underside on the stem axis, x forward: the nozzle on the axis on a bellows stem, the soft cup 28 mm behind it, and the folding crank of the old holder
  const A = J.arm, M = A.MAG, Lc = A.tools.cup, Ln = A.tools.needle, g = new THREE.Group(), clip = [SECT], cl = clayMat(0xeef2f4, { opacity: 0.22, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, clip }), soft = clayMat(0xe6e4dd, { opacity: 0.6, side: THREE.DoubleSide, sub: 0.5, clip }), steel = clayMat(0xc9ccd0, { rough: 0.25, clip });
  const cyl = (r0, r1, z0, z1, mat, x = 0, open = false) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, z0 - z1, 20, 1, open).rotateX(Math.PI / 2).translate(x, 0, (z0 + z1) / 2), mat); m.renderOrder = 6.6; return m; };
  const head = new THREE.Mesh(new THREE.BoxGeometry(A.HEAD.f, A.HEAD.w, A.HEAD.h).translate(0, 0, A.HEAD.h / 2), cl); head.renderOrder = 6.6; g.add(head); edgeLines(head, 30, 0.3, 0xdfe3ea, clip);
  g.add(cyl(0.0045, 0.0045, 0, -0.016, cl));
  const rings = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0016, 8, 20), soft); r.renderOrder = 6.6; g.add(r); rings.push(r); }      // the bellows: long only while the silicone side is under pressure
  const low = new THREE.Group(); g.add(low); low.add(cyl(0.0035, 0.0035, -0.028, -Lc + 0.017, cl)); low.add(cyl(0.0014, 0.0009, -Lc + 0.017, -Lc, steel));      // the stem and the nozzle: silicone or air, as the three way valve in the tail decides
  const cupG = new THREE.Group(); g.add(cupG);
  const zc = -Lc + HEAD1.CUP_P; cupG.add(cyl(0.002, 0.002, 0, zc + 0.012, cl, -M.off)); cupG.add(cyl(0.004, 0.0075, zc + 0.012, zc, soft, -M.off, true));      // the soft cup on its line: pump in holds a tile set by its flat steel disk
  let cr
  const sleeve=buildBellows(THREE,g,soft)
for(const ring of rings){g.remove(ring);ring.geometry.dispose()}
    rings.length=0
    // Reuse the reference stem, suction bell and bellows, but recess
    // the folding crank in the paired wrist housing.
    g.remove(head)
    head.traverse(o=>o.geometry?.dispose())
    cr=buildWrist(THREE,g,J,{cl,soft,steel,edgeLines,clip})
  
const set = (ex, crank, grip=0) => {
    // Module pads sit 15 mm above the nozzle tip. Tiles sit 8 mm above it.
    cupG.scale.z = 1 - grip * .007 / (Lc - HEAD1.CUP_P);
    const d = (Ln - Lc) * ex; low.position.z = -d; if(sleeve)sleeve.scale.z=.012+d; rings.forEach((r, i) => { r.position.z = -0.017 - (0.010 + d) * (i + 0.5) / 6; }); cr.rotation.y = -Math.PI / 2 * (1 - crank); };
  set(0, 0); return { g, set };
}
const PMAT = {};
function partMats() {
  if (PMAT.arm) return;
  PMAT.arm=PMAT.print=clayMat(0xeef2f4,{opacity:.32,side:THREE.DoubleSide,clip:[SECT]});
  PMAT.shroud=clayMat(0xe9ebe8,{opacity:.16,side:THREE.DoubleSide,clip:[SECT]});
  PMAT.steel=PMAT.cell=clayMat(0xc4c8cc,{rough:.25,clip:[SECT]});
  PMAT.dark=PMAT.chip=clayMat(0x4a4d52,{rough:.4,clip:[SECT]});
}
function itemMesh(it) {
  let g; const s = it.s;
  if (it.g === "box") g = new THREE.BoxGeometry(s[0], s[1], s[2]);
  else if (it.g === "cyl") { g = new THREE.CylinderGeometry(s[0], s[0], s[1], 20); if (it.axis === "x") g.rotateZ(Math.PI / 2); else if (it.axis === "z") g.rotateX(Math.PI / 2); }
  else if (it.g === "ring") { g = new THREE.TorusGeometry(s[0], s[1], 8, 24); }
  const m = new THREE.Mesh(g, PMAT[it.m] || PMAT.print); m.matrixAutoUpdate = false; m.matrix.copy(Tm(it.c).multiply(M4().makeRotationZ(it.yaw || 0))); m.renderOrder = it.ro || 6.4; m.castShadow = true;
  if (it.g === "box" && it.edge !== 0) edgeLines(m, 30, 0.35, 0x2a3138);
  return m;
}
// foldview.mjs | fitted in service, not a loose kit
function addShafts(T,rig,J,add,box) {
  for(const i of [1,2]) {
    const s=i===1?-1:1, drive=rig.drives[i], base=rig.ORG.base
    const steel=drive.children[1].material
    function shaft(g,x,y,z,r,length) {
      const geom=new T.CylinderGeometry(r,r,length,20).rotateZ(PI/2)
      add(g,geom,[x,y,z],steel)
    }
    for(const {p,half} of motorShafts(i))
      shaft(drive,s*.062+p[1],-.022,.148+p[2],half[0],2*half[1])
    shaft(base,s*.072,-.005,J.tank.zf+.017-J.base[2],.003,.016)
    // Close the original 1 mm gap between each battery post and shelf.
    box(base,s*.033,-.142,.0345,.006,.006,.001)
  }
}
function fitFolded(T,rig,J,program,material,edgeLines) {
  const P=rig.PARTS,arm=rig.R3.arm,yoke=rig.ORG.yaw
  const links=createLinkMesh(T,material,J,edgeLines)
  arm.add(links.group)

  // The old enclosure surrounded the shafts. An open pair of seats leaves
  // the whole quarter-circle free before the two drives are inserted.

  for(const it of rig.modules.M1.items)if(it.link==='B_Rot')it.mesh.visible=false
  function add(parent,geometry,xyz,mat=material) {
    const m=new T.Mesh(geometry,mat)
    parent.add(m);m.position.set(...xyz);m.renderOrder=6.5
    edgeLines(m,38,.19,0xdfe3ea,material.clippingPlanes)
    return m
  }
  const box=(p,x,y,z,w,d,h)=>add(p,new T.BoxGeometry(w,d,h),[x,y,z])
  const disc=(p,x,y,z,r,h)=>add(p,new T.CylinderGeometry(r,r,h,32).rotateX(PI/2),[x,y,z])
  if(program.mate){
    addShafts(T,rig,J,add,box)
    fitChassis(T,rig,J,add,box,disc)
  }
  const carrier=program.mate?new T.Group():null
  if(carrier) {
    arm.add(carrier)
    carrier.name="Printed yoke"
    const resin=material.clone()
    resin.opacity=.31
    resin.onBeforeCompile=material.onBeforeCompile
    for(const {offset,size} of program.mate.yoke.boxes)
      add(carrier,new T.BoxGeometry(...size),offset,resin)
    disc(yoke,0,0,.0945,.053,.001)
    // Shift existing ballast into the supplied drive base.
    const {p:[x,y,z],size:[w,d,h]}=steelPlate
    box(rig.ORG.base,y,-x,z,d,w,h)
  }else disc(yoke,0,0,.095,.053,.002)
  for(const sign of [-1,1]) {
    box(rig.drives[sign<0?1:2],sign*.062,-.022,.1035,.038,.042,.005)
    if(carrier)continue
    box(yoke,sign*.066,-.022,.0965,.041,.046,.009)
    box(yoke,sign*.049,-.011,.096,.031,.042,.004)
  }
  // The passive bearing axis points along +Y in the reference arm frame.
  const height=carrier ? .031 : .030
  box(yoke,0,.013,.126-height/2,.017,.014,height)
  add(yoke,new T.CylinderGeometry(.008,.008,.016,24),[0,.013,.127])
  const pin=program.mate?shoulderKey(J):{radius:.0045,length:.009,centre:-.0033}
  const key=add(yoke,new T.CylinderGeometry(pin.radius,pin.radius,pin.length,16),[0,-pin.centre,.127])
  const bridge=new T.Group()
  arm.add(bridge)
  // Socket on the supplied wrist. Its anchor stays level as the wrist
  // rotates around the nozzle axis. The fourth axis turns only the tool.
  if(program.mate){
    // The bottom of the F eye is 12 mm above the head datum. The
    // stepped tab meets it from below when the wrist comes down.
    box(bridge,-.040,0,.0165,.048,.012,.009)
    box(bridge,-.0695,0,.008,.021,.012,.008)
  }else{
    box(bridge,-.040,0,.020,.048,.012,.009)
    box(bridge,-.067,0,.016,.017,.012,.009)
  }
  disc(bridge,0,0,.020,.017,.013)
  const m=new T.Matrix4()
  const installed=new T.Matrix4().set(
    0,0,1,0, 1,0,0,-J.arm.SF, 0,1,0,J.arm.SZ, 0,0,0,1)
  return function update(q){
    bridge.position.copy(P.toolG.position)
    bridge.rotation.z=q[0]
    links.pose(q[1],q[2])
    m.multiplyMatrices(yoke.matrix,installed)
    links.group.matrix.copy(m)
    links.group.matrixWorldNeedsUpdate=true
    const anchor=new T.Matrix4().makeRotationZ(PI/2).setPosition(0,-.024,.098)
    m.multiplyMatrices(yoke.matrix,anchor).decompose(carrier.position,carrier.quaternion,carrier.scale)
    key.rotation.y=PI/2
    for(const i of [1,2])rig.drives[i].position.set(i===1?-.004:.004,0,0)
  }
}
  const rig={R3:{arm:root},ORG:{},PARTS:{},modules:{}}
  const {ORG,PARTS}=rig
  PARTS.toolG=new THREE.Group()
  PARTS.toolG.name='Axis 4 / tool'
  root.add(PARTS.toolG)
  const head=oneHead()
  PARTS.toolG.add(head.g)
  buildOrgans(rig.R3,ORG)
  ORG.base.name='Fixed chassis'
  ORG.yaw.name='Axis 1 / turntable'
  rig.drives=[ORG.base,ORG.yaw,ORG.yaw].map((parent,i)=>{
    const group=new THREE.Group()
    group.name=['Yaw drive','Shoulder drive','Elbow drive'][i]
    group.add(...parent.children.slice(0,3))
    parent.add(group)
    return group
  })
  partMats()
  for(const [id,items] of [['M1',M1],['P',pack]]){
    const out=[]
    for(const source of items){
      const it={...source,c:source.c.slice()}
      if(id==='M1' && it.axis==='y' && it.s[0]===.017) it.c[2]=dock.deck+it.s[0]-J.base[2]
      if(id==='M1' && it.axis==='z' && it.s[0]===.003) { it.c[2]=-.013; it.s=[.003,.014] }
      if(id==='P' && it.m==='print'){it.c=[0,0,.0213];it.s=[.0693,.0603,.003];it.yaw=0}
      if(id==='P' && it.m==='cell'){it.c[2]=.0106;it.s=[.0085,.063]}
      const mesh=itemMesh(it)
      mesh.name=id+' / '+it.m+' '+out.length
      if(id==='M1'&&it.g==='cyl')mesh.visible=wheels
      root.add(mesh)
      out.push({mesh,offset:mesh.matrix.clone()})
    }
    rig.modules[id]={items:out}
  }
  // Match the printed rail envelope and supplied sensors. The shader differs
  // from the tank renderer so the link webs remain legible in a dry cutaway.
  const resin=clayMat(0xeef2f4,{opacity:.38,side:THREE.DoubleSide,rough:.19})
  const updateLinks=fitFolded(THREE,rig,J,{mate:{yoke}},resin,edgeLines)
  const packMatrix=Tm([.113,0,.04]).multiply(M4().makeRotationZ(PI/2))
  for(const id of ['M1','P'])for(const {mesh,offset} of rig.modules[id].items){
    mesh.matrix.copy(offset)
    if(id==='P')mesh.matrix.premultiply(packMatrix)
    mesh.matrixWorldNeedsUpdate=true
  }
  if(!wheels)for(const mesh of ORG.base.children){
    if(mesh.geometry?.type==='CylinderGeometry'&&mesh.position.z<0)mesh.visible=false
  }
  const identity=new THREE.Matrix4()
  const A=J.arm
  function pose(q,{crank=clearanceCrank(q[3]||0),ext=0,grip=0}={}){
    const [yaw,shoulder,elbow,wrist=0]=q
    const mats=armFrames(THREE,J,identity,q)
    ORG.base.matrix.copy(mats.B_Fix);ORG.base.matrixWorldNeedsUpdate=true
    ORG.yaw.matrix.copy(mats.B_Rot);ORG.yaw.matrixWorldNeedsUpdate=true
    const r=A.SF+A.L1*sin(shoulder)+A.L2*cos(elbow)+A.STEM_F
    const z=A.SZ+A.L1*cos(shoulder)-A.L2*sin(elbow)+A.HEAD_BOT
    const x=r*cos(yaw),y=r*sin(yaw),rot=yaw+wrist
    PARTS.toolG.position.set(x,y,z)
    PARTS.toolG.rotation.z=rot
    head.set(ext,crank,grip)
    updateLinks(q)
    const C=J.r2.crank,phi=(crank-1)*PI/2
    const p=(d,h)=>[x+d*cos(rot),y+d*sin(rot),z+h]
    return {origin:[x,y,z],cup:p(-A.MAG.off,-A.tools.cup+.008+.007*grip),
      nozzle:p(0,-A.tools.cup-(A.tools.needle-A.tools.cup)*ext),
      crank:p(.004+C.L*cos(phi)-C.T*sin(phi),-C.H-C.L*sin(phi)-C.T*cos(phi))}
  }
  pose([0,...folded,0])
  let serial=0
  root.traverse(m=>{
    if(!m.isMesh)return
    if(!m.name)m.name='DexArm / '+m.material.name+' '+(++serial)
  })
  return {root,pose,arm:A,folded:[0,...folded,0],tool:PARTS.toolG}
}
