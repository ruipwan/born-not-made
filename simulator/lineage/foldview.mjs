import {fitChassis} from './chassis-view.mjs?v=pair2'
// One set of mesh instances per generation. A folded arm uses the same
// Double Wall pivot locations as the recorded head and tail poses.
import { createLinkMesh } from './linkmesh.mjs?v=fold1'
import { motorShafts, shoulderKey } from './arm-shapes.mjs?v=pair2'
import { steelPlate } from './hydro.mjs?v=pair2'
const {PI,sin,cos}=Math
// The supplied motor cases share axles with their encoders, reducers
// and mating faces. All parts follow their own drive during pickup.
function addShafts(T,rig,J,add,box) {
  for(const i of [1,2]) {
    const s=i===1?-1:1, drive=rig.drives[i], base=rig.ORG.base
    const steel=drive.children[1].material
    function shaft(g,x,y,z,r,length) {
      const geom=new T.CylinderGeometry(r,r,length,20).rotateZ(PI/2)
      add(g,geom,[x,y,z],steel)
    }
    for(const {p,half} of motorShafts(i))
      shaft(drive,s*.062+p[1],-.022,.148+p[2],half[0],2*half[1])
    shaft(base,s*.072,-.005,J.tank.zf+.017-J.base[2],.003,.016)
    // Close the original 1 mm gap between each battery post and shelf.
    box(base,s*.033,-.142,.0345,.006,.006,.001)
  }
}
export function fitFolded(T,rig,J,program,material,edgeLines) {
  const P=rig.PARTS,arm=rig.R3.arm,yoke=rig.ORG.yaw
  const links=createLinkMesh(T,material,J,edgeLines)
  arm.add(links.group)
  for(const id of ['M2','M3','M4']){
    for(const name of rig.modules[id].links)P['A_'+name].visible=false
    for(const item of rig.modules[id].items)item.mesh.visible=false
  }
  // The old enclosure surrounded the shafts. An open pair of seats leaves
  // the whole quarter-circle free before the two drives are inserted.
  P.A_B_Rot.visible=false
  for(const it of rig.modules.M1.items)if(it.link==='B_Rot')it.mesh.visible=false
  function add(parent,geometry,xyz,mat=material) {
    const m=new T.Mesh(geometry,mat)
    parent.add(m);m.position.set(...xyz);m.renderOrder=6.5
    edgeLines(m,38,.19,0xdfe3ea,material.clippingPlanes)
    return m
  }
  const box=(p,x,y,z,w,d,h)=>add(p,new T.BoxGeometry(w,d,h),[x,y,z])
  const disc=(p,x,y,z,r,h)=>add(p,new T.CylinderGeometry(r,r,h,32).rotateX(PI/2),[x,y,z])
  if(program.mate){
    addShafts(T,rig,J,add,box)
    fitChassis(T,rig,J,add,box,disc)
  }
  const carrier=program.mate?new T.Group():null
  if(carrier) {
    arm.add(carrier)
    carrier.name="Printed yoke"
    const resin=material.clone()
    resin.opacity=.31
    resin.onBeforeCompile=material.onBeforeCompile
    for(const {offset,size} of program.mate.yoke.boxes)
      add(carrier,new T.BoxGeometry(...size),offset,resin)
    disc(yoke,0,0,.0945,.053,.001)
    // Shift existing ballast into the supplied drive base.
    const {p:[x,y,z],size:[w,d,h]}=steelPlate
    box(rig.ORG.base,y,-x,z,d,w,h)
  }else disc(yoke,0,0,.095,.053,.002)
  for(const sign of [-1,1]) {
    box(rig.drives[sign<0?1:2],sign*.062,-.022,.1035,.038,.042,.005)
    if(carrier)continue
    box(yoke,sign*.066,-.022,.0965,.041,.046,.009)
    box(yoke,sign*.049,-.011,.096,.031,.042,.004)
  }
  // The passive bearing axis points along +Y in the reference arm frame.
  const height=carrier ? .031 : .030
  box(yoke,0,.013,.126-height/2,.017,.014,height)
  add(yoke,new T.CylinderGeometry(.008,.008,.016,24),[0,.013,.127])
  const pin=program.mate?shoulderKey(J):{radius:.0045,length:.009,centre:-.0033}
  const key=add(yoke,new T.CylinderGeometry(pin.radius,pin.radius,pin.length,16),[0,-pin.centre,.127])
  const bridge=new T.Group()
  arm.add(bridge)
  // Socket on the supplied wrist. Its anchor stays level as the wrist
  // rotates around the nozzle axis. The fourth axis turns only the tool.
  if(program.mate){
    // The bottom of the F eye is 12 mm above the head datum. The
    // stepped tab meets it from below when the wrist comes down.
    box(bridge,-.040,0,.0165,.048,.012,.009)
    box(bridge,-.0695,0,.008,.021,.012,.008)
  }else{
    box(bridge,-.040,0,.020,.048,.012,.009)
    box(bridge,-.067,0,.016,.017,.012,.009)
  }
  disc(bridge,0,0,.020,.017,.013)
  const m=new T.Matrix4()
  const installed=new T.Matrix4().set(
    0,0,1,0, 1,0,0,-J.arm.SF, 0,1,0,J.arm.SZ, 0,0,0,1)
  return function update(q,C=null) {
    const link=C?.link
    const attached=!link||C.toolOn
    if(!attached) {
      const {origin,heading}=program.seat
      P.toolG.position.set(...origin)
      P.toolG.rotation.z=heading
    }
    if(link)rig.HEAD1.h.set(0,C.toolCrank,C.toolGrip)
    bridge.position.copy(P.toolG.position)
    bridge.rotation.z=P.toolG.rotation.z-(attached?(C?.cw??rig.q?.[3]??0):0)
    links.group.visible=link?.ready??true
    links.pose(q[1],q[2])
    if(link) {
      // Horizontal print is along +X,+Y. Roll around local +X at A,
      // then the child's own base turns from a heading of pi radians.
      m.makeRotationZ(link.heading-PI).multiply(new T.Matrix4().makeRotationX(link.tilt))
      if(link.rotation)m.makeRotationFromQuaternion(new T.Quaternion(...link.rotation))
      m.setPosition(...link.a)
    }else m.multiplyMatrices(yoke.matrix,installed)
    links.group.matrix.copy(m)
    links.group.matrixWorldNeedsUpdate=true
    if(carrier) {
      carrier.visible=!link||C.yokeReady
      if(link){
        carrier.position.set(...C.physics.yoke.p)
        carrier.quaternion.fromArray(C.physics.yoke.q)
      }else{
        const anchor=new T.Matrix4().makeRotationZ(PI/2).setPosition(0,-.024,.098)
        m.multiplyMatrices(yoke.matrix,anchor).decompose(carrier.position,carrier.quaternion,carrier.scale)
      }
    }
    key.rotation.y=link?.tilt??PI/2
    for(const i of [1,2]){
      const drive=rig.drives[i],sign=i===1?-1:1
      // Move both reducers out 4 mm for clearance at the new pin caps.
      drive.quaternion.identity()
      drive.position.set(sign*.004,0,0)
      if(link){
        const p=C.fab.drives[i],a=C.nroot[2]+C.cq[0],x=p[0]-C.nroot[0],y=p[1]-C.nroot[1]
        drive.position.set(-sin(a)*x+cos(a)*y-sign*.062,-cos(a)*x-sin(a)*y+.022,p[2]-.153)
        if(C.physics&&!C.fixed[i===1?'left':'right']){
          // Rotate about the pickup face, even on a failed transfer.
          const p=C.physics[i===1?'left':'right'],axis=new T.Vector3(0,0,1)
          drive.quaternion.setFromAxisAngle(axis,-a-PI/2)
            .multiply(new T.Quaternion(...p.q)).multiply(new T.Quaternion().setFromAxisAngle(axis,PI/2))
          const pivot=new T.Vector3(sign*.062,-.022,.148)
          drive.position.add(pivot).sub(pivot.applyQuaternion(drive.quaternion))
        }
      }
    }
  }
}

// Look through the opening during deposition, follow the centre of the
// payload during transfer and look down the shoulder axis during turnover.
export function foldCamera(S) {
  const {k,copy:c,st:{f,s}}=S
  const [x,y,z]=c.link.a
  const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  const slide=u=>{const t=Math.min(Math.max(0,u),1);return t*t*(3-2*t)}
  const view=(t,d)=>({p:t.map((v,i)=>v+d[i]),t})
  const body=view([0,0,.14],[.23,-1.42,.57])
  if(k==='approach')return body
  if(k==='printLinkage'||k==='setLinkage'){
    const a=k==='setLinkage'?1:slide(f/.32)
    return {p:blend(body.p,[.562,-.078,.367],a),t:blend(body.t,[.178,0,.078],a)}
  }
  if(k==='liftLinkage'){
    const t=slide((f-.25)/.29)
    return view([x-.054,y+.089,z+.057],blend([.38,-.34,.37],[.413,-.561,.41],t))
  }
  if(k==='seatLinkage'){
    const u=slide(f/.6)
    return view([x-.048,y+.064,z+.015],blend([.37,-.55,.44],[.42,-.40,.44],u))
  }
  if(k==='raiseLinkage')return view([.372,.456,.205],[.498,-.273,.213])
  if(s.motor!==undefined){
    const p=c.fab.drives[s.motor]
    const target=blend([.32,.420,.156],p,.39)
    return view(target,[.447,s.motor===1 ? .312 : -.234,.461])
  }
  if(k==='unfold')return view([.29,.42,.174],[.120,-.499,.668])
  if(k==='takeTool'||k==='park'){
    const a=k==='takeTool'?slide(f/.48):1-slide((f-.60)/.4)
    return view(blend([.31,.42,.15],[.423,.251,.133],a),
      blend([.120,-.499,.668],[.865,.034,.25],a))
  }
  return view([-.08,.18,.125],[.24,-1.32,.79])
}
