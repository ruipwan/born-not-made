// The two founders and the prepared partners use the Double Wall stores.
// All locations are tail-local, in metres. The lower cartridge sits on
// the 1.5 mm deck, behind the entrance for the wheeled chassis. Adjacent
// shells are bonded. The valve and the two low side units use end or
// lateral bonds, not vertical point supports.
const mounts = [
  [-264,0,37],[-264,0,108],[-344,0,108],[-213,0,204],
  [-213,0,241],[-240,0,159.5],[-236,52,108],[-236,-55.5,108]
].map(a=>a.map(x=>x/1000))
export function stores(J){
  return J.equip.map((part,i)=>({...part,c:mounts[i]??part.c}))
}
export function equipmentSolids(J){
  return stores(J).map(({c,size,kind},i)=>({
    id:'store.'+i, p:c, r:[0,0,0,1], half:kind==='cyl'?
      [size[1]/2,size[0],size[0]]:size.map(x=>x/2), round:kind==='cyl'
  }))
}
