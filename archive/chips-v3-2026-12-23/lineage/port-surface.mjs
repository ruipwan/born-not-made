// Quiet milky highlights in stretched film, darker narrow fusion lines.
// Tension and seam pitch use the same UVs as the loft, not screen space.
import {seatedOuter} from './side-landing.mjs?v=join1'
import {dock,footprint} from './port-keel.mjs?v=join1'
const {sin,cos,PI,min,max,exp}=Math
const fields=new WeakMap()
// Subsurface bond witness on the inner sheet only. This is an optical
// difference in the film, never a corrugation of the outside silhouette.
function grain(T){
  if(fields.has(T))return fields.get(T)
  const W=512,H=1536,data=new Uint8Array(4*W*H)
  let seed=310487
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let j=0;j<H;j++){
    const v=(j+.5)/H,turn=32*v,phi=turn-Math.round(turn),cell=Math.floor(turn)
    const seam=exp(-((phi/.047)**2))
    for(let i=0;i<W;i++){
      const u=(i+.5)/W,at=(j*W+i)*4,edge=min(u,1-u)
      let ramp=min(1,max(0,(edge-.055)/.069))
      ramp*=ramp*(3-2*ramp)
      const row=4*u+.5*(cell%2)
      const tie=exp(-(((row-Math.round(row))/.014)**2))
      const weld=ramp*min(1,seam+tie)
      const c=Math.round(242+(rand()+rand()-1)*13-18*weld)
      data.set([c,c,c,Math.round(213+26*weld)],at)
    }
  }
  const map=new T.DataTexture(data,W,H,T.RGBAFormat)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true;map.anisotropy=4
  fields.set(T,map)
  return map
}
export function finishWall(T,outer,inner,rim){
  Object.assign(outer.material,{roughness:.385,clearcoat:.29,clearcoatRoughness:.24})
  Object.assign(inner.material,{roughness:.55,map:grain(T)})
  rim.material.opacity=.105
}
// The contact face and two closed lower membranes share one exact
// footprint with the cut in the approach. The hollow underside stays wet.
export function fitKeel(T,body,keel,clip,lands){
  const mesh=(name,g,m,order)=>{
    const o=new T.Mesh(g,m)
    o.name=name;o.userData.keel=true;o.renderOrder=order;body.add(o)
    return o
  }
  const mat=(color,opacity,roughness)=>new T.MeshPhysicalMaterial({
    color,roughness,clearcoat:.29,clearcoatRoughness:.24,transparent:true,
    opacity,clippingPlanes:clip,depthWrite:false,side:T.DoubleSide})
  for(const k of [1,0]){
    const g=new T.BufferGeometry()
    const layer=!k&&lands?seatedOuter(keel,lands):
      {v:keel.v,i:keel.i.subarray(k*keel.outer,(k+1)*keel.outer)}
    g.setAttribute('position',new T.BufferAttribute(layer.v,3))
    g.setIndex(new T.BufferAttribute(layer.i,1))
    g.computeVertexNormals()
    const m=k?mat(0x666769,.062,.48):mat(0x737476,.227,.32)
    // The horizontal contact faces remain optically clear and are
    // part of the solid used for contact and displacement.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vShoe;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShoe=position;')
      shader.fragmentShader='varying vec3 vShoe;\n'+shader.fragmentShader.replace('#include <output_fragment>',`#include <output_fragment>
        float wall=1.-smoothstep(-.038,-.018,vShoe.z);
        float waterContact=exp(-pow(abs(vShoe.z+.045)*950.,2.));
        gl_FragColor.a*=mix(mix(.085,.90,wall),.84,smoothstep(-.01501,-.01484,vShoe.z));
        gl_FragColor.rgb+=.12*waterContact;
      `)
    }
    m.customProgramCacheKey=()=>'port-skin'
    mesh(k?'Lower lining':'Immersed double wall',g,m,6.3-k*.1)
  }
}

// A clear glass track above the outer bath, with one registered cut per
// fixed belly. The holes are part of the mesh, independent of view angle.
export function driveGlass(T,scene,tank,stride,count,bank=null){
  const {x0,x1,y0,y1}=tank
  const s=new T.Shape([new T.Vector2(x0,y0),new T.Vector2(x0,y1),new T.Vector2(x1,y1),new T.Vector2(x1,y0)])
  for(let i=0;i<count;i++)s.holes.push(new T.Path(footprint().map(([x,y])=>new T.Vector2(x+i*stride,y))))
  if(bank)for(let i=0;i<count-1;i++)s.holes.push(new T.Path(footprint().map(([x,y])=>new T.Vector2(x+i*stride+bank.x,y+bank.y))))
  const g=new T.ExtrudeGeometry(s,{depth:dock.glass,bevelEnabled:false})
  const m=new T.MeshPhysicalMaterial({color:0xd9d9d9,roughness:.32,transparent:true,opacity:.066,depthWrite:false,clearcoat:.15})
  const deck=new T.Mesh(g,m)
  deck.position.z=dock.deck-dock.glass;deck.name='Fixed glass drive surface'
  deck.renderOrder=9.04;deck.receiveShadow=true;scene.add(deck)
  return deck
}
