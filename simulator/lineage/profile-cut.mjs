// Centre plane Y=0, in the same local frame as the seated shell inspector.
// Pale cuts are intersections of the actual outer and inner triangles.
// The darker elevation behind them locates the far cheek of the opening.
import {longitudinal} from './water-section.mjs'

const mm=t=>Math.round(t*1e6)/1e3
const point=([x,z])=>mm(x)+' '+mm(-z)
const polygon=ring=>'M'+ring.map(point).join('L')+'Z'

// Trace the projection of the exterior triangles onto the XZ plane. Adjacent
// front faces cancel their interior edges. This also respects the wheel slot.
function projection({v,i,outer}){
  const edges=new Set(),n=v.length/3
  const side=(a,b)=>{if(!edges.delete(b*n+a))edges.add(a*n+b)}
  for(let k=0;k<outer;k+=3){
    const a=i[k],b=i[k+1],c=i[k+2]
    const dx=j=>v[3*j]-v[3*a],dz=j=>v[3*j+2]-v[3*a+2]
    if(dx(b)*dz(c)<=dx(c)*dz(b))continue
    side(a,b);side(b,c);side(c,a)
  }
  const links=new Map()
  for(const key of edges){
    const a=Math.floor(key/n)
    if(!links.has(a))links.set(a,[])
    links.get(a).push(key%n)
  }
  const rings=[]
  for(const [start,out] of links){
    while(out.length){
      let cursor=start
      const ring=[]
      do{
        ring.push([v[3*cursor],v[3*cursor+2]])
        cursor=links.get(cursor).pop()
      }while(cursor!==start)
      rings.push(ring)
    }
  }
  return rings
}

export function profileGeometry(head,wall){
  // The lining buffer starts with the outer vertices in matching order,
  // then the inner vertices. Its indices include the bonds around the slot.
  const liner=wall.children.find(m=>m.userData.tailLining).geometry
  const shell=wall.geometry.index.array,inner=liner.index.array
  const i=new Uint32Array(shell.length+inner.length)
  i.set(shell);i.set(inner,shell.length)
  const tail={v:liner.attributes.position.array,i,outer:shell.length}
  return {
    tail:longitudinal(tail),head:longitudinal(head),keel:longitudinal(head.keel),
    tailView:projection(tail),headView:projection(head)
  }
}

export function profileCut(vp,head,wall){
  const draw=profileGeometry(head,wall)
  const bounds=[Infinity,Infinity,-Infinity,-Infinity]
  for(const ring of Object.values(draw).flat())for(const [x,z] of ring){
    bounds[0]=Math.min(bounds[0],mm(x))
    bounds[1]=Math.min(bounds[1],mm(-z))
    bounds[2]=Math.max(bounds[2],mm(x))
    bounds[3]=Math.max(bounds[3],mm(-z))
  }
  const [x,y,u,v]=bounds,pad=.075*(u-x)
  const viewport=[x-pad,y-pad*.58,u-x+2*pad,v-y+1.16*pad]
  const pane=document.createElement('div')
  pane.hidden=true
  Object.assign(pane.style,{position:'absolute',inset:'0',background:'#090909',zIndex:4})
  const paths=part=>part.map(polygon).join('')
  pane.innerHTML=`
    <svg role="img" aria-label="Longitudinal centre section. Bright faces show the cut through the tail, upper membrane and keel. The far wall and mating seam are in elevation."
      style="display:block;position:absolute;inset:0;width:100%;height:calc(100% - 54px)" viewBox="${viewport.join(' ')}">
      <defs>
        <linearGradient id="lnSectionTail" x2=".15" y2="1">
          <stop stop-color="#484848"/><stop offset=".6" stop-color="#272727"/><stop offset="1" stop-color="#181818"/>
        </linearGradient>
        <linearGradient id="lnSectionHead" x2="0" y2="1">
          <stop stop-color="#313131"/><stop offset=".58" stop-color="#151515"/><stop offset="1" stop-color="#1d1d1d"/>
        </linearGradient>
        <linearGradient id="lnSectionWall" x2="0" y2="1">
          <stop stop-color="#c1c1c1"/><stop offset="1" stop-color="#696969"/>
        </linearGradient>
      </defs>
      <path d="${paths(draw.tailView)}" fill="url(#lnSectionTail)"/>
      <path d="${paths(draw.headView)}" fill="url(#lnSectionHead)"/>
      <g fill="none" stroke-linejoin="round" stroke-width="1.2" stroke="#939393">
        <path d="${paths(draw.headView)}"/>
      </g>
      <g stroke="#e7e7e7" stroke-linejoin="round" stroke-width=".85" fill-rule="evenodd">
        <path d="${paths(draw.keel)}" fill="#6e6e6e" stroke="#d1d1d1"/>
        <path d="${paths(draw.tail)}" fill="url(#lnSectionWall)"/>
        <path d="${paths(draw.head)}" fill="#8d8d8d"/>
      </g>
    </svg>`
  vp.appendChild(pane)
  return {show(active){pane.hidden=!active}}
}
