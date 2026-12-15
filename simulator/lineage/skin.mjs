import {forms,PI,TAU,clamp,mix,ramp,bell,channels,seats,halfGap,bathHeight,bathReference,sample,folded,profile,rise,length,bed,reach,WATER,AXIS} from './model.mjs'
import {V,U,group,mesh,metal,basic,cyl,torus,shadow,vertex,lit,glow,oval} from './stage.mjs'
const T=THREE
const silky=metal(0xcac8bb,0xfff9ec,52)
const dark=metal(0x323638,0x949799,38)
const silver=metal(0x969995,0xf9fafb,55)
const rim=metal(0xe2dfcf,0xfefbf4,80,{transparent:true,opacity:.77,depthWrite:false})
function material(inside,tail){
  return new T.ShaderMaterial({
    uniforms:{...U,inner:{value:inside?1:0},gelled:{value:0},unfurled:{value:0},inUse:{value:0},alpha:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:vertex,
    fragmentShader:lit+`
    uniform float inner,gelled,unfurled,inUse,alpha,cut;
    void main(){
      vec3 eye=normalize(cameraPosition-wp);
      vec3 n=normalize(wn);
      if(!gl_FrontFacing)n=-n;
      float nv=abs(dot(n,eye));
      float fres=pow(1.-nv,2.6);
      float a=v.y*6.2831853;
      float stripe=abs(fract(v.y*36.+.5)-.5);
      float seam=1.-smoothstep(.006,.075,stripe);
      float crease=abs(fract(v.x*7.+.5)-.5);
      float cinch=1.-smoothstep(.001,.014,crease);
      float warp=sin(6.2831853*(v.x*43.+v.y*72.));
      float weft=sin(6.2831853*(v.x*43.-v.y*72.));
      float thread=smoothstep(.91,1.,max(weft,warp))*(1.-smoothstep(.0007,.0048,fwidth(v.y)));
      float under=1.-smoothstep(${WATER-3}.,${WATER+3}.,wp.y);
      float face=step(0.,dot(normalize(wn),eye));
      float dir=smoothstep(-.12,.2,sin(a));
      if(cut>.5&&sin(a)>.0)discard;
      float op=1.-inUse*(.91*mix(.32,1.,face))*max(dir,.5);
      float spot=field(wp.xz);
      vec3 h=normalize(vec3(-.24,.89,.4));
      vec3 b=normalize(vec3(.28,.69,-.71));
      float d=.092+.37*max(0.,dot(n,h))+.25*max(0.,dot(n,b));
      float wrap=.13*max(0.,n.y+.3)+.075*cos(a*9.+1.);
      vec3 colour=mix(vec3(.835,.86,.842),vec3(1.,.963,.87),.36+.3*n.y);
      vec3 s=colour*(d+wrap+.078*thread+.14*seam+.14*cinch)*(.58+.41*spot);
      s+=vec3(1.,.97,.88)*(.42*spec(n,eye,h,47.)+1.65*spec(n,eye,h,380.));
      s+=vec3(.86,.938,1.)*(.67*spec(n,eye,b,96.)+.46*spec(n,eye,vec3(-.7,.19,-.75),162.));
      s+=vec3(.83,.916,.94)*fres*(.79+.24*unfurled);
      float l=length(wp-tool);s+=lamp*vec3(1.,.82,.62)*.87*exp(-l*.016);
      s+=.024*(hash(floor(wp.xy*2.+wp.z))-.5);
      s=mix(s,s*vec3(.66,.79,.86)+caustic(wp.xz+wp.y)*.17,under);
      float side=abs(cos(a));
      float lateral=(1.-smoothstep(.004,.029,abs(cos(a)-.09-.042*sin(v.x*6.))))*unfurled;
      float gill=abs(fract((v.x+.26*side*side)*30.)-.5);
      float slit=(1.-smoothstep(.02,.13,gill))*smoothstep(.435,.46,v.x+.26*side*side)
        *(1.-smoothstep(.59,.61,v.x+.26*side*side))*(1.-smoothstep(.22,.51,side))*unfurled*${tail?'0.':'1.'};
      s*=1.-.58*slit;
      s+=.16*lateral;
      float opacity=.24+.09*unfurled+.24*slit+.22*lateral+.49*fres+.18*seam+.16*cinch+.09*thread+.08*unfurled;
      opacity*=mix(1.,.49,inner)*mix(.56,1.,face)*op*alpha;
      gl_FragColor=vec4(s*(1.-inner*.22),min(.97,opacity));
    }`
  })
}
// Each skin and its cuff keep the same section indices from the compact
// print through deployment. The webs are separate quads joining the skins.
const R=80,A=180,S=A+1, count=(R+1)*S
const angles=Array.from({length:S},(_,j)=>[j*TAU/A,Math.cos(j*TAU/A),Math.sin(j*TAU/A)])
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
  for(let i=4;i<R-3;i++)for(let j=0;j<A;j+=A/channels){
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
// Ruled, flexible membranes carried by the shell. Roots follow sampled
// skin vertices. Waves lag from the peduncle out into the trailing rays.
function fins(root,tail,id){
  const shape=forms[id],M=56,N=18
  const mat=new T.ShaderMaterial({uniforms:{...U},transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:vertex,fragmentShader:lit+`
    void main(){
      vec3 n=normalize(wn),eye=normalize(cameraPosition-wp);
      if(!gl_FrontFacing)n=-n;
      float c=abs(dot(n,eye)),d=.31+.32*abs(n.y)+.34*field(wp.xz);
      float ridge=abs(fract(v.x*16.+.5)-.5);
      float rays=(1.-smoothstep(.012,.052+min(.32,fwidth(v.x)*12.),ridge))*.83;
      float e=min(v.y,min(v.x,1.-v.x));
      float trim=1.-smoothstep(.001,.034,e);
      float sheen=pow(1.-c,2.3);
      float light=spec(n,eye,vec3(.32,.81,-.29),48.);
      vec3 silk=mix(vec3(.52,.65,.70),vec3(1.,.963,.85),v.y);
      vec3 col=silk*(d+.42*rays+.64*trim+sheen*.67)+light*.96;
      gl_FragColor=vec4(col,(.29+.16*v.y+.44*rays+.51*trim+.26*sheen)*(.75+.25*smoothstep(.01,.56,1.-v.y)));
    }`})
  const sheets=[]
  function foil(draw,side=0){
    const geo=new T.PlaneGeometry(1,1,M,N),p=mesh(root,geo,mat)
    p.frustumCulled=false;p.renderOrder=5
    sheets.push((front,t,k,cut,beat)=>{
      p.visible=k>.015&&!(cut&&side>0)
      if(!p.visible)return
      const a=geo.attributes.position
      for(let i=0;i<=M;i++){
        const u=i/M
        for(let j=0;j<=N;j++){
          const r=j/N
          const v=draw(front,t,k,u,r,beat)
          a.setXYZ(j*(M+1)+i,v[0],v[1],v[2])
        }
      }
      a.needsUpdate=true;geo.computeVertexNormals()
    })
  }
  function point(a,u,angle){
    const k=u*R,i=Math.floor(k),j=Math.round(angle*A)%A
    const off=i*S+j,t=k-i
    return [mix(a.getX(off),a.getX(off+S),t),mix(a.getY(off),a.getY(off+S),t),mix(a.getZ(off),a.getZ(off+S),t)]
  }
  if(tail){
    foil((a,t,k,u,r,beat)=>{
      const q=2*u-1,b=Math.abs(q),v=k*r,root=.958-.095*b
      const top=point(a,root,0),bot=point(a,root,.5)
      const x=mix(bot[0],top[0],u),y=mix(bot[1],top[1],u),z=mix(bot[2],top[2],u)
      const blade=shape.sweep+15-shape.fork*(1-b**2.4)+13*q
      const phase=t*shape.beat-3.65-1.65*r+id
      return [x+v*(blade+18*b*(1-r)-12*Math.sin(PI*b)),y+v*(q*shape.span*(1+.085*q)-17*q)+3*v*Math.sin(phase*1.3),
        z+v*((24+beat*29)*Math.sin(phase)+4.2*Math.sin(14*PI*u-4*r+t)+q*11)]
    })
    foil((a,t,k,u,r)=>{
      const p=point(a,.024+u*.66,0)
      const v=k*r*Math.sin(PI*u)**.78
      return [p[0]+v*(142+shape.sail*.45-104*u),p[1]+v*shape.sail*(1.51-1.15*u),
        p[2]+v*(9*Math.cos(13*u+t)+3.4*Math.sin(17*PI*u-4*r+t))]
    })
  }else{
    for(const s of [-1,1]){
      foil((a,t,k,u,r)=>{
        const p=point(a,.32+u*.225,s>0?.248:.752)
        const v=k*r*Math.sin(PI*u)**.67
        const phase=shape.beat*t+id-3*r-u
        return [p[0]-v*(187+shape.sail*.7-73*u),p[1]+v*(-18+42*Math.sin(phase)+3*Math.cos(42*u)),
          p[2]+s*v*(123+shape.crown*2-65*u+13*Math.sin(phase*.65))]
      },s)
    }
  }
  return (front,t,air,cut,beat)=>{for(const update of sheets)update(front,t,ramp(air.y[tail?22:12],.36,.99),cut,beat)}
}
export function shell(scene,tail,id){
  const root=group(scene),out=mesh(root,geometry(),material(false,tail)),ins=mesh(root,geometry(),material(true,tail))
  out.renderOrder=4;ins.renderOrder=3
  const web=mesh(root,bridges(),basic(0xd3d6d2,{transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}))
  web.renderOrder=3
  const foils=fins(root,tail,id),form=forms[id]
  const seatsGroup=group(root)
  const band=seamLoop(root,rim),corded=seamLoop(root,metal(0x898982,0xfdfbf3,38)),lip=seamLoop(root,rim)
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
  let last=-1,oldTime=-4
  const compact=new Float32Array(count),puff=new Float32Array(count)
  for(let i=0;i<=R;i++)for(let j=0;j<=A;j++){
    const [a]=angles[j],u=i/R
    compact[i*S+j]=folded(u,a,tail,id)
    puff[i*S+j]=Math.pow(Math.abs(Math.sin(channels*a*.5)),.78)*Math.min(1,u*16,(1-u)*16)
  }
  function move({position,yaw,tilt,air,time,printing,use,ring,insert,cut,open=1,scale=1,beat=0}) {
    root.visible=true;root.position.copy(position);root.rotation.set(0,yaw,tilt,'YZX')
    const opening=air.mean
    const along=length(tail,id)*scale
    const crop=printing===null?1:Math.floor(printing*R)/R
    const K=Math.floor(crop*R)*A*6
    const show=printing===null
    for(const m of [out,ins]){
      m.frustumCulled=false;m.geometry.setDrawRange(0,K);m.visible=K>0
      const u=m.material.uniforms
      u.unfurled.value=opening;u.inUse.value=use;u.alpha.value=show?1:.71
    }
    web.visible=show;web.frustumCulled=false;web.material.opacity=(cut?.08:.14)*(1-use*.95)
    const front=out.geometry.attributes.position,back=ins.geometry.attributes.position
    const recalc=last!==opening||(opening>.01&&Math.abs(time-oldTime)>.044)
    if(recalc){
      last=opening;oldTime=time
      let x=0,prev=air.y[0]
      for(let i=0;i<=R;i++){
        const u=i/R,f=sample(air.y,u),pressure=sample(air.p,u),speed=sample(air.v,u)
        if(i)x+=(rise+(along-rise)*.5*(prev+f))/R
        prev=f
        const extra=ramp(pressure,3.1,8.2)*f
        const nose=tail?0:(122-form.lip)*(1-open)*ramp(u,.465,1)
        const full=(profile(u,tail,id)-nose)*(1+(.014*extra+.006*Math.sin(time*1.53+id+u*4))*Math.sin(PI*u))
        const droop=(tail?7:-5)*Math.sin(PI*u)*f
        const bend=bell(u)*Math.sin(time*.94+u*5+id)*3*f-13*(1-f)*opening*u
        const zshift=f*(u*u*5*Math.sin(time*.86+u*4+id)+speed*24*Math.sin(PI*u)
          +(tail?ramp(u,.4,.995)*(29+beat*34)*Math.sin(time*form.beat-3.65*u+id):0))
        const taper=1-f*(tail?.41*ramp(u,.4,.96):.13*(1-open)*ramp(u,.68,1))
        const arch=tail?f*8*bell(u):f*(form.crown*.52*bell(u)-6*(1-open)*u**3)
        const fold=(1-f)*f*4
        for(let j=0;j<=A;j++){
          const k=i*S+j,[a,ca,sa]=angles[j]
          const ripple=(Math.cos(a*9+u*38+id)*2.1+Math.sin(5*a-24*u+time*1.75)*1.2)*fold
          const dent=-1.65*Math.exp(-Math.pow(Math.sin(7*PI*u)*7,2))*f
          let rad=mix(compact[k],full,f)+ripple+dent
          rad+=f*bell(u)*(2.3*Math.sin(a*3+id*2+u*11+time*.51)+1.4*Math.sin(9*a+u*18-time*.68))+fold*4.7*Math.cos(9*a-9*u+time*.75)+f*.48*Math.sin(a*7+u*12)*Math.sin(PI*u)
          const mid=rad*ca+AXIS+droop
          const under=clamp((WATER-mid)/92)
          const gap=mix(halfGap,(3.8+3.6*puff[k])*(1-.16*under)*(1+extra*.12),f)
          const Y=droop+bend+f*under*1.8+arch
          const X=x+f*u*u*(2.1*Math.cos(5*a+time*1.3+id)+1.7*Math.sin(3*a+u*18-time*.56))+u*(3.2*fold*Math.sin(a*4+u*25)-(!tail?f*(ca+1)*9*u**4:0))
          const outer=rad+gap,inner=Math.max(.4,rad-gap)
          front.setXYZ(k,X,Y+outer*ca,zshift+outer*sa*taper)
          back.setXYZ(k,X,Y+inner*ca,zshift+inner*sa*taper)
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
      band.trace(front.array,0,4.7,3);corded.trace(back.array,0,2.85,2.6)
      lip.trace(front.array,R*S,tail?3.5:4.6)
      for(let j=0;j<seats;j++)tabs[j].position.fromArray(front.array,j*(A/seats)*3)
      inlet.position.fromArray(front.array,0);inlet.position.x=9
    }
    foils(front,time,air,cut,beat)
    band.visible=corded.visible=ring&&(show||crop>=1/R)
    lip.visible=show;seatsGroup.visible=ring&&insert>.01;inlet.visible=show
    for(let j=0;j<seats;j++){
      tabs[j].visible=!(cut&&j>=1&&j<=4)
      tabs[j].scale.setScalar(.55+.45*opening)
      tabs[j].position.x=-16*(1-insert)
    }
    s.visible=show;s.position.copy(position).add(V((rise+(along-rise)*opening)/2,0,0).applyQuaternion(root.quaternion))
    s.position.y=1.5;s.rotation.order='YXZ';s.rotation.y=yaw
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
