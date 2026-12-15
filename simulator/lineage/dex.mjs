// DexArm as measured in doublewall/quilt.json and the Stage 2 link meshes.
// All positions below are millimetres from the base plate (+Y up, +Z starboard).
// The x,y mount in the old hull is metadata, never added to a local solution.
const rad=Math.PI/180
const aRest=Math.atan2(11.2,150), bRest=Math.atan2(59,138.8)
export const arm=Object.freeze({
  x:-115,y:5,shoulder:22,height:127,l1:Math.hypot(150,11.2),l2:Math.hypot(138.8,59),
  wrist:77,head:22,drop:112,short:77
})
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const maxYaw=110*rad,maxA=110*rad,maxB=85*rad
const finite=Number.isFinite
export function forward({yaw,a,b,drop=arm.drop}){
  const r=arm.shoulder+arm.l1*Math.sin(a)+arm.l2*Math.cos(b)+arm.wrist
  const h=arm.height+arm.l1*Math.cos(a)-arm.l2*Math.sin(b)-drop
  return [r*Math.cos(yaw),h,-r*Math.sin(yaw)]
}

// Each parallelogram uses an absolute angle. A is measured forward from
// vertical. B is measured down from horizontal. C turns the outlet only.
export function solve(x,y,z,drop=arm.drop){
  if(!finite(x)||!finite(y)||!finite(z)||!finite(drop))
    return {yaw:0,a:aRest,b:bRest,drop:arm.drop,ok:false}
  const yaw=Math.atan2(-z,x),u=Math.hypot(x,z)-arm.shoulder-arm.wrist
  const v=y+drop-arm.height, d=Math.hypot(u,v), {l1,l2}=arm
  const phi=Math.atan2(u,v), beta=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*(d||1)),-1,1))
  // A missed target returns a bounded pose with ok=false. Callers must
  // report forward(q) in that case, never the unreachable target.
  const eps=1e-9
  const inReach=d>=l2-l1-eps&&d<=l1+l2+eps&&Math.abs(yaw)<=maxYaw+eps&&
    drop>=arm.short-eps&&drop<=arm.drop+eps
  let best=null,error=Infinity
  for(const a of [phi-beta,phi+beta]){
    const b=Math.atan2(l1*Math.cos(a)-v,u-l1*Math.sin(a))
    const ok=inReach&&a>=-eps&&a<=maxA+eps&&b>=-eps&&b<=maxB+eps
    const q={yaw:clamp(yaw,-maxYaw,maxYaw),a:clamp(a,0,maxA),b:clamp(b,0,maxB),
      drop:clamp(drop,arm.short,arm.drop),ok}
    if(ok)return q
    const [X,Y,Z]=forward(q),gap=Math.hypot(x-X,y-Y,z-Z)
    if(!best||gap<error){best=q;error=gap}
  }
  return best
}

const partNames=['B_Fix','B_Rot','In_1','Out_1','Join','In_2','Out_2','EE']
const url=new URL('../doublewall/arm.json',import.meta.url)
let data,loading,cache
function bytes(base64){
  const src=atob(base64),a=new Uint8Array(src.length)
  for(let i=0;i<src.length;i++)a[i]=src.charCodeAt(i)
  return a.buffer
}
async function decode(){
  let json
  if(url.protocol==='file:'&&typeof process!=='undefined'&&process.versions?.node){
    const {readFile}=await import('node:fs/promises')
    json=JSON.parse(await readFile(url,'utf8'))
  }else{
    const response=await fetch(url)
    if(!response.ok)throw Error('DexArm mesh request failed ('+response.status+')')
    json=await response.json()
  }
  const parts={}
  for(const name of partNames){
    const part=json.parts[name]
    const p=new Float32Array(bytes(part.p)),index=new Uint32Array(bytes(part.i))
    // The original mesh points along -Y with Z up. Apply its 90° mount
    // rotation, change from metres to mm and map to the tank axes once.
    for(let i=0;i<p.length;i+=3){
      const x=p[i];p[i]=-1000*p[i+1];p[i+1]=1000*p[i+2];p[i+2]=-1000*x
    }
    parts[name]={p,index}
  }
  return data=parts
}
export function loadDex(){
  return loading??=decode().catch(e=>{loading=null;throw e})
}

function resources(T){
  if(!data)throw Error('Await loadDex() before constructing a DexArm')
  if(cache)return cache
  const metal=(color,shininess=50,opacity=1)=>new T.MeshPhongMaterial({
    color,specular:0xdfe7e8,shininess,opacity,transparent:opacity<1,depthWrite:opacity===1
  })
  const materials={
    glass:metal(0xd8e0df,78,.29),milk:metal(0xe0e2dc,61,.75),silver:metal(0x858e90,85),
    dark:metal(0x2c3032,34),insulator:metal(0x535a57,28),seal:metal(0xc8c5b8,29),
    ink:metal(0xb2aa97,45),tube:metal(0x809193,55,.68),
    edges:new T.LineBasicMaterial({color:0xeef3ef,opacity:.23,transparent:true,depthWrite:false})
  }
  const geos={}
  for(const [name,{p,index}] of Object.entries(data)){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setIndex(new T.BufferAttribute(index,1))
    g.computeVertexNormals()
    geos[name]={surface:g,edges:new T.EdgesGeometry(g,40)}
  }
  return cache={geos,materials,cube:new T.BoxGeometry(),cylinder:new T.CylinderGeometry(1,1,1,24),
    needle:new T.CylinderGeometry(1.4,.9,14,18),ring:new T.TorusGeometry(5.2,1.35,8,20)}
}

// Flexible conduits stay close to the two links. The tube's cross-sections
// are updated in place. Avoid rebuilding Curve or TubeGeometry per frame.
function conduit(T,parent,material,r){
  const paths=24,sides=6,pts=Array.from({length:6},()=>new T.Vector3())
  const curve=new T.CatmullRomCurve3(pts,false,'catmullrom',.35)
  const geo=new T.BufferGeometry(),idx=[]
  const attribute=()=>new T.BufferAttribute(new Float32Array((paths+1)*sides*3),3).setUsage(T.DynamicDrawUsage)
  const pos=attribute(),normal=attribute()
  for(let i=0;i<paths;i++)for(let j=0;j<sides;j++){
    const k=i*sides+j,l=i*sides+(j+1)%sides
    idx.push(k,l,k+sides,k+sides,l,l+sides)
  }
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal);geo.setIndex(idx)
  const tube=new T.Mesh(geo,material);parent.add(tube);tube.frustumCulled=false
  const center=new T.Vector3(),tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
  const circle=Array.from({length:sides},(_,i)=>[Math.cos(i*2*Math.PI/sides),Math.sin(i*2*Math.PI/sides)])
  return {pts,refresh(){
    u.set(0,0,1)
    for(let i=0;i<=paths;i++){
      curve.getPoint(i/paths,center)
      curve.getTangent(i/paths,tangent)
      v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent)
      for(let j=0;j<sides;j++){
        const [c,s]=circle[j],k=i*sides+j
        const x=c*u.x+s*v.x,y=c*u.y+s*v.y,z=c*u.z+s*v.z
        normal.setXYZ(k,x,y,z)
        pos.setXYZ(k,center.x+r*x,center.y+r*y,center.z+r*z)
      }
    }
    pos.needsUpdate=normal.needsUpdate=true
  }}
}

export function dexRig(parent){
  const T=globalThis.THREE
  const {geos,materials:m,cube,cylinder,needle,ring}=resources(T)
  function group(p,name){
    const g=new T.Group();g.name=name;p.add(g);return g
  }
  function mesh(p,g,mat,x=0,y=0,z=0){
    const o=new T.Mesh(g,mat);p.add(o);o.position.set(x,y,z)
    if(mat.transparent)o.renderOrder=1
    return o
  }
  function box(p,mat,x,y,z,w,h,d){
    const o=mesh(p,cube,mat,x,y,z);o.scale.set(w,h,d);return o
  }
  function cyl(p,mat,x,y,z,r,h,axis='y'){
    const o=mesh(p,cylinder,mat,x,y,z);o.scale.set(r,h,r)
    if(axis==='z')o.rotation.x=Math.PI/2
    if(axis==='x')o.rotation.z=Math.PI/2
    return o
  }
  // Module transforms belong to the assembly animation. Only their
  // descendants move when the arm is posed.
  const root=group(parent,'DexArm')
  const modules=['Base','Upper arm','Forearm','Wrist'].map(n=>group(root,n))
  const [base,upper,fore,wristGroup]=modules
  const turn=modules.map(p=>group(p,'Yaw'))
  const links={}
  function link(p,name,x=0,y=0){
    const joint=group(p,name+' pivot'),g=geos[name]
    const casing=name==='B_Fix'||name==='B_Rot'
    const o=mesh(joint,g.surface,casing?m.glass:m.milk,-x,-y)
    o.name=name;links[name]=o
    const lines=new T.LineSegments(g.edges,m.edges)
    lines.renderOrder=2;o.add(lines)
    joint.position.set(x,y,0)
    return joint
  }
  link(base,'B_Fix');link(turn[0],'B_Rot')
  const inner1=link(turn[1],'In_1',22,127),outer1=link(turn[1],'Out_1',-6.2,151)
  const join=link(turn[1],'Join',33.2,277)
  const inner2=link(turn[2],'In_2',33.2,277),outer2=link(turn[2],'Out_2',58,307)
  const effector=link(turn[3],'EE',172,218)

  // Three drives inside the original housings. Locations and envelopes
  // follow Transparent's estimated NEMA 17 motors and output reducers.
  box(base,m.dark,4,36,0,42,40,42)
  cyl(base,m.silver,4,64,0,25,14)
  cyl(base,m.insulator,4,13.5,0,11,3)
  box(base,m.insulator,-36,12,0,50,1.8,94)
  for(const s of [-1,1]){
    box(turn[0],m.dark,22,127,s*62,42,42,38)
    cyl(turn[0],m.silver,22,127,s*34,24,14,'z')
    cyl(turn[0],m.insulator,22,127,s*83.5,11,3,'z')
    cyl(turn[0],m.silver,22,127,s*86,5,2,'z')
  }

  // Housing stays level on the parallelogram. Only the coaxial outlet
  // and the recessed pneumatic port rotate about C (absolute, in degrees).
  const housing=group(turn[3],'Wrist housing')
  box(housing,m.glass,0,26,0,30,52,40)
  cyl(housing,m.dark,0,19,0,13,22)
  cyl(housing,m.silver,0,6,0,14,5)
  cyl(housing,m.silver,0,23,0,6,29,'z')
  for(const s of [-1,1]){
    cyl(housing,m.silver,0,38,8*s,3.8,18)
    cyl(housing,m.dark,0,50,8*s,4.2,6)
  }
  const tool=group(wristGroup,'C axis')
  cyl(tool,m.dark,0,0,0,10,6)
  cyl(tool,m.tube,0,-9,0,4.5,16)
  const bellows=Array.from({length:6},()=>mesh(tool,ring,m.seal))
  const sleeve=cyl(tool,m.silver,0,0,0,3.5,13)
  const outlet=group(tool,'Nozzle tip')
  mesh(outlet,needle,m.silver,0,7,0)
  cyl(outlet,m.ink,0,15,0,3.9,3)
  // The fixed outer air line and its sliding lower section meet at a
  // guide. This lumen is isolated from the uncured elastomer.
  cyl(tool,m.silver,5,-3,0,2.5,10,'x')
  cyl(tool,m.dark,10,-18,0,2.6,34)
  const feed=cyl(outlet,m.silver,10,0,0,1.9,1)
  const portNode=group(outlet,'Pneumatic port')
  portNode.position.set(10,12,0)
  cyl(portNode,m.dark,0,3,0,3.1,6)
  const hoses=group(wristGroup,'Flexible supplies')
  const pipes=[conduit(T,hoses,m.dark,2.1),conduit(T,hoses,m.tube,2.4)]
  const point=(r,h,yaw)=>new T.Vector3(r*Math.cos(yaw),h,-r*Math.sin(yaw))

  function update(q,c=0){
    const {yaw,a,b,drop=arm.drop}=q
    for(const g of turn)g.rotation.y=yaw
    inner1.rotation.z=outer1.rotation.z=aRest-a
    inner2.rotation.z=outer2.rotation.z=bRest-b
    const ex=arm.shoulder+arm.l1*Math.sin(a),ey=arm.height+arm.l1*Math.cos(a)
    const wx=ex+arm.l2*Math.cos(b),wy=ey-arm.l2*Math.sin(b)
    join.position.set(ex,ey,0);inner2.position.copy(join.position)
    outer2.position.set(ex+24.8,ey+30,0)
    effector.position.set(wx,wy,0)
    housing.position.set(wx+arm.wrist,wy-arm.head,0)
    const elbow=point(ex,ey,yaw),wrist=point(wx,wy,yaw)
    tool.position.copy(point(wx+arm.wrist,wy-arm.head,yaw))
    tool.rotation.y=c*rad
    const stem=drop-arm.head
    outlet.position.y=-stem
    sleeve.position.y=21.5-stem
    const length=stem-12-34
    feed.position.y=12+length/2;feed.scale.y=length
    for(let i=0;i<bellows.length;i++)bellows[i].position.y=-16-(stem-44)*(i+.5)/bellows.length
    const tip=point(wx+arm.wrist,wy-drop,yaw)
    const port=tip.clone().add(point(10,12,c*rad))
    for(const [i,h] of pipes.entries()){
      const side=i?1:-1,pts=h.pts
      pts[0].set(-43,78,side*53)
      pts[1].set(-17,154,side*47)
      pts[2].set(ex-9,ey+19,side*29)
      pts[3].set(ex+21,ey+14,side*29)
      pts[4].set(wx+7,wy+29,side*24)
      pts[5].set(wx+arm.wrist,wy+31,side*8)
      for(let j=1;j<pts.length;j++)pts[j].applyQuaternion(turn[0].quaternion)
      h.refresh()
    }
    // Assembly can move each rigid module independently. Report contacts
    // in the robot's root frame even while the joints are off their seats.
    if(upper.matrixAutoUpdate)upper.updateMatrix()
    if(wristGroup.matrixAutoUpdate)wristGroup.updateMatrix()
    return {tip:tip.applyMatrix4(wristGroup.matrix),elbow:elbow.applyMatrix4(upper.matrix),
      wrist:wrist.applyMatrix4(wristGroup.matrix),port:port.applyMatrix4(wristGroup.matrix)}
  }
  update({yaw:0,a:aRest,b:bRest,drop:arm.short})
  return {root,modules,links,hoses,tool,outlet,port:portNode,update}
}
