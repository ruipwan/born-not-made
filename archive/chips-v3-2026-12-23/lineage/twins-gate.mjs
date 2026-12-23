// The low lip is two ventable leaves with a centre seal. In the closed
// state the seal is shared, so the original displacement mesh is exact.
// On release each half bends inward into one U along its own jamb.
const neck=.1114, folded=.008
const limit=(g=0)=>Math.min(1,Math.max(0,g))

// Split only the centre seam below the right aperture. Preserve separate
// outer and inner index ranges, including the underside on the glass.
function slit(J,closed) {
  const {v,uv,i,outer,seal}=closed, n=v.length/6
  const face=Math.fround(.48-J.hull.dock[0]), sill=Math.fround(J.hull.dock[29])
  const split=new Map()
  for(let a=0;a<n;a++)
    if(v[3*a]===face&&v[3*a+1]===0&&v[3*a+2]<=sill)split.set(a,n+split.size)
  const count=n+split.size
  function duplicate(array,width) {
    const out=new Float32Array(2*count*width)
    for(const side of [0,1]){
      const from=side*n*width,to=side*count*width
      out.set(array.subarray(from,from+n*width),to)
      for(const [a,b] of split)
        out.set(array.subarray(from+a*width,from+(a+1)*width),to+b*width)
    }
    return out
  }
  const pos=duplicate(v,3), caps=[], indices=new Uint32Array(i.length)
  for(let k=0;k<i.length;k+=3){
    const lower=v[3*i[k]+1]<0||v[3*i[k+1]+1]<0||v[3*i[k+2]+1]<0
    for(let j=k;j<k+3;j++){
      const a=i[j]%n
      indices[j]=(lower&&split.has(a)?split.get(a):a)+(i[j]>=n?count:0)
    }
    if(k>=outer)continue
    for(let j=0;j<3;j++){
      const a=k+j,b=k+(j+1)%3
      if(!split.has(i[a])||!split.has(i[b]))continue
      const A=indices[a],B=indices[b]
      caps.push(B,A,count+A,B,count+A,count+B)
    }
  }
  const t=new Uint32Array(i.length+caps.length), end=i.length-seal
  t.set(indices.subarray(0,end))
  t.set(caps,end)
  t.set(indices.subarray(end),end+caps.length)

  // A monotone transverse coordinate keeps the two skins separate even
  // at the tightest bend. Both feet stay on the glass and no point can
  // cross the dock plane. Leave the upper cuff and the dome untouched.
  const moving=[]
  for(let a=0;a<count;a++){
    const y=Math.abs(pos[3*a+1])
    if(pos[3*a]!==face||pos[3*a+2]>sill||y>=Math.fround(neck))continue
    const sign=a>=n||pos[3*a+1]<0?-1:1
    const u=2*y/neck-1
    const bend=.5*neck*(Math.hypot(1,.15)-Math.hypot(u,.15))/(Math.hypot(1,.15)-.15)
    for(const p of [3*a,3*(a+count)])moving.push({p,x:pos[p],y,sign,bend})
  }
  const shape={...closed,v:pos,uv:duplicate(uv,2),i:t,t}
  function set(g) {
    const theta=Math.acos(folded/neck)*limit(g)
    const shift=2*Math.sin(theta/2)**2,s=Math.sin(theta)
    for(const {p,x,y,sign,bend} of moving){
      pos[p]=x-bend*s
      pos[p+1]=sign*(y+(neck-y)*shift)
    }
    return shape
  }
  return {shape,set,moving:new Set(moving.map(({p})=>p/3))}
}

// Only the lip and the ring of faces sharing its vertices need new
// normals. Include each affected vertex's full fan at the fixed jamb.
function lipNormals(geo,moving) {
  const {position,normal}=geo.attributes,indices=geo.index.array
  const affected=new Set()
  const eachFace=(set,fn)=>{
    for(let k=0;k<indices.length;k+=3){
      const a=indices[k],b=indices[k+1],c=indices[k+2]
      if(set.has(a)||set.has(b)||set.has(c))fn(a,b,c)
    }
  }
  eachFace(moving,(a,b,c)=>affected.add(a).add(b).add(c))
  const ids=[...affected],local=new Map(ids.map((a,i)=>[a,i]))
  function id(a){
    if(!local.has(a))local.set(a,ids.push(a)-1)
    return local.get(a)
  }
  const patch=new geo.constructor(),tri=[]
  eachFace(affected,(a,b,c)=>tri.push(id(a),id(b),id(c)))
  const p=new position.constructor(new Float32Array(ids.length*3),3)
  patch.setAttribute('position',p)
  patch.setIndex(tri)
  return ()=>{
    for(let i=0;i<ids.length;i++)p.copyAt(i,position,ids[i])
    patch.computeVertexNormals()
    for(let i=0;i<affected.size;i++)normal.copyAt(ids[i],patch.attributes.normal,i)
    normal.needsUpdate=true
  }
}

// The sampled collision mesh and the live Three.js mesh use the same
// pose function. Allocate the second topology once, on first opening.
export function opening(J,shape,gate=0) {
  if(gate>0)return slit(J,shape).set(gate)
  function animate(outer,inner,rim) {
    const rest={...shape}, geos=[outer,inner,rim].map(m=>m.geometry)
    const closed=geos.map(g=>({...g.attributes,index:g.index}))
    const Attribute=closed[0].position.constructor
    let leaves,opened,normals,last=0
    return value=>{
      const g=limit(value)
      if(g===last)return
      if(!leaves){
        leaves=slit(J,rest)
        const {v,uv,i,outer:n,seal}=leaves.shape
        const position=new Attribute(v,3),tex=new Attribute(uv,2)
        const stops=[0,n,2*n,i.length-seal]
        opened=geos.map((_,j)=>({position,uv:tex,
          normal:new Attribute(new Float32Array(v.length),3),
          index:new Attribute(i.subarray(stops[j],stops[j+1]),1)}))
      }
      if(g>0){
        leaves.set(g)
        opened[0].position.needsUpdate=true
      }
      if((g>0)!==(last>0)){
        Object.assign(shape,g>0?leaves.shape:rest)
        geos.forEach((geo,j)=>{
          const {position,uv,normal,index}=(g>0?opened:closed)[j]
          geo.setAttribute('position',position)
          geo.setAttribute('uv',uv)
          geo.setAttribute('normal',normal)
          geo.setIndex(index)
        })
      }
      if(g>0){
        if(!normals)normals=geos.map(geo=>{
          geo.computeVertexNormals()
          return lipNormals(geo,leaves.moving)
        })
        else for(const update of normals)update()
      }
      last=g
    }
  }
  Object.defineProperty(shape,'animate',{value:animate})
  return shape
}
