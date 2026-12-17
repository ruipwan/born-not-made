import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makePaired,childSolids} from '../simulator/lineage/paired.mjs'
import {obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {makeHydro,immersion,steelPlate} from '../simulator/lineage/hydro.mjs'
import {elapsed} from '../simulator/lineage/fabricate.mjs'

const read=n=>JSON.parse(readFileSync(new URL('../simulator/'+n,import.meta.url)))
const J=read('doublewall/quilt.json'), D=read('tailcopy/tailcopy.json')
const P=makePaired(J,D,read('lineage/physics/replay.json'))
const H=makeHydro(J,D,P,P.mate.job)
const {abs,sin,cos,min,max,sqrt,hypot,PI}=Math
const sample=(k,f)=>P.sample(P.stages.find(s=>s.key===k),f)
const child=c=>Object.fromEntries(childSolids(J,c).map(s=>[s.id,s]))
const dist=(a,b)=>hypot(...a.map((v,i)=>v-b[i]))
const near=(a,b,label)=>assert.ok(abs(a-b)<1e-9,label+' '+a+' vs '+b)
const mm=v=>(1000*v).toFixed(3)

test('both motor feet and the yoke bear on the circular turntable before the arms let go',t=>{
  const model=child(sample('seatYoke',.66)),disk=model['base.disk']
  const radius=disk.half[0]
  const area=id=>{
    const part=model['yoke.'+id],[u,v]=part.half
    const dx=part.p[0]-disk.p[0],dy=part.p[1]-disk.p[1]
    // Integrate the actual circle, not the corners of its collision box.
    let sum=0
    const n=2000
    for(let i=0;i<n;i++){
      const x=dx-u+2*u*(i+.5)/n,r=sqrt(max(0,radius*radius-x*x))
      sum+=max(0,min(dy+v,r)-max(dy-v,-r))*2*u/n
    }
    return sum
  }
  assert.ok(area('left')>.00015&&area('right')>.00015&&area('spine')>.0011)
  t.diagnostic('Turntable contact area (mm²) '+['left','spine','right'].map(k=>(area(k)*1e6).toFixed(2)).join(' / '))
  for(const [k,start] of [['seatYoke',.66],['seatLinkage',.66],['raiseLinkage',0],
    ['insertRight',0],['unfold',0],['takeTool',0],['park',0],['resume',0]]) {
    for(let i=0;i<=100;i++) {
      const c=sample(k,start+(1-start)*i/100),boxes=child(c)
      const touch=(a,b)=>near(obbDepth(boxes[a],boxes[b]),0,k+' '+a+' / '+b)
      touch('base.disk','base.socket')
      for(const side of ['left','right','spine'])touch('base.disk','yoke.'+side)
      if(c.fixed.link)touch('link.AB','base.key')
      for(const side of ['left','right'])if(c.fixed[side]){
        touch(side+'.foot','yoke.'+side)
        touch(side+'.output',side==='left'?'link.A-.cap':'link.AB')
        const [x,y,z,w]=c.physics[side].q, angle=c.nroot[2]
        near(hypot(x,y),0,'motor tilt')
        near(abs(w*cos(angle/2)+z*sin(angle/2)),1,'motor yaw')
      }
      if(c.toolOn)touch('tool.socket','link.F.eye')
    }
  }
  // Both couplings must be seated while their respective cups still hold.
  for(const [k,f,a,b] of [['seatYoke',.65,'yoke.spine','base.disk'],
    ['seatLinkage',.65,'link.AB','base.key'],['insertRight',.73,'left.foot','yoke.left'],
    ['insertRight',.73,'right.foot','yoke.right']]){
    const c=sample(k,f),boxes=child(c)
    assert.ok(c.held[a.split('.')[0]]&&abs(obbDepth(boxes[a],boxes[b]))<.0001,k+' unsupported handoff')
  }
})

test('articulated members keep their displaced volume and follow the wrist below the surface',()=>{
  const closed=sample('unfold',0).physics.link
  const calc=immersion(H.link,closed),fixed=immersion(H.link,{...closed,articulation:null})
  near(dist(calc.com,fixed.com),0,'folded mass centre')
  const wet=sample('takeTool',1).physics.link
  const down=immersion(H.link,wet),up=immersion(H.link,sample('park',.5).physics.link)
  assert.ok(down.buoyancy>.1&&down.buoyancy<.2&&up.buoyancy===0)
  assert.ok(down.centre[2]<.0805&&dist(down.com,fixed.com)>.05)
  const fully=immersion(H.link,{...wet,level:1})
  near(fully.displaced,H.link.volume,'wet volume')
  near(dist(fully.com,down.com),0,'wet centre of mass')
})

test('static centre of pressure stays inside the skid rectangle during pickup, lift and fold',t=>{
  const frame=child(sample('approach',0)),root=sample('approach',0).nroot
  // At the initial heading pi the base forward direction is world -X.
  const fore=root[0]-frame['base.left.front'].p[0],aft=root[0]-frame['base.left.rear'].p[0]
  const width=abs(frame['base.left.front'].p[1]-root[1])
  const {mass,size,p}=steelPlate
  near(size[0]*size[1]*size[2]*7850,mass,'steel mass')
  assert.ok(p[2]-size[2]/2>0&&p[2]+size[2]/2<.012-.0009)
  assert.ok(size[1]/2<.063-.006&&p[0]-size[0]/2>.005-.152/2+.002)
  let margin=Infinity,limit
  for(const s of P.stages)for(let j=0;j<=240;j++){
    const c=P.sample(s,j/240),[x,y,h]=c.nroot
    let force=0,mx=0,my=0
    for(const [key,pose] of Object.entries(c.physics)){
      if(key!=='base'&&!c.fixed[key]&&!(key==='wrist'&&c.toolOn))continue
      const a=immersion(H[key],pose)
      force+=a.apparent
      mx+=(a.com[0]-x)*a.weight-(a.centre[0]-x)*a.buoyancy
      my+=(a.com[1]-y)*a.weight-(a.centre[1]-y)*a.buoyancy
    }
    assert.ok(force>0)
    const u=(mx*cos(h)+my*sin(h))/force,v=(my*cos(h)-mx*sin(h))/force
    const gap=min(fore-u,u-aft,width-abs(v))
    if(gap<margin){margin=gap;limit=s.key+' '+(j/240).toFixed(3)}
  }
  t.diagnostic('Smallest static support margin '+mm(margin)+' mm at '+limit)
  assert.ok(margin>.008,'tip margin '+mm(margin)+' mm at '+limit)
})

test('paired chassis speed stays below 80 mm/s and no rigid arm jumps between stages',t=>{
  let end,peak=0
  for(const stage of P.stages){
    let prev
    for(let j=0;j<=200;j++) {
      const f=j/200,c=P.sample(stage,f),time=elapsed(stage,f)
      if(!j&&end) {
        for(const name of ['q','cq','red','nroot'])near(dist(c[name],end[name]),0,stage.key+' '+name)
        for(const name of ['q','red'])near(dist(c.mate[name],end.mate[name]),0,stage.key+' B '+name)
        for(const name of ['wrist','cw','grip','toolGrip','toolCrank'])near(c[name],end[name],stage.key+' '+name)
        const before=child(end),after=child(c)
        for(const [id,b] of Object.entries(before)){
          const a=after[id]
          assert.ok(a&&dist(a.p,b.p)<.0001,id+' centre discontinuity at '+stage.key)
          const q=abs(a.r.reduce((d,x,i)=>d+x*b.r[i],0))
          assert.ok(q>cos(.1*PI/360),id+' orientation discontinuity at '+stage.key)
        }
      }
      if(prev)for(const [a,b] of [[c,prev.c],[c.mate,prev.c.mate]]){
        peak=max(peak,dist(a.red,b.red)/(time-prev.time))
      }
      prev={c,time}
      end=c
    }
  }
  t.diagnostic('Peak tail speed '+mm(peak)+' mm/s')
  assert.ok(peak<.080)
})
