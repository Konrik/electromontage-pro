import {Build,Point,Kit,cable,colors,complete,emptyBuild,gauges,tag,terminate,unfinishedLead} from './mountKit'
import {Loom,MountView} from './panelLoom'
import {Tool} from './wiring'
import {bayProject} from './project'
import {openSheets,sheetActive} from './sheets'
import type {RelayPost} from './relayPlan'

type Camera=[string,number,number,number]
type Context={
 signal:AbortSignal
 canvas:HTMLCanvasElement;el:(id:string)=>HTMLElement;btn:(id:string)=>HTMLButtonElement
 inspect:(id:number)=>void
 text:(id:string,value:string)=>void;build:()=>Build;testing:()=>boolean;results:()=>number;tell:(msg:string)=>void
}
export type Workshop={
 relay?:RelayPost
 groups?:{name:string;first:number}[];branch?:(id:number)=>string
 name:string;hash:string;storage:string;kit:Kit;cameras:[Camera,Camera,Camera];controls:string
 create:(context:Context)=>{view:MountView;locked:()=>string;prepare:()=>void;tick:(loom:Loom,flow:boolean,dt:number)=>void}
}

export function openMount(config:Workshop,visit?:{build:Build;leave:(build:Build)=>void}){
 const previousTitle=document.title,controller=new AbortController(),{signal}=controller
 const el=(id:string)=>document.getElementById(id)!
 const btn=(id:string)=>el(id) as HTMLButtonElement
 const text=(id:string,value:string)=>{if(el(id).textContent!==value)el(id).textContent=value}
 const {storage,kit,cameras,name,hash}=config
 const {leads,fixtures,cut,fresh,lengthMm,mount,ready,restoreBuild,route}=kit
 const history:string[]=[]
 let m:Build=emptyBuild(),saved=true
 if(visit)m=restoreBuild(visit.build)
 else try{m=restoreBuild(JSON.parse(localStorage.getItem(storage)||'null'))}catch{saved=false}
 let tab=0,partId='',staged=false,draft=fresh(0),start=-1,joined=false,flow=true
 let notice='',last=performance.now(),end:0|1=0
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
 el('hud').hidden=el('view').hidden=true
 document.title=name+' · Ручной монтаж'
 document.body.insertAdjacentHTML('beforeend',`
 <main id="sopt" class="manual">
  <div class="dcHead">
   <button id="backStand">← ${visit?'В цех':name}</button>
   <div class="dcTitle"><small>${name} &nbsp; / &nbsp; МАСТЕРСКАЯ</small><h1>Ручной монтаж</h1></div>
   <div class="dcTabs">${taskNames.map((t,i)=>'<button id="step'+i+'">'+t+'</button>').join('')}</div>
   <button id="sheetMount" title="Схемы (B)">Схемы</button>
   <button id="undoBuild" title="Отменить последнее действие">↶ Отменить</button>
  </div>
  <section class="dcStage">
   <div class="dcLesson"><div><small id="buildPhase"></small><strong id="buildAction"></strong></div><div id="dcMission" role="status"></div></div>
   <div class="dcScene">
    <canvas id="dcCanvas" aria-label="Ручной монтаж ${name}"></canvas>
    <div id="mountTarget"></div>
    <div id="mountNotice" role="status"></div>
   </div>
   <div class="dcFoot"><button id="leftView">${cameras[0][0]}</button><button id="allView">${cameras[1][0]}</button><button id="rightView">${cameras[2][0]}</button><button id="focusPart" title="Приблизить выбранную деталь или провод">Приблизить</button><span id="dcHint">Тяни для поворота · Колесо — масштаб · ПКМ — сдвиг</span></div>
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
    <div id="leadGroups"></div>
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
    ${config.controls}
    <button id="dcFlow">Путь тока</button>
   </div>
   <div id="buildSave"></div>
   <button id="clearBuild">Начать заново</button>
   <div id="confirmBuild" hidden>Очистить ручную сборку?<div class="wirePair"><button id="resetYes">Очистить</button><button id="resetNo">Отмена</button></div></div>
  </aside>
 </main>`)

 const canvas=el('dcCanvas') as HTMLCanvasElement
 const test=config.create({canvas,el,btn,text,build:()=>m,testing:()=>tab===2,results,tell,inspect,signal})
 const view=test.view,loom=new Loom(view,canvas,kit)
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
 function camera(i:number){
  const [,x,y,z]=cameras[i]
  view.focus(x,y,z)
 }
 function overview(){camera(1)}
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
 el('leftView').onclick=()=>camera(0)
 el('rightView').onclick=()=>camera(2)
 el('focusPart').onclick=focus
 function leave(){
  if(!visit){location.hash=hash+(location.hash.endsWith('-room')?'-room':'');return}
  if(loom.busy)return tell('Дождись завершения операции')
  const lock=test.locked()
  if(lock)return tell(lock)
  clearTimeout(noticeTimer);controller.abort()
  view.dispose()
  el('sopt').remove()
  document.title=previousTitle
  el('hud').hidden=el('view').hidden=false
  visit.leave(m)
 }
 el('backStand').onclick=leave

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
 function inspect(id:number){
  if(loom.busy)return
  const missing=pins(id).find(p=>!m.mounted.includes(p.unit))
  changeTab(missing?0:1)
  if(tab===2)return
  if(missing)choosePart(missing.unit)
  else {chooseLead(id);paint()}
  focus()
 }
 function changeTab(value:number){
  if(loom.busy)return
  if(value===tab)return
  const lock=test.locked()
  if(lock)return tell(lock)
  if(value===2){
   const issue=unfinishedLead(m)
   if(issue)return tell(issue)
   if(!m.cables.length)return tell('Сначала установи аппараты и подключи провода')

  }
  if(tab===1&&start!==-1)return tell('Закончи текущую трассу или отмени её клавишей Esc')
  if(tab===2||value===2)test.prepare()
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
 btn('dcFlow').onclick=()=>{flow=!flow;test.tick(loom,flow,0)}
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
  text('fixtureCard',!selected?'✓ Все детали на месте':equipment().name+'  ·  '+(equipment().rail||(partId.startsWith('SB')?'Кнопочный пост':partId==='XM1'?'Двигатель M1':'Монтажная панель')))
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
  text('buildPhase','02   /   '+active.mark+(config.branch?'   ·   '+config.branch(id).toUpperCase():''))
  const groups=el('leadGroups')
  groups.replaceChildren()
  config.groups?.forEach(({name,first},i)=>{
   const limit=config.groups![i+1]?.first??leads.length
   const count=m.cables.filter(c=>c.id>=first&&c.id<limit&&complete(c)).length
   const b=document.createElement('button')
   b.textContent=name+' '+count+'/'+(limit-first)
   b.setAttribute('aria-pressed',String(id>=first&&id<limit))
   b.disabled=start>=0
   b.onclick=()=>{
    if(loom.busy)return
    const next=leads.findIndex((_,j)=>{
     const wire=cable(m,j)
     return j>=first&&j<limit&&(!wire||!complete(wire))
    })
    chooseLead(next<0?first:next);paint()
   }
   groups.append(b)
  })
  text('buildAction',p[0].name+' → '+p[1].name)
  text('dcMission',!enabled?'Для этой пары нужны оба канала, '+p[0].unit+' и '+p[1].unit:w?complete(w)?'✓ Провод подключён. Выбери следующую цепь.':'Клик по клемме применяет следующий инструмент. Обработай оба конца.':joined?'Проверь трассу, бирку и сечение. Отрежь провод по месту.':start<0?'Выбери первую клемму в 3D. Нужная пара отмечена оранжевым.':'Кликай по шкафу для изгибов или выбери «По каналам». Затем нажми вторую клемму.')
  list.replaceChildren()
  leads.forEach(({a,b},i)=>{
   const done=cable(m,i)
   list.add(new Option((done?complete(done)?'✓ ':'◐ ':'')+(done?.mark||tag(i))+'  '+a.name+' → '+b.name,String(i)))
  })
  list.value=String(id)
  list.disabled=start>=0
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
  btn('newLead').disabled=start>=0||nextLead()<0||nextLead()===id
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
  markers=[];overlay.replaceChildren()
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
  loom.light(()=>0)
  if(tab===0)fixtureUI()
  if(tab===1)wireUI()
  if(tab===2){text('buildPhase','03   /   ИСПЫТАНИЯ');text('buildAction','Проверка цепей');test.tick(loom,flow,0)}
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
  m=emptyBuild();remember(before);staged=false;tab=0;partId=nextPart();chooseLead(0);overview();paint()
 }
 function drawings(){
  if(loom.busy)return tell('Дождись завершения операции')
  const project=bayProject(config.relay??(hash==='motor'?'motor':'sopt'),kit,m)
  openSheets([project],project.key,{wire:tab===1?draft.id:undefined,
   locate:tab===2||start!==-1||staged?undefined:inspect})
 }
 el('sheetMount').onclick=drawings
 window.addEventListener('keydown',e=>{
  if(sheetActive()||loom.busy||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
  if(e.code==='KeyB'&&!e.repeat)return drawings()
  if(e.code==='Escape'){
   if(visit&&!staged&&start===-1&&!e.repeat)return leave()
   if(tab===2)return
   if(notice)tell('')
   if(tab===0)staged=false
   if(tab===1&&start>=0)chooseLead(draft.id)
   paint()
  }else if(e.code==='Backspace'&&tab===1&&!existing())undoBend()
  else if(e.ctrlKey&&e.code==='KeyZ'){e.preventDefault();btn('undoBuild').click()}
 },{signal})
 if(!visit)window.addEventListener('hashchange',()=>location.reload())
 function frame(now:number){
  if(signal.aborted)return
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  if(tab===2)test.tick(loom,flow,dt)
  loom.frame(now)
  if(view.render(dt))project()
  requestAnimationFrame(frame)
 }
 partId=nextPart();overview();paint()
 el('loading').hidden=true
 requestAnimationFrame(frame)
}
