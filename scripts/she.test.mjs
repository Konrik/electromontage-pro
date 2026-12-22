import assert from 'node:assert/strict'
import {build} from 'esbuild'

const code=await build({stdin:{contents:`
 export * from './src/sheKit'
 export * from './src/mountKit'
`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {pages,parts,wires,guide,status,partById,sheKit:kit,terminate,emptyBuild,crossbar}=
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
assert(kit.mount(m,'X:1',true))
assert(kit.mount(m,'X:101',true))
assert(kit.mount(m,'K1/B',true))
assert(kit.mount(m,'КК2',true))
assert(kit.cut(m,kit.fresh(0)))
m.cables[0].ends=[3,2]
const copy=kit.restoreBuild(JSON.parse(JSON.stringify(m)))
assert.deepEqual(copy.cables,m.cables)
assert.equal(status(copy).count,status(m).total-1)
assert(!kit.restoreBuild({mounted:['X:100','X:100–108'],cables:[]}).mounted.includes('X:100–108'))
assert.equal(kit.restoreBuild({mounted:m.mounted,cables:[{...kit.fresh(0),via:[[1,2,.16]]}]}).cables.length,0)
console.log('ШЭ2607 150 · 19 листов, 528 позиций, 737 проводов, восстановление и блокировки — OK')
