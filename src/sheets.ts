import {checkRun,Project,Run,endState} from './project'
import {mounting,singleLine,secondary} from './projectSvg'
import {sourceLinks,sourceNote} from './relayRefs'

type Options={
 go?:(post:Project['key'],bench:boolean)=>void
 directory?:()=>void
 locate?:(wire:number)=>void
 wire?:number
}
export const sheetActive=()=>!!document.querySelector('#sheets[open]')
const state=(w:Run)=>w.fitted?checkRun(w)?'review':'pass':'waiting'
const value=(n:number)=>n.toString().replace('.',',')+' мм²'
const tint=(c:string)=>`<i class="ink" style="background:${c}"></i>`
const keyNames=['Монтажная','Однолинейная','Соединения']
function notes(p:Project){
 if(p.relay)return [p.relay.title+' · '+p.relay.section.title,'Событие «'+p.relay.event+'» проверяет выход «'+p.relay.result+'». Межшкафные связи заданы стендом.',sourceNote(p.relay.id)]
 if(p.key==='motor')return ['Силовая цепь свёрнута в одну линию. Макет использует три фазы и отдельный PE.','Стоп SB1 и защита FR1 разрывают цепь катушки KM1. Ветвь KM1 параллельна кнопке пуска SB2.','Номера 13–14 относятся к разным аппаратам. Проверь обозначение перед номером контакта.']
 if(p.key==='sopt')return ['Вводы 1 и 2 переключаются через АВР. Зарядное устройство и батарея работают на общие шины.','На однолинейной схеме прямая и обратная цепи показаны одной линией.','У каждого фидера есть два контакта клеммника. Для первой тройки используется XT1, для второй XT2.']
 return ['Три полюса QF1 питают по одному групповому автомату каждый. Обозначения W совпадают с кабельным журналом.',p.lighting?'Внешние выключатели S1–S3 управляют освещением. Общий возврат идёт на XT4.':'Нейтраль XT4 подготовлена в модели. Для монтажа предусмотрено шесть проводов.','На монтажной схеме выбери аппарат или провод, чтобы сверить клеммы.']
}
function detail(w:Run){
 const c=w.fitted
 return `<div class="wireDetail"><b>${w.label}　${w.from} → ${w.to}</b>
 <div>Проект　${tint(w.color)} ${value(w.gauge)}</div>
 ${c?`<div>Факт　${tint(c.color)} ${value(c.gauge)} · ${c.mm} мм · ${c.mark}</div>
 <div>А · ${endState[c.ends[0]]}　 Б · ${endState[c.ends[1]]}</div>
 <div class="${state(w)}">${c.wrong?'Клемма Б подключена к '+c.wrong:checkRun(w)||'Совпадает с проектом'}</div>`:'<div>Провод ещё не проложен</div>'}</div>`
}

export function openSheets(items:Project[],start:Project['key'],opt:Options={}){
 if(sheetActive())return
 const dialog=document.createElement('dialog')
 dialog.id='sheets';dialog.setAttribute('aria-label','Схемы шкафов')
 document.body.append(dialog)
 let p=items.find(item=>item.key===start)??items[0],page=0,scale=1
 let active=opt.wire??0,part='',issues=false,actual=false
 const get=(sel:string)=>dialog.querySelector<HTMLElement>(sel)!
 const toggle=(attr:string,val:string|number,name:string,on:boolean)=>`<button data-${attr}="${val}" aria-pressed="${on}">${name}</button>`
 function paint(keepScroll=false){
  const scroll=keepScroll?get('.sheetList').scrollTop:0
  const wires=p.wires.filter(w=>(!part||w.units.includes(part))&&(!issues||checkRun(w)))
  const wire=p.wires[active],f=p.parts.find(q=>q.id===part)
  const done=p.wires.filter(w=>!checkRun(w)).length
  const count=p.parts.filter(q=>q.fitted).length
  const titles=p.relay?[...keyNames,'Цепи']:keyNames
  const art=page===3?secondary(p,active):page===1?singleLine(p):mounting(p,wire,part,actual)
  const intro=page===3?'Нажми на цепь для сверки клемм':page===1?'Условные обозначения стенда':part?part+' · '+f?.name:'Зелёный — установлено · Оранжевый — выбор'
  dialog.innerHTML=`<div class="sheetTop">
   <div><small>УЧЕБНЫЙ ПРОЕКТ</small><strong>${p.name}　/　Лист 0${page+1}</strong></div>
   <div class="sheetSwitch">${items.length>1?items.map(item=>toggle('pick',item.key,item.name,item===p)).join(''):''}${opt.directory?'<button data-op="directory">Шкафы РЗА</button>':''}</div>
   <button data-op="close" aria-label="Закрыть схемы">✕</button></div>
   <div class="sheetTabs">${titles.map((label,i)=>toggle('page',i,label,page===i)).join('')}
    <span>${count} / ${p.parts.length} деталей　·　${done} / ${p.wires.length} по проекту</span></div>
   <div class="sheetBody ${page===2?'register':''}">
    <div class="pageArea">
    ${page===2?`<div class="paper tablePaper"><table><thead><tr><th>Бирка</th><th>Клемма А</th><th>Клемма Б</th><th>Проект</th><th>Проверка</th></tr></thead><tbody>
     ${wires.map(w=>`<tr data-wire="${w.id}" class="${w.id===active?'picked':''}"><td><button data-wire="${w.id}">${w.label}</button></td><td>${w.from}</td><td>${w.to}</td><td>${tint(w.color)} ${value(w.gauge)}</td><td class="${state(w)}">${checkRun(w)||'Готово'}</td></tr>`).join('')}
     </tbody></table>${!wires.length?'<p>Нет соединений для выбранного фильтра.</p>':''}</div>`:
    `<div class="paper"><svg role="img" aria-label="${titles[page]} схема ${p.name}" viewBox="0 0 840 492" style="width:${scale*100}%;height:${scale*100}%">${art}</svg></div>
    <div class="drawingFoot"><span>${intro}</span><button data-op="less" aria-label="Уменьшить">−</button><button data-op="fit">${Math.round(scale*100)}%</button><button data-op="more" aria-label="Увеличить">+</button></div>`}
    </div>
    <div class="sheetSide">
    <div class="sheetList">
     ${p.relay?sourceLinks(p.relay.id):''}
     ${page===1?`<h3>Как читать схему</h3>${notes(p).map(t=>'<p>'+t+'</p>').join('')}<button data-page="2">Открыть таблицу соединений</button>`:
     `${wire?detail(wire):f?`<h3>${f.id} · ${f.name}</h3><p>${f.rail?'Основание '+f.rail+' · ':''}${f.fitted?'Установлено':'Ожидает установки'}</p>`:''}
     ${wire?.fitted&&page===0?`<div class="sheetFilters">${toggle('op','design','По проекту',!actual)}${toggle('op','actual','Моя трасса',actual)}</div>`:''}
     ${opt.locate&&wire?'<button data-op="locate" class="sheetJump">Показать в 3D →</button>':''}
     ${page>=2?`<button data-page="0">Показать на монтажной схеме</button>`:''}
     ${page!==3?`<div class="sheetFilters">${toggle('op','all','Все',!issues&&!part)}${toggle('op','check','К проверке',issues)}</div>`:''}
     ${page===0?wires.map(w=>`<button class="sheetRun" data-wire="${w.id}" aria-pressed="${w.id===active}"><b class="${state(w)}">${w.label}</b> ${w.from} → ${w.to}</button>`).join(''):''}
     <h3>Спецификация　${count} / ${p.parts.length}</h3>
     ${p.parts.map(q=>`<button class="sheetPart" data-part="${q.id}" aria-pressed="${part===q.id}"><b class="${q.fitted?'pass':''}">${q.fitted?'✓ ':''}${q.id}</b>${q.name}</button>`).join('')}`}
    </div>
    ${opt.go?'<div class="sheetGo"><button data-op="desk">К верстаку</button><button data-op="panel">К шкафу</button></div>':''}
    </div>
   </div>
   <div class="sheetEnd"><span>Учебная модель игры · Условные обозначения и сечения относятся к стенду</span><span>Esc　Закрыть</span></div>`
  get('.sheetList').scrollTop=scroll
 }
 dialog.onclick=e=>{
  const btn=(e.target as Element).closest<HTMLElement>('[data-op],[data-pick],[data-page],[data-wire],[data-part]')
  if(!btn)return
  const d=btn.dataset,op=d.op
  if(op==='close')return dialog.close()
  if(op==='directory'){dialog.close();opt.directory?.();return}
  if(op==='panel'||op==='desk'){dialog.close();opt.go?.(p.key,op==='desk');return}
  if(op==='locate'){dialog.close();opt.locate?.(active);return}
  if(op==='more'||op==='less'||op==='fit'){
   scale=op==='fit'?1:Math.max(1,Math.min(3,scale+(op==='less'?-.5:.5)))
   const svg=get('svg')
   svg.style.width=svg.style.height=scale*100+'%';get('[data-op="fit"]').textContent=Math.round(scale*100)+'%'
   return
  }
  const paper=dialog.querySelector('.tablePaper'),y=paper?.scrollTop
  if(op==='actual'||op==='design')actual=op==='actual'
  if(d.pick){p=items.find(item=>item.key===d.pick)!;active=0;part='';issues=false;scale=1}
  if(d.page!==undefined){page=Number(d.page);scale=1;if(page===2)part=''}
  if(d.part){part=d.part===part?'':d.part;active=-1;issues=false;page=0}
  if(d.wire!==undefined){active=Number(d.wire);part=''}
  if(op==='all'||op==='check'){
   issues=op==='check'&&!issues;part=''
   active=issues?p.wires.findIndex(w=>checkRun(w)!==''):0
  }
  paint(d.wire!==undefined&&page===0)
  if(y&&d.wire!==undefined)get('.tablePaper').scrollTop=y
 }
 dialog.onkeydown=e=>e.stopPropagation()
 dialog.onclose=()=>dialog.remove()
 paint();dialog.showModal()
}
