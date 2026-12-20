import {advance,feeders,isolated,supply} from './sopt'
import {cabinetView} from './soptModels'
import {Loom} from './soptLoom'
import {Build,Cable,Point,cable,coldStand,colors,complete,cut,emptyBuild,fixtures,fresh,gauges,interlock,leads,lengthMm,mount,ready,restoreBuild,route,syncBuild,tag,terminate} from './soptMount'
import {Tool} from './wiring'

const el=(id:string)=>document.getElementById(id)!
const btn=(id:string)=>el(id) as HTMLButtonElement
const text=(id:string,value:string)=>{if(el(id).textContent!==value)el(id).textContent=value}
const storage='sopt.manual.1'
const history:string[]=[]
let m:Build=emptyBuild(),saved=true
try{m=restoreBuild(JSON.parse(localStorage.getItem(storage)||'null'))}catch{saved=false}
let s=coldStand(),tab=0,partId='',staged=false,draft=fresh(0),start=-1,joined=false,flow=true
let notice='',last=performance.now(),status='',end:0|1=0
const switchIds=['QF1','QF2','ЗПУ','QS',...feeders.map((_,i)=>'QF'+(11+i))]
const taskNames=['Установка','Проводка','Испытания']
const ops=['Зачистить','Обжать','Затянуть','Закреплён']
const tools:Tool[]=['strip','press','driver']
const equipment=()=>fixtures.find(f=>f.id===partId)!
const existing=()=>cable(m,draft.id)
const pins=(id:number)=>[leads[id].a,leads[id].b]
const nextPart=()=>fixtures.find(p=>!m.mounted.includes(p.id))?.id||''
const nextLead=()=>m.cables.find(w=>!complete(w))?.id??leads.findIndex((_,i)=>ready(m,i)&&!cable(m,i))
const results=()=>m.cables.filter(complete).length
const both=()=>m.mounted.includes('КК1')&&m.mounted.includes('КК2')
const fitted=(id:number)=>m.mounted.includes(switchIds[id])
el('hud').hidden=el('view').hidden=true
document.title='СОПТ-01 · Ручной монтаж'
document.body.insertAdjacentHTML('beforeend',`
<main id="sopt" class="manual">
 <div class="dcHead">
  <button id="backStand">← СОПТ-01</button>
  <div class="dcTitle"><small>СОПТ-01 &nbsp; / &nbsp; МАСТЕРСКАЯ</small><h1>Ручной монтаж</h1></div>
  <div class="dcTabs">${taskNames.map((t,i)=>'<button id="step'+i+'">'+t+'</button>').join('')}</div>
  <button id="undoBuild" title="Отменить последнее действие">↶ Отменить</button>
 </div>
 <section class="dcStage">
  <div class="dcLesson"><div><small id="buildPhase"></small><strong id="buildAction"></strong></div><div id="dcMission" role="status"></div></div>
  <div class="dcScene">
   <canvas id="dcCanvas" aria-label="Ручной монтаж двух шкафов СОПТ"></canvas>
   <div id="mountTarget"></div>
   <div id="mountNotice" role="status"></div>
  </div>
  <div class="dcFoot"><button id="leftView">01 · Ввод</button><button id="allView">Оба шкафа</button><button id="rightView">02 · Линии</button><button id="focusPart" title="Приблизить выбранную деталь или провод">Приблизить</button><span id="dcHint">Тяни для поворота · Колесо — масштаб · ПКМ — сдвиг</span></div>
 </section>
 <aside>
  <div class="buildMeter"><div><small>АППАРАТЫ</small><b id="installedCount"></b></div><div><small>ПРОВОДА</small><b id="leadsCount"></b></div></div>
  <div class="dcGauge"><i id="dcLevel"></i></div>
  <div id="assemblyPanel">
   <div id="fixtureCard"></div>
   <button id="seat" class="buildPrimary"></button>
   <h2>Комплект</h2>
   <div id="rack"></div>
   <button id="toWire">К проводке →</button>
  </div>
  <div id="wirePanel" hidden>
   <h2>Кабельный журнал</h2>
   <select id="leadList" aria-label="Выбрать провод"></select>
   <div id="pinStatus"></div>
   <div id="wireSettingsDC">
    <div id="wireInk"></div>
    <div class="wirePair"><label>Бирка<input id="wireTag" maxlength="12" autocomplete="off"></label><label>Сечение, мм²<select id="wireSize">${gauges.map(g=>'<option value="'+g+'">'+g+'</option>').join('')}</select></label></div>
    <div class="wirePair"><button id="useTray">По каналам</button><button id="backBend">− Изгиб</button></div>
    <button id="cutLead" class="buildPrimary"></button>
   </div>
   <div id="endsDC" hidden></div>
   <button id="clearLead"></button>
   <button id="newLead">Следующий провод →</button>
  </div>
  <div id="powerPanel" hidden>
   <div class="dcTelemetry"><small>СОСТОЯНИЕ ШИН</small><b id="dcMode"></b><div id="loadState"></div></div>
   <button id="allOff" class="buildPrimary">Обесточить</button>
   <h2>Источники</h2><div id="dcSources"></div>
   <h2>Отходящие линии</h2><div id="dcLines"></div>
   <button id="dcFlow">Путь тока</button>
  </div>
  <div id="buildSave"></div>
  <button id="clearBuild">Начать заново</button>
  <div id="confirmBuild" hidden>Очистить ручную сборку?<div class="wirePair"><button id="resetYes">Очистить</button><button id="resetNo">Отмена</button></div></div>
 </aside>
</main>`)

const canvas=el('dcCanvas') as HTMLCanvasElement,view=cabinetView(canvas,toggle,true),loom=new Loom(view,canvas)
const list=el('leadList') as HTMLSelectElement,mark=el('wireTag') as HTMLInputElement,size=el('wireSize') as HTMLSelectElement
const rack=el('rack'),overlay=el('mountTarget')
let markers:{b:HTMLButtonElement;p:Point}[]=[]
let noticeTimer=0
function tell(msg:string){
 notice=msg;text('mountNotice',msg)
 clearTimeout(noticeTimer)
 if(msg)noticeTimer=window.setTimeout(()=>tell(''),3400)
}
function remember(before:string){
 history.push(before)
 if(history.length>100)history.shift()
 save()
}
function save(){
 try{localStorage.setItem(storage,JSON.stringify(m));saved=true}catch{saved=false}
}
function overview(){view.focus(0,.03,1.08)}
function focus(){
 if(tab===0&&partId){
  const [x,y]=equipment().center
  view.focus(x,y,partId==='GB'?2.4:3.1)
 }else if(tab===1){
  const [a,b]=pins(draft.id).map(q=>q.at)
  const extent=Math.max(.48,Math.abs(a[1]-b[1]),Math.abs(a[0]-b[0])*.77)
  view.focus((a[0]+b[0])/2,(a[1]+b[1])/2,Math.min(3.8,1.78/extent))
 }
}
el('allView').onclick=overview
el('leftView').onclick=()=>view.focus(-.495,.34,1.85)
el('rightView').onclick=()=>view.focus(.495,.235,1.73)
el('focusPart').onclick=focus
el('backStand').onclick=()=>{location.hash=location.hash.endsWith('-room')?'sopt-room':'sopt'}
window.addEventListener('hashchange',()=>location.reload())

function choosePart(id:string){
 if(loom.busy)return
 partId=id;staged=false;tell('');paint()
 const p=loom.project(equipment().center)
 if(p.x<30||p.x>canvas.clientWidth-30||p.y<32||p.y>canvas.clientHeight-32)focus()
}
function chooseLead(id:number){
 if(loom.busy)return
 draft=fresh(id<0?0:id);start=-1;joined=false
 end=existing()?.ends[0]===3?1:0
 if(tab===1&&pins(draft.id).some(pin=>{
  const p=loom.project(pin.at)
  return p.x<24||p.y<24||p.x>canvas.clientWidth-24||p.y>canvas.clientHeight-24
 }))focus()
 tell('')
}
function changeTab(value:number){
 if(loom.busy)return
 if(value===tab)return
 if(!isolated(s))return tell('Сначала нажми «Обесточить». Батарея тоже является источником.')
 if(value===2){
  const issue=interlock(m,s)
  if(issue)return tell(issue)
  if(!m.cables.length)return tell('Сначала установи аппараты и подключи провода')
  s=coldStand();syncBuild(m,s)
 }
 if(tab===1&&start!==-1)return tell('Закончи текущую трассу или отмени её клавишей Esc')
 tab=value;staged=false;tell('')
 if(tab===0)partId=nextPart()
 if(tab===1&&start===-1)chooseLead(nextLead())
 overview();paint()
}
for(let i=0;i<3;i++)btn('step'+i).onclick=()=>changeTab(i)
el('toWire').onclick=()=>changeTab(1)
function seat(){
 if(loom.busy||tab!==0||!partId)return
 const part=equipment(),remove=m.mounted.includes(partId)
 const before=JSON.stringify(m)
 const issue=mount(restoreBuild(m),partId,remove)
 if(issue)return tell(issue)
 if(!remove&&!staged){staged=true;tell('');paint();return}
 loom.work('driver',part.center,()=>{
  mount(m,part.id,remove);remember(before)
  staged=false;partId=remove?part.id:nextPart()
  if(partId)choosePart(partId)
  else paint()
 })
}
btn('seat').onclick=seat
for(const part of fixtures){
 const b=document.createElement('button')
 b.title=part.id+' · '+part.name;b.textContent=part.id;b.draggable=true
 b.onclick=()=>choosePart(part.id)
 b.ondragstart=e=>{
  if(m.mounted.includes(part.id)||loom.busy){e.preventDefault();return}
  e.dataTransfer?.setData('text/plain',part.id)
  choosePart(part.id)
 }
 rack.append(b)
}
function pickPin(id:number,k:number){
 if(loom.busy)return
 if(existing()&&id===draft.id){
  end=k as 0|1
  if(complete(existing()!))return tell('Оба конца уже закреплены')
  return finishEnd(end)
 }
 if(start===-1){
  if(!ready(m,id))return tell('Сначала установи оба аппарата')
  if(id!==draft.id)chooseLead(id)
  if(!existing())start=k
 }else if(id!==draft.id){
  return tell('Другая цепь. Второй конец этого провода идёт на '+pins(draft.id)[1-start].name)
 }else if(k===start){
  start=-1;draft.via=[];joined=false
 }else joined=true
 tell('');paint()
}
function editScene(e:PointerEvent){
 if(loom.busy)return
 if(tab===0){
  const id=loom.rayPart(e)
  if(id&&id===partId&&staged)seat()
  else if(id)choosePart(id)
  return
 }
 if(tab!==1||existing()||start===-1)return
 const p=loom.marker(e)
 if(!p)return tell('Выбери точку внутри монтажной панели')
 if(draft.via.length>=18)return tell('Достигнут предел в 18 изгибов')
 if(start===0)draft.via.push(p)
 else draft.via.unshift(p)
 paint()
}
function points(){
 if(start<0||tab!==1)return []
 if(joined)return route(draft)
 return [pins(draft.id)[start].at,...(start?draft.via.slice().reverse():draft.via)]
}
canvas.addEventListener('pointermove',e=>{
 if(e.buttons||joined||tab!==1||start<0||loom.busy)return
 const p=loom.marker(e)
 if(p)loom.draft([...points(),p])
})
canvas.addEventListener('pointerleave',()=>loom.draft(points()))
btn('useTray').onclick=()=>{
 if(loom.busy)return
 draft.via=leads[draft.id].tray.slice()
 paint()
}
function undoBend(){
 if(loom.busy)return
 if(start===1)draft.via.shift()
 else draft.via.pop()
 paint()
}
btn('backBend').onclick=undoBend
btn('cutLead').onclick=()=>{
 if(!joined||loom.busy)return
 const before=JSON.stringify(m),lead={...draft,via:draft.via.slice()}
 const issue=cut(restoreBuild(m),lead)
 if(issue)return tell(issue)
 const where=pins(draft.id)[1-start].at
 loom.work('cut',where,()=>{
  cut(m,lead);remember(before);end=start as 0|1;start=-1;joined=false;paint()
 })
}
function finishEnd(k:0|1){
 const w=existing()
 if(!w||loom.busy)return
 if(w.ends[k]===3)return tell('Этот конец уже закреплён')
 const before=JSON.stringify(m),tool=tools[w.ends[k]]
 loom.work(tool,pins(w.id)[k].at,()=>{
  terminate(w,k,tool);remember(before)
  end=w.ends[k]===3?k===0?1:0:k
  if(complete(w))tell(w.mark+' · обе клеммы затянуты')
  paint()
 })
}
function discard(){
 if(loom.busy)return
 if(existing()){
  const before=JSON.stringify(m)
  m.cables=m.cables.filter(w=>w.id!==draft.id);remember(before)
 }
 chooseLead(draft.id);paint()
}
btn('clearLead').onclick=discard
btn('newLead').onclick=()=>{if(!loom.busy){chooseLead(nextLead());paint()}}
list.onchange=()=>{
 if(loom.busy){list.value=String(draft.id);return}
 chooseLead(+list.value);list.blur();paint()
}
mark.oninput=()=>draft.mark=mark.value
size.onchange=()=>draft.gauge=+size.value
colors.forEach((color,i)=>{
 const b=document.createElement('button')
 b.style.background=color;b.setAttribute('aria-label',['Красный','Синий','Оранжевый','Фиолетовый','Зелёный','Белый','Графит'][i])
 b.onclick=()=>{if(!loom.busy){draft.color=i;paint()}}
 el('wireInk').append(b)
})
function toggle(i:number){
 if(tab!==2||!fitted(i))return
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
btn('dcFlow').onclick=()=>{flow=!flow;power()}
function power(){
 const n=supply(s),key=JSON.stringify([n,s.inputs,s.charger,s.battery,s.breakers,flow,Math.round(s.charge)])
 if(status===key)return
 status=key
 loom.power(m,s,flow)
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
function marker(at:Point,label:string,cls:string,action:()=>void){
 const b=document.createElement('button')
 b.setAttribute('aria-label',label);b.title=label;b.className=cls;b.onclick=action
 overlay.append(b);markers.push({b,p:at})
 return b
}
function project(){
 for(const {b,p} of markers){
  const {x,y}=loom.project(p)
  b.style.left=x+'px';b.style.top=y+'px'
 }
}
function fixtureUI(){
 const selected=!!partId,installed=m.mounted.includes(partId)
 text('buildPhase',staged?'02   /   ФИКСАЦИЯ':'01   /   УСТАНОВКА')
 text('buildAction',selected?partId+' · '+equipment().name:'Комплект установлен')
 text('dcMission',!selected?'Переходи к проводке':installed?'Аппарат закреплён. Для демонтажа сначала сними подключённые провода.':staged?'Нажми на аппарат повторно для фиксации отвёрткой. Esc — отмена.':'Выбери деталь и нажми на + в шкафу. Можно перетащить деталь из комплекта.')
 Array.from(rack.children).forEach((b,i)=>{
  b.classList.toggle('fitted',m.mounted.includes(fixtures[i].id))
  b.setAttribute('aria-pressed',String(fixtures[i].id===partId))
 })
 text('fixtureCard',!selected?'✓ Все детали на месте':equipment().name+'  ·  '+(equipment().rail||'Монтажная панель'))
 btn('seat').hidden=!selected
 text('seat',installed?'Снять '+partId:staged?'Закрепить отвёрткой':'Примерить '+partId)
 if(selected&&!installed){
  const b=marker(equipment().center,(staged?'Закрепить ':'Установить ')+partId,'slot',seat)
  b.textContent=staged?'✓':'+'
  b.ondragover=e=>e.preventDefault()
  b.ondrop=e=>{e.preventDefault();if(e.dataTransfer?.getData('text/plain')===partId&&!staged)seat()}
 }
}
function wireUI(){
 const id=draft.id,w=existing(),p=pins(id),active=w||draft
 const enabled=ready(m,id)&&both()
 text('buildPhase','02   /   '+active.mark)
 text('buildAction',p[0].name+' → '+p[1].name)
 text('dcMission',!enabled?'Для этой пары нужны оба канала, '+p[0].unit+' и '+p[1].unit:w?complete(w)?'✓ Провод подключён. Выбери следующую цепь.':'Клик по клемме применяет следующий инструмент. Обработай оба конца.':joined?'Проверь трассу, бирку и сечение. Отрежь провод по месту.':start<0?'Выбери первую клемму в 3D. Нужная пара отмечена оранжевым.':'Кликай по шкафу для изгибов или выбери «По каналам». Затем нажми вторую клемму.')
 list.replaceChildren()
 leads.forEach(({a,b},i)=>{
  const done=cable(m,i)
  list.add(new Option((done?complete(done)?'✓ ':'◐ ':'')+(done?.mark||tag(i))+'  '+a.name+' → '+b.name,String(i)))
 })
 list.value=String(id)
 text('pinStatus',w||joined?lengthMm(active)+' мм   ·   '+active.via.length+' изг.   ·   '+active.gauge+' мм²':draft.via.length+' изг.   ·   '+(start===-1?'Выбери начало':'До '+p[1-start].name))
 el('wireSettingsDC').hidden=!!w
 el('endsDC').hidden=!w
 mark.value=draft.mark;size.value=String(draft.gauge)
 Array.from(el('wireInk').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(draft.color===i)))
 btn('backBend').disabled=!draft.via.length
 btn('useTray').disabled=!enabled||start<0
 btn('cutLead').disabled=!joined
 text('cutLead',joined?'Отрезать · '+lengthMm(draft)+' мм':'Отрезать провод')
 text('clearLead',w?'Снять провод':'Отменить трассу')
 btn('clearLead').disabled=!w&&start<0
 btn('newLead').disabled=nextLead()<0||nextLead()===id
 if(w){
  el('endsDC').replaceChildren()
  for(const k of [0,1] as const){
   const b=document.createElement('button')
   b.textContent=p[k].name+' · '+ops[w.ends[k]]
   b.disabled=w.ends[k]===3
   b.classList.toggle('buildPrimary',k===end&&!b.disabled)
   b.onclick=()=>finishEnd(k)
   el('endsDC').append(b)
  }
 }
 if(both())leads.forEach((lead,i)=>{
  if(!ready(m,i))return
  pins(i).forEach((pin,k)=>{
   const current=i===id,done=cable(m,i)?.ends[k]===3
   const b=marker(pin.at,'Клемма '+pin.name,'pinDC'+(current?' chosen':'')+(done?' locked':''),()=>pickPin(i,k))
   if(current)b.textContent=done?'✓':k?'Б':'А'
  })
 })
}
function paint(){
 status='';markers=[];overlay.replaceChildren()
 const installed=m.mounted.length,total=fixtures.length,n=results()
 text('installedCount',installed+' / '+total);text('leadsCount',n+' / '+leads.length)
 el('dcLevel').style.width=100*(installed+n)/(total+leads.length)+'%'
 text('buildSave',saved?'Сборка сохраняется на этом устройстве':'Не удалось сохранить сборку в браузере')
 btn('undoBuild').disabled=tab===2||!history.length
 btn('clearBuild').hidden=tab===2
 el('confirmBuild').hidden=true
 btn('focusPart').hidden=tab===2
 ;['assemblyPanel','wirePanel','powerPanel'].forEach((v,i)=>{
  el(v).hidden=i!==tab;btn('step'+i).setAttribute('aria-pressed',String(i===tab))
 })
 view.editing(tab===2?undefined:editScene)
 loom.parts(m,tab===0?partId:'',staged)
 loom.draft(points())
 loom.sync(m,tab===1?draft.id:-1)
 loom.power(m,s,false)
 if(tab===0)fixtureUI()
 if(tab===1)wireUI()
 if(tab===2){text('buildPhase','03   /   ИСПЫТАНИЯ');text('buildAction','Проверка цепей');power()}
 project()
}
btn('undoBuild').onclick=()=>{
 if(tab===2||loom.busy||!history.length)return
 m=restoreBuild(JSON.parse(history.pop()!));save()
 staged=false;partId=nextPart();chooseLead(nextLead());paint()
}
btn('clearBuild').onclick=()=>{if(!loom.busy&&tab!==2)el('confirmBuild').hidden=false}
btn('resetNo').onclick=()=>el('confirmBuild').hidden=true
btn('resetYes').onclick=()=>{
 if(tab===2||loom.busy)return
 const before=JSON.stringify(m)
 m=emptyBuild();remember(before);s=coldStand();staged=false;tab=0;partId=nextPart();chooseLead(0);overview();paint()
}
window.addEventListener('keydown',e=>{
 if(loom.busy||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 if(e.code==='Escape'){
  if(notice)tell('')
  if(tab===0)staged=false
  if(tab===1&&start>=0)chooseLead(draft.id)
  paint()
 }else if(e.code==='Backspace'&&tab===1&&!existing())undoBend()
 else if(e.ctrlKey&&e.code==='KeyZ'){e.preventDefault();btn('undoBuild').click()}
})
window.addEventListener('hashchange',()=>location.reload())
function frame(now:number){
 const dt=Math.min(.1,(now-last)/1000)
 last=now
 if(tab===2){advance(s,dt);power()}
 loom.frame(now)
 if(view.render(dt))project()
 requestAnimationFrame(frame)
}
partId=nextPart();overview();paint()
el('loading').hidden=true
requestAnimationFrame(frame)
