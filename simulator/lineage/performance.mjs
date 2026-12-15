import {V,group,room,U,immersion,waterline} from './stage.mjs'
import {shell,deposits,bath} from './skin.mjs'
import {machine,airLine,slide,rollerSet} from './mechanism.mjs'
import {clamp,ramp,mix,N,first,printX,bodyPose,at,progress as P,study,inflation,reach,STATION,dock,plan,cursor,total,forms,length,joints,printDrop,bathLevel,sourceX,unready} from './model.mjs'
import {assembly,ready,command,testStroke,short,posture,reserves} from './arm.mjs'
const T=THREE
export {first} from './model.mjs'
function view(s,f,pose,target,mode,follow){
  const g=s.gen,cx=dock(g),px=dock(s.owner),z=STATION,h=pose.position
  let goal=target.clone(),offset=V(0,320,930)
  if(s.key==='seed'){
    const d=ramp(f,.14,1)
    goal.set(px+33*d,204,z)
    offset.set(835-481*d,414-95*d,1070-110*d)
  }else if(s.key==='print'||s.key==='cure'){
    const close=s.key==='print'?Math.sin(Math.PI*ramp(f,.1,.91))**2:.6*(1-f)
    goal.set(px+43+54*close,201-13*close,z)
    offset.set(354-236*close-142*f,319+24*close,983-240*close)
  }else if(s.key==='release'){
    const pass=ramp(f,.42,.95)
    goal.set(mix(px+89,px+116,pass),202,z)
    offset.set(393+95*pass,265+54*pass,1010+152*pass)
  }else if(s.key==='fill'){
    const open=pose.air.mean
    goal.set(h.x+76+open*(length(s.tail,g)/2-76),202,z)
    offset.set((s.tail?-1:1)*(230+115*f),217+123*f,781+393*open)
  }else if(s.key==='build'){
    goal.set(px+101,200,z)
    offset.set(223-376*f,326-117*f,815+82*Math.cos(Math.PI*f))
  }else if(s.key==='seat'){
    const k=ramp(f,.19,.79)
    goal.set(px+132+327*k,210,z)
    offset.set(-153+316*f,209+69*f,888+389*k)
  }else if(s.key==='turn'){
    goal.set(h.x+Math.cos(pose.yaw)*length(s.tail,g)/2,181,h.z-Math.sin(pose.yaw)*length(s.tail,g)/2)
    offset.set(321-514*f,1034,844-124*f)
  }else if(s.key==='dock'){
    const b=ramp(f,.51,1)
    goal.set(cx-307*(1-ramp(f,0,.54)),202,mix(z-291,z,ramp(f,0,.71)))
    offset.set(265+395*b,1056-721*b,1650-548*b)
  }else if(s.key==='live'){
    const d=ramp(f,.08,.52),k=ramp(f,.64,1)
    goal.set(cx-545*d+589*k,183+10*k,z)
    offset.set(660-536*d+230*k,335+257*d-273*k,1102+1543*d-1685*k)
  }else if(s.key==='chorus'){
    const k=ramp(f,.11,.77)
    goal.set(mix(cx+44,0,k),204,z)
    offset.set(346+1253*k-931*f,295+1230*k,952+3910*k)
  }
  if(mode==='section'){
    const transfer=s.key==='seat'
    goal.set(transfer?px+316:['print','cure','build','seed','live'].includes(s.key)?px+60:target.x,185,target.z)
    offset.set(0,90,transfer?1480:1150)
  }
  if(mode==='tank'){goal.set(0,159,0);offset.set(456,3060,4920)}
  if(mode==='tip'){goal.copy(follow);offset.set(142,133,288)}
  return {goal,offset}
}
export function performanceScene(canvas,settings,onOrbit){
  const small=innerWidth<740
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.localClippingEnabled=true
  const camera=new T.PerspectiveCamera(34,1,1,16400)
  camera.position.set(850,800,1600)
  const world=new T.Scene()
  const controls=new T.OrbitControls(camera,canvas)
  controls.minDistance=112;controls.maxDistance=8000;controls.enableDamping=false
  controls.maxPolarAngle=Math.PI*.49;controls.addEventListener('start',onOrbit)
  const render=room(world,renderer,camera,small)
  const line=airLine(world),beads=deposits(world)
  const bodies=forms.map((_,i)=>{
    const frame=group(world)
    return {frame,feet:[rollerSet(frame,false),rollerSet(frame,true)],shuttle:i<forms.length-1?slide(frame,i):null,h:shell(frame,false,i),t:shell(frame,true,i),rig:machine(frame,i),pool:bath(frame),
      test:deposits(frame),sample:plan(true,true,(i+1)%forms.length,true)}
  })
  // Bound memory on phones. Paths are lazy and indexed by both hull and part.
  const cache=new Map()
  const getPlan=(gen,tail)=>{
    const i=2*gen+Number(tail)
    if(!cache.has(i)){
      if(cache.size>=2)cache.delete(cache.keys().next().value)
      cache.set(i,plan(tail,settings.ring,gen))
    }
    return cache.get(i)
  }
  let sim=study(settings),withRing=settings.ring
  // Leave time to withdraw the supports after the last pressure step.
  function airAt(time,id,tail){
    return inflation(sim.tables[id][+tail],clamp(P(time,id,'fill',tail)/.86))
  }
  let width=0,height=0,aspect=1
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    width=w;height=h;aspect=w/h
    renderer.setPixelRatio(Math.min(1.75,devicePixelRatio,Math.sqrt(2320000/w/h)))
    renderer.setSize(w,h,false)
    camera.aspect=aspect;camera.setViewOffset(w,h,0,Math.round(h*(aspect<.8?.054:.064)),w,h)
    camera.updateProjectionMatrix()
  }
  function update(time,mode,manual,refresh){
    if(!width||height!==canvas.clientHeight||width!==canvas.clientWidth)resize()
    const cue=at(time),{key,gen,owner,tail:beta}=cue
    const f=clamp((time-cue.start)/cue.dt),printing=key==='print',chorus=key==='chorus'
    const p=(printing||key==='cure')?getPlan(gen,beta):null
    const cur=printing?cursor(p,f,manual):null,sec=mode==='section'
    const next=key==='seed'||(key==='live'&&gen<forms.length-1)?getPlan(gen+1,true).moves[0]:
      key==='turn'?getPlan(gen,false).moves[0]:null
    const task=command(cue,f,cur,p?.moves.at(-1),next)
    const wet=['cure','release','fill'].includes(key)
    const driving=printing||wet||key==='build'||key==='seat'||key==='turn'
    U.time.value=time;U.cut.value=sec?1:0
    U.inspection.value=sec||mode==='tip'||key==='build'||key==='seat'?1:printing||chorus?.7:0
    U.lamp.value=printing||chorus||key==='build'?1:key==='fill'?.36:0
    const poses=[],arms=[],stock=reserves(time)
    for(const [i,body] of bodies.entries()){
      const pos=[],active=owner===i
      const working=active&&(driving||key==='seed')||chorus
      if(body.shuttle){
        const tail=!P(time,i+1,'print')
        body.shuttle(time,airAt(time,i+1,tail))
      }
      // The whole body repositions on its rollers after handoff. The skin, motors,
      // chamber and new contours stay in one rigid parent frame.
      const age=i+1<forms.length?time-first(i+1,'live').end:time-first(i,'live').end
      const drift=ramp(age,0,10)
      const heading=drift*(.18*Math.sin(i*5.4+.134*time)+.075*Math.cos(i*3.2+.23*time))
      const delta=V(dock(i),0,STATION)
      body.frame.rotation.y=heading
      body.frame.position.copy(delta).sub(delta.clone().applyQuaternion(body.frame.quaternion))
      body.frame.position.z+=drift*(195*Math.sin(2.15*i+.11*time)+101*Math.sin(.173*time+i))
      body.frame.updateMatrixWorld(true)
      for(const t of [false,true]){
        const visible=!i||time>=first(i,'print',t).start
        const a=airAt(time,i,t)
        const current=bodyPose(time,i,t)
        current.position=V(current.x,current.y,current.z);current.air=a;current.visible=visible
        pos.push(current)
        const obj=t?body.t:body.h
        const bounds=immersion[i*2+Number(t)]
        bounds.w=0
        body.feet[+t](current.position,current.yaw,a)
        if(!visible){obj.hide();continue}
        let use=working?1:0
        if(active&&key==='seed')use=ramp(f,.19,.81)
        if(active&&key==='fill')use=0
        if(active&&key==='live')use=.4+.6*ramp(f,.53,.93)
        if(gen===i&&t&&['seat','build'].includes(key))use=.84
        if(key==='turn')use=active?ramp(f,.6,1):0
        const joined=ramp(P(time,i,'dock'),.95,1)
        obj.move({...current,time,printing:printing&&gen===i&&t===beta?cur.m.u:null,use,
          ring:!i||settings.ring,insert:ramp(P(time,i,'cure',t),.19,.72),cut:sec,joined})
      }
      poses.push(pos)
      const build=P(time,i,'build',true),seat=P(time,i,'seat',true)
      const live=ramp(P(time,i,'live'),.03,.59)
      let {q,c}=active?task:{q:short(ready),c:0}
      if(chorus){
        const stroke=testStroke(i,time)
        const sample=cursor(body.sample,0,stroke.mark*body.sample.moves[N].s)
        q=posture(short(ready),joints(sample.x+12,sample.z,-sample.y,printDrop(sample.z)),stroke.approach)
        c=sample.c*stroke.approach
        if(stroke.mark>0)body.test.draw(body.sample,sample,dock(i)+6+reach,STATION)
        else body.test.hide()
      }else body.test.hide()
      const hasNext=i+1<forms.length
      const result=body.rig.update({time,tail:pos[1],build,seat,live,q,c,working})
      arms.push(result)
      let fill=live*bathLevel(),wall=fill
      if(hasNext)for(const tail of [true,false]){
        const r=P(time,i+1,'release',tail)
        const c=P(time,i+1,'cure',tail)
        if(c>0&&r<1){fill=1-ramp(c,.59,.95);wall=1-ramp(r,0,.08)}
        if(r>=1){
          const back=tail?P(time,i+1,'turn',true):P(time,i+1,'dock')
          wall=bathLevel()*ramp(back,.24,.62);fill=bathLevel()*ramp(back,.43,.94)
        }
      }
      if(active&&printing)wall=fill=bathLevel(cur.z)
      if(drift>0&&result){
        for(const key of ['base','tip','elbow','wrist','port'])body.frame.localToWorld(result[key])
      }
      body.pool(pos[0].position.x+reach,pos[0].position.z,fill,wall,result?.tip,working&&(printing||chorus))
      for(const [n,s] of pos.entries()){
        if(!s.visible)continue
        if(drift>0){body.frame.localToWorld(s.position);s.yaw+=heading}
        waterline[i*2+n].set(forms[i].crown,n)
        if(s.air.mean>.72)immersion[i*2+n].set(s.position.x,s.position.z,s.yaw,(length(!!n,i)-(n?0:47))*s.air.mean)
      }
    }
    const tip=arms[owner].tip
    U.tool.value.copy(tip)
    if(printing)beads.draw(p,cur,printX(gen),STATION);else beads.hide()
    const here=poses[gen][+beta]
    const end=(beta?bodies[gen].t:bodies[gen].h).port()
    const portion=wet?ramp(P(time,gen,'release',beta),.85,.995)*(unready(here.air)?1:1-ramp(P(time,gen,'fill',beta),.88,1)):0
    line(arms[owner].port,end,portion,sourceX(gen))
    const center=here.position.clone().add(V(Math.cos(here.yaw)*here.air.mean*174,0,-Math.sin(here.yaw)*here.air.mean*174))
    if(key==='build')center.set(sourceX(gen)+94,165,STATION)
    if(key==='seat')center.set(sourceX(gen)+207,185,STATION)
    if(key==='dock'||key==='live'||key==='seed')center.set(dock(gen),181,STATION)
    if(chorus)center.set(0,170,STATION)
    U.focus.value.copy(center);U.activity.value=key==='fill'||key==='release'||key==='turn'||key==='dock'?.86:.12
    if(mode!=='orbit'){
      const v=view(cue,f,here,center,mode,workingTip(key)?tip:center)
      // Keep both tips in frame on portrait screens at the handoff.
      const widthRatio=key==='live'?1.32+.17*(1-ramp(f,.64,1)):
        key==='dock'?1.32+.17*ramp(f,.51,1):1.32
      const scale=Math.max(1,(mode==='tank'||chorus?1.53:widthRatio)/aspect)
      const pull=Math.min(1.28,scale)
      camera.zoom=pull/scale
      camera.near=Math.max(2,v.offset.length()*pull*.14);camera.updateProjectionMatrix()
      camera.position.copy(v.goal).addScaledVector(v.offset,pull)
      controls.target.copy(v.goal);camera.lookAt(controls.target)
    }
    if(mode==='orbit'&&camera.near!==2){camera.near=2;camera.updateProjectionMatrix()}
    controls.update();render(time,controls.target,refresh)
    return {cue,f,cur,pressure:here.air,plan:p,part:key==='build'?assembly(f).label:'',tip,pose:here,poses,arms,stock,
      draws:renderer.info.render.calls}
  }
  return {update,resize,controls,renderer,get sim(){return sim},getPlan,
    modify(){sim=study(settings);if(withRing!==settings.ring){cache.clear();withRing=settings.ring}}}
}
function workingTip(key){return ['build','seat','print','chorus','seed','live'].includes(key)}
