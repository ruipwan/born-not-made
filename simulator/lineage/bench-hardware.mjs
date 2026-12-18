import {makePCBA} from './fab-pcba.mjs'
// Two stock cartridges for the common robot base. Local fabrication units are
// millimetres. The seat is Z=0. The origin of the held part is the flat optical
// lid touched by the cup. No station-specific coordinates live in this module.
const clamp=x=>Math.min(1,Math.max(0,x))
const {PI,sin,cos,hypot}=Math
const contacts=[-1,1].flatMap(y=>[-1,0,1].map(x=>[x*3.75,y*2.2]))
// Radial sections of a cartridge heel and the inner face of a return clip.
// Heights are above the underside and above the socket hard stops respectively.
const heelSection=[[.02,9.66],[.61,10.44],[.96,10.44],[1.007,9.79],[1.73,9.79]]
const hookSection=[[1.015,9.97],[1.183,9.97],[1.63,10.47],[1.68,10.47]]
function radius(section,z){
  for(let i=1;i<section.length;i++){
    const [a,x]=section[i-1],[b,y]=section[i]
    if(a<=z&&z<=b)return x+(y-x)*(z-a)/(b-a)
  }
}
export function seating(t,offsetMm=0){
  const travelMm=1.2*clamp(t),gap=1.2-travelMm
  // Resolve the maximum interference at the corners of the two piecewise
  // linear profiles. The limiting edge of a hook is 5.255 mm from the clamp.
  // Pivot the steel leaf just far enough to make this edge tangent to the heel.
  let angle=0
  for(const z of [...heelSection.map(p=>p[0]+gap),...hookSection.map(p=>p[0])]){
    const x=radius(heelSection,z-gap),y=radius(hookSection,z)
    if(x===undefined||y===undefined||x<=y)continue
    const dx=10.93-y,dy=5.255
    angle=Math.max(angle,Math.atan2(dx,dy)+Math.asin((x-10.93)/hypot(dx,dy)))
  }
  return {travelMm,pinCompressionMm:travelMm,gasketCompressionMm:Math.max(0,.3-gap),
    latchOpenMm:6*sin(angle),latched:gap<=.035&&angle===0&&Math.abs(offsetMm)<=.12}
}

// Rounded pentagonal section. The bevel at the south-west corner is a
// mechanical key. All rings use matching segments so seams stay welded.
function outline(h,key=3.1,r=.87){
  const P=[[-h,-h+key],[-h+key,-h],[h,-h],[h,h],[-h,h]],out=[]
  for(let j=0;j<5;j++){
    const p=P[j],a=P[(j+4)%5],b=P[(j+1)%5]
    const u=Math.atan2(p[1]-a[1],p[0]-a[0])-PI/2
    let v=Math.atan2(b[1]-p[1],b[0]-p[0])-PI/2
    if(v<u)v+=2*PI
    const n=(u+v)/2,d=r/cos((v-u)/2)
    for(let i=0;i<=5;i++){
      const f=u+(v-u)*i/5
      out.push([p[0]-d*cos(n)+r*cos(f),p[1]-d*sin(n)+r*sin(f)])
    }
  }
  return out
}
const circle=(x,y,r,n=16,start=0)=>Array.from({length:n},(_,i)=>{
  const theta=i*2*PI/n+start
  return [x+cos(theta)*r,y+sin(theta)*r]
})
const rect=(x,y,w,d)=>[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]]

// One vertex-coloured draw batch per finish, shared by all generations.
// Split normals at metal breaks and retain the real bevel highlights.
function batch(T,finishes){
  const bins=new Map()
  function tri(mat,shade,a,b,c){
    if(!bins.has(mat))bins.set(mat,{positions:[],colors:[]})
    const {positions,colors}=bins.get(mat)
    positions.push(...a,...b,...c)
    const linear=shade<=10?shade/3294.6:Math.pow((shade/255+.055)/1.055,2.4)
    for(let i=0;i<9;i++)colors.push(linear)
  }
  function bridge(m,s,p,z,q,w){
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length
      tri(m,s,[...p[i],z],[...p[j],z],[...q[j],w])
      tri(m,s,[...p[i],z],[...q[j],w],[...q[i],w])
    }
  }
  function plate(m,s,p,z0,z1){
    bridge(m,s,p,z0,p,z1)
    for(let i=1;i<p.length-1;i++){
      tri(m,s,[...p[0],z1],[...p[i],z1],[...p[i+1],z1])
      tri(m,s,[...p[0],z0],[...p[i+1],z0],[...p[i],z0])
    }
  }
  function perforated(m,s,contour,holes,z0,z1){
    const vec=p=>p.map(([x,y])=>new T.Vector2(x,y))
    const faces=T.ShapeUtils.triangulateShape(vec(contour),holes.map(vec))
    const pts=[...contour,...holes.flat()]
    for(const [i,j,k] of faces){
      tri(m,s,[...pts[i],z1],[...pts[j],z1],[...pts[k],z1])
      tri(m,s,[...pts[k],z0],[...pts[j],z0],[...pts[i],z0])
    }
    bridge(m,s,contour,z0,contour,z1)
    for(const channel of holes)bridge(m,s,channel,z1,channel,z0)
  }
  function rim(m,s,p,q,z0,z1){
    bridge(m,s,p,z0,p,z1)
    bridge(m,s,p,z1,q,z1)
    bridge(m,s,q,z1,q,z0)
    bridge(m,s,q,z0,p,z0)
  }
  function box(m,s,x,y,z,w,d,h){plate(m,s,rect(x,y,w,d),z,z+h)}
  function disc(m,s,x,y,z,r,h,n=16){plate(m,s,circle(x,y,r,n),z,z+h)}
  function flush(parent,name){
    for(const [kind,{positions,colors}] of bins){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geo.computeVertexNormals()
      if(finishes[kind].map){
        // Object-local grain stays registered to the part while it moves.
        const normals=geo.attributes.normal.array,uv=[]
        for(let i=0;i<positions.length;i+=3){
          const horizontal=Math.abs(normals[i+2])>.66
          const u=horizontal?positions[i]:Math.abs(normals[i])>.72?positions[i+1]:positions[i]
          const v=horizontal?positions[i+1]:positions[i+2]
          uv.push(u*.087,v*.145)
        }
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      }
      const mesh=new T.Mesh(geo,finishes[kind])
      mesh.name=name+' · '+kind
      mesh.userData.electronics=true
      mesh.castShadow=mesh.receiveShadow=kind!=='glass'
      if(kind==='glass')mesh.renderOrder=12
      parent.add(mesh)
    }
    bins.clear()
    return parent
  }
  return {bridge,plate,box,rim,disc,flush,perforated}
}

export function hardware(T,fine=false){
  const surface=(roughness,metalness,options={})=>new T.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,roughness,metalness,envMapIntensity:.87,...options})
  const finishes={
    machined:surface(.29,.68),contact:surface(.21,.72),polymer:surface(.66,.025),
    board:surface(.46,.17),glass:surface(.12,.1,{transparent:true,opacity:.16,depthWrite:false,envMapIntensity:.75}),
    diode:new T.MeshBasicMaterial({vertexColors:true})
  }
  // Machined flats have a fine directional finish. Generate it once as a
  // mipmapped material channel so it does not sparkle as the arm swings.
  const size=256,pixels=new Uint8Array(size*size*4)
  let seed=127
  function sample(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  for(let y=0;y<size;y++){
    let striation=sample(),level=sample()
    for(let x=0;x<size;x++){
      striation=.92*striation+.08*sample()
      const i=(y*size+x)*4
      const shade=166+level*38+striation*21+sample()*30
      pixels[i]=pixels[i+1]=pixels[i+2]=Math.round(shade)
      pixels[i+3]=255
    }
  }
  const finishMap=new T.DataTexture(pixels,size,size)
  finishMap.wrapS=finishMap.wrapT=T.RepeatWrapping
  finishMap.generateMipmaps=true
  finishMap.anisotropy=4
  finishMap.magFilter=T.LinearFilter
  finishMap.minFilter=T.LinearMipmapLinearFilter
  finishMap.needsUpdate=true
  finishes.machined.map=finishes.machined.roughnessMap=finishMap
  finishes.machined.roughness=.409
  const templates=new Map()
  function instance(id,build,parent,name){
    if(!templates.has(id))templates.set(id,build())
    const group=templates.get(id).clone()
    group.name=name
    group.scale.setScalar(.001)
    parent.add(group)
    return group
  }
  function screw(B,x,y,z,r=.52){
    // Captive countersunk screw with a recessed hex drive.
    const a=circle(x,y,r),b=circle(x,y,r*.79)
    B.disc('polymer',17,x,y,z,r*1.13,.028)
    B.bridge('contact',189,a,z+.027,b,z+.142)
    B.disc('machined',180,x,y,z+.115,r*.79,.027)
    B.disc('polymer',22,x,y,z+.142,r*.496,.012,6)
    B.disc('machined',67,x,y,z+.154,r*.34,.011,6)
  }
  function socketGeometry(tray){
    const root=new T.Group(),B=batch(T,finishes)
    const wells=contacts.map(([x,y])=>circle(x,y,.387))
    const bottom=outline(11.23,2.23,1.21)
    B.plate('polymer',29,bottom,-1.50,-1.365)
    B.perforated('polymer',29,bottom,tray?[]:wells,-1.365,-1.23)
    B.bridge('machined',156,bottom,-1.23,outline(11.45,2.32,1.28),-1.05)
    // Leave a groove for the gasket and a cylindrical bore around each pin.
    const groove=outline(6.38,1.27,1.29)
    B.perforated('machined',100,outline(11.32,2.32,1.21),tray?[]:wells,-1.23,-.9)
    B.rim('machined',126,outline(11.45,2.32,1.28),groove,-1.05,-.30)
    B.bridge('machined',194,outline(11.45,2.32,1.28),-.30,outline(11.30,2.32,1.14),-.15)
    B.rim('polymer',tray?59:36,outline(11.30,2.32,1.14),groove,-.30,-.115)
    const corner=[[-10.83,-8.23],[-8.23,-10.83],[-7.13,-10.83],[-10.83,-7.13]]
    B.plate('machined',165,corner,-.12,2.22)
    B.bridge('machined',206,corner,2.22,[[-10.81,-8.26],[-8.26,-10.81],[-7.54,-10.81],[-10.81,-7.54]],2.54)
    for(const sign of [-1,1]){
      // Split lead-ins on both Y rails give the end stop a flared entry.
      for(const x of [-5.2,5.2]){
        B.box('machined',130,x,sign*10.94,-.12,3.68,.64,2.45)
        const lo=rect(x,sign*10.94,3.68,.64),hi=rect(x,sign*11.06,3.48,.32)
        B.bridge('machined',202,lo,2.33,hi,2.78)
        B.plate('machined',155,hi,2.78,2.805)
        B.box('polymer',37,x,sign*11.268,.53,2.54,.018,.22)
      }
      for(const y of [-6.4,6.4]){
        B.disc('machined',180,sign*7.11,y,-.115,.77,.115)
        B.disc('polymer',23,sign*7.11,y,-.025,.52,.025)
      }
      if(tray){
        for(const y of [-4,4])B.box('machined',150,sign*10.97,y,-.12,.66,3.1,1.87)
      }else{
        const x=sign*10.97
        B.box('machined',143,x,-5.85,-.12,.82,2.58,1.79)
        for(const y of [-6.46,-5.2])screw(B,x,y,1.67,.295)
        B.box('machined',185,x,6.1,-.12,.81,2.7,2.0)
        B.bridge('machined',214,rect(x,6.1,.81,2.7),1.88,rect(sign*11.15,6.1,.45,2.53),2.4)
        B.box('machined',129,sign*11.15,6.1,2.4,.45,2.53,.015)
      }
    }
    if(tray){
      // The tray has no power contacts. The empty nest remains supported by its table.
      B.plate('polymer',56,groove,-.90,-.115)
      for(const y of [-3.2,0,3.2]){
        B.box('polymer',19,0,y,-.116,11.56,1.83,.044)
        B.box('machined',77,0,y,-.072,11.17,.80,.042)
      }
      return B.flush(root,'Stock nest')
    }
    B.perforated('board',49,outline(5.46,.94,.89),wells,-.90,-.067)
    for(const [x,y] of contacts){
      B.rim('polymer',15,circle(x,y,.88),circle(x,y,.387),-.067,-.055)
      B.rim('contact',144,circle(x,y,.686),circle(x,y,.38),-.055,-.013)
    }
    B.flush(root,'Keyed receiver')
    const pins=new T.Group()
    pins.name='Six live contacts'
    for(const [x,y] of contacts){
      B.disc('contact',196,x,y,-1.32,.261,1.095,12)
      B.bridge('contact',232,circle(x,y,.36,12),-.225,circle(x,y,.266,12),-.028)
      B.disc('contact',193,x,y,-.028,.266,.028,12)
    }
    B.flush(pins,'Plunger')
    const ring=new T.Group()
    ring.name='Compression seal'
    // The 1.2 mm gasket sits in a .9 mm groove. Full stroke squeezes 25%.
    B.rim('polymer',30,outline(6.31,1.3,1.28),outline(5.57,.91,.88),0,1.16)
    B.bridge('polymer',36,outline(5.57,.91,.88),1.2,outline(5.57,.91,.88),1.16)
    B.bridge('polymer',61,outline(6.31,1.3,1.28),1.16,outline(6.20,1.22,1.2),1.2)
    B.bridge('polymer',48,outline(6.20,1.22,1.2),1.2,outline(5.57,.91,.88),1.2)
    B.flush(ring,'Receiver gasket')
    root.add(pins,ring)
    for(const sign of [-1,1]){
      const catchGroup=new T.Group()
      catchGroup.name=sign<0?'Near flexure':'Far flexure'
      catchGroup.position.set(sign*10.93,-5.13,0)
      // The long leaf is clamped at the rear end of the receiver. Its rotation
      // approximates the bend at the root. The last bend forms a return hook.
      B.box('machined',199,0,3.38,.30,.23,6.76,1.43)
      B.box('contact',160,0,4.45,.66,.246,3.34,.27)
      const heel=rect(-sign*.47,6.00,.98,1.49),top=rect(-sign*.22,6.00,.48,1.49)
      B.plate('machined',162,heel,1.015,1.183)
      B.bridge('machined',223,heel,1.183,top,1.63)
      B.plate('machined',200,top,1.63,1.68)
      B.flush(catchGroup,'Return catch')
      root.add(catchGroup)
    }
    return root
  }
  function socket(parent,name,x,y,z){
    const tray=name.toLowerCase().includes('tray')
    const g=instance(tray?'tray':'seat',()=>socketGeometry(tray),parent,name)
    g.position.set(x,y,z)
    const pins=g.getObjectByName('Six live contacts'),ring=g.getObjectByName('Compression seal')
    const left=g.getObjectByName('Near flexure'),right=g.getObjectByName('Far flexure')
    g.userData.seat=(t,offset=0)=>{
      const v=seating(t,offset)
      if(tray)return v
      pins.position.z=1.2-v.pinCompressionMm
      ring.position.z=-.90
      ring.scale.z=(1.20-v.gasketCompressionMm)/1.20
      const angle=Math.asin(v.latchOpenMm/6)
      left.rotation.z=angle
      right.rotation.z=-angle
      return v
    }
    g.userData.seat(0)
    return g
  }

  function markings(parent,cpu,parts){
    if(typeof document==='undefined')return
    const canvas=document.createElement('canvas')
    canvas.width=1024
    canvas.height=512
    const c=canvas.getContext('2d')
    if(!c)return
    const pos=[],uv=[]
    for(let i=0;i<parts.length;i++){
      const [x,y,w,d,title]=parts[i]
      const base=256*i
      c.fillStyle='#d8d7d4'
      c.font='500 146px monospace'
      c.fillText(title,24,base+141)
      c.font='60px monospace'
      c.fillText(cpu?'14 × 4   01':'08 × 4   02',31,base+225)
      for(let j=0;j<20;j++){
        if((j*17+5)%13>4)c.fillRect(596+j*20,base+29,7+(j%2)*4,198)
      }
      const width=cpu?d*.71:d*.79,height=width/3.5
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        pos.push(x+(v-.5)*height,y-(u-.5)*width,-1.119)
        uv.push(u,1-(1-v+i)/2)
      }
    }
    const tex=new T.CanvasTexture(canvas)
    tex.anisotropy=4
    const mat=new T.MeshBasicMaterial({map:tex,color:0xacacac,transparent:true,depthWrite:false})
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const glyphs=new T.Mesh(geo,mat)
    glyphs.name='Package engraving'
    glyphs.userData.electronics=true
    glyphs.renderOrder=11.8
    parent.add(glyphs)
  }
  function boardGeometry(B,cpu){
    const deck=-2.34
    const line=(x,y,X,Y,w=.114)=>{
      const dx=X-x,dy=Y-y
      if(!dx&&!dy)return
      const f=.5*w/hypot(dx,dy),a=dy*f,b=-dx*f
      B.plate('board',89,[[x+a,y+b],[X+a,Y+b],[X-a,Y-b],[x-a,y-b]],deck,deck+.019)
    }
    function chip(x,y,w,d){
      const top=-1.124
      B.box('polymer',20,x,y,deck+.036,w+.25,d+.25,.16)
      B.box('polymer',40,x,y,deck+.196,w,d,top-.114-deck-.196)
      B.bridge('polymer',61,rect(x,y,w,d),top-.114,rect(x,y,w-.24,d-.24),top)
      B.box('polymer',41,x,y,top,w-.24,d-.24,.003)
      B.disc('polymer',166,x-w/2+.56,y+d/2-.56,top+.004,.212,.009,12)
      B.disc('polymer',47,x-w/2+.56,y+d/2-.56,top+.013,.143,.003,12)
      // Formed perimeter leads, solder fillets and fan-out through vias.
      for(const horizontal of [true,false])for(const side of [-1,1]){
        const n=cpu?14:8,pitch=cpu?.54:.5
        const at=(i,r)=>horizontal?[x+side*(w/2+r),y+i]:[x+i,y+side*(d/2+r)]
        const pad=(i,r,len,width)=>rect(...at(i,r),horizontal?len:width,horizontal?width:len)
        for(let j=0;j<n;j++){
          const i=(j-(n-1)/2)*pitch
          const a=at(i,.785),b=at(i,1.06),v=at(i*1.16,1.51)
          line(...a,...b)
          line(...b,...v)
          if(cpu||!horizontal){
            B.disc('machined',149,...v,deck+.012,.149,.019,8)
            B.disc('board',26,...v,deck+.031,.083,.009,8)
          }
          B.plate('machined',139,pad(i,.59,.597,.337),deck,deck+.073)
          B.bridge('contact',194,pad(i,.59,.556,.33),deck+.073,pad(i,.57,.38,.228),deck+.145)
          B.bridge('contact',194,pad(i,.55,.27,.207),deck+.141,pad(i,.22,.176,.205),deck+.59)
          B.plate('contact',176,pad(i,.15,.323,.205),deck+.59,deck+.714)
        }
      }
    }
    function passive(x,y,color,rot=false){
      const body=(m,col,offset,w,h)=>B.box(m,col,x+(rot?0:offset),y+(rot?offset:0),deck+.021,rot?.62:w,rot?w:.62,h)
      body('polymer',color,0,.90,.49)
      for(const sign of [-1,1])body('contact',190,sign*.555,.246,.46)
    }
    const parts=cpu?[[0,0,8.42,8.42,'CTRL']]:[[-3.73,0,4.83,5.058,'AFE'],[3.73,0,4.83,5.058,'ADC']]
    for(const p of parts)chip(...p)
    for(const sign of [-1,1]){
      for(const i of [-4,-3,-2,-1,0,1,2,3,4]){
        const y=i*1.31
        if(cpu&&i%3!==1)passive(sign*6.97,y,i%2===0?147:34)
        if(!cpu&&i<3&&i>-3){
          line(sign*6.12,y*.73,sign*7.5,y*.73)
          line(sign*7.50,y*.73,sign*7.78,y)
        }
        if(i%2===0)passive(y,sign*6.93,i%4===0?47:134,true)
        else {
          B.disc('contact',199,y,sign*7.31,deck,.257,.035,12)
          line(y,sign*7.31,y,sign*5.92)
          line(y,sign*5.92,y-.38,sign*5.54)
        }
      }
      if(!cpu){
        for(const x of [-5.26,-3.71,-2,2,3.71,5.26])passive(x,sign*4.98,sign===1?47:155,true)
        B.box('machined',129,0,sign*4.24,deck,.918,2.55,.77)
        B.box('contact',173,0,sign*4.24,deck+.77,.728,2.33,.061)
      }
      for(const y of [-3.4,-1.7,0,1.7,3.4]){
        B.disc('contact',167,sign*7.93,y,deck,.23,.041,12)
        B.disc('board',17,sign*7.93,y,deck+.041,.097,.012,10)
      }
    }
    return parts
  }
  function cartridgeGeometry(cpu){
    const root=new T.Group(),B=batch(T,finishes)
    // A hard heel with a lead-in, return shoulder and a recessed waist.
    B.plate('polymer',46,outline(9.66,2.67),-8.99,-8.98)
    B.rim('polymer',46,outline(6.44,1.40),outline(5.37,.91),-9,-8.9)
    B.bridge('machined',160,outline(9.66,2.67),-8.98,outline(10.44),-8.39)
    B.plate('machined',171,outline(10.44),-8.39,-8.04)
    B.bridge('machined',209,outline(10.44),-8.04,outline(9.79,2.70),-7.993)
    B.plate('polymer',32,outline(9.79,2.70),-7.993,-6.68)
    B.bridge('machined',133,outline(9.79,2.70),-6.68,outline(10.43),-6.46)
    B.plate('machined',133,outline(10.43),-6.46,-4.0)
    B.bridge('machined',196,outline(10.43),-4.0,outline(10.31),-3.87)
    B.plate('polymer',25,outline(10.31),-3.87,-3.63)
    B.plate('machined',136,outline(10.43),-3.63,-3.08)
    if(!fine)B.plate('board',46,outline(8.62,2.24),-3.08,-2.34)
    B.rim('machined',149,outline(10.43),outline(8.65,2.23),-3.08,-.455)
    B.bridge('machined',206,outline(10.43),-.455,outline(10.17,2.93),-.196)
    B.bridge('machined',176,outline(10.17,2.93),-.196,outline(8.79,2.23),-.196)
    B.bridge('machined',130,outline(8.79,2.23),-.196,outline(8.65,2.23),-.455)
    // Bottom pads are coplanar with the heel. The paired sockets register
    // their six sprung probes on the same grid.
    for(const [x,y] of contacts)B.disc('contact',213,x,y,-9,.812,.082,24)
    // Contact pads and the four underside abutments all land at Z=-9.
    for(const sign of [-1,1]){
      for(const i of [-1,1]){
        B.disc('polymer',37,i*7.11,sign*6.4,-9,.782,.1)
        screw(B,sign*9.46,i*5.85,-.196,.48)
        screw(B,i*5.85,sign*9.46,-.196,.48)
      }
      for(const y of [-4,0,4]){
        B.box('polymer',35,sign*10.434,y,-5.74,.024,2.27,.83)
        B.box('machined',105,sign*10.452,y,-5.53,.018,1.95,.29)
      }
    }
    // Registration mark on the chamfer identifies the keyed corner after assembly.
    B.plate('polymer',27,[[-8.08,-8.08],[-7.01,-8.08],[-8.08,-7.01]],-.196,-.185)
    if(fine){
      const pcb=makePCBA(T,cpu?'core':'reader',false).group
      pcb.position.z=-2.34
      pcb.traverse(n=>{n.userData.electronics=true})
      root.add(pcb)
    }else markings(root,cpu,boardGeometry(B,cpu))
    B.rim('polymer',23,outline(8.67,2.23),outline(8.24,2.03),-.748,-.136)
    B.bridge('glass',182,outline(8.52,2.15),-.134,outline(8.40,2.1),-.003)
    B.plate('glass',103,outline(8.40,2.1),-.003,0)
    B.box('polymer',37,-7.04,7.04,-2.34,1.3,1.18,.52)
    B.disc('board',91,-7.04,7.04,-1.82,.44,.27)
    B.flush(root,'Sealed cassette')
    B.disc('diode',255,-7.04,7.04,-1.55,.365,.07)
    B.flush(root,'Status light')
    return root
  }
  function capsule(parent,def){
    const g=instance(def.key,()=>cartridgeGeometry(def.key==='core'),parent,def.name+' capsule')
    const signal=g.getObjectByName('Status light · diode')
    signal.visible=false
    return {g,signal}
  }
  return {socket,capsule}
}
