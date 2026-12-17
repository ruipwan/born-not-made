// The original tail has a closed sill and a solid deck. A wheeled base
// cannot drive through either surface. Open the underside only as far as
// the rear face of the base plate. The shoulders pass between the flanks,
// the wheels stay on glass, and the rear edge serves as the register.
// Distances are metres in the local tail frame.
export const slot = Object.freeze({stop:-.195, half:.0916, height:.120, keel:-.012, run:.008})

const ramp = x=>Math.min(1,Math.max(0,x))
// Only the part of the docking cord opposite the new opening has no
// matching tail-side cord. Turn this short run round the outside of
// the 2.5 mm chamber lip so the extended nozzle can reach its first bead.
export function dockCentre(x,y,z){
  return x+.002-(z<slot.height ? .004*ramp((.09-Math.abs(y))/.02) : 0)
}

// Redistribute the original low part of the keel to the surviving skin.
// The empty tail rests on an aft land and both sides of its new opening.
function land([x,y,z]) {
  if(z>=0)return [x,y,z]
  const aft = ramp((-x-.195)/.005)*ramp((x+.255)/.025)
  const side = ramp((x+.130)/.026)*ramp((-.037-x)/.016)*ramp((.112-Math.abs(y))/.014)
  const dz = Math.max(aft*.00072,side*.0072)*ramp(-z/.0048)
  return [x,y,Math.max(slot.keel,z-dz)]
}

// Partition all faces that cross the same plane, including the adjacent
// face just outside the cut. Cache the edge intersections so the contact
// mesh and the smooth display mesh never acquire a crack or T junction.
function cutSlot({v,t},links=null) {
  const p=[]
  for(let j=0;j<v.length;j+=3)p.push([v[j],v[j+1],v[j+2]])
  const planes=[[0,slot.stop,1],[1,-slot.half,1],[1,slot.half,-1]]
  const cache=planes.map(()=>new Map())
  const vertices=[],faces=[],ids=new Map()
  function emit(id){
    if(links)return id
    if(!ids.has(id)){
      ids.set(id,vertices.length/3)
      vertices.push(...land(p[id]))
    }
    return ids.get(id)
  }
  function split(poly,d,inside){
    if(d===planes.length){
      if(inside&&poly.some(i=>p[i][2]>slot.height)&&poly.some(i=>p[i][2]<slot.height))
        throw new Error('Unexpected tail thickness at the drive slot')
      if(!inside||p[poly[0]][2]>slot.height) for(let j=2;j<poly.length;j++)
        faces.push(emit(poly[0]),emit(poly[j-1]),emit(poly[j]))
      return
    }
    const [k,level,sign]=planes[d]
    let pos=false,neg=false
    for(const i of poly){
      const h=sign*(p[i][k]-level)
      pos ||= h>0; neg ||= h<0
    }
    if(!pos||!neg)return split(poly,d+1,inside&&!neg)
    const positive=[],negative=[]
    let a=poly.at(-1)
    for(const b of poly){
      const u=sign*(p[a][k]-level),w=sign*(p[b][k]-level)
      if(u*w<0){
        const key=Math.min(a,b)*1000000+Math.max(a,b)
        let m=cache[d].get(key)
        if(m===undefined){
          const q=p[a].map((x,j)=>x+(p[b][j]-x)*u/(u-w))
          q[k]=level
          m=p.length
          p.push(q)
          if(links)links.push([a,b,u/(u-w)])
          cache[d].set(key,m)
        }
        positive.push(m);negative.push(m)
      }
      if(w>=0)positive.push(b)
      if(w<=0)negative.push(b)
      a=b
    }
    split(positive,d+1,inside)
    split(negative,d+1,false)
  }
  for(let j=0;j<t.length;j+=3)split([t[j],t[j+1],t[j+2]],0,true)
  return {v:links?p:vertices,t:faces}
}

export function driveSlot(mesh) {
  const {v:vertices,t:faces}=cutSlot(mesh)
  // Turn up two short sections of the existing 1.5 mm deck edge. The
  // rear corners of the 5 mm high chassis top lift these lands on the
  // last 8 mm of travel. This limits the peak ideal horizontal/vertical
  // force ratio to 1.875 × 3/8, with 1 mm left before the sealed shroud.
  const boundary=faces.length
  for(let j=0;j<boundary;j++){
    let a=faces[j], b=faces[j%3===2?j-2:j+1]
    if(vertices[3*a]!==slot.stop||vertices[3*b]!==slot.stop
      ||vertices[3*a+2]!==.0015||vertices[3*b+2]!==.0015)continue
    const ya=vertices[3*a+1],yb=vertices[3*b+1]
    if(![-.056,.056].some(y=>ya<y&&y<yb))continue
    for(let i=0;i<=52;i++){
      const u=i/52, x=slot.stop+slot.run*u, z=.005+.003*u**3*(10+u*(-15+6*u))
      const n=vertices.length/3
      vertices.push(x,ya,z,x,yb,z)
      faces.push(b,a,n,b,n,n+1)
      a=n; b=n+1
    }
  }
  return {v:vertices,t:faces}
}

// Integrate the slotted surface once. Its open underside admits water,
// so closing the boundary and integrating the hull volume is invalid.
// For a partly submerged triangle either the wet corner or the dry corner
// is a similar subtriangle. Accumulate area and its longitudinal moment.
const draftCache=new WeakMap()
export function slotBands(hull){
  if(draftCache.has(hull))return draftCache.get(hull)
  const {v,t}=driveSlot(hull)
  const levels=[slot.keel,-.01,0,.01,.02,.03,.04,.05,.06,.07,.08,.0805,.0835,.09,.10,.105,.12,.18,.27,.34]
  const areas=new Float64Array(levels.length), moments=new Float64Array(levels.length)
  for(let j=0;j<t.length;j+=3){
    let a=3*t[j],b=3*t[j+1],c=3*t[j+2]
    if(v[a+2]>v[b+2])[a,b]=[b,a]
    if(v[b+2]>v[c+2])[b,c]=[c,b]
    if(v[a+2]>v[b+2])[a,b]=[b,a]
    const x=v[b]-v[a], y=v[b+1]-v[a+1], z=v[b+2]-v[a+2]
    const u=v[c]-v[a], w=v[c+1]-v[a+1], h=v[c+2]-v[a+2]
    const area=.5*Math.hypot(y*h-z*w,z*u-x*h,x*w-y*u)
    const centre=(v[a]+v[b]+v[c])/3
    for(let k=1;k<levels.length;k++){
      const d=levels[k]-v[a+2]
      if(d<=0)continue
      let wet=area,m=area*centre
      if(d<z){
        const s=d/z,r=d/h
        wet=area*s*r
        m=wet*(v[a]+(s*x+r*u)/3)
      }else if(d<h){
        const s=(h-d)/(h-z),r=(h-d)/h,dry=area*s*r
        wet-=dry
        m-=dry*(v[c]+(s*(x-u)-r*u)/3)
      }
      areas[k]+=wet;moments[k]+=m
    }
  }
  const lower=areas[levels.indexOf(.0835)],total=areas.at(-1)
  const bands=levels.slice(1).map((z,i)=>{
    const dA=areas[i+1]-areas[i]
    return {z0:levels[i],z,x:(moments[i+1]-moments[i])/dA,share:dA/total,
      low:z<=.0835?dA/lower:0,high:z>.0835?dA/(total-lower):0}
  })
  draftCache.set(hull,bands)
  return bands
}

// Cut the folded tail in material coordinates. The clipped triangles
// keep the same barycentric weights through printing and unfolding.
// This leaves an actual open hem on all passes, including depth and
// shadows. No world-space mask or late change of topology is needed.
export function slotOnFold(T,K,[px,py,h]){
  const c=Math.cos(h),s=Math.sin(h),n=K.nv+1
  const grid=[]
  for(let i=0;i<K.na;i++)for(let j=0;j<n;j++){
    const k=3*(i*K.nv+j%K.nv),u=K.goal[k]-px,v=K.goal[k+1]-py
    const p=[c*u+s*v,c*v-s*u,K.goal[k+2]]
    if(j<K.nv)K.goal[k+2]=land(p)[2]
    grid.push(p[0],p[1],K.goal[k+2])
  }
  const updates=[]
  function cut(mesh,rest){
    const g=mesh.geometry,links=[],size=g.attributes.position.count
    const {v,t}=cutSlot({v:rest,t:g.index.array},links)
    function fill(attr) {
      const array=attr.array,d=attr.itemSize
      let q=size*d
      for(const [a,b,f] of links)for(let j=0;j<d;j++)
        array[q++]=array[d*a+j]+f*(array[d*b+j]-array[d*a+j])
    }
    for(const name of ['position','uv']){
      const attr=g.attributes[name]
      if(!attr)continue
      const data=new Float32Array((size+links.length)*attr.itemSize)
      data.set(attr.array)
      g.setAttribute(name,new T.BufferAttribute(data,attr.itemSize))
      if(name==='uv')fill(g.attributes.uv)
    }
    g.deleteAttribute('normal')
    g.setIndex(t)
    updates.push(()=>{
      fill(g.attributes.position)
      g.attributes.position.needsUpdate=true
      g.computeVertexNormals()
      g.computeBoundingSphere()
    })
    return {v,t}
  }
  const outer=cut(K.outer,grid)
  cut(K.inner,grid)
  for(const cap of K.caps){
    const coords=[],row=cap.userData.row
    for(let j=0;j<n;j++){
      const p=grid.slice(3*(row*n+j),3*(row*n+j+1))
      coords.push(...p,...p)
    }
    cut(cap,coords)
  }

  // Join the two skins along the three exposed edges of the new slot.
  const ids=new Map(),indices=[]
  function id(k){
    if(!ids.has(k))ids.set(k,2*ids.size)
    return ids.get(k)
  }
  const {t,v}=outer
  for(let i=0;i<t.length;i++){
    const a=t[i],b=t[i%3===2?i-2:i+1],A=v[a],B=v[b]
    if(A[2]>slot.height||B[2]>slot.height)continue
    const back=A[0]===slot.stop&&B[0]===slot.stop&&Math.max(Math.abs(A[1]),Math.abs(B[1]))<=slot.half
    const edge=Math.abs(A[1])===slot.half&&A[1]===B[1]&&Math.min(A[0],B[0])>=slot.stop
    if(!back&&!edge)continue
    const l=id(a),r=id(b)
    indices.push(r,l,l+1,r,l+1,r+1)
  }
  const hem=new T.BufferGeometry()
  const coords=new Float32Array(ids.size*6)
  hem.setAttribute('position',new T.BufferAttribute(coords,3))
  hem.setIndex(indices)
  const seam=new T.Mesh(hem,K.M.capM)
  seam.name='Wheel opening'
  seam.frustumCulled=false
  seam.renderOrder=9.6
  K.grp.add(seam)
  K.updateSlot=()=>{
    for(const update of updates)update()
    const a=K.outer.geometry.attributes.position.array,b=K.inner.geometry.attributes.position.array
    for(const [i,j] of ids){
      coords.set(a.subarray(3*i,3*i+3),3*j)
      coords.set(b.subarray(3*i,3*i+3),3*j+3)
    }
    hem.attributes.position.needsUpdate=true
    hem.computeVertexNormals()
    hem.computeBoundingSphere()
  }
}
