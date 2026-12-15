import {test} from 'node:test'
import assert from 'node:assert/strict'
import {solveAir,ambientKPa,packedFraction} from '../simulator/lineage/pneumatics.mjs'
import {airCapacity,inflate,forms,genName,gap,manifoldEnd,ribEnd,radius,unready} from '../simulator/lineage/model.mjs'

// Head capacity in doublewall/quilt.json (q.silicone.air_L), divided
// uniformly for the solver tests. Depths below are a synthetic gradient.
const litres=4.271837339225781
const volumes=Array(24).fill(litres/24)
const depths=Array.from({length:24},(_,i)=>18+3*i)
const run=options=>solveAir({volumes,depths,...options})
const close=(x,y,tol=1e-9)=>assert.ok(Math.abs(x-y)<tol, `${x} vs ${y}`)

// Reconstruct contents independently from gauge pressure and open fraction.
// The initial gas in the collapsed passages is excluded from pump delivery.
const gas=(row,i,V)=>V[i]*(packedFraction+(1-packedFraction)*row.y[i])*(1+row.p[i]/ambientKPa)
function checkBalance(rows,V=volumes,pressure=6.3,flow=1.5){
  const cap=Math.min(pressure,40)
  const dt=rows.seconds/(rows.length-1)
  close(rows.capacityLitres,V.reduce((a,b)=>a+b,0))
  close(rows.freeLitres,rows.at(-1).freeLitres)
  assert.ok(rows.errorLitres<1e-9)
  for(const [index,row] of rows.entries()){
    const {p,y,v,freeLitres,seconds}=row
    close(seconds,index*dt)
    const prev=rows[index-1]
    const inflow=dt*Math.min(flow/60*(1-p[0]/40),.060*(cap-p[0]))
    if(prev)close(freeLitres-prev.freeLitres,inflow)
    let total=0
    for(let i=0;i<24;i++){
      assert.ok(p[i]>=0&&p[i]<=cap&&y[i]>=0&&y[i]<=1)
      if(i)assert.ok(p[i-1]+1e-10>=p[i])
      total+=gas(row,i,V)
      if(!prev)continue
      const left=i ? 0.32*dt*(p[i-1]-p[i]):inflow
      const right=i<23 ? 0.32*dt*(p[i]-p[i+1]):0
      close(gas(row,i,V)-gas(prev,i,V),left-right)
      close(v[i],(y[i]-prev.y[i])/dt)
    }
    close(total-rows.capacityLitres*packedFraction,freeLitres)
  }
}

test('One inlet supplies 24 communicating gas volumes with a blind end',()=>{
  const rows=run()
  checkBalance(rows)
  assert.ok(rows[0].p.every(p=>p===0))
  assert.ok(rows[0].y.every(y=>y===0))
  const mid=rows[Math.floor(rows.length/2)]
  assert.ok(mid.p[0]>mid.p.at(-1)&&mid.y[0]>mid.y.at(-1))
  assert.ok(rows.at(-1).y.every(y=>y===1))
  close(rows.freeLitres,litres*(1+6.3/ambientKPa-packedFraction))
})

test('Actual annular walls conserve the charge throughout all six inflations',()=>{
  const sealed=gap(0,radius)
  assert.equal(sealed.skin,1.2)
  assert.equal(sealed.web,sealed.skin)
  assert.equal(sealed.outer+sealed.inner,0)
  assert.deepEqual(gap(ribEnd,radius),sealed)
  assert.ok(gap(manifoldEnd-.01,radius).web>sealed.web)
  for(let child=1;child<forms.length;child++)for(const rear of [true,false]){
    const {volumes:V}=airCapacity(rear,child)
    assert.equal(V[0],0)
    assert.equal(V.at(-1),0)
    assert.ok(V.slice(1,-1).every(v=>v>0))
    const rows=inflate(6.3,1,rear,child)
    checkBalance(rows,V)
    assert.ok(rows.at(-1).y.every(y=>y===1))
    close(rows.freeLitres,rows.capacityLitres*(1+6.3/ambientKPa-packedFraction))
    assert.ok(rows.freeLitres<=rows.seconds*1.5/60)
    const weak=inflate(3,1,rear,child)
    checkBalance(weak,V,3)
    assert.ok(weak.at(-1).y.at(-1)<.85)
    console.log(genName[child],rear?'Rear':'Front','ambient air',rows.freeLitres.toFixed(3),
      'L in',rows.seconds.toFixed(1),'s, balance error',rows.errorLitres.toExponential(3),'L')
  }
})

test('Sealed end bands and very small capacities do not create or absorb phantom gas',()=>{
  for(const last of [0,1e-12]){
    const V=Float64Array.from(volumes)
    V[11]=0
    V[22]=V[23]=last
    const rows=run({volumes:V})
    checkBalance(rows,V)
    for(const row of rows)close(row.p[23],row.p[21])
    assert.ok(rows.at(-1).y.every(y=>y===1))
  }
})

test('The charge time scales with available volume and the pump rate',()=>{
  const base=run(),slow=run({flowLMin:.75}),fast=run({flowLMin:3})
  checkBalance(slow,volumes,6.3,.75)
  checkBalance(fast,volumes,6.3,3)
  const expanded=rows=>rows.find(row=>row.y.every(y=>y>=.999)).seconds
  assert.ok(expanded(fast)<expanded(base)&&expanded(base)<expanded(slow))
  const more=run({volumes:volumes.map(v=>2*v)})
  close(more.seconds,2*base.seconds)
  close(more.freeLitres,2*base.freeLitres)
  // Increasing nominal flow alone cannot bypass the single inlet restriction.
  const limited=run({flowLMin:24})
  checkBalance(limited,volumes,6.3,24)
  assert.ok(limited.at(-1).y[23]<.5)
})

test('Higher fold stiffness or hydrostatic load resists opening at low pressure',()=>{
  const weak=run({pressure:3}),elastic=run({pressure:3,stiffness:.75})
  const stiff=run({pressure:3,stiffness:1.35}),deep=run({pressure:3,depths:Array(24).fill(230)})
  for(const rows of [weak,elastic,stiff,deep])checkBalance(rows,volumes,3)
  const far=rows=>rows.at(-1).y[23]
  assert.ok(far(elastic)>far(weak)&&far(weak)>far(stiff)&&far(weak)<.7)
  assert.ok(deep.at(-1).y.every(y=>y===0))
  assert.ok(deep.freeLitres>0) // The initial gas pocket can still be compressed.
})

test('Pump and regulator bounds, zero supply and invalid inputs',()=>{
  const off=run({pressure:0})
  checkBalance(off,volumes,0)
  assert.equal(off.freeLitres,0)
  checkBalance(run({pressure:60}),volumes,60)
  for(const invalid of [{volumes:[]},{depths:[NaN,...depths.slice(1)]},{pressure:-1},
    {flowLMin:0},{stiffness:0},{volumes:Array(24).fill(0)},{volumes:Array(24).fill(-1)}]){
    assert.throws(()=>run(invalid),RangeError)
  }
})

// DENSE=1 node --test tests/lineage-air.test.mjs covers every pair of
// settings exposed by the current pressure and crease resistance sliders.
if(process.env.DENSE==='1')test('Slider sweep conserves gas and opening responds monotonically',()=>{
  let count=0,blocked=0,maxError=0
  for(let child=1;child<forms.length;child++)for(const rear of [true,false]){
    const geometry=airCapacity(rear,child)
    const softer=new Float64Array(71).fill(1)
    for(let s=75;s<=135;s+=5){
      let previous=0
      for(let p=15;p<=85;p++){
        const rows=solveAir({...geometry,pressure:p/10,stiffness:s/100})
        const y=rows.at(-1).y,mean=y.reduce((a,b)=>a+b,0)/y.length
        assert.ok(mean+1e-9>=previous&&mean<=softer[p-15]+1e-9)
        previous=softer[p-15]=mean
        maxError=Math.max(maxError,rows.errorLitres)
        if(unready({mean,y}))blocked++
        else assert.ok(mean>=.995&&Math.min(...y)>=.96)
        count++
      }
    }
  }
  assert.ok(blocked>0&&blocked<count&&maxError<1e-9)
  console.log(count,'pressure solves,',blocked,'blocked, maximum balance error',maxError.toExponential(3),'L')
})
