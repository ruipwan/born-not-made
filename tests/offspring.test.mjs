import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {birthSkin} from '../simulator/lineage/offspring.mjs'
import {slotContact} from '../simulator/lineage/succession.mjs'
const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const shape=sharedShellShape(J),skin=birthSkin(J,shape)
const V=shape.v.slice(),I=shape.i.subarray(0,shape.outer)
const near=(a,b,err=1e-7)=>assert.ok(Math.abs(a-b)<err,a+' vs '+b)
function height(x,y){
  let top=-Infinity
  for(let k=0;k<I.length;k+=3){
    const a=3*I[k],b=3*I[k+1],c=3*I[k+2]
    const u=V[b]-V[a],v=V[b+1]-V[a+1],r=V[c]-V[a],s=V[c+1]-V[a+1]
    const det=u*s-v*r
    if(Math.abs(det)<1e-10)continue
    const dx=x-V[a],dy=y-V[a+1],m=(s*dx-r*dy)/det,n=(u*dy-v*dx)/det
    if(m< -1e-6||n< -1e-6||m+n>1+1e-6)continue
    top=Math.max(top,(1-m-n)*V[a+2]+m*V[b+2]+n*V[c+2])
  }
  return top
}
const extrema=()=>{
  let lo=Infinity,hi=-Infinity
  for(let i=2;i<V.length;i+=3){lo=Math.min(lo,V[i]);hi=Math.max(hi,V[i])}
  return [lo,hi]
}
test('printing reaches the last bead before the two contact patches settle',()=>{
  skin.update(V,{open:0,loft:1,z:0})
  const [a,b]=extrema()
  near(a,.004);near(b,.0865)
  skin.update(V,{open:0,z:0})
  // Sample across both faces. A skipped pleat can leave a slot under
  // the suction cup even if the centre and corners are level.
  for(const x of [.132,.225])for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)
    near(height(x+.0525+i*.00765/5,j*.00765/5),.0785,.000003)
})
test('inflation is grounded until the fully open mesh matches the original on both skins',()=>{
  for(let i=0;i<=400;i++){
    skin.update(V,{open:i/400,lift:0,z:J.tank.zf-.0037})
    near(extrema()[0],J.tank.zf)
  }
  assert.deepEqual(V,shape.v)
  skin.update(V,{open:1,lift:1,z:J.tank.zf-.0037})
  near(extrema()[0],J.tank.zf)
  skin.update(V,{open:1,lift:0,z:J.tank.zf-.0037})
  assert.deepEqual(V,shape.v)
})
test('the cut slot cannot hold the tail above glass or let the inner layer through it',()=>{
  const mesh=(a,b)=>({geometry:{attributes:{position:{array:[0,0,a,0,0,b]}},index:{array:[1]}}})
  const m=[mesh(-.03,.008),mesh(-.04,.002)]
  near(slotContact(0,m,31),0)
  near(slotContact(0,m,107),-.002)
  m[1]=mesh(-.04,-.001)
  near(slotContact(0,m,77.5),.001)
  near(slotContact(0,m,109),.001)
  near(slotContact(0,m,0),.001)
})
