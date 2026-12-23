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
import {makeSkin} from './hybrid-skin.mjs?v=bench2'
import {makeLaserCell} from './hybrid-laser.mjs?v=bench2'

export function hybridView(T,R3,TC,rigs,J,line,testShell,study=null,parts=null){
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
  const fixed=!!J.fixedPort
  let parent,next,boards,flex,sensor,carrier
  if(!fixed){
    parent=makeSkin(T,J);next=makeSkin(T,J)
    R3.local.add(parent.group,next.group)
    TC.sites.forEach((site,i)=>{
      const skin=makeSkin(T,J)
      skin.pose(0,line.program.history.rounds[i].parent,1)
      site.group.add(skin.group)
    })
    testShell.gel.visible=false
  }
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
    if(fixed)return
    const first=parent.pose(c.pass?.gate||0,h.parent,1,0,k==='probe'?h.probeStroke:0)
    if(k==='probe')h.fixture=first
    const dome=c.pass?.dome
    next.group.visible=!!dome&&at>=labels.indexOf('bond')
    if(next.group.visible){
      next.group.position.x=dome.dx
      h.fixture=next.pose(k==='verify'?h.gate:0,h.site,k==='bond'?f:1,dome.lift,k==='verify'?h.probeStroke:0)
    }
    TC.offspring.body.visible=k!=='verify'
    testShell.body.visible=k==='verify'
    if(k==='verify'){
      testShell.body.position.x=dome.dx
      testShell.open(h.gate)
    }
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
  if(study)study.lightStage({scene,camera,laser,floor,liquid,back,shell,ceramic,graphite,aluminum})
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
        if(study&&o.userData.electronics)finish=study.finish(finish,o.name)
        copy=new T.Mesh(o.geometry,finish)
        copy.castShadow=!finish.transparent
        copy.receiveShadow=true
        copy.matrixAutoUpdate=false
        copy.renderOrder=o.renderOrder
        pool.set(o,copy)
        scene.add(copy)
      }
      if(coat)copy.material=coat
      else if(study&&material===shell)copy.material=shell
      copy.visible=true
      copy.matrix.copy(o.matrixWorld)
      copy.matrixWorldNeedsUpdate=true
    })
  }
  function inspectFilm(S,wide){
    const {st:{s:{dx},f},k,copy:c}=S,h=c.hybrid,old=k==='probe'
    const skin=old?parent:next
    show((old?TC.common:k==='verify'?testShell:TC.offspring).body.children[0],shell)
    show(skin.group)
    const offset=dx+(old?0:c.pass.dome.dx)
    const place=(t,cam,z)=>look([t[0]+offset,t[1],t[2]],cam,z,true)
    const {terminal,center}=h.fixture
    const narrow=Math.max(1,.9/camera.aspect)
    if(study){study.skinCamera(S,camera,place,terminal,center);return}
    if(wide){
      const y=h.site==='bend'?.076:.097
      place([.442,y,.0805],[.154,-.095,.048],Math.max(1,1.35/camera.aspect))
    }else if(k==='bond'){
      place([.458,center[1]+.006,.0805],[.077,-.068,.023],Math.max(1,1.14/camera.aspect))
    }else if(f<.17||f>.834){
      place([terminal[0]+.002,terminal[1]-.001,.0805],[.031,-.036,.009],narrow)
    }else{
      place(center,[.068,-.036,.017],narrow)
    }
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
    if(study){study.armCamera(S,camera,place,modules[from]);return}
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
  // Keep the deforming mesh and all arm matrices from the physics replay,
  // with only the bodies actually in this shot sent through the wet stage.
  function waterShot(S){
    const {g,dx}=S.st.s,pass=S.copy.pass
    const {veil,pearl,seam}=study.coats
    const opening=S.k==='head_pull'
    const place=(p,o,z=1)=>look([p[0]+dx,p[1],p[2]],o,z)
    const nextX=pass.dome.dx+.24
    function body(group){
      group.children.forEach((m,i)=>{
        if(i===0||i===2)show(m,null,i===0?veil:seam)
      })
    }
    if(opening){
      body(TC.common.body)
      show(parts.tail,null,pearl);show(parts.tailRim,null,seam)
      show(rigs[g].R3.arm,ceramic)
    }
    body(TC.offspring.body)
    if(TC.tail.group.visible){
      show(TC.tail.wall,null,pearl);show(TC.tail.rim,null,seam)
    }
    show(TC.partner.tail.wall,null,pearl);show(TC.partner.tail.rim,null,seam)
    show(TC.partner.rig.R3.arm,ceramic)
    show(rigs[g+1].R3.arm,ceramic)
    if(!opening)show(next.group)
    for(const {g:unit} of plates[g+1])show(unit)
    const x=opening?.24+.64*(nextX-.24):nextX
    floor.position.x=dx+x;floor.scale.set(5,6,1)
    back.visible=false;liquid.visible=false
    study.waterCamera(S,camera,place,x)
  }
  let lastFrame=null
  function render(S,auto,wide=false){
    if(!study&&(!S.st.s.hold||S.drop||(!auto&&(fixed||S.k!=='laser')))){lastFrame=null;return false}
    const {s:{dx},f}=S.st,k=S.k,c=S.copy
    const r=R3.renderer,aspect=R3.camera.aspect
    // The canvas preserves its buffer. A paused inspection only needs
    // another draw after a change of pose, intervention, camera or size.
    const key=[S.st.i,dx,k,f,wide,study?.look,study?.revision,c.hybrid.site,c.pick?.reason,aspect,r.domElement.width,r.domElement.height].join('/')
    if(lastFrame===key)return true
    section(null)
    const clear=r.autoClear,encoding=r.outputEncoding,planes=r.clippingPlanes
    r.outputEncoding=T.sRGBEncoding
    r.setRenderTarget(null)
    r.autoClear=true
    try{
      const isBoard=fixed&&['stack','smt','power'].includes(k)
      if(boards)boards.bed.visible=isBoard
      if(fixed&&['flex','probe','verify','bond','carrier'].includes(k)){
        const cell=k==='flex'?(flex??=makeFlexCell(T)):k==='carrier'?(carrier??=makeCarrierCell(T)):(sensor??=makeSensorCell(T))
        if(!cell.scene.environment)cell.scene.environment=scene.environment
        if(cell===sensor)cell.pose(k,f,c.hybrid.site,aspect,wide)
        else cell.pose(f,aspect)
        r.render(cell.scene,cell.camera)
      }else if(k==='laser'){
        laser.pose(f,c.hybrid.child,aspect)
        if(study)study.photograph(laser.scene,laser.camera,S);else r.render(laser.scene,laser.camera)
      }else{
        for(const copy of pool.values())copy.visible=false
        R3.scene.updateMatrixWorld(true)
        camera.aspect=aspect
        const film=k==='probe'||k==='verify'||k==='bond'
        floor.visible=back.visible=liquid.visible=!film&&!isBoard
        floor.position.set(dx+.18,0,J.tank.zf)
        back.position.set(dx+.12,.33,.26)
        liquid.position.set(dx+.236,0,c.level)
        if(study)floor.scale.set(1,1,1)
        if(study&&!S.st.s.hold)waterShot(S)
        else if(isBoard){boards??=boardCell(T,optical);boards.pose(k,f,wide)}
        else if(film)inspectFilm(S,wide)
        else inspectArm(S,wide)
        if(study)study.photograph(scene,camera,S);else draw()
      }
      lastFrame=key
      return true
    }finally{
      r.setRenderTarget(null);r.autoClear=clear;r.outputEncoding=encoding;r.clippingPlanes=planes
    }
  }
  return {pose,render,invalidate:()=>{lastFrame=null}}
}
