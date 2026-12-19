// Inspection of the fixed arch, showing the same cut, slotted tail and
// continuous rolled return as the live build. No secondary animation.

import {driveGlass} from './port-surface.mjs'
import {sharedPorts} from './twin-ports.mjs?v=port5'
import {buildSharedShell} from './twins-shell.mjs?v=port5'
import {fitJoints} from './dock-finish.mjs?v=port5'
import {driveSlot} from './drive-slot.mjs?v=pair2'

const cache=new WeakMap()
export function makeForm(T,renderer,model){
  const prior=cache.get(renderer)
  if(prior?.model===model)return prior.view
  const J=sharedPorts({...model,fixedPort:true})
  const world=new T.Scene()

  world.background=new T.Color(0x080808)
  // Local studio reflection map, generated only when this view is opened.
  const booth=new T.Scene()
  booth.background=new T.Color(0x131313)
  for(const [x,y,z,w,h,l,d] of [
  [-.7,-.5,1.7,2.7,1.2,3,.3],
  [.05,.85,.84,1.95,.4,3.6,.05],
  [.5,-1.0,.4,.08,.94,3.5,.26],
  [1.2,1.3,.8,.28,.96,5,.8],
  [-1.5,.06,.42,.74,.53,1.2,.74],
  [-.25,-.13,1.6,1.3,.09,5,.1],
  [.01,.7,-.34,1.4,.75,1,.13]]){
    const m=new T.MeshBasicMaterial({color:new T.Color(l,l,l),side:T.DoubleSide}),mesh=new T.Mesh(new T.PlaneGeometry(w,h),m)
    mesh.position.set(x,y,z)
    mesh.lookAt(0,0,0)
    mesh.rotateZ(d)
    booth.add(mesh)
  }
  const gen=new T.PMREMGenerator(renderer),env=gen.fromScene(booth,.012,.001,4).texture
  world.environment=env
  for(const p of booth.children){p.geometry.dispose();p.material.dispose()}
  gen.dispose()

  const cam=new T.PerspectiveCamera(24,5/3,.015,28)
  cam.up.set(0,0,1)
  const clayMat=(color,o)=>new T.MeshPhysicalMaterial({color,roughness:o.rough,transparent:true,opacity:o.opacity,side:o.side,depthWrite:false})
  const light=new T.HemisphereLight(0xffffff,0x999999,.19)
  world.add(light)
  for(const [x,y,z] of [[0,4,6],[-1,1,2],[2,-2,1]]){
    const l=new T.DirectionalLight(0xffffff,.18)
    l.position.set(x,y,z)
    world.add(l)
  }
  const common=buildSharedShell(T,world,J,{clayMat,clip:[]})
  common.gel.visible=false
  common.outer.material.opacity=.37
  common.inner.material.opacity=.118
  common.rim.material.opacity=.61
  common.outer.material.roughness=.334
  common.outer.material.clearcoat=.28
  common.outer.material.clearcoatRoughness=.185
  const geom=driveSlot(J.hull.tail),g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(geom.v,3));g.setIndex(geom.t);g.computeVertexNormals()
  const wall=new T.Mesh(g,new T.MeshPhysicalMaterial({color:0xffffff,roughness:.36,transparent:true,opacity:.63,depthWrite:false,envMap:env,envMapIntensity:1.32})),rim=new T.Mesh(new T.BufferGeometry(),clayMat(0xaaaaaa,{rough:.45,opacity:.45,side:T.DoubleSide}))
  wall.renderOrder=9.1
  world.add(wall)
  wall.material.onBeforeCompile=sh=>{
   sh.vertexShader='varying float localX;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalX=position.x;')
   sh.fragmentShader='varying float localX;\n'+sh.fragmentShader.replace('#include <output_fragment>','#include <output_fragment>\ngl_FragColor.a*=mix(.428,1.,smoothstep(.06,.33,-localX));')
  }
  // Use the ordinary joint shaders with the tail seated at the left port.
  // Their other attachment slots stay outside the displayed scene.
  const TC={common,offspring:{body:common.body.clone()},partner:{tail:{wall:wall.clone(),rim:rim.clone()}},tail:{wall:wall.clone(),rim:rim.clone()}}
  for(const o of TC.offspring.body.children)o.material=o.material.clone()
  for(const t of [TC.partner.tail,TC.tail])t.wall.material=t.wall.material.clone()
  // Analytic contact shading follows the two rails of the actual foot.
  const plane=new T.Mesh(new T.PlaneGeometry(38,38),new T.ShaderMaterial({
  vertexShader:`varying vec2 wpos;void main(){wpos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 wpos;
  float sq(float u){return u*u;}
  float grain(vec2 p){return fract(53.131*fract(dot(p,vec2(.06711456,.00583715))))-.5;}
  void main(){
    vec2 u=wpos;
    float y=abs(u.y);
    float x0=.047;
    float e=(u.x-x0)/(.48-2.*x0);
    float rim=.147+.013*pow(max(0.,sin(3.14159*e)),3.);
    float d=length(vec2(u.x-clamp(u.x,x0,.48-x0),y-rim+.004));
    float shadow=.8*exp(-sq((u.x-.24)/.152)-sq(y/.098));
    float belly=sq((u.x-.008)/.437)+sq((u.y+.016)/.172);
    float edge=sq((u.x+.162)/.235)+sq(u.y/.123);
    float floorLight=clamp(.142-.061*length(u),.027,.135)+.027*exp(-sq(u.x+.12)-sq(u.y-.22));
    float ground=floorLight*(1.-.76*exp(-belly*1.2))*(1.-.96*exp(-edge*1.16));
    ground*=max(.03,1.-shadow);
    float spill=0.;
    float noise=grain(gl_FragCoord.xy);
    gl_FragColor=vec4(vec3(ground+noise*.018+spill),1.);
  }`
  }))
  plane.position.z=J.tank.zf-.092;world.add(plane)
  const deck=driveGlass(T,world,{x0:-3,x1:3,y0:-3,y1:3},2.4,1)
  deck.material.opacity=.019
  const contact=new T.Mesh(new T.PlaneGeometry(.72,.54),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{},
    vertexShader:`varying vec2 xy;void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 xy;void main(){
      float shade=exp(-dot(xy*vec2(6.7,10.6),xy*vec2(6.7,10.6)));
      gl_FragColor=vec4(vec3(.0),.78*shade);}`
  }))
  contact.renderOrder=5;contact.position.set(-.17,0,J.tank.zf+.00001)
  world.add(contact)
  const dock=fitJoints(T,TC,{tail:wall,tailRim:rim},common.body.clone(),()=>{})
  // An extra pair of softbox reflections keeps the clear surface legible
  // against the dark floor. Different keys isolate these from the tank.
  for(const m of [common.outer.material,wall.material]){
   const key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-form'
   const prev=m.onBeforeCompile
   m.onBeforeCompile=sh=>{
    prev.call(m,sh)
    const gl=`
     vec3 ref=reflect(normalize(-vViewPosition),normal);
     vec3 ray=inverseTransformDirection(ref,viewMatrix);
     float fres=pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),3.);
     float strip=exp(-pow(abs(ray.y+ray.x*.34-.254)*8.,4.))*smoothstep(.3,.7,ray.z);
     float strip2=exp(-pow(abs(ray.y+ray.x*.34-.413)*80.,2.))*smoothstep(.3,.7,ray.z);
     float side=exp(-pow(abs(ray.z-.37)*2.45,4.))*exp(-pow(abs(ray.x+.214)*17.,4.));
     float side2=exp(-pow(abs(ray.z-.015)*8.,2.))*exp(-pow(abs(ray.x+.214)*1.5,8.));
     float broad=exp(-pow(abs(ray.x+.57)*4.,3.))*exp(-pow(abs(ray.z-.71)*5.,2.));
     float high=.25*broad+1.08*strip+.51*strip2+.71*side+.16*side2;
     float c=high*.64+fres*.64;
     gl_FragColor.a = min(.92,gl_FragColor.a+c*.48);
     gl_FragColor.rgb += (high*.43+fres*.32);
    `
    sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>',gl+'\n#include <tonemapping_fragment>')
   }
  }

  dock.pose([1,0,Math.PI],null,[0,0,0])
  const home=new T.Vector3(1.28,-1.19,.49)
  const focus=new T.Vector3(.08,0,.094)
  const yaw=Math.atan2(home.y,home.x)
  const pitch=Math.atan2(home.z,Math.hypot(home.x,home.y))
  function pose(aspect=5/3,azimuth=0,elevation=0){
    cam.aspect=Math.max(.1,aspect)
    const a=yaw+azimuth,h=Math.max(.065,Math.min(1.48,pitch+elevation))
    const u=Math.min(1,Math.abs(azimuth)*1.3+Math.abs(elevation)*1.9)
    focus.x=.098-.064*u*u*(3-2*u)
    const d=home.length()*Math.max(1,1.58/cam.aspect)*(1+.16*u+.37*Math.max(0,Math.sin(h)-.56)*2)
    cam.position.set(Math.cos(a)*Math.cos(h),Math.sin(a)*Math.cos(h),Math.sin(h))
    cam.position.multiplyScalar(d).add(focus)
    cam.lookAt(focus)
    cam.updateProjectionMatrix()
  }
  pose()
  const view={scene:world,camera:cam,pose,shape:common.shape,yaw,pitch}
  cache.set(renderer,{model,view})
  return view
}
