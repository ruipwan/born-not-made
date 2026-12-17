// Passive foil on the right leaf, an integral flexible tail, a transfer
// fixture and a separate two-pin station. Shell coordinates are metres.
// The foil drawing and local fixture parts are dimensioned in millimetres.
import {sharedShellShape} from './twins-shell.mjs?v=round12'
import {gateSection,zones} from '../../electronics/study.mjs'
import {gaugePath} from './hybrid-laser.mjs?v=bench2'
import {liftLead} from './lead-lip.mjs?v=shared5'

const {PI,abs,min,max,sin,cos,hypot}=Math
const cache=new WeakMap()
function section(J) {
  if (!cache.has(J))
    cache.set(J,gateSection(J,sharedShellShape(J),sharedShellShape(J,1)))
  return cache.get(J)
}
const ease=(t,lo,hi)=>{
  const a=min(1,max(0,(t-lo)/(hi-lo)))
  return a*a*a*(10+a*(6*a-15))
}
const length=27.85,pitch=length/4,level=.0805
// The closed strip spans four facets. As the leaf deforms, the bed
// under the strip changes length. Preserve the outer anchor and let
// the free end slide. The terminal remains at the stationary jamb.
export function filmPose(J,f,site,attach=1,lift=0){
  const row=section(J)(f),start=zones[site][0]
  const face=Math.fround(.48-J.hull.dock[0])
  const run=.027*(1-ease(attach,0,.43))
  const back=.088*ease(attach,.63,1)
  const end=(16-start-2)*pitch
  const arc=[0],anchor=start+4
  for(let i=1;i<row.length;i++)
    arc[i]=arc[i-1]+hypot(row[i][0]-row[i-1][0],row[i][1]-row[i-1][1])
  const spanMm=arc[anchor]-arc[start],slipMm=length-spanMm
  // Anchor the terminal end. A thin sliding layer keeps the foil length
  // constant under the guide clips while the softer backing shortens.
  const cuts=arc.map((d,i)=>i<=anchor?length/2+d-arc[anchor]:length/2+pitch*(i-anchor))
  cuts[anchor]=length/2
  const at=(u,v=0,h=0)=>{
    let i=0
    while(i<15&&cuts[i+1]<u)i++
    const t=max(0,min(1,(u-cuts[i])/(cuts[i+1]-cuts[i])))
    const p=row[i],q=row[i+1]
    const xyz=[face+run+(h-p[1]*(1-t)-q[1]*t)/1000,(p[0]*(1-t)+q[0]*t)/1000,level+v/1000]
    return lift>0?liftLead([0,0,0],xyz,lift):xyz
  }
  const terminal=at(end,0,1.8)
  terminal[1]+=.0011
  return {at,back,center:at(0),end,terminal,cuts,spanMm,slipMm,guide:(cuts[start+1]+cuts[start+2])*.5}
}
// Make a planar meander, splitting each long run at the gate's creases.
// A stroke spanning two folded facets must touch both, never bridge them.
function ribbon(path,width){
  const points=[path[0]]
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[X,Y]=path[i]
    for(const k of (X>x?[-1,0,1]:[1,0,-1])){
      const v=(k*pitch-x)/(X-x)
      if(v>1e-7&&v<1-1e-7)points.push([k*pitch,y+(Y-y)*v])
    }
    if(hypot(X-x,Y-y)>1e-7)points.push([X,Y])
  }
  const v=[],idx=[]
  points.forEach(([x,y],i)=>{
    const a=points[max(0,i-1)],b=points[min(points.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],s=.5*width/hypot(dx,dy)
    v.push([x-dy*s,y+dx*s],[x+dy*s,y-dx*s])
    const j=2*i
    if(j)idx.push(j-2,j-1,j,j-1,j+1,j)
  })
  return {v,idx}
}
function sheet(w,h,r,x=0,z=0){
  const v=[],idx=[],cols=[-w/2+r,...[-pitch,0,pitch].filter(u=>abs(u-x)<w/2-r).map(u=>u-x),w/2-r]
  for(let k=1;k<=6;k++){
    const a=PI*k/12,offset=w/2-r+r*sin(a)
    cols.unshift(-offset);cols.push(offset)
  }
  for(const u of cols){
    const b=h/2-r+Math.sqrt(max(0,r*r-max(0,abs(u)-w/2+r)**2)),i=v.length
    v.push([x+u,z-b],[x+u,z+b])
    if(i)idx.push(i-2,i,i-1,i-1,i,i+1)
  }
  return {v,idx}
}
// Subdivide the planar drawing at the moving creases before mapping to
// the gate. Splitting triangles keeps the copper pads, foil edges, curves
// and straight portions on the same surface as the free end slides.
function splitAtCreases(data,cuts,emit){
  const split=(p,k)=>{
    const lo=min(...p.map(v=>v[0])),hi=max(...p.map(v=>v[0]))
    while(k<cuts.length&&cuts[k]<=lo+1e-8)k++
    if(k===cuts.length||cuts[k]>=hi-1e-8){
      for(let j=2;j<p.length;j++)emit(p[0],p[j-1],p[j])
      return
    }
    const x=cuts[k],left=[],right=[]
    for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length]
      if(a[0]<=x)left.push(a)
      if(a[0]>=x)right.push(a)
      if((a[0]-x)*(b[0]-x)<0){
        const t=(x-a[0])/(b[0]-a[0])
        const v=[x,a[1]+(b[1]-a[1])*t,(a[2]||0)*(1-t)+(b[2]||0)*t]
        left.push(v);right.push(v)
      }
    }
    split(left,cuts.length);split(right,k+1)
  }
  const {idx,v}=data
  for(let i=0;i<idx.length;i+=3)split([v[idx[i]],v[idx[i+1]],v[idx[i+2]]],0)
}
function sides(data,depth){
  const v=[],idx=[],n=data.v.length
  for(let j=0;j<=n;j++){
    const i=j%n,k=i<n/2?2*i:(n-i)*2-1
    v.push(data.v[k],[...data.v[k],-depth])
    if(j)idx.push(2*j-2,2*j-1,2*j,2*j-1,2*j+1,2*j)
  }
  return {v,idx}
}
const textures=new WeakMap()
function grain(T){
  if(textures.has(T))return textures.get(T)
  let seed=79
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bytes=new Uint8Array(128*128*4)
  for(let i=0;i<bytes.length;i+=4){
    const value=Math.round(209+random()*46)
    bytes.set([value,value,value,255],i)
  }
  const tex=new T.DataTexture(bytes,128,128,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  textures.set(T,tex)
  return tex
}
export function makeSkin(T,J){
  const group=new T.Group()
  group.name='Sealed fold gauge'
  function mat(gray,roughness=.5,metalness=0,opacity=1,more={}){
    return new T.MeshStandardMaterial({
      color:new T.Color(gray,gray,gray),metalness,roughness,envMapIntensity:.6,
      side:T.DoubleSide,opacity,transparent:opacity<1,depthWrite:opacity===1,...more
    })
  }
  const chrome=mat(.75,.23,.78),steel=mat(.36,.32,.57)
  const black=mat(.019,.45,.14),rubber=mat(.008,.75)
  const trace=mat(.009,.83,.02,1,{map:grain(T)})
  const plated=mat(.72,.32,.53),adhesive=mat(.135,.64)
  const foil=mat(.59,.41,.08,1,{map:grain(T)})
  const clear=mat(.86,.16,.08,.10)

  function add(parent,name,geometry,m,pt=[0,0,0],order=0){
    const o=new T.Mesh(geometry,m)
    o.name=name;o.renderOrder=order;o.position.set(...pt);parent.add(o)
    return o
  }
  const bends=[]
  function layer(name,data,h,m,order=10){
    const g=new T.BufferGeometry()
    const n=data.idx.length*2+480
    const pos=new T.BufferAttribute(new Float32Array(3*n),3)
    pos.setUsage(T.DynamicDrawUsage)
    const uv=new T.BufferAttribute(new Float32Array(2*n),2)
    g.setAttribute('position',pos);g.setAttribute('uv',uv)
    const mesh=add(group,name,g,m,undefined,order)
    mesh.frustumCulled=false
    bends.push(({at,cuts},site)=>{
      const flip=site==='edge'&&name==='Resistive track'?-1:1
      let i=0
      const vertex=([x,z,depth=0])=>{
        pos.setXYZ(i,...at(x,flip*z,h+depth))
        uv.setXY(i++,x/12,z/12)
      }
      splitAtCreases(data,cuts.filter(x=>x>-14.2&&x<14.2),(a,b,c)=>{
        vertex(a);vertex(b);vertex(c)
      })
      if(i>pos.count)throw Error('Film clipping capacity exceeded')
      g.setDrawRange(0,i);pos.needsUpdate=true;uv.needsUpdate=true
      g.computeVertexNormals()
    })
  }
  const backing=sheet(length,14,.61),cover=sheet(23.7,13.6,.54,-1.95)
  layer('Adhesive edge',sides(backing,.115),.116,adhesive)
  layer('Foil undercut',sheet(length+.34,14.34,.79),.024,mat(.12,.8,0,.44))
  layer('Sensor backing',backing,.116,foil)
  layer('Resistive track',ribbon(gaugePath('bend'),.47),.15,trace)
  layer('Protective film',cover,.21,clear,10.3)
  layer('Cover edge',sides(cover,.09),.21,mat(.65,.24,.06,.44),10.25)
  for(const sign of [-1,1]){
    layer('Pad mask',sheet(2.68,2.98,.26,11.55,sign*4.55),.158,black)
    layer('Terminal',sheet(2.5,2.8,.24,11.55,sign*4.55),.176,plated)
    layer('Bond finger',sheet(1.45,1.62,.26,11.24,sign*4.55),.195,steel)
  }
  // The outer tab remains bonded. The inner end is free under the
  // paired guides. Neither guide crosses the active meander.
  for(const sign of [-1,1]){
    layer('Contact strap',sheet(2.68,.77,.18,12.58,sign*4.55),.192,plated)
    layer('Bond fillet',sheet(.94,1.05,.35,13.39,sign*4.55),.204,steel)
  }

  // Rounded tool components. Local dimensions at this level are mm.
  const sub=(p,name,x=0,y=0,z=0)=>{
    const g=new T.Group();g.name=name;p.add(g);g.position.set(x,y,z);return g
  }
  const fixture=name=>{
    const g=sub(group,name);g.scale.setScalar(.001);return g
  }
  const box=(p,name,m,x,y,z,a,b,c,r=.18)=>{
    const v=b/2,w=c/2
    r=min(v*.96,w*.96,r)
    const shape=new T.Shape()
    shape.moveTo(-v+r,-w)
    shape.lineTo(v-r,-w);shape.quadraticCurveTo(v,-w,v,-w+r)
    shape.lineTo(v,w-r);shape.quadraticCurveTo(v,w,v-r,w)
    shape.lineTo(-v+r,w);shape.quadraticCurveTo(-v,w,-v,w-r)
    shape.lineTo(-v,-w+r);shape.quadraticCurveTo(-v,-w,-v+r,-w)
    const bevel=min(r*.28,a*.22,.105)
    const g=new T.ExtrudeGeometry(shape,{depth:a-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:4})
    g.translate(0,0,bevel-a/2)
    g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)))
    return add(p,name,g,m,[x,y,z],11)
  }
  const rod=(p,name,m,x,y,z,r,l,n=28,rEnd=r)=>{
    const g=new T.CylinderGeometry(rEnd,r,l,n).rotateZ(-PI/2)
    return add(p,name,g,m,[x,y,z],11)
  }
  const screw=(p,x,y,z,r=.74)=>{
    rod(p,'Countersink',black,x,y,z,r*1.27,.08)
    rod(p,'Fastener',chrome,x+.118,y,z,r,.21)
    rod(p,'Hex recess',rubber,x+.226,y,z,r*.56,.022,6)
  }
  const tube=(p,name,m,points,r)=>add(p,name,new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),24,r,10,false),m,undefined,11)
  // The return transitions onto the stationary cheek. A tapered seal fills
  // the roughly 0.4 mm rise in X per mm of Y over the first 2.2 mm.
  const solder=fixture('Lead bonds')
  for(const sign of [-1,1]){
    const g=new T.SphereGeometry(1,18,12)
    g.scale(.172,.51,.374)
    add(solder,'Crimped foil lead',g,chrome,[.179,0,4.55*sign],11)
  }
  const terminal=fixture('Bonded edge connector')
  const wedge=new T.Shape()
  wedge.moveTo(0,0);wedge.lineTo(.96,2.2);wedge.lineTo(1.27,2.2)
  wedge.lineTo(1.27,0);wedge.closePath()
  add(terminal,'Sealed anchor',new T.ExtrudeGeometry(wedge,{depth:6.3,bevelEnabled:false}),
    rubber,[0,0,-3.15],11)
  box(terminal,'Terminal block',black,1.415,1.1,0,.4,2.12,6.3,.32)
  for(const sign of [-1,1]){
    const z=sign*2
    rod(terminal,'Bond seal',rubber,1.618,1.1,z,1.018,.031)
    rod(terminal,'Seal land',steel,1.64,1.1,z,.938,.07)
    rod(terminal,'Sense contact',plated,1.738,1.1,z,.747,.124)
    tube(terminal,'Plated return',plated,[[.194,-.28,z],[.194,-.046,z],[.38,0,z],
      [1.40,0,z],[1.63,.18,z],[1.66,.49,z]],.146)
  }
  // Each fine wire has a fixed centreline length. Solve the amplitude
  // of its service loops from the current chord lengths, preserving the
  // endpoints even when the camera scrubs backward through an opening.
  const wireFinish=mat(.23,.29,.45),wires=[]
  const sidesN=10,samples=24
  for(const sign of [-1,1]){
    const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array((6*samples+1)*3*sidesN),3)
    const idx=[]
    for(let i=0;i<6*samples;i++)for(let j=0;j<sidesN;j++){
      const a=i*sidesN+j,b=i*sidesN+(j+1)%sidesN
      idx.push(a,b,a+sidesN,b,b+sidesN,a+sidesN)
    }
    g.setAttribute('position',pos);g.setIndex(idx)
    const wire=add(group,'Insulated service lead',g,wireFinish,undefined,11)
    wire.frustumCulled=false
    wires.push(({at,end})=>{
      const count=Math.round(end/pitch-2),target=count===1?9.08:48.36
      const nodes=[]
      for(let j=0;j<=count*samples;j++){
        const u=j/samples
        // The midline of a flexible pair narrows toward the connector.
        const z=2+2.55*(1-ease(u,0,1))
        const x=(2+u)*pitch
        const p=at(x,z*sign,.195)
        // Once bent, the wire must rest above the facet along its normal.
        // An X-only offset would bury its insulation on the steeper slopes.
        const a=at(max(length/2,x-.08)),b=at(min(end,x+.08))
        const dx=b[0]-a[0],dy=b[1]-a[1],hyp=hypot(dx,dy)
        p[0]+=.000195*(dy/hyp-1)
        p[1]-=.000195*dx/hyp
        nodes.push({p,w:sign*(1-cos(2*PI*u))*.0005})
      }
      const lengths=[]
      for(let i=1;i<nodes.length;i++){
        const a=nodes[i-1],b=nodes[i]
        lengths.push([(a.p[0]-b.p[0])**2+(a.p[1]-b.p[1])**2,a.p[2]-b.p[2],a.w-b.w])
      }
      let lo=0,hi=4
      for(let j=0;j<20;j++){
        const mid=(lo+hi)/2
        let d=0
        for(const [xy,z,w] of lengths)d+=Math.sqrt(xy+(z+mid*w)**2)
        if(d*1000<target)lo=mid
        else hi=mid
      }
      const points=nodes.map(({p,w})=>new T.Vector3(p[0],p[1],p[2]+lo*w))
      const ax=new T.Vector3(),n=new T.Vector3(),b=new T.Vector3()
      for(let i=0;i<points.length;i++){
        ax.subVectors(points[min(i+1,points.length-1)],points[max(i-1,0)]).normalize()
        n.set(ax.y,-ax.x,0).normalize()
        b.crossVectors(ax,n)
        const p=points[i]
        for(let j=0;j<sidesN;j++){
          const t=2*PI*j/sidesN,c=.000148*cos(t),s=.000148*sin(t)
          pos.setXYZ(i*sidesN+j,p.x+n.x*c+b.x*s,p.y+n.y*c+b.y*s,p.z+n.z*c+b.z*s)
        }
      }
      pos.needsUpdate=true
      g.setDrawRange(0,(points.length-1)*sidesN*6)
      g.computeVertexNormals()
    })
  }
  const clips=fixture('Sliding edge guides')
  for(const sign of [-1,1]){
    box(clips,'Guide foot',rubber,.156,0,7.78*sign,.28,2.65,1.15,.24)
    box(clips,'Guide blade',steel,.383,0,7.2*sign,.192,2.5,2.2,.34)
    box(clips,'Guide slot',black,.481,0,7.8*sign,.015,1.45,.19,.08)
  }
  // The press carries the foil and the flexible tail together. Clear
  // silicone pads support the trace and the terminal on separate lands.
  const slide=sub(group,'Transfer press'),platen=sub(slide,'Platen')
  const shoe=box(platen,'Clear vacuum shoe',mat(.65,.12,.12,.12),1,0,0,2,26.1,12.02,.95)
  shoe.geometry.scale(.001,.001,.001)
  shoe.position.multiplyScalar(.001)
  const press=sub(platen,'Vacuum tool'),frame=sub(slide,'Transfer slide')
  press.scale.setScalar(.001);frame.scale.setScalar(.001)
  box(press,'Lower jaw',steel,3.5,0,-5.84,3,26.8,2.2,.54)
  box(press,'Pressure strip',black,2.12,0,-5.84,.32,25.75,1.84,.45)
  for(const sign of [-1,1]){
    box(press,'Vacuum channel',rubber,1.95,sign*12.74,0,.28,.42,10.25,.2)
    box(press,'Shoulder',black,3,sign*12.57,-1.34,1.95,1.64,8.26,.5)
    screw(press,4,sign*12.57,1.51,.49)
    screw(press,5,sign*9.2,-5.8,.67)
  }
  const leadShoe=box(press,'Tail support',mat(.42,.19,.1,.18),1.280,0,0,2.29,1,13,.15)
  const arm=box(press,'Extended jaw',steel,3.71,0,-5.88,2.45,1,1.76,.15)
  const stop=box(press,'Terminal seat',rubber,2.44,0,0,1.7,2.09,6.95,.28)
  const stopPlate=box(press,'Terminal pressure pad',steel,4.01,0,-1.46,1.48,2.11,9.65,.38)
  box(press,'Socket',black,7.65,0,-5.95,5.52,9.4,7.91,1.12)
  rod(press,'Ram flange',chrome,10.64,0,-5.95,3.34,1.03)
  rod(press,'Ram',chrome,74,0,-5.95,2.35,126)
  rod(frame,'Slide housing',black,165,0,-5.95,5.11,122)
  rod(frame,'Guide collar',steel,104,0,-5.95,5.76,4.5)
  for(const y of [-1,1]){
    screw(press,10.47,y*3.62,-3.55,.66)
    tube(press,'Vacuum hose',rubber,[[5,y*6,-5.87],[8,y*6,-5.87],[12,y*5,-7.19],[18,y*2.9,-8.68],[27,y*1.23,-7.22]],.65)
  }
  const rise=1000*(J.tank.zt-level)
  box(frame,'Overhead mount',steel,226,0,(rise-6)/2,14,14,rise+10,1.2)
  box(frame,'Cross rail',black,226,0,rise+6,18,2*J.tank.y1*1000+240,12,1.25)

  // The station mates two independent spring plungers before the
  // opening. Only the terminal and the passive circuit remain on the head.
  const jig=fixture('Station test fixture'),carriage=sub(jig,'Probe carriage')
  const plungers=sub(jig,'Spring tips')
  for(const sign of [-1,1]){
    const z=2*sign
    rod(plungers,'Probe tip',chrome,.245,0,z,.19,.49,16,.402)
    rod(plungers,'Plunger',chrome,1.79,0,z,.386,2.64)
    rod(carriage,'Probe barrel',plated,4.99,0,z,.71,6.53)
    rod(carriage,'Guide bushing',black,1.95,0,z,.755,.37)
    rod(carriage,'Barrel contact ring',chrome,2.32,0,z,.72,.174)
    rod(carriage,'Insulating collar',black,4.56,0,z,.89,1.83)
    rod(carriage,'Shoulder',steel,5.08,0,z,1.12,.7,6)
    rod(carriage,'Compression seat',chrome,4.42,0,z,.919,.14)
    rod(carriage,'O-ring',rubber,3.33,0,z,.775,.17)
    rod(carriage,'Wire ferrule',chrome,10.2,0,z,.68,3.49)
    rod(carriage,'Compression nut',black,10.58,0,z,.811,.99,6)
    rod(carriage,'Strain relief',rubber,11.743,0,z,.75,.65,24,.52)
    screw(carriage,10.098,-1.196,3.10*sign,.449)
    tube(carriage,'Probe wire',rubber,[[11.92,0,z],[12.72,-.78,z],[13,-2.68,z],
      [14.6,-3.4,z],[16.23,-2.92,z],[20.9,-1.46,z*.48]],.47)
  }
  box(carriage,'Probe insulator',black,7.19,0,0,3.57,4.62,8.11,.89)
  box(carriage,'Joint seal',rubber,9.09,0,0,.27,4.79,8.32,.89)
  box(carriage,'Piston clevis',steel,9.62,0,0,.86,4.86,8.37,1)
  rod(carriage,'Hollow probe shaft',steel,41.85,0,0,1.4,56.60)
  rod(carriage,'Shaft transition',steel,13.65,0,0,.94,1.80,28,1.4)
  rod(carriage,'Carriage neck',chrome,11.40,0,0,.94,2.70)
  rod(carriage,'Cable entry',black,21,0,0,2.12,4)
  rod(carriage,'Cable gland',steel,23,0,0,2.18,1.39,6)
  for(let i=0;i<3;i++)
    rod(carriage,'Grip flute',rubber,21.1+i*.375,0,0,2.14,.168)
  rod(jig,'Probe cylinder',black,75,0,0,4.26,74)
  rod(jig,'Probe collar',chrome,38,0,0,4.84,3.6)
  box(jig,'Station column',steel,110,0,rise/2,12,12,rise+5,1.25)
  box(jig,'Station rail',black,110,0,rise+6,16,2*J.tank.y1*1000+240,12,1.25)

  let last='',result
  function pose(f=0,site='bend',attach=1,lift=0,probe=0){
    const key=[f,site,attach,lift].join('/')
    if(key!==last){
      last=key
      result=filmPose(J,f,site,attach,lift)
      const {at,center,back,end,guide}=result
      for(const update of bends)update(result,site)
      for(const update of wires)update(result)
      const scaleZ=1000*(at(0,1)[2]-center[2])
      clips.position.set(...at(guide))
      solder.position.set(...at(length/2-.20))
      solder.scale.z=.001*scaleZ
      clips.scale.z=terminal.scale.z=.001*scaleZ
      const a=at(guide-.25),b=at(guide+.25)
      clips.rotation.z=-Math.atan2(b[0]-a[0],b[1]-a[1])
      terminal.position.set(...at(end))
      const face=Math.fround(.48-J.hull.dock[0])
      slide.position.set(face+.00021,center[1],center[2])
      platen.position.x=center[0]-face+back
      slide.visible=attach<1
      leadShoe.scale.y=arm.scale.y=end-length/2
      leadShoe.position.y=arm.position.y=(end+length/2)/2
      stop.position.y=stopPlate.position.y=end+1.1
    }
    const gap=24*max(0,1-probe/.85)
    const compressionMm=.5*min(1,max(0,(probe-.85)/.15))
    jig.position.set(...result.terminal)
    jig.visible=probe>0
    plungers.position.x=gap
    carriage.position.x=gap-compressionMm
    return {...result,contact:probe>=.85,compressionMm,gapMm:gap}
  }
  pose()
  return {group,pose,center:(f=0,site='bend',attach=1,lift=0)=>filmPose(J,f,site,attach,lift).center}
}
