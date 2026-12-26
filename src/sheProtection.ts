import {Build,Pin,complete,tag} from './mountKit'
import {guide,parts,sheKit,wires} from './sheKit'

// Training settings, scaled time and external loads. These are not field settings.
export const cases={
 differential:['ДЗТ · внутри Т1','Небаланс токов ВН и НН','A1'],
 through:['Сквозное КЗ','Проверка несрабатывания ДЗТ','A1'],
 overcurrent:['МТЗ · сторона ВН','Ток выше уставки с выдержкой','A2'],
 gas:['ГЗТ · первая ступень','Сигнал без отключения','A1'],
 gasTrip:['ГЗТ · вторая ступень','Сравнение положений SA4','A1 + A2'],
 breaker:['УРОВ · отказ ВН','Ток остался после команды','A2'],
 cooling:['Отказ охлаждения','Сигнал неисправности','A1'],
 low:['РПН · низкое U','Автоматически прибавить','A3'],
 high:['РПН · высокое U','Автоматически убавить','A3'],
 blocked:['РПН · холодное масло','Проверка блокировки привода','A3'],
 loss:['Потеря питания РПН','Контроль привода через K17','A3'],
 lamps:['Контроль ламп','Кнопка SB2 · HL1–HL5','Дверь']
}
export type Scenario=keyof typeof cases
export type Settings={level:number;signalOnly:boolean}
export const defaults=():Settings=>({level:3,signalOnly:false})
export type Stroke={id:number;from:string;to:string;reverse:boolean}
export type Circuit={title:string;type:'dc'|'ac'|'trip'|'signal';steps:Stroke[];pins:string[]}
export type Frame={
 time:number;title:string;result:string;circuits:Circuit[];relays:string[];lights:string[]
 hv:'Вкл'|'Откл'|'Отказ';lv:'Вкл'|'Откл';busOff:boolean;high:number;low:number;voltage:number
}
export function specimen():Build{
 return {mounted:parts.map(p=>p.id),cables:wires.map((_,id)=>({...sheKit.fresh(id),via:guide(id),ends:[3,3]}))}
}
export function interlock(m:Build){
 const mounted=new Set(m.mounted),missing=parts.find(p=>!mounted.has(p.id))
 if(missing)return 'Установи '+missing.id
 const byId=new Map(m.cables.map(c=>[c.id,c]))
 for(const [id,w] of wires.entries()){
  const c=byId.get(id)
  if(!c)return 'Подключи '+tag(id)
  if(!complete(c))return 'Закрепи оба конца '+tag(id)
  if(c.mark!==tag(id)||c.color!==w.color||c.gauge!==w.gauge)return 'Сверь бирку, цвет и сечение '+tag(id)
 }
 return ''
}
const address=(p:Pin)=>p.unit+(p.name?'.'+p.name:'')
// Adjacent pairs are the two ends of a physical run. Between pairs the
// scenario closes a contact, passes through a load or simulates a field device.
export function network(m:Build){
 const graph=new Map<string,Stroke[]>(),mounted=new Set(m.mounted)
 function edge(id:number,from:string,to:string,reverse=false){
  if(!graph.has(from))graph.set(from,[])
  graph.get(from)!.push({id,from,to,reverse})
  if(!reverse)edge(id,to,from,true)
 }
 for(const c of m.cables){
  const w=wires[c.id]
  if(w&&complete(c)&&mounted.has(w.a.unit)&&mounted.has(w.b.unit))edge(c.id,address(w.a),address(w.b))
 }
 for(const p of parts)if(p.kind==='bridge'&&mounted.has(p.id)&&p.needs.every(t=>mounted.has(t))){
  p.needs.slice(1).forEach((t,i)=>edge(-1,p.needs[i],t))
 }
 function path(start:string,end:string){
  const queue=[start],prev=new Map<string,Stroke>()
  for(const node of queue)for(const step of graph.get(node)??[]){
   if(step.to===start||prev.has(step.to))continue
   prev.set(step.to,step)
   if(step.to===end){
    const trail:Stroke[]=[]
    for(let dest=end;dest!==start;dest=prev.get(dest)!.from)trail.unshift(prev.get(dest)!)
    return trail
   }
   queue.push(step.to)
  }
 }
 return (description:string)=>{
  const pins=description.split(' '),steps:Stroke[]=[]
  if(pins.length%2)throw Error('Непарный адрес в цепи '+description)
  for(let i=0;i<pins.length;i+=2){
   const run=path(pins[i],pins[i+1])
   if(!run)return
   steps.push(...run)
  }
  return {pins,steps}
 }
}

const feeds=[
 'Z1.X2:1 SA1.31 SA1.41 A1.X31:2 A1.X31:4 SA1.42 SA1.32 Z1.X2:3',
 'Z3.X2:1 SA20.31 SA20.41 A2.X31:2 A2.X31:4 SA20.42 SA20.32 Z3.X2:3',
 'Z4.X2:1 SA31.31 SA31.41 A3.X6:2 A3.X6:4 SA31.42 SA31.32 Z4.X2:3'
]
const source=['','Z1.X2:1 SA1.31 SA1.41','Z3.X2:1 SA20.31 SA20.41','Z4.X2:1 SA31.31 SA31.41']
const sink=['','SA1.42 SA1.32 Z1.X2:3','SA20.42 SA20.32 Z3.X2:3','SA31.42 SA31.32 Z4.X2:3']
export const differentialLimit=.6,overcurrentLimit=1.8
const round=(n:number)=>Math.round(n*100)/100
export function trial(m:Build,key:Scenario,settings:Settings=defaults()){
 const frames:Frame[]=[]
 if(interlock(m))return frames
 const trace=network(m)
 const {level,signalOnly}=settings
 const differential=key==='differential'||key==='breaker'
 const excessive=key==='overcurrent'
 const through=key==='through'
 const gas=key==='gasTrip'
 const tap=key==='low'||key==='high'||key==='blocked'
 const base=.8
 const high=differential||excessive||through?level:base
 const low=excessive||through?level:base
 const diff=round(Math.abs(high-low))
 const dz=differential&&diff>=differentialLimit
 const mt=excessive&&high>=overcurrentLimit
 const trip=dz||mt||gas&&!signalOnly
 const failed=key==='breaker'&&trip
 const warning=key==='gas'||gas&&signalOnly||key==='cooling'
 const pickup=mt?600:gas?60:35

 // Each snapshot is recomputed. In particular, a latched annunciator does
 // not keep the trip coils or the transformer current alive after Q opens.
 function snapshot(time:number,title:string,result:string,stage:'normal'|'input'|'action'|'reserve'|'final'){
  const applied=stage!=='normal',final=stage==='final',responding=applied&&stage!=='input'
  const isolated=final&&trip,command=responding&&!final&&trip
  const q:Frame={time,title,result,circuits:[],relays:[],lights:[],
   hv:failed&&(stage==='reserve'||final)?'Отказ':isolated?'Откл':'Вкл',
   lv:isolated||stage==='reserve'?'Откл':'Вкл',busOff:failed&&final,
   high:isolated?0:applied&&!(through&&final)?high:base,
   low:isolated||stage==='reserve'?0:applied&&!(through&&final)?low:base,
   voltage:isolated||stage==='reserve'?0:applied&&tap&&!(final&&key!=='blocked')?key==='high'?1.14:.86:1}
  function run(name:string,type:Circuit['type'],description:string){
   const path=trace(description)
   if(!path)throw Error('Обрыв учебной цепи '+name+' · '+description)
   q.circuits.push({title:name,type,...path})
  }
  function coil(id:string,name:string,description:string,type:Circuit['type']='trip'){
   run(id+' · '+name,type,description);q.relays.push(id)
  }
  function lamp(id:string,name:string,feed:string){
   run(id+' · '+name,'signal','X0:2 '+feed+' '+id+'.X1 '+id+'.X2 X0:14')
   q.lights.push(id)
  }
  feeds.forEach((pins,i)=>run('A'+(i+1)+' · питание','dc',pins))
  if(key!=='loss'||!applied)coil('K17','контроль питания РПН','X:324 K17.13 K17.14 X:326','ac')
  run('A1 · контроль ГЗ','dc','Z2.X2:1 A1.X5:11 A1.X5:12 Z2.X2:3')
  if(q.high>0){
   run('ВН · ток A1','ac','X:1 SG1.2 SG1.1 A1.XA1:2 A1.XA1:3 SG1.3 SG1.4 X:5')
   run('ВН · ток A2','ac','X:33 SG9.2 SG9.1 A2.XA1:1 A2.XA1:2 SG9.3 SG9.4 X:37')
  }
  if(q.low>0)run('НН · ток A1','ac','X:17 SG4.2 SG4.1 A1.XA1:20 A1.XA1:21 SG4.3 SG4.4 X:21')
  if(q.voltage)run('НН · напряжение A3','ac','X:74 SG15.2 SG15.1 A3.X1:11 A3.X1:12 SG15.3 SG15.4 X:75')
  if(signalOnly&&gas){
   run('SA4 · ГЗТ на сигнал','dc',source[1]+' SA4.3 SA4.4 A1.X2:3 A1.X2:4 '+sink[1])
   run('SA4 · вход A2','dc',source[2]+' SA4.11 SA4.12 A2.X1:9 A2.X1:10 '+sink[2])
   lamp('HL5','ГЗ на сигнал','SA4.15 SA4.16')
  }
  if(applied){
   if(key==='gas'||gas){
    const input=gas?'X:144 A1.X2:7 A1.X2:8':'X:143 A1.X2:5 A1.X2:6'
    run('ГЗТ · вход A1','signal','Z2.X2:1 X:140 '+input+' Z2.X2:3')
    if(gas)run('ГЗТ · вход A2','signal','Z3.X2:1 X:200 X:218 A2.X3:1 A2.X3:2 '+sink[2])
   }
   if(key==='cooling')run('Охлаждение · вход A1','signal','Z1.X2:1 X:100 X:112 A1.X1:7 A1.X1:8 '+sink[1])
   if(key==='blocked'){
    coil('K15','низкая температура','X:320 K15.13 K15.14 X:325','ac')
    run('Блокировка · вход A3','signal',source[3]+' K15.9 K15.5 A3.X3:13 A3.X3:14 '+sink[3])
   }
  }
  if(command){
   if(!mt){
    coil('K4','запрет АПВ',source[1]+' A1.X101:15 A1.X101:16 K4.13 K4.14 '+sink[1])
    for(const k of ['K5','K8'])coil(k,k==='K5'?'отключение ВН':'параллельная катушка ОВ',
     source[1]+' A1.X102:2 A1.X102:3 '+k+'.13 '+k+'.14 '+sink[1])
    run('Запрет АПВ → A2','trip',source[2]+' K4.9 K4.5 SA10.5 SA10.6 SA25.1 SA25.2 A2.X1:13 A2.X1:14 '+sink[2])
    run('Пуск УРОВ → A2','trip',source[2]+' K5.11 K5.7 SA10.8 SA10.7 A2.X1:1 A2.X1:2 '+sink[2])
    run('ЭМО1 · от K5','trip','X:231 K5.9 K5.5 SA10.1 SA10.2 E6.X1:5 E6.X1:4 X:245')
    run('ЭМО2 · от K5','trip','X:249 K5.10 K5.6 SA10.4 SA10.3 E6.X1:8 E6.X1:7 X:258')
    if(stage!=='reserve')run('Отключение НН · стенд','trip','X:155 A1.X101:11 A1.X101:12 SA12.2 SA12.1 X:166')
   }else{
    coil('K9','пуск УРОВ от A2',source[2]+' A2.X101:11 A2.X101:12 K9.13 K9.14 '+sink[2])
    run('ЭМО1 · от A2','trip','X:231 A2.X101:8 A2.X101:7 E6.X1:5 E6.X1:4 X:245')
    run('ЭМО2 · от A2','trip','X:249 A2.X102:11 A2.X102:10 E6.X1:8 E6.X1:7 X:258')
    run('Отключение НН · стенд','trip','X:264 A2.X101:15 A2.X101:16 SA27.1 SA27.2 X:284')
   }
   if(stage==='reserve'){
    coil('K10','УРОВ · через ДЗШ',source[2]+' A2.X101:13 A2.X101:14 K10.13 K10.14 '+sink[2])
    run('ДЗШ · стенд','trip','X:270 K10.9 K10.5 SA21.1 SA21.2 X:290')
    run('Запрет АПВ шин · стенд','trip','X:271 K10.10 K10.6 SA21.4 SA21.3 X:291')
   }
  }
  if(responding&&trip){
   const a=mt?'A2':'A1'
   coil('K20','срабатывание','X0:2 '+a+'.X31:9 '+a+'.X31:8 K20.13 K20.14 X0:14','signal')
   lamp('HL3','срабатывание','K20.9 K20.5 E7.8 E7.3')
  }
  if(responding&&warning){
   coil('K21','неисправность','X0:2 A1.X31:9 A1.X31:10 K21.13 K21.14 X0:14','signal')
   lamp('HL2','неисправность','K21.9 K21.5 E7.5 E7.2')
  }
  if(applied&&key==='loss')lamp('HL4','цепи регулирования','K17.9 K17.1 E7.13 E7.14')
  if(applied&&key==='lamps'){
   ;['E7.16 E7.11','E7.16 E7.12','E7.16 E7.15','E8.2 E8.1','E8.3 E8.4'].forEach((pair,i)=>lamp('HL'+(i+1),'проба SB2','SB2.3 SB2.4 '+pair))
  }
  if(stage==='action'&&tap&&key!=='blocked'){
   const up=key==='low',k=up?'K18':'K19',contact=up?'A3.X5:1 A3.X5:2':'A3.X5:3 A3.X5:4'
   coil(k,up?'прибавить':'убавить','X:317 SA34.4 SA34.3 '+contact+' '+k+'.13 '+k+'.14 Z4.X2:3')
   run('Команда РПН · стенд','trip','X:329 '+k+'.9 '+k+'.5 X:'+(up?336:337))
  }
  frames.push(q)
 }
 snapshot(0,'Готов','Питание A1, A2, A3. K17 контролирует питание привода.','normal')
 const description=differential||through?'Iдиф = '+diff+' Iн, порог '+differentialLimit+' Iн.':
  excessive?'Ток ВН '+high+' Iн, порог '+overcurrentLimit+' Iн.':cases[key][1]+'.'
 snapshot(0,'Воздействие',description,'input')
 if(trip){
  snapshot(pickup,'Отключение',(mt?'МТЗ A2':'Команда A1')+' → ЭМО1 и ЭМО2. Пуск УРОВ.','action')
  if(failed)snapshot(pickup+250,'УРОВ','Выключатель ВН не отключил ток. K10 выдаёт команду в ДЗШ.','reserve')
  snapshot(pickup+(failed?320:70),'Итог',failed?'Питание шин снято резервной защитой. Выключатель ВН остался в отказе.':'ВН и НН отключены. Ток исчез, сигнал K20 сохранён.','final')
 }else if(tap&&key!=='blocked'){
  snapshot(1200,'Ступень',key==='low'?'K18 дал импульс «Прибавить».':'K19 дал импульс «Убавить».','action')
  snapshot(1700,'Итог','Привод завершил шаг. Напряжение в зоне регулирования.','final')
 }else{
  const text=warning?'Сигнал K21 и HL2. Отключения нет.':
   key==='lamps'?'SB2 нажат. Проверяются пять ламп без срабатывания защит.':
   key==='loss'?'K17 отпустило. HL4 показывает потерю питания привода.':
   key==='blocked'?'K15 заблокировало регулирование. Импульса K18 нет.':
   through?'Токи ВН и НН равны. ДЗТ удержалась, внешнее КЗ снято до выдержки МТЗ.':
   'Уставка не достигнута. Команда отключения отсутствует.'
  snapshot(through?100:tap?1200:excessive?600:80,'Итог',text,'final')
 }
 return frames
}
