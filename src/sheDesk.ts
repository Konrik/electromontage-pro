import {Build,Point,colors,gauges,terminate,complete,cable,tag} from './mountKit'
import {label,parts,partById,pages,wires,optional,sheKit,guide,sheName,sheKey,status,Part} from './sheKit'
import {sheView} from './sheModel'
import {reference} from './relayRefs'
import {purpose} from './sheTerminals'
import {openBench} from './sheBench'

const modes={part:'Аппараты',wire:'Провода',audit:'Проверка',test:'Испытания',front:'Фасад'}
type Mode=keyof typeof modes
const tools=['Зачистить','Обжать','Затянуть','Готово']
const button=(op:string,title:string,active=false,extra='')=>
 `<button data-do="${op}" class="${active?'sheMain':''}" ${extra}>${title}</button>`
const ref=(page:number)=>`<a href="${reference('t').url}#page=${page}" target="_blank" rel="noopener noreferrer">Э3 · Лист ${page} ↗</a>`
const code=(id:number)=>label(wires[id].a)+' → '+label(wires[id].b)
function note(page:number){
 if(page===10)return 'С мостами по л. 17 и блоком КУ. У SA36 нет мостов 2–3 и 6–7.'
 if(page===15)return 'UE1–6 устанавливаются на TTL попарно. Вариант без МЭК 61850. Внешняя линия RS-485 на Э3 не задана.'
 if(page>15)return 'Зажимы ставятся по одному, включая свободные. Затем установи мосты.'
 return 'Выбери деталь и нажми на её место в шкафу.'
}

export function openShe(m:Build,leave:()=>void){
 const root=document.createElement('dialog')
 root.id='she'
 root.setAttribute('aria-label',sheName+' · ручной монтаж')
 root.innerHTML=`<div class="sheTop"><div><small>РЗА　 /　 ТРАНСФОРМАТОР</small><b>${sheName}</b></div>
  <div class="sheModes">${Object.entries(modes).map(([key,v])=>button(key,v)).join('')}</div>
  <div class="sheScore"></div>${button('exit','В цех　×')}</div>
  <div class="sheBody"><div class="sheSide">
   <div class="sheHead"><small>ЭКРА.656453.162　 /　 Э3</small>
   <select aria-label="Лист схемы" class="sheSheet"></select><div class="sheLinks"></div>
   <input type="search" placeholder="Поиск по шкафу · SG1, X:33…" aria-label="Поиск по шкафу"></div>
   <div class="sheList"></div></div>
   <div class="sheArea"><div class="sheStage"><canvas></canvas><div class="sheMarks"></div>
    <div class="sheNav">${button('home','Общий вид')}${button('locate','К детали')}${button('less','−')}${button('more','+')}${button('hide','Скрыть жгут')}</div>
    <div class="sheLegend">ЛКМ · сдвиг　 ПКМ · поворот　 Колесо · масштаб</div>
   </div><div class="sheTask"></div></div>
  </div>`
 document.body.append(root);root.showModal()
 const el=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
 const list=el('.sheList'),panel=el('.sheTask'),canvas=el<HTMLCanvasElement>('canvas'),marks=el('.sheMarks')
 const select=el<HTMLSelectElement>('select'),search=el<HTMLInputElement>('input')
 let mode:Mode='part',page=1,part=parts[0],id=0,phase=0,placed=false,hide=false
 let draft=sheKit.fresh(id),message='',failed=false,visibleParts:Part[]=[],visibleWires:number[]=[],manual=false
 const info=()=>pages[page-1]
 const mounted=(p:Part)=>m.mounted.includes(p.id)
 const current=()=>cable(m,id)
 const view=sheView(canvas,markers)
 let bench:ReturnType<typeof openBench>|undefined
 function save(){
  try{localStorage.setItem(sheKey,JSON.stringify(m));failed=false}catch{failed=true}
 }
 function choosePart(p:Part){
  part=p;placed=false;mode='part';message=''
 }
 function chooseWire(i:number){
  id=i;phase=0;draft=sheKit.fresh(id);mode='wire';message=''
 }
 function start(next:Mode){
  if(bench?.powered())return
  bench?.close();bench=undefined
  mode=next;placed=false;phase=0;message='';search.value=''
  if(mode==='test'){
   marks.innerHTML=''
   root.querySelectorAll<HTMLButtonElement>('.sheModes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.do==='test')))
   view.home()
   bench=openBench(root,view,m,()=>{start('audit');update(true)})
   return
  }
  if(next==='part')choosePart(info().list.find(p=>!mounted(p))??info().list[0])
  if(next==='wire'){
   const ids=info().ids
   if(!ids.length){start('part');return}
   const todo=ids.filter(j=>!statusDone(j))
   chooseWire(todo.find(j=>cable(m,j))??todo.find(j=>sheKit.ready(m,j))??todo[0]??ids[0])
  }
  if(next==='front')view.front()
  else view.home()
 }
 function statusDone(i:number){const c=cable(m,i);return c&&complete(c)}
 function markers(){
  if(bench)return bench.project()
  const targets:{at:Point;op:string;text:string;active:boolean}[]=[]
  if(mode==='part'&&!mounted(part))targets.push({at:part.center,op:'seat',text:placed?'✓':'+',active:true})
  if(mode==='wire'&&(!manual||current())){
   const c=current(),w=wires[id]
   for(const [i,p] of [w.a,w.b].entries())if(m.mounted.includes(p.unit))
    targets.push({at:p.at,op:i?'b':'a',text:i?'Б':'А',active:c?c.ends[i]<3:i===phase})
  }
  const pts=targets.map(t=>view.screen(t.at)),close=pts.length===2&&Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])<58
  const html=targets.map((t,i)=>{
   const [x,y]=pts[i],dy=close?(i===0?-29:29):0
   return `<button data-do="${t.op}" aria-label="${t.op==='seat'?part.id:label(i?wires[id].b:wires[id].a)}" style="left:${x}px;top:${y+dy}px" class="${t.active?'now':''}">${t.text}${close?`<i style="top:${i?'-15px':'28px'}"></i>`:''}</button>`
  }).join('')
  if(marks.innerHTML!==html)marks.innerHTML=html
 }
 function showScene(){
  const item=mode==='part'?part:undefined
  const preview=mode==='wire'?(current()??(phase?draft:undefined)):undefined
  const display=mode==='part'&&placed?{...m,mounted:[...m.mounted,part.id]}:m
  view.show(display,item,preview,mode,mode==='wire'?id:-1,hide)
 }
 function focus(){
  if(mode==='wire')view.wire(id)
  else if(mode==='part')view.locate(part)
  else if(mode==='front')view.front()
  else view.home()
 }
 function catalogue(scroll=false){
  const s=status(m),q=search.value.trim().toUpperCase()
  const invalid=m.cables.filter(c=>c.mark!==tag(c.id)||c.color!==wires[c.id].color||c.gauge!==wires[c.id].gauge)
  el('.sheScore').innerHTML=`<b>${s.count} / ${s.total}</b><small>${failed?'СБОЙ СОХРАНЕНИЯ':'ЛИЧНАЯ СБОРКА'}</small>`
  select.innerHTML=pages.map((p,i)=>`<option value="${p.page}" ${p.page===page?'selected':''}>${String(p.page).padStart(2,'0')}　${p.title}　${s.progress[i].value===s.progress[i].total?'✓':''}</option>`).join('')
  el('.sheLinks').innerHTML=ref(page)+`<span>Лист　${s.progress[page-1].value} / ${s.progress[page-1].total}</span>`
  root.querySelectorAll<HTMLButtonElement>('.sheModes button').forEach(b=>{
   b.setAttribute('aria-pressed',String(b.dataset.do===mode))
   b.disabled=b.dataset.do==='wire'&&!info().ids.length
  })
  search.hidden=mode==='audit'||mode==='front'
  el('[data-do=hide]').textContent=hide?'Показать жгут':'Скрыть жгут'
  el('[data-do=hide]').hidden=mode==='front'
  el('[data-do=locate]').textContent=mode==='wire'?'К проводу':mode==='part'?'К детали':'По центру'
  if(mode==='part'){
   visibleParts=q?parts.filter(p=>(p.id+' '+p.name).toUpperCase().includes(q)):info().list
   list.innerHTML=visibleParts.map(p=>`<button data-part="${p.id}" aria-pressed="${part===p}"><b>${p.id}</b><span>${p.name}${optional(p.id)?' · опция':''}</span><i>${mounted(p)?'✓':'○'}</i></button>`).join('')
  }else if(mode==='wire'){
   visibleWires=q?wires.map((_,j)=>j).filter(j=>[tag(j),code(j),purpose(wires[j].a.unit),purpose(wires[j].b.unit)].join(' ').toUpperCase().includes(q)):info().ids
   list.innerHTML=visibleWires.map(i=>`<button data-wire="${i}" aria-pressed="${i===id}"><b>${tag(i)}</b><span>${code(i)}</span><i>${s.connected.has(i)?'✓':cable(m,i)?'◐':sheKit.ready(m,i)?'○':'·'}</i></button>`).join('')
  }else{
   list.innerHTML=pages.map((p,i)=>{
    const {value,total}=s.progress[i]
    return `<button data-jump="${i+1}"><b>${String(i+1).padStart(2,'0')}</b><span>${p.title}</span><i>${value===total?'✓':value+'/'+total}</i></button>`
   }).join('')
   const fix=parts.find(p=>!mounted(p)),loose=m.cables.find(c=>!complete(c))
   const next=wires.findIndex((_,j)=>!s.connected.has(j))
   panel.innerHTML=mode==='front'?
    `<h3>Вид со стороны двери</h3><p>Установлено ${m.mounted.length} из ${parts.length} позиций. Для доступа к контактам выбери «Провода».</p>
     <p>Расширенное учебное исполнение. Развёртка, внутренняя компоновка и трассы условны. Для реального монтажа нужна рабочая документация.</p>`:
    `<h3>${fix||next>=0?'Монтаж не завершён':invalid.length?'Проверь спецификацию':'Учебный монтаж завершён'}</h3>
     <p>Детали　${s.done.size} / ${parts.length}　　Закреплены с двух сторон　${s.connected.size} / ${wires.length}　　Расхождения с заданием　${invalid.length}</p>
     <div class="sheRow">${!fix&&next<0&&!invalid.length?button('test','К испытаниям',true):''}${fix?button('missing','Установить '+fix.id):''}${next>=0?button('loose','Подключить '+tag(loose?.id??next)):''}
     ${invalid.length?button('review','Цвет, бирка или сечение · '+tag(invalid[0].id)):''}</div>
     <p>Проверка комплектности и подключений по модели. Общие детали учитываются на нескольких листах. Реальная защита не испытывается.</p>`
  }
  if(!list.children.length)list.innerHTML='<p>Совпадений нет</p>'
  if(scroll)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 function pinAction(i:number){
  const c=current(),pin=i?wires[id].b:wires[id].a,stage=c?.ends[i]
  const text=stage===undefined?(i?'Б':'А'):tools[stage]
  return `<div class="sheEnd">${button(i?'zoomB':'zoomA',(i?'Б　':'А　')+label(pin))}${manual&&!c?'':button(i?'b':'a',text,stage===undefined?phase===i:stage<3,stage===3?'disabled':'')}</div>`
 }
 function work(){
  if(mode==='part'){
   const installed=mounted(part),needs=part.needs.filter(id=>!m.mounted.includes(id))
   const links=wires.flatMap((w,i)=>w.a.unit===part.id||w.b.unit===part.id?[i]:[])
   panel.innerHTML=`<div class="sheRow"><h3>${part.id}　${part.name}</h3>${optional(part.id)?'<small>ОПЦИЯ</small>':''}
    <span>${installed?'Установлено':placed?'На месте':'Из комплекта'}</span></div>
    <p>${message|| (needs.length?'Нужны опоры или детали　'+needs.join(', '):installed?
     (links.length?'Подключения по Э3 · '+links.length:'Отдельных проводов по Э3 нет'):placed?'Закрепи деталь на месте.':note(page))}</p>
    <div class="sheRow">${installed?button('unseat','Снять'):needs.length?button('need','К '+needs[0],true):button('seat',placed?'Закрепить':'Поставить '+part.id,true)}
     ${placed?button('cancel','Отмена'):button('next','Следующая →')}
     ${links.length?`<select aria-label="Связи детали" class="sheConnections"><option value="">К проводам · ${links.length}</option>${links.map(j=>`<option value="${j}">Л. ${wires[j].page}　${tag(j)} · ${code(j)}</option>`).join('')}</select>`:''}
     ${part.kind==='bridge'?'<span>'+part.needs[0]+' ↔ '+part.needs.at(-1)+'</span>':''}</div>`
   const linksBox=root.querySelector<HTMLSelectElement>('.sheConnections')
   if(linksBox)linksBox.onchange=()=>{if(linksBox.value!=='')goWire(+linksBox.value)}
  }
  if(mode==='wire'){
   const w=wires[id],c=current(),ready=sheKit.ready(m,id),wire=c??draft
   const missing=['КК1','КК2',w.a.unit,w.b.unit].filter(k=>!m.mounted.includes(k))
   const help=c?complete(c)?'Оба конца закреплены.':'Нажимай на А и Б для работы инструментом.':
    phase===0?manual?'Приблизь А по её адресу и нажми на нужный контакт в 3D.':'Выбери точку А.':phase===1?'Добавь изгибы кликами в 3D или выбери короб. Затем нажми Б.':'Проверь длину и отрежь провод.'
   panel.innerHTML=`<div class="sheRow"><h3>${tag(id)}　${purpose(w.a.unit)||purpose(w.b.unit)}</h3><span>Задание　<i style="background:${colors[w.color]}"></i> ${w.gauge} мм²</span>
    <span>${phase||c?sheKit.lengthMm(wire)+' мм　·　'+wire.via.length+' изг.':''}</span>
    ${button('next','Дальше →')}</div>
    <p>${message||(missing.length?'Сначала установи　'+missing.join(', '):help)}</p>
    <div class="sheRow">${pinAction(0)}${pinAction(1)}${c?'':button('manual',manual?'Включить метки':'Без подсказок')}</div>
    <div class="sheRow">${missing.length?button('needWire','К '+missing[0],true):c?
      `<span><i style="background:${colors[c.color]}"></i> ${c.mark} · ${c.gauge} мм²</span>${button('remove','Демонтировать')}`:
      `<input aria-label="Бирка" maxlength="12" class="sheMark" value="${wire.mark}">
      <select aria-label="Сечение" class="sheGauge">${gauges.map(v=>`<option ${v===wire.gauge?'selected':''} value="${v}">${v} мм²</option>`).join('')}</select>
      <select aria-label="Цвет" class="sheColor" style="color:${colors[wire.color]}">${colors.map((v,j)=>`<option ${j===wire.color?'selected':''} style="color:${v}" value="${j}">⬤　${['Красный','Синий','Жёлтый','Фиолетовый','Зелёный','Белый','Чёрный'][j]}</option>`).join('')}</select>
      ${phase===1?button('guide','По коробу',true):''}${phase?button('undo','↶ Назад'):''}${phase===2?button('cut','Отрезать',true):''}`}
    </div>`
   if(!c&&ready&&!missing.length){
    const field=el<HTMLInputElement>('.sheMark'),color=el<HTMLSelectElement>('.sheColor')
    field.oninput=()=>{draft.mark=field.value=field.value.replace(/[^-А-Яа-яЁёA-Za-z0-9_]/g,'')}
    el<HTMLSelectElement>('.sheGauge').onchange=e=>{draft.gauge=+(e.target as HTMLSelectElement).value;showScene()}
    color.onchange=()=>{draft.color=+color.value;color.style.color=colors[draft.color];showScene()}
   }
  }
 }
 function update(scroll=false){if(!bench){catalogue(scroll);work();showScene()}}
 function goWire(i:number){
  search.value='';page=wires[i].page;chooseWire(i);view.wire(i);update(true)
 }
 function goPart(key:string){
  search.value='';const p=partById.get(key)!
  if(!info().list.includes(p))page=p.page
  choosePart(p);view.locate(p);update(true)
 }
 function next(){
  if(mode==='part'){
   const arr=visibleParts.length?visibleParts:info().list,i=arr.indexOf(part)
   const p=[...arr.slice(i+1),...arr.slice(0,i+1)].find(p=>!mounted(p))
   if(p){choosePart(p);view.locate(p)}
   else if(info().ids.length)start('wire')
   else start('audit')
  }else{
   const arr=visibleWires.length?visibleWires:info().ids,i=arr.indexOf(id)
   const todo=[...arr.slice(i+1),...arr.slice(0,i+1)].filter(j=>!statusDone(j))
   if(!todo.length){start('audit');return}
   chooseWire(todo.find(j=>sheKit.ready(m,j))??todo[0]);page=wires[id].page;view.wire(id)
  }
 }
 function seat(){
  const trial:Build={mounted:m.mounted.slice(),cables:m.cables}
  message=sheKit.mount(placed?m:trial,part.id)
  if(message)return
  if(placed){placed=false;save();next()}
  else placed=true
 }
 function end(i:0|1){
  const c=current()
  if(c){
   const step=c.ends[i]
   message=terminate(c,i,['strip','press','driver'][c.ends[i]])
   if(!message){
    view.act((['strip','press','driver'] as const)[step],(i?wires[id].b:wires[id].a).at)
    save()
   }
  }else if(!sheKit.ready(m,id)||!['КК1','КК2'].every(k=>m.mounted.includes(k)))message='Сначала установи недостающие детали'
  else if(phase===i)phase++
  else message=phase?'Выбери Б или вернись на шаг назад':'Начни с точки А'
 }
 function change(n:number){
  page=n;start(mode==='wire'&&info().ids.length?'wire':'part');update(true)
 }
 select.onchange=()=>change(+select.value)
 search.oninput=()=>catalogue()
 canvas.onpointerup=e=>view.tap(e,([x,y])=>{
  if(bench)return
  message=''
  if(mode==='part'){
   const near=(p:Part)=>Math.abs(p.center[0]-x)<p.width/2+.012&&Math.abs(p.center[1]-y)<p.height/2+.012
   if(near(part)&&!mounted(part))seat()
   else{
    const target=parts.find(p=>mounted(p)&&near(p)&&p.kind!=='channel')
    if(target)return goPart(target.id)
    message='Совмести деталь с подсвеченным местом'
   }
  }else if(mode==='wire'&&!current()&&phase<2){
   const contact=manual&&view.pick(e),target=phase===0?wires[id].a:wires[id].b
   if(contact===target)end(phase===0?0:1)
   else if(contact)message='Выбран '+label(contact)+'. По заданию нужен '+label(target)
   else if(phase===1){
    const p=sheKit.bend(x,y)
    if(draft.via.length===18)message='Не больше 18 изгибов'
    else if(!sheKit.validPoint(p))message='Выбери место внутри развёртки'
    else draft.via.push(p)
   }else message='Нажми на контакт '+label(target)
  }
  update(true)
 })
 root.onclick=e=>{
  const d=(e.target as Element).closest('button')?.dataset
  if(!d)return
  if(bench&&!d.do)return
  message=''
  if(d.part){choosePart(partById.get(d.part)!);if(search.value)page=part.page;view.locate(part)}
  if(d.wire){chooseWire(+d.wire);page=wires[id].page;view.wire(id)}
  if(d.jump)return change(+d.jump)
  const op=d.do
  if(op&&op in modes)start(op as Mode)
  if(op==='exit')return root.close()
  if(op==='more'||op==='less')return view.magnify(op==='more'?1.45:1/1.45)
  if(op==='home')return view.home()
  if(op==='locate')return focus()
  if(op==='hide')hide=!hide
  if(op==='manual')manual=!manual
  if(op==='next')next()
  if(op==='need')return goPart(part.needs.find(n=>!m.mounted.includes(n))!)
  if(op==='needWire')return goPart(['КК1','КК2',wires[id].a.unit,wires[id].b.unit].find(n=>!m.mounted.includes(n))!)
  if(op==='missing')return goPart(parts.find(p=>!mounted(p))!.id)
  if(op==='loose')return goWire(m.cables.find(c=>!complete(c))?.id??wires.findIndex((_,j)=>!statusDone(j)))
  if(op==='review')return goWire(m.cables.find(c=>c.mark!==tag(c.id)||c.color!==wires[c.id].color||c.gauge!==wires[c.id].gauge)!.id)
  if(op==='seat')seat()
  if(op==='cancel')placed=false
  if(op==='unseat'){message=sheKit.mount(m,part.id,true);save()}
  if(op==='a'||op==='b')end(op==='a'?0:1)
  if(op==='zoomA'||op==='zoomB'){
   const [x,y,z]=(op==='zoomA'?wires[id].a:wires[id].b).at
   return view.focus(x,y,22,z)
  }
  if(op==='guide')draft.via=guide(id)
  if(op==='undo'){if(phase===1&&draft.via.length)draft.via.pop();else phase--}
  if(op==='cut'){message=sheKit.cut(m,draft);if(!message){view.act('cut',wires[id].b.at);save()}}
  if(op==='remove'){m.cables=m.cables.filter(c=>c.id!==id);chooseWire(id);save()}
  update(true)
 }
 root.onkeydown=e=>{e.stopPropagation()}
 root.onclose=()=>{bench?.close();view.dispose();root.remove();leave()}
 const pending=m.cables.find(c=>!complete(c))
 if(pending)goWire(pending.id)
 else{
  const s=status(m)
  page=Math.max(1,1+s.progress.findIndex(p=>p.value<p.total))
  start(s.count===s.total?'front':info().list.every(mounted)?'wire':'part')
  update(true)
 }
}
