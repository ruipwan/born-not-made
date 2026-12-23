// Motion corrections for the paired run. All lengths in metres. Work in
// local station coordinates. Never shift the tip away from a print node.
import {solveTip} from './reach.mjs?v=fold1'
const {sin,cos,PI}=Math
function phase(v,a,b) {
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t**3*(10+t*(-15+6*t))
}
const blend=(a,b,t)=>a.map((x,j)=>x+t*(b[j]-x))
const folded=[0,0,71.5*PI/180]
const home=J=>[0,J.arm.A_REST,J.arm.B_REST]
// Both tools turn the same way in their local frames. In world space
// their nozzles now pass on opposite sides, above both sets of drives.
const high=J=>[-.22,J.arm.A_REST,.31]

export function clearTransfer(J,s,f,c) {
  const k=s.k
  if(k==='lane'||k==='return'){
    // Retract fully before pivoting past the head's rear cuff. The
    // return segment runs the same lane in reverse.
    const x=k==='lane'?c.x:589-130*f
    c.grip=0
    c.red[0]-=.150*(phase(x,490,512)-phase(x,527,544))
  }
  if(k==='unpark'||k==='drivein'||k==='prime'){
    const w=k==='unpark'?phase(f,.12,.64):k==='prime'?1-phase(f,0,.48):1
    c.red[0]-=.17*w
  }
  if(k==='drivein'){
    // Move the axle, 5 mm ahead of the base datum. Two in-place turns
    // alternate with straight reverse travel. The yoke stays square to
    // the slot until the wheelbase has passed the edge of the cuff.
    const turn=phase(f,0,.125)-phase(f,.32,.45)
    const h=PI*(1-.5*turn)
    const x=.395+(c.tail[0]+.110-.395)*phase(f,.45,.965)
    const y=.17*(1-phase(f,.125,.32))
    c.nroot=[x-.005*cos(h),y-.005*sin(h),h]
    c.cq=blend(folded,high(J),phase(f,.47,.65))
    // Once the two wrists have passed, duck the elbow under the crown
    // magnet. The aft shell still bears on the floor, 3 mm below its
    // final height. Straighten only once the elbow clears the cuff.
    c.cq[1]+=.55*(phase(f,.625,.765)-phase(f,.88,.995))
    c.cq[0]*=phase(f,.91,.99)
    c.q=blend(home(J),high(J),phase(f,.68,.90))
    c.parts.P=[x+.108*cos(h),y+.108*sin(h),c.parts.P[2],h+PI/2,5]
  }
  if(k==='prime'||k==='ballast'||k==='leave'){
    const t=k==='leave'?phase(f,.70,1):0
    c.q=blend(high(J),home(J),t)
    c.cq=blend(high(J),home(J),t)
  }
  if(k==='tail_birthb'||k==='tail_birthd'){
    // The crank crosses the rolled lip on the final push. Lift its
    // pivot before unfolding and keep it raised through withdrawal.
    const w=k==='tail_birthb'?phase(f,.92,.985):1-phase(f,.06,.14)
    c.q[1]-=.385*w
    if(k==='tail_birthb')c.crank=phase(f,.94,1)
  }
  return c
}

function nozzle(J,yaw,a,b,ext){
  const A=J.arm
  const r=A.SF+A.STEM_F+A.L1*sin(a)+A.L2*cos(b)
  const z=J.base[2]+A.SZ+A.HEAD_BOT+A.L1*cos(a)-A.L2*sin(b)
  return [r*cos(yaw)+J.base[0],r*sin(yaw)+J.base[1],
    z-A.tools.cup-(A.tools.needle-A.tools.cup)*ext]
}
export function clearHead(J,s,f,S){
  const k=s.k
  if(k==='print'){
    // Interpolating angles bowed a nominal +/-97 mm pass out to
    // +/-108 mm and scraped the bellows along the chamber. Interpolate
    // the two tip positions, then solve the four-axis pose.
    const F=J.fr
    const point=i=>nozzle(J,F.q0[i],F.q1[i],F.q2[i],F.ext[i])
    const u=s.i0+f*(s.i1-s.i0-1),i=Math.floor(u)
    const tip=blend(point(i),point(Math.min(i+1,s.i1-1)),u-i)
    ;[S.q0,S.q1,S.q2]=solveTip(tip,S.ext).q
  }
  if(k==='cure'||k==='birth_a'){
    // Do not lower the idle nozzle into the raised rear wall.
    const w=k==='cure'?phase(f,.39,.63):1-phase(f,.04,.16)
    ;[S.q0,S.q1,S.q2]=blend([S.q0,S.q1,S.q2],home(J),w)
  }
  if(k==='birth_a'||k==='birth_b'){
    // Maintain the valve contact point. Extending the existing bellows
    // raises the wrist bearing and forearm over the chamber threshold.
    const w=k==='birth_a'?phase(f,.17,.255):1-phase(f,.26,.37)
    if(w){
      const tip=nozzle(J,S.q0,S.q1,S.q2,S.ext)
      S.ext+=w*.85
      ;[S.q0,S.q1,S.q2]=solveTip(tip,S.ext).q
    }
  }
  return S
}

// The printed wall raises the surface while it occupies the chamber.
// Let that rise drain away with the same opening fraction as the load
// calculation. Key 20 starts release and key 180 clears the bath.
// Bridge the last subframe to the next stage to keep both joins exact.
export function correctedLevel(J,s,f,gel){
  const k=s.k
  if(k!=='birth_a'&&k!=='birth_b'&&k!=='birth_c')return gel
  const first=J.stages.find(t=>t.key==='birth_a').i0
  const full=J.fr.gel[first-1]
  const key=J.fr.nbi[s.i0]+f*(J.fr.nbi[s.i1]-J.fr.nbi[s.i0])
  return full+(gel-full)*phase(key,20,180)
}
