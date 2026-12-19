import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedPorts} from './twin-ports.mjs'
import {makeTwins} from './twins.mjs'
import {followGenerations} from './succession.mjs'
import {installSolo} from './solo.mjs'
import {installFab} from './fab-program.mjs'
import {assemblyRows} from './ledger.mjs'
import {env} from './hydro.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const J=sharedPorts({...JSON.parse(read('../doublewall/quilt.json')),fixedPort:true})
const D=JSON.parse(read('../tailcopy/tailcopy.json'))
const program=installSolo(followGenerations(makeTwins(J,D,JSON.parse(read('./physics/shared.json'))),J,D,
  read('../tailcopy/tailcopy_print.gcode').split('\n'),read('../doublewall/quilt_print.gcode').split('\n')),J,D)
installFab(program,J)
const stages=[...program.stages,...program.successions]
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
function inspect(key,f,g=0){
  const s={...stages.find(s=>s.key===key),g}
  const copy=program.sample(s,f)
  const rows=assemblyRows(program.hydro,program,J,{copy,st:{s,f}})
  return {copy,rows,byId:Object.fromEntries(rows.map(body=>[body.id,body]))}
}

test('Only the sealed undersides receive water buoyancy through four build and transfer cycles',()=>{
  near(J.tank.zf-J.WL,.030)
  const {keelWet,keelEnvelope}=program.shell.volumes
  assert.ok(keelWet>0&&keelWet<keelEnvelope)
  for(let g=0;g<4;g++)for(const {key} of stages)for(const f of [0,.51,1]){
    const {copy,rows,byId}=inspect(key,f,g)
    for(const part of Object.values(copy.physics))assert.notEqual(part.fluid,'water')
    for(const row of rows){
      near(row.weight,row.mass*env.g)
      if(row===byId.head||row===byId.newHead){
        near(row.displaced,keelWet)
        near(row.fraction,keelWet/keelEnvelope)
        near(row.buoyancy,keelWet*env.waterDensity*env.g)
        near(row.weight+row.gelReaction+row.tieDown,row.buoyancy+row.normal)
      }else{
        assert.notEqual(row.fluid,'water')
        if(row.fluid==='air'){
          near(row.buoyancy,0)
          near(row.displaced,0)
        }
      }
    }
    const gelUp=rows.filter(r=>r.fluid==='gel').reduce((sum,r)=>sum+r.buoyancy,0)
    near(byId.head.gelReaction,gelUp)
    near(byId.head.mass,program.shell.mass)
    for(const tail of [byId.tail,byId.bTail,byId.newTail])if(tail)assert.equal(tail.fluid,'air')
  }
})

test('Child leaves local gel and crosses the dry deck without picking up tank buoyancy',()=>{
  const before=inspect('exit',0).byId
  assert.equal(before.base.fluid,'gel')
  assert.ok(before.base.buoyancy>0)
  for(const k of ['exit','scan','tail_print','tail_birth','drivein','join','push','flood']){
    const {byId}=inspect(k,1)
    for(const id of ['base','wrist','left','right','link','yoke']){
      assert.equal(byId[id].fluid,'air',k+' '+id)
      near(byId[id].buoyancy,0)
    }
    near(byId.head.mass,before.head.mass)
  }
})

test('Filling a successor adds the confined charge without changing the water displacement',()=>{
  const empty=inspect('flood',0).byId.newHead
  const full=inspect('approach',0,1).byId.head
  assert.ok(empty.tieDown>0&&empty.normal===0)
  assert.ok(full.normal>0&&full.tieDown===0)
  near(full.mass-empty.mass,program.shell.volumes.gel*env.gelDensity)
  for(let i=0;i<=20;i++){
    const {copy,byId:{newHead}}=inspect('flood',i/20)
    near(newHead.mass,empty.mass+(full.mass-empty.mass)*copy.pass.dome.fill)
    near(newHead.displaced,full.displaced)
    near(newHead.buoyancy,full.buoyancy)
  }
})

test('The stock plates stay on the glass through cup contact and separate cleanly at lift',()=>{
  for(const stage of ['insertLeft','toRight','insertRight']){
    const s={...stages.find(s=>s.key===stage),g:0}
    for(let j=0;j<=160;j++){
      const copy=program.sample(s,j/160)
      for(const [key,i] of [['left',1],['right',2]]){
        const body=copy.physics[key]
        if(copy.fixed[key])continue
        assert.ok(body.p[2]>=J.tank.zf+.047-1e-8)
        near(copy.fab.drives[i][2],body.p[2])
        if(i===2)near(copy.mate.drive[2],body.p[2])
        if(body.p[2]===J.tank.zf+.047)near(Math.hypot(...body.q.slice(0,2)),0)
      }
    }
  }
})

test('Only the sealed base is installed until the upper wall reaches it',()=>{
  for(let g=0;g<4;g++){
    const a=inspect('printLinkage',.24,g)
    const b=inspect('setLinkage',.7,g)
    const c=inspect('setLinkage',.98,g)
    assert.equal(a.copy.soloMode,'print')
    assert.equal(a.copy.headJob.phase,'printing')
    assert.equal(b.copy.headJob.ready,false)
    assert.equal(c.copy.headJob.ready,true)
    near(a.byId.newHead.mass,b.byId.newHead.mass)
    assert.ok(c.byId.newHead.mass>b.byId.newHead.mass)
    near(a.byId.newHead.displaced,c.byId.newHead.displaced)
  }
})
