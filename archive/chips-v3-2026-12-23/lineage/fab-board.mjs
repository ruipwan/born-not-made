// All tooling uses the board's native millimetres. The peel-apart view
// is an explanatory section of the actual PCB inside the clear lid.
import {makePCBA} from './fab-pcba.mjs'
import {phase} from './bench-cycle.mjs'

export function boardPose(k,f){
  const explode=k==='stack'?phase(f,.085,.36)-phase(f,.65,.945):0
  const lift=k==='smt'?3.6*(1-phase(f,.37,.61)):0
  const slide=k==='smt'?5.2*(1-phase(f,.05,.34)):0
  const retreat=k==='smt'?7.1*phase(f,.68,.96):0
  return {explode,slide,lift,retreat}
}
export function boardCell(T,optical){
  const {scene,look,camera}=optical
  const bed=new T.Group()
  bed.scale.setScalar(.001)
  scene.add(bed)
  const board=makePCBA(T,'core',true),assembly=board.group
  const coil=assembly.getObjectByName('L1')
  bed.add(assembly)
  const mat=(c,r,m)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m})
  const toolSteel=mat(0x929393,.32,.86),chrome=mat(0xc6c6c4,.25,.91)
  const black=mat(0x181919,.48,.22),pad=mat(0x202121,.59,.08)
  const jig=mat(0x535455,.44,.82),satin=mat(0x777879,.49,.68)
  const fixture=new T.Group(),tip=new T.Group()
  bed.add(fixture,tip)
  function mesh(group,geo,material,x,y,z){
    const m=new T.Mesh(geo,material)
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=true
    group.add(m)
    return m
  }
  function cyl(g,m,x,y,z,r,h,R=r,n=48){
    const c=mesh(g,new T.CylinderGeometry(R,r,h,n),m,x,y,z+h/2)
    c.rotation.x=Math.PI/2
    return c
  }
  function flat(g,m,x,y,z,w,l,h){
    return mesh(g,new T.BoxGeometry(w,l,h),m,x,y,z+h/2)
  }
  flat(bed,black,0,0,-9,200,200,.5)
  flat(fixture,jig,0,0,-8.5,37,34,6.8)
  flat(fixture,pad,0,0,-1.7,17,17,.96)
  for(const s of [-1,1]){
    flat(fixture,satin,0,10.4*s,-1.7,17.2,3.39,1.49)
    flat(fixture,toolSteel,10.4*s,0,-1.7,3.39,24.17,1.49)
    for(const y of [-10.36,10.36]){
      cyl(fixture,black,10.4*s,y,-.21,1.02,.013)
      cyl(fixture,chrome,10.4*s,y,-.196,.894,.119,.845)
      cyl(fixture,black,10.4*s,y,-.076,.445,.003,.445,6)
      flat(fixture,black,0,y,-.21,13.51,.156,.023)
      flat(fixture,chrome,0,y+.077,-.21,13.51,.032,.023)
    }
    for(const q of [-6,-3.1,3.1,6]){
      cyl(fixture,black,10.4*s,q,-.21,.373,.012)
      cyl(fixture,satin,10.4*s,q,-.198,.271,.086,.245)
      cyl(fixture,black,10.4*s,q,-.11,.165,.006)
    }
  }
  // Vacuum collet for the inductor. All sections meet the preceding shoulder.
  cyl(tip,black,0,0,0,.62,.14,.68)
  cyl(tip,toolSteel,0,0,.14,.672,1.8)
  cyl(tip,chrome,0,0,1.94,.672,.35,1.05)
  cyl(tip,black,0,0,2.29,1.05,.31)
  cyl(tip,chrome,0,0,2.60,1.05,1.91)
  cyl(tip,toolSteel,0,0,4.51,1.05,.53,1.95)
  cyl(tip,black,0,0,5.04,1.95,3.36)
  for(let i=0;i<12;i++)cyl(tip,toolSteel,0,0,5.16+i*.25,1.973,.115,2.04)
  cyl(tip,chrome,0,0,8.40,1.96,21)
  bed.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  function pose(k,f,wide){
    const {explode,slide,lift,retreat}=boardPose(k,f)
    bed.visible=true
    board.pose({explode,populate:1})
    fixture.visible=k!=='stack'
    tip.visible=k==='smt'
    if(coil)coil.position.set(slide,0,lift)
    tip.position.set(.65+slide,5.6,1.451+lift+retreat)
    const a=camera.aspect
    const frame=(target,position,fit=1.24)=>look(target.map(x=>x*.001),position.map(x=>x*.001),Math.max(1,fit/a))
    if(k==='stack'){
      // Rock the cut sample once, then hold it for inspection.
      const u=wide?0:explode
      frame([0,0,-1.9*u],[8,-24-7*u,37-25*u],1.49)
    }else if(wide)frame([0,0,.1],[4,-21,39],1.29)
    else if(k==='smt')frame([1.65,5.55,1.15],[2.25,-11.45,11.77],1.64)
    else frame([-.48,5.5,.3],[1.16,-7.42,15.65],1.65)
  }
  return {bed,pose}
}
