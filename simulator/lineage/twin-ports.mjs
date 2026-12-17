// Side profile of the two mouths in a tail's own frame, in metres.
// The opposite tail uses the same geometry rotated through pi.
export const crownExtension=.034
const slope=Math.tan(28*Math.PI/180)
const dock=.032,shoulder=.143+crownExtension/slope

// Slide the end of each longitudinal strip to the sloping cut. The
// taper has zero derivative at the two ends, and dx'/dx stays positive.
// Leave the entire lower register, glass contact and drive slot intact.
export function tailX(x,z){
  if(z<=shoulder||x<=-.16)return x
  const u=Math.min(1,(x+.16)/(dock+.16))
  return x-slope*(z-shoulder)*u*u*(3-2*u)
}

export function sharedPorts(J){
  if(J.hull.tailRim)return J
  const {hull}=J, v=hull.tail.v.slice(), rim=hull.dock.slice()
  for(let i=0;i<v.length;i+=3)v[i]=tailX(v[i],v[i+2])
  // The welded cord is 2 mm in radius. Leave another 0.25 mm so its
  // interpolated turn at the shoulder stays behind the contact plane.
  for(let i=0;i<rim.length;i+=3)rim[i]=tailX(rim[i],rim[i+2])-.00225
  // Only the two lower flanks have a mating face. No free tabs above
  // the split. Keep the upper pair below the start of the cut.
  const magnets=J.magnets.filter(m=>m.c[2]<shoulder).map(m=>{
    const [x,y,z]=m.c
    return {...m,c:[x,Math.sign(y)*.146,Math.min(z,shoulder-.012)]}
  })
  return {...J,hull:{...hull,tail:{...hull.tail,v},tailRim:rim},magnets}
}
