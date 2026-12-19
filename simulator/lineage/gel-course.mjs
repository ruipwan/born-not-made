// The shell and its services use the same dimensionless position along
// each side wall. Both ferrules end inside the return, never in the lane.
// Dimensions are in metres. This is the nominal, unpressurised geometry.
const {sin,cos,PI,hypot}=Math
export const tubeRadius=.00225,bore=.00145
const count=192,segments=32
const diff=(a,b)=>a.map((x,i)=>x-b[i])
const unit=a=>a.map(x=>x/hypot(...a))
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
export function courses(point){
  return [1,-1].map(side=>{
    function axis(s){
      const u=.002+.996*s
      // Rounded low point, level entries at both identical cuffs.
      return point(u,.073-.036*sin(PI*u)**2,side)
    }
    const v=[],i=[],path=[],outside=[],inside=[],ends=[]
    let length=0,envelope=0,lumen=0,prevOuter,prevBore
    const join=(a,b,g)=>{
      for(let j=0;j<segments;j++){
        const k=(j+1)%segments
        g.push(a+j,a+k,b+j,b+j,a+k,b+k)
      }
    }
    for(let j=0;j<=count;j++){
      const s=j/count,c=axis(s),f=unit(diff(axis(s+.0001),axis(s-.0001)))
      const h=unit(cross([0,0,1],f)),k=cross(f,h)
      if(j)length+=hypot(...diff(c,path.at(-1)))
      path.push(c)
      const d=Math.min(s,1-s)
      const bell=Math.exp(-((d/.021)**4))
      // A gradual flare under the skin replaces a projecting fitting.
      const ring=r=>{
        const id=v.length/3
        for(let m=0;m<segments;m++){
          const a=m*PI*2/segments
          for(let n=0;n<3;n++)v.push(c[n]+r*(cos(a)*h[n]+sin(a)*k[n]))
        }
        return id
      }
      const outerR=tubeRadius+.00072*bell,innerR=bore+.00027*bell
      const ro=ring(outerR),ri=ring(innerR)
      if(j){
        const frustum=(u,v)=>PI*hypot(...diff(c,path[j-1]))*(u*u+u*v+v*v)/3
        envelope+=frustum(prevOuter,outerR)
        lumen+=frustum(prevBore,innerR)
      }
      prevOuter=outerR
      prevBore=innerR
      if(j){
        const band=d<.018?ends:outside
        join(ro-2*segments,ro,band)
        join(ri,ri-2*segments,inside)
      }
      if(!j)join(ri,ro,ends)
      if(j===count)join(ro,ri,ends)
    }
    i.push(...outside,...inside,...ends)
    return {v:Float32Array.from(v),i:Uint32Array.from(i),path,length,envelope,lumen,collar:outside.length+inside.length}
  })
}
