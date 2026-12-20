import {makeStudy,shots} from './bowl.mjs?v=axis1'
export function studio(canvas){
  const T=window.THREE,renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,preserveDrawingBuffer:true})
  renderer.outputEncoding=T.sRGBEncoding
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=0.86
  const world=new T.Scene(),camera=new T.PerspectiveCamera(22,1,.012,24)
  world.background=new T.Color(0x080808)
  camera.up.set(0,0,1)
  const booth=new T.Scene()
  booth.background=new T.Color(0x1a1a1a)
  for(const [x,y,z,w,h,l,d] of [
    [-.8,-.4,1.7,2.7,1.3,2.85,.35],
    [.05,.85,.84,1.95,.4,6,.05],[-.6,1,.28,2.6,.055,13,.08],[.18,-.74,.98,2.56,.045,4.65,.02],
    [.5,-1.0,.4,.11,.94,2.5,.26],
    [1.2,1.3,.8,.28,.96,5,.8],
    [-1.5,.06,.42,.74,.53,1.2,.74],
    [-.25,-.13,1.6,1.3,.09,5,.1],
    [.01,.7,-.34,1.4,.75,1,.13]]){
    const m=new T.MeshBasicMaterial({color:new T.Color(l,l,l),side:T.DoubleSide}),mesh=new T.Mesh(new T.PlaneGeometry(w,h),m)
    mesh.position.set(x,y,z);mesh.lookAt(0,0,0);mesh.rotateZ(d);booth.add(mesh)
  }
  const gen=new T.PMREMGenerator(renderer)
  world.environment=gen.fromScene(booth,.015,.001,5).texture
  for(const obj of booth.children){obj.geometry.dispose();obj.material.dispose()}
  gen.dispose()
  const light=new T.HemisphereLight(0xffffff,0x999999,.16)
  world.add(light)
  for(const [x,y,z,b] of [[0,4,6,.17],[-1,1,2,.18],[2,-2,1,.11]]){
    const l=new T.DirectionalLight(0xffffff,b);l.position.set(x,y,z);world.add(l)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(26,26),new T.ShaderMaterial({
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
    float gaussian(vec2 v){return exp(-dot(v,v));}
    void main(){
      float light=.035+.154*gaussian((p-vec2(.0,.16))*vec2(.78,1.38));
      light*=1.-.84*gaussian((p-vec2(.032,.012))*vec2(2.12,5.0));
      light*=1.-.94*gaussian((p-vec2(.221,0))*vec2(7.5,10.));
      float n=fract(53.131*fract(dot(gl_FragCoord.xy,vec2(.06711456,.00583715))))-.5;
      gl_FragColor=vec4(vec3(light+n*.013),1.);
    }`
  }))
  floor.position.z=-.061;world.add(floor)
  const map=new Map()
  function draw(kind,view,t,limit=1,orbit=[0,0,1]){
    if(!map.has(kind)){
      const m=makeStudy(T,kind);world.add(m.root);map.set(kind,m)
      // Surface scattering varies with incidence and depth. The two boundaries
      // are real separated surfaces, not a normal-map trick.
      m.root.traverse(o=>{
        if(!o.isMesh||o.material.userData.gel)return
        const a=o.material
        if(!['Skin','Tail','Lining','Clear'].includes(a.name))return
        const inner=a.name==='Lining'
        if(a.name==='Skin'||a.name==='Tail'){
          a.roughness=.205
          a.metalness=.35
        }
        a.userData.gel=true
        a.customProgramCacheKey=()=>inner?'lumen':'frost'
        a.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 surf;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurf=position;')
          shader.fragmentShader='varying vec3 surf;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
            float f=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.3);
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
            float h=smoothstep(.015,.36,surf.z);
            float lip=smoothstep(.20,.65,surf.x);
            ${inner?`
              outgoingLight*=(.225+.25*lip+.092*h);
              outgoingLight+=vec3(.006*f);
            `:`
              outgoingLight*=.404+.415*h;
              outgoingLight+=vec3(.16*f);
              diffuseColor.a*=.77+.53*f;
            `}
            outgoingLight*=1.+grain*.068;
            #include <output_fragment>
          `)
        }
      })
    }
    for(const [k,v] of map)v.root.visible=k===kind
    const m=map.get(kind),{eye,look,fov}=m.frame(view,t,limit)
    const target=new T.Vector3(...look),dir=new T.Vector3(...eye).sub(target)
    // Ease the arm close-up toward the sill only as the core approaches it.
    // Keep the camera attached to the stroke, including a low-pressure stall.
    let width= view==='front'?.97:view==='form'?1.41:1.61
    if(view==='drive'){
      const progress=Math.max(0,Math.min(1,(m.solution(limit).get(t).x-.32)/.23))
      const pull=progress*progress*(3-2*progress)
      target.x+=.068*pull
      width+=.36*pull
    }
    const len=dir.length(),a=Math.atan2(dir.y,dir.x)+orbit[0]
    const h=Math.max(-1.48,Math.min(1.55,Math.asin(dir.z/len)+orbit[1]))
    camera.position.set(Math.cos(a)*Math.cos(h),Math.sin(a)*Math.cos(h),Math.sin(h)).multiplyScalar(len).add(target)
    floor.visible=h>=.0
    camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,width/camera.aspect)*orbit[2])*180/Math.PI
    camera.updateProjectionMatrix();camera.lookAt(target)
    renderer.render(world,camera)
    return m.solution(limit).get(t)
  }
  function resize(w,h){
    renderer.setSize(w,h,false);camera.aspect=w/h
  }
  return {draw,resize,shots}
}
