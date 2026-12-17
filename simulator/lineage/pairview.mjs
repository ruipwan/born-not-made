import {sharedShellShape} from './twins-shell.mjs?v=shared7'
import {kitSolids} from './mate.mjs?v=pair2'
import {parentSolids,childSolids} from './paired.mjs?v=pair2'
import {armShapes} from './arm-shapes.mjs?v=pair2'
import {shellShapes} from './shell-shapes.mjs?v=shared7'
import {foldCamera} from './foldview.mjs?v=pair2'

const {min,max,PI}=Math
const shift=(a,b)=>a.map((x,i)=>x+b[i])
const view=(t,d)=>({p:shift(t,d),t})
function pan(a,b,t) {
  t=min(1,max(0,t));t=t*t*(3-2*t)
  const lerp=(aa,bb)=>aa.map((v,i)=>v+(bb[i]-v)*t)
  return {p:lerp(a.p,b.p),t:lerp(a.t,b.t)}
}
export function pairCamera(S){
  const {k,copy:c,st:{f}}=S
  if(S.drop){
    const key=S.drop.key,link=key==='link',yoke=key==='yoke'
    const [x,y]=c.physics[key].p
    return view([x-(link?.028:0),y+(link?.09:0),.079],
      link?[.51,-.143,.216]:yoke?[-.415,-.204,.196]:[.138,-.342,.194])
  }
  const together=view([.40,.44,.134],[1.48,-1.56,1.08])
  if(k==='approach')return together
  if(k==='printLinkage') {
    // First follow the short yoke pass. Then see the longer arm print
    // from the lip of the other opening.
    const yoke=view([.622,.880,.077],[-.30,-.36,.405])
    const arm=view([.173,0,.071],[.361,-.154,.361])
    if(f<.23)return pan(together,view([.4,.44,.114],[.75,-.91,.94]),f/.23)
    if(f<.34)return pan(view([.4,.44,.114],[.75,-.91,.94]),yoke,(f-.23)/.048)
    if(f<.52)return pan(yoke,arm,(f-.34)/.18)
    return pan(arm,view([.181,0,.081],[.386,.115,.32]),(f-.52)/.48)
  }
  if(k==='setLinkage')return pan(view([.181,0,.081],[.386,.115,.32]),together,f)
  if(k==='liftYoke'||k==='seatYoke') {
    const t=shift(c.mate.yoke,[.012,0,.028])
    if(k==='liftYoke')return pan(view(t,[-.369,-.181,.418]),view(t,[-.410,-.512,.363]),(f-.28)/.26)
    return pan(view(t,[-.410,-.512,.363]),view(t,[.297,-.405,.392]),f/.61)
  }
  if(k==='insertRight') {
    const near=view([.377,.42,.175],[.484,-.185,.473])
    const wide=view([.384,.417,.129],[.305,-.948,.77])
    return pan(wide,near,min((f-.36)/.30,(1-f)/.14))
  }
  return foldCamera(S)
}

// Wire inspection uses the very same OBB centres and shell triangle indices
// as the offline solver. No outline is drawn unless explicitly requested.
export function collisionView(T,parent,J,program,activeHead,childHead) {
  const g=new T.Group();parent.add(g);g.visible=false
  const cube=new T.EdgesGeometry(new T.BoxGeometry(2,2,2)),pool=[]
  const lines=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.61,
    depthTest:false,depthWrite:false})
  const shellMat=new T.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,
    opacity:.019,side:T.DoubleSide,depthWrite:false})
  let loading,moving
  const shellNodes=[]
  const stock=program.shared&&program.stride ?
    childSolids(J,program.plan(program.stages[0],0)).map(s=>({...s,p:[s.p[0]+program.stride,...s.p.slice(1)]})):[]
  async function load(){
    const sets=await shellShapes(J)
    if(program.shared)sets.head=activeHead??sharedShellShape(J)
    for(const key of ['head','tail']){
      const {v,i}=sets[key]
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(v,3))
      geometry.setIndex(new T.BufferAttribute(i,1))
      for(let n=0;n<(program.shared?(key==='head'?1:3):2);n++) {
        const m=new T.Mesh(geometry,shellMat)
        m.renderOrder=14;g.add(m);shellNodes.push(m)
      }
    }
    if(childHead){
      // Reuse the deformed buffer and the current extrusion plane.
      const src=childHead.body.children[0]
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',src.geometry.attributes.position)
      geo.setIndex(new T.BufferAttribute(childHead.shape.i,1))
      moving=new T.Mesh(geo,shellMat.clone())
      moving.material.clippingPlanes=src.material.clippingPlanes
      moving.frustumCulled=false;moving.renderOrder=14
      g.add(moving)
    }
  }
  function update(S,b){
    if(!g.visible)return
    if(moving){
      moving.visible=childHead.group.visible
      moving.position.copy(childHead.group.position)
    }
    const c=S.copy
    const a=c??{red:[S.tdx||0,S.tdy||0,0],head:[S.hdx||0,S.hdy||0,0],
      q:[S.q0,S.q1,S.q2],wrist:S.wrist,grip:S.grip,ext:S.ext,crank:S.crank}
    const poses=program.shared?[[0,0,0],a.red,b.red,c?.pass?.tail]:[a.head,b.head,a.red,b.red]
    shellNodes.forEach((m,i)=>{
      const p=poses[i]
      m.visible=!!p
      if(!p)return
      if(i===0&&activeHead){
        // Follow the same moving lip as the shaded shell, also on rewind.
        const geo=m.geometry
        if(geo.index.array!==activeHead.i){
          geo.setAttribute('position',new T.BufferAttribute(activeHead.v,3))
          geo.setIndex(new T.BufferAttribute(activeHead.i,1))
        }
        if(c.pass?.gate)geo.attributes.position.needsUpdate=true
      }
      m.position.set(p[0],p[1],program.shared?(i===3?c.pass.tailDz:0):i===0?(a.headDz??S.late?.headDz??0):i===1?b.headDz||0:0);m.rotation.z=p[2]
    })
    const list=[...parentSolids(J,a),...parentSolids(J,b),...stock]
    if(S.tiles)list.push(...kitSolids(J,S.tiles.map(p=>shift(p,[0,0,a.headDz||0]))).flat())
    if(c?.link)list.push(...childSolids(J,c))
    else {
      const child=c??program.waiting
      if(child?.nroot)list.push(...armShapes(J,child.nroot,child.cq,child.cw))
    }
    let j=0
    for(const s of list) {
      if(!pool[j]){
        const line=new T.LineSegments(cube,lines)
        g.add(line);line.renderOrder=16;pool.push(line)
      }
      const line=pool[j++];line.visible=true
      line.position.fromArray(s.p);line.quaternion.fromArray(s.r);line.scale.fromArray(s.half)
    }
    for(;j<pool.length;j++)pool[j].visible=false
  }
  return {update,set(on){g.visible=on;if(on&&!loading)loading=load()}}
}

// Contact darkening on the floor for the light passing through the skins.
// Only a near-floor proxy can cast this very short-range shadow. There is
// no plate below the object, and the drawing has no role in the dynamics.
export function glassContact(T,group,J){
  const geometry=new T.PlaneGeometry(1,1)
  const plane=new T.Group()
  group.add(plane)
  const nodes=[]
  const make=()=>{
    const material=new T.ShaderMaterial({
      uniforms:{opacity:{value:0}},
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float opacity;varying vec2 v;void main(){gl_FragColor=vec4(0.,0.,0.,opacity*exp(-3.*dot(v,v)));}'
    })
    const m=new T.Mesh(geometry,material)
    plane.add(m);m.renderOrder=1;nodes.push(m)
    return m
  }
  return S=>{
    const c=S.copy
    plane.visible=!!c?.physics
    if(!plane.visible)return
    let count=0
    for(const {id,p,r,half} of childSolids(J,c)){
      if(!/foot|wheel|\.tip|\.lip|^link\.|^yoke\.|\.shroud/.test(id))continue
      const [x,y,z,w]=r
      const h=Math.max(0,p[2]-J.tank.zf-Math.abs(2*(x*z-y*w))*half[0]
        -Math.abs(2*(y*z+x*w))*half[1]-Math.abs(1-2*(x*x+y*y))*half[2])
      if(h>.044)continue
      const m=nodes[count++]||make()
      m.visible=true
      m.position.set(p[0],p[1],J.tank.zf+.00009)
      m.rotation.z=Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))
      m.scale.set(.016+4.2*half[0]+h,.016+4.2*half[1]+h,1)
      m.material.uniforms.opacity.value=.76*Math.exp(-h/.012)
    }
    while(count<nodes.length)nodes[count++].visible=false
  }
}
