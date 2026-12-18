// Linear capture of the original bench and dry station. All shots use one lens.
// The membranes come directly from the original tank simulation.
export const printGLSL=`
uniform float printLook;
vec3 filmPrint(vec3 c,vec2 uv){
  c=clamp(c,vec3(0.),vec3(1.));
  float y=dot(c,vec3(.235,.678,.087));
  float mid=4.*y*(1.-y);
  float metallic=smoothstep(.025,.31,c.r-c.b)*smoothstep(.14,.53,y);
  float clear=smoothstep(.48,.965,y);
  vec3 pigment=mix(vec3(.011,.045,.075),vec3(.026,.205,.194),smoothstep(.022,.39,y));
  vec3 blue=vec3(.033,.037,.138)+vec3(.103,.035,.073)*smoothstep(.11,.72,y);
  pigment=mix(pigment,blue,step(.5,printLook));
  vec3 dye=mix(vec3(y),c,.72)*mix(vec3(.67,.91,1.),vec3(1.015,.991,.942),clear);
  dye+=pigment*mid*.49;
  dye=mix(dye,vec3(y)*vec3(1.01,1.,.963),smoothstep(.38,.91,y)*.79);
  dye+=vec3(.009,.028,.043)*(1.-y)*(1.-y);
  dye=mix(dye,c*vec3(1.03,.98,.93),metallic*.93);
  float side=smoothstep(.04,.99,uv.x+.35*(uv.y-.5));
  dye*=mix(vec3(.92,.976,1.04),vec3(1.,1.033,.94),side);
  dye=mix(dye,vec3(y*.994+.006),step(1.5,printLook));
  return clamp(dye,vec3(0.),vec3(1.));
}`
export const exposure=`
varying vec2 v;
uniform sampler2D plate,depthMap;
uniform vec2 pixel,limits;
uniform float focal,seconds,flatView;
float eye(vec2 q){
  float z=texture2D(depthMap,q).r;
  return limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
}
float rnd(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 fetchLight(vec2 uv){
  vec3 c=texture2D(plate,uv).rgb;
  if(!all(lessThan(abs(c),vec3(12000.))))return vec3(0.);
  return max(vec3(0.),c);
}
void main(){
  float z=eye(v);
  float grain=rnd(gl_FragCoord.xy+floor(seconds*24.)*11.);
  float bokeh=flatView>.5?0.:clamp((abs(1.-focal/z)-.037)*13.,0.,8.);
  vec3 center=fetchLight(v),sum=center,bloom=vec3(0.);
  float weights=1.,ao=0.;
  vec2 d=vec2(cos(grain*6.28),sin(grain*6.28));
  for(int i=0;i<12;i++){
    float k=(float(i)+.5)/12.;
    vec2 ring=d*pixel;
    vec2 sampleUV=v+ring*sqrt(k)*bokeh;
    float w=smoothstep(-.12,0.,(eye(sampleUV)-z)/max(.0001,z));
    sum+=w*fetchLight(sampleUV);weights+=w;
    float delta=z-eye(v+ring*(1.+k*7.));
    float h=delta/max(z,.00001);
    ao+=smoothstep(.001,.009,h)*(1.-smoothstep(.013,.07,h));
    vec3 halo=fetchLight(v+ring*(2.+33.*k*k)*vec2(1.5,1.));
    bloom+=max(vec3(0.),min(halo,vec3(4.))-vec3(.45));
    d=mat2(-.73737,.67549,-.67549,-.73737)*d;
  }
  vec3 scene=mix(center,sum/weights,smoothstep(.1,.91,bokeh));
  scene*=1.-.52*ao/12.*(1.-flatView);
  scene+=bloom*.0105;
  vec2 uv=v-.5;
  scene*=mix(.77,.89,flatView)*(1.-.63*smoothstep(.045,.53,dot(uv,uv)));
  // Shoulder for the enamel, a long low toe for the submerged surfaces.
  vec3 c=(scene*(2.22*scene+.048))/(scene*(2.2*scene+.91)+.188);
  c=1.055*pow(max(c,vec3(.0001)),vec3(.4166667))-.055;
  c=filmPrint(c,v);
  c+=(grain-.5)*.018;
  gl_FragColor=vec4(c,1.);
}`
// A planar reflection in the dark wet glass, sampled from a second camera
// below the stage. The ripple moves in the plane, not with the screen.
export const wetVertex=`
uniform mat4 mirror;
varying vec4 projected;
varying vec2 xy;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  projected=mirror*p;
  xy=p.xy;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
export const wetFragment=`
varying vec4 projected;
varying vec2 xy;
uniform sampler2D reflection;
uniform vec3 glaze;
uniform float seconds;
void main(){
  vec2 uv=projected.xy/projected.w*.5+.5;
  float t=seconds*.47;
  vec2 p=xy*34.;
  float q=sin(4.*p.y+1.8*sin(p.x*.53+t)+t);
  float ripple=q*.00089+.00041*sin(14.*p.y+sin(1.6*p.x+t)*3.-t);
  uv+=vec2(.26,1.)*ripple;
  vec3 reflected=texture2D(reflection,uv).rgb*.48;
  vec2 blur=vec2(.0008,.0028);
  reflected+=texture2D(reflection,uv+blur).rgb*.26+texture2D(reflection,uv-blur).rgb*.26;
  float shaft=exp(-pow(abs(2.8+xy.x*6.2+xy.y*2.7+sin(.22*t)-3.),2.));
  float rippleLight=pow(max(0.,q*.55+.45),6.)*pow(max(0.,sin(p.x*.7+p.y*.4+t)),2.);
  float veil=exp(-abs(p.y*.15-1.2+.33*sin(p.x*.41+t*.38)));
  vec3 top=glaze*(.024+.067*shaft+shaft*.052*rippleLight+.035*veil);
  float fade=smoothstep(.0,.15,min(uv.x,1.-uv.x))*smoothstep(.0,.12,min(uv.y,1.-uv.y));
  gl_FragColor=vec4(top+min(reflected,vec3(2.5))*.26*fade*vec3(.69,.9,.97),1.);
}`
const colors=[
  {fill:[.28,1,.78],glaze:[.068,.37,.58],key:[1,.985,.912],rim:[.43,.74,1]},
  {fill:[.71,.36,1],glaze:[.19,.18,.62],key:[.92,.957,1],rim:[.4,.62,1]},
  {fill:[.93,.97,1],glaze:[.34,.34,.34],key:[1,1,1],rim:[1,1,1]}
]
export function studio(T,r){
  let rig,index=0,focus=0
  const finishes=new Map()
  const printLook={value:0},seconds={value:0}
  const plane=new T.WebGLRenderTarget(2,2,{depthBuffer:true})
  plane.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
  const view=new T.WebGLRenderTarget(2,2,{depthBuffer:true})
  const mirrorCam=new T.PerspectiveCamera()
  const surface={
    seconds,glaze:{value:new T.Color()},mirror:{value:new T.Matrix4()},reflection:{value:view.texture}
  }
  const uniforms={
    seconds,printLook,plate:{value:plane.texture},depthMap:{value:plane.depthTexture},
    pixel:{value:new T.Vector2()},limits:{value:new T.Vector2()},focal:{value:1},flatView:{value:0}
  }
  const quad=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const stock=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:printGLSL+exposure
  })
  quad.add(new T.Mesh(new T.PlaneGeometry(2,2),stock))
  const coats={
    veil:new T.MeshPhongMaterial({color:0x92c1c2,specular:0xbdeee6,shininess:64,transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide}),
    pearl:new T.MeshPhongMaterial({color:0xf3f2df,specular:0xfffaed,shininess:46,transparent:true,opacity:.53,depthWrite:false,side:T.DoubleSide}),
    seam:new T.MeshPhongMaterial({color:0xb4cfca,specular:0xe0ffff,shininess:70,transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide})
  }
  function palette(i){
    index=i;printLook.value=i
    if(!rig)return
    const {key,fill,glaze,rim}=colors[i]
    surface.glaze.value.setRGB(...glaze)
    rig.key.color.setRGB(...key)
    rig.fill.color.setRGB(...fill)
    rig.rim.color.setRGB(...rim)
    rig.back.material.color.setRGB(...glaze).multiplyScalar(.053)
    rig.scene.background.setRGB(...glaze).multiplyScalar(.008)
    rig.laser.scene.background.setRGB(...glaze).multiplyScalar(.01)
    rig.laserLights.forEach((l,j)=>l.color.setRGB(...(j?fill:key)))
  }
  function mount(stage){
    const {scene,floor,back,liquid,shell,ceramic,graphite,aluminum,laser}=stage
    const [key,fill]=scene.children.filter(o=>o.isDirectionalLight)
    key.shadow.mapSize.set(768,768)
    const rim=new T.DirectionalLight(0xffffff,1.18)
    scene.add(rim,rim.target)
    rig={...stage,key,fill,rim,laserLights:laser.scene.children.filter(o=>o.isDirectionalLight)}
    // Preserve the fine CNC finish and the white body. Only copper uses
    // the warm end of the palette.
    ceramic.color.setRGB(.57,.59,.55);ceramic.roughness=.32;ceramic.envMapIntensity=.44
    aluminum.color.setRGB(.45,.49,.52);aluminum.roughness=.265
    graphite.color.setRGB(.026,.036,.041);graphite.envMapIntensity=.58
    shell.color.setRGB(.45,.55,.53);shell.roughness=.32
    liquid.material.opacity=.075;liquid.material.roughness=.18
    back.material=new T.MeshBasicMaterial({side:T.DoubleSide})
    floor.material=new T.ShaderMaterial({uniforms:surface,vertexShader:wetVertex,fragmentShader:wetFragment})
    palette(index)
  }
  function finish(old,name){
    if(finishes.has(old))return finishes.get(old)
    const mat=old.clone(),kind=name.split(' · ').at(-1)
    if(kind==='contact'){mat.color.setRGB(1.68,.77,.28);mat.metalness=.62}
    if(kind==='board')mat.color.setRGB(.21,.53,.49)
    if(kind==='diode')mat.color.setRGB(1.7,.67,.20)
    if(kind==='machined')mat.color.setRGB(.92,.96,.95)
    finishes.set(old,mat)
    return mat
  }
  const size=new T.Vector2(),aim=new T.Vector3()
  function wetGlass(cam,w,h){
    const {scene,floor,liquid}=rig,z=floor.position.z
    // The projected coordinates incorporate both camera and surface tilt.
    mirrorCam.copy(cam)
    mirrorCam.position.z=2*z-cam.position.z
    cam.getWorldDirection(aim);aim.z*=-1;aim.add(mirrorCam.position)
    mirrorCam.up.set(0,0,-1);mirrorCam.lookAt(aim);mirrorCam.updateMatrixWorld(true)
    surface.mirror.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
    view.setSize(Math.max(1,Math.round(.34*w)),Math.max(1,Math.round(.34*h)))
    floor.visible=false;liquid.visible=false
    r.setRenderTarget(view);r.render(scene,mirrorCam)
    floor.visible=true;liquid.visible=true
  }
  function draw(scene,cam,S){
    const laser=S.k==='laser'
    r.getDrawingBufferSize(size)
    const scale=Math.min(1,1800/size.x,1080/size.y)
    const w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale))
    if(!laser){
      const {key,fill,rim,back,floor}=rig
      focus=cam.position.distanceTo(key.target.position)
      key.intensity*=.82;fill.intensity*=1.43
      rim.target.position.copy(key.target.position)
      rim.position.copy(key.target.position).add(aim.set(-.48,.42,.21))
      // A low black horizon keeps the silhouette legible.
      back.position.z=.239
      if(floor.visible)wetGlass(cam,w,h)
    }
    r.shadowMap.needsUpdate=true
    if(!r.capabilities.isWebGL2&&!r.extensions.has('WEBGL_depth_texture')){
      r.setRenderTarget(null);r.render(scene,cam);return
    }
    plane.setSize(w,h)
    uniforms.pixel.value.set(1/w,1/h);uniforms.limits.value.set(cam.near,cam.far)
    uniforms.flatView.value=laser?1:0;uniforms.focal.value=laser?1:focus
    r.setRenderTarget(plane);r.render(scene,cam)
    r.setRenderTarget(null);r.render(quad,lens)
  }
  return {coats,mount,palette,finish,draw,clock:t=>{seconds.value=t}}
}
