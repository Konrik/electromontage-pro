import assert from 'node:assert/strict'
import {build} from 'esbuild'

const code=await build({stdin:{contents:`
 export * from './src/sheKit'
 export * from './src/mountKit'
 export * from './src/sheProtection'
`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {pages,parts,wires,guide,status,partById,sheKit:kit,terminate,emptyBuild,crossbar,
 cases,trial,network,specimen,interlock}=
 await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))

const ofKind=kind=>parts.filter(p=>p.kind===kind)
assert.equal(pages.length,19)
assert.equal(parts.length,528)
assert.equal(parts.length,partById.size)
assert.equal(new Set(pages.flatMap(p=>p.list)).size,parts.length)
assert.equal(ofKind('terminal').length,322)
assert.equal(ofKind('terminal').filter(p=>p.name.includes('6-T-P')).length,43)
for(const p of ofKind('terminal'))if(p.pins.length)assert(!p.name.startsWith('Свободно'),p.id)
assert.match(partById.get('X0:31').name,/SG15/)
assert.match(partById.get('X:358').name,/A3/)
assert.equal(ofKind('bridge').length,15)
for(const kind of ['relay','base','clip','rc'])assert.equal(ofKind(kind).length,22)
assert.equal(ofKind('ground').length,6)
assert.equal(ofKind('cover').length,7)
assert.equal(ofKind('port').length,6)
for(const p of parts){
 assert(p.center.every(Number.isFinite)&&p.page>=1&&p.page<=19,p.id)
 if(!['channel','terminal','bridge'].includes(p.kind))assert(Math.abs(p.center[1]-crossbar)>=(.047+p.height)/2,p.id)
}
const pins=parts.flatMap(p=>p.pins)
assert.equal(new Set(pins.map(p=>p.at.join(','))).size,pins.length)
const label=p=>p.unit+(p.name?'.'+p.name:'')
const edges=new Set(),degree=new Map()
for(const {a,b} of wires){
 assert(a!==b)
 const key=[label(a),label(b)].sort().join(' ')
 assert(!edges.has(key),key)
 edges.add(key)
 for(const p of [a,b])degree.set(p,1+(degree.get(p)||0))
}
assert.equal(edges.size,737)
for(const [p,n] of degree)assert(n<=2,label(p))
for(const pair of ['X:1 SG1.2','SG1.1 A1.XA1:2','X:58 SG2.2','SG4.11 A1.XA1:27','SG9.1 A2.XA1:1',
 'SG7.5 A1.XA2:31','SG15.5 A3.X1:9','SA18.2 A1.X3:15','A1.X102:3 K5.13','E1.5 XPE1:1',
 'SA10.7 X:210','A1.X101:6 K14.5','X:210 A2.X1:1','SQ1.22 U1.L','KQC1.5 KQ1.13','SA30.7 X:297',
 'A3.X3:11 K14.5','K19.5 X:337','K20.6 X0:25','E8.7 X0:12','UE6.5 PE.9']){
 assert(edges.has(pair.split(' ').sort().join(' ')),pair)
}
for(const id of ['X:4','X:40','X:61','X:131','X:229','X0:56','XL:3'])assert.equal(partById.get(id).pins.length,0)
assert(!edges.has('SA36.2 SA36.3')&&!edges.has('SA36.6 SA36.7'))
const m=emptyBuild()
assert(kit.mount(m,'K1'))
assert(kit.mount(m,'SG1/WP'))
assert(kit.cut(m,kit.fresh(0)))
assert(kit.mount(m,'X:100–108'))
for(const p of pages){
 assert(p.ids.length||p.page>15)
 for(const part of p.list)if(!m.mounted.includes(part.id))assert.equal(kit.mount(m,part.id),'',part.id)
 for(const id of p.ids){
  const c={...kit.fresh(id),via:guide(id)}
  assert(kit.lengthMm(c)>0)
  assert.equal(kit.cut(m,c),'',String(id))
  const actual=m.cables.at(-1)
  assert(terminate(actual,0,'driver'))
  for(const side of [0,1])for(const tool of ['strip','press','driver'])assert.equal(terminate(actual,side,tool),'')
 }
 const {value,total}=status(m).progress[p.page-1]
 assert.equal(value,total)
}
assert.equal(m.cables.length,wires.length)
assert.equal(status(m).count,status(m).total)
// Run the protection bench against both a hand-assembled kit and its isolated example.
assert(interlock(emptyBuild()))
assert.equal(interlock(m),'')
assert.equal(Object.keys(cases).length,12)
const snapshot=JSON.stringify(m)
for(const key of Object.keys(cases)){
 const frames=trial(m,key)
 assert.deepEqual(frames,trial(specimen(),key))
 assert.deepEqual(frames[0].relays,['K17'])
 assert(frames.at(-1).time>0)
 for(const f of frames){
  assert(f.circuits.length>0)
  for(const loop of f.circuits){
   assert(loop.steps.length)
   for(const step of loop.steps){
    if(step.id<0){
     assert(ofKind('bridge').some(p=>p.needs.includes(step.from)&&p.needs.includes(step.to)))
    }else{
     const {a,b}=wires[step.id]
     assert.equal(label(step.reverse?b:a),step.from)
     assert.equal(label(step.reverse?a:b),step.to)
    }
   }
  }
 }
}
const dz=trial(m,'differential'),dt=dz[2],end=dz.at(-1)
assert.deepEqual(dt.relays,['K17','K4','K5','K8','K20'])
assert.deepEqual(end.relays,['K17','K20'])
assert.deepEqual(end.lights,['HL3'])
assert.equal(end.high+end.low,0)
assert.equal(end.hv,'Откл')
assert(!end.circuits.some(c=>c.type==='trip'))
assert(dt.circuits.some(c=>c.steps.some(s=>s.to==='X:245')))
assert(dt.circuits.some(c=>c.steps.some(s=>s.to==='X:258')))
const last=(key,level=3,signalOnly=false)=>trial(m,key,{level,signalOnly}).at(-1)
assert.equal(last('differential',1.2).hv,'Вкл')
assert.equal(last('differential',1.4).hv,'Откл')
assert.equal(last('through',5).hv,'Вкл')
assert.equal(last('overcurrent',1.4).hv,'Вкл')
assert.equal(last('overcurrent',1.8).hv,'Откл')
assert(trial(m,'overcurrent')[2].relays.includes('K9'))
const failure=trial(m,'breaker')
assert(!failure[2].relays.includes('K10'))
assert(failure[3].time>failure[2].time&&failure[3].high>0&&failure[3].relays.includes('K10'))
assert(failure.at(-1).busOff&&failure.at(-1).high===0)
assert.equal(last('gasTrip').hv,'Откл')
assert.equal(last('gasTrip',3,true).hv,'Вкл')
assert.deepEqual(last('gasTrip',3,true).lights,['HL5','HL2'])
for(const k of ['gas','cooling'])assert.deepEqual(last(k).relays,['K17','K21'])
assert.deepEqual(last('loss').lights,['HL4'])
assert.deepEqual(last('loss').relays,[])
assert.equal(last('lamps').lights.length,5)
for(const [k,id] of [['low','K18'],['high','K19']]){
 assert(trial(m,k)[2].relays.includes(id))
 assert(!last(k).relays.includes(id))
 assert.equal(last(k).voltage,1)
}
assert.deepEqual(last('blocked').relays,['K17','K15'])
assert(!trial(m,'blocked').some(f=>f.relays.includes('K18')))
assert.equal(JSON.stringify(m),snapshot)
const wrong=specimen()
wrong.cables[4].mark='TEST'
assert(interlock(wrong))
assert.deepEqual(trial(wrong,'gas'),[])
const missingBridge=specimen()
missingBridge.mounted=missingBridge.mounted.filter(id=>id!=='X:241–243')
assert(!network(missingBridge)('X:242 E6.X1:5'))
assert(interlock(missingBridge))
assert(network(m)('X:242 E6.X1:5'))
assert(network(m)('SG1.2 X:1').steps[0].reverse)
console.log('ШЭ2607 150 · испытания, 12 сценариев, направления тока, ступени и допуск — OK')
assert(kit.mount(m,'X:1',true))
assert(kit.mount(m,'X:101',true))
assert(kit.mount(m,'K1/B',true))
assert(kit.mount(m,'КК2',true))
assert(kit.cut(m,kit.fresh(0)))
m.cables[0].ends=[3,2]
assert(interlock(m))
assert(!network(m)('X:1 SG1.2'))
assert.deepEqual(trial(m,'differential'),[])
const copy=kit.restoreBuild(JSON.parse(JSON.stringify(m)))
assert.deepEqual(copy.cables,m.cables)
assert.equal(status(copy).count,status(m).total-1)
assert(!kit.restoreBuild({mounted:['X:100','X:100–108'],cables:[]}).mounted.includes('X:100–108'))
assert.equal(kit.restoreBuild({mounted:m.mounted,cables:[{...kit.fresh(0),via:[[1,2,.16]]}]}).cables.length,0)
console.log('ШЭ2607 150 · 19 листов, 528 позиций, 737 проводов, восстановление и блокировки — OK')
