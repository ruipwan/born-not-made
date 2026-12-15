import {radius,PI,TAU,clamp,mix,ramp,bell,channels,seats,manifoldEnd,ribEnd,halfGap,bathHeight,bathReference,sample,folded,profile,rise,length,axial,gap,bed,reach,WATER,FLOOR,AXIS} from './model.mjs'
import {V,U,group,mesh,metal,basic,cyl,torus,shadow,vertex,lit,glow} from './stage.mjs'
const T=THREE
const silky=metal(0xcac8bb,0xfff9ec,52)
const dark=metal(0x323638,0x949799,38)
const silver=metal(0x969995,0xf9fafb,55)
const rim=metal(0xe2dfcf,0xfefbf4,80,{transparent:true,opacity:.77,depthWrite:false})
function material(inside){
  return new T.ShaderMaterial({
    uniforms:{...U,inner:{value:inside?1:0},unfurled:{value:0},inUse:{value:0},alpha:{value:1},viewSign:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:vertex,
    fragmentShader:lit+`
    uniform float inner,unfurled,inUse,alpha,cut,viewSign;
    void main(){
      vec3 eye=normalize(cameraPosition-wp);
      vec3 n=normalize(wn);
      if(!gl_FrontFacing)n=-n;
      float nv=abs(dot(n,eye));
      float fres=pow(1.-nv,2.6);
      float a=v.y*6.2831853;
      float stripe=abs(fract(v.y*72.+.5)-.5);
      float seam=(1.-smoothstep(.006,.075,stripe))*smoothstep(.092,.101,v.x)*(1.-smoothstep(.94,.96,v.x));
      float crease=abs(fract(v.x*7.+.5)-.5);
      float cinch=1.-smoothstep(.001,.014,crease);
      float warp=sin(6.2831853*(v.x*43.+v.y*72.));
      float weft=sin(6.2831853*(v.x*43.-v.y*72.));
      float thread=smoothstep(.91,1.,max(weft,warp))*(1.-smoothstep(.0007,.0048,fwidth(v.y)));
      float under=1.-smoothstep(${WATER-3}.,${WATER+3}.,wp.y);
      float face=step(0.,dot(normalize(wn),eye));
      float dir=smoothstep(-.12,.2,sin(a)*viewSign);
      if(cut>.5&&sin(a)*viewSign>0.)discard;
      float op=1.-inUse*(.91*mix(.32,1.,face))*max(dir,.5);
      float spot=field(wp.xz);
      vec3 h=normalize(vec3(-.24,.89,.4));
      vec3 b=normalize(vec3(.28,.69,-.71));
      float d=.092+.37*max(0.,dot(n,h))+.25*max(0.,dot(n,b));
      float wrap=.13*max(0.,n.y+.3)+.023*cos(a*9.);
      vec3 colour=mix(vec3(.835,.86,.842),vec3(1.,.963,.87),.36+.3*n.y);
      vec3 s=colour*(d+wrap+(.04*thread+.078*seam+.035*cinch)*(1.-smoothstep(.76,1.,v.x)))*(.58+.41*spot);
      s+=vec3(1.,.97,.88)*(.42*spec(n,eye,h,47.)+1.65*spec(n,eye,h,380.));
      s+=vec3(.86,.938,1.)*(.67*spec(n,eye,b,96.)+.46*spec(n,eye,vec3(-.7,.19,-.75),162.));
      s+=vec3(.83,.916,.94)*fres*(.79+.24*unfurled);
      float l=length(wp-tool);s+=lamp*vec3(1.,.82,.62)*.87*exp(-l*.016);
      s+=.024*(hash(floor(wp.xy*2.+wp.z))-.5);
      s=mix(s,s*vec3(.66,.79,.86)+caustic(wp.xz+wp.y)*.17,under);
      // Weave fades at the rolled edge and the closed rear cap.
      float grain=1.-smoothstep(.92,.998,v.x);
      float opacity=.265+.125*unfurled+.57*fres+grain*(.085*seam+.05*cinch+.047*thread);
      opacity*=mix(1.,.49,inner)*mix(.56,1.,face)*op*alpha;
      gl_FragColor=vec4(s*(1.-inner*.22),min(.97,opacity));
    }`
  })
}
// Each skin and its cuff keep the same section indices from the compact
// print through deployment. The webs are separate quads joining the skins.
const R=84,A=288,S=A+1, count=(R+1)*S
const angles=Array.from({length:A},(_,j)=>[j*TAU/A,Math.cos(j*TAU/A),Math.sin(j*TAU/A)])
angles.push(angles[0]) // Weld the seam exactly, even at the poles.
function geometry(){
  const g=new T.BufferGeometry(),idx=[],tex=[]
  for(let i=0;i<=R;i++)for(let j=0;j<=A;j++){
    const a=i*S+j;tex.push(i/R,j/A)
    if(j<A&&i<R)idx.push(a,a+1,a+S,a+1,a+S+1,a+S)
  }
  g.setIndex(idx);g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
  return g
}
function bridges(){
  const g=new T.BufferGeometry(),idx=[]
  for(let j=0;j<A;j++)for(const i of [0,R]){
    const a=i*S+j;idx.push(a,a+1,a+count,a+1,a+count+1,a+count)
  }
  for(let i=Math.round(R*manifoldEnd);i<Math.floor(R*ribEnd);i++)for(let j=0;j<A;j+=A/channels){
    const a=i*S+j;idx.push(a,a+S,a+count,a+S,a+count+S,a+count)
  }
  g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*2*3),3));return g
}
function seamLoop(p,mat){
  const g=new T.BufferGeometry(),idx=[]
  for(let j=0;j<A;j++)for(let k=0;k<8;k++){
    const a=j*8+k,b=j*8+(k+1)%8
    idx.push(a,b,a+8,b,b+8,a+8)
  }
  g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(new Float32Array(S*8*3),3))
  const s=mesh(p,g,mat);s.frustumCulled=false;s.renderOrder=5
  s.trace=(data,offset,r,dx=0)=>{
    const attr=g.attributes.position
    for(let j=0;j<S;j++)for(let k=0;k<8;k++){
      const t=TAU*k/8,n=3*(offset+j)
      attr.setXYZ(j*8+k,data[n]+dx+r*Math.sin(t),data[n+1]+r*angles[j][1]*Math.cos(t),data[n+2]+r*angles[j][2]*Math.cos(t))
    }
    attr.needsUpdate=true;g.computeVertexNormals()
  }
  return s
}
export function shell(scene,tail,id){
  const root=group(scene),out=mesh(root,geometry(),material(false)),ins=mesh(root,geometry(),material(true))
  out.renderOrder=4;ins.renderOrder=3
  const web=mesh(root,bridges(),basic(0xd3d6d2,{transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}))
  web.renderOrder=3
  const seatsGroup=group(root)
  const band=seamLoop(root,rim),corded=seamLoop(root,metal(0x898982,0xfdfbf3,38)),lip=seamLoop(root,rim)
  // Each cuff covers 6 mm towards the common midplane on latching.
  // Map its angular coordinate into the shell material for a flush joint.
  const sleeve=mesh(root,new T.CylinderGeometry(radius+1.2,radius+1.2,6,A,1,true),out.material)
  sleeve.rotation.z=PI/2;sleeve.renderOrder=4
  const uv=sleeve.geometry.attributes.uv
  for(let k=0;k<uv.count;k++)uv.setXY(k,0,.25-uv.getX(k))
  const tabs=[]
  for(let j=0;j<seats;j++){
    const p=group(seatsGroup)
    cyl(p,silky,0,0,0,12.3,8,'x',20)
    cyl(p,dark,-4.3,0,0,9.2,2,'x',20)
    cyl(p,silver,-5.35,0,0,6.7,1.2,'x',20)
    torus(p,silver,4.15,0,0,9.8,.85,'x',20)
    tabs.push(p)
  }
  const inlet=group(root)
  cyl(inlet,dark,0,0,0,6.7,15);cyl(inlet,silver,0,7,0,5.4,4)
  const s=shadow(scene,690,458)
  let last=-1,lastIn=-1,lastEnd=-1
  const compact=new Float32Array(count),puff=new Float32Array(count)
  for(let i=0;i<=R;i++)for(let j=0;j<=A;j++){
    const [a]=angles[j],u=i/R
    compact[i*S+j]=folded(u,a,tail,id)
    const s=2*(j%(A/channels))/(A/channels)-1
    puff[i*S+j]=1-s*s
  }
  function move({position,yaw,tilt,air,time,printing,use,ring,insert,cut,joined=0,release=1}) {
    root.visible=true;root.position.copy(position);root.rotation.set(0,yaw,tilt,'YZX')
    const opening=air.mean
    const along=length(tail,id)
    const crop=printing===null?1:Math.floor(printing*R)/R
    const K=Math.floor(crop*R)*A*6
    const show=printing===null
    for(const m of [out,ins]){
      m.frustumCulled=false;m.geometry.setDrawRange(0,K);m.visible=K>0
      const u=m.material.uniforms
      u.unfurled.value=opening;u.inUse.value=use;u.viewSign.value=Math.cos(yaw)>=0?1:-1;u.alpha.value=show?1:.71
    }
    web.visible=show;web.frustumCulled=false;web.material.opacity=(cut?.08:.14)*(1-use*.95)
    const front=out.geometry.attributes.position,back=ins.geometry.attributes.position
    // The pressure field determines the section radii. No free-running
    // deformation is added to a cured and charged membrane.
    if(last!==opening||lastIn!==air.p[0]||lastEnd!==air.p.at(-1)){
      last=opening;lastIn=air.p[0];lastEnd=air.p.at(-1)
      const amount=y=>y>.99999?1:clamp(y)
      let x=0,prev=amount(air.y[0])
      for(let i=0;i<=R;i++){
        const u=i/R,f=amount(sample(air.y,u)),pressure=sample(air.p,u)
        if(i)x+=(rise+(along-rise)*.5*(prev+f))/R
        prev=f
        const full=profile(u,tail,id),g=gap(u,full,tail)
        const unfolding=4*f*(1-f),load=ramp(pressure,0,4.5)
        // Alignment of the support grid is the same as the toolpath.
        // The rear is capped. The two front edges meet at a rolled rim.
        const pole=tail?ramp(1-u,0,.045):1
        for(let j=0;j<=A;j++){
          const k=i*S+j,[a,ca,sa]=angles[j]
          const radial=mix(compact[k],full,f)
          const depth=Math.max(0,WATER-AXIS-radial*ca)
          const bow=puff[k]*load*clamp(1-.00981*depth/Math.max(1,pressure))
          const exterior=mix(halfGap,pole*((g.skin+g.web)*.5+g.outer*bow),f)
          const interior=mix(halfGap,pole*((g.skin+g.web)*.5+g.inner*bow),f)
          const X=x+f*(axial(u,ca,tail,id)-along*u)
          const outer=radial+exterior,inner=Math.max(0,radial-interior)
          const sag=-4*unfolding*u
          front.setXYZ(k,X,sag+outer*ca,outer*sa)
          back.setXYZ(k,X,sag+inner*ca,inner*sa)
        }
      }
      for(const m of [out,ins]){
        m.geometry.attributes.position.needsUpdate=true;m.geometry.computeVertexNormals()
        const n=m.geometry.attributes.normal.array
        for(let i=0;i<=R;i++)for(let k=0;k<3;k++){
          const s=i*S*3+k;n[s]=n[s+A*3]=(n[s]+n[s+A*3])*.5
        }
      }
      const attr=web.geometry.attributes.position
      attr.array.set(front.array);attr.array.set(back.array,count*3);attr.needsUpdate=true
      band.trace(front.array,0,3.8,1.8);corded.trace(back.array,0,1.7,1.35)
      lip.trace(front.array,R*S,tail?2.6*(1-ramp(opening,.85,.999)):2.7+1.9*opening)
      // The valve opens into the shared annulus after the solid cuff.
      inlet.position.fromArray(back.array,3*S*7)
      inlet.position.y-=4
    }
    band.visible=corded.visible=ring&&(show||crop>=1/R)
    sleeve.visible=ring&&joined>0
    sleeve.scale.y=joined;sleeve.position.x=-3*joined
    lip.visible=show&&(!tail||opening<.999)
    seatsGroup.visible=ring&&insert>.01
    inlet.visible=show&&joined<.97
    inlet.scale.setScalar(1-joined)
    for(let j=0;j<seats;j++){
      tabs[j].visible=!(cut&&Math.sin((j+.5)*TAU/seats)*Math.cos(yaw)>.001)
      // Keep the mating faces 6 mm deep. The seats sit under the
      // reinforced seam once the material has fully opened.
      const radial=.55+.17*opening
      tabs[j].scale.set(1,radial,radial)
      // Half a pitch keeps the upper receiver away from the arm.
      // Seat in-plane from within the bore, never up through the bath.
      tabs[j].position.fromArray(front.array,(j+.5)*(A/seats)*3)
        .multiplyScalar((1-.054*opening)*mix(.81,1,insert))
      tabs[j].position.x=5.5*(1-ramp(release,0,.25))
    }
    s.visible=show;s.position.copy(position).add(V((rise+(along-rise)*opening)/2,0,0).applyQuaternion(root.quaternion))
    s.position.y=FLOOR+1.5;s.rotation.order='YXZ';s.rotation.y=yaw
    s.scale.set(.43+.57*opening,.54+opening*.46,1);s.material.opacity=.45+.5*opening
  }
  return {root,move,hide(){root.visible=s.visible=false},port:()=>inlet.getWorldPosition(V())}
}

// A real layer trace, with the wet front drawn in 3D from the current segment.
export function deposits(scene){
  const g=new T.BufferGeometry(),mat=new T.LineBasicMaterial({color:0xf3eee1,transparent:true,opacity:.49,depthWrite:false})
  const path=new T.LineSegments(g,mat);scene.add(path);path.renderOrder=5;path.frustumCulled=false
  const hot=mesh(scene,new T.BufferGeometry(),basic(0xfff9e9)),tip=glow(scene,0xffe1ae,0,0,0,38,.74)
  const front=new T.BufferGeometry()
  const live=new T.LineSegments(front,new T.LineBasicMaterial({color:0xfff9ed}))
  live.frustumCulled=false;live.renderOrder=6;scene.add(live)
  const line=new Float32Array(6);front.setAttribute('position',new T.BufferAttribute(line,3))
  let prev,ends
  function draw(p,cur,x,z){
    if(prev!==p){
      if(prev)g.dispose()
      prev=p
      const coords=new Float32Array(p.moves.length*6);ends=new Uint32Array(p.moves.length)
      let j=0
      p.moves.forEach((m,i)=>{
        ends[i]=j/3
        if(i&&m.wet){
          const a=p.moves[i-1];coords[j++]=a.x-reach;coords[j++]=a.z;coords[j++]=-a.y
          coords[j++]=m.x-reach;coords[j++]=m.z;coords[j++]=-m.y
        }
      })
      g.setAttribute('position',new T.BufferAttribute(coords.subarray(0,j),3))
    }
    // Older beads consolidate into the two indexed surfaces.
    const start=ends[p.layers[Math.max(0,cur.layer-6)].start]
    path.visible=true;path.position.set(x,0,z);g.setDrawRange(start,ends[cur.i]-start)
    const a=p.moves[Math.max(cur.i-1,0)]
    line.set([a.x-reach,a.z,-a.y,cur.x-reach,cur.z,-cur.y]);front.attributes.position.needsUpdate=true
    live.position.copy(path.position);live.visible=cur.m.wet
    tip.visible=true;tip.position.set(x+cur.x-reach,cur.z,-cur.y+z)
    // A round bead on the last few moves, at physical diameter.
    const points=[]
    for(let i=cur.i-1;i>=0&&i>cur.i-43;i--){const m=p.moves[i];points.unshift(V(m.x-reach,m.z,-m.y));if(!m.wet)break}
    if(cur.m.wet&&cur.k>.001)points.push(V(cur.x-reach,cur.z,-cur.y))
    hot.visible=points.length>1&&cur.m.wet
    if(hot.visible){hot.geometry.dispose();hot.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,.825,6,false);hot.position.copy(path.position)}
  }
  return {draw,hide(){live.visible=path.visible=hot.visible=tip.visible=false}}
}

export function bath(scene){
  const root=group(scene,0,bed-72,0),tool={value:V()},lamp={value:0}
  const glass=metal(0x839295,0xe3f2f4,87,{transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide})
  const gel=new T.ShaderMaterial({uniforms:{...U,tool,lamp},vertexShader:vertex,transparent:true,depthWrite:false,side:T.DoubleSide,
    fragmentShader:lit+`
    void main(){
      vec3 eye=normalize(cameraPosition-wp);
      vec2 d=wp.xz-tool.xz;float l=length(d);
      vec3 N=normalize(wn+vec3(d.x,0.,d.y)*exp(-l*.095)*.048*lamp);
      float br=pow(1.-abs(dot(eye,N)),2.);
      float f=exp(-l*.05)*lamp;
      float hi=spec(N,eye,vec3(-.6,.78,-.2),195.);
      gl_FragColor=vec4(vec3(.54,.652,.675)+vec3(.46)*hi+.3*f,.048+.31*br+.45*hi+.19*f);
    }`})
  // A flared lower corner clears the offset air valve. The chamber
  // stays shallow enough for the passively coupled wrist to pass above.
  const lathe=pts=>new T.LatheGeometry(pts.map(q=>new T.Vector2(...q)),96)
  const wall=mesh(root,lathe([[111,0],[119,14],[122,bathHeight]]),glass,0,69)
  wall.renderOrder=4
  const pool=mesh(root,lathe([[0,0],[109,0],[117,14],[120,bathHeight-1],[0,bathHeight-1]]),gel,0,69);pool.renderOrder=5
  cyl(root,glass,0,66,0,110,4)
  const lip=torus(root,glass,0,200,0,122,1.4)
  torus(root,silver,0,69,0,111,2)
  const bubbles=new T.BufferGeometry(),coords=[]
  for(let i=0;i<1380;i++){
    const a=i*2.399963,r=105*Math.sqrt((i*.75487766)%1)
    coords.push(Math.cos(a)*r,(i*.569840296)%1,Math.sin(a)*r)
  }
  bubbles.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  // Idealized local yielding. Approximate shear strain decays with
  // squared distance to the stem. Only the yielded neighbourhood moves.
  const grains=new T.ShaderMaterial({
    uniforms:{...U,tool,lamp,threshold:{value:bathReference.yieldPa/bathReference.modulusPa}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec3 tool;uniform float lamp,threshold;varying float activeGel;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec3 d=p-tool;d.y=min(0.,d.y);
        float gamma=36./(36.+dot(d,d));
        activeGel=smoothstep(threshold,1.,gamma)*lamp;
        p+=normalize(d+vec3(.001))*3.8*activeGel;
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(706./max(1.,-mv.z),.9,4.)+2.2*activeGel;
      }`,
    fragmentShader:`
      varying float activeGel;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.91,.95,.96,(1.-smoothstep(.06,.5,r))*(.42+.52*activeGel));
      }`
  })
  const pts=new T.Points(bubbles,grains)
  root.add(pts);pts.renderOrder=6
  return (x,z,fill,collar,tip,active)=>{
    if(tip)tool.value.copy(tip)
    lamp.value=active?1:0
    root.visible=collar>.01||fill>.01
    root.position.set(x,bed-72,z)
    lip.position.y=69+bathHeight*collar
    wall.scale.y=collar
    pool.visible=pts.visible=fill>.004
    pool.scale.y=fill;pts.position.y=69;pts.scale.y=(bathHeight-1)*fill
  }
}
