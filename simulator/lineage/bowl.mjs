import {makeFour} from './arm-four.mjs?v=axis1'
import {mount} from './arm-reach.mjs?v=axis1'
import {profile,solve,radius,chord,cx} from './bowl-physics.mjs?v=axis1'
const PI=Math.PI, mix=(a,b,u)=>a+(b-a)*u, smooth=t=>(t=Math.max(0,Math.min(t,1)),t*t*(3-2*t))
export const shots=[
  {kind:'Bowl',view:'form',name:'01  /  Bowl',seconds:3},
  {kind:'Bowl',view:'tail',name:'02  /  Tail seat',seconds:3},
  {kind:'Bowl',view:'section',name:'03  /  Four-axis stroke',seconds:10},
  {kind:'Bowl',view:'close',name:'04  /  Sill contact',seconds:4},
  {kind:'Pink',view:'form',name:'05  /  Raised aperture',seconds:3},
  {kind:'Pink',view:'section',name:'06  /  Section',seconds:10},
  {kind:'Pink',view:'close',name:'07  /  Sill contact',seconds:4}
]
export function makeStudy(T,kind='Bowl'){
  const {b,L,dz,n,z0}=profile(kind)
  const root=new T.Group()
  function group(parent,name){const g=new T.Group();g.name=name;parent.add(g);return g}
  const shell=group(root,kind),full=group(shell,'Enclosure'),half=group(shell,'Section'),
    tail=group(root,'Tail assembly'),fair=group(tail,'Fairing'),split=group(tail,'Split fairing'),
    power=group(tail,'Drive'), child=group(root,'Newborn')
  function material(name,hex,rough=.41,metal=.05,opacity=1,side=T.DoubleSide){
    const m=new T.MeshStandardMaterial({color:hex,metalness:metal,roughness:rough,opacity,transparent:opacity<1,
      depthWrite:opacity===1,side})
    m.name=name
    return m
  }
  const skin=material('Skin',0xbababa,.24,.24,.50,T.FrontSide),
    inside=material('Lining',0x424242,.41,.18,.78,T.FrontSide),
    cover=material('Tail',0xcccccc,.24,.25,.54,T.FrontSide),
    joint=material('Satin',0x727272,.38,.56), edge=material('Film',0x888888,.39,.32),
    lining=material('Lining',0x444444,.47,.18,.79,T.FrontSide),
    soft=material('Rubber',0x232324,.48,.04),black=material('Black',0x303031,.38,.39),
    silver=material('Metal',0xdadada,.25,.79), board=material('Board',0x424242,.42,.18),
    milky=material('Clear',0xdadada,.22,.15,.39,T.FrontSide)
  function add(parent,name,geo,mat,order=0){
    const m=new T.Mesh(geo,mat)
    m.name=name;m.renderOrder=order;parent.add(m)
    return m
  }
  // Ring surfaces share exact seam vertices, including the two ends of each cut.
  function loft(parent,name,f,M,N,mat,order=0,flip=false,angle=2*PI,pole=false){
    const v=[],ix=[],uv=[],wrap=angle===2*PI,stride=N+ +!wrap
    const vid=(i,j)=>pole&&i===M?M*stride:i*stride+(j%stride)
    for(let i=0;i<=M;i++)for(let j=0;j<(pole&&i===M?1:stride);j++){
      v.push(...f(i/M,angle*j/N));uv.push(i/M,j/N)
      if(i===M||j===N)continue
      const a=vid(i,j),b=vid(i+1,j),c=vid(i+1,j+1),d=vid(i,j+1)
      if(b!==c)ix.push(a,b,c)
      ix.push(a,c,d)
    }
    if(flip)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]]
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
    return add(parent,name,g,mat,order)
  }
  // Two physical faces. The raised forward sill is a full annulus, never a
  // pair of side strips. All centerline contact points use the solver profile.
  function surface(t,a,inner){
    const c=Math.cos(a),s=Math.sin(a),h=(1+c)*.5,w=1-h, u=Math.abs(2*t-1)
    const zTop=inner?.355:.368, zBottom=inner?z0:.016, span=inner?.193:.207
    let x,y,z
    if(t>=.5){
      const reach=b?(L+.082*h-.029*s*s):(L-.092*h-.024*s*s)
      x=cx+u*(reach+(inner?0:(b?.008:.014)*w))
      if(!b&&!inner)x+=.086*u*(1-u*u)*w
      const bottom=zBottom+((inner?z0+dz:z0+dz-.010)-zBottom)*u**n
      const top=zTop+(b?.005:-.008)*u*u
      z=mix(bottom,top,h)-s*s*(.013+(b?.014:.024)*u*u)
      y=s*mix(span,inner?.158:.170,u*u)*(1-.084*c)
    }else{
      // The rear seam runs diagonally, leaving room for the drive inside the
      // tail. Both pressure membranes land on this same keyed surface.
      x=cx-u*(.226+.145*h-.019*s*s+(inner?.002*w:0))
      const bottom=zBottom+(inner?.025:.001)*smooth(u)
      z=mix(bottom,zTop+(b?.005:-.008)*smooth(u),h)-s*s*(.013+.003*u*u)
      y=s*mix(span,inner?.172:.186,smooth(u))*(1-.084*c)
    }
    // Continuous ventral fairing. Both sides and the base are triangles
    // of ONE surface. The hidden ballast never crosses the membrane.
    if(!inner && c<0){
      const q=((x-.238)/.224)**2+(y/.171)**2
      if(q<1)z-=.077*(1-q)**2.55*(1+1.07*q)
    }
    return [x,y,z]
  }
  const outer=(u,a)=>surface(u,a,false),inner=(u,a)=>surface(u,a,true)
  const bridge=(A,B,end)=>(t,a)=>A(end,a).map((x,j)=>mix(x,B(end,a)[j],t))
  // Tail cover and liner share their first loop with the head. The nose
  // closes on one common pole per face. No collar projects outside the skin.
  function hood(t,a,inner){
    const [x0,y0,z0]=surface(0,a,inner), c=Math.cos(a),u=t*PI/2
    const s=Math.sin(u),r=Math.cos(u)
    const x=mix(x0,inner?-.457:-.471,s)
    const zTip=.127
    const bottom=(1-c)*.5
    const bias=inner?-.013*bottom*smooth(s/.40)*(1-s):0
    return [x,y0*r*(1-.105*s*s),zTip+(z0-zTip)*r-.036*s*s*r+bias]
  }
  const back=(u,a)=>hood(u,a,false),backIn=(u,a)=>hood(u,a,true)
  function section(parent,A,B,N,label){
    for(const k of [0,1]){
      const strip=(u,t)=>A(u,k*PI).map((x,i)=>mix(x,B(u,k*PI)[i],t))
      loft(parent,label+(k?' keel':' crown'),strip,N,1,edge,0,false,1)
    }
  }
  for(const sec of [false,true]){
    const p=sec?half:full, q=sec?split:fair, an=sec?PI:PI*2, N=sec?72:144
    loft(p,kind+' skin',outer,140,N,skin,3,false,an)
    loft(p,kind+' lining',inner,140,N,inside,1,true,an)
    loft(p,kind+' sill',bridge(outer,inner,1),1,N,edge,0,false,an)
    loft(p,kind+' socket',bridge(inner,outer,0),1,N,joint,0,false,an)
    loft(q,kind+' cover',back,64,N,cover,3,true,an,true)
    loft(q,kind+' liner',backIn,64,N,lining,1,false,an,true)
    loft(q,kind+' landing',bridge(back,backIn,0),1,N,joint,0,false,an)
    if(sec){section(p,outer,inner,140,'Bowl');section(q,back,backIn,64,'Cover')}
  }
  function block(p,name,x,y,z,w,d,h,mat){
    const m=add(p,name,new T.BoxGeometry(w,d,h),mat);m.position.set(x,y,z);return m
  }
  function round(p,name,x,y,z,r,h,axis,mat,N=48){
    const g=new T.CylinderGeometry(r,r,h,N)
    if(axis==='x')g.rotateZ(-PI/2)
    if(axis==='z')g.rotateX(PI/2)
    const m=add(p,name,g,mat)
    m.position.set(x,y,z);return m
  }
  function pod(p,name,x,y,z,w,d,h,mat,order=0){
    const g=new T.SphereGeometry(1,64,36)
    g.scale(w,d,h)
    const m=add(p,name,g,mat,order);m.position.set(x,y,z);return m
  }
  // The ballast is fixed between the skins and remains below the inner ramp.
  const base=group(root,'Ballast')
  const weight=material('Carbon',0x171717,.58,.08)
  pod(base,'Battery pack',.238,0,.002,.117,.074,.029,weight)
  // Flush magnetic pads on the annular mating surfaces. They are shown
  // only when separated to avoid drawing two identical faces at contact.
  const bonds=group(root,'Tail joint'),lands=group(tail,'Matched lands')
  for(let j=0;j<8;j++){
    const a=2*PI*(j+.5)/8, seam=bridge(inner,outer,0)
    const v=(t,a)=>new T.Vector3(...seam(t,a))
    const ax=v(1,a).sub(v(0,a)),ay=v(.5,a+.0002).sub(v(.5,a-.0002))
    const N=ax.cross(ay).normalize()
    for(const [sign,parent] of [[1,bonds],[-1,lands]]){
      const contact=round(parent,'Embedded catch',0,0,0,.0035,.0006,'z',sign===1?soft:silver,24)
      contact.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),N)
      contact.position.copy(v(.5,a)).addScaledVector(N,sign*.00028)
    }
  }
  // Same eight hinge pins, open yoke, wheel chassis and folding crank as
  // the original four-axis machine. No translation or scaling of its base.
  const axis=group(power,'Fixed arm base')
  axis.position.set(...mount)
  const rig=makeFour(T,axis)
  const post=group(power,'Bulkhead')
  for(const sign of [-1,1]){
    block(post,'Seat',-.110,sign*.065,.068,.161,.018,.004,black)
    block(post,'Wheel seat',-.110,sign*.07925,.068,.064,.0105,.004,black)
    for(const x of [-.175,-.045])round(post,'Dowel',x,sign*.064,.05925,.004,.0135,'z',silver)
  }
  // The ventral membrane stays still. The existing wrist crank seats in a
  // small socket on the child's air cell, which takes the final part of travel.
  const packet=group(child,'Rear air pocket')
  const pouchMat=material('Gel',0xbbbbbb,.31,.10,.53,T.DoubleSide)
  const pouch=loft(packet,'Compliant cell',(u,a)=>{
    const radius=.008+(.019-.008)*Math.pow(Math.sin(Math.PI*u),.6)+.007*u
    return [u,radius*Math.sin(a),radius*Math.cos(a)]
  },24,48,pouchMat,2)
  const valve=round(packet,'Wrist seat',0,0,0,.008,.004,'x',soft)
  const land=round(packet,'Bond',-chord-.00085,0,0,.016,.0017,'x',black)
  function driver(s){
    const result=rig.pose(s.q,{crank:1,ext:0,grip:0})
    const gap=Math.hypot(...result.crank.map((v,i)=>v+mount[i]-s.pin[i]))
    if(gap>1e-7)throw Error('Wrist contact error '+gap)
    valve.position.x=-s.r+.00290
    pouch.position.x=-s.r+.0049
    pouch.scale.x=s.r-chord-.0066
  }
  // A compact core with an oblate side profile, a flat thrust land and a
  // circular contact meridian. The sphere used for dynamics is conservative
  // across the two sides. Internal electronics are fixed to the capsule.
  const theta=Math.acos(-chord/radius)
  function egg(u,a){
    const r=theta*(1-u)
    return [radius*Math.cos(r),radius*Math.sin(r)*Math.sin(a),radius*Math.sin(r)*Math.cos(a)]
  }
  loft(child,'Child hull',egg,48,96,milky,2.5,false,2*PI,true)
  loft(child,'Thrust land',(u,a)=>egg(0,a).map((v,k)=>k?v*(1-u):v),1,96,joint,0,true,2*PI,true)
  
  for(const x of [-.040,.025]){
    const g=new T.TorusGeometry(Math.sqrt(radius**2-x*x)-.0026,.00084,8,72)
    g.rotateY(PI/2);add(child,'Bond line',g,silver).position.x=x
  }
  block(child,'Controller',.001,0,.003,.078,.098,.003,board)
  block(child,'Battery',.001,0,-.016,.064,.076,.031,black)
  for(const side of [-1,1]){
    round(child,'Hub',.002,side*.048,-.013,.025,.010,'y',soft)
    round(child,'Plate',.002,side*.054,-.013,.020,.003,'y',silver)
    round(child,'Motor',.002,side*.056,-.013,.012,.002,'y',black)
    round(child,'Axle',.002,side*.0575,-.013,.004,.001,'y',silver)
    round(child,'Feed',.003,side*.023,.021,.011,.053,'x',joint)
    for(let i=0;i<12;i++)block(child,'Connector',-.03+i*.005,side*.042,.006,.002,.008,.003,silver)
  }
  block(child,'Core',-.003,0,.009,.032,.027,.009,soft)
  round(child,'Tool axis',.034,0,.019,.009,.027,'z',silver)
  block(child,'Forearm',.010,0,.038,.058,.013,.010,black)
  round(child,'Tool wrist',-.018,0,.038,.008,.019,'y',joint)
  round(child,'Tool',-.024,0,.027,.004,.017,'x',silver)
  const runs=new Map()
  function solution(limit=1){
    if(!runs.has(limit))runs.set(limit,solve(kind,{limit}))
    return runs.get(limit)
  }
  function frame(view,t=0,limit=1){
    const isCut=view==='section'||view==='drive', coupling=view==='tail'
    const show=view==='birth'||view==='close'||isCut||view==='rear'||view==='form'
    base.visible=!isCut;full.visible=fair.visible=!isCut;half.visible=split.visible=isCut
    power.visible=show||coupling;child.visible=show
    const u=view==='close'?.56+.44*t:view==='form'?0:t
    const state=solution(limit).get(u)
    tail.position.x=coupling?-.154*(1-smooth((t-.12)/.72)):0
    if(coupling)power.visible=false
    bonds.visible=lands.visible=tail.position.x<-.0012
    fair.getObjectByName(kind+' landing').visible=tail.position.x<-.000001
    split.getObjectByName(kind+' landing').visible=false
    child.position.set(state.x,0,state.z);child.rotation.y=-state.pitch
    driver(state)
    root.updateMatrixWorld(true)
    const l=[.094,0,.158]
    const front=b?.48:.445
    switch(view){
      case 'section':return {eye:[.092,-2.42,.163],look:l,fov:17.65}
      case 'drive':return {eye:[.375,-1.16,.67],look:[.105,0,.183],fov:23}
      case 'side':return {eye:[.08,-3.72,.153],look:l,fov:11.9}
      case 'front':return {eye:[2.14,-.013,.253],look:[.39,0,.198],fov:19}
      case 'tail':return {eye:[-.71,-1.49,.78],look:[-.062,0,.18],fov:25}
      case 'rear':return {eye:[-1.15,-1.69,.755],look:[.027,0,.15],fov:21.8}
      case 'close':return {eye:[.94,-1.04,.708],look:[.22,0,.192],fov:26}
      case 'birth':return {eye:[1.43,-1.42,.805],look:[.181,0,.171],fov:22}
      default:return {eye:[1.53-.27*t,-1.33-.23*t,.705-.11*t],look:[.14,0,.173],fov:22}
    }
  }
  return {root,frame,solution}
}
