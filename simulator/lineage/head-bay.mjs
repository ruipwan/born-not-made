// A dedicated head cell. The aperture is part of the parent's stationary
// shell. The folded membrane leaves through it on the same glass datum as the
// drive units. Distances in m. The laminated strip and inflation schedule
// are a geometric study, not a pressure or cure simulation.
import {station,pressure} from './bay-layout.mjs?v=port8'
import {fixedShape} from './fixed-shell.mjs?v=port8'
const {PI,sin,cos,hypot,atan2,acos,min,max,abs,sqrt}=Math
const clip=t=>max(0,min(1,t)),ease=x=>(x=clip(x),x*x*(3-2*x))
const mix=(a,b,u)=>a+(b-a)*u
const passes=64,folds=16,levels=4,r=.007,halfGap=.00155
const h=.041,foot=-.015+r+halfGap,turn=PI*r/2
const length=h+2*turn,band=length/levels
const x0=.094,x1=.305,bed=-.015
const bx=-.071,bz=.126,reach=.099,drop=.107
const ua=.150417552167292,fa=.15081922954318522
const pitch=(fold)=>r*(folds-1-2*fold)
// A U-turn is shared equally between consecutive panels. The two end
// panels have open feet instead of the bottom half of a turn.
function pleat(fold,v,d=0){
  const y=pitch(fold),sign=fold%2?-1:1
  if(v<turn){
    if(fold===0||fold===folds-1)return [y+d*sign,foot-(1-v/turn)*(r+halfGap)]
    const a=1.57079632679*(1-v/turn),R=r-d
    return [y+sign*(r-R*cos(a)),foot-R*sin(a)]
  }
  if(v<=h+turn)return [y+sign*d,foot+v-turn]
  const a=(v-h-turn)/r,R=r+d
  return [y-sign*(r-R*cos(a)),foot+h+R*sin(a)]
}
function row(i){
  const k=Math.floor(i/folds),j=i%folds,f=k%2?folds-1-j:j
  const [y,z]=pleat(f,(k+1)*band)
  return {k,f,y,z:z+(k===levels-1?halfGap:0)}
}
// Trapezoidal travel with a non-printing return between adjacent courses.
function stroke(t){
  const s=clip(t),b=.13
  return s<b?s*s/(2*b*(1-b)):s>1-b?1-(1-s)**2/(2*b*(1-b)):(s-b/2)/(1-b)
}
export function bayPose(t){
  const q=passes*(.16+.84*clip(t/.68)),i=min(passes-1,Math.floor(q)),f=q-i
  const {y,z}=row(i),to=row(min(passes-1,i+1))
  const u=stroke(f/.82),retract=ease((f-.82)/.18)
  const x=i%2?mix(x1,x0,u):mix(x0,x1,u)
  const up=ease((t-.68)/.06)
  const tip=[mix(x,.110,up),mix(mix(y,to.y,retract),0,up),
    mix(mix(z,to.z,retract)+.005*sin(PI*retract),.126,up)]
  const yaw=atan2(tip[1],tip[0]-bx)
  const d=hypot(tip[0]-bx,tip[1])-reach,v=tip[2]-bz+drop,w=hypot(d,v)
  const a=atan2(v,d)+acos(max(-1,min(1,(ua*ua+w*w-fa*fa)/(2*ua*w))))
  const b=atan2(v-ua*sin(a),d-ua*cos(a))
  const dx=station.extension*pressure((t-.74)/.12,4)
  const feed=dx*(1-ease((t-.86)/.046))
  // Feed pressure and wall inflation are separate circuits. The leading
  // edge can open once it is beyond the rim. The back stays folded in
  // contact with the two soft pushers until they start retracting.
  const inflate=t<=.86?.315*pressure(ease((t-.778)/.082),2):
      .315+.685*pressure(ease((t-.86)/.14),3)
  return {i,u,tip,yaw,a,b,w,dx,feed,inflate}
}
function assembly(T,root){
  function group(p,name,x=0,y=0,z=0){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);p.add(g);return g
  }
  const mat=(color,roughness,metalness=.1,opacity=1)=>new T.MeshStandardMaterial({
    color,roughness,metalness,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide})
  const metal=mat(0xa8acb0,.29,.66),rubber=mat(0x292a2a,.61),anod=mat(0x444548,.31,.47)
  const frost=mat(0xd3d5d6,.38,.18),link=mat(0xdee1e2,.22,.21,.49),glass=mat(0x999c9e,.30,.16,.26)
  const base=new T.BoxGeometry(1,1,1),shaft=new T.CylinderGeometry(1,1,1,36)
  function mesh(p,g,m,x,y,z){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o)
    if(m.transparent)o.renderOrder=4
    return o
  }
  function box(p,m,x,y,z,l,b,h){const o=mesh(p,base,m,x,y,z);o.scale.set(l,b,h);return o}
  function cyl(p,m,x,y,z,r,h,axis='y'){
    const o=mesh(p,shaft,m,x,y,z);o.scale.set(r,h,r)
    if(axis==='z')o.rotation.x=PI/2
    if(axis==='x')o.rotation.z=PI/2
    return o
  }
  const arm=group(root,'Head cell · drive and four axes',bx,0,bz)
  const deck=group(arm,'Static wheelbase',0,0,bed-bz)
  box(deck,anod,0,0,.023,.132,.126,.022)
  box(deck,frost,0,0,.036,.14,.134,.007)
  for(const s of [-1,1])for(const x of [-.046,.046]){
    cyl(deck,rubber,x,s*.069,.017,.017,.014)
    cyl(deck,metal,x,s*.077,.017,.012,.0035)
    cyl(deck,anod,x,s*.079,.017,.004,.0035)
  }
  for(const [z,r,h,m] of [[.046,.056,.016,metal],[.056,.058,.008,anod],[.068,.05,.016,metal],[.079,.051,.006,rubber]])cyl(deck,m,0,0,z,r,h,'z')
  const axis=group(arm,'Base yaw')
  box(axis,anod,0,0,-.044,.068,.064,.036)
  for(const s of [-1,1])box(axis,metal,0,.043*s,-.029,.055,.009,.058)
  function motor(p,x,r,w){
    cyl(p,anod,x,0,0,r,w)
    for(const s of [-1,1]){
      const out=(offset,depth,R,m)=>cyl(p,m,x,s*(w*.5+offset),0,R*r,depth)
      out(.002,.004,1.05,metal)
      out(.005,.003,.90,anod)
      out(.007,.003,.74,frost)
      out(.009,.0015,.57,metal)
      out(.010,.002,.27,rubber)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        cyl(p,rubber,x+r*.81*cos(a),s*(w*.5+.0067),r*.81*sin(a),.0013,.0016)
      }
    }
  }
  function limb(p,l,w){
    for(const s of [-1,1]){
      const y=s*w
      box(p,link,l/2,y,0,l,.012,.032)
      for(const z of [-.012,.012]){
        box(p,metal,l/2,y,z,l,.012,.003)
        box(p,frost,l/2,y+s*.006,z,l,.001,.0012)
      }
      box(p,anod,l/2,y,0,l-.022,.0025,.004)
      for(let k=1;k<=3;k++)box(p,glass,l*.25*k,y,0,.004,.0125,.023)
    }
    cyl(p,metal,l/2,0,0,.0028,l,'x')
    cyl(p,link,l/2,.005,.007,.0045,l-.012,'x')
  }
  motor(axis,0,.031,.059)
  const upper=group(axis,'Upper link'),elbow=group(upper,'Elbow',ua)
  limb(upper,ua,.026)
  motor(elbow,0,.024,.057)
  const fore=group(elbow,'Forearm'),wrist=group(fore,'Parallel wrist',fa)
  limb(fore,fa,.016)
  motor(wrist,0,.02,.037)
  box(wrist,link,.048,0,0,.098,.033,.022)
  for(const s of [-1,1])box(wrist,metal,.049,.014*s,.001,.098,.004,.017)
  cyl(wrist,metal,reach,0,0,.017,.034,'z')
  cyl(wrist,rubber,reach,0,-.021,.017,.012,'z')
  const tool=group(wrist,'Slit die · twin feed',reach,0,-drop)
  for(const [z,r,h,m] of [[.075,.015,.012,frost],[.061,.013,.016,metal],[.049,.011,.008,anod],[.032,.009,.026,link]])cyl(tool,m,0,0,z,r,h,'z')
  box(tool,metal,0,0,.018,.014,.011,.006)
  for(const s of [-1,1]){
    cyl(tool,frost,0,s*.0035,.034,.0019,.029,'z')
    box(tool,anod,0,s*halfGap,.0078,.005,.0018,.0156)
    for(let j=0;j<6;j++)box(tool,metal,0,s*(halfGap+.00096),.0013+.0024*j,.003,.00035,.0012)
  }
  // Two pressure sleeves pay out from a fixed manifold on the body's
  // far wall. The blunt ends press against the pleats, never below them.
  // Inflated material is paid out through the tip, not stretched 30x.
  const feed=group(root,'Paired pneumatic everters')
  const sleeve=mat(0xd9dcde,.36,.07,.38)
  const cushion=mat(0xc3cbcc,.4,.12,.67)
  const extend=[]
  for(const s of [-1,1]){
    const y=s*.061,z=.009,out=.067
    const hub=group(feed,'Pressure manifold',.042,y,z)
    box(hub,anod,0,0,-.001,.024,.041,.042)
    box(hub,metal,0,0,-.023,.031,.054,.002)
    for(const [x,r,d,m] of [[.011,.020,.006,metal],[.015,.019,.003,rubber],[.019,.018,.006,frost],[.023,.017,.004,anod]])
      cyl(hub,m,x,0,0,r,d,'x')
    const tube=cyl(feed,sleeve,out,y,z,.015,.012,'x')
    tube.name='Soft pressure sleeve'
    const toe=group(feed,'Compliant contact',0,y,z)
    cyl(toe,cushion,-.0075,0,0,.016,.014,'x')
    cyl(toe,frost,-.0115,0,0,.0164,.0018,'x')
    cyl(toe,rubber,-.0023,0,0,.0162,.0009,'x')
    const cap=mesh(toe,new T.SphereGeometry(.016,24,14),cushion,-.0006,0,0)
    cap.scale.x=.0375
    extend.push(s=>{
      const end=x0+s.feed
      tube.scale.y=end-.014-out
      tube.position.x=out+tube.scale.y*.5
      toe.position.x=end
    })
  }
  const gel=group(root,'Optically clear gel bed')
  const bath=mat(0xc9d2d5,.25,0,.056)
  box(gel,bath,.232,0,(bed+.0805)/2,.386,.272,.0805-bed)
  const membrane=group(root,'Deployable paired membrane')
  function drive(s){
    axis.rotation.z=s.yaw;upper.rotation.y=-s.a;fore.rotation.y=s.a-s.b
    wrist.rotation.y=s.b;tool.rotation.z=-s.yaw
    for(const update of extend)update(s)
    membrane.position.x=s.dx
  }
  return {drive,membrane,feed,arm,tool,gel,mat}
}
// Construct the actual two sheets in material coordinates. Within a pass,
// index order follows the moving die. Each band ends on the same vertices
// as its neighbour, even on the inside radius of a pleat.
function blank(T,J,rig){
  const shape=fixedShape(J),m=shape.sectionSize,half=shape.v.length/6
  const sourceNx=(half/m)-1,nx=sourceNx,steps=3,ny=passes*steps,stride=nx+1,N=(ny+1)*stride
  const current=new Float32Array(N*2*3),deployed=new Float32Array(current.length)
  const attr=new T.BufferAttribute(current,3),normal=new T.BufferAttribute(new Float32Array(current.length),3)
  const uv=new Float32Array(N*4),table=[]
  for(let j=0;j<=ny;j++){
    const v=j/ny,fold=min(folds-1,Math.floor(v*folds))
    const w=(v*folds-fold)*length,l=fold%2?length-w:w
    const [y,z]=pleat(fold,l),[Y,Z]=pleat(fold,l,halfGap)
    const angle=atan2(Y-y,Z-z),cy=r*(folds-1)*(1-2*v)
    table.push({cy,y:y-cy,z:z-(foot+h/2),angle})
    for(let c=0;c<=nx;c++){
      const column=Math.round(c*sourceNx/nx)
      let a=column*m
      while(a<(column+1)*m-2&&1-shape.uv[2*a+3]<v)a++
      const f=clip((v-1+shape.uv[2*a+1])/(shape.uv[2*a+1]-shape.uv[2*a+3]))
      for(let side=0;side<2;side++){
        const b=3*(a+side*half),id=3*(j*stride+c+side*N)
        uv[id/3*2]=c/nx;uv[id/3*2+1]=1-v
        for(let k=0;k<3;k++)deployed[id+k]=mix(shape.v[b+k],shape.v[b+k+3],f)
      }
    }
  }
  const front=[],back=[],ties=[],caps=[]
  // The pair of slit outlets leaves short cross webs between the skins
  // at the pressure-cell boundaries. Small gaps allow equalisation.
  const counts=[0],webCounts=[0],capCounts=[0]
  const quad=(list,a,b,c,d)=>list.push(a,b,c,c,d,a)
  for(let i=0;i<passes;i++){
    const {f,k}=row(i),start=(f*levels+(f%2?levels-1-k:k))*steps
    for(let j=0;j<nx;j++){
      const x=i%2?nx-j-1:j
      for(let q=start;q<start+steps;q++){
        const a=q*stride+x,b=a+stride
        quad(front,a,b,b+1,a+1);quad(back,N+a,N+a+1,N+b+1,N+b)
        if(x===0)quad(caps,a,N+a,N+b,b)
        if(x===nx-1)quad(caps,a+1,b+1,N+b+1,N+a+1)
        if(q===0)quad(caps,a,a+1,N+a+1,N+a)
        if(q===ny-1)quad(caps,b,N+b,N+b+1,b+1)
        if(q>0&&q%(ny/32)===0&&deployed[3*(q*stride+x+N)+2]>.100&&x>=9&&x<nx-9&&(x+3*q*32/ny)%25>1){
          quad(ties,a,N+a,N+a+1,a+1)
        }
      }
      counts.push(front.length);webCounts.push(ties.length);capCounts.push(caps.length)
    }
  }
  const views=[]
  function skin(name,list,progress,color,alpha,roughness,order){
    const g=new T.BufferGeometry();g.setAttribute('position',attr);g.setIndex(list)
    const material=rig.mat(color,roughness,.16,alpha)
    g.setAttribute('normal',normal);g.setAttribute('uv',new T.BufferAttribute(uv,2))
    material.flatShading=progress!==counts
    const o=new T.Mesh(g,material)
    o.name=name;o.renderOrder=order;o.frustumCulled=false
    rig.membrane.add(o);views.push({g,progress})
    return o
  }
  const outer=skin('Pressure film',front,counts,0xd5d6d6,.27,.36,5.8)
  const inner=skin('Inner face',back,counts,0xb6b8ba,.20,.48,5.4)
  skin('Open internal webs',ties,webCounts,0xf6f6f6,.51,.42,5.6)
  skin('Flush end bonds',caps,capCounts,0xe4e4e4,.36,.42,5.7)
  // The two lumen paths use the same material coordinates as the real
  // ferrules. Reveal each segment only once its supporting course exists.
  const channels=shape.channels.map((source,id)=>{
    const radial=10,spots=[],hist=[],order=[]
    const positions=new T.BufferAttribute(new Float32Array(source.path.length*radial*3),3)
    const normals=new T.BufferAttribute(new Float32Array(positions.array.length),3)
    for(let j=0;j<source.path.length;j++){
      const u=clip(.002+.996*j/(source.path.length-1))
      const c=Math.round(u*nx),z=source.path[j][2]
      let a=0
      while(a<ny/2-1&&deployed[3*((a+1)*stride+c)+2]<z)a++
      const top=deployed[3*((a+1)*stride+c)+2],bottom=deployed[3*(a*stride+c)+2]
      const q=a+clip((z-bottom)/(top-bottom)),v=id?ny-q:q
      const fraction=v/(levels*steps),f=Math.floor(fraction),index=fraction-f
      const k=Math.min(levels-1,Math.floor(levels*(f%2?1-index:index)))
      const pass=k*folds+(k%2?folds-1-f:f)
      const when=pass*nx+(pass%2?nx-c:c)
      const u0=Math.floor(u*nx),a0=Math.floor(v)
      spots.push({origin:3*(a0*stride+u0),dx:u*nx-u0,dy:v-a0,when})
      if(j)order.push({j,after:Math.max(when,spots[j-1].when)})
    }
    order.sort((a,b)=>a.after-b.after)
    const indices=[]
    for(const {j,after} of order){
      for(let n=0;n<radial;n++){
        const a=radial*(j-1)+n,b=radial*(j-1)+(n+1)%radial
        quad(indices,a,b,b+radial,a+radial)
      }
      hist.push(after)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',positions);g.setAttribute('normal',normals);g.setIndex(indices)
    const o=new T.Mesh(g,rig.mat(0xd2d5d5,.24,.36,.68))
    o.name='Gel line '+(id+1)
    o.frustumCulled=false;o.renderOrder=5.5;rig.membrane.add(o)
    function apply(n){
      let i=0;while(i<hist.length&&hist[i]<=n)i++
      g.setDrawRange(0,i*6*radial)
    }
    function update(s){
      const radius=mix(.00115,.00225,s)
      const val=k=>(current[k]+current[k+3*N])*.5
      for(let j=0;j<spots.length;j++){
        const {origin,dx,dy}=spots[j]
        const coord=k=>{
          const l=origin+k,u=l+3*stride
          return mix(mix(val(l),val(l+3),dx),mix(val(u),val(u+3),dx),dy)
        }
        const x=coord(0),y=coord(1),z=coord(2)
        for(let i=0;i<radial;i++){
          const ay=cos(i*2*PI/radial),az=sin(i*2*PI/radial)
          positions.setXYZ(j*radial+i,x,y+radius*ay,z+radius*az)
          normals.setXYZ(j*radial+i,0,ay,az)
        }
      }
      positions.needsUpdate=normals.needsUpdate=true
    }
    return {update,apply}
  })
  let last=-1
  function unfold(s){
    if(s===last)return
    last=s
    if(s===1)current.set(deployed)
    else for(let c=0;c<=nx;c++){
      // A front of air moves from the end exposed to the air towards
      // the parent. The lower seams touch glass throughout inflation.
      const u=c/nx,fill=ease((s-.40*(1-u))/.60)
      const x=mix(x0,x1,u)
      // The tight folds release before the broad arch reaches its final
      // pressure. Keep the remaining pleat and its normal in the same frame.
      const residual=(1-fill)**3
      let bottom=Infinity
      for(let j=0;j<=ny;j++){
        const {cy,y,z,angle}=table[j]
        const da=angle*residual,ca=cos(da),sa=sin(da)
        const a=3*(j*stride+c),b=a+3*N
        const ay=deployed[a+1],az=deployed[a+2],by=deployed[b+1],bz=deployed[b+2]
        const dy=(ay-by)/2,dz=(az-bz)/2,d=hypot(dy,dz)
        const tangentY=fill*dy/d,tangentZ=mix(.21,dz/d,fill)
        const norm=hypot(tangentY,tangentZ)
        const ny1=tangentY/norm,nz=tangentZ/norm
        const centerY=mix(cy,(ay+by)/2,fill)+residual*(nz*y+ny1*z)
        const centerZ=mix(foot+h/2,(az+bz)/2,fill)+residual*(nz*z-ny1*y)
        const dist=mix(halfGap,d,fill)
        const offY=dist*(ny1*ca+nz*sa),offZ=dist*(nz*ca-ny1*sa)
        current[a]=current[b]=mix(x,deployed[a],fill)
        current[a+1]=centerY+offY;current[b+1]=centerY-offY
        current[a+2]=centerZ+offZ;current[b+2]=centerZ-offZ
        bottom=min(bottom,current[a+2],current[b+2])
      }
      for(let j=0;j<=ny;j++){
        const a=3*(j*stride+c)+2
        current[a]+=bed-bottom;current[a+3*N]+=bed-bottom
      }
    }
    attr.needsUpdate=true
    // One central-difference normal field for all batches. Rebuilding
    // normals over four separate triangle lists stalls the transfer.
    const normals=normal.array
    for(let j=0;j<=ny;j++)for(let x=0;x<=nx;x++){
      const a=3*(j*stride+x),b=a+3*N,l=x?a-3:a,r=x<nx?a+3:a
      const p=j?a-3*stride:a,q=j<ny?a+3*stride:a
      const dx=current[r]-current[l],dy=current[r+1]-current[l+1],dz=current[r+2]-current[l+2]
      const xx=current[q]-current[p],yy=current[q+1]-current[p+1],zz=current[q+2]-current[p+2]
      const u=yy*dz-zz*dy,v=zz*dx-xx*dz,w=xx*dy-yy*dx,k=1/max(1e-10,sqrt(u*u+v*v+w*w))
      normals[a]=u*k;normals[a+1]=v*k;normals[a+2]=w*k
      normals[b]=-u*k;normals[b+1]=-v*k;normals[b+2]=-w*k
    }
    normal.needsUpdate=true
    for(const tube of channels)tube.update(s)
    outer.material.opacity=mix(.335,.208,s)
    inner.material.opacity=mix(.19,.092,s)
  }
  function apply(s){
    const n=nx*s.i+Math.round(nx*s.u)
    for(const {g,progress} of views)g.setDrawRange(0,progress[n])
    unfold(s.inflate)
    for(const tube of channels)tube.apply(n)
  }
  return {apply,outer,inner}
}

export function headBay(T,J,group){
  const rig=assembly(T,group),sheet=blank(T,J,rig)
  function pose(t){
    const phase=bayPose(t)
    rig.drive(phase);sheet.apply(phase)
    return phase
  }
  pose(0)
  return {pose,membrane:rig.membrane,feed:rig.feed,arm:rig.arm,tool:rig.tool,gel:rig.gel}
}
