import {build} from 'esbuild'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import WebSocket from 'ws'

const production=process.argv.includes('--live')
const bundle=async entry=> (await build({entryPoints:[entry],write:false,bundle:true,platform:'neutral',format:'esm',external:['cloudflare:workers']})).outputFiles[0].text
const {protocols}=await import('data:text/javascript;base64,'+Buffer.from(await bundle('src/roomProtocol.ts')).toString('base64'))
const options=async suffix=>convertV4MiniflareOptions({host:'127.0.0.1',cf:false,logRequests:false,workers:[{name:'game',modules:true,script:await bundle('cloud/worker.ts')+suffix,compatibilityDate:'2026-06-01',durableObjects:{ROOMS:{className:'WorkshopRoom',useSQLite:true}}}]})
const worker=production?null:new Miniflare(await options(''))
const clients=[]
const wait=async test=>{
 for(let i=0;i<250;i++){if(test())return;await delay(40)}
 throw Error('Cloud sync timeout')
}
try{
 const connect=async(name,code='',secret=crypto.randomUUID(),origin='https://konrik.github.io')=>{
  const url=production?'wss://electromontage-pro.podmoskov-sl.workers.dev/room':(await worker.ready).origin.replace('http:','ws:')+'/room'
  const ws=new WebSocket(url,protocols(code,name,secret),{origin,handshakeTimeout:12000})
  clients.push(ws)
  ws.on('message',raw=>{
   if(raw.toString()==='pong'){ws.pongSeen=true;return}
   const data=JSON.parse(raw)
   if(data.world)Object.assign(ws,{state:data.world,team:data.names,player:data.id})
   if(data.code)ws.invite=data.code
   if(data.chat)ws.chat=data
   if(data.error)ws.problem=data.error
   if(data.fatal)ws.denied=data.fatal
  })
  await once(ws,'message')
  return ws
 }
 await assert.rejects(connect('Tester','',crypto.randomUUID(),'https://example.org'),/403/)
 const secret=crypto.randomUUID(),a=await connect('Мастер','',secret)
 const code=a.invite
 assert.equal(code?.length,12)
 const b=await connect('Бригада',code)
 await wait(()=>a.team[b.player]==='Бригада')
 assert((await connect('мастер',code)).denied)
 const c=await connect('Third',code),d=await connect('Fourth',code)
 assert((await connect('Fifth',code)).denied)
 c.close();d.close()
 await wait(()=>Object.keys(a.team).length===2)
 a.send('ping');await wait(()=>a.pongSeen)
 b.send(JSON.stringify({chat:'Привет <b>тест</b>'}))
 await wait(()=>a.chat?.name==='Бригада'&&a.chat.chat==='Привет <b>тест</b>')
 console.log('PASS Cloud origin, 4 seats, names, heartbeat, chat')
 const send=(ws,command)=>ws.send(JSON.stringify([command]))
 send(b,{kind:'order',id:5,restart:false,rev:0})
 await wait(()=>b.problem)
 assert.equal(a.state.task.id,0)
 send(a,{kind:'order',id:5,restart:false,rev:0})
 await wait(()=>b.state.task.id===5)
 a.send(JSON.stringify(Array.from({length:60},(_,i)=>({kind:'move',input:{x:0,z:-1,yaw:0,pitch:0,seq:i+1,fast:false}}))))
 await wait(()=>b.state.players[a.player].seq===60)
 send(a,{kind:'door',revision:0})
 await wait(()=>b.state.open)
 await delay(1050)
 send(a,{kind:'cut',tool:'cut',wire:{id:0,label:'W01',color:0,size:1.5,via:[]},rev:1})
 await wait(()=>b.state.wires.length||a.problem)
 assert.equal(a.problem,undefined)
 assert.equal(b.state.wires[0].label,'W01')
 send(a,{kind:'switch',index:-1,rev:2})
 await wait(()=>b.state.power.feed)
 console.log('PASS Cloud shared movement, leader, cabinet, wiring, power')
 const resumed=await connect('Мастер',code,secret)
 assert.equal(resumed.player,a.player)
 assert.equal(resumed.state.players[a.player].seq,60)
 assert.equal(Object.keys(resumed.team).length,2)
 resumed.close()
 await wait(()=>Object.keys(b.team).length===1)
 b.close()
 await once(b,'close')
 await delay(350)
 if(worker)await worker.setOptions(await options('\n// reload'))
 const back=await connect('Мастер',code)
 assert.equal(back.state.task.id,5)
 assert.equal(back.state.wires[0].label,'W01')
 assert.equal(back.state.power.feed,false)
 console.log('PASS Cloud session replacement, return to saved room, cold panel')
}finally{
 for(const ws of clients)if(ws.readyState===1)ws.close()
 await worker?.dispose()
}
