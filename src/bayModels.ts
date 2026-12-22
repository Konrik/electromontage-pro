import * as T from 'three'
import {assembly,plate} from './panelParts'
import {fillet} from './panelLoom'
import {motorAssembly} from './motorModels'
import {dcAssembly} from './soptModels'
import {motor} from './motor'
import {coldStand} from './soptMount'
import {Build,Kit,colors} from './mountKit'
import {bays,Bay} from './guide'
import type {CasePlace} from './bayKits'

export function carryCase(parent:T.Object3D,label:string,shell:number){
 const a=assembly(parent),{box,root}=a
 const rim=0x162836
 box(0,0,0,.584,.256,.307,shell,.024)
 box(0,.064,0,.601,.029,.32,rim,.007)
 box(0,-.117,0,.58,.03,.31,rim,.006)
 for(const side of [-1,1]){
  box(side*.213,.049,.164,.062,.113,.018,0xb5c3cc,.006)
  box(side*.213,.053,.177,.039,.048,.009,rim,.004)
  box(side*.093,.155,0,.028,.074,.041,rim,.008)
  box(side*.27,-.028,.154,.018,.146,.015,rim)
 }
 box(0,.193,0,.216,.035,.049,rim,.009)
 plate(root,0,-.019,.155,.32,.09,label,'#122634')
 return a.finish()
}

export function bayModel(scene:T.Scene,hand:T.Scene,id:Bay,kit:Kit){
 const root=new T.Group(),station=bays[id]
 scene.add(root)
 root.scale.setScalar(station.scale)
 root.position.set(station.x,station.height,station.z)
 let pieces:Map<string,T.Group>
 if(id==='motor'){
  const m=motorAssembly(root,true),cold=motor()
  pieces=m.pieces;m.syncCabinet(cold);m.syncControls(cold)
 }else{
  const m=dcAssembly(root,true)
  pieces=m.pieces;m.sync(coldStand())
  // The workshop view is a cutaway so the installed wiring stays visible.
  m.doors.forEach(door=>door.visible=false)
  const sign=assembly(root)
  sign.box(0,1.28,-.13,1.74,.196,.056,0x172b3b,.012)
  for(const x of [-.56,.56])sign.box(x,1.124,-.13,.04,.16,.043,0x546474)
  plate(root,0,1.282,-.099,1.68,.154,'СОПТ-01    /    ДВА ВВОДА','#172b3b','#ffbe72')
  sign.finish()
 }
 const wires=new T.Group()
 root.add(wires)
 // Reuse the actual fixture meshes. A fitted component leaves the parts tray.
 const tray=new T.Group(),samples=new Map<string,T.Group>()
 scene.add(tray)
 const cols=id==='sopt'?9:7
 kit.fixtures.forEach(({id:key},i)=>{
  const item=pieces.get(key)!.clone()
  item.rotation.x=-Math.PI/2
  const bounds=new T.Box3().setFromObject(item),size=bounds.getSize(new T.Vector3())
  const scale=Math.min(1.21/cols/size.x,.116/size.z,.115/size.y,.66)
  item.scale.setScalar(scale)
  item.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale)
  item.position.x+=station.desk+((i%cols)-(cols-1)/2)*1.25/cols
  item.position.y=.949-bounds.min.y*scale
  item.position.z+=station.benchZ-.05+Math.floor(i/cols)*.146
  samples.set(key,item);tray.add(item)
 })
 const paint=colors.map(color=>new T.MeshStandardMaterial({color,roughness:.55}))
 const box=carryCase(scene,station.name,id==='motor'?0xeb812c:0x258e99),held=box.clone()
 const shelfBounds=new T.Box3()
 hand.add(held);held.visible=false;held.rotation.set(.37,-.32,-.08);held.scale.setScalar(1.32)
 function place(at:CasePlace){
  box.visible=at!=='bag'
  tray.visible=at==='bench'
  if(at==='bench'){
   box.position.set(id==='motor'?-3.66:-2.92,2.421,-3.46)
   shelfBounds.setFromObject(box)
  }else box.position.set(station.desk,1.081,station.benchZ+.14)
 }
 function update(build:Build){
  for(const [key,p] of pieces){
   p.visible=build.mounted.includes(key)
   const sample=samples.get(key)
   if(sample)sample.visible=!p.visible
  }
  for(const w of wires.children)(w as T.Mesh).geometry.dispose()
  wires.clear()
  for(const c of build.cables){
   const path=fillet(kit.route(c))
   const tube=new T.TubeGeometry(path,Math.max(24,Math.ceil(path.getLength()*65)),.0038+.001*Math.sqrt(c.gauge),6,false)
   wires.add(new T.Mesh(tube,paint[c.color]))
  }
 }
 return {held,shelfBounds,place,update,hide(){tray.visible=root.visible=box.visible=held.visible=false}}
}
