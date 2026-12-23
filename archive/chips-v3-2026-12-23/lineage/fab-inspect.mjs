// Isolate the real fixed-port shell without moving the live scene or clock.
import {makeForm} from './fab-form.mjs?v=join1'
import {profileCut} from './profile-cut.mjs?v=join1'
import {waterSection} from './water-section.mjs'
import {shellLayers} from './shell-layers.mjs?v=join1'
export function formInspector(T,R3,J,play,tl){
  const root=document.documentElement
  const canvas=R3.renderer.domElement
  const button=document.getElementById('studio')
  let scene,active=false,run=false,angle=0,pitch=0,dirty=true,drag=null,size=''
  const vp=document.getElementById('vp'),params=new URLSearchParams(location.search)
  const menu=document.createElement('div')
  menu.id='shellViews'
  menu.setAttribute('role','group')
  menu.setAttribute('aria-label','Shell inspection')
  vp.appendChild(menu)
  // Keep every view reachable without wrapping across the drawing.
  Object.assign(menu.style,{gap:'clamp(8px,3vw,20px)',maxWidth:'calc(100% - 32px)',overflowX:'auto'})
  const choices=['Form','Side','Mouth','Water','Layers','Section','Center','Below']
  const titles=['Orbit','Side elevation','Fixed opening','Water level','Horizontal layers','Offset cut through the supporting membrane, 130 mm off centre at the wheel track','Centre cut through the wheel track','Underside and wheel clearance']
  let section,centre,layers,water,mode=0,first=true
  let zoom=1,fingers=new Map(),span=0
  function magnify(amount){
    zoom=Math.max(.68,Math.min(4.5,zoom*amount))
    dirty=true
  }
  const separation=()=>{
    const [a,b]=fingers.values()
    return Math.hypot(a[0]-b[0],a[1]-b[1])
  }
  const mark=()=>Array.from(menu.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
  function view(i){
    fingers.clear();span=0;drag=null
    zoom=i===2?Math.min(2.3,1.17*Math.max(1,1.39*canvas.height/canvas.width)):1
    mode=i
    mark()
    if(active)menu.scrollLeft=menu.children[mode].offsetLeft-16
    if(i===5)section??=profileCut(vp,scene.shape,scene.tail)
    if(i===6)centre??=profileCut(vp,scene.shape,scene.tail,true)
    section?.show(i===5)
    centre?.show(i===6)
    if(i===4)layers??=shellLayers(vp,scene.shape)
    if(i===3)water??=waterSection(vp,scene.shape)
    layers?.show(i===4)
    water?.show(i===3)
    if(i>=3&&i!==7)return
    angle=i===0?0:(i===1||i===7?-Math.PI/2:0)-scene.yaw
    pitch=i===0?0:-scene.pitch+.07
    dirty=true
  }
  choices.forEach((text,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=text
    b.title=titles[i]
    b.onclick=()=>view(i)
    menu.appendChild(b)
  })
  function toggle(show,resume=true){
    if(show===active)return
    active=show
    if(show){
      run=tl.playing
      play(false)
      scene??=makeForm(T,R3.renderer,J)
      const preset=first?params.get('shell'):null
      first=false
      view(Math.max(0,choices.findIndex(c=>c.toLowerCase()===preset)))
      requestAnimationFrame(()=>{if(active)menu.scrollLeft=menu.children[mode].offsetLeft-16})
      if(mode===3&&params.has('rise'))water.setLevel(Number(params.get('rise')))
      if(mode===4&&params.has('z'))layers.setHeight(Number(params.get('z')))
    }else{layers?.show(false);water?.show(false);section?.show(false);centre?.show(false)}
    root.classList.toggle('studio',show)
    button.setAttribute('aria-pressed',String(show))
    button.textContent=show?'Back to Lineage':'Shell'
    R3.controls.enabled=!show
    if(!show&&run&&resume)play(true)
  }
  button.onclick=()=>toggle(!active)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active)toggle(false)
    if(active&&mode<3&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
      angle+=e.key==='ArrowLeft'?-.12:.12
      dirty=true
    }
  })
  canvas.addEventListener('wheel',e=>{
    if(!active||mode>=3||e.ctrlKey)return
    e.preventDefault()
    magnify(Math.exp(-e.deltaY*(e.deltaMode===1?.032:.00155)))
  },{passive:false})
  canvas.addEventListener('pointerdown',e=>{
    if(!active||mode>=3)return
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    if(fingers.size===2)span=separation()
    drag=[e.clientX,e.clientY,angle,pitch]
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!active||mode>=3||!drag||!fingers.has(e.pointerId))return
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    if(fingers.size>1){
      const next=separation()
      if(span>4&&next>4)magnify(next/span)
      span=next
      return
    }
    if(mode!==0){mode=0;mark()}
    angle=drag[2]-(e.clientX-drag[0])*.007
    pitch=Math.max(-.26,Math.min(.95,drag[3]+(e.clientY-drag[1])*.005))
    dirty=true
  })
  for(const name of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(!fingers.delete(e.pointerId))return
    drag=fingers.size===1?[...fingers.values().next().value,angle,pitch]:null
  })
  canvas.addEventListener('dblclick',()=>{if(active)view(0)})
  return {toggle,draw(){
    if(!active)return false
    if(mode>=3&&mode!==7)return true
    const r=R3.renderer,s=canvas.width+'x'+canvas.height
    if(!dirty&&s===size)return true
    const enc=r.outputEncoding,clear=r.autoClear
    scene.camera.zoom=zoom
    scene.pose(canvas.width/canvas.height,angle,pitch,mode===7)
    try{
      r.setRenderTarget(null);r.autoClear=true
      r.outputEncoding=T.sRGBEncoding
      r.render(scene.scene,scene.camera)
      dirty=false;size=s
    }finally{r.outputEncoding=enc;r.autoClear=clear}
    return true
  }}
}
