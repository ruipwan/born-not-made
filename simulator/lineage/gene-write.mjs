// Dry tail fixture, in the same millimetre coordinates as fab-sensor.
// The tangent is at x=9. The two pre-metallised terminals are at x=11.55
// on the unshifted sample. Only the placement changes, never the resistor.
const datum=9,terminal=11.55
const quint=x=>x*x*x*(10+x*(-15+6*x))
export function travel(f,a,b){
  return quint(Math.max(0,Math.min(1,(f-a)/(b-a))))
}
export function registration(f,{sourceMm,targetMm}){
  if(!Number.isFinite(sourceMm)||!Number.isFinite(targetMm))
    throw new TypeError('Both pad positions are required to register the film')
  const delta=targetMm-sourceMm
  const liftMm=delta===0?0:1.08*(travel(f,.2,.31)-travel(f,.66,.78))
  const registerMm=sourceMm+delta*travel(f,.31,.66)
  const phase=f>=.78?'align':!delta?'hold':
    f<.2?'source':f<.31?'lift':f<.66?'index':'lower'
  return {phase,registerMm,liftMm,dx:datum+registerMm-terminal}
}

// Fixed lower bed, guide shoes which only translate, and a small Z stroke
// for the film clamps. Nothing else in the workcell changes registration.
export function registerBed({T,group,plate,cube,screw,cylinder,finish,batch,
  steel,black,brushed,oxide,rim,voidMat}){
  const fixed=group(),shoes=group(),clamps=group()
  fixed.name='Tail film datum plate'
  shoes.name='Registration slide'
  clamps.name='Precursor jaws'
  const silicone=finish(.163,.57,.1,1)
  const foil=finish(.334,.52,.05,1),silver=finish(.27,.40,.76)
  cube(fixed,black,4,0,-7.7,130,98,4.8)
  plate(fixed,brushed,4,0,-5.3,95,44,1.6,1.8)
  plate(fixed,oxide,4,0,-3.7,92,41,1.5,1.4)
  plate(fixed,steel,3.5,0,-2.2,74,21.34,.82,1.1)
  plate(fixed,black,3.5,0,-1.38,71,20.38,.184,.83)
  plate(fixed,silicone,3.5,0,-1.196,67,19,1.25,.55).name='Tail strip'
  const holes=[],fingers=[]
  for(const s of [-1,1]){
    // Permanent witness pair in the nonconductive margins. Their centres
    // are the same 16 mm apart as in the next generation's optical scan.
    cylinder(fixed,black,datum,8*s,.058,.974,.008).name='Tail fiducial '+s
    cylinder(fixed,silver,datum,8*s,.069,.798,.014)
    cylinder(fixed,voidMat,datum,8*s,.079,.420,.006)
    cylinder(fixed,silver,datum,8*s,.085,.146,.006)
    for(let i=0;i<7;i++)cube(fixed,oxide,datum+(i-1)*5,9.03*s,.061,.12,i%2?.62:.34,.014)
    // Ground ways either side of the application area.
    plate(fixed,black,4,13.32*s,-2.2,85,4.84,1.24,.42)
    plate(fixed,steel,4,13.32*s,-.96,84,3.19,.98,.22)
    plate(fixed,brushed,4,13.32*s,.02,84,1.79,.18,.088)
    plate(fixed,rim,4,13.32*s,.20,83,1.28,.084,.066)
    for(const i of [-1,1]){
      screw(fixed,4+39*i,13.32*s,.284,.86,i*.73+s)
      screw(fixed,4+43*i,17.84*s,-2.2,1.21,i*.63-s)
    }
    // Stationary graticule. The tangent notch is repeated on both rails.
    plate(fixed,black,4,17.9*s,-2.2,81,4.16,1.18,.47)
    plate(fixed,steel,4,17.9*s,-1.02,80,3.7,.26,.36)
    for(let x=-32;x<=40;x++){
      const n=x-datum,major=n%5===0
      const d=major?1.56:n%2===0?.88:.65
      cube(fixed,black,x,s*(16.5+d*.5),-.75,major?.088:.046,d,.022)
      if(major)holes.push([x,s*18.97])
    }
    cube(fixed,black,datum,s*17.7,-.748,.24,2.62,.022)
    // The two machined stops are 19.97 mm apart. The pointer at the
    // centre line of the pad pair is physically on the sliding carriage.
    for(const x of [terminal,terminal+19.97]){
      cylinder(fixed,voidMat,x,s*18.50,-.748,.928,.032)
      cylinder(fixed,rim,x,s*18.50,-.720,.711,.032)
      cylinder(fixed,black,x,s*18.50,-.684,.478,.041)
      cylinder(fixed,steel,x,s*18.50,-.646,.162,.037)
      cube(fixed,black,x,s*16.80,-.744,.23,1.53,.021)
    }
    for(const i of [-1,1]){
      // The two flexure slides stay on the rail throughout the lift.
      plate(shoes,brushed,11.55*i,s*13.30,.284,5.51,3.84,.92,.47)
      plate(shoes,black,11.55*i,s*13.30,1.204,4.66,3.33,.18,.41)
      plate(shoes,steel,11.55*i,s*13.30,1.384,4.21,3.14,.64,.33)
      cylinder(shoes,oxide,11.55*i,s*13.30,2.2,1.39,.42)
      cylinder(clamps,steel,11.55*i,s*13.30,2.72,.894,3.22)
      plate(clamps,brushed,11.55*i,s*12.49,4.33,3.22,4.17,.83,.36)
      screw(clamps,11.55*i,s*13.3,5.16,.79,i)
      // Vacuum fingers land on the unused margins. The fingers release
      // and telescope clear of both roller forks before lamination.
      plate(clamps,brushed,11.55*i,s*10.87,.84,2.32,1.06,3.49,.15)
      plate(clamps,oxide,11.55*i,s*10.73,.54,2.56,1.62,.79,.12)
      const finger=group(clamps)
      finger.name='Registration finger'
      finger.position.set(11.55*i,s*6.922,0)
      plate(finger,black,0,0,.22,1.91,.238,.49,.056)
      const shaft=cube(finger,steel,0,0,.87,2.08,1,.32)
      screw(finger,0,s*.47,1.03,.31,.6*s)
      fingers.push({finger,shaft,s})
    }
    plate(shoes,oxide,0,s*13.34,.285,17.64,2.66,.86,.29)
    plate(shoes,steel,0,s*13.34,1.145,16.60,1.78,.19,.18)
    plate(shoes,black,0,s*13.34,1.335,14.10,.59,.032,.07)
    plate(shoes,brushed,11.55,s*15.43,.84,1.08,1.64,.31,.13)
    cube(shoes,rim,11.55,s*15.65,1.16,.12,1.22,.027)
    for(let i=-14;i<=14;i++)holes.push([3.5+2.38*i,10.012*s,-1.19])
    // Passive edge stops for the next generation's tail blank.
    for(const i of [-1,1])plate(fixed,steel,3.5+30*i,9.83*s,-1.196,2.65,.62,1.4,.13)
  }
  const marks=new T.InstancedMesh(new T.CircleGeometry(.148,20),black,holes.length)
  const matrix=new T.Matrix4()
  holes.forEach(([x,y,z=-.736],i)=>marks.setMatrixAt(i,matrix.makeTranslation(x,y,z)))
  fixed.add(marks)
  plate(clamps,foil,0,0,.054,27.85,14,.166,.61).name='Registered precursor'
  for(const s of [-1,1]){
    plate(clamps,steel,terminal,4.55*s,.22,2.5,2.8,.09,.27)
    plate(clamps,silver,terminal,4.55*s,.31,2.28,2.58,.045,.17).name='Registered terminal '+s
  }
  batch(fixed);batch(shoes)
  return {
    pose(reg,released=0){
      fixed.visible=shoes.visible=clamps.visible=!!reg
      if(!reg)return
      shoes.position.x=clamps.position.x=reg.dx
      clamps.position.z=reg.liftMm
      const lateral=travel(released,.20,1)*2.91
      for(const {finger,shaft,s} of fingers){
        finger.position.y=s*(6.922+lateral)
        finger.position.z=.13*travel(released,0,.2)
        shaft.scale.y=3.75-lateral
        shaft.position.y=s*(shaft.scale.y/2-.095)
      }
    }
  }
}
