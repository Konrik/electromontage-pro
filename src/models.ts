import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {reflection} from './materials'
import {Power} from './electric'
import {Kind,Part,position,railLength,pitch,kinds,physical,panelZ,mark,catalog} from './kit'
export function mountAtScale(g:T.Group){
 g.scale.set(physical.x,physical.y,physical.z)
 g.position.set(0,physical.center-1.295*physical.y,physical.back-panelZ*physical.z)
}
const PI=Math.PI,grey=0x9caab5,edge=0xcad3dc,ivory=0xeef1ed,black=0x18212a,blue=0x2573bc,orange=0xf27621
const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.76,roughness:.28})
const polymer=new T.MeshStandardMaterial({vertexColors:true,metalness:.05,roughness:.435})
type Batch=Map<T.Material,T.BufferGeometry[]>
function tag(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d')!;draw(g)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,roughness:.88})
}
// Geometry is built once, then shared by the bench, inspector, cabinet and avatars.
function factory(){
 const batch:Batch=new Map()
 function add(g:T.BufferGeometry,x:number,y:number,z:number,color:number,m=polymer,rz=0,rx=0){
  if(rx)g.rotateX(rx)
  if(rz)g.rotateZ(rz)
  g.translate(x,y,z)
  const col=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)col.toArray(colors,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  if(!batch.has(m))batch.set(m,[])
  batch.get(m)!.push(g.index?g.toNonIndexed():g)
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,m=polymer,r=0,angle=0){
  add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,m,angle)
 }
 function disc(x:number,y:number,z:number,r:number,d:number,c:number,m=steel,n=24){
  add(new T.CylinderGeometry(r,r,d,n),x,y,z,c,m,0,PI/2)
 }
 function head(x:number,y:number,z:number,r:number){
  disc(x,y,z,r,.003,0x596572)
  disc(x,y,z+.0017,r*.86,.003,0xdbe0db)
  for(const a of [.46,2.03])box(x,y,z+.0034,r*1.52,r*.216,.0007,0x24303a,polymer,0,a)
 }
 function finish(){
  const group=new T.Group()
  for(const [m,parts] of batch){
   const mesh=new T.Mesh(mergeGeometries(parts),m)
   mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
   parts.forEach(g=>g.dispose())
  }
  return group
 }
 return {box,disc,head,finish,add}
}
function rail(){
 const {box,finish}=factory()
 // Separate lips, folded sides, and through-slots in the centre web
 for(const s of [-1,1]){
  box(0,.018*s,.002,railLength,.019,.004,0x8497a7,steel)
  box(0,.026*s,.012,railLength,.004,.024,0x8c9ca8,steel)
  box(0,.031*s,.024,railLength,.014,.004,s===1?0xfafcfe:0x8997a5,steel)
  box(0,.025*s,.026,railLength,.003,.001,0x586776,steel)
 }
 // Centre the first and last slots on the two screw axes.
 const end=position({kind:'screw',row:0,at:1}).x,stride=end/10
 for(let i=-10;i<10;i++)box((i+.5)*stride,0,.002,stride-.022,.017,.004,0x8195a6,steel)
 const cap=railLength/2-end-.011
 for(const sign of [-1,1])box(sign*(railLength-cap)/2,0,.002,cap,.017,.004,0x8195a6,steel)
 return finish()
}
function screw(){
 const {disc,head,finish,add}=factory()
 disc(0,0,-.024,.0067,.048,0x687d8c)
 // Continuous helical crest around the shank.
 const turns=14,points=Array.from({length:turns*16+1},(_,i)=>{
  const a=i*PI/8
  return new T.Vector3(.00755*Math.cos(a),.00755*Math.sin(a),-.046+i*.0032/16)
 })
 add(new T.TubeGeometry(new T.CatmullRomCurve3(points),turns*24,.00114,5,false),0,0,0,0xc0cbd0,steel)
 disc(0,0,.002,.023,.004,0xa7b4c2)
 disc(0,0,.008,.016,.009,0x8197a5,steel,6)
 head(0,0,.013,.014)
 return finish()
}
function breaker(n:number){
 const {box,disc,head,finish,add}=factory(),width=pitch*n-.0007
 const side=tag(384,512,g=>{
  g.fillStyle='#d8dede';g.fillRect(0,0,384,512)
  g.fillStyle='#354858';g.font='900 58px Arial';g.fillText('ЭМ',24,74)
  g.font='bold 30px Arial';g.fillText('ЩР-01',244,71)
  g.fillStyle='#f77a26';g.fillRect(24,95,336,10)
  g.fillStyle=g.strokeStyle='#415568';g.lineWidth=5;g.textAlign='center'
  for(let j=0;j<n;j++){
   const u=192+(j-(n-1)/2)*104
   g.fillText(String(j*2+1),u,156);g.fillText(String(j*2+2),u,412)
   g.beginPath();g.moveTo(u,171);g.lineTo(u,221);g.moveTo(u-34,214);g.lineTo(u,292);g.lineTo(u,366);g.stroke()
   g.strokeRect(u-14,309,28,29)
  }
  g.font='bold 28px Arial';g.fillText('УЧЕБНЫЙ МАКЕТ',192,476)
 })
 for(const s of [-1,1]){
  const face=s*width/2
  add(new T.PlaneGeometry(.063,.084).rotateY(s*PI/2),face,0,.045,ivory,side)
  for(const t of [-1,1]){
   for(const z of [.015,.075]){
    add(new T.CylinderGeometry(.008,.008,.003,24).rotateZ(PI/2),face-s*.0015,t*.106,z,0x66747b)
    add(new T.CylinderGeometry(.0055,.0055,.003,24).rotateZ(PI/2),face-s*.00145,t*.106,z,edge,steel)
   }
   for(let j=0;j<5;j++)box(face-s*.001,t*(.061+.006*j),.046,.002,.0026,.039,0x65727b)
   box(face-s*.001,t*.051,.046,.002,.001,.078,0x94a8ae)
  }
 }
 const label=tag(n*256,256,g=>{
  g.fillStyle='#f0f3ef';g.fillRect(0,0,n*256,256)
  g.textAlign='left';g.fillStyle='#1b3c58';g.font='900 60px Arial'
  g.fillText('ЭМ',16,68)
  g.fillStyle='#ee6b17';g.fillRect(14,86,n*256-28,10)
  g.fillStyle='#193340';g.font='bold 70px Arial';g.fillText(n===1?'C16':'C32',14,177,n===1?130:190)
  g.font='bold 27px Arial';g.fillText(n+'P  6 kA',16,221)
  for(let j=0;j<n;j++){
   const x=j*256+192
   g.strokeStyle='#142637';g.lineWidth=6
   g.beginPath();g.moveTo(x,118);g.lineTo(x,144);g.moveTo(x-25,139);g.lineTo(x,189);g.lineTo(x,228);g.stroke()
   g.strokeRect(x-9,189,18,19)
  }
  if(n>1){g.font='700 36px Arial';g.fillText('СЕРИЯ   /   ЩР',n*256-308,63);g.font='700 26px Arial';g.fillText('3P',268,170)}
 })
 const clip=factory()
 for(let i=0;i<n;i++){
  const x=pitch*(i-(n-1)/2)
  box(x,0,.046,.055,.251,.091,0xbac5ca,polymer,.0035)
  // Moulded rear ribs, clip guides and release tongue.
  for(const s of [-1,1]){
   box(x+s*.021,0,-.001,.004,.224,.006,grey)
   for(const t of [-1,1])disc(x+s*.017,t*.113,-.002,.004,.006,0x425361)
   box(x+s*.014,-.084,-.005,.004,.064,.012,0x657481)
   box(x,s*.043,-.0125,.046,.009,.012,0x273844,polymer,.001)
   box(x,s*.043,-.0186,.032,.003,.0008,grey)
  }
  for(let j=0;j<5;j++)box(x,.07+j*.007,-.002,.031,.003,.006,0x8396a3)
  clip.box(x,-.084,-.006,.022,.06,.013,orange,polymer,.001)
  clip.box(x,-.111,-.008,.03,.022,.015,0xdd531f,polymer,.002)
  clip.box(x,-.111,-.016,.019,.007,.002,black)
  for(let j=0;j<5;j++)box(x-.018+.009*j,-.112,.112,.005,.012,.002,0x929da5,polymer,.001)
  for(const s of [-1,1]){
   box(x,s*.122,.06,.055,.011,.058,0xa5b0b5,polymer,.001)
   box(x,s*.124,.089,.03,.007,.004,0x353e45,steel)
   box(x,s*.081,.113,.048,.002,.001,0x98a6ab)
  }
  for(const s of [-1,1]){
   box(x,s*.092,.093,.055,.051,.035,0xe0e4e6,polymer,.005)
   disc(x,s*.093,.111,.019,.002,0x98a3a6,polymer);disc(x,s*.093,.112,.016,.002,black,polymer)
   head(x,s*.093,.113,.012)
   box(x,s*.119,.062,.025,.002,.034,black)
   box(x,s*.120,.062,.021,.001,.025,0x826433)
   box(x,s*.051,-.005,.049,.021,.012,0x47535c,polymer,.002)
  }
  for(const s of [-1,1]){
   box(x+s*.024,0,.124,.003,.134,.018,0xb8c6c7,polymer,.0015)
   for(const k of [-1,1])disc(x+s*.021,k*.116,.11,.0026,.002,0x495863)
  }
  box(x,-.124,.027,.02,.006,.003,black)
  box(x,0,.114,.055,.14,.08,ivory,polymer,.005)
  for(let j=0;j<3;j++)for(const s of [-1,1])box(x+s*.021,-.009-j*.012,.155,.009,.002,.0014,0x929d9d)
  box(x,-.015,.155,.029,.045,.009,black,polymer,.003)
  box(x,-.057,.155,.024,.01,.004,0x102332,polymer,.002)
  box(x,-.021,.16,.032,.05,.007,0x485764,polymer,.003)
  box(x,-.021,.166,.024,.046,.006,0x19232b,polymer,.002)
 }
 box(0,.039,.155,width-.004,.05,.002,ivory,label)
 const fixed=finish()
 const latch=clip.finish()
 latch.name='latch';fixed.add(latch)
 const lever=factory()
 for(let i=0;i<n;i++)lever.box(pitch*(i-(n-1)/2),0,.18,.021,.021,.035,0x263138,polymer,.004)
 lever.box(0,0,.193,width-.006,.024,.023,0x101a25,polymer,.004)
 for(let j=-2;j<=2;j++)lever.box(0,.004*j,.205,width-.014,.0016,.002,0x586573)
 const movable=lever.finish()
 movable.name='lever';movable.position.y=-.009;fixed.add(movable)
 const flag=new T.Mesh(new T.BoxGeometry(.023,.008,.002),new T.MeshBasicMaterial({color:0xc23127}))
 for(let i=0;i<n;i++){
  const lamp=flag.clone();lamp.position.set(pitch*(i-(n-1)/2),-.057,.159);lamp.name='flag';fixed.add(lamp)
 }
 return fixed
}
function terminal(){
 const {box,disc,head,finish}=factory()
 for(const s of [-1,1]){
  const x=s*.014
  box(x,0,.044,.026,.157,.088,s===1?blue:grey,polymer,.003)
  box(x,0,.1,.026,.047,.03,s===1?0x428acf:0xb8c3ce,polymer,.002)
  box(x,0,.116,.021,.025,.003,ivory)
  box(x,0,.118,.008,.002,.001,black)
  for(const v of [-1,1]){
   disc(x,v*.044,.089,.0096,.003,0x152436)
   head(x,v*.044,.091,.0074)
   box(x,v*.068,.089,.014,.015,.003,0x24313a)
   box(x,v*.068,.091,.009,.009,.002,0x9f8050)
   box(x,v*.054,-.005,.025,.025,.012,black,polymer,.0015)
   box(x,v*.046,-.011,.021,.005,.004,grey)
   for(let i=0;i<4;i++)box(x+s*.012,v*(.03+i*.009),.039,.003,.004,.055,0x1a3446)
  }
  for(const dx of [-.009,.009])box(x+dx,0,-.001,.003,.145,.004,0x51616d)
  box(x,-.065,-.007,.015,.027,.011,orange,polymer,.001)
 }
 return finish()
}
const originals={rail:rail(),screw:screw(),main:breaker(3),single:breaker(1),block:terminal()}
export function model(k:Kind){const root=originals[k].clone();const f=root.getObjectByName('flag') as T.Mesh|undefined;if(f){const m=(f.material as T.Material).clone();root.children.forEach(c=>{if(c.name==='flag')(c as T.Mesh).material=m})}return root}
export function centered(k:Kind,size:number){
 const g=new T.Group(),m=model(k),rect=new T.Box3().setFromObject(m)
 m.position.sub(rect.getCenter(new T.Vector3()))
 g.add(m)
 const v=rect.getSize(new T.Vector3())
 g.scale.setScalar(size/Math.max(v.x,v.y,v.z))
 return g
}
export function focusedPanel(cabinet='ЩР-01'){
 const {box,disc,head,finish}=factory()
 box(0,1.295,-2.938,1.008,.907,.052,0xb6c1ca,polymer,.008)
 for(const x of [-.49,.49]){
  box(x,1.295,-2.908,.023,.907,.006,0x8795a1,steel)
  for(let i=0;i<23;i++)box(x,.873+i*.038,-2.904,.009,.021,.004,0x3e4c59)
 }
 for(let j=0;j<2;j++){
  for(let i=-15;i<=15;i++){
   const x=i*.027
   box(x,1.16+.304*j,-2.911,.012,.005,.001,0x9ba7af)
  }
 }
 for(const x of [-.446,.446]){
  for(const y of [.89,1.70])head(x,y,-2.911,.013)
  for(const y of [1.49,1.10]){
   disc(x<0?-.386:.386,y,-2.911,.011,.002,0x4c5a68)
  }
 }
 const spec=tag(384,112,g=>{
  g.fillStyle='#20323c';g.fillRect(0,0,384,112)
  g.fillStyle='#e4e6da';g.font='bold 39px Arial';g.fillText('ЭМ   /   '+cabinet,14,48)
  g.font='26px Arial';g.fillText('№ 001   •   МОНТАЖ',16,90)
  for(let i=0;i<12;i++)g.fillRect(286+i*7,16,2+i%3,80)
 })
 box(.306,.883,-2.91,.14,.032,.001,0xffffff,spec)
 for(const [i,y] of [1.49,1.10].entries()){
  const plate=tag(196,89,g=>{
   g.fillStyle='#213c4d';g.fillRect(0,0,196,89)
   g.fillStyle='#f6edce';g.font='bold 68px Consolas';g.fillText('DR'+(i+1),30,66)
  })
  box(-.449,y,-2.902,.057,.027,.003,0xffffff,plate)
 }
 const legends=tag(1024,90,g=>{
  g.fillStyle='#ebebdb';g.fillRect(0,0,1024,90)
  g.font='bold 48px Consolas';g.textAlign='center'
  for(let i=0;i<4;i++){
   g.fillStyle=i===3?'#145999':'#183643'
   g.fillRect(256*i,0,4,90)
   g.fillText('XT'+(i+1)+' · '+(i===3?'N':'L'+(i+1)),128+i*256,61,230)
  }
 })
 box(0,.999,panelZ+.022,.226,.021,.003,0xffffff,legends)
 if(cabinet==='ЩО-01'){
  const plaque=tag(768,80,g=>{
   g.fillStyle='#163b47';g.fillRect(0,0,768,80)
   g.fillStyle='#ffbf52';g.fillRect(0,0,12,80)
   g.font='bold 40px Arial';g.fillText('ЩО-01',36,54)
   g.fillStyle='#f4fafb';g.fillText('ОСВЕЩЕНИЕ ЦЕХА',249,54)
  })
  box(0,1.731,-2.906,.304,.031,.004,0xffffff,plaque)
 }
 return finish()
}
export class Indicators{
 group=new T.Group()
 lights:T.MeshBasicMaterial[]=[]
 constructor(parent:T.Scene){
  const {box,disc,head,finish}=factory()
  box(0,.954,panelZ+.064,.378,.077,.018,0x2d3b49,polymer,.006)
  for(const x of [-.172,.172])head(x,.954,panelZ+.073,.008)
  for(let i=0;i<3;i++){
   const x=(i-1)*.105-.025
   disc(x,.954,panelZ+.076,.023,.01,0x151d22)
   disc(x,.954,panelZ+.082,.019,.004,0x69757b)
   const lens=new T.MeshBasicMaterial({color:0x263436})
   this.lights.push(lens)
   const bulb=new T.Mesh(new T.SphereGeometry(.0165,24,12),lens)
   bulb.position.set(x,.954,panelZ+.084);bulb.scale.z=.6
   this.group.add(bulb)
   disc(x-.005,.959,panelZ+.093,.0035,.002,0xb7c3c6,polymer)
   const label=tag(168,81,g=>{
    g.fillStyle='#263440';g.fillRect(0,0,168,81)
    g.font='bold 60px Arial';g.fillStyle='white';g.fillText('XT'+(i+1),8,61)
   })
   box(x+.052,.954,panelZ+.074,.054,.026,.001,0xffffff,label)
  }
  this.group.add(finish());parent.add(this.group)
 }
 set(visible:boolean,lamps:number[]){
  this.group.visible=visible
  this.lights.forEach((m,i)=>m.color.setHex(lamps[i]>0?(lamps[i]===i+1?0x41ff93:0xffb629):0x233436))
 }
}
const masks=new Map<Kind,T.Mesh>()
function contactShadow(k:Kind){
 const cached=masks.get(k)
 if(cached)return cached.clone()
 const [w,h,blur]={
  rail:[.85,.077,.014],screw:[.044,.044,.006],main:[.17,.239,.034],single:[.055,.239,.025],block:[.056,.158,.021]
 }[k]
 const c=document.createElement('canvas'),s=800
 c.width=(w+blur*4)*s;c.height=(h+blur*4)*s
 const g=c.getContext('2d')!
 g.fillStyle='#061523';g.filter='blur('+blur*s*.72+'px)'
 g.fillRect(blur*s*2.35,blur*s*2.64,w*s,h*s)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(c.width/s,c.height/s),new T.MeshBasicMaterial({map,transparent:true,opacity:.62,depthWrite:false}))
 masks.set(k,m);return m.clone()
}
export const breakerKind=(k:Kind)=>k==='main'||k==='single'
// Rotate around the rear hook. The spring returns only after the body seats.
export function snapPose(mesh:T.Group,p:Part,progress:number){
 const {x,y,z}=position(p)
 const angle=-.48*Math.max(0,1-progress/.78)**2
 const sin=Math.sin(angle),cos=Math.cos(angle)
 mesh.rotation.x=angle
 mesh.position.set(x,y+.038*(1-cos)-.012*sin,z-.012*(1-cos)-.038*sin)
 mesh.getObjectByName('latch')!.position.y=-.028*Math.min(1,(1-progress)/.22)
}
export class Installed{
 group=new T.Group()
 entries=new Map<string,{mesh:T.Group;t:number;part:Part}>()
 constructor(parent:T.Object3D){parent.add(this.group)}
 set(parts:Part[],animate:boolean){
  const before=this.entries,after:typeof before=new Map()
  parts.forEach(p=>{
   const key=p.kind+p.row+':'+p.at
   let item=before.get(key)
   if(!item){
    item={mesh:model(p.kind),t:animate?0:1,part:p}
    this.group.add(item.mesh)
    const shadow=contactShadow(p.kind)
    shadow.position.z=p.kind==='rail'?.0016:p.kind==='screw'?.0001:-.022
    item.mesh.add(shadow)
    const {x,y,z}=position(p);item.mesh.position.set(x,y,z)
   }
   after.set(key,item)
  })
  for(const [key,item] of before)if(!after.has(key))this.group.remove(item.mesh)
  this.entries=after
 }
 switches(power:Power){
  for(const {mesh,part} of this.entries.values()){
   const name=mark(part)
   if(!name?.startsWith('QF'))continue
   const i=Number(name[2])-1,lever=mesh.getObjectByName('lever')!
   const flag=mesh.getObjectByName('flag') as T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>
   lever.position.y=power.trip===i?-.024:power.closed[i]?-.009:-.039
   flag.material.color.setHex(power.trip===i?0xffac1a:power.closed[i]?0xc82923:0x249852)
  }
 }
 step(dt:number){
  let changed=false
  for(const item of this.entries.values())if(item.t<1){
   changed=true
   if(breakerKind(item.part.kind)){
    item.t=Math.min(1,item.t+dt*2.9)
    snapPose(item.mesh,item.part,item.t)
    continue
   }
   item.t=Math.min(1,item.t+dt*4.3)
   const f=(1-item.t)**2
   item.mesh.position.z=position(item.part).z+f*.115
   if(item.part.kind==='screw')item.mesh.rotation.z=f*8
   if(item.part.kind!=='rail')item.mesh.rotation.x=f*.32
  }
  return changed
 }
}
// Coordinates in metres, relative to the centre of the parts tray.
const bins:Record<Kind,{x:number;width:number;label:string}>={
 rail:{x:-.593,width:.37,label:'DIN'},
 screw:{x:-.295,width:.19,label:'ВИНТ'},
 main:{x:-.065,width:.20,label:'QF1'},
 single:{x:.201,width:.266,label:'QF2–4'},
 block:{x:.565,width:.39,label:'XT1–4'}
}
const trayX=-3.16,trayZ=-3.058,trayY=.977
export class Workbench{
 group=new T.Group()
 samples:Record<Kind,T.Group[]>= {rail:[],screw:[],main:[],single:[],block:[]}
 private highlight=new T.Mesh(new T.PlaneGeometry(1,.385),new T.MeshBasicMaterial({
  color:0xffa544,transparent:true,opacity:.34,depthWrite:false
 }))
 private hit=new T.Vector3()
 private limits=new Map<Kind,T.Box3[]>()
 private surface=new T.Plane(new T.Vector3(0,1,0),-trayY)
 private selected?:Kind
 constructor(scene:T.Scene){
  scene.add(this.group)
  const {box,finish}=factory()
  box(-3.16,.957,-3.058,1.64,.038,.52,0x1b3439,polymer,.008)
  for(const s of [-1,1]){
   box(-3.16,.981,-3.058+s*.259,1.64,.024,.009,0xf3872c)
   box(-3.16+s*.816,.981,-3.058,.01,.024,.52,0xf3872c)
  }
  this.group.add(finish())
  const mat=new T.Mesh(new T.PlaneGeometry(1.6,.48),tag(2048,614,g=>{
   g.fillStyle='#183238';g.fillRect(0,0,2048,614)
   g.fillStyle='#28484b'
   for(let x=0;x<2048;x+=32)for(let y=0;y<614;y+=32)g.fillRect(x,y,3,3)
   g.lineWidth=3;g.textAlign='center'
   for(const k of kinds){
    const {x,width,label}=bins[k],cx=1024+x*1280
    g.strokeStyle='#759795';g.strokeRect(cx-width*640,60,width*1280,494)
    g.fillStyle='#345153';g.fillRect(cx-width*640,454,width*1280,100)
    g.fillStyle='#e5efdc';g.font='bold 52px Arial';g.fillText(label,cx,524)
    g.fillStyle='#ffa24c';g.fillRect(cx-30,56,60,10)
   }
  }))
  mat.rotation.x=this.highlight.rotation.x=-Math.PI/2
  mat.position.set(trayX,trayY,trayZ);mat.receiveShadow=true
  this.highlight.visible=false
  this.group.add(mat,this.highlight)
  const add=(k:Kind,x:number,z:number)=>{
   const m=model(k)
   m.scale.set(physical.x,physical.y,physical.z)
   m.rotation.x=-Math.PI/2
   m.position.set(trayX+bins[k].x+x,trayY+.001-new T.Box3().setFromObject(m).min.y,trayZ+z)
   this.samples[k].push(m);this.group.add(m)
  }
  for(const k of kinds)for(let i=0;i<catalog[k].qty;i++){
   const offset=i-(catalog[k].qty-1)/2
   if(k==='rail')add(k,0,offset*.092-.03)
   else if(k==='screw')add(k,i%2?.028:-.028,i<2?-.068:.008)
   else add(k,offset*.056,-.03)
  }
  for(const k of kinds)this.limits.set(k,this.samples[k].map(m=>new T.Box3().setFromObject(m)))
 }
 pick(ray:T.Ray){
  // Tall components can project outside their painted bin at an oblique angle.
  let nearest=Infinity,item:Kind|undefined
  for(const k of kinds){
   const boxes=this.limits.get(k)!
   for(let i=0;i<boxes.length;i++){
    if(!this.samples[k][i].visible||!ray.intersectBox(boxes[i],this.hit))continue
    const d=this.hit.distanceToSquared(ray.origin)
    if(d<nearest){nearest=d;item=k}
   }
  }
  if(item)return item
  const p=ray.intersectPlane(this.surface,this.hit)
  if(!p||Math.abs(p.z-trayZ)>.193)return
  return kinds.find(k=>Math.abs(p.x-trayX-bins[k].x)<=bins[k].width/2)
 }
 focus(k?:Kind){
  if(this.selected===k)return false
  this.selected=k;this.highlight.visible=!!k
  if(k){
   this.highlight.position.set(trayX+bins[k].x,trayY+.0005,trayZ)
   this.highlight.scale.x=bins[k].width
  }
  return true
 }
 set(b:Record<Kind,number>){
  for(const k of kinds)this.samples[k].forEach((m,i)=>m.visible=i<b[k])
 }
}
export function studio(shadows=false){
 const scene=new T.Scene()
 reflection(scene,1.04)
 const sun=new T.DirectionalLight(0xfff4e0,2.17);sun.position.set(-2,4,4)
 if(shadows){
  sun.position.set(-.89,2.635,4.1)
  sun.target.position.set(0,1.295,panelZ)
  scene.add(sun.target);sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-.64,right:.64,top:.64,bottom:-.64,near:5.9,far:8.9})
  sun.shadow.bias=-.00021;sun.shadow.normalBias=.0011
 }
 const fill=new T.DirectionalLight(0xb1deff,.74);fill.position.set(4,1,1)
 scene.add(sun,fill,new T.HemisphereLight(0xfafcff,0x8da1bf,.78))
 return scene
}
