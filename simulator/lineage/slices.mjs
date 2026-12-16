// The slicer and all the articulated arms use the very same reference frames.
export function armFrames(THREE, J, root, q) {
  const M4=()=>new THREE.Matrix4(), Tm=v=>M4().makeTranslation(...v)
  const about=(p,a)=>Tm(p).multiply(M4().makeRotationX(a)).multiply(Tm(p.map(x=>-x)))
  const rxv=(v,t)=>{const c=Math.cos(t),s=Math.sin(t);return [v[0],c*v[1]-s*v[2],s*v[1]+c*v[2]]}
  const A = J.arm, a = q[1] - A.A_REST, b = q[2] - A.B_REST, Sv = A.S, E = A.E, W = A.W;
  const e2 = rxv([E[0] - Sv[0], E[1] - Sv[1], E[2] - Sv[2]], a), E2 = [Sv[0] + e2[0], Sv[1] + e2[1], Sv[2] + e2[2]];
  const w2 = rxv([W[0] - E[0], W[1] - E[1], W[2] - E[2]], b), W2 = [E2[0] + w2[0], E2[1] + w2[1], E2[2] + w2[2]];
  const Lp = [0, 1, 2].map((i) => A.O1[i] - (E[i] - Sv[i])), dE = [E2[0] - E[0], E2[1] - E[1], E2[2] - E[2]];
  const m = { B_Fix: M4(), B_Rot: M4(), In_1: about(Sv, a), Join: Tm(dE), In_2: Tm(dE).multiply(about(E, b)), EE: Tm([W2[0] - W[0], W2[1] - W[1], W2[2] - W[2]]), Out_1: about(Lp, a), Out_2: Tm(dE).multiply(about(A.O2, b)) };
  const base = root.clone().multiply(M4().makeRotationZ(Math.PI / 2)), yb = base.clone().multiply(M4().makeRotationZ(q[0])), out = {};
  for (const n in m) out[n] = n === "B_Fix" ? base : yb.clone().multiply(m[n]);
  return out;
}

// Lengths in metres, times in seconds. These are candidate process inputs,
// not a material calibration or commands for a real machine.
export const flow = Object.freeze({
  width:.0018, height:.0012, feed:.018, travel:.045, accel:.11,
  clearance:.002, density:1150, dwell:14400, green:1200,
  pressure:41000, seal:.65, radius:.0075
})
export const section = flow.height*(flow.width-flow.height)+Math.PI*(flow.height/2)**2
const {sin,cos,min,max,round,hypot,abs,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
export const atPart=(p,x,y,z)=>[p[0]+x*cos(p[3])-y*sin(p[3]),p[1]+x*sin(p[3])+y*cos(p[3]),p[2]+z]
export function motors(p,floor) {
  // Three sealed drives, as represented by the motor solids of buildOrgans.
  // The pickup reference is the centre of the highest flat face.
  return [
    {name:'Yaw',target:atPart(p,.004,0,.071),stock:[-.36,-.592,floor+.059],mass:.245},
    {name:'Left',target:atPart(p,.022,-.062,.148),stock:[-.275,-.592,floor+.045],mass:.257},
    {name:'Right',target:atPart(p,.022,.062,.148),stock:[-.19,-.592,floor+.045],mass:.257}
  ]
}
// A sealed case, encoder and reducer. Vertical cylinders on yaw,
// horizontal cylinders on the opposed drives. Integrate the submerged
// circular segment, then use Archimedes' principle in the tank frame.
export function motorLoad(i,top,surface,mass) {
  const height=(base,h)=>max(0,min(h,surface-top+base))
  const across=(r,w)=>{
    const t=max(-1,min(1,(surface-top+.021)/r))
    return r*r*w*(Math.acos(-t)+t*Math.sqrt(1-t*t))
  }
  const displaced=i===0
    ? .042**2*height(.055,.040)+PI*(.025**2*height(.014,.014)+.011**2*height(.059,.003))
    :.038*.042*height(.042,.042)+across(.024,.014)+across(.011,.003)
  return (mass-1000*displaced)*9.81
}
function unpack(s,T) {
  const a=atob(s), b=new Uint8Array(a.length)
  for(let i=0;i<b.length;i++) b[i]=a.charCodeAt(i)
  return new T(b.buffer)
}
// Cut the actual link triangles with horizontal planes. Endpoints are
// welded only within 10 microns. A new disconnected chain needs a G0 move.
function slice(v,idx,M,layers) {
  const pos=new Float64Array(v.length), e=M.elements
  for(let a=0;a<v.length;a+=3){
    for(let j=0;j<3;j++) pos[a+j]=v[a]*e[j]+v[a+1]*e[4+j]+v[a+2]*e[8+j]+e[12+j]
  }
  const dz=flow.height,z0=layers[0].z
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    const lo=max(0,Math.ceil((min(pos[a+2],pos[b+2],pos[c+2])-z0)/dz))
    const hi=min(layers.length-1,Math.floor((max(pos[a+2],pos[b+2],pos[c+2])-z0)/dz))
    for(let h=lo;h<=hi;h++){
      const layer=layers[h],z=layer.z
      let p=null
      function edge(l,r) {
        if((pos[l+2]<z)===(pos[r+2]<z))return
        const u=(z-pos[l+2])/(pos[r+2]-pos[l+2])
        const q=[mix(pos[l],pos[r],u),mix(pos[l+1],pos[r+1],u),z]
        if(!p)p=q
        else if(distance(p,q)>1e-6) layer.lines.push([p,q])
      }
      edge(a,b);edge(b,c);edge(c,a)
    }
  }
}
const key=p=>round(p[0]*1e5)*200000+round(p[1]*1e5)
function joinLines(edges) {
  const nodes=new Map(), seen=new Set(), chains=[]
  for(const e of edges)for(const v of e){
    const k=key(v)
    if(!nodes.has(k))nodes.set(k,[])
    nodes.get(k).push(e)
  }
  for(const edge of edges) {
    if(seen.has(edge))continue
    seen.add(edge)
    const path=edge.slice()
    for(let side=0;side<2;side++){
      path.reverse()
      while(true){
        const at=key(path.at(-1)), next=nodes.get(at).find(x=>!seen.has(x))
        if(!next)break
        seen.add(next); path.push(next[key(next[0])===at?1:0])
      }
    }
    const clean=[path[0]]
    for(let i=1;i<path.length;i++){
      const a=clean.at(-1),b=path[i],c=path[i+1]
      if(c && (distance(a,b)<.00014 ||
        (distance(a,b)+distance(b,c)-distance(a,c)<.000002 && distance(a,c)<.06))) continue
      if(distance(a,b)>.00004)clean.push(b)
    }
    if(clean.length>1)chains.push(clean)
  }
  return chains
}
// Keep the empty motor wells open before insertion and leave clearance
// beside the sealed drives afterwards. Cut the path in the base frame,
// including long segments which have both endpoints outside a keep-out.
function trim(chains,base,boxes){
  const c=cos(base[3]),s=sin(base[3])
  const local=p=>[(p[0]-base[0])*c+(p[1]-base[1])*s,(p[1]-base[1])*c-(p[0]-base[0])*s]
  const out=[]
  for(const chain of chains) {
    let cur=[]
    for(let i=1;i<chain.length;i++){
      const a=chain[i-1], b=chain[i], A=local(a), B=local(b)
      let spans=[[0,1]]
      for(const box of boxes){
        let low=0,high=1
        if(box.length===3) {
          // Circular keep-out for the flush suction land. Clip each
          // polyline analytically so the final pass remains one layer.
          const x=A[0]-box[0],y=A[1]-box[1],u=B[0]-A[0],v=B[1]-A[1]
          const g=u*u+v*v,d=x*u+y*v,r=d*d-g*(x*x+y*y-box[2]**2)
          if(r<=0 || g<1e-20)continue
          low=max(0,(-d-Math.sqrt(r))/g)
          high=min(1,(-d+Math.sqrt(r))/g)
        }else for(let j=0;j<2;j++){
          const d=B[j]-A[j], l=box[j]-box[j+2],r=box[j]+box[j+2]
          if(abs(d)<1e-10) {if(A[j]<l||A[j]>r)high=-1;continue}
          const u=(l-A[j])/d,v=(r-A[j])/d
          low=max(low,min(u,v));high=min(high,max(u,v))
        }
        if(low>=high)continue
        const keep=[]
        for(const [u,v] of spans){
          if(u<low)keep.push([u,min(v,low)])
          if(v>high)keep.push([max(u,high),v])
        }
        spans=keep
      }
      for(const [u,v] of spans){
        const p=a.map((x,k)=>mix(x,b[k],u)),q=a.map((x,k)=>mix(x,b[k],v))
        if(distance(p,q)<.00004) continue
        if(!cur.length||distance(cur.at(-1),p)>1e-6){cur=[p];out.push(cur)}
        cur.push(q)
      }
    }
  }
  return out
}
// Supplement the CAD envelope with paths for the floor diaphragm,
// encoder pedestal and opposed drive seats. Coordinates are in the base
// frame. The openings point towards +X so the short needle can withdraw.
function seating(base,z,n) {
  const rows=[],pt=(x,y)=>atPart(base,x,y,z-base[2])
  const zig=(x,y,w,h,pitch,across=false)=>{
    const path=[]
    for(let i=0;i<=Math.floor(2*h/pitch);i++){
      const v=-h+i*pitch,u=i%2?w:-w
      for(const a of [u,-u]) path.push(across?pt(x+v,y+a):pt(x+a,y+v))
    }
    rows.push(path)
  }
  const ring=(r,angle)=>rows.push(Array.from({length:33},(_,i)=>{
    const t=angle+(2*PI-2*angle)*i/32
    return pt(.004+r*cos(t),r*sin(t))
  }))
  const h=z-base[2]
  if(h<0) {
    const step=(n%4===0) ? .00165 : .008
    if(n%2)zig(.005,0,.0734,.0834,step,true)
    else zig(.005,0,.0834,.0734,step)
  }
  if(h>=0&&h<.0115){ring(.0085,0);ring(.0068,0)}
  if(h>=0&&h<.066)ring(.033,.15)
  for(const sign of [-1,1]){
    if(h>.094&&h<.102)zig(.022,sign*.049,.025,.018,.0036)
    if(h>.102&&h<.145) {
      const xy=[[.051,.055],[.051,.024],[-.007,.024],[-.007,.089],[.051,.089],[.051,.069]]
      rows.push(xy.map(([x,y])=>pt(x,sign*y)))
    }
  }
  return rows
}
// Section planes in module coordinates. Each solid is printed at 1:1.
// Split at physical interfaces or horizontal bond lines. The bracket
// accounts for the part of the 226 mm base outside the floor plate.
export const pieces = [
  ['M4','M4',.1476,.1968, PI/2,'Wrist collar'],
  ['M3','M3',.0654,.123, PI/2,'Forearm foot'],
  ['M3b','M3',.123,.1806, PI/2,'Forearm span'],
  ['M3c','M3',.1806,.2394, PI/2,'Forearm joint'],
  ['M2','M2',.110,.1652, PI*122/180,'Upper arm'],
  ['P','P',0,.0228, PI,'Power housing'],
  ['Tab','M1',0,.0408, PI/2,'Battery bracket'],
  ['M1','M1',-.006,.0576, PI/2,'Base and yaw seat'],
  ['Hub','M1',.0576,.0936, PI/2,'Bearing housing'],
  ['Cap','M1',.0936,.1356, 0,'Opposed drive seats'],
  ['Lid','M1',.1356,.1596, 0,'Drive covers']
]
const angle=h=>Math.atan2(sin(h),cos(h))
export const gelLevel=.096
function outlines(layers,key,id,base) {
  const stack=[]
  for(let n=0;n<layers.length;n++) {
    const {lines,z}=layers[n]
    const h=z-base[2],holes=[]
    let chains=joinLines(lines)
    if(id==='M1'&&key!=='Tab'){
      if(h>.011 && h<.075)holes.push([.004,0,.0275,.0275],[.032,0,.004,.004])
      if(h>.101)for(const side of [-1,1]) holes.push([.022,side*.057,.0265,.033],[.050,side*.062,.004,.004])
    }
    if(id==='M4')holes.push([.222056,0,.023,.028])
    if(holes.length)chains=trim(chains,base,holes)
    if(id==='M1'&&key!=='Tab')chains.push(...seating(base,z,n))
    if(layers[n].lid)chains.push(layers[n].lid)
    if(chains.length)stack.push({z,chains})
  }
  return stack
}
// Centre a rigid batch on the flat part of the parent's actual gel well.
// The same rotation and translation are inverted once the cup seats it.
function locateBatch(stack,yaw,stock,key) {
  const c=cos(yaw),s=sin(yaw)
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const l of stack)for(const row of l.chains)for(const p of row){
    x0=min(x0,p[0]);x1=max(x1,p[0]);y0=min(y0,p[1]);y1=max(y1,p[1])
  }
  const x=(x0+x1)/2,y=(y0+y1)/2, bottom=stack[0].z
  const mid=.178, first=.017
  const map=([a,b,z])=>[mid+(a-x)*c-(b-y)*s,(a-x)*s+(b-y)*c,first+z-bottom]
  const last=stack.at(-1)
  // Make an integral vacuum land at a real contour of the top slice.
  // Project onto a real rail. Offset the two drive housings toward the
  // rear flange to leave the reducer seats and insertion paths open.
  const [gx,gy]=key==='M1'?[-.071,.014255]:key==='Cap'?[-.030,-.0006]:key==='Tab'?[.094,.037]:[x,y]
  let best=Infinity,pick
  for(const chain of last.chains)for(let i=1;i<chain.length;i++){
    const [a,b]=chain[i-1],dx=chain[i][0]-a,dy=chain[i][1]-b
    const u=max(0,min(1,((gx-a)*dx+(gy-b)*dy)/(dx*dx+dy*dy||1)))
    const px=a+u*dx,py=b+u*dy,d=hypot(px-gx,py-gy)
    if(d<best){pick=[px,py,last.z];best=d}
  }
  const land=[]
  for(let k=0;k<=90;k++){
    const t=k*PI/9,r=.0087*t/(10*PI)
    land.push([pick[0]+r*cos(t),pick[1]+r*sin(t),last.z])
  }
  last.chains=trim(last.chains,[0,0,0,0],[[pick[0],pick[1],.0089]])
  last.chains.push(land)
  pick[2]=last.z+.5*flow.height
  const origin=map(pick),target=atPart(stock,...pick)
  for(const l of stack){
    l.z=first+l.z-bottom
    l.chains=l.chains.map(path=>path.map(map))
  }
  return {origin,target,yaw:angle(stock[3]-yaw),bottom:first-flow.height/2,
    thickness:origin[2]-first+flow.height/2,centre:[mid,0],flat:[x1-x0,y1-y0]}
}
export function toolpaths(layers,id) {
  const moves=[],beads=[],marks=[]
  let last=null,clock=0,length=0,travel=0
  // The bead profile is a flattened stadium. Distance is integrated only
  // while the valve is open. Travel lifts first so islands are never joined.
  function move(p,wet,layer) {
    if(!last){last=p;return}
    const d=distance(last,p)
    if(d<1e-9)return
    const v=wet?flow.feed:flow.travel
    // Exact-stop trapezoid, triangular on short segments. The valve
    // follows instantaneous speed to maintain cross-section at the ends.
    const peak=min(v,Math.sqrt(flow.accel*d))
    const ramp=peak/flow.accel,time=d/peak+ramp
    const step={a:last,b:p,t:clock,duration:time,d,peak,ramp,length,wet,layer,bead:beads.length}
    moves.push(step)
    if(wet){beads.push(...last,...p);length+=d}else travel+=d
    clock+=time;last=p
  }
  for(let n=0;n<layers.length;n++) {
    const {chains,z}=layers[n]
    const start=moves.length
    while(chains.length){
      // Nearest open end in this slice. Neither the layer nor the
      // individual link order is taken from screen-space animation.
      let k=0,rev=false,best=Infinity
      if(last)for(let j=0;j<chains.length;j++){
        const x=chains[j],a=distance(last,x[0]),b=distance(last,x.at(-1))
        if(min(a,b)<best){best=min(a,b);rev=b<a;k=j}
      }
      const chain=chains.splice(k,1)[0]
      if(rev)chain.reverse()
      const p=chain[0]
      if(last && distance(last,p)>.0003){
        const top=max(last[2],z)+flow.clearance
        move([last[0],last[1],top],false,n)
        move([p[0],p[1],top],false,n)
      }
      move(p,false,n)
      for(let j=1;j<chain.length;j++)move(chain[j],true,n)
    }
    marks.push({n,z,start,end:moves.length,time:clock,length})
  }
  return {id,moves,marks,beads:new Float32Array(beads),length,travel,time:clock,
    volume:length*section}
}
export function sliceArm(THREE,J,D,armData,loose) {
  const jobs={}
  const T=(p,h)=>new THREE.Matrix4().makeTranslation(...p).multiply(new THREE.Matrix4().makeRotationZ(h))
  for(const [key,id,lo,hi,yaw,name] of pieces){
    const p=[0,0,0,0],part=D.parts[id],G=T([0,0,0],0)
    const layers=Array.from({length:round((hi-lo)/flow.height)},(_,k)=>({z:lo+(k+.5)*flow.height,lines:[]}))
    if(part.links && key!=="Tab"){
      const W=armFrames(THREE,J,G,part.q)
      for(const n of part.links){
        const source=armData.parts[n]
        slice(unpack(source.p,Float32Array),unpack(source.i,Uint32Array),W[n],layers)
      }
    }
    for(const item of part.items){
      // The power case has a flat lid. Its pickup disk is integral to
      // that face, not a rectangular solid driven through the cells.
      if(id==='P' && item.m==='print')continue
      if(!['print','shroud'].includes(item.m) || item.g!=='box')continue
      if(id==='M1' && (key==='Tab')!==(item.c[0]>.08))continue
      const size=[...item.s],centre=[...item.c]
      if(key==='Tab' && size[0]>.06) {
        // Two 0.9 mm bead radii meet at the shoulder. The render CAD
        // overlaps by 1 mm at this seam because it was a single module.
        size[0]-=.0028
        centre[0]+=.0014
      }
      const box=new THREE.BoxGeometry(...size)
      slice(box.attributes.position.array,box.index.array,G.clone().multiply(T(centre,item.yaw||0)),layers)
      box.dispose()
    }
    if(id==='P'){
      for(const layer of layers)if(layer.z-p[2]>.0198&&layer.z-p[2]<.0228){
        const path=[]
        for(let i=0;i<35;i++){
          const y=(i-17)*.00165,x=i%2 ? .033 : -.033
          path.push(atPart(p,x,y,layer.z-p[2]),atPart(p,-x,y,layer.z-p[2]))
        }
        layer.lid=path
      }
    }
    const stack=outlines(layers,key,id,p)
    const pose=locateBatch(stack,yaw,loose.parts[id],key)
    jobs[key]={...toolpaths(stack,key),...pose,module:id,name}
  }
  return jobs
}
