import {PI,TAU,ramp,arm,dock,STATION,AXIS,FLOOR,delivery,progress as P,mix,unready} from './model.mjs'
import {parts,staging,transfer,posture,packed} from './arm.mjs'
import {V,group,mesh,box,cyl,torus,metal,batch,hose,oval} from './stage.mjs'
import {dexRig} from './dex.mjs'
const T=THREE
const frame=metal(0xbcbab1,0xf7f3e7,55)
const dark=metal(0x26282a,0x8d8e92,38)
const clear=metal(0x9babae,0xf1faff,68,{transparent:true,opacity:.46,depthWrite:false})
const brushed=metal(0x777a7a,0xcbd6de,74)
const seal=metal(0xd9d7cb,0xf7f7f2,88)
const Y=V(0,1,0)
function stretch(link,p,q){
  link.position.copy(p).lerp(q,.5)
  link.scale.y=p.distanceTo(q)
  if(link.scale.y>.001)link.quaternion.setFromUnitVectors(Y,q.clone().sub(p).normalize())
  link.visible=link.scale.y>.001
}
function footing(p){
  // A load path from the fixed arm base to the two inner keel runners.
  const g=group(p)
  box(g,brushed,5,-4,0,151,8,140)
  for(const side of [-1,1]){
    box(g,dark,6,-49,side*50,121,9,19)
    for(const x of [-42,54]){
      cyl(g,brushed,x,-27,side*50,6,38)
      cyl(g,dark,x,-11,side*50,9,7)
      cyl(g,frame,x,-39,side*50,8,7)
      cyl(g,frame,x,-3.1,side*57,3.2,6)
    }
  }
  box(g,frame,5,-27,0,86,36,71)
  for(let j=0;j<8;j++)box(g,dark,6,-17-j*2.6,36,72,1,1)
  batch(g)
  return g
}
// Low spherical rollers in four bonded cups under each half. The pods
// deploy with the shell. At full extension their lowest points sit on
// the glass, even while rolling sideways during the turn.
export function rollerSet(parent,tail){
  const feet=group(parent)
  const r=15
  const cups=[]
  for(const x of (tail?[70,164]:[70,220]))for(const s of [-1,1]){
    const cup=group(feet,x,0,s*50)
    oval(cup,dark,0,r,0,r,r,r)
    cyl(cup,brushed,0,r+6,0,r+3,11)
    torus(cup,frame,0,r+3,0,r+2,1.1)
    cyl(cup,dark,0,r+15,0,13,9)
    const stem=cyl(cup,brushed,0,0,0,9,1)
    const foot=cyl(cup,dark,0,0,0,22,5)
    cups.push({cup,x,s,stem,foot})
  }
  return (position,yaw,air)=>{
    const t=ramp(air.mean,.52,.86)
    feet.visible=t>0
    if(!feet.visible)return
    feet.position.copy(position)
    feet.rotation.y=yaw
    for(const {cup,x,stem,foot} of cups){
      // The sealed load posts terminate underneath the arm cradle or
      // bath. Motor and battery packaging are outside this model.
      const upper=tail?35:84
      cup.position.set(x,FLOOR-AXIS,cup.position.z)
      const h=upper-FLOOR
      stem.scale.y=h-r-19
      stem.position.y=(r+19+h)/2
      foot.position.y=h-2
      cup.scale.setScalar(Math.max(.01,t))
      cup.position.y+=(1-t)*h
    }
  }
}

function cassette(p){
  const tray=group(p),latches=[],guides=[]
  for(let side of [-1,1]){
    // Tie the four pads to the two inboard rails during insertion.
    box(tray,brushed,132,208,side*58,10,6,25)
    guides.push([side,cyl(p,brushed,0,0,0,3.6,1)])
    box(tray,brushed,177,228,side*49,106,5,12)
    box(tray,dark,177,208,side*49,98,4,7)
    for(let x of [132,225])cyl(tray,frame,x,218,side*49,3,19)
  }
  for(const part of parts){
    const [x,y,z]=part.pad
    cyl(tray,dark,x,y-5,z,10,7)
    cyl(tray,brushed,x,y-2,z,6,3)
    const gasket=mesh(tray,new T.TorusGeometry(7,.85,6,48),seal,x,y-.6,z)
    gasket.rotation.x=-PI/2;latches.push(gasket)
  }
  return (build,seat)=>{
    // Latches belong to the internal slide. Keep it when the chassis
    // leaves, then retract it with the same drive as the ring carrier.
    tray.visible=build>0&&seat<.99
    tray.position.y=-84*(1-ramp(build,0,.08)+ramp(seat,.63,.99))
    for(const [side,post] of guides)
      stretch(post,V(132,121,side*68),V(132,208+tray.position.y,side*68))
    for(const [i,g] of latches.entries())g.geometry.setDrawRange(0,Math.round(48*ramp(build,.172+.2*i,.28+.2*i))*36)
  }
}
export function machine(scene,id){
  const rig=dexRig(scene),root=rig.root
  // Keep the receiver socket down until the wrist clears it. The top
  // plate rises during the final turn to support the stationary base.
  const plinth=footing(scene)
  const source=dock(id-1)-6
  const mount=group(scene,source,0,STATION),locks=cassette(mount)
  // The runners and saddles stay with the parent after delivery.
  const carrier=group(mount)
  for(const side of [-1,1]){
    box(mount,dark,68,97,side*68,16,48,15)
    cyl(mount,brushed,68,62,side*68,5,26)
    box(carrier,brushed,-47,0,side*68,94,7,12)
    box(carrier,dark,-50,18,side*68,17,36,11)
    cyl(carrier,frame,-50,36,side*65,8,17,'z')
    box(mount,brushed,172,121,side*68,206,5,8)
  }
  batch(carrier)
  const rails=[-1,1].map(side=>[side,cyl(mount,brushed,0,0,0,5.5,1),cyl(mount,frame,0,0,0,3.5,1)])
  function update({time,tail,build,seat,live,q,c,working}){
    const unfold=id?ramp(tail.air?.mean??tail.fill??0,.97,.995)*(.12+.88*ramp(seat,.81,.99)):1
    plinth.visible=unfold>0
    if(plinth.visible){
      plinth.rotation.set(0,tail.yaw,tail.tilt,'YZX')
      plinth.rotateY(-PI)
      plinth.scale.y=Math.max(.015,unfold)
      plinth.position.copy(tail.position).add(V(arm.x,arm.y-AXIS-53*(1-unfold),0).applyQuaternion(plinth.quaternion))
    }
    const here=!id||build>0
    root.visible=here
    mount.visible=!!id&&build>0&&seat<1
    if(!here)return null
    const carrying=!!id&&seat<1
    const step=transfer(seat)
    if(carrying){
      root.position.set(source+step.anchor[0],step.anchor[1],STATION)
      root.rotation.set(0,PI,step.tilt,'YZX')
      locks(build,seat)
      const hold=1-ramp(seat,.63,.96)
      carrier.position.set(mix(332,step.anchor[0],hold),Math.max(121,mix(121,step.anchor[1]-107,hold)),0)
      for(const [s,bar,shaft] of rails){
        const a=V(68,121,s*68),b=V(-27,0,s*68).add(carrier.position),mid=a.clone().lerp(b,.55)
        stretch(bar,a,mid);stretch(shaft,mid,b)
      }
    }else{
      root.rotation.set(0,tail.yaw,tail.tilt,'YZX')
      root.rotateY(-PI)
      root.position.copy(tail.position).add(V(arm.x,arm.y-AXIS,0).applyQuaternion(root.quaternion))
    }
    const pose=posture(packed,q,live)
    for(let i=0;i<4;i++){
      const f=1-staging(build,i)
      rig.modules[i].position.set(...parts[i].shift).multiplyScalar(f)
    }
    rig.hoses.visible=build>.97
    const result=rig.update(pose,c)
    const world=v=>v.clone().applyQuaternion(root.quaternion).add(root.position)
    return {tip:world(result.tip),base:root.position.clone(),elbow:world(result.elbow),
      wrist:world(result.wrist),q:pose,port:world(result.port),awake:live>.01&&build===1,working}
  }
  return {update,rig}
}

// The pack stays on a small annulus inside the parent's own gel chamber.
// Expand the pads with the first pressure zone and hold until the last zone opens.
export function slide(parent,id){
  const base=group(parent,dock(id)-6,0,STATION)
  const shoe=group(base)
  torus(shoe,brushed,-4,0,0,75,3.8,'x',72)
  torus(shoe,clear,-4,0,0,63,2.2,'x',72)
  const pads=[]
  for(let j=0;j<9;j++){
    const a=TAU*(j+.5)/9
    const pad=group(shoe,-5,0,0)
    const spoke=box(pad,brushed,-4,78,0,4,1,5)
    const contact=box(pad,dark,0,77,0,7,34,11)
    pad.rotation.x=a
    pads.push([spoke,contact])
  }
  const rails=[-1,1].map(s=>[s,cyl(base,brushed,0,0,0,4.2,1),cyl(base,frame,0,0,0,2.9,1)])
  return (time,air)=>{
    const gen=id+1
    const a=P(time,gen,'print',true),b=P(time,gen,'print')
    const rear=!b
    const f=P(time,gen,'release',rear),fill=P(time,gen,'fill',rear)
    const held=unready(air)
    const r=held?0:ramp(fill,.92,1)
    base.visible=(a>0||b>0)&&r<1
    if(!base.visible)return
    const pos=delivery(f*(1-r))
    const extension=105*air.y[0]*(held?1:1-ramp(fill,.86,.92))
    for(const [spoke,pad] of pads){
      pad.position.y=77+extension
      spoke.position.y=76+extension*.5
      spoke.scale.y=1+extension
    }
    shoe.rotation.z=pos.tilt
    shoe.position.set(pos.x+12,pos.y,0)
    for(const [s,bar,shaft] of rails){
      const front=V(-5,0,s*74).applyQuaternion(shoe.quaternion).add(shoe.position)
      const rear=V(55,67,s*58)
      const mid=rear.clone().lerp(front,.56)
      stretch(bar,rear,mid);stretch(shaft,mid,front)
    }
  }
}
export function airLine(scene){
  const line=hose(scene,dark,2.25),socket=cyl(scene,brushed,0,0,0,4.5,12)
  return (p,end,portion,origin)=>{
    line.visible=socket.visible=portion>.001
    if(!line.visible)return
    const q=p.clone().lerp(end,portion)
    // Route through the open centre, bend upwards only beyond the lower lip.
    const a=V(origin+308,AXIS-14,STATION),b=V(origin+441,AXIS+4,STATION)
    const u=ramp(portion,.04,1)
    a.lerp(p.clone().lerp(q,.36),1-u)
    b.lerp(p.clone().lerp(q,.8),1-u)
    socket.position.copy(q);socket.quaternion.setFromUnitVectors(Y,q.clone().sub(b).normalize())
    line.set([p,p.clone().add(V(12,-8,0)),a,b,q])
  }
}
