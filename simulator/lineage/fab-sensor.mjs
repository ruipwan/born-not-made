// Millimetre-scale test coupon for the new tail. The mandrel acts on a
// separate strip of skin. Nothing in this fixture transforms a port or hull.
import {gaugePath} from './hybrid-laser.mjs?v=bench2'
import {finishedFlex,flexContacts,flexStack} from './fab-flex.mjs'

const {sin,cos,min,max,PI}=Math
const clip=u=>min(1,max(0,u))
const ease=(f,a,b)=>{
  const u=clip((f-a)/(b-a))
  return u*u*u*(10+u*(-15+6*u))
}
const span=18,limit=PI/4,R=span/limit,datum=9,thickness=1.25
const witness=-30,grip=-25
const foil=.166,terminal=foil+.135,adhesive=.080
const flexTop=terminal+adhesive+flexStack.base+flexStack.copper
const flexBed=flexTop-flexStack.base-flexStack.copper-flexStack.coverlay
const offset=11.55-flexContacts[0][0]
const active=gaugePath().map(([x])=>x),first=min(...active),last=max(...active)
const shift=datum-first-1.20

// x is undeformed length along the skin/film interface, z normal offset.
// Three intervals: flat anvil, wrap around a constant radius, free tangent.
// All share position and tangent at the contacts. This prescribes shape
// without assuming an elastic modulus, resistance or a measured strain.
export function skinPoint(x,z,u){
  if(x>=datum)return {x,z,a:0}
  const s=datum-x,arc=min(s,span*clip(u)),a=arc/R,d=s-arc
  return {x:datum-(R+z)*sin(a)-d*cos(a),z:(R+z)*cos(a)-R-d*sin(a),a}
}
export function sensorReading(site,u){
  const offsetMm=site==='edge'?shift:0
  const start=skinPoint(offsetMm+first,0,u),end=skinPoint(offsetMm+last,0,u)
  return {
    angle:(start.a-end.a)*180/PI,travelMm:-skinPoint(witness,0,u).z,
    offsetMm,radiusMm:R,turn:clip(u)*45
  }
}
export function sensorCycle(k,f,site='bend'){
  const bond=k==='bond'
  const stroke=bond?0:ease(f,.18,.46)-ease(f,.58,.82)
  const contact=!bond&&f>=.125&&f<=.875
  const compressionMm=bond?0:.38*(ease(f,.125,.17)-ease(f,.83,.875))
  const liftMm=bond?7*(1-ease(f,0,.36)):0
  const clearanceMm=bond?5:3.4*(1-ease(f,.015,.125)+ease(f,.875,.985))
  const platenMm=bond?liftMm+16*ease(f,.65,1):16
  const stage=bond?(f<.36?'align':f<.65?'press':'release')
    :f<.125?'approach':f<.18?'contact':f<.46?'bend':f<.58?'read':f<.82?'return':'withdraw'
  return {...sensorReading(site,stroke),stroke,contact,site,stage,
    bonded:!bond||f>=.65,compressionMm,clearanceMm,platenMm,liftMm}
}

// Softbox reflection cards are fixed in the camera bay, not on the work.
function tent(T){
  const W=256,H=128,data=new Uint16Array(W*H*4)
  for(let i=0;i<W*H;i++){
    const a=((i%W+.5)/W-.5)*2*PI,b=(((i/W|0)+.5)/H-.5)*PI
    const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
    const panel=(a,b)=>max(0,1-max(Math.abs(a),Math.abs(b))**8)
    let l=.038+.071*(z+1)
    if(z>0)l+=2.6*panel((x/z+.47)/.37,(y/z+.33)/1.39)+2.1*panel(x/z/1.48,(y/z-.91)/.28)
    if(x>0)l+=4.5*panel((y/x-.46)/.22,z/x/1.34)
    if(x<0)l+=2.1*panel((y/x-.32)/.42,z/x/.65)
    if(y<0)l+=1.9*panel(x/y/.91,(z/y-.29)/.26)
    const q=T.DataUtils.toHalfFloat(l)
    data.set([q,q,q,0x3c00],4*i)
  }
  const env=new T.DataTexture(data,W,H,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.minFilter=env.magFilter=T.LinearFilter
  env.needsUpdate=true
  return env
}

export function makeSensorCell(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-25,25,15,-15,1,500)
  scene.name='Tail flexure · bench coupon'
  scene.background=new T.Color(.008,.008,.008)
  scene.environment=tent(T)
  camera.up.set(0,0,1)
  const add=(p,m,x=0,y=0,z=0,name='')=>{
    p.add(m);m.position.set(x,y,z);m.name=name;return m
  }
  const group=(p,name)=>add(p,new T.Group(),0,0,0,name)
  const part=(p,geo,mat,...a)=>add(p,new T.Mesh(geo,mat),...a)
  scene.add(new T.AmbientLight(0xffffff,.24))
  add(scene,new T.DirectionalLight(0xffffff,1.06),-14,10,27)
  add(scene,new T.DirectionalLight(0xffffff,.41),10,-14,7)

  const bytes=new Uint8Array(256*256*4)
  let seed=3511
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    bytes[i]=seed>>>24
  }
  const texture=new T.DataTexture(bytes,256,256,T.RGBAFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=texture.needsUpdate=true
  const shadow={value:new T.Vector4()}
  function material(v,r,m,grain=.16){
    const mat=new T.MeshStandardMaterial({color:new T.Color(v,v,v),roughness:r,metalness:m})
    mat.customProgramCacheKey=()=>'tail-fixture-01'
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{micrograin:{value:texture},brushed:{value:grain},press:shadow})
      s.vertexShader='varying vec3 point,world;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        point=position;
        world=(modelMatrix*vec4(position,1.)).xyz;`)
      s.fragmentShader='varying vec3 point,world; uniform sampler2D micrograin; uniform vec4 press; uniform float brushed;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 v=point.xy+.163*point.z;
        vec3 grain=texture2D(micrograin,v*.095).rgb-.5;
        float lines=texture2D(micrograin,v*vec2(.002,.17)).x-.5;
        diffuseColor.rgb*=1.+brushed*(grain.y+lines);
        roughnessFactor+=.1*grain.z+.10*lines;`).replace('#include <output_fragment>',`
        if(world.z<.34){
          vec2 q=vec2(world.x-press.x,abs(world.y)-7.);
          float shade=exp(-1.7*max(max(-q.x,q.x-35.),max(0.,q.y)));
          outgoingLight*=1.-.58*press.y*shade;
          vec2 seat=vec2(abs(world.x-13.5)-1.7,abs(abs(world.y)-9.75)-1.85);
          outgoingLight*=1.-.70*smoothstep(-2.4,0.,world.z)*exp(-2.6*length(max(seat,vec2(0.))));
          vec2 joint=vec2(world.x-press.z,world.z-press.w);
          outgoingLight*=1.-.52*exp(-1.28*abs(length(joint)-4.38));
          float corner=min(abs(world.y-9.5),abs(world.y+9.5));
          outgoingLight*=1.-.21*smoothstep(-3.,-1.,world.z)*exp(-4.3*corner);
        }
        #include <output_fragment>`)
    }
    return mat
  }
  const steel=material(.38,.31,.69),silver=material(.57,.25,.82)
  const aluminium=material(.205,.48,.57,.32),base=material(.044,.51,.42,.23)
  const black=material(.010,.86,.02),rubber=material(.09,.62,.03)
  const carbon=material(.013,.81,.04,.49),polymer=material(.337,.57,.08,.18)
  const lid=material(.71,.23,.015,.07)
  lid.transparent=true;lid.opacity=.13;lid.depthWrite=false
  const box=(p,m,x,y,z,w,d,h,name)=>part(p,new T.BoxGeometry(w,d,h),m,x,y,z+h/2,name)
  const rod=(p,m,x,y,z,r,h,name,segments=40,top=r)=>{
    const g=new T.CylinderGeometry(top,r,h,segments)
    g.rotateX(PI/2)
    return part(p,g,m,x,y,z+h/2,name)
  }
  const screw=(p,x,y,z,r=.8)=>{
    rod(p,black,x,y,z,r*1.17,.055)
    rod(p,steel,x,y,z+.055,r,.11,'Socket flange',36,r*.9)
    rod(p,black,x,y,z+.165,r*.55,.014,'Hex recess',6)
    rod(p,base,x,y,z+.179,r*.41,.007,'',6)
  }
  function plate(p,m,x,y,z,w,d,h,b=.09,name=''){
    b=min(b,w*.18,d*.18,h*.24)
    const a=w/2-b,c=d/2-b
    const s=new T.Shape()
    s.moveTo(-a,-c);s.lineTo(a,-c);s.lineTo(a,c);s.lineTo(-a,c);s.closePath()
    const g=new T.ExtrudeGeometry(s,{depth:h-2*b,bevelThickness:b,bevelSize:b,bevelSegments:3})
    return part(p,g,m,x,y,z+b,name)
  }

  // The reference plane of the film is coincident with the smooth mandrel.
  // Subdivide *before* wrapping, so no track bridges the bend.
  const sheets=[]
  function ribbon(p,m,name,edges,z,variable=false){
    const V=[],faces=[]
    for(let i=0;i<edges.length;i++){
      const [a,b]=edges[i]
      const j=2*i
      V.push(a[0],a[1],a[2]??z,b[0],b[1],b[2]??z)
      if(i)faces.push(j-2,j-1,j,j,j-1,j+1)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(V,3))
    geometry.setIndex(faces)
    const mesh=part(p,geometry,m,0,0,0,name)
    mesh.frustumCulled=false
    sheets.push({geometry,V,variable})
    return mesh
  }
  function strip(m,name,x1,x2,width,bottom,top,variable){
    const n=Math.ceil((x2-x1)*3)
    const profile=(index)=>{
      const x=x1+(x2-x1)*index/n
      const u=min(x-x1,x2-x,.55)
      const y=width/2-.55+Math.sqrt(max(0,.55**2-(u-.55)**2))
      return {x,y}
    }
    const upper=[],lower=[],left=[],right=[]
    for(let i=0;i<=n;i++){
      const {x,y}=profile(i)
      upper.push([[x,y],[x,-y]])
      lower.push([[x,-y],[x,y]])
      left.push([[x,-y,bottom],[x,-y,top]])
      right.push([[x,y,top],[x,y,bottom]])
    }
    ribbon(scene,m,name,upper,top,variable)
    ribbon(scene,m,name+' backing',lower,bottom,variable)
    ribbon(scene,m,name+' margin',left,null,variable)
    ribbon(scene,m,name+' margin',right,null,variable)
    for(const i of [0,n]){
      const {x,y}=profile(i)
      const ends=[[[x,y,bottom],[x,y,top]],[[x,-y,bottom],[x,-y,top]]]
      ribbon(scene,m,name+' end',i===0?ends:ends.reverse(),null,variable)
    }
  }
  strip(rubber,'Reinforced tail coupon',witness,37,19,-thickness,0,false)
  strip(polymer,'Sensor film',-13.925,13.925,14,0,foil,true)
  strip(lid,'Sealed window',-13.87,9.86,13.92,foil+.016,foil+.091,true)
  const vertices=gaugePath(),run=[]
  for(let i=1;i<vertices.length;i++){
    const [x,y]=vertices[i-1],[a,b]=vertices[i]
    const n=Math.ceil(Math.hypot(a-x,b-y)*4)
    for(let j=0;j<n;j++)run.push([x+(a-x)*j/n,y+(b-y)*j/n])
  }
  run.push(vertices.at(-1))
  const path=run.map(([x,y],i)=>{
    const a=run[max(0,i-1)],b=run[min(run.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],r=.142/Math.hypot(dx,dy)
    return [[x-dy*r,y+dx*r],[x+dy*r,y-dx*r]]
  })
  ribbon(scene,carbon,'Carbon track',path,foil+.012,true)
  function wrap(u,delta){
    for(const {geometry,V,variable} of sheets){
      const dst=geometry.attributes.position
      for(let i=0,j=0;i<V.length;i+=3,j++){
        const {x,z}=skinPoint(V[i]+(variable?delta:0),V[i+2],u)
        dst.setXYZ(j,x,V[i+1],z)
      }
      dst.needsUpdate=true
      geometry.computeVertexNormals()
    }
  }
  // Fixed anvil. Only the left quadrant is machined to the wrap radius,
  // leaving the entire right terminal area on a flat bed.
  const fixture=group(scene,'Mandrel')
  const body=new T.Shape()
  const radius=R-thickness
  body.moveTo(datum,-thickness)
  body.absarc(datum,-R,radius,PI/2,PI,false)
  body.lineTo(datum-radius,-37);body.lineTo(37,-37)
  body.lineTo(37,-thickness);body.closePath()
  function sidePlate(m,y,d){
    const geo=new T.ExtrudeGeometry(body,{depth:d,bevelEnabled:false,curveSegments:50})
    geo.rotateX(PI/2)
    part(fixture,geo,m,0,y,0)
  }
  sidePlate(aluminium,11.3,22.6)
  for(const s of [-1,1]){
    sidePlate(steel,s>0?11.4:-11.3,.1)
    sidePlate(base,s>0?11.73:-11.4,.33)
    for(let i=0;i<10;i++){
      const r=radius-.38,a=i*PI/36
      const h=i%3===0?1.15:.62
      const tick=box(fixture,silver,datum,11.735*s,0,.06,.014,h)
      tick.rotation.y=-a
      tick.position.set(datum-(r-h/2)*sin(a),11.735*s,(r-h/2)*cos(a)-R)
    }
  }
  plate(fixture,black,10,0,-44,161,110,2,.32,'Plinth')
  plate(fixture,base,13,0,-42,45,21,5,.22)
  plate(fixture,base,54,0,-42,37,16,5,.22)
  plate(fixture,base,10,0,-48,163,113,4,.26)
  // The two retainer shoes anchor the bare silicone margins on the fixed
  // land. The metal press can descend between them at either placement.
  for(const s of [-1,1]){
    plate(fixture,base,13.5,s*10.51,-thickness,3.45,1.93,thickness+.12,.09)
    plate(fixture,black,13.5,s*8.61,0,3.28,1.78,.12,.027)
    plate(fixture,steel,13.5,s*9.69,.12,3.28,3.72,.61,.095,'Margin retainer')
    plate(fixture,aluminium,13.5,s*9.69,.73,3.08,3.5,.095,.02)
    screw(fixture,13.5,s*10.21,.825,.82)
  }
  const pivot=group(scene,'Swing frame')
  pivot.position.set(datum,0,-R)
  const jaw=group(pivot,'Moving clamp')
  plate(jaw,steel,0,0,-thickness-2.65,9.8,27,2.65,.18)
  box(jaw,black,0,0,0,8.2,19.1,.32)
  plate(jaw,aluminium,0,0,.32,8.6,27,2.5,.19)
  plate(jaw,silver,0,0,2.82,8.1,26,.17,.04)
  for(const edge of [-1,1]){
    screw(jaw,0,11.1*edge,2.99,1.18)
    rod(jaw,base,0,11.1*edge,-thickness,1.12,thickness+.32)
  }
  const rail=group(pivot,'Tangential slide')
  for(const s of [-1,1]){
    const y=13.26*s
    // The pivot frame follows the tangent. The clamp slides inward along
    // the guide by exactly the length of material now on the mandrel.
    plate(rail,base,0,y,0,5.2,2.1,R-5.5,.26)
    plate(rail,aluminium,-17.3,y,R-9.1,39.8,2.1,3.9,.23)
    box(rail,steel,-17.3,y+s*1.10,R-7.62,38.9,.13,1.05)
    plate(jaw,base,0,y,-9.61,8.2,2.96,.51,.08)
    plate(jaw,base,0,y,-5.20,8.2,2.96,.53,.08)
    for(const side of [-1,1])plate(jaw,base,0,y+side*1.36,-9.10,8.2,.24,3.90,.04)
    plate(jaw,steel,0,y,-4.67,6.1,1.91,.77,.08)
    for(const [r,m,d,z] of [[3.63,steel,2.42,11.73],[3.37,base,.19,14.15],[2.82,silver,.21,14.34],[2.52,aluminium,.16,14.55],[1.31,black,.04,14.71]]){
      const cap=part(pivot,new T.CylinderGeometry(r,r,d,64),m,0,s*(z+d/2),0)
      cap.name='Hub'
    }
  }
  // The interposer is laminated copper-side down. Film and plate are
  // both carried by the press until the two adhesive pads have seated.
  const land=group(scene,'Bond and readout pads')
  for(const s of [-1,1]){
    plate(land,steel,11.55,s*4.55,foil,2.5,2.8,.09,.019)
    plate(land,silver,11.55,s*4.55,foil+.09,2.28,2.58,.045,.01,'Sensor terminal')
    plate(land,base,11.55,s*4.55,terminal,1.97,2.13,adhesive,.017,'Conductive bond')
  }
  const flex=finishedFlex(T)
  flex.rotation.x=PI
  flex.position.x=offset
  land.add(flex)
  const back=flex.children.find(o=>o.name.includes('Polyimide'))
  // A translucent backing reveals copper through the outer insulation.
  if(back){back.material.transparent=true;back.material.opacity=.43;back.material.depthWrite=false;back.renderOrder=12}
  const support=group(scene,'Rigid tail land')
  // The right end of the silicone coupon is 37 mm from the gauge datum.
  const padBacking=box(support,rubber,0,0,0,1,17,flexBed)
  const extension=box(support,aluminium,0,0,-37,1,17,37+flexBed)
  const press=group(land,'Lamination shoe')
  plate(press,black,offset,0,0,34.75,13.7,.44,.07)
  plate(press,steel,offset,0,.44,35.24,14.1,.51,.065)
  plate(press,aluminium,offset,0,.95,35.58,14.25,2.98,.17)
  plate(press,steel,offset,0,3.93,34.86,13.74,.24,.046)
  for(const s of [-1,1]){
    for(const t of [-1,1])screw(press,offset+15*s,t*4.88,4.17,.87)
    rod(press,black,offset+9*s,0,4.17,3.4,.36)
    rod(press,aluminium,offset+9*s,0,4.53,3.11,1.35)
    rod(press,steel,offset+9*s,0,5.88,2.6,85)
    for(const t of [-1,1])rod(press,silver,offset+9*s,0,5.21+t*.33,3.14,.08)
  }
  const socket=group(land,'Four wire clamp')
  const contactX=offset+flexContacts[2][0]
  const anvil=group(socket,'Probe reaction block')
  plate(anvil,black,contactX,0,flexTop,3.61,12.1,.32,.05)
  plate(anvil,steel,contactX,0,flexTop+.32,3.74,17.16,1.03,.11)
  for(const s of [-1,1]){
    screw(anvil,contactX,s*7.63,flexTop+1.35,.63)
    plate(anvil,base,contactX,s*7.69,-10,3.46,1.42,10.32+flexTop,.1)
  }
  plate(socket,base,contactX,0,-37,5.12,17.22,22.56,.21)
  for(const side of [-1,1])plate(socket,base,contactX,side*7.68,-14.44,4,1.67,4.44,.15)
  const block=group(socket,'Probe carriage'),tips=group(socket,'Pins')
  plate(block,aluminium,contactX,0,-8.9,4.15,6.6,3.7,.19)
  plate(block,black,contactX,0,-5.2,3.93,6.36,.34,.06)
  plate(block,steel,contactX,0,-4.86,3.56,6.02,.26,.05)
  rod(block,silver,contactX,0,-16,1.65,7.1)
  for(const [,y] of flexContacts.slice(2)){
    const py=-y
    rod(block,base,contactX,py,-4.6,.43,.26)
    rod(block,steel,contactX,py,-4.34,.34,3.18)
    rod(block,aluminium,contactX,py,-1.16,.385,.22)
    rod(block,black,contactX,py,-.94,.275,.045)
    rod(tips,silver,contactX,py,-1.48,.143,1.13)
    rod(tips,silver,contactX,py,-.35,.195,.24)
    rod(tips,steel,contactX,py,-.11,.193,.11,'Contact face',24,.096)
  }
  function aim(a,x,y,z,off,h,w){
    const half=max(h,w/max(.27,a))*.5
    camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half
    camera.position.set(x+off[0],y+off[1],z+off[2])
    camera.lookAt(x,y,z)
    camera.updateProjectionMatrix()
  }
  function pose(k='verify',f=0,site='bend',aspect=16/9,wide=false){
    const sample=sensorCycle(k,f,site)
    const {offsetMm:dx,stroke,platenMm,liftMm,compressionMm,clearanceMm}=sample
    const bonding=k==='bond'
    const edge=site==='edge'
    wrap(stroke,dx)
    const b=skinPoint(grip,0,stroke)
    pivot.rotation.y=-b.a
    jaw.position.set(grip-datum+span*stroke,0,R)
    land.position.x=dx
    flex.position.z=flexTop+liftMm
    press.visible=bonding
    press.position.z=flexTop+platenMm
    shadow.value.set(dx+offset-17.5,1/(1+liftMm*1.7),b.x,b.z)
    padBacking.position.x=(13.925+dx+37)/2
    padBacking.scale.x=37-13.925-dx
    extension.scale.x=dx+40.28-37
    extension.position.x=37+extension.scale.x/2
    anvil.visible=!bonding
    const height=terminal+adhesive-clearanceMm
    block.position.z=height+compressionMm
    tips.position.z=height
    const cx=dx+contactX
    if(wide){
      aim(aspect,9+.5*dx,0,-6,[29,-134,105],67,99+dx)
    }else if(bonding){
      aim(aspect,dx+14,0,1.8,[-34,-125,70],23,55)
    }else if(f<.176||f>.832){
      aim(aspect,cx-.51,0,-1.95,[140,-58,-43],8.59,10.7)
    }else{
      aim(aspect,edge?9:-2,0,-3.8,[-50,-145,111],32.8,edge?58:44)
    }
    return sample
  }
  pose()
  return {scene,camera,pose}
}
