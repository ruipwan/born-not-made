import {stopAt} from './bench-cycle.mjs'

// An inspection is a replay from a supported position. Every explicit seek
// clears temporary faults. No unsafe state can run on to the next stage.
export function inspection({line,tl,params,seek,setAuto,play,at}){
  const $=id=>document.getElementById(id)
  const history=line.program.history
  let fixed=params.get('bench')==='wide',pins=false,hold=false
  const get=()=>at(tl.T)
  const pair=s=>s.key==='core'||s.key==='reader'
  function clear(){
    delete history.fault
    delete history.control
    hold=false;pins=false
    if(!tl.playing)$('play').textContent='Play'
  }
  function inspect(s,action,start){
    const f=start??(action==='leak'?.178:action==='pins'?.689:.69)
    seek(s.d0+f*s.disp)
    if(Object.hasOwn(stopAt,action))history.fault={n:s.n,kind:action}
    if(action==='pins')pins=true
    fixed=false
    setAuto(true)
  }
  function repeat(){
    const {s}=get(),fault=history.fault
    if(!fault)return
    const inSection=pins&&fault.kind==='shim'
    inspect(s,inSection?'pins':'normal',fault.kind==='leak'?.145:inSection?.702:.665)
  }
  $('benchFixed').onclick=()=>{
    fixed=!fixed;pins=false;setAuto(true)
  }
  $('benchPins').onclick=()=>{
    const {s}=get()
    if(!pair(s))return
    if(pins){pins=false;return}
    if(history.fault?.kind==='shim'){pins=true;fixed=false;setAuto(true);return}
    inspect(s,'pins')
    play(true)
  }
  for(const kind of ['leak','shim'])$(kind).onclick=()=>{
    const {s}=get()
    if(!pair(s))return
    if(history.fault?.kind===kind)repeat()
    else inspect(s,kind)
    play(true)
  }
  function launch(){
    const {s,f}=get(),mode=params.get('fault')||params.get('bench')
    if(pair(s)&&(mode==='pins'||Object.hasOwn(stopAt,mode))){
      inspect(s,mode,params.has('f')?Math.min(f,stopAt[mode]??.83):undefined)
      if(mode==='shim'&&params.get('bench')==='pins')pins=true
    }
  }
  function step(){
    const {s,f}=get()
    if(!pair(s)){pins=false;return}
    if(pins&&(f>.86||f<.6))pins=false
    const fault=history.fault
    if(!fault||s.n!==fault.n||f<stopAt[fault.kind]-1e-8)return
    tl.T=s.d0+stopAt[fault.kind]*s.disp
    if(!hold){
      hold=true
      play(false)
      $('play').textContent='Retry'
    }
  }
  function update(S,auto){
    const active=S.st.s.hold&&!S.drop&&!['laser','flex','carrier'].includes(S.k)
    const pick=!!S.copy?.pick
    $('benchTools').hidden=!active
    if(!active)return
    $('benchFixed').setAttribute('aria-pressed',String(fixed&&auto))
    $('benchFixed').textContent=fixed&&auto?'Close view':'Fixed view'
    $('benchPins').hidden=!pick||history.fault?.kind==='leak'
    $('benchPins').setAttribute('aria-pressed',String(pins&&auto))
    for(const key of ['leak','shim']){
      const b=$(key),selected=history.fault?.kind===key
      b.hidden=!pick
      b.setAttribute('aria-pressed',String(selected))
      b.textContent=selected?'Retry without fault':key==='leak'?'Vacuum leak':'0.55 mm gap'
    }
  }
  return {launch,step,clear,update,beforePlay:()=>{if(hold)repeat()},
    view:()=>pins?'section':fixed,rate:()=>pins?.25:1}
}
