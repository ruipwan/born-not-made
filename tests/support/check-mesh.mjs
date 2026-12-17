import T from '../../assets/vendor/three-r147/three.min.js'
import {slot,dockCentre} from '../../simulator/lineage/drive-slot.mjs'
const V=a=>new T.Vector3().fromArray(a)

// Broad-phase bounding tree, followed by a triangle vs oriented box
// intersection in each component's own frame. The 2 µm inset excludes
// tangency of the rear plate against its stop and quantisation of the yaw.
export function checkMesh(shapes) {
  const all=[]
  for(const {v,t} of shapes) {
    const p=Array.from({length:v.length/3},(_,i)=>new T.Vector3().fromArray(v,i*3))
    for(let i=0;i<t.length;i+=3)all.push(new T.Triangle(p[t[i]],p[t[i+1]],p[t[i+2]]))
  }
  function tree(list) {
    const box = new T.Box3()
    for(const t of list)box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c)
    if(list.length<20)return {box,list}
    const size=box.getSize(new T.Vector3())
    const k=size.x>=size.y&&size.x>=size.z?'x':size.y>size.z?'y':'z'
    list.sort((a,b)=>a.a[k]-b.a[k])
    const n=list.length>>1
    return {box,l:tree(list.slice(0,n)),r:tree(list.slice(n))}
  }
  const top=tree(all),tri=new T.Triangle()
  return (body,z=0)=>{
    const q=new T.Quaternion().fromArray(body.r),p=V(body.p)
    p.z-=z
    const obb=new T.Box3().setFromCenterAndSize(new T.Vector3(),V(body.half).multiplyScalar(2)).expandByScalar(-2e-6)
    const bounds=obb.clone().applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)).translate(p)
    q.invert()
    function hit(node) {
      if(!node.box.intersectsBox(bounds))return false
      if(!node.list)return hit(node.l)||hit(node.r)
      for(const t of node.list){
        tri.a.copy(t.a).sub(p).applyQuaternion(q)
        tri.b.copy(t.b).sub(p).applyQuaternion(q)
        tri.c.copy(t.c).sub(p).applyQuaternion(q)
        if(obb.intersectsTriangle(tri))return true
      }
      return false
    }
    return hit(top)
  }
}

// Include the visible cuff tubes and the nine raised magnet faces.
// Their 2–9.5 mm projections can foul a joint that clears the skin.
export function rimSurfaces(J,head=false){
  const {dock,rim,cut}=J.hull
  function tube(path,radius,atDock=false){
    const points=[]
    for(let k=0;k<path.length;k+=3){
      const y=path[k+1],z=path[k+2]
      const x=atDock?(head?dockCentre(J.read.dock_x,y,z):J.read.dock_x-.002):path[k]
      if(head||Math.abs(y)>=slot.half+.002||z>=slot.height+.002)
        points.push(new T.Vector3(x,y,z))
    }
    return new T.TubeGeometry(new T.CatmullRomCurve3(points,head),2*points.length,radius,8,head)
  }
  const surfaces=[!head&&J.hull.tailRim?tube(J.hull.tailRim,.00085):tube(dock,.002,true)]
  if(head){
    surfaces.push(tube(rim,.0015))
    if(cut)surfaces.push(tube(cut,.0012))
  }
  for(const {c:[x,y,z],angle=0} of J.magnets){
    const face=new T.CylinderGeometry(.0095,.0095,head ? .002 : .0032,20)
    surfaces.push(face.rotateZ(Math.PI/2).translate(head ? .003 : -.0036,0,0).rotateY(angle).translate(x,y,z))
  }
  return surfaces.map(g=>({v:g.attributes.position.array,t:g.index.array}))
}
