import {headBay} from './head-bay.mjs?v=port7'
import {lineTail} from './dock-finish.mjs?v=port7'
import {station,parallelState} from './bay-layout.mjs?v=port7'

// Attach the single-tail head printers to the same tank, clock and coordinate
// frame as the original two-tail linkage solver. Each tool has its own drive.
export function makeWorkshops(T,R3,J,TC,PARTS,line){
  const pitch=line.stride
  function supply(mesh,alpha){
    const m=mesh.material
    const a=new T.MeshPhysicalMaterial({color:m.color??0xf2f2f2,roughness:m.roughness||.37,
      transparent:true,opacity:alpha??m.opacity,depthWrite:false,
      side:m.side,metalness:.06,clearcoat:.29,clearcoatRoughness:.27,
      map:m.map||null,bumpMap:m.bumpMap||null,bumpScale:m.bumpScale||0,
      clippingPlanes:m.clippingPlanes})
    mesh.material=a
  }
  function shell(){
    const h=TC.common.body.clone()
    h.children.forEach((m,i)=>supply(m,[.305,.105,.069,.085][i]))
    return h
  }
  const origin=new T.Group(),base=shell()
  origin.add(base)
  const film=new T.Mesh(PARTS.tail.geometry,new T.MeshPhysicalMaterial({
    color:0xf3f3f3,roughness:.34,clearcoat:.42,clearcoatRoughness:.25,
    transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}))
  film.renderOrder=8.7
  origin.add(film)
  lineTail(T,film)
  // Separate task lights leave the two sources visible at the same time.
  // A third, narrow strip follows only the released blank.
  const lamp=new T.PointLight(0xfafafa,2.35,1.68,2)
  lamp.position.set(station.x+.34,station.y-.31,.998)
  const back=new T.PointLight(0xffffff,1.48,1.24,2)
  back.position.set(station.x+.20,station.y+.39,.72)
  const delivery=new T.PointLight(0xffffff,0,1.4,2)
  R3.local.add(lamp,back,delivery)
  const cell=new T.Group()
  const hardware=headBay(T,J,cell)
  // The printer's blank changes shape. An idle cell keeps only its fixed
  // equipment. Use shared geometry for the other three bays.
  hardware.pose(0)
  const idle=new T.Group()
  for(const m of [hardware.gel,hardware.arm,hardware.feed])idle.add(m.clone())
  const cells=line.rounds.map((_,i)=>{
    const g=new T.Group()
    g.name='Head printer '+(i+1)
    g.position.set(i*pitch+station.x,station.y,0)
    g.add(i?origin.clone():origin)
    const rest=idle.clone()
    g.add(rest)
    R3.scene.add(g)
    return {g,rest}
  })
  const top=TC.offspring.body.children.filter(m=>!m.userData.keel)
  for(const bay of TC.future)for(const m of bay.children)if(!m.userData.keel)m.visible=false
  // The two lower seams of the new membrane alternate their grip on glass.
  // The underwater keel, the support plate and all loose drives stay put.
  const upper=shell()
  upper.name='Printed head in transit'
  for(const m of upper.children)if(m.userData.keel)m.visible=false
  R3.local.add(upper)
  let current=-1,previous=-1,phase={}
  function pose(S){
    const {s:{g},f}=S.st
    if(g!==current){
      for(const [i,x] of cells.entries())x.rest.visible=i!==g
      cells[g].g.add(cell)
      current=g
    }
    const d=S.copy.headJob??parallelState(S.k,f,pitch)
    if(d.t!==previous){phase=hardware.pose(d.t);previous=d.t}
    S.workshops={...d,tip:phase.tip,inflate:phase.inflate,feed:phase.feed}
    const inspection=d.print||d.carry
    lamp.intensity=inspection?2.10:.32;back.intensity=inspection?1.20:.21
    delivery.intensity=d.ready?0:Math.min(1,phase.dx/.93)*1.76*Math.min(1,(pitch-d.x)*3.6)
    delivery.position.set(d.x+.35,d.y-.285,.84)
    hardware.membrane.visible=d.t<1
    upper.visible=d.t>=1&&!d.ready
    upper.position.set(d.x,d.y,0)
    upper.scale.set(d.sx,d.sy,1)
    for(const m of top)m.visible=d.ready
  }
  return {pose,cells,hardware,upper}
}
