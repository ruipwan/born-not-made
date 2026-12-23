// The fixed mouth joins the two membrane skins to a sealed lower
// shell. Both ends of the drive surface sit above the exterior bath.
import {sideLandings} from './side-landing.mjs?v=join1'
import {station} from './bay-layout.mjs?v=join1'
import {buildKeel,dock} from './port-keel.mjs?v=join1'
import {membraneTies} from './membrane-ties.mjs'
import {courses} from './gel-course.mjs?v=join1'
import {slot} from './drive-slot.mjs?v=pair2'
const {sin,cos,PI,max,min,sqrt}=Math
// Dimensions of the original Double Wall quilt, including its taper from
// the inflated field to the contact edge. The gel passages use an independent
// 8 mm land below the air volume. No ridges are embossed in either skin.
const span=.480,crown=.354,thickness=.008,level=.0805
const footWidth=.159,field=.0142,edge=.0043
const N=108
const rise=(z,base)=>min(1,max(0,(z-base)/(crown-base)))
const smooth=t=>{t=min(1,max(0,t));return t*t*t*(10+t*(-15+6*t))}
// The seam sweeps out from the shoulder and returns tangent to the foot.
// Both docking faces, the inner skin, the forming blank and shader share
// this meridian. Dock length and crown height remain fixed.
const reach=.118,soft=.0055,riseX=.036+reach/Math.sqrt(1+soft)
export function portX(z,base=-.015){
  const t=rise(z,base)
  return .047-reach*sqrt(t/(t+soft))+riseX*t**2.46
}
export function portSlope(z,base=-.015){
  const t=max(1e-12,rise(z,base))
  return (-.5*reach*soft/(sqrt(t)*(t+soft)**1.5)+2.46*riseX*t**1.46)/(crown-base)
}
export const archGLSL=`
  float portX(float a) {
    return .047-${reach.toFixed(7)}*sqrt(a/(a+${soft.toFixed(7)}))+${riseX.toFixed(9)}*pow(a,2.46);
  }`
export function widthAt(z,base=-.015){
  const t=rise(z,base)
  return sqrt(1-t)*(footWidth+t*(.180+.085*t))
}
const xAt=(left,u)=>left+(span-2*left)*u
const swell=u=>4*u*(1-u)

function jambs(base){
  const h=new Set([base,slot.keel,level,base+(crown-base)*sin(PI/1024)**2])
  for(let i=1;i<16;i++)h.add(base+(crown-base)*sin((i-.5)*PI/256)**2)
  for(let i=1;i<128;i++)h.add(base+(crown-base)*sin(i*PI/256)**2)
  const right=[...h].sort((x,y)=>x-y).map(z=>({z:z>base&&z<slot.keel?Math.fround(z):z,c:1}))
  return right.concat({z:crown,c:0},right.slice().reverse().map(p=>({...p,c:-1})))
}

// The waterline is a complete row. Lift only above that row. Turn the
// offset towards the vertical as the section bends over the roof.
export function profile(base,{c,z},u,d=0){
  const w=swell(u),x=xAt(portX(z,base),u)
  const t=rise(z,base),r=sqrt(1-t),v=max(0,(z-level)/(crown-level))
  // A single, broad transverse arch. The lower service lane stays
  // straight. The only longitudinal bulge develops above the gel.
  const B=footWidth+t*(.180+.085*t)+.024*w*v*v
  const slope=.180+.170*t+.048*w*v*(crown-base)/(crown-level)
  const m=(.5*B-(1-t)*slope)/(crown-base)
  const f=smooth(v/.70)
  const h=1+.007*w*3*v*v/(crown-level)
  const ny=r*h,nz=m*f,n=Math.hypot(ny,nz)
  // Both skins arrive tangent to the matching tail. The slight outward
  // bias of the thicker centre protects the clear space over the wrist.
  const envelope=smooth(v/.49)
  const gap=thickness+(edge+(field-edge)*w-thickness)*envelope
  const normalOffset=d*gap/thickness-.0041*w*envelope
  return [x,c*(r*B-normalOffset*ny/n),z+.007*w*v**3-normalOffset*nz/n]
}
export function portCuff(J,d=0){
  const base=J.tank.zf,h=jambs(base)
  return h.slice(h.findIndex(r=>r.z===slot.keel),(h.length+1)/2)
          .map(row=>profile(base,row,0,d).map(Math.fround))
}

// The tail starts at the same inner and outer section as the head.
// Preserve the mouth normal as it turns inward over the crown.
export function innerSection(z,base=dock.deck){
  const [,y,h]=profile(base,{c:1,z},0,thickness)
  return [widthAt(z,base)-y,z-h]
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
  const p=[],q=[],uv=[],pattern=[],outer=[],inner=[],ends=[],seal=[]
  // Use membrane distance for the rib pitch. The deck and both free
  // ends are untextured contact surfaces, aligned with the docking tail.
  const s=[0],path=rows.map(r=>profile(base,r,.5))
  for(let i=1;i<m;i++)s.push(s[i-1]+Math.hypot(path[i][1]-path[i-1][1],path[i][2]-path[i-1][2]))
  const n=(N+1)*m
  function ring(i){
    const u=i/N
    for(let j=0;j<m;j++){
      const row=rows[j],b=profile(base,row,u),e=profile(base,row,u,thickness)
      const v=s[j]/s.at(-1)
      // The staggered welds are internal webs. Leave the air-facing
      // surfaces fair, including where they cross a web.
      p.push(...b);q.push(...e)
      uv.push(u,1-v)
      pattern.push(u,(.5+v)%1)
    }
  }
  const quad=(faces,a,b,c,d)=>faces.push(a,b,c,b,d,c)
  function join(l,r){
    for(let j=0;j<m-1;j++){
      const a=l+j,b=r+j
      quad(outer,a,a+1,b,b+1)
      quad(inner,n+a,n+b,n+a+1,n+b+1)
    }
    quad(seal,l,r,l+n,r+n)
    const a=l+m-1,b=r+m-1
    quad(seal,b,a,b+n,a+n)
  }
  for(let i=0;i<=N;i++)ring(i)
  // Keep front and back contiguous for the renderer and hydro ledger.
  for(let i=1;i<=N;i++)join((i-1)*m,i*m)
  // Share both endpoints of every cross-section with the two skins.
  // These flat faces close the cavity without extending the aperture
  // in X, unlike a swept cord or extra ring of vertices.
  for(let j=0;j<m-1;j++){
    const k=N*m+j
    quad(ends,j+1,j,n+j+1,n+j)
    quad(ends,k,k+1,n+k,n+k+1)
  }
  const line=waterSection(base,level,thickness).line
  const loop=line.concat(line.slice().reverse().map(([x,y])=>[x,-y]))
  const indices=Uint32Array.from(outer.concat(inner,ends,seal))
  const channels=courses((u,z,c)=>profile(base,{c,z},u,thickness/2))
  const shape={fixed:true,channels,keel:buildKeel(),sectionSize:m,v:Float32Array.from(p.concat(q)),i:indices,t:indices,
    uv:Float32Array.from(uv.concat(uv)),pattern:Float32Array.from(pattern),outer:outer.length,level,
    seal:seal.length,loop,wet:volumes(base,rows)}
  const foot=rows.slice(0,rows.findIndex(r=>r.z===slot.keel)+1)
  shape.lands=sideLandings(foot.map(r=>profile(base,r,0,thickness)),base,slot.keel)
  shape.webs=membraneTies(shape)
  // Same API as the earlier moving gate. Commands cannot deform this mesh.
  Object.defineProperty(shape,'animate',{value:()=>()=>{}})
  return shape
}
// Project the water intersection of the lower shell only. The lab's
// wheeled vehicles roll above the bath and leave no moving water cutouts.
export function fixedWaterMask(J,stride){
  return `{
    bool rear=vXY.y>${(station.y*.5).toFixed(6)};
    float Y=abs(vXY.y-(rear?${station.y.toFixed(6)}:0.));
    float X=vXY.x-.24-(rear?${station.x.toFixed(6)}:0.);
    float dx=abs(X-${stride.toFixed(7)}*clamp(floor(X/${stride.toFixed(7)}+.5),0.,uLineage.x-(rear?1.:0.)));
    float k=clamp((${dock.deck.toFixed(7)}-vW.z)/.092,0.,.999999);
    float r=sqrt(1.-k*k);
    float u=dx/r;
    float c=clamp((u-.193)/.027,0.,1.);
    float wB=${footWidth.toFixed(6)}*sqrt(1.-c*c);
    eM=length(vec2(max(0.,u-.220),max(0.,Y/r-wB)));
    if(u<=.22 && Y<=wB*r)discard;
  }`
}
