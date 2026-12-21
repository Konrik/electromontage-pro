import {advanceMotor,circuit,done,instruction,lessons,motor,operate,MotorAction,resetLimit} from './motor'
import {motorDiagram} from './motorDiagram'
import {motorView} from './motorModels'

const el=(id:string)=>document.getElementById(id)!
const text=(id:string,str:string)=>{if(el(id).textContent!==str)el(id).textContent=str}
const pressed=(id:string,value:boolean)=>el(id).setAttribute('aria-pressed',String(value))
let s=motor(),scheme=false,flow=true,passed=0,picked='',hint='',hintUntil=0
try{
 passed=Number(localStorage.getItem('motor.lessons'))&15
 flow=localStorage.getItem('motor.flow')!=='off'
}catch{}
el('hud').hidden=el('view').hidden=true
document.title='ШУД-01 · Управление двигателем'
document.body.insertAdjacentHTML('beforeend',`
<main id="motor">
 <div class="mHead">
  <button id="mBack">← &nbsp; В цех</button>
  <div class="mTitle"><small>УЧЕБНЫЙ СТЕНД &nbsp; / &nbsp; ШУД-01</small><h1>Управление двигателем</h1></div>
  <div class="mTabs">
   <button id="mModel"><svg viewBox="0 0 24 24"><path d="M12 2 22 7 22 17 12 22 2 17 2 7Z M2 7 12 12 22 7 M12 12V22"/></svg>Шкаф 3D</button>
   <button id="mScheme"><svg viewBox="0 0 24 24"><path d="M2 7h4m2 0 9-5m1 5h4M4 7v11h4m8 0h4V7"/><rect x="8" y="15" width="8" height="6"/></svg>Схема</button>
  </div>
  <button id="mFlow" title="Подсвечивать путь тока на схеме">Путь тока</button>
 </div>
 <section class="mStage">
  <div class="mLesson">
   <div><small id="mScore"></small><select id="mLesson" aria-label="Задание ШУД-01"></select></div>
   <div id="mGoal" role="status"></div>
   <button id="mNext" hidden>Дальше →</button>
   <button id="mRestart" title="Повторить задание" aria-label="Повторить задание">↻</button>
  </div>
  <div class="mScene">
   <canvas id="mCanvas" aria-label="Шкаф управления, кнопочный пост и двигатель M1"></canvas>
   <div id="mSheet" hidden></div>
  </div>
  <div class="mFoot">
   <button id="mHome">Сбросить вид</button>
   <span id="mHelp"></span>
  </div>
 </section>
 <aside>
  <div class="mScreen">
   <div class="mRow"><small>M1 &nbsp; / &nbsp; ДВИГАТЕЛЬ</small><b id="mState"></b></div>
   <div class="mSpeed"><b id="mRpm">0</b> об/мин
    <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><path d="M3 20H0M40 20h-3M13 27V13l7 9 7-9v14"/></svg>
   </div>
   <div class="mRow">Нагрев FR1 <b id="mHeat">0 %</b></div>
   <div class="mBar"><i id="mLevel"></i></div>
  </div>
  <h2>Пульт управления</h2>
  <button id="mSupply" aria-label="Ввод QF1"><em>QF1</em> Ввод <span></span><i></i></button>
  <div class="mKeys">
   <button id="mStart" aria-label="Пуск"><i></i><span>Пуск<small>SB2</small></span></button>
   <button id="mStop" aria-label="Стоп"><i></i><span>Стоп<small>SB1</small></span></button>
  </div>
  <h2>Состояние цепи</h2>
  <div class="mRow">Катушка KM1<b id="mCoil"></b></div>
  <div class="mRow">Самоподхват<b id="mLink"></b></div>
  <div class="mRow">Защита FR1<b id="mRelay"></b></div>
  <div class="mKeys">
   <button id="mLoad" aria-label="Перегрузка"></button>
   <button id="mReset">Сброс FR1</button>
  </div>
  <div id="mReason" role="status"></div>
  <div class="mNote">Игровая модель · нагрев и вращение условны</div>
 </aside>
</main>`)
const select=el('mLesson') as HTMLSelectElement
lessons.forEach((name,i)=>select.add(new Option(name,String(i))))
const view=motorView(el('mCanvas') as HTMLCanvasElement,act)
function msg(line:string){
 hint=line;hintUntil=performance.now()+2400
}
function act(action:MotorAction){
 if(action==='release'&&!s.start||action==='resume'&&!s.stop)return
 if(action==='supply')picked=''
 msg(operate(s,action))
 update()
}
function show(value:boolean){
 scheme=value;picked=''
 el('mCanvas').hidden=el('mHome').hidden=value
 el('mSheet').hidden=!value
 pressed('mModel',!value);pressed('mScheme',value)
 update()
}
function restart(){
 s=motor(+select.value)
 hint='';select.blur()
 show(scheme)
}
select.onchange=restart
el('mRestart').onclick=restart
el('mNext').onclick=()=>{select.value=String((s.lesson+1)%lessons.length);restart()}
el('mModel').onclick=()=>show(false)
el('mScheme').onclick=()=>show(true)
el('mFlow').onclick=()=>{
 flow=scheme?!flow:true
 try{localStorage.setItem('motor.flow',flow?'on':'off')}catch{}
 show(true)
}
el('mHome').onclick=()=>view.reset()
el('mBack').onclick=()=>location.hash=location.hash==='#motor-room'||location.protocol==='file:'?'':'solo'
window.addEventListener('hashchange',()=>location.reload())
el('mSupply').onclick=()=>act('supply')
el('mLoad').onclick=()=>act('load')
el('mReset').onclick=()=>act('reset')

// Capture keeps the release paired with its press even outside the button.
function momentary(id:string,down:MotorAction,up:MotorAction){
 const b=el(id)
 let pointer:number|undefined
 b.onpointerdown=e=>{
  if(e.button!==0||pointer!==undefined)return
  pointer=e.pointerId
  b.setPointerCapture(e.pointerId)
  act(down)
 }
 b.onlostpointercapture=e=>{
  if(e.pointerId!==pointer)return
  pointer=undefined
  act(up)
 }
 b.onkeydown=e=>{
  if(e.key!==' '&&e.key!=='Enter')return
  e.preventDefault()
  if(!e.repeat)act(down)
 }
 b.onkeyup=e=>{
  if(e.key===' '||e.key==='Enter'){e.preventDefault();act(up)}
 }
 b.onblur=()=>{if(pointer===undefined)act(up)}
 b.onclick=e=>{if(e.detail===0){act(down);act(up)}}
}
momentary('mStart','start','release')
momentary('mStop','stop','resume')
window.addEventListener('blur',()=>{act('release');act('resume')})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.activeElement!==select){
  if(picked){picked='';update()}
  else if(scheme)show(false)
  else el('mBack').click()
 }
})
function connect(e:Event){
 const port=(e.target as Element).closest<SVGGElement>('[data-port]')?.dataset.port
 if(!port)return
 if(s.power||s.step!==1||picked&&picked!==port){
  picked=''
  act('connect')
 }else{
  picked=picked===port?'':port
  update()
  el('mSheet').querySelector<SVGGElement>('[data-port="'+port+'"]')?.focus()
 }
}
el('mSheet').onclick=connect
el('mSheet').onkeydown=e=>{
 if(e.key===' '||e.key==='Enter'){e.preventDefault();connect(e)}
}

function status(id:string,label:string,cls=''){
 text(id,label);el(id).className=cls
}
function update(){
 const n=circuit(s)
 readings()
 if(done(s)&&!(passed&(1<<s.lesson))){
  passed|=1<<s.lesson
  try{localStorage.setItem('motor.lessons',String(passed))}catch{}
 }
 lessons.forEach((name,i)=>select.options[i].text=(passed&(1<<i)?'✓ ':'')+name)
 text('mScore','ЗАДАНИЯ  ·  '+lessons.filter((_,i)=>passed&(1<<i)).length+' / '+lessons.length)
 status('mGoal',(done(s)?'✓  ':'')+instruction(s),done(s)?'good':'')
 el('mNext').hidden=!done(s)||s.lesson===lessons.length-1
 pressed('mFlow',flow&&scheme)
 pressed('mSupply',s.power)
 el('mSupply').querySelector('span')!.textContent=s.power?'Вкл':'Выкл'
 pressed('mLoad',s.overload)
 text('mLoad',s.overload?'Снять перегрузку':'Перегрузка')
 el('mReset').classList.toggle('ready',n.canReset)
 el('mStart').classList.toggle('held',s.start)
 el('mStop').classList.toggle('held',s.stop)
 status('mState',s.tripped?'Авария':s.coil?'Работа':s.rpm?'Выбег':'Остановлен',s.tripped?'fault':s.coil?'good':'')
 status('mCoil',s.coil?'Под током':'Отключена',s.coil?'good':'')
 status('mLink',!s.link?'Обрыв':n.holding?'Удерживает':s.coil?'Замкнут':'Разомкнут',!s.link?'fault':s.coil?'good':'')
 status('mRelay',s.tripped?'Сработала':s.overload&&s.coil?'Перегрузка':'Норма',s.tripped?'fault':s.overload&&s.coil?'warm':'')
 text('mReason',hint||(s.tripped?s.overload?'Убери нагрузку перед сбросом FR1.':n.canReset?'Реле остыло. Сброс разрешён.':'Сброс доступен при нагреве до '+resetLimit+' %.':
  !s.power?'Ввод отключён. Катушка KM1 без питания.':s.stop?'SB1 разомкнул цепь управления.':
  s.start?'SB2 замкнут. Катушка KM1 под током.':n.holding?'«Пуск» отпущен. Ток идёт через KM1.1.':
  !s.link&&s.step?'Обрыв X1 — 13. Проверь схему.':'Цепь готова к пуску. Контакт 95–96 замкнут.'))
 text('mHelp',scheme?(picked?'Выбрана клемма '+picked+'. Нажми вторую клемму.':
  !s.link?'Оранжевые точки — концы провода. Для соединения отключи ввод.':
  flow?'Подсветка показывает путь переменного тока. Три фазы показаны одной линией.':'Подсветка отключена. Три фазы показаны одной линией.'):
  'Нажимай на автомат и кнопки в 3D · Тяни для поворота · Колесо — масштаб')
 if(scheme)el('mSheet').innerHTML=motorDiagram(s,flow,picked)
 view.sync(s)
}
function readings(){
 text('mRpm',String(Math.round(s.rpm)))
 text('mHeat',Math.ceil(s.heat)+' %')
 const level=el('mLevel')
 level.style.width=s.heat+'%'
 level.style.background=s.tripped?'#ff806e':s.heat>65?'#ffb657':''
}
let last=performance.now()
function frame(time:number){
 const dt=Math.max(0,Math.min((time-last)/1000,.2))
 last=time
 const trip=s.tripped,reset=circuit(s).canReset,rpm=s.rpm,heat=s.heat
 advanceMotor(s,dt)
 if(hint&&time>hintUntil||trip!==s.tripped||reset!==circuit(s).canReset||!!rpm!==!!s.rpm){
  hint=''
  update()
 }else if(rpm!==s.rpm||heat!==s.heat)readings()
 if(!scheme)view.render(s,dt)
 requestAnimationFrame(frame)
}
show(false)
el('loading').hidden=true
requestAnimationFrame(frame)
