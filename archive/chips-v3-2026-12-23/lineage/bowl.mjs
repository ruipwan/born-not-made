import {makeFour} from './arm-four.mjs?v=print1'
import {mount} from './nozzle.mjs?v=print1'
import {planFilm,drawFilm} from './membrane.mjs?v=print1'
const cx=.24
function profile(kind){
  const b=kind==='Bowl'
  return {b,L:b?.310:.299,dz:b?.133:.107,n:b?2.55:3.18,z0:.031}
}
const PI=Math.PI, mix=(a,b,u)=>a+(b-a)*u, smooth=t=>(t=Math.max(0,Math.min(t,1)),t*t*(3-2*t))
export const shots=[
  {kind:'Bowl',view:'intro',name:'01  /  Bowl',seconds:3},
  {kind:'Bowl',view:'tail',name:'02  /  Tail seat',seconds:3},
  {kind:'Bowl',view:'print',name:'03  /  Four-axis printing',seconds:40},
  {kind:'Bowl',view:'close',name:'04  /  Membrane detail',seconds:10},
  {kind:'Pink',view:'intro',name:'05  /  Raised aperture',seconds:3},
  {kind:'Pink',view:'print',name:'06  /  Four-axis printing',seconds:40},
  {kind:'Pink',view:'close',name:'07  /  Membrane detail',seconds:10}
]
export function makeStudy(T,kind='Bowl'){
  const {b,L,dz,n,z0}=profile(kind)
  const root=new T.Group()
  function group(parent,name){const g=new T.Group();g.name=name;parent.add(g);return g}
  const shell=group(root,kind),full=group(shell,'Enclosure'),half=group(shell,'Section'),
    tail=group(root,'Tail assembly'),fair=group(tail,'Fairing'),split=group(tail,'Split fairing'),
    power=group(tail,'Drive'), print=group(root,'Membrane printing')
  function material(name,hex,rough=.41,metal=.05,opacity=1,side=T.DoubleSide){
    const m=new T.MeshStandardMaterial({color:hex,metalness:metal,roughness:rough,opacity,transparent:opacity<1,
      depthWrite:opacity===1,side})
    m.name=name
    return m
  }
  const skin=material('Skin',0xbababa,.29,.15,.38,T.FrontSide),
    inside=material('Lining',0x434343,.38,.18,.71,T.FrontSide),
    cover=material('Tail',0xd3d3d3,.31,.12,.47,T.FrontSide),
    joint=material('Satin',0x727272,.38,.56), edge=material('Film',0x737373,.33,.32),
    lining=material('Lining',0x595959,.39,.13,.71,T.FrontSide),
    soft=material('Rubber',0x232324,.48,.04),black=material('Black',0x303031,.38,.39),
    silver=material('Metal',0xdadada,.25,.79), board=material('Board',0x424242,.42,.18),
    milky=material('Clear',0xdadada,.22,.15,.39,T.FrontSide)
  function add(parent,name,geo,mat,order=0){
    const m=new T.Mesh(geo,mat)
    m.name=name;m.renderOrder=order;parent.add(m)
    return m
  }
  // Ring surfaces share exact seam vertices, including the two ends of each cut.
  function loft(parent,name,f,M,N,mat,order=0,flip=false,angle=2*PI,pole=false){
    const v=[],ix=[],uv=[],wrap=angle===2*PI,stride=N+ +!wrap
    const vid=(i,j)=>pole&&i===M?M*stride:i*stride+(j%stride)
    for(let i=0;i<=M;i++)for(let j=0;j<(pole&&i===M?1:stride);j++){
      v.push(...f(i/M,angle*j/N));uv.push(i/M,j/N)
      if(i===M||j===N)continue
      const a=vid(i,j),b=vid(i+1,j),c=vid(i+1,j+1),d=vid(i,j+1)
      if(b!==c)ix.push(a,b,c)
      ix.push(a,c,d)
    }
    if(flip)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]]
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
    return add(parent,name,g,mat,order)
  }
  // Two physical faces. The raised forward sill is a full annulus, never a
  // pair of side strips. All centerline contact points use the solver profile.
  function surface(t,a,inner){
    const c=Math.cos(a),s=Math.sin(a),h=(1+c)*.5,w=1-h, u=Math.abs(2*t-1)
    const zTop=inner?.355:.368, zBottom=inner?z0:.016, span=inner?.193:.207
    let x,y,z
    if(t>=.5){
      const reach=b?(L+.082*h-.029*s*s):(L-.092*h-.024*s*s)
      x=cx+u*(reach+(inner?0:(b?.008:.014)*w))
      if(!b&&!inner)x+=.086*u*(1-u*u)*w
      const bottom=zBottom+((inner?z0+dz:z0+dz-.010)-zBottom)*u**n
      const top=zTop+(b?.005:-.008)*u*u
      z=mix(bottom,top,h)-s*s*(.013+(b?.014:.024)*u*u)
      y=s*mix(span,inner?.158:.170,u*u)*(1-.084*c)
    }else{
      // The rear seam runs diagonally, leaving room for the drive inside the
      // tail. Both pressure membranes land on this same keyed surface.
      x=cx-u*(.226+.145*h-.019*s*s+(inner?.002*w:0))
      const bottom=zBottom+(inner?.025:.001)*smooth(u)
      z=mix(bottom,zTop+(b?.005:-.008)*smooth(u),h)-s*s*(.013+.003*u*u)
      y=s*mix(span,inner?.172:.186,smooth(u))*(1-.084*c)
    }
    // Continuous ventral fairing. Both sides and the base are triangles
    // of ONE surface. The hidden ballast never crosses the membrane.
    if(!inner && c<0){
      const q=((x-.238)/.224)**2+(y/.171)**2
      if(q<1)z-=.077*(1-q)**2.55*(1+1.07*q)
    }
    // A broad crown meets the existing front cut with zero extra slope.
    // The upper membrane gives fixed-length elbow links their swept volume.
    const lift=t<=.5?.036:.036*(1-Math.pow(u,3))**2
    z+=lift*h*h
    y+=.014*s*(t<=.5?1:(1-u**3)**2)
    if(t>=.5 && b)z+=.005*h*u**2*(1-u*u)
    return [x,y,z]
  }
  const outer=(u,a)=>surface(u,a,false),inner=(u,a)=>surface(u,a,true)
  const bridge=(A,B,end)=>(t,a)=>A(end,a).map((x,j)=>mix(x,B(end,a)[j],t))
  // Tail cover and liner share their first loop with the head. The nose
  // closes on one common pole per face. No collar projects outside the skin.
  function hood(t,a,inner){
    const [x0,y0,z0]=surface(0,a,inner), c=Math.cos(a),u=t*PI/2
    const s=Math.sin(u),r=Math.cos(u)
    const x=mix(x0,inner?-.457:-.471,s)
    const zTip=.127
    const bottom=(1-c)*.5
    const bias=inner?-.013*bottom*smooth(s/.40)*(1-s):0
    return [x,y0*r*(1-.105*s*s),zTip+(z0-zTip)*r-.047*s*s*r+bias]
  }
  const back=(u,a)=>hood(u,a,false),backIn=(u,a)=>hood(u,a,true)
  // Each wall terminates in its own film at the cut. The space between
  // them stays hollow even at the deep ventral chamber.
  const weld=material('Gel',0xbebebe,.38,.15,.132,T.DoubleSide)
  const edgeLine=material('Film',0xe0e0e0,.26,.33)
  const web=material('Gel',0x999999,.39,.05,.056,T.DoubleSide)
  function section(parent,A,B,N,label){
    for(const k of [0,1]){
      const ang=k*PI
      for(const [first,other,id] of [[A,B,' outer'],[B,A,' inner']]){
        const line=(u,t)=>{
          const a=first(u,ang),b=other(u,ang),r=Math.min(.38,.00155/Math.max(1e-5,Math.hypot(...b.map((x,i)=>x-a[i]))))
          return a.map((x,i)=>mix(x,b[i],r*t))
        }
        loft(parent,label+(k?' keel':' crown')+id,line,N,1,edgeLine,1,false,1)
      }
    }
  }
  // The bonded runs sit between intact skins, never on the exterior.
  // Short breaks in the webs leave an interconnecting air manifold.
  function welds(parent,A,B,aft,sec){
    const run=[],faces=[],veil=[],iv=[]
    function strip(pos,tri,U,n){
      const offset=pos.length/3
      for(let i=0;i<=n;i++){
        pos.push(...U(i/n,-1),...U(i/n,1))
        const k=offset+i*2
        if(i<n)tri.push(k,k+1,k+2,k+2,k+1,k+3)
      }
    }
    const count=56
    for(let j=0;j<(sec?count/2:count);j++){
      const angle=(j+.5)*PI*2/count
      const z=Math.cos(angle)
      if(z<-.48)continue
      const start=aft?.016:.028
      const end=aft?.785:.978
      for(let i=0;i<(aft?4:7);i++){
        const l=(aft?4:7)
        const m=(j%2?.4:0)
        const p=(i+m)/l,q=Math.min(.998,(i+.92+m)/l)
        if(p>=q)continue
        const u=t=>mix(start,end,mix(p,q,t))
        const line=(t,a,blend)=>{const x=A(u(t),a),y=B(u(t),a);return x.map((v,k)=>mix(v,y[k],blend))}
        strip(run,faces,(t,b)=>line(t,angle+b*.0045,.14),10)
        strip(veil,iv,(t,b)=>line(t,angle,b>0?.14:.96),10)
      }
    }
    for(const [name,p,i,m] of [['Film welds',run,faces,weld],['Interlayer ties',veil,iv,web]]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals()
      add(parent,name,g,m,1.6)
    }
  }
  for(const sec of [false,true]){
    const p=sec?half:full, q=sec?split:fair, an=sec?PI:PI*2, N=sec?72:144
    loft(p,kind+' skin',outer,140,N,skin,3,false,an)
    loft(p,kind+' lining',inner,140,N,inside,1,true,an)
    loft(p,kind+' sill',bridge(outer,inner,1),1,N,edge,0,false,an)
    loft(p,kind+' socket',bridge(inner,outer,0),1,N,joint,0,false,an)
    loft(q,kind+' cover',back,64,N,cover,3,true,an,true)
    loft(q,kind+' liner',backIn,64,N,lining,1,false,an,true)
    loft(q,kind+' landing',bridge(back,backIn,0),1,N,joint,0,false,an)
    welds(p,outer,inner,false,sec)
    welds(q,back,backIn,true,sec)
    if(sec){section(p,outer,inner,140,'Bowl');section(q,back,backIn,64,'Cover')}
  }
  // Continue both skins around the underside in the oblique work cut.
  const lower=group(shell,'Lower return'), aft=group(tail,'Lower tail')
  const bowlTop=group(shell,'Plan cut'), aftTop=group(tail,'Tail plan cut')
  for(const [P,Q,angle,span,N] of [[lower,aft,PI,PI*22/72,22],[bowlTop,aftTop,PI*.5,PI,72]]){
    const shift=f=>(u,a)=>f(u,angle+a)
    loft(P,'Work skin',shift(outer),140,N,skin,3,false,span)
    loft(P,'Work lining',shift(inner),140,N,inside,1,true,span)
    loft(P,'Work sill',shift(bridge(outer,inner,1)),1,N,edge,0,false,span)
    loft(P,'Work socket',shift(bridge(inner,outer,0)),1,N,joint,0,false,span)
    loft(Q,'Work cover',shift(back),64,N,cover,3,true,span,true)
    loft(Q,'Work liner',shift(backIn),64,N,lining,1,false,span,true)
  }
  function block(p,name,x,y,z,w,d,h,mat){
    const m=add(p,name,new T.BoxGeometry(w,d,h),mat);m.position.set(x,y,z);return m
  }
  function round(p,name,x,y,z,r,h,axis,mat,N=48){
    const g=new T.CylinderGeometry(r,r,h,N)
    if(axis==='x')g.rotateZ(-PI/2)
    if(axis==='z')g.rotateX(PI/2)
    const m=add(p,name,g,mat)
    m.position.set(x,y,z);return m
  }
  function pod(p,name,x,y,z,w,d,h,mat,order=0){
    const g=new T.SphereGeometry(1,64,36)
    g.scale(w,d,h)
    const m=add(p,name,g,mat,order);m.position.set(x,y,z);return m
  }
  // The ballast is fixed between the skins and remains below the inner ramp.
  const base=group(root,'Ballast')
  const weight=material('Carbon',0x171717,.58,.08)
  // Ballast subdivided into cells and held in a closed double-wall keel.
  for(let i=-2;i<=2;i++){
    const u=i*.034
    round(base,'Keel cell',.238+u,0,-.006,.015,.109,'y',weight)
    for(const j of [-1,1]){
      round(base,'Keel terminal',.238+u,j*.055,-.006,.013,.002,'y',joint)
      round(base,'Keel bus',.238+u,j*.0565,-.006,.0055,.001,'y',silver)
    }
  }
  for(const j of [-1,1])block(base,'Battery busbar',.238,j*.0575,-.006,.143,.001,.005,joint)
  for(const x of [.18,.295]){
    const h=x<cx?z0+.025*smooth((cx-x)/.228):z0+dz*((x-cx)/L)**n
    block(base,'Suspension',x,0,(h+.011)/2,.007,.014,h-.011+.00015,black)
  }
  block(base,'Cell mount',.238,0,.010,.17,.103,.002,black)
  // Flush magnetic pads on the annular mating surfaces. They are shown
  // only when separated to avoid drawing two identical faces at contact.
  const bonds=group(root,'Tail joint'),lands=group(tail,'Matched lands')
  for(let j=0;j<8;j++){
    const a=2*PI*(j+.5)/8, seam=bridge(inner,outer,0)
    const v=(t,a)=>new T.Vector3(...seam(t,a))
    const ax=v(1,a).sub(v(0,a)),ay=v(.5,a+.0002).sub(v(.5,a-.0002))
    const N=ax.cross(ay).normalize()
    for(const [sign,parent] of [[1,bonds],[-1,lands]]){
      const contact=round(parent,'Embedded catch',0,0,0,.0035,.0006,'z',sign===1?soft:silver,24)
      contact.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),N)
      contact.position.copy(v(.5,a)).addScaledVector(N,sign*.00028)
    }
  }
  // Same eight hinge pins, open yoke, wheel chassis and folding crank as
  // the original four-axis machine. No translation or scaling of its base.
  const axis=group(power,'Fixed arm base')
  axis.position.set(...mount)
  const rig=makeFour(T,axis)
  const post=group(power,'Bulkhead')
  // Take heights from the actual triangulated liner. Each pillar ends at the
  // same cut as the shell and has a small embedded anchorage in the inner film.
  const bay=[full.getObjectByName(kind+' lining'),fair.getObjectByName(kind+' liner')]
  const ray=new T.Raycaster()
  function floorZ(x,y){
    ray.set(new T.Vector3(x,y,.145),new T.Vector3(0,0,-1))
    return ray.intersectObjects(bay,false)[0].point.z
  }
  const [mx,my,mz]=mount
  for(const sign of [-1,1]){
    block(post,'Seat',mx+.005,my+sign*.065,mz-.022,.161,.018,.004,black)
    block(post,'Wheel seat',mx+.005,my+sign*.07925,mz-.022,.064,.0105,.004,black)
    for(const x of [mx-.064,mx+.070]){
      const y=my+sign*.064,h=floorZ(x,y)-.001
      round(post,'Dowel',x,y,(h+mz-.024)/2,.004,mz-.024-h,'z',silver)
      round(post,'Ferrule',x,y,mz-.0255,.0055,.003,'z',joint)
    }
  }
  // A single flexible reservoir is held in the stern by two bonded saddles.
  // The return line ends at the fixed service port on the base. The printed
  // four-axis linkage is not modified by the supply cartridge.
  const supply=group(power,'Silicone supply')
  const satin=material('Metal',0x999999,.30,.62)
  const nylon=material('Clear',0xd2d2d2,.37,.08,.58,T.FrontSide)
  const bell=(t,a,dr=0)=>{
    const u=t*2-1
    const r=Math.sqrt(1-u**4)
    return [-.24+.11*u,(.068+dr)*r*Math.sin(a),.132+(.045+dr)*r*Math.cos(a)]
  }
  loft(supply,'Flexible reservoir',(t,a)=>bell(.001+.998*t,a),64,80,nylon,1.95)
  for(const j of [-1,1]){
    round(supply,'End plate',-.24+.11*j,0,.132,.007,.0011,'x',satin)
    const x=-.24+j*.055
    const t=.5+j*.25
    loft(supply,'Retention strap',(s,a)=>bell(t+.018*(2*s-1),a,.00054),6,64,joint)
    for(const side of [-1,1]){
      const y=.043*side
      const foot=floorZ(x,y)-.0006
      const height=.132-.04554*Math.sqrt(1-.5**4-(y/.06854)**2)
      round(supply,'Anchor',x,y,(foot+height)/2,.004,height-foot,'z',joint)
      round(supply,'Saddle',x,y,height-.004,.006,.006,'z',soft)
    }
    for(const dx of [-.021,.021])
      loft(supply,'Bond seam',(s,a)=>bell(t+dx+.002*(2*s-1),a,.00025),2,64,satin)
  }
  round(supply,'Pressure port',-.123,0,.132,.006,.014,'x',black)
  round(supply,'Check valve',-.116,0,.132,.0045,.006,'x',silver)
  const tubing=new T.CatmullRomCurve3([[-.114,0,.132],[-.106,0,.132],[-.098,-.008,.126],
    [-.100,-.038,.104],[-.099,-.058,.081],[-.097,-.065,.074],[-.0925,-.065,.074]].map(p=>new T.Vector3(...p)))
  add(supply,'Service tube',new T.TubeGeometry(tubing,48,.0021,12,false),black)
  round(supply,'Line ferrule',-.089,-.065,.074,.0019,.007,'x',satin)
  // The support bath is a horizontal free surface clipped to the existing
  // inside wall. Its only transverse boundary is a fixed thin dam inboard
  // of the arm. There is no moving platform below the printed material.
  const support=group(root,'Support gel')
  const level=.073,backX=.166
  function fill(){
    const g=bay[0].geometry,v=g.getAttribute('position'),I=g.index.array
    const top=[],wall=[]
    function cut(f,axis,value,side){
      const out=[]
      for(let k=0;k<f.length;k++){
        const a=f[k],b=f[(k+1)%f.length],u=side*(a[axis]-value),w=side*(b[axis]-value)
        if(u>=0)out.push(a)
        if(u*w<0)out.push(a.map((x,j)=>mix(x,b[j],u/(u-w))))
      }
      return out
    }
    const flat=p=>[p[0],p[1],level]
    for(let i=0;i<I.length;i+=3){
      let poly=[0,1,2].map(k=>[v.getX(I[i+k]),v.getY(I[i+k]),v.getZ(I[i+k])])
      poly=cut(cut(poly,2,level,-1),0,backX,1)
      if(poly.length<3)continue
      for(let j=1;j<poly.length-1;j++)top.push(...flat(poly[0]),...flat(poly[j]),...flat(poly[j+1]))
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length]
        if(Math.abs(a[0]-backX)<1e-7&&Math.abs(b[0]-backX)<1e-7)
          wall.push(...a,...b,...flat(a),...flat(a),...b,...flat(b))
      }
    }
    for(const [v,name,opacity] of [[top,'Gel surface',.115],[wall,'Gel stop',.27]]){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(v,3));geom.computeVertexNormals()
      add(support,name,geom,material('Gel',0xa9a9a9,.22,.1,opacity,T.DoubleSide),2.55)
    }
  }
  fill()
  const gelSlice=loft(support,'Gel section',(u,v)=>{
    const t=mix(.5*(1-(cx-backX)/.228),.5*(1+((level-z0)/dz)**(1/n)),u)
    const [x,,z]=inner(t,PI)
    return [x,0,mix(z,level,v)]
  },96,1,material('Gel',0x979797,.30,.1,.21,T.DoubleSide),1.35,false,1)
  const plan=planFilm()
  const wallInk=material('Film',0xe8e8e8,.28,.12,1,T.DoubleSide)
  const foldInk=material('Ceramic',0xcdcdcd,.36,.07,1,T.DoubleSide)
  const lay=drawFilm(T,print,plan,[wallInk,foldInk])
  function frame(view,t=0){
    const cut=['section','drive','close','child','nozzle','print','top'].includes(view)
    const coupling=view==='tail'
    const top=view==='top', working=cut&&!top&&view!=='section'
    base.visible=!working&&!top
    full.visible=fair.visible=!cut
    half.visible=split.visible=cut&&!top
    lower.visible=aft.visible=working
    bowlTop.visible=aftTop.visible=top
    for(const p of [half,split])for(const o of p.children)if(o.name.includes(' keel'))o.visible=!working
    gelSlice.visible=view==='section'
    power.visible=print.visible=support.visible=!coupling
    // The two UE cuts share one monotonic print clock.
    const u=view==='print'?.8*t:view==='close'?.80+.20*t:coupling||view==='intro'?0:t
    const state=plan.get(u)
    tail.position.x=coupling?-.154*(1-smooth((t-.12)/.72)):0
    bonds.visible=lands.visible=tail.position.x<-.0012
    fair.getObjectByName(kind+' landing').visible=tail.position.x<-.000001
    split.getObjectByName(kind+' landing').visible=false
    const actual=rig.pose(state.q,state)
    if(Math.hypot(...actual.nozzle.map((v,i)=>v+mount[i]-state.tip[i]))>1e-7)throw Error('Nozzle displaced from the path')
    lay(state)
    root.updateMatrixWorld(true)
    const l=[.079,0,.174]
    switch(view){
      case 'section':return {eye:[.086,-2.42,.22],look:l,fov:17.25}
      case 'drive':
      case 'print':return {eye:[.59,-1.25,.94],look:[.13,0,.156],fov:25}
      case 'side':return {eye:[.08,-3.72,.172],look:l,fov:11.8}
      case 'front':return {eye:[2.14,-.013,.253],look:[.39,0,.198],fov:19}
      case 'tail':return {eye:[-.71,-1.49,.78],look:[-.062,0,.18],fov:25}
      case 'rear':return {eye:[-1.15,-1.69,.755],look:[.027,0,.15],fov:21.8}
      case 'close':
      case 'child':
      case 'nozzle':return {eye:[.544,-.50,.573],look:[.296,0,.09],fov:18.65}
      case 'top':return {eye:[.299,-.001,.90],look:[.299,0,.066],fov:18.5}
      case 'birth':return {eye:[1.47,-1.53,.705],look:[.095,0,.175],fov:21.75}
      default:return {eye:[1.56,-1.33,.706],look:[.132,0,.173],fov:22}
    }
  }
  return {root,frame,solution:()=>plan}
}
