import * as T from 'three'
import {Kind,Part,amount,kinds,catalog,mark,total,score,plan,has,seated,ready,position,problem,removalProblem,nextPart,pitch,cellX,same} from './kit'
import {bench,canBuild,clamp,stock} from './world'
import {centered,focusedPanel,Installed,model,studio,breakerKind,snapPose} from './models'
import {MeterDesk} from './meter'
import {solve} from './electric'
import {Indicators} from './models'
import {Session} from './session'
import {Inspection} from './inspection'
import {Toolkit} from './tools'
import {CableDesk} from './cableDesk'
import {Leads} from './leads'
import {Tool,drivers,jobReady,jobs,touches} from './wiring'

type Mode='bench'|'bag'|'build'|'inspect'
const el=(s:string)=>document.getElementById(s)!
const btn=(s:string)=>el(s) as HTMLButtonElement
const show=(s:string,on:boolean)=>el(s).hidden=!on
const text=(s:string,value:string)=>el(s).textContent=value
const label=(p:Part)=>mark(p)||catalog[p.kind].name
const latchKey=(p:Part)=>'latch-'+p.row+'-'+p.at
const ui=el('station'),view=el('viewport'),places=el('places')
export class Station{
 active=false;mode:Mode='bag';selected:Kind='rail'
 private hints=true;private remove=false
 private zoom=1;private offset=new T.Vector2()
 private renderer=new T.WebGLRenderer({canvas:el('studio'),alpha:true,antialias:true})
 private camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
 private scene=studio(true)
 private panel:T.Group
 private mounted=new Installed(this.scene)
 private kit:Toolkit
 private desk:CableDesk
 private leads=new Leads(this.scene)
 private wiring=false
 private testing=false
 private meter:MeterDesk
 private pilots=new Indicators(this.scene)
 private driver:Tool='driver'
 private ghosts=new Map<Kind,T.Group>()
 private previews=new Map<Kind,T.Group>()
 private ghost?:T.Group
 private hooked?:{part:Part;rev:number;mesh:T.Group}
 private samples={main:model('main'),single:model('single')}
 private dirty=true;private last='';private lastRevision=-1;private W=0;private H=0;private scale=1
 private inspection:Inspection
 private panelView?:{part:Part;selection:Kind;zoom:number;offset:T.Vector2}
 private held=false;private prevX=0;private prevY=0
 private pending?:{part:Part;remove:boolean;rev:number;time:number}
 private tiles=new Map<Kind,HTMLButtonElement>()
 private dragKind?:Kind
 get build(){return this.mode==='build'}
 get depot(){return this.mode==='bench'}
 constructor(private session:Session,private onClose:()=>void,private travel:(dest:'bench'|'cabinet')=>void,private notify:(msg:string)=>void,private audio:()=>void,sound:(tool:Tool)=>void,meterSound:(s:string)=>void){
  this.inspection=new Inspection(()=>{this.offset.set(0,0);this.zoomTo(1)},audio)
  this.renderer.shadowMap.enabled=true
  this.renderer.shadowMap.type=T.PCFSoftShadowMap
  this.panel=focusedPanel(session.cabinet)
  this.scene.add(this.panel)
  this.camera.position.z=3
  this.renderer.setSize(148,130,false)
  this.panel.visible=false
  for(const [i,k] of kinds.entries()){
   const sample=centered(k,k==='rail'?2.15:1.55)
   sample.rotation.set(.29,-.47,k==='rail'?.53:0)
   this.previews.set(k,sample);this.scene.add(sample)
   this.renderer.render(this.scene,this.camera)
   const image=this.renderer.domElement.toDataURL()
   sample.visible=false
   const ghost=model(k)
   ghost.traverse(c=>{
    if(c instanceof T.Mesh)c.material=new T.MeshBasicMaterial({color:0x11ac7b,opacity:.43,transparent:true,depthWrite:false})
   })
   ghost.visible=false;this.ghosts.set(k,ghost);this.scene.add(ghost)
   const b=document.createElement('button')
   b.className='tile';b.title=(i+1)+' · '+catalog[k].name
   b.innerHTML='<img alt="" src="'+image+'"><span><b>'+catalog[k].name+'</b><span></span></span><i></i>'
   b.onclick=()=>this.pick(k)
   b.ondragstart=e=>{
    if(!this.build||!this.session.me.bag[k]){e.preventDefault();return}
    e.dataTransfer?.setData('text/plain',k)
    this.dragKind=k;this.pick(k)
   }
   b.ondragend=()=>{this.dragKind=undefined;this.hideGhost()}
   el('items').appendChild(b);this.tiles.set(k,b)
  }
  this.kit=new Toolkit(this.renderer,()=>this.dirty=true,this.notify,sound)
  this.desk=new CableDesk(session,this.kit,this.leads,()=>this.refresh(),()=>this.dirty=true,(x,y)=>{
   this.offset.x+=x;this.offset.y+=y;this.layout()
  },this.notify)
  this.meter=new MeterDesk(session,reset=>{if(reset)this.desk.resetDrafts();this.refresh()},(x,y)=>{
   this.offset.x+=x;this.offset.y+=y;this.layout()
  },this.notify,meterSound)
  btn('testTab').onclick=()=>this.switchWork(false,true)
  this.kit.onChange=()=>{if(drivers(this.kit.tool))this.driver=this.kit.tool;this.refresh()}
  btn('partsTab').onclick=()=>this.switchWork(false)
  btn('wireTab').onclick=()=>this.switchWork(true)
  btn('leave').onclick=()=>this.back()
  btn('scheme').onclick=()=>{this.hints=!this.hints;this.refresh()}
  btn('remove').onclick=()=>{this.kit.cancel();this.remove=!this.remove;this.refresh()}
  btn('takeAll').onclick=()=>this.session.send({kind:'take',item:'all'})
  btn('returnAll').onclick=()=>this.session.send({kind:'return',item:'all'})
  btn('take').onclick=()=>{
   if(this.depot)this.session.send({kind:'take',item:this.selected})
   else{
    this.session.send({kind:'hold',item:this.session.me.hand===this.selected?null:this.selected})
    this.close()
   }
  }
  btn('put').onclick=()=>this.session.send({kind:'return',item:this.selected})
  btn('route').onclick=()=>{
   const to=this.depot||amount(this.session.me.bag)||this.session.world.parts.length===total?'cabinet':'bench'
   this.close();this.travel(to)
  }
  btn('minus').onclick=()=>this.zoomTo(this.zoom/1.22)
  btn('plus').onclick=()=>this.zoomTo(this.zoom*1.22)
  btn('scale').onclick=()=>{this.offset.set(0,0);if(!this.build)this.inspection.reset();this.zoomTo(1)}
  view.onwheel=e=>{e.preventDefault();this.zoomTo(this.zoom*(e.deltaY<0?1.14:1/1.14),e.clientX,e.clientY)}
  view.oncontextmenu=e=>e.preventDefault()
  const canvas=this.renderer.domElement
  canvas.onpointerdown=e=>{
   this.held=true;this.prevX=e.clientX;this.prevY=e.clientY
   canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
   if(!this.held)return
   const dx=e.clientX-this.prevX,dy=e.clientY-this.prevY
   this.prevX=e.clientX;this.prevY=e.clientY
   if(this.build||e.buttons===2){
    this.offset.x+=dx;this.offset.y+=dy;this.layout()
   }else{
    const m=this.previews.get(this.selected)!
    m.rotateOnWorldAxis(new T.Vector3(0,1,0),dx*.012)
    m.rotateOnWorldAxis(new T.Vector3(1,0,0),dy*.012)
    this.inspection.drag();this.dirty=true
   }
  }
  canvas.onpointerup=canvas.onpointercancel=()=>this.held=false
 }
 private switchWork(wire:boolean,test=false){
  if(this.wiring===wire&&this.testing===test)return
  if(!test&&this.session.world.power.feed){this.notify('Сними питание перед монтажом');return}
  if(this.testing)this.meter.leave()
  this.testing=test
  this.wiring=wire;this.remove=false;this.kit.cancel()
  this.zoom=1;this.offset.set(0,0)
  if(wire)this.desk.start()
  else{this.desk.leave();this.kit.tool=this.driver}
  this.refresh()
 }
 open(mode:Mode,item?:Kind){
  this.unhook()
  this.panelView=undefined
  this.active=true;this.mode=mode;ui.hidden=false;this.remove=false;this.hints=true;this.pending=undefined
  this.zoom=1;this.offset.set(0,0);this.held=false;this.last=''
  const p=this.session.me,w=this.session.world
  this.testing=this.build&&(this.session.lab||(!this.session.practice&&w.task.id===1)||w.power.feed||w.power.trip>=0)
  this.wiring=!this.testing&&this.build&&(score(w.parts)===total||this.session.practice&&jobs.some(j=>jobReady(w,j.id)))
  this.kit.cancel()
  if(this.wiring)this.desk.start()
  else this.kit.tool=this.driver
  this.selected=item??(this.build?nextPart(w.parts,p.bag)?.kind:mode==='bag'?p.hand:undefined)
    ??kinds.find(k=>(this.depot?stock(w):p.bag)[k])??'rail'
  if(!this.build)this.inspection.open(this.selected,this.previews.get(this.selected)!)
  this.refresh(true)
 }
 private inspectMounted(part:Part){
  this.panelView={part,selection:this.selected,zoom:this.zoom,offset:this.offset.clone()}
  this.mode='inspect'
  this.kit.cancel()
  this.pick(part.kind)
 }
 private back(){
  const saved=this.panelView
  if(!saved)return this.close()
  this.panelView=undefined
  this.mode='build';this.selected=saved.selection
  this.zoom=saved.zoom;this.offset.copy(saved.offset);this.held=false
  if(this.session.world.power.feed)this.switchWork(false,true)
  else this.refresh(true)
 }
 close(){if(!this.active)return;this.unhook();this.active=false;ui.hidden=true;this.meter.leave();this.kit.cancel();this.desk.leave();this.hideGhost();this.onClose()}
 changeOrder(){
  this.desk.resetDrafts()
  if(this.panelView)this.close()
  if(this.active){this.meter.leave();this.hideGhost();this.desk.leave();this.open(this.mode)}
 }
 key(code:string){
  if(code==='Escape'&&this.hooked){this.unhook();this.refresh();return}
  if(code==='Escape'||code==='Tab'||code==='KeyI'&&!this.build)return this.back()
  if(code==='KeyT'&&this.build)return this.switchWork(false,true)
  if(code==='KeyM'&&this.build&&!this.testing)btn('scheme').click()
  if(code==='KeyV'&&this.build)return this.switchWork(!this.wiring)
  if(this.testing)return
  if(this.wiring){
   if(/^Digit[1-6]$/.test(code))this.kit.choose(code)
   else this.desk.key(code)
   return
  }
  if(this.build&&/^Digit[56]$/.test(code)&&this.kit.choose(code))return
  if(/^Digit[1-5]$/.test(code))this.pick(kinds[Number(code.slice(-1))-1])
  if(code==='KeyR'&&this.build)btn('remove').click()
  if(code==='KeyG'&&!btn('route').hidden)btn('route').click()
 }
 private pick(k:Kind){
  this.unhook();this.kit.cancel()
  this.selected=k;this.remove=false
  if(!this.build){
   this.zoom=1;this.offset.set(0,0);this.inspection.open(k,this.previews.get(k)!)
  }
  this.refresh()
 }
 private zoomTo(z:number,x?:number,y?:number){
  const next=clamp(z,this.build?1:.55,this.build?3:2.6)
  if(this.build||next>1){
   const b=view.getBoundingClientRect(),rx=x===undefined?0:x-b.left-b.width/2,ry=y===undefined?0:y-b.top-b.height/2
   this.offset.set(rx+(this.offset.x-rx)*next/this.zoom,ry+(this.offset.y-ry)*next/this.zoom)
  }else this.offset.set(0,0)
  this.zoom=next;this.layout()
 }
 private layout(){
  const {clientWidth:w,clientHeight:h}=view
  if(!w||!h)return
  if(this.W!==w||this.H!==h){
   this.renderer.setPixelRatio(Math.min(2,devicePixelRatio))
   this.renderer.setSize(w,h,false);this.W=w;this.H=h
  }
  const freeWidth=Math.max(w*.65,w-86)
  const span=this.build?Math.min(w/1.125,h/.943):Math.min(freeWidth/(this.selected==='rail'?2.3:1.95),h/(this.selected==='rail'?2.34:2.12))
  this.scale=span*this.zoom
  const mx=Math.max(0,this.build?(this.scale*1.11-w)/2:this.scale-span),my=Math.max(0,this.build?(this.scale*.96-h)/2:this.scale-span)
  this.offset.x=clamp(this.offset.x,-mx,mx);this.offset.y=clamp(this.offset.y,-my,my)
  const c=this.camera
  c.left=-w/2/this.scale;c.right=-c.left;c.top=h/2/this.scale;c.bottom=-c.top
  c.position.set(-this.offset.x/this.scale,(this.build?1.295:0)+this.offset.y/this.scale,3)
  c.updateProjectionMatrix();this.dirty=true
  text('scale',Math.round(this.zoom*100)+'%')
  if(this.build)text('controls',this.zoom>1?'Тяни фон для сдвига  ·  ПКМ — снять  ·  Нажми на % для сброса':'ЛКМ — установка или осмотр  ·  ПКМ — снять  ·  Колесо — масштаб')
  this.targets()
 }
 private hideGhost(){
  if(this.ghost){this.ghost.visible=false;this.ghost=undefined;this.dirty=true}
  text('floating','')
 }
 private unhook(){
  if(!this.hooked)return
  this.scene.remove(this.hooked.mesh);this.hooked=undefined;this.dirty=true
 }
 private apply(p:Part,remove=false){
  const w=this.session.world
  if(w.power.feed)return this.notify('Сними питание перед монтажом')
  if(this.pending&&performance.now()-this.pending.time<350&&this.pending.rev===w.rev)return
  const error=remove?removalProblem(w.parts,p):problem(w.parts,p)
  if(error)return this.notify(error)
  if(!remove&&!this.session.me.bag[p.kind])return this.notify('Забери эту деталь на верстаке')
  if(!remove&&(p.kind==='main'||p.kind==='single')){
   if(!this.hooked||!same(this.hooked.part,p)){
    this.unhook()
    const mesh=this.samples[p.kind]
    snapPose(mesh,p,0)
    this.scene.add(mesh)
    this.hooked={part:p,rev:w.rev,mesh}
    this.refresh()
    return
   }
   const rev=this.hooked.rev
   this.unhook()
   if(rev!==w.rev){this.refresh();return this.notify('Монтаж изменился. Выбери место заново.')}
  }
  this.pending={part:p,remove,rev:w.rev,time:performance.now()}
  this.session.send({kind:remove?'remove':'install',part:p,rev:w.rev,tool:this.driver})
 }
 private targets(){
  this.hideGhost();places.replaceChildren()
  if(!this.build)return
  if(this.testing){
   this.meter.layout({cx:this.W/2+this.offset.x,cy:this.H/2+this.offset.y,scale:this.scale,zoom:this.zoom})
   return
  }
  if(this.wiring){
   this.desk.layout({cx:this.W/2+this.offset.x,cy:this.H/2+this.offset.y,scale:this.scale,hints:this.hints,zoom:this.zoom})
   return
  }
  this.kit.hover()
  const parts=this.session.world.parts,k=this.selected,bag=this.session.me.bag
  places.classList.toggle('hintsOff',!this.hints)
  places.classList.toggle('removing',this.remove)
  const spot=(p:Part,x:number,y:number,width:number,height:number,style:string,pin:string,exists=false)=>{
   const b=document.createElement('button')
   b.className='spot '+style
   b.style.left=(this.W/2+this.offset.x+x*this.scale)+'px'
   b.style.top=(this.H/2+this.offset.y+(1.295-y)*this.scale)+'px'
   b.style.width=Math.max(16,this.scale*width)+'px'
   b.style.height=Math.max(18,this.scale*height)+'px'
   const error=exists?removalProblem(parts,p):problem(parts,p)||(p.kind!==k?'Сначала выбери: '+catalog[p.kind].name:'')
   const action=exists?'Снять ': 'Установить '
   const name=label(p)
   const where=(p.row?'нижний':'верхний')+' ряд, место '+(p.at+1)
   const staged=this.hooked&&same(this.hooked.part,p)
   b.setAttribute('aria-label',(staged?'Защёлкнуть ':exists&&!this.remove?'Осмотреть ':!exists&&breakerKind(p.kind)?'Зацепить ':action)+name+' · '+where)
   if(pin)b.innerHTML='<span class="pin">'+pin+'</span>'
   if(staged)b.className='spot hooked'
   const preview=()=>{
    this.hideGhost()
    if(exists){
     text('floating',this.remove?(error||'Снять · '+name):name+' · '+(mark(p)?'По чертежу':'Вне чертежа')+' · ЛКМ — осмотр · ПКМ — снять')
     return
    }
    if(this.remove||this.hooked)return
    if(error||!bag[p.kind]){text('floating',error||'Нет в инвентаре');return}
    const m=this.ghost=this.ghosts.get(p.kind)!,pos=position(p)
    m.position.set(pos.x,pos.y,pos.z+.002);m.visible=true;this.dirty=true
    text('floating',catalog[p.kind].name+' · '+(mark(p)||where+' · вне чертежа'))
   }
   b.onpointerenter=preview;b.onpointerleave=()=>this.hideGhost()
   b.onclick=()=>{
    if(exists){
     if(this.remove)this.apply(p,true)
     else this.inspectMounted(p)
    }else if(!this.remove){
     if(error)this.notify(error)
     else this.apply(p)
    }
   }
   if(p.kind==='screw'&&((!exists&&k==='screw'&&bag.screw)||(exists&&this.remove))){
    b.classList.add('working');b.onclick=null
    this.kit.attach(b,parseFloat(b.style.left),parseFloat(b.style.top),pin+p.row+p.at,()=>this.apply(p,exists),exists)
   }
   if(exists&&this.remove&&breakerKind(p.kind)){
    const wired=this.session.world.wires.some(w=>touches(w,p))
    if(wired||this.driver!=='driver'){
     b.onclick=()=>this.notify(wired?'Сначала отсоедини провода во вкладке «Проводка»':'Выбери отвёртку · клавиша 5')
    }else{
     b.classList.add('working','release');b.onclick=null
     this.kit.attach(b,parseFloat(b.style.left),parseFloat(b.style.top)+.133*this.scale,latchKey(p),()=>this.apply(p,true),true)
    }
   }
   b.oncontextmenu=e=>{
    e.preventDefault()
    if(this.hooked){this.unhook();this.refresh();return}
    if(!exists)return
    if(breakerKind(p.kind)){
     if(this.session.world.wires.some(w=>touches(w,p)))return this.notify('Сначала отсоедини провода во вкладке «Проводка»')
     this.kit.cancel();this.remove=true;this.driver=this.kit.tool='driver';this.refresh()
     this.notify('Удерживай ЛКМ на автомате, чтобы отвести защёлку')
    }else if(p.kind==='screw'){this.remove=true;this.refresh();this.notify('Удерживай инструмент на винте для снятия')}
    else this.apply(p,true)
   }
   b.ondragover=e=>{if(this.dragKind&&!exists){e.preventDefault();preview()}}
   b.ondragleave=()=>this.hideGhost()
   b.ondrop=e=>{e.preventDefault();if(this.dragKind===p.kind&&!exists){
    if(p.kind==='screw')this.notify('Удерживай ЛКМ на винте, чтобы затянуть его')
    else this.apply(p)
   }this.dragKind=undefined;this.hideGhost()}
   places.appendChild(b)
  }
  for(const row of [0,1]){
   const rail:Part={row,kind:'rail',at:0},y=position(rail).y
   const fixed=seated(parts,row)
   if(fixed)spot(rail,0,y,.695,.078,'part rail',mark(rail)!,true)
   else if(!this.remove){
    spot(rail,0,y,.765,.092,'rail '+(k==='rail'&&bag.rail?'pick':'blocked'),mark(rail)!)
   }
   if(!fixed)continue
   for(const at of [0,1]){
    const bolt:Part={row,at,kind:'screw'},installed=has(parts,bolt)
    if(installed||!this.remove)
     spot(bolt,position(bolt).x,y,.062,.062,'bolt '+(installed?'part':k==='screw'&&bag.screw?'pick':'blocked'),'',installed)
   }
   if(!ready(parts,row))continue
   // Modules sit on a 12-place grid. Empty positions remain available outside the drawing.
   const wanted=plan.filter(p=>p.row===row&&catalog[p.kind].span)
   for(let at=0;at<12;at++){
    const fitted=parts.find(p=>p.row===row&&p.at===at&&catalog[p.kind].span)
    if(fitted){
     const n=catalog[fitted.kind].span
     spot(fitted,position(fitted).x,y,pitch*n-.002,fitted.kind==='block'?.173:.253,'part '+(mark(fitted)?'':'error'),mark(fitted)||'!',true)
     at+=n-1;continue
    }
    if(this.remove)continue
    const target=wanted.find(p=>p.at===at)
    const type=catalog[k].span?k:target?.kind
    if(!type)continue
    const choice={row,at,kind:type},ok=!problem(parts,choice)
    const exact=ok&&target?.kind===k&&!!bag[k]
    const n=exact?catalog[type].span:1
    const pin=target?.label||''
    const style=exact?'pick':!pin?'optional':!ok?'blocked':''
    spot(choice,cellX(at,n),y,pitch*n-.002,(target?.kind||type)==='block'?.176:.256,style,pin)
    at+=n-1
   }
  }
 }
 private refresh(first=false){
  const w=this.session.world,p=this.session.me,b=stock(w),bag=p.bag
  const n=amount(bag),available=amount(b),correct=score(w.parts),done=correct===total
  const build=this.build,depot=this.depot,focus=this.panelView?.part
  if(this.hooked&&(!build||this.testing||this.wiring||this.remove||this.hooked.rev!==w.rev||!bag[this.hooked.part.kind]))this.unhook()
  ui.classList.toggle('inspecting',!build)
  show('partHeader',!build)
  if(build)show('partPins',false)
  show('partActions',!focus)
  show('mountedInfo',!!focus)
  show('buildTabs',build)
  show('meterAside',this.testing);show('terminals',this.testing);show('testBar',this.testing);show('feed',this.testing)
  ui.classList.toggle('testing',this.testing)
  btn('testTab').classList.toggle('active',this.testing)
  if(!this.testing)delete el('instruction').dataset.status
  btn('partsTab').disabled=btn('wireTab').disabled=w.power.feed
  this.pilots.set(build&&(this.testing||w.wires.length>0||done),solve(w).lamps)
  show('wireAside',this.wiring);show('partAside',!this.wiring&&!this.testing)
  show('wiring',this.wiring);show('places',!this.wiring&&!this.testing)
  ui.classList.toggle('wireMode',this.wiring)
  btn('partsTab').classList.toggle('active',!this.wiring&&!this.testing)
  btn('wireTab').classList.toggle('active',this.wiring)
  btn('wireTab').classList.toggle('ready',done&&!this.wiring)
  this.leads.group.visible=build
  this.leads.sync(w.wires,this.wiring||this.testing||done)
  if(!this.wiring)this.kit.configure(build&&!this.testing&&(this.selected==='screw'||this.remove),false,this.driver)
  text('screenTitle',build?'Монтажная панель':focus?'Осмотр деталей':depot?'Верстак':'Инвентарь')
  text('leaveText',focus?'К монтажу':depot?'К столу в 3D':'В цех')
  el('leave').title=focus?'Вернуться к монтажу (Esc)':depot?'Выбирать детали прямо на столе (Esc)':'Вернуться в цех (Esc)'
  text('overline',build?this.session.cabinet+'   /   '+(this.session.lab?'СТЕНД':this.session.practice?'ПРАКТИКА':'УЧЕБНЫЙ МАКЕТ'):depot?'МАСТЕРСКАЯ 01   /   КОМПЛЕКТАЦИЯ':'МАСТЕРСКАЯ 01   /   ОСМОТР')
  const progress=build||focus?correct:n
  text('summaryTitle',build||focus?'По чертежу':'В инвентаре')
  text('summaryCount',progress+' / '+total);el('progressBar').style.width=progress*100/total+'%'
  text('listTitle',focus?'НА ПАНЕЛИ':depot?'НА ВЕРСТАКЕ':'ДЕТАЛИ')
  text('listSide',(focus?w.parts.length:depot?available:n)+' шт.')
  for(const [k,tile] of this.tiles){
   const qty=focus?w.parts.filter(p=>p.kind===k).length:depot?b[k]:bag[k]
   tile.setAttribute('aria-pressed',String(!this.remove&&this.selected===k))
   tile.setAttribute('aria-label',catalog[k].name+' · '+qty+' шт.')
   tile.dataset.zero=String(!qty);tile.draggable=build&&qty>0
   tile.querySelector('i')!.textContent=String(qty)
   tile.querySelector('span span')!.textContent=depot?'У тебя: '+bag[k]:p.hand===k&&!build?'В руке':k==='main'?'QF1':k==='single'?'QF2 – QF4':k==='block'?'XT1 – XT4':k==='screw'?'Крепёж':'DR1 · DR2'
  }
  show('takeAll',depot&&available>0)
  text('takeAll',available===total?'Забрать весь комплект':'Забрать остаток · '+available)
  show('returnAll',depot&&n>0)
  show('route',!focus&&((!depot&&!build)||(depot&&(n>0||done))||(build&&!n&&!done&&available>0)))
  text('route',depot||n||w.parts.length===total?'К шкафу '+this.session.cabinet+'  →':'К верстаку  →')
  show('remove',build);btn('remove').classList.toggle('on',this.remove)
  btn('remove').disabled=!w.parts.length
  show('scheme',build&&!this.testing);btn('scheme').classList.toggle('on',this.hints)
  show('instruction',build);show('detail',!build)
  this.panel.visible=this.mounted.group.visible=build
  for(const [k,m] of this.previews)m.visible=!build&&k===this.selected
  if(build){
   const wrong=w.parts.length-correct
   let title=catalog[this.selected].name,help='Нажми на «+» или перетащи деталь на нужное место.'
   if(this.hooked){title=label(this.hooked.part)+' · верхний зацеп на рейке';help='Нажми на автомат ещё раз, чтобы прижать низ до щелчка. Esc — отменить.'}
   else if(this.remove){title='Демонтаж';help='На автомате удерживай ЛКМ с отвёрткой (5), на винте — с любым инструментом. R — выход.'}
   else if(done){title='✓ '+this.session.cabinet+' собран по чертежу';help='Все 14 деталей на месте. Выбери «Проводка» вверху для подключения.'}
   else if(wrong){title='Вне чертежа: '+wrong;help='Сними детали с красным знаком «!» правой кнопкой мыши и установи по меткам.'}
   else if(!n){title='Инвентарь пуст';help=available?'Забери комплект с верстака слева от шкафа.':'Остальные детали у другого игрока.'}
   else if(!bag[this.selected])help='Этой детали нет в инвентаре. Выбери другую или забери её с верстака.'
   else if(this.selected==='rail'){title='Установи DIN-рейку';help='Нажми на контур рейки на панели или перетащи её из списка.'}
   else if(this.selected==='screw'){title='Закрепи рейку';help='Выбери инструмент внизу и удерживай ЛКМ на «+» у каждого края рейки.'}
   else if(!ready(w.parts,0)&&!ready(w.parts,1))help='Сначала закрепи рейку двумя винтами.'
   else if(breakerKind(this.selected)){title='Зацепи автомат за DIN-рейку';help='Выбери место на закреплённой рейке. Вторым нажатием защёлкни автомат.'}
   else{title='Установи '+catalog[this.selected].name.replace(/^./,s=>s.toLowerCase());help='Выбери место на рейке. '+(this.hints?'Знак «+» отмечает позицию по чертежу.':'Включи чертёж, чтобы увидеть разметку.')}
   text('taskTitle',title);text('taskHelp',help)
   this.mounted.set(w.parts,!first);this.mounted.switches(w.power)
   if(this.testing)this.meter.update()
   else if(this.wiring)this.desk.updateSidebar()
  }else{
   const k=this.selected
   this.inspection.update(w.parts,focus)
   text('controls','ЛКМ — вращение  ·  ПКМ — сдвиг при увеличении')
   text('code',catalog[k].tag.toUpperCase())
   text('partName',catalog[k].name);text('description',catalog[k].note)
   show('put',depot&&!!bag[k])
   const have=depot?b[k]:bag[k]
   btn('take').disabled=!have
   text('take',depot?(have?'Взять 1 шт.':'Нет на верстаке'):!have?'Нет в инвентаре':p.hand===k?'Убрать из руки':'Взять в руку')
  }
  this.layout()
 }
 frame(dt:number,stamp:string){
  if(!this.active)return
  const w=this.session.world,p=this.session.me
  if((this.build||this.panelView)&&!canBuild(w,p)||this.depot&&!bench(p,this.session.extended)){
   this.close();this.notify('Рабочее место недоступно');return
  }
  if(this.build&&w.power.feed&&!this.testing)this.switchWork(false,true)
  if(this.lastRevision!==w.rev){
   this.kit.cancel()
   this.lastRevision=w.rev
  }
  this.kit.tick()
  if(stamp!==this.last){
   if(this.build&&this.pending&&this.pending.rev!==w.rev){
    const {part,remove}=this.pending
    if(has(w.parts,part)!==remove){
     this.audio()
     if(remove){this.selected=part.kind;if(!w.parts.length)this.remove=false}
     else if(mark(part))this.selected=nextPart(w.parts,p.bag)?.kind??part.kind
     else this.notify('Установлено вне чертежа · ПКМ — снять')
    }
    this.pending=undefined
   }
   this.refresh(this.last==='');this.last=stamp
  }
  if(this.W!==view.clientWidth||this.H!==view.clientHeight)this.layout()
  if(this.build){
   if(this.mounted.step(dt))this.dirty=true
   for(const {part,mesh,t} of this.mounted.entries.values())if(t===1&&breakerKind(part.kind)){
    const latch=mesh.getObjectByName('latch')!
    const y=-.028*this.kit.progress(latchKey(part))
    if(y!==latch.position.y){latch.position.y=y;this.dirty=true}
   }
  }
  else if(this.inspection.step(dt))this.dirty=true
  if(this.dirty){
   this.renderer.render(this.scene,this.camera)
   if(!this.build)this.inspection.project(this.camera,this.W,this.H)
   this.kit.paint(this.W,this.H);this.dirty=false
  }
 }
}
