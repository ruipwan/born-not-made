import {at,score,total,chapters,genName,clamp,program,motion,cursor,resin,reach,WATER,FLOOR,trim,supportLoad,N,flow,boreKPa} from './model.mjs'
import {loadDex} from './dex.mjs'
import {performanceScene,first} from './performance.mjs'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const qs=new URLSearchParams(location.search)
const config={pressure:6.3,stiffness:1,ring:true}
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const num=n=>String(n).padStart(2,'0')
const text=(id,value)=>{const item=$(id);if(item.textContent!==value)item.textContent=value}
const pressed=(el,k)=>el.setAttribute('aria-pressed',String(k))
const panel=$('#study'),scene=$('#scene')
let play=qs.get('pause')!=='1'&&!matchMedia('(prefers-reduced-motion:reduce)').matches
let time=clamp(+qs.get('t')||score.find(s=>s.key==='print'&&s.owner===genName.indexOf(qs.get('parent')))?.start||0,0,total),mode='film',speed=1,loop=true,dirty=true,vis=true
let film,page='air',manual=null,last,part=false,prevCue,priorUI=-1,dragging=false
const acts=chapters.map((label,i)=>{
  const stamp=score.find(s=>s.act===i).start
  const b=document.createElement('button')
  b.setAttribute('aria-label',label);b.innerHTML='<i>'+num(i+1)+'</i><span>'+label+'</span>'
  b.onclick=()=>{setMode('film');go(stamp);run(true)}
  $('#acts').append(b)
  if(i){const tick=document.createElement('span');tick.style.left=100*stamp/total+'%';$('#ticks').append(tick)}
  return b
})
function setMode(m){
  mode=m;all('[data-mode]').forEach(b=>pressed(b,b.dataset.mode===mode))
  dirty=true
}
function run(on){
  if(on&&time>=film.sim.limit-.0001){
    if(film.sim.reason){openPanel('air');on=false}
    else go(0)
  }
  play=on
  $('#glyph').setAttribute('d',play?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3L21 12 6 21Z')
  $('#play').setAttribute('aria-label',play?'Pause':'Play')
  text('#panelPlay',play?'Pause':'Play')
  text('#real',manual!==null&&play?'Pause 1:1':'Follow at 1:1')
  dirty=true
}
function go(t){time=clamp(t,0,film.sim.limit);manual=null;dirty=true}
function jump(d){
  const i=score.indexOf(at(time))
  const next=d<0&&time-score[i].start>2?i:clamp(i+d,0,score.length-1)
  go(score[next].start)
}
function updateModel(){
  config.pressure=+$('#pressure').value;config.stiffness=+$('#spring').value;config.ring=$('#ring').checked
  film.modify();go(time)
  text('#pOut',config.pressure.toFixed(1)+' kPa');text('#sOut',config.stiffness.toFixed(2)+'×')
  text('#check',film.sim.reason||'The model predicts enough opening for the cuffs to align.')
  if(film.sim.reason&&time>=film.sim.limit)run(false)
}
function showPage(key){
  page=key;all('#pages section').forEach(s=>s.hidden=key!==s.id)
  all('[data-page]').forEach(b=>pressed(b,key===b.dataset.page))
  $('#pages').scrollTop=0
  if(page==='path'){part=!at(time).gen||at(time).tail;if(at(time).key!=='print')choosePath(part)}
  dirty=true
}
function openPanel(key){
  if(!panel.open){run(false);panel.showModal()}
  showPage(key)
}
const subject=()=>Math.max(1,at(time).gen)
const pathFor=tail=>film.getPlan(subject(),tail)
function choosePath(tail){
  part=tail;const cue=first(subject(),'print',tail)
  if(cue.start>film.sim.limit){showPage('air');return}
  run(false);go(cue.start+cue.dt*.46)
}
function follow(seconds){
  let cue=first(subject(),'print',part)
  if(cue.start>=film.sim.limit){showPage('air');return}
  const p=pathFor(part)
  manual=clamp(seconds,0,p.seconds)
  const idx=cursor(p,0,manual).i
  const f=idx<=N?.12*idx/N:.12+.88*idx/(p.moves.length-1)
  time=cue.start+cue.dt*clamp(f,0,.999999);dirty=true
}
function download(){
  const p=pathFor(part)
  const data=new Blob([[...program(p)].join('\n')+'\n'],{type:'text/plain'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data);a.download='lineage-'+genName[subject()-1]+'-to-'+genName[subject()]+'-'+(part?'rear':'front')+(config.ring?'-cuff':'-open')+'-study.gcode'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),16000)
}
const pairs=values=>values.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')
const path=(a,w,h,f=1)=>Array.from(a,(x,i)=>(i?'L':'M')+(1+i*(w-2)/(a.length-1)).toFixed(2)+','+(h-2-x*(h-4)/f).toFixed(2)).join('')
function panelUI(s){
  const {cue,pressure:a,cur}=s
  text('#panelClock',clock(time))
  if(page==='air'){
    $('#graph').innerHTML='<path d="M0 2H320M0 60H320M0 116H320" stroke="#343536"/><path d="'+path(a.p,320,118,8.5)+'"/><path stroke-dasharray="4 4" d="'+path(a.y,320,118)+'"/>'
    const id=cue.owner,load=supportLoad(id,s.stock.sets[id])
    $('#values').innerHTML=pairs([['Cuff pressure',a.p[0].toFixed(2)+' kPa'],['Far end',a.p.at(-1).toFixed(2)+' kPa'],['Average opening',(a.mean*100).toFixed(1)+'%'],['Pump time',Math.round(a.seconds)+' s'],
      ['Air at ambient',a.freeLitres.toFixed(2)+' L'],['Water depth',(WATER-FLOOR)+' mm'],
      ['Active body',genName[id]],['Lip above water¹',trim[id].lip.toFixed(1)+' mm'],
      ['Displacement¹',trim[id].dry.toFixed(2)+' L'],['Arm inventory¹',load.armKg.toFixed(1)+' kg'],
      ['Load on rollers¹',load.normalN.toFixed(1)+' N'],['Active arm',cue.key==='chorus'?'I · II · III · IV':genName[cue.owner]],['Arms online',s.arms.filter(a=>a?.awake).length],['Spare drive sets',s.stock.sets.reduce((a,b)=>a+b,0)]])
  }
  if(page==='path'){
    if(play&&cur)part=cue.tail
    all('[data-plan]').forEach(b=>pressed(b,b.dataset.plan===(part?'rear':'front')))
    const p=pathFor(part),c=cur&&part===cue.tail?cur:cursor(p,.46)
    const L=p.layers[c.layer]
    let d='',past=''
    for(let j=L.start;j<=L.end;j++){
      const m=p.moves[j]
      const line=(m.wet?'L':'M')+(160+.86*(m.x-reach)).toFixed(2)+' '+(95-.86*m.y).toFixed(2)
      d+=line;if(j<c.i)past+=line
    }
    $('#plan').innerHTML='<path d="'+d+'" stroke="#59595b" stroke-width=".76"/><path d="'+past+'" stroke-width=".96"/><circle cx="'+(160+.86*(c.x-reach))+'" cy="'+(95-.86*c.y)+'" r="3" fill="#fff"/>'
    $('#pathStats').innerHTML=pairs([
      ['Program',genName[subject()-1]+' → '+genName[subject()]],
      [cur&&cue.tail===part?'Active layer':'Sample layer',(c.layer+1)+' / '+p.layers.length],
      ['Metered silicone',(p.volume/1000).toFixed(0)+' mL'],
      ['Estimated mass',(p.volume*resin.rho/1000).toFixed(0)+' g'],
      ['Program time',(p.seconds/3600).toFixed(2)+' h'],
      ['Bead diameter',resin.bead+' mm'],
      ['Peak flow',flow.toFixed(1)+' mm³/s'],
      ['Straight bore estimate',boreKPa.toFixed(1)+' kPa'],
      ['Elapsed path time',(c.s/60).toFixed(1)+' min']])
    const {neck,peak,packed,deployed,minGap,narrow}=p.checks
    $('#stretch').innerHTML=pairs([['Cuff perimeter ratio',neck.toFixed(2)+'×'],['Peak perimeter ratio',peak.toFixed(2)+'×'],['Surface area ratio',(deployed/packed).toFixed(2)+'×'],['Mean open skin*',(p.film/(2*deployed)).toFixed(2)+' mm'],['Min. normal spacing',minGap.toFixed(2)+' mm']])
    text('#warning',narrow?'Fusion risk at tight folds. The projected spacing falls below the bead diameter. These contours need a physical coupon before inflation can be assumed.':'* Area-average thickness from the metered skin volume. Large strains and seam strength require a physical sample.')
    text('#line',(c.i+1)+' / '+p.moves.length);text('#code',motion(c.m));$('#cursor').max=p.moves.length-1;$('#cursor').value=c.i
  }
}
function ui(s){
  const {cue,f,cur,pressure:a}=s,blocked=time>=film.sim.limit&&!!film.sim.reason
  const n=score.indexOf(cue)
  if(prevCue!==cue||dirty){
    const who=cue.key==='chorus'?'I · II · III · IV':cue.owner===cue.gen?'Generation '+genName[cue.owner]:'Generation '+genName[cue.owner]+' → '+genName[cue.gen]
    text('#meta',who+'     /     '+num(n+1)+' – '+score.length)
    text('#title',blocked?'The cycle stops':cue.title)
    text('#story',blocked?film.sim.reason:cue.caption)
    acts.forEach((b,i)=>b.setAttribute('aria-current',String(i===cue.act)))
    prevCue=cue
  }
  if(!dragging)$('#time').value=time
  $('#rule b').style.width=time/total*100+'%';$('#rule i').style.left=time/total*100+'%'
  text('#timer',clock(time)+'  /  '+clock(total))
  const raw=cue.key==='print'?(cur.vol/1000).toFixed(1)+' mL  ·  '+cur.m.role:
    cue.key==='cure'?(16*f).toFixed(1)+' / 16 h cure':
    cue.key==='build'?s.part:cue.key==='seat'?'Arm '+genName[cue.gen]+' · '+Math.round(f*100)+'%':
    cue.key==='dock'?Math.max(0,s.poses[cue.gen][0].position.x-s.poses[cue.gen][1].position.x-12).toFixed(0)+' mm gap':
    cue.key==='fill'?a.p[0].toFixed(2)+' kPa  ·  '+Math.round(100*a.mean)+'% open':
    cue.key==='seed'?'4.68 × 2.94 m':cue.key==='chorus'?'4 arms online':cue.key==='live'?'9 / 9 seats':cue.key==='release'?f<.56?'Aligning the cuff':'Guided feed':cue.key==='turn'?(s.pose.yaw*180/Math.PI).toFixed(0)+'° yaw':'Onboard arm'
  text('#reading',raw)
  // Metered segment flow for the last 81 commands, or the 24 current
  // pressure-driven openings. Do not synthesize readings between cues.
  const trace=cur?Array.from({length:81},(_,k)=>{
    const i=cur.i+k-80,M=s.plan.moves
    return i>0?clamp((M[i].vol-M[i-1].vol)/M[i].dur/flow):0
  }):cue.key==='fill'?a.y:null
  $('#trace').style.display=trace?'':'none'
  if(trace)$('#trace').innerHTML='<path d="'+path(trace,122,27)+'"/>'
  if(panel.open)panelUI(s)
}
function toggleElements(){document.body.classList.toggle('clean')}
async function full(){
  if(document.fullscreenElement){await document.exitFullscreen();return}
  try{await $('#stage').requestFullscreen()}catch{if(window.self!==window.top)window.open('./?t='+time.toFixed(2),'_blank','noopener');else toggleElements()}
}
function bind(){
  all('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode))
  all('[data-page]').forEach(b=>b.onclick=()=>showPage(b.dataset.page))
  all('[data-plan]').forEach(b=>b.onclick=()=>choosePath(b.dataset.plan==='rear'))
  $('#play').onclick=$('#panelPlay').onclick=()=>run(!play)
  $('#next').onclick=()=>jump(1);$('#prev').onclick=()=>jump(-1)
  $('#speed').onclick=()=>{const list=[.5,1,2,4];speed=list[(list.indexOf(speed)+1)%list.length];text('#speed',speed+'×')}
  $('#loop').onclick=()=>{loop=!loop;pressed($('#loop'),loop)}
  $('#time').max=total
  $('#time').onpointerdown=()=>dragging=true
  window.addEventListener('pointerup',()=>dragging=false)
  window.addEventListener('pointercancel',()=>dragging=false)
  $('#time').oninput=e=>go(+e.target.value)
  $('#inspect').onclick=()=>openPanel('air')
  $('#instrument').onclick=()=>openPanel(at(time).key==='print'?'path':'air')
  $('#hide').onclick=$('#restore').onclick=toggleElements
  $('#screen').onclick=full
  $('#close').onclick=()=>panel.close()
  panel.addEventListener('close',()=>{manual=null;dirty=true})
  $('#back').onclick=()=>{panel.close();manual=null;setMode('film');run(true)}
  panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()})
  $('#pressure').oninput=$('#spring').oninput=$('#ring').onchange=updateModel
  $('#reset').onclick=()=>{$('#pressure').value=6.3;$('#spring').value=1;$('#ring').checked=true;updateModel()}
  $('#try').onclick=()=>{let s=at(time);go(first(subject(),'fill',s.gen?s.tail:true).start);setMode('film');run(true)}
  $('#cursor').oninput=e=>{run(false);follow(pathFor(part).moves[+e.target.value].s)}
  $('#real').onclick=()=>{
    if(play&&manual!==null){run(false);return}
    follow(pathFor(part).moves[+$('#cursor').value].s);run(true)
  }
  $('#save').onclick=download
  addEventListener('keydown',e=>{
    if(panel.open||e.target.matches('input')||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.code==='Space'){e.preventDefault();run(!play)}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(time+(e.key==='ArrowRight'?3:-3))}
    if(e.key===']')jump(1);if(e.key==='[')jump(-1)
    if(e.key==='h'||e.key==='H')toggleElements()
    if(e.key==='f'||e.key==='F')full()
    if(e.key==='Escape')document.body.classList.remove('clean')
  })
  scene.addEventListener('dblclick',()=>{if(document.body.classList.contains('clean'))toggleElements();else setMode('film')})
  film.controls.addEventListener('change',()=>{if(mode==='orbit')dirty=true})
  new ResizeObserver(()=>{dirty=true}).observe(scene)
  new IntersectionObserver(es=>{vis=es[0].isIntersecting;dirty=true}).observe(scene)
}
let previous=0
function frame(now){
  const dt=clamp((now-previous)/1000,0,.2);previous=now
  if(vis&&!document.hidden&&(dirty||play&&!dragging)){
    if(play&&!dragging&&!dirty){
      if(manual!==null){
        const limit=pathFor(part).seconds
        follow(manual+dt)
        if(manual>=limit)run(false)
      }else{
        time+=dt*speed
        if(time>=film.sim.limit){
          if(loop&&!film.sim.reason)time%=total
          else{time=film.sim.limit;run(false)}
        }
      }
    }
    last=film.update(time,mode,manual,dirty)
    if(dirty||now-priorUI>70||last.cue!==prevCue){ui(last);priorUI=now}
    dirty=false
  }
  requestAnimationFrame(frame)
}
try{
  await loadDex()
  film=performanceScene(scene,config,()=>setMode('orbit'))
  setMode(['film','section','tank','tip','orbit'].includes(qs.get('view'))?qs.get('view'):'film')
  bind();updateModel();run(play)
  if(qs.has('clean'))toggleElements()
  window.lineage={score,total,seek(t){run(false);go(t)},view:setMode,state:()=>last,now:()=>time,settings:config}
  frame(performance.now());$('#loading').hidden=true
}catch(err){
  console.error(err)
  text('#loading',/fetch|DexArm|network/i.test(err.message)?
    'The arm geometry did not load. Check the connection and reload.':
    'The 3D view could not start. Reload in a browser with WebGL hardware acceleration.')
}
