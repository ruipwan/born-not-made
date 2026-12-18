// Permanent open arch in metres. The two transparent skins run from one
// foot to the other via the crown. Neither end has an edge across the lane.
// All three surfaces (arch, tail and water footprint) use the same end cut.
import {slot} from './drive-slot.mjs?v=pair2'
const {sin,cos,PI,max,min,sqrt}=Math
const span=.480, shoulder=.194, height=.147, width=.169, baseWidth=.144
const roll=.039, thickness=.008, level=.0805, bulge=.012, slope=.218
const halfArc=40,N=94,rounds=4
export function portX(z,base=-.015){
  const u=min(1,max(0,1-(z-base)/roll))
  return .002+slope*z+roll*(1-sqrt(max(0,1-u*u)))
}
const widthAt=(z,base)=>width-(width-baseWidth)*((shoulder-z)/(shoulder-base))**3
const xAt=(left,u)=>left+(span-2*left)*u
const swell=u=>sin(u*PI)**2

// Circular return at the floor. Sample the bend by arc, not height,
// otherwise one long chord becomes the pointed lower corner in profile.
function jambs(base){
  const h=new Set([base,slot.keel,level,shoulder])
  for(let i=1;i<=32;i++)h.add(base+roll*(1-cos(i*PI/64)))
  for(let i=1;i<40;i++)h.add(base+roll+(shoulder-base-roll)*i/40)
  const right=[...h].sort((x,y)=>x-y).map(z=>({z,c:1,s:0}))
  for(let i=1;i<halfArc;i++){
    const a=i*PI/(2*halfArc)
    right.push({z:shoulder+height*sin(a),c:cos(a),s:sin(a)})
  }
  return right.concat({z:shoulder+height,c:0,s:1},right.slice().reverse().map(p=>({...p,c:-p.c})))
}

// The Y-Z normal stays transverse, so both skins share a level row and
// the terminal weld forms a continuous half-round along the full cut.
function profile(base,{c,s,z},u,d=0){
  const w=swell(u),x=xAt(portX(z,base),u)
  const y=c*(widthAt(min(shoulder,z),base)+bulge*w-d)
  return [x,y,z+.009*w*s*s-d*s]
}
export function portCuff(J){
  const base=J.tank.zf,h=jambs(base)
  return h.slice(h.findIndex(r=>r.z===slot.keel),(h.length+1)/2)
          .map(row=>profile(base,row,0).map(Math.fround))
}

// The support medium has open ends. Integrate the nominal control
// volume between the two end sections without inventing a solid gate.
// Yield stress, exchange with the surrounding water and losses are
// outside this geometric estimate.
function waterSection(base,z,depth){
  const f=portX(z,base),w=widthAt(z,base)-depth
  const line=Array.from({length:N+1},(_,i)=>[xAt(f,i/N),w+bulge*swell(i/N)])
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
  const n=(N+1+2*rounds)*m
  function ring(i,a=0,side=0){
    const u=i/N,d=.5*thickness*(1-cos(a)),dx=side*.5*thickness*sin(a)
    const id=p.length/3
    for(let j=0;j<m;j++){
      const row=rows[j],b=profile(base,row,u,d),e=profile(base,row,u,thickness-d)
      b[0]+=dx;e[0]+=dx
      p.push(...b);q.push(...e)
      const v=j/(m-1)
      uv.push(u,1-v)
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
  const shape={fixed:true,v:Float32Array.from(p.concat(q)),i:indices,t:indices,
    uv:Float32Array.from(uv.concat(uv)),pattern:Float32Array.from(pattern),outer:outer.length,level,
    seal:seal.length,loop,wet:volumes(base,rows)}
  // Same API as the earlier moving gate. Commands cannot deform this mesh.
  Object.defineProperty(shape,'animate',{value:()=>()=>{}})
  return shape
}
export function fixedWaterMask(J,stride){
  const l=portX(J.WL,J.tank.zf),width=widthAt(J.WL,J.tank.zf)
  return `{
    float dx = vXY.x - ${stride.toFixed(6)}*clamp(floor((vXY.x-.24)/${stride.toFixed(6)}+.5),0.,uLineage.x);
    if(abs(vXY.x-uLineage.y-.24) < abs(dx-.24)) dx=vXY.x-uLineage.y;
    float cut=min(dx,.48-dx)-${l};
    float w=sin(3.141592653589793*cut/${span-2*l});
    if(cut>=0. && abs(vXY.y)<=${width}+${bulge}*w*w)discard;
  }`
}
