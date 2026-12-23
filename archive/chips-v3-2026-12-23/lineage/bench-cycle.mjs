// Local wrist coordinates in metres, mechanism readouts in millimetres.
// The shroud top is at z=99 mm and the moving yoke starts at z=100 mm.
import {solveTip} from './reach.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
import {seating} from './bench-hardware.mjs'

export const modules=[
  {key:'core',name:'Compute',stock:[.085,-.092,.105],seat:[.185,-.020,.0986],grams:6.2},
  {key:'reader',name:'Reader',stock:[.085,-.047,.105],seat:[.185,.088,.0986],grams:5.8}
]
export const phase=(t,a,b)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*u*(10+u*(-15+u*6))
}
const clamp=t=>Math.min(1,Math.max(0,t))
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const raised=([x,y,z],d)=>[x,y,z+d]
const travel=([x,y])=>[x,y,.141]
const PARK=[.095,0,.138]
export const pickSeconds=12
export const stopAt={leak:.275,shim:.806}
export const probeTravel=f=>phase(f,.005,.16)-phase(f,.84,.995)
export const opening=f=>.5*(phase(f,.18,.46)-phase(f,.58,.82))

// Pressure difference, effective pad diameter and masses are scenario inputs.
// A vacuum fault keeps the wrist on the tray. A blocked catch holds the part
// under vacuum. A retry begins at the last supported pose.
export function carry(m,time,fault=null){
  const f=clamp(Math.min(time,stopAt[fault]??1))
  const {stock,seat}=m, shim=fault==='shim'?.00055:0
  const shoulder=raised(seat,.0012)
  const press=phase(f,.728,.788)
  const target=raised(seat,shim)
  const knots=[
    [0,PARK],[.119,travel(stock)],[.188,raised(stock,.002)],[.217,stock],[.295,stock],
    [.409,travel(stock)],[.623,travel(seat)],[.707,raised(seat,.0036)],
    [.728,shoulder],[.788,target],[.842,target],[.91,travel(seat)],[1,PARK]]
  const i=knots.findIndex(([t],i)=>i&&t>=f)
  const [a,A]=knots[i-1],[b,B]=knots[i]
  const cup=blend(A,B,phase(f,a,b))
  const compression=.39*(phase(f,.217,.243)-phase(f,.835,.842))+.21*(phase(f,.731,.788)-phase(f,.812,.835))
  const extend=phase(f,0,.1)-phase(f,.91,1)
  const stroke=11*extend-compression
  const arm=solveTip([cup[0]+.028,cup[1],cup[2]-.008+.001*stroke],0,0,-stroke/7)
  arm.crank=clearanceCrank(arm.wrist)
  const travelFraction=press*(1-shim/.0012)
  const seatState=seating(travelFraction)
  const valve=phase(f,.223,.275)-(seatState.latched?phase(f,.804,.835):0)
  const deltaKpa=(fault==='leak'?.3:22)*valve
  const area=Math.PI*6**2
  const suction=deltaKpa*area*.001
  const weight=m.grams*.00981
  const lifted=f>=.295
  const fixed=seatState.latched&&f>=.804
  const held=!fixed&&suction>=2*weight
  const position=!lifted?stock:fixed?seat:cup
  const supported=fixed?'seat':lifted?'cup':'tray'
  // One scalar pressure and a static gravity comparison, no claim about
  // leakage through a real seal, lateral friction, or actuator authority.
  const reason=fault==='leak'&&suction<2*weight?'vacuum':fault==='shim'&&!seatState.latched?'retainer':null
  return {arm,cup,held,position,supported,compression,seatState,travelFraction,
    pressure:deltaKpa,weight,suction,locked:fixed,reason,blocked:!!reason&&f>=stopAt[fault]-1e-8,
    clearance:cup[2]-.008+.001*stroke-.100,phase:f}
}

// The physical gauge has one fixed end and slides under a loose guide.
// A fixed set of four facets would shorten by 3.64 mm at half opening.
// Refine partial end segments to keep the supported gauge length invariant.
export function gauge(row,site){
  const hi=site==='edge'?15:10,lo=hi-4
  const points=[row[hi]]
  let left=27.85,bed=0
  for(let j=hi;j>0&&(left>1e-5||j>lo);j--){
    const a=row[j],b=row[j-1],d=Math.hypot(a[0]-b[0],a[1]-b[1])
    if(j>lo)bed+=d
    if(left>1e-5){
      points.push(blend(a,b,Math.min(1,left/d)))
      left-=Math.min(left,d)
    }
  }
  const span=points.reverse()
  let angle=0
  for(let k=1;k<span.length-1;k++){
    const x=span[k][0]-span[k-1][0],y=span[k][1]-span[k-1][1]
    const u=span[k+1][0]-span[k][0],v=span[k+1][1]-span[k][1]
    // A crease that has just entered the gauge has a short transition zone.
    const edge=Math.min(1,Math.hypot(x,y)/.4,Math.hypot(u,v)/.4)
    angle+=edge*Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI
  }
  return {gap:Math.max(0,2*row[0][0]),angle,slipMm:27.85-bed,span}
}
