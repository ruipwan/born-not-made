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
export const centres={M1:[-.035,-.30],M2:[.162,-.410],P:[.085,-.357],M4:[.355,-.344],M3:[.277,-.367]}
export const atPart=(p,x,y,z)=>[p[0]+x*cos(p[3])-y*sin(p[3]),p[1]+x*sin(p[3])+y*cos(p[3]),p[2]+z]
export function motors(p,floor) {
  // Three sealed drives, as represented by the motor solids of buildOrgans.
  // The pickup reference is the centre of the highest flat face.
  return [
    {name:'Yaw',target:atPart(p,.004,0,.071),stock:[-.264,-.297,floor+.059],mass:.245},
    {name:'Left',target:atPart(p,.022,-.062,.148),stock:[-.243,-.212,floor+.045],mass:.257},
    {name:'Right',target:atPart(p,.022,.062,.148),stock:[-.157,-.238,floor+.045],mass:.257}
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
        for(let j=0;j<2;j++){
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
    if(z>.099&&z<.107)zig(.022,sign*.049,.025,.018,.0036)
    if(z>.107&&z<.150) {
      const xy=[[.051,.055],[.051,.024],[-.007,.024],[-.007,.089],[.051,.089],[.051,.069]]
      rows.push(xy.map(([x,y])=>pt(x,sign*y)))
    }
  }
  return rows
}
function toolpaths(layers,id,base) {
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
    const {lines,z}=layers[n]
    if(!lines.length)continue
    const h=z-base[2], holes=[]
    if(id==='M1'){
      if(h>.011 && h<.075) holes.push([.004,0,.0275,.0275],[.032,0,.004,.004])
      if(h>.101 && h<.152) for(const side of [-1,1])holes.push([.022,side*.057,.0265,.033],[.050,side*.062,.004,.004])
    }
    if(id==='M4' && h<.196) holes.push([.222056,0,.023,.028])
    let chains=joinLines(lines)
    if(holes.length)chains=trim(chains,base,holes)
    if(id==="M1")chains.push(...seating(base,z,n))
    if(layers[n].lid)chains.push(layers[n].lid)
    if(!chains.length)continue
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
        let top=max(last[2],z)+flow.clearance
        if(id==='M1'){
          if(h>.011 && h<.075)top=max(top,base[2]+.076)
          if(h>.101 && h<.152)top=max(top,base[2]+.154)
        }
        if(id==='M4')top=max(top,.14)
        if(id==='P')top=max(top,.011)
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
  for(const id of D.order){
    const p=loose.parts[id], part=D.parts[id], G=T(p.slice(0,3),p[3])
    const layers=Array.from({length:155},(_,k)=>({z:J.tank.zf+(k+.5)*flow.height,lines:[]}))
    if(part.links){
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
      const box=new THREE.BoxGeometry(...item.s)
      slice(box.attributes.position.array,box.index.array,G.clone().multiply(T(item.c,item.yaw||0)),layers)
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
    jobs[id]=toolpaths(layers,id,p)
  }
  return jobs
}
