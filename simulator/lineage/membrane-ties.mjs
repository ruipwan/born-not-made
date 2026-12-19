// Six-sided interrupted webs span the cavity between the two physical
// surfaces. Sample both sheets at a common material coordinate so a
// change in the shoulder never leaves a loose tie. The lower band is
// reserved for the gel lines. Mass is included in the web allowance.
export function membraneTies(shape){
  const {v,uv,sectionSize:m}=shape,n=v.length/6,points=[],faces=[]
  function sample(r,t){
    let j=r*m
    while(j<(r+1)*m-2 && 1-uv[2*(j+1)+1]<t)j++
    const a=(t-1+uv[2*j+1])/(uv[2*j+1]-uv[2*j+3])
    const p=i=>[0,1,2].map(k=>v[3*i+k]+a*(v[3*i+3+k]-v[3*i+k]))
    return [p(j),p(j+n)]
  }
  const quad=(a,b,c,d)=>faces.push(a,b,c,c,d,a)
  let count=0
  // The 0.6 mm ties end before each manifold and leave adjacent cells
  // connected through short equalisation gaps.
  for(let f=1;f<32;f++){
    const t=f/32
    let first=null,prev=null
    function cap(){
      if(prev==null)return
      // A single station has no longitudinal span. Do not leave a
      // coincident pair of end faces on the skin.
      if(first===prev){
        points.length-=12
        faces.length-=6
        count--
      }else quad(prev,prev+1,prev+2,prev+3)
      prev=null
    }
    for(let r=9;r<=99;r++){
      const a=sample(r,t-.00033),b=sample(r,t+.00033)
      if(Math.min(a[1][2],b[1][2])<.1 ||(r+3*f)%25===0){
        cap()
        continue
      }
      const j=points.length/3
      points.push(...a[0],...b[0],...b[1],...a[1])
      if(prev==null){first=j;quad(j+3,j+2,j+1,j);count++}
      else for(let k=0;k<4;k++){
        const next=(k+1)%4
        quad(prev+k,prev+next,j+next,j+k)
      }
      prev=j
    }
    cap()
  }
  return {v:Float32Array.from(points),i:Uint32Array.from(faces),count}
}
