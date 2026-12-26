import * as T from 'three'
import {worker} from './worker'
import {Journal} from './journal'
import {orders,countChecks} from './orders'
import {optics} from './optics'
import {workshop} from './scene'
import {breakCabinet} from './breakCabinet'
import {loadPaths,litMask} from './flow'
import {Session} from './session'
import {Lobby} from './lobby'
import {clamp,step,reachable,bench,canBuild,stock} from './world'
import {amount,catalog,kinds,score,total,physical,Kind} from './kit'
import {Installed,Workbench,studio,centered,mountAtScale,Indicators,focusedPanel} from './models'
import {Station} from './station'
import {Bay,Destination,route,approach,isBay,bays,isTable,tableOf,Table} from './guide'
import {posts,Post,atTable,printClip,tables,corner,atCorner} from './hall'
import {panelProject} from './project'
import {openSheets,sheetActive} from './sheets'
import {BayDesk} from './bayDesk'
import {RelayDesk} from './relayDesk'
import {Leads} from './leads'
import {solve} from './electric'
import {Tool,connected,jobs} from './wiring'
const el=(s:string)=>document.getElementById(s)!
const canvas=el('view') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const camera=new T.PerspectiveCamera(63,1,.028,54),scene=new T.Scene()
let needsDraw=true,fastMode=false,photo=false
function resize(){
 needsDraw=true
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(fastMode?1:1.6,devicePixelRatio,Math.sqrt((fastMode?1300000:3200000)/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
}
resize();window.addEventListener('resize',resize)
const session=new Session(),{door,tower,shift,illuminate,useHall,lid,screen}=workshop(scene,session.cabinet,session.extended),drawRoom=optics(renderer,scene,camera)
const locker=breakCabinet(lid,screen)
const quality=el('quality') as HTMLSelectElement,night=el('night') as HTMLInputElement
function settings(){
 fastMode=quality.value==='fast'
 shift(night.checked);renderer.shadowMap.needsUpdate=true
 resize()
 if(!session.lighting)try{localStorage.setItem('shop10.graphics',JSON.stringify([fastMode,night.checked]))}catch{}
}
try{
 const [simple,dark]=JSON.parse(localStorage.getItem('shop10.graphics')||'[]')
 quality.value=simple?'fast':'high';night.checked=!!dark
}catch{}
if(session.lighting)night.checked=true
night.onchange=quality.onchange=settings;settings()
if(session.personal)el('taskName').textContent='ЛИЧНАЯ · '+session.cabinet
const cables=new Leads(scene)
const fitted=new Installed(scene),rack=new Workbench(scene)
const localTray=session.extended?new Workbench(scene):undefined
if(localTray){
 const tray=localTray.group
 tray.scale.setScalar(.78)
 tray.position.set(posts.main.desk+3.16*.78,.949-.938*.78,posts.main.benchZ+.106+3.058*.78)
}
const trayRay=new T.Ray(),trayInverse=new T.Matrix4()
const plate=focusedPanel(session.cabinet),indicators=new Indicators(scene)
scene.add(plate)
for(const group of [cables.group,plate,fitted.group,indicators.group])mountAtScale(group)
const hand=studio(),handCam=new T.OrthographicCamera(-1,1,1,-1,.1,10)
handCam.position.z=3
const items=kinds.map(k=>{
 const item=centered(k,k==='rail'?.56:k==='screw'?.064:k==='block'?.124:.195)
 item.rotation.set(.34,-.42,k==='rail'?.56:-.14)
 hand.add(item);return item
})
let stamp='',goal:Destination='bench'
let trip:{to:Destination,path:{x:number,z:number}[],time:number}|undefined
session.feedback=notify
let yaw=session.extended?-.31:0,pitch=-.106,paused=false,drag=false,pressed=false,sensitivity=.00225
if(session.extended&&location.hash==='#404'){
 yaw=0;pitch=-.14
 Object.assign(session.me,{x:corner.x,z:corner.z+1.25,yaw,pitch})
}
let stuck=0
let time=performance.now(),acc=0,phase=0,bob=0,nextStep=0
let audio:AudioContext|undefined,sound=false
function fx(freq:number,volume:number,duration:number){
 if(!audio||!sound||paused)return
 const o=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
 o.type='triangle';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.34,now+duration)
 gain.gain.value=volume;gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
 o.connect(gain);gain.connect(audio.destination);o.start();o.stop(now+duration)
}
el('toolSound').append(el('sound').firstElementChild!.cloneNode(true))
const toolWaves=el('toolSound').querySelector('#waves')!
toolWaves.removeAttribute('id')
el('toolSound').onclick=el('sound').onclick=()=>{
 audio??=new AudioContext();audio.resume();sound=!sound
 locker.mute(!sound)
 el('waves').setAttribute('d',sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m0-5-5 5')
 toolWaves.setAttribute('d',el('waves').getAttribute('d')!)
 el('toolSound').setAttribute('aria-pressed',String(sound))
 el('toolSound').title=el('sound').title=sound?'Выключить звук':'Включить звук';fx(580,.08,.2)
}
let notice=0
function notify(msg:string){
 el('notice').textContent=msg;clearTimeout(notice)
 notice=window.setTimeout(()=>el('notice').textContent='',2400)
}
const station=new Station(session,()=>{
 clear();el('hud').hidden=false;needsDraw=true
},travel,notify,()=>fx(620,.16,.13),toolSound,mode=>{
 if(mode==='tone'&&sound&&audio){
  const o=audio.createOscillator(),g=audio.createGain()
  o.frequency.value=1530;g.gain.value=.048;o.connect(g);g.connect(audio.destination)
  o.start();o.stop(audio.currentTime+.17)
 }else if(mode==='trip'){
  fx(188,.32,.23);setTimeout(()=>fx(475,.19,.17),55)
 }else fx(860,.135,.084)
})
function toolSound(tool:Tool){
 if(!audio||!sound)return
 if(tool==='power'){
  const motor=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
  motor.type='sawtooth';motor.frequency.value=95;motor.frequency.exponentialRampToValueAtTime(360,now+.095)
  motor.frequency.exponentialRampToValueAtTime(145,now+.35)
  gain.gain.value=.021;gain.gain.exponentialRampToValueAtTime(.0001,now+.39)
  motor.connect(gain);gain.connect(audio.destination);motor.start();motor.stop(now+.4)
 }else{
  const freq=tool==='cut'?1320:tool==='strip'?800:tool==='press'?392:505
  fx(freq,.16,.084);setTimeout(()=>fx(freq*.63,.10,.079),tool==='press'?90:38)
 }
}
if(session.practice){
 el('taskName').textContent='ПРАКТИКА · '+session.cabinet
 pitch=-.18
}
const journal=new Journal(session,()=>{
 clear();trip=undefined
 if(locked())document.exitPointerLock()
},()=>{clear();needsDraw=true})
const fromRoom=location.hash==='#wires-room'
el('quick').hidden=session.vpn
el('quick').classList.toggle('soloButton',session.practice)
el('testQuick').hidden=session.practice||session.vpn
if(session.vpn)el('contextHelp').textContent='Radmin VPN • Первый игрок выбирает наряд для всей комнаты. J — наряды и проект. Для работы инструментом удерживай левую кнопку.'
el('testQuick').onclick=()=>{location.hash=session.personal?'test':'test-room'}
if(!session.vpn&&!session.practice){
 el('inspectOpen').insertAdjacentHTML('afterend','<button id="soptQuick"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M5 12h5m-2.5-2.5v5M14 12h5"/></svg>СОПТ · Два ввода и АБ</button>')
 el('soptQuick').onclick=()=>{location.hash=session.personal?'sopt':'sopt-room'}
 el('soptQuick').insertAdjacentHTML('afterend','<button id="motorQuick"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M1 12h2m18 0h2M8 16V8l4 5 4-5v8"/></svg>ШУД-01 · Двигатель</button>')
 el('motorQuick').onclick=()=>{location.hash=session.personal?'motor':'motor-room'}
}
el('quickLabel').textContent=session.lab?'К практике проводки':session.practice?(fromRoom?'В общую мастерскую':'В личную мастерскую'):'Проводка'
el('quick').title='При переходе свободные детали вернутся на верстак'
el('quick').onclick=()=>{
 if(session.lab)location.hash=location.hash.endsWith('-room')?'wires-room':'wires'
 else if(session.practice)location.hash=location.protocol==='file:'||fromRoom?'':'solo'
 else location.hash=session.personal?'wires':'wires-room'
}
function stopWalk(){
 clear();trip=undefined;photo=false
 el('notice').textContent=''
 if(station.active)station.close()
 if(locked())document.exitPointerLock()
}
function redraw(){stamp='';renderer.shadowMap.needsUpdate=needsDraw=true}
const relay=session.extended?new RelayDesk(scene,hand,{
 me:()=>session.me,travel,notify,stop:stopWalk,redraw,
 back:()=>travel('cabinet'),
 stow:()=>session.send({kind:'hold',item:null})
}):undefined
const baysDesk=session.extended?new BayDesk(scene,hand,useHall,{
 me:()=>session.me,go:travel,notify,
 stow:()=>session.send({kind:'hold',item:null}),
 stop(){relay?.clear();stopWalk()},redraw
}):undefined
function openStation(mode:'bag'|'bench'|'build',item?:Kind){
 if(mode==='build'){baysDesk?.clearGoal();relay?.clear()}
 clear();trip=undefined;photo=false;el('hud').hidden=true
 el('notice').textContent=''
 station.open(mode,item)
 if(locked())document.exitPointerLock()
}
function travel(to:Destination){
 if(session.connecting)return
 if(trip){trip=undefined;return}
 if(typeof to==='object'){
  if(relay?.at(to))return relay.use(to)
 }else if(relay?.destination)relay.clear()
 if(to==='bench'&&baysDesk?.destination==='bench'){
  const id=baysDesk.selected
  if(atTable(session.me,id))return baysDesk.show(id)
 }
 if(isBay(to)&&baysDesk?.near()===to)return baysDesk.use(to)
 if(to==='cabinet')baysDesk?.clearGoal()
 const path=route(session.me,to,session.world.door,session.extended)
 if(!path.length)return notify('Проход закрыт. Отойди от двери')
 clear();trip={path,to,time:performance.now()}
}
el('travel').onclick=el('beacon').onclick=()=>travel(goal)
el('bag').onclick=()=>openStation('bag')
function inspect(){
 openStation(bench(session.me,session.extended)?'bench':'bag',session.me.hand??'main')
}
el('inspectOpen').onclick=inspect
el('use').onclick=()=>act()
el('held').onclick=()=>{
 if(!session.me.hand&&relay?.held)relay.show(relay.held)
 else if(!session.me.hand&&baysDesk?.hand)baysDesk.show(baysDesk.hand)
 else session.send({kind:'hold',item:null})
}
el('shut').onclick=()=>session.toggle()
const down=new Set<string>(),taps=new Set<string>()
let cursor:{x:number;y:number}|undefined,pressedBin:Kind|Bay|'sheet'|undefined
let pointerTravel=0
function clear(){down.clear();taps.clear();clearPointer();cursor=undefined}
function menu(show:boolean){
 clear();trip=undefined;photo=false;paused=show;el('pause').hidden=!show;el('hud').hidden=show
 if(show&&document.pointerLockElement)document.exitPointerLock()
 el('mode').textContent=session.online?'Общая мастерская • Игрок '+session.id:session.lighting?'ЩО-01 · Освещение':session.practice?'Практика проводки':session.personal?'Личная мастерская':'Нет связи • Без сохранения'
}
window.addEventListener('hashchange',()=>location.reload())
el('switchMode').hidden=!session.mode.local
el('switchMode').textContent=session.personal?'Перейти в общую мастерскую':'Перейти в личную мастерскую'
el('switchMode').onclick=()=>{location.hash=session.personal?'':'solo'}
el('reset').textContent='Вернуться на старт · сдать детали'
el('menu').onclick=()=>menu(true)
el('close').onclick=el('resume').onclick=()=>menu(false)
el('reset').onclick=()=>location.reload()
const speed=el('speed') as HTMLInputElement,help=el('help') as HTMLInputElement
speed.oninput=()=>sensitivity=+speed.value*.000025
help.onchange=()=>el('keys').hidden=!help.checked
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notify('Полный экран недоступен. Попробуй F11.')}
}
el('fs').onclick=fullscreen
const locked=()=>document.pointerLockElement===canvas
const lobby=new Lobby(session,()=>{
 clear();trip=undefined
 if(locked())document.exitPointerLock()
},()=>{
 if(station.active)station.close()
 yaw=session.me.yaw;pitch=session.me.pitch;needsDraw=true
 stamp='';lastOrder=-1
})
function fallback(){el('mouse').textContent='Зажми ЛКМ для обзора'}
const pointerRay=new T.Raycaster(),aim=new T.Vector2()
const sheets=tables.map(k=>new T.Box3().setFromCenterAndSize(
 new T.Vector3(posts[k].desk+printClip.x,printClip.y,posts[k].benchZ+printClip.z),
 new T.Vector3(printClip.width,printClip.height,.012)))
const relayPaper=new T.Box3(),paperSize=new T.Vector3(.392,.487,.012)
function atTray(point?:{x:number;y:number}){
 if(photo||trip||!locked()&&!point)return
 const spot=nearby()
 if(!spot||!isTable(spot)&&spot!=='bench'&&!(typeof spot==='object'&&spot.desk))return
 aim.set(0,0)
 if(!locked()&&point)aim.set(point.x/innerWidth*2-1,1-point.y/innerHeight*2)
 camera.updateMatrixWorld()
 pointerRay.setFromCamera(aim,camera)
 if(typeof spot==='object'){
  const p=spot.post
  relayPaper.setFromCenterAndSize(new T.Vector3(p.desk+p.side*.397,1.436,p.z-p.side*.26),paperSize)
  return pointerRay.ray.intersectsBox(relayPaper)?'sheet' as const:undefined
 }
 if(isTable(spot)){
  const key=tableOf[spot],ray=pointerRay.ray
  if(ray.intersectsBox(sheets[tables.indexOf(key)]))return 'sheet' as const
  if(key!=='main'){
   if(!baysDesk?.stocked(key))return
   const post=posts[key],t=(.98-ray.origin.y)/ray.direction.y
   if(t>0&&Math.abs(ray.origin.x+t*ray.direction.x-post.desk)<.66&&Math.abs(ray.origin.z+t*ray.direction.z-post.benchZ-.09)<.26)return key
   return
  }
 }
 if(localTray&&session.extended&&atTable(session.me,'main')){
  localTray.group.updateMatrixWorld()
  return localTray.pick(trayRay.copy(pointerRay.ray).applyMatrix4(trayInverse.copy(localTray.group.matrixWorld).invert()))
 }
 return rack.pick(pointerRay.ray)??baysDesk?.pick(pointerRay.ray)
}
canvas.onpointermove=e=>{cursor={x:e.clientX,y:e.clientY}}
canvas.onpointerleave=()=>{cursor=undefined}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(paused||station.active||lobby.active||journal.active)return
 const k=atTray(e)
 if(e.button===2){
  if(k==='sheet')drawings()
  else if(isBay(k))baysDesk?.show(k)
  else if(k)openStation('bench',k)
  else if(session.me.hand)inspect()
  return
 }
 if(e.button!==0)return
 pressedBin=k;pointerTravel=0
 pressed=true;drag=false;canvas.setPointerCapture(e.pointerId)
}
canvas.onpointerup=async e=>{
 if(e.button!==0)return
 const click=pressed&&!drag,k=pressedBin;clearPointer()
 if(!click||paused||station.active||journal.active||lobby.active)return
 if(k){
  if(atTray(e)!==k)return
  if(k==='sheet')drawings()
  else if(isBay(k))baysDesk?.take(k)
  else session.send({kind:'take',item:k})
  return
 }
 if(!locked()){
  try{await canvas.requestPointerLock()}catch{fallback()}
 }
}
function clearPointer(){pressed=drag=false;pressedBin=undefined}
canvas.onpointercancel=clearPointer
document.addEventListener('pointerlockerror',fallback)
document.addEventListener('pointerlockchange',()=>{
 clearPointer();el('mouse').textContent=locked()?'Обзор':'Клик для обзора'
 if(!locked()&&!locker.active&&!paused&&!station.active&&!journal.active&&!lobby.active&&!baysDesk?.active&&!relay?.active&&!sheetActive())menu(true)
})
document.addEventListener('mousemove',e=>{
 if(paused||journal.active||lobby.active||station.active||trip||(!locked()&&!pressed))return
 pointerTravel+=Math.hypot(e.movementX,e.movementY)
 if(!drag&&pressedBin&&pointerTravel<5)return
 if(e.movementX||e.movementY)drag=true
 yaw-=e.movementX*sensitivity;pitch=clamp(pitch-e.movementY*sensitivity,-1.48,1.48)
})
window.addEventListener('blur',clear)
function nearby():Destination|undefined{
 const p=session.me
 if(p.x>15&&session.extended)return relay?.near()
 const bay=baysDesk?.near()
 if(session.extended){
  const aim=p.x-Math.tan(p.yaw)*(p.z-posts.main.benchZ)
  const table=(Object.keys(tableOf) as Table[]).filter(t=>atTable(p,tableOf[t]))
   .sort((a,b)=>Math.abs(aim-posts[tableOf[a]].desk)-Math.abs(aim-posts[tableOf[b]].desk))[0]
  const target=bay?bays[bay].x:reachable(p)?0:Infinity
  if(table&&Math.abs(aim-posts[tableOf[table]].desk)<Math.abs(aim-target))return table
 }
 if(bay)return bay
 if(bench(p)&&(!reachable(p)||p.x< -1.5))return 'bench'
 if(reachable(p))return 'cabinet'
}
function act(){
 trip=undefined
 if(atCorner(session.me)){
  stopWalk()
  locker.open()
  return
 }
 const at=nearby()
 if(typeof at==='object')return relay?.use(at)
 if(isBay(at))return baysDesk!.use(at)
 if(at==='motorTable'||at==='soptTable')return baysDesk!.show(at==='motorTable'?'motor':'sopt')
 if(at==='bench'||at==='mainTable')openStation('bench')
 else if(canBuild(session.world,session.me))openStation('build')
 else if(reachable(session.me)){session.toggle();fx(395,.14,.18)}
 else notify('Подойди к верстаку или шкафу · G — к цели')
}
function drawings(){
 if(paused||lobby.active||journal.active||baysDesk?.active||relay?.active||session.connecting)return
 clear();trip=undefined
 const projects=[panelProject(session.world,session.lighting)]
 const at=nearby()
 if(typeof at==='object'&&!station.active)return relay?.drawings(at.post)
 let key:Post='main'
 if(session.extended&&baysDesk&&!station.active){
  projects.push(baysDesk.project('motor'),baysDesk.project('sopt'))
  if(isBay(at))key=at
  else if(at&&isTable(at))key=tableOf[at]
  else if(!at&&baysDesk.destination)key=baysDesk.selected
 }
 openSheets(projects,key,{directory:projects.length>1?()=>relay?.show():undefined,go:projects.length===1?undefined:(id,desk)=>{
  if(!session.extended||id==='relay')return
  baysDesk?.clearGoal()
  travel(desk?(id+'Table') as Table:id==='main'?'cabinet':id)
 }})
 if(locked())document.exitPointerLock()
}
el('sheetStation').onclick=el('sheetQuick').onclick=drawings
window.addEventListener('keydown',e=>{
 if(locker.active){
  if(e.code==='KeyE'&&!e.repeat)locker.close()
  return
 }
 if(lobby.active||baysDesk?.active||relay?.active||sheetActive())return
 if(e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 if(e.code==='Tab')e.preventDefault()
 if(journal.active){
  if(e.code==='Escape'||e.code==='KeyJ'){e.preventDefault();if(!e.repeat)journal.close()}
  return
 }
 if(e.code==='KeyB'&&!e.repeat)return drawings()
 if(e.code==='KeyC'&&lobby.available&&!paused&&(!station.active||session.cloud)){
  e.preventDefault();if(!e.repeat)lobby.open();return
 }
 if(e.code==='KeyJ'&&!paused){if(!e.repeat)journal.open(station.active?1:0);return}
 if(station.active){if(!e.repeat)station.key(e.code);return}
 if(e.code==='Escape'&&!e.repeat){if(!locked())menu(!paused);return}
 if(paused)return
 if(e.code==='KeyL'&&!e.repeat&&session.extended)return relay?.show()
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 down.add(e.code);if(e.repeat)return
 taps.add(e.code)
 if(e.code==='Tab')openStation('bag')
 if(e.code==='KeyI')inspect()
 if(e.code==='KeyR'&&reachable(session.me))session.toggle()
 if(e.code==='KeyG')travel(goal)
 if(e.code==='Digit0')session.send({kind:'hold',item:null})
 if(/^Digit[1-5]$/.test(e.code)){
  const k=kinds[Number(e.code.slice(-1))-1]
  session.send({kind:'hold',item:session.me.hand===k?null:k})
 }
 if(e.code==='KeyE')act()
 if(e.code==='F2'){e.preventDefault();photo=!photo;el('hud').hidden=photo;needsDraw=true}
 if((session.vpn||session.cloud)&&(e.code==='KeyP'||e.code==='KeyT'))return
 if(e.code==='KeyP')el('quick').click()
 if(e.code==='KeyT'&&!session.lab)el('testQuick').click()
 if(e.code==='KeyF')fullscreen()
 if(e.code==='KeyH'){help.checked=!help.checked;el('keys').hidden=!help.checked}
})
window.addEventListener('keyup',e=>down.delete(e.code))
const others=new Map<string,T.Group>()
function players(dt:number){
 const all=session.world.players,n=Object.keys(all).length
 for(const [id,g] of others)if(!all[id]){
  needsDraw=true
  g.userData.tag?.remove()
  scene.remove(g);others.delete(id);g.userData.free();if(g.userData.item)g.remove(g.userData.item);g.traverse(c=>{if(c instanceof T.Mesh)c.geometry.dispose()})
 }
 for(const [id,p] of Object.entries(all)){
  if(id===session.id)continue
  if(!others.has(id)){const g=worker(+id);scene.add(g);g.position.set(p.x,0,p.z);others.set(id,g)}
  const g=others.get(id)!,ox=g.position.x,oz=g.position.z;g.position.lerp(new T.Vector3(p.x,0,p.z),1-Math.exp(-18*dt));g.rotation.y=p.yaw
  g.userData.pose(dt,Math.hypot(g.position.x-ox,g.position.z-oz)/Math.max(dt,.001),p.pitch,!!p.hand)
  g.visible=Math.hypot(session.me.x-g.position.x,session.me.z-g.position.z)>.52
  if(session.cloud){
   const tag:HTMLElement=g.userData.tag??=el('hud').appendChild(document.createElement('span'))
   tag.className='nickname';tag.textContent=session.names[id]
   camera.updateMatrixWorld()
   const pos=g.position.clone().setY(1.98).project(camera)
   tag.hidden=!g.visible||pos.z>=1||Math.abs(pos.x)>.95||Math.abs(pos.y)>.94
   tag.style.left=50*(1+pos.x)+'%';tag.style.top=50*(1-pos.y)+'%'
  }
  if(g.userData.kind!==p.hand){
   if(g.userData.item)g.remove(g.userData.item)
   g.userData.kind=p.hand
   if(p.hand){
    const m=centered(p.hand,p.hand==='rail'?.267:p.hand==='screw'?.021:p.hand==='block'?.053:.085)
    m.position.set(.267,.938,-.387);m.rotation.set(.38,.6,.35);g.add(m);g.userData.item=m
   }
  }
 }
 el('peers').hidden=n<2
 if(n>1&&el('peers').textContent!=='В мастерской: '+n)el('peers').textContent='В мастерской: '+n
}
let lastOrder=-1,lastReads=0,lastResult=0
let handTime=0,lastHand:Kind|null=null
const key=(name:string)=>+(down.has(name)||taps.has(name))
function sync(dt:number){
 if(session.cloud){
  baysDesk?.disable()
  relay?.disable()
  if(localTray)localTray.group.visible=false
 }
 const w=session.world,p=session.me,available=stock(w)
 const t=w.task
 if(t.id!==lastOrder){
  if(lastOrder!==-1){
   notify('Наряд № 0'+(t.id+1)+' · '+orders[t.id][0])
   station.changeOrder()
  }
  lastOrder=t.id;lastReads=t.reads;lastResult=t.result
 }
 if(t.reads!==lastReads){
  if(!journal.active)notify(t.reads?'Замеров в протоколе · '+countChecks(t)+' / 5':'Монтаж изменён · повтори замеры')
  lastReads=t.reads
 }
 if(t.result!==lastResult&&t.result){fx(670,.11,.31);setTimeout(()=>fx(1005,.08,.31),150)}
 lastResult=t.result
 journal.step()
 const next=JSON.stringify([w.rev,t.id,t.reads,t.result,p.bag,p.hand,available,w.parts,w.wires,w.power,session.switches])
 if(next!==stamp){
  const lamps=solve(w).lamps
  if(session.extended)localTray?.set(available)
  if(session.lighting)illuminate(litMask(loadPaths(w,session.switches)))
  tower(w.power.trip!==-1?2:!w.power.feed?-1:lamps.every((v,i)=>v===i+1)?0:1)
  fitted.set(w.parts,false);fitted.switches(w.power);indicators.set(w.parts.length>0,lamps);rack.set(available);renderer.shadowMap.needsUpdate=needsDraw=true
  el('bookTitle').textContent=session.lighting?'Освещение и чертёж':t.result?'Сдано · '+t.result+' / 100':t.id?'0'+(t.id+1)+' · '+orders[t.id][0]:'Наряды и чертёж'
  const n=amount(p.bag),correct=score(w.parts)
  el('bagCount').textContent=String(n+(baysDesk?.count??0)+Number(!!relay?.held))
  const mounted=correct===total
  cables.sync(w.wires,mounted)
  const commissioning=mounted&&connected(w)===jobs.length
  const progress=commissioning?countChecks(t):mounted?connected(w):correct,limit=commissioning?5:mounted?jobs.length:total
  el('taskName').textContent=(w.power.feed?'ПОД НАПРЯЖЕНИЕМ':session.lab?'ИСПЫТАНИЯ':session.practice?'ПРАКТИКА':t.result?'СДАНО':commissioning?'ЗАМЕРЫ':mounted?'ПРОВОДКА':'СБОРКА')+' · '+session.cabinet
  el('taskCount').textContent=w.power.feed?'⚡':progress+' / '+limit
  el('taskBar').style.width=progress*100/limit+'%'
  el('held').hidden=!p.hand&&!baysDesk?.hand&&!relay?.held
  if(baysDesk?.hand)el('held').textContent='Ящик '+bays[baysDesk.hand].name+' · Комплект'
  if(relay?.held)el('held').textContent='Ящик '+relay.name(relay.held)+' · Комплект'
  if(p.hand)el('held').textContent=catalog[p.hand].name+' · ПКМ — осмотр · 0 — убрать'
  if(p.hand!==lastHand){
   lastHand=p.hand;handTime=0
   if(p.hand&&!station.active)fx(385,.08,.11)
  }
  goal=n||!amount(available)||w.parts.length>correct?'cabinet':'bench'
  if(relay?.destination||baysDesk?.destination){
   goal=relay?.destination??baysDesk!.destination!
   const {value,total}=relay?.destination?relay.progress:baysDesk!.progress
   el('taskName').textContent=typeof goal==='object'?relay!.name(goal.post):'СБОРКА · '+bays[baysDesk!.selected].name
   el('taskCount').textContent=value+' / '+total
   el('taskBar').style.width=value*100/total+'%'
  }
  items.forEach((g,i)=>g.visible=p.hand===kinds[i])
  stamp=next
 }
 station.frame(dt,next)
 if(station.active)return
 const at=nearby(),can=canBuild(w,p),blocked=stuck>.32
 const byTray=at==='bench'||!!at&&isTable(at)||typeof at==='object'&&at.desk
 const bin=byTray&&!paused&&!journal.active&&!lobby.active?atTray(cursor):undefined
 const item=isBay(bin)||bin==='sheet'?undefined:bin
 if(rack.focus(at==='bench'?item:undefined))needsDraw=true
 if(localTray?.focus(at==='mainTable'?item:undefined))needsDraw=true
 const pointer=bin?'pointer':'crosshair'
 if(canvas.style.cursor!==pointer)canvas.style.cursor=pointer
 el('target').classList.toggle('byBench',byTray)
 const hint=bin==='sheet'?'ЛКМ — открыть схемы':isBay(bin)?bays[bin].name+' · ЛКМ — взять ящик · ПКМ — состав':bin?catalog[bin].name+' · '+(available[bin]?'ЛКМ — взять ('+available[bin]+')':'нет на столе')+' · ПКМ — осмотр':at==='bench'?'Наведи на секцию · ЛКМ — взять · ПКМ — осмотр':'Наведи на детали или лист · B — схемы'
 const trayHint=typeof at==='object'&&!bin?'E — выбрать ящик · B — схемы':hint
 if(byTray&&el('trayHint').textContent!==trayHint)el('trayHint').textContent=trayHint
 const secret=atCorner(p)
 el('target').classList.toggle('byCorner',secret)
 el('target').hidden=(!at&&!secret)||!!trip
 el('shut').hidden=at!=='cabinet'||!can
 const action=secret?'Открыть ШП-404'+(locker.muted?'':' · со звуком'):typeof at==='object'?(at.desk?'Верстак · Группа '+at.post.section.code:relay!.name(at.post)):
  at&&isTable(at)?'Верстак · '+posts[tableOf[at]].name:isBay(at)?baysDesk!.action(at):at==='bench'?'Открыть верстак':can?(w.power.feed||session.lab||w.power.trip>=0||t.id===1?'Испытания':score(w.parts)===total?'Проводка':w.parts.length?'Осмотреть монтаж':'Начать монтаж'):blocked?'Дверь занята · изменить ход':(w.open?'Закрыть ':'Открыть ')+session.cabinet
 if(el('action').textContent!==action)el('action').textContent=action
 const here=typeof goal==='object'?relay?.at(goal):goal===at
 const name=trip?'Остановиться':typeof goal==='object'?(goal.desk?'Комплект · '+goal.post.section.code:(here?'Монтаж · ':'К шкафу ')+relay!.name(goal.post)):
  isBay(goal)?(goal===at?'Монтировать ':'Подойти к ')+bays[goal].name:goal==='bench'?(baysDesk?.destination==='bench'?'Забрать комплект':'Забрать детали'):score(w.parts)===total?(connected(w)===jobs.length?'Осмотреть сборку':'К проводке'):can?'Перейти к монтажу':'Подойти к '+session.cabinet
 if(el('goal').textContent!==name)el('goal').textContent=name
 const marker=el('beacon')
 const pos=typeof goal==='object'?new T.Vector3(goal.desk?goal.post.desk:goal.post.x,1.4,goal.post.z):
  isBay(goal)?new T.Vector3(bays[goal].x,bays[goal].height,bays[goal].z+.35):goal==='bench'?new T.Vector3(-3.16,1.34,-3.04):new T.Vector3(.26,1.42,-2.31)
 camera.updateMatrixWorld();pos.project(camera)
 marker.hidden=!!trip||!!here||pos.z>=1||Math.abs(pos.x)>.95||Math.abs(pos.y)>.9||!help.checked
 if(!marker.hidden){marker.style.left=50*(1+pos.x)+'%';marker.style.top=50*(1-pos.y)+'%'}
}
function render(){
 drawRoom(fastMode,night.checked)
 if((session.me.hand||baysDesk?.hand||relay?.held)&&!photo&&!locker.active){
  const aspect=camera.aspect
  handCam.left=-aspect;handCam.right=aspect;handCam.updateProjectionMatrix()
  const lift=(1-handTime)**3
  for(const g of items)g.position.set(aspect*.77-lift*.24,-.47+Math.sin(phase)*.018*bob-.62*lift,0)
  baysDesk?.renderHand(aspect,Math.sin(phase)*.018*bob,!session.me.hand&&!relay?.held)
  relay?.renderHand(aspect,Math.sin(phase)*.018*bob,!session.me.hand)
  renderer.autoClear=false;renderer.clearDepth();renderer.render(hand,handCam);renderer.autoClear=true
 }
}
function frame(now:number){
 if(baysDesk?.active||relay?.active){time=now;requestAnimationFrame(frame);return}
 const dt=Math.max(0,Math.min(.15,(now-time)/1000));time=now;acc+=dt
 const x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW'),fast=!!(key('ShiftLeft')||key('ShiftRight'))
 yaw+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.65
 pitch=clamp(pitch+(key('ArrowUp')-key('ArrowDown'))*dt*1.25,-1.48,1.48)
 const p=session.me,ox=p.x,oz=p.z
 if(x||z||key('ArrowUp')||key('ArrowRight')||key('ArrowDown')||key('ArrowLeft'))trip=undefined
 const advanced=acc>=step
 while(acc>=step){
  acc-=step
  let dx=x,dz=z
  if(trip){
   const guide=approach(p,trip.path[0],trip.to,baysDesk?.destination==='bench')
   yaw=guide.yaw;pitch=guide.pitch;dx=guide.x;dz=guide.z
   if(guide.dist<.03&&(trip.path.length>1||guide.aligned))trip.path.shift()
   if(now-trip.time>35000){trip=undefined;notify('Проход занят. Попробуй подойти с другой стороны')}
   else if(!trip.path.length){
    const to=trip.to;trip=undefined
    if(typeof to==='object')relay?.arrive(to)
    if(to==='bench'&&bench(p)&&!baysDesk?.arrive())openStation('bench')
    if(isTable(to)&&atTable(p,tableOf[to])){
     const key=tableOf[to]
     if(key==='main')openStation('bench')
     else baysDesk?.arrive(key)
    }
    if(isBay(to))notify(bays[to].name+' · E — начать монтаж')
    if(to==='cabinet'&&reachable(p)){
     if(!session.world.open)session.toggle()
     else if(canBuild(session.world,p))openStation('build')
    }
   }
  }
  session.update({x:dx,z:dz,fast:fast||!!trip&&session.extended&&
   (typeof trip.to==='object'||p.x>16)&&Math.hypot(p.x-trip.path[0].x,p.z-trip.path[0].z)>1,yaw,pitch,seq:p.seq+1})
 }
 if(advanced)taps.clear()
 session.flush()
 const dist=Math.hypot(p.x-ox,p.z-oz)
 phase+=dist*4.44
 bob+=(Math.min(1,dist*50)-bob)*Math.min(1,dt*12)
 if(phase>nextStep){nextStep=phase+Math.PI;fx(112,.075,.14)}
 const height=physical.eyes+Math.sin(phase*2)*.012*bob
 if(!locker.active&&(camera.position.x!==p.x||camera.position.z!==p.z||Math.abs(camera.position.y-height)>.00001||camera.rotation.x!==pitch||camera.rotation.y!==yaw))needsDraw=true
 camera.position.set(p.x,height,p.z)
 camera.rotation.set(pitch,yaw,0,'YXZ')
 if(locker.frame(dt,camera))needsDraw=true
 const a=-session.world.door
 const changed=door.rotation.y!==a
 if(changed){door.rotation.y=a;renderer.shadowMap.needsUpdate=true}
 stuck=!changed&&Math.abs(a+(session.world.open?2.06:0))>.001?stuck+dt:0
 sync(dt)
 players(dt)
 if(session.me.hand&&handTime<1){handTime=Math.min(1,handTime+dt*4);needsDraw=true}
 if(!station.active&&(needsDraw||changed||others.size)){render();needsDraw=false}
 el('loading').hidden=true
 requestAnimationFrame(frame)
}
// Practice starts at the open cabinet without affecting the player's main save.
if(session.practice)openStation('build')
requestAnimationFrame(frame)
