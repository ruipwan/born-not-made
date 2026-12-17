// Detail the existing twin-port wrist in its own frame. The original actuator
// scale is read as displacement. Only the piston translates through its guide.
// The contact plane stays at the original solved position throughout.
const sets=new WeakMap()
const TAU=2*Math.PI

// Merge like finishes per rigid component. Nothing here changes pose by
// recomputing a transform derived from a previously drawn frame.
function batch(T,parts){
  const p=[],n=[],idx=[]
  for(const g of parts){
    const offset=p.length/3
    p.push(...g.attributes.position.array)
    n.push(...g.attributes.normal.array)
    if(g.index)for(const i of g.index.array)idx.push(offset+i)
    else for(let i=0;i<g.attributes.position.count;i++)idx.push(offset+i)
    g.dispose()
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geom.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geom.setIndex(idx)
  return geom
}

// The underside is an annular sealing land. The centre is open. A rounded
// convolution folds outwards under preload without pushing the skirt through
// the module. Coordinates are [radius, height above lid] in millimetres.
export function bellProfile(compress=0){
  const q=Math.max(0,Math.min(1,compress/.75))
  return [
    [6.59,0],[7.33,0],[7.43,.027],[7.49,.10],[7.50,.19],[7.46,.27],
    [7.34,.37],[7.25,.43],[6.80,.65-.06*q],[5.60,1.57-.15*q],
    [4.58,2.52-.26*q],[4.45,2.72-.25*q],[4.46,2.85-.25*q],[4.57,3.02-.25*q],
    [5.77+.33*q,3.78-.35*q],[5.99+.33*q,4.03-.35*q],[6.04+.33*q,4.26-.35*q],
    [5.99+.33*q,4.49-.35*q],[5.81+.33*q,4.72-.35*q],[4.06,5.81-.52*q],
    [3.91,6.01-.55*q],[3.88,6.19-.56*q],[3.91,6.36-.57*q],
    [4.37,6.94-.65*q],[4.42,7.19-.69*q],[4.42,7.42-.72*q],[4.34,7.55-.75*q],
    [3.97,7.66-.75*q],[3.97,9.94-.75*q],[3.91,10.14-.75*q],
    [3.75,10.21-.75*q],[1.74,10.21-.75*q],[1.53,10.08-.75*q],
    [1.53,6.86-.66*q],[1.74,6.69-.66*q],[3.14,6.27-.55*q],[3.16,5.92-.54*q],
    [3.34,5.53-.46*q],[5.02+.3*q,4.45-.35*q],[5.13+.3*q,4.27-.35*q],
    [5.04+.3*q,4.08-.35*q],[3.88,3.44-.25*q],[3.68,3.23-.25*q],
    [3.60,2.84-.25*q],[3.75,2.30-.24*q],[4.49,1.61-.14*q],
    [6.37,.11],[6.49,.025],[6.59,0]]
}

function prepare(T,J,clip){
  const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({
    color:T.ColorManagement.legacyMode?new T.Color(color).convertSRGBToLinear():new T.Color(color),
    metalness,roughness,clippingPlanes:clip,side:T.DoubleSide})
  const steel=finish(0xd6d4cf,.88,.24), nickel=finish(0x999996,.77,.35)
  const chrome=finish(0xe6e6e3,.91,.155), inset=finish(0x121314,.12,.50)
  const rubber=finish(0x202020,.01,.53),tube=finish(0x303236,.03,.34)
  const housing=finish(0x77787a,.62,.39)
  const r=(a,segments=36)=>new T.LatheGeometry(a.map(([x,z])=>new T.Vector2(x,z)),segments).rotateX(Math.PI/2)
  const ring=(x,y,z,rad,wire)=>new T.TorusGeometry(rad,wire,6,36).translate(x,y,z)
  const edge=(rad,z0,z1,b=.10,n=36,hole=0)=>r([[hole,z0],[rad-b,z0],[rad,z0+b],[rad,z1-b],[rad-b,z1],[hole,z1]],n)
  const x=-1000*J.arm.MAG.off
  const finishPart=(name,mat,...geos)=>({name,material:mat,geometry:batch(T,geos)})
  const fixed=[
    finishPart('Feedthroughs',nickel,
      edge(4.5,-16,0,.22,36,3.2),edge(3.13,-7.83,0,.17,36,1.3).translate(x,0,0),
      edge(2.34,-3.4,0,.18,24,.9).translate(-10.3,-5,0),
      edge(2.1,-5.4,-3.4,.10,24,1.05).translate(-10.3,-5,0)),
    finishPart('Vacuum guide',steel,
      edge(2.35,-23.84,-7.76,.18,36,1.69).translate(x,0,0),
      edge(2.66,-24.82,-23.29,.12,36,1.69).translate(x,0,0),
      edge(2.70,-2.14,0,.10,32,1.43).translate(x,0,0),
      edge(1.85,-4.65,-2.40,.1,24,1.05).rotateY(Math.PI/2).rotateZ(Math.PI).translate(x,0,-5.35)),
    finishPart('Vacuum line',tube,new T.TubeGeometry(new T.CatmullRomCurve3([
      [x+3.8,0,-5.35],[x+5.3,0,-5.35],[-18.5,-1.7,-6.55],[-15.55,-4.18,-8.2],
      [-12.45,-4.98,-8.35],[-10.72,-5,-7.35],[-10.3,-5,-5.15]].map(p=>new T.Vector3(...p))),32,1.02,12,false)),
    finishPart('Wipers',inset,ring(x,0,-24.72,1.99,.24),ring(x,0,-7.92,2.46,.17),
      ring(0,0,-1.15,4.51,.13),ring(0,0,-14.88,4.50,.14),
      ring(-10.3,-5,-4.87,2.055,.13),ring(x,0,-22.81,2.315,.075),ring(x,0,-22.50,2.315,.075))]
  const bodies=[],hexRecess=[]
  for(const [z,limit] of [[5.5,8.60],[33.2,17],[45.5,17]]){
    for(const side of [-1,1])for(const X of [-10.6,10.6]){
      bodies.push(edge(1.66,0,.22,.08,24,.75).rotateX(-side*Math.PI/2).translate(X,side*(limit-.22),z))
      hexRecess.push(edge(.84,0,.18,.025,6).rotateX(-side*Math.PI/2).translate(X,side*(limit-.22),z))
    }
  }
  fixed.push(finishPart('Panel hardware',chrome,...bodies),finishPart('Hex sockets',inset,...hexRecess))

  // Cup fitting, above the moving elastomer. A recessed brass thread is
  // visible only between the shoulder and the union nut.
  const helix=[]
  for(let i=0;i<=90;i++){
    const a=i/18*TAU
    helix.push(new T.Vector3(2.36*Math.cos(a),2.36*Math.sin(a),10.46+i/90*2.55))
  }
  const nut=edge(3.70,13.21,15.27,.14,6,1.67).toNonIndexed()
  nut.computeVertexNormals()
  const union=[
    finishPart('Compression ferrule',nickel,edge(4.15,7.71,10.30,.16,40,3.88),edge(3.98,10.26,10.57,.11,40,1.59),
      edge(2.33,10.51,13.25,.11,40,1.59)),
    finishPart('Thread and lock nut',steel,nut,
      new T.TubeGeometry(new T.CatmullRomCurve3(helix),96,.16,6),
      edge(3.3,13.02,13.29,.07,32,1.7),edge(2.43,15.26,15.72,.11,32,1.64)),
    finishPart('Ferrule seals',inset,ring(0,0,8.33,4.12,.09),ring(0,0,9.80,4.12,.09),ring(0,0,15.65,1.81,.12))]
  const sleeve=finishPart('Sliding vacuum stem',chrome,r([[1.65,0],[1.65,1]],32))
  // The outlet follows the same plunge group as the nozzle it replaces.
  const l=J.arm.tools.cup*1000
  const nozzle=[
    finishPart('Needle chuck',nickel,
      edge(3.5,-l+17,-28,.26,36,1.28),edge(2.64,-l+16.12,-l+17,.16,36,1.38)),
    finishPart('Feed needle',chrome,r([[.46,-l+16.95],[.46,-l+.024],[.51,-l],[.85,-l],
      [.90,-l+.052],[1.27,-l+12.23],[1.27,-l+14.16],[1.38,-l+14.44],[1.38,-l+17],[.46,-l+17]],40)),
    finishPart('Collet stop',inset,ring(0,0,-l+17.99,3.46,.105),ring(0,0,-29,3.46,.12))]
  const fold=[[4.5,0]]
  for(let i=0;i<6;i++){
    for(const [p,v] of [[.10,4.14],[.19,4.24],[.43,6.59],[.50,6.8],[.57,6.59],[.89,3.91],[.95,3.81]])
      fold.push([v,(i+p)/6])
  }
  fold.push([3.5,1])
  const boot=finishPart('Corrugated shroud',rubber,r(fold.map(([radius,t])=>[radius,-t]).reverse(),32))
  const bell=r(bellProfile(),64),pressed=r(bellProfile(.75),64)
  const shaped=new Map()
  function casing(name,geo){
    if(shaped.has(name))return shaped.get(name)
    let {width:w,height:d,depth:h}=geo.parameters
    if(!w||!d||!h)return geo
    if(name==='tool.head'||name==='tool.cap')d-=.00044
    const b=Math.min(w,d,h,.008)*.067
    const a=w/2-b,c=d/2-b
    const shape=new T.Shape()
    shape.moveTo(-a,-c);shape.lineTo(a,-c);shape.lineTo(a,c);shape.lineTo(-a,c);shape.closePath()
    const cut=new T.ExtrudeGeometry(shape,{depth:h-2*b,steps:1,bevelThickness:b,bevelSize:b,bevelSegments:3})
    cut.translate(0,0,-h/2+b)
    shaped.set(name,cut)
    return cut
  }
  return {fixed,union,sleeve,nozzle,boot,bell,pressed,rubber,nickel,steel,housing,casing}
}

export function fitWrist(T,rig,J){
  const g=rig.HEAD1.h.g
  const h=g.getObjectByName('tool.head')
  const sleeve=g.getObjectByName('tool.bellows')
  const cup=g.children.find(o=>o.isGroup&&o.children.some(m=>m.geometry?.parameters?.openEnded===true))
  const low=g.children.find(o=>o.isGroup&&o.children.some(m=>m.geometry?.parameters?.radiusBottom===.0009&&!m.name))
  if(!cup||!h||!low||!sleeve)throw Error('The paired wrist datum has changed')
  if(!sets.has(J))sets.set(J,prepare(T,J,h.material.clippingPlanes))
  const res=sets.get(J)
  // Retain the actuator's original sample ring for independent grip checks.
  const bell=cup.children.find(o=>o.geometry?.parameters?.openEnded)
  for(const part of cup.children)part.visible=part===bell
  bell.userData.metrology=true
  bell.material=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  bell.castShadow=bell.receiveShadow=false
  for(const part of low.children)part.visible=false
  for(const part of g.children)if(part.geometry?.parameters?.radiusTop===.0045)part.visible=false
  sleeve.visible=false
  g.traverse(o=>{
    if(o.isMesh&&o.name.startsWith('tool.')&&o!==sleeve){
      o.userData.electronics=true
      o.geometry=res.casing(o.name,o.geometry)
      o.material= /cap|head/.test(o.name)?res.housing:/pivot/.test(o.name)?res.rubber:res.steel
    }
  })
  function group(parent,name){
    const out=new T.Group()
    out.name=name
    out.scale.setScalar(.001)
    parent.add(out)
    return out
  }
  function put(parent,part){
    const m=new T.Mesh(part.geometry,part.material)
    m.name=part.name
    m.userData.electronics=true
    m.renderOrder=6.6
    parent.add(m)
    return m
  }
  const root=group(g,'Wrist machining'),tip=group(low,'Feed nozzle')
  for(const p of res.fixed)put(root,p)
  for(const p of res.nozzle)put(tip,p)
  const boot=put(root,res.boot)
  boot.position.z=-16
  const carriage=new T.Group()
  root.add(carriage)
  carriage.position.x=-J.arm.MAG.off*1000
  const body=new T.Group()
  carriage.add(body)
  for(const p of res.union)put(body,p)
  const piston=put(body,res.sleeve)
  piston.position.z=15.48
  const shell=put(carriage,{name:'Vacuum skirt',material:res.rubber,geometry:res.bell.clone()})
  shell.frustumCulled=false
  let previous=NaN
  const nominal=(J.arm.tools.cup-.008)*1000
  function pose(compressMm=0){
    const gap=Math.min(.75,Math.max(0,compressMm))
    carriage.position.z=-nominal*cup.scale.z
    body.position.z=-gap
    piston.scale.z=-23.6-carriage.position.z+gap-piston.position.z
    boot.scale.z=1000*sleeve.scale.z
    if(previous===gap)return
    previous=gap
    for(const key of ['position','normal']){
      const dst=shell.geometry.attributes[key],a=res.bell.attributes[key].array,b=res.pressed.attributes[key].array
      for(let i=0;i<a.length;i++)dst.array[i]=a[i]+(b[i]-a[i])*gap/.75
      dst.needsUpdate=true
    }
  }
  pose()
  return pose
}
