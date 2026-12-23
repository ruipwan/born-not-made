// Macro view of the off-tank cell. Local coordinates in millimetres, +Z up.
// The dry polymer is supported throughout. The laser patterns the resistor
// before a separate roller lays down a clear silicone protective layer.
// All geometry is sampled from f, so scrubbing never depends on frame order.
import {registerBed,registration,travel as stroke} from './gene-write.mjs'
const {PI,sin,cos,min,max,hypot}=Math
const clamp=x=>max(0,min(1,x))
function ease(f,a,b){
  const u=clamp((f-a)/(b-a))
  return u*u*(3-2*u)
}

// Use the identical physical trace on the reader, the writer and the bend coupon.
import {gaugePath} from './hybrid-laser.mjs?v=bench2'
export {gaugePath}
// A strip box and two returns reflected in the turned aluminium. Build a
// small linear HDR panorama once, without a network or image dependency.
function lightTent(T){
  const W=256,H=128,data=new Uint16Array(W*H*4)
  for(let i=0;i<W*H;i++){
    const a=((i%W+.5)/W-.5)*2*PI,b=(((i/W|0)+.5)/H-.5)*PI
    const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
    const box=(w,h)=>max(0,1-Math.pow(max(Math.abs(w),Math.abs(h)),6))
    let e=.012+.055*(z+1)
    if(z>0){
      e+=4.5*box((x/z+.67)/.32,(y/z-.32)/1.48)
      e+=1.35*box((x/z-.38)/.68,(y/z-1.1)/.39)
    }
    if(x>0)e+=7.8*box((y/x+.46)/.20,(z/x-.53)/1.5)
    if(x<0)e+=2.8*box((y/x-.06)/.19,(z/x+.36)/1.0)
    if(y<0)e+=.86*box(x/y/1.24,(z/y+.24)/.47)
    const f=T.DataUtils.toHalfFloat(e)
    data.set([f,f,f,0x3c00],i*4)
  }
  const hdr=new T.DataTexture(data,W,H,T.RGBAFormat,T.HalfFloatType)
  hdr.mapping=T.EquirectangularReflectionMapping
  hdr.minFilter=hdr.magFilter=T.LinearFilter
  hdr.needsUpdate=true
  return hdr
}

// Deterministic texture in material coordinates. Mip filtering lets the
// camera resolve individual tool marks without scintillation on a phone.
function grainMap(T){
  const pixels=new Uint8Array(256*256*4)
  let seed=1327
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    pixels[i]=seed>>>24
  }
  const tex=new T.DataTexture(pixels,256,256)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

export function makeLaserCell(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,12,-12,1,390)
  scene.name='Dry film station'
  scene.background=new T.Color(.006,.006,.006)
  scene.environment=lightTent(T)
  camera.up.set(0,0,1)
  function put(parent,obj,x=0,y=0,z=0){
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const group=(p=scene)=>put(p,new T.Group())
  const part=(p,g,m,...xyz)=>put(p,new T.Mesh(g,m),...xyz)
  scene.add(new T.AmbientLight(0xffffff,.18))
  put(scene,new T.DirectionalLight(0xffffff,1.42),-16,4,15)
  put(scene,new T.DirectionalLight(0xffffff,.35),8,10,16)
  const focus={value:new T.Vector4()},nip={value:new T.Vector2()},noise={value:grainMap(T)}
  const drawn={value:0},origin={value:new T.Vector3()}
  function finish(v,roughness,metalness,kind=0){
    const mat=new T.MeshStandardMaterial({color:new T.Color(v,v,v),roughness,metalness})
    // Three positions are needed: part-local grain, a work-surface contact
    // footprint and, on the ribbon alone, arc length along the written line.
    mat.customProgramCacheKey=()=>kind===3?'foil-carbon-v2':'foil-stock-v2'
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{workFocus:focus,workNip:nip,stockNoise:noise,arcFront:drawn,dryOrigin:origin,stockKind:{value:kind}})
      const extra=kind===3?'#define DRY_TRACE\n':''
      s.vertexShader=extra+`varying vec3 dryPoint,toolPoint;
        #ifdef DRY_TRACE
        attribute vec2 arc;
        varying vec2 burn;
        #endif
        `+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          dryPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        #else
          dryPoint=(modelMatrix*vec4(position,1.)).xyz;
        #endif
        toolPoint=position;
        #ifdef DRY_TRACE
        burn=arc;
        #endif`)
      s.fragmentShader=extra+`varying vec3 dryPoint,toolPoint;
        uniform sampler2D stockNoise;
        uniform vec4 workFocus;
        uniform vec2 workNip;
        uniform vec3 dryOrigin;
        uniform float stockKind, arcFront;
        #ifdef DRY_TRACE
        varying vec2 burn;
        #endif
        `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 seed = toolPoint.xy + vec2(.36,1.)*toolPoint.z;
        vec3 grit=texture2D(stockNoise,seed*.092).rgb-.5;
        float grain=texture2D(stockNoise,seed*vec2(.0016,.109)).x-.5;
        float cloud=texture2D(stockNoise,seed*.0053).y-.5;
        #ifdef DRY_TRACE
          // The centre of the tool gradually leaves a dark, porous band.
          // The physical beam is invisible. Do not draw a luminous pointer.
          float advance=arcFront-burn.y;
          float edge=abs(burn.x)+.077*grit.x+.028*cloud;
          float width=max(.03,.56*fwidth(burn.x));
          float under=1.-smoothstep(.235-width*.24,.235+width*.24,length(vec2(edge,min(0.,advance))));
          if(advance<-.32 || under<.01 || arcFront<.001)discard;
          float heat=exp(-max(0.,advance)*2.2);
          float porous=.0076+.014*grit.y+.005*cloud+.013*grain*grain;
          float oxide=.11+grit.z*.063+.28*heat;
          float charred=mix(porous,oxide,smoothstep(.125,.265,edge+.09*heat));
          diffuseColor.rgb=vec3(mix(.51,charred,under));
          roughnessFactor=.89+.16*grit.y;
        #else
          if(stockKind<.5){
            diffuseColor.rgb*=1.+.29*grain+.15*grit.x+.046*cloud;
            roughnessFactor+=.131*grain+.097*grit.y;
          }else if(stockKind<1.5){
            diffuseColor.rgb*=1.+.11*grain+.11*grit.x+.062*cloud;
            roughnessFactor+=.079*grit.z+.05*cloud;
          }else{
            diffuseColor.rgb*=1.+.23*grit.x+.042*cloud;
            roughnessFactor+=.104*grit.y;
          }
        #endif`).replace('#include <output_fragment>',`
        if(dryPoint.z<.43){
          vec2 p=dryPoint.xy-vec2(dryOrigin.x,0.);
          // Integrated soft contact shadows from the objective, rolling nip
          // and both pins. All share the mechanical transforms below.
          vec2 q=p-workFocus.xy;
          float r=length(q);
          vec2 penumbra=q-vec2(1.32,-.42);
          float shade=1.-workFocus.z*(.31*exp(-r*r/7.)+.22*exp(-r*r/.85)
            +.34*exp(-dot(penumbra,penumbra)/14.));
          float d=p.x-workNip.x;
          float along=1.-smoothstep(6.5,8.5,abs(p.y));
          float trailing=d-1.25;
          shade*=1.-along*workNip.y*(.55*exp(-d*d/3.6)+.26*exp(-d*d/.14)+.31*exp(-trailing*trailing/7.));
          vec2 fork=vec2(d-.15,abs(p.y)-8.43);
          shade*=1.-workNip.y*.78*exp(-dot(fork,fork)*.69);
          float pin=length(vec2(p.x-11.55,abs(p.y)-4.55));
          shade*=1.-workFocus.w*(.53*exp(-pin*pin/.5)+.29*exp(-pin*pin/.08));
          vec2 probe=vec2(p.x-12.33,abs(p.y)-4.55);
          shade*=1.-workFocus.w*.26*exp(-dot(probe,probe)/.84);
          float rim=min(14.-abs(p.x),7.-abs(p.y));
          if(rim>0.)shade*=1.-.11*exp(-rim*1.84);
          if(dryPoint.z<.17 && rim<0.)shade*=1.-.57*exp(rim*3.7);
          if(dryOrigin.y>.001 && dryPoint.z<.09){
            float shadowR=min(13.925-abs(p.x-.28*dryOrigin.y),7.-abs(p.y+.14*dryOrigin.y));
            shade*=1.-.38*smoothstep(-.64,.28,shadowR);
          }
          shade*=1.-.26*exp(-5.*abs(abs(p.y)-8.93));
          float padDist=max(abs(p.x-11.55)-1.25,abs(abs(p.y)-4.55)-1.4);
          if(dryPoint.z<.27)shade*=1.-.67*exp(-5.3*max(0.,padDist));
          // Off-axis extended strip light. The vacuum plate sits in the
          // luminaire's penumbra at the far edge of the field of view.
          float ray=mix(p.x-.41*p.y+4.5,(dryPoint.x-.41*p.y-7.)*.48,dryOrigin.z);
          float cone=exp(-.005*ray*ray);
          shade*=.43+.53*cone+.073*smoothstep(.0,17.,dryPoint.x);
          shade*=1.-.38*smoothstep(9.,15.,abs(p.y));
          outgoingLight*=shade;
        }
        #include <output_fragment>`)
    }
    return mat
  }
  const steel=finish(.41,.34,.76),rim=finish(.74,.21,.9),brushed=finish(.21,.47,.64)
  const oxide=finish(.063,.42,.61),black=finish(.023,.42,.45),rubber=finish(.012,.76,.05,2)
  const foil=finish(.415,.54,.06,1),silver=finish(.48,.42,.81),carbon=finish(.009,.90,.01,3)
  const voidMat=new T.MeshBasicMaterial({color:new T.Color(.002,.002,.002)})
  const cube=(p,m,x,y,z,w,d,h)=>part(p,new T.BoxGeometry(w,d,h),m,x,y,z)
  function cylinder(p,m,x,y,z,r,h,rTop=r,axisY=false,segments=48){
    const g=new T.CylinderGeometry(rTop,r,h,segments)
    if(!axisY)g.rotateX(PI/2)
    return part(p,g,m,x,y,z)
  }
  // Revolved stock with explicit bevel profiles. Profile entries are
  // [station along axis, radius] in millimetres.
  function turned(p,m,x,y,z,profile,axisY=false){
    const points=profile.map(([a,r])=>new T.Vector2(r,a))
    const g=new T.LatheGeometry(points,64)
    if(!axisY)g.rotateX(PI/2)
    return part(p,g,m,x,y,z)
  }
  function collar(p,m,x,y,z,r,h,axisY=false,bevel=.046){
    const a=h/2,b=min(a*.8,r*.26,bevel)
    return turned(p,m,x,y,z,[[-a,0],[-a,r-b],[b-a,r],[a-b,r],[a,r-b],[a,0]],axisY)
  }
  function plate(p,m,x,y,z,w,d,h,r){
    const bevel=min(r/3,h/5,.095),a=w/2-bevel,b=d/2-bevel,s=new T.Shape()
    s.moveTo(a-r,b)
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
    s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
    const g=new T.ExtrudeGeometry(s,{steps:1,depth:h-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:6})
    return part(p,g,m,x,y,z+bevel)
  }
  function screw(parent,x,y,z,r,angle){
    const holder=group(parent)
    holder.position.set(x,y,z)
    holder.rotation.z=angle
    holder.scale.setScalar(r)
    cylinder(holder,voidMat,0,0,.008,1.19,.016)
    turned(holder,steel,0,0,0,[[0,1],[.104,1],[.18,.935],[.18,.47],[.13,.43]])
    // Socket cut as a six-sided recess, with a dark base and a chamfer.
    cylinder(holder,black,0,0,.104,.51,.077,.46,false,6)
    cylinder(holder,voidMat,0,0,.146,.395,.005,.395,false,6)
  }
  // A real footprint under the chuck and a continuous backing rail on both
  // sides. The hold-down blocks are outside the swept roller supports.
  const chuck=group()
  chuck.name='Vacuum bed'
  cube(chuck,black,0,0,-5.7,116,85,3.4)
  for(const s of [-1,1]){
    plate(chuck,oxide,0,14.18*s,-4.,76,5.2,1.63,.4)
    plate(chuck,brushed,0,13.99*s,-2.37,76,3.92,.51,.22)
    plate(chuck,steel,0,14.32*s,-1.86,76,1.46,.24,.12)
    plate(chuck,black,0,14.32*s,-1.62,76,.95,.07,.12)
    for(let i=-2;i<=2;i++)screw(chuck,10.82*i,14.32*s,-1.55,.55,.04*i)
  }
  plate(chuck,black,0,0,-4,42,22.74,1.9,1.5)
  plate(chuck,steel,0,0,-2.1,41,22.5,.22,1.38)
  plate(chuck,oxide,0,0,-1.88,41,22.5,1.76,1.38)
  plate(chuck,voidMat,0,0,-.12,32.48,17.25,.035,.95)
  plate(chuck,brushed,0,0,-.085,32.08,16.94,.085,.87)
  plate(chuck,black,0,0,0,28.45,14.54,.033,.71)
  const m=new T.Matrix4(),drills=[]
  for(const s of [-1,1]){
    for(let i=-15;i<=15;i++)drills.push([i,7.82*s])
    for(let i=-7;i<=7;i++)drills.push([15*s,i])
    for(const side of [-1,1]){
      screw(chuck,17.96*s,8.91*side,-.12,1.11,.48*s+.19*side)
      screw(chuck,13.1*s,9.93*side,.18,.63,.59*s+.16*side)
      plate(chuck,steel,14.33*s,5.7*side,0,.65,1.18,.3,.18)
    }
    plate(chuck,steel,0,9.93*s,-.12,29.4,1.92,.3,.28)
    plate(chuck,black,0,9.93*s,.18,22.9,.44,.048,.16)
    plate(chuck,rim,0,9.93*s,.228,22.46,.15,.05,.054)
    for(let i=-11;i<=11;i++){
      const d=i%5===0?.4:.24
      cube(chuck,black,i,9.15*s,.188,.032,d,.016)
    }
  }
  const holes=new T.InstancedMesh(new T.CircleGeometry(.145,16),voidMat,drills.length)
  const rims=new T.InstancedMesh(new T.RingGeometry(.145,.187,16),steel,drills.length)
  drills.forEach(([x,y],i)=>{
    m.makeTranslation(x,y,.003)
    rims.setMatrixAt(i,m)
    holes.setMatrixAt(i,m)
  })
  chuck.add(holes,rims)
  const z=.22
  plate(chuck,rubber,0,0,.033,28.00,14.18,.021,.65)
  plate(chuck,foil,0,0,.054,27.85,14,z-.054,.61).name='Precursor'
  for(const s of [-1,1]){
    plate(chuck,steel,11.55,4.55*s,z,2.5,2.8,.09,.27)
    plate(chuck,silver,11.55,4.55*s,z+.09,2.28,2.58,.045,.17).name='Terminal '+s
  }
  // Ribbon vertices carry physical arc length and signed cross-track
  // distance. Use the same length interpolation for the material conversion
  // and optical axis, including on the seven return bends.
  function resistor(site){
    const path=gaugePath(site),length=[0],positions=[],faces=[],arc=[]
    for(let i=0;i<path.length;i++){
      const [x,y]=path[i],prev=path[max(0,i-1)],next=path[min(i+1,path.length-1)]
      if(i)length.push(length[i-1]+hypot(x-prev[0],y-prev[1]))
      const dx=next[0]-prev[0],dy=next[1]-prev[1],s=.32/hypot(dx,dy)
      for(const side of [-1,1]){
        positions.push(x-side*dy*s,y+side*dx*s,z+.015)
        arc.push(side*.32,length[i])
      }
      const a=2*i
      if(i)faces.push(a-2,a,a-1,a-1,a,a+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('arc',new T.Float32BufferAttribute(arc,2))
    g.setIndex(faces)
    g.computeVertexNormals()
    const ink=part(scene,g,carbon)
    ink.name='Carbonized track · '+site
    function advance(u){
      const l=drawn.value=u*length.at(-1)
      let i=1
      while(i<path.length-1&&l>length[i])i++
      const a=(l-length[i-1])/(length[i]-length[i-1])
      return path[i].map((v,k)=>path[i-1][k]+a*(v-path[i-1][k]))
    }
    return {ink,advance}
  }
  const patterns={bend:resistor('bend'),edge:resistor('edge')}

  // Recessed objective in an annular shroud. Its optical axis is what
  // tracks the conversion front. No visible emitted ray is drawn.
  const head=group()
  head.name='Objective'
  turned(head,steel,0,0,0,[[.48,.60],[0,.73],[0,1.06],[.11,1.15],[.57,1.15],[.68,1.26],[2.1,2.06],[2.24,2.06],[2.24,.65]])
  cylinder(head,black,0,0,.65,.68,.4)
  for(const [base,top,r,mat] of [
    [.22,.35,1.164,black],[2.2,2.43,2.15,rim],[2.43,2.64,2.06,rubber],
    [2.64,3.46,2.23,steel],[3.46,3.83,2.10,black],[3.83,4.17,2.38,rim],
    [4.17,4.41,2.22,rubber],[4.41,5.74,2.68,oxide],[5.74,6.06,2.70,rim],
    [6.06,8.36,2.73,black],[8.36,8.66,2.75,steel],[8.66,9.18,2.66,oxide],
    [9.18,15.13,3.04,brushed],[15.13,15.64,3.06,black],[15.64,130,3.29,oxide]
  ])collar(head,mat,0,0,(base+top)/2,r,top-base)
  for(let i=0;i<4;i++)collar(head,oxide,0,0,2.79+.16*i,2.238,.051)
  for(let i=0;i<3;i++)collar(head,rim,0,0,9.76+.28*i,3.052,.084)
  const flutes=new T.InstancedMesh(new T.BoxGeometry(.084,.102,2.08),oxide,60)
  for(let i=0;i<60;i++){
    const a=2*PI*i/60
    m.makeRotationZ(a).setPosition(2.74*cos(a),2.74*sin(a),7.21)
    flutes.setMatrixAt(i,m)
  }
  head.add(flutes)

  // A bearing-supported rubber nip on an overhead slide, with the clear
  // cover unwinding under pressure. Only the roller and its race rotate.
  const roll=group(),drum=group(roll),radius=2.16,thick=.115,first=-13.8,end=9.9
  roll.name='Cover carriage'
  collar(drum,rubber,0,0,0,radius,13.50,true)
  for(const side of [-1,1]){
    collar(drum,rim,0,6.79*side,0,2.12,.08,true)
    collar(drum,steel,0,6.98*side,0,1.9,.30,true)
    collar(drum,black,0,7.17*side,0,1.81,.08,true)
    collar(drum,rim,0,7.28*side,0,1.28,.14,true)
    collar(drum,steel,0,7.66*side,0,.70,.7,true)
    collar(roll,steel,0,8.4*side,0,1.34,.96,true)
    collar(roll,black,0,8.915*side,0,1.04,.07,true)
    collar(roll,rim,0,8.97*side,0,.68,.06,true)
    cylinder(roll,black,0,9.008*side,0,.37,.028,.37,true,6)
    plate(roll,brushed,0,8.4*side,.73,2.33,.86,7.21,.22)
    plate(roll,oxide,0,8.4*side,7.94,2.96,1.65,2.43,.25)
    plate(roll,steel,0,8.4*side,10.37,2.36,1.32,120,.24)
    for(let i=0;i<3;i++){
      const a=2*PI*i/3
      cylinder(drum,black,1.51*cos(a),7.216*side,1.51*sin(a),.13,.024,.13,true)
    }
  }
  const cover=new T.MeshStandardMaterial({
    color:new T.Color(.7,.7,.7),roughness:.22,metalness:.16,transparent:true,
    opacity:.118,side:T.DoubleSide,depthWrite:false
  })
  const N=256,web=new T.BufferGeometry(),strip=new T.Float32BufferAttribute(new Float32Array(6*(N+1)),3),ix=[]
  for(let i=0;i<N*2;i+=2)ix.push(i,i+2,i+1,i+1,i+2,i+3)
  web.setAttribute('position',strip);web.setIndex(ix)
  const sheet=part(scene,web,cover)
  sheet.frustumCulled=false
  sheet.name='Silicone cover'
  const edges=[-1,1].map(side=>cube(scene,foil,0,side*6.68,z+.079,1,.038,.106))
  const radiusAt=s=>Math.sqrt((radius+thick*.5)**2+s*thick/PI)
  function laminate(t,lift){
    const len=(end-first)*t,remaining=end-first-len
    const R=radiusAt(remaining),base=z+.015+thick*.5
    roll.position.set(first+len,0,base+R+lift)
    drum.rotation.y=(radiusAt(end-first)-R)*2*PI/thick
    for(let i=0;i<=N;i++){
      const s=(end-first)*i/N,arc=max(0,s-len)
      const r=radiusAt(max(0,remaining-arc)),a=(R-r)*2*PI/thick
      const x=first+min(s,len)+r*sin(a)
      const h=base+R-r*cos(a)+(t<1?lift:0)
      for(let j=0;j<2;j++)strip.setXYZ(2*i+j,x,j===0?-6.68:6.68,h)
    }
    strip.needsUpdate=true;web.computeVertexNormals()
    for(const edge of edges){
      edge.visible=len>0
      edge.scale.x=max(.001,len)
      edge.position.x=first+len/2
    }
  }

  // Independent spring plungers. Once both tips touch the dry terminals,
  // the carriage continues down, compressing the two stems in their sleeves.
  const probes=group(),tips=[]
  probes.name='Two-wire test fixture'
  for(const s of [-1,1]){
    const pin=group(probes),tip=group(pin)
    pin.position.set(11.55,4.55*s,0)
    tip.name='Spring contact '+s
    tips.push(tip)
    turned(tip,rim,0,0,0,[[0,0],[0,.086],[.39,.24],[.64,.24],[.72,.17],[3.49,.17]])
    for(const [base,top,r,mat] of [
      [2.37,2.64,.37,steel],[2.64,3.42,.45,rim],[3.42,3.63,.55,rubber],
      [3.63,4.76,.62,black],[4.76,5.11,.72,steel],[5.11,6.93,.72,oxide],
      [6.93,7.31,.85,rim],[7.31,7.44,.82,black],[7.44,130,.79,brushed]
    ])collar(pin,mat,0,0,(base+top)/2,r,top-base)
    for(let i=0;i<4;i++)collar(pin,black,0,0,5.39+.34*i,.73,.13)
  }
  // Each fixed subassembly reuses one draw per material. In particular the
  // chuck's fine graticule and all fasteners stay out of the per-frame loop.
  function batch(parent){
    parent.updateMatrixWorld(true)
    const sets=new Map()
    parent.traverse(o=>{
      if(!o.isMesh || o.isInstancedMesh || o.name)return
      if(!sets.has(o.material))sets.set(o.material,[])
      sets.get(o.material).push(o)
    })
    for(const [mat,items] of sets){
      if(items.length<2)continue
      const count=items.reduce((n,{geometry:g})=>n+(g.index?.count||g.attributes.position.count),0)
      const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
      const inv=new T.Matrix4().copy(parent.matrixWorld).invert(),v=new T.Vector3()
      let base=0
      for(const o of items){
        const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
        const rot=new T.Matrix3().getNormalMatrix(matrix)
        const {index,attributes}=o.geometry
        const count=index?.count||attributes.position.count
        for(let i=0;i<count;i++){
          const k=index?index.getX(i):i
          v.fromBufferAttribute(attributes.position,k).applyMatrix4(matrix).toArray(pos,base)
          v.fromBufferAttribute(attributes.normal,k).applyNormalMatrix(rot).toArray(normal,base)
          base+=3
        }
        o.removeFromParent()
        o.geometry.dispose()
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.BufferAttribute(pos,3))
      geo.setAttribute('normal',new T.BufferAttribute(normal,3))
      part(parent,geo,mat)
    }
  }
  batch(chuck)
  batch(head)
  let bed
  function sample(f,site,aspect,reg=null,align=false){
    f=clamp(f)
    const dx=reg?.dx??0
    if(reg&&!bed)bed=registerBed({T,group,plate,cube,screw,cylinder,finish,batch,
      steel,black,brushed,oxide,rim,voidMat})
    chuck.visible=!reg
    bed?.pose(reg,align?stroke(f,.78,.86):1)
    origin.value.set(dx,reg?.liftMm??0,reg?1:0)

    // The same path is used on both gene sites. The fixture changes its
    // position on the backing, rather than mirroring a drawing in place.
    const a=max(.29,aspect||1),angle=align?1.095:.955,az=align?.074:.235
    const half=align?max(19.8,29.4/a):max(11.85,19.2/a)
    const clearance=(half+14)/cos(angle)
    const p=site==='edge'&&!reg?patterns.edge:patterns.bend
    for(const candidate of Object.values(patterns)){
      candidate.ink.visible=!align && candidate===p
      candidate.ink.position.x=dx
    }
    const progress=align?0:clamp((f-.08)/.55)
    let [x,y]=p.advance(progress)
    let retract=1-ease(f,0,.08)+ease(f,.63,.707)
    if(align){
      // The registration optics first inspect the two terminals. No
      // carbon is produced until the write path begins in the next shot.
      x=11.55
      y=4.55-9.1*stroke(f,.87,.98)
      retract=1-stroke(f,.78,.86)
    }else if(reg&&f<.08){
      x=11.55-.90*stroke(f,0,.08)
      retract=0
    }
    head.position.set(dx+x,y,z+3.20+clearance*retract)
    head.visible=align?f>=.78:f<.707
    roll.visible=!align&&f>.68&&f<.945
    sheet.visible=!align&&f>.68
    const travel=align?0:ease(f,.72,.92),lift=clearance*(1-ease(f,.68,.72)+ease(f,.92,.945))
    sheet.position.x=dx
    if(sheet.visible){
      laminate(travel,lift)
      roll.position.x+=dx
      for(const edge of edges)edge.position.x+=dx
    }else for(const edge of edges)edge.visible=false
    probes.visible=!align&&f>.948
    const compression=.36*ease(f,.984,.998),approach=clearance*(1-ease(f,.948,.984))
    probes.position.set(dx,0,z+.135+approach-compression)
    for(const tip of tips)tip.position.z=compression
    focus.value.set(x,y,1/(1+clearance*retract*.46),probes.visible?max(0,1-approach/9):0)
    nip.value.set(roll.position.x-dx,roll.visible?max(0,1-lift/8):0)
    // Fixed wide datum shot, followed by a fixed macro at the new site.
    const center=align?9.985:dx
    camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half
    camera.position.set(center+175*sin(az)*cos(angle),-175*cos(az)*cos(angle),175*sin(angle)+.42)
    camera.lookAt(center,0,.42);camera.updateProjectionMatrix()
    return {progress,site,laminated:travel,contact:probes.visible&&f>=.984,focus:[dx+x,y]}
  }
  const pose=(f=0,site='bend',aspect=1.8)=>sample(f,site,aspect)
  function poseGene(k,f,gene,aspect=1.8){
    const align=k==='mutate'
    const reg=registration(align?f:1,gene)
    const state=sample(f,gene.child,aspect,reg,align)
    const phase=align?reg.phase:f<.08?'focus':f<.63?'write':f<.72?'retract':f<.948?'seal':'probe'
    return {...reg,...state,phase}
  }
  pose()
  return {scene,camera,pose,poseGene}
}
