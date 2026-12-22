import assert from 'node:assert/strict'
import {build} from 'esbuild'

const code=await build({stdin:{contents:`
 export * from './src/relayPlan'
 export * from './src/relayKit'
 export * from './src/relayRefs'
 export * from './src/project'
 export * from './src/projectSvg'
 export * from './src/guide'
 export * from './src/world'
 export * from './src/mountKit'
`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {relayPosts,sections,postById,relayKits,groupCheck,testLink,report,storeKey,nearRelay,relayStop,
 route,approach,blocked,walk,emptyBuild,signalState,terminate,reference,bayProject,checkRun,mounting,
 singleLine,secondary}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))

assert.equal(relayPosts.length,21)
assert.equal(sections.length,6)
for(const key of [p=>p.number,p=>p.id,storeKey])assert.equal(new Set(relayPosts.map(key)).size,21)
for(const label of ['ШЗЛ-МТ','ШТН-МТ','ШСВ-МТ']){
 const both=relayPosts.filter(p=>p.name===label)
 assert.deepEqual(both.map(p=>p.section.code),['Б','В'])
}
const builds={}
let count=0
for(const p of relayPosts){
 const b=builds[p.id]=emptyBuild(),kit=relayKits[p.id]
 const {fixtures,leads}=kit
 assert(!report(p,b).ready)
 assert(kit.mount(b,'X'))
 assert.equal(new Set(fixtures.map(f=>f.id)).size,fixtures.length)
 for(const f of fixtures)assert.equal(kit.mount(b,f.id),'')
 const pins=leads.flatMap(l=>[l.a,l.b])
 assert.equal(new Set(pins.map(a=>a.name)).size,pins.length,p.id)
 assert.equal(new Set(pins.map(a=>a.at.join(','))).size,pins.length,p.id)
 assert(kit.cut(b,{...kit.fresh(0),via:[[9,2,.16]]}))
 for(const [i,l] of leads.entries()){
  const c={...kit.fresh(i),via:l.tray}
  assert.equal(kit.cut(b,c),'',p.id+' '+i)
  assert(kit.lengthMm(c)>0)
  for(const end of [0,1])for(const op of ['strip','press','driver'])assert.equal(terminate(b.cables[i],end,op),'')
  count++
 }
 assert.equal(kit.mount(b,'A1',true).length>0,true)
 assert.deepEqual(kit.restoreBuild(structuredClone(b)),b)
 assert(!signalState(p,b,false,true).powered)
 assert(!signalState(p,b,true,false).output)
 assert(signalState(p,b,true,true).passed)
 for(const [j,c] of b.cables.entries()){
  c.ends[1]=2
  const n=signalState(p,b,true,true)
  assert(!n.output)
  assert.equal(n.missing[leads[j].branch],j)
  c.ends[1]=3
 }
 b.cables[0].mark='ERR'
 assert.deepEqual(report(p,b).review,[0])
 assert(!signalState(p,b,true,true).passed)
 b.cables[0].mark='W01'
 const proj=bayProject(p,kit,b)
 assert(proj.wires.every(w=>!checkRun(w)))
 assert.equal(secondary(proj,0).match(/data-wire=/g).length,leads.length)
 assert(singleLine(proj).includes(p.result))
 assert(mounting(proj,proj.wires[0]).includes('data-part="A1"'))
 assert(reference(p.id).url.startsWith('https://'))
 for(const desk of [true,false]){
  const target={post:p,desk},end=relayStop(target)
  assert(!blocked(end.x,end.z,0,true))
  assert(blocked(end.x,end.z,0))
  assert.deepEqual(route({x:0,z:2.22},target,0,false),[])
  for(const [x,z,angle] of [[0,2.22,0],[-3.16,-2.14,2.06],[34,1.31,0]]){
   const walker={x,z,yaw:-.31,pitch:0,seq:0}
   const path=route(walker,target,angle,true)
   assert(path.length,p.id)
   for(let i=0;path.length&&i<1800;i++){
    const g=approach(walker,path[0],target)
    if(g.dist<.03&&(path.length>1||g.aligned))path.shift()
    walk(walker,{...g,seq:walker.seq+1,fast:g.dist>1},angle,true)
   }
   assert.equal(path.length,0,p.id)
   const dest=nearRelay(walker)
   assert.equal(dest?.desk,desk,p.id)
   assert.equal(dest.post.section,p.section)
   if(!desk)assert.equal(dest.post,p)
  }
 }
}
for(const s of sections){
 const post=postById(s.rows[0][0])
 for(const l of groupCheck(post,p=>builds[p.id])){
  assert.equal(postById(l.a).section,s)
  assert.equal(postById(l.b).section,s)
  assert(l.pass)
  const result=testLink(l,builds[l.a],builds[l.b])
  assert(result.sent&&result.received)
  assert.equal(result.blocked,l.mode==='block')
  assert.equal(result.echo,!result.blocked)
  assert(!testLink(l,emptyBuild(),builds[l.b]).sent)
  assert(!testLink(l,builds[l.a],emptyBuild()).received)
  for(const id of [l.a,l.b]){
   const check=groupCheck(post,p=>p.id===id?emptyBuild():builds[p.id])
   assert(!check.find(x=>x.a===l.a&&x.b===l.b).pass)
  }
 }
}
assert.equal(relayKits.t.leads.length,33)
assert.equal(relayKits.t.leads[27].b.name,'A1:XA1:26')
assert.equal(relayKits.hvline.leads[19].b.name,'A1:XA1:14')
assert.equal(relayKits.hvbus.leads[19].b.name,'A1:XA1:26')
assert.equal(relayKits.line.leads[19].b.name,'A1:X1:8')
console.log('PASS relay wing: 21 independent panels, '+count+' leads, group links, drawings, faults and aisle routes')
