// All distances in metres in the robot frame. The original glass contact
// plane stays fixed. The bath is below the approach, never above the sill.
export const dock=Object.freeze({deck:-.015,water:-.045,bottom:-.140533,glass:.008,wave:.003})
export function waterCheck(deltaMm=0){
  const water=dock.water+deltaMm*.001,freeboard=dock.deck-water,clearance=freeboard-dock.wave
  return {water,freeboard,clearance,wet:freeboard<=1e-10,spill:clearance<=1e-10}
}
const {PI,cos,sin,abs,hypot}=Math
const longitudinal=108,turn=36,loops=36
export const depth=.092
// Exact land along both wall feet. The transverse ends turn into the
// flanks with horizontal tangents, without a straight face or corner.
export function footprint(){
  const p=[]
  const side=(i,sign)=>[.047+.386*i/longitudinal,sign*(.147+.013*sin(PI*i/longitudinal)**3)]
  for(let i=0;i<longitudinal;i++)p.push(side(i,-1))
  for(let i=-turn;i<turn;i++)p.push([.433+.027*cos(.5*PI*i/turn),.147*sin(.5*PI*i/turn)])
  for(let i=longitudinal;i>0;i--)p.push(side(i,1))
  for(let i=turn;i>-turn;i--)p.push([.047-.027*cos(.5*PI*i/turn),.147*sin(.5*PI*i/turn)])
  return p
}
function area(points){
  let a=0
  points.forEach(([x,y],j)=>{const [u,v]=points[(j+1)%points.length];a+=x*v-y*u})
  return a*.5
}
const outline=footprint()
export function waterScale(water){
  const t=Math.max(0,Math.min(1,(dock.deck-water)/depth))
  return Math.sqrt(1-t*t)
}
export function waterFootprint(water=dock.water){
  const s=waterScale(water)
  return outline.map(([x,y])=>[.24+(x-.24)*s,y*s])
}
// Integrate the frusta of the exact polygonal belly. A partial interval
// uses the interpolated scale, so this agrees with the rendered triangles.
export function displacement(water=dock.water){
  let v=0
  for(let j=0;j<loops;j++){
    const a=j*PI/(2*loops),b=(j+1)*PI/(2*loops)
    const z=dock.deck-depth*sin(a),Z=dock.deck-depth*sin(b)
    if(water<=Z)continue
    const h=Math.min(water,z)-Z,l=cos(b),r=l+(cos(a)-l)*h/(z-Z)
    v+=h*(l*l+l*r+r*r)/3
  }
  return v*area(outline)
}
export function buildKeel(){
  const v=[],i=[],n=outline.length
  let wall=0,skin=0
  const sheet=(inset,reverse)=>{
    const start=v.length/3
    const face=(a,b,c)=>reverse?i.push(a,c,b):i.push(a,b,c)
    const dz=inset?.006:0,H=depth-dz-inset
    for(let j=0;j<loops;j++){
      const angle=j*PI/(2*loops),z=dock.deck-dz-H*sin(angle)
      for(const [x,y] of outline){
        v.push(.24+(x-.24)*(1-inset/.22)*cos(angle),y*(1-inset/.147)*cos(angle),z)
      }
    }
    const bottom=v.length/3,top=bottom+1
    v.push(.24,0,dock.deck-dz-H,.24,0,dock.deck-dz)
    for(let k=0;k<n;k++){
      const x=start+k,y=start+(k+1)%n
      face(top,x,y)
      for(let j=0;j<loops-1;j++){
        const a=x+n*j,b=y+n*j
        face(a,a+n,b)
        face(b,a+n,b+n)
      }
      face(x+n*(loops-1),bottom,y+n*(loops-1))
    }
  }
  sheet(0,false)
  const outer=i.length
  sheet(.008,true)
  for(let j=0;j<i.length;j+=3){
    const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2]
    const X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2]
    const nx=y*Z-z*Y
    wall+=nx*(v[a]+v[b]+v[c]-.72)/6
    skin+=hypot(nx,z*X-x*Z,x*Y-y*X)/4
  }
  return {v:Float32Array.from(v),i:Uint32Array.from(i),outer,wall,area:skin,wet:displacement(),envelope:displacement(dock.deck)}
}
