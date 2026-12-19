// Centre-plane section through the same two housings used in the tank.
// A water-level sweep is local to this drawing. It never changes a rig,
// a collider, the gel level or the transform of an opening.
import {sectionRings} from './shell-layers.mjs?v=port5'
import {dock,waterCheck} from './port-keel.mjs'

export function longitudinal({v,i}){
  // Permute a copy, leaving renderer-owned attributes untouched.
  const copy=new Float64Array(v.length)
  for(let k=0;k<v.length;k+=3){
    copy[k]=v[k]
    copy[k+1]=v[k+2]
    copy[k+2]=v[k+1]
  }
  return sectionRings({v:copy,i},0)
}
const mm=x=>Math.round(x*1e6)/1e3
const point=([x,z])=>mm(x)+' '+mm(-z)
const trace=r=>'M'+r.map(point).join('L')
const polygon=r=>trace(r)+'Z'
const decimal=x=>Math.round(1000*x)+' mm'

// A faint far-side elevation connects the crown to the glass. This is a
// projection only. The two bright cuts always come from mesh intersections.
function elevation(shape){
  const n=shape.sectionSize,v=shape.v,cols=1+shape.outer/(6*(n-1))
  if(!Number.isInteger(n)||!Number.isInteger(cols)||n<3)return ''
  const side=Math.floor(n/2)+1
  const row=(i,j)=>[v[3*(i*n+j)],v[3*(i*n+j)+2]]
  const course=i=>Array.from({length:side},(_,j)=>row(i,j))
  const cap=Array.from({length:cols},(_,i)=>row(i,side-1))
  return polygon([...course(0),...cap,...course(cols-1).reverse()])
}
export function waterGauge(offset){
  const delta=Math.max(-50,Math.min(55,Math.round(offset)))
  const state=waterCheck(delta)
  return {...state,delta,status:state.wet?'Water reaches the opening':
    state.spill?'Wave crest reaches the opening':'Opening above the crest'}
}
const style=`
.waterSection{position:absolute;inset:0;z-index:4;container-type:size;background:#090909;color:#f0f0f0;
  font:400 14px/1.45 var(--sans,system-ui);font-variant-numeric:tabular-nums}
.waterSection[hidden]{display:none!important}
.waterSection .ws-layout{position:absolute;inset:6% 7% max(64px,7%) 6%;display:grid;grid-template-columns:minmax(0,1fr) clamp(220px,24%,285px);gap:6%;align-items:center}
.waterSection .ws-cut{display:block;width:100%;height:100%;min-height:0;cursor:ns-resize;touch-action:none}
.waterSection .ws-cut path{stroke-linejoin:round;vector-effect:non-scaling-stroke}
.waterSection .ws-legend{min-width:0;color:#a8a8a8}
.waterSection .ws-legend strong{display:block;font-weight:500;font-size:16px;color:#eee;margin-bottom:8px}
.waterSection .ws-legend p{margin:0}
.waterSection .ws-reading{display:flex;justify-content:space-between;gap:4px}
.waterSection .ws-reading output{color:#f1f1f1}
.waterSection .ws-tune{margin-top:24px}
.waterSection input[type=range]{display:block;appearance:none;background:transparent;margin:1px 0;width:100%;height:33px;cursor:ew-resize;accent-color:#eee}
.waterSection input[type=range]::-webkit-slider-runnable-track{height:1px;background:#868686}
.waterSection input[type=range]::-webkit-slider-thumb{appearance:none;width:13px;height:13px;background:#e6e6e6;border-radius:50%;margin-top:-6px}
.waterSection input[type=range]::-moz-range-track{height:1px;background:#868686}
.waterSection input[type=range]::-moz-range-thumb{border:none;width:13px;height:13px;border-radius:50%;background:#e6e6e6}
.waterSection .ws-control{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:12px}
.waterSection button{font:inherit;padding:3px 0;color:#eee;border:none;background:none;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.waterSection .ws-note{font-size:12px;color:#a2a2a2}
@container (max-width:720px) or (max-aspect-ratio:1/1){
  .waterSection .ws-layout{inset:4% 6% 64px;grid-template-columns:100%;grid-template-rows:minmax(0,1fr) auto;gap:4%}
  .waterSection .ws-legend{display:grid;grid-template-columns:1fr 1fr;gap:7%;align-items:center;font-size:12px}
  .waterSection .ws-legend strong{font-size:14px}
  .waterSection .ws-tune{margin:0}
  .waterSection .ws-control,.waterSection .ws-note{font-size:11px}
}
@container (max-width:475px){
  .waterSection .ws-legend{display:block}
  .waterSection .ws-tune{margin-top:9px}
  .waterSection .ws-legend strong{margin-bottom:3px}
}`

export function waterSection(vp,shape){
  const shell=longitudinal(shape),keel=longitudinal(shape.keel)
  const root=document.createElement('div')
  root.className='waterSection'
  root.hidden=true
  const floor=mm(-dock.deck),glass=mm(dock.glass),low=mm(-dock.bottom)+44
  const left=-160,right=640
  const outer=keel.reduce((a,b)=>Math.min(...a.map(p=>p[1]))<Math.min(...b.map(p=>p[1]))?a:b)
  const plates='M'+left+' '+floor+'H20v'+glass+'H'+left+'ZM460 '+floor+'H'+right+'v'+glass+'H460Z'
  const shellPath=shell.map(polygon).join(''),keelPath=keel.map(polygon).join('')
  const h=Math.max(...shell.flat().map(p=>mm(p[1])))+28
  root.innerHTML=`<style>${style}</style>
    <div class="ws-layout">
      <svg class="ws-cut" role="img" aria-label="Centre section through the upper membrane, lower double wall, glass deck and outside water" viewBox="${left} ${-h} 800 ${low+h}">
        <path d="${elevation(shape)}" fill="#151515" stroke="#545454"/>
        <path d="${shellPath}" fill="#666" stroke="#eee" stroke-width="1.25" fill-rule="evenodd"/>
        <path class="ws-water" fill="#263337"/>
        <path class="ws-still" stroke="#a6bbc0" fill="none"/>
        <path class="ws-wave" stroke="#a6bbc0" opacity=".7" stroke-dasharray="4 4" fill="none"/>
        <path d="${plates}" fill="#373737" stroke="#b6b6b6"/>
        <path d="${polygon(outer)}" fill="#101010" stroke="none"/>
        <path d="${keelPath}" fill="#737373" stroke="#eeeeee" stroke-width="1.1" fill-rule="evenodd"/>
        <path class="ws-over" fill="#516974" fill-opacity=".7"/>
        <path d="M${left} ${floor}H${right}" stroke="#ededed"/>
        <path d="M${left} ${mm(-dock.bottom)}H${right}" stroke="#536064"/>
        <path class="ws-gap" fill="none" stroke="#f6f6f6" stroke-width="1.2"/>
      </svg>
      <div class="ws-legend">
        <div aria-live="polite"><strong></strong>
          <div class="ws-reading"><span>Freeboard</span><output class="ws-free"></output></div>
          <div class="ws-reading"><span>Crest clearance</span><output class="ws-crest"></output></div>
          <p class="ws-note">Dashed line · ${decimal(dock.wave)} wave allowance</p>
        </div>
        <div class="ws-tune">
          <label class="ws-reading"><span>Water level shift</span><output class="ws-shift"></output></label>
          <input type="range" aria-label="Diagnostic water level shift in millimetres" min="-50" max="55" step="1" value="0">
          <div class="ws-control"><span>Diagnostic only</span><button type="button">Reset</button></div>
        </div>
      </div>
    </div>`
  vp.appendChild(root)
  const find=q=>root.querySelector(q)
  const graph=find('svg'),slider=find('input')
  const path=(q,d)=>find(q).setAttribute('d',d)
  function setLevel(delta){
    if(!Number.isFinite(delta))return
    const s=waterGauge(delta),y=mm(-s.water),crest=y-mm(dock.wave)
    const surface=Math.max(y,floor)
    slider.value=s.delta
    slider.setAttribute('aria-valuetext',s.delta+' mm from nominal water level')
    find('.ws-shift').textContent=(s.delta>0?'+':'')+s.delta+' mm'
    find('.ws-free').textContent=decimal(s.freeboard)
    find('.ws-crest').textContent=decimal(s.clearance)
    find('strong').textContent=s.status
    root.dataset.state=s.wet?'wet':s.spill?'crest':'dry'
    path('.ws-water','M'+left+' '+surface+'H'+right+'V'+mm(-dock.bottom)+'H'+left+'Z')
    path('.ws-still','M'+left+' '+y+'H'+right)
    path('.ws-wave','M'+left+' '+crest+'H'+right)
    path('.ws-over',s.wet?'M'+left+' '+y+'H'+right+'V'+floor+'H'+left+'Z':'')
    path('.ws-gap','M524 '+floor+'h20M534 '+floor+'V'+y+'M524 '+y+'h20')
  }
  slider.oninput=()=>setLevel(slider.valueAsNumber)
  slider.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))e.stopPropagation()})
  find('button').onclick=()=>setLevel(0)
  function drag(e){
    const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(graph.getScreenCTM().inverse())
    setLevel(-q.y-mm(dock.water))
  }
  graph.onpointerdown=e=>{graph.setPointerCapture(e.pointerId);drag(e)}
  graph.onpointermove=e=>{if(graph.hasPointerCapture(e.pointerId))drag(e)}
  setLevel(0)
  return {show(active){root.hidden=!active},setLevel}
}
