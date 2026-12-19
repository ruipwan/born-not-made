// The two layers are separate meshes. Their light response follows their
// own normals, so both profiles remain legible when the camera moves.
// No normal perturbation, displacement, rim geometry or screen-space lines.
const coated=new WeakSet()
function sheet(m,inside){
  const before=m.onBeforeCompile, key=m.customProgramCacheKey()
  m.bumpMap=null
  m.bumpScale=0
  m.roughness=inside?.54:.397
  if(m.isMeshPhysicalMaterial){
    m.clearcoat=inside?.055:.14
    m.clearcoatRoughness=.36
  }
  const response=`
    {
      vec3 observer=normalize(vViewPosition);
      float grazing=pow(max(0.,1.-abs(dot(normal,observer))),3.8);
      vec3 ray=inverseTransformDirection(reflect(-observer,normal),viewMatrix);
      // Broad ceiling diffusion and a soft return from behind the bath.
      float canopy=max(0.,dot(ray,normalize(vec3(-.24,-.32,.94))));
      float bounce=max(0.,dot(ray,normalize(vec3(.08,.88,.46))));
      float booth=.42*pow(canopy,4.)+.22*pow(bounce,5.);
      float transmission=clamp(gl_FragColor.a*5.,0.,1.);
      gl_FragColor.rgb+=vec3((.022+booth+.18*grazing)*${inside?'.50':'.86'});
      gl_FragColor.a=min(.74,gl_FragColor.a*(.79+.30*booth)
                              +transmission*grazing*${inside?'.18':'.34'});
    }
  `
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
      response+'\n#include <tonemapping_fragment>')
  }
  m.customProgramCacheKey=()=>key+(inside?'-lining-satin':'-skin-satin')
  m.needsUpdate=true
}

export function membraneLight(root){
  root.traverse(o=>{
    const m=o.material
    if(!o.isMesh||!m||coated.has(m))return
    switch(o.name){
      case 'Pressure film':
      case 'Inflated outer skin':
        sheet(m,false);break
      case 'Inner face':
      case 'Inner skin':
        sheet(m,true);break
      case 'Open internal webs':
      case 'Interlayer ties':
        // The clear webs are buried. Four exposed faces on each tie would
        // otherwise add up to a bright band through both sides of the arch.
        m.opacity=o.name==='Interlayer ties'?.012:.068
        m.roughness=.75
        break
      case 'Joined cuffs':
      case 'Flush end bonds':
        m.opacity=.092
        m.roughness=.55
        break
      case 'Gel line 1':
      case 'Gel line 2':
      case 'Gel passage 1':
      case 'Gel passage 2':
        m.opacity=.029
        m.roughness=.69
        break
      case 'Gel surface':
        // Leave the support medium and its volume in the simulation.
        // An index-matched clear interface should not cut across the port.
        m.opacity=.014
        m.roughness=.72
        break
      default:return
    }
    coated.add(m)
  })
}
