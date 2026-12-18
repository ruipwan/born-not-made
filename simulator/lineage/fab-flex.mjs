// Single-sided interposer. All local dimensions are millimetres. PI underside
// at 0. X runs from sensor to test connector. Both pairs fork at the sensor.
// These are drawing dimensions, not a validated laser or lamination recipe.
const {PI,sin,cos,hypot,min,max,abs}=Math
const clamp=x=>min(1,max(0,x))
function ease(x,a,b){const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
export const flexStack={width:35,height:14,base:.05,copper:.018,coverlay:.05}
export const flexContacts=[[-15.125,4.55],[-15.125,-4.55],
  [15.35,1.5],[15.35,.5],[15.35,-.5],[15.35,-1.5]]
const z=.068
const tiles=28
// CAM clearing is shown as adjacent 5 × 3.5 mm work fields, each with a
// moving hatch front. Individual passes and dwell are time compressed.
export function hatchAt(u){
  const tile=min(tiles-1,Math.floor(clamp(u)*tiles))
  const i=tile>>2,rev=i%2,q=tile%4,j=rev?3-q:q
  const a=clamp(u*tiles-tile)
  return {i,j,frontX:-17.5+5*(i+(q%2?1-a:a)),lowY:-7+j*3.5}
}
// One continuous boundary round both arms of a Kelvin pair. The two arms
// stay separate all the way to the common sense pad. Matched 45° bends
// and tapered necks avoid square reentrant corners at the pad transitions.
const outline=[
  [-16.4,5.95],[-13.85,5.95],[-13.85,5.68],[-13.33,5.16],[-10.85,5.16],
  [-8.97,3.28],[4.91,3.28],[6.47,1.72],[13.34,1.72],[13.48,1.86],[17.1,1.86],
  [17.1,1.14],[13.48,1.14],[13.34,1.28],[6.288,1.28],[4.728,2.84],[-9.152,2.84],
  [-11.032,4.72],[-13.33,4.72],[-13.85,4.20],[-13.85,4.035],[-13.53,3.715],[-11.67,3.715],
  [-10.215,2.26],[4.48,2.26],[6.13,.61],[13.24,.61],[13.49,.86],[17.1,.86],[17.1,.14],
  [13.49,.14],[13.24,.39],[6.04,.39],[4.39,2.04],[-10.305,2.04],[-11.76,3.495],
  [-13.505,3.495],[-13.85,3.15],[-16.40,3.15]]
function unit([x,y],[u,v]){
  const d=hypot(u-x,v-y)
  return [(u-x)/d,(v-y)/d]
}
function path(){
  const samples=[]
  for(let k=0;k<outline.length;k++){
    const p=outline[k],p0=outline[(k+outline.length-1)%outline.length],p1=outline[(k+1)%outline.length]
    const [u,v]=unit(p0,p),[a,b]=unit(p,p1)
    const radius=min(.32,.42*hypot(p0[0]-p[0],p0[1]-p[1]),.42*hypot(p1[0]-p[0],p1[1]-p[1]))
    for(let j=0;j<=8;j++){
      const t=j/8,r=1-t
      const x=p[0]+(t*t*a-r*r*u)*radius,y=p[1]+(t*t*b-r*r*v)*radius
      const dx=r*u+t*a,dy=r*v+t*b,d=hypot(dx,dy)
      // Waste band is outside a clockwise contour.
      samples.push({inside:[x,y],outside:[x-.09*dy/d,y+.09*dx/d],line:[x-.045*dy/d,y+.045*dx/d]})
    }
  }
  let arc=0
  for(const [i,q] of samples.entries()){
    const prev=samples[(i+samples.length-1)%samples.length].line
    if(i)arc+=hypot(q.line[0]-prev[0],q.line[1]-prev[1])
    q.arc=arc
  }
  const a=samples[0],b=samples.at(-1)
  samples.push({...a,arc:arc+hypot(a.line[0]-b.line[0],a.line[1]-b.line[1])})
  return samples
}
export const flexPath=path()
const one=flexPath.at(-1).arc
export function flexCycle(f){
  f=clamp(f)
  const stage=f<.06?'stock':f<.47?'isolate':f<.68?'clear':f<.91?'coverlay':'probe'
  // Slow the inspection replay through the two pad transitions. The
  // section between contours is a tool jump with the shutter closed.
  const ramp=(t0,t1,t2,t3,p1,p2)=>
    p1*clamp((f-t0)/(t1-t0))+(p2-p1)*clamp((f-t1)/(t2-t1))+(1-p2)*clamp((f-t2)/(t3-t2))
  const a=clamp(ramp(.06,.135,.20,.26,.446,.546))
  const b=clamp(ramp(.27,.302,.374,.47,.192,.323))
  const progress=.5*(a+b),travelMm=2*one*progress
  const local=one*(f<.27?a:b)
  let i=1
  while(flexPath[i].arc<local&&i<flexPath.length-1)i++
  const q=flexPath[i-1],r=flexPath[i],t=(local-q.arc)/(r.arc-q.arc)
  let x=q.line[0]+t*(r.line[0]-q.line[0]),y=q.line[1]+t*(r.line[1]-q.line[1])
  if(f>=.26&&f<.27)y*=1-2*ease(f,.26,.27)
  if(f>=.27)y=-y
  const cutting=f>=.06&&f<.47&&(f<.26||f>=.27)
  const cleared=clamp((f-.47)/.21)
  const laminated=ease(f,.68,.799)
  const approach=1-ease(f,.91,.969),compression=.4*ease(f,.969,.995)
  return {stage,progress,travelMm,totalMm:2*one,cutting,spot:[x,y],cleared,laminated,
    retract:ease(f,.824,.91),approach,compression,contact:approach===0}
}

function init(T,cell){
  const group=new T.Group()
  group.name='Four-terminal flex · 35 × 14'
  const arc={value:cell?0:2*one},clear={value:cell?0:1},probe={value:0}
  const spot={value:new T.Vector3(0,0,0)}
  const noise=new Uint8Array(256*256*4)
  let seed=167
  for(let i=0;i<noise.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;noise[i]=seed>>>24
  }
  const tex=new T.DataTexture(noise,256,256,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
  const gray=(v,r,m)=>new T.MeshStandardMaterial({color:new T.Color(v,v,v),roughness:r,metalness:m})
  function finish(v,r,m,kind='foil'){
    const mat=gray(v,r,m)
    mat.customProgramCacheKey=()=>'flex-machining-4-'+kind+(cell?'cell':'stock')
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{processArc:arc,front:clear,probeLevel:probe,ablationSpot:spot,grain:{value:tex}})
      s.vertexShader='varying vec3 localSite;\n'+(kind==='web'?'attribute float pathArc; varying float engraved;\n':'')+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localSite=position;
        ${kind==='web'?'engraved=pathArc;':''}`)
      s.fragmentShader='varying vec3 localSite;\n'+(kind==='web'?'varying float engraved;\n':'')+`
        uniform float processArc,front,probeLevel;
        uniform vec3 ablationSpot;
        uniform sampler2D grain;
        `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 uv0=localSite.xy;
        vec2 rel=vec2(uv0.x,abs(uv0.y));
        vec3 grit=texture2D(grain,uv0*.095).rgb-.5;
        float grainX=texture2D(grain,uv0*vec2(.0016,.25)).r-.5;
        float foilRipple=texture2D(grain,uv0*vec2(.003,.019)).y-.5;
        float temper=.15*grainX+.085*grit.y+.05*foilRipple;
        diffuseColor.rgb*=1.+temper;
        // Clear raster envelopes run alternately up and down each column.
        vec2 tilePos=(uv0+vec2(17.5,7.))/vec2(5.,3.5);
        vec2 tileLoc=clamp(floor(tilePos),vec2(0.),vec2(6.,3.));
        float row=mix(tileLoc.y,3.-tileLoc.y,mod(tileLoc.x,2.));
        float inField=clamp(tilePos.x-tileLoc.x,0.,1.);
        float hatchArrival=tileLoc.x*4.+row+mix(inField,1.-inField,mod(row,2.));
        float hatchGap=hatchArrival-28.*front;

        roughnessFactor+=.09*grainX+.06*grit.g;
        ${kind==='web'?'if(engraved<processArc)discard;':''}
        ${kind==='waste'?`
        // Advancing envelope of many individual hatch scans, time compressed.
        if(front>0. && hatchGap<.002*grit.b)discard;
        diffuseColor.rgb*=1.-.6*exp(-43.*abs(hatchGap))*float(front>0.);`:''}
        ${kind==='base'?`
        float pass=step(0.,hatchGap);
        diffuseColor.rgb*=.94+.045*sin(uv0.x*125.)+.15*grit.x-.69*pass;
        diffuseColor.rgb+=.14*exp(-abs(hatchGap)*76.)*float(front>0. && front<1.);
        roughnessFactor+=.09*grit.z;`:''}
        ${kind==='lid'?`
        diffuseColor.rgb*=1.+.32*grit.y+.27*foilRipple;
        float ring=min(17.5-abs(uv0.x),7.-rel.y);
        diffuseColor.rgb+=.042*exp(-abs(uv0.x+.45*uv0.y+8.)*.29)+.03*exp(-ring*4.);`:''}
        `).replace('#include <output_fragment>',`
        ${cell?`
        // Camera-side polarizer and dark/bright strip-card reflections.
        vec2 d=uv0-ablationSpot.xy;
        float r2=dot(d,d);
        float ray=uv0.x+.64*uv0.y+9.;
        float shade=.42+.58*exp(-.017*ray*ray)+.18*smoothstep(1.,17.,uv0.x);
        shade*=1.-.12*smoothstep(4.,7.,rel.y);

        shade*=1.-ablationSpot.z*(.28*exp(-r2/2.)+.47*exp(-r2*38.));
        vec2 p=vec2(uv0.x-15.35,min(abs(rel.y-.5),abs(rel.y-1.5)));
        shade+=probeLevel*.16;
        shade*=1.-probeLevel*(.24*exp(-.31*p.x*p.x-.21*rel.y*rel.y)+.61*exp(-14.*dot(p,p)));
        shade*=1.-.23*exp(-3.*max(0.,min(17.5-abs(uv0.x),7.-rel.y)));
        outgoingLight*=shade;
        outgoingLight+=vec3(.4*ablationSpot.z*exp(-r2*362.));`:''}
        #include <output_fragment>`)
    }
    return mat
  }
  function rounded(cx,cy,w,h,r){
    const s=new T.Shape(),x=cx+w/2,y=cy+h/2,u=cx-w/2,v=cy-h/2
    s.moveTo(x-r,y);s.lineTo(u+r,y);s.quadraticCurveTo(u,y,u,y-r)
    s.lineTo(u,v+r);s.quadraticCurveTo(u,v,u+r,v)
    s.lineTo(x-r,v);s.quadraticCurveTo(x,v,x,v+r)
    s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y)
    return s
  }
  function extrusion(parent,mat,shape,start,depth,name){
    const g=new T.ExtrudeGeometry(shape,{steps:1,depth,bevelEnabled:false,curveSegments:8})
    g.translate(0,0,start)
    const mesh=new T.Mesh(g,mat)
    mesh.name=name
    mesh.userData.electronics=true
    parent.add(mesh)
    return mesh
  }
  const base=finish(.033,.64,.08,'base')
  const cu=finish(.329,.382,.78)
  const film=finish(.048,.44,.12,'lid')
  film.transparent=true;film.opacity=.51;film.depthWrite=false
  const slab=()=>rounded(0,0,35,14,.42)
  extrusion(group,base,slab(),0,.05,'Polyimide · 50 µm')
  const field=slab(),tape=slab()
  for(const sign of [1,-1]){
    const shape=k=>new T.Shape(flexPath.slice(0,-1).map(o=>new T.Vector2(o[k][0],sign*o[k][1])))
    extrusion(group,cu,shape('inside'),.05,.018,sign===1?'F+ / S+':'F− / S−')
    field.holes.push(shape('outside'))
  }
  for(const [x,y] of flexContacts){
    const pad=x<0
    tape.holes.push(rounded(x,y,pad?2.08:2.94,pad?2.28:.48,pad?.25:.085))
  }
  const cover=extrusion(group,film,tape,z,.05,'Windowed adhesive coverlay')
  cover.renderOrder=10
  // Simplified adhesive fill under the coverlay. This volume occupies the
  // bare PI field only. No copper, pad or window is buried by this fill.
  const adhesive=slab()
  for(const sign of [1,-1])adhesive.holes.push(
    new T.Shape(flexPath.slice(0,-1).map(o=>new T.Vector2(o.inside[0],sign*o.inside[1]))))
  const glue=gray(.028,.60,.01)
  glue.transparent=true;glue.opacity=.12;glue.depthWrite=false
  const fill=extrusion(group,glue,adhesive,-.018,.018,'Adhesive fill')
  fill.renderOrder=9;fill.position.z=z
  if(!cell)return group
  const waste=extrusion(group,finish(.329,.382,.78,'waste'),field,.05,.018,'Copper to clear')
  // Isolation band is a through-thickness web before the tool passes.
  // Its front is interpolated in arc length on the same vertices as the tool.
  const p=[],a=[],tri=[]
  for(const sign of [1,-1]){
    let j=0
    for(const q of flexPath){
      const n=p.length/3
      for(const t of [q.inside,q.outside]){
        p.push(t[0],sign*t[1],z)
        a.push((sign>0?0:one)+q.arc)
      }
      if(j++){
        if(sign>0)tri.push(n-2,n,n-1,n,n+1,n-1)
        else tri.push(n-2,n-1,n,n,n-1,n+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('pathArc',new T.Float32BufferAttribute(a,1))
  g.setIndex(tri);g.computeVertexNormals()
  const web=new T.Mesh(g,finish(.329,.382,.78,'web'));web.name='Isolation kerfs · 90 µm'
  group.add(web)
  return {group,cover,fill,waste,web,arc,clear,probe,spot,gray,rounded,extrusion}
}
export function finishedFlex(T){return init(T,false)}

// A local rectangular studio reflected in the foil and the probe barrels.
function studio(T){
  const w=256,h=128,data=new Uint16Array(4*w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=PI*((i+.5)/w*2-1),b=PI*((j+.5)/h-.5)
    const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
    const bar=(x,y)=>max(0,1-max(abs(x),abs(y))**6)
    let l=.036+.09*(1+z)
    if(z>0)l+=1.47*bar((x/z+.34)/1.35,(y/z-.72)/.36)+3.45*bar((x/z-1.06)/.19,(y/z+.52)/1.43)
    if(y<0)l+=2.82*bar(x/y/1.5,(z/y+.79)/.13)
    if(x<0)l+=5*bar((y/x-.13)/.16,(z/x+.36)/1.36)
    if(x>0)l+=3*bar((y/x-.07)/.087,z/x/2)
    const t=T.DataUtils.toHalfFloat(l)
    data.set([t,t,t,0x3c00],4*(j*w+i))
  }
  const r=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  r.mapping=T.EquirectangularReflectionMapping;r.minFilter=r.magFilter=T.LinearFilter;r.needsUpdate=true
  return r
}
export function makeFlexCell(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,12,-12,1,460)
  const kit=init(T,true)
  const {group,rounded,extrusion,gray}=kit
  scene.add(group)
  scene.name='UV isolation · flexible interposer'
  scene.environment=studio(T)
  scene.background=new T.Color(.004,.004,.004)
  camera.up.set(0,0,1)
  function add(p,m,x=0,y=0,z=0){
    p.add(m);m.position.set(x,y,z);return m
  }
  const holder=(p=scene,...args)=>add(p,new T.Group(),...args)
  const obj=(p,m,g,...args)=>add(p,new T.Mesh(g,m),...args)
  const plate=(p,m,x,y,d,w,h,k,r)=>extrusion(p,m,rounded(x,y,w,h,r),d,k,'')
  function turned(p,m,x,y,start,profile){
    const g=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(b,a)),48)
    g.rotateX(PI/2)
    return obj(p,m,g,x,y,start)
  }
  const stock=gray(.094,.53,.64),light=gray(.27,.42,.75),polish=gray(.57,.28,.81)
  const black=gray(.012,.39,.37),dark=gray(.036,.53,.43),rubber=gray(.007,.68,.08)
  const inner=new T.MeshBasicMaterial({color:0x040404})
  add(scene,new T.AmbientLight(0xffffff,.24))
  add(scene,new T.DirectionalLight(0xffffff,1.18),-9,10,17)
  add(scene,new T.DirectionalLight(0xffffff,.4),6,-1,9)
  function disc(p,m,x,y,d,r,h,n=36){
    const g=new T.CylinderGeometry(r,r,h,n)
    g.rotateX(PI/2)
    return obj(p,m,g,x,y,d+h/2)
  }
  function screw(p,x,y,d,r,t){
    const a=holder(p,x,y,d)
    a.rotation.z=t;a.scale.setScalar(r)
    disc(a,inner,0,0,0,1.15,.01)
    turned(a,light,0,0,.01,[[0,1],[.125,1],[.185,.945],[.185,.59],[.122,.52]])
    disc(a,inner,0,0,.025,.547,.05)
    disc(a,stock,0,0,.078,.542,.022)
    disc(a,rubber,0,0,.105,.459,.032,6)
    disc(a,inner,0,0,.138,.393,.022,6)
  }
  const bed=holder()
  // Machined vacuum nest, datum rails, fiducials and registration scales.
  plate(bed,black,0,0,-6,115,91,2.9,2.4)
  plate(bed,dark,0,0,-3.1,52,26,1.6,2.35)
  plate(bed,light,0,0,-1.5,51.7,25.8,.39,2.3)
  plate(bed,stock,0,0,-1.11,51.65,25.55,.78,2.2)
  plate(bed,black,0,0,-.33,49.7,24.64,.11,1.96)
  plate(bed,dark,0,0,-.22,49.54,24.52,.04,1.87)
  plate(bed,inner,0,0,-.18,39.55,18.31,.02,1.25)
  plate(bed,stock,0,0,-.16,39.29,18.06,.1,1.12)
  plate(bed,rubber,0,0,-.06,35.22,14.24,.06,.45)
  const holes=[],marks=[]
  for(const s of [1,-1]){
    plate(bed,stock,0,s*10.36,-.18,39.96,2.23,.20,.43)
    plate(bed,light,0,s*10.36,.02,39.76,2.01,.112,.36)
    plate(bed,black,0,s*10.64,.132,34.4,.34,.022,.149)
    plate(bed,stock,0,s*10.64,.154,34.05,.12,.016,.054)
    for(let j=-35;j<=35;j++){
      marks.push([.5*j,s*9.56,j%10===0?.68:j%2===0?.48:.21])
    }
    for(let j=-17;j<=17;j++)holes.push([j,s*8.31])
    for(let j=-7;j<=7;j++)holes.push([s*18.72,j])
    for(const t of [1,-1]){
      screw(bed,18.73*s,10.34*t,.132,.63,.09*s-.27*t)
      screw(bed,22.17*s,9.45*t,-.18,1.7,.48*s+.78*t)
      plate(bed,rubber,s*21.88,3.56*t,-.18,1.96,5.96,.042,.78)
      plate(bed,stock,s*21.88,3.56*t,-.138,1.58,5.68,.135,.65)
      screw(bed,s*21.88,3.56*t,-.003,.61,.23*s+.12*t)
      plate(bed,black,s*15,7.435*t,-.06,1.38,.82,.13,.12)
      plate(bed,light,s*15,7.435*t,.07,1.14,.62,.14,.09)
      disc(bed,black,16.96*s,7.57*t,-.06,.402,.045)
      disc(bed,polish,16.96*s,7.57*t,-.015,.301,.02)
      disc(bed,inner,16.96*s,7.57*t,.005,.181,.02)
    }
    plate(bed,light,17.74*s,0,-.06,.43,1.8,.173,.15)
    plate(bed,stock,17.74*s,0,.113,.364,1.71,.022,.092)
  }
  function instances(p,geo,mat,list,transform){
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    const m=new T.Matrix4()
    list.forEach((v,i)=>mesh.setMatrixAt(i,transform(m,...v)))
    p.add(mesh)
  }
  instances(bed,new T.CircleGeometry(.095,20),inner,holes,(m,x,y)=>m.makeTranslation(x,y,-.056))
  instances(bed,new T.RingGeometry(.095,.141,20),light,holes,(m,x,y)=>m.makeTranslation(x,y,-.054))
  instances(bed,new T.BoxGeometry(.035,1,.013),black,marks,(m,x,y,d)=>m.makeScale(1,d,1).setPosition(x,y+Math.sign(y)*d*.5,.14))
  // Four independent probes. Two touch the same net on each side, so that
  // continuity and isolation can be tested before the sensor is bonded.
  const probes=holder(),tips=[]
  probes.name='Dry continuity fixture'
  for(const [x,y] of flexContacts.slice(2)){
    const pin=holder(probes,x,y)
    const tip=holder(pin)
    tip.name='Moving plunger'
    tips.push(tip)
    turned(tip,polish,0,0,0,[[0,0],[0,.06],[.18,.135],[.58,.135],[.67,.104],[2.36,.104]])
    turned(pin,light,0,0,0,[[1.38,.107],[1.38,.211],[1.45,.258],[2.4,.258],[2.42,.309],[2.6,.31],[2.66,.273],[3.4,.273],[3.45,.32],[4.95,.32]])
    for(let i=0;i<4;i++)disc(pin,dark,0,0,2.79+i*.14,.278,.042)
    disc(pin,rubber,0,0,3.92,.37,.31)
    disc(pin,polish,0,0,4.23,.38,.13)
    disc(pin,black,0,0,4.36,.405,.49)
    disc(pin,dark,0,0,4.85,.414,.24)
  }
  plate(probes,black,15.35,0,5.09,1.63,4.82,.28,.19)
  plate(probes,stock,15.35,0,5.37,2.1,5.11,1.33,.28)
  plate(probes,dark,15.35,0,6.7,2.24,5.22,1.73,.32)
  plate(probes,light,15.35,0,8.43,2.29,5.28,.27,.3)
  plate(probes,black,15.35,0,8.7,2.11,5.11,51,.23)
  const shoe=holder()
  plate(shoe,black,0,0,0,34.91,13.89,.39,.52)
  plate(shoe,light,0,0,.39,34.83,13.81,.17,.49)
  plate(shoe,stock,0,0,.56,34.72,13.7,1.31,.46)
  plate(shoe,dark,0,0,1.87,34.21,13.32,.34,.42)
  for(const s of [1,-1]){
    for(const t of [1,-1])screw(shoe,15*s,4.98*t,2.21,.91,.23*s-.21*t)
    disc(shoe,black,8*s,0,2.21,3.73,.42)
    turned(shoe,polish,8*s,0,2.63,[[0,3.58],[.8,3.58],[1.02,3.34],[1.02,2.51],[1.86,2.51],[1.92,2.39],[1.92,2.01],[82,2.01]])
    disc(shoe,black,8*s,0,3.93,2.54,.23)
    plate(shoe,black,0,5.28*s,2.21,23,.56,.021,.21)
    plate(shoe,stock,0,5.28*s,2.231,22.71,.28,.02,.112)
  }
  // Scanner optics stay outside the working distance of the wide camera.
  // No visible beam. The contour front and the focus share the same curve.
  // Coalesce each rigid assembly by finish, excluding instanced parts.
  function batch(root){
    root.updateMatrixWorld(true)
    const inv=root.matrixWorld.clone().invert(),sets=new Map()
    root.traverse(m=>{
      if(m.isMesh&&!m.isInstancedMesh){
        const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
        if(!sets.has(m.material))sets.set(m.material,[])
        sets.get(m.material).push(g)
        if(g!==m.geometry)m.geometry.dispose()
      }
    })
    root.children.slice().forEach(m=>{if(!m.isInstancedMesh)root.remove(m)})
    for(const [mat,geos] of sets){
      const geo=new T.BufferGeometry()
      for(const k of ['position','normal']){
        const a=new Float32Array(geos.reduce((n,g)=>n+g.attributes[k].array.length,0))
        let offset=0
        for(const g of geos){const b=g.attributes[k].array;a.set(b,offset);offset+=b.length}
        geo.setAttribute(k,new T.BufferAttribute(a,3))
      }
      obj(root,mat,geo)
      geos.forEach(g=>g.dispose())
    }
  }
  batch(bed);batch(shoe)
  function pose(f=0,aspect=1.8){
    const s=flexCycle(f),a=max(.32,aspect||1)
    kit.arc.value=s.travelMm;kit.clear.value=s.cleared
    kit.probe.value=1/(1+18*s.approach);kit.spot.value.set(...s.spot,s.cutting?1:0)
    kit.web.visible=s.progress<1
    kit.waste.visible=s.cleared<1
    const overhead=max(85,62/a)
    kit.cover.visible=f>.68
    kit.cover.position.z=overhead*(1-s.laminated)
    kit.fill.scale.z=ease(f,.799,.82)
    kit.fill.visible=kit.fill.scale.z>0
    shoe.visible=s.stage==='coverlay'
    shoe.position.z=.118+kit.cover.position.z+overhead*s.retract
    probes.visible=s.stage==='probe'
    probes.position.z=z+overhead*s.approach-s.compression
    for(const tip of tips)tip.position.z=s.compression
    let cx=0,cy=0,elev=1.03,az=.16,half=max(11.7,20.55/a)
    if(f>=.135&&f<.20){
      cx=-12.39;cy=4.18;half=max(3.09,5.92/a);az=-.16;elev=1.12
    }else if(f>=.302&&f<.374){
      cx=12.64;cy=-1.31;half=max(3.72,6.3/a);az=.105;elev=1.07
    }else if(f>=.946){
      cx=14.28;cy=0;half=max(3.68,6.55/a);az=-.72;elev=.886
    }
    camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half
    camera.position.set(cx+165*sin(az)*cos(elev),cy-165*cos(az)*cos(elev),165*sin(elev)+z)
    camera.lookAt(cx,cy,z);camera.updateProjectionMatrix()
    return s
  }
  pose()
  return {scene,camera,pose}
}
