// Gel-supported print. Real envelope moves are kept separate from the
// proposed internal fold passes. Coordinates are in mm up to the IK call.
import {poseForNozzle} from './nozzle.mjs?v=print1'
import {envelope} from './envelope.mjs?v=print1'
const offset=[111,0,58.25], pitch=149/12, rate=20, travel=30, accel=95
const cross=1.86, tau=Math.PI*2
export function planFilm(){
  const runs=[],stops=[]
  let time=0,volume=0,length=0,layer=1,pen=null
  const atXYZ=([x,y,z])=>[x+offset[0],y,z+offset[2]]
  function run(phase,mm,at,on,entry=0,exit=0,area=cross,arc=false){
    if(mm<1e-8)return
    const speed=Math.min(on?rate:travel,Math.sqrt(accel*mm+.5*(entry**2+exit**2)))
    const ta=(speed-entry)/accel,td=(speed-exit)/accel
    const da=ta*(speed+entry)*.5,dd=td*(speed+exit)*.5
    const tc=Math.max(0,(mm-da-dd)/speed),duration=ta+tc+td
    function sample(t){
      const a=Math.max(0,Math.min(t,duration)),b=duration-a
      const s=a<ta?a*(entry+.5*accel*a):b<td?mm-b*(exit+.5*accel*b):da+speed*(a-ta)
      return {f:Math.max(0,Math.min(1,s/mm)),speed:a<ta?entry+accel*a:b<td?exit+accel*b:speed}
    }
    runs.push({id:runs.length,phase,layer,at,on,arc,mm,area,sample,start:time,end:time+duration,length,volume})
    time+=duration
    if(on){volume+=mm*area;length+=mm}
    pen=at(1).p
  }
  function line(end,phase,on=false,entry=0,exit=0,amount=null){
    if(!pen){pen=end;return}
    const a=pen,d=end.map((x,i)=>x-a[i]),mm=Math.hypot(...d)
    if(mm<1e-7)return
    const tangent=d.map(x=>x/mm)
    run(phase,mm,f=>({p:a.map((v,i)=>v+f*d[i]),tangent}),on,entry,exit,amount===null?cross:amount/mm)
  }
  function seek(p,first=false){
    const safe=p[2]+(first?9:2.4)
    if(first)pen=[p[0],p[1],safe]
    else {
      line([pen[0],pen[1],safe],'Lift')
      line([p[0],p[1],safe],'Travel')
    }
    line(p,'Lower')
  }
  for(const ring of envelope){
    stops.push(time)
    const orig=atXYZ(ring[0]),z=orig[2]
    seek(orig,layer===1)
    for(let i=1;i<ring.length;i++)
      line(atXYZ(ring[i]),'Contour',true,0,0,ring[i][3]-ring[i-1][3])
    // The supplied print file specifies only the envelope. Place one
    // continuous return path inside it. Twelve strands span the same 149 mm.
    const r=pitch/2, high=Math.abs(orig[1])-r-1.39
    seek([224+r,-high,z])
    for(let n=0;n<12;n++){
      const sign=n%2===0?1:-1
      line([224+r+n*pitch,high*sign,z],'Fold',true,n?rate:0,n===11?0:rate)
      if(n===11)break
      const xc=224+pitch*(n+1)
      run('Turn',r*Math.PI,f=>{
        const u=Math.PI*f,c=Math.cos(u),s=Math.sin(u)
        return {p:[xc-r*c,sign*(high+r*s),z],tangent:[s,sign*c,0]}
      },true,rate,rate,cross,true)
    }
    layer++
  }
  layer--
  line([pen[0],pen[1],pen[2]+9],'Lift')
  const seconds=time
  function get(t){
    const at=seconds*Math.min(1,Math.max(0,t))
    let a=0,b=runs.length
    while(a+1<b){const j=(a+b)>>1;if(runs[j].start<=at)a=j;else b=j}
    const r=runs[a],{f,speed}=r.sample(at-r.start)
    const tip=r.at(f).p.map(v=>v*.001)
    const ink=r.on?r.mm*f:0
    return {at,id:r.id,phase:t>=1?'Park':r.phase,layer:r.layer,tip,f,speed,
      length:r.length+ink,volume:(r.volume+ink*r.area)*.001,flow:r.on?r.area*speed:0,
      ...poseForNozzle(...tip)}
  }
  return {get,seconds,runs,stops:stops.map(t=>t/seconds),length,volume:volume*.001}
}
// Only one bead changes at a time. A straight run has an elliptical section,
// and a curved return uses true circular arclength. Rewinding or seeking cannot
// deposit anything on a travel move. No sphere is attached to the nozzle.
export function drawFilm(T,group,plan,materials){
  const N=16,depth=.00150
  const strips=plan.runs.filter(r=>r.on).map(r=>{
    const M=r.arc?24:1, pos=new T.BufferAttribute(new Float32Array((M+1)*N*3),3)
    const norm=new T.BufferAttribute(new Float32Array(pos.array.length),3)
    const g=new T.BufferGeometry(),ix=[]
    const material=materials[r.phase==='Contour'?0:1]
    g.setAttribute('position',pos);g.setAttribute('normal',norm)
    const mesh=new T.Mesh(g,material)
    mesh.name='Layer '+r.layer+' / '+r.phase+' '+r.id
    mesh.renderOrder=2;mesh.frustumCulled=false
    group.add(mesh)
    const rx=r.area*1e-6/(Math.PI*depth*.5),rz=depth/2
    for(let i=0;i<M;i++)for(let j=0;j<N;j++){
      const a=i*N+j,b=i*N+(j+1)%N
      ix.push(a,b,a+N,b,b+N,a+N)
    }
    g.setIndex(ix)
    let last=0
    function update(state){
      const f=state.id>r.id?1:state.id<r.id?0:state.f
      mesh.visible=f>1e-6
      if(!mesh.visible||last===f)return
      last=f
      for(let i=0;i<=M;i++){
        const {p,tangent:[tx,ty]}=r.at(f*i/M)
        for(let j=0;j<N;j++){
          const a=tau*j/N,c=Math.cos(a),s=Math.sin(a),k=i*N+j
          pos.setXYZ(k,p[0]*.001-rx*c*ty,p[1]*.001+rx*c*tx,p[2]*.001+rz*(s-1))
          const u=c/rx,v=s/rz,l=Math.hypot(u,v)
          norm.setXYZ(k,-ty*u/l,tx*u/l,v/l)
        }
      }
      pos.needsUpdate=true;norm.needsUpdate=true
      g.computeBoundingSphere()
    }
    return update
  })
  return state=>{for(const update of strips)update(state)}
}
