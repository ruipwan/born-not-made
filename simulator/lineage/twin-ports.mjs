// The head and tail are separate moving parts. Dock them along exactly
// one 3D boundary, from the shoulder over the crown to the other side.
import {sharedCuff} from './twins-shell.mjs?v=shared7'

const n=110,last=150,front=(last+1)*n
const start=23,top=55,lip=45  // shoulder in the loft and its doubled end ring
const at=(v,i)=>v.slice(3*i,3*i+3)
const lerp=(a,b,t)=>a+t*(b-a)
function lengthMap(points){
  const d=[0]
  for(let i=1;i<points.length;i++)
    d.push(d[i-1]+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])))
  return d.map(x=>x/d.at(-1))
}
function along(points,d,s){
  let i=1
  while(i<d.length-1&&d[i]<s)i++
  return points[i].map((x,k)=>lerp(points[i-1][k],x,(s-d[i-1])/(d[i]-d[i-1])))
}

export function sharedPorts(J){
  if(J.hull.tailRim)return J
  const {hull}=J,{v:raw,t:idx}=hull.tail
  const cuff=sharedCuff(J), to=lengthMap(cuff)
  const source=Array.from({length:top-start+1},(_,j)=>at(raw,last*n+start+j))
  const from=lengthMap(source)
  const v=raw.slice(0,3*front), t=[], end=raw.slice(3*last*n,3*front)
  // Match the different circumferential pitches by arc length. Blend
  // the change in all three coordinates into the original clear flank.
  // Leave space for the last band of triangles immediately behind the lip.
  for(let j=start;j<=n-start;j++){
    const u=Math.min(j,n-j)-start
    const p=along(cuff,to,from[u])
    if(j>top)p[1]*=-1
    const q=at(raw,last*n+j)
    const inset=.005*Math.min(1,from[u]*5)
    for(let k=0;k<3;k++)end[3*j+k]=p[k]
    for(let r=0;r<=last;r++){
      const a=3*(r*n+j),x=raw[a]
      if(x<=-.030)continue
      const s=(x+.030)/(q[0]+.030), w=s*s*(3-2*s)
      v[a]+=w*(p[0]-hull.dock[0]-inset)
      v[a+1]+=w*(p[1]-q[1])
      v[a+2]+=w*(p[2]-q[2])
    }
  }

  // Retain the low sill and slot. The reference upper rim had only
  // 65 intervals per half. Splice in every head edge, with no T-joints.
  const oldEnd=2*n-lip,delta=2*(cuff.length-1)-(oldEnd-lip)
  const rim=raw.slice(3*front,3*(front+lip))
  for(const p of cuff)rim.push(...p)
  for(let j=cuff.length-2;j>=0;j--){
    const [x,y,z]=cuff[j];rim.push(x,-y,z)
  }
  rim.push(...raw.slice(3*(front+oldEnd+1)))
  v.push(...rim)
  const replace=i=>i>front+lip&&i<front+oldEnd
  const move=i=>i>=front+oldEnd?i+delta:i
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    if(!replace(a)&&!replace(b)&&!replace(c))t.push(move(a),move(b),move(c))
  }
  // Stitch both sides with opposite winding, sharing the top vertex.
  for(const sign of [1,-1]){
    const tri=(a,b,c)=>sign===1?t.push(a,b,c):t.push(a,c,b)
    let a=last*n+(sign===1?start:n-start),b=front+(sign===1?lip:oldEnd+delta)
    for(let j=0,k=0;j<from.length-1||k<to.length-1;){
      if((from[j+1]??Infinity)<(to[k+1]??Infinity)){
        tri(a,a+sign,b);a+=sign;j++
      }else{
        tri(a,b+sign,b);b+=sign;k++
      }
    }
  }
  // Recess the thin tail cord behind the shared seam. The head carries
  // the existing double-wall weld. Keep the four lower magnetic tabs.
  const tailRim=rim.map((x,i)=>i%3?x:x-.0016)
  const magnets=J.magnets.filter(m=>m.c[2]<.207).map(m=>{
    const [x,y,z]=m.c
    return {...m,c:[x,Math.sign(y)*.146,Math.min(z,.195)]}
  })
  return {...J,hull:{...hull,tail:{...hull.tail,v,t},tailRim,tailEnd:end},magnets}
}
