import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeFolded } from '../simulator/lineage/folded.mjs'
import T from '../assets/vendor/three-r147/three.min.js'
import { fitFolded } from '../simulator/lineage/foldview.mjs'
import { folded, linkageLayout, linkageNodes, profile } from '../simulator/lineage/linkage.mjs'
import { copyPose, makeLineage, locate, startTime } from '../simulator/lineage/relay.mjs'
import { elapsed, stageTime, trace } from '../simulator/lineage/fabricate.mjs'
import { section } from '../simulator/lineage/slices.mjs'

const read = name => JSON.parse(readFileSync(new URL('../simulator/'+name, import.meta.url)))
const J = read('doublewall/quilt.json'), D = read('tailcopy/tailcopy.json')
const program = makeFolded(J,D), line = makeLineage(J,D,program)
const build = round => round.slice(0,round.findIndex(s=>s.k==='gel'))
const stages = build(line.rounds[0])
const sample = (s,f) => copyPose(line,J,D,{s,f})
const at = (key,f) => sample(stages.find(s=>s.k===key),f)
const { abs, hypot, cos, sin, max, PI } = Math
const A = J.arm, deg = PI/180, layout = linkageLayout(J)
const distance = (p,q) => hypot(...p.map((x,i)=>x-q[i]))
const close = (a,b,where,e=1e-8) => {
  const d = Array.isArray(a) ? distance(a,b) : abs(a-b)
  if(!(d<e))assert.fail(where+' error '+d+' from '+a+' to '+b)
}
function limits([yaw,shoulder,elbow],wrist,where) {
  assert.ok(abs(yaw)<=110*deg+1e-10 && shoulder>=-1e-10 && shoulder<=110*deg+1e-10 &&
    elbow>=-1e-10 && elbow<=85*deg+1e-10 && abs(wrist)<=PI+1e-10,where+' joint limit')
}

// The flange, nozzle and offset cup are distinct points. Rebuild them
// from the joint angles instead of reusing the IK target on a carried item.
function tool({red:[x,y,b], q:[u,v,w], wrist, grip, ext}) {
  const h = b+u, r = A.SF+A.L1*sin(v)+A.L2*cos(w)+A.STEM_F
  const X = x+J.base[0]*cos(b)+r*cos(h), Y = y+J.base[0]*sin(b)+r*sin(h)
  const Z = J.base[2]+A.SZ+A.HEAD_BOT+A.L1*cos(v)-A.L2*sin(w)
  return {
    tip:[X,Y,Z-A.tools.cup-(A.tools.needle-A.tools.cup)*ext],
    cup:[X-A.MAG.off*cos(h+wrist),Y-A.MAG.off*sin(h+wrist),Z-A.tools.cup+.008+.007*grip]
  }
}
function shoulder({nroot:[x,y,b],cq:[yaw]}) {
  return [x+A.SF*cos(b+yaw),y+A.SF*sin(b+yaw),J.base[2]+A.SZ]
}

test('one in-body print uses the parent nozzle on both wet moves and closed-valve travel',t=>{
  assert.deepEqual(Object.keys(program.jobs),['Linkage'])
  const job = program.jobs.Linkage, s = stages.find(s=>s.k==='printLinkage')
  const mid = (a,b) => a.map((x,i)=>(x+b[i])/2)
  let length = 0, worst = 0
  for(const move of job.moves) {
    const time = s.approach+move.t+move.duration/2, f = stageTime(s,time)
    close(elapsed(s,f),time,'process time')
    const c = sample(s,f), {fab} = c
    assert.ok(fab.docked && fab.head.move===move && !fab.vac)
    close(c.red,c.head,'printed with the tail apart')
    limits(c.q,c.wrist,s.k)
    // Symmetric acceleration and deceleration put the nozzle at half
    // distance at half the duration, including a triangular speed curve.
    worst = max(worst,distance(tool(c).tip,mid(move.a,move.b)))
    const d = move.wet ? distance(move.a,move.b) : 0
    close(fab.volume,(length+d/2)*section,'extruded volume',1e-12)
    length+=d
  }
  assert.ok(length>0 && worst<1e-8,'tool error '+worst+' m')
  close(program.volume,length*section,'total structural ink',1e-12)
  t.diagnostic(job.moves.length+' moves through the process clock, maximum nozzle error '+worst+' m')
})

test('one undocking carries the whole linkage and the same cup places the opposed drives',t=>{
  let departures=0, returns=0, joined=true, worst=0
  const grasps=[]
  for(const s of stages) {
    let held=false
    for(let i=0;i<=500;i++) {
      const c = sample(s,i/500), {fab} = c, where = s.k+' #'+i
      limits(c.q,c.wrist,where)
      limits(c.cq,c.cw,where+' child')
      assert.ok(c.ext>=-1e-9 && c.ext<=1+1e-9,where+' extension')
      if(fab.docked!==joined) {
        if(joined)departures++
        else returns++
        joined=fab.docked
      }
      if(joined)close(c.red,c.head,where+' docking')
      if(fab.head)assert.equal(s.k,'printLinkage')
      if(s.k==='liftLinkage'){
        // Match the two swept boxes checked against the Double Wall
        // skins in linkage.test.mjs, before allowing a sideways move.
        const [x,y,z]=c.link.a.map((v,j)=>v-layout.origin[j])
        close([x,y],c.red.slice(0,2),where+' shifted load')
        if(!joined)close(z,.1032,where+' exit height')
        if(abs(y)>1e-8)close(x,-.310,where+' early sideways move')
      }
      if(!fab.vac)continue
      if(!held){grasps.push(s.k);held=true}
      let centre
      if(s.motor!==undefined)centre=fab.drives[s.motor]
      else {
        close(c.link.tilt,0,where+' tilted before release')
        close(c.cq.slice(1),folded,where+' motion during pickup')
        centre=c.link.a.map((x,j)=>x+layout.pickup[j])
      }
      worst=max(worst,distance(tool(c).cup,centre))
    }
  }
  assert.deepEqual(grasps,['liftLinkage','seatLinkage','insertLeft','insertRight'])
  assert.equal(departures,1)
  assert.equal(returns,1)
  assert.ok(joined && worst<1e-8,'cup tracking error '+worst+' m')
  t.diagnostic('One departure and return, maximum cup error '+worst+' m')
})

test('the shoulder stays pinned through the quarter turn and both drive insertions',()=>{
  const before=at('raiseLinkage',0)
  const {roll}=program
  assert.ok(roll.duration>0 && roll.load>0 && roll.preload>roll.load)
  assert.ok(roll.I>0 && roll.damping>0 && roll.rate>0)
  close(stages.find(s=>s.k==='raiseLinkage').real,roll.duration,'passive rotation time')
  close(before.link.tilt,0,'flat on base')
  close(at('raiseLinkage',1).link.tilt,PI/2,'upright')
  let angle=0
  for(const key of ['raiseLinkage','insertLeft','insertRight']) {
    const s = stages.find(s=>s.k===key)
    let carried=false
    for(let i=0;i<=500;i++){
      const c=sample(s,i/500), {link,fab}=c
      if(key==='raiseLinkage')close(link.tilt,roll.at(i/500),'spring position')
      assert.ok(link.tilt>=angle-1e-10 && link.tilt<=PI/2+1e-10,key+' reversed or over-rotated')
      angle=link.tilt
      close(link.a,shoulder(c),key+' shoulder')
      close(link.a,before.link.a,key+' hinge drift')
      close(c.cq.slice(1),folded,key+' unfolded before engaging motors')
      if(s.motor===undefined)assert.ok(!fab.vac)
      else {
        const m=program.drives[s.motor]
        if(fab.vac)carried=true
        else close(fab.drives[s.motor],carried?m.target:m.stock,key+' loose motor moved')
      }
    }
    if(s.motor!==undefined)assert.ok(carried,key+' missing drive transfer')
  }
  close(at('unfold',1).cq.slice(1),[20*deg,25*deg],'child extension')
})

test('the actual rails and plates clear the drive seats and shoulder bearing during turnover',()=>{
  const arm=new T.Group(),yaw=new T.Group()
  const modules=Object.fromEntries(D.order.map(k=>[k,{items:[],links:[]}]))
  const rig={PARTS:{A_B_Rot:{}},R3:{arm},ORG:{yaw},modules,drives:[0,1,2].map(()=>new T.Group())}
  fitFolded(T,rig,J,program,new T.MeshBasicMaterial(),()=>{})
  // The yoke is yawed by pi and the reference mesh adds a quarter turn.
  // Translate the resulting boxes into coordinates relative to shoulder A.
  yaw.rotation.z=PI*1.5
  yaw.position.set(A.SF,0,-A.SZ)
  yaw.updateMatrixWorld(true)
  const boxes=yaw.children.map(m=>{
    const box=new T.Box3().setFromObject(m), centre=box.getCenter(new T.Vector3())
    // Coaxial bearing and key are fixed in the rolling frame as well.
    // Test their full enclosing boxes once in that frame. Rotating the
    // boxes' corners around the pin would sweep a fictitious larger radius.
    const coaxial=m.geometry.type==='CylinderGeometry'&&hypot(centre.y,centre.z)<1e-8
    return {box,coaxial}
  })
  for(const sign of [-1,1]) {
    const id=sign===-1?1:2, drive=rig.drives[id]
    drive.position.x=sign*.004
    yaw.add(drive)
    yaw.updateMatrixWorld(true)
    const foot=new T.Box3().setFromObject(drive)
    const pads=boxes.filter(({box})=>box.min.y<foot.max.y && box.max.y>foot.min.y)
    close(foot.min.z,max(...pads.map(({box})=>box.max.z)),'drive foot misses its seat')
    const top=program.drives[id].stock[2]
    close(foot.min.z+top-.021,J.tank.zf,'loose drive misses the glass')
  }
  const links=arm.getObjectByName('Articulated linkage')
  links.updateMatrixWorld(true)
  for(const link of links.children) {
    const g=link.geometry,p=g.attributes.position,ix=g.index.array
    const points=Array.from({length:p.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(link.matrixWorld))
    const tri=new T.Triangle(),turn=new T.Matrix4()
    const bounds=new T.Box3().setFromPoints(points)
    for(let i=0;i<=90;i++){
      turn.makeRotationX(i*deg)
      const extent=bounds.clone().applyMatrix4(turn)
      const closeBoxes=boxes.filter(({box,coaxial})=>(!coaxial||i===0)&&box.intersectsBox(extent))
      if(!closeBoxes.length)continue
      const turned=points.map(p=>p.clone().applyMatrix4(turn))
      for(let j=0;j<ix.length;j+=3){
        tri.set(turned[ix[j]],turned[ix[j+1]],turned[ix[j+2]])
        for(const {box} of closeBoxes){
          if(box.intersectsTriangle(tri))assert.fail(link.name+' touches yoke at '+i+'°')
        }
      }
    }
  }
  assert.ok(boxes.length && links.children.length===7)
})

test('manufacturing transitions preserve both arms, their tools and the locations of the motors',()=>{
  for(let i=1;i<stages.length;i++) {
    const a=sample(stages[i-1],1), b=sample(stages[i],0), k=stages[i].k
    for(const name of ['q','red','head','nroot','cq','wrist','grip','ext','cw','toolGrip','toolCrank'])
      close(a[name],b[name],k+' '+name)
    assert.equal(a.toolOn,b.toolOn,k+' tool changed owner at boundary')
    for(const name of ['cup','tip'])close(tool(a)[name],tool(b)[name],k+' '+name)
    close(a.fab.volume,b.fab.volume,k+' volume',1e-12)
    a.fab.drives.forEach((p,j)=>close(p,b.fab.drives[j],k+' drive '+j))
    if(a.link?.ready&&b.link?.ready) {
      close(a.link.a,b.link.a,k+' anchor')
      close(a.link.tilt,b.link.tilt,k+' tilt')
    }
  }
  const end=sample(stages.at(-1),1)
  close(end.q,line.home,'return to head')
  close(end.nroot,line.waiting.nroot,'parking position')
  close(end.cq,line.waiting.cq,'parking pose')
  assert.deepEqual(end.installed,D.order)
})

function childFlange({nroot:[x,y,b],cq:[a,s,e],cw}) {
  const r=A.SF+A.L1*sin(s)+A.L2*cos(e)+A.STEM_F
  return {
    origin:[x+r*cos(a+b),y+r*sin(a+b),J.base[2]+A.SZ+A.L1*cos(s)-A.L2*sin(e)+A.HEAD_BOT],
    heading:a+b+cw
  }
}
test('motors clear both shells and the turning child clears the chamber',t=>{
  const q=J.quilt, bytes=gunzipSync(Buffer.from(q.outer,'base64'))
  // Supporting lines bound every triangle of the chamber in plan view.
  const planes=[0,15,30,45,60,75,90].map(a=>{
    const u=cos(a*deg),v=sin(a*deg)
    let edge=-Infinity
    for(let i=0;i<bytes.length;i+=6)
      edge=max(edge,q.scale*(u*bytes.readInt16LE(i)+v*bytes.readInt16LE(i+2)))
    return {u,v,edge}
  })
  // The narrow lower lip shares X with the waiting motor. Keep the
  // bounding boxes of the few triangles in front of x=20 mm separately.
  const lip=[]
  for(const {v,t} of [J.hull.tail,J.hull.floor_mesh])for(let i=0;i<t.length;i+=3){
    const coords=j=>[v[3*t[i]+j],v[3*t[i+1]+j],v[3*t[i+2]+j]]
    const x=max(...coords(0))
    if(x>.020)lip.push([x,Math.min(...coords(1)),max(...coords(1)),Math.min(...coords(2))])
  }
  const seat=stages.find(x=>x.k==='seatLinkage').step
  let gap=Infinity
  for(const s of stages)for(let i=0;i<=100;i++){
    const c=sample(s,i/100), {a,heading:h,tilt:r}=c.link
    for(const [j,[x,y,z]] of c.fab.drives.entries()){
      const w=j===0?.025:.024,d=j===0?.025:.035
      const X=x-c.red[0],Y=y-c.red[1],b=c.nroot[2]
      const U=w*abs(cos(b))+d*abs(sin(b)),V=d*abs(cos(b))+w*abs(sin(b))
      assert.ok(y-V>planes.at(-1).edge && X-U>.020,s.k+' drive appears inside a shell')
      if(X-U<=J.read.dock_x)for(const [front,lo,hi,bottom] of lip)
        assert.ok(X-U>front||Y+V<lo||Y-V>hi||z<bottom,s.k+' drive at lower lip')
    }
    if(s.step<seat)continue
    const nodes=Object.values(linkageNodes(J,...c.cq.slice(1)))
    let best=-Infinity
    for(const {u,v,edge} of planes){
      const U=-u*cos(h)-v*sin(h),side=u*sin(h)-v*cos(h)
      const V=side*cos(r),W=-side*sin(r)
      const extent=Math.min(...nodes.map(([x,y])=>U*x+V*y))
      const width=profile.radius*hypot(U,V)+layout.size[2]/2*abs(W)
      best=max(best,u*a[0]+v*a[1]+extent-width-edge)
    }
    gap=Math.min(gap,best)
  }
  assert.ok(Number.isFinite(gap)&&gap>0,'moving links near chamber '+gap)
  t.diagnostic('Minimum sampled separation of links from chamber in plan '+(gap*1000).toFixed(2)+' mm')
})
test('the child collects its wrist at rest on the glass and rotates it clear of the chamber',t=>{
  const bytes=gunzipSync(Buffer.from(J.quilt.outer,'base64'))
  let front=-Infinity,side=-Infinity
  for(let i=0;i<bytes.length;i+=6) {
    front=max(front,bytes.readInt16LE(i)*J.quilt.scale)
    side=max(side,bytes.readInt16LE(i+2)*J.quilt.scale)
  }
  // Conservative horizontal envelopes for the whole chamber, the tool
  // body, the offset cup and both ends of the folding crank.
  let gap=Infinity,locked=false,turned=false
  for(const key of ['takeTool','park','resume'])for(let i=0;i<=500;i++) {
    const c=at(key,i/500), flange=childFlange(c), seat=program.seat
    if(c.toolOn&&!locked) {
      close(flange.origin,seat.origin,'wrist pickup')
      close(flange.heading,seat.heading,'wrist alignment')
      locked=true
    }
    assert.equal(c.toolOn,locked)
    if(locked && abs(c.cw)>.3)turned=true
    const {origin:[x,y,z],heading:h}=locked?flange:seat
    const tilt=PI/2*(1-c.toolCrank), {L,H,T}=J.r2.crank
    const reach=.004+L*cos(tilt)+T*sin(tilt)
    const heel=z-A.tools.cup+.008+.007*c.toolGrip
    if(!locked)close(heel,J.tank.zf,'loose cup did not rest on glass')
    assert.ok(Math.min(heel,z-A.tools.cup,z-H+L*sin(tilt)-T*cos(tilt))>=J.tank.zf-1e-9)
    const xmax=line.x1-line.rounds.at(-1)[0].dx
    for(const [d,r] of [[-A.MAG.off,.0075],[0,.025],[reach,.003]]) {
      const X=x+d*cos(h),Y=y+d*sin(h)
      gap=Math.min(gap,max(X-front,Y-side)-r,xmax-X-r,line.y1-abs(Y)-r)
    }
  }
  assert.ok(locked && turned && gap>0,'wrist handoff or clearance')
  t.diagnostic('Minimum sampled tool envelope gap '+(gap*1000).toFixed(2)+' mm')
})

test('each child inherits its own working arm and repeats the single-print sequence after arbitrary seeks',()=>{
  const order=['approach','printLinkage','setLinkage','liftLinkage','seatLinkage','raiseLinkage',
    'insertLeft','insertRight','unfold','takeTool','park','resume']
  assert.deepEqual(stages.map(s=>s.k),order)
  let seed=917
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const cases=[]
  for(const [g,round] of line.rounds.entries()) {
    assert.deepEqual(build(round).map(s=>s.k),order)
    const start=sample(round[0],0)
    if(g) {
      const last=line.rounds[g-1].at(-1), parent=sample(last,1)
      assert.equal(last.k,'relay_gel')
      close(parent.cq,start.q,'inherited arm pose')
      close(parent.nroot[0]+last.dx,round[0].dx+J.base[0],'inherited base')
    }
    for(const s of build(round)) {
      const f=.01+.98*rand()
      const p=sample(s,f)
      cases.push({s,f,original:JSON.stringify(p),rank:rand()})
    }
  }
  for(const {s,f,original} of cases.sort((a,b)=>a.rank-b.rank)) {
    const params = new URLSearchParams({gen:s.g+1,stage:s.k,f})
    const hit = locate(line,startTime(line,params))
    assert.equal(hit.s,s)
    close(hit.f,f,s.k+' deep link')
    assert.equal(JSON.stringify(sample(s,f)),original,s.k+' seek changed arm state')
  }
})

test('downloaded review trace contains one deposition job and the independent child poses',()=>{
  const out=trace(program)
  assert.ok(!/NaN|undefined|Infinity/.test(out))
  const lines=out.split('\n')
  const path=lines.filter(l=>l.startsWith('G1 '))
  const job=program.jobs.Linkage
  assert.equal(path.length,job.beads.length/6)
  assert.equal(new Set(path.map(l=>l.match(/Z-plane (\d+)/)[1])).size,48)
  close(Number(path.at(-1).match(/ E([0-9.]+)/)[1]),1e6*job.volume,'review volume',1e-6)
  assert.match(out,/; raiseLinkage .* R 90.0000 Child B /)
  assert.match(out,/; unfold .* Child Q 0.0000 20.0000 25.0000 0.0000/)
  assert.equal(lines.filter(l=>l.startsWith('M0 ; Align')).length,1)
})
