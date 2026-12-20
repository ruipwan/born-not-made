// Lineage | rigid core on a stationary, air-filled membrane cradle.
// SI units. This is a constrained one-degree-of-freedom model, not FEA.
// The dry contact mode is valid only while the rim clears the water.
import {contact} from './arm-reach.mjs?v=axis1'
export const radius=.076, chord=.047, cx=.24, water=-.008
export function profile(kind){
  const b=kind==='Bowl'
  return {b,L:b?.310:.299,dz:b?.133:.107,n:b?2.55:3.18,z0:.031}
}
export function track(kind){
  const {L,dz,n,z0}=profile(kind), p=[]
  function add(x,z,a,k){
    const f=p[p.length-1]
    const s=f?f.s+Math.hypot(x-f.x,z-f.z):0
    p.push({x,z,a,k,s})
  }
  // Offset the centre from the actual inner meridian by the rolling radius.
  for(let j=0;j<=1400;j++){
    const u=j/1400,m=dz*n/L*u**(n-1),a=Math.atan(m)
    const k=dz*n*(n-1)/L**2*u**(n-2)/(1+m*m)**1.5
    add(cx+L*u-radius*Math.sin(a),z0+dz*u**n+radius*Math.cos(a),a,k/(1-radius*k))
  }
  // Pivot on the fixed end of the sill. Never extrapolate a flying trajectory.
  const ae=p[p.length-1].a
  for(let i=1;i<=320;i++){
    const a=ae*(1-i/320)
    add(cx+L-radius*Math.sin(a),z0+dz+radius*Math.cos(a),a,-1/radius)
  }
  const end=p[p.length-1].s
  function at(s){
    let i=0,j=p.length-1
    while(i+1<j){let mid=(i+j)>>1;if(s<p[mid].s)j=mid;else i=mid}
    const a=p[i],b=p[j],t=Math.max(0,Math.min(1,(s-a.s)/(b.s-a.s)))
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
    const {pitch,q,p:pin,r}=contact(x,z)
    return {x,z,a:a.a+(b.a-a.a)*t,k:a.k+(b.k-a.k)*t,pitch,q,pin,r,
      tipX:x-chord*Math.cos(pitch),tipZ:z-chord*Math.sin(pitch)}
  }
  return {at,end}
}
export const specs={mass:.79, gravity:9.81, sliding:.094, sticking:.135,
  damping:3.4, maxGauge:24000, tau:.043, seatRadius:.015, efficiency:.79, air:1.20}
export function solve(kind,{drive=true,limit=1,load=1}={}){
  const {end,at}=track(kind)
  const {mass,gravity:g,sliding:mu,sticking:muS,damping:c,maxGauge,tau,seatRadius,efficiency,air}=specs
  // The wrist braces a soft cell on the rear land of the folded core.
  // Effective area is the 30 mm seat, not the full unrestrained skin.
  const area=Math.PI*seatRadius**2*efficiency
  const M=mass*load, W=(M-air*Math.PI/3*(radius+chord)**2*(2*radius-chord))*g
  const samples=[],hz=1200,dt=1/hz, seconds=10
  let v=0,s=0,pa=0,stop=false
  for(let i=0;i<=seconds*hz;i++){
    const t=i/hz,a=at(s),sa=Math.sin(a.a),ca=Math.cos(a.a)
    const sin=Math.sin(a.pitch-a.a),cos=Math.cos(a.pitch-a.a)
    // Meter flow using measured velocity, local slope and distance to the lip.
    // The wrist position and camera time never prescribe the core position.
    const speed=Math.min(.043+.010*Math.sin(4.55*t),Math.max(0,(t-.32)*.080),Math.max(0,5*(end-s)))
    const bias=W*sa+mu*(W*ca+M*v*v*a.k)
    let demand=(bias+c*speed+M*(speed-v)*18)/Math.max(.10,cos+mu*sin)
    if(!drive||t<=.32||stop)demand=0
    const valve=Math.max(0,Math.min(limit*maxGauge,demand/area))
    pa+=(valve-pa)*(1-Math.exp(-dt/tau))
    const force=pa*area, N=W*ca+M*v*v*a.k-force*sin
    if(N<0)throw Error('Loss of support at '+t)
    const free=force*cos-W*sa-c*v
    const stuck=Math.abs(v)<1e-6&&Math.abs(free)<=muS*N
    const friction=stuck?free:mu*N*Math.sign(v||free)
    const acc=(free-friction)/M
    if(i%5===0)samples.push({...a,t,s,v,pa,force,N,acc,friction,stop})
    let nv=v+acc*dt
    if(nv*v<0&&Math.abs(free)<=muS*N)nv=0
    v=nv;s+=v*dt
    if(s<0){s=0;v=0} // rear seat
    if(s>=end){s=end;v=0;stop=true} // end of the supported stroke
  }
  return {samples,end,seconds,get:r=>samples[Math.min(samples.length-1,Math.max(0,Math.round(r*(samples.length-1))))]}
}
