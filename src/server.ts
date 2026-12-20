import {createServer} from 'node:http'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {restoreBook,saveBook} from './orders'
import {WebSocketServer,WebSocket} from 'ws'
import {cold,scenario} from './electric'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {vpnAddress} from './vpn'
import {createWorld,join,tick,apply,protocol,step,Action} from './world'
const page=__dirname+'/Workshop.html'
const test=process.argv.includes('--local-test')
const stand=process.argv.includes('--stand')
const vpn=process.argv.includes('--vpn')&&!test
const address=vpn?vpnAddress():'127.0.0.1'
const port=test?31607:vpn?4191:4190
const origin='http://'+address+':'+port
const ticket=vpn||test?'?join='+randomBytes(18).toString('hex'):''
const invite=origin+'/'+ticket
const host=address+':'+port
const allowed=(h?:string)=>h===host||!ticket&&h==='localhost:'+port
const server=createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 if(!allowed(req.headers.host)||(req.url!=='/'+ticket&&(!!ticket||req.url!=='/Workshop.html'))||req.method!=='GET'){
  res.writeHead(403,{'Content-Type':'text/plain;charset=utf-8'})
  res.end('Откройте полную ссылку из окна сервера. После перезапуска нужна новая ссылка.');return
 }
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(readFileSync(page))
})
const sockets=new WebSocketServer({server,path:'/workshop',maxPayload:4096,verifyClient:(info:{origin:string;req:import('node:http').IncomingMessage})=>
 allowed(info.req.headers.host)&&info.origin==='http://'+info.req.headers.host&&info.req.url==='/workshop'+ticket})
const world=createWorld(),clients=new Map<WebSocket,{id:string,budget:number}>()
const save=__dirname+(vpn?stand?'/radmin-stand-10.json':'/radmin-10.json':'/assembly-10.json')
if(stand){Object.assign(world,scenario(0));world.task.id=1}
if(!test)try{restoreBook(world,JSON.parse(readFileSync(save,'utf8')))}catch{}
function persist(){
 if(test)return
 try{
  writeFileSync(save+'.tmp',saveBook(world))
  renameSync(save+'.tmp',save)
 }catch{console.warn('Cannot write workshop progress');return 'Не удалось сохранить сборку на диск'}
}
let serial=0,frame=0
sockets.on('connection',ws=>{
 if(clients.size>=4){ws.close(1013,'full');return}
 const client={id:String(++serial),budget:12}
 clients.set(ws,client);join(world,client.id)
 if(!test)console.log('Игрок '+client.id+' вошёл. В комнате '+clients.size+' из 4.')
 ws.on('close',()=>{if(!test)console.log('Игрок '+client.id+' вышел.')})
 ws.on('error',()=>ws.terminate())
 ws.on('close',()=>{clients.delete(ws);delete world.players[client.id];persist();if(!clients.size){world.power=cold();world.rev++}})
 ws.on('message',raw=>{
  try{
   const actions:Action[]=JSON.parse(raw.toString())
   if(!Array.isArray(actions)||actions.length>15)throw Error()
   for(const action of actions){
    if(action?.kind==='move'&&--client.budget<0)throw Error()
    const rev=world.rev
    const error=apply(world,client.id,action)||(world.rev!==rev?persist():'')
    if(error)ws.send(JSON.stringify({version:protocol,error}))
   }
  }catch{ws.close(1008)}
 })
})
let last=performance.now(),acc=0
setInterval(()=>{
 const now=performance.now();acc+=Math.min(.25,(now-last)/1000);last=now
 while(acc>=step){
  acc-=step;tick(world);frame++
  for(const [ws,c] of clients){
   c.budget=Math.min(30,c.budget+1)
   if(frame%3===0&&ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<16384)
    ws.send(JSON.stringify({version:protocol,id:c.id,world}))
  }
 }
},8)
server.on('error',(e:NodeJS.ErrnoException)=>{
 console.error(e.code==='EADDRINUSE'?'Комната уже запущена или порт занят.':'Не удалось запустить комнату. Проверьте Radmin VPN. '+e.code)
 process.exit(1)
})
server.listen(port,address,()=>{
 if(!vpn){console.log(invite);return}
 console.log(stand?'ЩР-01  •  Совместные испытания':'ЩР-01  •  Совместная сборка')
 console.log('Отправьте другу эту ссылку в личном сообщении.\n\n'+invite+'\n')
 console.log('В одной сети Radmin VPN по этой ссылке можно войти и менять щит. Не публикуйте её.')
 console.log('Оставьте окно открытым во время игры. Ctrl+C завершает сеанс.')
 if(process.platform==='win32')spawn('explorer.exe',[invite],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('Откройте ссылку в браузере.'))
})
