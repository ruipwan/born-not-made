// Shared Double Wall chamber. SI coordinates, +Z up. Each half grows from
// the reference cuff, so the two existing tails dock without an adapter.
// The only material on the glass is the seal joining the two membranes.
import {env,immersion} from './hydro.mjs?v=pair2'
const {PI,cos,sin,abs,max,min,round}=Math
const centre=.240, level=.0805, neck=.1114, lip=.088
const mix=(a,b,t)=>a+(b-a)*t
function ease(x) {
  const t=max(0,min(1,x))
  return t*t*(3-2*t)
}

// Keep the shoulders and top of the original dock. Below the shoulders
// the lip is lowered where the two forearms enter the chamber.
function layers(dock,base) {
  const rows=[]
  const step=(z,w=neck)=>rows.push({z,w})
  const sill=dock[9*3+2]
  for(let i=0;i<=32;i++)step(mix(base,sill,i/32))
  step(level)
  rows.sort((a,b)=>a.z-b.z)
  for(let j=10;j<=111;j++){
    const w=abs(dock[3*j+1]), z=dock[3*j+2]
    if(j<41 && j%3)continue
    const last=rows.at(-1)
    if(z<=last.z)continue
    if(z-last.z>.004)step(.5*(z+last.z),.5*(w+last.w))
    step(z,w)
  }
  // A short web above each port separates the aperture from the open top.
  for(const z of [.333,.336,.339])step(z,0)
  return {rows,sill}
}

// An end view consists of the dipped lip, the strip between the mating
// ring and the cheek, and a rounded lobe sweeping back outside the tail.
// Only the cheek, beyond |Y|=165 mm, can extend behind the docking plane.
function section(row,sill,base,x0) {
  const {z,w}=row, t=(z-base)/(.339-base)
  const bow=sin(PI*t)**.94
  const sweep=.021+.063*bow*(1.22-.48*t)
  const shoulder=.097+.024*bow
  const pts=[]
  const point=(x,y,X,Y,h,v,u)=>pts.push({p:[x,y,h],q:[X,Y,h],uv:[u,v]})
  const seam=(y,h)=>point(x0,y,x0+.006,y,h,.18+.30*(h-base)/.354,.10*y/.165)
  if(z<=sill){
    for(let k=0;k<16;k++){
      const f=k/16, edge=mix(lip,sill,ease((f-.65)/.35))
      const h=z<=level?z:mix(level,edge,(z-level)/(sill-level))
      seam(neck*f,h)
    }
  }
  for(let k=0;k<10;k++)seam(mix(w,.165,k/10),z)
  const rise=ease((z-.21)/.129)
  const ox=x0-sweep
  for(let k=0;k<12;k++){
    const f=k/12,x=x0-sweep*ease(f)
    seamX(x,mix(.165,.201,f))
  }
  function seamX(x,y){point(x,y,x+.006,y,z-.018*rise*ease((y-.165)/.036),.18+.30*t,.10+.06*(y-.165)/.036)}
  const width=.240+.011*bow
  function cheek(x,X,f,a,b,u) {
    // Channels sag slightly between the ends. Both sides of each inflated
    // cell are modelled, so the welds survive without the quilt texture.
    const h=z+rise*(-.018+.027*ease(u/.56))
    const phase=(z+.013+.012*u*u*(2-u*u)+.0014*cos(PI*(u+t)))/.026
    const puff=sin(PI*phase)**2*f*ease(t/.045)*ease((1-t)/.070)
    const v=.18+.30*t+.006*u*u
    point(x,a+.0025*puff,X,b-.0012*puff,h,v,.16+.34*u)
  }
  for(let k=0;k<16;k++){
    const a=PI*k/32, f=sin(a), r=1-cos(a)
    cheek(mix(ox,shoulder,r),mix(ox+.006,shoulder,r),f,
      mix(.201,width,f),mix(.201,width-.007,f),.31*k/16)
  }
  for(let k=0;k<=24;k++){
    const f=k/24, x=mix(shoulder,centre,f), y=width+(.011+.008*bow)*ease(f)
    cheek(x,x,1,y,y-.007,.31+.69*f)
  }
  return pts
}

// Pure indexed mesh for collision tests in Node and in the browser. Use
// the same vertices and triangles for the rendered skin, ports and welds.
export function sharedShellShape(J) {
  const dock=J.hull.dock, base=J.tank.zf
  const {rows,sill}=layers(dock,base)
  const cuts=rows.map(row=>section(row,sill,base,dock[0]))
  const p=[],q=[],uv=[],i=[],rim=[],seen=new Map(),border=new Map()
  function vertex({p:a,q:b,uv:[u,v]},sx,sy){
    const x=sx<0?2*centre-a[0]:a[0], y=sy*a[1], z=a[2]
    const key=round(x*1e8)+','+round(y*1e8)+','+round(z*1e8)
    if(seen.has(key))return seen.get(key)
    const id=p.length/3
    seen.set(key,id)
    p.push(x,y,z)
    q.push(sx<0?2*centre-b[0]:b[0],sy*b[1],b[2])
    uv.push(sx<0?1-u:u,v)
    return id
  }
  function boundary(a,b) {
    const key=min(a,b)*1e6+max(a,b)
    if(!border.delete(key))border.set(key,[a,b])
  }
  for(const sx of [1,-1])for(const sy of [1,-1]){
    const flip=sx*sy<0
    const edge=(a,b)=>flip?boundary(b,a):boundary(a,b)
    let prev
    for(const pts of cuts){
      const row=pts.map(pt=>vertex(pt,sx,sy))
      if(prev){
        const offset=prev.length-row.length
        for(let j=0;j<row.length-1;j++){
          const a=prev[j+offset],b=prev[j+offset+1],c=row[j],d=row[j+1]
          if(flip)i.push(a,b,c,b,d,c)
          else i.push(a,c,b,b,c,d)
        }
        for(let k=0;k<offset;k++)edge(prev[k],prev[k+1])
        edge(prev[offset],row[0])
        edge(row.at(-1),prev.at(-1))
      }else for(let k=1;k<row.length;k++)edge(row[k],row[k-1])
      prev=row
    }
    for(let k=1;k<prev.length;k++)edge(prev[k-1],prev[k])
  }
  const n=p.length/3, outer=i.length,seal=[]
  for(let j=0;j<outer;j+=3)i.push(n+i[j],n+i[j+2],n+i[j+1])
  for(const [a,b] of border.values()){
    const band=p[3*a+2]===base&&p[3*b+2]===base?seal:rim
    band.push(b,a,n+a,b,n+a,n+b)
  }
  const indices=Uint32Array.from(i.concat(rim,seal))
  const water=cuts[rows.findIndex(r=>r.z===level)]
  const loop=[]
  for(const [sx,sy] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    for(let k=0;k<water.length-1;k++){
      const [x,y]=water[sx*sy<0?water.length-k-1:k].q
      loop.push([sx<0?2*centre-x:x,sy*y])
    }
  }
  return {v:Float32Array.from(p.concat(q)),i:indices,t:indices,
    uv:Float32Array.from(uv.concat(uv)),outer,loop,level,seal:seal.length}
}

export function buildSharedShell(T,parent,J,{clayMat,shellMat,clip,texture}) {
  const shape=sharedShellShape(J)
  measure(J,shape)
  const body=new T.Group(),gel=new T.Group()
  body.name='Shared double wall'
  gel.name='Shared gel'
  parent.add(body,gel)
  const positions=new T.BufferAttribute(shape.v,3),uv=new T.BufferAttribute(shape.uv,2)
  const add=(group,name,g,mat,order)=>{
    const mesh=new T.Mesh(g,mat)
    mesh.name=name
    mesh.renderOrder=order
    group.add(mesh)
    return mesh
  }
  const strip=(name,start,end,mat,order)=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',positions)
    g.setAttribute('uv',uv)
    g.setIndex(new T.BufferAttribute(shape.i.subarray(start,end),1))
    g.computeVertexNormals()
    return add(body,name,g,mat,order)
  }
  const outside=clayMat(0xf2f5f7,{opacity:.265,rough:.47,sub:.25,clip,
    pre:`float grazing=pow(max(0.0,1.0-abs(dot(normal,normalize(vViewPosition)))),2.1);
    gl_FragColor.a*=1.0+.72*grazing;
    gl_FragColor.rgb+=vec3(.04,.047,.052)*grazing;`})
  const inside=clayMat(0xe1eaee,{opacity:.14,rough:.42,sub:.3,clip})
  const weld=clayMat(0xeaeff1,{opacity:.32,rough:.36,side:T.DoubleSide,sub:.2,clip})
  outside.customProgramCacheKey=()=>'double-cuff'
  outside.emissive.setHex(0x07090a)
  outside.bumpScale=.0011
  function setTexture(tex){
    if(tex?.map&&outside.map!==tex.map){
      outside.map=tex.map
      outside.bumpMap=tex.bump
      outside.needsUpdate=true
    }
  }
  setTexture(texture)
  const n=shape.outer
  const outer=strip('Inflated outer skin',0,n,outside,7.2)
  const inner=strip('Inner skin',n,2*n,inside,7)
  // The underside of the seal is coincident with opaque glass. It is
  // present in the solid, but culling that face prevents depth flicker.
  const rim=strip('Joined cuffs',2*n,shape.i.length-shape.seal,weld,7.3)
  // The gel touches the inner skin and the glass. Only its exposed surface
  // is an optical interface. Do not draw a second vessel inside the wall.
  const loop=shape.loop.map(([x,y])=>new T.Vector2(x,y))
  const surface=new T.ShapeGeometry(new T.Shape(loop))
  surface.translate(0,0,shape.level)
  const liquid=clayMat(0xd6e6ec,{opacity:.115,rough:.25,side:T.DoubleSide,sub:.18,clip})
  const top=add(gel,'Gel surface',surface,liquid,6)
  return {body,gel,outer,inner,rim,top,shape,setTexture}
}

// Integrate div(x,0,0)=1. A level cut is already a complete mesh row,
// so neither the free surface nor the glass needs a fictitious bottom
// face. The inside triangles wind in the opposite direction. Volumes in m³.
const measurements=new WeakMap()
function measure(J,{v,i,outer}) {
  let wall=0,inside=0,outside=0,area=0
  const wet=Math.fround(level)
  for(let k=0;k<i.length;k+=3){
    const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2]
    const X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2]
    const normalX=y*Z-z*Y
    const flux=normalX*(v[a]+v[b]+v[c]-3*centre)/6
    wall+=flux
    if(k>=2*outer)continue
    area+=.25*Math.hypot(normalX,z*X-x*Z,x*Y-y*X)
    if(max(v[a+2],v[b+2],v[c+2])>wet)continue
    if(k<outer)outside+=flux
    else inside-=flux
  }
  // Reuse the Double Wall area allowance for silicone, webs and cuffs.
  // Only the remaining space inside the two skins contains sealed air.
  const q=J.q.silicone,scale=area/q.area_face_m2
  const silicone=q.mass_kg*scale,air=wall-q.V_L*.001*scale
  if(!(air>0&&outside>inside&&inside>0))throw Error('Invalid double wall volumes')
  const data={wall,inside,outside,area,silicone,air}
  measurements.set(J,data)
  return data
}

// With just three arguments, report the supplied parts before printing.
// The live ledger passes the already measured rows, including partial beads.
// The initial gel charge stays in the bath as the inner surface moves.
// Only the outer waterline is fixed. Allocate each part its own buoyancy
// and debit that displacement from the load transmitted to the shell.
export function sharedLoad(J,H,program,loads) {
  const m=measurements.get(J)??measure(J,sharedShellShape(J))
  if(!loads){
    const {physics}=program.sample(program.stages[0],0)
    loads=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  }
  const occupied=loads.reduce((sum,b)=>sum+b.displaced,0)
  const gel=m.inside-program.initialDisplaced,displaced=m.outside-occupied
  if(!(gel>=0&&occupied>=0))throw Error('Invalid shared gel occupancy')
  const parts=[
    {name:'Double wall, cuffs and webs',mass:m.silicone},
    {name:'Sealed air',mass:m.air*env.airDensity},
    {name:'Chamber gel',mass:gel*env.gelDensity}
  ]
  const mass=parts.reduce((s,p)=>s+p.mass,0)
  const weight=mass*env.g,buoyancy=displaced*env.waterDensity*env.g
  return {mass,weight,buoyancy,apparent:weight-buoyancy,displaced,
    fraction:displaced/(m.wall+gel),parts,
    volumes:{wall:m.wall,inside:gel+occupied,outside:m.outside,air:m.air,gel,occupied}}
}

// Match the outside of section() at the water fragment's actual height.
// The side wall doubles back around the tail, so an X-only half-width
// table would also erase the water between each cheek and its tail.
export function sharedWaterMask(J) {
  const base=J.tank.zf.toFixed(7),dock=J.hull.dock[0].toFixed(7)
  return `{
    float x = min(vXY.x, ${2*centre}-vXY.x), y = abs(vXY.y);
    float t = clamp((vW.z-(${base}))/(.339-(${base})),0.,1.);
    float bow = pow(max(0.,sin(3.14159265*t)),.94);
    float sweep = .021+.063*bow*(1.22-.48*t);
    if (x >= ${dock}-sweep*smoothstep(.165,.201,y)) {
      float ox = ${dock}-sweep, shoulder = .097+.024*bow;
      float theta = acos(clamp((shoulder-x)/(shoulder-ox),0.,1.));
      float f = max(0.,(x-shoulder)/(${centre}-shoulder));
      float u = .31*theta/1.57079633+.69*f;
      float phase = (vW.z+.013+.012*u*u*(2.-u*u)+.0014*cos(3.14159265*(u+t)))/.026;
      float cell = sin(3.14159265*phase);
      float edge = mix(.201,.240+.011*bow+.0025*cell*cell,sin(theta));
      edge += (.011+.008*bow)*smoothstep(0.,1.,f);
      if (y <= edge) discard;
    }
  }`
}
