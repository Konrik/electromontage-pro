import {Session} from './session'
import {Toolkit} from './tools'
import {Leads} from './leads'
import {clamp} from './world'
import {Wire,Tool,XY,jobs,dest,actual,targets,colors,colorNames,sizes,measured,pathOf,suggested,required,connected,wireProblem,jobReady,complete,distance,names,drivers,channelsY,channelsX} from './wiring'
const el=(s:string)=>document.getElementById(s)!
const btn=(s:string)=>el(s) as HTMLButtonElement
const show=(s:string,on:boolean)=>el(s).hidden=!on
const text=(s:string,value:string)=>el(s).textContent=value
const board=el('wiring'),mark=el('mark') as HTMLInputElement,section=el('section') as HTMLSelectElement
const toPort=el('toPort') as HTMLSelectElement
const status=['Срез','Зачищен','Обжат','Закреплён']
const verbs=['Зачистить','Обжать','Закрепить','Освободить']
const draft=(id:number):Wire=>({id,via:[],color:id,size:1.5,label:jobs[id].label,ends:[0,0]})
const ends=[0,1] as const
const letters=['А','Б']
type Chart={cx:number;cy:number;scale:number;hints:boolean;zoom:number}
type Drag={mode:'start'|'node'|'blank';x:number;y:number;i:number;moved:boolean}

export class CableDesk{
 private index=0
 private spool=jobs.map(j=>draft(j.id))
 private phases=jobs.map(()=>0) // 0 reel, 1 tracing, 2 measured
 private dragging?:Drag
 private rev=-1
 private chart:Chart={cx:0,cy:0,scale:1,hints:true,zoom:1}
 private lastWire?:Wire
 private release=false
 private cursor?:XY
 private swatches:HTMLButtonElement[]=[]
 private lines:HTMLButtonElement[]=[]
 private get w(){return this.session.world}
 private get stock(){return this.spool[this.index]}
 private get task(){return actual(this.fixed||this.stock)}
 private get fixed(){return this.w.wires.find(w=>w.id===this.index)}
 private get phase(){return this.phases[this.index]}
 private set phase(n:number){this.phases[this.index]=n}
 private get possible(){return jobReady(this.w,this.index,dest(this.fixed||this.stock))}
 private get tool(){return this.kit.tool}
 private get needed():Tool{
  const w=this.fixed
  if(!w)return this.phase===2?'cut':'hand'
  if(this.release||complete(w))return 'driver'
  return required(Math.min(...w.ends))
 }
 constructor(private session:Session,private kit:Toolkit,private leads:Leads,private refresh:()=>void,private dirty:()=>void,private pan:(x:number,y:number)=>void,private notify:(s:string)=>void){
  for(const j of jobs){
   const b=document.createElement('button')
   b.innerHTML='<i></i><span>'+j.label+'</span><b>'+j.a.tag+' → '+j.b.tag+'</b><em></em>'
   b.onclick=()=>this.select(j.id)
   el('jobs').append(b);this.lines.push(b)
  }
  colors.forEach((color,i)=>{
   const b=document.createElement('button')
   b.style.backgroundColor=color;b.title=colorNames[i];b.setAttribute('aria-label',b.title)
   b.onclick=()=>{this.stock.color=i;this.refresh()}
   el('colors').append(b);this.swatches.push(b)
  })
  targets.forEach((p,i)=>toPort.add(new Option(p.tag,String(i))))
  toPort.onchange=()=>{
   this.stock.to=Number(toPort.value);this.cursor=undefined;toPort.blur()
   if(this.phase===2)this.phase=1
   this.kit.select('hand')
  }
  for(const size of sizes)section.add(new Option(String(size).replace('.',','),String(size)))
  section.onchange=()=>{this.stock.size=+section.value;section.blur();this.redrawLead()}
  mark.oninput=()=>{this.stock.label=mark.value}
  mark.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){mark.blur();e.stopPropagation()}}
  btn('undo').onclick=()=>this.undo()
  btn('restart').onclick=()=>{this.stock.via=[];this.phase=0;this.kit.select('hand')}
  btn('discard').onclick=()=>{
   const wire=this.fixed
   if(!wire)return
   if(wire.ends.includes(3)){
    this.release=!this.release;this.kit.select('driver')
   }else{
    this.session.send({kind:'discard',id:this.index,rev:this.w.rev,tool:this.tool})
   }
  }
  btn('nextWire').onclick=()=>this.select(this.next())
  board.onpointerdown=e=>this.down(e)
  board.onpointermove=e=>this.move(e)
  board.onpointerup=e=>this.up(e)
  board.onpointercancel=()=>{this.dragging=undefined;this.cursor=undefined;this.redrawLead()}
  board.onpointerleave=()=>{if(!this.dragging){this.cursor=undefined;this.redrawLead()}}
  board.oncontextmenu=e=>{e.preventDefault();this.undo()}
 }
 private next(){
  const todo=jobs.filter(j=>!this.w.wires.some(c=>c.id===j.id&&complete(c)))
  return (todo.find(j=>jobReady(this.w,j.id))||todo[0])?.id??0
 }
 resetDrafts(){
  this.spool=jobs.map(j=>draft(j.id));this.phases.fill(0);this.index=0
  this.dragging=undefined;this.cursor=undefined;this.lastWire=undefined
 }
 start(){
  const active=this.w.wires.find(w=>w.id===this.index&&!complete(w))??this.w.wires.find(w=>!complete(w))
  const tracing=this.phases.findIndex((phase,id)=>phase>0&&jobReady(this.w,id)&&!this.w.wires.some(w=>w.id===id))
  this.select(active?.id??(tracing>=0?tracing:this.next()),false)
 }
 private select(i:number,redraw=true){
  this.index=i;this.release=false;this.lastWire=this.fixed;this.cursor=undefined;this.dragging=undefined
  this.kit.cancel();this.kit.tool=this.needed
  if(redraw)this.refresh()
 }
 leave(){
  this.dragging=undefined;this.cursor=undefined
  this.leads.draft(0,0,1,[])
 }
 private undo(){
  if(this.fixed||!this.phase)return
  if(this.phase===2)this.phase=1
  else if(this.stock.via.length)this.stock.via.pop()
  else this.phase=0
  this.cursor=undefined;this.kit.select('hand')
 }
 key(code:string){
  if(code==='Backspace'||code==='Delete')this.undo()
 }
 private xy(p:XY){
  const c=this.chart
  return {x:c.cx+p.x*c.scale,y:c.cy-(p.y-1.295)*c.scale}
 }
 private atDestination(e:PointerEvent){
  // Use pointer distance in screen pixels before snapping to a channel.
  const rect=board.getBoundingClientRect(),b=this.xy(this.task.b)
  return Math.hypot(e.clientX-rect.left-b.x,e.clientY-rect.top-b.y)<Math.min(14,this.chart.scale*.027)
 }
 private where(e:PointerEvent){
  const rect=board.getBoundingClientRect(),c=this.chart
  let x=(e.clientX-rect.left-c.cx)/c.scale,y=1.295-(e.clientY-rect.top-c.cy)/c.scale
  const {a,b,id}=this.task
  const last=this.stock.via.at(-1)??a
  if(!e.shiftKey){
   const near=(v:number,vs:number[])=>vs.reduce((n,q)=>Math.abs(v-q)<Math.abs(v-n)?q:n,Infinity)
   const points=suggested(id,dest(this.stock))
   const snapX=near(x,[a.x,b.x,last.x,...channelsX,...points.map(p=>p.x)])
   const snapY=near(y,[...channelsY,last.y,...points.map(p=>p.y)])
   if(Math.abs(x-snapX)<.019)x=snapX
   if(Math.abs(y-snapY)<.025)y=snapY
  }
  return {x:clamp(x,-.455,.455),y:clamp(y,.87,1.72)}
 }
 private down(e:PointerEvent){
  if(e.button!==0||this.dragging)return
  const element=(e.target as HTMLElement).closest('button')
  const mode=element?.dataset.role
  if(element&&!mode)return
  if(mode==='start'&&this.phase!==0)return
  if(mode==='dest'){
   if(this.phase===1&&this.tool==='hand')this.measured()
   else this.notify('Сначала нажми на А инструментом «Провод»')
   return
  }
  if(mode==='start'){
   if(this.tool!=='hand'){this.notify('Выбери «Провод» на панели инструментов');return}
   this.phase=1
   mark.blur();section.blur()
  }
  this.dragging={mode:mode==='start'?'start':mode==='node'?'node':'blank',x:e.clientX,y:e.clientY,i:Number(element?.dataset.i),moved:false}
  board.setPointerCapture(e.pointerId)
  if(mode==='start')this.refresh()
 }
 private move(e:PointerEvent){
  const d=this.dragging
  if(d){
   const dx=e.clientX-d.x,dy=e.clientY-d.y
   if(!d.moved&&Math.hypot(dx,dy)<3)return
   d.moved=true;d.x=e.clientX;d.y=e.clientY
   if(d.mode==='blank'&&this.chart.zoom>1){this.pan(dx,dy);return}
   if(d.mode==='node'){
    this.stock.via[d.i]=this.where(e);this.cursor=undefined
    const node=board.querySelector<HTMLElement>('[data-i="'+d.i+'"]')
    if(node)this.place(node,this.stock.via[d.i])
    this.redrawLead();return
   }
  }
  if(!this.possible||this.fixed||this.tool!=='hand'||this.phase!==1)return
  const q=this.where(e)
  this.cursor=this.atDestination(e)?this.task.b:q
  this.redrawLead()
 }
 private up(e:PointerEvent){
  if(e.button!==0)return
  const d=this.dragging;this.dragging=undefined
  if(!d||this.fixed||!this.possible)return
  if(d.mode==='node'){this.refresh();return}
  if(d.mode==='start'&&!d.moved||d.mode==='blank'&&d.moved&&this.chart.zoom>1)return
  if(this.tool!=='hand'||this.phase!==1)return
  const q=this.where(e)
  if(d.mode==='start'&&d.moved){
   const rect=board.getBoundingClientRect()
   const i=targets.findIndex((p,k)=>!toPort.options[k].disabled&&Math.hypot(this.xy(p).x+rect.x-e.clientX,this.xy(p).y+rect.y-e.clientY)<13)
   if(i>=0){this.stock.to=i;this.measured();return}
  }
  if(this.atDestination(e)){this.measured();return}
  if(this.stock.via.length>=24){this.notify('До 24 изгибов на провод');return}
  if(distance(q,this.stock.via.at(-1)||this.task.a)>.012){
   this.stock.via.push(q);this.cursor=undefined;this.refresh()
  }
 }
 private measured(){
  this.cursor=undefined;this.phase=2
  this.refresh()
 }
 private redrawLead(){
  const placed=this.fixed
  const pts=placed?pathOf(placed):this.phase===2?pathOf(this.stock):this.phase===1?[this.task.a,...this.stock.via,...(this.cursor?[this.cursor]:[])]:[]
  if(!this.possible)pts.length=0
  text('length',Math.round(measured(pts)*1000)+' мм')
  this.leads.draft(this.index,this.stock.color,this.stock.size,placed?[]:pts)
  this.dirty()
 }
 private place(el:HTMLElement,p:XY){
  const {x,y}=this.xy(p)
  el.style.left=x+'px';el.style.top=y+'px'
 }
 private action(end:0|1){
  const w=this.fixed
  if(this.rev!==this.w.rev)return this.notify('Панель изменилась. Повтори действие')
  if(!w){
   const msg=wireProblem(this.w,this.stock)
   if(msg)return this.notify(msg)
   this.session.send({kind:'cut',wire:this.stock,tool:this.tool,rev:this.rev})
  }else this.session.send({kind:'finish',id:w.id,end,reverse:this.release,tool:this.tool,rev:this.rev})
 }
 private hint(){
  const {a,b,label}=this.task,w=this.fixed
  let title=label+' · '+a.tag+' → '+b.tag,help=''
  const need=this.needed
  if(this.w.wires.some(q=>q.id!==this.index&&dest(q)===dest(this.stock))&&!w){title='Контакт Б занят';help='Выбери другую клемму слева или сними занявший её провод.'}
  else if(!this.possible){title='Нужны аппараты '+a.device+' и '+b.device;help='Открой «Монтаж» и установи их по чертежу.'}
  else if(this.release){title='Освободи зажимы';help='Удерживай инструмент на закреплённых концах, затем сними провод.'}
  else if(w&&complete(w)){
   title=connected(this.w)===jobs.length?'✓ Все шесть проводов закреплены':'✓ '+w.label+' закреплён с двух сторон'
   help=connected(this.w)===jobs.length?'Перейди в «Испытания», чтобы подать напряжение.':'Можно осмотреть результат в цехе или выбрать другое соединение.'
  }else if(!w&&this.phase===0){
   help='Выбери цвет и сечение. Нажми на А, чтобы начать прокладку.'
  }else if(!w&&this.phase===1){
   help='Клик — изгиб. Нажми Б для замера или «+» на другой клемме для смены адреса.'
  }else if(!w){
   title='Отрежь провод у точки Б';help='До резки можно перетаскивать изгибы. Удерживай ЛКМ на Б.'
  }else{
   const stage=Math.min(...w.ends)
   title=['Зачисти изоляцию','Обожми наконечники','Закрепи концы в зажимах'][stage]
   help='Удерживай ЛКМ на каждом оранжевом кружке до заполнения кольца.'
  }
  if(this.possible&&(!w||!complete(w)||this.release)&&this.tool!==need&&!(need==='driver'&&drivers(this.tool))){
   help='Выбери «'+names[need]+'» внизу. '+(need==='cut'?'Удерживай ЛКМ на Б.':need==='hand'?(this.phase===1?'Продолжи прокладку до Б.':'Начни с точки А.'):'Удерживай ЛКМ на выделенных концах.')
  }
  text('taskTitle',title);text('taskHelp',help)
 }
 updateSidebar(){
  const w=this.fixed,n=connected(this.w)
  if(w!==undefined&&!this.lastWire||!w&&this.lastWire){
   this.phase=0;this.spool[this.index]=draft(this.index);this.release=false;this.cursor=undefined
   if(!w)this.kit.tool='hand'
  }
  if(this.release&&!w?.ends.includes(3))this.release=false
  this.lastWire=w;this.rev=this.w.rev
  const lead=w||this.stock
  text('screenTitle','Проводка')
  text('summaryTitle','Закреплено');text('summaryCount',n+' / '+jobs.length)
  el('progressBar').style.width=n*100/jobs.length+'%'
  text('wireCount',n+' / '+jobs.length)
  this.lines.forEach((b,i)=>{
   const q=this.w.wires.find(w=>w.id===i)
   b.classList.toggle('active',i===this.index);b.classList.toggle('complete',!!q&&complete(q))
   const line=q??this.spool[i],target=dest(line)
   b.classList.toggle('missing',!jobReady(this.w,i,target))
   b.querySelector('b')!.textContent=jobs[i].a.tag+' → '+targets[target].tag
   b.querySelector('i')!.style.backgroundColor=colors[q?.color??this.spool[i].color]
   b.querySelector('em')!.textContent=q?complete(q)?'✓':'…':this.phases[i]?'•':!jobReady(this.w,i)?'–':''
  })
  this.swatches.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===lead.color));b.disabled=!!w})
  section.disabled=mark.disabled=toPort.disabled=!!w
  toPort.value=String(dest(lead))
  for(const [i,t] of targets.entries()){
   const opt=toPort.options[i],busy=this.w.wires.some(c=>c.id!==lead.id&&dest(c)===i)
   opt.disabled=busy||!jobReady(this.w,this.index,i)
   opt.textContent=t.tag+(i===this.index?' · по схеме':'')+(busy?' · занято':'')
  }
  toPort.classList.toggle('different',dest(lead)!==lead.id)
  section.value=String(lead.size)
  if(mark.value!==lead.label)mark.value=lead.label
  show('draftBtns',!w)
  btn('undo').disabled=btn('restart').disabled=!this.phase
  show('discard',!!w);show('nextWire',!!w&&complete(w)&&n<jobs.length&&!this.release)
  text('discard',this.release?'Отмена снятия':w?.ends.includes(3)?'Освободить зажимы':'Снять провод')
  el('ends').innerHTML=ends.map((e)=>{
   const stage=w?.ends[e]
   const tip=stage===undefined?'':'<span aria-hidden="true" class="tip tip'+stage+'" style="--jacket:'+colors[lead.color]+'"><em></em></span>'
   return '<div class="'+(stage===3?'secure':'')+'"><i>'+letters[e]+'</i><b>'+(e?this.task.b:this.task.a).tag+'</b>'+tip+'<span class="endState">'+(stage===undefined?(this.phase>e?'Отмечен':'Ожидание'):status[stage])+'</span></div>'
  }).join('')
  this.hint()
  this.kit.configure(true,true,this.needed)
 }
 layout(chart:Chart){
  this.chart=chart
  this.kit.hover()
  board.replaceChildren()
  text('controls',chart.zoom>1?'Тяни фон для сдвига · Нажми на % для сброса':'ПКМ — шаг назад · Shift — без привязки · 1–6 — инструмент')
  const w=this.fixed,{a,b,id}=this.task
  const badge=(p:XY,s:string,offset:number,cls='')=>{
   const t=document.createElement('span')
   t.className='badge '+cls;t.textContent=s;this.place(t,p)
   t.style.marginTop=offset+'px';board.append(t)
  }
  this.redrawLead()
  if(!this.possible)return
  if(!w&&this.phase===1&&this.tool==='hand'){
   targets.forEach((point,i)=>{
    if(i===dest(this.stock)||toPort.options[i].disabled)return
    const t=document.createElement('button');t.className='otherPort';t.textContent='+';t.title='Подключить к '+point.tag
    t.setAttribute('aria-label',t.title);this.place(t,point);board.append(t)
    t.onpointerdown=e=>{if(e.button===0){e.stopPropagation();this.stock.to=i;this.measured()}}
   })
  }
  if(chart.hints){
   if(!w&&this.phase!==2){
    const points=[a,...suggested(id,dest(this.stock)),b].map(q=>this.xy(q))
    board.insertAdjacentHTML('afterbegin','<svg class="guides"><polyline points="'+points.map(q=>q.x+','+q.y).join(' ')+'" fill="none" stroke="#103951" stroke-width="2.5" stroke-dasharray="5 5"/>'+points.slice(1,-1).map(q=>'<circle cx="'+q.x+'" cy="'+q.y+'" r="4" fill="#ffffffcc" stroke="#103951" stroke-width="1.5"/>').join('')+'</svg>')
   }
   badge(a,a.tag,-26);badge(b,b.tag,b.direction>0?26:-26)
  }
  for(const q of this.w.wires){
   if(chart.hints&&q.id===id&&complete(q)&&!this.release){
    const pts=pathOf(q)
    let s=pts[0],t=pts[1]
    for(let i=2;i<pts.length;i++){
     if(distance(pts[i-1],pts[i])>distance(s,t)){s=pts[i-1];t=pts[i]}
    }
    badge({x:(s.x+t.x)/2,y:(s.y+t.y)/2},q.label,0,'routeLabel')
   }
  }
  if(!w&&this.phase){
   this.stock.via.forEach((p,i)=>{
    const node=document.createElement('button')
    node.className='bend';node.dataset.role='node';node.dataset.i=String(i)
    node.setAttribute('aria-label','Изгиб '+(i+1));this.place(node,p);board.append(node)
   })
  }
  for(const end of ends){
   const q=end?b:a,t=document.createElement('button'),l=letters[end]
   const stage=w?.ends[end]
   const engage=w?(this.release?stage===3:stage!==3&&stage===Math.min(...w.ends)):end===0?this.phase===0:this.phase>0
   t.className='socket'+(engage?' next':stage===3?' secured':'')
   t.textContent=stage===3&&!this.release?'✓':l
   t.setAttribute('aria-label',l+' · '+q.tag+' · '+(stage===undefined?this.phase===2&&end?'Отрезать':end?'Конец':'Начало':verbs[stage]))
   this.place(t,q);board.append(t)
   if(!w&&this.phase!==2){
    t.dataset.role=end?'dest':'start'
    t.onkeydown=e=>{
     if(e.code!=='Enter'&&e.code!=='Space')return
     if(!end&&this.phase===0){this.phase=1;this.refresh()}else if(end&&this.phase===1)this.measured()
    }
   }else if(!w&&!end)t.onclick=()=>this.notify('Точка реза — Б')
   else if(w&&(this.release?stage!==3:stage===3))t.onclick=()=>this.notify(stage===3?'Этот конец уже закреплён':'Зажим свободен')
   else{
    const need=w?this.release?'driver':required(stage!):'cut'
    if(need===this.tool||need==='driver'&&drivers(this.tool)){
     const pos=this.xy(q)
     this.kit.attach(t,pos.x,pos.y,'w'+id+end+need,()=>this.action(end),this.release)
    }else t.onclick=()=>this.notify('Выбери инструмент «'+names[need]+'»')
   }
  }
 }
}
