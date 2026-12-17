// Travel in the first chamber's frame. The two wheel centres are 5 mm
// ahead of the yaw spindle, so all pivots are about the axle midpoint.
import {slot} from './drive-slot.mjs?v=pair2'
import {solveTip} from './reach.mjs?v=fold1'
import {axleY} from './twins-wrist.mjs?v=shared4'

const {sin,cos,PI,min,max}=Math
const wheel=.005,turn=.630,wait=-.350,tail=.800,next=1.800
const rad=PI/180,stow=71.5*rad,rest=solveTip([.123,0,.130],0,0,0).q
const phase=(v,a,b)=>{
  const u=max(0,min(1,(v-a)/(b-a)))
  return u*u*u*(10+u*(-15+6*u))
}

export function childMotion(J,k,f) {
  const seated=tail-J.base[0]-wheel
  let x=.240,y=axleY-wheel,h=-PI/2,sh=0,el=stow
  let lift=0,mounted=false
  if(k==='exit'){
    // A short diagonal aligns the tyres without swinging the crank
    // against the curved crown. Back into the lane after both tyres clear.
    const centre=phase(f,.12,.18),align=Math.atan2(y,.035)
    x+=.035*centre
    y*=1-centre
    h+=(PI/2-align)*phase(f,0,.12)+align*phase(f,.18,.26)+PI/2*phase(f,.57,.71)
    x+=(turn-x)*phase(f,.26,.57)
    sh=20*rad*(phase(f,.26,.36)-phase(f,.47,.57))
    el-=5*rad*(phase(f,.24,.28)-phase(f,.55,.59))
    y+=wait*phase(f,.71,1)
  }else if(k==='tail_print'||k==='tail_cure'||k==='tail_birth'){
    x=turn;y=wait;h=PI/2
  }else if(k==='drivein'){
    x=turn+(seated-turn)*phase(f,.48,.92)
    y=wait*(1-phase(f,0,.32))
    h=PI/2*(1+phase(f,.32,.48))
    // The folded linkage would catch the magnets at the top of the
    // new tail. Bow during reverse travel and stand once registered.
    const open=phase(f,.92,1)
    sh=34*rad*phase(x,.66,.74)*(1-open)+rest[1]*open
    el-=5*rad*phase(x,turn,.66)
    el+=(rest[2]-el)*open
    // Contact between the chassis and the upturned ends of the deck
    // lifts the keel off the glass over the last 8 mm of insertion.
    lift=phase(x,seated-slot.run,seated)
    mounted=f>=.92
  }else if(k==='join'){
    x=seated+(next+J.base[0]+wheel-seated)*phase(f,.35,1)
    y=0;h=PI*(1-phase(f,0,.35))
    sh=rest[1];el=rest[2]
    mounted=true;lift=1
  }
  return {root:[x-wheel*cos(h),y-wheel*sin(h),h],q:[0,sh,el],
    tailDz:(J.tank.zf-slot.keel)*(1-lift),mounted}
}
