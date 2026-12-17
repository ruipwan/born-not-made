// Test the dock in the tail's local frame. A sloped seam means the two
// axis-aligned bounding boxes overlap even when the shells only touch.
// Inside the intersection of two projected triangles the axial gap is
// affine. Its minimum occurs at a projected vertex or an edge crossing.
const {min,max,abs,floor}=Math
const cross=(y,z,u,v)=>y*v-z*u
const eps=1e-11
function* faces({v,t},head,right=false){
  const points=Array.from({length:v.length/3},(_,i)=>{
    const [x,y,z]=v.slice(i*3,i*3+3)
    return right?[.48-x,-y,z]:[x,y,z]
  })
  for(let i=0;i<t.length;i+=3){
    const a=points[t[i]],b=points[t[i+1]],c=points[t[i+2]]
    if(head?min(a[0],b[0],c[0])>.12:max(a[0],b[0],c[0])<-.10)continue
    yield {p:[a,b,c],
      y0:min(a[1],b[1],c[1]),y1:max(a[1],b[1],c[1]),
      z0:min(a[2],b[2],c[2]),z1:max(a[2],b[2],c[2])}
  }
}

function vertices(points,[a,b,c],sign){
  const u=b[1]-a[1],v=b[2]-a[2],s=c[1]-a[1],t=c[2]-a[2]
  const det=cross(u,v,s,t)
  let gap=Infinity
  if(abs(det)<1e-16)return gap
  for(const [x,y,z] of points){
    const f=cross(y-a[1],z-a[2],s,t)/det,g=cross(u,v,y-a[1],z-a[2])/det
    if(f>=-eps&&g>=-eps&&f+g<=1+eps)
      gap=min(gap,sign*(a[0]+f*(b[0]-a[0])+g*(c[0]-a[0])-x))
  }
  return gap
}

function separation(A,B){
  let gap=min(vertices(A,B,1),vertices(B,A,-1))
  for(let i=0;i<3;i++){
    const a=A[i],b=A[(i+1)%3],u=b[1]-a[1],v=b[2]-a[2]
    for(let j=0;j<3;j++){
      const c=B[j],d=B[(j+1)%3],s=d[1]-c[1],t=d[2]-c[2]
      const det=cross(u,v,s,t)
      if(abs(det)<1e-16)continue
      const f=cross(c[1]-a[1],c[2]-a[2],s,t)/det
      const g=cross(c[1]-a[1],c[2]-a[2],u,v)/det
      if(f>=-eps&&g>=-eps&&f<=1+eps&&g<=1+eps)
        gap=min(gap,c[0]+g*(d[0]-c[0])-a[0]-f*(b[0]-a[0]))
    }
  }
  return gap
}

// Index projected faces in 5 mm squares and test each pair only once.
export function cuffGap(head,surfaces,right=false){
  const grid=new Map()
  function cells(a,visit){
    for(let i=floor(a.y0*200);i<=floor(a.y1*200);i++)
      for(let j=floor(a.z0*200);j<=floor(a.z1*200);j++)visit(i*1000+j)
  }
  for(const b of faces(head,true,right))cells(b,key=>{
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(b)
  })
  let gap=Infinity
  for(const mesh of surfaces)for(const a of faces(mesh,false))cells(a,key=>{
    for(const b of grid.get(key)??[]){
      if(b.seen===a)continue
      b.seen=a
      if(a.y0>b.y1+eps||a.y1<b.y0-eps||a.z0>b.z1+eps||a.z1<b.z0-eps)continue
      gap=min(gap,separation(a.p,b.p))
    }
  })
  return gap
}
