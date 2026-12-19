import {makeCarrierCell} from './fab-carrier.mjs'
import {boardCell} from './fab-board.mjs'
import {makeFlexCell} from './fab-flex.mjs'
import {makeSensorCell} from './fab-sensor.mjs'
import {contactSection} from './bench-section.mjs'
import {modules,phase} from './bench-cycle.mjs'
import {mountHousing,feedLift,trayDrop} from './bench-chassis.mjs'
import {hardware} from './bench-hardware.mjs?v=fixed3'
import {fitWrist} from './bench-wrist.mjs'
import {optics} from './bench-optics.mjs'
import {makeLaserCell} from './gene-laser.mjs'
import {buildScanner} from './gene-scan.mjs'

export function hybridView(T,R3,TC,rigs,J,line,_shell,_study,parts){
  const {socket,capsule}=hardware(T,J.fixedPort)
  const laser=makeLaserCell(T)
  const labels=line.rounds[0].map(s=>s.key)
  const wrists=[...rigs,TC.partner.rig].map(rig=>fitWrist(T,rig,J))
  const plates=rigs.map((rig,i)=>{
    mountHousing(T,rig)
    return modules.map(m=>{
      const base=rig.ORG.base
      const local=[m.seat[0]-.24,m.seat[1]-.036,m.seat[2]-J.base[2]]
      const shoe=socket(base,m.name+' seat',local[0],local[1],local[2]-.009)
      const x=m.stock[0]+(i-1)*line.stride
      const tray=i?socket(R3.scene,m.name+' tray',x,m.stock[1],m.stock[2]-.009):null
      const lift=i?feedLift(T,R3.scene,x,m.stock[1],J.tank.zf,m.stock[2]):null
      return {m,base,local,tray,lift,shoe,...capsule(base,m)}
    })
  })
  // This module runs exclusively in the fixed-port Lineage lab.
  const scanners=rigs.map(rig=>buildScanner(T,rig,J))
  function mountReaders(S) {
    const {s:{g}}=S.st,{scan,hybrid:h,pass}=S.copy
    // The child's strip rides on its own unfurled tail. On the next
    // round the same rig and reader become the parent in that bay.
    scanners.forEach((kit,i)=>{
      const born=i===g+1&&!!pass?.tail&&(pass.kf<0||pass.kf>=129||pass.kf==null)
      const host=born?TC.tail.group:rigs[i].R3.arm
      if(kit.skin.parent!==host)host.add(kit.skin)
      kit.skin.visible=i<=g||born
      const site=i===g+1?h.child:i<=g?line.program.history.rounds[i].parent:null
      if(kit.skin.visible)kit.pose(i===g?scan:null,site)
    })
  }
  let boards,flex,sensor,carrier
  function pose(S){
    const {s,f}=S.st,{g}=s,c=S.copy,h=c.hybrid,k=S.k,at=labels.indexOf(k)
    for(const [j,set] of wrists.entries())set(j===g?c.pick?.compression||0:0)
    for(const [i,pair] of plates.entries())for(const {m,g:unit,signal,local,base,tray,lift,shoe} of pair){
      const current=i===g+1
      const moving=current&&k===m.key
      const seated=i<=g||current&&(at>labels.indexOf(m.key)||moving&&c.pick.locked)
      const root=seated?base:R3.scene
      if(unit.parent!==root)root.add(unit)
      if(seated)unit.position.set(...local)
      else {
        unit.position.set(...(moving?c.pick.position:m.stock))
        unit.position.x+=(i-1)*line.stride
      }
      if(tray){
        const down=i<=g?1:current?h.cassetteDown:0
        lift.pose(down)
        tray.position.z=m.stock[2]-.009-down*trayDrop
      }
      shoe.userData.seat(moving?c.pick.travelFraction:seated?1:0)
      signal.visible=i<=g||current&&(at>labels.indexOf('boot')||
        k==='boot'&&f>(m.key==='core'?.15:.55))
    }
    mountReaders(S)
  }

  // Actual world matrices, including the wrist, keep the same identities
  // across the macro camera, the chamber view and the subsequent build.
  const optical=optics(T,R3.renderer)
  const {scene,camera,look,draw}=optical
  const section=contactSection(T,scene)
  const gray=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
  const shell=gray(0x737373,.57,.03),ceramic=gray(0xbababa,.43,.12)
  const graphite=gray(0x303030,.41,.43),aluminum=gray(0x838483,.33,.69)
  const floor=new T.Mesh(new T.PlaneGeometry(1.03,.79),gray(0x242424,.34,.51))
  floor.receiveShadow=true
  scene.add(floor)
  const liquid=new T.Mesh(new T.PlaneGeometry(.40,.302),new T.MeshPhysicalMaterial({
    color:0x161616,roughness:.085,transparent:true,opacity:.32,clearcoat:1,clearcoatRoughness:.055,depthWrite:false}))
  liquid.renderOrder=17;scene.add(liquid)
  // Neutral back wall of the inspection area, below the viewing port.
  const back=new T.Mesh(new T.PlaneGeometry(1.2,.55),gray(0x151515,.7))
  back.rotation.x=Math.PI/2
  scene.add(back)
  const pool=new Map()
  function show(node,material,coat=null){
    node.traverseVisible(o=>{
      if(!o.isMesh||o.userData.metrology)return
      let copy=pool.get(o)
      if(!copy){
        let finish=o.material
        if(!o.userData.electronics&&material){
          const shape=o.geometry.parameters
          finish=material===shell?shell:shape?.radiusTop?aluminum:
            o.material.color?.r<.12?graphite:material
        }
        copy=new T.Mesh(o.geometry,finish)
        copy.castShadow=!finish.transparent
        copy.receiveShadow=true
        copy.matrixAutoUpdate=false
        copy.renderOrder=o.renderOrder
        pool.set(o,copy)
        scene.add(copy)
      }
      if(coat)copy.material=coat
      copy.visible=true
      copy.matrix.copy(o.matrixWorld)
      copy.matrixWorldNeedsUpdate=true
    })
  }
  function inspectArm(S,wide){
    const {st:{s:{g,dx},f},k,copy:c}=S
    const pair=plates[g+1],narrow=Math.max(1,.93/camera.aspect)
    const place=(p,o,z=1)=>look([p[0]+dx,p[1],p[2]],o,z)
    if(k!=='boot'||wide)show(rigs[g].R3.arm,ceramic)
    // Surface finish belongs to a part. A direct seek to II must match
    // arriving there after watching the same chassis as the child.
    show(rigs[g+1].R3.arm,ceramic)
    for(const {tray,lift,g:unit} of pair){show(lift.g);show(tray);show(unit)}
    const from=k==='reader'?1:0
    if(wide==='section'&&c.pick){
      const m=modules[from]
      const t=[m.seat[0],m.seat[1]-.00267,m.seat[2]-.009]
      R3.renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-t[1])]
      section([dx+t[0],t[1],t[2]],c.pick.seatState.gasketCompressionMm,(c.pick.position[2]-m.seat[2])*1000)
      place([t[0],t[1],t[2]+.00072],[0,-.0175,.00055],Math.max(1,1.53/camera.aspect))
      return
    }
    if(wide){
      place([.102,-.006,.134],[.084,-.565,.337],Math.max(1,1.32/camera.aspect))
      return
    }
    if(k==='boot'){
      // From the free side of the chassis, with the parked wrist clear.
      place([.185,.032,.096],[-.097,-.006,.187],Math.max(1,1.54/camera.aspect));return
    }
    const {stock,seat}=modules[from]
    const sign=from?1:-1
    const nearSeat=[seat[0]-.003,seat[1],seat[2]-.00565]
    if(f<.123){
      place([.112,-.013,.132],[.072,-.471,.286],Math.max(1,1.34/camera.aspect))
    }else if(f<.333){
      place([stock[0],stock[1],stock[2]+.005],[-.043,-.056,.024],narrow)
    }else if(f<.664){
      // Fixed overview of the traverse. Both the tray and the landing
      // remain in frame. No camera motion is coupled to gripper motion.
      place([.14,(stock[1]+seat[1])/2,.119],[-.101,-.226,.207],Math.max(1,1.46/camera.aspect))
    }else if(f<.729){
      place([seat[0],seat[1],seat[2]+.006],[-.047,sign*.041,.052],narrow)
    }else if(f<.856){
      // Looking into the open side of the real pocket. Show the catch
      // returning behind the heel and the seal disappearing under load.
      place(nearSeat,[-.030,sign*.008,.0065],narrow)
    }else{
      place([seat[0],seat[1],seat[2]+.002],[-.031,sign*.021,.055],narrow)
    }
  }
  const veil=new T.MeshPhongMaterial({color:0xe2e4e5,specular:0xffffff,shininess:60,
    opacity:.19,transparent:true,depthWrite:false,side:T.DoubleSide})
  const pearl=veil.clone(),seam=veil.clone()
  pearl.opacity=.43;seam.opacity=.55
  const coats={veil,pearl,seam}
  const arch=node=>{
    coats.veil.map=node.outer.material.map
    coats.veil.bumpMap=node.outer.material.bumpMap
    coats.veil.bumpScale=.00039
    show(node.outer,null,coats.veil);show(node.rim,null,coats.seam)
    for(const o of node.body.children)if(o.userData.keel)show(o,null,o.material)
  }
  function hull(wall,rim){show(wall,null,coats.pearl);show(rim,null,coats.seam)}
  function scanShot(S,wide){
    const {s:{g,dx},f}=S.st
    const place=(t,d,z=1)=>look([dx+t[0],t[1],t[2]],d,z,true)
    const ratio=Math.max(1,1.38/camera.aspect)
    const context=wide||f<.236||f>.80
    show(rigs[g].R3.arm,ceramic)
    // The same optical sensor stays on the wrist across the two edits.
    // During the pass only the foreground wall is removed for inspection.
    floor.position.x=dx;floor.position.z=J.tank.zf-.092
    floor.scale.set(3.2,3.2,1)
    back.visible=liquid.visible=false
    if(context){
      hull(parts.tail,parts.tailRim)
      arch(TC.common)
      place([.002,-.018,.111],[.35,-1.056,.46],ratio)
    }else{
      const [x,y,z]=S.copy.scan.datum
      if(f>=.49&&f<=.80)place([x+.005,y,z],[-.009,-.038,.066],Math.max(1,1.25/camera.aspect))
      else place([x+.008,y+.001,z+.016],[-.046,-.126,.079],Math.max(1,1.10/camera.aspect))
    }
  }
  let lastFrame=null
  function render(S,auto,wide=false){
    if(!S.st.s.hold||S.drop||!auto){lastFrame=null;return false}
    const {s:{dx},f}=S.st,k=S.k,c=S.copy
    const r=R3.renderer,aspect=R3.camera.aspect
    // The canvas preserves its buffer. A paused inspection only needs
    // another draw after a change of pose, intervention, camera or size.
    const key=[S.st.i,dx,k,f,wide,c.scan?.blocked,c.hybrid.gene?.targetMm,c.hybrid.site,c.pick?.reason,aspect,r.domElement.width,r.domElement.height].join('/')
    if(lastFrame===key)return true
    section(null)
    const clear=r.autoClear,encoding=r.outputEncoding,planes=r.clippingPlanes
    r.outputEncoding=T.sRGBEncoding
    r.setRenderTarget(null)
    r.autoClear=true
    try{
      const isBoard=['stack','smt','power'].includes(k)
      if(boards)boards.bed.visible=isBoard
      if(['flex','probe','verify','bond','carrier'].includes(k)){
        const cell=k==='flex'?(flex??=makeFlexCell(T)):k==='carrier'?(carrier??=makeCarrierCell(T)):(sensor??=makeSensorCell(T))
        if(!cell.scene.environment)cell.scene.environment=scene.environment
        if(cell===sensor)cell.pose(k,f,c.hybrid.site,aspect,wide)
        else cell.pose(f,aspect)
        r.render(cell.scene,cell.camera)
      }else if(k==='laser'||k==='mutate'){
        laser.poseGene(k,f,c.hybrid.gene,aspect)
        r.render(laser.scene,laser.camera)
      }else{
        for(const copy of pool.values())copy.visible=false
        R3.scene.updateMatrixWorld(true)
        camera.aspect=aspect
        floor.visible=back.visible=liquid.visible=!isBoard
        floor.position.set(dx+.18,0,J.tank.zf)
        back.position.set(dx+.12,.33,.26)
        liquid.position.set(dx+.236,0,c.level)
        floor.scale.set(1,1,1)
        if(k==='scan')scanShot(S,wide)
        else if(isBoard){boards??=boardCell(T,optical);boards.pose(k,f,wide)}
        else inspectArm(S,wide)
        draw()
      }
      lastFrame=key
      return true
    }finally{
      r.setRenderTarget(null);r.autoClear=clear;r.outputEncoding=encoding;r.clippingPlanes=planes
    }
  }
  return {pose,render,invalidate:()=>{lastFrame=null}}
}
