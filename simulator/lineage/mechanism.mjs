import {RAD,PI,TAU,clamp,ramp,mix,bell,arm,joints,dock,slot,STATION} from './model.mjs'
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
function link(p,l,m){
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
  for(const side of [-1,1])mesh(p,geo,m,0,0,side*17-2.6)
  for(const x of [19,l-17])cyl(p,m,x,0,0,3.7,34,'z')
}
function chassis(p,m){
  cyl(p,m,0,0,0,59,13)
  cyl(p,m,0,9,0,52,9);torus(p,m,0,13,0,46,2)
  for(const s of [-1,1])box(p,m,-24,13,43*s,100,18,16)
}
function drive(p){
  cyl(p,black,0,0,0,46,23);torus(p,chrome,0,10,0,44,2)
  cyl(p,alloy,0,15,0,38,8)
  for(let i=0;i<28;i++){
    const a=i*TAU/28
    box(p,chrome,46*Math.cos(a),0,46*Math.sin(a),2,13,1.5).rotation.y=-a
  }
  for(const s of [-1,1]){
    box(p,black,0,26,s*19,37,32,8)
    cyl(p,alloy,-70,7,s*27,14,78,'x')
    cyl(p,white,-74,7,s*27,14.6,62,'x')
    cyl(p,black,-106,7,s*27,15,7,'x')
    cyl(p,chrome,-113,7,s*27,6,9,'x')
  }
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
  batch(tip)
  return tip
}
const kit=[
  // Name, printed, offset on dry rack, height limits and grip point.
  ['Cradle',true,-305,-6.5,24,0,59],
  ['Drive & cartridges',false,-114,-18,57,0,43],
  ['Shoulder motor',false,35,-29,29,0,23],
  ['Upper link',true,177,-22,22,80,15],
  ['Elbow motor',false,-307,-26,26,0,22],
  ['Forearm',true,-129,-22,22,88,14],
  ['Rotary wrist',true,56,-17,17,15,18],
  ['Mixer & air port',false,229,-13,13,0,15]
]
const trayY=325, trayZ=-903, berth=-slot
function rack(scene,cx){
  const deck=group(scene,cx,trayY,trayZ)
  box(deck,black,0,-16,0,788,26,376)
  box(deck,black,0,-3,0,790,5,378)
  for(const s of [-1,1]){
    box(deck,alloy,0,0,s*187,789,2,2)
    box(deck,black,s*370,-160,0,24,292,230)
    box(deck,alloy,s*370,-311,0,65,27,306)
  }
  for(let i=0;i<8;i++){
    const x=kit[i][2],z=i<4?-90:96,w=i===3||i===5?235:140
    box(deck,rubber,x,.5,z,w,2,145)
    for(let n=0;n<4;n++)box(deck,chrome,x-w/2+6+n*5,2,z+64,1,1,6)
    for(let n=0;n<8;n++)box(deck,alloy,x+(n-3.5)*11,2,z-62,6,.4,1)
  }
  batch(deck)
}
export function machine(scene,id){
  const cx=dock(id),fixed=group(scene),tray=group(scene)
  rack(scene,cx)
  const printPlane=new T.Plane(V(0,-1,0),0)
  const printed=white.clone();printed.clippingPlanes=[printPlane]
  const shapes=kit.map(()=>group(fixed))
  chassis(shapes[0],printed);drive(shapes[1]);shaft(shapes[2],22,47,alloy)
  link(shapes[3],arm.l1,printed);shaft(shapes[4],19,44,black);link(shapes[5],arm.l2,printed)
  cyl(shapes[6],printed,0,0,0,13,34,'z')
  box(shapes[6],printed,15,0,0,35,16,23);cyl(shapes[6],printed,arm.wrist,0,0,16,16)
  nozzle(shapes[7])
  for(const p of shapes)batch(p)
  const extender=cyl(fixed,chrome,0,0,0,7,1)
  const pipes=[hose(fixed,rubber,2.9),hose(fixed,translucent,2.4),hose(fixed,alloy,1.8)]
  const sled=group(tray)
  box(sled,black,0,0,0,174,14,123)
  for(const side of [-1,1]){
    box(sled,chrome,0,6,side*54,183,11,5)
    cyl(sled,black,0,-65,side*38,11,126)
    cyl(sled,chrome,0,-110,side*38,14,71)
  }
  batch(sled)
  const source=kit.map((k,i)=>{
    const q=i===7?rot(Z,-PI/2):i===0||i===1?rot(Y,0):rot(V(1,0,0),PI/2)
    const x=cx+k[2]-(i===7?50:k[5])
    return {p:V(x,trayY-k[3]+3,trayZ+(i<4?-90:96)),q}
  })
  const key=[0,3,5,6]
  const along=(l,a)=>V(l*Math.cos(a),l*Math.sin(a),0)
  // The same four printed parts move from the bed to the arm. Their local
  // frames become the articulated joint frames once the gripper releases.
  function update(now,pos,tool,c,build,seat,links,gantry){
    const q=joints(...tool),yaw=rot(Y,q.yaw)
    const home=V(pos.x+arm.x+288*(1-ramp(seat,.21,.87)),arm.y+22*(1-ramp(seat,.76,1)),pos.z)
    const elbow=home.clone().add(along(arm.l1,q.a).applyQuaternion(yaw))
    const wrist=elbow.clone().add(along(arm.l2,q.b).applyQuaternion(yaw))
    const tip=wrist.clone().add(V(arm.wrist,-q.drop,0).applyQuaternion(yaw))
    extender.visible=build>=1&&q.drop>arm.drop+.2
    extender.position.copy(tip);extender.position.y+=(q.drop+arm.drop)/2
    extender.scale.y=Math.max(1,q.drop-arm.drop)
    const base=home.clone().add(V(0,-66,0)),grip=home.clone().add(V(0,-39,0))
    const seats=[base,grip,home,home,elbow,elbow,wrist,tip]
    const angles=[rot(Y,0),yaw,yaw,yaw.clone().multiply(rot(Z,q.a)),yaw,yaw.clone().multiply(rot(Z,q.b)),yaw,rot(Y,c*RAD)]
    sled.visible=build>0&&seat<1;sled.position.copy(base).add(V(0,-14,0))
    const current=Math.min(7,Math.floor(8*build)),f=clamp(8*build-current)
    const dry=Math.min(3,Math.floor(links*4)),df=clamp(links*4-dry)
    const part=key[dry],spec=kit[part],progress=clamp((df-.08)/.80)
    const height=trayY+3+(spec[4]-spec[3])*progress
    printPlane.constant=links<1?height:5000
    for(let i=0;i<shapes.length;i++){
      const a=shapes[i],src=source[i],ready=!kit[i][1]||key.indexOf(i)<=dry
      a.visible=ready&&(!kit[i][1]||links>0)
      if(i===part&&links<1&&links>0){
        const headPos=(n,v,y)=>{
          const a=TAU*v*2,w=kit[n][5],h=kit[n][6]
          // Parameterize the rounded ends and both long runs continuously.
          if(n===0)return V(cx+kit[n][2]+59*Math.cos(a),y,source[n].p.z+59*Math.sin(a))
          const side=a%TAU<PI?1:-1,travel=(a%PI)/PI*(PI*h+2*w)
          const arc=clamp((travel-w)/h,0,PI)
          const dx=clamp(travel-w-h*arc,-w,w)+h*Math.sin(arc)
          return V(cx+kit[n][2]+dx*side,y,source[n].p.z-h*Math.cos(arc)*side)
        }
        const nozzle=headPos(part,progress,height+1)
        if(df<.08)nozzle.y=mix(513,height+1,ramp(df,0,.08))
        if(df>.88){
          nozzle.y=mix(height+1,513,ramp(df,.88,.93))
          const next=dry<3?headPos(key[dry+1],0,513):V(cx+kit[0][2],670,source[0].p.z)
          nozzle.lerp(next,ramp(df,.93,1))
        }
        gantry.tip(nozzle,0,'solid')
      }
      const k=i<current?1:i>current?0:ramp(f,.23,.78)
      const lift=(ramp(f,.17,.35)-ramp(f,.68,.83))
      const target=seats[i]
      a.position.copy(src.p).lerp(target,k);a.quaternion.copy(src.q).slerp(angles[i],k)
      if(i===current&&build>0&&build<1){
        a.position.y+=(515-mix(src.p.y,target.y,k))*lift
        const mid=i===7?V(0,52,0):V(kit[i][5],0,0)
        const contact=mid.applyQuaternion(a.quaternion).add(a.position)
        contact.y+=mix(kit[i][4],i===7?39:kit[i][6],k)
        const approach=1-ramp(f,0,.16)+ramp(f,.85,1)
        contact.y=mix(contact.y,670,approach)
        if(f<.07&&i>0){
          const prior=V(kit[i-1][5],0,0).applyQuaternion(angles[i-1]).add(seats[i-1])
          prior.y=670;contact.lerp(prior,1-ramp(f,0,.07));contact.y=670
        }else if(f<.17)contact.y=mix(670,src.p.y+kit[i][4],ramp(f,.07,.17))
        gantry.tip(contact,0,'grip',1-ramp(f,.12,.2)+ramp(f,.8,.88))
      }
    }
    if(links<1){
      // Clip only the active part. Previously deposited pieces stay intact.
      for(const i of key)shapes[i].traverse(m=>{if(m.isMesh)m.material=i===part?printed:white})
    }else printPlane.constant=5000
    pipes.forEach((p,j)=>{
      p.visible=build>=1
      if(!p.visible)return
      const v=(pt,x,y,z)=>V(x,y,(j-1)*7+z).applyQuaternion(yaw).add(pt)
      p.set([v(home,-44,-31,19),v(home,-36,26,25),v(elbow,-23,22,26),v(elbow,21,23,26),v(wrist,6,20,18),v(tip,0,91,5)])
    })
    return {name:kit[current][0],part:kit[part][0],tip,q}
  }
  return {update}
}
export function gantry(scene){
  const rail=group(scene),front=group(scene),car=group(scene),hand=group(scene),grip=group(hand)
  for(const s of [-1,1]){
    box(s>0?front:rail,black,0,990,s*1175,3510,19,22)
    box(s>0?front:rail,alloy,0,979,s*1175,3500,3,9)
    for(const k of [-1,1]){
      box(s>0?front:rail,black,1710*k,496,s*1175,37,993,35)
      box(s>0?front:rail,chrome,1710*k,516,s*1174,7,945,39)
    }
  }
  batch(rail);batch(front)
  box(car,alloy,0,968,0,49,50,2400)
  box(car,black,0,937,0,64,27,2400)
  for(const s of [-1,1])cyl(car,chrome,s*24,914,0,5,2365,'z')
  batch(car)
  const shuttle=group(scene)
  box(shuttle,black,0,902,0,126,80,137)
  cyl(shuttle,alloy,0,819,0,42,110)
  for(const s of [-1,1]){
    cyl(shuttle,chrome,39*s,804,0,7,120)
    box(shuttle,chrome,0,916,s*67,124,9,6)
  }
  batch(shuttle)
  const post=cyl(scene,alloy,0,0,0,21,1)
  const plunger=group(hand)
  cyl(plunger,alloy,0,130,0,22,47)
  cyl(plunger,chrome,0,154,0,27,6)
  cyl(plunger,black,0,103,0,17,17)
  torus(plunger,chrome,0,102,0,17,1.6)
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    cyl(plunger,black,22*Math.sin(a),129,22*Math.cos(a),1.4,36,'y',8)
  }
  batch(plunger)
  const wet=nozzle(hand),solid=group(hand)
  box(solid,alloy,0,66,0,44,59,44)
  for(let j=0;j<6;j++)cyl(solid,chrome,0,16+j*3.5,0,12.8,2)
  cyl(solid,copper,0,11,0,6,7)
  mesh(solid,new T.ConeGeometry(5,9,20),copper,0,4.5).rotation.z=PI;batch(solid)
  const hands=[]
  box(grip,white,0,79,0,35,42,111)
  for(const s of [-1,1]){
    const jaw=group(grip);box(jaw,alloy,0,28,0,25,69,6);box(jaw,black,0,1,-s*3,21,22,5)
    hands.push(jaw)
  }
  const tube=hose(scene,black,5),wire=hose(scene,chrome,2.6)
  function tip(x,c,mode,open=0){
    car.position.x=x.x;shuttle.position.set(x.x,0,x.z);hand.position.copy(x)
    wet.visible=mode==='wet';solid.visible=mode==='solid';grip.visible=mode==='grip'
    hand.rotation.y=c*RAD
    hands[0].position.z=-(27+open*23);hands[1].position.z=27+open*23
    post.position.set(x.x,(817+x.y+152)/2,x.z);post.scale.y=Math.max(4,817-x.y-152)
    for(const [i,p] of [tube,wire].entries()){
      const s=i?1:-1
      p.set([V(x.x+48*s,864,x.z),V(x.x+83*s,700,x.z+24),V(x.x+53*s,x.y+208,x.z+32),V(x.x+18*s,x.y+116,x.z)])
    }
  }
  function view(mode,key){
    // Stage-side trim would run through close shots from above the glass.
    front.visible=mode==='tank'||mode==='orbit'||key==='wide'||key==='overture'
  }
  return {tip,view}
}

// The passive cradle drives the pack to the lip. A clean, flexible line
// stays latched as the arm retracts and the folds open.
export function shuttle(scene){
  const root=group(scene),plate=group(root),strut=group(root)
  cyl(plate,chrome,0,0,0,69,4);cyl(plate,black,0,4,0,63,4)
  torus(plate,white,0,6,0,44,2.6)
  for(let j=0;j<9;j++){
    const a=j*TAU/9
    cyl(plate,black,60*Math.cos(a),2,60*Math.sin(a),5,4)
  }
  batch(plate)
  const rails=[]
  for(let s of [-1,1])rails.push(cyl(strut,alloy,0,0,0,4.5,1))
  const line=hose(root,alloy,2.6),pin=cyl(root,chrome,0,0,0,5.5,17)
  function update(start,p,q,port,tip,air,k){
    root.visible=true
    plate.quaternion.copy(q).multiply(rot(Z,-PI/2))
    plate.position.copy(p).add(V(-9,0,0).applyQuaternion(q))
    const withdraw=ramp(k,.52,.73)
    plate.position.lerp(start,withdraw)
    for(const [i,l] of rails.entries()){
      const a=start.clone(),b=plate.position.clone()
      a.z+=(i?1:-1)*32;b.z=a.z
      l.position.copy(a).lerp(b,.5);l.scale.y=Math.max(.1,a.distanceTo(b))
      l.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize())
    }
    plate.visible=strut.visible=withdraw<1
    line.visible=pin.visible=air
    if(!air)return
    pin.quaternion.copy(q);pin.position.copy(port).add(V(0,15,0).applyQuaternion(q))
    const last=pin.position.clone().add(V(0,6,0).applyQuaternion(q))
    const guide=tip.clone().lerp(last,.48).add(V(0,-21,8))
    if(last.x-tip.x>110)guide.y=Math.min(guide.y,231)
    line.set([tip.clone().add(V(10,13,0)),tip.clone().add(V(15,-4,4)),guide,last.clone().add(V(-30,10,3)),last])
  }
  return {update,hide(){root.visible=false}}
}
