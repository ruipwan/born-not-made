import {RAD,PI,TAU,ramp,arm,dock,STATION,AXIS,forms} from './model.mjs'
import {nest,parts,stow,assembly,blend,transfer,grip,posture} from './arm.mjs'
import {V,group,mesh,box,cyl,torus,metal,basic,rod,batch,hose,glow} from './stage.mjs'
const T=THREE
const white=metal(0xc3c1b5,0xf7f3e7,59),chrome=metal(0x979da0,0xf8f8fa,94)
const black=metal(0x1d2024,0x85898a,33), rubber=metal(0x0b0e10,0x1d2021,15)
const alloy=metal(0x575b5d,0xe0ddd2,70),copper=metal(0x896943,0xffe6b2,49)
const translucent=metal(0x899796,0xf5fffc,78,{transparent:true,opacity:.56,depthWrite:false})
const emitter=basic(0xfff6de)
const Z=V(0,0,1),Y=V(0,1,0)
const rot=(axis,t)=>new T.Quaternion().setFromAxisAngle(axis,t)
function shaft(p,r,d,m){
  cyl(p,m,0,0,0,r,d,'z')
  for(const side of [-1,1]){
    const z=side*d/2
    cyl(p,black,0,0,z,r*.83,3,'z')
    torus(p,chrome,0,0,z+side*1.6,r*.79,1.2,'z',24)
    cyl(p,alloy,0,0,z+side*2.2,r*.53,3,'z')
    cyl(p,chrome,0,0,z+side*4,r*.23,2.8,'z',8)
    for(let i=0;i<6;i++){
      const a=i*PI/3;cyl(p,rubber,r*.65*Math.cos(a),r*.65*Math.sin(a),z+side*2,1.3,1.6,'z',6)
    }
  }
}
function link(p,l,m,span){
  // Radiused side plates with true open pockets and bearing seats.
  const s=new T.Shape()
  s.moveTo(0,15);s.lineTo(l,13);s.absarc(l,0,13,PI/2,-PI/2,true)
  s.lineTo(0,-15);s.absarc(0,0,15,-PI/2,PI/2,true)
  const slot=new T.Path();slot.moveTo(28,-6);slot.lineTo(l-25,-5)
  slot.absarc(l-25,0,5,-PI/2,PI/2,false);slot.lineTo(28,6);slot.absarc(28,0,6,PI/2,PI*1.5,false)
  s.holes.push(slot)
  for(const x of [0,l]){
    const hole=new T.Path();hole.absarc(x,0,8,0,TAU,false);s.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(s,{depth:5.2,bevelSegments:2,steps:1,bevelThickness:1,bevelSize:1,curveSegments:9})
  // The second cheek and pin close only after the motor is seated.
  mesh(p,geo,m,0,0,-span-2.6)
  if(l===arm.l1?span>0:span<0)for(const x of [0,l])cyl(p,m,x,0,0,5,Math.abs(span)*2+6,'z')
}
function chassis(p,m){
  cyl(p,m,0,2,0,59,9)
  cyl(p,m,0,9,0,52,9);torus(p,m,0,13,0,46,2)
  for(const s of [-1,1])box(p,m,-10,16,39*s,78,12,13)
}
function drive(p){
  cyl(p,black,0,0,0,29,23);torus(p,chrome,0,10,0,27,2)
  cyl(p,alloy,0,15,0,24,8)
  for(let i=0;i<24;i++){
    const a=i*TAU/24
    box(p,chrome,29*Math.cos(a),0,29*Math.sin(a),2,13,1.5).rotation.y=-a
  }
  for(const s of [-1,1])box(p,black,0,23,s*21,30,18,6)
}
export function nozzle(p){
  // A single carriage. Material exits at the axis, air through a separate
  // recessed side port. Only the clean lumen goes to the pneumatic valve.
  const tip=group(p)
  cyl(tip,black,0,79,0,13,21)
  for(const s of [-1,1]){
    cyl(tip,s>0?white:alloy,s*6,60,0,5,25)
    cyl(tip,chrome,s*6,73,0,5.5,4)
    cyl(tip,black,s*6,94,0,3.5,12)
  }
  cyl(tip,alloy,0,47,0,10,9);torus(tip,chrome,0,44,0,8,1.5)
  cyl(tip,translucent,0,34,0,5.6,20)
  for(let i=0;i<8;i++)box(tip,chrome,0,25+i*2.3,0,7.5,1.6,1.2).rotation.y=i*1.38
  cyl(tip,copper,0,23,0,5.7,5)
  cyl(tip,chrome,0,15,0,2.1,13)
  cyl(tip,chrome,0,4.6,0,.98,9.2)
  cyl(tip,chrome,10,38,0,2.15,53)
  cyl(tip,rubber,10,14,0,3.3,7)
  cyl(tip,white,10,63,0,3.5,8)
  cyl(tip,emitter,0,42.5,0,8.8,1)
  // The same capture lug on every nozzle mates to the parent wrist.
  // Local +X points back towards the parent while this arm is folded.
  const lug=group(p)
  rod(lug,chrome,V(0,59,0),V(35.25,21,0),3)
  cyl(lug,black,35.25,24,0,8,6)
  cyl(lug,chrome,35.25,27,0,8,.9)
  batch(lug);tip.lug=lug
  batch(tip)
  return tip
}
const along=(l,a)=>V(l*Math.cos(a),l*Math.sin(a),0)
function stores(p,count){
  // Sealed onboard inventory. One band per unused drive set.
  box(p,black,0,0,0,57,33,26)
  for(let i=0;i<count;i++){
    const x=-21+42*(i+.5)/count
    cyl(p,white,x,0,0,13,34,'y',18)
    cyl(p,chrome,x,16,0,13.5,2)
    cyl(p,black,x,19,0,9,3)
    cyl(p,alloy,x,20,0,5,2)
  }
  for(const sign of [-1,1])box(p,alloy,0,-3,sign*13,58,5,1.5)
}
export function machine(scene,id){
  const fixed=group(scene),shapes=parts.map(()=>group(fixed))
  const printIds=[0,3,5,6,8]
  const planes=printIds.map(()=>new T.Plane(V(0,-1,0),5000))
  const prints=planes.map(plane=>{
    const m=white.clone();m.clippingPlanes=[plane];m.side=T.DoubleSide;return m
  })
  chassis(shapes[0],prints[0]);drive(shapes[1]);shaft(shapes[2],22,36,alloy)
  for(const i of printIds.slice(1))link(shapes[i],i<6?arm.l1:arm.l2,prints[printIds.indexOf(i)],parts[i].span)
  shaft(shapes[4],19,24,black)
  cyl(shapes[7],alloy,0,0,0,13,32,'z')
  box(shapes[7],white,15,0,0,35,16,23);cyl(shapes[7],chrome,arm.wrist,0,0,16,16)
  stores(shapes[9],forms.length-id)
  for(const p of shapes)batch(p)
  const outlet=group(fixed),end=nozzle(outlet)
  const extender=cyl(fixed,chrome,0,0,0,7,1)
  const pipes=[hose(fixed,rubber,2.8),hose(fixed,translucent,2.3),hose(fixed,alloy,1.7)]
  const contact=glow(fixed,0xffdc95,102,0,0,42,.94)
  const pulse=glow(fixed,0xffefc5,0,0,23,36,.6)
  const base=V(0,-66,0)
  function update({time,tail,parentReady,build,seat,live,used,q,c,working,loading}){
    fixed.visible=!id||parentReady>0
    if(!fixed.visible)return null
    // Until the transfer is complete the whole folded assembly faces back.
    // After contact the exact same rigid frames follow the turning tail.
    const inside=id>0&&seat<.83
    if(inside){
      const transferPose=transfer(seat)
      fixed.position.set(dock(id-1)-6,0,STATION).add(V(...transferPose.anchor))
      fixed.quaternion.copy(rot(Y,PI))
    }else{
      fixed.quaternion.setFromEuler(new T.Euler(0,tail.yaw,tail.tilt,'YZX')).multiply(rot(Y,-PI))
      fixed.position.copy(tail.position).add(V(arm.x,arm.y-AXIS,0).applyQuaternion(fixed.quaternion))
    }
    const a=posture(q,live)
    const yaw=rot(Y,a.yaw),elbow=along(arm.l1,a.a).applyQuaternion(yaw)
    const wrist=elbow.clone().add(along(arm.l2,a.b).applyQuaternion(yaw))
    const tip=wrist.clone().add(V(arm.wrist,-a.drop,0).applyQuaternion(yaw))
    const upper=yaw.clone().multiply(rot(Z,a.a)),fore=yaw.clone().multiply(rot(Z,a.b))
    const centres=[base,V(0,-39,0),V(),V(),elbow,V(),elbow,wrist,elbow,V(-28,-9,-68)]
    const angles=[rot(Y,0),yaw,yaw,upper,yaw,upper,fore,yaw,fore,rot(Y,0)]
    contact.visible=build===1&&id>0&&seat<.925
    contact.material.opacity=.85*(1-ramp(seat,.9,.925))
    const step=assembly(build)
    const placed=i=>build===1||i<step.i
    for(const [i,obj] of shapes.entries()){
      const src=parts[i],motor=!!src.from
      const k=placed(i)?1:step.i===i?step.k:0
      obj.visible=motor?parentReady>0:placed(i)||step.i===i&&step.k>0
      if(i===9&&used>=1)obj.visible=false
      if(!obj.visible)continue
      obj.position.copy(centres[i]);obj.quaternion.copy(angles[i])
      if(motor&&inside&&!placed(i)){
        // Feed the sealed modules out of the flank pocket. A soft
        // spring backs them against the wrist as each is picked.
        const pos=blend(stow(i),src.from,loading)
        const shift=blend(pos,src.at,k)
        if(i===step.i)shift[1]+=step.dy
        obj.position.set(nest[0]-shift[0],shift[1]-nest[1],-shift[2])
        obj.scale.setScalar(1)
      }else if(i===9)obj.scale.setScalar(1-.28*ramp(used,.1,.95))
      else obj.scale.setScalar(1)
      if(!motor){
        const plane=planes[printIds.indexOf(i)]
        if(placed(i)||k>=1)plane.constant=5000
        else if(!i){plane.normal.set(0,-1,0);plane.constant=69+24*k}
        else{
          const backward=i===5||i===8
          const normal=V(backward?1:-1,0,0).applyQuaternion(obj.quaternion).applyQuaternion(fixed.quaternion)
          const point=centres[i].clone().applyQuaternion(fixed.quaternion).add(fixed.position)
          point.addScaledVector(normal,(backward?1-k:-k)*(i<6?arm.l1:arm.l2))
          plane.setFromNormalAndCoplanarPoint(normal,point)
        }
      }
    }
    outlet.visible=shapes[7].visible
    outlet.position.copy(shapes[7].position).add(V(arm.wrist,-a.drop,0).applyQuaternion(yaw).multiplyScalar(shapes[7].scale.x))
    outlet.scale.copy(shapes[7].scale)
    end.rotation.y=c*RAD
    end.lug.visible=live<.16&&build>.85
    extender.visible=build===1&&a.drop>arm.drop+.2
    extender.position.copy(tip);extender.position.y+=(a.drop+arm.drop)/2
    extender.scale.y=Math.max(1,a.drop-arm.drop)
    const awake=live>.02&&build===1
    pulse.visible=awake;pulse.material.opacity=(working?.8:.32)*(.68+.32*Math.sin(time*3.4+id))
    pipes.forEach((p,j)=>{
      p.visible=build>=.91
      if(!p.visible)return
      const v=(pt,x,y,z)=>V(x,y,(j-1)*6+z).applyQuaternion(yaw).add(pt)
      p.set([v(V(),-23,-25,19),v(V(),-22,24,35),v(elbow,-12,10,46),v(elbow,12,10,46),
        v(wrist,6,5,34),tip.clone().add(V(0,91,(j-1)*5))])
    })
    const location=pt=>pt.applyQuaternion(fixed.quaternion).add(fixed.position)
    return {tip:location(tip.clone()),base:fixed.position.clone(),elbow:location(elbow),wrist:location(wrist),q:a,
      port:location(tip.clone().add(V(10,13,0).applyQuaternion(rot(Y,c*RAD)))),
      grip:location(V(-grip[0],grip[1],0)),awake,working,part:step.label}
  }
  return {update}
}

// The only connection across the mouth is a flexible pneumatic umbilical.
// Both ends are anchored to actual animated objects, including on seek.
export function airLine(scene){
  const line=hose(scene,alloy,2.35),socket=cyl(scene,chrome,0,0,0,5.7,13)
  return (p,end,portion)=>{
    line.visible=socket.visible=portion>.001
    if(!line.visible)return
    const q=p.clone().lerp(end,portion)
    const low=p.clone().lerp(q,.46)
    low.y=Math.min(236,low.y)-13*portion
    low.z+=11*portion
    const elbow=q.clone().lerp(low,.18)
    socket.position.copy(q);socket.quaternion.setFromUnitVectors(Y,q.clone().sub(elbow).normalize())
    line.set([p,p.clone().add(V(6,-12,2)),low,elbow,q])
  }
}
