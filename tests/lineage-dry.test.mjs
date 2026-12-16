// A separate experiment with the original outer link. No dry nozzle
// or build plate is introduced into the wet Lineage playback.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { solveTip } from '../simulator/lineage/reach.mjs'
const load = file => JSON.parse(readFileSync(new URL('../simulator/doublewall/'+file, import.meta.url)))
const {sin,cos,PI,min,max,hypot,abs} = Math

test('Out_2 on its side fits a shallow deck and confines flagged faces to the first 0.5 mm', t=>{
  const {p,i}=load('arm.json').parts.Out_2
  const coords=Buffer.from(p,'base64'), index=Buffer.from(i,'base64')
  const v=Array.from({length:coords.length/12},(_,n)=>
    [0,4,8].map(j=>coords.readFloatLE(n*12+j)*1000))
  const angle=23*PI/180
  // Right handed, length along the transverse axis. The change of
  // orientation preserves distances and the original bores.
  const flat=v.map(([x,y,z])=>[sin(angle)*y-cos(angle)*z,cos(angle)*y+sin(angle)*z,x])
  const size=[0,1,2].map(i=>max(...flat.map(p=>p[i]))-min(...flat.map(p=>p[i])))
  // Sum projected triangle areas. This deliberately does not infer
  // support mass, bridging quality or whether a slicer will add support.
  function check(points){
    const z0=min(...points.map(p=>p[2]))
    let area=0,high=0
    for(let n=0;n<index.length;n+=12){
      const [a,b,c]=[0,4,8].map(j=>points[index.readUInt32LE(n+j)])
      const z=max(a[2],b[2],c[2])-z0
      if(z<=.25)continue
      const [u,v,w]=b.map((x,i)=>x-a[i]),[l,m,r]=c.map((x,i)=>x-a[i])
      const x=v*r-w*m,y=w*l-u*r,h=u*m-v*l
      if(h < -hypot(x,y,h)*Math.SQRT1_2){
        area-=.5*h
        high=max(high,z)
      }
    }
    return {area,high}
  }
  const src=check(v),dst=check(flat)
  assert.ok(src.area>3400 && dst.area<43 && dst.high<.501)
  assert.ok(size.every((s,i)=>s<[45,180,25][i]))
  t.diagnostic('Out_2 mm '+size.map(s=>s.toFixed(2)).join(' × ')+
    ', flagged projection '+src.area.toFixed(1)+' to '+dst.area.toFixed(1)+' mm²')
})

test('nominal tip reach over a proposed dry work area above still water', t=>{
  const J=load('quilt.json')
  const clearance=.110-J.read.wl[0]
  assert.ok(clearance>.029)
  let gap=Infinity,count=0
  // Existing short tool offset, fixed base, no tool mass or swept body.
  for(let x=-22.5;x<=22.5;x++)for(let y=-90;y<=90;y++)for(let z=110;z<=135;z++){
    const {q:[a,b,c],error}=solveTip([.178+x*.001,y*.001,z*.001])
    assert.ok(error<1e-8)
    gap=min(gap,110-abs(a)*180/PI,b*180/PI,110-b*180/PI,c*180/PI,85-c*180/PI)
    count++
  }
  assert.ok(gap>0)
  t.diagnostic(count+' nominal tip positions, minimum joint margin '+gap.toFixed(2)+' degrees')
})
