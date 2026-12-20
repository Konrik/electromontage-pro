import {orders,checks,conforms,countChecks,rating,rejection,timer} from './orders'
import {Session} from './session'
import {zones,presets,loadPaths} from './flow'
import {catalog,kinds,mark,score,total} from './kit'
import {jobs,connected,measured,pathOf,colors,complete,dest} from './wiring'
import type {World} from './world'
const el=(id:string)=>document.getElementById(id)!
const icon=(ok:boolean)=>ok?'<i class="pass">✓</i>':'<i class="empty">·</i>'
const num=(i:number)=>String(i+1).padStart(2,'0')
function drawing(w:World,line:number,session:Session){
 const pole=(id:number,x:number,y:number)=>`<g transform="translate(${x} ${y})"><path d="M0 -24V-13M0 13L-16 -12M0 13V25"/><circle r="2.6" cy="-13"/><circle r="2.6" cy="13"/>${id?'<text x="17" y="5">QF'+id+'</text>':''}</g>`
 return `<div class="print">
 <div class="drawingLabel">${session.cabinet} &nbsp; / &nbsp; Э3 &nbsp; · &nbsp; Схема стенда</div>
 <svg role="img" aria-label="Цепи от вводного автомата через групповые автоматы к XT1, XT2, XT3" viewBox="0 0 438 336">
 <rect x="55" y="43" width="241" height="54" rx="3" stroke-dasharray="4 5" stroke="#647e90"/>
 <path d="M58 70H270" stroke="#647e90" stroke-dasharray="7 5"/>
 <text x="48" y="74" text-anchor="end">QF1</text>
 ${[0,1,2].map(i=>`<g transform="translate(${80+i*96} 0)" style="opacity:${line===-1||line===i?1:.27}" stroke="${['#fbac5d','#52dfcd','#c3a3ff'][i]}">
 <text y="24" text-anchor="middle">L${i+1}</text><path d="M0 30V46M0 95V153M0 202V284"/>
 ${pole(0,0,70)}${pole(i+2,0,177)}
 <text x="9" y="128">W0${i+4}</text><text x="9" y="250">W0${i+1}</text>
 <circle cy="292" r="8"/><text text-anchor="middle" y="324">XT${i+1}</text></g>`).join('')}
 <g transform="translate(377 0)" stroke="#83c8ff"><path d="M0 30V284"/><circle cy="292" r="8"/><text y="24" text-anchor="middle">N</text><text y="324" text-anchor="middle">XT4</text></g>
 </svg>
 <div class="lineFilters">${['Все линии','L1','L2','L3'].map((t,i)=>`<button data-line="${i-1}" class="${line===i-1?'lit':''}">${t}</button>`).join('')}</div></div>
 <div class="docCol"><h3>Соединения по проекту</h3>
 ${[3,0,4,1,5,2].filter(k=>line===-1||k%3===line).map(k=>{
  const j=jobs[k],q=w.wires.find(c=>c.id===k),ok=q&&complete(q)&&dest(q)===k
  return `<div class="regRow">${icon(!!ok)}<b>${j.label}</b><span>${j.a.tag} → ${j.b.tag}</span><small class="length"><u style="background:${q?colors[q.color]:'#728493'}"></u> ${q?Math.round(1000*measured(pathOf(q)))+' мм':'—'}</small></div>`
 }).join('')}
 ${session.lighting?'<h3>Освещение · внешние цепи</h3>'+zones.map((name,i)=>'<div class="regRow"><b>XT'+(i+1)+'</b> → S'+(i+1)+' → '+name+' → XT4 · N</div>').join(''):''}
 <h3>Комплект · ${score(w.parts)} / ${total}</h3>
 ${kinds.map(k=>{const n=w.parts.filter(p=>p.kind===k&&mark(p)).length;return `<div class="regRow">${icon(n===catalog[k].qty)}<span>${catalog[k].name}</span><b>${n} / ${catalog[k].qty}</b></div>`}).join('')}
 <p>Длина указана по трассе в модели. На схеме показаны только игровые цепи щита.</p></div>`
}
function lightingReport(s:Session){
 const paths=loadPaths(s.world,s.switches)
 return `<div class="docCol"><h3>ЩО-01 · Задания освещения</h3>
 ${presets.map((p,i)=>`<div class="regRow">${icon(!!(s.completedLights&(1<<i)))}<b>${p.name}</b></div>
 <p>${zones.filter((_,j)=>p.mask&(1<<j)).join(' + ')}</p>`).join('')}
 <p>Выбери задание в испытаниях. Оставь свет в указанных зонах и нажми «Сдать задание» под мультиметром.</p></div>
 <div class="docCol"><h3>Свет в цехе · ${paths.length} / 3</h3>
 ${zones.map((name,i)=>`<div class="regRow">${icon(paths.some(p=>p.output===i))}<b>XT${i+1} → S${i+1}</b><span>${name}</span></div>`).join('')}
 <p>Индикаторы XT показывают напряжение на клеммах. Светильники подключены через отдельные выключатели S1–S3.</p></div>`
}
function protocol(w:World){
 const t=w.task,ok=t.result>0,error=rejection(w)
 return `<div class="docCol"><h3>Протокол · ${countChecks(t)} / 5</h3>
 ${checks.map((c,i)=>`<div class="regRow">${icon(!!(t.reads&(1<<i)))}<b>${c.mode==='beep'?'Ω':'V ~'}</b><span>${c.name}</span><b>${c.value.replace('.',',')} ${c.unit}</b></div>`).join('')}
 <p>На вкладке «Испытания» выбери режим, установи два щупа и нажми «Записать замер». Прозвонка доступна только при снятом питании. Если изменить монтаж, замеры сбросятся.</p>
 <h3>Проверка проекта</h3>
 <div class="regRow">${icon(score(w.parts)===total)}<span>Аппараты и крепёж</span><b>${score(w.parts)} / 14</b></div>
 <div class="regRow">${icon(conforms(w))}<span>Проводка и схема</span><b>${connected(w)} / 6</b></div>
 <div class="regRow">${icon(!w.power.feed)}<span>Питание снято</span></div></div>
 <div class="report ${ok?'passed':''}">
 <small>${ok?'ЩИТ ПРИНЯТ':'ПРЕДВАРИТЕЛЬНАЯ ОЦЕНКА'}</small><div class="grade">${t.result||rating(t)}<span> / 100</span></div>
 <h2>№ ${num(t.id)} · ${orders[t.id][0]}</h2>
 <div class="regRow"><span>Время работы</span><b class="clock">${timer(t)}</b></div>
 <div class="regRow"><span>Срабатываний защиты</span><b>${t.trips} × −10</b></div>
 <div class="regRow"><span>Списано проводов</span><b>${t.waste} × −2</b></div>
 <div class="regRow"><span>Игроков при сдаче</span><b>${t.team||'—'}</b></div>
 <p>${ok?'Протокол закрыт. Изменения монтажа откроют его снова. Лучший результат сохранится.':error||'Замеры собраны. Щит готов к сдаче.'}</p>
 ${ok?'<button class="solid" id="exportReport">Скачать протокол</button>':'<button class="solid" id="accept" '+(error?'disabled':'')+'>Сдать щит</button>'}</div>`
}
function exportReport(w:World){
 if(!w.task.result)return
 const t=w.task
 const content=['ЭЛЕКТРОМОНТАЖ PRO 1.1   /   Мастерская 01','Игровой протокол. Для реального оборудования недействителен.',
  'Наряд № '+num(t.id)+'  —  '+orders[t.id][0],'ЩР-01 принят   •   '+t.result+'/100    •    '+timer(t),
  'Игроков при сдаче '+t.team+'    Срабатываний защиты '+t.trips+'    Списано проводов '+t.waste,'',
  ...checks.map(c=>c.name+'    '+c.value.replace('.',',')+' '+c.unit),'',
  ...w.wires.map(c=>[c.label,jobs[c.id].a.tag+' → '+jobs[c.id].b.tag,c.size+' мм²',Math.round(1000*measured(pathOf(c)))+' мм'].join('    '))]
 const link=document.createElement('a')
 link.download='ЩР-01_протокол_'+num(t.id)+'.txt'
 link.href=URL.createObjectURL(new Blob(['\uFEFF',content.join('\r\n')],{type:'text/plain;charset=utf-8'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
export class Journal{
 private modal=el('journal') as HTMLDialogElement
 private page=0
 private line=-1
 private reset=false
 private stamp=''
 private clock=''
 constructor(private session:Session,private freeze:()=>void,private resume:()=>void){
  el('bookOpen').onclick=()=>this.open()
  el('bookStation').onclick=()=>this.open(1)
  this.modal.oncancel=e=>{e.preventDefault();this.close()}
  this.modal.onclick=e=>{
   const b=(e.target as HTMLElement).closest('button')
   if(e.target===this.modal)return this.close()
   if(!b)return
   const w=session.world
   if(b.id==='docBack')return this.close()
   if(b.dataset.tab){this.page=Number(b.dataset.tab);this.reset=false}
   if(b.dataset.line)this.line=Number(b.dataset.line)
   if(b.dataset.order){
    const id=Number(b.dataset.order)
    session.send({kind:'order',id,rev:w.rev,restart:false})
    this.reset=false;this.line=-1
   }
   if(b.id==='restartOrder')this.reset=true
   if(b.id==='cancelRestart')this.reset=false
   if(b.id==='resetOrder'){
    this.reset=false
    session.send({kind:'order',id:w.task.id,rev:w.rev,restart:true})
   }
   if(b.id==='accept')session.send({kind:'accept',rev:w.rev})
   if(b.id==='exportReport')exportReport(w)
   if(b.id==='doQuick'||b.id==='doTest'){
    this.close();el(b.id==='doTest'?'testQuick':'quick').click();return
   }
   this.render()
  }
 }
 get active(){return this.modal.open}
 open(page=0){
  if(this.active)return
  this.freeze();this.page=page;this.reset=false;this.line=-1
  this.render();this.modal.showModal()
 }
 close(){if(this.active){this.modal.close();this.resume()}}
 step(){
  if(!this.active)return
  const w=this.session.world
  if(this.stamp!==[w.rev,Object.keys(w.players),this.session.id].join(':'))this.render()
  const now=timer(w.task)
  if(now!==this.clock){this.clock=now;this.modal.querySelectorAll('.clock').forEach(b=>b.textContent=now)}
 }
 private render(){
  const s=this.session,w=s.world,t=w.task,lead=Object.keys(w.players)[0]===s.id,order=orders[t.id]
  const blocked=!lead||w.power.feed||s.connecting
  const status=s.practice?'Практика':s.cloud?'Онлайн':s.vpn?'Radmin VPN':s.personal?'Личная мастерская':s.online?'Общая мастерская':'Без сохранения'
  this.stamp=[w.rev,Object.keys(w.players),s.id].join(':')
  let body=''
  if(!this.page){
   if(s.practice)body=`<div class="practiceSheet"><h2>Личный стенд</h2><p>Здесь можно пробовать инструменты и моделировать ошибки. Для прохождения нарядов вернись в мастерскую.</p><button id="doQuick" class="solid">${el('quickLabel').textContent}</button>${s.lab?'':'<button id="doTest">Испытания щита</button>'}</div>`
   else body=`<div class="orderList">${orders.map(([title,tag],i)=>`<button data-order="${i}" class="order ${i===t.id?'current':''}" ${blocked||i===t.id?'disabled':''}>
   <strong>${num(i)}</strong><span><small>${tag}</small>${title}</span><b>${w.best[i]?'✓ '+w.best[i]:i===t.id?'В работе':'›'}</b></button>`).join('')}</div>
   <div class="brief"><small>НАРЯД № ${num(t.id)} &nbsp; / &nbsp; ЩР-01</small><h2>${order[0]}</h2><p>${order[2]}</p>
    <div class="regRow">${icon(score(w.parts)===total)}<span>Монтаж по чертежу</span><b>${score(w.parts)} / 14</b></div>
    <div class="regRow">${icon(conforms(w))}<span>Подключено проводов</span><b>${connected(w)} / 6</b></div>
    <div class="regRow">${icon(t.reads===31)}<span>Записано замеров</span><b>${countChecks(t)} / 5</b></div>
    <button class="solid" id="docBack">${t.result?'Вернуться в цех':'Продолжить работу'}　→</button>
    <p class="remark">${!lead?'Наряды меняет первый игрок комнаты.':w.power.feed?'Сними напряжение, чтобы сменить наряд.':'Нажми на другой наряд для перехода. Сборки сохраняются отдельно. Детали из рук всей команды вернутся на верстак.'}</p>
    ${!blocked?this.reset?'<div class="restart">Сбросить текущий наряд для всех и начать заново?<div><button id="resetOrder">Сбросить</button><button id="cancelRestart">Отмена</button></div></div>':'<button id="restartOrder">↻　Начать наряд заново</button>':''}
   </div>`
  }else body=this.page===1?drawing(w,this.line,s):s.lighting?lightingReport(s):protocol(w)
  this.modal.innerHTML=`<div class="folio"><div class="docHead"><div><small>ЭМ　 /　 МАСТЕРСКАЯ 01</small><h2>Журнал работ</h2></div>
   <div class="docTabs">${['Наряды','Чертёж','Приёмка'].map((t,i)=>`<button data-tab="${i}" class="${this.page===i?'lit':''}">${t}</button>`).join('')}</div>
   <button id="docClose" aria-label="Закрыть журнал">×</button></div>
   <div class="docBody sheet${this.page}">${body}</div>
   <div class="docFoot"><span>${status} · ${Object.keys(w.players).length} / 4</span><span>${s.practice?'Стенд':order[0]}　 /　 <b class="clock">${timer(t)}</b></span><span>J　 /　 Esc</span></div></div>`
  el('docClose').onclick=()=>this.close()
 }
}
