// Macro inspection rig. Area reflections are generated locally, including
// in the narrow phone view. The tank continues using its own optics.
export function optics(T,r){
  const booth=new T.Scene()
  booth.background=new T.Color().setRGB(.035,.035,.035)
  function panel(x,y,z,w,h,L,roll=0){
    const m=new T.MeshBasicMaterial({side:T.DoubleSide,color:new T.Color().setRGB(L,L,L)})
    const p=new T.Mesh(new T.PlaneGeometry(w,h),m)
    p.position.set(x,y,z);p.lookAt(0,0,0);p.rotateZ(roll)
    booth.add(p)
  }
  panel(-1.75,-1.2,2.2,2.4,1.15,2.90,.5)
  panel(.75,.6,2.25,3.5,.22,6,.65)
  panel(1.55,1.4,.5,.6,2.85,4.4)
  panel(1.25,-1.8,-.22,1,1.63,1.65)
  panel(-2,1.4,.01,.24,2.7,8)
  panel(-2,1.72,.01,.075,2.65,4)
  panel(.3,.2,-1.75,3.8,3.8,.29)
  const generator=new T.PMREMGenerator(r)
  const room=generator.fromScene(booth,.018,.05,10)
  for(const n of booth.children){n.geometry.dispose();n.material.dispose()}
  generator.dispose()
  const scene=new T.Scene()
  scene.environment=room.texture
  scene.background=new T.Color().setRGB(.007,.007,.007)
  const camera=new T.PerspectiveCamera(30,1,.002,1.5)
  camera.up.set(0,0,1)
  const key=new T.DirectionalLight(0xffffff,2.05),fill=new T.DirectionalLight(0xffffff,.7)
  const ambient=new T.HemisphereLight(0xffffff,0x505050,.24)
  ambient.position.set(0,0,1)
  key.shadow.mapSize.set(1024,1024)
  key.shadow.bias=-.000036
  key.shadow.normalBias=.000047
  scene.add(key,key.target,fill,fill.target,ambient)
  let focus=.16
  function look(t,offset,scale=1,soft=false){
    const target=new T.Vector3(...t)
    camera.position.copy(target).addScaledVector(new T.Vector3(...offset),scale)
    focus=camera.position.distanceTo(target)
    camera.near=Math.max(.001,focus*.045)
    camera.far=Math.max(1.05,focus*3)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    key.position.copy(target).add(new T.Vector3(soft?.48:-.14,-.5,.88))
    fill.position.copy(target).add(new T.Vector3(.42,.68,.34))
    key.target.position.copy(target);fill.target.position.copy(target)
    key.intensity=soft?1.26:1.79
    fill.intensity=soft?.48:.85
    key.castShadow=true
    const w=Math.max(.061,Math.min(.36,focus*.85))
    Object.assign(key.shadow.camera,{left:-w,right:w,top:w,bottom:-w,near:.48,far:1.65})
    key.shadow.camera.updateProjectionMatrix()
  }
  // A small circle of confusion and depth contacts keep seating tolerances
  // visible. Sample in linear light and encode only on the final pass.
  const target=new T.WebGLRenderTarget(2,2,{depthBuffer:true,
    type:r.capabilities.isWebGL2&&r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
  target.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
  target.samples=r.capabilities.isWebGL2?Math.min(4,r.capabilities.maxSamples||0):0
  const u={im:{value:target.texture},zmap:{value:target.depthTexture},size:{value:new T.Vector2()},focal:{value:1},nf:{value:new T.Vector2()}}
  const blit=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const mat=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D im,zmap;
      uniform vec2 size,nf;
      uniform float focal;
      float dist(vec2 p){
        float z=texture2D(zmap,p).r;
        return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));
      }
      float hash(vec2 a){return fract(52.982*.999*fract(dot(a,vec2(.06711056,.00583715))));}
      void main(){
        vec2 px=1./size;
        float z=dist(v),seed=hash(gl_FragCoord.xy);
        float span=min(6.5,10.*max(0.,abs(1.-focal/z)-.068))*min(1.4,size.y/620.);
        vec3 mid=texture2D(im,v).rgb;
        vec3 c=mid;float weight=1.,occ=0.;
        float r=seed*6.283;
        vec2 d=vec2(cos(r),sin(r));
        float screenRad=clamp(size.y*.0034/max(.065,z),4.,22.);
        for(int i=0;i<16;i++){
          float u=(float(i)+.5)/16.;
          vec2 q=d*px;
          vec2 uv=v+q*sqrt(u)*span;
          float w=smoothstep(-.1,.0,(dist(uv)-z)/z);
          c+=texture2D(im,uv).rgb*w;
          weight+=w;
          float rad=(.11+u*u)*screenRad;
          float a=z-dist(v+q*rad),b=z-dist(v-q*rad);
          float limit=.00004+.23*rad*z/size.y;
          float above=smoothstep(limit,limit*5.,max(a,b))*(1.-smoothstep(.0016,.009,abs(max(a,b))));
          occ+=above*smoothstep(-limit,limit*2.,a+b);
          d=mat2(-.73737,.67549,-.67549,-.73737)*d;
        }
        c=mix(mid,c/weight,smoothstep(.22,.91,span));
        c*=1.-.74*occ/16.;
        c*=1.-.16*dot(v-.5,v-.5);
        c=max(c,vec3(0.));
        c=(c*(2.28*c+.047))/(c*(2.22*c+.77)+.147);
        float l=dot(c,vec3(.24,.68,.08));
        float val=mix(12.92*l,1.055*pow(max(l,0.),.4166667)-.055,step(.0031308,l));
        val+=(seed-.5)*.012;
        gl_FragColor=vec4(vec3(val),1.);
      }`
  })
  blit.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
  function draw(){
    const size=r.getDrawingBufferSize(u.size.value)
    const ratio=Math.min(1,1800/size.x,1152/size.y)
    size.set(Math.max(1,Math.round(ratio*size.x)),Math.max(1,Math.round(ratio*size.y)))
    if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
    u.focal.value=focus
    u.nf.value.set(camera.near,camera.far)
    r.shadowMap.needsUpdate=true
    if(!r.capabilities.isWebGL2){r.setRenderTarget(null);r.render(scene,camera);return}
    r.setRenderTarget(target);r.render(scene,camera)
    r.setRenderTarget(null);r.render(blit,ortho)
  }
  return {scene,camera,look,draw}
}
