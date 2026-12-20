// Educational single-line model. Each link represents a complete circuit,
// including its return. Time and battery consumption are accelerated.
export const feeders=['Защита','Управление','Связь','Сигнализация','Телемеханика','Аварийный свет']
export const links=[
 ['QF1','KM1'],['QF2','KM2'],['АВР','ЗПУ ~'],['ЗПУ ⎓','Шина'],['АБ','Шина АБ'],
 ...feeders.map((_,i)=>['Шина '+(i+1),'QF'+(11+i)])
]
export const lessons=['Проверка АВР','Работа от АБ','Поиск утечки','Монтаж цепей']
export function initial(lesson=0,fault=Math.floor(Math.random()*feeders.length)){
 const build=lesson===3
 return {
  lesson,inputs:[!build,!build],charger:!build,battery:!build,
  breakers:feeders.map(()=>true),wired:links.map(()=>!build),
  charge:80,contact:build?-1:0,delay:0,fault:lesson===2?fault:-1,step:0
 }
}
export type Sopt=ReturnType<typeof initial>
export const isolated=(s:Sopt)=>!s.inputs.some(Boolean)&&!s.battery&&!s.charger
export function preferred(s:Sopt){
 return s.inputs.findIndex((v,i)=>v&&s.wired[i])
}
export function supply(s:Sopt){
 const input=s.contact>=0&&s.inputs[s.contact]&&s.wired[s.contact]?s.contact:-1
 const rectifying=input>=0&&s.wired[2]&&s.charger
 const mains=rectifying&&s.wired[3]
 const connected=s.wired[4]&&s.battery
 const bus=mains||(connected&&s.charge>0)
 const outputs=s.breakers.map((on,i)=>bus&&on&&s.wired[5+i])
 const count=outputs.filter(Boolean).length
 const charging=mains&&connected&&s.charge<100
 const discharge=!mains&&count>0
 const alarm=s.fault>=0&&outputs[s.fault]
 const mode=!bus?'Шины погашены':mains?(input?'Резервный ввод':'Основной ввод'):'От батареи'
 const active=[0,1].map(i=>input===i&&mains&&(count>0||charging))
 const current=[...active,active.some(Boolean),active.some(Boolean),charging||discharge,...outputs]
 return {input,rectifying,mains,connected,bus,outputs,count,charging,discharge,alarm,mode,current}
}
export function advance(s:Sopt,dt:number){
 // Open before selecting the other input. Restart the pause on loss of both.
 const target=preferred(s)
 if(s.contact!==-1&&s.contact!==target){
  s.contact=-1;s.delay=.65
 }
 if(target===-1)s.delay=.65
 const net=supply(s)
 if(net.charging)s.charge=Math.min(100,s.charge+dt*2)
 if(net.discharge)s.charge=Math.max(0,s.charge-dt*net.count/9)
 if(s.contact===-1&&target>=0){
  s.delay=Math.max(0,s.delay-dt)
  if(s.delay===0)s.contact=target
 }
 const now=supply(s),full=now.count===feeders.length
 if(s.step===2)return
 if(s.lesson===0){
  if(s.step===0&&now.mains&&now.input===1&&full)s.step=1
  if(s.step===1&&now.mains&&now.input===0&&full)s.step=2
 }else if(s.lesson===1){
  if(s.step===0&&now.discharge&&full&&!s.inputs.some(Boolean))s.step=1
  if(s.step===1&&now.mains&&now.connected&&full)s.step=2
 }else if(s.lesson===2){
  if(s.fault>=0&&now.mains&&!s.breakers[s.fault]&&now.count===feeders.length-1)s.step=2
 }else if(s.wired.every(Boolean)){
  if(s.step===0)s.step=1
  if(full&&now.mains&&now.connected&&s.inputs.every(Boolean))s.step=2
 }
}
export function connect(s:Sopt,from:number,to:number){
 if(!isolated(s))return 'Отключи оба ввода, ЗПУ и батарею. В модели есть независимые источники.'
 if(!links[from]||!links[to])return 'Выбери два контакта.'
 if(from!==to)return 'Это другая цепь. Для '+links[from][0]+' найди клемму «'+links[from][1]+'».'
 if(s.wired[from])return 'Цепь уже собрана.'
 s.wired[from]=true
 return ''
}
export function challenge(s:Sopt){
 if(s.step===2)return ['АВР перешёл на резерв и вернулся на основной ввод.','Все линии работали от АБ. Питание от ЗПУ восстановлено.','Найден повреждённый фидер QF'+(s.fault+11)+'. Остальные пять линий в работе.','Все цепи собраны. ЗПУ и батарея подключены к шинам.'][s.lesson]
 return [
  ['Отключи ввод 1. Проверь, что АВР переведёт все шесть линий на резерв.','Верни ввод 1 и дождись автоматического возврата.'],
  ['Отключи оба ввода. Оставь все шесть линий на батарее.','Верни питание от ЗПУ, пока батарея не разрядилась.'],
  ['Отключай фидеры по одному. Найди утечку и оставь в работе пять исправных линий.',''],
  ['Соедини пары круглых клемм на схеме. Выбери начало и конец каждой цепи.','Включи батарею, оба ввода и ЗПУ. Проверь все шесть линий.']
 ][s.lesson][s.step]
}
