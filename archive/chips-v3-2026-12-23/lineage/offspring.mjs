// The reference Double Wall file stores an actual folded quilt and
// its release keys. Sample that surface in material coordinates. The
// deployed object always ends with both cut edges of the shared head.
import {liftLead} from './lead-lip.mjs?v=shared5'
const {min,max,floor}=Math
const mix=(a,b,t)=>a+(b-a)*t
function phase(x){
  const f=min(1,max(0,x))
  return f*f*(3-2*f)
}
function unpack(K){
  if(K.keysI)return K.keysI
  const raw=globalThis.process.getBuiltinModule('node:zlib').gunzipSync(Buffer.from(K.data,'base64'))
  const d=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2).slice(),m=K.na*K.nv*3
  for(let i=m;i<d.length;i++)d[i]+=d[i-m]
  return K.keysI=d
}
export function birthSkin(J,shape){
  const {na,nv,scale}=J.nbk,src=unpack(J.nbk)
  const n=shape.v.length/6,rest=shape.v.slice(),stride=na*nv*3
  const ids=new Uint16Array(n*4),weights=new Float32Array(n*4)
  for(let k=0;k<n;k++){
    const a=shape.pattern[2*k]*(na-1),b=shape.pattern[2*k+1]*nv
    const i=min(na-2,floor(a)),j=floor(b)%nv,u=a-i,v=b-floor(b)
    const p=3*(i*nv+j),q=3*(i*nv+(j+1)%nv)
    ids.set([p,q,p+3*nv,q+3*nv],4*k)
    weights.set([(1-u)*(1-v),(1-u)*v,u*(1-v),u*v],4*k)
  }
  const key=new Float32Array(stride)
  // Use the folded pack's centre and the lowest point of the moving
  // keel. Once the cup releases, the glass remains the lower bound.
  function update(V,h){
    if(h.open>=1)return liftLead(V,rest,h.lift)
    const frame=h.open*264,i=floor(frame),f=frame-i,l=i*stride
    let xmin=Infinity,xmax=-Infinity,zmin=Infinity
    for(let p=0;p<stride;p++){
      const x=key[p]=mix(src[l+p],src[l+stride+p],f)*scale
      if(p%3===0){xmin=min(xmin,x);xmax=max(xmax,x)}
      if(p%3===2)zmin=min(zmin,x)
    }
    const blend=phase((h.open-.22)/.78)
    const offset=[.24-(xmin+xmax)/2,0,.0037+h.z-zmin]
    // Each material point has only one trajectory, including on seek.
    // Coalesce the two compressed surfaces to a thin uninflated seam.
    let low=Infinity,high=-Infinity
    for(let k=0;k<n;k++){
      const a=k*4,j=k*3,w=j+3*n
      for(let c=0;c<3;c++){
        const v=key[ids[a]+c]*weights[a]+key[ids[a+1]+c]*weights[a+1]+
          key[ids[a+2]+c]*weights[a+2]+key[ids[a+3]+c]*weights[a+3]+offset[c]
        V[j+c]=mix(v,rest[j+c],blend)
        V[w+c]=mix(v,rest[w+c],blend)
      }
      low=min(low,V[j+2],V[w+2]);high=max(high,V[j+2],V[w+2])
    }
    // The lowest point can migrate between vertices as a fold opens.
    const t=h.loft??0
    const bottom=mix(.0037+h.z,.004,t),scaleZ=mix(1,.0825/(high-low),t)
    for(let j=2;j<V.length;j+=3)V[j]=bottom+(V[j]-low)*scaleZ
    return V
  }
  return {update,rest}
}

// Keep the newborn's buffers independent of the parent's animated gate.
// Only the head being born needs moving vertices; stationary heads share
// the original geometry and material.
export function buildOffspring(T,parent,J,reference,section){
  const {shape}=reference,skin=birthSkin(J,shape)
  const group=new T.Group(),body=reference.body.clone(),gel=reference.gel.clone()
  const V=shape.v.slice(),position=new T.BufferAttribute(V,3)
  const clip=new T.Plane(new T.Vector3(0,0,-1),1)
  for(const o of body.children){
    o.geometry=o.geometry.clone()
    o.geometry.setAttribute('position',position)
    o.material=o.material.clone()
    o.material.clippingPlanes=[section,clip]
    o.frustumCulled=false
  }
  group.visible=false
  group.add(body,gel)
  parent.add(group)
  const [outer,inner,hem]=body.children
  let prev=''
  function pose(h){
    group.visible=!!h&&h.print>0
    if(!group.visible)return
    group.position.x=h.dx
    clip.constant=h.clip
    gel.visible=h.fill>0
    gel.position.z=(J.tank.zf-shape.level)*(1-h.fill)
    const stamp=[h.open,h.z,h.lift,h.loft].join(',')
    if(stamp!==prev){
      skin.update(V,h)
      position.needsUpdate=true
      for(const o of body.children)o.geometry.computeVertexNormals()
      prev=stamp
    }
  }
  function fade(){
    if(!group.visible)return
    if(outer.material.map!==reference.outer.material.map){
      outer.material.map=reference.outer.material.map
      outer.material.needsUpdate=true
    }
    const f=Number(prev.split(',')[0])
    outer.material.opacity=mix(.35,reference.outer.material.opacity,f)
    const side=f<.95?T.DoubleSide:T.FrontSide
    if(outer.material.side!==side){
      outer.material.side=side
      outer.material.needsUpdate=true
    }
    inner.visible=hem.visible=f>.22
    inner.material.opacity=reference.inner.material.opacity*phase((f-.22)/.78)
  }
  return {pose,fade,group,body,gel,shape:{v:V,i:shape.i,t:shape.i}}
}
