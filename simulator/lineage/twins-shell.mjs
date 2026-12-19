import {fixedShape,portArea,portCuff,fixedWaterMask,gelStrip} from './fixed-shell.mjs?v=join1'
import {finishWall,fitKeel} from './port-surface.mjs?v=join1'
// Shared Double Wall chamber. SI coordinates, +Z up. Each half grows from
// the reference cuff, so the two existing tails dock without an adapter.
// The only material on the glass is the seal joining the two membranes.
import {env,immersion} from './hydro.mjs?v=pair2'
import {slot} from './drive-slot.mjs?v=pair2'
import {opening} from './twins-gate.mjs?v=shared8'
const {PI,cos,sin,abs,max,min,round}=Math
const centre=.240, level=.0805, neck=.1114, lip=.088
const mix=(a,b,t)=>a+(b-a)*t
function ease(x) {
  const t=max(0,min(1,x))
  return t*t*(3-2*t)
}

// One plane per end. The top span is 296.2 mm. The original vertical
// gate is recessed inside the two flanks for the wheels and nozzle.
export const angle=23*PI/180
export const cutX=z=>.0919+Math.tan(angle)*(z-.3392)
const shoulder=.157,rise=.021,bend=.010,gap=.006
const edge=z=>.132+.022*ease((z+.012)/.152)
const cheek=26
function layers(dock,base){
  const sill=dock[29], rows=[level,slot.keel]
  for(let i=0;i<=32;i++)rows.push(mix(base,sill,i/32))
  for(let j=1;j<=10;j++)rows.push(mix(sill,dock[3*46+2],j/10))
  return {rows:rows.sort((a,b)=>a-b),sill}
}

function section(z,sill,base,gate){
  const pts=[],x0=cutX(z),stop=edge(z)
  const point=(x,y,X,Y,h,u)=>pts.push({p:[x,y,h],q:[X,Y,h],uv:[u,.57+.18*(h-base)/(.141-base)]})
  if(z<=sill){
    for(let k=0;k<16;k++){
      const f=k/16,top=mix(lip,sill-.012,ease((f-.65)/.35))
      const h=z<=level?z:mix(level,top,(z-level)/(sill-level))
      point(gate,neck*f,gate+gap,neck*f,h,.14*neck*f/shoulder)
    }
    // Turn the low gel seal back into each flank, entirely outside the
    // moving gate. Its far edge is shared by both mating surfaces.
    for(let k=0;k<10;k++){
      const a=PI*k/20,r=z<=level?0:(z-level)/(sill-level),f=mix(k/10,1-(1-sin(a))**1.5,r)
      const h=z-.012*cos(a)*r
      const y=mix(neck,edge(h),f),x=mix(gate,cutX(h),ease(f))
      point(x,y,x+gap,y,h,.14*y/shoulder)
    }
  }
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
  if(J.fixedPort)return portArea(J)
  const dock=J.hull.dock
  const path=section(level,dock[29],J.tank.zf,dock[0])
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
// retaining the roll between both skins and the reference quilt texture.
// The shared arm sweep needs more lateral clearance than a single tip.
function crown(J,cuts) {
  const q=J.quilt,last=q.na-1,start=cuts.at(-1)
  const outer=skin(q,'outer'),inner=skin(q,'inner')
  for(let j=70;j>=-1;j--){
    const column=max(0,j)
    const p0=3*(last*q.nv+column)
    const mid=outer[p0]+cutX(outer[p0+2])-centre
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
  if(J.fixedPort)return portCuff(J)
  const {rows,cuts}=profile(J)
  const low=rows.indexOf(slot.keel)
  return cuts.slice(low).map((row,k)=>{
    const start=k+low<rows.length&&rows[k+low]<=J.hull.dock[29]?cheek:0
    return row[start].p.map(Math.fround)
  })
}

// Pure indexed mesh for collision tests in Node and in the browser.
export function sharedShellShape(J,gate=0) {
  if(J.fixedPort)return fixedShape(J)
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
    // The rolled gate and cheek unfold out of the same pleat. Measure
    // the packed material from the inner gate to the shoulder, so the
    // pickup patch stays continuous across both sides of the return.
    let transverse=a[1]
    if(j<rows.length){
      const sill=J.hull.dock[29],w=edge(rows[j])
      const k=t*(cuts[j].length-1)-(rows[j]<=sill?cheek:0)
      const r=ease((rows[j]-sill)/(rows.at(-1)-sill))
      transverse-=(w-(neck-gap))*(1-r)*(k<0?a[1]/w:1-ease(k/12))
    }
    const theta=j<rows.length+5 ?
      .5-(.5-70.5/J.quilt.nv)*(.56*(z-base)/(.2-base)+.44*min(1,transverse/.164)):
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
  const water=cuts[rows.indexOf(level)]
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
    if(J.fixedPort)g.userData.fixedPort=true
    g.setAttribute('position',positions)
    g.setAttribute('uv',uv)
    g.setIndex(new T.BufferAttribute(shape.i.subarray(start,end),1))
    g.computeVertexNormals()
    return add(body,name,g,mat,order)
  }
  const outside=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.62,clearcoat:.04,
    clearcoatRoughness:.7,transparent:true,opacity:.5,depthWrite:false,side:T.FrontSide,clippingPlanes:clip})
  outside.bumpScale=0
  if(J.fixedPort){outside.roughness=.33;outside.clearcoat=.16;outside.clearcoatRoughness=.28}
  const inside=new T.MeshStandardMaterial({color:new T.Color(0xdfe6ea).convertSRGBToLinear(),
    roughness:.5,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide,clippingPlanes:clip})
  const weld=J.fixedPort?
    new T.MeshStandardMaterial({color:0xbac1c5,opacity:.105,roughness:.53,transparent:true,
      clippingPlanes:clip,depthWrite:false,side:T.DoubleSide}):
    clayMat(0xe9edee,{opacity:.75,rough:.36,side:T.DoubleSide,sub:.3,clip,line:0})
  function setTexture(tex){
    if(!J.fixedPort&&tex?.map&&outside.map!==tex.map){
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
  if(shape.keel){
    finishWall(T,outer,inner,rim)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(shape.webs.v,3))
    g.setIndex(new T.BufferAttribute(shape.webs.i,1))
    g.computeVertexNormals()
    const tie=new T.MeshStandardMaterial({color:0xd4d4d4,transparent:true,opacity:.039,
      roughness:.6,clippingPlanes:clip,depthWrite:false,side:T.DoubleSide})
    add(body,'Interlayer ties',g,tie,7.12)
    fitKeel(T,body,shape.keel,clip,shape.lands)
  }
  const loop=shape.loop.map(([x,y])=>new T.Vector2(x,y))
  let surface,refill
  if(shape.channels){
    const lining=clayMat(0xc6c7c8,{opacity:.135,rough:.42,side:T.FrontSide,clip,line:0})
    const seat=clayMat(0xb2b3b4,{opacity:.155,rough:.44,side:T.FrontSide,clip,line:0})
    for(const [k,channel] of shape.channels.entries()){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.BufferAttribute(channel.v,3))
      g.setIndex(new T.BufferAttribute(channel.i,1))
      g.computeVertexNormals()
      for(const [name,first,count,mat] of [
        ['Gel passage',0,channel.collar,lining],
        ['Recessed coupling',channel.collar,channel.i.length-channel.collar,seat]
      ]){
        const band=g.clone()
        band.setDrawRange(first,count)
        add(body,name+' '+(k+1),band,mat,7.15)
      }
      g.dispose()
    }
    const n=loop.length/2,points=new T.BufferAttribute(new Float32Array(n*6),3),idx=[]
    surface=new T.BufferGeometry()
    surface.setAttribute('position',points)
    for(let i=0;i<n-1;i++){
      const a=i*2
      idx.push(a,a+2,a+1,a+1,a+2,a+3)
    }
    surface.setIndex(idx)
    let lastZ
    refill=z=>{
      if(z===lastZ)return
      lastZ=z
      const row=gelStrip(Math.max(J.tank.zf,z),J.tank.zf)
      row.forEach(([x,y],j)=>{
        points.setXYZ(2*j,x,-y,shape.level)
        points.setXYZ(2*j+1,x,y,shape.level)
      })
      points.needsUpdate=true
      surface.computeBoundingSphere()
    }
    refill(shape.level)
    surface.computeVertexNormals()
  }else{
    surface=new T.ShapeGeometry(new T.Shape(loop))
    surface.translate(0,0,shape.level)
  }
  // With an open arch there is no crossbar at the bath level. Taper
  // the optical contrast of the support medium at the two open ends.
  const liquid=clayMat(0xd6e6ec,{opacity:J.fixedPort?.075:.115,rough:.43,side:T.DoubleSide,
    sub:.18,line:0,clip,pre:J.fixedPort?
      'gl_FragColor.a*=smoothstep(.020,.090,min(vOPw.x,.480-vOPw.x));':'',grain:J.fixedPort?.08:undefined})
  const top=add(gel,'Gel surface',surface,liquid,6)
  const open=shape.animate(outer,inner,rim)
  return {body,gel,outer,inner,rim,top,shape,setTexture,open,refill}
}

// Integrate div(x,0,0)=1. A level cut is already a complete mesh row,
// so neither the free surface nor the glass needs a fictitious bottom
// face. The inside triangles wind in the opposite direction. Volumes in m³.
const measurements=new WeakMap()
function measure(J,{v,i,outer,wet:nominal,channels=[],keel,lands}) {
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
  if(nominal)({inside,outside}=nominal)
  // Reuse the Double Wall area allowance for silicone, webs and cuffs.
  // Only the remaining space inside the two skins contains sealed air.
  const q=J.q.silicone,scale=area/q.area_face_m2
  // The two liners replace air. Assume the same elastomer and a
  // continuously primed bore, independent of the open bath fill.
  const voids=channels.reduce((sum,c)=>sum+c.envelope,0)
  const primed=channels.reduce((sum,c)=>sum+c.lumen,0)
  const air=wall-q.V_L*.001*scale-voids
  const silicone=q.mass_kg*(scale+(voids-primed)/(q.V_L*.001))
  if(!(air>0&&outside>inside&&inside>0))throw Error('Invalid double wall volumes')
  const data={wall,inside,outside,area,silicone,air,primed}
  if(keel){
    // The upper skin encloses no outer water. Only the curved shoe
    // below the deck displaces water. Treat the lower sandwich and
    // sealed core separately from the pressurised fabric above it.
    const polymer=keel.area*q.V_L*.001/q.area_face_m2
    data.keelWet=keel.wet
    data.keelEnvelope=keel.envelope
    data.keelMass=polymer*q.mass_kg/(q.V_L*.001)
    data.silicone+=data.keelMass+(lands?.volume||0)*q.mass_kg/(q.V_L*.001)
    data.keelAir=keel.envelope-polymer
    data.keelWall=keel.wall
  }
  measurements.set(J,data)
  return data
}

// With just three arguments, report the supplied parts before printing.
// The live ledger passes the already measured rows, including partial beads.
// The support bed and outer water have independent volumes.
// Only the outer waterline is fixed. Allocate each part its own buoyancy
// and debit that displacement from the load transmitted to the shell.
export function sharedLoad(J,H,program,loads,fill) {
  const m=measurements.get(J)??measure(J,sharedShellShape(J))
  if(!loads){
    const {physics}=program.sample(program.stages[0],0)
    loads=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  }
  const occupied=loads.reduce((sum,b)=>sum+(b.fluid==='water'?0:b.displaced),0)
  // Freeboard and keel displacement do not depend on occupancy.
  const gel=fill==null?m.inside-program.initialDisplaced:m.inside+program.area*(fill-level)-occupied
  const displaced=m.keelWet??(m.outside-occupied)
  if(!(gel>=0&&occupied>=0))throw Error('Invalid shared gel occupancy')
  const parts=[
    {name:m.primed?'Double wall and primed channels':'Double wall, cuffs and webs',mass:m.silicone+m.primed*env.gelDensity},
    {name:'Sealed air',mass:(m.air+(m.keelAir||0))*env.airDensity},
    {name:'Chamber gel',mass:gel*env.gelDensity}
  ]
  const mass=parts.reduce((s,p)=>s+p.mass,0)
  const weight=mass*env.g,buoyancy=displaced*env.waterDensity*env.g
  return {mass,weight,buoyancy,apparent:weight-buoyancy,displaced,
    fraction:displaced/(m.keelEnvelope??(m.wall+gel)),parts,
    volumes:{wall:m.wall,keelMass:m.keelMass,keelWet:m.keelWet,keelEnvelope:m.keelEnvelope,keelWall:m.keelWall,keelAir:m.keelAir,inside:gel+occupied,outside:m.outside,air:m.air,gel,occupied,primed:m.primed}}
}

// The immersed footprint includes the two short returns beside the gate.
export function sharedWaterMask(J,stride=1.8) {
  if(J.fixedPort)return fixedWaterMask(J,stride)
  const dock=J.hull.dock[0],left=cutX(J.WL),width=edge(J.WL)
  return `{
    float dx = vXY.x - ${stride}*clamp(floor((vXY.x-${centre})/${stride}+.5),0.,uLineage.x);
    if(abs(vXY.x-uLineage.y-${centre}) < abs(dx-${centre})) dx=vXY.x-uLineage.y;
    float y=abs(vXY.y);
    float x = min(dx, ${2*centre}-dx)-(${left});
    float back=${dock-left}*(1.-smoothstep(${neck},${width},y));
    if (x >= back) {
      float f = x/${centre-left};
      float r = max(0.,1.-x/${bend});
      float w = ${shoulder}+${rise}*f*(2.-f);
      if (y <= mix(${width},w,sqrt(max(0.,1.-r*r)))) discard;
    }
  }`
}
