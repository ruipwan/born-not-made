import {V,room,U} from './stage.mjs'
import {shell,deposits,bath} from './skin.mjs'
import {machine,gantry,shuttle} from './mechanism.mjs'
import {clamp,ramp,mix,first,printX,bodyPose,at,progress,inflate,inflation,reach,bed,rise,STATION,slot,dock,plan,cursor,total} from './model.mjs'
const T=THREE
export {first} from './model.mjs'
const P=progress
export function study(settings){
  const {pressure,stiffness,ring}=settings
  const tables=[false,true].map(t=>inflate(pressure,stiffness,t))
  const end=tables.map(t=>inflation(t,1))
  let limit=total,reason=''
  for(const [i,e] of end.entries()){
    if(e.mean<.94||Math.min(...e.y)<.85){
      limit=first(0,'fill',!!i).end-.002
      reason='The '+(i?'tail':'head')+' is still folded. Raise the supply pressure or soften the creases.'
      break
    }
  }
  if(!ring&&limit===total){limit=first(0,'dock').start+first(0,'dock').dt*.54;reason='Without the reinforced cuff, the inserts have no seat. The two halves cannot latch.'}
  return {tables,limit,reason}
}
function view(s,f,pose,target,mode,follow){
  const g=s.gen,cx=dock(g),station=STATION,h=pose.position
  let goal=target.clone(),offset=V(0,320,930)
  const dir=pose.yaw
  const side=pose.position.x
  if(s.key==='print'||s.key==='cure'){
    if(s.key==='print'&&f<.24){
      goal.set(side-5,135,station)
      offset.set(140-f*165,262-220*f,458+75*f)
    }else if(s.gen&&s.key==='print'){
      goal.set(side-102,180,station)
      offset.set(388-271*f,229-72*f,786+141*f)
    }else{
      goal.set(side,164,station)
      offset.set(180-283*f,142+54*f,517+76*f)
    }
  }else if(s.key==='release'){
    goal.set(h.x+(g?-73:45),191,station);offset.set(g?406:214,212+120*f,705+151*f)
  }else if(s.key==='fill'){
    const open=pose.air.mean
    goal.set(side+62+open*87,199,station)
    offset.set((s.tail?-1:1)*(344+151*f),219+105*f,612+210*open)
    if(g&&f>.75){goal.x-=120*ramp(f,.75,1);offset.z+=288*ramp(f,.75,1)}
  }else if(s.key==='turn'){
    goal.set(h.x+Math.cos(dir)*160,166,h.z-Math.sin(dir)*160)
    offset.set(285-636*f,967,744-158*f)
  }else if(s.key==='links'){
    goal.set(cx-44,321,-908);offset.set(68-237*f,688,566-74*f)
  }else if(s.key==='build'){
    goal.set(cx+24,237,-561);offset.set(543-209*f,733,865+84*f)
  }else if(s.key==='seat'){
    goal.set(cx-74-128*f,178,-slot);offset.set(449-176*f,316-77*f,752)
  }else if(s.key==='dock'){
    goal.set(cx-35,178,mix(-146,station,ramp(f,0,.6)))
    const b=ramp(f,.44,1)
    offset.set(170-360*f,881-677*b,1100-506*b)
  }else if(s.key==='live'){
    goal.set(cx,170,station);offset.set(440-240*f,349,1063+286*f)
  }else{
    goal.set(0,245,0);offset.set(982-611*f,1240+602*f,3800+732*f)
  }
  if(s.key==='overture'){
    goal.set(0,183,130)
    offset.set(1640-631*f,1040-410*f,3410-430*f)
  }
  if(mode==='section'){
    goal.set((s.key==='print'||s.key==='cure'||s.key==='release')&&g?dock(g-1)+63:target.x,182,target.z)
    offset.set(0,78,1050)
  }
  if(mode==='tank'){
    goal.set(0,186,0);offset.set(585,2400,3920)
  }
  if(mode==='tip'){goal.copy(follow);offset.set(142,133,246)}
  return {goal,offset}
}

export function performanceScene(canvas,settings,onOrbit){
  const small=innerWidth<740
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.localClippingEnabled=true
  const camera=new T.PerspectiveCamera(34,1,1,13800)
  camera.position.set(850,800,1600)
  const world=new T.Scene()
  const controls=new T.OrbitControls(camera,canvas)
  controls.minDistance=112;controls.maxDistance=7000;controls.enableDamping=false
  controls.maxPolarAngle=Math.PI*.49;controls.addEventListener('start',onOrbit)
  const render=room(world,renderer,camera,small)
  const deck=gantry(world),pkg=shuttle(world),beads=deposits(world),starter=bath(world)
  const bodies=[0,1,2].map(i=>({h:shell(world,false,i),t:shell(world,true,i),rig:machine(world,i),pool:bath(world)}))
  // Construct each large path on first use. A gallery overview needs
  // neither program and can appear as soon as the scene is ready.
  const cache=[]
  const plans={get 0(){return cache[0]??=plan(false,settings.ring)},get 1(){return cache[1]??=plan(true,settings.ring)}}
  let sim=study(settings),withRing=settings.ring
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
    const cue=at(time),key=cue.key,gen=cue.gen
    const beta=!!cue.tail,f=clamp((time-cue.start)/cue.dt),p=(key==='print'||key==='cure')?plans[+beta]:null
    // The opening shot anticipates the last tableau. Normal time starts
    // at the first bead. Suppress this preview when testing a failed cycle.
    if(key==='overture')time=sim.reason?first(0,'fill').start+f*8:total-9+f*7
    const printing=key==='print',wet=['print','cure','release','fill'].includes(key)
    const cur=printing?cursor(p,f,manual):null
    const sec=mode==='section',dark=key==='wide'||key==='overture'
    const x0=printX(gen,beta),z0=STATION
    const printingTip=V(x0+(cur?cur.x-reach:-66),cur?cur.z:bed+rise,cur?-cur.y+z0:z0)
    const home=V(-1410,658,-1035)
    let tip=home.clone(),C=0,owner=-1,active,activeRoot,step,part
    const last=p?.moves.at(-1)
    const lift=ramp(f,0,.24)
    if(printing){tip=printingTip;C=cur.c}
    if(key==='cure'){
      tip.set(x0+last.x-reach,bed+rise+lift*42,z0-last.y)
      tip.lerp(V(x0-147,211,z0),ramp(f,.57,.96))
    }
    if(key==='release'||key==='fill'){
      const d=key==='fill'?1:f
      tip.set(x0-147+(gen?213:27)*ramp(d,.5,1),211-12*ramp(d,.5,1),z0)
      if(key==='fill')tip.lerp(gen?V(x0-92,147,z0):V(x0-128,660,z0),ramp(f,.67,.94))
    }
    if(!gen&&wet)deck.tip(tip,C,'wet')
    else deck.tip(home,0,'grip',1)
    if(gen&&wet)owner=gen-1
    U.time.value=time;U.cut.value=sec?1:0
    U.lamp.value=printing?1:key==='fill'?.36:0
    U.tool.value.copy(tip)
    const poses=[]
    for(const [i,body] of bodies.entries()){
      const pos=[]
      for(const t of [false,true]){
        const visible=time>=first(i,'print',t).start
        const a=inflation(sim.tables[+t],P(time,i,'fill',t))
        const current=bodyPose(time,i,t)
        current.position=V(current.x,current.y,current.z);current.air=a
        pos.push(current)
        const obj=t?body.t:body.h
        if(!visible){obj.hide();continue}
        const isThis=gen===i&&t===beta
        const use=owner===i?(key==='fill'?1-ramp(f,0,.35):1):0
        const emphasis=(i===gen&&t&&['seat','build'].includes(key))?.53:use
        obj.move({...current,time,printing:printing&&isThis?cur.m.u:null,
          use:emphasis,ring:settings.ring,insert:ramp(P(time,i,'cure',t),.19,.72),cut:sec})
        if(isThis){active=current;activeRoot=obj}
      }
      poses.push(pos)
      const head=pos[0],tail=pos[1]
      const build=P(time,i,'build',true),seat=P(time,i,'seat',true),links=P(time,i,'links',true)
      const folded=[61,122,0],live=P(time,i,'live')
      const q=folded.map((n,k)=>mix(n,[81,201,0][k],ramp(live,.03,.85)))
      if(owner===i){
        q[0]=tip.x-tail.position.x;q[1]=tip.y;q[2]=tip.z-tail.position.z
      }
      const result=body.rig.update(time,tail.position,q,owner===i?C:0,build,seat,links,deck)
      if(i===gen){part=result.name;step=result.part}
      if(owner===i)tip.copy(result.tip)
      let fill=ramp(live,0,.81),wall=ramp(live,0,.27)
      if(i<2)for(const t of [true,false]){
        const r=P(time,i+1,'release',t)
        const c=P(time,i+1,'cure',t)
        if(c>0&&r<1){fill=1-ramp(c,.64,1);wall=1-ramp(r,0,.12)}
        if(r>=1){
          if(t){const back=P(time,i+1,'seat',true);wall=ramp(back,.3,.7);fill=ramp(back,.59,1)}
          else wall=fill=0
        }
      }
      body.pool(head.position.x+reach,head.position.z,fill,wall)
    }
    if(printing)beads.draw(p,cur,x0,z0);else beads.hide()
    if(wet&&!gen)starter(x0,z0,1-ramp(P(time,0,'cure',beta),.62,1),1-ramp(P(time,0,'release',beta),0,.11))
    else starter(0,0,0,0)
    if(wet){
      const origin=V(x0-47,bed-22,z0)
      const press=key==='fill'||key==='release'||(key==='cure'&&f>.93)
      pkg.update(origin,active.position,activeRoot.root.quaternion,activeRoot.port(),tip,press&&active.fill<.69,active.fill)
    }else pkg.hide()
    const here=active||poses[gen][+beta]
    const center=here.position.clone().add(V(Math.cos(here.yaw)*here.air.mean*157,0,-Math.sin(here.yaw)*here.air.mean*157))
    if(key==='build'||key==='links')center.set(dock(gen),320,key==='build'?-635:-903)
    if(key==='seat')center.set(dock(gen)-142,183,-slot)
    if(key==='dock'||key==='live')center.set(dock(gen),181,z0)
    if(dark)center.set(0,151,0)
    U.focus.value.copy(center);U.activity.value=key==='fill'||key==='release'||key==='turn'||key==='dock'?.86:.12
    if(mode!=='orbit'){
      const v=view(cue,f,here,center,mode,wet?tip:center)
      const scale=mode==='tank'||dark?Math.max(1,1.53/aspect):Math.max(1,1.32/aspect)
      // Wider lens for tall screens. Pulling the camera back alone puts
      // the front glass and rig between the viewer and the subject.
      const pull=Math.min(1.28,scale)
      camera.zoom=pull/scale
      camera.near=Math.max(2,v.offset.length()*pull*.14);camera.updateProjectionMatrix()
      camera.position.copy(v.goal).addScaledVector(v.offset,pull)
      controls.target.copy(v.goal);camera.lookAt(controls.target)
    }
    if(mode==='orbit'&&camera.near!==2){camera.near=2;camera.updateProjectionMatrix()}
    controls.update()
    deck.view(mode,key)
    render(time,controls.target,refresh)
    return {cue,f,cur,pressure:here.air,plan:p,part,step,tip,pose:here,poses,draws:renderer.info.render.calls}
  }
  return {update,resize,controls,renderer,get sim(){return sim},get plans(){return plans},
    modify(){sim=study(settings);if(withRing!==settings.ring){cache.length=0;withRing=settings.ring}}}
}
