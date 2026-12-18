// A camera score over the existing hybrid simulation. Each shot samples
// the real, named stage from the first round. Nothing here solves new motion.
import {studio} from './film-light.mjs?v=q2'

export const score=[
  ['Assembly','The first arm',['core','reader','boot']],
  ['Touch','The parent senses a bend',['probe']],
  ['Birth','A second body',['head_pull']],
  ['Light','A sensor written in light',['laser','bond']],
  ['Handoff','The next generation',['verify','meet','flood']]
]
export function cueSheet(round) {
  let duration=0
  const cues=[]
  for(const [i,[,title,list]] of score.entries()){
    const marker=duration
    for(const key of list){
      const s=round.find(s=>s.key===key)
      if(!s || !(s.disp>0))throw Error('Unknown shot '+key)
      cues.push({s,i,title,marker,begin:duration,end:duration+s.disp})
      duration+=s.disp
    }
  }
  return {cues,duration}
}
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const icon=d=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
const path={pause:'M8 5v14M16 5v14',play:'M6 4L19 12L6 20Z',expand:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',contract:'M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4',left:'M21 12H3M10 5l-7 7 7 7'}
function transport(host){
  const a=document.createElement('div')
  a.id='theatre'
  a.innerHTML=`
    <header>
      <a class="to-lab" href="${window===parent?'?v=hybrid2&stage=core&bench=wide':'../../#lineage'}" target="_top" aria-label="Return to Lineage">${icon(path.left)}<span>Lineage</span></a>
      <h1>Born, Not Made</h1>
      <div class="looks" role="group" aria-label="Light and colour">
        <button data-look="qinglu" aria-pressed="true" title="Mineral blue and jade">Qinglü</button>
        <button data-look="indigo" aria-pressed="false" title="Indigo and violet">Indigo</button>
        <button data-look="silver" aria-pressed="false" title="Silver monochrome">Silver</button>
      </div>
    </header>
    <footer>
      <input type="range" id="cuebar" min="0" step="0.01" aria-label="Film position">
      <button id="run-film" aria-label="Pause">${icon(path.pause)}</button>
      <div class="chapters" role="group" aria-label="Chapters">${score.map(([name],i)=>'<button data-part="'+i+'">'+name+'</button>').join('')}</div>
      <button id="big-film" aria-label="Full screen">${icon(path.expand)}</button>
    </footer>`
  document.body.appendChild(a)
  const title=document.createElement('div')
  title.id='film-caption';title.setAttribute('aria-hidden','true');host.appendChild(title)
  return {a,title}
}
export function filmStudies({T,R3,TL,LINE,params,seek,play}){
  const {cues,duration}=cueSheet(LINE.rounds[0])
  const {a,title}=transport(R3.host)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const get=q=>a.querySelector(q)
  const slider=get('#cuebar'),button=get('#run-film'),expand=get('#big-film')
  const parts=[...a.querySelectorAll('[data-part]')],looks=[...a.querySelectorAll('[data-look]')]
  const {renderer:r,host,controls}=R3
  controls.enabled=false
  let time=0,active=null,dirty=true,playing=null,prevChapter=-1,look=0,ready=false
  let width=0,height=0,visible=true
  const light=studio(T,r)
  let revision=0
  r.domElement.addEventListener('webglcontextrestored',()=>{revision++;dirty=true})
  const target=params.get('stage')
  const initial=cues.find(c=>c.s.key===target)||cues[0]
  slider.max=duration-.001
  function pick(i){
    look=i;dirty=true
    looks.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
    const url=new URL(location.href)
    if(i)url.searchParams.set('look',looks[i].dataset.look)
    else url.searchParams.delete('look')
    if(url.href!==location.href)history.replaceState(null,'',url)
    light.palette(i)
  }
  looks.forEach((b,i)=>b.onclick=()=>pick(i))
  pick(Math.max(0,looks.findIndex(b=>b.dataset.look===params.get('look'))))
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
  function sync(){
    if(playing===TL.playing)return
    playing=TL.playing
    button.innerHTML=icon(playing?path.pause:path.play)
    button.setAttribute('aria-label',playing?'Pause':'Play')
    button.title=playing?'Pause (Space)':'Play (Space)'
  }
  function position(t,cut=false){
    time=Math.max(0,Math.min(duration-.001,t))
    const cue=cues.find(c=>time<c.end)||cues.at(-1)
    const sample=cue.s.d0+Math.max(.00001,Math.min(cue.s.disp-.00001,time-cue.begin))
    if(active!==cue||cut)seek(sample)
    else TL.T=sample
    active=cue;dirty=true
  }
  const toggle=()=>{play(!TL.playing);sync();dirty=true}
  button.onclick=toggle
  host.addEventListener('click',toggle)
  parts.forEach((b,i)=>b.onclick=()=>position(cues.find(c=>c.i===i).begin,true))
  slider.oninput=()=>{play(false);sync();position(+slider.value,true)}
  function onFull(){
    const on=!!document.fullscreenElement
    expand.innerHTML=icon(on?path.contract:path.expand)
    expand.setAttribute('aria-label',on?'Exit full screen':'Full screen')
    dirty=true
  }
  const standalone=()=>window.open(location.href,'_blank','noopener')
  expand.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
      else standalone()
    }catch{standalone()}
  }
  if(!document.fullscreenEnabled&&window===parent)expand.hidden=true
  document.addEventListener('fullscreenchange',onFull)
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
    if(e.target===slider)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();position(time+(e.key==='ArrowLeft'?-2:2),true)
    }
    if(e.key.toLowerCase()==='f')expand.click()
  })
  if(window.IntersectionObserver)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;dirty=true}).observe(host)
  function advance(dt){
    sync()
    if(!visible||document.hidden)return false
    if(width!==host.offsetWidth||height!==host.offsetHeight){width=host.offsetWidth;height=host.offsetHeight;dirty=true}
    if(!width||!height)return false
    if(!dirty&&!playing)return false
    if(ready&&playing){
      const next=time+dt
      position(next>=duration?0:next)
    }
    dirty=false
    light.clock(time)
    return true
  }
  function present(S){
    if(!ready){document.getElementById('film-load').remove();ready=true}
    if(active.i!==prevChapter){
      title.textContent=active.title
      parts.forEach((b,i)=>b.setAttribute('aria-pressed',i===active.i))
      prevChapter=active.i
    }
    const e=time-active.marker
    title.style.opacity=reduced||(!playing&&e<5.6)?1:Math.min(ease((e+.72)/1.2),ease((5.6-e)/1.4))
    title.style.letterSpacing=(.16+.024*ease(e/5.6))+'em'
    slider.value=time;slider.style.setProperty('--played',100*time/duration+'%')
    slider.setAttribute('aria-valuetext',score[active.i][0]+' '+clock(time)+' / '+clock(duration))
    const s=S.st.s
    get('.to-lab').href=window===parent?'?v=hybrid2&stage='+s.key+'&bench=wide&f='+S.st.f.toFixed(5)+'&pause=1':'../../#lineage'
  }
  function armCamera(S,camera,place,m){
    const {k,st:{f}}=S,aspect=camera.aspect
    const a=Math.max(1,1.27/aspect),n=Math.max(1,1.02/aspect)
    const u=reduced?.5:ease(f)
    if(k==='core'){
      // Move parallel to the bench as the wrist carries the first chip.
      place(mix([.081,-.003,.129],[.110,.002,.124],u),
        mix([-.131,-.625,.316],[.068,-.489,.246],u),a)
    }else if(k==='reader'){
      // A matched insert, timed to the actual lift and latch.
      const v=ease((f-.335)/.354),p=mix(m.stock,m.seat,v)
      p[2]=.107+.023*ease((f-.30)/.12)*(1-ease((f-.61)/.10))
      const z=1+.37*Math.sin(v*Math.PI)
      place(p,[-.094+.022*u,-.116+.05*u,.055+.013*u],n*z)
    }else place([.187,.031,.095],[-.096+.028*u,-.023,.191-.016*u],a)
  }
  function skinCamera(S,camera,place,terminal,center){
    const u=reduced?.5:ease(S.st.f)
    const end=S.k==='verify'
    const t=mix(terminal,center,end?1-u*.63:.32+.68*u)
    const offset=end?[.078+.042*u,-.046,.018+.014*u]:[.125-.041*u,-.085+.041*u,.038-.022*u]
    place(t,offset,Math.max(1,1.12/camera.aspect))
  }
  function waterCamera(S,camera,place,x){
    const opening=S.k==='head_pull',aspect=camera.aspect
    const t=opening?S.st.f:(S.st.f+(S.k==='flood'?1:0))*.5
    const u=reduced?.5:ease(t)
    const portrait=Math.max(1,1.39/aspect)
    // Hold a low, lateral view as the soft wall opens. A slow retreat
    // at the end leaves both arms and the newly occupied shell in view.
    const offset=opening?mix([-.045,-1.04,.955],[.17,-2.03,1.44],u)
                        :mix([.18,-1.42,.94],[-.07,-1.93,.70],u)
    place([x,0,.104],offset,portrait)
  }
  return {waterCamera,coats:light.coats,get revision(){return revision},get time(){return time},get look(){return look},reduced,
    start:()=>position(initial.begin+Math.min(.99999,clamp(Number(params.get('f'))||0))*initial.s.disp,true),
    advance,present,wide:S=>S.k==='core',armCamera,skinCamera,
    lightStage:light.mount,finish:light.finish,photograph:light.draw}
}
