import {TAU,PI,WATER,FLOOR,AXIS,radius,outletRadius} from './model.mjs'
const T=THREE
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const immersion=Array.from({length:8},()=>new T.Vector4(0,0,0,0))
export const waterline=immersion.map(()=>new T.Vector2())
export const U={time:{value:0},focus:{value:V()},activity:{value:0},tool:{value:V()},lamp:{value:0},cut:{value:0},inspection:{value:0}}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
export function mesh(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
}
export const basic=(color,extra)=>new T.MeshBasicMaterial({color,...extra})
export const metal=(color,specular=0xadb1b5,shininess=48,other)=>new T.MeshPhongMaterial({color,specular,shininess,...other})
const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(1,18,12)
const cylinders=new Map()
export function box(p,m,x,y,z,w,h,d){
  const a=mesh(p,cube,m,x,y,z);a.scale.set(w,h,d);return a
}
export function oval(p,m,x,y,z,w,h=w,d=w){
  const a=mesh(p,ball,m,x,y,z);a.scale.set(w,h,d);return a
}
export function cyl(p,m,x,y,z,r,h,axis='y',n=32){
  if(!cylinders.has(n))cylinders.set(n,new T.CylinderGeometry(1,1,1,n))
  const a=mesh(p,cylinders.get(n),m,x,y,z);a.scale.set(r,h,r)
  if(axis==='x')a.rotation.z=PI/2
  if(axis==='z')a.rotation.x=PI/2
  return a
}
export function rod(p,m,a,b,r,n=12){
  const c=cyl(p,m,0,0,0,r,a.distanceTo(b),'y',n)
  c.position.copy(a).lerp(b,.5);c.quaternion.setFromUnitVectors(V(0,1),b.clone().sub(a).normalize());return c
}
export function torus(p,m,x,y,z,r,d,axis='y',n=64){
  const a=mesh(p,new T.TorusGeometry(r,d,8,n),m,x,y,z)
  if(axis==='y')a.rotation.x=PI/2
  if(axis==='x')a.rotation.y=PI/2
  return a
}
// Batch small rigid features per material. Leave moving joints separate.
export function batch(parent){
  parent.updateMatrixWorld(true)
  const groups=new Map(),inverse=parent.matrixWorld.clone().invert()
  parent.traverse(o=>{if(o.isMesh){
    if(!groups.has(o.material))groups.set(o.material,[])
    groups.get(o.material).push(o)
  }})
  for(const [material,objects] of groups){
    if(objects.length<2)continue
    let count=0,ic=0
    for(const obj of objects){count+=obj.geometry.attributes.position.count;ic+=obj.geometry.index?.count||obj.geometry.attributes.position.count}
    const geo=new T.BufferGeometry(),indices=[],pos=new Float32Array(count*3),normal=new Float32Array(count*3)
    let offset=0
    for(const obj of objects){
      const copy=obj.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
      pos.set(copy.attributes.position.array,offset*3);normal.set(copy.attributes.normal.array,offset*3)
      if(copy.index){for(const i of copy.index.array)indices.push(i+offset)}
      else for(let i=0;i<copy.attributes.position.count;i++)indices.push(i+offset)
      offset+=copy.attributes.position.count;obj.removeFromParent();copy.dispose()
    }
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(normal,3));geo.setIndex(indices)
    mesh(parent,geo,material)
  }
}
export function hose(parent,mat,r=2,segments=36){
  const a=new T.CatmullRomCurve3([V(),V(1,0,0)])
  const g=new T.TubeGeometry(a,segments,r,6,false),obj=mesh(parent,g,mat)
  obj.frustumCulled=false
  obj.set=(pts)=>{
    a.points=pts;a.updateArcLengths()
    const {normals:n,binormals:b}=a.computeFrenetFrames(segments,false)
    for(let i=0;i<=segments;i++){
      const p=a.getPointAt(i/segments)
      for(let j=0;j<=6;j++){
        const q=j*TAU/6,d=n[i].clone().multiplyScalar(-Math.cos(q)).addScaledVector(b[i],Math.sin(q))
        g.attributes.normal.setXYZ(i*7+j,d.x,d.y,d.z)
        g.attributes.position.setXYZ(i*7+j,p.x+d.x*r,p.y+d.y*r,p.z+d.z*r)
      }
    }
    g.attributes.normal.needsUpdate=g.attributes.position.needsUpdate=true
  };return obj
}
function softMap(){
  const el=document.createElement('canvas');el.width=el.height=192
  const ctx=el.getContext('2d'),grad=ctx.createRadialGradient(96,96,0,96,96,96)
  for(const [p,a] of [[0,1],[.15,.72],[.43,.3],[.72,.07],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=grad;ctx.fillRect(0,0,192,192);return new T.CanvasTexture(el)
}
const soft=softMap()
export function glow(p,color,x,y,z,size,alpha){
  const s=new T.Sprite(new T.SpriteMaterial({map:soft,color,opacity:alpha,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  s.position.set(x,y,z);s.scale.setScalar(size);s.renderOrder=9;p.add(s);return s
}
export function shadow(p,w,d,alpha=.9){
  const q=mesh(p,new T.PlaneGeometry(w,d),basic(0x000000,{map:soft,transparent:true,depthWrite:false,opacity:alpha}))
  q.rotation.x=-PI/2;q.renderOrder=1;return q
}
export const vertex=`
varying vec3 wp;varying vec3 wn;varying vec2 v;
void main(){
 v=uv;wp=(modelMatrix*vec4(position,1.)).xyz;
 wn=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
export const lit=`
varying vec3 wp;varying vec3 wn;varying vec2 v;
uniform float time,activity,lamp,inspection;uniform vec3 focus,tool;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float caustic(vec2 p){
 vec2 a=p*.021;float t=time*.42;
 a+=.55*vec2(sin(a.y*1.21+t)+cos(a.x*.48-t),cos(a.x*1.1-t)+sin(a.y*.54+t));
 float w=sin(a.x*1.4+t)+cos(a.y*1.46-t*.9)+sin(a.x-a.y*.6-t*.68)+cos(a.x*.85+a.y*1.6+t*.7);
 return .036/(.038+abs(w));
}
float field(vec2 p){
 float a=length(p-focus.xz);
 float b=length(p*vec2(.64,1.));
 float r=length(vec2(p.x-1090.*(clamp(floor(p.x/1090.),-2.,1.)+.5),p.y-150.));
 return .055+.19*exp(-b*b/910000.)+.77*exp(-a*a/148000.)+.76*exp(-r*r/108000.);
}
float spec(vec3 n,vec3 view,vec3 l,float e){return pow(max(0.,dot(n,normalize(view+normalize(l)))),e);}
`
function shader(fragmentShader,extra={}){
  return new T.ShaderMaterial({uniforms:U,vertexShader:vertex,fragmentShader:lit+fragmentShader,...extra})
}
function buildCrowd(p){
  const crowd=group(p), coat=metal(0x070809,0x101010,12), skin=metal(0x11110f,0x181718,15),hair=metal(0x050607,0x0e0e0f,10)
  const rand=n=>.5+.5*Math.sin(n*17.137)
  function person(i,x,z){
    const fig=group(crowd,x,-825,z);fig.rotation.y=Math.atan2(-x,-z)+.21*Math.sin(i*3.7)
    fig.scale.setScalar(.92+rand(i+3)*.17)
    const w=143+47*rand(i+21),lean=Math.sin(i)*66
    const profile=[[0,855],[w,855],[w*.92,1010],[w*.93,1125],[w*1.06,1275],[w*1.11,1340],[w*.97,1380],[87,1420],[73,1460],[0,1460]]
    const torso=mesh(fig,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),16),coat)
    torso.scale.z=.61;torso.rotation.z=lean*.00043
    cyl(fig,skin,-lean*.5,1440,8,62,150,'y',12)
    const head=group(fig,-lean*.55,1550,24)
    head.rotation.x=.24+.22*rand(i+4);head.rotation.y=.48*Math.cos(i*4.3)
    oval(head,skin,0,-8,3,88,122,102)
    oval(head,skin,0,-49,44,70,77,59)
    oval(head,skin,0,-27,98,16,24,21)
    oval(head,hair,0,44,-17,95,90,110)
    if(i%3===1)oval(head,hair,0,-34,-66,104,160,84)
    for(const side of [-1,1]){
      const l=side*(86+rand(i+6)*46)
      rod(fig,coat,V(82*side,905,0),V(l,456,22),89,10)
      rod(fig,coat,V(l,470,21),V(l*1.15,60,0),65,10)
      oval(fig,hair,l*1.15,35,43,70,49,133)
      const a=V(side*(w-6)-lean*.5,1313,0)
      const b=V(side*(w+38),1060,13)
      const c=V(side*(i%3===0?w+18:38),i%3===0?839:961,i%3===0?38:174)
      oval(fig,coat,...a.toArray(),69,75,76)
      rod(fig,coat,a,b,65,12);oval(fig,coat,...b.toArray(),62);rod(fig,coat,b,c,52,12)
      oval(fig,skin,c.x,c.y-20,c.z,43,62,39)
    }
  }
  for(let i=0;i<10;i++)person(i,i*595-2635,-2350+Math.sin(i*2.5)*225)
  for(let i=0;i<4;i++)for(const k of [-1,1])person(i+11+k,k*(2490+75*Math.sin(i*8)),-1300+i*682)
  batch(crowd)
}
export function room(scene,renderer,camera,small){
  const fixed=group(scene),glass=group(scene)
  scene.background=new T.Color(0x060709)
  scene.fog=new T.FogExp2(0x090b0d,.000196)
  const ground=metal(0x090a0b,0x17181a,18),steel=metal(0x34383a,0xdfebe9,68)
  const bar=metal(0x0b0c0d,0x484a4d,35),white=basic(0xfffaf0)
  const W=4680,D=2940,H=440
  box(fixed,ground,0,-873,0,18000,80,16000)
  box(fixed,bar,0,-426+FLOOR/2,0,W-40,834+FLOOR,D-40)
  box(fixed,steel,0,FLOOR-16,0,W+15,22,D+15)
  const floor=mesh(scene,new T.PlaneGeometry(W,D),shader(`
    void main(){
      float l=field(wp.xz);float pat=caustic(wp.xz)+.52*caustic(wp.zx*1.68+time*2.8);
      vec3 c=vec3(.29,.316,.324)*(.41+pat*.88)*l;
      c+=.018*hash(floor(wp.xz*.65));
      gl_FragColor=vec4(c,1.);
    }`))
  floor.rotation.x=-PI/2;floor.position.y=FLOOR
  const windowMat=shader(`
    void main(){
      vec3 dir=normalize(cameraPosition-wp);float r=abs(dot(normalize(wn),dir));
      float f=pow(1.-r,4.);float s=smoothstep(.985,1.,cos((wp.x+wp.z)*.009+wp.y*.00043));
      float mask=1.-smoothstep(${WATER-10}.,${WATER+10}.,wp.y);
      gl_FragColor=vec4(vec3(.52,.61,.64)+.2*s,.014+.14*f+.024*s+.04*mask);
    }`,{transparent:true,side:T.DoubleSide,depthWrite:false})
  const edge=basic(0x8a9b9d,{transparent:true,opacity:.44,depthWrite:false}),edge2=basic(0x394449)
  // Fade the two lines along the near rim in low shots. They otherwise
  // cross the work even when looking straight through the clear pane.
  const frontEdge=edge.clone(),frontStrip=basic(0x394449,{transparent:true,depthWrite:false})
  for(const s of [-1,1]){
    const a=mesh(glass,new T.PlaneGeometry(W,H-FLOOR),windowMat,0,(H+FLOOR)/2,D/2*s);a.renderOrder=7
    const b=mesh(glass,new T.PlaneGeometry(D,H-FLOOR),windowMat,W/2*s,(H+FLOOR)/2,0);b.rotation.y=PI/2;b.renderOrder=7
    for(const y of [FLOOR,H,WATER]){
      box(fixed,s>0&&y===H?frontEdge:edge,0,y,s*D/2,W,1.5,1.7);box(fixed,edge,s*W/2,y,0,1.7,1.5,D)
    }
    for(const y of [H-4,FLOOR-10]){
      box(fixed,s>0&&y>0?frontStrip:edge2,0,y,s*(D/2-9),W-14,2.2,2.5);box(fixed,edge2,s*(W/2-9),y,0,2.5,2.2,D-14)
    }
    for(const k of [-1,1])box(fixed,edge,W/2*s,(H+FLOOR)/2,k*D/2,3,H-FLOOR,3)
  }
  // Black scrim behind the audience, brighter in four cones of haze.
  const cyc=mesh(scene,new T.CylinderGeometry(4450,4450,5500,96,1,true),shader(`
    void main(){
      float f=(.57+.32*cos(v.x*TAU_3)+.11*cos(v.x*110.))*exp(-pow(abs((wp.y-390.)/1180.),2.));
      gl_FragColor=vec4(vec3(.015,.019,.023)+vec3(.13,.14,.15)*f,1.);
    }`.replace('TAU_3','42.'),{side:T.BackSide}),0,1120,0)
  buildCrowd(scene)
  const shafts=[]
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1090
    glow(scene,0xfff8ed,x,2108,-40,870,.42)
    const shaft=mesh(scene,new T.PlaneGeometry(1280,2170),shader(`
      void main(){
       float y=clamp(v.y,0.,1.),r=abs(v.x-.5)/(.48-.425*y);
       float q=(1.-smoothstep(.35,1.,r))*(.42+.6*y)*smoothstep(.0,.115,y);
       q*=.62+.48*exp(-pow(r*2.,2.));
       q*=.8+.12*sin(v.x*70.+y*5.+time*.16)+.08*sin(v.y*9.+v.x*11.);
       gl_FragColor=vec4(1.,.967,.915,.31*q);
      }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),x,1038,-103)
    shaft.renderOrder=6;shafts.push(shaft)
  }
  batch(fixed)
  scene.add(new T.HemisphereLight(0xdce3ed,0x6b7a86,.48))
  for(const [x,y,z,c,f] of [[-1,3,1,0xfff5e4,.88],[1,1,-2,0xc9deef,.97],[0,1,4,0xe7eeff,.22]]){
    const l=new T.DirectionalLight(c,f);l.position.set(x,y,z);scene.add(l)
  }
  const spot=new T.SpotLight(0xfff1d7,1.5,2900,.53,.82,1)
  scene.add(spot,spot.target)
  const pin=new T.PointLight(0xffe7bc,1,190,1.2);scene.add(pin)
  const motes=new Float32Array(1550*3)
  for(let i=0;i<motes.length;i++)motes[i]=(Math.random()-.5)*[3800,2150,3200][i%3]+(i%3===1?880:0)
  const dust=new T.BufferGeometry();dust.setAttribute('position',new T.BufferAttribute(motes,3))
  const particles=new T.Points(dust,new T.PointsMaterial({color:0xf0ece1,size:2.4,map:soft,transparent:true,opacity:.37,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(particles)
  const refl=new T.WebGLRenderTarget(small?352:688,small?310:410,{depthBuffer:true})
  const mirror=camera.clone(), projection=new T.Matrix4()
  const water=mesh(scene,new T.PlaneGeometry(W,D,1,1),shader(`
    uniform mat4 reflMatrix;
    uniform float cut;
    uniform vec4 outlines[8];
    uniform vec2 contours[8];
    uniform sampler2D reflected;
    void main(){
     vec2 d=wp.xz-focus.xz;
     float r=length(d),t=time;
     float mask=exp(-r*.002)*smoothstep(76.,210.,r);
     float bump=sin(wp.x*.017+t)+sin(wp.z*.033-t);float wave=sin(r*.095-t*4.3+1.3*bump)*mask*(.018+.065*activity);
     vec2 p=wp.xz*.017;
     vec2 b=vec2(sin(p.y*1.3+p.x*.4+t*.72)+sin(p.x*2.4-t*1.1),cos(p.x*1.58-p.y*.81-t*.87)+cos(p.y*3.4+t*.88));
     b=b*.009+d/max(1.,r)*wave+.003*sin(p.yx*8.+t);
     vec3 N=normalize(vec3(b.x,1.,b.y)),eye=normalize(cameraPosition-wp);
     float fres=.028+.92*pow(1.-clamp(dot(N,eye),0.,1.),4.);
     vec4 q=reflMatrix*vec4(wp,1.);
     vec2 uv=q.xy/q.w*.5+.5+b*(.42+.9*fres);
     vec3 mirror=texture2D(reflected,clamp(uv,.001,.999)).rgb;
     float shimmer=.015*caustic(wp.xz*.5);
     mirror*=1.18;
     mirror+=vec3(.68,.76,.8)*shimmer;
     float hi=0.;
     for(int i=0;i<4;i++){
       vec3 ld=normalize(vec3((float(i)-1.5)*1090.,2118.,-40.)-wp);
       hi+=spec(N,eye,ld,920.)+.09*spec(N,eye,ld,90.);
     }
     hi*=1.-.59*smoothstep(.83,1.,eye.y);
     float rim=mask*smoothstep(.76,1.,sin(r*.095-t*4.3+1.3*bump))*(.023+activity*.15);
     vec3 col=mirror*vec3(.91,.966,1.02)+vec3(1.,.968,.884)*(hi*1.9+rim)+vec3(.014,.025,.031);
     // The tank surface cannot reflect across a closed body. Estimate
     // its waterline using the same open profile and rear curve as each shell.
     float clear=1.;
     for(int i=0;i<8;i++){
       vec4 track=outlines[i];
       if(track.w<1.)continue;
       vec2 axis=vec2(cos(track.z),-sin(track.z)),delta=wp.xz-track.xy;
       float u=dot(delta,axis)/track.w;
       float gap=abs(dot(delta,vec2(-axis.y,axis.x)));
       float t=clamp(u,0.,1.);
       float arch=contours[i].x*sin(3.14159265*t);
       float r=arch+(contours[i].y>.5?
        ${radius}.*sqrt(max(0.,1.-pow(t,3.15))):
        ${radius}.-${radius-outletRadius}.*pow(t,3.4));
       float edge=sqrt(max(0.,r*r-${(AXIS-WATER)**2}.));
       if(u>-.017&&u<1.)clear=min(clear,smoothstep(edge-10.,edge+5.,gap));
     }
     float look=exp(-dot(wp.xz-focus.xz,wp.xz-focus.xz)/94000.);
     gl_FragColor=vec4(col,min(.955,.36+fres*.72+hi+.10*activity*mask)*clear*(1.-.94*cut)*(1.-inspection*.67*look));
    }`,{transparent:true,depthWrite:false,uniforms:{...U,outlines:{value:immersion},contours:{value:waterline},reflMatrix:{value:projection},reflected:{value:refl.texture}}}),0,WATER,0)
  water.rotation.x=-PI/2;water.renderOrder=2
  // Reflection includes the skin and machinery. Water and glass are excluded
  // from their own reflection pass. The tank floor is seen through the surface.
  let frame=0
  return (now,target,refresh)=>{
    const height=T.MathUtils.smoothstep(camera.position.y,980,1510)
    const front=T.MathUtils.smoothstep(camera.position.z,D/2-190,D/2)
    frontStrip.opacity=1-front*(1-height)
    frontEdge.opacity=edge.opacity*frontStrip.opacity
    particles.position.set(13*Math.sin(now*.17),17*Math.sin(now*.33),8*Math.cos(now*.24))
    for(const s of shafts){
      s.rotation.y=Math.atan2(camera.position.x-s.position.x,camera.position.z-s.position.z);
      s.material.opacity=.3
    }
    pin.position.copy(U.tool.value);pin.intensity=U.lamp.value*2.5
    spot.position.copy(U.focus.value).add(V(-140,1780,115));spot.target.position.copy(U.focus.value)
    if(refresh||frame++%(small?3:2)===0){
      mirror.position.copy(camera.position);mirror.position.y=2*WATER-camera.position.y
      mirror.up.set(0,-1,0)
      mirror.lookAt(target.x,2*WATER-target.y,target.z)
      mirror.projectionMatrix.copy(camera.projectionMatrix)
      mirror.updateMatrixWorld(true);projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      water.visible=floor.visible=glass.visible=fixed.visible=false
      renderer.setRenderTarget(refl);renderer.render(scene,mirror);renderer.setRenderTarget(null)
      water.visible=floor.visible=glass.visible=fixed.visible=true
    }
    renderer.render(scene,camera)
  }
}
