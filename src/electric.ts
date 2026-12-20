import {Circuit,XY,complete,dest,jobs,targets,trainingKit,suggested,Wire} from './wiring'
import {cellX,mark} from './kit'

export type Power={feed:boolean;closed:boolean[];trip:number}
export type SwitchAction={kind:'switch';rev:number;index:number} // -1 source, 0..3 breaker, 4 release
export const cold=():Power=>({feed:false,closed:[true,true,true,true],trip:-1})
export type Board=Circuit&{power:Power}
type TestPoint=XY&{tag:string;device:string}
// 0..5 are starting sockets, 6..12 destinations, 13..15 incoming phases.
export const neutral=12
export const points:TestPoint[]=[
 ...jobs.map(j=>({...j.a,y:1.397})),
 ...targets.map((t,i)=>({...t,y:i<3||i===6?1.144:1.583})),
 ...[0,1,2].map(i=>({device:'QF1',tag:'L'+(i+1),x:cellX(1+i),y:1.583}))
]
export const present=(c:Circuit,id:number)=>!!points[id]&&c.parts.some(p=>mark(p)===points[id].device)
export const phaseName=(n:number)=>['N','L1','L2','L3'][n]??'—'
export type Network=ReturnType<typeof solve>
export function solve(c:Board){
 const {closed,feed}=c.power
 const nodes=points.map((_,i)=>present(c,i)?i:-1)
 const join=(a:number,b:number)=>{
  if(nodes[a]<0||nodes[b]<0)return
  const root=nodes[b]
  for(let i=0;i<nodes.length;i++)if(nodes[i]===root)nodes[i]=nodes[a]
 }
 for(let i=0;i<3;i++){
  if(closed[0])join(13+i,3+i)
  if(closed[i+1])join(9+i,i)
 }
 for(const w of c.wires)if(complete(w))join(w.id,dest(w)+6)
 const supply=[neutral,13,14,15]
 const phases=nodes.map(root=>root<0||!feed?-1:supply.findIndex(i=>nodes[i]===root))
 const conflict=supply.find((a,i)=>feed&&nodes[a]>=0&&supply.slice(i+1).some(b=>nodes[b]===nodes[a]))
 let fault=-1
 if(conflict!==undefined){
  const i=[0,1,2].find(j=>closed[j+1]&&nodes[j]===nodes[conflict])
  fault=i===undefined?0:i+1
 }
 const lamps=phases.slice(6,9)
 return {nodes,phases,fault,lamps}
}
export function operate(c:Board,index:number){
 const p=c.power
 if(!Number.isInteger(index)||index< -1||index>4)return 'Выбери выключатель'
 if(index===-1){
  if(!p.feed&&!present(c,13))return 'Для подачи питания установи QF1 по чертежу'
  if(!p.feed&&p.trip>=0)return 'Сначала сбрось защиту'
  p.feed=!p.feed
 }else if(index===4){
  if(p.feed||p.trip<0)return 'Сброс доступен после отключения питания при срабатывании защиты'
  p.closed[p.trip]=true;p.trip=-1
 }else{
  if(!present(c,index?index-1:13))return 'Сначала установи автомат по чертежу'
  if(p.trip>=0)return 'Отключи питание и сбрось защиту'
  p.closed[index]=!p.closed[index]
 }
 const {fault}=solve(c)
 if(fault>=0){
  p.closed[fault]=false;p.trip=fault
  // A second independent fault would also require isolating the main.
  if(solve(c).fault>=0){p.closed[0]=false;p.trip=0}
 }
 return ''
}
export type Range='ac'|'beep'
export function measure(c:Board,net:Network,range:Range,com:number,v:number){
 if(range==='beep'&&c.power.feed)return {text:'LOC',hint:'Прозвонка заблокирована',tone:false}
 if(!present(c,com)||!present(c,v))return {text:'----',hint:'Выбери две точки',tone:false}
 const linked=net.nodes[com]===net.nodes[v]
 if(range==='beep')return {text:linked?'0.0':'OL',hint:linked?'Цепь замкнута':'Нет связи',tone:linked}
 const a=net.phases[com],b=net.phases[v]
 if(!c.power.feed||linked)return {text:'0.0',hint:c.power.feed?'Один узел':'Источник выключен',tone:false}
 if(a===-1||b===-1)return {text:'----',hint:'Узел без потенциала',tone:false}
 return {text:a===b?'0.0':a&&b?'400.0':'230.0',hint:phaseName(a)+'  /  '+phaseName(b),tone:false}
}
export function diagnosis(c:Board,net:Network){
 const p=c.power
 if(p.trip>=0)return {state:'fault',title:'Короткое замыкание · сработал QF'+(p.trip+1),
  hint:p.feed?'Ввод под напряжением. Сними питание перед исправлением.':'Проверь связь с XT4 · N, исправь проводку и сбрось защиту.'}
 if(!p.feed)return {state:'idle',title:'Источник отключён',hint:'Выбери щуп и точку на щите. Прозвонка доступна без питания.'}
 if(!p.closed[0])return {state:'warn',title:'QF1 отключён · ввод под напряжением',hint:'В модели напряжение остаётся на L1, L2 и L3.'}
 const mismatch=c.wires.find(w=>complete(w)&&dest(w)!==w.id)
 if(mismatch)return {state:'warn',title:'Подключение вне схемы · '+mismatch.label,
  hint:'Фактически '+targets[dest(mismatch)].tag+' вместо '+targets[mismatch.id].tag+'. Сверь фазы на выходах.'}
 const missing=net.lamps.findIndex(p=>p<=0)
 if(missing>=0){
  const w=c.wires.find(w=>[missing,missing+3].includes(w.id)&&!complete(w))
  return {state:'warn',title:'XT'+(missing+1)+' · линия не питается',
   hint:!p.closed[missing+1]?'Автомат QF'+(missing+2)+' выключен.':w?w.label+' · не закреплён конец '+(w.ends[0]!==3?'А':'Б')+'.':'Обрыв цепи. Проверь путь от QF1 до XT'+(missing+1)+'.'}
 }
 return {state:'good',title:'Три линии под напряжением',hint:'Нажимай на рычаги автоматов и следи за лампами. Выбери две точки для замера.'}
}
export const scenes=['Исправная схема','Обрыв','Перепутаны линии','Короткое замыкание']
export function scenario(k:number):Circuit{
 const c=trainingKit()
 for(const j of jobs){
  const id=j.id,to=k===3&&id===0?6:k===2&&id<2?1-id:id
  const wire:Wire={id,label:j.label,color:[0,5,3,7,4,2][id],size:1.5,ends:[3,3],via:suggested(id,to)}
  if(to!==id)wire.to=to
  if(k===1&&id===1)wire.ends[1]=2
  c.wires.push(wire)
 }
 return c
}
