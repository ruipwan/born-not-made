// Lineage. A shared servo meters two rolled pressure sleeves.
// Local dimensions below are millimetres. Only the public pose uses metres.
// The actuators pivot about a fixed cross-shaft. No support translates with the child.
export function makeRam(T,parent,materials,kind) {
  const mm=.001, pi=Math.PI, v=(x,y,z)=>new T.Vector3(x,y,z)
  const palette={}
  for(const [name,hex,rough,metal,alpha=1] of [
    ['Satin',0xbcbcbc,.35,.68],['Metal',0xe6e6e6,.22,.83],
    ['Black',0x343434,.36,.35],['Rubber',0x171717,.73,.01],
    ['White',0xdddddd,.46,.075],['Board',0x464646,.52,.25],
    ['Clear',0xdedede,.29,.06,.38]
  ]){
    const mat=new T.MeshStandardMaterial({color:hex,roughness:rough,metalness:metal,
      transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,side:alpha<1?T.DoubleSide:T.FrontSide})
    mat.name=name
    palette[name]=mat
  }
  // Bake the rigid pieces into one indexed mesh per moving part and material.
  // Scaled members are always at leaves; all rotating joints remain orthogonal.
  const buckets=new Map()
  function group(p,label,x=0,y=0,z=0){
    const g=new T.Group()
    g.name=label;g.position.set(x*mm,y*mm,z*mm)
    p.add(g);buckets.set(g,{})
    return g
  }
  function bake(g,mat,geo,x=0,y=0,z=0) {
    const part=buckets.get(g)
    const a=part[mat]??={v:[],n:[],uv:[],i:[]}
    const shift=a.v.length/3
    const {position:p,normal:n,uv}=geo.attributes
    for(let k=0;k<p.count;k++){
      a.v.push((x+p.getX(k))*mm,(y+p.getY(k))*mm,(z+p.getZ(k))*mm)
      a.n.push(n.getX(k),n.getY(k),n.getZ(k))
      a.uv.push(uv?.getX(k)??0,uv?.getY(k)??0)
    }
    if(geo.index)for(const j of geo.index.array)a.i.push(shift+j)
    else for(let j=0;j<p.count;j++)a.i.push(shift+j)
    geo.dispose()
  }
  const rod=(g,m,x,y,z,r,h,axis='x',N=24,r2=r)=>{
    const a=new T.CylinderGeometry(r2,r,h,N)
    if(axis==='x')a.rotateZ(-pi/2)
    if(axis==='z')a.rotateX(pi/2)
    bake(g,m,a,x,y,z)
  }
  const box=(g,m,x,y,z,w,d,h)=>bake(g,m,new T.BoxGeometry(w,d,h),x,y,z)
  function plate(g,m,x,y,z,w,d,h,r,axis='z',fillet=.35){
    const a=w/2-fillet,b=d/2-fillet,c=Math.min(a,b,r-fillet)
    const points=[]
    for(let k=0;k<4;k++)for(let i=0;i<=6;i++){
      const theta=(k+i/6)*pi/2
      const cx=(k===0||k===3?1:-1)*(a-c),cy=(k<2?1:-1)*(b-c)
      points.push(new T.Vector2(cx+c*Math.cos(theta),cy+c*Math.sin(theta)))
    }
    const s=new T.Shape(points)
    const h0=h-2*fillet
    const o=new T.ExtrudeGeometry(s,{depth:h0,bevelEnabled:true,bevelSegments:2,
      bevelThickness:fillet,bevelSize:fillet,curveSegments:3})
    o.translate(0,0,-h0*.5)
    if(axis==='x')o.rotateY(pi/2)
    if(axis==='y')o.rotateX(-pi/2)
    bake(g,m,o,x,y,z)
  }
  function pipe(g,m,points,r,steps=14){
    const path=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    bake(g,m,new T.TubeGeometry(path,steps,r,9,false))
  }
  // Lathed cross-section about the forward axis. Keep the two ends open
  // where they disappear into the pressure ferrules.
  function sleeve(g,m,y,sections){
    const o=new T.LatheGeometry(sections.map(([x,r])=>new T.Vector2(r,x)),28)
    bake(g,m,o.rotateZ(-pi/2),0,y,0)
  }
  const chassis=group(parent,'Pneumatic head / metering cradle')
  const reel=group(parent,'Pneumatic head / common reel',-208,0,194)
  const rotor=group(parent,'Pneumatic head / drive wheel',-208,0,132)
  const trunnion=group(parent,'Pneumatic head / yoke',-111,0,231)
  const tubes=group(trunnion,'Pneumatic head / everting membranes',74)
  const end=group(trunnion,'Pneumatic head / pressure cuffs')
  const pads=group(parent,'Pneumatic head / contact faces')
  plate(chassis,'Black',-194.5,0,88.5,147,132,5,9)
  plate(chassis,'Satin',-194.5,0,92.4,144,129,3.2,8)
  rod(chassis,'Satin',-208,0,132,20,109,'y',32)
  rod(chassis,'Black',-208,0,132,20.6,79,'y',32)
  for(let k=-3;k<=3;k++)rod(chassis,'Satin',-208,k*10.5,132,21.5,1.25,'y')
  rod(reel,'Metal',0,0,0,6,146,'y')
  rod(rotor,'Metal',0,0,0,4.3,146,'y')
  rod(trunnion,'Metal',0,0,0,5.5,127,'y')
  for(const s of [-1,1]){
    const y=s*32,l=s*58
    for(const x of [-252,-135]){
      rod(chassis,'Rubber',x,s*53,94.4,4.5,1,'z',16)
      rod(chassis,'Metal',x,s*53,95.6,3,2,'z',16)
      rod(chassis,'Rubber',x,s*53,96.7,1.5,.3,'z',6)
    }
    // A bearing tower and a forward fork, joined to the pressure bed.
    plate(chassis,'Satin',-208,l,153,36,118,5,12,'y')
    for(const z of [194,132]){
      rod(chassis,'Black',-208,s*61,z,12.8,3.8,'y')
      rod(chassis,'Satin',-208,s*63,z,9.8,2,'y')
    }
    const fork=new T.Shape()
    fork.moveTo(-168,94);fork.lineTo(-136,94);fork.lineTo(-108,220)
    fork.quadraticCurveTo(-97,226,-102,236)
    fork.quadraticCurveTo(-108,248,-121,237)
    fork.lineTo(-154,162);fork.lineTo(-168,94)
    const support=new T.ExtrudeGeometry(fork,{depth:5,curveSegments:4,bevelEnabled:false})
    support.rotateX(pi/2)
    bake(chassis,'Satin',support,0,l+2.5,0)
    rod(chassis,'Black',-111,s*61,231,8.2,3,'y')
    rod(chassis,'Metal',-111,s*64,231,5.3,2,'y',18)
    rod(chassis,'Rubber',-111,s*65.2,231,2,.45,'y',6)
    // Pressure accumulator, isolator, and flexible supply into the hollow axle.
    rod(chassis,'Black',-147,y,97,16,6,'z')
    rod(chassis,'Satin',-147,y,123,14,48,'z')
    for(const z of [103,141])rod(chassis,'Metal',-147,y,z,14.9,2.5,'z')
    rod(chassis,'Black',-147,y,149,10,6,'z')
    rod(chassis,'Metal',-147,y,154,5,7,'z',6)
    // A through-fitting takes the hose across the cheek of the fork.
    pipe(chassis,'Rubber',[[-147,y,157],[-146,y,173],[-137,s*39,184],
      [-134,s*48,187],[-134,s*53,187]],2.25,10)
    rod(chassis,'Black',-134,l,187,4.6,12,'y',16)
    for(const j of [-1,1])rod(chassis,'Metal',-134,l+j*4.2,187,5.15,2.8,'y',6)
    pipe(chassis,'Rubber',[[-134,s*64,187],[-134,s*70,189],
      [-130,s*73,203],[-123,s*73,222],[-111,s*72,231],[-111,s*65,231]],2.25)
    // A flat wound tape turns to the pressure head. It rolls over the
    // trunnion, so its feed point stays at the same world height.
    rod(reel,'White',0,y,0,36.6,45,'y',44)
    for(const j of [-1,1]){
      rod(reel,'Clear',0,y+j*23.75,0,39,2,'y',40)
      rod(reel,'Black',0,y+j*25,0,14,2,'y')
    }
    box(chassis,'White',-161,y,230.35,94,44,.52)
    // Timing pulley faces. The mark and three lightweight recesses move
    // with the spindle, even at sub-millimetre changes in extension.
    for(const [p,r] of [[reel,17],[rotor,9]]){
      rod(p,'Black',0,s*67,0,r,6,'y',32)
      rod(p,'Satin',0,s*70.5,0,r-1.5,1.5,'y',32)
      rod(p,'Metal',0,s*73,0,4.2,4,'y',6)
      for(let j=0;j<3;j++){
        const a=j*pi*2/3,r1=r*.61
        rod(p,'Rubber',r1*Math.cos(a),s*71.35,r1*Math.sin(a),r*.133,.46,'y',12)
      }
      box(p,'White',.68*r,s*71.56,0,.32*r,.65,1)
    }
    for(const flip of [-1,1]){
      const belt=new T.BoxGeometry(1.45,5.6,62)
      belt.rotateY(flip*Math.asin(8/62))
      bake(chassis,'Rubber',belt,-208+flip*13.5,s*67,161.3)
    }
    const pin=s*32
    rod(trunnion,'Black',8,pin,0,17.4,27)
    rod(trunnion,'Metal',22,pin,0,17.85,2.7)
    rod(trunnion,'Clear',48,pin,0,16.7,50)
    rod(trunnion,'Satin',73.5,pin,0,17.05,6)
    rod(trunnion,'Black',77,pin,0,16.3,2.6)
    // The returning web is seen through the translucent housing. The outer
    // pressure sleeve unrolls in place. Only its exposed length changes.
    box(trunnion,'White',46,pin,0,53,22,1.2)
    box(tubes,'White',50,pin,0,100,19,1.2)
    sleeve(tubes,'Clear',pin,[[0,14.6],[100,14.6]])
    for(const j of [-1,1])box(tubes,'Satin',50,pin+14.38*j,0,100,.34,.8)
    rod(end,'Black',-36,pin,0,14.95,5)
    const profile=[]
    for(let k=0;k<=40;k++){
      const u=k/40,r=12.8+1.48*Math.sin(8*pi*u)-1.8*u*u
      profile.push([-34+20*u,r])
    }
    sleeve(end,'White',pin,profile)
    rod(end,'Satin',-13.5,pin,0,11.4,2.2)
    rod(end,'Black',-9,pin,0,5.6,9)
    rod(end,'Metal',0,pin,0,7.1,23,'y',24)
    for(const i of [-1,1]){
      rod(end,'Black',0,pin+i*11.6,0,4,1.8,'y',16)
      rod(end,'Metal',0,pin+i*12.7,0,2.4,1,'y',6)
    }
    // The membrane is contacted at x=0 of each pad, never by a fastener.
    for(const j of [-1,1])plate(pads,'Satin',-20.2,pin+j*9,0,22,13.5,3,5.5,'y')
    plate(pads,'Black',-10.1,pin,0,30,35,4.8,8,'x',.9)
    plate(pads,'White',-4,pin,0,36,40,8,10,'x',1.9)
  }
  for(const [part,list] of buckets){
    for(const [name,src] of Object.entries(list)){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(src.v,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(src.n,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(src.uv,2))
      geo.setIndex(src.i)
      const mesh=new T.Mesh(geo,palette[name])
      mesh.name=part.name+' / '+name
      mesh.renderOrder=name==='Clear'?6.14:5.85
      mesh.castShadow=name!=='Clear';mesh.receiveShadow=true
      part.add(mesh)
    }
  }
  buckets.clear()
  function pose({tipX,tipZ,pitch=0}){
    const x=tipX-.026*Math.cos(pitch),z=tipZ-.026*Math.sin(pitch)
    const dx=x+.111,dz=z-.231,L=Math.hypot(dx,dz)
    trunnion.rotation.y=-Math.atan2(dz,dx)
    end.position.x=L
    tubes.scale.x=(L-.110)*10
    pads.position.set(tipX,0,tipZ)
    pads.rotation.y=-pitch
    const phi=2*(L-.235)/.0366
    reel.rotation.y=phi
    rotor.rotation.y=phi*17/9
  }
  pose({tipX:.119,tipZ:.114})
  return pose
}
