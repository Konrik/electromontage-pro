import {Build,tag} from './mountKit'
import {partById,wires} from './sheKit'
import {sheView} from './sheModel'
import {currentLayer,palette} from './sheCurrent'
import {cases,defaults,differentialLimit,overcurrentLimit,Frame,interlock,Scenario,specimen,trial} from './sheProtection'

const lamps:Record<string,string>={HL1:'Вывод',HL2:'Неисправность',HL3:'Срабатывание',HL4:'Привод РПН',HL5:'ГЗ на сигнал'}
const keys=Object.keys(cases) as Scenario[]
const action=(id:string,title:string,extra='')=>`<button data-test="${id}" ${extra}>${title}</button>`
const disabled=(yes:boolean)=>yes?'disabled':''
const tint=(key:keyof typeof palette,title:string)=>`<span style="color:${palette[key]}">● ${title}</span>`

export function openBench(root:HTMLElement,view:ReturnType<typeof sheView>,personal:Build,back:()=>void){
 const side=document.createElement('div'),task=document.createElement('div'),legend=document.createElement('div')
 side.className='sheBenchSide';task.className='sheBenchTask';legend.className='sheBenchLegend'
 root.classList.add('testing')
 root.querySelector('.sheBody')!.prepend(side)
 root.querySelector('.sheArea')!.append(task)
 const stage=root.querySelector<HTMLElement>('.sheStage')!
 stage.append(legend)
 const layer=currentLayer(stage,view)
 const modeButtons=root.querySelectorAll<HTMLButtonElement>('.sheModes button')
 const blocked=interlock(personal)
 const settings=defaults(),done=new Set<Scenario>()
 let build=personal,key:Scenario='differential',frames:Frame[]=[],index=0,reached=0
 let loop=-1,section=-1,showFlow=true,showBundle=false,timer=0,auto=false
 const frame=()=>frames[index]
 const running=()=>frames.length>0
 const locked=()=>reached>0
 const sample=()=>build!==personal
 const eligible=()=>sample()||!blocked
 function stop(){
  clearTimeout(timer);timer=0;auto=false
 }
 function reset(){
  stop();index=0;reached=0;loop=-1;section=-1
 }
 function renderStage(){
  const f=frame(),selected=f?.circuits[loop]
  const circuits=!f?[]:!selected?f.circuits:section<0?[selected]:
   [{...selected,steps:selected.steps.filter(s=>s.id===section)}]
  const active=new Set(circuits.flatMap(c=>c.steps.map(s=>s.id)))
  view.show(build,undefined,undefined,'test',-1,!!f&&showFlow&&!showBundle,showFlow?active:undefined)
  layer.set(f,circuits,showFlow)
  legend.innerHTML=f&&showFlow?
   tint('dc','Питание')+tint('ac','Переменный ↔')+tint('trip','Команда')+tint('signal','Сигнал'):
   'ЛКМ · сдвиг　 ПКМ · поворот　 Колесо · масштаб'
 }
 function renderSide(){
  const prev=side.querySelector('.sheCases')?.scrollTop??0
  side.innerHTML=`<div class="sheFeed">
    <small>${sample()?'УЧЕБНЫЙ ОБРАЗЕЦ':'ЛИЧНАЯ СБОРКА'}</small>
    <div><b class="${running()?'lit':''}">●　${running()?'Под напряжением':'Питание снято'}</b></div>
    ${action('power',running()?'Снять питание':'Подать питание',disabled(!eligible())+' class="'+(running()?'stopFeed':'sheMain')+'"')}
    ${blocked&& !sample()?`<p>${blocked}. Для допуска заверши проверку монтажа.</p>
      ${action('fix','К проверке')}${action('sample','Открыть образец')}
      <p>Испытай готовый шкаф отдельно. Твоя сборка сохранится.</p>`:''}
    ${sample()?action('personal','К своей сборке',disabled(running())):''}
    </div>
    <div class="sheCaseTitle">Испытания <span>${done.size} / ${keys.length}</span></div>
    <div class="sheCases">${keys.map((k,i)=>`<button data-case="${k}" aria-pressed="${key===k}" ${disabled(locked()&&k!==key)}>
     <i>${done.has(k)?'✓':String(i+1).padStart(2,'0')}</i>
     <span><b>${cases[k][0]}</b>${cases[k][1]}</span></button>`).join('')}</div>`
  side.querySelector('.sheCases')!.scrollTop=prev
  for(const b of modeButtons)b.disabled=running()&&b.dataset.do!=='test'
  root.querySelector<HTMLElement>('.sheScore')!.innerHTML=sample()?'<b>Образец</b><small>БЕЗ ЗАПИСИ</small>':
   '<b>'+personal.mounted.length+' / '+personal.cables.length+'</b><small>ДЕТАЛИ / ЖИЛЫ</small>'
 }
 function renderTask(){
  const f=frame(),hasRun=locked(),last=index===frames.length-1
  const adjustable=['differential','overcurrent','breaker','through'].includes(key)
  const protection=key==='overcurrent'?overcurrentLimit:differentialLimit
  const flags=adjustable?`<label>I вн　<select data-input="level" ${disabled(hasRun)}>${[.8,1.2,1.4,1.8,2,3,5].map(v=>`<option value="${v}" ${v===settings.level?'selected':''}>${v} Iн</option>`).join('')}</select></label>
   <span>${key==='overcurrent'?'МТЗ':'ДЗТ'} ≥ ${protection} Iн</span>`:
   key==='gasTrip'?`<label>SA4　<select data-input="gas" ${disabled(hasRun)}><option value="trip">Отключение</option>
    <option value="signal" ${settings.signalOnly?'selected':''}>На сигнал</option></select></label>`:''
  const loopMenu=f?`<select class="sheLoop" aria-label="Показать цепь" data-input="loop">
   <option value="-1">Все цепи · ${f.circuits.length}</option>
   ${f.circuits.map((c,i)=>`<option value="${i}" ${i===loop?'selected':''}>${c.title}</option>`).join('')}</select>`:''
  const row=(id:string)=>action('focus-'+id,id+(lamps[id]?' · '+lamps[id]:''),'title="Приблизить и показать цепь"')
  const sequence=frames.slice(0,reached+1).map((s,i)=>action('at-'+i,s.title+(i?' · '+s.time+' мс':''),'aria-pressed="'+(index===i)+'"')).join('')
  const released=last?Array.from(new Set(frames.flatMap(s=>s.relays))).filter(id=>!f.relays.includes(id)):[]
  task.innerHTML=`<div class="benchRow"><b>${cases[key][0]}</b>${flags}
    ${action('start',hasRun?(auto?'Пауза':last?'Повторить':'Продолжить'):'Пуск',disabled(!f)+' class="sheMain"')}
    ${action('step','Шаг →',disabled(!f||last))}
    ${action('reset','Сброс',disabled(!hasRun))}
    ${action('flow',showFlow?'Стрелки вкл.':'Стрелки выкл.','aria-pressed="'+showFlow+'"')}
    ${f&&showFlow?action('bundle',showBundle?'Только активные':'Весь жгут'):''}</div>
    ${f?`
    <div class="benchRow benchStatus">
     <b>ВН　${f.hv}</b><b>НН　${f.lv}</b>${f.busOff?'<b>Шины отключены</b>':''}
     <span>I вн　${f.high} Iн</span><span>I нн　${f.low} Iн</span>
     <span>I диф　${Math.abs(f.high-f.low).toFixed(2)} Iн</span><span>U　${f.voltage} Uн</span>
    </div>
    <div class="benchRow benchHistory">${sequence}</div>
    <div class="benchRow benchResult" aria-live="polite">${f.result}${released.length?' Отпали '+released.join(', ')+'.':''}</div>
    <div class="benchRow benchRelays">${loopMenu}<span>Катушки</span>${f.relays.map(row).join('')||'—'}${f.lights.map(row).join('')}</div>
    ${loop<0?'':`<div class="sheRoute">${f.circuits[loop].steps.map(s=>s.id<0?`<span>Мост · ${s.from} → ${s.to}</span>`:
     action('wire-'+s.id,tag(s.id)+'　'+s.from+' → '+s.to,'aria-pressed="'+(section===s.id)+'" title="Лист '+wires[s.id].page+' · приблизить"')).join('')}</div>`}`:
    `<p>${eligible()?'Подай питание. Нажми «Пуск» для замедленного показа или «Шаг» для разбора по этапам.':'Заверши монтаж или открой учебный образец.'}</p>
    <p>Учебные уставки и выдержки. Внешние контакты и нагрузка имитируются. Для токовых цепей показана одна фаза. При подаче питания монтаж блокируется.</p>`}`
 }
 function render(){
  renderSide();renderTask();renderStage()
 }
 function advance(){
  if(index>=frames.length-1)return stop()
  index++;reached=Math.max(index,reached);loop=-1;section=-1
  if(index===frames.length-1){done.add(key);stop()}
  render()
  if(auto)timer=window.setTimeout(advance,1850)
 }
 function selectLoop(n:number){
  loop=n;section=-1;showFlow=true;renderTask();renderStage()
 }
 function click(e:MouseEvent){
  const d=(e.target as Element).closest('button')?.dataset
  if(!d)return
  const op=d.test
  if(d.case&&!locked()){
   key=d.case as Scenario;reset()
   if(running())frames=trial(build,key,settings)
  }else if(op==='fix')return back()
  else if(op==='sample'||op==='personal'){
   if(running())return
   build=sample()?personal:specimen();done.clear();reset();view.home()
  }else if(op==='power'){
   reset()
   frames=running()?[]:trial(build,key,settings)
  }else if(op==='flow')showFlow=!showFlow
  else if(op==='bundle')showBundle=!showBundle
  else if(!running()||!op)return
  else if(op==='reset'){reset();view.home()}
  else if(op==='step'){stop();return advance()}
  else if(op==='start'){
   if(auto)stop()
   else{
    if(index===frames.length-1)reset()
    auto=true;return advance()
   }
  }else if(op.startsWith('at-')){
   stop();index=Number(op.slice(3));loop=-1;section=-1
  }else if(op.startsWith('focus-')){
   stop()
   const id=op.slice(6),[x,y]=partById.get(id)!.center
   view.focus(x,y,4)
   return selectLoop(frame().circuits.findIndex(c=>c.title.startsWith(id+' ·')))
  }else if(op.startsWith('wire-')){
   stop();showFlow=true
   const id=Number(op.slice(5)),offset=task.querySelector('.sheRoute')!.scrollLeft
   section=section===id?-1:id
   renderTask()
   if(section===-1)view.home()
   else view.fitCable(id)
   renderStage();task.querySelector('.sheRoute')!.scrollLeft=offset;return
  }
  render()
 }
 task.onchange=e=>{
  const input=e.target as HTMLSelectElement
  if(input.dataset.input==='loop'){
   stop();view.home();selectLoop(+input.value);return
  }
  if(locked())return
  if(input.dataset.input==='level')settings.level=+input.value
  if(input.dataset.input==='gas')settings.signalOnly=input.value==='signal'
  if(running())frames=trial(build,key,settings)
  loop=-1;section=-1;render()
 }
 side.onclick=task.onclick=click
 render()
 return {
  project:layer.project,
  powered:running,
  close(){
   stop();layer.dispose()
   side.remove();task.remove();legend.remove()
   root.classList.remove('testing')
   for(const b of modeButtons)b.disabled=false
  }
 }
}
