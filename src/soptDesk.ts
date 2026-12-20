import {advance,challenge,connect,feeders,initial,lessons,links,supply} from './sopt'
import {cabinetView} from './soptModels'
import {diagram} from './soptDiagram'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const text=(id:string,value:string)=>{if(el(id).textContent!==value)el(id).textContent=value}
const devices=['Ввод 1','Ввод 2','ЗПУ','Батарея',...feeders]
let state=initial(),flow=true,scheme=false,open=true,pick=-1,info='',stamp='',last=performance.now(),passed=0
try{
 passed=Number(localStorage.getItem('sopt.lessons'))&15
 flow=localStorage.getItem('sopt.flow')!=='off'
}catch{}
el('hud').hidden=true;el('view').hidden=true
document.title='СОПТ-01 · Электромонтаж PRO'
document.body.insertAdjacentHTML('beforeend',`
<main id="sopt">
 <div class="dcHead">
  <button id="dcBack">← &nbsp; В цех</button>
  <div class="dcTitle"><small>УЧЕБНЫЙ СТЕНД &nbsp; / &nbsp; СОПТ-01</small><h1>Оперативный постоянный ток</h1></div>
  <div class="dcTabs"><button id="dcModel">Шкафы 3D</button><button id="dcScheme">Схема</button><button id="dcManual">Монтаж 3D</button></div>
  <button id="dcFlow" title="Подсветка на однолинейной схеме">Путь тока</button>
 </div>
 <section class="dcStage">
  <div class="dcLesson">
   <div><small id="dcScore"></small><select id="dcLesson" aria-label="Задание СОПТ"></select></div>
   <div id="dcMission" role="status"></div>
   <button id="dcReset" title="Начать задание заново" aria-label="Начать задание заново">↻</button>
  </div>
  <div class="dcScene">
   <canvas id="dcCanvas" aria-label="Два шкафа СОПТ в 3D"></canvas>
   <div id="dcDiagram" hidden></div>
  </div>
  <div class="dcFoot">
   <button id="dcDoors"></button><button id="dcView">Сбросить вид</button>
   <span id="dcHint"></span>
  </div>
 </section>
 <aside>
  <div class="dcTelemetry">
   <small>ИСТОЧНИК НАГРУЗКИ</small><b id="dcMode"></b>
   <div class="dcBar"><span id="dcBattery"></span><span id="dcCharge"></span></div>
   <div class="dcGauge"><i id="dcLevel"></i></div>
   <div class="dcBar"><span id="dcFeeders"></span><span id="dcIsolation"></span></div>
  </div>
  <h2>Ввод и преобразование</h2>
  <div class="dcSources" id="dcSources"></div>
  <h2>Отходящие линии</h2>
  <div id="dcLines"></div>
  <div class="dcNotes"><b id="dcEvent"></b><span>Учебная модель · время заряда и разряда ускорено</span></div>
 </aside>
</main>`)
const select=el('dcLesson') as HTMLSelectElement
lessons.forEach((name,i)=>select.add(new Option(name,String(i))))
const view=cabinetView(el('dcCanvas') as HTMLCanvasElement,toggle)
for(const [id,label] of devices.entries()){
 const b=document.createElement('button')
 b.id='dcDevice'+id
 b.setAttribute('aria-label',label)
 b.innerHTML=(id>=4?'<em>QF'+(id+7)+'</em>':'')+'<span>'+label+'</span><i></i>'
 b.onclick=()=>toggle(id)
 el(id<4?'dcSources':'dcLines').append(b)
}
function toggle(id:number){
 if(id<2)state.inputs[id]=!state.inputs[id]
 else if(id===2)state.charger=!state.charger
 else if(id===3)state.battery=!state.battery
 else state.breakers[id-4]=!state.breakers[id-4]
 info='';pick=-1
 advance(state,0);update()
}
function showScheme(value:boolean){
 scheme=value;pick=-1;info=''
 el('dcCanvas').hidden=scheme;el('dcDiagram').hidden=!scheme
 el('dcDoors').hidden=el('dcView').hidden=scheme
 el('dcScheme').setAttribute('aria-pressed',String(scheme))
 el('dcModel').setAttribute('aria-pressed',String(!scheme))
 stamp='';update()
}
function reset(){
 state=initial(+select.value)
 showScheme(state.lesson===3||scheme)
}
select.onchange=()=>{select.blur();reset()}
el('dcReset').onclick=reset
el('dcDoors').onclick=()=>{open=!open;view.showDoors(open);update()}
el('dcView').onclick=view.reset
el('dcModel').onclick=()=>showScheme(false)
el('dcManual').onclick=()=>location.hash=location.hash==='#sopt-room'?'sopt-mount-room':'sopt-mount'
el('dcScheme').onclick=()=>showScheme(true)
el('dcFlow').onclick=()=>{
 if(!scheme){flow=true;showScheme(true)}
 else flow=!flow
 try{localStorage.setItem('sopt.flow',flow?'on':'off')}catch{}
 update()
}
el('dcDiagram').onclick=e=>{
 const b=(e.target as Element).closest<SVGGElement>('[data-device],[data-port]')
 if(!b)return
 if(b.dataset.device!==undefined)return toggle(Number(b.dataset.device))
 const port=Number(b.dataset.port)
 if(pick===-1||pick%2===port%2){
  pick=pick===port?-1:port
  info=pick===-1?'':'Выбрана клемма '+links[Math.floor(pick/2)][pick%2]+'. Нажми вторую точку цепи.'
 }else{
  const a=Math.floor(pick/2),z=Math.floor(port/2)
  info=connect(state,pick%2?z:a,pick%2?a:z)
  pick=-1;advance(state,0)
 }
 update()
}
el('dcDiagram').onkeydown=e=>{
 if(e.code==='Space'||e.code==='Enter'){
  e.preventDefault();(e.target as Element).dispatchEvent(new MouseEvent('click',{bubbles:true}))
 }
}
window.addEventListener('hashchange',()=>location.reload())
el('dcBack').onclick=()=>location.hash=location.hash==='#sopt-room'||location.protocol==='file:'?'':'solo'
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&document.activeElement!==select){
  if(pick!==-1){pick=-1;info='';update()}
  else if(scheme)showScheme(false)
  else button('dcBack').click()
 }
})
function update(){
 const n=supply(state),s=state
 const percent=Math.ceil(s.charge)
 text('dcCharge',percent+' %')
 el('dcLevel').style.width=percent+'%'
 text('dcDoors',open?'Закрыть двери':'Открыть двери')
 const next=JSON.stringify([s.lesson,s.step,s.wired,s.inputs,s.charger,s.battery,s.breakers,n,scheme,flow,pick,info])
 if(stamp===next)return
 stamp=next
 if(s.step===2&&!(passed&(1<<s.lesson))){
  passed|=1<<s.lesson
  try{localStorage.setItem('sopt.lessons',String(passed))}catch{}
 }
 lessons.forEach((name,i)=>select.options[i].text=(passed&(1<<i)?'✓ ':'')+name)
 text('dcScore','ЗАДАНИЯ  ·  '+lessons.filter((_,i)=>passed&(1<<i)).length+' / '+lessons.length)
 text('dcMode',n.mode)
 text('dcBattery',!n.connected?'АБ отключена':!s.charge?'АБ разряжена':n.charging?'АБ · заряд':n.discharge?'АБ · разряд':'АБ · резерв')
 text('dcFeeders','Линии  '+n.count+' / 6')
 text('dcIsolation',!n.bus?'Нет контроля':n.alarm?'Утечка':'Изоляция в норме')
 el('dcIsolation').classList.toggle('alarm',!!n.alarm)
 el('dcMode').className=!n.bus?'alarm':!n.mains?'backup':''
 el('dcFlow').setAttribute('aria-pressed',String(scheme&&flow))
 const count=s.wired.filter(Boolean).length
 text('dcMission',(s.step===2?'✓  ':s.lesson===3?count+' / '+links.length+' · ':'')+challenge(s))
 el('dcMission').classList.toggle('win',s.step===2)
 text('dcHint',scheme?(info||(count<links.length?'Оранжевые точки — клеммы для соединения. Отключи все источники перед монтажом.':'Нажми на аппарат, чтобы переключить его. Стрелки показывают путь питания.')):'Клик — переключить · Тяни для поворота · Колесо — масштаб · ПКМ — сдвиг')
 const reason=n.alarm?'Нарушение изоляции на одной из линий':!n.bus?'Шины без питания':n.discharge?'Потребители питаются от АБ':n.mains?'АВР · замкнут KM'+(n.input+1):'АБ на шинах, нагрузка отключена'
 text('dcEvent',reason)
 const statuses=[...s.inputs,s.charger,s.battery,...s.breakers]
 statuses.forEach((on,i)=>{
  const b=el('dcDevice'+i)
  b.setAttribute('aria-pressed',String(on))
  const live=i<2?n.input===i:i===2?n.rectifying:i===3?n.connected:n.outputs[i-4]
  b.classList.toggle('energized',live)
  b.title=devices[i]+(on?' · включено':' · отключено')
 })
 view.sync(s)
 if(scheme)el('dcDiagram').innerHTML=diagram(s,flow,pick)
}
function frame(now:number){
 const dt=Math.max(0,Math.min((now-last)/1000,.1))
 last=now
 advance(state,dt)
 update()
 if(!scheme)view.render(dt)
 requestAnimationFrame(frame)
}
showScheme(false)
el('loading').hidden=true
requestAnimationFrame(frame)
