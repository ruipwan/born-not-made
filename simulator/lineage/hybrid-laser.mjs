// Macro view of the off-tank cell. Local coordinates in millimetres, +Z up.
// The dry polymer is supported throughout. The laser patterns the resistor
// before a separate roller lays down a clear silicone protective layer.
// All geometry is sampled from f, so scrubbing never depends on frame order.
const {PI,sin,cos,min,max,hypot}=Math
const clamp=x=>max(0,min(1,x))
function ease(f,a,b){
  const u=clamp((f-a)/(b-a))
  return u*u*(3-2*u)
}

// A continuous, open, two-terminal resistor. The same material coordinates
// are mapped to the gate in the tank view. Mirroring swaps the start pad.
export function gaugePath(site='bend'){
  const sign=site==='edge'?-1:1,r=.65
  const path=[[10.65,-4.55*sign]]
  for(let i=0;i<8;i++){
    const y=-4.55+i*2*r,d=i%2?1:-1
    const x=i===7?10.65:d<0?-11.52:8.36
    path.push([x,y*sign])
    if(i<7) for(let j=1;j<=14;j++){
      const a=j*PI/14
      path.push([x+d*r*sin(a),sign*(y+r*(1-cos(a)))])
    }
  }
  return path
}

export function makeLaserCell(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,12,-12,.1,190)
  scene.background=new T.Color(0)
  camera.up.set(0,0,1)
  const vec=(...xyz)=>new T.Vector3(...xyz)
  function put(parent,obj,x=0,y=0,z=0){
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const group=(p=scene)=>put(p,new T.Group())
  const part=(p,g,m,...xyz)=>put(p,new T.Mesh(g,m),...xyz)
  const matte=(v,shine=30,spec=.16)=>new T.MeshPhongMaterial({
    color:new T.Color(v,v,v),shininess:shine,specular:new T.Color(spec,spec,spec)
  })
  const steel=matte(.24,55,.55),rim=matte(.52,60,.65)
  const wall=matte(.078,30,.3),black=matte(.018,35,.05)
  const graphite=matte(.009,12,.024),floor=matte(.034,30,.09)
  const wafer=matte(.45,30,.14),pad=matte(.72,36,.55)
  const white=new T.MeshBasicMaterial({color:0xffffff})
  function cylinder(p,m,x,y,z,r,h,rTop=r,axisY=false){
    const g=new T.CylinderGeometry(rTop,r,h,48)
    if(!axisY)g.rotateX(PI/2)
    return part(p,g,m,x,y,z)
  }
  function plate(p,m,x,y,z,w,d,h,r){
    const a=w/2,b=d/2,s=new T.Shape()
    s.moveTo(a-r,b)
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
    s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
    const bevel=min(r/3,h/5,.095)
    const g=new T.ExtrudeGeometry(s,{steps:1,depth:h-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:9})
    return part(p,g,m,x,y,z+bevel)
  }
  scene.add(new T.AmbientLight(0xffffff,.28))
  put(scene,new T.DirectionalLight(0xffffff,1.07),-15,-9,25)
  put(scene,new T.DirectionalLight(0xffffff,.83),16,18,8)
  put(scene,new T.DirectionalLight(0xffffff,.26),25,3,5)

  // A travelling reflection from the long studio light and soft contact
  // shadows. Keep these local to the dry cell so no shadow-map settings
  // or post-processing passes have to change on the tank renderer.
  const shoe={value:new T.Vector4()},nip={value:new T.Vector2()}
  function satin(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.shoe=shoe;shader.uniforms.nip=nip
      shader.vertexShader='varying vec3 macroPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n macroPoint=(modelMatrix*vec4(position,1.)).xyz;')
      shader.fragmentShader='varying vec3 macroPoint; uniform vec4 shoe; uniform vec2 nip;\n'+shader.fragmentShader.replace(
        '#include <output_fragment>',`
        vec3 p=macroPoint;
        float ramp=abs((p.x+0.8*p.y+.36*cameraPosition.x)/19.);
        float falloff=.58+.53*exp(-2.*ramp*ramp);
        float gloss=.03*exp(-68.*(ramp-.21)*(ramp-.21));
        vec3 r=reflect(-normalize(vViewPosition),normal);
        float spec=pow(max(0.,1.-abs(r.x+.32*r.z+.52)),11.);
        outgoingLight=outgoingLight*falloff+vec3(gloss+.25*spec)*smoothstep(.007,.1,length(outgoingLight));
        if(p.z<.39){
          vec2 q=p.xy-shoe.xy-vec2(.83,1.1);
          float d=p.x-nip.x-.36;
          float s=1.-.32*shoe.z*exp(-dot(q,q)/9.);
          s*=1.-.56*nip.y*exp(-d*d/1.6);
          vec2 t=vec2(p.x-11.66,abs(p.y)-4.55);
          s*=1.-.59*shoe.w*exp(-dot(t,t)/.3);
          outgoingLight*=s;
        }
        #include <output_fragment>`)
    }
  }
  for(const finish of [steel,rim,wall,black,wafer,pad,floor])satin(finish)

  // Rigid vacuum chuck, recessed side rails and four machined fasteners.
  plate(scene,black,0,0,-4,40,23,1.9,2.2)
  plate(scene,steel,0,0,-2.1,39,22,.22,2.05)
  plate(scene,wall,0,0,-1.88,39,22,1.76,2.05)
  plate(scene,floor,0,0,-.12,31,16.8,.12,.95)
  const dotGeo=new T.CircleGeometry(.15,12)
  const holes=new T.InstancedMesh(dotGeo,graphite,94),m=new T.Matrix4()
  let n=0
  for(const s of [-1,1]){
    for(let i=-14;i<=14;i++)holes.setMatrixAt(n++,m.makeTranslation(i,7.75*s,.009))
    for(let i=-7;i<=7;i++)holes.setMatrixAt(n++,m.makeTranslation(14.8*s,i,.009))
    for(const side of [-1,1]){
      const x=17.34*s,y=8.73*side
      cylinder(scene,black,x,y,-.11,1.16,.052)
      cylinder(scene,steel,x,y,-.056,.87,.067)
      const slot=part(scene,new T.CylinderGeometry(.395,.395,.04,6).rotateX(PI/2),black,x,y,-.015)
      slot.rotation.z=.48*s
    }
    plate(scene,black,0,9.57*s,-.12,28,.76,.1,.25)
    plate(scene,steel,0,9.57*s,-.02,27,.32,.12,.12)
  }
  holes.count=n;scene.add(holes)
  const z=.22
  plate(scene,black,0,0,0,28.12,14.25,.054,.67)
  plate(scene,wafer,0,0,.054,27.85-2*(z-.054)/5,14-2*(z-.054)/5,z-.054,.61)
  for(const s of [-1,1]){
    plate(scene,steel,11.55,4.55*s,z,2.5,2.8,.09,.27)
    plate(scene,pad,11.55,4.55*s,z+.09,2.28,2.58,.045,.17)
  }

  // Each triangle follows one patterned span. Arc length controls both
  // front speed and the optics, even when the tool rounds a hairpin.
  function resistor(site){
    const path=gaugePath(site),length=[0],positions=[],faces=[]
    for(let i=0;i<path.length;i++){
      const [x,y]=path[i],prev=path[max(0,i-1)],next=path[min(i+1,path.length-1)]
      if(i)length.push(length[i-1]+hypot(x-prev[0],y-prev[1]))
      const dx=next[0]-prev[0],dy=next[1]-prev[1],scale=.235/hypot(dx,dy)
      for(const side of [-1,1])positions.push(x-side*dy*scale,y+side*dx*scale,z+.015)
      const a=2*i
      if(i)faces.push(a-2,a,a-1,a-1,a,a+1)
    }
    const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(positions,3)
    g.setAttribute('position',pos);g.setIndex(faces)
    g.computeVertexNormals();g.computeBoundingSphere()
    const ink=part(scene,g,graphite)
    let last=0
    function advance(u){
      const l=u*length.at(-1)
      let i=1
      while(i<path.length-1&&l>length[i])i++
      const a=(l-length[i-1])/(length[i]-length[i-1])
      for(let j=0;j<6;j++){
        const k=6*i+j
        pos.array[6*last+j]=positions[6*last+j]
        pos.array[k]=positions[k-6]+a*(positions[k]-positions[k-6])
      }
      last=i
      pos.needsUpdate=true
      g.setDrawRange(0,6*i)
      return path[i].map((v,k)=>path[i-1][k]+a*(v-path[i-1][k]))
    }
    return {ink,advance}
  }
  const patterns={bend:resistor('bend'),edge:resistor('edge')}

  // The white line is a guide to the focus. No process parameters implied.
  const head=group()
  for(const [base,top,r,R,mat] of [
    [0,.25,.97,1.1,rim],[.25,.6,1.1,1.1,black],[.6,2,1.1,2.05,steel],
    [2,2.2,2.14,2.14,rim],[2.2,2.6,2.06,2.06,black],[2.6,3.8,2.25,2.25,wall],
    [3.8,4.1,2.3,2.3,rim],[4.1,4.4,2.22,2.22,black],[4.4,7.9,2.76,2.76,steel],
    [7.9,8.5,2.78,2.78,black],[8.5,70,2.72,2.72,wall]
  ])cylinder(head,mat,0,0,(base+top)/2,r,top-base,R)
  const beam=group()
  cylinder(beam,white,0,0,2.8,.045,5.6,.075)
  const glow=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,opacity:.14,blending:T.AdditiveBlending})
  cylinder(beam,glow,0,0,2.8,.07,5.6,.44)
  const flare=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float d=length(v);float a=exp(-d*9.)+1.4*exp(-d*34.)+.16*exp(-80.*abs(v.y)-7.*abs(v.x)); gl_FragColor=vec4(1.,1.,1.,a);}'
  })
  part(beam,new T.PlaneGeometry(6.6,6.6),flare,0,0,.032)
  part(beam,new T.SphereGeometry(.22,16,8),white)
  put(beam,new T.PointLight(0xffffff,1.1,2.1),0,0,.45)

  // The unwound length is conserved. Wind the remaining strip around a
  // mandrel, keeping it tangent to the supported portion at the nip.
  const roll=group(),radius=2.16,thick=.115,first=-13.8,end=9.9
  cylinder(roll,steel,0,0,0,radius,13.52,radius,true)
  for(const side of [-1,1]){
    cylinder(roll,black,0,6.95*side,0,2.22,.38,2.22,true)
    cylinder(roll,rim,0,7.31*side,0,1.13,.34,1.13,true)
    cylinder(roll,wall,0,7.98*side,0,.66,1.04,.66,true)
    plate(roll,steel,0,8.53*side,-.9,1.65,.74,36,.25)
  }
  const cover=new T.MeshPhongMaterial({
    color:0xdadada,specular:0xffffff,shininess:44,transparent:true,
    opacity:.25,side:T.DoubleSide,depthWrite:false
  })
  const N=200,foil=new T.BufferGeometry(),strip=new T.Float32BufferAttribute(new Float32Array(6*(N+1)),3),ix=[]
  for(let i=0;i<N*2;i+=2)ix.push(i,i+2,i+1,i+1,i+2,i+3)
  foil.setAttribute('position',strip);foil.setIndex(ix)
  const sheet=part(scene,foil,cover)
  sheet.frustumCulled=false
  const glimmer=matte(.58,55,.75)
  const edges=[-1,1].map(side=>part(scene,new T.BoxGeometry(1,.068,.08),glimmer,0,side*6.68,z+.094))
  function laminate(t,lift){
    const len=(end-first)*t,remaining=end-first-len
    const R=radius+thick*.5+remaining*thick/(2*PI*radius)
    const base=z+.018+thick*.5
    roll.position.set(first+len,0,base+R+lift)
    for(let i=0;i<=N;i++){
      const s=(end-first)*i/N,arc=max(0,s-len)
      const a=arc/(R-thick*arc/(4*PI*R)),r=R-thick*a/(2*PI)
      const x=first+min(s,len)+r*sin(a)
      const h=base+R-r*cos(a)+(t<1?lift:0)
      for(let j=0;j<2;j++)strip.setXYZ(2*i+j,x,j===0?-6.68:6.68,h)
    }
    strip.needsUpdate=true;foil.computeVertexNormals()
    for(const edge of edges){
      edge.scale.x=max(.001,len)
      edge.position.x=first+len/2
    }
  }
  const probes=group()
  for(const s of [-1,1]){
    const pin=group(probes)
    pin.position.set(11.55,4.55*s,0)
    cylinder(pin,rim,0,0,.56,.14,1.12,.32)
    cylinder(pin,steel,0,0,2.15,.32,2.06)
    cylinder(pin,black,0,0,3.46,.65,.56)
    cylinder(pin,rim,0,0,5.15,.76,2.82)
    cylinder(pin,wall,0,0,21.56,.86,30)
  }
  function pose(f=0,site='bend',aspect=1.8){
    f=clamp(f)
    const p=site==='edge'?patterns.edge:patterns.bend
    for(const candidate of Object.values(patterns))candidate.ink.visible=candidate===p
    const progress=clamp((f-.08)/.55),[x,y]=p.advance(progress)
    const retract=1-ease(f,0,.08)+ease(f,.63,.707)
    head.position.set(x,y,z+.016+5.6+36*retract)
    beam.position.set(x,y,z+.016)
    beam.visible=f>=.08&&f<.63
    head.visible=f<.707
    roll.visible=f>.68&&f<.945
    sheet.visible=f>.68
    const travel=ease(f,.72,.92),lift=36*(1-ease(f,.68,.72)+ease(f,.92,.945))
    if(sheet.visible)laminate(travel,lift)
    for(const edge of edges)edge.visible=travel>0
    probes.visible=f>.948
    probes.position.z=z+.135+36*(1-ease(f,.948,.984))
    shoe.value.set(x,y,1-retract,ease(f,.971,.984))
    nip.value.set(roll.position.x,max(0,1-lift/8))
    // Stay centred on the strip and let the lens ease from the entry side
    // to the contacts. The shot remains legible in a narrow WebGL viewport.
    const a=max(.35,aspect||1)
    const angle=.83+.23*ease(f,0,.54)-.29*ease(f,.55,1)
    const az=.28-.51*ease(f,.05,.97)
    const half=max(10.5,18.1/a)*(1+.095*(1-ease(f,0,.18)))
    camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half
    camera.position.set(65*sin(az)*cos(angle),-65*cos(az)*cos(angle),65*sin(angle)+1.2)
    camera.lookAt(vec(0,0,1.2));camera.updateProjectionMatrix()
    return {progress,site,laminated:travel,contact:f>=.984,focus:[x,y]}
  }
  pose()
  return {scene,camera,pose}
}
