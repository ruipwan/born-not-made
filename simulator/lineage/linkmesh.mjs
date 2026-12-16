// The printed rails stay on their own pivots from extraction through service.
// Local xyz = (u,v,w) in metres. A is the origin and w is the pin axis.
import { folded, linkageNodes, rails, pins, profile as P } from './linkage.mjs?v=fold1'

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

export function createLinkMesh(THREE,material,J,edgeLines) {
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
