// Z-up tank coordinates. Feed only the deposited prefix to the GPU.
// The small moving segment shares its endpoint with the IK target.
import { flow } from './slices.mjs?v=well1'
export function drawPaths(THREE,group,jobs,clippingPlanes) {
  const geometry=new THREE.CylinderGeometry(1,1,1,8).rotateX(Math.PI/2)
  const clear=new THREE.MeshStandardMaterial({color:0xeef2f4,roughness:.24,transparent:true,
    opacity:.42,depthWrite:true,clippingPlanes})
  const active=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xffffff,
    roughness:.15,metalness:.13,clippingPlanes}))
  active.matrixAutoUpdate=false
  active.frustumCulled=false
  active.renderOrder=6.7
  group.add(active)
  const matrix=new THREE.Matrix4()
  function bead(x,y,z,X,Y,Z){
    const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy)||1
    const w=flow.width*.5/d
    return matrix.set(-dy*w,0,dx,(x+X)*.5,dx*w,0,dy,(y+Y)*.5,0,flow.height*.5,0,(z+Z)*.5,0,0,0,1)
  }
  for(const job of Object.values(jobs)) {
    const a=job.beads, path=new THREE.InstancedMesh(geometry,clear,a.length/6)
    for(let i=0;i<a.length;i+=6) path.setMatrixAt(i/6,bead(a[i],a[i+1],a[i+2],a[i+3],a[i+4],a[i+5]))
    path.frustumCulled=false;path.renderOrder=6.5
    job.path=path;group.add(path)
  }
  return fab=>{
    for(const [id,job] of Object.entries(jobs)){
      const i=fab?.counts[id]||0
      const path=job.path
      path.visible=i>0&&!fab?.done.includes(job.module)
      if(!path.visible)continue
      path.count=i===job.moves.length?job.beads.length/6:job.moves[i].bead/6
      const dest=fab.landed.includes(id)?[...job.target,job.yaw]:fab.piece===id?fab.carried:null
      path.rotation.z=dest?.[3]||0
      path.position.set(0,0,0)
      if(dest) {
        const [x,y,z]=job.origin,c=Math.cos(dest[3]),s=Math.sin(dest[3])
        path.position.set(dest[0]-x*c+y*s,dest[1]-x*s-y*c,dest[2]-z)
      }
    }
    const cursor=fab?.head
    active.visible=!!(cursor?.move.wet && cursor.t>.000001)
    if(active.visible){
      // The path lies at layer centre. The actual outlet may ride half
      // a bead higher, so use the in-plane endpoint for the live strand.
      const [x,y]=cursor.tip
      active.matrix.copy(bead(...cursor.move.a,x,y,cursor.move.b[2]))
      active.matrixWorldNeedsUpdate=true
    }
  }
}
