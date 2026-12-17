// The Double Wall track is end-exclusive. Tail Copy includes its last frame.
// Each child gets a permanent arm ID before it ever becomes the active parent.
import {clearTransfer} from './postures.mjs?v=pair2'
import { adjustGrip } from './pickup.mjs?v=well1'

import { gelLevel } from './slices.mjs?v=fold1'
import { sampleProgram, elapsed } from './fabricate.mjs?v=fold1'

export const names = ['I', 'II', 'III', 'IV']
export const modules = { M1: 'Base', P: 'Power', M2: 'Upper arm', M3: 'Forearm', M4: 'Wrist' }
const clamp = x => Math.min(1, Math.max(0, x))
const smooth = u => { const v = clamp(u); return v**3 * (10 - 15*v + 6*v*v) }
const mix = (a,b,t) => a + (b-a)*t
const angle = (a,b,t) => a + Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
const blend = (a,b,t,r=-1) => a.map((v,k) => (k===r ? angle : mix)(v,b[k],t))
const pose = (a,b,t) => blend(a,b,t,2)
const extend = (p, d) => [p[0]+d*Math.cos(p[2]),p[1]+d*Math.sin(p[2]),p[2]]
const joint = (F,i) => [F.q0[i],F.q1[i],F.q2[i]]

const groups = {
  gel:'Head', kit:'Head', change:'Head', print:'Head', cure:'Head',
  birth_a:'Birth', birth_b:'Birth', birth_c:'Birth', birth_d:'Birth', free:'Birth',
  position:'Tail', tail_print:'Tail', tail_cure:'Tail',
  tail_birtha:'Open', tail_birthb:'Open', tail_birthd:'Open',
  aside:'Open', release:'Open', lane:'Open',
  fold:'Assemble', drivein:'Seat', prime:'Seat', ballast:'Seat', leave:'Seat',
  return:'Pair', join:'Pair', relay_gel:'Pair'
}
const copyText = {
  position:['Clear the mouth','The newborn head moves clear. The parent retracts its crank and starts a second print.'],
  tail_print:['Print the tail','The same nozzle lays down the two folded skins of the new tail in the gel.'],
  tail_cure:['Cure the tail','The webs between the skins leave channels for inflation.'],
  tail_birtha:['Open the folds','The nozzle switches to air. The keel lifts the folded tail.'],
  tail_birthb:['Push the tail','The wrist pushes as air opens the two walls beyond the lip.'],
  tail_birthd:['Clear the lip','The parent backs away. The new tail opens with its empty cuff facing the parent.'],
  aside:['Move aside','The parent moves its own head to the far side of the tank.'],
  release:['Release the cuff','The parent releases its head temporarily. Its arm stays in its own tail.'],
  lane:['Approach the new tail','The parent moves clear as the folded arm returns to the open cuff.'],
  fold:['Fold the new arm','The child tests wrist rotation and folds its own links to enter the cuff.'],
  drivein:['Seat the arm','The new arm drives its own base into the printed tail.'],
  prime:['Align the two tails','The parent lines up with the open cuff of the new tail.'],
  ballast:['Fill the ballast','Gel passes into the new base. The two arms remain on separate mounts.'],
  leave:['Separate','The two tails move apart, each with its own working arm.'],
  return:['Return to the parent','The original tail returns to its own head. The new tail turns to face its own head.'],
  join:['Dock the child','The child closes the last gap under its own drive. Both arms stay with their owners.'],
  relay_gel:['Fill the new head','The child fills its own print chamber. The parent remains intact.']
}
function copyStage(key, disp, real, source) {
  const part = key.match(/^(pick|carry|place)(M[1-4]|P)$/)
  const id = part?.[2], word = modules[id]?.toLowerCase()
  const [name,text] = part ? ({
    pick: ['Pick up the '+word, 'The parent centres its cup on the '+word+' and lifts it from the glass.'],
    carry:['Carry the '+word, 'The cup keeps the '+word+' attached throughout the move.'],
    place:['Fit the '+word, id==='M1' ? 'The new base comes to rest on its own wheels.' :
      id==='M4' ? 'The wrist locks onto the forearm with its own nozzle, cup and folding crank.' :
        'The parent seats the '+word+' on the new arm before releasing the cup.']
  })[part[1]] : copyText[key]
  if(id==='M1'){
    const base={
      pick:['Engage the base','The parent lowers its cup onto the new base. The wheels carry the weight of the three drives.'],
      carry:['Guide the base','The cup guides the chassis along the glass. Its wheels stay on the floor.'],
      place:['Align the base','The parent releases the base in position for the power pack.']
    }[part[1]]
    return {key,name:base[0],text:base[1],part:id,disp,real,source:'tail',i0:source.i0,i1:source.i1+1}
  }
  return {key, name, text, part:id, disp, real, source:source?'tail':'connect',
    i0:source?.i0, i1:source ? source.i1+1 : undefined}
}
export function makeLineage(data, copy, program) {
  const F = data.fr, ref = Object.fromEntries(data.stages.map(s=>[s.key,s]))
  const ends = Object.fromEntries(copy.stages.map(s=>[s.key,s]))
  const last = ends.leave.i1, final = copy.fr[last]
  const stride = program.stride ?? 1.50, free = ref.free.i1-1, home = program.home?.q ?? joint(F,ref.gel.i0)
  const delta = Math.hypot(...extend(final.F.slice(2,5),data.base[0]).slice(0,2).map((v,i)=>v-final.nroot[i]))
  if(delta > .00005 || copy.order.some(id=>final.parts[id][4] !== (id==='P' ? 5 : 3)))
    throw new Error('The independently assembled arm must seat in the new tail')
  const cycle = []
  const add=(key,name,group,disp,real,text)=>cycle.push({key,name,group,disp,real,text,source:'connect'})
  const rename={print:'tail_print',cure:'tail_cure',birtha:'tail_birtha',birthb:'tail_birthb',
    birthd:'tail_birthd',relay:'aside',dock:'prime'}
  function replay(start,end,speed) {
    for(const s of copy.stages.slice(start,end))
      cycle.push(copyStage(rename[s.key]||s.key,s.disp/speed,s.real,s))
  }
  if(program.sample) cycle.push(...program.stages)
  else {
    add('approach','Fill the joined head','Print arm',4,24,'The head and tail start locked together. The onboard arm reaches into the gel behind the head opening.')
    cycle.push(...program.stages)
    add('openWork','Move to assembly','Assemble',8,260,'All structural passes are complete. The parent moves its head aside and takes its arm to the cured modules.')
    replay(8,24,2)
    add('park','Move the arm clear','Assemble',6,36,'The assembled arm rolls aside under its own power to clear the opening.')
    add('resume','Return to the chamber','Head',8,260,'The parent docks with its own head. The new arm waits beside it.')
  }
  cycle.push(...data.stages.slice(1,data.stages.indexOf(ref.free)+1).map(s=>({...s,source:'head'})))
  cycle.push(copyStage('position',6,160))
  replay(0,8,1.35)
  add('unpark','Return to the cuff','Seat',6,40,'The folded arm returns on its wheels and turns to face its new tail.')
  replay(24,28,1.35)
  cycle.push(copyStage('return',11,360),copyStage('join',6,120),
    copyStage('relay_gel',ref.relay_gel.disp,ref.relay_gel.real))
  if(program.shared)cycle.splice(program.stages.length)
  // Keep short substeps in the score. Group adjacent steps on the scrubber
  // so the full run is also legible on a phone.
  const chapters={approach:'Print',printLinkage:'Print',setLinkage:'Print',
    seatYoke:'Assemble',seatLinkage:'Assemble',raiseLinkage:'Assemble',insertRight:'Assemble',
    unfold:'Test',park:'Test'}
  const pass=program.successions
  const count=program.shared&&!pass?1:names.length
  const sequence=[], rounds=[], tracks=[]
  let total=0, real=0
  for(let g=0;g<count;g++){
    const round=[], track=[]
    for(const s of pass?[...cycle,...pass]:cycle){
      const label = (pass&&chapters[s.key]) || s.group || (s.part ? 'Assemble' : groups[s.key])
      if(track.at(-1)?.name !== label) track.push({name:label,d0:total,disp:0})
      const stage = {...s,n:sequence.length+1,k:s.key,g,dx:g*stride,d0:total,r0:real,local:track.length-1}
      round.push(stage)
      sequence.push(stage)
      track.at(-1).disp+=s.disp
      total+=s.disp
      real+=s.real
      if(g===names.length-1 && s.key==='cure') break
    }
    rounds.push(round)
    tracks.push(track)
  }
  const old=program.shared?[]:names.slice(1).map((_,g)=>[g*stride+final.head[0],final.head[1]])
  const waiting=park(copy,data.tank.zf,1)
  return {sequence, rounds, tracks, total, real, stride, old, delta, program,waiting,
    x0:program.shared?-.78:-1.50, x1:pass?stride*count+1.72:program.shared?1.26:stride*(names.length-1)+(program.mate?1.68:.615), y1:pass?1.10:program.shared?.61:program.mate?1.17:.635,
    home, free, last, ends, ref, mount:ref.relay_gel.i1-1}
}

// All transformations are evaluated from the playhead. Seeking in either
// direction must never change which arm owns a link or which parts are loose.
function clearBase(red,x) {
  // Curve around the loose drive base on the way to the parts and back.
  if(x>550 && x<571) red[1]+=.080*Math.sin(Math.PI*(x-550)/21)**2
}
export function sampleTail(D,x,floor) {
  const i = Math.floor(x), u = x-i, a=D.fr[i], b=D.fr[i+1] || a
  const red = pose(a.red,b.red,u), head = pose(a.head,b.head,u)
  const q=blend(a.q,b.q,u), cq=blend(a.cq,b.cq,u)
  const parts={}
  for(const id of D.order){
    const p=a.parts[id] || D.fr[590].parts[id], next=b.parts[id] || p
    parts[id]=[...blend(p.slice(0,4),next,u,3),p[4]]
  }
  adjustGrip(D,x,red,q,parts,floor)
  clearBase(red,x)
  const installed=D.order.filter(id=>parts[id][4] === (id==='P'?5:3))
  // Keep the full short nozzle clear of the base during the folded transit.
  if(installed.includes('M4')) cq[2]=Math.min(cq[2],71.5*Math.PI/180)
  // The original bare flange had no nozzle. Stow both equipped wrists
  // during ballast transfer so neither tool crosses the opposite shell.
  if(x>=1849){
    const u=smooth((x-1849)/15)*(1-smooth((x-1990)/19))
    const a=blend(q,[-.55,.1726,1.3694],u)
    const b=blend(cq,[0,0,71.5*Math.PI/180],1-smooth((x-1990)/19))
    for (let j=0;j<3;j++){q[j]=a[j]; cq[j]=b[j]}
  }
  const tail=a.F.slice(2,5), kf=mix(a.F[1],b.F[1],u)
  const nroot=x>=1849 ? extend(tail,-.115) : a.nroot && pose(a.nroot,b.nroot||a.nroot,u)
  const clip = b.F[5]>1 ? a.F[5] : mix(a.F[5],b.F[5],u)
  const wristTest=smooth((x-1740)/16)-smooth((x-1760)/28)
  return {x,red,head,q,cq,nroot,parts,installed,tail,kf,clip,mode:a.F[0],
    crank:mix(a.crank,b.crank,u),gel:mix(a.gel,b.gel,u),pen:mix(a.pen,b.pen,u),
    grip:smooth((x-575)/15)*(1-smooth((x-1730)/15)),cw:wristTest*.32,wrist:0}
}
// Two turns about the wheel axle and a straight drive. Keep the power
// pack in the base frame while the deployed wrist clears the parent.
function park(D,floor,t) {
  const c=sampleTail(D,1789,floor)
  const yaw=Math.PI*(1-.5*smooth(4*t)+.5*smooth(4*t-3))
  const y=.17+.25*smooth(2*t-.5)
  c.nroot=extend([.395,y,yaw],-.005)
  const p=extend(c.nroot,.113)
  c.parts.P=[p[0],p[1],c.parts.P[2],yaw+Math.PI/2,5]
  return c
}
function waitingArm(c,w) {
  return Object.assign(c,{nroot:w.nroot,parts:w.parts,cq:w.cq,cw:w.cw,installed:w.installed})
}
function prepare(line,J,D,s,f) {
  const floor=J.tank.zf, k=s.k
  let c=sampleTail(D,590,floor)
  if(s.source==='fab')Object.assign(c,sampleProgram(J,line.program,s,f))
  else if(k==='park')c=park(D,floor,f)
  else if(k==='approach'){
    const t=smooth(f)
    c={...c,head:[0,0,0],red:[0,0,0],q:blend(line.home,line.program.first.q,t),grip:t,
      level:mix(J.fr.gel[line.ref.gel.i0],gelLevel,t),fab:{docked:true,counts:line.program.empty,done:[],landed:[],volume:0,
      drives:line.program.drives.map(m=>m.stock)}}
  }
  else if(k==='openWork'||k==='resume'){
    const entering=k==='openWork',loose=c.parts
    const u=entering?f:1-f
    const x=380+209*u
    c=sampleTail(D,x,floor)
    const correction=.092*(1-smooth((x-380)/79))
    c.red[0]-=correction;c.head[0]-=correction
    if(!entering)c.red[0]-=.035*smooth((x-574)/15)
    c.q=blend(entering?line.program.first.q:line.home,c.q,smooth(u*4))
    c.grip=entering?1:smooth(u*4)
    if(entering){
      c.parts=loose
    }else waitingArm(c,line.waiting)
  }else c=sampleTail(D,mix(s.i0,s.i1,f),floor)
  return Object.assign(c,{mode:0,z:c.level??J.fr.gel[line.free],nbx:0,early:true,gel:0,pen:0})
}
export function copyPose(line,J,D,st) {
  const c=rawCopyPose(line,J,D,st)
  if(line.program.mate&&st.s.source!=='fab'&&st.s.source!=='head')
    return clearTransfer(J,st.s,st.f,c)
  return c
}
function rawCopyPose(line,J,D,st) {
  const {s,f}=st, k=s.k, F=J.fr, {ends,last,free,stride,home}=line
  if(s.source==='fab' && line.program.sample) return line.program.sample(s,f)
  if(s.source==='fab'||['approach','openWork','park','resume'].includes(k)||s.part||k==='fold')
    return prepare(line,J,D,s,f)
  if(k==='unpark'){
    const c=park(D,J.tank.zf,1-smooth(Math.max(0,(f-.1)/.9)))
    c.red[0]+=.035*(1-smooth(f/.1))
    c.nbx=stride-J.read.nb_dock_tdx;c.z=J.fr.gel[free]
    return c
  }
  const ix=s.source==='tail' ? mix(s.i0,Math.min(last,s.i1),f) : k==='position'?0:last
  const C=sampleTail(D,ix,J.tank.zf)
  C.nbx=stride-J.read.nb_dock_tdx
  C.z=J.fr.gel[free]
  if(k==='position'){
    const a=smooth(f)
    C.q=blend(joint(F,free),C.q,a)
    C.red=C.head=pose([F.hdx[free],F.hdy[free],0],C.head,a)
    C.crank=mix(F.crank[free],0,smooth(2*f))
    C.nbx=mix(F.nbx[free],C.nbx,smooth(f*1.4))
    C.z=mix(C.z,D.gel,a)
  }else if(s.source==='tail'){
    C.z=mix(D.gel,C.z,smooth((ix-ends.birthd.i0)/(ends.birthd.i1-ends.birthd.i0)))
  }else{
    const t=k==='return'?f:1
    const v=mix(ends.lane.i1,ends.relay.i1,t), i=Math.floor(v)
    C.red=pose(D.fr[i].red,D.fr[i+1].red,v-i)
    clearBase(C.red,v)
    C.red[0]+=(D.fr[last].red[0]-D.fr[ends.lane.i1].red[0])*(1-smooth(t*5))
    // Drop the tiny 2π rounding residue before both bodies park.
    C.head[2]=angle(C.head[2],0,smooth(t))
    C.red[2]=angle(C.red[2],0,smooth((t-.95)/.05))
    // Keep the parent's tool folded clear of the cuff as it returns.
    C.q=blend(C.q,home,smooth((t-.76)/.24))
    C.cq=blend(C.cq,home,smooth(t*3))
    const yaw=mix(C.nroot[2],0,smooth((t-.32)/.66))
    const join=k==='return'?0:k==='join'?smooth(f):1
    C.nroot=[mix(C.nroot[0],stride+J.base[0],join),0,yaw]
    C.tail=extend(C.nroot,-J.base[0])
    const pack=extend(C.nroot,.113)
    C.parts.P=[pack[0],pack[1],J.base[2]+.04,pack[2]+Math.PI/2,5]
    if(k==='relay_gel'){
      const {i0,i1}=line.ref.relay_gel,x=mix(i0,i1-1,f),i=Math.floor(x)
      for(const key of ['gn','zn','lc','zt']) C[key]=mix(F[key][i],F[key][Math.min(i+1,i1-1)],x-i)
    }
  }
  if(k==='position'||ix<=590)waitingArm(C,line.waiting)
  return C
}
export function locate(line, t) {
  let i = line.sequence.findIndex(s => t < s.d0 + s.disp)
  if (i < 0) i = line.sequence.length - 1
  const s = line.sequence[i]
  const f = t >= line.total ? 1 : Math.max(0, Math.min(1, (t - s.d0) / s.disp))
  return { i, s, f, tau: elapsed(s,f) }
}

export function startTime(line, params) {
  const t = Number(params.get('t'))
  if (params.has('t') && Number.isFinite(t)) return Math.max(0, Math.min(t, line.total - 0.001))
  const key = params.get('gen') || params.get('parent') || 'I'
  const g = Math.min(names.length - 1, Math.max(0, names.indexOf(key.toUpperCase()), (+key || 1) - 1))
  const round = line.rounds[Math.floor(g)] || line.rounds[0]
  const stage = round.find(s => s.k === params.get('stage')) || round[0]
  const f = Math.min(0.99999, Math.max(0, Number(params.get('f')) || 0))
  return stage.d0 + f * stage.disp
}
