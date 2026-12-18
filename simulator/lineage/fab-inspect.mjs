// Isolate the real fixed-port shell without moving the live scene or clock.
import {makeForm} from './fab-form.mjs'
export function formInspector(T,R3,J,play,tl){
  const root=document.documentElement
  const canvas=R3.renderer.domElement
  const button=document.getElementById('studio')
  let scene,active=false,run=false,angle=0,pitch=0,dirty=true,drag=null,size=''
  function toggle(show,resume=true){
    if(show===active)return
    active=show
    if(show){
      run=tl.playing
      play(false)
      scene??=makeForm(T,R3.renderer,J)
      angle=pitch=0
      dirty=true
    }
    root.classList.toggle('studio',show)
    button.setAttribute('aria-pressed',String(show))
    button.textContent=show?'Back to Lineage':'Shell'
    R3.controls.enabled=!show
    if(!show&&run&&resume)play(true)
  }
  button.onclick=()=>toggle(!active)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active)toggle(false)
    if(active&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
      angle+=e.key==='ArrowLeft'?-.12:.12
      dirty=true
    }
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!active)return
    drag=[e.clientX,e.clientY,angle,pitch]
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!active||!drag)return
    angle=drag[2]-(e.clientX-drag[0])*.007
    pitch=Math.max(-.26,Math.min(.95,drag[3]+(e.clientY-drag[1])*.005))
    dirty=true
  })
  for(const name of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(name,()=>drag=null)
  canvas.addEventListener('dblclick',()=>{angle=pitch=0;dirty=true})
  return {toggle,draw(){
    if(!active)return false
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
