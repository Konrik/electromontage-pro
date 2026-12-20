import * as T from 'three'
import {Kind,Part,plan,catalog,has,mark,physical,position,railLength,pitch} from './kit'

type Angle='iso'|'front'|'side'|'back'
type Feature={
 name:string
 description:string
 point:[number,number,number] // model coordinates before centering
 angle:Angle
 left?:boolean
 lever?:boolean
}
const breaker=(main:boolean):Feature[]=>[
 {name:main?'Общая рукоятка':'Рукоятка',angle:'iso',point:[0,0,.206],lever:true,
  description:main?'В модели QF1 одна рукоятка переключает сразу три полюса. Сравни её с рукояткой группового автомата.':'Каждый из автоматов QF2–QF4 управляет своей линией. На образце можно проследить за движением рукоятки и сменой цвета индикатора.'},
 {name:'Винтовой зажим',angle:'front',point:[main?-.057:0,-.093,.117],left:true,
  description:main?'На схеме от нижнего ряда QF1 идут три провода W04–W06. У каждого полюса свой зажим.':'По чертежу от нижнего зажима идёт провод к клеммному блоку. Например, QF2 и XT1 связаны проводом W01.'},
 {name:'Крепление к рейке',angle:'back',point:[0,.043,-.019],
  description:'Выступы на обратной стороне охватывают профиль рейки. В учебном шкафу аппарат можно поставить только после фиксации обоих краёв рейки.'}
]
export const features:Record<Kind,Feature[]>={
 main:breaker(true),single:breaker(false),
 rail:[
  {name:'Кромка профиля',angle:'iso',point:[.21,.031,.026],description:'За кромки профиля держатся аппараты. На верхней рейке DR1 стоят автоматы, на нижней DR2 — клеммные блоки.'},
  {name:'Монтажный паз',angle:'front',point:[-.386,0,.004],left:true,description:'Продолговатые отверстия проходят через основание. В макете винты занимают две крайние позиции крепления.'},
  {name:'Основание',angle:'back',point:[-.074,.017,0],description:'Эта сторона прилегает к монтажной панели. Установи обе рейки по разметке, затем закрепи их винтами.'}
 ],
 screw:[
  {name:'Крестовой шлиц',angle:'front',point:[0,0,.017],description:'Место контакта с инструментом. В режиме монтажа выбери отвёртку или шуруповёрт и удерживай кнопку на точке крепления.'},
  {name:'Шайба',angle:'iso',point:[0,.020,.004],left:true,description:'Кольцо под головкой перекрывает края паза. В комплекте винт и шайба считаются одной деталью.'},
  {name:'Резьба',angle:'side',point:[.0087,0,-.03],left:true,description:'Рельеф на стержне обозначает резьбу. В игре крепёж фиксируется по завершении движения инструмента, момент затяжки не рассчитывается.'}
 ],
 block:[
  {name:'Ввод проводника',angle:'front',point:[-.014,.068,.092],left:true,description:'На схеме стенда верхние точки XT1–XT3 принимают провода W01–W03. Для XT4 в модели предусмотрена отдельная точка N.'},
  {name:'Винт зажима',angle:'iso',point:[.014,-.044,.095],description:'Винты на лицевой стороне относятся к зажимам. В игре зажим провода обрабатывают отвёрткой после подготовки конца.'},
  {name:'Опора на рейку',angle:'back',point:[-.014,.046,-.013],description:'С тыльной стороны видны выступы крепления. По учебному чертежу все четыре блока стоят рядом на второй рейке.'}
 ]
}

export function modelSize(root:T.Object3D){
 // Measure an unrotated mesh in the same scale used in the workshop.
 const size=new T.Box3().setFromObject(root.clone(),true).getSize(new T.Vector3())
 return size.multiply(new T.Vector3(physical.x,physical.y,physical.z)).toArray().map(n=>Math.round(n*10000)/10)
}

function panelMap(kind:Kind){
 const shapes=plan.map(p=>{
  const {x}=position(p),y=p.row?77:31,selected=p.kind===kind
  const tint=selected?'#ff9a46':'#50687b'
  const cx=160+x*318
  if(p.kind==='screw')return `<circle cx="${cx}" cy="${y}" r="5" fill="${tint}" stroke="#11202b" stroke-width="2"/>`
  if(p.kind==='rail'){
   const w=railLength*318
   return `<rect x="${cx-w/2}" y="${y-6}" width="${w}" height="12" rx="1" fill="${tint}"/>`
  }
  const w=catalog[p.kind].span*pitch*318-1
  return `<rect x="${cx-w/2}" y="${y-17}" width="${w}" height="34" rx="2" fill="${selected?tint:'#8da2b1'}" stroke="#10202c"/><path d="M${cx-w*.28} ${y}h${w*.56}" stroke="#10202c" stroke-width="5"/>`
 })
 return `<svg viewBox="0 0 320 108" role="img" aria-label="Позиции по проекту: ${plan.filter(p=>p.kind===kind).map(p=>p.label).join(', ')}">${shapes.join('')}</svg>`
}

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const rotation=(kind:Kind,angle:Angle)=>{
 const iso=angle==='iso'
 const yaw=iso?(kind==='screw'?-1.02:-.48):angle==='side'?-Math.PI/2:angle==='back'?Math.PI:0
 return new T.Quaternion().setFromEuler(new T.Euler(iso?.29:0,yaw,iso&&kind==='rail'?.24:0))
}

// Only the viewer's preview is animated. Installed equipment belongs to the shared world.
export class Inspection{
 private angles=Array.from(document.querySelectorAll<HTMLButtonElement>('#angles button'))
 private kind:Kind='main'
 private sample!:T.Group
 private target?:T.Quaternion
 private pins:HTMLButtonElement[]=[]
 private selected=0
 private labels=true
 private closed=true
 private lever?:T.Object3D
 private reduced=matchMedia('(prefers-reduced-motion: reduce)')
 constructor(private resetZoom:()=>void,private sound:()=>void){
  for(const b of this.angles)b.onclick=()=>this.view(b.dataset.angle as Angle)
  button('showPins').onclick=()=>{
   this.labels=!this.labels
   button('showPins').setAttribute('aria-pressed',String(this.labels))
   el('partPins').hidden=!this.labels
  }
  button('demoLever').onclick=()=>{
   this.closed=!this.closed
   this.select(0)
   this.indicate()
   this.sound()
  }
 }
 private indicate(){
  if(!this.lever)return
  const flag=this.sample.getObjectByName('flag') as T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>
  flag.material.color.setHex(this.closed?0xc82923:0x249852)
  button('demoLever').textContent=(this.closed?'Выключить':'Включить')+' на образце'
 }
 open(k:Kind,sample:T.Group){
  this.kind=k;this.sample=sample
  this.lever=sample.getObjectByName('lever')
  this.closed=true
  if(this.lever)this.lever.position.y=-.009
  button('demoLever').hidden=!this.lever
  this.indicate()
  el('partInfo').scrollTop=0
  el('partPlan').innerHTML=panelMap(k)
  const size=modelSize(sample.children[0]).map(v=>v.toLocaleString('ru-RU')).join(' × ')
  el('dimensions').textContent=size+' мм · Ш × В × Г'
  el('features').replaceChildren()
  el('partPins').replaceChildren()
  el('partPins').hidden=!this.labels
  this.pins=features[k].map((feature,i)=>{
   const row=document.createElement('button'),pin=document.createElement('button')
   row.innerHTML='<span>'+(i+1)+'</span>'+feature.name
   pin.title=feature.name;pin.textContent=String(i+1)
   pin.setAttribute('aria-label','Показать на модели: '+feature.name)
   row.onclick=pin.onclick=()=>this.select(i)
   el('features').append(row);el('partPins').append(pin)
   return pin
  })
  this.select(0,true)
 }
 update(parts:Part[],focus?:Part){
  const n=plan.filter(p=>p.kind===this.kind&&has(parts,p)).length
  el('fittedCount').textContent='На месте '+n+' / '+catalog[this.kind].qty
  if(!focus)return
  const panel=el('mountedInfo')
  if(focus.kind!==this.kind){
   panel.textContent='На панели · '+parts.filter(p=>p.kind===this.kind).length+' шт.'
   return
  }
  const span=catalog[this.kind].span
  const where=span?' · '+(span>1?'места '+(focus.at+1)+'–'+(focus.at+span):'место '+(focus.at+1)):
   this.kind==='screw'?(focus.at?' · справа':' · слева'):''
  const status=!has(parts,focus)?'Деталь снята':mark(focus)?mark(focus)+' · По чертежу':'Вне чертежа'
  panel.textContent=status+'\n'+(focus.row?'Нижний ряд':'Верхний ряд')+where
 }
 private select(i:number,instant=false){
  this.selected=i
  const feature=features[this.kind][i]
  el('featureInfo').textContent=feature.description
  this.pins.forEach((pin,j)=>{
   pin.setAttribute('aria-pressed',String(i===j))
   el('features').children[j].setAttribute('aria-pressed',String(i===j))
  })
  this.view(instant?'iso':feature.angle,instant)
 }
 private view(angle:Angle,instant=false){
  this.target=rotation(this.kind,angle)
  if(instant||this.reduced.matches)this.sample.quaternion.copy(this.target)
  for(const b of this.angles)b.setAttribute('aria-pressed',String(b.dataset.angle===angle))
  if(!instant)this.resetZoom()
 }
 reset(){this.view('iso',true)}
 drag(){
  this.target=undefined
  for(const b of this.angles)b.setAttribute('aria-pressed','false')
 }
 step(dt:number){
  let dirty=false
  if(this.target){
   const q=this.sample.quaternion
   q.slerp(this.target,1-Math.exp(-dt*14))
   if(q.angleTo(this.target)<.002){q.copy(this.target);this.target=undefined}
   dirty=true
  }
  if(this.lever){
   const y=this.closed?-.009:-.039,p=this.lever.position
   if(p.y!==y){
    p.y=T.MathUtils.damp(p.y,y,32,dt)
    if(this.reduced.matches||Math.abs(p.y-y)<.0001)p.y=y
    dirty=true
   }
  }
  return dirty
 }
 project(camera:T.OrthographicCamera,width:number,height:number){
  const model=this.sample.children[0],local=new T.Vector3(0,0,1).applyQuaternion(this.sample.quaternion.clone().invert())
  const used:T.Vector2[]=[]
  // Give the selected point priority when two callouts overlap in projection.
  const order=this.pins.map((_,i)=>i).sort((a,b)=>+(b===this.selected)-+(a===this.selected))
  for(const i of order){
   const pin=this.pins[i],f=features[this.kind][i]
   const facing=f.angle==='back'?-local.z:f.angle==='side'?local.x:local.z
   pin.hidden=true
   if(facing<.12)continue
   const vec=new T.Vector3(...f.point)
   if(f.lever)vec.y=this.lever!.position.y
   model.localToWorld(vec).project(camera)
   const x=(1+vec.x)*width/2,y=(1-vec.y)*height/2
   if(x<0||x>width||y<0||y>height)continue
   const left=f.left?x>68:x>width-68
   const point=new T.Vector2(x+(left?-54:54),y)
   if(used.some(p=>p.distanceTo(point)<31))continue
   used.push(point)
   pin.hidden=false;pin.classList.toggle('left',left)
   pin.style.left=point.x+'px';pin.style.top=point.y+'px'
  }
 }
}
