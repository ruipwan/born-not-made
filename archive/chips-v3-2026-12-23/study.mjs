// Cross-section through the low, moving part of the right gel gate.
// Follow the very same material vertices on the closed and posed meshes.
// Input is in metres, output coordinates are millimetres.
export function gateSection(J, shape, opened) {
  const row = [], face = .48-J.hull.dock[0]
  // The display geometry includes both skins. Only use the outside.
  for (let a=0; a<shape.v.length/2; a+=3) {
    const [x,y,z]=shape.v.subarray(a,a+3)
    if (Math.abs(z-.0805)<1e-6 && Math.abs(x-face)<1e-6 && y>=0 && y<=.111401) {
      row.push([y*1000,opened.v[a+1]*1000,(Math.fround(face)-opened.v[a])*1000])
    }
  }
  row.sort((a,b)=>a[0]-b[0])
  if (row.length!==17) throw Error('Unexpected gate topology')
  // The gate folds in one angle, using the sampled fully open geometry
  // to recover its travel. Check the interpolation against intermediate poses.
  const theta = Math.acos((row.at(-1)[0]-row[0][1])/row.at(-1)[0])
  return f=>{
    const s=Math.sin(f*theta)/Math.sin(theta)
    const t=(1-Math.cos(f*theta))/(1-Math.cos(theta))
    return row.map(([y,Y,X])=>[y+(Y-y)*t,X*s])
  }
}
export const zones = {bend:[6,10], edge:[11,15]}
export function measure(row, site) {
  const [lo,hi] = zones[site]
  let turn=0
  for(let i=lo+1;i<hi;i++){
    const [a,b,c]=row.slice(i-1,i+2)
    const x=b[0]-a[0], y=b[1]-a[1], u=c[0]-b[0], v=c[1]-b[1]
    turn+=Math.atan2(Math.abs(x*v-y*u),x*u+y*v)
  }
  return {gap:Math.max(0,2*row[0][0]), angle:turn*180/Math.PI, span:row.slice(lo,hi+1)}
}
