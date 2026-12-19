// Read-only view of the same masses, displaced volumes and motion used by
// the solver. Pose samples are in metres. The numbers in the panel are SI.
import {sharedLoad} from './twins-shell.mjs?v=port8'
import {env,heads,immersion} from './hydro.mjs?v=pair2'

const labels={link:'Linkage',yoke:'Yoke',left:'Left drive',right:'Right drive',wrist:'Wrist',base:'Base'}
const round=(n,d=2)=>Number.isFinite(n)?(Math.abs(n)<.5*10**-d?0:n).toFixed(d):'—'
const grams=m=>round(m*1000,m<.01?2:1)
const newtons=f=>round(f,Math.abs(f)<.1?3:2)
const norm=v=>Array.isArray(v)?Math.hypot(...v):Math.abs(v)
const measured=(b,state)=>({mass:b.mass,parts:b.parts,...state,...immersion(b,state)})

// Both bays are already attached to the deck. Priming the successor adds
// mass to a fixed envelope. Its water displacement is independent of fill.
// Gel support acts down on the carrier and up on each supported part.
function dockRow(id,name,load,fill,gelReaction=0){
  const parts=load.parts.map(p=>p.name==='Chamber gel'?{...p,mass:p.mass*fill}:p)
  const mass=parts.reduce((sum,p)=>sum+p.mass,0),weight=mass*env.g
  const {keelWet:displaced,keelEnvelope}=load.volumes
  const buoyancy=displaced*env.waterDensity*env.g
  const reaction=weight+gelReaction-buoyancy
  return {id,name,mass,weight,buoyancy,parts,fluid:'water',contact:'Anchor',
    displaced,fraction:displaced/keelEnvelope,gelReaction,
    normal:Math.max(0,reaction),tieDown:Math.max(0,-reaction)}
}

export function assemblyRows(H,program,J,S){
  const c=S.copy,dry=J?.fixedPort
  const deck=dry?{fluid:'air',level:J.WL}:undefined
  const rows=Object.entries(labels).map(([id,name])=>{
    const state=c.physics[id],model=H[id]
    // A partial print still has every deposited bead under gel. Do not
    // charge the assembly with the entire finished part at the first bead.
    if((id==='link'&&!c.link.ready)||(id==='yoke'&&!c.yokeReady)){
      const a=id==='link',job=a?program.jobs.Linkage:program.mate.job
      const volume=Math.min(job.volume,(a?c:c.mate).fab.volume)
      const mass=model.mass*volume/job.volume
      return {id,name,mass,weight:mass*env.g,buoyancy:volume*env.gelDensity*env.g,
        contact:mass?'Gel':'Waiting',fluid:'gel',displaced:volume,fraction:mass?1:0,
        parts:mass?[{name:'Deposited ink',mass}]:[]}
    }
    return {id,name,...measured(model,state)}
  })
  if(c.pass?.volume){
    const skin=H.bareShell.parts[0],volume=c.pass.volume,mass=skin.mass*volume/skin.volume
    rows.push({id:'print',name:'Tail skins',mass,weight:mass*env.g,fluid:'gel',contact:'Gel',
      buoyancy:volume*env.gelDensity*env.g,displaced:volume,fraction:1,parts:[{name:skin.name,mass}]})
  }
  const dome=c.pass?.dome??(dry?c.soloDome:null)
  if(dome?.print>0&&dome.out<1){
    const mass=dome.dryMass*(1-dome.out),displaced=dome.volume*(1-dome.out)
    rows.push({id:'headPrint',name:'Head skins',mass,weight:mass*env.g,fluid:'gel',
      contact:c.mate.holding==='Head'?'Cup B':'Gel',displaced,fraction:1,
      buoyancy:displaced*env.gelDensity*env.g})
  }
  if(dry){
    // The support envelope can change shape while a part is withdrawn.
    // Recomputing the charge from that outline would add gel at each exit.
    const active=sharedLoad(J,H,program,rows)
    const down=rows.reduce((sum,b)=>sum+(b.fluid==='gel'?b.buoyancy:0),0)
    rows.push(dockRow('head','Shared head',active,1,down))
    if(dome){
      if(c.headJob&&!c.headJob.ready){
        const v=program.shell.volumes
        const parts=[{name:'Sealed lower wall',mass:v.keelMass},{name:'Sealed air',mass:v.keelAir*env.airDensity}]
        rows.push(dockRow('newHead','Next base',{volumes:v,parts},0))
      }else rows.push(dockRow('newHead','New head',program.shell,dome.fill))
    }
  }else if(c.shared)rows.push({id:'head',name:'Shared head',contact:'Glass',
    ...sharedLoad(J,H,program,rows,c.pass?c.level:undefined)})
  if(!dry&&dome?.out>0){
    // Interpolate submerged volume between the two measured endpoints.
    // Material in the departing gel is already accounted for above.
    const {parts,volumes:v}=program.shell
    const {open,out,fill}=dome
    const wet=parts.map((p,i)=>({...p,mass:p.mass*[out,open,fill][i]}))
    const mass=wet.reduce((a,p)=>a+p.mass,0)
    const displaced=out*((1-open)*dome.volume+open*(v.outside-v.inside))+v.gel*fill
    const contact=c.mate.holding==='Head'?'Cup B':dome.lift?'Cuff':'Glass'
    rows.push({id:'newHead',name:'New head',mass,weight:mass*env.g,fluid:'water',contact,
      displaced,parts:wet,buoyancy:displaced*env.waterDensity*env.g})
  }
  if(c.pass?.released){
    // Split the skin across the two media during release. Approximate
    // the emerging fraction by the same fraction of the open shell.
    const {tail,mounted,tailDz,released}=c.pass
    const model=measured(H.bareShell,{p:[0,0,tailDz],...deck})
    for(const k of ['mass','weight','buoyancy','displaced'])model[k]*=released
    model.parts=model.parts.map(({name,mass})=>({name,mass:released*mass}))
    rows.push({id:'newTail',name:'New tail',contact:mounted?'Chassis':tail?'Glass':'Opening',...model})
  }
  for(const [i,m] of (program.kit||[]).entries()){
    rows.push({id:i?'controller':'pump',name:i?'Battery':'Pump',contact:'Bowl',
      ...measured(m,{p:S.tiles[i],fluid:'gel',level:c.level})})
  }
  for(const [id,side,pose] of [['head','A',c],['bHead','B',c.mate]]){
    if(!c.shared){
      const head=J&&pose.level!==env.gelZ?heads(J,pose.level).head:H.head
      rows.push({id,name:'Head '+side,contact:pose.headDz?'Keel':'Cuff',...measured(head,{p:[0,0,pose.headDz||0]})})
    }
    const successor=side==='A'&&S.st.s.g>0
    const shell=c.shared?H.bareShell:H.shell
    const tail=measured(successor?shell:H.tail,deck)
    if(successor){
      const arm=measured(H.pack,{p:J?.base??[-.115,0,.005],...deck})
      for(const k of ['mass','weight','buoyancy','displaced'])tail[k]+=arm[k]
      tail.fraction=tail.displaced/(shell.volume+H.pack.volume)
      tail.parts=tail.parts.concat(arm.parts)
    }
    rows.push({...tail,id:side==='A'?'tail':'bTail',name:'Tail '+side,contact:'Glass'})
  }
  return rows
}

const css=`
  .side.inspection > [aria-label="Readouts"], #forceLedger[hidden] {display:none}
  #forceLedger {font-size:11.5px; font-variant-numeric:tabular-nums}
  #forceLedger .ahead {gap:6px;min-height:30px;height:auto}
  #forceLedger .releases {display:flex;align-items:center;gap:3px;flex-wrap:wrap;padding:0 10px;color:var(--muted)}
  #forceLedger .releases span {margin-right:6px;color:var(--ink)}
  #forceLedger .releases button {font:500 11.5px var(--sans);cursor:pointer;min-height:27px;padding:3px 7px}
  #forceLedger .run {font:11px var(--mono);display:flex;align-items:center;justify-content:space-between;padding:1px 10px}
  #forceLedger .run[hidden] {display:none}
  #forceLedger .ledger {overflow:auto;max-height:52vh;scrollbar-width:thin;padding:0 10px 8px}
  #forceLedger .titles, #forceLedger summary {display:grid;grid-template-columns:1.26fr .77fr .78fr .96fr 1.23fr;gap:2px;align-items:center}
  #forceLedger .titles {position:sticky;top:0;background:#000;z-index:1;font-size:10.5px;line-height:1.25;padding:6px 0;color:var(--muted)}
  #forceLedger summary {list-style:none;cursor:pointer;min-height:25px;padding:3px 0;color:var(--muted)}
  #forceLedger summary::-webkit-details-marker {display:none}
  #forceLedger summary span:first-child::before {content:'+';display:inline-block;width:13px;font-family:var(--mono)}
  #forceLedger details[open] summary span:first-child::before {content:'−'}
  #forceLedger summary span, #forceLedger .titles span {text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #forceLedger :is(summary,.titles) span:first-child {text-align:left}
  #forceLedger summary span:nth-child(n+2):nth-child(-n+4) {font:11.5px var(--mono);color:var(--ink)}
  #forceLedger details:is([open],.held) summary, #forceLedger summary:hover {color:var(--ink)}
  #forceLedger details.held summary span:first-child {font-weight:600}
  #forceLedger .kv {margin:3px 0 9px 13px;font-size:11px}
  #forceLedger .kv dt {overflow-wrap:anywhere}
  #forceLedger .kv dd {white-space:nowrap}
  #forceLedger .hint {margin-top:8px;color:var(--muted);font-size:11px}
  @media (max-width:980px){
    html .app:has(.side.inspection) {grid-template-rows:40px clamp(312px,46svh,490px) auto auto auto}
    #forceLedger .releases button,#forceLedger summary {min-height:32px}
    #forceLedger .ledger {max-height:none}
  }
  @media (max-width:360px){
    #forceLedger .ledger {padding:0 6px 8px}
    #forceLedger summary {font-size:10.5px}
    #forceLedger summary span:first-child::before {width:10px}
    #forceLedger summary span:nth-child(n+2):nth-child(-n+4) {font-size:10.5px}
  }`

function detail(body,capacity){
  const {weight,buoyancy,support,normal,contact,v,drag,drive,parts}=body
  const list=[['Weight minus buoyancy',newtons(weight-buoyancy)+' N']]
  if(body.lipDemand>0)list.push(['Lip support required',newtons(body.lipDemand)+' N · unverified'])
  if(Number.isFinite(body.yieldLimit))list.push(['Gel support limit',newtons(body.yieldLimit)+' N'])
  if(contact?.length>10)list.push(['Contact',contact])
  if(body.fluid==='air')list.push(['Medium','Air above deck'])
  else if(body.mass>0&&Number.isFinite(body.displaced)&&Number.isFinite(body.fraction)){
    const fluid=body.fluid==='gel'?'Gel':'Water'
    list.push([fluid+' displaced',round(body.displaced*1e6,1)+' mL · '+round(100*body.fraction,1)+'%'])
  }
  if(v)list.push(['Velocity along Z',round(v[2],3)+' m/s'])
  if(v&&Number.isFinite(norm(drag)))list.push(['Drag',newtons(norm(drag))+' N'])
  if(body.gelReaction>0)list.push(['Gel reaction on bay',newtons(body.gelReaction)+' N ↓'])
  if(body.tieDown>0)list.push(['Hold-down required',newtons(body.tieDown)+' N ↓'])
  else if(Number.isFinite(normal))list.push(['Floor reaction',newtons(normal)+' N'])
  if(Number.isFinite(drive))list.push(['Horizontal drive',newtons(drive)+' N'])
  if(support>0&&support!==normal)list.push([body.fluid==='gel'?'Gel support limit':'Support force',newtons(support)+' N'])
  if(/^Cup [AB]/.test(contact))list.push(['Cup force limit',newtons(capacity)+' N'])
  for(const p of parts??[])list.push([p.name,grams(p.mass)+' g · '+newtons(p.mass*env.g)+' N'])
  return list
}

// Keep summaries and toggle controls mounted across frames, so mouse,
// touch and keyboard users retain focus while the force values change.
function row(id,capacity){
  const el=document.createElement('details')
  el.dataset.body=id
  el.setAttribute('name','lineage-body')
  el.innerHTML='<summary><span></span><span></span><span></span><span></span><span></span></summary><dl class="kv"></dl>'
  const fields=el.querySelectorAll('summary span'),dl=el.querySelector('dl'),summary=el.querySelector('summary')
  let body
  function expand(){
    if(!el.open)return
    const values=detail(body,capacity)
    if(dl.childElementCount!==values.length*2){
      dl.replaceChildren()
      for(const _ of values)dl.append(document.createElement('dt'),document.createElement('dd'))
    }
    values.flat().forEach((v,i)=>write(dl.children[i],v))
  }
  el.ontoggle=expand
  return {el,show(b,active){
    body=b
    el.classList.toggle('held',active||/^Cup [AB]/.test(b.contact))
    const values=[b.name,grams(b.mass),newtons(b.weight),newtons(b.buoyancy),b.contact||'—']
    fields.forEach((field,i)=>write(field,values[i]))
    summary.title=b.name+' · '+values[4]
    summary.setAttribute('aria-label',b.name+', '+values[1]+' grams, weight '+values[2]+' newtons, buoyancy '+values[3]+' newtons, '+values[4])
    expand()
  }}
}

function write(e,text){ if(e.textContent!==text)e.textContent=text }

export function createLedger(H,program,actions,J){
  const toggle=document.getElementById('forces'),side=document.querySelector('.side')
  const style=document.createElement('style')
  style.textContent=css
  document.head.append(style)
  const panel=document.createElement('section')
  panel.id='forceLedger'
  panel.className='area'
  panel.hidden=true
  panel.setAttribute('aria-label','Force inspection')
  panel.innerHTML=`
    <div class="ahead"><b>Forces</b><span>g = ${env.g} m/s²</span><span class="sp"></span>
      <button type="button" class="btn" id="wireToggle" aria-pressed="false">Colliders</button>
      <button type="button" class="btn" id="closeLedger">Close</button>
    </div>
    <div class="releases" role="group" aria-label="Interrupt suction during transfer">
      <span>Drop test</span>
      <button type="button" data-release="link">Linkage</button>
      <button type="button" data-release="yoke">Yoke</button>
      <button type="button" data-release="left" aria-label="Left drive">Left</button>
      <button type="button" data-release="right" aria-label="Right drive">Right</button>
    </div>
    <div class="run" hidden><span></span><button type="button" class="btn" id="resetDrop">Return</button></div>
    <div class="ledger">
      <div class="titles"><span>Body</span><span>Mass<br>g</span><span>Weight<br>↓ N</span><span>Buoyancy<br>↑ N</span><span>Contact</span></div>
      <div class="bodies"></div>
      <div class="hint">Expand a body for estimated loads and component masses.</div>
    </div>`
  side.prepend(panel)
  toggle.setAttribute('aria-controls',panel.id)
  toggle.setAttribute('aria-expanded','false')
  const $=s=>panel.querySelector(s)
  const wire=$('#wireToggle'),run=$('.run'),table=$('.bodies')
  const releases=panel.querySelectorAll('[data-release]')
  const rows=new Map()
  const dataToggle=J?.fixedPort?document.getElementById('showData'):null
  let last,late,wired=false,openedDetails=false
  function colliders(on){
    wired=on
    wire.setAttribute('aria-pressed',String(on))
    actions.wire(on)
  }
  function open(on){
    // In the fixed studio the entire data column starts hidden. Reveal
    // it with the ledger, and restore the user's layout when closing.
    if(dataToggle){
      const layout=document.documentElement.classList
      if(on&&!layout.contains('details')){
        layout.add('details')
        dataToggle.setAttribute('aria-pressed','true')
        openedDetails=true
      }else if(!on&&openedDetails){
        layout.remove('details')
        dataToggle.setAttribute('aria-pressed','false')
        openedDetails=false
      }
    }
    panel.hidden=!on
    side.classList.toggle('inspection',on)
    toggle.setAttribute('aria-expanded',String(on))
    toggle.setAttribute('aria-pressed',String(on))
    if(!on){
      if(wired)colliders(false)
      if(last?.drop)actions.reset()
    }else if(last)draw()
  }
  dataToggle?.addEventListener('click',()=>{
    if(!panel.hidden&&!document.documentElement.classList.contains('details'))open(false)
  })
  toggle.onclick=()=>open(panel.hidden)
  $('#closeLedger').onclick=()=>{open(false);toggle.focus({preventScroll:true})}
  wire.onclick=()=>colliders(!wired)
  for(const b of releases)b.onclick=()=>actions.drop(b.dataset.release)
  $('#resetDrop').onclick=()=>actions.reset()
  function draw(){
    const {drop}=last
    run.hidden=!drop
    for(const b of releases)b.setAttribute('aria-pressed',String(drop?.key===b.dataset.release))
    if(drop){
      const speed=norm(last.copy?.physics?.[drop.key]?.v)
      write(run.firstElementChild,labels[drop.key]+' · '+round(drop.seconds)+' s · '+round(speed,3)+' m/s')
    }
    write($('.hint'),late?.review||(J?.fixedPort?
      'Only the sealed underside displaces water. Gel retention is assumed. Loads are static estimates.':
      'Expand a body for estimated loads and component masses.'))
    const data=late?.bodies??(last.copy?.physics?assemblyRows(H,program,J,last):[])
    data.forEach((body,i)=>{
      if(!rows.has(body.id))rows.set(body.id,row(body.id,program.capacity))
      const r=rows.get(body.id)
      if(table.children[i]!==r.el)table.insertBefore(r.el,table.children[i]??null)
      r.show(body,drop?.key===body.id)
    })
    while(table.childElementCount>data.length)table.lastElementChild.remove()
  }
  return (S,loads=S.late)=>{
    const testStarted=S.drop&&!last?.drop
    last=S
    late=loads
    if(testStarted&&panel.hidden)open(true)
    else if(!panel.hidden)draw()
  }
}
