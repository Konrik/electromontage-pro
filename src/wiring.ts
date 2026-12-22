import {Part,plan,has,cellX,restore,mark,score,total,physical} from './kit'
export const tools=['hand','cut','strip','press','driver','power'] as const
export type Tool=typeof tools[number]
export const names:Record<Tool,string>={
 hand:'Провод',cut:'Бокорезы',strip:'Стриппер',press:'Пресс-клещи',driver:'Отвёртка',power:'Шуруповёрт'
}
export const duration:Record<Tool,number>={hand:0,cut:360,strip:440,press:540,driver:860,power:380}
export const drivers=(t:Tool)=>t==='driver'||t==='power'
export const colors=['#ea572a','#1994eb','#e6ac21','#a865e0','#434752','#12b6a2','#f1f1e7','#9c5636']
export const colorNames=['Оранжевый','Синий','Жёлтый','Фиолетовый','Графит','Бирюзовый','Белый','Коричневый']
export const sizes=[.75,1,1.5,2.5,4]
export type XY={x:number;y:number}
export type Port=XY&{tag:string;device:string;direction:number}
export type Job={id:number;label:string;a:Port;b:Port}
export const jobs:Job[]=[]
function port(device:string,tag:string,x:number,y:number,direction:number):Port{return {device,tag,x,y,direction}}
function link(a:Port,b:Port){
 const id=jobs.length
 jobs.push({id,label:'W0'+(id+1),a,b})
}
// Each endpoint represents a contact on the fictional training model only.
for(let i=0;i<3;i++){
 const q='QF'+(2+i),xt='XT'+(i+1)
 link(port(q,q+' ↓',cellX(6+i),1.361,-1),port(xt,xt+' ↑',cellX(4+i)-.014,1.183,1))
}
for(let i=0;i<3;i++){
 const q='QF'+(2+i)
 link(port('QF1','QF1 · '+(i+1),cellX(1+i),1.361,-1),port(q,q+' ↑',cellX(6+i),1.615,1))
}
export const targets=[...jobs.map(j=>j.b),port('XT4','XT4 · N',cellX(7)-.014,1.183,1)]
export type Wire={id:number;to?:number;color:number;size:number;label:string;via:XY[];ends:[number,number]}
// The same bill of materials feeds the practice panel, the cutter and its drawings.
export const wireDraft=(id:number):Wire=>({id,via:[],color:[0,5,3,7,4,2][id],size:1.5,label:jobs[id].label,ends:[0,0]})
export type Circuit={wires:Wire[];parts:Part[]}
export type WireOp=({kind:'cut';wire:Wire}|{kind:'finish';id:number;end:0|1;reverse:boolean}|{kind:'discard';id:number})&{rev:number;tool:Tool}
export function complete(w:Wire){return w.ends.every(n=>n===3)}
export function connected(c:Circuit){return c.wires.filter(complete).length}
export const dest=(w:Wire)=>w.to??w.id
export const actual=(w:Wire):Job=>({...jobs[w.id],b:targets[dest(w)]})
export function touches(w:Wire,part:Part){
 const j=actual(w)
 return [j.a.device,j.b.device].includes(mark(part)||'')
}
export function pathOf(w:Wire){
 const {a,b}=actual(w)
 return [a,...w.via,b]
}
export const distance=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y)
export function measured(points:XY[]){
 return points.slice(1).reduce((d,p,i)=>d+Math.hypot((p.x-points[i].x)*physical.x,(p.y-points[i].y)*physical.y),0)
}
export const channelsY=[1.675,1.275,.95],channelsX=[-.395,-.062,.395]
export function suggested(id:number,to=id){
 const a=jobs[id].a,b=targets[to]
 if(to<3||to===6){
  const y=1.301-id%3*.026
  return [{x:a.x,y},{x:b.x,y}]
 }
 const y=1.308-id%3*.018,top=1.65+id%3*.024,x=-.078+id%3*.016
 return [{x:a.x,y},{x,y},{x,y:top},{x:b.x,y:top}]
}
export function jobReady(c:Circuit,id:number,to=id){
 const j=jobs[id]
 return !!j&&!!targets[to]&&[j.a.device,targets[to].device].every(name=>has(c.parts,plan.find(p=>p.label===name)!))
}
export function wireProblem(c:Circuit,w:Wire){
 if(!w||!Number.isInteger(w.id)||!jobs[w.id]||!Number.isInteger(w.color)||!colors[w.color]||!sizes.includes(w.size))return 'Проверь параметры провода'
 if(w.to!==undefined&&(!Number.isInteger(w.to)||!targets[w.to]))return 'Неизвестный контакт Б'
 if(!jobReady(c,w.id,dest(w)))return 'Сначала установи оба аппарата по чертежу'
 if(c.wires.some(q=>q.id===w.id||dest(q)===dest(w)))return 'Эти клеммы уже заняты'
 if(typeof w.label!=='string'||!/^[-A-Za-zА-Яа-яЁё0-9._]{1,8}$/.test(w.label))return 'Маркировка: 1–8 букв, цифр или знаков . _ -'
 if(c.wires.some(q=>q.label.toUpperCase()===w.label.toUpperCase()))return 'Эта маркировка уже занята'
 if(!Array.isArray(w.via)||w.via.length>24||w.via.some(p=>!p||!Number.isFinite(p.x)||Math.abs(p.x)>.456||!Number.isFinite(p.y)||p.y<.868||p.y>1.722))return 'Выбери маршрут внутри панели'
 const path=pathOf(w)
 if(path.some((p,i)=>i>0&&distance(p,path[i-1])<.009))return 'Точки слишком близко. Удали последнюю точку'
 if(measured(path)>3)return 'Слишком длинный маршрут. Сократи его до 3 м в модели'
 return ''
}
export function required(stage:number):Tool{
 return stage===0?'strip':stage===1?'press':'driver'
}
export function editCircuit(c:Circuit,a:WireOp){
 if(a.kind==='cut'){
  if(a.tool!=='cut')return 'Для отрезания возьми бокорезы'
  const error=wireProblem(c,a.wire)
  if(error)return error
  const {id,size,color,label,via}=a.wire
  c.wires.push({id,...(dest(a.wire)===id?{}:{to:dest(a.wire)}),size,color,label,via:via.map(({x,y})=>({x,y})),ends:[0,0]})
  return ''
 }
 const w=c.wires.find(item=>item.id===a.id)
 if(!w)return 'Выбери отрезанный провод'
 if(a.kind==='discard'){
  if(w.ends.includes(3))return 'Сначала освободи оба зажима отвёрткой'
  c.wires.splice(c.wires.indexOf(w),1)
  return ''
 }
 const end=a.end
 if(end!==0&&end!==1)return 'Выбери конец провода'
 const stage=w.ends[end]
 if(a.reverse){
  if(!drivers(a.tool)||stage!==3)return 'Освободи закреплённый конец отвёрткой'
  w.ends[end]=2
 }else{
  if(stage===3)return 'Этот конец уже закреплён'
  if(required(stage)!==a.tool&&!(stage===2&&drivers(a.tool)))return 'Нужный инструмент — '+names[required(stage)].toLowerCase()
  w.ends[end]++
 }
 return ''
}
export function restoreCircuit(value:any):Circuit{
 const c:Circuit={parts:restore(Array.isArray(value)?value:value?.parts),wires:[]}
 if(Array.isArray(value?.wires))for(const w of value.wires){
  if(wireProblem(c,w)||!Array.isArray(w.ends)||w.ends.length!==2||!w.ends.every((n:number)=>Number.isInteger(n)&&n>=0&&n<=3))continue
  c.wires.push(w)
 }
 return c
}
export function saveCircuit(c:Circuit){return JSON.stringify({version:7,parts:c.parts,wires:c.wires})}
export function trainingKit(){return restoreCircuit(plan)}
export function done(c:Circuit){return score(c.parts)===total&&connected(c)===jobs.length&&c.wires.every(w=>dest(w)===w.id)}
