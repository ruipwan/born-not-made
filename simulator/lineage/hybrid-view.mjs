import {modules} from './hybrid-program.mjs'
import {makeSkin} from './hybrid-skin.mjs'
import {makeLaserCell} from './hybrid-laser.mjs'

// A cassette is referenced to the plane contacted by the bell, not the
// chip inside it. Its keyed edge registers with the corner of the shoe.
function hardware(T){
  const white=new T.MeshBasicMaterial({color:0xffffff})
  const metal=(color,shine=35)=>new T.MeshPhongMaterial({color,shininess:shine})
  const silver=metal(0xdedede),alloy=metal(0x888888),dark=metal(0x252525),ic=metal(0x101010)
  const lid=new T.MeshPhongMaterial({color:0xeeeeee,transparent:true,opacity:.16,depthWrite:false,shininess:80})
  function part(parent,geometry,material,x,y,z){
    const obj=new T.Mesh(geometry,material)
    obj.position.set(x,y,z)
    obj.userData.electronics=true
    parent.add(obj)
    return obj
  }
  const box=(p,m,x,y,z,w,d,h)=>part(p,new T.BoxGeometry(w,d,h),m,x,y,z)
  const pin=(p,m,x,y,z,r,h)=>part(p,new T.CylinderGeometry(r,r,h,28).rotateX(Math.PI/2),m,x,y,z)
  const group=(name,parent)=>{
    const g=new T.Group()
    g.name=name
    g.scale.setScalar(.001)
    parent.add(g)
    return g
  }
  function plate(p,mat,half,z,h){
    const outline=new T.Shape()
    outline.moveTo(-half,-half+2.8)
    outline.lineTo(-half+2.8,-half)
    outline.lineTo(half,-half)
    outline.lineTo(half,half)
    outline.lineTo(-half,half)
    outline.closePath()
    const geo=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:true,bevelSegments:2,bevelThickness:.12,bevelSize:.16})
    return part(p,geo,mat,0,0,z)
  }
  function socket(parent,name,x,y,z){
    const g=group(name,parent)
    g.position.set(x,y,z)
    // Datum z is the seat under the capsule. The four guides touch only
    // the casing and stay below the optical lid.
    plate(g,dark,11.1,-1.38,1.26)
    for(const sign of [-1,1]){
      box(g,alloy,10.91*sign,0,1.45,.72,14,3.1)
      box(g,alloy,0,10.91*sign,1.45,14,.72,3.1)
      for(const side of [-1,1])pin(g,silver,7.4*sign,7.4*side,-.04,1,.08)
    }
    box(g,silver,-9.78,-9.78,1.18,1.45,1.45,2.36)
    for(const r of [6.3,5.3,4.3])part(g,new T.RingGeometry(r-.42,r,48),silver,0,0,.01)
    return g
  }
  function capsule(parent,def){
    const g=group(def.name+' capsule',parent)
    const cpu=def.key==='core'
    plate(g,alloy,10.32,-8.88,3.35)
    plate(g,dark,10.32,-5.32,2.12)
    plate(g,lid,10.32,-2.97,2.85).renderOrder=10
    const pins=[]
    function traces(x,y,w,d){
      const geo=new T.BoxGeometry(w,d,.13).toNonIndexed().translate(x,y,-2.86)
      pins.push(...geo.attributes.position.array)
    }
    const chip=(x,y,w,d)=>{
      box(g,ic,x,y,-2.07,w,d,1.70)
      pin(g,silver,x-w/2+1,y-d/2+1,-1.20,.32,.12)
      for(const side of [-1,1]){
        for(let i=1;i<w;i++)traces(x+i-w/2,y+side*(d/2+1.12),.29,2.32)
        for(let i=1;i<d;i++)traces(x+side*(w/2+1.12),y+i-d/2,2.32,.29)
      }
    }
    if(cpu)chip(0,0,9,9)
    else {chip(0,-4,7,4);chip(0,4,7,4)}
    for(let i=-3;i<=3;i++)for(const sign of [-1,1])traces(sign*8,i*1.7,1.35,.78)
    const leads=new T.BufferGeometry()
    leads.setAttribute('position',new T.Float32BufferAttribute(pins,3))
    leads.computeVertexNormals()
    part(g,leads,silver,0,0,0)
    const signal=pin(g,white,-7.7,7.7,-2.4,.82,.86)
    return {g,signal}
  }
  return {socket,capsule}
}

export function hybridView(T,R3,TC,rigs,J,line,testShell){
  const {socket,capsule}=hardware(T)
  const laser=makeLaserCell(T)
  const labels=line.rounds[0].map(s=>s.key)
  const plates=rigs.map((rig,i)=>modules.map(m=>{
    const base=rig.ORG.base
    const local=[m.seat[0]-.24,m.seat[1]-.036,m.seat[2]-J.base[2]]
    socket(base,m.name+' seat',local[0],local[1],local[2]-.009)
    const tray=i?socket(R3.scene,m.name+' tray',m.stock[0]+(i-1)*line.stride,m.stock[1],m.stock[2]-.009):null
    return {m,base,local,tray,...capsule(base,m)}
  }))
  const parent=makeSkin(T,J),next=makeSkin(T,J)
  R3.local.add(parent.group,next.group)
  TC.sites.forEach((site,i)=>{
    const skin=makeSkin(T,J)
    skin.pose(0,line.program.history.rounds[i].parent,1)
    site.group.add(skin.group)
  })
  testShell.gel.visible=false
  function pose(S){
    const {s,f}=S.st,{g}=s,c=S.copy,h=c.hybrid,k=S.k,at=labels.indexOf(k)
    for(const [i,pair] of plates.entries())for(const {m,g:unit,signal,local,base} of pair){
      const current=i===g+1
      const seated=i<=g||current&&(at>labels.indexOf(m.key)||k===m.key&&f>=.8)
      const root=seated?base:R3.scene
      if(unit.parent!==root)root.add(unit)
      if(seated)unit.position.set(...local)
      else {
        unit.position.set(...(current&&k===m.key?c.pick.position:m.stock))
        unit.position.x+=(i-1)*line.stride
      }
      signal.visible=i<=g||current&&(at>labels.indexOf('boot')||
        k==='boot'&&f>(m.key==='core'?.15:.55))
    }
    parent.pose(c.pass?.gate||0,h.parent,1)
    const dome=c.pass?.dome
    next.group.visible=!!dome&&at>=labels.indexOf('bond')
    if(next.group.visible){
      next.group.position.x=dome.dx
      next.pose(k==='verify'?h.gate:0,h.site,k==='bond'?f:1,dome.lift)
    }
    TC.offspring.body.visible=k!=='verify'
    testShell.body.visible=k==='verify'
    if(k==='verify'){
      testShell.body.position.x=dome.dx
      testShell.open(h.gate)
    }
  }

  // The macro camera uses the same posed meshes, with the tank wall
  // omitted. A second draw list keeps the refraction pass and all original
  // materials intact when switching between automatic and orbit views.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.002,1)
  camera.up.set(0,0,1)
  scene.background=new T.Color(0x010101)
  const sun=new T.DirectionalLight(0xffffff,1.18)
  sun.position.set(.85,-.7,1.5)
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-.42,right:.42,top:.42,bottom:-.42,near:.4,far:2.6})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00015
  sun.shadow.normalBias=.00032
  scene.add(sun.target)
  const edge=new T.DirectionalLight(0xffffff,.6)
  edge.position.set(-.7,1.3,.75)
  scene.add(new T.AmbientLight(0xffffff,.38),sun,edge)
  const shell=new T.MeshPhongMaterial({color:0x868686,side:T.DoubleSide,shininess:15})
  const clay=new T.MeshPhongMaterial({color:0xbabab9,shininess:34,side:T.DoubleSide})
  const inset=new T.MeshPhongMaterial({color:0x696969,shininess:47,side:T.DoubleSide})
  const floor=new T.Mesh(new T.PlaneGeometry(.90,.78),new T.MeshPhongMaterial({color:0x090909,shininess:5}))
  const contact=new T.Mesh(new T.PlaneGeometry(.4,.32),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){vec2 q=abs(v-.5);float a=smoothstep(.15,.35,length(q));gl_FragColor=vec4(0.,0.,0.,.8*(1.-a));}'
  }))
  floor.receiveShadow=true
  scene.add(floor,contact)
  const pool=new Map()
  function show(node,material){
    node.traverseVisible(o=>{
      if(!o.isMesh)return
      let copy=pool.get(o)
      if(!copy){
        copy=new T.Mesh(o.geometry,o.userData.electronics?o.material:material||o.material)
        copy.castShadow=material!==shell&&!copy.material.transparent
        copy.receiveShadow=material!==shell
        copy.matrixAutoUpdate=false
        copy.renderOrder=o.renderOrder
        pool.set(o,copy)
        scene.add(copy)
      }
      copy.visible=true
      copy.matrix.copy(o.matrixWorld)
      copy.matrixWorldNeedsUpdate=true
    })
  }
  function frame(point,offset,scale=1){
    const t=new T.Vector3(...point)
    camera.position.copy(t).addScaledVector(new T.Vector3(...offset),scale)
    camera.lookAt(t)
    camera.updateProjectionMatrix()
  }
  function render(S,auto){
    if(!S.st.s.hold||S.drop||(!auto&&S.k!=='laser'))return false
    const {s:{g,dx},f}=S.st,k=S.k,c=S.copy,h=c.hybrid
    const r=R3.renderer,aspect=R3.camera.aspect
    const clear=r.autoClear,encoding=r.outputEncoding
    r.outputEncoding=T.sRGBEncoding
    r.setRenderTarget(null)
    r.autoClear=true
    if(k==='laser'){
      laser.pose(f,h.child,aspect)
      r.render(laser.scene,laser.camera)
    }else{
      for(const copy of pool.values())copy.visible=false
      R3.scene.updateMatrixWorld(true)
      camera.aspect=aspect
      const narrow=Math.max(1,.94/aspect)
      const film=k==='probe'||k==='verify'||k==='bond'
      sun.castShadow=!film
      if(!film){
        sun.position.set(dx+.56,-.58,1.40)
        sun.target.position.set(dx+.15,.0,0)
        r.shadowMap.needsUpdate=true
      }else{
        sun.position.set(dx+.85,-.7,1.5)
        sun.target.position.set(dx,0,0)
      }
      floor.visible=contact.visible=!film
      floor.position.set(dx+.21,0,J.tank.zf)
      contact.position.set(dx+.24,.032,J.tank.zf+.0001)
      if(film){
        const old=k==='probe',skin=old?parent:next,attach=k==='bond'?f:1
        show((old?TC.common:k==='verify'?testShell:TC.offspring).body.children[0],shell)
        show(skin.group)
        const t=skin.center(h.gate,h.site,Math.max(.28,attach))
        t[0]+=dx+(old?0:c.pass.dome.dx)
        frame(t,[.085,-.052,.026],narrow)
      }else{
        const pair=plates[g+1]
        if(k!=='boot')show(rigs[g].R3.arm,clay)
        show(rigs[g+1].R3.arm,inset)
        for(const {tray,g:unit} of pair){show(tray);show(unit)}
        if(k==='boot'){
          frame([dx+.185,.034,.106],[-.154,-.024,.154],Math.max(1,1.56/aspect))
        }else{
          const p=c.pick.position.slice()
          p[0]+=dx
          p[2]+=.009
          const span=Math.sin(Math.PI*Math.max(0,Math.min(1,(f-.285)/.49)))**2
          const wide=1-Math.min(1,f/.24)
          const scale=.97+1.05*span+4*wide*wide*(3-2*wide)
          p[0]-=.018*wide
          p[2]+=.084*wide*wide*(3-2*wide)
          frame(p,[-.086,k==='core'||f<.47?-.098:.098,.058],scale*narrow)
        }
      }
      r.render(scene,camera)
    }
    r.autoClear=clear
    r.outputEncoding=encoding
    return true
  }
  return {pose,render}
}
