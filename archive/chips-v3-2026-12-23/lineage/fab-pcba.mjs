// Exploded inspection of a supplied four-copper-layer cartridge PCB.
// mm, Z=0 at the solder mask. The PCB artwork is illustrative. Package
// keep-outs, pad registration and layer spacing are geometric, not a netlist.
const PI=Math.PI
const clamp=t=>Math.max(0,Math.min(1,t))
const ring=(x,y,r,n=14)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(2*PI*i/n),y+r*Math.sin(2*PI*i/n)])
function oblong(x,y,w,d,b=.028){
  const a=w/2,c=d/2
  b=Math.min(b,a*.85,c*.85)
  return [[x-a+b,y-c],[x+a-b,y-c],[x+a,y-c+b],[x+a,y+c-b],[x+a-b,y+c],[x-a+b,y+c],[x-a,y+c-b],[x-a,y-c+b]]
}
function outline(s=8.62){
  const p=[[-s,-s+2.24],[-s+2.24,-s],[s,-s],[s,s],[-s,s]],points=[]
  p.forEach(([x,y],i)=>{
    const [a,b]=p[(i+4)%5],[c,d]=p[(i+1)%5],u=Math.atan2(y-b,x-a)-PI/2
    let v=Math.atan2(d-y,c-x)-PI/2
    if(v<u)v+=PI*2
    const m=(u+v)/2,R=.87/Math.cos((v-u)/2)
    for(let j=0;j<=5;j++)points.push([x-R*Math.cos(m)+.87*Math.cos(u+(v-u)*j/5),y-R*Math.sin(m)+.87*Math.sin(u+(v-u)*j/5)])
  })
  return points
}
export function boardLayout(key='core'){
  const cpu=key==='core',parts=[],vias=[],traces=[],lands=[],tests=[],legend=[]
  const part=(ref,kind,x,y,w,d,h,label='',turn=false)=>{
    const spec={ref,kind,x,y,w,d,h,label,turn,pads:[]}
    parts.push(spec)
    return spec
  }
  const trace=(w,...points)=>traces.push({w,points})
  function via(x,y,net='signal'){
    const previous=vias.find(q=>Math.hypot(q.x-x,q.y-y)<.375)
    if(previous)return [previous.x,previous.y]
    vias.push({x,y,net})
    return [x,y]
  }
  const tp=(x,y,net)=>tests.push({x,y,net})
  function passive(ref,x,y,length=1,rot=true,label=''){
    return part(ref,ref[0]==='C'?'mlcc':'resistor',x,y,rot?length*.5:length,rot?length:length*.5,length*.43+.055,label,rot)
  }
  // Short, wide VIN and switching loops. The return side of the input
  // and output ceramic banks stitches straight into the second layer.
  const ic=part('U2','qfn',-2.35,5.6,2.5,2.5,.84,'BUCK')
  ic.n=4;ic.pitch=.5
  part('L1','inductor',.65,5.6,2.4,2.4,1.445,'2R2')
  for(const [i,x] of [-5.81,-4.73,2.68,3.76,4.84].entries()){
    passive('C'+(i+1),x,5.6,1.6)
    via(x,4.16,'GND')
    trace(.42,[x,4.16],[x,5.01])
  }
  trace(.54,[-6.86,6.18],[-4.02,6.18],[-3.7,5.86])
  trace(.4,[-4.01,5.0],[-3.84,5.0],[-3.65,4.81])
  trace(.41,[-3.7,5.37],[-4.02,5.37],[-4.39,5],[-5.81,5])
  for(const y of [5.35,5.85])trace(.39,[-1.15,y],[-.77,y],[-.52,5.6],[-.19,5.6])
  trace(.57,[1.5,5.6],[1.86,5.6],[2.44,6.18],[5.78,6.18])
  for(const y of [6.05,6.52]){
    via(-6.34,y,'VIN');via(5.49,y,'VOUT')
    trace(.25,[-6.34,6.18],[-6.34,y]);trace(.25,[5.49,6.18],[5.49,y])
  }
  for(const x of [-2.7,-2.0])for(const y of [5.24,5.94])via(x,y,'GND')
  passive('R1',.09,3.63,1,false)
  passive('R2',1.79,3.63,1,false)
  passive('C6',-2.35,7.69,1,false)
  trace(.12,[2.17,3.63],[2.37,3.63],[2.55,3.45],[5.63,3.45],[6.08,3.90],[6.08,5.88],[5.78,6.18])
  trace(.12,[-1.14,4.84],[-.61,4.84],[-.35,4.58],[-.35,4.12],[.21,4.12],[.70,3.63],[1.44,3.63])
  trace(.12,[-.29,3.63],[-.95,3.63])
  via(-.95,3.63,'GND')
  for(const sign of [-1,1]){
    const x=-2.35+sign*.25
    trace(.12,[x,6.9],[x,7.3],[x+sign*.14,7.44],[x+sign*.14,7.7])
  }
  for(const [x,y,label] of [[-6.99,5.05,'IN'],[6.94,5.05,'OUT'],[6.94,6.52,'GND']])tp(x,y,label)
  trace(.22,[-6.99,5.05],[-6.99,6.18],[-6.34,6.18])
  trace(.16,[6.94,5.05],[6.94,5.79],[6.1,6.63],[5.49,6.63],[5.49,6.17])
  trace(.22,[6.94,6.52],[7.62,6.52]);via(7.62,6.52,'GND')
  // Each perimeter lead has a separate pad, breakout and plated via.
  function packageAt(ref,x,y,w,n,pitch,label){
    const chip=part(ref,'qfp',x,y,w,w,1.03,label)
    chip.n=n;chip.pitch=pitch
    for(const vertical of [false,true])for(const s of [-1,1])for(let i=0;i<n;i++){
      const t=(i-(n-1)/2)*pitch,rad=w/2
      const at=(a,b)=>vertical?[x+a,y+s*(rad+b)]:[x+s*(rad+b),y+a]
      const [u,v]=at(t,.544)
      const pad={x:u,y:v,turn:vertical,side:s,w:vertical?.238:.878,d:vertical?.878:.238}
      const slide=t*(cpu?.16:.14)
      const hole=at(t+slide,1.42+Math.abs(slide))
      trace(.114,[u,v],at(t,1.014),at(t+slide,1.014+Math.abs(slide)),hole)
      via(...hole,i===1?'GND':i===n-2?'VOUT':'signal')
      chip.pads.push(pad)
    }
  }
  if(cpu){
    packageAt('U1',0,-1.67,6,12,.4,'MCU')
    part('Y1','crystal',6.52,-1.6,1.87,2.62,.78,'XTAL',true)
    for(const [i,y] of [.36,-3.55].entries())passive('C'+(7+i),6.52,y,1,false)
    const flash=part('U3','qfn',-6.52,-1.6,2.2,2.7,.82,'NVM')
    flash.n=4;flash.pitch=.45
    for(const [i,y] of [.56,-3.76].entries())passive('C'+(9+i),-6.52,y,1,false)
    for(const s of [-1,1]){
      for(const [i,y] of [1.47,2.32,-4.68,-5.53].entries()){
        const x=s*6.36
        passive((i%2?'R':'C')+(11+i+(s>0?4:0)),x,y,1,false)
        trace(.125,[x-s*.36,y],[s*5.43,y])
        via(s*5.43,y,'VOUT')
        trace(.125,[x+s*.36,y],[s*7.29,y])
        via(s*7.29,y,'GND')
      }
      for(let i=0;i<4;i++){
        const dx=(i-1.5)*.45
        const target=via(s*4.78,dx-1.34)
        if(s<0)trace(.116,[s*5.42,dx-1.6],[s*5.04,dx-1.6],target)
        if(s>0&&(i===0||i===3)){
          const y=i===0?-2.455:-.745
          trace(.126,[5.88,y],[5.12,y],target)
        }
      }
    }
  }else{
    packageAt('U1',-3.86,-1.57,3.2,8,.4,'ADC')
    packageAt('U3',3.86,-1.57,3.2,8,.4,'AFE')
    for(const sign of [-1,1]){
      for(let i=0;i<7;i++){
        const x=sign*(1.44+.86*i),n=(sign<0?0:7)+i
        for(const y of [2.63,-5.95]){
          const top=y>0
          passive((i%3?'C':'R')+(11+n+(top?14:0)),x,y,top?.72:1)
          const r=y+(top?.94:-.94)
          const site=y+(top?-.9:.9)
          const hit=via(x,site,'GND')
          trace(.123,[x,y+(top?-.24:.34)],hit)
          if(!top){via(x,r);trace(.123,[x,y-.34],[x,r])}
        }
      }
    }
    for(let i=0;i<8;i++)passive('R'+(47+i),0,-3.85+i*.68,.62,false)
    for(const s of [-1,1]){
      tp(s*7.57,-.4,s>0?'S+':'CLK');tp(s*7.57,-2.75,s>0?'S−':'DAT')
    }
  }
  if(cpu)for(let i=0;i<7;i++){
    const x=(i-3)*.95
    passive((i%3?'C':'R')+(21+i),x,-7.26,.8)
    trace(.114,[x,-7.53],[x,-7.96]);via(x,-7.96,'GND')
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=(3.75+i*.86)*s
    if(cpu){tp(x,-7.18,'TP');via(x,-6.53);trace(.16,[x,-7.18],[x,-6.53])}
  }
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)via(s*7.99,-4.72+i*1.37,'GND')
    for(let i=0;i<4;i++)via(s*7.91,3.04+i*.75,'GND')
  }
  for(const [i,x] of [-3.75,0,3.75].entries())for(const s of [-1,1]){
    const net=[['GND','VIN'],['SCL','SDA'],cpu?['IO1','IO2']:['S−','S+']][i][+(s>0)]
    const y=2.2*s,dx=i===2||(!cpu&&i===1&&s<0)?-.92:.92
    const to=via(x+dx,y,net)
    vias.find(q=>q.x===to[0]&&q.y===to[1]).net=net
    lands.push({x,y,net,to})
  }
  legend.push([-5,7.7,.32,'VIN'],[-2.35,3.6,.28,'U2'],[.65,8.02,.27,'L1'],[4.1,7.69,.33,'VOUT'],[6.9,4.32,.25,'TP2'],[-7,4.31,.25,'TP1'],[6.95,7.23,.23,'GND'])
  if(cpu)legend.push([-6.5,-6.48,.27,'U3'],[6.5,-6.28,.27,'Y1'],[-3.25,1.81,.24,'U1'])
  else legend.push([0,-7.64,.35,'LINEAGE   •   AFE    02'],[-7.0,1.25,.27,'U1'],[7.0,1.25,.27,'U3'])
  // Clock, supply bypasses, feedback and interface escape routing.
  if(cpu){
    for(const s of [-1,1]){
      const y=-1.6+s*.855,cap=-1.6+s*1.955
      trace(.133,[5.88,y],[5.88,cap-s*.26],[6.14,cap])
      trace(.133,[6.89,cap],[7.53,cap])
      via(7.53,cap,'GND')
      const fp=-1.6+s*2.16
      trace(.154,[-6.13,fp],[-6.13,-1.6+s*1.83],[-5.845,-1.6+s*1.545])
      trace(.145,[-6.88,fp],[-7.54,fp])
      via(-7.54,fp,'GND')
      for(const i of [-1,1]){
        const py=-1.6+s*1.35,x=-6.52+i*.224
        trace(.117,[x,py],[x,py+s*.29],via(x,py+s*.475))
      }
    }
    for(let i=0;i<7;i++){
      const x=(i-3)*.95
      const q=vias.filter(v=>v.y< -5.94&&v.y> -6.5).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0]
      if(q)trace(.122,[x,-6.955],[x,-6.766],[q.x,q.y])
    }
    legend.push([-5.28,7.17,.21,'C1    C2'],[3.76,7.14,.21,'C3   C4   C5'],[-6.66,-7.32,.216,'A'],[6.3,-7.23,.21,'D'])
  }else{
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const y=-3.85+i*.68
        const q=vias.filter(v=>v.x*s>.55&&v.x*s<1.1&&v.y<.75).sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y))[0]
        if(q&&Math.abs(q.y-y)<.29)trace(.11,[s*.22,y],[s*.45,y],[q.x,q.y])
      }
      for(const y of [-.4,-2.75]){
        const q=vias.filter(v=>v.x*s>6.5&&v.x*s<7.4).sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y))[0]
        if(q)trace(.144,[s*7.57,y],[q.x,q.y])
      }
    }
  }
  // L4 dedicates one run to each active signal on the six-land grid.
  for(const p of lands){
    const {net,x,y,to}=p
    if(x<0)continue
    const sign=Math.sign(y),outer=x>0
    const ref=cpu?'U1':outer?'U3':'U1'
    if(!cpu&&net==='SCL')continue
    const dest=parts.find(q=>q.ref===ref)
    const t=dest.pads.filter(q=>q.turn&&Math.sign(q.y-dest.y)===sign).sort((a,b)=>Math.abs(a.x-to[0])-Math.abs(b.x-to[0]))[0]
    const candidates=vias.filter(q=>q.net==='signal'&&sign*(q.y-t.y)>.02&&sign*(q.y-t.y)<2&&Math.abs(q.x-t.x)<1.52)
    const q=candidates.sort((a,b)=>Math.abs(a.x-t.x)-Math.abs(b.x-t.x))[0]
    if(!q)continue
    q.net=net
    p.route=[to,[to[0],sign*3.19],[q.x,sign*3.19],[q.x,q.y]]
  }
  return {key,parts,vias,lands,traces,tests,legend}
}

function finishes(T,detail){
  const make=(roughness,metalness)=>new T.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,roughness,metalness,envMapIntensity:.91})
  const result={fr4:make(.52,.05),mask:make(.36,.11),tin:make(.25,.82),
    copper:make(.39,.65),plastic:make(.67,.06),silk:make(.63,.045)}
  if(detail){
    let seed=8
    const a=new Uint8Array(128*128*4)
    for(let i=0;i<a.length;i+=4){
      seed=(1664525*seed+1013904223)>>>0
      const value=219+(seed>>>27)
      a[i]=a[i+1]=a[i+2]=value
      a[i+3]=255
    }
    const noise=new T.DataTexture(a,128,128)
    noise.wrapS=noise.wrapT=T.RepeatWrapping
    noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter
    noise.generateMipmaps=true;noise.anisotropy=4;noise.needsUpdate=true
    for(const m of Object.values(result))m.roughnessMap=m.map=noise
  }
  return result
}
// Batches keep draw count independent of the number of pins or components.
// A population step adds entire packages, including their solder menisci.
function builder(T,materials,detail){
  const batches={},cache=new Map()
  function triangle(id,color,a,b,c){
    if(!detail)id=id==='tin'||id==='copper'?'tin':id==='plastic'?'plastic':'mask'
    if(!cache.has(color))cache.set(color,new T.Color(color).convertSRGBToLinear())
    const {r,g,b:blue}=cache.get(color)
    const m=batches[id]??={p:[],c:[],stops:[]}
    m.p.push(...a,...b,...c)
    m.c.push(r,g,blue,r,g,blue,r,g,blue)
  }
  function band(m,c,a,z,b,h){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      triangle(m,c,[...a[i],z],[...a[j],z],[...b[j],h])
      triangle(m,c,[...a[i],z],[...b[j],h],[...b[i],h])
    }
  }
  function cover(m,c,a,z,flip=false){
    for(let i=1;i<a.length-1;i++)triangle(m,c,[...a[0],z],[...a[i+(flip?1:0)],z],[...a[i+(flip?0:1)],z])
  }
  function solid(m,c,a,z,h){
    band(m,c,a,z,a,z+h)
    cover(m,c,a,z+h)
    if(detail)cover(m,c,a,z,true)
  }
  function box(m,c,x,y,z,w,d,h,b){
    solid(m,c,b?oblong(x,y,w,d,b):[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]],z,h)
  }
  function track(m,c,pts,w,z,h){
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[u,v]=pts[i]
      const f=.5*w/Math.hypot(u-x,v-y)
      if(!isFinite(f))continue
      const a=(v-y)*f,b=(x-u)*f
      solid(m,c,[[x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b]],z,h+.00016*i)
      if(detail&&i<pts.length-1)solid(m,c,ring(u,v,w/2,8),z,h+.0018)
    }
  }
  function drilled(m,c,bounds,bore,z,d){
    const points=[...bounds,...bore.flat()]
    const vec=p=>p.map(v=>new T.Vector2(...v))
    const faces=T.ShapeUtils.triangulateShape(vec(bounds),bore.map(vec))
    for(const [i,j,k] of faces){
      const a=points[i],b=points[j],p=points[k]
      triangle(m,c,[...a,z+d],[...b,z+d],[...p,z+d])
      triangle(m,c,[...a,z],[...p,z],[...b,z])
    }
    band(m,c,bounds,z,bounds,z+d)
    for(const q of bore)band(m,c,q,z+d,q,z)
  }
  function step(k){
    for(const o of Object.values(batches))o.stops[k]=o.p.length/3
  }
  function finish(parent,name,register){
    for(const [id,{p,c,stops}] of Object.entries(batches)){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('color',new T.Float32BufferAttribute(c,3))
      if(detail){
        const uv=new Float32Array(p.length*2/3)
        for(let i=0,k=0;i<p.length;i+=3){uv[k++]=p[i]*.48-p[i+2]*.35;uv[k++]=p[i+1]*.48+p[i+2]*.36}
        g.setAttribute('uv',new T.BufferAttribute(uv,2))
      }
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,materials[id])
      mesh.name=name+' · '+id
      mesh.receiveShadow=mesh.castShadow=true
      mesh.userData.electronics=true
      parent.add(mesh)
      if(register)register.push(k=>g.setDrawRange(0,stops[k]||0))
    }
  }
  return {band,cover,solid,box,track,drilled,step,finish}
}

const nickel=0xbec0bc,tin=0xd7d7d2,epoxy=0x242b27,mask=0x192724,fr4=0x7d7356
const copper=0xd29968,flash=0xd0af79
const edge=[0,-.68,-1.47,-2.35,-3.23,-4.07,-4.8]
export const layerNames=['L1 · Assembly and local loops','Prepreg A','L2 · Ground','Glass core','L3 · Supply islands','Prepreg B','L4 · Interface']
function boards(T,B,layout,i,detail){
  const {vias,lands}=layout
  const bore=vias.map(p=>ring(p.x,p.y,.081,10))
  if(i===0){
    if(detail)B.drilled('mask',mask,outline(),bore,-.04,.04)
    else B.solid('mask',mask,outline(),-.74,.74)
    // Subtle raised traces visible through the outer solder resist.
    for(const {points,w} of layout.traces)B.track('mask',w>.23?0x3c5348:0x405a50,points,w,.0001,.012)
    for(const {x,y} of vias){
      const n=detail?12:8
      if(detail){
        const a=ring(x,y,.151,n),b=ring(x,y,.081,n)
        B.band('tin',0xa69470,a,0,a,.019)
        B.band('tin',0xb7a17e,a,.019,b,.019)
        B.band('tin',0x67563d,b,.019,b,-.04)
      }else{
        B.solid('tin',0xb6a27b,ring(x,y,.151,n),.001,.016)
        B.cover('mask',0x0d100d,ring(x,y,.079,n),.018)
      }
    }
    for(const {x,y} of layout.tests){
      B.solid('mask',0x071711,ring(x,y,.338),.001,.016)
      B.solid('tin',flash,ring(x,y,.274,22),.017,.029)
    }
    // Distinct placement corners and pin-one symbols belong to silk.
    for(const p of layout.parts){
      if(['qfp','qfn','inductor','crystal'].includes(p.kind)){
        const u=p.w/2+.15,v=p.d/2+.15,r=p.kind==='qfp'?.29:.157
        for(const a of [-1,1])for(const b of [-1,1]){
          const x=p.x+a*u,y=p.y+b*v
          B.track('silk',0xc7c7bc,[[x-a*r,y],[x,y],[x,y-b*r]],.059,.018,.009)
        }
        if(p.kind==='qfp'){
          const x=p.x-u-.251,y=p.y+v+.084
          B.solid('silk',0xf3ecd9,[[x-.127,y+.12],[x-.127,y-.12],[x+.101,y]],.019,.009)
        }
      }
    }
    for(const {x,y} of layout.tests)B.band('silk',0xe2dfcd,ring(x,y,.412,22),.022,ring(x,y,.374,22),.022)
    // Three optical fiducials remain exposed after final assembly.
    for(const [x,y] of [[7.65,7.86],[-7.67,7.87],[7.67,-7.78]]){
      B.solid('mask',0x09130f,ring(x,y,.43,22),0,.013)
      B.solid('tin',flash,ring(x,y,.215,22),.013,.018)
    }
    return
  }
  if(i%2===1){
    const [z,d]=i===1?[-.153,.113]:i===3?[-.569,.398]:[-.7,.113]
    B.drilled('fr4',i===3?0x8a7b60:fr4,outline(),bore,z,d)
    for(const {x,y} of vias){
      const a=ring(x,y,.080,10)
      B.band('copper',0xa67a53,a,z+d,a,z)
    }
  }else if(i===2){
    const holes=vias.map(({x,y,net})=>ring(x,y,net==='GND'?.081:.175,12))
    B.drilled('copper',copper,outline(8.32),holes,-.171,.018)
  }else if(i===4){
    const cut=(x,y,w,d,net)=>{
      const bore=vias.filter(p=>Math.abs(p.x-x)<w/2-.18&&Math.abs(p.y-y)<d/2-.18)
        .map(p=>ring(p.x,p.y,p.net===net?.081:.174,12))
      B.drilled('copper',copper,oblong(x,y,w,d,.23),bore,-.587,.018)
    }
    cut(-5,4.46,6.48,7.45,'VIN')
    cut(3.38,4.46,9.73,7.45,'VOUT')
    cut(.30,-3.82,14.28,8.31,'VOUT')
    B.box('copper',copper,2.08,.54,-.587,3.21,.76,.018)
  }else if(i===6){
    B.drilled('mask',epoxy,outline(),bore,-.71,.01)
    for(const {x,y,net,to} of lands){
      B.solid('tin',flash,ring(x,y,.645,24),-.74,.03)
      B.track('copper',copper,[[x,y],to],net==='VIN'||net==='GND'?.44:.18,-.734,.024)
      B.solid('tin',flash,ring(...to,.153),-.74,.03)
    }
    for(const {x,y} of vias){
      B.band('tin',flash,ring(x,y,.08),-.736,ring(x,y,.155),-.736)
    }
    for(const {route} of lands)if(route)B.track('copper',copper,route,.147,-.731,.021)
  }
}

function populate(B,P,part,detail,S=B){
  const {kind,x,y,w,d,h,ref,turn}=part
  const shape=(dw=0,bevel=.04)=>oblong(x,y,w-dw,d-dw,bevel)
  const lead=(u,v,a,b)=>{
    const o=oblong(u,v,a,b)
    P.solid('tin',flash,o,.002,.034)
    S.band('tin',0x9d9f9b,o,.036,oblong(u,v,a-.035,b-.043),.073)
    S.solid('tin',nickel,oblong(u,v,a-.035,b-.043),.073,.025)
  }
  const labelText=[]
  if(kind==='qfp'||kind==='qfn'){
    const pin=kind==='qfp'
    const z=pin?.148:.098
    B.solid('plastic',0x1b1f20,shape(0,.12),z,.15)
    B.band('plastic',0x303130,shape(0,.12),z+.15,shape(.135,.11),h-.079)
    B.band('plastic',0x505052,shape(.135,.11),h-.079,shape(.282,.09),h)
    B.cover('plastic',0x2a2d2d,shape(.282,.09),h)
    const r=pin?.126:.094
    const u=x-w/2+.36,v=y+d/2-.36
    B.solid('plastic',0x5f6160,ring(u,v,r),h,.004)
    B.solid('plastic',0x151819,ring(u,v,r*.78),h+.004,.004)
    if(pin){
      for(const pad of part.pads){
        const {x:a,y:b,w:pw,d:pd,turn:t,side:s}=pad
        lead(a,b,pw,pd)
        const contour=(q,length,width=.16)=>oblong(a+(t?0:s*q),b+(t?s*q:0),t?width:length,t?length:width,.011)
        B.solid('tin',0xb6b7b0,contour(.153,.451),.098,.059)
        B.band('tin',nickel,contour(-.056,.138),.156,contour(-.305,.122),.493)
        B.solid('tin',tin,contour(-.436,.401),.493,.061)
        if(detail){
          B.band('tin',tin,contour(.401,.061,.193),.073,contour(.366,.039),.159)
          B.band('tin',0x979991,contour(.16,.46,.211),.073,contour(.164,.416,.174),.131)
        }
      }
    }else{
      for(let i=0;i<part.n;i++)for(const s of [-1,1]){
        const f=(i-(part.n-1)/2)*part.pitch
        lead(x+s*(w/2-.068),y+f,.55,.242)
        lead(x+f,y+s*(d/2-.068),.242,.55)
      }
      lead(x,y,w-.98,d-.98)
    }
    const size=pin?w*.091:.309
    labelText.push([x,y+.148,h+.005,size,part.label],[x,y-.464,h+.005,size*.62,ref+'  '+(pin?'QFP'+4*part.n:'QFN'+4*part.n)])
    if(w>5)labelText.push([x,y+1.36,h+.005,.44,'LINEAGE'],[x,y-1.54,h+.005,.297,'L 02    /    A'])
  }else if(kind==='inductor'){
    for(const s of [-1,1]){
      lead(x+s*.88,y,.79,1.97)
      B.box('tin',0xa6a6a1,x+s*1.153,y,.098,.126,1.53,.679,.044)
    }
    B.solid('plastic',0x3e4142,shape(.055,.298),.098,.217)
    B.solid('plastic',0x555858,shape(.024,.286),.315,h-.397)
    B.band('plastic',0x777775,shape(.024,.286),h-.082,shape(.188,.242),h)
    B.cover('plastic',0x595b5b,shape(.188,.242),h)
    B.solid('silk',0xd0ccbe,ring(x-.71,y+.71,.095),h,.004)
    labelText.push([x,y,h+.006,.575,part.label])
  }else if(kind==='crystal'){
    for(const a of [-1,1])for(const b of [-1,1])lead(x+a*.637,y+b*.855,.68,.996)
    B.solid('plastic',0x323435,shape(0,.149),.098,h-.281)
    B.solid('tin',nickel,shape(0,.191),h-.183,.059)
    B.band('tin',tin,shape(.253,.281),h-.124,shape(.315,.276),h)
    B.cover('tin',0xb5afa4,shape(.315,.276),h)
    labelText.push([x,y,h+.006,.386,'XTAL',true])
  }else{
    const cap=kind==='mlcc',l=turn?d:w,a=turn?w:d
    const dims=(s,q,t,wide)=>[x+(turn?0:s*q),y+(turn?s*q:0),turn?wide:t,turn?t:wide]
    const form=(s,q,t,wide)=>oblong(...dims(s,q,t,wide),.027)
    for(const s of [-1,1]){
      lead(...dims(s,.385*l,.436*l,a+.092))
      B.band('tin',nickel,form(s,.427*l,.329*l,a+.063),.096,form(s,.409*l,.239*l,a+.025),h*.524)
      B.solid('tin',0xaaa9a5,form(s,.393*l,.225*l,a),.098,h-.131)
      B.band('tin',tin,form(s,.393*l,.225*l,a),h-.033,form(s,.393*l,.191*l,a-.059),h)
      B.cover('tin',0xbcbbb5,form(s,.393*l,.191*l,a-.059),h)
    }
    B.solid('plastic',cap?0x907455:0xe3dece,form(0,0,.563*l,a-.026),.11,h-.144)
    B.solid('plastic',cap?0x9d8269:0x242528,form(0,0,.573*l,a-.013),h-.034,.028)
    if(!cap&&detail&&l>=1)labelText.push([x,y,h,.163,ref==='R1'?'103':ref==='R2'?'3162':'',turn])
  }
  return labelText
}

// One neutral stencil atlas. Letters on the board and on high packages
// remain at their own optical planes when the part is inspected edge-on.
function ink(T,parent,lines,name){
  if(typeof document==='undefined'||!lines.length)return
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=2**Math.ceil(Math.log2(lines.length*96))
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const p=[],uv=[]
  ctx.font='600 72px monospace';ctx.textBaseline='middle'
  lines.forEach(([x,y,z,s,msg,rot],i)=>{
    if(!msg)return
    ctx.fillStyle=msg==='XTAL'||msg==='2R2'?'#252b30':name==='Legend'?'#ece9d8':'#aaaaa7'
    ctx.fillText(msg,4,48+96*i,1016)
    const w=Math.min(1024,ctx.measureText(msg).width+8)
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const dx=(u-.5)*s*w/67,dy=(v-.5)*s*96/67
      p.push(x+(rot?-dy:dx),y+(rot?dx:dy),z)
      uv.push(u*w/1024,1-(1-v+i)*96/canvas.height)
    }
  })
  const tex=new T.CanvasTexture(canvas)
  tex.encoding=T.sRGBEncoding
  tex.anisotropy=4
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const glyphs=new T.Mesh(g,mat)
  glyphs.name=name
  glyphs.userData.electronics=true
  glyphs.renderOrder=11.82
  parent.add(glyphs)
  return glyphs
}

export function makePCBA(T,key='core',detail=false){
  const group=new T.Group(),layout=boardLayout(key)
  group.name=(key==='core'?'Controller':'Sensor reader')+' PCBA'
  const mats=finishes(T,detail),B=()=>builder(T,mats,detail)
  const mount=(parent,name)=>{const g=new T.Group();g.name=name;parent.add(g);return g}
  const layers=layerNames.slice(0,detail?7:1).map((name,i)=>{
    const l=mount(group,name),b=B()
    boards(T,b,layout,i,detail)
    b.finish(l,name)
    return l
  })
  const board=layers[0],metal=B(),components=B(),inductor=B(),paste=B(),plated=[]
  const body=mount(board,'Components'),slug=mount(board,'L1')
  const letters=[],last=[0]
  const seq=layout.parts.filter(p=>p.ref!=='L1')
  seq.push(layout.parts.find(p=>p.ref==='L1'))
  seq.forEach((p,i)=>{
    if(p.ref==='L1'){
      const label=populate(inductor,metal,p,detail,paste)
      ink(T,slug,label,'Ferrite marking')
    }else{
      letters.push(...populate(components,metal,p,detail))
      components.step(i+1)
    }
    last.push(letters.filter(l=>l[4]).length)
  })
  const silk=ink(T,body,letters,'Package marks')
  ink(T,board,layout.legend.map(([x,y,s,str])=>[x,y,.029,s,str]),'Legend')
  metal.finish(board,'Exposed land')
  paste.finish(board,'L1 terminal paste')
  inductor.finish(slug,'Inductor')
  components.finish(body,'SMT',plated)
  function pose({explode=0,populate=1}={}){
    layers.forEach((l,i)=>l.position.z=edge[i]*clamp(explode))
    const count=Math.floor(seq.length*clamp(populate))
    for(const change of plated)change(Math.min(count,seq.length-1))
    if(silk)silk.geometry.setDrawRange(0,6*last[count])
    slug.visible=count===seq.length
    body.visible=count>0
  }
  pose()
  return {group,pose,layout,layers}
}
