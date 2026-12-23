// Pose of the same right partner, relative to the departing chamber.
// Coordinates are in metres, the third component is yaw in radians.
const {PI,atan2,cos,sin,min,max}=Math
export const pitch=2.40
const dock=.48,standby=1.12,pickup=.51,release=1.24+dock
const wait=pitch+1.06,next=pitch+dock
const clamp=t=>min(1,max(0,t))
const ease=t=>t*t*t*(10+t*(-15+6*t))
const slope=t=>30*t*t*(1-t)**2
const straight=x=>[x,0,PI]

export function partnerMotion(J,k,f){
  const u=ease(clamp(f))
  switch(k){
    case 'clear':return straight(dock+(standby-dock)*u)
    case 'exit':case 'head_print':return straight(standby)
    case 'head_cure':return straight(standby+(pickup-standby)*u)
    case 'head_pull':return straight(pickup+(release-pickup)*u)
    case 'head_clear':break
    case 'tail_print':case 'tail_cure':case 'tail_birth':
    case 'drivein':case 'join':case 'push':return straight(wait)
    case 'meet':return straight(wait+(next-wait)*u)
    case 'flood':return straight(next)
    default:return straight(dock)
  }

  // Reverse straight until the tool clears the newly released head.
  // Two smooth bends take the axle past the next set of parts on +Y.
  // The tangent determines the wheel heading. Convert back to the cuff.
  const lead=-(J.base[0]+.005),lane=.59,span=.40
  const x=release+(wait-release)*u
  const out=clamp((x-release-.18)/span),back=clamp(1+(x-wait)/span)
  const y=lane*(ease(out)-ease(back))
  const a=atan2(lane*(slope(out)-slope(back)),span)
  return [x+lead*(1-cos(a)),y-lead*sin(a),PI+a]
}
