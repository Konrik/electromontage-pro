import {advance,feeders,isolated,supply} from './sopt'
import {cabinetView} from './soptModels'
import {coldStand,kit,leads,syncBuild} from './soptMount'
import type {Workshop} from './mountDesk'

export const dcWorkshop:Workshop={
 name:'СОПТ-01',hash:'sopt',storage:'sopt.manual.1',kit,
 cameras:[['01 · Ввод',-.495,.34,1.85],['Оба шкафа',0,.03,1.08],['02 · Линии',.495,.235,1.73]],
 controls:`
   <div class="dcTelemetry"><small>СОСТОЯНИЕ ШИН</small><b id="dcMode"></b><div id="loadState"></div></div>
   <button id="allOff" class="buildPrimary">Обесточить</button>
   <h2>Источники</h2><div id="dcSources"></div>
   <h2>Отходящие линии</h2><div id="dcLines"></div>
`,
 create({canvas,el,btn,text,build,testing,results}){
 const view=cabinetView(canvas,toggle,true)
 let s=coldStand(),flow=true,status='',loom:import('./panelLoom').Loom
 const switchIds=['QF1','QF2','ЗПУ','QS',...feeders.map((_,i)=>'QF'+(11+i))]
 const fitted=(id:number)=>build().mounted.includes(switchIds[id])
 function toggle(i:number){
  if(!testing()||!fitted(i))return
  if(i<2)s.inputs[i]=!s.inputs[i]
  else if(i===2)s.charger=!s.charger
  else if(i===3)s.battery=!s.battery
  else s.breakers[i-4]=!s.breakers[i-4]
  advance(s,0);power()
 }
 switchIds.forEach((id,i)=>{
  const b=document.createElement('button')
  b.id='switchDC'+i
  b.innerHTML='<em>'+id+'</em>'+(i>=4?feeders[i-4]:'')+'<i></i>'
  b.onclick=()=>toggle(i)
  el(i<4?'dcSources':'dcLines').append(b)
 })
 btn('allOff').onclick=()=>{
  s.inputs.fill(false);s.charger=s.battery=false;advance(s,0);power()
 }
 function power(){
  const n=supply(s),key=JSON.stringify([n,s.inputs,s.charger,s.battery,s.breakers,flow,Math.round(s.charge)])
  if(status===key)return
  status=key
  loom.light(id=>{
   const lead=leads[id]
   const on=flow&&n.current[lead.link]&&(lead.link!==2||n.input===(id<6?0:1))
   return !on?0:lead.returning!==(lead.link===4&&n.charging)?-1:1
  })
  view.sync(s)
  text('dcMode',n.mode)
  text('loadState','Линии '+n.count+' / 6   ·   АБ '+Math.round(s.charge)+' %')
  const done=results()===leads.length
  text('dcMission',n.discharge?'Батарея питает линии. Восстанови питание от ЗПУ для заряда.':n.count===6&&done&&n.mains&&n.connected?'✓ Все шесть линий питаются. Отключи вводы, чтобы испытать батарею.':!done?'Частичная сборка. Работают только полностью подключённые цепи.':'Подключи АБ, ЗПУ и оба ввода. Проверь работу АВР.')
  btn('dcFlow').setAttribute('aria-pressed',String(flow))
  const switches=[...s.inputs,s.charger,s.battery,...s.breakers]
  switches.forEach((on,i)=>{
   const b=btn('switchDC'+i)
   b.disabled=!fitted(i)
   b.setAttribute('aria-pressed',String(on&&fitted(i)))
   b.classList.toggle('energized',i<2?n.input===i:i===2?n.rectifying:i===3?n.connected:n.outputs[i-4])
  })
 }
 return {
  view,locked:()=>isolated(s)?'':'Сначала нажми «Обесточить». Батарея тоже является источником.',
  prepare(){s=coldStand();syncBuild(build(),s);status='';view.sync(s)},
  tick(wires,show,dt){loom=wires;flow=show;advance(s,dt);power()}
 }
 }
}
