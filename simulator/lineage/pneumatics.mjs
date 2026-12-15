// Only the space BETWEEN the skins is charged. Volumes are the full-open
// gas capacities in litres, after subtracting webs, seals and retained gel.
// A small residual channel in the folded wall starts at ambient pressure.
export const ambientKPa=101.325, packedFraction=.02

// A linear pump curve between the two nominal endpoints in simple.json
// (grow.pump_L_min and grow.pump_kPa). The regulator can only reduce supply.
// Conductances are assumed L/(s kPa) for one inlet and for all the parallel
// passages crossing one axial boundary. There is no pump per channel.
const shutoff=40,port=.060,link=.32

export function solveAir({pressure=6.3,stiffness=1,volumes,depths,flowLMin=1.5}){
  if(volumes?.length!==24||depths?.length!==24||
    ![...volumes,...depths,pressure].every(x=>Number.isFinite(x)&&x>=0)||
    ![flowLMin,stiffness].every(x=>Number.isFinite(x)&&x>0))
    throw RangeError('Expected 24 air capacities in L, 24 depths in mm, nonnegative gauge pressure, positive stiffness and pump rate.')
  const n=volumes.length,capacityLitres=volumes.reduce((s,x)=>s+x,0)
  if(!(capacityLitres>0&&Number.isFinite(capacityLitres)))throw RangeError('The wall needs a positive air capacity.')

  // Quasi-static mechanics. Hydrostatic load comes from mean submerged
  // depth in mm. The 1.1 kPa crease threshold and 3.1 kPa rise to the
  // geometric stop are design assumptions, not silicone test results.
  const load=Float64Array.from(depths,d=>.00981*d+1.1*stiffness)
  const span=3.1*stiffness,rate=flowLMin/60,cap=Math.min(pressure,shutoff)
  // The controller budgets an ideal full charge and 40% for line losses
  // and pressure equalisation. It stops on time even for a stalled fold.
  const fullCharge=capacityLitres*(1+cap/ambientKPa-packedFraction)
  const seconds=1.4*fullCharge/rate
  const steps=240
  const dt=seconds/steps
  if(!(dt>0&&Number.isFinite(seconds)&&Number.isFinite(span)))
    throw RangeError('Air charge time or compliance outside numeric range.')
  const mass=Float64Array.from(volumes,x=>x*packedFraction)
  const next=new Float64Array(n),frames=[]
  const off=dt*link,diag=new Float64Array(n),rhs=new Float64Array(n)
  let freeLitres=0
  for(let step=0;step<=steps;step++){
    const p=new Float64Array(n),y=new Float64Array(n),v=new Float64Array(n)
    if(step){
      // Implicit finite volumes. Start from the previous pressure and solve
      // all stations together. Only adjacent bins communicate, so the
      // Jacobian is tridiagonal even when a tip has zero gas capacity.
      p.set(frames[step-1].p)
      // Each of 24 stations has two compliance transitions. Allow further
      // Newton iterations for the pressure-dependent pump and gas volume.
      for(let it=0;it<64;it++){
        const pump=rate*(1-p[0]/shutoff),valve=port*(cap-p[0])
        const injected=dt*Math.min(pump,valve)
        let err=0,scale=capacityLitres
        for(let i=0;i<n;i++){
          const ratio=1+p[i]/ambientKPa
          y[i]=Math.max(0,Math.min(1,(p[i]-load[i])/span))
          const gap=volumes[i]*(packedFraction+(1-packedFraction)*y[i])
          // Store isothermal PV as litres at ambient pressure.
          next[i]=gap*ratio
          const compliance=p[i]>=load[i]&&p[i]<load[i]+span?
            volumes[i]*(1-packedFraction)/span:0
          const left=i?off*(p[i-1]-p[i]):injected
          const right=i+1<n?off*(p[i+1]-p[i]):0
          rhs[i]=left+right+mass[i]-next[i]
          err=Math.max(err,Math.abs(rhs[i]))
          const inlet=i?off:dt*(pump<valve?rate/shutoff:port)
          diag[i]=gap/ambientKPa+ratio*compliance+inlet+(i+1<n?off:0)
          scale=Math.max(scale,diag[i]*p[i])
        }
        if(err<=8*Number.EPSILON*scale){
          freeLitres+=injected
          break
        }
        if(it===63)throw new Error('Pressure balance did not converge')
        // Elimination and back substitution for the pressure increments.
        for(let i=1;i<n;i++){
          const w=off/diag[i-1]
          diag[i]-=off*w
          rhs[i]+=rhs[i-1]*w
        }
        let advance=1
        for(let i=n-1;i>=0;i--){
          rhs[i]=(rhs[i]+(i+1<n?off*rhs[i+1]:0))/diag[i]
          const stop=p[i]<load[i]?load[i]:load[i]+span
          if(p[i]<stop&&rhs[i]>0)advance=Math.min(advance,(stop-p[i])/rhs[i])
        }
        // Stop the coupled advance at the next change in compliance.
        for(let i=0;i<n;i++){
          const stop=p[i]<load[i]?load[i]:p[i]<load[i]+span?load[i]+span:cap
          p[i]=Math.max(0,Math.min(stop,cap,p[i]+rhs[i]*advance))
        }
      }
      mass.set(next)
      for(let i=0;i<n;i++)v[i]=(y[i]-frames[step-1].y[i])/dt
    }
    frames.push({p,y,v,seconds:seconds*(step/steps),freeLitres})
  }
  const stored=mass.reduce((s,x)=>s+x,0)-capacityLitres*packedFraction
  return Object.assign(frames,{seconds,capacityLitres,freeLitres,errorLitres:Math.abs(stored-freeLitres)})
}
