import {Session} from './session'
import {checks,countChecks} from './orders'
import {points,solve,measure,present,phaseName,diagnosis,scenes,Range,neutral} from './electric'
import {cellX} from './kit'
import {XY} from './wiring'
import {FlowDesk} from './flowDesk'

const el=(s:string)=>document.getElementById(s)!
const btn=(s:string)=>el(s) as HTMLButtonElement
const text=(s:string,t:string)=>el(s).textContent=t
const field=el('terminals'),wires=el('probeCords'),aside=el('meterAside')
type View={cx:number;cy:number;scale:number;zoom:number}
type Pos={x:number;y:number}
const pair=[0,1] as const
const segments:Record<string,string>={'0':'abcdef','2':'abdeg','3':'abcdg','4':'bcfg','-':'g','O':'abcdef','L':'def','C':'adef'}
function digits(s:string){
 let out='',x=0
 const symbols=s.replace('.','').padStart(4,' ')
 for(const [i,symbol] of Array.from(symbols).entries()){
  out+='<g transform="translate('+x+' 2) skewX(-5)">'
  for(const [j,[dx,dy,rot]] of [[3,0,0],[26,2,90],[26,29,90],[3,54,0],[0,29,90],[0,2,90],[3,27,0]].entries()){
   const on=segments[symbol]?.includes('abcdefg'[j])
   out+='<path transform="translate('+dx+' '+dy+') rotate('+rot+')" opacity="'+(on?1:.05)+'" d="M0 2.5 2.5 0H18L21 2.5 18 5H2.5Z"/>'
  }
  if(i===2&&s.includes('.'))out+='<circle cx="31" cy="56" r="3"/>'
  out+='</g>';x+=38
 }
 return '<svg viewBox="-7 -2 152 67" aria-hidden="true">'+out+'</svg>'
}
export class MeterDesk{
 private flow:FlowDesk
 private range:Range='ac'
 private tips=[neutral,6]
 private active=1
 private view:View={cx:0,cy:0,scale:0,zoom:1}
 private drag?:{from:Pos;last:Pos;idx:number;point:number}
 private tone=''
 private lastTrip=-1
 private held=''
 private change=-1
 private get w(){return this.session.world}
 constructor(private session:Session,private redraw:(reset?:boolean)=>void,private pan:(dx:number,dy:number)=>void,private notify:(s:string)=>void,private sound:(s:string)=>void){
  aside.innerHTML=`
   <div class="listTitle"><small>МУЛЬТИМЕТР</small><span id="sourceState"></span></div>
   <div id="exerciseBox"><label>Сценарий стенда<select aria-label="Сценарий стенда" id="exercise"></select></label><button class="sub" id="reloadExercise" aria-label="Загрузить сценарий заново" title="Загрузить сценарий заново">↺</button></div>
   <div id="confirmCase" hidden><span>Заменить текущую сборку стенда?</span><button id="loadCase">Загрузить</button><button id="cancelCase">Отмена</button></div>
   <button class="sub" id="openLab">Стенд с неисправностями ↗</button>
   <div id="dmm">
    <div class="rubber">
     <div class="dmmBrand"><b>ЭМ <i>707</i></b><small>AC  /  Ω</small></div>
     <div id="lcd">
      <div id="lcdHeader"><strong id="unit">V ~</strong><span id="holdFlag"></span><span>AUTO</span></div>
      <output id="number" aria-live="polite"></output>
      <div id="lcdInfo"></div>
     </div>
     <div class="dmmKeys"><button id="acMode" aria-label="Переменное напряжение">V ~</button><button id="holdMode" title="Удерживать показание">HOLD</button><button id="beepMode" aria-label="Прозвонка">Ω )))</button></div>
     <div class="selector"><b>V ~</b><button id="selector" aria-label="Повернуть переключатель режима"><i></i></button><b>Ω</b></div>
     <div id="ports"><button id="jack0" aria-label="Чёрный щуп"><b>COM</b><i></i></button><button id="jack1" aria-label="Красный щуп"><b>V Ω</b><i></i></button></div>
    </div>
   </div>
   <div id="tipList"><button id="tip0"><i></i><small>COM</small><b></b></button><button id="tip1"><i></i><small>V Ω</small><b></b></button></div>
   <div id="meterHint"></div>
   <div id="checkHint"></div><button id="record"></button>
   <div class="labDisclaimer">Игровая модель · 230 / 400 В</div>`
  el('testBar').innerHTML=`<div id="pilot"></div><div id="breakers"></div><button class="sub" id="releaseTrip">Сброс защиты</button>`
  el('instruction').insertAdjacentHTML('beforeend','<button id="feed" hidden></button>')
  this.flow=new FlowDesk(session,redraw,sound)
  el('openLab').hidden=!session.practice||session.lab||session.vpn
  if(!session.lighting)el('record').onclick=()=>{
   if(this.w.task.reads===31){el('bookStation').click();el('journal').querySelector<HTMLButtonElement>('[data-tab="2"]')?.click();return}
   session.send({kind:'reading',a:this.tips[0],b:this.tips[1],mode:this.range,rev:this.w.rev})
  }
  el('openLab').onclick=()=>{location.hash=location.hash==='#wires-room'?'test-room':'test'}
  el('exerciseBox').hidden=!session.lab
  const cases=el('exercise') as HTMLSelectElement
  scenes.forEach((name,i)=>cases.add(new Option(name,String(i))))
  cases.value=String(session.exercise)
  const choose=(i:number)=>{
   const hasChanges=this.session.edited
   if(this.w.power.feed)return this.notify('Сначала сними питание')
   this.change=i
   if(hasChanges){
    text('loadCase','Загрузить');el('confirmCase').hidden=false
   }else this.load()
  }
  cases.onchange=()=>{const i=+cases.value;cases.blur();cases.value=String(session.exercise);choose(i)}
  el('reloadExercise').onclick=()=>choose(session.exercise)
  el('cancelCase').onclick=()=>el('confirmCase').hidden=true
  el('loadCase').onclick=()=>this.load()
  el('feed').onclick=()=>this.flip(-1)
  el('releaseTrip').onclick=()=>this.flip(4)
  for(let i=0;i<4;i++){
   const b=document.createElement('button')
   b.onclick=()=>this.flip(i);b.id='breaker'+i
   el('breakers').append(b)
  }
  el('acMode').onclick=()=>this.select('ac')
  el('beepMode').onclick=()=>this.select('beep')
  el('selector').onclick=()=>this.select(this.range==='ac'?'beep':'ac')
  el('holdMode').onclick=()=>{
   if(this.range==='beep'&&this.w.power.feed)return
   this.held=this.held?'':this.read().text;this.display()
  }
  for(const i of pair)el('tip'+i).onclick=el('jack'+i).onclick=()=>{this.active=i;this.display()}
  for(const i of pair)el('jack'+i).onpointerdown=e=>this.down(e,i,-1)
  field.onpointerdown=e=>{
   const b=(e.target as HTMLElement).closest('button')
   if(b&&!b.dataset.point)return
   const p=b?Number(b.dataset.point):-1
   this.down(e,p<0?-1:this.tips.includes(p)?this.tips.indexOf(p):this.active,p)
  }
  window.addEventListener('pointermove',e=>this.move(e))
  window.addEventListener('pointerup',e=>this.up(e))
  window.addEventListener('pointercancel',()=>{this.drag=undefined;this.cords()})
  window.addEventListener('blur',()=>{this.drag=undefined;this.cords()})
  aside.parentElement!.addEventListener('scroll',()=>this.cords())
 }
 private load(){
  if(this.w.power.feed)return this.notify('Сначала сними питание')
  this.session.loadExercise(this.change)
  this.held='';this.active=1;this.tips=[neutral,6]
  el('confirmCase').hidden=true
  ;(el('exercise') as HTMLSelectElement).value=String(this.session.exercise)
  this.redraw(true)
 }
 private flip(index:number){
  this.session.send({kind:'switch',index,rev:this.w.rev})
  this.sound('click')
  this.redraw()
 }
 private select(mode:Range){
  this.held='';this.range=mode;this.sound('click');this.display()
 }
 private read(){return measure(this.w,solve(this.w),this.range,this.tips[0],this.tips[1])}
 private xy(q:XY){
  return {x:this.view.cx+q.x*this.view.scale,y:this.view.cy-(q.y-1.295)*this.view.scale}
 }
 private down(e:PointerEvent,idx:number,point:number){
  if(e.button!==0||this.drag)return
  e.preventDefault()
  const from={x:e.clientX,y:e.clientY}
  this.drag={from,last:from,idx,point}
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
 }
 private move(e:PointerEvent){
  const d=this.drag;if(!d)return
  const last=d.last;d.last={x:e.clientX,y:e.clientY}
  if(d.idx<0){if(this.view.zoom>1)this.pan(e.clientX-last.x,e.clientY-last.y);return}
  if(Math.hypot(d.last.x-d.from.x,d.last.y-d.from.y)>3)this.cords()
 }
 private up(e:PointerEvent){
  const d=this.drag;if(!d||e.button!==0)return
  this.drag=undefined
  if(d.idx<0)return
  const tap=Math.hypot(e.clientX-d.from.x,e.clientY-d.from.y)<5
  if(tap&&d.point>=0)this.place(this.active,d.point)
  else if(!tap){
   const box=field.getBoundingClientRect()
   const dist=(p:XY)=>Math.hypot(this.xy(p).x+box.left-e.clientX,this.xy(p).y+box.top-e.clientY)
   const near=points.map((p,i)=>({i,d:dist(p)})).filter(q=>present(this.w,q.i)&&q.d<22).sort((a,b)=>a.d-b.d)[0]
   if(near)this.place(d.idx,near.i)
   else this.cords()
  }
 }
 private place(i:number,p:number){
  this.tips[i]=p
  this.active=i===0?1:0
  this.display()
 }
 private display(){
  const w=this.w
  if(w.power.feed&&this.range==='beep')this.held=''
  const m=this.read(),num=el('number')
  num.innerHTML=digits(this.held||m.text)
  const ac=this.range==='ac'
  const next=checks.find((c,i)=>!(w.task.reads&(1<<i))&&c.mode===(w.power.feed?'ac':'beep'))??checks.find((c,i)=>!(w.task.reads&(1<<i)))
  const hit=checks.findIndex(c=>c.mode===this.range&&this.tips.includes(c.a)&&this.tips.includes(c.b)&&m.text===c.value)
  const canWrite=hit>=0&&!(w.task.reads&(1<<hit))&&!this.held
  if(!this.session.lighting){
   btn('record').disabled=!!next&&!canWrite
   text('record',!next?(w.task.result?'Протокол · '+w.task.result+' / 100':'Перейти к приёмке'):'Записать замер · '+countChecks(w.task)+' / 5')
   text('checkHint',!next?(w.power.feed?'Сними питание для сдачи щита':''):this.held?'Отпусти HOLD для записи':canWrite?'Готово · '+checks[hit].name:'Далее · '+(next.mode==='ac'?'V~':'Прозвонка')+' · '+next.name)
  }
  num.setAttribute('aria-label',(this.held||m.text)+(ac?' В':' Ом'))
  text('lcdInfo',this.held?'Показание зафиксировано':m.hint)
  text('holdFlag',this.held?'HOLD':'')
  text('unit',ac?'V ~':'Ω  )))')
  el('holdMode').setAttribute('aria-pressed',String(!!this.held))
  el('acMode').setAttribute('aria-pressed',String(ac))
  el('beepMode').setAttribute('aria-pressed',String(!ac))
  el('selector').style.transform='rotate('+(ac?-44:44)+'deg)'
  el('lcd').classList.toggle('locked',!ac&&w.power.feed)
  for(const i of pair){
   const b=el('tip'+i)
   b.querySelector('b')!.textContent=present(w,this.tips[i])?points[this.tips[i]].tag:'—'
   b.setAttribute('aria-pressed',String(i===this.active))
  }
  for(const b of Array.from(field.querySelectorAll<HTMLElement>('[data-point]'))){
   const n=Number(b.dataset.point)
   b.classList.toggle('black',this.tips[0]===n)
   b.classList.toggle('red',this.tips[1]===n)
  }
  text('meterHint',!ac&&w.power.feed?'Для прозвонки отключи источник.':this.held?'HOLD сохраняет старое значение. Нажми ещё раз для обновления.':'Выбран '+(this.active?'красный':'чёрный')+' щуп. Нажми на контакт или перетащи щуп.')
  const tone=m.tone&&!this.held?this.tips.join('-'):''
  if(tone&&this.tone!==tone)this.sound('tone')
  this.tone=tone
  this.cords()
 }
 private cords(){
  if(field.hidden||!field.clientWidth||!this.view.scale)return
  const rect=field.getBoundingClientRect()
  wires.innerHTML=pair.map(i=>{
   const drag=this.drag?.idx===i?this.drag:undefined
   if(!drag&&!present(this.w,this.tips[i]))return ''
   const r=el('jack'+i).querySelector('i')!.getBoundingClientRect()
   const x=r.left+r.width/2,y=r.top+r.height/2
   const pos=this.xy(points[this.tips[i]])
   const u=drag?drag.last.x:rect.left+pos.x,v=drag?drag.last.y:rect.top+pos.y
   if(!drag&&(u<rect.left||u>rect.right||v<rect.top||v>rect.bottom))return ''
   const other=this.xy(points[this.tips[1-i]])
   const dir=pos.x===other.x?(i?1:-1):pos.x>other.x?1:-1,k=Math.min(1,field.clientWidth/640,field.clientHeight/480)
   const high=v>rect.bottom-90
   const angle=dir*(high?125:56),rad=angle*Math.PI/180
   const X=u+Math.sin(rad)*105*k,Y=v+Math.cos(rad)*105*k
   const dip=Math.min(innerHeight-18,y+31+i*6)
   const color=i?'#e5372b':'#222a32',bright=i?'#ff8a6f':'#657381'
   const start='M'+x+' '+y+' C '+x+' '+dip+' '+(rect.left-6)+' '+dip+' '+(rect.left+28)+' '+(dip-6)
   const bottom=rect.bottom-7
   const path=dir===1&&X<rect.right-60?
    start+' C '+(rect.left+140)+' '+dip+' '+(rect.left+80)+' '+bottom+' '+(rect.left+rect.width*.52)+' '+bottom+
     ' C '+(X+110)+' '+bottom+' '+(X+76)+' '+(Y+53)+' '+X+' '+Y:
    start+' C '+(rect.left+120)+' '+(dip-6)+' '+(X-104)+' '+(Y+56)+' '+X+' '+Y
   return '<path d="'+path+'" stroke="#060a10a8" stroke-width="7"/><path d="'+path+'" stroke="'+color+'" stroke-width="5"/><path d="'+path+'" stroke="'+bright+'" stroke-width="1" transform="translate(0 -1)"/>'+
   '<g transform="translate('+u+' '+v+') rotate('+(-angle)+') scale('+k+')" stroke="#121821" stroke-width="1"><path d="M0 0L-2 9V32H2V9Z" fill="#dfe8ef"/><path d="M-3 20L-6 44V78L-4 96V105H4V96L6 78V44L3 20Z" fill="'+color+'"/><path d="M-4 31L-3 62V90" stroke="'+bright+'" stroke-width="2"/><rect x="-11" y="40" width="22" height="5" rx="2" fill="'+color+'"/><path d="M-5 55h10m-10 5h10m-10 5h10m-10 5h10m-10 5h10" stroke="#11172096" stroke-width="2"/></g>'
  }).join('')
 }
 leave(){
  this.drag=undefined;wires.innerHTML='';wires.setAttribute('hidden','');this.held='';this.tone=''
  field.replaceChildren()
 }
 update(){
  const w=this.w,p=w.power,net=solve(w),diag=diagnosis(w,net)
  text('summaryTitle','Линии');text('summaryCount',net.lamps.filter(n=>n>0).length+' / 3')
  el('progressBar').style.width=(net.lamps.filter(n=>n>0).length/3*100)+'%'
  text('screenTitle',this.session.lighting?'Освещение цеха':'Испытания')
  text('sourceState',p.feed?'СЕТЬ ВКЛ':'СЕТЬ ВЫКЛ')
  text('feed',p.feed?'Снять питание':'Подать напряжение')
  btn('feed').disabled=!p.feed&&p.trip>=0
  el('feed').classList.toggle('onAir',p.feed)
  el('releaseTrip').hidden=p.trip===-1;btn('releaseTrip').disabled=p.feed
  ;(el('exercise') as HTMLSelectElement).disabled=p.feed
  btn('reloadExercise').disabled=p.feed
  el('sourceState').classList.toggle('powered',p.feed)
  const blind=!this.session.practice&&[3,4].includes(w.task.id)
  if(blind&&diag.state==='warn'){
   diag.title='Параметры вне проекта';diag.hint='Сравни цепи с чертежом в журнале и проверь мультиметром.'
  }else if(blind&&diag.state==='fault'&&!p.feed)diag.hint='Проверь прозвонкой, где замкнулась цепь. После ремонта сбрось защиту.'
  this.flow.update(net,blind,diag)
  el('instruction').dataset.status=diag.state
  text('taskTitle',diag.title);text('taskHelp',diag.hint)
  if(this.lastTrip!==p.trip&&p.trip!==-1){
   this.sound('trip')
   field.animate([{boxShadow:'inset 0 0 80px #ff632995'},{boxShadow:'none'}],{duration:700})
  }
  this.lastTrip=p.trip
  for(let i=0;i<4;i++){
   const b=btn('breaker'+i)
   b.disabled=!present(w,i?i-1:13)
   b.innerHTML='<i></i>QF'+(i+1)+'<b>'+(p.trip===i?'КЗ':p.closed[i]?'I':'O')+'</b>'
   b.className=p.trip===i?'trip':p.closed[i]?'closed':''
   b.setAttribute('aria-label','Автомат QF'+(i+1))
   b.setAttribute('aria-pressed',String(p.closed[i]))
  }
  el('pilot').innerHTML=net.lamps.map((n,i)=>'<span class="'+(n>0?n===i+1?'ok':'warn':'')+'"><i></i>XT'+(i+1)+' <b>'+phaseName(n)+'</b></span>').join('')
  this.display()
 }
 layout(view:View){
  this.view=view
  field.replaceChildren()
  wires.removeAttribute('hidden')
  const w=this.w
  const dot=(point:XY,cls:string,label:string,aria:string)=>{
   const b=document.createElement('button'),{x,y}=this.xy(point)
   b.className=cls;b.textContent=label;b.title=aria;b.setAttribute('aria-label',aria)
   b.style.left=x+'px';b.style.top=y+'px';field.append(b);return b
  }
  const width=Math.min(25,view.scale*.045)
  field.style.setProperty('--pin',Math.max(14,width)+'px')
  points.forEach((q,i)=>{
   if(!present(w,i))return
   const top=i>=9&&i!==12
   const label=i>=13?q.tag:i>=6&&i<9?'XT'+(i-5):i===12?'N':''
   const b=dot(q,'contact '+(top?'upper':''),'','Контакт '+q.tag)
   b.dataset.point=String(i)
   if(label)b.innerHTML='<span>'+label+'</span>'
   b.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();this.place(this.active,i)}}
  })
  for(let i=0;i<4;i++)if(present(w,i?i-1:13)){
   const b=dot({x:cellX(i?5+i:2),y:1.466},'leverPad'+(w.power.trip===i?' tripped':''),'QF'+(i+1),'Рычаг QF'+(i+1))
   b.onclick=()=>this.flip(i)
  }
  text('controls',view.zoom>1?'Тяни фон для сдвига · % — сброс':'Щупы — мышью · Рычаги QF — клик · Колесо — масштаб')
  this.flow.layout(q=>this.xy(q))
  this.display()
 }
}
