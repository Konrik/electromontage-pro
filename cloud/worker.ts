import {DurableObject} from 'cloudflare:workers'
import {apply,createWorld,join,protocol,tick,type Action,type Player,type World} from '../src/world'
import {restoreBook,saveBook} from '../src/orders'
import {cold} from '../src/electric'
import {alphabet,roomPattern,nickname} from '../src/roomProtocol'

interface Env {ROOMS:DurableObjectNamespace<WorkshopRoom>}
type Member={id:string,name:string,secret:string,player:Player,at:number,budget:number,messages:number,chat:number}
type Save=Pick<World,'power'|'revision'|'rev'|'open'|'door'>&{book:string,serial:number,time:number}

function upgrade(client:WebSocket){
 return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'em11'}})
}
function deny(fatal:string){
 const pair=new WebSocketPair()
 pair[1].accept()
 pair[1].send(JSON.stringify({fatal}))
 pair[1].close(4003,'Denied')
 return upgrade(pair[0])
}
export default {
 async fetch(request:Request,env:Env){
  const url=new URL(request.url),origin=request.headers.get('Origin')
  const local=['localhost','127.0.0.1'].includes(url.hostname)
  if(url.pathname==='/health')return Response.json({version:'1.1'})
  if(url.pathname!=='/room'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:404})
  if(origin!=='https://konrik.github.io'&&!(local&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin||'')))return new Response(null,{status:403})
  const [version,r,n,s,...extra]=(request.headers.get('Sec-WebSocket-Protocol')||'').split(/,\s*/)
  if(version!=='em11'||extra.length||!r?.startsWith('r.')||!/^n\.([a-f0-9]{2}){1,36}$/.test(n)||!/^s\.[a-f0-9-]{36}$/.test(s))return new Response(null,{status:400})
  const name=new TextDecoder().decode(Uint8Array.from(n.slice(2).match(/../g)!,x=>parseInt(x,16))).trim()
  if(!nickname.test(name))return deny('Проверь никнейм')
  const create=r==='r.new'
  const code=create?Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>alphabet[b%32]).join(''):r.slice(2)
  if(!roomPattern.test(code))return deny('Проверь код комнаты')
  const headers=new Headers(request.headers)
  headers.set('X-Room',JSON.stringify({name:encodeURIComponent(name),code,secret:s.slice(2),create}))
  return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request.url,{headers})
 }
} satisfies ExportedHandler<Env>

// No simulation loop while the room sleeps. The attached player state survives hibernation.
export class WorkshopRoom extends DurableObject<Env>{
 private world=createWorld()
 private members=new Map<WebSocket,Member>()
 private time=Date.now()
 private serial=0
 constructor(ctx:DurableObjectState,env:Env){
  super(ctx,env)
  ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
  ctx.blockConcurrencyWhile(async()=>{
   const saved=await ctx.storage.get<Save>('workshop')
   if(!saved)return
   const {book,serial,time,...state}=saved
   restoreBook(this.world,JSON.parse(book))
   this.serial=serial
   Object.assign(this.world,state)
   for(const socket of ctx.getWebSockets()){
    const m:Member=socket.deserializeAttachment()
    this.members.set(socket,m)
    this.world.players[m.id]=m.player
   }
   if(this.members.size)this.time=time
   else this.world.power=cold()
  })
 }
 private advance(){
  const w=this.world,frames=Math.max(0,Math.floor((Date.now()-this.time)*.06))
  this.time+=frames/.06
  if(!this.members.size)return
  const steps=Math.min(60,frames)
  if(w.task.running)w.task.elapsed+=frames-steps
  for(let i=0;i<steps;i++)tick(w)
 }
 private save(){
  const {power,revision,rev,open,door}=this.world
  return this.ctx.storage.put<Save>('workshop',{book:saveBook(this.world),power,revision,rev,open,door,serial:this.serial,time:this.time})
 }
 private broadcast(ws?:WebSocket,code?:string,error?:string){
  const names=Object.fromEntries([...this.members.values()].map(m=>[m.id,m.name]))
  for(const [socket,m] of this.members){
   if(socket.readyState!==1)continue
   socket.send(JSON.stringify({version:protocol,id:m.id,world:this.world,names,...(ws===socket?{code,error}:{})}))
  }
 }
 async fetch(request:Request){
  const {name:encoded,secret,code,create}=JSON.parse(request.headers.get('X-Room')!)
  const name=decodeURIComponent(encoded)
  if(!create&&!this.serial)return deny('Комната не найдена. Проверь код')
  if(create&&this.serial)return deny('Создай комнату ещё раз')
  this.advance()
  let member:Member|undefined
  for(const [socket,m] of this.members){
   if(m.secret===secret){member=m;this.members.delete(socket);socket.close(4001,'Reconnected');break}
   if(m.name.toLowerCase()===name.toLowerCase())return deny('Ник уже занят. Выбери другой')
  }
  if(this.members.size>=4)return deny('Все четыре места заняты')
  if(!member){
   const id=String(++this.serial)
   member={id,name,secret,player:join(this.world,id),at:Date.now(),budget:90,messages:45,chat:0}
  }
  const [client,ws]=Object.values(new WebSocketPair())
  this.ctx.acceptWebSocket(ws)
  this.members.set(ws,member)
  ws.serializeAttachment(member)
  const saved=this.save()
  this.broadcast(ws,code)
  await saved
  return upgrade(client)
 }
 async webSocketMessage(ws:WebSocket,data:string|ArrayBuffer){
  const m=this.members.get(ws)
  if(!m)return
  const now=Date.now(),dt=Math.max(0,now-m.at)
  m.at=now;m.messages=Math.min(45,m.messages+dt*.02)-1
  m.budget=Math.min(90,m.budget+dt*.061)
  if(typeof data!=='string'||data.length>12288||m.messages<0)return ws.close(1008,'Limit')
  let actions
  try{actions=JSON.parse(data)}catch{return ws.close(1008,'Invalid JSON')}
  if(typeof actions?.chat==='string'){
   const message=actions.chat.trim()
   if(!message||message.length>200||now-m.chat<500)return ws.send(JSON.stringify({notice:'Подожди секунду перед отправкой'}))
   m.chat=now;ws.serializeAttachment(m)
   for(const socket of this.members.keys())if(socket.readyState===1)socket.send(JSON.stringify({chat:message,name:m.name}))
   return
  }
  if(!Array.isArray(actions)||!actions.length||actions.length>64)return ws.close(1008,'Invalid commands')
  this.advance()
  const w=this.world,{rev,revision}=w,running=w.task.running
  let error=''
  for(const a of actions as Action[]){
   if(!a||typeof a.kind!=='string')return ws.close(1008,'Invalid action')
   if(a.kind==='move'){
    const i=a.input
    if(!i||typeof i.fast!=='boolean'||i.seq!==m.player.seq+1||--m.budget<0)return ws.close(1008,'Invalid movement')
   }
   try{error=apply(w,m.id,a)||error}catch{return ws.close(1008,'Invalid action')}
   if(a.kind==='move'&&m.player.seq!==a.input.seq)return ws.close(1008,'Invalid movement')
  }
  for(const [s,p] of this.members)if(s===ws||w.rev!==rev)s.serializeAttachment(p)
  const saved=w.rev!==rev||w.revision!==revision||running!==w.task.running?this.save():undefined
  this.broadcast(ws,undefined,error)
  await saved
 }
 async webSocketClose(ws:WebSocket){
  const m=this.members.get(ws)
  if(!m)return
  this.advance()
  this.members.delete(ws);delete this.world.players[m.id]
  if(!this.members.size)this.world.power=cold()
  const saved=this.save()
  this.broadcast()
  await saved
 }
 webSocketError(ws:WebSocket){return this.webSocketClose(ws)}
}
