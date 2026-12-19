// The fixed mouth joins the two membrane skins to a sealed lower
// shell. Both ends of the drive surface sit above the exterior bath.
import {buildKeel,dock} from './port-keel.mjs'
import {membraneTies} from './membrane-ties.mjs'
import {courses} from './gel-course.mjs'
import {slot} from './drive-slot.mjs?v=pair2'
const {sin,cos,PI,max,min,sqrt}=Math
// The whole meridian is a single smooth curve. t = sin²(a), 0 at
// the foot, 1 at the crown. sqrt(t) and sqrt(1-t) give the two ends
// horizontal tangents, with no vertical jamb or shoulder segment.
const span=.480,crown=.354,thickness=.008,level=.0805,bulge=.013
const N=108,rounds=7
const rise=(z,base)=>min(1,max(0,(z-base)/(crown-base)))
export function portX(z,base=-.015){
  const t=rise(z,base)
  return .089-.342*sqrt(t)+.362*t-.042*max(0,1-sqrt(t)/.46)**2.6
}
export function portSlope(z,base=-.015){
  const h=sqrt(max(1e-10,rise(z,base)))
  return (.362+(-.342+.042*2.6/.46*max(0,1-h/.46)**1.6)/(2*h))/(crown-base)
}
export function widthAt(z,base=-.015){
  const t=rise(z,base)
  return sqrt(1-t)*(.147+t*(.170+.107*t))
}
const xAt=(left,u)=>left+(span-2*left)*u
// Zero longitudinal slope and curvature where tail and head join.
const swell=u=>sin(PI*u)**3

function jambs(base){
  const h=new Set([base,slot.keel,level,base+(crown-base)*sin(PI/1024)**2])
  for(let i=1;i<16;i++)h.add(base+(crown-base)*sin((i-.5)*PI/256)**2)
  for(let i=1;i<128;i++)h.add(base+(crown-base)*sin(i*PI/256)**2)
  const right=[...h].sort((x,y)=>x-y).map(z=>({z,c:1}))
  return right.concat({z:crown,c:0},right.slice().reverse().map(p=>({...p,c:-1})))
}

// The waterline is a complete row. Lift only above that row. Turn the
// offset towards the vertical as the section bends over the roof.
function profile(base,{c,z},u,d=0){
  const w=swell(u),x=xAt(portX(z,base),u)
  const t=rise(z,base),r=sqrt(1-t),v=max(0,(z-level)/(crown-level))
  const b=.147+t*(.170+.107*t),B=b+bulge*w*(1+.65*t)
  const slope=.170+.214*t+.65*bulge*w
  const m=(.5*B-(1-t)*slope)/(crown-base)
  const k=max(0,(v-.15)/.50),f=min(k,1)**2*(3-2*min(k,1))
  const h=1+.009*w*3*v*v/(crown-level)
  const ny=r*h,nz=m*f,n=Math.hypot(ny,nz)
  return [x,c*(r*B-d*ny/n),z+.009*w*v**3-d*nz/n]
}
export function portCuff(J){
  const base=J.tank.zf,h=jambs(base)
  return h.slice(h.findIndex(r=>r.z===slot.keel),(h.length+1)/2)
          .map(row=>profile(base,row,0).map(Math.fround))
}

// At a given fill height the gel needs to follow both cheeks. A single
// full-width horizontal polygon would stick out during a refill.
export function gelStrip(z,base=-.015,depth=thickness){
  const f=portX(z,base)
  return Array.from({length:N+1},(_,i)=>[xAt(f,i/N),profile(base,{c:1,z},i/N,depth)[1]])
}

// Nominal support-bed volume. Its mechanical confinement is an
// assumption independent of the external tank's free surface.
function waterSection(base,z,depth){
  const line=gelStrip(z,base,depth)
  let area=0
  for(let i=1;i<line.length;i++)area+=(line[i][0]-line[i-1][0])*(line[i][1]+line[i-1][1])
  return {line,area}
}
export const portArea=J=>waterSection(J.tank.zf,level,thickness).area
function volumes(base,h){
  const rows=h.slice(0,h.findIndex(row=>row.z===level)+1)
  function integrate(d){
    let area=waterSection(base,base,d).area,v=0
    for(let i=1;i<rows.length;i++){
      const next=waterSection(base,rows[i].z,d).area
      v+=(area+next)*(rows[i].z-rows[i-1].z)*.5
      area=next
    }
    return v
  }
  return {inside:integrate(thickness),outside:integrate(0)}
}
export function fixedShape(J){
  const base=J.tank.zf,rows=jambs(base),m=rows.length
  const p=[],q=[],uv=[],pattern=[],outer=[],inner=[],rim=[],seal=[]
  // Use membrane distance for the rib pitch. The glass contact, welded
  // flanges, sensor unions and free bore all retain their design datums.
  const s=[0],path=rows.map(r=>profile(base,r,.5))
  for(let i=1;i<m;i++)s.push(s[i-1]+Math.hypot(path[i][1]-path[i-1][1],path[i][2]-path[i-1][2]))
  const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
  const n=(N+1+2*rounds)*m
  function ring(i,a=0,side=0){
    const u=i/N,d=.5*thickness*(1-cos(a)),dx=side*.5*thickness*sin(a)
    const id=p.length/3
    for(let j=0;j<m;j++){
      const row=rows[j],b=profile(base,row,u,d),e=profile(base,row,u,thickness-d)
      const v=s[j]/s.at(-1),margin=smooth((min(u,1-u)-.025)/.095)
      const top=smooth((row.z-.081)/.042)
      // A slightly scalloped outer sheet above a taut inner lining.
      // The centre line of each heat seam follows the curvature of the
      // garment. On reaching the mouth both sheets flatten into its hem.
      const run=v+.0065*sin(2*PI*v)*sin(PI*u)**2
      const flute=.5-.5*cos(2*PI*32*run)
      const loft=.00134*margin*top*flute
      for(let k=1;k<3;k++)b[k]+=loft*(b[k]-e[k])/thickness
      b[0]+=dx;e[0]+=dx
      p.push(...b);q.push(...e)
      uv.push(u,1-run)
      pattern.push(u,(.5+v)%1)
    }
    return id
  }
  const quad=(faces,a,b,c,d)=>faces.push(a,b,c,b,d,c)
  function join(faces,l,r,back=faces){
    for(let j=0;j<m-1;j++){
      const a=l+j,b=r+j
      quad(faces,a,a+1,b,b+1)
      quad(back,n+a,n+b,n+a+1,n+b+1)
    }
    quad(seal,l,r,l+n,r+n)
    const a=l+m-1,b=r+m-1
    quad(seal,b,a,b+n,a+n)
  }
  for(let i=0;i<=N;i++)ring(i)
  // Keep front and back contiguous for the renderer and hydro ledger.
  for(let i=1;i<=N;i++)join(outer,(i-1)*m,i*m,inner)
  for(const side of [-1,1]){
    const c=side<0?0:N
    let start=c*m
    for(let r=1;r<=rounds;r++){
      const end=ring(c,r*PI/(2*rounds+1),side)
      if(side<0)join(rim,end,start)
      else join(rim,start,end)
      start=end
    }
    for(let j=0;j<m-1;j++){
      const p=start+j
      if(side<0)quad(rim,p+1,p,n+p+1,n+p)
      else quad(rim,p,p+1,n+p,n+p+1)
    }
  }
  const line=waterSection(base,level,thickness).line
  const loop=line.concat(line.slice().reverse().map(([x,y])=>[x,-y]))
  const indices=Uint32Array.from(outer.concat(inner,rim,seal))
  const channels=courses((u,z,c)=>profile(base,{c,z},u,thickness/2))
  const shape={fixed:true,channels,keel:buildKeel(),sectionSize:m,v:Float32Array.from(p.concat(q)),i:indices,t:indices,
    uv:Float32Array.from(uv.concat(uv)),pattern:Float32Array.from(pattern),outer:outer.length,level,
    seal:seal.length,loop,wet:volumes(base,rows)}
  shape.webs=membraneTies(shape)
  // Same API as the earlier moving gate. Commands cannot deform this mesh.
  Object.defineProperty(shape,'animate',{value:()=>()=>{}})
  return shape
}
// Project the water intersection of the lower shell only. The lab's
// wheeled vehicles roll above the bath and leave no moving water cutouts.
export function fixedWaterMask(J,stride){
  return `{
    float X=vXY.x-.24;
    float dx=abs(X-${stride.toFixed(7)}*clamp(floor(X/${stride.toFixed(7)}+.5),0.,uLineage.x));
    float k=clamp((${dock.deck.toFixed(7)}-vW.z)/.092,0.,.999999);
    float r=sqrt(1.-k*k);
    float u=dx/r;
    float w=cos(3.14159265*min(.193,u)/.386);
    float c=clamp((u-.193)/.027,0.,1.);
    float wB=(.147+.013*w*w*w)*sqrt(1.-c*c);
    eM=length(vec2(max(0.,u-.220),max(0.,abs(vXY.y)/r-wB)));
    if(u<=.22 && abs(vXY.y)<=wB*r)discard;
  }`
}
