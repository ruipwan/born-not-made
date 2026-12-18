// Inspection coordinates in millimetres. A -90° view of the real chassis:
// +u is +Y, +v is -X and z=0 is the bottom face of both sockets.
// Sectioning hides material above a plane. No part moves to reveal the bus.
import {hardware} from './bench-hardware.mjs?v=fixed3'
import {bays} from './bench-chassis.mjs'
const {PI, hypot, atan2} = Math
const clamp=x=>Math.min(1,Math.max(0,x))
const phase=(t,a,b)=>{const x=clamp((t-a)/(b-a)); return x*x*x*(10+x*(6*x-15))}
const centres=bays.map(b=>Math.round(b.y+2))
const [A,B]=centres
export const carrierSize={length:132,width:23.4,thickness:.80}
export const carrierScrews=[-40.4,40.4,-13.6,13.6].flatMap(x=>[-8.85,8.85].map(y=>[x,y]))
// Between the pad rows and the rim, interrupted at the connector anchors.
export const returnFences=[[-36,-31.2,-26.4,-21.6,-16.8],[22,19.4,16.8],[36.8,34.4]]
// Common nets stay on L1. A via at the tap takes each service branch
// down to L2. This avoids crossing the analogue pair with digital traces.
const lanes=[
 ['GND',.94,6.15,[[A-2.2,3.75],[A+.2,6.15]],[[B-4.6,6.15],[B-2.2,3.75]]],
 ['VIN',.84,3.55,[[A+2.2,3.75],[A+4.5,3.75],[A+4.7,3.55]],[[B-6.2,3.55],[B-4.7,2.05],[B+.5,2.05],[B+2.2,3.75]]],
 ['SCL',.27,1.06,[[A-2.2,0],[A-.65,1.55],[A+4.65,1.55],[A+5.14,1.06]],[[B-3.26,1.06],[B-2.2,0]]],
 ['SDA',.27,-.56,[[A+2.2,0],[A+4.6,0],[A+5.16,-.56]],[[B-5.4,-.56],[B-4.31,-1.65],[B+.55,-1.65],[B+2.2,0]]],
 ['IO1',.32,-5.93,[[A-2.2,-3.75],[A-.02,-5.93]],[]],
 ['IO2',.32,-3.61,[[A+2.2,-3.75],[A+5.1,-3.75],[A+5.24,-3.61]],[]],
 ['S−',.32,-3.61,[],[[B-4.88,-3.61],[B-4.74,-3.75],[B-2.2,-3.75]]],
 ['S+',.32,-5.93,[],[[B+.02,-5.93],[B+2.2,-3.75]]]
]
const via=([x,y])=>({x,y})
export const carrierNets=lanes.map(([name,width,y,left,right],i)=>{
  const x=[-2.7,-.9,.9,2.7,-6.3,-4.5,4.5,6.3][i]
  const tap=[x,y],header=[x,7.95]
  const paths=[{layer:1,width,points:[...left,tap,...right]},
    {layer:2,width:Math.min(width,.66),points:[tap,header]}]
  const vias=[via(tap),via(header)]
  if(i>=6){
    // The four-contact flex is checked as independent pairs at the station.
    // On this carrier the force/sense branches are deliberately joined.
    const px=i===6?27.5:29.5
    for(const dx of [-.5,.5]){
      const a=[px+dx,y],b=[px+dx,7.95]
      paths.push({layer:2,width:.21,points:[a,b]})
      vias.push(via(a),via(b))
    }
  }
  return {name,width,points:paths[0].points,paths,vias,header,
    lands:[...(left.length?[left[0]]:[]),...(right.length?[right.at(-1)]:[])]}
})
export function carrierPhase(f){
  const cutMm=10.7-10.655*phase(f,.20,.57)
  return {cutMm,stage:f<.20?'modules':f<.57?'section':f<.76?'bus':'breakout'}
}

function environment(T,scene){
  const sky=new T.HemisphereLight(0xf5f5fa,0x74737a,.31)
  sky.position.set(0,0,1)
  scene.add(sky)
  for(const [x,y,z,intensity] of [[-90,-64,145,1.4],[65,160,145,.64],[-160,50,45,.42]]){
    const light=new T.DirectionalLight(0xffffff,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
}
function solids(T,group){
  const instances=new Map()
  const tmp=new T.Object3D()
  const square=new T.BoxGeometry(1,1,1)
  const disc=n=>new T.CylinderGeometry(1,1,1,n).rotateX(PI/2)
  const arc=disc(36),hex=disc(6)
  function add(g,m,x,y,z,w,d,h,a=0){
    if(!instances.has(g))instances.set(g,new Map())
    const map=instances.get(g)
    if(!map.has(m))map.set(m,[])
    tmp.position.set(x,y,z+h*.5)
    tmp.scale.set(w,d,h)
    tmp.rotation.z=a
    tmp.updateMatrix()
    map.get(m).push(tmp.matrix.clone())
  }
  function flush(){
    for(const [g,mats] of instances)for(const [m,matrices] of mats){
      const n=new T.InstancedMesh(g,m,matrices.length)
      matrices.forEach((mx,i)=>n.setMatrixAt(i,mx))
      n.name=m.name
      n.frustumCulled=false
      group.add(n)
    }
    instances.clear()
  }
  return {flush,box:(...a)=>add(square,...a),
    cylinder:(m,x,y,z,r,h,sides=36)=>add(sides===6?hex:arc,m,x,y,z,r,r,h)}
}
function silk(T,group){
  if(typeof document==='undefined')return
  const c=document.createElement('canvas')
  c.width=4096;c.height=768
  const ctx=c.getContext('2d')
  ctx.translate(2048,384)
  ctx.scale(30,-30)
  ctx.fillStyle='#dedad1'
  ctx.strokeStyle='#c8c8c3'
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  function print(text,u,v,s=1){
    ctx.save();ctx.scale(1,-1)
    ctx.font='500 '+s+'px monospace'
    ctx.fillText(text,u,-v)
    ctx.restore()
  }
  ctx.lineWidth=.104
  for(const [i,x] of centres.entries()){
    ctx.strokeRect(x-9,-8.76,18,17.52)
    ctx.fillRect(x-9,8.4,1.7,.36)
    print(i?'J2    AFE':'J1    MCU',x,-7.64,1.12)
  }
  print('BNM   /   CB–02',-23,-9.9,1.38)
  print('J3    SERVICE',0,-8.96,1.06)
  print('J4    SENSOR',28.5,-9.82,1.04)
  print('01',-7.95,7.9,.8)
  for(const net of carrierNets)print(net.name,net.header[0],-7.55,.72)
  for(const [i,x] of [27,28,29,30].entries())print(['F−','S−','S+','F+'][i],x,-8.06,.57)
  const texture=new T.CanvasTexture(c)
  texture.anisotropy=4
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
  const mask=new T.Mesh(new T.PlaneGeometry(c.width/30,c.height/30),mat)
  mask.name='Silk · service pin map'
  mask.position.z=.013
  group.add(mask)
}

function substrate(T,group,cut){
  const {cylinder,box,flush}=solids(T,group)
  function finish(name,color,metalness=.08,roughness=.42){
    const m=new T.MeshStandardMaterial({color,metalness,roughness})
    m.name=name
    return m
  }
  const mask=finish('Graphite resist',0x040707,.12,.47)
  const core=finish('Machined laminate',0x6e6953,.01,.64)
  const plane=finish('Shield below card',0x010202,.04,.66)
  const steel=finish('Countersunk hardware',0x777779,.74,.31)
  const tin=finish('Lead finish',0xb6b7b5,.69,.25)
  const copper=finish('L1 · section copper',0x855938,.7,.34)
  const land=finish('Lands',0xd2b78a,.57,.27)
  const l2=finish('L2 · service takeoff',0x5d4637,.7,.43)
  const dark=finish('Drill bore',0x010101,.05,.69)
  const liner=finish('Socket body',0x030404,.05,.49)
  const bevel=finish('Retainer',0x181b1d,.42,.31)
  const enamel=finish('Moulding',0x8f8b82,.06,.52)
  const satin=finish('Recessed tray',0x23282a,.66,.39)
  function panel(x,y,z,w,d,h,r,m,section=false){
    const path=new T.Shape()
    const a=-w/2,b=w/2,c=-d/2,e=d/2
    path.moveTo(a+r,c);path.lineTo(b-r,c);path.quadraticCurveTo(b,c,b,c+r)
    path.lineTo(b,e-r);path.quadraticCurveTo(b,e,b-r,e)
    path.lineTo(a+r,e);path.quadraticCurveTo(a,e,a,e-r)
    path.lineTo(a,c+r);path.quadraticCurveTo(a,c,a+r,c)
    if(section)for(const [cx,width] of [[0,15.56],[28.5,5.5]]){
      const opening=new T.Path()
      const left=cx-width/2,right=cx+width/2
      opening.moveTo(left,-6.73);opening.lineTo(left,8.68)
      opening.lineTo(right,8.68);opening.lineTo(right,-6.73)
      opening.closePath()
      path.holes.push(opening)
    }
    const g=new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:false,curveSegments:8})
    const n=new T.Mesh(g,m)
    n.position.set(x,y,z);n.name=m.name;group.add(n)
  }
  // The section continues into the casting at its actual chassis boundaries.
  // The large circular relief is the keep-out for the module yaw spindle.
  const housing=new T.Shape()
  housing.moveTo(-75,12);housing.lineTo(69,12)
  housing.quadraticCurveTo(73,12,73,8);housing.lineTo(73,-118)
  housing.quadraticCurveTo(73,-122,69,-122);housing.lineTo(-75,-122)
  housing.quadraticCurveTo(-79,-122,-79,-118);housing.lineTo(-79,8)
  housing.quadraticCurveTo(-79,12,-75,12)
  const shaft=new T.Path();shaft.absarc(2,-55,25,0,2*PI,false)
  housing.holes.push(shaft)
  const plate=new T.Mesh(new T.ExtrudeGeometry(housing,{depth:4.62,bevelEnabled:true,
    bevelThickness:.15,bevelSize:.0,curveSegments:28}),satin)
  plate.name='Chassis section'
  plate.position.z=-6.65
  group.add(plate)
  for(const r of [25.62,26.08,27.42,34.85,35.55,36.18]){
    const ring=new T.Mesh(new T.TorusGeometry(r,.063,6,160),r===35.55?steel:plane)
    ring.position.set(2,-55,-1.875);group.add(ring)
  }
  for(const x of [-73,-67,-31,34,70]){
    for(const y of [-17.42,-38.18]){
      cylinder(plane,x,y,-1.88,1.61,.18)
      cylinder(tin,x,y,-1.70,1.29,.18)
      cylinder(plane,x,y,-1.52,.78,.03,6)
    }
  }
  // A service recess occupies the final 0.80 mm of the 1.88 mm cap plate.
  panel(0,0,-1.88,134,24,1.068,2.4,satin)
  panel(0,0,-.812,132,23.4,.012,1.87,plane)
  panel(0,0,-.765,132,23.4,.73,1.87,core,true)
  panel(0,0,-.036,131.96,23.36,.004,1.86,mask,true)
  function trace(points,m,z,w,h){
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i]
      cylinder(m,x,y,z,w/2,h)
      if(!i)continue
      const [u,v]=points[i-1]
      box(m,(u+x)/2,(v+y)/2,z,hypot(x-u,y-v),w,h,atan2(y-v,x-u))
    }
  }
  // Copper is shown with its top mask omitted. Inspection corridors remove
  // the opaque substrate optically over the short L2 branches.
  for(const n of carrierNets){
    for(const path of n.paths){
      if(path.layer===2){
        trace(path.points,l2,-.80,path.width,.035)
      }else trace(path.points,copper,-.031,path.width,.031)
    }
    for(const {x,y} of n.vias){
      const r=y===7.95?.28:.32
      cylinder(land,x,y,-.032,r,.049)
      cylinder(land,x,y,-.8,r*.68,.783)
      cylinder(dark,x,y,.017,.11,.009)
    }
    for(const [x,y] of n.lands){
      cylinder(land,x,y,-.032,.77,.032)
      cylinder(steel,x,y,0,.45,.035)
      cylinder(tin,x,y,.035,.34,.155)
      cylinder(land,x,y,-.8,.31,.80)
    }
  }
  // Via fences terminate in two separate return strips beneath the edges.
  // Each strip is tied to the ground tap with a via on the ground rail.
  for(const row of returnFences){
    const x=row[0],end=row.at(-1)
    trace([[x,6.15],[x,9.82],[end,9.82]],l2,-.80,.48,.035)
    for(const u of row){
      cylinder(land,u,9.82,-.8,.27,.814)
      cylinder(dark,u,9.82,.014,.12,.012)
    }
    cylinder(land,x,6.15,-.80,.255,.821)
    cylinder(dark,x,6.15,.021,.106,.007)
    trace([[x,9.82],[end,9.82]],copper,-.031,.35,.028)
  }
  for(const [x,y] of carrierScrews){
    cylinder(plane,x,y,-.032,1.78,.092)
    cylinder(steel,x,y,.06,1.34,.23)
    cylinder(bevel,x,y,.29,.83,.059)
    cylinder(tin,x,y,.349,.64,.021)
    cylinder(dark,x,y,.37,.52,.004,6)
    cylinder(plane,x,y,.374,.38,.004,6)
  }
  function connector(x,w,locations){
    const h=.98
    // Front aperture, individual phosphor bronze leaves and side anchors.
    box(liner,x,10.14,0,w,3.46,.115)
    box(bevel,x,8.63,.115,w,.55,h)
    box(enamel,x,10.10,.91,w,3.48,.41)
    box(liner,x,10.70,1.32,w-.72,1.39,.22)
    box(bevel,x,10.55,1.54,w-2.1,.66,.08)
    for(const side of [-1,1]){
      box(enamel,x+side*(w*.5-.39),10.14,.115,.78,3.46,.805)
      box(tin,x+side*(w*.5-.22),9.83,0,.85,2.5,.16)
      box(steel,x+side*(w*.5+.16),9.83,.16,.08,1.99,.8)
    }
    for(const u of locations){
      box(land,u,7.98,-.03,.57,1.28,.062)
      box(tin,u,8.05,.032,.38,1.13,.13)
      box(tin,u,8.56,.15,.32,.18,.39)
      box(land,u,10.02,.49,.32,3.1,.115)
      box(land,u,11.56,.522,.32,.28,.21)
      box(steel,u,8.92,1.32,.36,.46,.047)
    }
  }
  connector(0,15.6,carrierNets.map(n=>n.header[0]))
  connector(28.5,7,[27,28,29,30])
  flush()
  // Small‑scale matte scattering and contact occlusion at the receiver lips.
  // The moving cut changes the occluders, never the positions of the parts.
  for(const m of [mask,copper,plane,satin,l2,land]){
    m.onBeforeCompile=shader=>{
      shader.uniforms.cut=cut
      shader.vertexShader='varying vec3 vBoard;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       vec4 surfaceP=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         surfaceP=instanceMatrix*surfaceP;
       #endif
       vBoard=(modelMatrix*surfaceP).xyz;
       #include <project_vertex>
      `)
      shader.fragmentShader='varying vec3 vBoard; uniform float cut;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
        vec2 q=vBoard.xy;
        float seat=max(0.,max(abs(abs(q.x)-54.),abs(q.y))-11.15);
        float hdr=max(0.,max(abs(q.x)-7.85,abs(q.y-10.1)-1.86));
        float flex=max(0.,max(abs(q.x-28.5)-3.6,abs(q.y-10.1)-1.86));
        float edge=max(0.,max(abs(q.x)-66.,abs(q.y)-11.7));
        float lobes=0.;
        for(int i=0;i<2;i++){
          float d=max(0.,length(abs(q)-vec2(i==0?40.4:13.6,8.85))-1.57);
          lobes+=.74*exp(-d*2.85);
        }
        float a=.69*exp(-seat*.76)*smoothstep(.16,2.5,cut);
        a=max(a,.79*exp(-min(hdr,flex)*1.76));
        a=max(a,lobes);
        if(vBoard.z< -1.80)a=max(a,.77*exp(-edge*.72));
        float n=fract(53.12*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        outgoingLight *= (.955+.09*n)*(1.-a);
        #include <output_fragment>
      `)
    }
  }
  silk(T,group)
}

function sectionedParts(T,group,cut){
  const hardwareSet=hardware(T,true)
  const {cylinder,flush}=solids(T,group)
  const finish=new T.MeshStandardMaterial({color:0xb5a588,roughness:.34,metalness:.61})
  const sleeve=new T.MeshStandardMaterial({color:0x414141,roughness:.43,metalness:.31})
  const plugs=[]
  for(const [i,x] of centres.entries()){
    const key=i?'reader':'core'
    const body=new T.Group()
    body.position.x=x
    body.rotation.z=-PI/2
    body.name=i?'J2 · sensor module':'J1 · controller'
    group.add(body)
    const socket=hardwareSet.socket(body,key+' seat',0,0,1.50)
    socket.scale.setScalar(1)
    socket.userData.seat(1)
    const {g}=hardwareSet.capsule(body,{key,name:i?'Sensor':'Controller'})
    g.scale.setScalar(1)
    g.position.z=10.5
    plugs.push(g,socket)
    for(const n of carrierNets)for(const [u,v] of n.lands){
      if(Math.abs(u-x)>3)continue
      cylinder(sleeve,u,v,.16,.382,1.065)
      cylinder(finish,u,v,.16,.295,1.065)
      // Captive feedthrough runs between the bottom pad and PCBA land.
      cylinder(sleeve,u,v,1.566,.475,5.855)
      cylinder(finish,u,v,1.566,.285,5.855)
    }
  }
  flush()
  const mats=new Map()
  group.traverse(o=>{
    if(!o.isMesh)return
    if(!mats.has(o.material)){
      const m=o.material.clone()
      m.onBeforeCompile=s=>{
        s.uniforms.carrierCut=cut
        const head='varying float zCarrier;\n'
        s.vertexShader=head+s.vertexShader.replace('#include <project_vertex>',`
          vec4 localCarrier=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localCarrier=instanceMatrix*localCarrier;
          #endif
          zCarrier=(modelMatrix*localCarrier).z;
          #include <project_vertex>
        `)
        s.fragmentShader=head+'uniform float carrierCut;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n if (zCarrier>carrierCut) discard;')
      }
      mats.set(o.material,m)
    }
    o.material=mats.get(o.material)
  })
  return plugs
}
export function makeCarrierCell(T){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.4,950)
  scene.background=new T.Color(0x111111)
  camera.up.set(0,0,1)
  environment(T,scene)
  const board=new T.Group(),sockets=new T.Group()
  const cut={value:10.7}
  scene.add(board,sockets)
  substrate(T,board,cut)
  const plugs=sectionedParts(T,sockets,cut)
  const ring=new T.MeshStandardMaterial({color:0x776b54,metalness:.52,roughness:.41})
  const cross=new T.Group()
  scene.add(cross)
  const metal=solids(T,cross)
  for(const n of carrierNets)for(const [x,y] of n.lands)metal.cylinder(ring,x,y,-.003,.29,.005)
  metal.flush()
  function pose(f,aspect){
    const {cutMm}=carrierPhase(f)
    cut.value=cutMm
    sockets.visible=cutMm>.15
    cross.visible=cutMm>.17&&cutMm<7.42
    cross.position.z=cutMm
    const focus=phase(f,.06,.29)-phase(f,.51,.694)
    const end=phase(f,.758,.964)
    const x=54*focus+36*end
    const target=new T.Vector3(x,2*end,Math.max(0,cutMm*.55))
    const width=149-109*focus-98*end
    const minHeight=43-16*focus-19*end
    const dist=Math.max(minHeight,width/aspect)/(.4251)
    const direction=new T.Vector3(-.09,.54+.13*focus,1).normalize()
    camera.position.copy(target).addScaledVector(direction,dist)
    camera.up.set(0,1,0)
    camera.lookAt(target)
    camera.aspect=aspect
    camera.near=Math.max(.1,dist*.25)
    camera.far=dist*2.3
    camera.updateProjectionMatrix()
    return {cutMm}
  }
  scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.material.envMapIntensity=o.material.name==='Graphite resist'?.028:.106})
  pose(0,1.77)
  return {scene,camera,pose,plugs}
}
