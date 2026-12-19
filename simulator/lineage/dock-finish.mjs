// The two shells already share a polygon ring. A closed joint has just
// one outside surface. Only the *free* end shows a rounded return and cord.
import {cutX} from './twins-shell.mjs?v=port5'

const span=.48
function seat(p,x,yaw,dz=0){
  if(!p)return 0
  // An angular error also unseats the edge furthest from the pivot.
  const mm=Math.hypot(p[0]-x,p[1],dz,.36*Math.sin((p[2]-yaw)/2))*1000
  const u=Math.min(1,mm/9)
  return 1-u*u*(3-2*u)
}

export function engagement(red,pass){
  const h=pass?.dome,ready=h?.open===1
  const parent=seat(red,span,Math.PI)
  const right=ready&&!h.lift?seat(red,h.dx+span,Math.PI):0
  const left=ready?seat(pass.tail,h.dx,0,pass.tailDz):0
  return {parent,left,right}
}

// All coordinates remain local to the part, including after a handoff.
// Evaluate distance against the actual oblique cut. Keep the gel gate
// inside the cheek independent from the continuous outside finish.
const joint=`
  varying vec3 vDock;
  uniform vec2 uSeated;
  float sideWeight(){return vDock.x < .24 ? uSeated.x : uSeated.y;}
  float edgeDistance(){
    float plane=${cutX(0).toFixed(8)}+${(cutX(1)-cutX(0)).toFixed(8)}*vDock.z;
    return abs(min(vDock.x,.48-vDock.x)-plane);
  }
  float cheek(){return .132+.022*smoothstep(-.012,.14,vDock.z);}
  float flank(){
    return max(smoothstep(cheek()-.002,cheek()-.0005,abs(vDock.y)),smoothstep(.145,.22,vDock.z));
  }
`
// Match the rounded foot and continuous oblique arch in fixed-shell.mjs.
// No fade for a gate or a moving cheek is needed on a stationary opening.
const archJoint=`
  varying vec3 vDock;
  uniform vec2 uSeated;
  float sideWeight(){return vDock.x < .24 ? uSeated.x : uSeated.y;}
  float edgeDistance(){
    float a=clamp((vDock.z+.015)/.369,0.,1.);
    float plane=.089-.342*sqrt(a)+.362*a-.042*pow(max(0.,1.-sqrt(a)/.46),2.6);
    return abs(min(vDock.x,.48-vDock.x)-plane);
  }
  float flank(){return 1.;}
`
function applyJoint(shader,state,membrane=false){
  shader.uniforms.uSeated=state
  shader.vertexShader='varying vec3 vDock;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nvDock=position;')
  shader.fragmentShader=(state.fixed?archJoint:joint)+shader.fragmentShader
  // Below the sill the seal folds back against the seated flank. Avoid
  // counting this buried reflection twice. The movable gel gate ends at
  // |y|=111.4 mm and must keep its own optical interface.
  if(membrane&&!state.fixed)shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
    float recess=sideWeight()*(1.-smoothstep(.1063,.1113,vDock.z));
    float fold=smoothstep(.1114,.120,abs(vDock.y))*(1.-smoothstep(cheek()-.0048,cheek(),abs(vDock.y)));
    gl_FragColor.a*=1.-recess*fold;
    #include <tonemapping_fragment>`)
}

// Match the normals on the two sides of the same rounded cross-section.
// The contact normal lies in the transverse plane, so rotating a tail
// through pi produces exactly the opposite end without a left/right flag.
function shoulder(shader,fixed){
  const shape=fixed?
    `float a=clamp((position.z+.015)/.369,0.,1.);
    float b=.147+a*(.170+.107*a);
    float nz=b*(.5*b-(1.-a)*(.170+.214*a))/.369;`:
    'float nz=.235*smoothstep(.243,.35,position.z)-.024*(1.-smoothstep(.19,.245,position.z));'
  shader.vertexShader='varying vec3 vFlank;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`#include <begin_vertex>
    ${shape}
    vFlank=normalMatrix*vec3(0.,position.y,nz);`)
  shader.fragmentShader='varying vec3 vFlank;\n'+shader.fragmentShader.replace(
    '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float w=flank()*sideWeight()*(1.-smoothstep(0.,.022,edgeDistance()));
    if(w>0.)normal=normalize(mix(normal,normalize(vFlank),w));`)
}

function coat(T,[outer,inner,rim,...layers],env,addWater){
  const state={value:new T.Vector2(),fixed:outer.geometry.userData.fixedPort}
  if(state.fixed)for(const w of layers){
    if(!['Corner bond','Lower rolled seam'].includes(w.name))continue
    const m=w.material,prev=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.onBeforeCompile=shader=>{
      prev.call(m,shader)
      applyJoint(shader,state)
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
        'gl_FragColor.a*=1.-.95*sideWeight();\n#include <tonemapping_fragment>')
    }
    m.customProgramCacheKey=()=>key+'-seated'
  }
  outer.renderOrder=9.1
  const surface=outer.material
  surface.envMap=env
  surface.envMapIntensity=1.5
  surface.onBeforeCompile=shader=>{
    applyJoint(shader,state,true)
    shoulder(shader,state.fixed)
    addWater(shader,{sub:.25,sss:.27,sssi:.08,line:.36,weight:"joinCoat"})
    // Transfer the tail's studio reflection into the last strip of quilt.
    const ibl=T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapIntensity','(envMapIntensity*pearl())')
    shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
      `float pearl(){return sideWeight()*flank()*(1.-smoothstep(.004,.048,edgeDistance()));}\n`+ibl)
      .replace('#include <map_fragment>',`#include <map_fragment>
        float joinCoat=pearl();
        diffuseColor=mix(diffuseColor,vec4(1.,1.,1.,.69*.36),joinCoat);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.36,joinCoat);`)
  }
  surface.customProgramCacheKey=()=>'dock-coat'
  inner.material.onBeforeCompile=shader=>{
    applyJoint(shader,state,true)
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`#include <output_fragment>
      gl_FragColor.a*=1.-sideWeight()*(1.-smoothstep(.006,.036,edgeDistance()));`)
  }
  inner.material.customProgramCacheKey=()=>'dock-inside'
  const weld=rim.material,fn=weld.onBeforeCompile
  const key=weld.customProgramCacheKey()
  weld.onBeforeCompile=shader=>{
    fn.call(weld,shader)
    applyJoint(shader,state)
    shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.a*=1.-sideWeight();\n#include <tonemapping_fragment>')
  }
  weld.customProgramCacheKey=()=>key+'-edge'
  return (a,b)=>state.value.set(a,b)
}

function cord(T,{wall,rim}){
  const state={value:new T.Vector2(),fixed:wall.geometry.userData.fixedPort}
  const m=wall.material,fn=m.onBeforeCompile
  m.onBeforeCompile=shader=>{
    fn.call(m,shader)
    applyJoint(shader,state)
    if(state.fixed){
      // Pressure cells in the white tail converge towards the rounded
      // pole. The laminate fades into the same cuff as the clear half.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float angA=atan(abs(vDock.y),vDock.z-.149);
        float landA=smoothstep(-.405,-.24,vDock.x)*(1.-smoothstep(-.088,.006,vDock.x));
        float seamA=cos(27.*angA+.4*sin(12.*vDock.x));
        vec3 webA=normalize(vec3(.0001,vDock.z-.149,-vDock.y));
        normal=normalize(normal+mat3(viewMatrix)*webA*(sign(vDock.y)*.047*landA*seamA));
        float seamB=pow(.5+.5*sin(27.*angA+.4*sin(12.*vDock.x)),13.);
        diffuseColor.rgb*=1.-.115*seamB*landA;
        roughnessFactor+=.05*landA*seamA;
      `)
    }
    shoulder(shader,state.fixed)
  }
  const edge=rim.material
  rim.material=edge.clone()
  rim.material.onBeforeCompile=edge.onBeforeCompile
  rim.material.customProgramCacheKey=edge.customProgramCacheKey
  rim.material.transparent=true
  return amount=>{
    state.value.set(amount,amount)
    rim.visible=amount<1
    rim.material.opacity=edge.opacity*(1-amount)
    rim.material.depthWrite=edge.depthWrite&&amount===0
  }
}

export function fitJoints(T,TC,PARTS,stationary,addWater){
  const env=PARTS.tail.material.envMap
  if(TC.common.shape.fixed)PARTS.tail.geometry.userData.fixedPort=true
  // Clones of earlier heads all have the same exposed right end, but
  // must not follow the live partner or a partially unfolded new head.
  for(const m of stationary.children){
    const old=m.material
    m.material=old.clone()
    m.material.clippingPlanes=old.clippingPlanes
    m.material.onBeforeCompile=old.onBeforeCompile
    m.material.customProgramCacheKey=old.customProgramCacheKey
  }
  coat(T,stationary.children,env,addWater)(1,0)
  const main=coat(T,TC.common.body.children,env,addWater)
  const child=coat(T,TC.offspring.body.children,env,addWater)
  const active=cord(T,{wall:PARTS.tail,rim:PARTS.tailRim})
  active(1)
  const mate=cord(T,TC.partner.tail),tail=cord(T,TC.tail)
  return {
    retained(skin){cord(T,skin)(1)},
    pose(red,pass,donor=null){
      const {parent,left,right}=engagement(red,pass)
      const near=donor?seat(donor,0,0):1,far=donor?seat(donor,span,Math.PI):0
      if(donor)active(Math.max(near,far))
      main(near,Math.max(parent,far))
      child(left,right)
      mate(Math.max(parent,right))
      tail(left)
    },
    fade(){
      const [o,i]=stationary.children
      const src=TC.common.outer.material
      if(o.material.map!==src.map){o.material.map=src.map;o.material.needsUpdate=true}
      o.material.opacity=src.opacity
      i.material.opacity=TC.common.inner.material.opacity
    }
  }
}
