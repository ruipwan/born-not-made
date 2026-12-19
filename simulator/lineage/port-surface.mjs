// Quiet milky highlights in stretched film, darker narrow fusion lines.
// Tension and seam pitch use the same UVs as the loft, not screen space.
import {dock,footprint,depth} from './port-keel.mjs'
const {sin,cos,PI,min,max,exp}=Math
const fields=new WeakMap()
function grain(T){
  if(fields.has(T))return fields.get(T)
  const W=512,H=1536,data=new Uint8Array(4*W*H),normal=new Uint8Array(4*W*H)
  let seed=310487
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const byte=f=>min(255,max(0,Math.round(f)))
  for(let j=0;j<H;j++){
    const v=(j+.5)/H,turn=32*v,phi=turn-Math.round(turn)
    const seam=exp(-((phi/.054)**2)),pressed=exp(-((phi/.118)**2))
    const cell=Math.floor(turn)
    const stitch=.5+.5*cos(2*PI*(7*v+.2))
    for(let i=0;i<W;i++){
      const u=(i+.5)/W,at=(j*W+i)*4,edge=min(u,1-u)
      let ramp=min(1,max(0,(edge-.021)/.093))
      ramp*=ramp*(3-2*ramp)
      const ends=exp(-(((edge-.028)/.005)**2))
      const grain=(rand()+rand()-1),streak=sin(v*2*PI*272+.45*sin(7*u+v*48))
      // Short offset ties, staggered on neighbouring air cells.
      const row=6.5*u+.5*(cell%2)+.38*sin(v*12+.18)
      const tie=exp(-(((row-Math.round(row))/.019)**2)-((phi/.245)**4))*ramp
      const rib=pressed*ramp,matte=ramp*seam+.62*tie+.45*ends
      const c=byte(239+grain*15+2.6*streak-67*matte-16*rib+7*stitch)
      data.set([c,c,c,byte(209+grain*11+39*matte-19*rib+8*streak)],at)
      const n=byte(198-150*rib-49*matte+grain*30+4*streak)
      normal.set([n,n,n,255],at)
    }
  }
  const field=b=>{
    const m=new T.DataTexture(b,W,H,T.RGBAFormat)
    m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
    m.generateMipmaps=true;m.needsUpdate=true;m.anisotropy=4
    return m
  }
  const map={tone:field(data),press:field(normal)}
  fields.set(T,map)
  return map
}
export function finishWall(T,outer,inner,rim){
  const {tone,press}=grain(T)
  Object.assign(outer.material,{roughness:.385,clearcoat:.29,clearcoatRoughness:.24,
    map:tone,bumpMap:press,bumpScale:.00043})
  Object.assign(inner.material,{roughness:.55,map:tone,bumpMap:press,bumpScale:.00017})
  rim.material.opacity=.55
}
// The contact face and two closed lower membranes share one exact
// footprint with the cut in the approach. The hollow underside stays wet.
export function fitKeel(T,body,keel,clip){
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
    g.setAttribute('position',new T.BufferAttribute(keel.v,3))
    g.setIndex(new T.BufferAttribute(keel.i.subarray(k*keel.outer,(k+1)*keel.outer),1))
    g.computeVertexNormals()
    const m=k?mat(0x666769,.062,.48):mat(0x737476,.227,.32)
    // Keep a fine welded outline but transmit light through both
    // faces of the landing. The cover remains in the collision mesh.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vShoe;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShoe=position;')
      shader.fragmentShader='varying vec3 vShoe;\n'+shader.fragmentShader.replace('#include <output_fragment>',`#include <output_fragment>
        float wall=1.-smoothstep(-.038,-.018,vShoe.z);
        float waterContact=exp(-pow(abs(vShoe.z+.045)*950.,2.));
        float lamina=pow(abs(sin(195.*vShoe.y+.55*sin(18.*vShoe.x))),8.);
        gl_FragColor.a*=mix(.085,1.,wall)*(.90+.18*lamina);
        gl_FragColor.rgb+=.12*waterContact;
      `)
    }
    m.customProgramCacheKey=()=>'port-skin'
    mesh(k?'Lower lining':'Immersed double wall',g,m,6.3-k*.1)
  }
  // A heat-formed return follows the nose, leaving the entire wheel
  // track flush. Its second fine line is below the first, inside the skin.
  const path=footprint()
  for(const [h,r,a] of [[.003,.00265,.48],[.009,.00084,.24]]){
    // Turn the bead down around the front arc instead of following
    // a straight deck line. It remains embedded below the glass plane.
    const pts=path.map(([x,y])=>{
      const ell=Math.max(0,Math.min(1,(Math.abs(x-.24)-.193)/.027))
      const drop=h+.016*ell
      const s=Math.sqrt(1-(drop/depth)**2)*(h<.005?.978:.993)
      return new T.Vector3(.24+(x-.24)*s,y*s,dock.deck-drop)
    })
    const c=new T.CatmullRomCurve3(pts,true)
    const geo=new T.TubeGeometry(c,480,r,10,true)
    const edge=mat(0xe3e3e3,a,.31)
    edge.onBeforeCompile=sh=>{
      sh.vertexShader='varying float vRim;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRim=abs(position.x-.24);')
      sh.fragmentShader='varying float vRim;\n'+sh.fragmentShader.replace('#include <output_fragment>',`#include <output_fragment>
        gl_FragColor.a*=mix(.015,1.,smoothstep(.190,.195,vRim));`)
    }
    edge.customProgramCacheKey=()=>'keel-weld'
    mesh('Lower rolled seam',geo,edge,7.55)
    if(h>.005)continue
    // Two return folds per end. They start within the existing cheek
    // seal and finish inside the lower hem, outside the tyre corridor.
    for(const side of [-1,1])for(const sign of [-1,1]){
      const p=(x,y,z)=>new T.Vector3(.24+side*x,y*sign,z)
      const turn=new T.CubicBezierCurve3(p(.1965,.14307,-.01466),
        p(.1897,.143,-.0159),p(.187,.1437,-.017),p(.193,.1415,-.0206))
      const stem=new T.TubeGeometry(turn,24,.00252,14,false)
      mesh('Corner bond',stem,mat(0xe3e3e3,.41,.31),7.54)
    }
  }
}

// A clear glass track above the outer bath, with one registered cut per
// fixed belly. The holes are part of the mesh, independent of view angle.
export function driveGlass(T,scene,tank,stride,count){
  const {x0,x1,y0,y1}=tank
  const s=new T.Shape([new T.Vector2(x0,y0),new T.Vector2(x0,y1),new T.Vector2(x1,y1),new T.Vector2(x1,y0)])
  for(let i=0;i<count;i++)s.holes.push(new T.Path(footprint().map(([x,y])=>new T.Vector2(x+i*stride,y))))
  const g=new T.ExtrudeGeometry(s,{depth:dock.glass,bevelEnabled:false})
  const m=new T.MeshPhysicalMaterial({color:0xd9d9d9,roughness:.32,transparent:true,opacity:.066,depthWrite:false,clearcoat:.15})
  const deck=new T.Mesh(g,m)
  deck.position.z=dock.deck-dock.glass;deck.name='Fixed glass drive surface'
  deck.renderOrder=9.04;deck.receiveShadow=true;scene.add(deck)
  return deck
}
