// The slotted tail's last complete floor station is one pitch short of
// the cuff. Use that common datum for the cut and both bonded landings.
export const tailPoleX=-.472,tailIntervals=151
export const floorEnd=x=>x-(x-tailPoleX)*Math.cos((tailIntervals-1)*Math.PI/(2*tailIntervals))
export const sideCut=.130

// A pressed continuation of the two sheets, on the dry side of the keel.
// The lower sheet meets the tail and the glass with matching horizontal
// tangents. The short through-thickness face against the arch follows the
// actual polygon of its inner skin, including the last turn onto the foot.
export function sideLandings(cuff,deck,keel){
  const v=[],i=[],start=Math.fround(floorEnd(cuff.at(-1)[0]))
  const width=z=>{
    let j=1
    while(j<cuff.length-1&&cuff[j][2]<z)j++
    const [,w,a]=cuff[j-1],[,h,b]=cuff[j]
    return w+(h-w)*(z-a)/(b-a)
  }
  const ease=t=>t<=0?0:t>=1?1:t*t*t*(10+t*(6*t-15))
  const half=.094,run=.047-start,steps=80
  for(const rear of [false,true])for(const sign of [-1,1]){
    const face=(a,b,c)=>sign*(rear?-1:1)>0?i.push(a,b,c):i.push(a,c,b)
    const q=(a,b,c,d)=>{face(a,b,c);face(a,c,d)}
    let prev
    for(let j=0;j<=steps;j++){
      const t=j/steps,x=start+t*run
      const z=keel+(deck-keel)*ease((x-start)/(.017-start))
      const h=keel+.00043-.00180*ease(t)
      const y=half+.00085*ease(t),k=v.length/3
      const push=(w,a)=>v.push(rear?.48-x:x,sign*w,a)
      // A broad, recessed contact rather than an external bead.
      push(y,z);push(width(z),z);push(width(h),h);push(y,h)
      if(!j)q(k,k+3,k+2,k+1)
      else for(let a=0;a<4;a++){
        const b=(a+1)%4
        q(prev+a,prev+b,k+b,k+a)
      }
      if(j===steps)q(k,k+1,k+2,k+3)
      prev=k
    }
  }
  const p=new Float32Array(v)
  let volume=0
  for(let j=0;j<i.length;j+=3){
    const a=3*i[j],b=3*i[j+1],c=3*i[j+2]
    volume+=((p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a]))*
            (p[a+2]+p[b+2]+p[c+2]-3*deck)/6
  }
  return {v:p,i:Uint32Array.from(i),volume,start,half}
}
export function seatedOuter(keel,land){
  const v=new Float32Array(keel.v.length+land.v.length),i=new Uint32Array(keel.outer+land.i.length)
  v.set(keel.v);v.set(land.v,keel.v.length)
  i.set(keel.i.subarray(0,keel.outer))
  for(let k=0;k<land.i.length;k++)i[keel.outer+k]=land.i[k]+keel.v.length/3
  return {v,i}
}

// Developed section through the lower wall. The cut steps from the
// midplane into the actual shoulder before reaching the open wheel bay.
// At the roof and under the base it returns to the central plane.
export function sectionDepth(x,z){
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  return sideCut*ease((x+.282)/.077)*(1-ease((z+.004)/.045))
}
