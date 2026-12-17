// New, empty head approaching the next set of hardware along +X.
// Prescribed venting of the lower leading wall, in metres. The trailing
// seal bears on the glass and the sloping crown stays in its rest pose.
export function liftLead(V,rest,f) {
  const lift=.160*Math.max(0,Math.min(1,f))
  if(!lift){V.set(rest);return V}
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i],z=rest[i+2]
    // The home arm ends at 142 mm. Start past it, and lift the whole
    // front seal to 145 mm above datum to pass the 140 mm bearing.
    const u=Math.max(0,Math.min(1,(x-.155)/.280))
    const reach=u*u*(3-2*u)
    // Linear take-up below 190 mm, easing to zero at 270 mm. Even at
    // full lift dz'/dz >= 1 - 160/245, preserving both skin orderings.
    const d=Math.max(0,.270-z)
    const fold=(d<.080?d*d/.160:d-.040)/.245
    V[i]=x
    V[i+1]=rest[i+1]
    V[i+2]=z+lift*reach*fold
  }
  return V
}
