// Shared Double Wall chamber. SI coordinates, +Z up. Each half grows from
// the reference cuff, so the two existing tails dock without an adapter.
// The only material on the glass is the seal joining the two membranes.
import {env,immersion} from './hydro.mjs?v=pair2'
import {opening} from './twins-gate.mjs?v=shared7'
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
  for(let j=10;j<=46;j++){
    const w=abs(dock[3*j+1]), z=dock[3*j+2]
    if(j<41 && j%3)continue
    const last=rows.at(-1)
    if(z<=last.z)continue
    if(z-last.z>.004)step(.5*(z+last.z),.5*(w+last.w))
    step(z,w)
  }
  return {rows,sill}
}

// One shallow arc between the two cuffs. The membrane stays between
// the docking planes, including the inside return around each opening.
const shoulder=.157, rise=.021, bend=.010, gap=.006, edge=.145
function section({z,w},sill,base,x0) {
  const pts=[]
  const point=(x,y,X,Y,h,u)=>pts.push({p:[x,y,h],q:[X,Y,h],uv:[u,.57+.18*(h-base)/(.141-base)]})
  const seam=(y,h)=>point(x0,y,x0+gap,y,h,.14*y/shoulder)
  if(z<=sill){
    for(let k=0;k<16;k++){
      const f=k/16, top=mix(lip,sill,ease((f-.65)/.35))
      const h=z<=level?z:mix(level,top,(z-level)/(sill-level))
      seam(neck*f,h)
    }
  }
  // Keep the full opening at the widest point of the existing ring.
  const stop=max(edge,w+.0005)
  for(let k=0;k<10;k++)seam(mix(w,stop,k/10),z)
  const span=x=>(x-x0)/(centre-x0)
  const width=x=>shoulder+rise*span(x)*(2-span(x))
  const flare=max(0,stop+.001-(shoulder-gap))
  const inside=x=>width(x)-gap+flare*(1-ease(span(x)/.17))
  for(let k=0;k<12;k++){
    const a=PI*k/24,x=x0+bend*(1-cos(a)),X=x+gap*cos(a)
    point(x,mix(stop,width(x),sin(a)),X,mix(stop,inside(X),sin(a)),z,.14+.022*k/12)
  }
  for(let k=0;k<=44;k++){
    const u=k/44,x=mix(x0+bend,centre,u)
    point(x,width(x),x,inside(x),z,.162+.338*u)
  }
  return pts
}

// Four reflected quadrants. Use the inner membrane at the fill line
// so the displacement calculation follows changes to the shell.
export function sharedArea(J){
  const dock=J.hull.dock
  const path=section({z:level,w:neck},dock[29],J.tank.zf,dock[0])
  let area=0
  for(let k=1;k<path.length;k++){
    const [x,y]=path[k-1].q,[X,Y]=path[k].q
    area+=2*(X-x)*(y+Y)
  }
  return area
}

// Read the Double Wall mesh already unpacked by the browser. The same
// compressed coordinates are used by the standalone Node collision tests.
function skin(q,key){
  if(q[key+'F'])return q[key+'F']
  const bytes=globalThis.process.getBuiltinModule('node:zlib').gunzipSync(Buffer.from(q[key],'base64'))
  const raw=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
  return q[key+'F']=Float32Array.from(raw,x=>x*q.scale)
}

// A Double Wall head has a vertical magnetic dock at row 0 and a
// sloping open lip at the last row. Use the mouth end of each wall,
// keeping the original 28° XZ cut and the roll between both skins.
// The shared arm sweep needs more lateral clearance than a single tip.
function crown(J,cuts) {
  const q=J.quilt,last=q.na-1,lip=J.mouth.lip[0]
  // Keep the shoulder and the wet seal fixed. The extra 8 mm per end
  // tapers out at the bottom of the cut, before the vertical lower jamb.
  const base=lip-(centre-J.hull.dock[0])-.034,start=cuts.at(-1)
  const outer=skin(q,'outer'),inner=skin(q,'inner')
  for(let j=70;j>=-1;j--){
    const column=max(0,j)
    const run=outer[3*(last*q.nv+70)]-outer[3*(last*q.nv+column)]
    const mid=base-min(.008,.75*max(0,run))
    function strip(data){
      const at=(i,k)=>data[3*(i*q.nv+column)+k]
      let b=1
      while(b<last&&at(b,0)<mid)b++
      const cut=b-1+(mid-at(b-1,0))/(at(b,0)-at(b-1,0))
      return t=>{
        const row=mix(last,cut,t),a=Math.floor(row),f=row-a
        const v=k=>mix(at(a,k),at(min(last,a+1),k),f)
        const x=t===1?centre:centre+mid-v(0)
        const y=j<0?0:abs(v(1))*(1+.425*(1-t))
        // Preserve the original quilt's material coordinates at the cut.
        const trim=q.cut&&row>q.cut.k0?(q.cut.t[column]-last)*ease((row-q.cut.k0)/(last-q.cut.k0)):0
        return {pos:[x,y,v(2)],u:(row+trim)/last}
      }
    }
    const p=strip(outer),b=strip(inner)
    const row=start.map((_,k)=>{
      const t=k/(start.length-1),a=p(t),c=b(t)
      return {p:a.pos,q:c.pos,uv:[a.u,1-(j+.5)/q.nv]}
    })
    // The low sill seals against the glass and lets the wheels exit.
    if(j===70)for(let i=1;i<6;i++){
      const blend=(a,b)=>a.map((x,k)=>mix(x,b[k],i/6))
      cuts.push(start.map((s,k)=>({p:blend(s.p,row[k].p),q:blend(s.q,row[k].q),uv:blend(s.uv,row[k].uv)})))
    }
    cuts.push(row)
  }
}

// The docked tail and both head membranes take their boundary from
// the same sections. Use the actual scalloped cut, including the roll.
const sections=new WeakMap()
function profile(J) {
  if(sections.has(J.quilt))return sections.get(J.quilt)
  const dock=J.hull.dock, base=J.tank.zf
  const {rows,sill}=layers(dock,base)
  const cuts=rows.map(row=>section(row,sill,base,dock[0]))
  crown(J,cuts)
  const data={base,rows,cuts}
  sections.set(J.quilt,data)
  return data
}

export function sharedCuff(J){
  const {rows,cuts}=profile(J)
  return cuts.slice(rows.length-1).map(row=>row[0].p.map(Math.fround))
}

// Pure indexed mesh for collision tests in Node and in the browser.
export function sharedShellShape(J,gate=0) {
  const {base,rows,cuts}=profile(J)
  const p=[],q=[],uv=[],pattern=[],i=[],rim=[],seen=new Map(),border=new Map()
  function vertex({p:a,q:b,uv:[u,v]},sx,sy,t,j){
    const x=sx<0?2*centre-a[0]:a[0], y=sy*a[1], z=a[2]
    const key=round(x*1e8)+','+round(y*1e8)+','+round(z*1e8)
    if(seen.has(key))return seen.get(key)
    const id=p.length/3
    seen.set(key,id)
    p.push(x,y,z)
    q.push(sx<0?2*centre-b[0]:b[0],sy*b[1],b[2])
    uv.push(u,v)
    // Register both mirrored halves on one continuous fold pattern.
    // Angular samples run from the crown, down either side to the keel.
    const theta=j<rows.length+5 ?
      .5-(.5-70.5/J.quilt.nv)*(.56*(z-base)/(.2-base)+.44*min(1,a[1]/.164)):
      max(0,(cuts.length-j-1.5)/J.quilt.nv)
    const angle=y===0?(z<.2?.5:0):sy<0?theta:1-theta
    pattern.push(sx===1?t*.5:1-t*.5,angle)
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
    for(const [j,pts] of cuts.entries()){
      const row=pts.map((pt,k)=>vertex(pt,sx,sy,k/(pts.length-1),j))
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
  return opening(J,{v:Float32Array.from(p.concat(q)),i:indices,t:indices,
    uv:Float32Array.from(uv.concat(uv)),pattern:Float32Array.from(pattern),outer,loop,level,seal:seal.length},gate)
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
  const outside=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.62,clearcoat:.04,
    clearcoatRoughness:.7,transparent:true,opacity:.5,depthWrite:false,side:T.FrontSide,clippingPlanes:clip})
  outside.bumpScale=0
  const inside=new T.MeshStandardMaterial({color:new T.Color(0xdfe6ea).convertSRGBToLinear(),
    roughness:.5,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide,clippingPlanes:clip})
  const weld=clayMat(0xe9edee,{opacity:.75,rough:.36,side:T.DoubleSide,sub:.3,clip,line:0})
  function setTexture(tex){
    if(tex?.map&&outside.map!==tex.map){
      outside.map=tex.map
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
  const liquid=clayMat(0xd6e6ec,{opacity:.115,rough:.43,side:T.DoubleSide,sub:.18,line:0,clip})
  const top=add(gel,'Gel surface',surface,liquid,6)
  const open=shape.animate(outer,inner,rim)
  return {body,gel,outer,inner,rim,top,shape,setTexture,open}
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
// The initial gel charge stays in the bath until the exit seal opens.
// Only the outer waterline is fixed. Allocate each part its own buoyancy
// and debit that displacement from the load transmitted to the shell.
export function sharedLoad(J,H,program,loads,fill) {
  const m=measurements.get(J)??measure(J,sharedShellShape(J))
  if(!loads){
    const {physics}=program.sample(program.stages[0],0)
    loads=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  }
  const occupied=loads.reduce((sum,b)=>sum+(b.fluid==='water'?0:b.displaced),0)
  // Opening the lip allows exchange with the tank. Once the child has
  // left, only bodies still in the bath displace its contents.
  const gel=fill==null?m.inside-program.initialDisplaced:m.inside+program.area*(fill-level)-occupied
  const displaced=m.outside-occupied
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

// The same circular return and parabolic side profile at the waterline.
export function sharedWaterMask(J,stride=1.8) {
  const dock=J.hull.dock[0]
  return `{
    float dx = vXY.x - ${stride}*clamp(floor((vXY.x-${centre})/${stride}+.5),0.,uLineage.x);
    if(abs(vXY.x-uLineage.y-${centre}) < abs(dx-${centre})) dx=vXY.x-uLineage.y;
    float x = min(dx, ${2*centre}-dx)-${dock};
    if (x >= 0.) {
      float f = x/${centre-dock};
      float r = max(0.,1.-x/${bend});
      float w = ${shoulder}+${rise}*f*(2.-f);
      if (abs(vXY.y) <= mix(${edge},w,sqrt(max(0.,1.-r*r)))) discard;
    }
  }`
}
