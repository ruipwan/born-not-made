// The wrist frame is at the stem axis on the underside of the wrist.
// Keep the original sweep of the 15 mm needle. Offset only the push bar
// to the side of the bellows, then return to the centreline at its end.
// Dimensions in metres. The two bearing faces belong to the 17 mm hub
// drawn by fitFolded. Its circular footprint is invariant under wrist yaw.
const I=[0,0,0,1]
const axis=.004, hub=.017, side=.01875, half=.0012
const edge=side-half, root=.01025, pivotEdge=root-half, kick=.039
const box=(id,p,x,y,z)=>({id:'tool.'+id,p,half:[x/2,y/2,z/2],r:I})

// During a carry the folded bar would sweep through the fixed bridge
// around 75° of wrist yaw. Open it before that sector and fold it again
// beyond the socket. This periodic cam profile is C1 at all three joins.
// It drives the existing hinge. It does not rotate or lift the suction pad.
export function clearanceCrank(wrist) {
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
    box('head',[0,0,.0055],HEAD.f,.0172,.011),
    box('collar',[0,0,.01225],.018,.018,.0025),
    box('disc',[0,0,.020],2*hub,2*hub,.013),
    box('cap',[0,0,(.0265+HEAD.h)/2],HEAD.f,2*hub,HEAD.h-.0265),
    box('cupAnchor',[(front+back)/2,0,.0015],front-back,.005,.003),
    box('cheek',[axis,.0079,-(H+.0028)/2],.0056,.0014,H+.0028),
    box('pivot',[axis,(pivotEdge+.0086)/2,-H],.0056,pivotEdge-.0086,.0056)
  ]
  const arm=[
    box('heel',[kick/2,root,0],kick,2*half,.0056),
    box('step',[kick-half,(edge+root+half)/2,0],2*half,edge-root-half,.0056),
    box('crank',[(L+half+kick-2*half)/2,side,0],L+3*half-kick,2*half,.0056),
    box('return',[L,(edge-half)/2,half],2*half,edge+half,2*half),
    box('crankTip',[L,0,-T/2],2*half,2*half,T)
  ]
  return {casing,arm,H}
}

export function wristShapes(J,crank=0) {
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

export function buildWrist(T,g,J,{cl,soft,steel,edgeLines,clip}) {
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
export function buildBellows(T,g,soft) {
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
