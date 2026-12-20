import type {World} from './world'
import {empty} from './kit'
import {Board,measure,solve,cold,scenario} from './electric'
import {Circuit,done,restoreCircuit,trainingKit} from './wiring'

export const orders=[
 ['Сборка с нуля','Основной проект','Забери комплект на верстаке, собери щит по чертежу и сдай его по протоколу. Здесь сохраняется твой основной щит.'],
 ['Первый пуск','Испытания','Щит уже собран. Проверь цепь без питания, подай напряжение и заполни протокол мультиметром.'],
 ['Линия встала','Ремонт','На втором выходе пропало питание. Локализуй обрыв и восстанови контакт.'],
 ['После смены','Диагностика','Все индикаторы горят, но фазы не соответствуют проекту. Сверь цепи с чертежом и исправь разводку.'],
 ['Аварийный вызов','Диагностика','При пуске сработала защита. Проверь цепи стенда в режиме прозвонки и устрани причину.'],
 ['Чистый монтаж','Проводка','Аппараты уже на рейках. Изготовь шесть проводов и сдай щит с проектной маркировкой W01–W06 и сечением 1,5 мм².']
]
export const checks=[
 {a:14,b:7,name:'L2 ↔ XT2',mode:'beep',value:'0.0',unit:'Ом'},
 ...[6,7,8].map((a,i)=>({a,b:12,name:'XT'+(i+1)+' ↔ XT4 (N)',mode:'ac',value:'230.0',unit:'В'})),
 {a:6,b:7,name:'XT1 ↔ XT2',mode:'ac',value:'400.0',unit:'В'}
]
export type Ticket={id:number,reads:number,trips:number,waste:number,elapsed:number,running:boolean,result:number,team:number}
export const ticket=(id=0):Ticket=>({id,reads:0,trips:0,waste:0,elapsed:0,running:false,result:0,team:0})
export type Service={kind:'order',id:number,restart:boolean,rev:number}|{kind:'reading',a:number,b:number,mode:'ac'|'beep',rev:number}|{kind:'accept',rev:number}
type Slot=Circuit&{task:Ticket}
const files=new WeakMap<World,(Slot|null)[]>()
export const countChecks=(t:Ticket)=>checks.filter((_,i)=>t.reads&(1<<i)).length
const slot=(w:World):Slot=>({parts:w.parts,wires:w.wires,task:w.task})
function book(w:World){
 if(!files.has(w))files.set(w,orders.map(()=>null))
 const data=files.get(w)!
 data[w.task.id]=slot(w)
 return data
}
export function saveBook(w:World){
 return JSON.stringify({version:10,active:w.task.id,slots:book(w),best:w.best})
}
export function restoreBook(w:World,data:any){
 if(data?.version!==10||!Array.isArray(data.slots)){
  Object.assign(w,restoreCircuit(data))
  return
 }
 const val=(n:any,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
 const pages=orders.map((_,id)=>{
  const page=data.slots[id],s=page?.task
  if(!s||s.id!==id)return null
  const task:Ticket={id,reads:val(s.reads,31),trips:val(s.trips),waste:val(s.waste),elapsed:val(s.elapsed),running:!!s.running,result:val(s.result,100),team:val(s.team,4)}
  const c=restoreCircuit(page)
  if(!done(c))task.result=0
  return {...c,task}
 })
 files.set(w,pages)
 w.best=orders.map((_,i)=>val(data.best?.[i],100))
 Object.assign(w,pages[val(data.active,orders.length-1)]??{parts:[],wires:[],task:ticket()},{power:cold()})
}
export function change(w:World,id:string,a:Service,canUse:boolean){
 if(w.rev!==a.rev)return 'Щит изменился. Повтори действие'
 const t=w.task
 if(a.kind==='order'){
  if(id!==Object.keys(w.players)[0])return 'Наряды выбирает первый игрок комнаты'
  if(w.power.feed)return 'Сначала отключи питание щита'
  if(!Number.isInteger(a.id)||!orders[a.id]||typeof a.restart!=='boolean')return 'Неизвестный наряд'
  if(a.restart&&a.id!==t.id||a.id===t.id&&!a.restart)return 'Уже открыт'
  const pages=book(w)
  const factory=a.id===0?{parts:[],wires:[]}:a.id===5?trainingKit():scenario(a.id-1)
  const next=!a.restart&&pages[a.id]||{...factory,task:ticket(a.id)}
  Object.assign(w,next,{power:cold()})
  for(const p of Object.values(w.players)){p.bag=empty();p.hand=null}
  return ''
 }
 if(t.result)return 'Наряд уже сдан'
 if(a.kind==='reading'){
  if(!canUse)return 'Открой шкаф'
  const index=checks.findIndex(c=>c.mode===a.mode&&((a.a===c.a&&a.b===c.b)||(a.a===c.b&&a.b===c.a)))
  if(index<0)return 'Для протокола выбери пару точек из списка замеров'
  const reading=measure(w,solve(w),a.mode,a.a,a.b)
  if(reading.text!==checks[index].value)return 'Показание не соответствует проекту'
  if(t.reads&(1<<index))return 'Этот замер уже записан'
  t.reads|=1<<index
  return ''
 }
 const error=rejection(w)
 if(error)return error
 t.result=rating(t);t.team=Object.keys(w.players).length;t.running=false
 w.best[t.id]=Math.max(w.best[t.id],t.result)
 return ''
}
export function conforms(w:Board&{task:Ticket}){
 return done(w)&&(w.task.id!==5||w.wires.every(c=>c.size===1.5&&c.label==='W0'+(c.id+1)))
}
export function rejection(w:World){
 if(!conforms(w))return 'Проверь монтаж и соединения по проекту'+(w.task.id===5?', включая сечение и бирки':'')
 if(countChecks(w.task)!==checks.length)return 'Заполни протокол измерений'
 if(w.power.feed)return 'Отключи питание для сдачи'
 if(w.power.trip!==-1||!w.power.closed.every(Boolean))return 'Сбрось защиту и включи все автоматы стенда при отключённом источнике'
 return ''
}
export const rating=(t:Ticket)=>Math.max(10,100-t.trips*10-t.waste*2)
export const timer=(t:Ticket)=>[Math.floor(t.elapsed/3600),Math.floor(t.elapsed/60)%60].map(n=>String(n).padStart(2,'0')).join(':')
