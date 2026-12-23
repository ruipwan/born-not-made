// The inspection model uses the same yaw frame and plate thicknesses as
// the arm. Keep-out volumes for the yoke are cut into the actual housing.
import {modules} from './bench-cycle.mjs'
const cache=new WeakMap()
export const bays=modules.map(m=>({x:1000*(m.seat[0]-.24),y:1000*(m.seat[1]-.036),floor:1000*(m.seat[2]-.0105-.005)}))
export const trayDrop=.079
export const deckHeight=.099
function kit(T){
  if(cache.has(T))return cache.get(T)
  const P=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const steel=P(0xb4b6b4,.30,.87),satin=P(0xc9c9c6,.42,.59)
  const black=P(0x191a1a,.46,.20),liner=P(0x333333,.46,.55),al=P(0x757575,.37,.78),rubber=P(0x0e0e0e,.72,.03)
  const skin=P(0xb6b7b6,.46,.21)
  const {PI}=Math
  const batches=new Map()
  function add(parent,g,m){
    if(!batches.has(parent))batches.set(parent,new Map())
    const b=batches.get(parent)
    if(!b.has(m))b.set(m,[])
    b.get(m).push(g)
  }
  function flush(parent){
    for(const [m,meshes] of batches.get(parent)){
      const g=new T.BufferGeometry()
      for(const att of ['position','normal','uv']){
        const count=meshes.reduce((s,g)=>s+g.attributes[att].array.length,0),values=new Float32Array(count)
        let i=0
        for(const f of meshes){values.set(f.attributes[att].array,i);i+=f.attributes[att].array.length}
        g.setAttribute(att,new T.BufferAttribute(values,att==='uv'?2:3))
      }
      const index=[]
      let off=0
      for(const f of meshes){
        const n=f.attributes.position.count
        if(f.index)for(const a of f.index.array)index.push(off+a)
        else for(let i=0;i<n;i++)index.push(off+i)
        off+=n
        f.dispose()
      }
      g.setIndex(index)
      const mesh=new T.Mesh(g,m)
      mesh.name='Machined '+parent.name
      mesh.userData.electronics=true
      parent.add(mesh)
    }
    batches.delete(parent)
  }
  const cylinder=(p,m,x,y,z,r,h,n=32)=>add(p,new T.CylinderGeometry(r,r,h,n).rotateX(PI/2).translate(x,y,z+h/2),m)
  const box=(p,m,x,y,z,w,d,h)=>add(p,new T.BoxGeometry(w,d,h).translate(x,y,z+h/2),m)
  const ring=(p,m,x,y,z,rad,r)=>add(p,new T.TorusGeometry(rad,r,8,108).translate(x,y,z),m)
  function fasten(p,x,y,z,r){
    cylinder(p,liner,x,y,z,r+.31,.08)
    cylinder(p,steel,x,y,z+.08,r,.13)
    cylinder(p,black,x,y,z+.21,.53*r,.02,6)
  }
  function contour(w,d,r,cut){
    const s=new T.Shape(),a=-w/2,b=w/2,l=-d/2-5,u=d/2-5
    s.moveTo(a+r,l);s.lineTo(b-r,l);s.quadraticCurveTo(b,l,b,l+r)
    s.lineTo(b,u-r);s.quadraticCurveTo(b,u,b-r,u)
    s.lineTo(a+r,u);s.quadraticCurveTo(a,u,a,u-r)
    if(cut)for(const {x,y} of [...bays].reverse()){
      const h=13,b=x+h
      s.lineTo(a,y+h+.75);s.quadraticCurveTo(a,y+h,a+.75,y+h)
      s.lineTo(b-1,y+h);s.quadraticCurveTo(b,y+h,b,y+h-1)
      s.lineTo(b,y-h+1);s.quadraticCurveTo(b,y-h,b-1,y-h)
      s.lineTo(a+.75,y-h);s.quadraticCurveTo(a,y-h,a,y-h-.75)
    }
    s.lineTo(a,l+r);s.quadraticCurveTo(a,l,a+r,l)
    return s
  }
  function plate(p,m,z,top,b,cut=false){
    const path=contour(134-b*2,152-b*2,4,cut)
    const hole=new T.Path()
    hole.absarc(0,0,25,0,2*PI,true)
    if(z>80)path.holes.push(hole)
    add(p,new T.ExtrudeGeometry(path,{curveSegments:12,depth:top-z-2*b,
      bevelThickness:b,bevelSize:b,bevelSegments:3,steps:1,bevelEnabled:b>0}).translate(0,0,z+b),m)
  }
  const body=new T.Group()
  body.name='controller housing'
  // Thin gasket between the lower casting and the relieved top cap.
  const bottom=bays[0].floor
  plate(body,skin,0,bottom-2.5,.92)
  plate(body,black,bottom-2.5,bottom-1.88,.12)
  plate(body,satin,bottom-1.88,bottom,.2)
  plate(body,liner,bottom,bottom+.49,.08,true)
  plate(body,satin,bottom+.49,94,.41,true)
  for(const {x,y} of bays){
    // Slightly larger than the naked PCB. Neither the tray nor the boss
    // protrudes into the joint sweep. The substrate contacts the floor.
    for(const side of [-1,1]){
      box(body,black,x,y+side*11.84,bottom,22,.64,.18)
      box(body,al,x-6.0,y+side*11.84,bottom+.18,7,.30,.12)
    }
    for(let i=0;i<6;i++)box(body,al,-42.88,y+(i-2.5)*1.25,bottom,1.7,.56,.14)
    for(const sign of [-1,1])box(body,rubber,-66.2,y+sign*11.93,bottom,.8,.6,2.3)
  }
  for(const x of [-61,61])for(const y of [-75,-34,32,68])fasten(body,x,y,94,1.67)
  for(const y of [-75,65])for(const x of [-26,26])fasten(body,x,y,94,1.67)
  for(const x of [-57,57])for(const y of [-18,18])fasten(body,x,y,94,1.23)
  for(let n=0;n<21;n++){
    box(body,liner,-67.05,(n-10)*3.3,62,.11,.52,n%5?4:8)
    box(body,satin,-67.08,(n-10)*3.3,62,.06,.18,n%5?4:8)
  }
  for(const r of [53.56,54.45])ring(body,al,0,0,94,r,.115)
  for(const y of [-72,66])for(let x=-13;x<=13;x+=2)box(body,liner,x,y,94,.36,1.14,.025)
  flush(body)
  const bearing=new T.Group()
  bearing.name='yaw bearing'
  cylinder(bearing,black,0,0,93.7,52.9,.4,96)
  cylinder(bearing,al,0,0,94.1,52.75,.85,96)
  for(const r of [36,36.65,48.3,50.7,51.2,52.45])ring(bearing,steel,0,0,94.91,r,.085)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    cylinder(bearing,black,44*Math.cos(a),44*Math.sin(a),94.95,1.24,.025,20)
    cylinder(bearing,steel,44*Math.cos(a),44*Math.sin(a),94.975,.92,.02,20)
  }
  flush(bearing)
  const foot=new T.Group()
  foot.name='magazine collar'
  cylinder(foot,rubber,0,0,0,12.55,1.4,48)
  cylinder(foot,al,0,0,1.4,12.3,2,48)
  cylinder(foot,steel,0,0,3.4,11.65,.8,48)
  flush(foot)
  const slides=[]
  for(let i=0;i<5;i++){
    const g=new T.Group()
    g.name='feed elevator'
    const r=10.6-i*1.49
    cylinder(g,i%2?steel:al,0,0,0,r,24,56)
    cylinder(g,rubber,0,0,22,r+.43,1,56)
    cylinder(g,steel,0,0,23,r+.44,1,56)
    if(i===4){
      cylinder(g,liner,0,0,24,6.8,1.21)
      box(g,al,0,0,25.21,19.5,19.5,1.09)
    }
    flush(g)
    slides.push(g)
  }
  const result={body,bearing,slides,foot}
  cache.set(T,result)
  return result
}
function child(parent,object){
  const g=object.clone()
  g.scale.setScalar(.001)
  parent.add(g)
  return g
}
export function mountHousing(T,rig){
  const {body,bearing}=kit(T)
  rig.modules.M1.items[4].mesh.visible=false
  const deck=rig.ORG.yaw.children.find(m=>m.geometry?.parameters?.radiusTop===.053)
  if(deck)deck.visible=false
  return [child(rig.ORG.base,body),child(rig.ORG.yaw,bearing)]
}
export function feedLift(T,parent,x,y,floor,top){
  const {slides,foot}=kit(T)
  const g=new T.Group()
  g.name='Telescoping magazine'
  parent.add(g)
  g.position.set(x,y,floor)
  child(g,foot)
  const poles=slides.map(s=>child(g,s))
  function pose(t){
    const rise=top-.0105-floor-.0305-trayDrop*t
    poles.forEach((mesh,i)=>mesh.position.z=.0042+rise*i/4)
  }
  pose(0)
  return {g,pose}
}
