// The two transparent tails are copies of this shell, rotated through pi.
// Each open cuff follows the same vertices as the head, down to the keel.
import {tailPoleX,tailIntervals} from './side-landing.mjs?v=join1'
import {angle,cutX,sharedCuff} from './twins-shell.mjs?v=join1'
import {portX,portSlope,widthAt,profile} from './fixed-shell.mjs?v=join1'
import {dock} from './port-keel.mjs?v=join1'
// The low, rounded tip is the common pole of all meridians.
const offset=-tailPoleX,pole=.101
const n=110,anchor=106,last=tailIntervals-1,top=n/2,lip=4
const at=(v,i)=>v.slice(3*i,3*i+3)
const mix=(a,b,t)=>a+(b-a)*t
function lengthMap(points){
  const d=[0]
  for(let i=1;i<points.length;i++)
    d.push(d[i-1]+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])))
  return d.map(x=>x/d.at(-1))
}
function along(points,d,s){
  let i=1
  while(i<d.length-1&&d[i]<s)i++
  return points[i].map((x,k)=>mix(points[i-1][k],x,(s-d[i-1])/(d[i]-d[i-1])))
}

// Keep the 64 shader samples in the tail's local frame. Only the
// re-lofted end needs a new intersection with the tank's water plane.
function waterline(J,v,cuff){
  const {x0,b:old,dx:step}=J.scene.wp_tail, z=J.WL
  const path=[]
  function intersect(a,b){
    if(a[2]>z||b[2]<=z)return false
    const f=(z-a[2])/(b[2]-a[2])
    path.push([mix(a[0],b[0],f),mix(a[1],b[1],f)])
    return true
  }
  for(let r=J.fixedPort?0:anchor;r<=last;r++)for(let j=0;j<top;j++){
    const i=r*n+j
    if(intersect(at(v,i),at(v,i+1)))break
  }
  for(let j=1;j<cuff.length;j++)if(intersect(cuff[j-1],cuff[j]))break
  const dx=(path.at(-1)[0]-x0)/(old.length-1)
  let k=1
  const b=old.map((_,i)=>{
    const x=x0+i*dx
    if(x<path[0][0]){
      const u=i*dx/step,j=Math.floor(u)
      return mix(old[j],old[j+1],u-j)
    }
    while(k<path.length-1&&path[k][0]<x)k++
    const [a,l]=path[k-1],[c,h]=path[k]
    return mix(l,h,(x-a)/(c-a))
  })
  return {x0,dx,b}
}

export function sharedPorts(J){
  if(J.hull.tailRim)return J
  const {hull}=J,{v:raw,t:idx}=hull.tail
  const cuff=sharedCuff(J),to=lengthMap(cuff)
  const guide=Array.from({length:top-lip+1},(_,j)=>at(raw,126*n+lip+j))
  const from=J.fixedPort?guide.map((_,i)=>i/(top-lip)):lengthMap(guide)
  const v=raw.slice(0,3*(last+1)*n),t=[],end=[]
  // Preserve the rounded nose, lands, and the rear axle stop. Re-loft
  // just the clear end, so the old slot never folds back across the cut.
  for(let j=0;j<n;j++){
    const col=Math.min(j,n-j),k=Math.max(0,col-lip)
    const p=along(cuff,to,from[k])
    if(col<lip)p[1]*=col/lip
    if(j>top)p[1]*=-1
    end.push(...p)
    if(J.fixedPort){
      // Loft a rounded stern from the single pole to the common ring.
      // Use the same material indices for inflation, contact and display.
      // The last few rows arrive tangent to the fixed longitudinal meridian.
      const length=p[0]+offset
      // Extend the actual meridian tangents from the head through the
      // dock. The leading term is elliptic, with no hold or flat spot.
      const c=j>top?-1:1,step=.00001
      const sample=u=>profile(J.tank.zf,{c,z:p[2]},u)
      const A=sample(0),B=sample(step)
      const dy=length*(B[1]-A[1])/(B[0]-A[0])
      const dz=length*(B[2]-A[2])/(B[0]-A[0])
      for(let r=0;r<=last;r++){
        const a=r/(last+1)*Math.PI*.5,u=1-Math.cos(a)
        const x=-offset+length*u
        const i=3*(r*n+j),radius=Math.sin(a)
        const low=Math.min(1,u/.80),floor=Math.sqrt(1-(1-low)**2.5)
        const under=Math.min(1,Math.max(0,(pole-p[2])/(pole+.012)))
        v[i]=x
        v[i+1]=radius*(p[1]-dy*(1-u)*u)
        v[i+2]=Math.max(-.012,pole+mix(radius,floor,under*(2-under))*(p[2]-pole-dz*(1-u)*u))
      }
      continue
    }
    const a=at(raw,anchor*n+j),b=at(raw,126*n+j)
    for(let r=anchor+1;r<=last;r++){
      const u=(r-anchor)/(last-anchor),w=u*u*(3-2*u)
      const x=mix(a[0],p[0]-.004,u),h=Math.min(1,(x-a[0])/(b[0]-a[0]))
      const i=3*(r*n+j)
      v[i]=x
      for(let c=1;c<=2;c++)v[i+c]=mix(mix(a[c],b[c],h*(2-h)),p[c],w)
    }
  }
  // The printed pattern needs all 110 coordinates at station zero.
  // In the inflated solid they converge to one pole. Weld their indices
  // and skip collapsed triangles so the stern has no open edge.
  const point=k=>J.fixedPort&&k<n?0:k
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),b=point(idx[i+1]),c=point(idx[i+2])
    if(a!==b&&a!==c&&b!==c&&Math.min(a,b,c)<n*last)t.push(a,b,c)
  }

  // Triangulate the unequal pitches without omitting a single edge.
  const rim=cuff.flat()
  for(let j=cuff.length-2;j>=0;j--){
    const [x,y,z]=cuff[j];rim.push(x,-y,z)
  }
  const first=v.length/3
  v.push(...rim)
  for(const sign of [1,-1]){
    const tri=(a,b,c)=>sign===1?t.push(a,b,c):t.push(a,c,b)
    let a=last*n+(sign===1?lip:n-lip),b=first+(sign===1?0:2*(cuff.length-1))
    for(let j=0,k=0;j<from.length-1||k<to.length-1;){
      if((from[j+1]??Infinity)<(to[k+1]??Infinity)){
        tri(a,a+sign,b);a+=sign;j++
      }else{
        tri(a,b+sign,b);b+=sign;k++
      }
    }
  }
  // Keep the cord behind the face and clear of the unmounted keel.
  const tailRim=rim.slice(3,-3).map((x,i)=>i%3?x:x-.0016)
  const magnets=J.magnets.filter(m=>m.c[2]<.207).map(m=>{
    const z=Math.min(m.c[2],.195)
    if(J.fixedPort)return {...m,c:[portX(z,J.tank.zf),Math.sign(m.c[1])*(widthAt(z,J.tank.zf)-.004),z],angle:Math.atan(portSlope(z,J.tank.zf))}
    return {...m,c:[cutX(z),Math.sign(m.c[1])*.146,z],angle}
  })
  // Longitudinal material coordinate for registering the unfolded print.
  const stations=Array.from({length:last+2},(_,r)=>J.fixedPort?mix(-offset,hull.dock[0],1-Math.cos(r/(last+1)*Math.PI*.5)):r<anchor?raw[r*n*3]:
    mix(raw[anchor*n*3],hull.dock[0],(r-anchor)/(last+1-anchor)))
  const scene={...J.scene,wp_tail:J.fixedPort?{...J.scene.wp_tail,b:J.scene.wp_tail.b.map(()=>0)}:waterline(J,v,cuff)}
  return {...J,...(J.fixedPort?{WL:dock.water}:{}),scene,hull:{...hull,tail:{...hull.tail,v,t},tailRim,tailEnd:end,stations},magnets}
}
