// The child turns its own yaw disk above its stationary wheelbase.
// Coordinates are in metres.
import {folded} from './linkage.mjs?v=fold1'
import {solveTip} from './reach.mjs?v=fold1'

const {sin,cos,PI}=Math
const rad=PI/180
export const axleY=.036
const sweep=46.5*rad,radius=.240
const nroot=[.240,axleY,-PI/2]
const yaw=nroot[2]+sweep
const phase=(f,a,b)=>{
  const t=Math.max(0,Math.min(1,(f-a)/(b-a)))
  return t*t*t*(10+t*(-15+6*t))
}
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

export function makeTwinWrist(J){
  const A=J.arm, floor=J.tank.zf
  // 240 mm radius takes 84.8° of the elbow's 85° travel at the floor.
  // Approach vertically on this diagonal to clear the curved side wall.
  const seat={origin:[nroot[0]+radius*cos(yaw),nroot[1]+radius*sin(yaw),floor+A.tools.cup],heading:yaw}
  // Use the same inverse solver as the donors. Here the target is on
  // the yawed axis, so only the two elevation joints need to be solved.
  const vertical=lift=>{
    const {q,error}=solveTip([radius+J.base[0],0,floor+lift])
    if(error>1e-8)throw Error('Wrist transfer is out of reach')
    return [sweep,q[1],q[2]]
  }
  const lift=.085,hover=vertical(lift),travel=69*rad,raised=[sweep,0,travel]
  const seal=-8/7
  function sample(f) {
    let cq
    if(f<.14)cq=[sweep*phase(f,0,.14),...folded]
    else if(f<.29)cq=blend([sweep,...folded],hover,phase(f,.14,.29))
    else if(f<.66)cq=vertical(lift*(1-phase(f,.29,.44)+phase(f,.51,.66)))
    else if(f<.81)cq=blend(hover,raised,phase(f,.66,.81))
    // During the turn the crank must stay inside the crown while the
    // tip passes above the battery. Lower it only after yaw reaches zero.
    else cq=[sweep*(1-phase(f,.81,.94)),0,travel+(71.5*rad-travel)*phase(f,.94,1)]
    const toolOn=f>=.47,toolGrip=seal*(1-phase(f,.47,.51))
    const cw=12*rad*(phase(f,.66,.73)-phase(f,.73,.81))
    const [q0,q1,q2]=cq,h=nroot[2]+q0
    const r=A.SF+A.L1*sin(q1)+A.L2*cos(q2)+A.STEM_F
    const z=J.base[2]+A.SZ+A.L1*cos(q1)-A.L2*sin(q2)+A.HEAD_BOT
    const origin=toolOn?[nroot[0]+r*cos(h),nroot[1]+r*sin(h),z]:seat.origin
    return {nroot,cq,cw,toolOn,toolGrip,toolCrank:0,origin,heading:toolOn?h+cw:seat.heading}
  }
  return {seat,sample}
}
