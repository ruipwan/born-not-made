// Offset section through the flank return, with a separate true axial view.
import {sectionDepth,sideCut} from './side-landing.mjs?v=join1'
import {sectionRings} from './shell-layers.mjs?v=port5'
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

export function flankSection({v,i},offset){
  const a=new Float64Array(v.length)
  for(let k=0;k<v.length;k+=3){
    a[k]=v[k];a[k+1]=v[k+2]
    a[k+2]=v[k+1]-offset(v[k],v[k+2])
  }
  return sectionRings({v:a,i},0)
}

export function profileGeometry(head,wall,centre=false){
  // The lining buffer starts with the outer vertices in matching order,
  // then the inner vertices. Its indices include the bonds around the slot.
  const liner=wall.children.find(m=>m.userData.tailLining).geometry
  const shell=wall.geometry.index.array,inner=liner.index.array
  const i=new Uint32Array(shell.length+inner.length)
  i.set(shell);i.set(inner,shell.length)
  const tail={v:liner.attributes.position.array,i,outer:shell.length}
  return {
    tail:centre?longitudinal(tail):flankSection(tail,sectionDepth),
    behind:centre?flankSection(tail,sectionDepth):[],
    lands:flankSection(head.lands,()=>sideCut),head:longitudinal(head),keel:longitudinal(head.keel),
    tailView:projection(tail),headView:projection(head)
  }
}

export function profileCut(vp,head,wall,centre=false){
  const draw=profileGeometry(head,wall,centre)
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
    <svg role="img" aria-label="${centre?'Centre plane through the open wheel track. The grey line behind it shows the supporting flank.':'Offset section through the side support at 130 mm from centre. The roof and keel are shown at centre.'}"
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
      ${centre?'<path d="'+paths(draw.behind)+'" fill="#777" stroke="#969696" stroke-width=".55"/>':''}
      <path d="${paths(draw.lands)}" fill="${centre?'#777':'#929292'}" stroke="${centre?'#969696':'#eee'}" stroke-width=".85" />
      <g stroke="#e7e7e7" stroke-linejoin="round" stroke-width=".85" fill-rule="evenodd">
        <path d="${paths(draw.keel)}" fill="#6e6e6e" stroke="#d1d1d1"/>
        <path d="${paths(draw.tail)}" fill="url(#lnSectionWall)"/>
        <path d="${paths(draw.head)}" fill="#8d8d8d"/>
      </g>
    </svg>`
  if(centre)pane.innerHTML=pane.innerHTML.replaceAll('lnSection','lnCentre')
  vp.appendChild(pane)
  return {show(active){pane.hidden=!active}}
}
