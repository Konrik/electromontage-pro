import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import WebSocket from 'ws'
import {setTimeout as delay} from 'node:timers/promises'
const adapterBundle=await build({entryPoints:['src/vpn.ts'],bundle:true,platform:'node',format:'esm',write:false})
const {fromAdapters}=await import('data:text/javascript;base64,'+Buffer.from(adapterBundle.outputFiles[0].contents).toString('base64'))
const addr=address=>({address,family:'IPv4',internal:false})
const modeBundle=await build({entryPoints:['src/mode.ts'],bundle:true,format:'esm',write:false})
const {gameMode,soptMode,manualSoptMode,motorMode,motorMountMode}=await import('data:text/javascript;base64,'+Buffer.from(modeBundle.outputFiles[0].contents).toString('base64'))
const mode=url=>gameMode(new URL(url))
const pages='https://konrik.github.io/electromontage-pro/'
assert.deepEqual(mode(pages),{personal:true,local:false,lab:false,practice:false,vpn:false})
assert.equal(mode(pages+'?join=invalid').vpn,false)
assert(mode(pages+'#test').lab && mode(pages+'#wires').practice)
assert(mode(pages+'#lighting').lab&&mode('http://127.0.0.1:4190/#lighting-room').personal)
assert(!mode('http://127.0.0.1:4191/?join=test#lighting').personal)
assert(mode('file:///Workshop.html').personal)
assert(!mode('http://127.0.0.1:4190/').personal)
assert(mode('http://127.0.0.1:4190/#solo').personal)
assert(mode('http://127.0.0.1:4190/#404').personal)
assert(!mode('http://127.0.0.1:4191/?join=test#404').personal)
assert(mode('http://127.0.0.1:4191/?join=test#solo').vpn)
assert(!mode('http://127.0.0.1:4191/?join=test#test').personal)
assert(soptMode(new URL(pages+'#sopt')))
assert(soptMode(new URL('file:///Workshop.html#sopt')))
assert(soptMode(new URL('http://127.0.0.1:4190/#sopt-room')))
assert(!soptMode(new URL('http://127.0.0.1:4191/?join=test#sopt')))
assert(!soptMode(new URL(pages+'#lighting')))
assert(manualSoptMode(new URL(pages+'#sopt-mount')))
assert(manualSoptMode(new URL('file:///Workshop.html#sopt-mount-room')))
assert(!manualSoptMode(new URL('http://127.0.0.1:4191/?join=test#sopt-mount')))
assert(motorMode(new URL(pages+'#motor')))
assert(motorMode(new URL('file:///Workshop.html#motor')))
assert(motorMode(new URL('http://127.0.0.1:4190/#motor-room')))
assert(!motorMode(new URL('http://127.0.0.1:4191/?join=test#motor')))
assert(!motorMode(new URL(pages+'#sopt')))
assert(motorMountMode(new URL(pages+'#motor-mount')))
assert(motorMountMode(new URL('file:///Workshop.html#motor-mount')))
assert(motorMountMode(new URL('http://127.0.0.1:4190/#motor-mount-room')))
assert(!motorMountMode(new URL('http://127.0.0.1:4191/?join=test#motor-mount')))
assert(!motorMountMode(new URL(pages+'#motor')))
{
 const code=await build({stdin:{contents:"export * from './src/mountKit';export * from './src/motorMount';export * from './src/motor'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
 const {kit,fixtures,leads,emptyBuild,terminate,operate,advanceMotor,testMotor,liveLead,circuit}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
 const m=emptyBuild()
 assert.equal(fixtures.length,13)
 assert.equal(leads.length,25)
 assert.equal(new Set(leads.flatMap(l=>[l.a.name,l.b.name])).size,50)
 assert.equal(new Set(leads.flatMap(l=>[l.a.at.join(),l.b.at.join()])).size,50)
 assert(kit.mount(m,'KM1'));assert(kit.cut(m,kit.fresh(0)))
 for(const p of fixtures)assert.equal(kit.mount(m,p.id),'')
 assert(kit.mount(m,'DR1',true))
 assert(kit.cut(m,{...kit.fresh(0),via:[[100,0,.284]]}))
 for(const [id,l] of leads.entries()){
  const wire=kit.fresh(id)
  wire.via=l.tray
  assert.equal(kit.cut(m,wire),'',l.a.name)
  assert(kit.cut(m,wire))
  assert(kit.lengthMm(wire)>0)
  const w=m.cables[id]
  assert(terminate(w,0,'driver'))
  for(const end of [1,0])for(const tool of ['strip','press','driver'])assert.equal(terminate(w,end,tool),'')
 }
 assert(kit.mount(m,'XT1',true))
 assert(kit.mount(m,'КК2',true))
 const save=JSON.parse(JSON.stringify(m))
 assert.deepEqual(kit.restoreBuild(save),m)
 assert.deepEqual(kit.restoreBuild({mounted:['DR1','KM1'],cables:save.cables}),{mounted:['DR1','KM1'],cables:[]})
 const start=s=>{operate(s,'supply');operate(s,'start');advanceMotor(s,1)}
 for(const [id,l] of leads.entries()){
  const partial=kit.restoreBuild(save)
  partial.cables[id].ends[1]=2
  const s=testMotor(partial)
  start(s)
  assert(!liveLead(s,id))
  if(l.branch==='link')assert(s.coil&&s.rpm>0)
  else if(l.branch==='line'&&id!==0||l.branch==='earth')assert(s.coil&&s.rpm===0)
  else assert(!s.coil&&!s.rpm)
  operate(s,'release')
  assert(!circuit(s).running)
  partial.cables.splice(id,1)
  const missing=testMotor(partial)
  start(missing);operate(missing,'release')
  assert(!circuit(missing).running)
 }
 const full=testMotor(m)
 start(full)
 assert(circuit(full).running)
 operate(full,'release')
 for(const [i,l] of leads.entries())assert.equal(liveLead(full,i),!['starter','earth'].includes(l.branch))
 assert(circuit(full).holding)
 operate(full,'stop');operate(full,'resume')
 assert(!full.coil)
 operate(full,'start');operate(full,'release');operate(full,'load');advanceMotor(full,6)
 assert(full.tripped&&!full.coil&&leads.every((_,i)=>!liveLead(full,i)))
 console.log('PASS manual motor panel: 13 parts, 25 conductors, all 50 pins, every open circuit, trip, save and restore')
}
{
 const code=await build({stdin:{contents:"export * from './src/motor';export * from './src/motorDiagram'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
 const {motor,circuit,operate,advanceMotor,done,motorDiagram}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
 const run=(s,...keys)=>keys.forEach(key=>assert.equal(operate(s,key),''))
 const s=motor()
 assert(operate(s,'start'))
 run(s,'supply','start')
 assert(s.coil&&circuit(s).throughStart)
 run(s,'release')
 assert(!circuit(s).throughStart&&circuit(s).holding)
 assert(motorDiagram(s,true,'').includes('trace hot'))
 assert(!motorDiagram(s,false,'').includes('trace hot'))
 advanceMotor(s,2)
 assert.equal(s.rpm,1450)
 run(s,'stop')
 assert(done(s)&&!s.coil&&operate(s,'start'))
 run(s,'resume')
 advanceMotor(s,.1)
 assert(s.rpm>0&&s.rpm<1450)
 advanceMotor(s,3)
 assert.equal(s.rpm,0)
 run(s,'start','stop','release','resume')
 assert(!s.coil&&!s.start)
 const v=motor(1)
 run(v,'supply','start','supply','supply','release')
 assert(!v.coil&&!done(v))
 run(v,'start','release','supply','supply')
 assert(!v.coil&&!done(v))
 run(v,'start','release')
 assert(v.coil&&done(v))
 const t=motor(2)
 run(t,'supply','start','release')
 advanceMotor(t,60)
 assert(t.coil&&!t.tripped)
 run(t,'load')
 advanceMotor(t,1)
 assert(t.coil&&t.heat>32)
 advanceMotor(t,3)
 assert(t.tripped&&!t.coil&&operate(t,'start'))
 run(t,'supply','supply','load')
 assert(t.tripped&&operate(t,'reset'))
 advanceMotor(t,4)
 run(t,'load')
 assert(operate(t,'reset'))
 run(t,'load','reset')
 assert(!t.tripped&&!t.coil&&!done(t))
 run(t,'start','release')
 assert(done(t))
 const a=motor(3)
 assert(operate(a,'connect'))
 run(a,'supply','start')
 assert(a.coil&&!circuit(a).throughLink)
 run(a,'release')
 assert(!a.coil&&operate(a,'connect'))
 assert(motorDiagram(a,true,'').includes('data-port="13"'))
 run(a,'supply','connect','supply','start','release')
 assert(circuit(a).holding&&done(a))
 assert(!motorDiagram(a,true,'').includes('data-port='))
 console.log('PASS motor: start, seal-in, stop priority, power return, thermal trip, reset, broken link and repair')
}
{
 const code=await build({stdin:{contents:"export * from './src/soptMount';export * from './src/sopt'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
 const {emptyBuild,coldStand,fixtures,leads,fresh,cut,mount,terminate,syncBuild,interlock,restoreBuild,bend,route,lengthMm,advance,supply}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
 const m=emptyBuild(),s=coldStand()
 assert.equal(fixtures.length,25);assert.equal(leads.length,42)
 assert.equal(new Set(leads.flatMap(l=>[l.a.name,l.b.name])).size,84)
 assert(mount(m,'QF1'));assert(cut(m,fresh(0)))
 for(const p of fixtures)assert.equal(mount(m,p.id),'',p.id)
 assert(mount(m,'QF1'));assert(mount(m,'DR1',true))
 const bad=fresh(0)
 bad.via=[[Infinity,0,0]];assert(cut(m,bad))
 bad.via=[bend(-.67,.554),bend(-.58,.54)]
 assert.equal(route(bad).length,4);assert(lengthMm(bad)>0)
 for(let i=0;i<leads.length;i++){
  const c=fresh(i);c.via=leads[i].tray
  assert.equal(cut(m,c),'',c.mark)
  assert(cut(m,c))
  if(!i)assert(cut(m,{...fresh(1),mark:c.mark}))
  const wire=m.cables[i]
  assert(terminate(wire,1,'driver'))
  for(const end of [0,1]){
   assert.equal(terminate(wire,end,'strip'),'')
   assert.equal(terminate(wire,end,'press'),'')
   if(i===leads.length-1&&end===1)break
   assert.equal(terminate(wire,end,'driver'),'')
   assert(terminate(wire,end,'driver'))
  }
 }
 assert(mount(m,'QF1',true));assert(mount(m,'КК2',true))
 assert(interlock(m,s));syncBuild(m,s);assert(!s.wired[10])
 assert.deepEqual(restoreBuild(JSON.parse(JSON.stringify(m))),m)
 assert.equal(terminate(m.cables.at(-1),1,'driver'),'')
 syncBuild(m,s);assert(s.wired.every(Boolean));assert(!interlock(m,s))
 s.charger=s.battery=true;s.inputs.fill(true);advance(s,.8)
 assert(interlock(m,s));assert.equal(supply(s).count,6)
 s.inputs[0]=false;advance(s,.8);assert.equal(supply(s).input,1)
 s.inputs[1]=false;advance(s,.8);assert(supply(s).discharge)
 m.cables.pop();syncBuild(m,s);assert.equal(supply(s).count,5)
 console.log('PASS manual DC assembly, 25 fixtures, 42 paths, 84 ends, save, interlocks, partial and full load')
}
{
 const code=await build({entryPoints:['src/sopt.ts'],bundle:true,format:'esm',write:false})
 const {initial,advance,supply,connect,links}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
 const a=initial()
 assert.equal(supply(a).input,0)
 assert(supply(a).charging&&supply(a).count===6)
 a.inputs[0]=false;advance(a,0)
 assert.equal(supply(a).input,-1)
 assert(supply(a).discharge&&supply(a).count===6)
 advance(a,.3);assert.equal(supply(a).input,-1)
 advance(a,.4);assert.equal(supply(a).input,1)
 assert.equal(a.step,1)
 a.inputs[0]=true;advance(a,0)
 assert(!supply(a).mains)
 advance(a,.7);assert.equal(supply(a).input,0);assert.equal(a.step,2)
 const b=initial(1)
 b.inputs.fill(false);advance(b,.8)
 assert.equal(b.step,1);assert(b.charge<80)
 assert(supply(b).current[4]&&!supply(b).current[3])
 b.inputs[1]=true;advance(b,.7)
 assert.equal(b.step,2);assert(supply(b).charging)
 b.charger=false;advance(b,0);assert(supply(b).discharge)
 b.battery=false;advance(b,0);assert.equal(supply(b).count,0)
 b.battery=true;advance(b,300)
 assert.equal(b.charge,0);assert(!supply(b).bus);assert(!supply(b).current.some(Boolean))
 b.charger=true;advance(b,60);assert.equal(b.charge,100)
 assert(!supply(b).current[4])
 const fault=initial(2,3)
 assert(supply(fault).alarm)
 fault.breakers[4]=false;advance(fault,0);assert(supply(fault).alarm)
 fault.breakers[3]=false;advance(fault,0);assert(!supply(fault).alarm);assert.equal(fault.step,0)
 fault.breakers[4]=true;advance(fault,0);assert.equal(fault.step,2)
 const mount=initial(3)
 assert(!supply(mount).bus)
 assert(connect(mount,0,1));assert(!mount.wired.some(Boolean))
 mount.battery=true;assert(connect(mount,4,4));mount.battery=false
 links.forEach((_,i)=>assert.equal(connect(mount,i,i),''))
 assert(connect(mount,2,2));advance(mount,0);assert.equal(mount.step,1)
 mount.charger=mount.battery=true;mount.inputs.fill(true)
 advance(mount,.7)
 assert.equal(mount.step,2);assert.equal(supply(mount).count,6)
 for(const i of [0,1,2,3]){
  const transfer=initial()
  transfer.inputs=[!!(i&1),!!(i&2)];advance(transfer,.7)
  assert.equal(supply(transfer).input,[ -1,0,1,0 ][i])
  assert(!supply(transfer).current.slice(0,2).every(Boolean))
 }
 console.log('PASS autonomous DC cabinets: break before make, battery, isolation alarm, 11 links and 4 lessons')
}
console.log('PASS Pages, standalone, local and invite routing')
const unrelated={'Ethernet':[addr('192.168.1.3')],'Wi-Fi':[addr('10.1.2.3')]}
assert.deepEqual(fromAdapters(unrelated),[])
assert.deepEqual(fromAdapters({...unrelated,'Radmin VPN':[addr('0.0.0.0'),addr('127.0.0.1'),addr('169.254.1.2'),addr('26.1.2.3')]}),['26.1.2.3'])
console.log('PASS synthetic adapter selection, no LAN or wildcard fallback')
const result=await build({stdin:{contents:"export * from './src/world';export * from './src/kit';export * from './src/guide';export * from './src/wiring';export * from './src/electric';export * from './src/orders';export * from './src/flow'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {checks,restoreBook,saveBook,createWorld,join,tick,apply,blocked,walk,layout,front,stock,amount,plan,score,total,restore,kinds,catalog,approach,route,bench,reachable,restoreCircuit,saveCircuit,jobs,suggested,done,connected,measured,pathOf,solve,measure,scenario,cold,diagnosis,operate,physical,pitch,rows,wireProblem,actual,touches,loadPaths,litMask,matchesPreset,presets}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' vs '+b)
// Inspect actual Three.js geometry, ignoring only the paint on printed labels.
const shapeTest=await build({stdin:{contents:`
 import * as T from 'three'
 import {model,focusedPanel,mountAtScale,Workbench,centered,snapPose} from './src/models'
 import {features,modelSize} from './src/inspection'
 import {position,kinds,catalog} from './src/kit'
 export function inspect(kind){
  const preview=centered(kind,1.55)
  preview.rotation.set(.3,-.48,.1)
  preview.updateMatrixWorld()
  return {size:modelSize(preview.children[0]),nodes:features[kind].map(f=>f.name)}
 }
 export function snapTest(kind){
  const part={kind,row:0,at:1},m=model(kind),p=position(part)
  return [0,.78,1].map(t=>{
   snapPose(m,part,t)
   const hook=m.localToWorld(new T.Vector3(0,.038,-.012))
   return {offset:hook.distanceTo(new T.Vector3(p.x,p.y+.038,p.z-.012)),
    tilt:m.rotation.x,latch:m.getObjectByName('latch').position.y}
  })
 }
 export function trayHits(){
  const rack=new Workbench(new T.Scene())
  const stock=Object.fromEntries(kinds.map(k=>[k,catalog[k].qty]))
  rack.set(stock)
  const origin=new T.Vector3(-3.16,1.66,-2.14)
  const aim=p=>rack.pick(new T.Ray(origin,p.sub(origin).normalize()))
  const hits=kinds.flatMap(k=>rack.samples[k].map(m=>aim(new T.Box3().setFromObject(m).getCenter(new T.Vector3()))))
  const oblique=new T.Vector3(-2.08,1.66,-1.46)
  const top=new T.Vector3(-3.225,1.055,-3.088)
  const ray=new T.Ray(oblique,top.sub(oblique).normalize())
  const before=rack.pick(ray)
  rack.set({...stock,main:0})
  return {hits,before,after:rack.pick(ray),miss:aim(new T.Vector3(-4.2,.977,-3))}
 }
 export function railHit(at,offset){
  const x=position({kind:'screw',row:0,at}).x+offset
  const ray=new T.Raycaster(new T.Vector3(x,0,1),new T.Vector3(0,0,-1))
  return ray.intersectObject(model('rail'),true).length>0
 }
 export function bounds(kind){
  const assembly=new T.Group()
  assembly.add(kind==='panel'?focusedPanel():model(kind))
  mountAtScale(assembly)
  const b=new T.Box3().setFromObject(assembly,true)
  return b.getSize(new T.Vector3()).toArray().map(n=>Math.round(n*10000)/10)
 }`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
const {bounds,inspect,trayHits,railHit,snapTest}=await import('data:text/javascript;base64,'+Buffer.from(shapeTest.outputFiles[0].contents).toString('base64'))
console.log('Mesh dimensions in mm',bounds('single'),bounds('main'),bounds('panel'))
assert.deepEqual(bounds('single'),[17.8,85,78.5])
assert.deepEqual(bounds('main'),[53.8,85,78.5])
assert.deepEqual(bounds('panel').slice(0,2),[318.3,302.3])
for(const k of kinds){
 const {size,nodes}=inspect(k)
 assert.deepEqual(size,bounds(k))
 assert.equal(new Set(nodes).size,3)
}
for(const k of ['main','single']){
 const [hooked,pressed,snapped]=snapTest(k)
 for(const p of [hooked,pressed,snapped])near(p.offset,0)
 assert(hooked.tilt<0&&hooked.latch<0)
 near(pressed.tilt,0);near(pressed.latch,hooked.latch);near(snapped.latch,0)
}
const tray=trayHits()
assert.deepEqual(tray.hits,kinds.flatMap(k=>Array(catalog[k].qty).fill(k)))
assert.equal(tray.miss,undefined)
assert.equal(tray.before,'main')
assert.notEqual(tray.after,'main')
for(const at of [0,1]){
 assert(!railHit(at,0))
 assert(railHit(at,.019))
 assert(railHit(at,-.019))
}
console.log('PASS inspection dimensions, tray picking with changing stock, rail slots aligned with screws')
delete globalThis.document
near(physical.x*pitch,.018)
near(physical.y*.255,.085)
near(physical.z*.225,.0785)
near((rows[0]-rows[1])*physical.y,.13)
near(physical.stature-physical.eyes,.12)
assert.ok(physical.center+(rows[0]-1.295)*physical.y<physical.eyes)
assert.equal(Math.round(measured(pathOf(scenario(0).wires[0]))*1000),100)
console.log('PASS world scale, eye height, rail spacing and route length')
const benchCase=i=>Object.assign(createWorld(),scenario(i),{door:2.06,open:true})
{
 const code=await build({entryPoints:['src/session.ts'],bundle:true,format:'esm',write:false})
 const {Session}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
 const store=new Map()
 globalThis.location=new URL(pages+'#lighting')
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
 const s=new Session()
 assert(s.personal&&s.lighting&&!s.online)
 s.toggleZone(0);s.toggleZone(2)
 s.recordLights(0);assert.equal(s.completedLights,0)
 s.send({kind:'switch',index:-1,rev:s.world.rev})
 s.recordLights(1);assert.equal(s.completedLights,0)
 s.recordLights(0);assert.equal(s.completedLights,1)
 const resumed=new Session()
 assert.equal(resumed.switches,2);assert.equal(resumed.completedLights,1)
 assert(!resumed.world.power.feed)
 assert.deepEqual([...store.keys()],['lighting-1.0'])
 globalThis.location=new URL(pages+'#test')
 const normal=new Session()
 normal.toggleZone(1);normal.recordLights(0)
 assert.equal(normal.switches,7);assert.equal(normal.completedLights,0)
 assert.equal(normal.saveKey,'test-1.0')
 delete globalThis.localStorage;delete globalThis.location
 console.log('PASS isolated lighting progress, validation and cold restart')
}
{
 const paths=b=>loadPaths(b).map(p=>[p.phase,p.output,...p.leads.map(w=>w.id)])
 const full=[[1,0,3,0],[2,1,4,1],[3,2,5,2]]
 const board=benchCase(0)
 assert.deepEqual(paths(board),[])
 operate(board,-1)
 assert.deepEqual(paths(board),full)
 for(let mask=0;mask<8;mask++){
  const lit=litMask(loadPaths(board,mask))
  assert.equal(lit,mask)
  for(const p of presets)assert.equal(matchesPreset(board,lit,p.mask),mask===p.mask)
 }
 operate(board,2)
 assert.deepEqual(paths(board),[full[0],full[2]])
 operate(board,0)
 assert.deepEqual(paths(board),[])
 for(const [index,expected] of [[1,[full[0],full[2]]],[2,[[2,0,4,1],[1,1,3,0],full[2]]],[3,full.slice(1)]]){
  const b=benchCase(index)
  operate(b,-1)
  assert.deepEqual(paths(b),expected)
  assert(!matchesPreset(b,litMask(loadPaths(b)),7))
 }
 const missing=benchCase(0)
 missing.parts=missing.parts.filter(p=>p.kind!=='block'||p.at!==7)
 operate(missing,-1)
 assert.deepEqual(paths(missing),[])
 const chain=benchCase(0)
 chain.wires=chain.wires.filter(w=>w.id!==4)
 chain.wires.find(w=>w.id===0).to=4
 operate(chain,-1)
 assert.deepEqual(paths(chain),[[1,1,3,0,1],full[2]])
 console.log('PASS breaker hook and latch, load paths, missing neutral, crossed outputs, trip and lighting presets')
}
const live=benchCase(0)
const who=join(live,'operator')
const run=(what)=>apply(live,'operator',{rev:live.rev,...what})
const toggle=index=>run({kind:'switch',index})
const read=(board,a,b,range='ac')=>measure(board,solve(board),range,a,b).text
assert.ok(toggle(-1))
who.z=-1.23
assert.equal(read(live,12,6),'0.0')
assert.equal(read(live,0,6,'beep'),'0.0')
assert.equal(read(live,1,6,'beep'),'OL')
assert.ok(toggle(9));assert.ok(toggle(1.2))
assert.equal(toggle(-1),'')
assert.equal(read(live,12,6),'230.0')
assert.equal(read(live,6,7),'400.0')
assert.equal(read(live,6,13),'0.0')
assert.equal(read(live,6,7,'beep'),'LOC')
assert.deepEqual(solve(live).lamps,[1,2,3])
assert.equal(diagnosis(live,solve(live)).state,'good')
for(const action of [{kind:'remove',part:plan[13]},{kind:'install',part:plan[1]},{kind:'discard',id:0},{kind:'finish',id:0,tool:'driver',end:0,reverse:true},{kind:'cut'}]){
 assert.match(run(action),/питание/)
}
assert.ok(run({kind:'switch',index:-1,rev:0}))
assert.equal(toggle(1),'');assert.equal(read(live,12,6),'----')
assert.deepEqual(solve(live).lamps,[-1,2,3])
assert.equal(toggle(0),'');assert.deepEqual(solve(live).lamps,[-1,-1,-1])
assert.equal(read(live,12,13),'230.0')
assert.equal(JSON.parse(saveCircuit(live)).power,undefined)
console.log('PASS 230/400 VAC, continuity, open contacts, under-load locks and source isolation')
for(let i=0;i<4;i++){
 const board=benchCase(i)
 assert.deepEqual(restoreCircuit(JSON.parse(saveCircuit(board))),scenario(i))
 assert.equal(operate(board,-1),'')
 assert.deepEqual(solve(board).lamps,[[1,2,3],[1,-1,3],[2,1,3],[-1,2,3]][i])
 assert.equal(done(board),i===0)
 assert.equal(diagnosis(board,solve(board)).state,['good','warn','warn','fault'][i])
}
const fail=benchCase(3)
assert.ok(touches(fail.wires[0],plan[13]))
assert.ok(!touches(fail.wires[0],plan[10]))
assert.equal(actual(fail.wires[0]).b.device,'XT4')
assert.equal(operate(fail,-1),'')
assert.equal(fail.power.trip,1)
assert.equal(fail.power.closed[1],false)
assert.ok(operate(fail,4));assert.ok(operate(fail,1))
assert.equal(operate(fail,-1),'');assert.ok(operate(fail,-1))
assert.equal(operate(fail,4),'');assert.equal(operate(fail,-1),'');assert.equal(fail.power.trip,1)
assert.equal(operate(fail,-1),'');fail.wires[0]=scenario(0).wires[0]
assert.equal(operate(fail,4),'');assert.equal(operate(fail,-1),'')
assert.equal(fail.power.trip,-1);assert.deepEqual(solve(fail).lamps,[1,2,3])
const custom=benchCase(0)
custom.wires[3].to=6
operate(custom,-1);assert.equal(custom.power.trip,0)
const lead=custom.wires.shift()
for(const to of [-1,1,1.5,7,'0',null])assert.ok(wireProblem(custom,{...lead,to}))
assert.equal(wireProblem(custom,{...lead,to:3}),'')
console.log('PASS wrong destination, swapped lines, unfastened end, protection trip, reset and repair')
const world=createWorld(),p=join(world,'1')
assert(!blocked(p.x,p.z,0))
for(const [x,z] of layout)assert(blocked(x,z,0))
assert(blocked(7,0,0));assert(blocked(0,6,0))
const action={kind:'door',revision:0}
apply(world,'1',action);assert(!world.open)
const input=seq=>({x:0,z:-1,yaw:0,pitch:0,seq,fast:false})
for(let i=1;i<=200;i++)walk(p,input(i),0)
assert(p.z>=front+.29&&p.z<front+.34)
apply(world,'1',action);apply(world,'1',action)
assert(world.open&&world.revision===1)
for(let i=0;i<80;i++)tick(world)
assert(world.door<1)
p.z=0
for(let i=0;i<80;i++)tick(world)
assert.equal(world.door,2.06)
console.log('PASS boundaries, furniture, interaction distance, blocked swing, duplicate, resume')
const training=createWorld(),person=join(training,'a'),helper=join(training,'b')
const all={kind:'take',item:'all'}
assert.ok(apply(training,'a',all))
Object.assign(person,{x:-3.16,z:-1.6});Object.assign(helper,{x:-3.16,z:-1.6})
const verifyCounts=()=>{
 const inStock=stock(training)
 for(const k of kinds){
  assert.ok(inStock[k]>=0)
  assert.equal(inStock[k]+person.bag[k]+helper.bag[k]+training.parts.filter(p=>p.kind===k).length,catalog[k].qty)
 }
}
assert.equal(apply(training,'a',all),'')
assert.ok(apply(training,'b',all));assert.equal(amount(helper.bag),0)
verifyCounts()
assert.equal(apply(training,'a',{kind:'hold',item:'single'}),'')
assert.equal(apply(training,'a',{kind:'return',item:'all'}),'')
assert.equal(person.hand,null)
apply(training,'a',all)
Object.assign(person,{x:0,z:-.57})
const mount=(part,kind='install',rev=training.rev)=>apply(training,'a',{kind,part,rev,tool:'driver'})
assert.ok(mount(plan[0]))
training.open=true;training.door=2.06
assert.ok(mount(plan[1]));assert.ok(mount(plan[9]))
assert.ok(mount({kind:'rail',row:-1,at:0}))
assert.ok(mount({kind:'rail',row:0,at:0.5}))
assert.ok(mount({kind:'toString',row:0,at:1}))
for(const [i,part] of plan.entries()){
 if(i===1){
  assert.ok(mount(part,'install',0));assert.ok(mount(plan[6]))
  for(const tool of [undefined,'hand','press','strip','cut'])assert.ok(apply(training,'a',{kind:'install',part,rev:training.rev,tool}))
 }
 if(i===2){assert.ok(mount(plan[0],'remove'));assert.ok(mount(plan[6]))}
 if(i===6){
  assert.ok(mount({...part,at:10}))
  const misplaced={...part,row:1}
  assert.equal(mount(misplaced),'')
  assert.equal(score(training.parts),6)
  assert.equal(mount(misplaced,'remove'),'')
 }
 if(i===7){
  assert.ok(mount({...part,at:3}));assert.ok(mount(plan[1],'remove'))
 }
 assert.equal(mount(part),'')
 assert.equal(score(training.parts),i+1)
 assert.ok(mount(part))
 verifyCounts()
}
assert.equal(total,14)
assert.equal(amount(person.bag),0)
assert.deepEqual(restore(JSON.parse(JSON.stringify(training.parts))),training.parts)
assert.deepEqual(restore([plan[1]]),[])
assert.deepEqual(restore([...plan,plan[0]]),[])
const wire=id=>({id,label:jobs[id].label,color:id,size:2.5,via:suggested(id),ends:[3,3]})
const cut=id=>({kind:'cut',tool:'cut',wire:wire(id)})
const finish=(id,end,tool,reverse=false)=>({kind:'finish',id,end,reverse,tool})
const edit=a=>apply(training,'a',{rev:training.rev,...a})
const expectRejected=a=>{
 const before=JSON.stringify(training)
 assert.ok(edit(a));assert.equal(JSON.stringify(training),before)
}
assert.deepEqual(restoreCircuit(training.parts),{parts:training.parts,wires:[]})
assert.equal(restoreCircuit({parts:[],wires:[wire(0)]}).wires.length,0)
person.z=2;expectRejected(cut(0));person.z=-.57
training.open=false;expectRejected(cut(0));training.open=true
expectRejected({...cut(0),tool:'press'})
for(const bad of [{id:12},{color:-1},{size:30},{label:'<> '},{via:[{x:1,y:1}]},{via:[{x:0,y:1},{x:0,y:1}]},{via:Array(25).fill(null)},{via:Array.from({length:16},(_,i)=>({x:i%2?.4:-.4,y:1}))}])expectRejected({...cut(0),wire:{...wire(0),...bad}})
for(const {id} of jobs){
 const message=cut(id)
 if(id)expectRejected({...message,wire:{...message.wire,label:'w01'}})
 assert.equal(edit(message),'')
 assert.deepEqual(training.wires[id].ends,[0,0])
 assert.ok(measured(pathOf(training.wires[id]))>.08)
 expectRejected(message);expectRejected(finish(id,0,'driver'))
 expectRejected({...finish(id,0,'strip'),rev:training.rev-1})
 expectRejected(finish(id,2,'strip'))
 for(const end of [0,1]){
  for(const tool of ['strip','press',end?'power':'driver']){
   assert.equal(edit(finish(id,end,tool)),'')
   const recovered=restoreCircuit(JSON.parse(saveCircuit(training)))
   assert.deepEqual(recovered.wires,training.wires);assert.deepEqual(recovered.parts,training.parts)
  }
  expectRejected({kind:'discard',id});expectRejected(finish(id,end,'power'))
  assert.equal(connected(training),id+end)
 }
}
assert.ok(done(training))
assert.ok(mount(plan[7],'remove'));assert.ok(mount(plan[10],'remove'))
const copy=JSON.parse(saveCircuit(training))
copy.wires[2].ends=[1,4];copy.wires.push(copy.wires[0])
assert.equal(restoreCircuit(copy).wires.length,5)
for(const {id} of jobs){
 expectRejected(finish(id,1,'cut',true))
 assert.equal(edit(finish(id,1,'power',true)),'')
 expectRejected({kind:'discard',id})
 assert.equal(edit(finish(id,0,'driver',true)),'')
 assert.equal(edit({kind:'discard',id}),'')
}
assert.equal(training.wires.length,0)
console.log('PASS tools, six routes, invalid edits, partial saves, legacy import, interlocks and release')
for(const part of [...plan].reverse()){assert.equal(mount(part,'remove'),'');verifyCounts()}
assert.equal(amount(person.bag),14)
console.log('PASS stock, ownership, two fasteners, collision, wrong row, complete assembly, save replay, disassembly')
const workshopCode=await build({stdin:{contents:"export * from './src/bayKits';export * from './src/guide';export * from './src/hall';export {hallLayout} from './src/world'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {atBay,isBay,BayKits,bays,tableOf,isTable,atTable,hallLayout,corner,atCorner}=await import('data:text/javascript;base64,'+Buffer.from(workshopCode.outputFiles[0].contents).toString('base64'))
const viewing={x:corner.x,z:corner.z+1.25,yaw:0,pitch:-.14}
assert(atCorner(viewing))
assert(!atCorner({...viewing,yaw:Math.PI}))
assert(!atCorner({...viewing,pitch:1.48}))
assert(!atCorner({...viewing,z:-2.2}))
assert(!bench(viewing)&&!reachable(viewing))
assert(blocked(8,0,0)&&!blocked(8,0,0,true))
assert(!blocked(16,0,0,true)&&blocked(37,0,0,true))
for(const [x,z] of hallLayout)assert(blocked(x,z,0,true))
for(const extended of [true,false]){
assert(!blocked(viewing.x,viewing.z,0,extended))
for(const angle of [0,2.06]){
 const starts=[[0,2.22],[-3.16,-1.6],[.04,-.57],[5,-5],[-5,4],[4,.3],[0,-4.88],[2,1.3],[viewing.x,viewing.z]]
 if(extended)starts.push([15.4,5.2],[10.25,-.59],[5.25,-1.01],[8.16,-1.41])
 for(const [x,z] of starts){
  for(const to of extended?['bench','cabinet','motor','sopt',...Object.keys(tableOf)]:['bench','cabinet']){
   const walker={...person,x,z,yaw:6.14,seq:0}
   const path=route(walker,to,angle,extended)
   assert.ok(path.length)
   for(let j=0;j<750&&path.length;j++){
    const guide=approach(walker,path[0],to)
    if(guide.dist<.03&&(path.length>1||guide.aligned))path.shift()
    walk(walker,{...guide,seq:walker.seq+1,fast:false},angle,extended)
    assert(!blocked(walker.x,walker.z,angle,extended))
   }
   assert.equal(path.length,0,JSON.stringify({x,z,to,angle,path,walker}))
   assert(isTable(to)?atTable(walker,tableOf[to]):isBay(to)?atBay(walker,to):to==='bench'?bench(walker):reachable(walker))
  }
 }
}
}
console.log('PASS paths and collisions in the original room and extended workshop')
for(const id of ['motor','sopt']){
 const cases=new BayKits(),other=id==='motor'?'sopt':'motor'
 const counter={...person,x:-3.16,z:-2.14,yaw:0}
 const site={...person,x:bays[id].x,z:bays[id].stop,yaw:0}
 const desk={...person,x:bays[id].desk,z:-1.41,yaw:0}
 assert(!cases.transfer(desk,other,'bag'))
 assert(cases.transfer(desk,id,'bag'))
 assert(!cases.transfer(counter,id,'bag'))
 assert(cases.transfer(desk,id,'bench'))
 assert(!cases.transfer(site,id,'bag'))
 assert(!cases.transfer(site,id,'bay'))
 assert(cases.transfer(counter,id,'bag'))
 assert(!cases.transfer(counter,id,'bag'))
 assert.equal(cases.hand,id)
 assert(!cases.transfer(counter,id,'bay'))
 assert(!cases.transfer({...site,yaw:Math.PI/2},id,'bay'))
 assert(!atBay(site,other))
 assert(cases.transfer(site,id,'bay'))
 assert.equal(cases.hand,undefined)
 assert(cases.transfer(site,id,'bag'))
 assert(cases.transfer(counter,id,'bench'))
 assert.equal(cases.places[other],'bench')
 assert(cases.transfer(counter,other,'bag'))
 assert(cases.transfer(counter,id,'bag'))
 assert.equal(cases.carrying.length,2)
 assert.equal(cases.destination,id)
 assert(!cases.transfer(site,other,'bay'))
 assert(cases.transfer(site,id,'bay'))
 assert.equal(cases.hand,other)
 assert.equal(cases.carrying.length,1)
}
{
 const w=createWorld(),player=join(w,'1')
 Object.assign(player,{x:bays.main.desk,z:-1.41,yaw:0})
 assert(apply(w,'1',all),'the network room must not accept stock from the local bench')
 assert.equal(apply(w,'1',all,true),'')
 assert.equal(amount(player.bag),total)
 assert.equal(amount(stock(w)),0)
 Object.assign(player,{x:-3.16,z:-2.14})
 assert.equal(apply(w,'1',{kind:'return',item:'all'},true),'')
 assert.equal(amount(stock(w)),total)
}
{
 const buildSheets=await build({stdin:{contents:"export * from './src/project';export * from './src/projectSvg';export {kit as motor} from './src/motorMount';export {kit as dc} from './src/soptMount'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
 const {bayProject,panelProject,motor,dc,checkRun,mounting,singleLine}=await import('data:text/javascript;base64,'+Buffer.from(buildSheets.outputFiles[0].contents).toString('base64'))
 const kitBoard=panelProject({parts:plan,wires:[{id:0,ends:[3,3],size:1.5,label:'W01',to:6,color:0,via:[]}]},true)
 assert.equal(kitBoard.parts.filter(q=>q.fitted).length,14)
 assert.equal(kitBoard.wires[0].fitted.wrong,'XT4 · N')
 assert(checkRun(kitBoard.wires[0]))
 assert(singleLine(kitBoard).includes('S3'))
 for(const lighting of [true,false]){
  assert(panelProject(scenario(0),lighting).wires.every(wire=>!checkRun(wire)))
  assert.equal(panelProject(scenario(1),lighting).wires.filter(checkRun).length,1)
  assert.equal(panelProject(scenario(2),lighting).wires.filter(checkRun).length,2)
  assert.equal(panelProject(scenario(3),lighting).wires.filter(checkRun).length,1)
 }
 assert.notEqual(mounting(kitBoard,kitBoard.wires[0]),mounting(kitBoard,kitBoard.wires[0],undefined,true))
 for(const [name,kit,n] of [['motor',motor,25],['sopt',dc,42]]){
  const fixture={mounted:kit.fixtures.map(q=>q.id),cables:kit.leads.map((l,i)=>({...kit.fresh(i),via:l.tray,ends:[3,3]}))}
  const p=bayProject(name,kit,kit.restoreBuild(fixture))
  assert.equal(p.wires.length,n)
  assert.equal(p.parts.length,kit.fixtures.length)
  assert(singleLine(p).includes(name==='motor'?'Самоподхват':'QF16'))
  for(const wire of p.wires){
   assert.equal(checkRun(wire),'')
   assert(wire.fitted.mm>0)
   assert.deepEqual(wire.path,wire.fitted.path)
   assert(wire.units.every(id=>p.parts.some(q=>q.id===id&&q.fitted)))
   assert(!/NaN|undefined/.test(mounting(p,wire)))
  }
  const run=p.wires[0]
  run.fitted.ends=[2,3];assert.equal(checkRun(run),'Не оконцован')
  run.fitted.ends=[3,3];run.fitted.gauge=4;assert.equal(checkRun(run),'Другое сечение')
  run.fitted.gauge=run.gauge;run.fitted.mark='ZZ';assert.equal(checkRun(run),'Другая бирка')
  run.fitted.mark=run.label;run.fitted.color='#111';assert.equal(checkRun(run),'Другой цвет')
 }
 console.log('PASS panel drawings, 67 manual runs, project vs actual, destination, gauge, tag, colour and termination checks')
}
console.log('PASS personal cabinet kits: collection, carrying, matching bay, return and routes')
await import('./scripts/relay.test.mjs')
await import('./scripts/she.test.mjs')
{
 const w=createWorld(),p=join(w,'1')
 p.z=-1.2;w.open=true;w.door=2.06
 const act=a=>apply(w,'1',{...a,rev:w.rev})
 const order=(id,restart=false)=>act({kind:'order',id,restart})
 const readAt=i=>act({...checks[i],kind:'reading'})
 const toggle=()=>act({kind:'switch',index:-1})
 const accept=()=>act({kind:'accept'})
 const rebuild=()=>{const snapshot=JSON.parse(saveBook(w));const copy=createWorld();restoreBook(copy,snapshot);return copy}
 assert(order(-1));assert(order('1'));assert(order(9))
 assert.equal(order(1),'');assert(done(w));assert(accept())
 assert(readAt(3));assert(act({kind:'reading',a:99,b:7,mode:'ac'}))
 assert.equal(readAt(0),'');assert(readAt(0));assert.equal(w.task.reads,1)
 tick(w);assert.equal(toggle(),'')
 assert(order(4));assert.equal(rebuild().power.feed,false)
 for(let i=1;i<5;i++)assert.equal(readAt(i),'')
 assert(accept());assert.equal(toggle(),'')
 assert.equal(accept(),'');assert.equal(w.task.result,100)
 assert.equal(order(2),'');assert(!done(w))
 assert(readAt(0));assert.equal(act({kind:'finish',id:1,end:1,reverse:false,tool:'driver'}),'')
 assert(done(w));assert.equal(readAt(0),'')
 assert.equal(act({kind:'finish',id:1,end:1,reverse:true,tool:'driver'}),'')
 assert.equal(w.task.reads,0)
 assert.equal(order(3),'');assert(!done(w));assert(readAt(0))
 assert.equal(order(4),'');assert.equal(toggle(),'')
 assert.equal(w.power.trip,1);assert.equal(w.task.trips,1);assert.equal(toggle(),'')
 assert.equal(order(5),'');assert.equal(w.parts.length,14);assert.equal(w.wires.length,0)
 const copy=rebuild()
 assert.equal(copy.best[1],100)
 join(copy,'1')
 assert.equal(apply(copy,'1',{kind:'order',id:1,rev:copy.rev,restart:false}),'')
 assert.equal(copy.task.result,100)
 assert.equal(copy.task.reads,31)
 assert.equal(copy.task.elapsed,1)
 assert.equal(order(4),'');assert.equal(w.task.trips,1)
 assert.equal(order(4,true),'');assert.equal(w.task.trips,0)
 assert.equal(order(0),'');assert.equal(w.parts.length,0)
 const old=createWorld()
 restoreBook(old,JSON.parse(saveCircuit(scenario(0))));assert(done(old))
 console.log('PASS six work orders, validated measurements, scoring, reset, history and save migration')
}
const port=31607,child=spawn(process.execPath,['room.cjs','--local-test'])
const clients=[]
try{
 const [chunk]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('server failed')})])
 const link=new URL(chunk.toString().trim())
 assert.equal(link.origin,'http://127.0.0.1:'+port)
 assert.match(link.search,/^\?join=[0-9a-f]{36}$/)
 assert.equal((await fetch(link.origin)).status,403)
 assert.equal((await fetch(link.origin+'/?join=wrong')).status,403)
 const page=await fetch(link)
 assert.equal(page.status,200)
 assert.match(await page.text(),/Radmin VPN/)
 const deny=(token,origin)=>new Promise((resolve,reject)=>{
  const socket=new WebSocket('ws://127.0.0.1:'+port+'/workshop'+token,{origin})
  socket.on('open',()=>{socket.close();reject(new Error('Expected rejection'))})
  socket.on('error',error=>/403|401/.test(error.message)?resolve():reject(error))
 })
 await deny('',link.origin)
 await deny('?join=wrong',link.origin)
 await deny(link.search,'http://localhost:'+port)
 console.log('PASS invite required for both HTTP and WebSocket, mismatched Origin denied')
 async function connect(){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/workshop'+link.search,{origin:link.origin})
  clients.push(ws)
  ws.errors=[]
  ws.on('message',msg=>{
   const data=JSON.parse(msg)
   if(data.error)ws.errors.push(data.error)
   else ws.latest=data
  })
  await once(ws,'message')
  return ws
 }
 const a=await connect(),b=await connect()
 const waitFor=async ok=>{for(let i=0;i<120;i++){if(ok())return;await delay(25)}throw Error('sync timeout')}
 await waitFor(()=>Object.keys(a.latest.world.players).length===2)
 for(let i=0;i<12;i++){
  a.send(JSON.stringify(Array.from({length:5},(_,k)=>({kind:'move',input:input(i*5+k+1)}))))
  await delay(87)
 }
 await waitFor(()=>b.latest.world.players[a.latest.id].seq===60)
 a.send(JSON.stringify([action]))
 await waitFor(()=>b.latest.world.door===2.06&&a.latest.world.door===2.06)
 const moveTo=async (ws,destination)=>{
  const me=()=>ws.latest.world.players[ws.latest.id]
  const path=route(me(),destination,ws.latest.world.door)
  while(path.length){
   const pos={...me()},actions=[]
   for(let j=0;j<6&&path.length;j++){
    const guide=approach(pos,path[0],destination)
    if(guide.dist<.03)path.shift()
    const i={...guide,seq:pos.seq+1,fast:false}
    walk(pos,i,ws.latest.world.door)
    actions.push({kind:'move',input:i})
   }
   ws.send(JSON.stringify(actions))
   await Promise.all([delay(102),waitFor(()=>me().seq===pos.seq)])
  }
 }
 await Promise.all([moveTo(a,'bench'),moveTo(b,'bench')])
 const send=(ws,command)=>ws.send(JSON.stringify([command]))
 send(a,{kind:'take',item:'rail'});send(b,{kind:'take',item:'rail'})
 await waitFor(()=>Object.values(b.latest.world.players).every(p=>p.bag.rail===1))
 send(b,{kind:'take',item:'rail'})
 await waitFor(()=>b.errors.length>0)
 await Promise.all([moveTo(a,'cabinet'),moveTo(b,'cabinet')])
 for(const ws of [a,b])send(ws,{kind:'install',part:plan[0],rev:0})
 await waitFor(()=>a.latest.world.rev===1&&b.latest.world.rev===1&&a.errors.length+b.errors.length===2)
 assert.equal(a.latest.world.parts.length,1)
 assert.equal(Object.values(b.latest.world.players).reduce((n,p)=>n+p.bag.rail,0),1)
 console.log('PASS two concurrent players competing for the last rail and same mount position')
 const remaining=[a,b].find(ws=>ws.latest.world.players[ws.latest.id].bag.rail)
 send(remaining,{kind:'install',part:plan[3],rev:1})
 const sync=rev=>waitFor(()=>[a,b].every(ws=>ws.latest.world.rev===rev))
 await sync(2)
 await moveTo(a,'bench');send(a,all)
 await waitFor(()=>amount(a.latest.world.players[a.latest.id].bag)===12)
 await moveTo(a,'cabinet')
 a.send(JSON.stringify(plan.filter(p=>p.kind!=='rail').map((part,i)=>({kind:'install',part,rev:2+i,tool:'power'}))))
 await sync(14)
 const errors=()=>a.errors.length+b.errors.length
 const prevErrors=errors()
 for(const ws of [a,b])send(ws,{...cut(0),rev:14})
 await sync(15);await waitFor(()=>errors()===prevErrors+1)
 assert.deepEqual(b.latest.world.wires,[{...wire(0),ends:[0,0]}])
 let rev=15
 for(const tool of ['strip','press','driver'])for(const [end,ws] of [a,b].entries()){
  send(ws,{...finish(0,end,tool),rev:rev++});await sync(rev)
  assert.deepEqual(a.latest.world.wires,b.latest.world.wires)
 }
 assert.equal(connected(b.latest.world),1)
 console.log('PASS replicated wire, concurrent cuts and two players terminating opposite ends')
 // Complete the upstream path. Both clients must see the same live state.
 send(b,{...cut(3),rev:rev++});await sync(rev)
 for(const tool of ['strip','press','power'])for(const end of [0,1]){
  send(b,{...finish(3,end,tool),rev:rev++});await sync(rev)
 }
 send(a,{kind:'switch',index:-1,rev:rev++});await sync(rev)
 assert.equal(read(b.latest.world,6,12),'230.0')
 const beforeErrors=errors()
 send(b,{...finish(0,0,'driver',true),rev})
 await waitFor(()=>errors()===beforeErrors+1)
 assert.equal(a.latest.world.rev,rev)
 send(b,{kind:'switch',index:1,rev:rev++});await sync(rev)
 assert.equal(read(a.latest.world,6,12),'----')
 send(a,{kind:'switch',index:-1,rev:rev++});await sync(rev)
 assert.deepEqual(a.latest.world.power,b.latest.world.power)
 console.log('PASS shared supply, remote breaker, meter readings and live edit rejection')
 const command=async(ws,op)=>{send(ws,{...op,rev:rev++});await sync(rev)}
 const err=errors()
 send(b,{kind:'order',id:1,restart:false,rev})
 await waitFor(()=>errors()===err+1)
 assert.equal(b.latest.world.task.id,0)
 await command(a,{kind:'order',id:1,restart:false})
 assert(done(b.latest.world));assert.equal(b.latest.world.task.id,1)
 const record=(ws,i)=>command(ws,{kind:'reading',mode:checks[i].mode,a:checks[i].b,b:checks[i].a})
 await record(b,0)
 await command(a,{kind:'switch',index:-1})
 for(let i=1;i<5;i++)await record(i%2?a:b,i)
 assert.equal(a.latest.world.task.reads,31)
 await command(b,{kind:'switch',index:-1})
 await command(b,{kind:'accept'})
 assert.equal(a.latest.world.task.result,100);assert.equal(b.latest.world.task.team,2)
 await command(a,{kind:'order',id:0,restart:false})
 assert.equal(b.latest.world.wires.length,2)
 assert.equal(b.latest.world.best[1],100)
 console.log('PASS server-side leader checks, two-player measurement protocol and returning to partial work')
 b.close()
 await waitFor(()=>Object.keys(a.latest.world.players).length===1)
 console.log('PASS two real WebSocket clients, movement, door replication and disconnect')
}finally{clients.forEach(c=>c.terminate());child.kill()}
