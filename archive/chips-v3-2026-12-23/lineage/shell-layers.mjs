// Horizontal sections of closed, oriented, indexed surfaces. All model
// coordinates are in metres. A shared edge has one ID, even when several
// different edges happen to intersect the plane at the same vertex.
export function sectionRings({v,i},z){
  const n=v.length/3, links=new Map()
  for(let k=0;k<i.length;k+=3){
    const a=i[k],b=i[k+1],c=i[k+2]
    const A=v[3*a+2]<=z,B=v[3*b+2]<=z,C=v[3*c+2]<=z
    if(A===B&&A===C)continue
    // Start at an ascending edge and end at a descending edge. Including
    // the lower end only avoids counting a coplanar triangle twice.
    const from=A&&!B?a*n+b:B&&!C?b*n+c:c*n+a
    const to=!A&&B?b*n+a:!B&&C?c*n+b:a*n+c
    links.set(from,to)
  }
  const rings=[]
  for(const start of links.keys()){
    const ring=[]
    let edge=start
    do{
      const a=3*Math.floor(edge/n),b=3*(edge%n)
      const f=(z-v[a+2])/(v[b+2]-v[a+2])
      const x=v[a]+f*(v[b]-v[a]),y=v[a+1]+f*(v[b+1]-v[a+1])
      const prev=ring[ring.length-1]
      if(!prev||prev[0]!==x||prev[1]!==y)ring.push([x,y])
      const next=links.get(edge)
      if(next===undefined)throw Error('Section boundary is open')
      links.delete(edge)
      edge=next
    }while(edge!==start)
    if(ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop()
    if(ring.length>=3)rings.push(ring)
  }
  return rings
}

function extent({v}){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,r=0
  for(let k=0;k<v.length;k+=3){
    x0=Math.min(x0,v[k]);x1=Math.max(x1,v[k])
    z0=Math.min(z0,v[k+2]);z1=Math.max(z1,v[k+2])
    r=Math.max(r,Math.abs(v[k+1]))
  }
  return {x0,x1,z0,z1,r}
}

// Project only the outside edges of the mesh for the small locator.
// The moving line and main drawing use the exact selected plane.
function elevation({v,i},{z0,z1}){
  const rows=240,step=(z1-z0)/rows
  const left=new Array(rows+1).fill(Infinity),right=new Array(rows+1).fill(-Infinity)
  function span(a,b){
    const x=v[a],z=v[a+2],dz=v[b+2]-z
    if(dz<=0)return
    const dx=v[b]-x,last=Math.floor((v[b+2]-z0)/step)
    for(let k=Math.ceil((z-z0)/step);k<=last;k++){
      const p=x+(z0+k*step-z)/dz*dx
      left[k]=Math.min(left[k],p);right[k]=Math.max(right[k],p)
    }
  }
  for(let k=0;k<i.length;k+=3){
    const a=3*i[k],b=3*i[k+1],c=3*i[k+2]
    span(a,b);span(b,c);span(c,a)
  }
  const outline=(x,k)=>[x,z0+k*step]
  return left.map(outline).concat(right.map(outline).reverse()).filter(p=>Number.isFinite(p[0]))
}
const mm=x=>+(x*1000).toFixed(4)
const line=points=>'M'+points.map(([x,y])=>mm(x)+' '+mm(-y)).join('L')
const path=points=>line(points)+'Z'
const cuts=(shape,z)=>sectionRings(shape,z).map(path).join('')

// A few meridians of the outer surface locate the selected plane within
// the whole form. The first pair of faces in fixedShape spans one quad.
function context({v,i,outer}){
  const rows=i[2],cols=1+outer/(6*(rows-1))
  if(!Number.isInteger(cols)||cols<2||rows<2)return ''
  const at=(a,b)=>[v[3*(a*rows+b)],v[3*(a*rows+b)+1]]
  let d=''
  for(let j=0;j<=8;j++){
    const a=Math.round((cols-1)*j/8)
    d+=line(Array.from({length:rows},(_,b)=>at(a,b)))
  }
  for(let j=0;j<=20;j++){
    const b=Math.round((rows-1)*j/20)
    d+=line(Array.from({length:cols},(_,a)=>at(a,b)))
  }
  return d
}

const style=`
.shellSection{position:absolute;inset:0;z-index:4;background:#090909;color:#eee;container-type:size}
.shellSection[hidden]{display:none!important}
.shellSection .sheet{position:absolute;inset:6% 7% max(64px,7%) 6%;display:grid;
  grid-template-columns:minmax(0,1fr) clamp(190px,20%,275px);gap:7%;align-items:center}
.shellSection svg{display:block;width:100%;overflow:visible}
.shellSection path{vector-effect:non-scaling-stroke;stroke-linejoin:round;fill-rule:evenodd}
.shellSection .plan{height:100%;min-height:0}
.shellSection .locator{min-width:0;align-content:center}
.shellSection .projection{margin-block:0 28px;max-height:37cqh;cursor:ns-resize;touch-action:none}
.shellSection .cutHeight{display:block;min-width:0;font:400 13px/1.5 var(--sans,system-ui);color:#aaa}
.shellSection .cutHeight strong{display:block;font-size:15px;font-weight:500;color:#eee;margin-bottom:4px}
.shellSection .cutHeight output{color:#eee;font-variant-numeric:tabular-nums}
.shellSection input[type=range]{appearance:none;display:block;cursor:ew-resize;margin:3px 0 0;width:100%;height:36px;background:transparent;accent-color:#eee}
.shellSection input[type=range]::-webkit-slider-runnable-track{height:1px;background:#878787}
.shellSection input[type=range]::-webkit-slider-thumb{appearance:none;width:13px;height:13px;margin-top:-6px;border-radius:50%;background:#eee}
.shellSection input[type=range]::-moz-range-track{height:1px;background:#878787}
.shellSection input[type=range]::-moz-range-thumb{border:none;width:13px;height:13px;border-radius:50%;background:#eee}
.shellSection input[type=range]:focus-visible{outline:1px solid #ddd;outline-offset:3px}
@container (max-width:680px) or (max-aspect-ratio:1/1){
  .shellSection .sheet{inset:6% 5% max(70px,8%);grid-template-columns:100%;grid-template-rows:minmax(0,1fr) auto;gap:5%}
  .shellSection .locator{display:grid;grid-template-columns:30% minmax(0,1fr);gap:9%;align-items:center}
  .shellSection .projection{margin:0;max-height:19cqh}
  .shellSection .cutHeight{font-size:12px}
}`

export function shellLayers(parent,shape){
  const bounds=extent(shape),{x0,x1,z0,z1,r}=bounds
  const H=(z1-z0)*1000,low=shape.keel?-.092:0
  // The exact apex has zero section area. Stop at the last plane below it.
  const max=.5*(Math.ceil(H*2-1e-4)-1)
  const box=(x,y,w,h)=>[x,y,w,h].map(mm).join(' ')
  const root=document.createElement('div')
  root.className='shellSection'
  root.hidden=true
  root.innerHTML=`<style>${style}</style>
    <div class="sheet">
      <svg class="plan" role="img" aria-label="Horizontal section through the shell and gel channels"
        viewBox="${box(x0-.01,-r-.01,x1-x0+.02,2*r+.02)}">
        <path fill="none" stroke="#303030" stroke-width=".75" d="${context(shape)}"/>
        <path class="wall" fill="#2a2a2a" fill-rule="evenodd" stroke="#efefef" stroke-width="1.25"/>
        <path class="bridges" fill="#acacac" stroke="#c3c3c3" stroke-width=".42"/>
        <path class="tubes" fill="#272727" stroke="#202020" stroke-width=".45"/>
      </svg>
      <div class="locator">
        <svg class="projection" viewBox="${box(x0-.029,-z1-.012,x1-x0+.058,z1-z0+.024-low)}" aria-hidden="true">
          <path fill="#161616" stroke="#747474" d="${path(elevation(shape,bounds))}"/>
          ${shape.keel?'<path fill="#171717" stroke="#6b6b6b" d="'+path(elevation(shape.keel,{z0:z0+low,z1:z0}))+'"/>':''}
          <path fill="none" stroke="#666" d="${shape.channels?.[0]?.path?line(shape.channels[0].path.map(([x,y,z])=>[x,z])):''}"/>
          <path class="plane" fill="none" stroke="#f2f2f2" stroke-width="1.4"/>
        </svg>
        <label class="cutHeight"><strong>Geometric section</strong>
          <output></output> <span class="refHeight"></span>
          <input type="range" aria-label="Height relative to the glass" min="${1000*low+.5}" max="${max}" step="0.5" value="60">
        </label>
      </div>
    </div>`
  parent.appendChild(root)
  const find=selector=>root.querySelector(selector)
  const slider=find('input'),svg=find('.projection'),readout=find('output')
  let drawn=null
  function draw(){
    const h=slider.valueAsNumber
    if(root.hidden||h===drawn)return
    const z=z0+.001*h
    find('.wall').setAttribute('d',cuts(h<0?shape.keel:shape,z))
    find('.bridges').setAttribute('d',shape.webs&&h>=0?cuts(shape.webs,z):'')
    find('.tubes').setAttribute('d',(shape.channels||[]).map(c=>cuts(c,z)).join(''))
    find('.plane').setAttribute('d','M'+mm(x0-.026)+' '+mm(-z)+'H'+mm(x1+.026))
    drawn=h
  }
  function setHeight(h){
    if(!Number.isFinite(h))return
    slider.value=Math.max(low*1000+.5,Math.min(max,Math.round(h*2)*.5))
    const label=Math.abs(slider.valueAsNumber).toFixed(1)+' mm'
    const where=slider.valueAsNumber<0?'below glass':'above glass'
    find('.refHeight').textContent=where
    readout.value=label
    slider.setAttribute('aria-valuetext',label+' '+where)
    draw()
  }
  function show(active){
    root.hidden=!active
    draw()
  }
  slider.addEventListener('input',()=>setHeight(slider.valueAsNumber))
  slider.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))e.stopPropagation()})
  function drag(e){
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    setHeight(-pt.y-1000*z0)
  }
  svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);drag(e)})
  svg.addEventListener('pointermove',e=>{if(svg.hasPointerCapture(e.pointerId))drag(e)})
  setHeight(shape.webs?320:60)
  return {show,setHeight}
}
