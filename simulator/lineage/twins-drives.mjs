// Two fixed bases along X, one shared chamber. All motor coordinates
// locate the centre of the upper face in metres. Motor yaw stays -pi/2.
import {solveTip} from './reach.mjs?v=fold1'
import {axleY} from './twins-wrist.mjs?v=shared2'

// Leave room for the longer right shaft beside the chassis. Both pickup
// faces sit below the printing paths until the arms lift the drives.
export const twinDrives=[
  {name:'Left',mass:.257,stock:[.096,.115,.032],target:[.174,axleY-.022,.153]},
  {name:'Right',mass:.257,stock:[.384,.115,.032],target:[.306,axleY-.022,.153]}
]
// Leave 11 mm above the mounts. Higher travel swings the rear rail of
// the forearm through the upper magnet on the tail cuff.
const height=.164
const phase=(v,a,b)=>{
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t**3*(10+t*(-15+6*t))
}
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// In each wrist's frame the lip is 28 mm behind the nozzle. Both
// needles point to -Y relative to the pickup patch, beyond the case.
// At full extension the lip is 3 mm below the retracted needle tip.
function gripAt(cup,red,dir,extension) {
  const tip=[cup[0],cup[1]+.028*dir,cup[2]+.003]
  return solveTip(tip,0,dir*Math.PI/2,1-18/7*extension,red)
}
function side(i,f) {
  const dir=i?1:-1,red=i?[.48,0,Math.PI]:[0,0,0]
  const {stock,target}=twinDrives[i]
  const a=[stock[0],stock[1],height],b=[target[0],target[1],height]
  const top=f<.28?blend(a,stock,phase(f,.13,.26)):
    f<.45?blend(stock,a,phase(f,.30,.45)):
    f<.62?blend(a,b,phase(f,.45,.62)):
    blend(b,target,phase(f,.62,.72)-phase(f,.76,.85))
  // Convert to the parent's frame. Each pad is 6 mm toward the heavier
  // reducer. No axial slide of the motor occurs after vacuum engages.
  const cup=[(i?.48-top[0]:top[0])+.006,-dir*top[1],top[2]]
  let pose
  if(f<.13||f>.85){
    // Clear the installed drive in XY before descending to the rest
    // height. Direct joint interpolation drove the needle into the case.
    const travel=phase(f,0,.13)-phase(f,.85,1)
    const rise=phase(f,0,.13)-phase(f,.92,1)
    const tip=[.123+(cup[0]-.123)*travel,(cup[1]+.028*dir)*travel,
      .130+(height+.003-.130)*rise]
    pose=solveTip(tip,0,dir*Math.PI/2*travel,travel,red)
  }else pose=gripAt(cup,red,dir,phase(f,.13,.22)-phase(f,.76,.85))
  return {pose,motor:f<.28?stock:f<.74?top:target}
}
export function twinDrivePose(f) {
  const A=side(0,f),B=side(1,f)
  return {a:A.pose,b:B.pose,left:A.motor,right:B.motor,held:f>=.28&&f<.74,fixed:f>=.74}
}
