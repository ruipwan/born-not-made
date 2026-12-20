import {makeFour} from './arm-four.mjs?v=cradle2'

// Compact, sealed neonatal envelope. The meridian and electronics are laid out in
// millimetres. All geometry is delivered to the simulation in metres.
export function makeChild(T,child,helpers){
  const {loft,add,material,black,soft,joint,edge,silver,board,weight}=helpers
  const {PI,sin,cos,sqrt}=Math,mm=.001
  const outer=material('Clear',0xe1e1de,.25,.20,.30,T.FrontSide)
  const inner=material('Gel',0x999b9b,.36,.12,.24,T.FrontSide)
  const film=material('Film',0xa3a5a5,.32,.4,.53,T.FrontSide)
  // A single convex curve ends tangentially at the flat rear land. The
  // underside has exactly the parent solver's 76 mm radius between -0.33 and +0.95 rad,
  // including the rearward contact at the final pivot over the sill.
  const angle=.95,rf=76-20/cos(angle),tip=76*sin(angle)+rf*(1-sin(angle))
  const join=Math.asin(76*sin(angle)/tip)
  const aft=.33,rear=(47-76*sin(aft))/(1-sin(aft)),zc=-(76-rear)*cos(aft)
  function ring(u){
    const a=PI*(u-.5),s=sin(a),k=cos(a),x=(a<0?47:tip)*s
    const t=a<0?20+16*k:-20+56*k
    const b=x< -76*sin(aft)?zc-sqrt(Math.max(0,rear*rear-(x+47-rear)**2)):
      a<join?-sqrt(76*76-x*x):-20-sqrt(Math.max(0,rf*rf-(x-tip+rf)**2))
    const w=a<0?25+28*k:53*k
    return [x,w,(t+b)*.5,(t-b)*.5]
  }
  function skin(u,a,r=1,k=1){
    const [x,w,z,h]=ring(u)
    return [x*r*mm,w*sin(a)*r*k*mm,((z+h*cos(a)*k+20)*r-20)*mm]
  }
  const N=96
  loft(child,'Child hull',(u,a)=>skin(u,a),128,N,outer,2.55,false,2*PI,true)
  loft(child,'Thrust land',(t,a)=>skin(0,a,1,1-t),1,N,film,2.47,true,2*PI,true)
  loft(child,'Core lining',(u,a)=>skin(u,a,.92),64,72,inner,2.33,false,2*PI,true)
  loft(child,'Core seal',(t,a)=>skin(0,a,.92,1-t),1,72,inner,2.32,true,2*PI,true)
  // Buried welded seam over the battery and flexible traces. Both follow the
  // undeformed skin; neither protrudes past the contact path.
  const strip=material('Metal',0xb5b6b6,.29,.72,.56,T.FrontSide)
  for(const u of [.26,.707])loft(child,'Weld',(t,a)=>skin(u+.004*t,a,.957),1,N,strip,2.39)
  // Compress the rigid payload to a few static batches. Preserve all triangle
  // and normal data, including the exact folded linkage.
  const tmp=new T.Group()
  function part(geo,mat,x,y,z,p=tmp){
    const o=new T.Mesh(geo,mat)
    o.position.set(x,y,z);p.add(o)
    return o
  }
  function box(x,y,z,w,d,h,mat){return part(new T.BoxGeometry(w,d,h),mat,x,y,z)}
  function cyl(x,y,z,r,h,axis,mat,N=24){
    const g=new T.CylinderGeometry(r,r,h,N)
    if(axis==='x')g.rotateZ(PI/2)
    if(axis==='z')g.rotateX(PI/2)
    return part(g,mat,x,y,z)
  }
  function plate(x,y,z,w,d,h,r,mat){
    const path=new T.Shape(),x0=-w*.5+r,y0=-d*.5+r
    path.absarc(-x0,-y0,r,0,PI*.5)
    path.absarc( x0,-y0,r,PI*.5,PI)
    path.absarc( x0, y0,r,PI,PI*1.5)
    path.absarc(-x0, y0,r,PI*1.5,2*PI)
    path.closePath()
    const t=Math.min(.28,h*.19)
    const g=new T.ExtrudeGeometry(path,{depth:h-2*t,bevelThickness:t,bevelSize:t,bevelSegments:2,curveSegments:4})
    g.translate(0,0,t-h*.5)
    return part(g,mat,x,y,z)
  }
  const satin=material('Satin',0xadadab,.33,.55)
  const conductor=material('Metal',0xd1d1ce,.28,.63)
  const resin=material('Clear',0xe0e2e1,.21,.14,.58,T.DoubleSide)
  // The external valve is attached by the parent. Its seat here is flush with
  // the inside face of the 47 mm land.
  cyl(-45.1,0,0,14.3,3.78,'x',joint,64)
  cyl(-42.5,0,0,12.1,1.5,'x',silver,64)
  cyl(-39.5,0,0,9,4.5,'x',black,48)
  cyl(-36.95,0,0,7.7,.6,'x',joint,48)
  for(let i=0;i<6;i++)cyl(-41.55,10.55*sin(PI*i/3),10.55*cos(PI*i/3),.68,.42,'x',black,12)
  function wire(points,r,m){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    part(new T.TubeGeometry(path,20,r,8,false),m,0,0,0)
  }
  for(const sign of [-1,1]){
    wire([[-38,sign*6,0],[-33,sign*10,-3],[-33,sign*17,-20],[-28,sign*21,-30],[-22,sign*23,-31]],1.15,resin)
  }
  // Sealed wafer battery, carrier, mounting washers and cell contacts.
  plate(1,0,-55.65,49,36,8.1,6,weight)
  plate(1,0,-52.7,49.3,36.3,.75,6.1,satin)
  plate(2,0,-50.2,67,52,2.8,10,joint)
  plate(2,0,-48.02,66.4,51.4,1.56,10,board)
  for(const sign of [-1,1])for(const x of [-23,27]){
    cyl(x,sign*20,-47,1.75,.52,'z',satin)
    cyl(x,sign*20,-46.65,.87,.24,'z',weight,6)
  }
  // Four bonded isolators support the battery. Their undersides are sampled
  // from the actual inner membrane so the rigid pack never floats above it.
  for(const x of [-12,12])for(const y of [-10,10]){
    const g=new T.CylinderGeometry(3.2,4.3,1,24,1)
    g.rotateX(PI*.5)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const xx=x+p.getX(i),yy=y+p.getY(i)
      const u=.5+Math.asin(xx/.92/(xx<0?47:tip))/PI
      const [,w,z,h]=ring(u)
      p.setZ(i,p.getZ(i)>0?-59.65:(z-h*sqrt(1-(yy/(w*.92))**2))*.92-1.6)
    }
    g.computeVertexNormals()
    part(g,soft,x,y,0)
  }
  // A matching pair of upright multilayer controller cards leave a clear
  // shoulder sweep. Fine conductors, leadframes and paired filter capacitors
  // remain actual geometry in the study, including in UE.
  for(const s of [-1,1]){
    const Y=s*23.5
    box(1,Y,-45.8,44,3.4,3,soft)
    plate(1,Y,-36.7,45,16,1.2,1.6,board).rotation.x=PI/2
    for(const x of [-16.5,-3.5,10]){
      const w=x===-3.5?9:6
      plate(x,Y+s*1.35,-36,w,w,1.42,.53,weight).rotation.x=PI/2
      box(x,Y+s*2.08,-36,w-1.3,.16,w-1.3,black)
      for(let i=-3;i<=3;i++)for(const k of [-1,1]){
        box(x+i*.7,Y+s*.86,-36+k*(w*.5+.43),.28,.5,1.15,conductor)
        box(x+i*.7,Y+s*.66,-36+k*(w*.5+1.66),.14,.12,1.69,satin)
      }
    }
    for(let i=0;i<4;i++){
      const z=-40.8+2.85*i
      box(18,Y+s*1.24,z,4.6,1.28,1.77,black)
      for(const x of [15.9,20.1])box(x,Y+s*1.28,z,.6,1.36,1.78,conductor)
    }
    for(const x of [-19,21]){
      cyl(x,Y+s*1,-30.35,.89,.8,'y',silver,16)
      cyl(x,Y+s*1,-42.7,.89,.8,'y',silver,16)
    }
    for(let i=0;i<24;i++)box(-11+.95*i,Y+s*1.8,-45.18,.44,.29,1.7,conductor)
    // Storage pair supported by a single turned foot at the nose.
    const y=s*11
    cyl(40,y,-32,7,2.4,'z',satin)
    cyl(40,y,-18.5,6.4,24.6,'z',resin,40)
    cyl(40,y,-19.5,5.2,22.4,'z',edge,32)
    cyl(40,y,-6.3,6.85,1.5,'z',silver,32)
    cyl(40,y,-5.1,5.3,1.3,'z',black,32)
    cyl(40,y,-4.3,2.2,.8,'z',satin)
    wire([[40,y,-4],[40,y,-1],[36,y,1],[32,y,1],[29,y,-4],[29,y,-31],[25,y,-35],[21,Y,-36]],.9,black)
    box(31,y,-34.2,18,4,2.8,satin)
    box(29,y,-41.4,4,4,11.8,black)
  }
  // This separate miniature is a design-study payload. Its 0.22 scale is
  // fixed through every frame. No part of the operating parent rig is reused
  // by reference, scaled or edited.
  const fold=new T.Group()
  const mechanism=makeFour(T,fold)
  mechanism.pose([0,21*PI/180,76*PI/180,0],{crank:0,grip:0,ext:0})
  fold.position.set(-12,0,-42.84)
  fold.scale.setScalar(220)
  tmp.add(fold)
  fold.traverse(o=>{
    if(o.isMesh)o.material=({Clear:resin,Metal:silver,Board:board,Black:black})[o.material.name]||o.material
  })
  tmp.updateMatrixWorld(true)
  const batches=new Map()
  tmp.traverseVisible(o=>{
    if(!o.isMesh)return
    const mat=o.material
    if(!batches.has(mat))batches.set(mat,{p:[],n:[],ix:[]})
    const {p,n,ix}=batches.get(mat),offset=p.length/3,g=o.geometry
    const {position,normal}=g.attributes
    const v=new T.Vector3(),normalMatrix=new T.Matrix3().getNormalMatrix(o.matrixWorld)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
      p.push(v.x*mm,v.y*mm,v.z*mm)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix)
      n.push(v.x,v.y,v.z)
    }
    const indices=g.index?.array
    for(let i=0;i<(indices?.length??position.count);i++)ix.push(offset+(indices?indices[i]:i))
  })
  let id=0
  for(const [mat,{p,n,ix}] of batches){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix)
    add(child,'Neonatal module '+(++id),g,mat,mat.transparent?2.2:0)
  }
}
