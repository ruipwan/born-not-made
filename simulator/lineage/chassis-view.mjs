// Internal fittings of the paired chassis. All pieces are captive inside
// the existing sealed M1/P envelopes. Their mass is included in the drive,
// controller or battery pack. Coordinates are in metres.
import {steelPlate} from './hydro.mjs?v=pair2'

export function fitChassis(T,rig,J,add,box,disc) {
  const base=rig.ORG.base, motor=rig.drives[0]
  // The reference skin and the sealed M1 shroud share their top and
  // bottom planes. Keep the old transform as a datum, draw just the shroud.
  if(rig.PARTS.A_B_Fix)rig.PARTS.A_B_Fix.visible=false

  // The encoder, case and reducer are the original three meshes. The
  // output is centred on the turntable, 4 mm from the input axis.
  const steel=motor.children[1].material
  const shaft=(name,y,r,lo,hi)=>{
    const shape=new T.CylinderGeometry(r,r,hi-lo,24).rotateX(Math.PI/2)
    add(motor,shape,[0,y,(lo+hi)/2],steel).name=name
  }
  shaft('Encoder pin',-.004,.003,.015,.016)
  shaft('Reducer input',-.004,.004,.056,.057)
  shaft('Yaw spindle',0,.006,.071,.094)

  // Base-local X is lateral, -Y is forward. Mount the controller and
  // motor on the same ballast plate without entering the encoder.
  const {p:[x,y,z],size:[w,d,h]}=steelPlate
  const lower=z-h/2,top=z+h/2
  if(lower>0)box(base,y,-x,lower/2,d-.004,w-.004,lower).name='Ballast bond'
  for(const side of [-1,1]){
    box(base,.016*side,.006,(top+.016)/2,.006,.006,.016-top).name='Motor mount'
    box(base,.063*side,.015,.0005,.010,.021,.001).name='Wheel drive bond'
    for(const at of [.015,.057])
      disc(motor,.043*side,at,(top+.0111)/2,.002,.0111-top).name='Board standoff'
  }

  // The pack's centre contact sits flush in the 3 mm lid. Cut the recess
  // and end the case at the lid instead of layering three coincident faces.
  const [lid,contact,,casing]=rig.modules.P.items
  if(!casing)return
  const g=lid.mesh.geometry.parameters
  const a=g.width/2,b=g.height/2
  const plate=new T.Shape()
  plate.moveTo(-a,-b);plate.lineTo(-a,b);plate.lineTo(a,b)
  plate.lineTo(a,-b);plate.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,contact.mesh.geometry.parameters.radiusTop,0,Math.PI*2,false)
  plate.holes.push(hole)
  const cover=new T.ExtrudeGeometry(plate,{depth:g.depth,steps:1,curveSegments:10,bevelEnabled:false})
  lid.mesh.geometry.dispose()
  lid.mesh.geometry=cover.translate(0,0,-g.depth/2)
  const depth=casing.mesh.geometry.parameters.depth
  casing.offset.premultiply(new T.Matrix4().makeTranslation(0,0,-g.depth/2))
    .scale(new T.Vector3(1,1,(depth-g.depth)/depth))
  // BoxGeometry groups end with +Z and -Z. Omit the covered +Z face.
  const skin=casing.mesh.geometry,face=skin.groups[4]
  const indices=Array.from(skin.index.array)
  indices.splice(face.start,face.count)
  skin.clearGroups()
  skin.setIndex(indices)
  // The cell end contacts meet the clear walls at both ends.
  for(const side of [-1,1])
    box(lid.mesh,side*(a+.0315)/2,0,-.0107,a-.0315,.0544,.017).name='Cell contact'
}
