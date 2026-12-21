import {Network,neutral} from './electric'
import {loadPaths,litMask,matchesPreset,presets,zones,Path} from './flow'
import {Session} from './session'
import {distance,pathOf,XY} from './wiring'

const el=(id:string)=>document.getElementById(id)!
const inks=['','#ffbf43','#34f0e2','#ca97ff']
const bulb='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22c0-5-4-4-4-10a8 8 0 0 1 16 0c0 6-4 5-4 10ZM13 25h6m-5 3h4"/><path class="rays" d="m4 4 2 2M2 13h2m22-7 2-2m0 9h2M16 22v-7l-3-3m3 3 3-3"/></svg>'

export class FlowDesk{
 private enabled=false
 private filter=0
 private paths:Path[]=[]
 private preset=0
 private get visible(){return this.enabled&&!el('flowToggle').hidden}
 constructor(private session:Session,redraw:()=>void,sound:(s:string)=>void){
  try{this.enabled=localStorage.getItem('shop.flow')==='on'}catch{}
  el('controls').insertAdjacentHTML('beforebegin','<button id="flowToggle" class="sub" aria-label="Путь тока">Путь тока</button>')
  el('testBar').insertAdjacentHTML('beforebegin','<div id="routes" hidden></div>')
  el('flowToggle').onclick=()=>{
   this.enabled=!this.enabled;this.filter=0
   try{localStorage.setItem('shop.flow',this.enabled?'on':'off')}catch{}
   redraw()
  }
  if(!session.lab)return
  el('exerciseBox').insertAdjacentHTML('beforebegin','<button id="changePanel" class="sub"></button>')
  el('changePanel').textContent=session.lighting?'ЩР-01 · Распределение ↗':'ЩО-01 · Освещение ↗'
  el('changePanel').onclick=()=>location.hash=(session.lighting?'test':'lighting')+(location.hash.endsWith('-room')?'-room':'')
  el('changePanel').insertAdjacentHTML('beforebegin','<button class="sub" id="openSopt">СОПТ · Два ввода и АБ ↗</button>')
  el('openSopt').onclick=()=>location.hash=location.hash.endsWith('-room')?'sopt-room':'sopt'
  el('openSopt').insertAdjacentHTML('afterend','<button class="sub" id="openMotor">ШУД-01 · Двигатель ↗</button>')
  el('openMotor').onclick=()=>location.hash=location.hash.endsWith('-room')?'motor-room':'motor'
  if(!session.lighting)return
  el('instruction').insertAdjacentHTML('afterend','<div id="lightingDesk"><select id="shiftGoal" aria-label="Задание освещения"></select></div>')
  const select=el('shiftGoal') as HTMLSelectElement
  presets.forEach(({name},i)=>select.add(new Option(name,String(i))))
  select.onchange=()=>{this.preset=+select.value;select.blur();redraw()}
  el('record').onclick=()=>{
   session.recordLights(this.preset)
   sound('click');redraw()
  }
  zones.forEach((zone,i)=>{
   const b=document.createElement('button')
   b.id='zone'+i;b.innerHTML=bulb+'<span>'+zone+'<small></small></span><i></i>'
   b.onclick=()=>{session.toggleZone(i);sound('click');redraw()}
   el('lightingDesk').append(b)
  })
 }
 update(net:Network,blind:boolean,diag:{state:string;title:string;hint:string}){
  const {world:w,switches,lighting}=this.session
  el('flowToggle').hidden=blind
  el('flowToggle').setAttribute('aria-pressed',String(this.visible))
  this.paths=loadPaths(w,switches,net)
  if(!this.paths.some(p=>p.phase===this.filter))this.filter=0
  this.legend()
  if(!lighting)return
  const mask=litMask(this.paths),goal=presets[this.preset].mask
  const ok=matchesPreset(w,mask,goal)
  const passed=(i:number)=>!!(this.session.completedLights&(1<<i))
  const score=presets.filter((_,i)=>passed(i)).length
  const select=el('shiftGoal') as HTMLSelectElement
  presets.forEach((p,i)=>select.options[i].text=(passed(i)?'✓ ':'')+p.name)
  el('summaryTitle').textContent='Свет в зонах'
  el('summaryCount').textContent=this.paths.length+' / 3'
  el('progressBar').style.width=this.paths.length*100/3+'%'
  el('checkHint').textContent='Задания освещения · '+score+' / '+presets.length
  const record=el('record') as HTMLButtonElement
  record.disabled=!ok||passed(this.preset)
  record.textContent=passed(this.preset)?'✓ Задание зачтено':'Сдать задание'
  zones.forEach((zone,i)=>{
   const b=el('zone'+i),on=!!(switches&(1<<i)),lit=!!(mask&(1<<i))
   const label='S'+(i+1)+' · '+(lit?'светит':on?'нет питания':'выкл')
   b.classList.toggle('lit',lit)
   b.setAttribute('aria-pressed',String(on))
   b.setAttribute('aria-label',zone+' · XT'+(i+1)+' · '+label)
   b.querySelector('small')!.textContent=label
  })
  if(w.power.trip>=0)return
  if(w.power.feed&&net.phases[neutral]!==0){
   diag.state='warn';diag.title='Нет возврата на XT4'
   diag.hint='Проверь клемму N. Напряжение на выходе ещё не означает, что лампа светит.'
   return
  }
  const list=zones.filter((_,i)=>goal&(1<<i)).join(' + ')
  if(!w.power.feed||diag.state==='good'){
   diag.state=ok?'good':'idle'
   diag.title=(ok?'✓ Готово · ':'Включи свет · ')+list
   diag.hint=ok?(passed(this.preset)?'Задание зачтено. Esc — посмотри на свет в цехе.':'Нажми «Сдать задание» под мультиметром.'):(w.power.feed?'Оставь свет только в указанных зонах.':'Подай напряжение.')+' Управляй светом через S1–S3.'
  }
 }
 private legend(){
  const bar=el('routes')
  bar.hidden=!this.visible;bar.replaceChildren()
  if(!this.visible)return
  if(!this.paths.length){
   bar.textContent=this.session.world.power.feed?'Нет замкнутых цепей нагрузки':'Подай напряжение, чтобы увидеть путь тока'
   return
  }
  for(const {phase,output,leads} of this.paths){
   const b=document.createElement('button')
   b.style.setProperty('--ink',inks[phase])
   const route=['L'+phase,'QF1',...leads.slice(1).map(w=>'QF'+(w.id+2)),'XT'+(output+1)]
   if(this.session.lighting)route.push('S'+(output+1))
   b.textContent=route.join(' › ')
   b.title=(this.filter===phase?'Показать все линии':'Выделить линию')+' · '+leads.map(w=>w.label).join(' → ')
   b.setAttribute('aria-pressed',String(this.filter===phase))
   b.onclick=()=>{
    this.filter=this.filter===phase?0:phase
    this.legend()
    this.draw()
   }
   bar.append(b)
  }
 }
 private project?:(q:XY)=>XY
 layout(project:(q:XY)=>XY){
  this.project=project;this.draw()
  if(this.visible)el('controls').textContent='Стрелки ведут к нагрузке. При переменном токе направление меняется.'
 }
 private draw(){
  const field=el('terminals'),project=this.project
  field.querySelector('.flowOverlay')?.remove()
  if(!this.visible||!project||!this.paths.length)return
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.classList.add('flowOverlay');svg.setAttribute('aria-hidden','true')
  const strokes:string[]=[],arrows:string[]=[]
  for(const {phase,leads} of this.paths){
   if(this.filter&&phase!==this.filter)continue
   for(const wire of leads){
    const pts=pathOf(wire).map(project),d='M'+pts.map(p=>p.x+','+p.y).join(' L')
    const len=pts.slice(1).reduce((sum,p,i)=>sum+distance(pts[i],p),0)
    const count=Math.max(1,Math.round(len/66)),duration=len/78
    strokes.push(`<path d="${d}" stroke="#091729" stroke-width="7"/><path d="${d}" stroke="${inks[phase]}" stroke-width="4"/>`)
    for(let i=0;i<count;i++){
     const offset=duration*(i+.5)/count
     arrows.push(`<g><animateMotion path="${d}" dur="${duration}s" begin="-${offset}s" rotate="auto" repeatCount="indefinite"/>
      <path d="M-4 -5L3 0 -4 5" stroke="#13202b" stroke-width="5"/>
      <path d="M-4 -5L3 0 -4 5" stroke="white" stroke-width="2.5"/></g>`)
    }
   }
  }
  svg.innerHTML=strokes.join('')+arrows.join('')
  field.prepend(svg)
  if(still)svg.pauseAnimations()
 }
}
