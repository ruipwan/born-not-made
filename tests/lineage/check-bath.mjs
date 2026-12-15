// From the project root run node tests/lineage/check-bath.mjs
// The wall samples use the same lip height as the rendered chamber.
// Local cylindrical envelopes are a clearance screen for commanded
// points only. No allowance is made for deflection, wear or tolerance.
import {plan,reach,joints,bed,arm,bathHeight,bathLevel,forms} from '../../simulator/lineage/model.mjs'
const bottom=bed-3,polygon=Math.cos(Math.PI/96)
const S={}
let count=0
function best(name,d,information){
 if(!S[name]||S[name].d>d)S[name]={d,...information}
}
const offsets=[[0,0,1],[0,8.5,2.1],[0,20.5,5.7],[0,24,5.6],[0,42.5,10],[6,47.5,5],[-6,47.5,5],[0,68.5,13],[10,11.5,2.15],[10,10.5,3.3],[10,59,3.5]]
for(let id=1;id<forms.length;id++)for(let t of [false,true]){
 const path=plan(t,true,id).moves
 count+=path.length
 for(let i=0;i<path.length;i++){
  const m=path[i],a=m.c*Math.PI/180,c=Math.cos(a),s=-Math.sin(a),r=m.x-reach,w=-m.y
  const height=bathHeight*bathLevel(m.z),lip=bottom+height,top=lip+1.4
  for(let [dx,h,rad] of offsets){
   const y=m.z+h
   if(y>=top)continue
   const level=(y-bottom)*bathHeight/height
   const bound=(level<14?111+8*level/14:119+3*(level-14)/(bathHeight-14))*polygon
   const v=Math.min(bound,y>=lip-3?120.6:1e8)-Math.hypot(r+c*dx,w+s*dx)-rad
   const name=dx===10?'valve':'nozzle'
   if(!S[name]||v<S[name].d)best(name,v,{id,t,i,h,rad,y})
  }
  const q=joints(m.x+12,m.z,w),wy=m.z+q.drop,
   cs=Math.cos(q.yaw),ss=-Math.sin(q.yaw),
   x=r*cs+w*ss-32,z=-r*ss+w*cs
  const center=Math.hypot(Math.hypot(x,z)-122,wy-lip)
  if(!S.center||center<S.center.d)best('center',center,{id,t,i,wy,x,z})
  if(!S.centerHeight||wy-top<S.centerHeight.d)best('centerHeight',wy-top,{id,t,i,wy,x,z})
  const cb=Math.cos(q.b),sb=Math.sin(q.b),ey=wy-arm.l2*sb
  if(Math.min(wy,ey)<top+22){
   // Local lower edge of both forearm cheeks. This assumes a one mm bevel
   // and treats the edge as solid through the full thickness.
   for(let side of [-20.5,20.5]){
    const zm=Math.max(0,Math.abs(z+side)-3.6),zp=Math.abs(z+side)+3.6
    for(let j=0;j<=44;j++){
     const d=j*4,width=14+2*d/176
     const y=wy-d*sb-width*cb
     if(y>top+9)continue
     const a=x-d*cb+width*sb
     const rmin=Math.hypot(a,zm),rmax=Math.hypot(a,zp)
     const dz=Math.max(0,rmin-122,122-rmax),v=Math.hypot(dz,y-lip)-1.4
     const key='linkEdge'
     if(!S[key]||v<S[key].d)best(key,v,{id,t,i,y,wy,ey,back:d,a,z,side})
     if(y<lip&&rmin<122&&rmax>119){
      const key='linkThroughWall'
      if(!S[key]||y-lip<S[key].d)best(key,y-lip,{id,t,i,y,wy,ey,back:d,a,z,side})
     }
    }
   }
  }
  if(ey-top<100){
   const ca=Math.cos(q.a),sa=Math.sin(q.a)
   for(const side of [-31.5,31.5]){
    const zm=Math.max(0,Math.abs(z+side)-3.6),zp=Math.abs(z+side)+3.6
    for(let back=0;back<=80;back+=1){
     const width=14+back/80,y=ey-back*sa-width*ca,a=x-176*cb-back*ca+width*sa
     if(y>top+10)continue
     const bound=119+3*((y-bottom)*bathHeight/height-14)/(bathHeight-14)
     if(y<bottom+14)continue
     const dz=Math.max(0,Math.hypot(a,zm)-122,122-Math.hypot(a,zp))
     const v=y<lip?Math.hypot(a,zm)-bound:Math.hypot(dz,y-lip)-1.4
     if(!S.upper||v<S.upper.d)best('upper',v,{id,t,i,ey,a,z,back,y,side})
    }
   }
  }
  if(ey-top<22){
   for(let [name,radius,side,thick] of [['elbow motor',19,0,12],['outer elbow+',14,31.5,3.6],['outer elbow-',14,-31.5,3.6],['inner elbow+',16,20.5,3.6],['inner elbow-',16,-20.5,3.6]]){
    if(S[name]&&ey-top-radius>=S[name].d)continue
    const zm=Math.max(0,Math.abs(z+side)-thick),zp=Math.abs(z+side)+thick
    for(let h=-radius;h<=radius;h+=.25){
     const a=x-176*cb+h,dz=Math.max(0,Math.hypot(a,zm)-122,122-Math.hypot(a,zp))
     const y=ey-Math.sqrt(radius*radius-h*h),d=Math.hypot(dz,y-lip)-1.4
     if(!S[name]||d<S[name].d)best(name,d,{id,t,i,ey,a,z,h,y})
    }
   }
  }
  if(wy-top>20)continue
  for(let [name,radius,side,thick] of [['wrist',13,0,16],['forearm+',14,20.5,3.6],['forearm-',14,-20.5,3.6]]){
   if(S[name]&&wy-top-radius>=S[name].d)continue
   const zm=Math.max(0,Math.abs(z+side)-thick),zp=Math.abs(z+side)+thick
   for(let h=-radius;h<=radius;h+=.5){
    const a=x+h,dz=Math.max(0,Math.hypot(a,zm)-122,122-Math.hypot(a,zp))
    const y=wy-Math.sqrt(radius*radius-h*h)
    const d=Math.hypot(dz,y-lip)-1.4
    if(!S[name]||d<S[name].d)best(name,d,{id,t,i,wy,x,z,h,y})
   }
  }
 }
}
console.log({bottom,bathHeight,count,S})
if(Object.values(S).some(s=>!Number.isFinite(s.d)||s.d<0))process.exitCode=1
