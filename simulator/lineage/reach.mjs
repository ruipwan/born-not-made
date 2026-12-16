// Inverse kinematics in the local tank frame (metres, Z up). Dimensions and
// angle conventions are the ones in Double Wall's quilt.json and armfk.py.
const {sin, cos, sqrt, atan2, acos, hypot, max, min, PI} = Math
const upper = .150417552167292, fore = .15081922954318522
const offset = .022 + .077, axle = .115
const tipDatum = .005 + .127 - .022 - .055
const south = -PI / 2

// Each approach is a straight wheel track in the tail's forward direction.
// [heading, transverse coordinate, preferred arm-base coordinate].
// M1's slight angle clears the projecting battery bracket. The diagonal
// M2 track keeps its long stroke away from the near edge of M1's floor.
// P is printed from the east so the offset cup clears M1’s first layers.
const tracks = {
  M1: [-1.390, -.037, -.006],
  M2: [-2.13, .162*sin(2.13)-.410*cos(2.13), -.078],
  P:  [south, .202, .033],
  M4: [south, .355, .035],
  M3: [south, .277, .053]
}

// C1 handover between holding the chassis still and rolling to follow a
// long contour. The rounded maximum stays on the feasible side of a limit.
function roundedMax(a,b) {
  const t=max(0,.008-Math.abs(a-b))
  return max(a,b)+t*t/.032
}

export function printPose(id, point) {
  const [yaw,track,park] = tracks[id], [x,y,z] = point
  const c=cos(yaw), s=sin(yaw), along=x*c+y*s, side=y*c-x*s-track
  // The short setting leaves 15 mm below the offset pickup pad. This
  // setting also works on the highest M1 layers and during raised travel.
  // Over the supplied tool and cells, extend the needle to let the
  // offset pickup cup pass above the tallest insert under its sweep.
  const uLift=max(0,min(1,(.142-z)/.044))
  const ext=(id==='P' ? .32 : id==='M4' ? 1 : 0)*uLift*uLift*(3-2*uLift)
  const v=z-tipDatum+.035*ext
  // Above the datum, the forearm cannot point up (q2 >= 0). Below it,
  // full extension is the limiting factor. Avoid the elbow singularity.
  const span=v>0 ? fore+sqrt(max(0,upper*upper-v*v))
                 : sqrt(max(0,(upper+fore)**2-v*v))
  const far=offset+span-.0025
  const low=along-sqrt(max(0,far*far-side*side))
  const high=along-sqrt(max(.265**2,.285**2-side*side))
  const base=roundedMax(low,-roundedMax(-park,-high))
  const red=[(base+axle)*c-track*s, (base+axle)*s+track*c, yaw]

  // Elbow-up solution, computed in the arm's yaw plane with a level tool.
  const q0=atan2(side,along-base)
  const u=hypot(along-base,side)-offset, d=hypot(u,v)
  const ca=(upper*upper+d*d-fore*fore)/(2*upper*d)
  const q1=atan2(u,v)-acos(min(1,max(-1,ca)))
  const q2=atan2(upper*cos(q1)-v,u-upper*sin(q1))
  // Reproject the actual three-link pose, including the tool and base
  // transforms. The caller can check the residual for each sampled move.
  const radius=offset+upper*sin(q1)+fore*cos(q2)
  const error=hypot(red[0]-axle*c+radius*cos(yaw+q0)-x,
                    red[1]-axle*s+radius*sin(yaw+q0)-y,
                    upper*cos(q1)-fore*sin(q2)-v)
  return {red,q:[q0,q1,q2],ext,wrist:0,error}
}
