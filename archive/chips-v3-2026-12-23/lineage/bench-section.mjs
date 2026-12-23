// Front cap for the section cut through the first contact row. Local Z=0
// is the unloaded carrier datum, lengths in mm. The visible plungers,
// gasket, ledge and their strokes are the same meshes as the exterior.
// Inner insulation, vias and barrel liners are illustrative.
export function contactSection(T,scene){
  const root=new T.Group()
  scene.add(root)
  root.scale.setScalar(.001)
  root.visible=false
  const moving=new T.Group()
  root.add(moving)
  const gray=(color,m=.12,r=.45)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r})
  const wall=gray(0x555555),cap=gray(0x242424),caseM=gray(0x8c8c8c,.38),gasket=gray(0x171717),brass=gray(0xc6c6c6,.74,.31),ink=gray(0x111111)
  const board=gray(0x424242)
  function cut(p,x,z,w,h,m,y=.01,d=.036){
    const n=new T.Mesh(new T.BoxGeometry(w,d,h),m)
    n.position.set(x,y+d*.5,z+h*.5)
    n.receiveShadow=true
    p.add(n)
    return n
  }
  cut(root,0,-8,30,6.5,wall)
  cut(root,0,-1.50,20.2,.48,caseM)
  cut(root,0,-1.02,11,.952,board)
  cut(moving,0,0,19.3,1.02,cap)
  cut(moving,0,1.02,19.3,4.9,wall)
  cut(moving,0,5.92,17.25,.74,board)
  for(const x of [-3.75,0,3.75]){
    cut(moving,x,.012,.24,5.91,caseM,.001,.008)
    cut(moving,x,.005,1.45,.09,brass,.001,.008)
    cut(moving,x,5.89,.74,.09,brass,.001,.01)
    cut(root,x,-.94,.91,.93,ink,.001,.009)
    cut(root,x,-1.37,.49,.44,cap,.001,.009)
    cut(root,x,-1.68,.19,.72,brass,.001,.009)
  }
  const seals=[]
  for(const sign of [-1,1]){
    cut(root,sign*8.04,-1.04,3.43,.92,caseM)
    cut(root,sign*5.94,-1.07,.8,.17,ink)
    seals.push(cut(root,sign*5.94,-.90,.74,1,gasket))
  }
  return (point,compression=0,height=0)=>{
    root.visible=!!point
    if(!point)return
    root.position.set(...point)
    moving.position.z=height
    seals.forEach(q=>{q.scale.z=1.20-compression;q.position.z=-.9+q.scale.z*.5})
  }
}
