import type {Workshop} from './mountDesk'
import {cable,complete} from './mountKit'
import {advanceMotor,circuit,motor,MotorAction,operate,resetLimit} from './motor'
import {momentary} from './motorButtons'
import {motorView} from './motorModels'
import {branchNames,kit,leads,liveLead,testMotor} from './motorMount'
import type {Loom} from './panelLoom'

export const motorWorkshop:Workshop={
 name:'ШУД-01',hash:'motor',storage:'motor.manual.1',kit,
 cameras:[['Шкаф',-.77,.02,1.17],['Весь стенд',0,0,1],['Пост и M1',.77,.40,1.92]],
 groups:[{name:'Силовая',first:0},{name:'Управление',first:leads.findIndex(l=>l.branch==='control')}],
 branch:id=>branchNames[leads[id].branch],
 controls:`
  <div class="dcTelemetry"><small>M1 · СОСТОЯНИЕ ПРИВОДА</small><b id="dcMode"></b><div id="loadState"></div></div>
  <div id="driveKeys">
   <button id="driveSupply">Ввод QF1</button><button id="driveOff">Обесточить</button>
   <button id="driveStart">Пуск</button><button id="driveStop">Стоп</button>
   <button id="driveLoad">Перегрузка</button><button id="driveReset">Сброс FR1</button>
  </div>
  <h2>Проверка соединений</h2>
  <div id="driveCheck"></div>
  <div id="driveGuide"></div>`,
 create({canvas,el,btn,text,build,testing,tell,inspect,signal}){
  const model=motorView(canvas,act,true)
  let s=motor(),last='',passed=false,hold=false,flow=true,loom:Loom
  model.sync(s)
  const view={...model,render:(dt:number)=>model.render(s,dt)}
  const fitted=(unit:string)=>build().mounted.includes(unit)
  function act(key:MotorAction){
   if(!testing())return
   if(key==='supply'&&!fitted('QF1'))return tell('Установи автомат QF1')
   if(key==='reset'&&!fitted('FR1'))return tell('Установи тепловое реле FR1')
   if((key==='start'&&!fitted('SB2'))||(key==='stop'&&!fitted('SB1')))return tell('Установи обе кнопки поста')
   if(key==='release'&&!s.start||key==='resume'&&!s.stop)return
   if(key==='stop'&&hold&&circuit(s).holding&&s.line)passed=true
   const issue=operate(s,key)
   if(key==='release'&&circuit(s).holding&&s.line)hold=true
   if(!s.coil)hold=false
   tell(issue);update()
  }
  btn('driveSupply').onclick=()=>act('supply')
  btn('driveOff').onclick=()=>{if(s.power)act('supply')}
  btn('driveLoad').onclick=()=>act('load')
  btn('driveReset').onclick=()=>act('reset')
  momentary(btn('driveStart'),'start','release',act)
  momentary(btn('driveStop'),'stop','resume',act)
  window.addEventListener('blur',()=>{act('release');act('resume')},{signal})

  function checks(){
   const panel=el('driveCheck')
   panel.replaceChildren()
   for(const [branch,label] of Object.entries(branchNames)){
    const ids=leads.flatMap((l,i)=>l.branch===branch?[i]:[])
    const missing=ids.filter(i=>{
     const c=cable(build(),i)
     return !c||!complete(c)
    })
    const b=document.createElement('button')
    b.disabled=!missing.length
    b.innerHTML='<span>'+label+'</span><b>'+(missing.length?ids.length-missing.length+' / '+ids.length+' →':'✓ '+ids.length+' / '+ids.length)+'</b>'
    b.onclick=()=>inspect(missing[0])
    panel.append(b)
   }
   text('driveGuide',panel.querySelector('button:enabled')?'Обесточь стенд и выбери цепь со стрелкой, чтобы найти пропущенную клемму.':'Все концы закреплены. Проверь пуск, самоподхват и остановку.')
  }
  function update(){
   text('loadState',Math.round(s.rpm)+' об/мин  ·  FR1 '+Math.ceil(s.heat)+' %  ·  KM1 '+(s.coil?'вкл':'выкл'))
   const n=circuit(s)
   const key=[s.power,s.coil,s.start,s.stop,s.overload,s.tripped,n.canReset,!!s.rpm,flow,passed].join()
   if(key===last)return
   last=key
   model.sync(s)
   loom.light(id=>flow&&liveLead(s,id)?2:0)
   text('dcMode',s.tripped?'Сработало FR1':n.running?'Двигатель работает':s.coil?'Включён только KM1':s.rpm?'Выбег':s.power?'Остановлен':'Ввод отключён')
   el('dcMode').className=s.tripped?'alarm':n.running?'':'backup'
   text('driveSupply',s.power?'QF1 · Вкл':'QF1 · Выкл')
   btn('driveSupply').setAttribute('aria-pressed',String(s.power))
   btn('driveLoad').setAttribute('aria-pressed',String(s.overload))
   text('driveLoad',s.overload?'Снять перегрузку':'Перегрузка')
   btn('dcFlow').setAttribute('aria-pressed',String(flow))
   text('dcMission',s.tripped?s.overload?'Сними перегрузку.':n.canReset?'Нажми «Сброс FR1».':'Дождись охлаждения до '+resetLimit+' %.':
    !s.power?'Для испытаний включи ввод QF1.':!s.control?'Разрыв цепи управления. Проверь L1, «Стоп», FR1 и катушку.':
    !s.starter?'Ветвь «Пуск» не подключена.':!s.line?'M1 заблокирован. Проверь все три фазы и PE. Катушку KM1 можно испытать отдельно.':
    !s.link?'Нет самоподхвата. M1 работает, пока нажат «Пуск».':s.overload&&n.running?'Следи за нагревом FR1.':
    s.start?'Отпусти «Пуск».':n.holding?'KM1 удерживается через контакт 13–14. Нажми «Стоп».':
    passed?'✓ Проверка пройдена. Можешь испытать защиту под нагрузкой.':'Нажми и отпусти «Пуск».')
  }
  return {
   view,locked:()=>s.power?'Сначала нажми «Обесточить».':s.rpm?'Дождись остановки вала.':'',
   prepare(){
    s=testMotor(build())
    last='';hold=passed=false
    checks();model.sync(s)
   },
   tick(wires,show,dt){
    loom=wires;flow=show
    advanceMotor(s,dt)
    update()
   }
  }
 }
}
