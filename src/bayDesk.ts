import * as T from 'three'
import {Bay,bays,atBay,Destination} from './guide'
import {atTable} from './hall'
import {bayProject} from './project'
import {openSheets} from './sheets'
import {bench,Player} from './world'
import {BayKits,jobs} from './bayKits'
import {bayModel} from './bayModels'
import {motorWorkshop} from './motorMountDesk'
import {dcWorkshop} from './soptMountDesk'
import {openMount,Workshop} from './mountDesk'
import {Build,complete,emptyBuild} from './mountKit'

const config={motor:motorWorkshop,sopt:dcWorkshop}
const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
function read(c:Workshop){
 try{return c.kit.restoreBuild(JSON.parse(localStorage.getItem(c.storage)||'null'))}
 catch{return emptyBuild()}
}
type Controls={
 me:()=>Player
 stop:()=>void
 redraw:()=>void
 go:(to:Destination)=>void
 stow:()=>void
 notify:(text:string)=>void
}
export class BayDesk{
 private cases=new BayKits()
 private builds:Record<Bay,Build>={motor:read(motorWorkshop),sopt:read(dcWorkshop)}
 private models:Record<Bay,ReturnType<typeof bayModel>>
 private dialog:HTMLDialogElement
 private guiding=false
 private enabled=true
 editing=false
 get active(){return this.editing||this.dialog.open}
 get selected(){return this.cases.selected}
 get hand(){return this.enabled?this.cases.hand:undefined}
 get count(){return this.enabled?this.cases.carrying.length:0}
 get destination(){return this.enabled&&this.guiding?this.cases.destination:undefined}
 get progress(){
  const b=this.builds[this.selected],{kit}=config[this.selected]
  return {value:b.mounted.length+b.cables.filter(complete).length,total:kit.fixtures.length+kit.leads.length}
 }
 constructor(scene:T.Scene,hand:T.Scene,private useHall:(on:boolean)=>void,private ctl:Controls){
  const model=(id:Bay)=>bayModel(scene,hand,id,config[id].kit)
  this.models={motor:model('motor'),sopt:model('sopt')}
  for(const id of jobs)this.models[id].update(this.builds[id])
  window.addEventListener('storage',event=>{
   if(!this.enabled)return
   for(const id of jobs){
    if(event.key!==config[id].storage||this.editing&&this.selected===id)continue
    this.builds[id]=read(config[id])
    this.models[id].update(this.builds[id])
    this.ctl.redraw()
    if(this.dialog.open)this.draw()
   }
  })
  el('motorQuick').insertAdjacentHTML('afterend',`<button id="kitQuick"><svg viewBox="0 0 24 24"><path d="M3 7h18v13H3zM8 7V4h8v3M3 12h18M8 11v3m8-3v3"/></svg>Комплекты шкафов <span>›</span></button>`)
  el('bookStation').insertAdjacentHTML('beforebegin','<button id="kitStation">Комплекты шкафов</button>')
  document.body.insertAdjacentHTML('beforeend',`
   <dialog id="kitShelf" aria-labelledby="kitTitle">
    <div class="kitTop"><div><small id="kitPlace"></small><h2 id="kitTitle">Комплекты шкафов</h2></div><button id="kitClose" aria-label="Закрыть комплектацию">×</button></div>
    <div class="kitOptions">${jobs.map(id=>`<button id="pick-${id}"><b>${bays[id].name}</b>${id==='motor'?'Управление двигателем':'Два ввода и батарея'}<span></span></button>`).join('')}</div>
    <div class="kitStats"><b id="kitHeading"></b><span id="kitStatus"></span></div>
    <div id="kitContents"></div><div id="kitTools"></div>
    <div id="kitTip"></div>
    <div class="kitActions"><button id="kitCancel">К ЩР-01</button><button id="kitDraw">Схемы</button><button id="kitReturn"></button><button id="kitStore">Общая выдача</button><button id="kitTake"></button></div>
   </dialog>`)
  this.dialog=el('kitShelf') as HTMLDialogElement
  el('kitQuick').onclick=el('kitStation').onclick=()=>this.show()
  el('kitClose').onclick=()=>this.dialog.close()
  el('kitCancel').onclick=()=>{this.clearGoal();this.dialog.close()}
  for(const id of jobs)el('pick-'+id).onclick=()=>{this.cases.selected=id;this.draw()}
  el('kitTake').onclick=()=>this.dispatch()
  el('kitDraw').onclick=()=>openSheets([this.project(this.selected)],this.selected)
  el('kitStore').onclick=()=>{
   this.dialog.close();this.guiding=true;this.ctl.go('bench')
  }
  el('kitReturn').onclick=()=>{
   const id=this.selected
   if(this.cases.transfer(ctl.me(),id,this.cases.places[id]==='bay'?'bag':'bench')){
    this.guiding=this.hand!==undefined
    if(this.hand)this.cases.selected=this.hand
    this.refresh();this.draw()
   }
  }
  this.refresh()
 }
 private refresh(){
  for(const id of jobs)this.models[id].place(this.cases.places[id])
  this.ctl.redraw()
 }
 // The personal cases never become part of a network snapshot.
 disable(){
  if(!this.enabled)return
  this.enabled=false
  this.useHall(false)
  for(const id of jobs)this.models[id].hide()
  el('kitQuick').hidden=el('kitStation').hidden=true
  this.clearGoal()
 }
 clearGoal(){
  this.guiding=false
  this.ctl.redraw()
 }
 show(id=this.selected){
  if(!this.enabled||this.editing)return
  this.cases.selected=id
  this.ctl.stop()
  this.draw()
  this.dialog.showModal()
 }
 private draw(){
  const id=this.selected,p=this.ctl.me(),local=atTable(p,id),at=bench(p)||local,here=atBay(p,id)
  const status=this.cases.places[id],{kit,name}=config[id],b=this.builds[id]
  const labels={bench:'Готов к выдаче',bag:'В инвентаре',bay:'У шкафа'}
  el('kitPlace').textContent=local?'ПОСТ '+bays[id].number+'   /   ВЕРСТАК':at?'ОБЩАЯ ВЫДАЧА':here?name+'   /   РАБОЧЕЕ МЕСТО':'ЛИЧНАЯ МАСТЕРСКАЯ   /   ИНВЕНТАРЬ'
  for(const key of jobs){
   const pick=el('pick-'+key)
   pick.setAttribute('aria-pressed',String(key===id))
   pick.querySelector('span')!.textContent=labels[this.cases.places[key]]
  }
  el('kitHeading').textContent='Состав ящика · '+name
  el('kitStatus').textContent='Установлено '+b.mounted.length+' / '+kit.fixtures.length
  el('kitContents').innerHTML=kit.fixtures.map(f=>`<div class="${b.mounted.includes(f.id)?'kitFitted':''}"><b>${f.id}</b>${f.name}${b.mounted.includes(f.id)?' ✓':''}</div>`).join('')
  el('kitTools').textContent='Провод, бирки, наконечники, бокорезы, стриппер, пресс-клещи и отвёртка. Подключено '+b.cables.filter(complete).length+' из '+kit.leads.length+' проводов.'
  el('kitTip').textContent=status==='bench'?at?'Забери ящик с инструментом и оставшимися деталями. Нажми G для прохода к шкафу.':'Комплект можно забрать рядом с '+name+' или на общей выдаче слева от ЩР-01.':
   here?'Можно начинать монтаж.':'Пост '+bays[id].number+' справа от ЩР-01. Подойди к шкафу и нажми E.'
  button('kitStore').hidden=at||status!=='bench'
  button('kitReturn').hidden=!(status==='bag'&&at||status==='bay'&&here)
  el('kitReturn').textContent=status==='bay'?'Забрать ящик':'Вернуть на верстак'
  el('kitTake').textContent=status==='bench'?(at?'Взять комплект '+name:'К верстаку '+name):(here?'Начать монтаж':'Подойти к '+name)
  this.ctl.redraw()
 }
 pick(ray:T.Ray){
  if(this.enabled)return jobs.find(id=>this.cases.places[id]==='bench'&&ray.intersectsBox(this.models[id].shelfBounds))
 }
 stocked(id:Bay){return this.enabled&&this.cases.places[id]==='bench'}
 take(id:Bay){
  if(!this.enabled||this.cases.places[id]!=='bench'||!this.cases.transfer(this.ctl.me(),id,'bag'))return
  this.guiding=true
  this.ctl.stow();this.refresh()
  this.ctl.notify('Комплект '+bays[id].name+' в руках · G — подойти к шкафу')
 }
 private dispatch(){
  const id=this.selected,place=this.cases.places[id],p=this.ctl.me()
  this.dialog.close()
  this.guiding=true
  if(place==='bench'){
   if(bench(p)||atTable(p,id))this.take(id)
   else this.ctl.go(id==='motor'?'motorTable':'soptTable')
  }else if(atBay(p,id))this.use(id)
  else this.ctl.go(id)
  this.ctl.redraw()
 }
 arrive(id?:Bay){
  if(!id&&this.destination!=='bench')return false
  this.show(id)
  return true
 }
 near(){return this.enabled?jobs.find(id=>atBay(this.ctl.me(),id)):undefined}
 project(id:Bay){return bayProject(id,config[id].kit,this.builds[id])}
 action(id:Bay){
  const name=bays[id].name
  return this.cases.places[id]==='bench'?'За комплектом '+name:this.cases.places[id]==='bag'?'Поставить ящик · '+name:'Продолжить монтаж '+name
 }
 use(id:Bay){
  const p=this.ctl.me()
  if(!this.enabled||!atBay(p,id))return
  this.cases.selected=id
  this.guiding=true
  if(this.cases.places[id]==='bench')return this.show(id)
  this.cases.transfer(p,id,'bay')
  this.refresh()
  this.editing=true
  this.ctl.stop()
  openMount(config[id],{build:this.builds[id],leave:b=>{
   this.builds[id]=b
   this.models[id].update(b)
   this.editing=false
   this.ctl.redraw()
  }})
 }
 renderHand(aspect:number,bob:number,visible:boolean){
  for(const id of jobs){
   const g=this.models[id].held
   g.visible=visible&&this.hand===id
   if(g.visible)g.position.set(aspect*.64,-.68+bob,0)
  }
 }
}
