// Lineage | rigid core on a stationary, air-filled membrane cradle.
// SI units. This is a constrained one-degree-of-freedom model, not FEA.
// The dry contact mode is valid only while the rim clears the water.
import {mount,contact} from './arm-reach.mjs?v=cradle2'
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
    // Motion at the mechanical contact is resolved separately at each
    // output sample, including free approach and unloading.
    const pitch=.30*Math.min(1,Math.max(0,(x-.24)/.31))**2
    return {x,z,a:a.a+(b.a-a.a)*t,k:a.k+(b.k-a.k)*t,pitch}
  }
  return {at,end}
}
const ease=u=>{const t=Math.min(1,Math.max(0,u));return t*t*t*(10+t*(6*t-15))}
// Joint moments required to transmit only the force at the active tool.
// Pin locations are the same as the four-bar FK in arm-four.mjs.
export function moments(q,P,pitch,F){
  const [yaw,upper,lower]=q,{sin,cos}=Math
  const x=P[0]-mount[0],y=P[1]-mount[1],z=P[2]-mount[2]-.105
  const ux=.150417552167292*sin(upper),uz=.150417552167292*cos(upper)
  const xr=x*cos(yaw)+y*sin(yaw)-.099
  const fr=F*cos(pitch)*cos(yaw),fv=F*sin(pitch)
  const wy=(.099+ux+.15081922954318522*cos(lower))*sin(yaw)
  return [-y*F*cos(pitch), uz*fr-ux*fv, -.15081922954318522*(sin(lower)*fr+cos(lower)*fv), (wy-y)*F*cos(pitch)]
}
export const specs={mass:.79, gravity:9.81, sliding:.094, sticking:.135,
  damping:3.4, maxGauge:24000, tau:.058, volume:.000787073625656,seatRadius:.013, efficiency:.79, air:1.20}
export function solve(kind,{drive=true,limit=1,load=1}={}){
  const {end,at}=track(kind)
  const {mass,gravity:g,sliding:mu,sticking:muS,damping:c,maxGauge,tau,seatRadius,efficiency,air}=specs
  const area=Math.PI*seatRadius**2*efficiency
  const M=mass*load,W=(M-air*specs.volume)*g
  const samples=[],hz=1200,dt=1/hz,seconds=10
  const engage=.76
  let v=0,s=0,pa=0,stop=false,arrival=Infinity
  for(let i=0;i<=seconds*hz;i++){
    const t=i/hz,a=at(s),sa=Math.sin(a.a),ca=Math.cos(a.a)
    const sin=Math.sin(a.pitch-a.a),cos=Math.cos(a.pitch-a.a)
    // The crank backs a shallow diaphragm. Its force is limited by charge
    // pressure and the contact area. No thrust across an open air gap.
    const gap=.010*(1-ease(t/engage))+.010*ease((t-arrival-.245)/.76)
    const ramp=ease((t-engage)/.82)
    // Compensate for valve lag using the known change in grade just ahead.
    // Slow down before the transition onto the fixed radius of the lip.
    const vf=.052, remaining=Math.max(0,end-s)
    const speed=Math.min(vf*ramp,Math.sqrt(.14*remaining),7.0*remaining)
    const tAhead=at(Math.min(end,s+Math.max(0,v)*tau))
    const angle=tAhead.pitch-tAhead.a
    const bias=W*Math.sin(tAhead.a)+mu*(W*Math.cos(tAhead.a)+M*v*v*tAhead.k)
    const dv=remaining<.019?-Math.min(.067,7*speed):0
    let demand=(bias+c*speed+M*((speed-v)*19+dv))/Math.max(.10,Math.cos(angle)+mu*Math.sin(angle))
    if(!drive||gap>1e-10||t<=engage||stop)demand=0
    const valve=Math.max(0,Math.min(limit*maxGauge,demand/area))
    pa+=(valve-pa)*(1-Math.exp(-dt/tau))
    const force=gap>1e-10?0:pa*area, N=W*ca+M*v*v*a.k-force*sin
    if(N<0)throw Error('Loss of support at '+t)
    const free=force*cos-W*sa-c*v
    const stuck=Math.abs(v)<1e-6&&Math.abs(free)<=muS*N
    const friction=stuck?free:mu*N*Math.sign(v||free)
    const acc=(free-friction)/M
    if(i%5===0){
      const pose=contact(a.x,a.z,gap)
      if(Math.abs(pose.pitch-a.pitch)>1e-8)throw Error('Contact axis mismatch')
      const {q,p:pin,r,crank}=pose
      const torque=moments(q,pin,a.pitch,force)
      samples.push({...a,q,pin,crank,r,gap,t,s,v,pa,force,N,acc,friction,stop,torque,
        phase:t<engage?'Approach':!drive||!limit?'Air off':t>=arrival+.245?'Release':stop?'Rest':v<.00001&&s>.004?'Hold':'Push'})
    }
    let nv=v+acc*dt
    if(nv*v<0&&Math.abs(free)<=muS*N)nv=0
    v=nv;s+=v*dt
    if(s<0){s=0;v=0}
    if(s>=end||end-s<.00001&&v>=0&&v<.0006){
      if(!stop){arrival=t+dt;stop=true}
      s=Math.min(end,s);v=0
    }
  }
  return {samples,end,seconds,get:r=>samples[Math.min(samples.length-1,Math.max(0,Math.round(r*(samples.length-1))))]}
}
