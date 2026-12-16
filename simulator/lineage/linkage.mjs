// Double Wall linkage laid on its side. All lengths in metres, angles in
// radians. A is the shoulder. [u,v,w] correspond to arm-local [Y,Z,X].
// The central bridges carry the pins. The four beams rotate around them.
import { flow } from './slices.mjs?v=fold1'

const { cos, sin, PI, hypot, min, max, sqrt, atan2 } = Math
export const folded = [7*PI/180,83*PI/180]
export const rails = [
  {span:'AC',z:-.0156},{span:'BD',z:-.0156},
  {span:'CF',z: .0156},{span:'EG',z: .0156}
]
export const bridges = ['AB','CD','CE','DE','FG']
export const pins = [
  ...[...'ABCD'].map(id=>({id,sign:-1})),
  ...[...'CEFG'].map(id=>({id,sign:1}))
]
export const profile = Object.freeze({
  radius:.010,bore:.007,shaft:.005,cap:.008,width:.020,
  height:.0144,wall:.0024,web:.0033,bridge:.0096,capHeight:.0036
})
const add = ([x,y],[u,v]) => [x+u,y+v]
const diff = (p,q) => [p[1]-q[1],p[2]-q[2]]
export function linkageNodes(J,q1,q2) {
  const {O1,O2,E:elbow,L1,L2} = J.arm
  const a=diff(O1,elbow), b=diff(O2,elbow)
  const C=[-L1*sin(q1),L1*cos(q1)], F=add(C,[-L2*cos(q2),-L2*sin(q2)])
  return {A:[0,0],B:a,C,D:add(C,a),E:add(C,b),F,G:add(F,b)}
}
export function linkageLayout(J) {
  const nodes = linkageNodes(J,...folded)
  const extent = i => Object.values(nodes).map(p=>p[i])
  const c = [0,1].map(i=>(min(...extent(i))+max(...extent(i)))/2)
  const size = [0,1].map(i=>max(...extent(i))-min(...extent(i))+profile.width)
  size.push(.0576)
  // Flat land on the CF flange, away from either raised cap.
  const pickup=nodes.C.map((v,i)=>v+(nodes.F[i]-v)*.0584/J.arm.L2)
  pickup.push(.0228)
  return {nodes,c,pickup,origin:[.178-c[0],-c[1],.048],size}
}

const half=flow.width/2, rim=profile.radius-half
const range=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1))
const arc=(p,r,a,b,n)=>range(a,b,n+1).map(t=>add(p,[r*cos(t),r*sin(t)]))
const closed=row=>[...row,row[0]]
const circle=(p,r,n=24)=>arc(p,r,0,2*PI,n)
const heading=(a,b)=>atan2(b[1]-a[1],b[0]-a[0])
const length=(a,b)=>hypot(b[0]-a[0],b[1]-a[1])
function capsule(a,b,r) {
  const t=heading(a,b)-PI/2
  return closed([...arc(b,r,t,t+PI,12),...arc(a,r,t+PI,t+2*PI,12)])
}

// One elbow triangle. At C,D,E printing each span separately would
// deposit two end rings at the same height. Offset the entire triangle,
// preserving the small central opening as the three inside edges meet.
function elbowPlate({C,D,E}) {
  const vertices=[C,D,E]
  const sides=[length(D,E),length(E,C),length(C,D)]
  const perimeter=sides[0]+sides[1]+sides[2]
  const centre=[0,1].map(j=>vertices.reduce((s,p,i)=>s+p[j]*sides[i],0)/perimeter)
  const radius=((D[0]-C[0])*(E[1]-C[1])-(D[1]-C[1])*(E[0]-C[0]))/perimeter
  return range(-rim,rim,13).map(r=>{
    if(r<=0) return closed(vertices.map(p=>p.map((v,j)=>v+(v-centre[j])*r/radius)))
    return closed(vertices.flatMap((p,i)=>{
      const a=heading(vertices[(i+2)%3],p)-PI/2
      let b=heading(p,vertices[(i+1)%3])-PI/2
      if(b<a)b+=2*PI
      return arc(p,r,a,b,Math.ceil((b-a)*12/PI))
    }))
  })
}

function beam(a,b,flange) {
  // The *chord*, not just its end points, must clear the bore. At
  // either face the flange also supplies the outer half of each eye.
  const bore=(profile.bore+half)/cos(PI/32)
  const rows=[circle(a,bore,32),circle(b,bore,32)]
  const t=heading(a,b), L=length(a,b)
  const pt=(x,y)=>[a[0]+x*cos(t)-y*sin(t),a[1]+x*sin(t)+y*cos(t)]
  function strip(y,r) {
    const x=sqrt(r*r-y*y)
    rows.push([pt(x,y),pt(L-x,y)])
  }
  if(flange) {
    rows.push(capsule(a,b,rim))
    for(const y of range(-rim*5/6,rim*5/6,11)) strip(y,bore+.0014)
  }else{
    rows.push(circle(a,rim),circle(b,rim))
    // Two strings at 1.5 mm pitch instead of overlapping 1.8 mm
    // passes to force the web into the early 2.4 mm trial section.
    for(const sign of [-1,1]) strip(sign*(profile.web/2-half),rim+.0014)
  }
  return rows
}

// 48 level slices, relative to A. A chain is one open-valve polyline.
// Adjacent chains have no connecting bead. Leave two full layers of gel
// under a cap and three between a beam and the central plate.
export function linkageLayers(J) {
  const n=linkageNodes(J,...folded)
  return Array.from({length:48},(_,k)=>{
    const z=(k-23.5)*flow.height, rows=[]
    if(k>=20 && k<28) {
      rows.push(...elbowPlate(n))
      for(const [a,b] of ['AB','FG'])
        for(const r of range(.0008,rim,6)) rows.push(capsule(n[a],n[b],r))
    }else{
      const depth=k<20?k:47-k, bottom=k<20
      const cap=depth<3
      const radii=cap?range(.0008,profile.cap-half,5):range(.0008,profile.shaft-half,3)
      for(const {id,sign} of pins)
        if((sign<0)===bottom) for(const r of radii) rows.push(circle(n[id],r))
      if(depth>=5 && depth<17) for(const {span:[a,b],z:level} of rails)
        if((level<0)===bottom) rows.push(...beam(n[a],n[b],depth<7||depth>=15))
    }
    return {z,chains:rows.map(path=>path.map(([u,v])=>[u,v,z]))}
  })
}
