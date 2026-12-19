// The reader and the sample move with the parent. SI units for transforms.
// The film is flat while the head traverses it. Its two terminal centres, not
// an angle measured on the bending jig, carry the placement information.
import {solveTip} from './reach.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
import {finishedFlex,flexContacts} from './fab-flex.mjs'
import {gaugePath} from './hybrid-laser.mjs?v=bench2'

const {min,max,abs,sin,cos,PI}=Math
const um=1e-6, mm=1e-3
const line=gaugePath()
const minX=min(...line.map(p=>p[0]))
const datumX=.045,plane=.096,centre=-.147
const start=datumX-.004,end=datumX+.027
// Lens mounted on the negative Y cheek of the wrist, behind the print stem.
// Local to PARTS.toolG (its origin is 55 mm above the retracted nozzle).
const optic=[-.028,-.013,-.036]
const tipZ=.112, height=tipZ+.055+optic[2]
const home=[.123,0,.130]
const segment=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const unit=(x)=>min(1,max(0,x))
const phase=(f,a,b)=>{
  const x=unit((f-a)/(b-a))
  return x*x*x*(10+x*(-15+6*x))
}
const cut=x=>[x-optic[0],centre-optic[1],tipZ]
const approach=[.123,-.105,.137],withdraw=[.113,-.108,.137]
export const scanEnd=.74
const stops=[
  [0,home],[.13,approach],[.29,cut(start)],[.39,cut(datumX)],
  [scanEnd,cut(end)],[.81,cut(end)],[.895,withdraw],[1,home]
]
// Pad locations remain in the unbent material frame. The fixed witness
// pair is on the nonconductive margin, outside the carbon pattern.
function layout(site){
  if(site!=='edge'&&site!=='bend')throw Error('Unknown tail layout')
  const shift=site==='edge'?9-minX-1.2:0
  const origin=datumX+mm*(shift-9)
  const pair=(x,b)=>[-b,b].map(y=>[x,centre+y,plane])
  return {origin,marks:pair(datumX,.0080),pads:pair(origin+.01155,.00455)}
}
function centreX(pair){return .5*(pair[0][0]+pair[1][0])}
function opticalCentre(q,wrist){
  // Forward model from the moving links, independent of the target.
  const [yaw,shoulder,elbow]=q,u=.150417552167292,v=.15081922954318522
  const r=.099+u*sin(shoulder)+v*cos(elbow),a=yaw+wrist
  return [-.115+r*cos(yaw)+optic[0]*cos(a)-optic[1]*sin(a),
            r*sin(yaw)+optic[0]*sin(a)+optic[1]*cos(a),
            .110+u*cos(shoulder)-v*sin(elbow)+optic[2]]
}
export function scanMotion(f,site,blocked=false){
  f=unit(f)
  const {marks,pads}=layout(site)
  const i=stops.findIndex(([t],i)=>i>0&&t>=f)
  const [a,left]=stops[i-1],[b,right]=stops[i]
  const tip=segment(left,right,phase(f,a,b))
  const {q,ext,wrist,grip,error}=solveTip(tip,0,0,0)
  const arm={q,ext,wrist,grip,error,crank:clearanceCrank(wrist)}
  const eye=opticalCentre(q,wrist),target=[eye[0],eye[1],plane]
  const scanning=f>=.29&&f<=.81
  // Swept line from the start of the traverse to the current lens X.
  // Direct seeks integrate all previously crossed features, identically
  // to playing the pass one frame at a time, without a rate dependency.
  const track=f>scanEnd?[end,centre,height]:eye
  const seen=p=>!blocked&&f>=.29&&abs(track[2]-height)<.15*mm&&
      abs(track[1]-p[1])<=.009&&start<=p[0]&&p[0]<=track[0]+um*.01
  const registered=marks.every(seen)
  const count=registered?pads.filter(seen).length:0
  const readMm=count===2?Math.round((centreX(pads)-centreX(marks))*1e5)/100:null
  const stage=f<.29?'approach':f<.39?'register':f<scanEnd?'sweep':f<.81?'read':'return'
  return {arm,eye,target,tip,datum:[datumX,centre,plane],marks,pads,stage,blocked,registered,count,
    scanning,readMm,complete:count===2,progress:f<.29?0:unit((track[0]-start)/(end-start)),
    gapMm:(eye[2]-plane)/mm}
}

// Millimetre fabrication drawings are batched by material before instancing.
// No transform of the arm, dock, chamber or nozzle is changed by the optics.
const cache=new WeakMap()
function tooling(T){
  const standard=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({
    color:new T.Color(color,color,color),roughness,metalness,side:T.DoubleSide})
  const steel=standard(.54,.27,.88),satin=standard(.39,.42,.65),titanium=standard(.18,.32,.73)
  const black=standard(.018,.53,.18),gasket=standard(.034,.69),rubber=standard(.42,.62)
  const liner=standard(.27,.55,.04),film=standard(.79,.47),carbon=standard(.009,.84)
  const brass=new T.MeshStandardMaterial({color:new T.Color(.84,.60,.29),metalness:.79,roughness:.30})
  const ink=standard(.75,.34,.2)
  const glass=new T.MeshPhysicalMaterial({color:new T.Color(.015,.021,.023),metalness:.34,
    clearcoat:1,clearcoatRoughness:.07,roughness:.10})
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  function plate(x,y,z,w,d,h,r=.18,b=.06){
    const a=w/2-b,l=d/2-b,c=min(r,a,l)
    const s=new T.Shape()
    s.moveTo(-a+c,-l);s.lineTo(a-c,-l)
    s.absarc(a-c,c-l,c,-PI/2,0,false)
    s.lineTo(a,l-c);s.absarc(a-c,l-c,c,0,PI/2,false)
    s.lineTo(c-a,l);s.absarc(c-a,l-c,c,PI/2,PI,false)
    s.lineTo(-a,c-l);s.absarc(c-a,c-l,c,PI,1.5*PI,false)
    return new T.ExtrudeGeometry(s,{steps:1,depth:h-2*b,bevelEnabled:b>0,
      bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:4}).translate(x,y,z-h/2+b)
  }
  const lathe=(p,n=44)=>new T.LatheGeometry(p.map(([r,z])=>new T.Vector2(r,z)),n).rotateX(PI/2)
  const collar=(z,r,h,hole=0,b=.055,n=44)=>lathe([
    [hole,z],[r-b,z],[r,z+b],[r,z+h-b],[r-b,z+h],[hole,z+h],[hole,z]
  ],n)
  const round=(x,y,z,r,h,n=24)=>new T.CylinderGeometry(r,r,h,n).rotateX(PI/2).translate(x,y,z)
  const wire=(points,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),36,r,10)
  const ring=(x,y,z,r,d)=>new T.TorusGeometry(r,d,7,40).translate(x,y,z)
  const merge=new Map()
  function put(m,...items){
    if(!merge.has(m))merge.set(m,[])
    merge.get(m).push(...items)
  }
  function finish(tag){
    const result=[]
    for(const [material,parts] of merge){
      const geo=new T.BufferGeometry()
      const count=parts.reduce((n,g)=>n+g.attributes.position.count,0)
      for(const key of ['position','normal']){
        const values=new Float32Array(3*count)
        let n=0
        for(const p of parts){values.set(p.attributes[key].array,n);n+=p.attributes[key].array.length}
        geo.setAttribute(key,new T.BufferAttribute(values,3))
      }
      const index=[]
      let v=0
      for(const p of parts){
        if(p.index)for(const i of p.index.array)index.push(v+i)
        else for(let i=0;i<p.attributes.position.count;i++)index.push(v+i)
        v+=p.attributes.position.count;p.dispose()
      }
      geo.setIndex(index)
      const m=new T.Mesh(geo,material)
      m.name=tag+' · '+(material===brass?'contact':material===steel?'machined':'laminate')
      m.renderOrder=6.6;m.userData.electronics=true
      m.receiveShadow=m.castShadow=true
      result.push(m)
    }
    merge.clear()
    return result
  }

  // The line imager clamps to the fixed vacuum guide. A short cable returns
  // to the underside of the wrist. Nothing is attached to the sliding cup.
  put(titanium,plate(0,0,16.1,10.8,9.0,16.6,1.32,.18))
  put(satin,plate(0,0,23.1,11,9.16,1.65,1.36),plate(0,0,9.33,11,9.14,2.1,1.28))
  put(steel,plate(0,0,24.68,10.66,8.8,.7,1.19),plate(0,0,8.61,10.91,9.17,.32,1.30))
  for(const z of [14.2,21.3]){
    put(steel,collar(z-1.18,3.33,2.36,2.35).translate(0,13,0),
      plate(0,7.5,z,3.5,6.6,2.36,.5))
    put(black,plate(0,4.87,z,4.32,.44,3.12,.15))
    for(const x of [-3.52,3.52]){
      put(steel,collar(0,.72,.24,.34,.07,22).rotateX(PI/2).translate(x,-4.47,z))
      put(black,collar(0,.328,.15,0,.01,6).rotateX(PI/2).translate(x,-4.48,z))
    }
  }
  put(gasket,plate(0,0,16.2,7.85,9.11,2.1,.34,.04))
  for(let i=0;i<4;i++)put(satin,plate(-2.28+i*1.49,-4.60,16.2,.43,.10,1.22,.046,.02))
  put(black,collar(24.91,1.71,2.3),collar(26.36,1.25,1.9))
  put(gasket,wire([[0,0,28],[0,.15,32.2],[2.8,.8,35],[8,2.5,38.1],[19,3.2,39.6],[20.8,4.4,40.4]],.77))
  put(steel,collar(0,1.87,1.75,.78).rotateX(PI/2).translate(20.8,4.52,40.4))
  put(black,collar(.15,4.40,8.05,2.66),collar(0,3.13,.42,2.30))
  put(steel,collar(.47,4.51,.37,4.07),collar(6.3,4.62,.42,4.07),
    collar(7.08,4.72,1.2,3.9),ring(0,0,.07,2.81,.073))
  put(satin,collar(2.1,4.43,3.16,4.08))
  for(let j=0;j<36;j++){
    const a=2*PI*j/36
    put(titanium,round(4.42*cos(a),4.42*sin(a),3.67,.124,2.93,6))
  }
  put(glass,lathe([[0,.045],[.76,.095],[1.86,.21],[2.34,.29],[2.58,.52],[2.58,1.2],[0,1.2]]))
  const lens=finish('Wrist reader')

  // Inner return on the compliant tail skin. The short tab is welded to
  // the wall at x = -30…-1 mm, where the inner wetted wall lies near
  // y = -173 mm. The long tongue stays outside the housing's wheel track.
  put(rubber,plate(-15.5,-4.6,-2.6,29,22.6,4.2,5,.32),
      plate(46.5,0,-1.39,119,19,2.20,4.9,.28))
  put(liner,plate(44.9,0,-3.61,119,18.75,2.57,5,.18),
      plate(-15.5,-14.68,-1.6,30,2.70,12.9,1.1,.24))
  put(rubber,plate(-15.5,-13.06,-1.28,26.75,.68,10.65,.29,.08))
  for(let j=0;j<3;j++)put(liner,plate(-20+5.1*j,-11,-.41,2.9,5.36,.86,1.28,.10))
  put(satin,plate(49,0,-.335,108,18.98,.27,2.83,.066))
  put(liner,plate(39.5,0,-.215,67,19,.10,1.9,.032))
  // The elastomer base flares inside the tail. Its outer face follows the
  // last few millimetres of the curved flank instead of floating beside it.
  const weld=plate(-15.5,-16.7,-1.6,28,3.4,11.9,1.05,.16)
  const wp=weld.attributes.position
  for(let j=0;j<wp.count;j++){
    const x=wp.getX(j),z=wp.getZ(j)
    const radius=26.74+.0034*x-.00030*x*x+.195*z
    const t=unit((-wp.getY(j)-15.0)/3.4)
    wp.setY(j,-15.0-t*(radius-15.0))
  }
  weld.computeVertexNormals();put(rubber,weld)
  // Datum marks stay fixed whether the gauge lies on the stiff strip or
  // the flexure. Their centres are 16 mm apart, outside the 14 mm film.
  for(const side of [-1,1]){
    const y=8*side
    put(black,round(45,y,-.116,1.035,.071))
    put(ink,collar(-.085,.79,.043,.42,.014).translate(45,y,0),round(45,y,-.065,.146,.034))
    for(let i=0;i<7;i++)put(ink,plate(40+i*5,side*9.06,-.105,.12,i%2?.62:.34,.058,.04,.02))
    for(const x of [-.61,102.18]){
      const y=6.0*side
      put(black,round(x,y,-.072,1.39,.21))
      put(steel,collar(.025,1.26,.54,.56,.062).translate(x,y,0))
      put(titanium,round(x,y,.179,.55,.34,6))
    }
  }
  const root=finish('Tail return')

  // Same 27.85 × 14 mm sensing film and eight parallel runs as the writing
  // cell. Level support keeps the pads normal to the optical axis.
  put(film,plate(0,0,-.084,27.85,14,.166,.5,.038))
  const points=[],indices=[]
  for(const [i,[x,y]] of line.entries()){
    const a=line[max(i-1,0)],b=line[min(i+1,line.length-1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],r=.142/Math.hypot(dx,dy)
    points.push(x-dy*r,y+dx*r,.009, x+dy*r,y-dx*r,.009)
    if(i){const j=2*i;indices.push(j-2,j-1,j,j,j-1,j+1)}
  }
  const track=new T.BufferGeometry()
  track.setAttribute('position',new T.Float32BufferAttribute(points,3))
  track.setIndex(indices);track.computeVertexNormals()
  put(carbon,track)
  for(const y of [-4.55,4.55]){
    put(black,plate(11.55,y,.015,2.63,2.94,.048,.27,.022))
    put(brass,plate(11.55,y,.060,2.50,2.80,.065,.24,.020))
    put(titanium,round(11.55,y,.098,.397,.019,32))
    put(brass,round(11.55,y,.112,.195,.014,32))
  }
  // Laminate and clamp the same two-net interposer as the bond station.
  // A clear back shows the copper contacts over the original terminal pair.
  const flex=finishedFlex(T)
  const cableX=11.55-flexContacts[0][0],endX=cableX+flexContacts[2][0]
  flex.position.set(cableX,0,.283)
  flex.rotation.x=PI
  const back=flex.children.find(c=>c.name.includes('Polyimide'))
  back.material.transparent=true;back.material.opacity=.31
  back.material.depthWrite=false;back.renderOrder=12
  for(const [x,y] of flexContacts.slice(0,2))put(brass,
    plate(x+cableX,y,.153,1.94,2.04,.127,.18,.023))
  put(liner,plate(29.06,0,-.008,30.22,13.87,.316,.37,.03))
  put(black,plate(endX,0,.55,3.07,13.22,.53,.18,.056))
  put(satin,plate(endX,0,.97,3.4,13.8,.34,.23))
  for(const side of [-1,1]){
    put(steel,collar(1.12,.86,.34,.48,.073).translate(endX,side*5.46,0))
    put(black,round(endX,side*5.46,1.23,.48,.19,6))
  }
  const strip=finish('Tail film')
  strip.push(flex)

  // Optical occlusion uses an opaque guard over the optical window. The
  // lamp paints a soft line on the work surface only, never in free space.
  put(black,plate(0,0,-.48,10.32,10.12,.82,2.48,.092),collar(-.29,4.90,1.51,4.61))
  put(satin,plate(0,-5.06,-.38,6.92,.21,.37,.075,.04))
  const cap=finish('Opaque guard')
  const rgba=new Uint8Array(64*64*4)
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const x=(i-31.5)/32,y=(j-31.5)/32
    const a=(.74*Math.exp(-140*x*x)+.21*Math.exp(-7*x*x))*(1-Math.pow(abs(y),15))
    const at=4*(64*j+i);rgba.set([255,255,255,Math.round(a*255)],at)
  }
  const texture=new T.DataTexture(rgba,64,64,T.RGBAFormat)
  texture.needsUpdate=true
  const light=new T.MeshBasicMaterial({map:texture,color:new T.Color(1.36,1.32,1.23),
    transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const stripe=new T.Mesh(new T.PlaneGeometry(5.4,18.7),light)
  stripe.renderOrder=14;stripe.userData.electronics=true
  stripe.name='Inspection light'
  return {root,lens,strip,cap,stripe}
}

export function buildScanner(T,rig,J){
  if(!cache.has(T))cache.set(T,tooling(T))
  const kit=cache.get(T)
  function group(parent,name,parts,pos,scale=1){
    const g=new T.Group();g.name=name;g.position.set(...pos)
    g.scale.setScalar(scale);parent.add(g)
    for(const o of parts)g.add(o.clone())
    return g
  }
  const reader=group(rig.PARTS.toolG,'Optical reader',kit.lens,optic,mm)
  const cap=group(reader,'Reader guard',kit.cap,[0,0,0])
  const skin=group(rig.R3.arm,'Inner tail return',kit.root,[0,centre,plane],mm)
  const strip=group(skin,'Sensing film',kit.strip,[0,0,0])
  const stripe=kit.stripe.clone()
  skin.add(stripe)
  function pose(scan,site='edge'){
    strip.position.x=layout(site).origin/mm
    cap.visible=!!scan?.blocked
    stripe.visible=!!scan?.scanning&&!cap.visible
    if(stripe.visible)stripe.position.set(scan.target[0]/mm,0,.31)
  }
  pose(null)
  return {reader,skin,pose}
}
