// The cutaway shares its meshes and parked arm pose with Lineage.
// No second copy of the arm or shell is stored in this directory.
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs?v=shared8'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs?v=round12'
import {stores} from '../simulator/lineage/fixtures.mjs?v=pair2'
import {armFrames} from '../simulator/lineage/slices.mjs?v=fold1'
import {solveTip} from '../simulator/lineage/reach.mjs?v=fold1'
import {gateSection} from './study.mjs'

function bytes(s){
  return Uint8Array.from(atob(s),c=>c.charCodeAt(0))
}
async function data(name){
  const res=await fetch('../simulator/doublewall/'+name+'.json')
  if(!res.ok)throw Error('Missing Lineage data')
  return res.json()
}
export async function anatomy(canvas,onSection) {
  const [source,arms]=await Promise.all([data('quilt'),data('arm')])
  const q=source.quilt
  await Promise.all(['outer','inner'].map(async key=>{
    const d=new Blob([bytes(q[key])]).stream().pipeThrough(new DecompressionStream('gzip'))
    const a=new Int16Array(await new Response(d).arrayBuffer())
    q[key+'F']=Float32Array.from(a,x=>x*q.scale)
  }))
  const J=sharedPorts(source), head=sharedShellShape(J), folded=sharedShellShape(J,1)
  const sample=gateSection(J,head,folded)
  onSection(sample)
  const T=window.THREE,V=(...v)=>new T.Vector3(...v)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  renderer.setClearColor(0)
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.05,8)
  cam.up.set(0,0,1)
  const group=()=>new T.Group()
  const root=group(),shells=group(),organs=group(),processor=group(),gate=group()
  scene.add(root)
  root.add(shells,organs,processor,gate)
  function glass(opacity,rim){
    return new T.ShaderMaterial({
      uniforms:{alpha:{value:opacity},rim:{value:rim}},
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec3 n; varying vec3 l;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          l=position; n=normalMatrix*normal;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`varying vec3 n; varying vec3 l;
        uniform float alpha;uniform float rim;
        void main(){
          vec3 N=normalize(n);
          float a=abs(N.z);
          float fres=pow(1.-a,2.3);
          float stripe=pow(abs(dot(N, normalize(vec3(.14,.93,.34)))),14.);
          float light=.35+.55*max(0.,dot(N,normalize(vec3(-.45,.75,.65))));
          float glint=pow(abs(dot(N,normalize(vec3(-.42,.77,.48)))),50.);
          float line=1.-smoothstep(0.,.0014,abs(l.z-.0805));
          float tone=light+.52*stripe+.35*fres+.38*glint+line*.2;
          float w=alpha*(.5+.45*light)+rim*fres+.14*stripe+.13*glint+.07*line;
          if(!gl_FrontFacing)w*=.34;
          gl_FragColor=vec4(vec3(tone),w);
        }`})
  }
  const solid=(v,metal=.22)=>new T.MeshStandardMaterial({color:new T.Color(v,v,v),metalness:metal,roughness:.48,side:T.DoubleSide})
  const chalk=solid(.53),metal=solid(.27,.58),black=solid(.032),ink=solid(.009),brass=solid(.84)
  const add=(parent,g,m,p=[0,0,0],order=0)=>{
    const o=new T.Mesh(g,m);o.position.set(...p);o.renderOrder=order;parent.add(o);return o
  }
  function tri(v,t) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setIndex(new T.Uint32BufferAttribute(t,1));g.computeVertexNormals()
    return g
  }
  const box=(p,o,d,m)=>add(p,new T.BoxGeometry(...d),m,o)
  const cyl=(p,o,r,h,m,axis='z')=>{
    const g=new T.CylinderGeometry(r,r,h,36)
    if(axis==='z')g.rotateX(Math.PI/2)
    if(axis==='x')g.rotateZ(Math.PI/2)
    return add(p,g,m,o)
  }
  const line=(p,pts,c,opacity=1)=>{
    const l=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(x=>V(...x))),new T.LineBasicMaterial({color:c,opacity,transparent:true,depthWrite:false}))
    l.renderOrder=6;p.add(l);return l
  }
  add(shells,tri(head.v,head.i.slice(0,head.outer)),glass(.22,.58),[0,0,0],2)
  const tail=J.hull.tail,tailmesh=tri(tail.v,tail.t),pearl=glass(.36,.75)
  const armGroup=group(),kit=group()
  const tip=[.123,0,.130]
  const poses=armFrames(T,J,new T.Matrix4().makeTranslation(...J.base),solveTip(tip,0,0,0).q)
  for(const [key,part] of Object.entries(arms.parts)){
    const g=tri(new Float32Array(bytes(part.p).buffer),new Uint32Array(bytes(part.i).buffer))
    const piece=add(armGroup,g,(['B_Rot','Join','EE'].includes(key)?metal:chalk))
    piece.applyMatrix4(poses[key])
  }
  cyl(armGroup,[.123,0,.176],.012,.030,metal)
  cyl(armGroup,[.123,0,.146],.005,.033,chalk)
  cyl(armGroup,[.095,0,.149],.0075,.035,metal)
  box(armGroup,[.110,0,.168],[.045,.023,.014],chalk)
  const board=stores(J).find(o=>o.name.includes('Raspberry'))
  // A schematic component layout inside the Pi envelope in fixtures.mjs.
  const card=group()
  card.position.set(...board.c)
  const [w,d]=board.size
  box(card,[0,0,-.0077],[w,d,.0016],black)
  box(card,[-.002,-.005,-.0055],[.016,.016,.0028],brass)
  box(card,[.011,.009,-.0058],[.009,.012,.0022],metal)
  box(card,[.004,.019,-.006],[.009,.007,.0018],chalk)
  for(let j=0;j<3;j++)box(card,[(j-1)*.018,.034,.0004],[.015,.017,.0146],metal)
  for(const side of [-1,1]){
    for(let j=0;j<2;j++){
      const y=-.039+.049*j,x=side*(w/2-.0035)
      cyl(card,[x,y,-.0068],.0026,.0007,brass)
      cyl(card,[x,y,-.0062],.00145,.0006,ink)
    }
  }
  for(let j=0;j<20;j++)for(let a=0;a<2;a++)cyl(card,[-.021+.00254*a,-.037+j*.00254,-.003],.00043,.008,brass)
  for(let j=0;j<12;j++){
    const y=-.033+j*.0028
    box(card,[.021,y,-.006],[.004,.00145,.0016],j%3?chalk:metal)
    line(card,[[.019,y,-.00686],[.013,y,-.00686],[.007,y*.42,-.00686]],0xaaaaaa,.64)
  }
  for(const p of stores(J)){
    if(p.name.includes('Raspberry'))continue
    if(p.kind==='cyl')cyl(kit,p.c,p.size[0],p.size[1],metal,p.axis)
    else box(kit,p.c,p.size,p.name.startsWith('Battery')?black:metal)
  }
  for(const b of [false,true]){
    const tr=group()
    tr.rotation.z=b?Math.PI:0;tr.position.x=b?.48:0
    tr.add(armGroup.clone(),kit.clone())
    organs.add(tr)
    const t=add(shells,tailmesh,pearl,[b?.48:0,0,0],3)
    t.rotation.z=tr.rotation.z
    const pcb=card.clone()
    if(b){pcb.position.x=.48-pcb.position.x;pcb.rotation.z=Math.PI}
    processor.add(pcb)
  }
  // Show only the low moving leaves, without a second tail obscuring them.
  const half=sharedShellShape(J,.64), ids=[]
  for(let i=0;i<half.outer;i+=3){
    const tri=half.i.slice(i,i+3)
    if(tri.every(j=>half.v[3*j]>.37 && Math.abs(half.v[3*j+1])<.11141 &&
      half.v[3*j+2]<=.10631)) ids.push(...tri)
  }
  const gateMaterial=glass(.64,.78)
  add(gate,tri(half.v,ids),gateMaterial,[0,0,0],4)
  const lead=group();gate.add(lead)
  // Fold apex at the sampled height. The traces are a proposed patch.
  for(const side of [1,-1]){
    const points=[]
    const row=sample(.64)
    for(let i=6;i<=10;i++)for(const z of (i%2?[.074,.036]:[.036,.074]))
      points.push([.448-row[i][1]*.001,side*row[i][0]*.001,z])
    const wire=new T.CurvePath()
    for(let i=1;i<points.length;i++)wire.add(new T.LineCurve3(V(...points[i-1]),V(...points[i])))
    add(lead,new T.TubeGeometry(wire,140,.00115,6,false),brass)
    for(const z of [-.015,.088]){
      const outline=row.map(([y,x])=>[.448-x*.001,side*y*.001,z])
      line(lead,outline,0xaaaaaa,.68)
    }
  }
  // Section through a keyed carrier. The board rests on four posts.
  const tray=group();tray.position.copy(card.position);root.add(tray)
  const border=new T.Shape()
  ;[[-.034,-.049],[.026,-.049],[.034,-.041],[.034,.049],[-.034,.049]].forEach(([x,y],i)=>i?border.lineTo(x,y):border.moveTo(x,y))
  border.closePath()
  function extrude(z,depth,mat){
    const g=new T.ExtrudeGeometry(border,{depth,bevelEnabled:true,bevelSize:.0006,bevelThickness:.0004,bevelSegments:4})
    add(tray,g,mat,[0,0,z])
  }
  extrude(-.013,.0018,metal)
  for(const side of [-1,1])for(const y of [-.039,.010])cyl(tray,[side*.0245,y,-.00985],.003,.0027,chalk)
  border.holes.push(new T.Path([[-.030,-.045],[-.030,.045],[.030,.045],[.030,-.045]].map(([x,y])=>new T.Vector2(x,y))))
  extrude(-.0112,.021,glass(.55,.46))
  extrude(.0098,.0008,black)
  for(let i=0;i<6;i++)cyl(tray,[-.018+i*.006,-.047,.0106],.0011,.0006,brass)
  const lamp=(v,x,y,z)=>{const l=new T.DirectionalLight(0xffffff,v);l.position.set(x,y,z);scene.add(l)}
  lamp(1.45,-.4,-.75,1.5);lamp(1.4,1.3,.2,.75);lamp(.86,-.7,1.1,.4)
  scene.add(new T.AmbientLight(0xffffff,.65))
  const views={
    body:{center:[.24,0,.155],span:1.43,high:.47,az:-.13,el:.235},
    core:{center:board.c,span:.20,high:.146,az:-.62,el:.84},
    film:{center:[.425,0,.04],span:.33,high:.18,az:1.24,el:.62}
  }
  let active='body',az,el,start=null,dirty=false
  const draw=()=>{
    dirty=false
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const v=views[active],c=V(...v.center)
    const aspect=width/height,hw=Math.max(v.span,v.high*aspect)/2
    cam.position.copy(c).add(V(Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el),Math.sin(el)).multiplyScalar(2.3))
    cam.left=-hw;cam.right=hw;cam.top=hw/aspect;cam.bottom=-cam.top
    cam.lookAt(c);cam.updateProjectionMatrix()
    renderer.render(scene,cam)
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(w&&h){renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.setSize(w,h,false);draw()}
  }
  const render=()=>{if(!dirty){dirty=true;requestAnimationFrame(draw)}}
  function show(key){
    active=key
    az=views[key].az;el=views[key].el
    tray.visible=key==='core'
    gate.visible=key==='film'
    shells.visible=key==='body'
    organs.visible=key==='body'
    processor.visible=key!=='film'
    render()
  }
  canvas.addEventListener('dblclick',()=>show(active))
  canvas.addEventListener('pointerdown',e=>{
    start=[e.clientX,e.clientY,az,el]
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!start)return
    az=start[2]-(e.clientX-start[0])*.009
    el=Math.max(-1.45,Math.min(1.45,start[3]+(e.clientY-start[1])*.009))
    render()
  })
  canvas.addEventListener('lostpointercapture',()=>start=null)
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home'].includes(e.key))return
    e.preventDefault()
    if(e.key==='Home')return show(active)
    az+=.12*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
    el=Math.max(-1.45,Math.min(1.45,el+.1*((e.key==='ArrowUp')-(e.key==='ArrowDown'))))
    render()
  })
  show('body');resize()
  new ResizeObserver(resize).observe(canvas)
  return show
}
