import {measure} from './study.mjs'
const $=s=>document.querySelector(s)
const travel=$('#travel'),cycle=$('#cycle')
const captions={
  body:$('#caption').textContent,
  core:'Proposed carrier with the lid removed. The 85 × 56 mm board follows the Raspberry Pi 5 envelope in the founder’s tail. Component positions are schematic. Seal clearance, cooling, ballast and grip still need a fit test.',
  film:'Two flexible leaves seen in isolation at 64% travel. The white meanders mark possible sensing strips on the inside of the folds. This earlier gate study is archived. The current sensor sits on the tail.'
}
function choose(group,selected){
  for(const btn of group.querySelectorAll('button')) btn.setAttribute('aria-pressed',btn===selected?'true':'false')
}
const notes={
  laser:'A laser converts selected regions of a precursor film. Making a transistor requires multiple patterned materials.',
  module:'Place and connect packaged chips on a board at a dry station. The arm places a controller and a reader into separate sockets on the same carrier.',
  hybrid:$('#routeNote').textContent
}
for(const b of $('#methods').querySelectorAll('button'))b.onclick=()=>{
  const method=b.dataset.method
  choose($('#methods'),b)
  $('.process').dataset.route=method
  $('#routeNote').textContent=notes[method]
}
function graph(sample){
  let site='bend',frame=0,start,offset
  const path=(xy)=>xy.map(([x,y],i)=>(i?'L':'M')+(280+2*x).toFixed(3)+' '+(193-2*y).toFixed(3)).join(' ')
  const update=()=>{
    const row=sample(travel.value/100),{gap,angle,span}=measure(row,site)
    const other=site==='bend'?'edge':'bend'
    const alternate=measure(row,other).angle
    $('#leaves').setAttribute('d',path(row)+' '+path(row.map(([x,y])=>[-x,y])))
    $('#patch').setAttribute('d',path(span))
    $('#dim').setAttribute('d','M'+(280-gap)+' 207v12m0 -6h'+(2*gap)+'m0 -6v12')
    $('#space').textContent=gap.toFixed(1)+' mm opening'
    $('#travelValue').value=travel.value+'%'
    $('#degrees').textContent=angle.toFixed(1)+'°'
    $('#result').textContent=gap===0?'The leaves touch. Both proposed strips lie flat. Increase travel to compare them.':
       (site==='bend'?'Near the edge, the same span turns ':'Across the fold, the same span turns ')+alternate.toFixed(1)+'° at this opening. '+(site==='bend'?'A sharper bend may also shorten sensor life.':'A small change here could be hard to detect.')
  }
  const stop=()=>{cancelAnimationFrame(frame);frame=0;cycle.textContent='Run cycle'}
  travel.addEventListener('input',()=>{stop();update()})
  for(const b of $('#sites').querySelectorAll('button'))b.onclick=()=>{site=b.dataset.site;choose($('#sites'),b);update()}
  function run(now){
    const t=Math.min(1,(now-start)/7200)
    travel.value=Math.round(50-50*Math.cos(2*Math.PI*(t+offset)))
    update()
    if(t<1)frame=requestAnimationFrame(run)
    else stop()
  }
  cycle.onclick=()=>{
    if(frame)return stop()
    start=performance.now();offset=Math.acos(1-travel.value/50)/(Math.PI*2)
    cycle.textContent='Pause';frame=requestAnimationFrame(run)
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop()}).observe($('#experiment'))
  update()
}
// The two archived gate studies share a single optional WebGL instance.
let started=false
async function openArchive(){
  if(started)return
  started=true
  let measured=false
  const model=$('#model')
  try{
    const {anatomy}=await import('./anatomy.mjs')
    const show=await anatomy(model,s=>{graph(s);measured=true})
    $('#anatomy').classList.add('ready')
    $('#hint').textContent='Drag to rotate'
    for(const b of $('#views').querySelectorAll('button'))b.onclick=()=>{
      const key=b.dataset.view;show(key)
      choose($('#views'),b)
      $('#caption').textContent=captions[key]
      model.setAttribute('aria-label',b.textContent+'. Drag or use arrow keys to rotate. Home resets the view.')
    }
  }catch(e){
    console.warn('Lineage cutaway could not load',e)
    $('#views').hidden=true
    $('#views').style.display='none'
    $('#hint').textContent='Side section · 3D view unavailable'
    if(!measured){
      $('.bench').style.display='none'
      $('#experiment>p:nth-of-type(2)').textContent='The 3D files did not load. In the shared-head model at half travel the opening is 59.7 mm. The strip turns 79.5° across the fold and 1.1° near the edge.'
    }
  }
}
for(const id of ['#anatomy','#experiment']){
  const group=$(id).closest('details')
  if(group.open)openArchive()
  group.addEventListener('toggle',()=>{if(group.open)openArchive()})
}
