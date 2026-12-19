// Isolate the real fixed-port shell without moving the live scene or clock.
import {makeForm} from './fab-form.mjs?v=form4'
import {shellLayers} from './shell-layers.mjs'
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
  const choices=['Form','Side','Mouth','Layers']
  let layers,mode=0,first=true
  const mark=()=>Array.from(menu.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
  function view(i){
    mode=i
    mark()
    if(i===3)layers??=shellLayers(vp,scene.shape)
    layers?.show(i===3)
    if(i===3)return
    angle=i===0?0:(i===1?-Math.PI/2:0)-scene.yaw
    pitch=i===0?0:-scene.pitch+.07
    dirty=true
  }
  choices.forEach((text,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=text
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
      if(mode===3&&params.has('z'))layers.setHeight(Number(params.get('z')))
    }else layers?.show(false)
    root.classList.toggle('studio',show)
    button.setAttribute('aria-pressed',String(show))
    button.textContent=show?'Back to Lineage':'Shell'
    R3.controls.enabled=!show
    if(!show&&run&&resume)play(true)
  }
  button.onclick=()=>toggle(!active)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active)toggle(false)
    if(active&&mode!==3&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
      angle+=e.key==='ArrowLeft'?-.12:.12
      dirty=true
    }
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!active||mode===3)return
    drag=[e.clientX,e.clientY,angle,pitch]
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!active||!drag)return
    if(mode!==0){mode=0;mark()}
    angle=drag[2]-(e.clientX-drag[0])*.007
    pitch=Math.max(-.26,Math.min(.95,drag[3]+(e.clientY-drag[1])*.005))
    dirty=true
  })
  for(const name of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(name,()=>drag=null)
  canvas.addEventListener('dblclick',()=>{if(active)view(0)})
  return {toggle,draw(){
    if(!active)return false
    if(mode===3)return true
    const r=R3.renderer,s=canvas.width+'x'+canvas.height
    if(!dirty&&s===size)return true
    const enc=r.outputEncoding,clear=r.autoClear
    scene.pose(canvas.width/canvas.height,angle,pitch)
    try{
      r.setRenderTarget(null);r.autoClear=true
      r.outputEncoding=T.sRGBEncoding
      r.render(scene.scene,scene.camera)
      dirty=false;size=s
    }finally{r.outputEncoding=enc;r.autoClear=clear}
    return true
  }}
}
