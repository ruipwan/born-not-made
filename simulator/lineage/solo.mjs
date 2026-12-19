// Fixed work bays. The child, the mobile tail and the assistant travel.
// The two apertures are permanent features of each bay. SI units.
import {parallelState} from './bay-layout.mjs?v=port6'
import {solveTip} from './reach.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'

const {PI,sin,cos,min,max}=Math
const rest=solveTip([.123,0,.130],0,0,0)
const phase=(f,a=0,b=1)=>{
  const t=min(1,max(0,(f-a)/(b-a)))
  return t*t*t*(10+t*(-15+t*6))
}
const armKeys=['q','grip','wrist','ext','crank','error']
const atHome={...rest,crank:clearanceCrank(rest.wrist)}
function pose(arm,source=atHome){
  for(const k of armKeys)arm[k]=source[k]
}

// Waypoints are at the wheel axle, not the rim. Each segment is either
// a straight drive or a pivot in place. This prevents the two wheels
// from sliding sideways as the tail changes its docking orientation.
function route(nodes,t,axle){
  let i=1
  while(i<nodes.length-1&&nodes[i][0]<t)i++
  const a=nodes[i-1],b=nodes[i],u=phase(t,a[0],b[0])
  const v=j=>a[j]+u*(b[j]-a[j])
  const h=v(3)
  return [v(1)-axle*cos(h),v(2)-axle*sin(h),h]
}
const L=.48, lane=-.60, west=-.396,east=L-west, apron=.684
export function turnAround(J,f){
  const a=J.base[0]+.005
  return route([
    [0,a,0,0],[.097,west,0,0],[.174,west,0,-PI/2],
    [.317,west,lane,-PI/2],[.394,west,lane,0],
    [.606,east,lane,0],[.683,east,lane,PI/2],
    [.826,east,0,PI/2],[.903,east,0,PI],[1,L-a,0,PI]
  ],f,a)
}
function assistant(J,f,g,pitch){
  const a=J.base[0]+.005
  // The same assistant parks at the north side of the last printed
  // arm. It never crosses the departing child's path. In subsequent
  // rounds it reaches the new bay during the arm-print approach only.
  return route([
    [0,east-(g?pitch:0),apron,0],[.40,east,apron,0],
    [.50,east,apron,-PI/2],[.74,east,0,-PI/2],
    [.84,east,0,-PI],[1,L-a,0,-PI]
  ],g?f:.40+f*.60,a)
}
function setAssistant(b,red,docked=false){
  pose(b)
  b.red=red
  b.fab.docked=docked
  b.fab.vac=false
  b.fab.head=null
  b.air=false
  b.holding=null
}
function useFarTool(c){
  // Transfer the solved joint angles, never an unloaded stand-in mesh.
  // Both rigs use the same cup offset and joint limits. The recorded
  // load path is still in the common workpiece coordinate system.
  pose(c,c.mate)
  c.red=[L,0,PI]
  c.fab.vac=c.mate.fab.vac
  c.holding=c.mate.holding
}
function holdDrive(c,ref,key){
  c.physics[key]={...ref.physics[key]}
  const i=key==='left'?1:2
  c.fab.drives[i]=ref.fab.drives[i]
  if(i===2)c.mate.drive=c.fab.drives[i]
  c.fixed[key]=ref.fixed[key]
  c.held[key]=false
}
function driveParts(c,latched,floor){
  // Occupancy is per drive. A placed reducer must neither jump back to
  // its tray nor become a second live vacuum pickup during the far pass.
  c.installed=['M1','P']
  for(const [key,id] of [['left','M2'],['right','M3']]){
    const body=c.physics[key]
    // The sampled contact solver leaves a few micrometres of sink and
    // tilt in the stock plates. The soft cup can take up that compression
    // until lift-off. Leave the wrist path and installed reducers alone.
    if(floor!=null&&!latched[key]&&(body.contact==='Bowl'||c.held[key])&&body.p[2]<floor+.047){
      const p=[body.p[0],body.p[1],floor+.047]
      const [,,z,w]=body.q,r=Math.hypot(z,w)
      c.physics[key]={...body,p,q:[0,0,z/r,w/r]}
      c.fab.drives[key==='left'?1:2]=p
      if(key==='right')c.mate.drive=p
    }
    if(latched[key])c.installed.push(id)
    c.parts[id][4]=latched[key]?3:0
  }
}
const travelNames={
  toYoke:['Far side · pickup','The parent backs away and drives around the fixed chamber to reach the printed yoke.'],
  fromYoke:['Near side · linkage','The parent returns to its first port. The yoke stays on the yaw disk.'],
  toRight:['Far side · reducer','The near drive stays on its mount. The same parent moves to the far port.'],
  fromRight:['Return to the near port','The parent clears the exit. The child can now collect its own wrist.']
}
const descriptions={
  approach:['Fixed chamber','The parent occupies one end. The other port stays open until the arm print begins.'],
  printLinkage:['Parallel printing','The two tails print the linkage and its motor seat on opposite sides of the same workpiece.'],
  setLinkage:['Deploy the head','The second printer releases the folded head while the linkage cures.'],
  seatYoke:['Fit the motor seat','The parent lifts the printed yoke, turns it through a quarter turn and lands it on the yaw disk.'],
  seatLinkage:['Fit the linkage','The same parent lifts the linkage and seats its bearing before releasing the cup.'],
  insertLeft:['Fit the near drive','One cup transfers the first drive. The other unit remains on the floor.'],
  insertRight:['Fit the far drive','The parent seats the second drive. Its opposing reducer faces the shoulder pin.'],
  unfold:['First movement','The child turns its yaw disk and collects its own wrist. The parent holds still.'],
  park:['Four axes ready','The child folds its wrist into the travel envelope.'],
  clear:['Exit clearance','The exit is permanently open. The child aligns with the centre of the wheel lane.'],
  exit:['First drive','The child leaves through the fixed port and parks clear of the next print.'],
  head_clear:['Inspect the next bay','The membrane from the head printer is seated. A second set of supplied parts waits inside.'],
  tail_print:['Print the tail','The arm station now prints the folded tail. Its second tail is parked.'],
  tail_birth:['Open the folds','The parent inflates the tail. The empty deck settles on the glass.'],
  join:['Turn the new tail','The child turns the tail about its own wheel axle and lines up with the next bay.'],
  push:['Enter the next bay','The new tail carries its arm into the head made at the other station. The head stays fixed.'],
  meet:['Check registration','The child rests against the fixed port. The opposite end stays clear.'],
  flood:['Take control','The support bath fills. The child becomes the builder for the next cycle.']
}
function label(s){
  const a=descriptions[s.key]
  return a?{...s,name:a[0],text:a[1]}:{...s}
}

export function installSolo(program,J,D){
  if(program.solo)return program
  const original=program.sample,pitch=program.stride
  const lookup=Object.fromEntries([...program.stages,...program.successions].map(s=>[s.key,s]))
  const motor=lookup.insertRight,print=lookup.printLinkage
  const loose=original(motor,0),seated=original(motor,1)
  const bClear=.2+.8*(program.mate.job.time+14)/print.run
  const chamber=Object.freeze({x:pitch+.0525,dx:pitch,z:J.tank.zf-.0037,open:1,out:1,
    print:1,clip:1,lift:0,fill:0,loft:0,volume:program.shell.volumes.wall-program.shell.volumes.air,
    dryMass:program.shell.parts[0].mass,fixed:true})
  // A quintic rest-to-rest stroke peaks at 1.875 times mean speed.
  // 1.272 m in 21.2% of 150 s gives 75 mm/s in the long lane.
  // The longest B approach covers 2.4 m in 30.2% of 210 s.
  const travel=key=>({...lookup.setLinkage,key,k:key,name:travelNames[key][0],text:travelNames[key][1],
    group:'Assemble',disp:16,real:150})
  const stages=program.stages.flatMap(raw=>{
    const s=label(raw)
    switch(s.key){
      case 'setLinkage':return [{...s,disp:16,real:Math.max(s.real||0,80)}]
      case 'printLinkage':return [{...s,disp:42,approach:210,real:210+s.run}]
      case 'seatYoke':return [travel('toYoke'),s,travel('fromYoke')]
      case 'insertRight':return [label({...s,key:'insertLeft',k:'insertLeft',motor:1}),
        travel('toRight'),s,travel('fromRight')]
      default:return [s]
    }
  })
  const successions=program.successions.filter(s=>!['head_print','head_cure','head_pull'].includes(s.key)).map(s=>{
    const u=label(s)
    if(s.key==='head_clear'||s.key==='clear'||s.key==='meet'){u.disp=4;u.real=15}
    return u
  })
  function sample(s,f){
    const k=s.key,g=s.g||0
    const task=k==='printLinkage'&&f<.2?max(0,(f-.151)/.049)*.2:f
    let c
    if(Object.hasOwn(travelNames,k)){
      const to=k.startsWith('to'),yoke=k.endsWith('Yoke')
      c=original(yoke?lookup.seatYoke:motor,to?0:1)
      if(!yoke){
        holdDrive(c,seated,'left')
        driveParts(c,c.fixed,J.fixedPort?J.tank.zf:null)
        program.setLevel(c)
      }
      pose(c)
      c.red=turnAround(J,to?f:1-f)
      c.fab.docked=f===0||f===1
      c.soloMode='transfer'
    }else if(k==='insertLeft'||k==='insertRight'){
      c=original(motor,f)
      if(k==='insertLeft'){
        holdDrive(c,loose,'right')
        // Rotate the hinged air probe by another 5.4 degrees during
        // the near pickup. Otherwise the top of its return clips the
        // rounded crown. The cup and the needle remain on their path.
        c.crank+=.06*(phase(f,.06,.13)-phase(f,.47,.62))
      }
      else{useFarTool(c);holdDrive(c,seated,'left')}
      driveParts(c,c.fixed,J.fixedPort?J.tank.zf:null)
      program.setLevel(c)
    }else{
      c=original(lookup[k]||s,task)
      if(k==='seatYoke')useFarTool(c)
    }
    // One shared phase drives the deposited head, its release and the
    // load ledger. The sealed base is present before the upper sheet arrives.
    if(J.fixedPort)c.headJob=parallelState(k,f,pitch)
    c.soloDome=chamber
    if(c.pass){
      // The original tail and drive trajectories already put a new
      // chassis at the next bay. That bay is now bolted to the floor.
      c.pass.gate=0
      c.pass.dome=k==='flood'?{...chamber,fill:c.pass.dome.fill}:chamber
      // Keep the original gel boundary for each part during exit. Beyond
      // that boundary the carriage runs on the dry top of the deck.
      // The sealed underside alone displaces the surrounding water.
      if(J.fixedPort)for(const body of Object.values(c.physics)){
        if(body.fluid==='water')body.fluid='air'
      }
    }
    c.soloMode??='single'
    c.soloNote=s.text
    if(k==='printLinkage'){
      c.soloMode='print'
      if(f<.151){
        setAssistant(c.mate,assistant(J,f/.151,g,pitch))
        c.soloMode='printTravel'
        c.soloNote='The print assistant approaches the opposite port. The parent stays registered.'
      }else if(f>bClear){
        const p=min(1,(f-bClear)/.14)
        setAssistant(c.mate,assistant(J,1-p,0,pitch))
        c.soloMode=p===1?'single':'printTravel'
        c.soloNote=p===1?'The parent finishes the linkage alone. The completed yoke rests in the gel.':
          'The yoke is complete. The assistant retracts and returns to its parking lane.'
      }else{
        c.mate.red=[L,0,-PI]
        c.soloNote='The parent deposits the linkage while the assistant prints its U-shaped motor seat.'
      }
    }else{
      setAssistant(c.mate,assistant(J,0,k==='approach'?g:0,pitch))
      if(k==='seatYoke'||k==='insertRight')c.soloMode='far'
      for(const body of Object.values(c.physics)){
        if(body.contact==='Cup B')body.contact='Cup A'
      }
    }
    return c
  }
  const replay=program.replay
  if(replay?.drops?.left){
    program.replay={...replay,drops:{...replay.drops,left:{...replay.drops.left,stage:'insertLeft'}}}
  }
  return Object.assign(program,{solo:true,stages,successions,sample})
}
