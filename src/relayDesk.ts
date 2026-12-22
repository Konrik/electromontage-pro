import * as T from 'three'
import {Player} from './world'
import {Build} from './mountKit'
import {openMount} from './mountDesk'
import {openSheets} from './sheets'
import {bayProject} from './project'
import {carryCase} from './bayModels'
import {relayPosts,relayName,nearRelay,postById,RelayTarget,RelayPost,sections} from './relayPlan'
import {sourceLinks,sourceNote} from './relayRefs'
import {relayWorkshop} from './relayMount'
import {relayKits,groupCheck,readRelay,report,storeKey} from './relayKit'
import {readShe,sheName,sheKey,status as sheStatus,parts,wires} from './sheKit'
import {openShe} from './sheDesk'

type Controls={
 me:()=>Player;stop:()=>void;travel:(t:RelayTarget)=>void
 redraw:()=>void;notify:(s:string)=>void;stow:()=>void;back:()=>void
}
export class RelayDesk{
 private selected=relayPosts[0]
 private builds:Record<string,Build>={}
 private cases=new Map<RelayPost,{box:T.Group;held:T.Group}>()
 private issued=new Set<RelayPost>()
 private dialog=document.createElement('dialog')
 private quick=document.createElement('button')
 private editing=false
 private detailed=false
 private she=readShe()
 name(p:RelayPost){return p.id==='t'&&this.detailed?p.section.code+p.number+' · '+sheName:relayName(p)}
 private enabled=true
 destination?:RelayTarget
 held?:RelayPost
 get active(){return this.editing||this.dialog.open}
 get progress(){
  const p=this.destination?.post??this.selected
  if(p.id==='t'&&this.detailed){
   const {count,total}=sheStatus(this.she)
   return {value:count,total}
  }
  return report(p,this.builds[p.id])
 }
 constructor(scene:T.Scene,hand:T.Scene,private ctl:Controls){
  for(const p of relayPosts){
   this.builds[p.id]=readRelay(p)
   const {section:s,side}=p,index=s.rows.findIndex(r=>r[0]===p.id)
   const box=carryCase(scene,s.code+p.number,parseInt(s.ink.slice(1),16)),held=box.clone()
   hand.add(held);held.visible=false;held.rotation.set(.37,-.32,-.08);held.scale.setScalar(1.32)
   box.rotation.y=side===1?0:Math.PI
   box.scale.set(.414,.74,1.14)
   box.position.set(s.x+side*(index-(s.rows.length-1)/2)*.263,1.035,p.z+side*.117)
   this.cases.set(p,{box,held})
  }
  this.quick.id='relayQuick'
  this.quick.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 3H21V21H3ZM9 3V21M15 3V21M5 8H7M11 8H13M17 8H19"/></svg>Шкафы РЗА<kbd>L</kbd>'
  this.quick.onclick=()=>this.show()
  document.getElementById('hud')!.append(this.quick)
  this.dialog.id='relayRoom'
  this.dialog.setAttribute('aria-label','Восточное крыло · Шкафы РЗА')
  document.body.append(this.dialog)
  this.dialog.onkeydown=e=>{e.stopPropagation();if(e.code==='KeyL'&&!e.repeat)this.dialog.close()}
  this.dialog.onclick=e=>{
   const d=(e.target as Element).closest<HTMLElement>('button')?.dataset
   if(!d)return
   if(d.post)return this.show(postById(d.post))
   const p=this.selected
   if(d.op==='variant'){this.detailed=!this.detailed;this.paint();this.ctl.redraw();return}
   if(d.op==='back'){this.clear();this.dialog.close();this.ctl.back();return}
   if(d.op==='draw')return this.drawings(p)
   if(d.op==='close')return this.dialog.close()
   if(d.op==='desk'||d.op==='panel')this.go(p,d.op==='desk')
  }
  window.addEventListener('storage',e=>{
   if(e.key===sheKey&&!this.editing){this.she=readShe();if(this.dialog.open)this.paint();this.ctl.redraw();return}
   const p=relayPosts.find(r=>e.key===storeKey(r))
   if(!this.enabled||!p||this.editing&&this.selected===p)return
   this.builds[p.id]=readRelay(p)
   if(this.dialog.open)this.paint()
   this.ctl.redraw()
  })
 }
 clear(){this.destination=undefined;this.ctl.redraw()}
 disable(){
  if(!this.enabled)return
  this.enabled=false;this.quick.hidden=true;this.held=undefined
  for(const {box,held} of this.cases.values())box.visible=held.visible=false
  this.dialog.close();this.clear()
 }
 renderHand(aspect:number,bob:number,visible:boolean){
  for(const [p,{held}] of this.cases){
   held.visible=visible&&p===this.held
   if(held.visible)held.position.set(aspect*.64,-.68+bob,0)
  }
 }
 near(){
  if(!this.enabled)return
  const at=nearRelay(this.ctl.me())
  if(at?.desk&&at.post.section===this.selected.section)return {post:this.selected,desk:true}
  return at
 }
 at(t:RelayTarget){
  const at=this.near()
  return at?.desk===t.desk&&(t.desk?at.post.section===t.post.section:at.post===t.post)
 }
 show(p=this.near()?.post??this.selected){
  if(!this.enabled||this.editing)return
  this.selected=p
  this.ctl.stop();this.paint()
  if(!this.dialog.open)this.dialog.showModal()
 }
 drawings(p=this.selected){
  if(!this.enabled)return
  if(p.id==='t'&&this.detailed)return this.show(p)
  this.dialog.close()
  openSheets([bayProject(p,relayKits[p.id],this.builds[p.id])],'relay',{
   go:(_,desk)=>this.go(p,desk),directory:()=>this.show(p)
  })
 }
 private paint(){
  const p=this.selected,s=p.section,kit=relayKits[p.id]
  const issued=this.issued.has(p),desk=this.at({post:p,desk:true}),at=this.at({post:p,desk:false})
  const status=(q:RelayPost)=>report(q,this.builds[q.id])
  const links=groupCheck(p,q=>this.builds[q.id])
  const row=relayPosts.filter(q=>q.section===s)
  const root=this.dialog
  const detailed=p.id==='t'&&this.detailed,name=detailed?sheName:p.name
  const she=sheStatus(this.she)
  root.style.setProperty('--tint',s.ink)
  root.innerHTML=`
  <div class="relayTitle"><div><small>ЛИЧНАЯ МАСТЕРСКАЯ　 /　 ВОСТОЧНОЕ КРЫЛО</small>
   <h2>Шкафы РЗА <span>· ${relayPosts.length} пост</span></h2></div>
   <button data-op="close" aria-label="Закрыть каталог">×</button></div>
  <div class="relayGrid"><div class="relayMap">
   <small>ГРУППЫ　 /　 ВДОЛЬ ПРОХОДА</small>
   ${sections.map(g=>`<button data-post="${g.rows[0][0]}" aria-pressed="${g===s}" style="--tint:${g.ink}"><b>${g.code}</b>${g.title}<span>${g.rows.length}</span></button>`).join('')}
   <button data-op="back">← К основным постам</button>
  </div>
  <div class="relayRow"><small>${s.side===1?'СЕВЕРНЫЙ':'ЮЖНЫЙ'} РЯД　 /　 ГРУППА ${s.code}</small>
   ${row.map(q=>{
    const n=status(q)
    return `<button data-post="${q.id}" aria-pressed="${q===p}">
     <span>${q.number}</span><div><b>${q.name}</b><br>${q.title}</div>
     <span>${n.ready?'✓':n.value+'/'+n.total}</span><i style="width:${100*n.value/n.total}%"></i></button>`
   }).join('')}
   <small>СВЯЗИ В ГРУППЕ　${links.length?links.filter(l=>l.pass).length+' / '+links.length:''}</small>
   ${links.map(l=>`<button class="relayLink" data-post="${l.a===p.id?l.b:l.a}"><b>${l.pass?'✓ ':''}${postById(l.a).number} → ${postById(l.b).number}</b>${l.label}</button>`).join('')||'<p>Два независимых упражнения.</p>'}
  </div>
  <div class="relayCard">
   <small>${desk?'У ВЕРСТАКА':at?'У ШКАФА':'ПОСТ'}　 /　 ${s.code}${p.number}</small>
   <h2>${name}</h2><strong>${p.title}</strong>
   ${p.id==='t'?`<button data-op="variant" aria-pressed="${detailed}">${detailed?'← Вернуться к ШТ-МТ':'ШЭ2607 150 · Ручной монтаж по 19 листам →'}</button>`:''}
   ${detailed?`<p>Детали · ${parts.length}　 Провода · ${wires.length}<br>Личная сборка · ${she.count} / ${she.total}</p>
   <div class="relayTest">Три комплекта, сигнализация, связь и ряды зажимов. Расширенное учебное исполнение с опциями ОВ, ЛЗШ, КУ и PQ1.</div>
   ${sourceLinks(p.id)}<p>Компоновка и трассы условны. Для реального монтажа нужна рабочая документация.</p>`:`
   <p>Детали · ${kit.fixtures.length}　 Провода · ${kit.leads.length}<br>${issued?'Комплект выдан.':'Выдача на верстаке '+s.code+'.'}${!issued&&this.held?' При получении ящик '+relayName(this.held)+' вернётся на свой верстак.':''}</p>
   <div class="relayTest"><small>ИСПЫТАНИЕ　 /　 ${p.device}</small>${p.event} → ${p.result}</div>
   ${sourceLinks(p.id)}
   <p>${sourceNote(p.id)}</p>
   <button data-op="draw">Схемы и соединения</button>`}
   <button class="relayGo" data-op="${issued?'panel':'desk'}">${issued?at?'Начать монтаж':'К шкафу '+name:desk?'Взять комплект '+name:'К верстаку '+s.code} →</button>
  </div></div>`
 }
 private go(p:RelayPost,desk:boolean){
  this.dialog.close()
  this.ctl.stop()
  this.selected=p
  this.destination={post:p,desk}
  this.ctl.redraw()
  if(!this.at(this.destination))return this.ctl.travel(this.destination)
  if(!desk)return this.use(this.destination)
  if(!this.issued.has(p)){
   if(this.held){
    this.issued.delete(this.held)
    this.cases.get(this.held)!.box.visible=true
   }
   this.held=p;this.issued.add(p);this.cases.get(p)!.box.visible=false
   this.ctl.stow()
  }
  this.destination={post:p,desk:false}
  this.ctl.notify(this.name(p)+' · Комплект выдан · G — к шкафу')
 }
 arrive(t:RelayTarget){
  if(!this.at(t))return
  if(t.desk)this.show(t.post)
  else this.ctl.notify(this.name(t.post)+' · E — монтаж')
 }
 use(t:RelayTarget){
  if(!this.at(t))return
  const p=t.post
  if(t.desk||!this.issued.has(p))return this.show(p)
  this.selected=p;this.destination=t
  if(this.held===p)this.held=undefined
  this.editing=true
  this.ctl.stop()
  if(this.detailed&&p.id==='t')return openShe(this.she,()=>{
   this.editing=false;this.ctl.redraw()
  })
  openMount(relayWorkshop(p),{build:this.builds[p.id],leave:b=>{
   this.builds[p.id]=b;this.editing=false
   this.ctl.redraw()
  }})
 }
}
