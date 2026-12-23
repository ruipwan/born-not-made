// Lab-only interventions. A replay starts at a supported pose. Explicit
// timeline seeks leave the fault experiment and restore the nominal build.
import {scanEnd} from './gene-scan.mjs'
export function geneTools({line,tl,params,seek,setAuto,play,at}){
  const el=id=>document.getElementById(id)
  const h=line.program.history
  const tools=document.createElement('div')
  tools.id='geneTools'
  tools.setAttribute('role','group')
  tools.setAttribute('aria-label','Inheritance experiments')
  tools.hidden=true
  el('vp').appendChild(tools)
  let blocked=null
  const here=()=>at(tl.T).s
  function clear(){
    delete h.blind
    delete h.copyOnly
    blocked=null
  }
  const pick=(key,g=here().g)=>line.rounds[g].find(s=>s.key===key)
  function jump(k,g,trial){
    const s=pick(k,g)
    seek(s.d0+.00001)
    if(trial)h[trial]=s.g
    setAuto(true)
  }
  function go(...args){jump(...args);play(true)}
  el('geneStart').onclick=()=>go('scan')
  const button=(id,text,fn)=>{
    const b=document.createElement('button')
    b.className='btn';b.id=id;b.textContent=text;b.onclick=fn
    tools.appendChild(b)
    return b
  }
  const wide=button('scanWide','Whole arm',()=>el('benchFixed').click())
  const erase=button('eraseFile','Erase file',()=>{
    const g=here().g
    h.files[g]=null
    go('scan',g,h.blind===g?'blind':null)
  })
  const block=button('blockReader','Block reader',()=>{
    const g=here().g
    go('scan',g,h.blind===g?null:'blind')
  })
  const test=button('noChange','Copy unchanged',()=>{
    const g=here().g
    go('mutate',g,h.copyOnly===g?null:'copyOnly')
  })
  const check=button('checkGene','Test position',()=>{
    const g=here().g
    go('verify',g,h.copyOnly===g?'copyOnly':null)
  })
  const inherit=button('inheritGene','Next scan',()=>go('scan',here().g+1))
  function launch(){
    const {key,g}=here()
    if(params.get('erase')==='1')h.files[g]=null
    if(key==='scan'&&params.get('fault')==='blind')h.blind=g
    if(['mutate','laser','verify'].includes(key)&&params.get('trial')==='copy'&&h.rounds[g].gene.changed)h.copyOnly=g
  }
  function step(){
    const {s,f}=at(tl.T)
    const blind=h.blind===s.g&&s.key==='scan'
    const bad=h.copyOnly===s.g&&s.key==='verify'
    if(!blind&&!bad)return
    const stop=blind?scanEnd+.016:.52
    if(f<stop-1e-8)return
    tl.T=s.d0+s.disp*stop
    if(!blocked){
      blocked=blind?'scan':'mutate'
      play(false)
      el('play').textContent=blind?'Retry':'Restore mutation'
    }
  }
  function beforePlay(){if(blocked)jump(blocked,here().g)}
  function update(S,auto){
    const k=S.k,g=S.st.s.g,scan=k==='scan',mutate=k==='mutate',write=k==='laser'
    const trial=h.copyOnly===g,repeat=trial&&k==='verify'
    const next=(write||k==='flood')&&!trial&&g<line.rounds.length-1
    el('geneStart').setAttribute('aria-pressed',scan||mutate||write)
    if(scan||mutate||repeat)el('benchTools').hidden=true
    tools.hidden=S.drop||!(scan||mutate||write||repeat||next)
    if(tools.hidden)return
    const full=auto&&el('benchFixed').getAttribute('aria-pressed')==='true'
    wide.hidden=!scan;wide.textContent=full?'Close view':'Whole arm'
    erase.hidden=!scan;erase.textContent=h.files[g]?'Erase file':'File erased'
    erase.disabled=!h.files[g]
    block.hidden=!scan;block.textContent=h.blind===g?'Unblock & retry':'Block reader'
    test.hidden=!(mutate||write||repeat)||!h.rounds[g].gene.changed
    test.textContent=trial?'Restore mutation':'Copy unchanged'
    check.hidden=!mutate&&!write
    inherit.hidden=!next
    inherit.textContent='Watch '+['II','III','IV'][g]+' scan'
  }
  return {launch,step,update,clear,beforePlay}
}
