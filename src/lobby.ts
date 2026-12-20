import type {Session} from './session'
import {protocol} from './world'
import {nickname,roomPattern,protocols} from './roomProtocol'
const get=(id:string)=>document.getElementById(id)!
const field=(id:string)=>get(id) as HTMLInputElement
const clean=(value:string)=>value.split('#room=').pop()!.replace(/[\s-]/g,'').toUpperCase()
const local=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)
const url=local?'ws://127.0.0.1:8787/room':'wss://electromontage-pro.podmoskov-sl.workers.dev/room'
const publicSite=location.origin==='https://konrik.github.io'

export class Lobby {
 private dialog=get('lobby') as HTMLDialogElement
 private create=get('createRoom') as HTMLButtonElement
 private submit=get('joinRoom') as HTMLButtonElement
 private name=field('nickname')
 private input=field('roomInput')
 private chat=field('chatText')
 private label=get('together').querySelector('span')!
 private code=''
 private last=''
 private secret=''
 private socket?:WebSocket
 private retry=0
 private timer=0
 private unread=0
 available:boolean
 get active(){return this.dialog.open}
 constructor(private s:Session,private release:()=>void,private entered:()=>void){
  this.available=(publicSite||local)&&s.personal&&!s.practice&&!s.mode.local
  if(!this.available)return
  get('together').hidden=false
  get('together').onclick=get('teamChat').onclick=()=>this.open()
  get('roomClose').onclick=get('playRoom').onclick=()=>this.dialog.close()
  this.dialog.onclose=()=>{
   if(!s.cloud){this.cancel();history.replaceState(null,'',location.pathname)}
  }
  try{
   this.name.value=localStorage.getItem('em11.nickname')||''
   this.last=localStorage.getItem('em11.last')||''
  }catch{}
  get('lastRoom').hidden=!roomPattern.test(this.last)
  get('lastRoom').onclick=()=>{this.input.value=this.last;this.submit.focus()}
  this.create.onclick=()=>this.start('')
  get('roomForm').onsubmit=e=>{
   e.preventDefault()
   const code=clean(this.input.value)
   if(!roomPattern.test(code))return this.status('Введи 12 знаков кода или вставь ссылку от друга')
   this.start(code)
  }
  get('chatForm').onsubmit=e=>{
   e.preventDefault()
   if(!s.online||this.socket?.readyState!==1||!this.chat.value.trim())return
   this.socket.send(JSON.stringify({chat:this.chat.value.trim()}));this.chat.value='';this.chat.focus()
  }
  get('exitRoom').onclick=()=>{
   this.cancel()
   history.replaceState(null,'',location.pathname)
   location.reload()
  }
  get('invite').onclick=async()=>{
   try{await navigator.clipboard.writeText(location.href);this.status('Ссылка скопирована. Отправь её другу')}
   catch{this.status('Скопируй адрес из строки браузера или отправь код комнаты')}
  }
  if(location.hash.startsWith('#room=')){
   this.input.value=clean(location.hash)
   this.open()
  }
  window.addEventListener('online',()=>{
   if(s.cloud&&!s.online){this.cancel();this.connect()}
  })
  window.addEventListener('pagehide',()=>this.cancel())
  window.addEventListener('pageshow',e=>{if(e.persisted&&s.cloud)this.connect()})
 }
 open(){
  if(!this.available||this.active)return
  this.dialog.showModal();this.release()
  this.unread=0;this.badge()
  if(this.s.cloud){
   this.chat.focus();get('chat').scrollTop=get('chat').scrollHeight
  }else if(!this.name.value)this.name.focus()
  else if(this.input.value)this.submit.focus()
  else this.create.focus()
 }
 private badge(){
  const extra=this.unread?' · '+this.unread:''
  this.label.textContent=!this.s.cloud?'Играть вместе':this.s.online?'Комната'+extra:'Восстанавливаем связь…'
  get('teamChat').textContent='Чат'+extra
 }
 private status(text:string){get('network').textContent=text}
 private busy(wait:boolean){
  this.name.disabled=this.input.disabled=this.create.disabled=this.submit.disabled=wait
  get('lastRoom').hidden=wait||!roomPattern.test(this.last)
 }
 private cancel(){
  clearTimeout(this.timer)
  const ws=this.socket
  this.socket=undefined;ws?.close()
  this.busy(false)
 }
 private start(code:string){
  this.name.value=this.name.value.trim()
  if(!nickname.test(this.name.value)){
   this.name.focus()
   return this.status('Ник от 1 до 18 знаков. Используй буквы, цифры, пробел, дефис или подчёркивание')
  }
  this.cancel();this.code=code;this.secret=crypto.randomUUID()
  this.busy(true);this.connect()
 }
 private connect(){
  const s=this.s
  this.status(s.cloud?'Восстанавливаем связь…':'Подключаемся…')
  const ws=this.socket=new WebSocket(url,protocols(this.code,this.name.value,this.secret))
  let reason='',last=Date.now(),first=true
  const heartbeat=window.setInterval(()=>{
   if(Date.now()-last>35000){ws.close();return}
   if(ws.readyState===1)ws.send('ping')
  },15000)
  this.timer=window.setTimeout(()=>ws.close(),15000)
  ws.onmessage=e=>{
   if(ws!==this.socket)return
   last=Date.now()
   if(e.data==='pong')return
   const data=JSON.parse(e.data)
   if(data.fatal){reason=data.fatal;ws.close();return}
   if(data.notice)return this.status(data.notice)
   if(data.chat){
    const row=document.createElement('div'),b=document.createElement('b'),log=get('chat')
    b.textContent=data.name+'  ';row.append(b,document.createTextNode(data.chat))
    log.append(row);if(log.childElementCount>80)log.firstElementChild!.remove()
    log.scrollTop=log.scrollHeight
    if(!this.active){this.unread++;this.badge();s.feedback(data.name+' · '+data.chat.slice(0,55))}
    return
   }
   if(data.version!==protocol||!data.world?.players[data.id]){reason='Обнови страницу игры';ws.close();return}
   const teamChanged=JSON.stringify(data.names)!==JSON.stringify(s.names)
   if(first){
    clearTimeout(this.timer)
    this.retry=0;this.code=data.code;s.enterCloud()
    history.replaceState(null,'',location.pathname+'#room='+this.code)
    try{
     localStorage.setItem('em11.nickname',this.name.value)
     localStorage.setItem('em11.last',this.code)
    }catch{}
    get('roomForm').hidden=get('quick').hidden=get('testQuick').hidden=true
    get('roomInfo').hidden=get('roomActions').hidden=get('teamChat').hidden=false
    get('roomTitle').textContent='Общая мастерская'
    get('contextHelp').textContent='C — команда и чат. J — наряды и проект. Первый игрок выбирает наряд для всех.'
    get('reset').textContent='Перезайти в комнату'
    get('roomCode').textContent=this.code.match(/.{4}/g)!.join('-')
    this.chat.disabled=false
    this.status('На связи · Прогресс сохраняется автоматически')
   }
   s.receive(ws,data)
   if(teamChanged||first){
    const team=get('team');team.replaceChildren()
    for(const [id,name] of Object.entries(s.names)){
     const tag=document.createElement('span')
     tag.textContent=(team.childElementCount?'':'★ ')+name+(s.id===id?' (ты)':'')
     tag.title=team.childElementCount?'Участник':'Выбирает наряд'
     team.append(tag)
    }
   }
   if(first){first=false;this.entered();this.badge();if(this.active)this.chat.focus()}
  }
  ws.onclose=()=>{
   clearInterval(heartbeat)
   if(ws!==this.socket)return
   clearTimeout(this.timer)
   if(!s.cloud){this.busy(false);this.status(reason||'Нет связи с сервером. Проверь интернет и попробуй ещё раз');return}
   s.enterCloud();this.chat.disabled=true;this.badge()
   if(reason){this.status(reason+' · Выйди и войди снова');this.open();return}
   this.status('Связь прервалась. Подключаемся снова…')
   this.timer=window.setTimeout(()=>this.connect(),Math.min(15000,1000*2**this.retry++))
  }
 }
}
