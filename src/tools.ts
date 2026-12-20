import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {duration,names,Tool,tools} from './wiring'
import {studio} from './models'

const steel=0xa7b8c5,dark=0x253346,black=0x141c25,orange=0xff7320,rubber=0x283137
const PI=Math.PI
const cache=new Map<number,T.MeshStandardMaterial>()
function surface(color:number){
 if(!cache.has(color))cache.set(color,new T.MeshStandardMaterial({color,roughness:color===steel?.26:.48,metalness:color===steel?.69:.055}))
 return cache.get(color)!
}
export function toolModel(k:Tool){
 const root=new T.Group(),body=new T.Group()
 root.add(body)
 const jaws:T.Group[]=[]
 function box(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=1.5,a=0){
  const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,1,r),surface(c))
  m.position.set(x,y,z);m.rotation.z=a;g.add(m);return m
 }
 function cyl(g:T.Group,x:number,y:number,z:number,r:number,d:number,c:number,horizontal=false,n=20){
  const m=new T.Mesh(new T.CylinderGeometry(r,r,d,n),surface(c))
  m.position.set(x,y,z);if(horizontal)m.rotation.z=PI/2;else m.rotation.x=PI/2
  g.add(m);return m
 }
 function pin(g:T.Group,x:number,y:number,z:number,r:number){
  cyl(g,x,y,z,r,3,black);cyl(g,x,y,z+1,r*.78,3,steel)
  box(g,x,y,z+2.6,r*.92,r*.22,.8,dark,.15,.57)
 }
 function shape(g:T.Group,pts:number[][],color:number,z:number){
  const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
  const m=new T.Mesh(new T.ExtrudeGeometry(path,{depth:4,bevelThickness:1,bevelSize:.7,bevelSegments:2}),surface(color))
  m.position.z=z;g.add(m)
 }
 if(k==='hand'){
  cyl(body,89,0,0,48,55,orange);cyl(body,89,0,1,55,63,steel);cyl(body,89,0,1,49,65,orange)
  for(let i=0;i<5;i++)cyl(body,89,0,34+i*.19,46-i*6,.4,i%2?0xa73a12:0xff8a30)
  cyl(body,89,0,36,19,3,dark);cyl(body,89,0,38,12,2,black)
  box(body,37,-40,34,72,8,7,orange,3,-.26)
 }else if(k==='driver'){
  cyl(body,4,0,0,2.1,8,steel,true,4)
  cyl(body,35,0,0,3.3,58,steel,true)
  cyl(body,48,0,0,4.55,55,0xd03124,true)
  cyl(body,79,0,0,13,9,black,true)
  cyl(body,85,0,0,16,6,0xffbd3f,true)
  cyl(body,124,0,0,15,73,0xb52421,true)
  cyl(body,164,0,0,12,9,black,true)
  for(let j=0;j<7;j++){
   const a=j*PI*2/7
   box(body,125,Math.sin(a)*14,Math.cos(a)*14,59,5,5,0xffbf36,2)
  }
  cyl(body,107,0,0,16,.86,0xf2bc4c,true)
 }else if(k==='power'){
  cyl(body,13,0,0,3,26,steel,true,6)
  cyl(body,33,0,0,10,20,black,true)
  cyl(body,48,0,0,17,25,dark,true)
  for(let j=0;j<7;j++)cyl(body,38+3*j,0,0,17.5,1.3,black,true)
  cyl(body,64,0,0,22,10,orange,true)
  cyl(body,79,0,0,25,20,black,true)
  for(let j=0;j<11;j++)box(body,78,Math.cos(j*.55)*25,Math.sin(j*.55)*25,9,1.5,1.5,steel)
  box(body,119,-2,0,78,55,48,0x148299,9)
  box(body,156,-2,0,14,52,47,dark,5)
  box(body,124,-15,24,49,10,2,black)
  for(let j=0;j<6;j++)box(body,117+j*6,10,24,2.6,14,2,black,.7,.35)
  box(body,119,-56,0,36,85,39,black,7,.2)
  box(body,123,-57,0,27,77,41,0x16859a,5,.2)
  box(body,98,-42,0,18,23,24,orange,4,.2)
  for(let j=0;j<5;j++)box(body,116+1.4*j,-55-6*j,21,19,2,2,dark)
  box(body,122,-99,0,76,15,51,0x116c80,5)
  box(body,122,-118,0,87,31,56,black,5)
  box(body,122,-110,0,84,6,58,orange)
  box(body,119,-122,28,48,13,2,dark)
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)box(body,109+j*9,-122,29*s,6,4,2,0x6ab374,.5)
   for(let j=0;j<4;j++)box(body,153,-15+j*9,23*s,9,3,2,rubber,1)
  }
  for(const x of [92,142])for(const y of [-20,17])pin(body,x,y,23,3)
  for(let j=0;j<9;j++)box(body,105+3*j,-15,25.5,1.2,6,1,0x9ca6a8,.2,.13)
  cyl(body,37,0,0,17.1,1.2,steel,true)
  cyl(body,59,0,0,18.1,2.1,steel,true)
 }else{
  const c=k==='cut'?0xd63121:k==='press'?0x267dc7:orange
  for(const s of [-1,1]){
   const g=new T.Group();body.add(g);jaws.push(g);g.position.x=37
   const h=s>0?2:-5
   shape(g,[[0,10*s],[39,16*s],[105,16*s],[102,7*s],[32,5*s],[0,-4*s]],dark,h)
   box(g,78,13*s,h+2,102,17,14,c,5)
   box(g,85,17*s,h+2,87,10,16,rubber,4)
   for(let j=0;j<6;j++)box(g,61+j*9,17*s,h+10,3,7,2,dark,1,.28*s)
   box(g,31,13*s,h+2,11,22,16,c,3)
   if(k==='cut'){
    shape(g,[[5,-7*s],[-19,-14*s],[-39,-3*s],[-36,0],[-13,3*s],[7,6*s]],steel,h)
    box(g,-25,-2*s,h+5,23,2,2,0x485164,1,-.04*s)
   }else if(k==='strip'){
    box(g,-19,-9*s,h+2,44,16,10,steel,2)
    box(g,-38,-9*s,h+2,9,15,12,black,1)
    for(let i=0;i<4;i++)cyl(g,-31+i*6,-1.8*s,h+7,2.7-i*.36,2,black)
    pin(g,-16,-10*s,h+8,4)
   }else{
    shape(g,[[11,-13*s],[-39,-20*s],[-48,-15*s],[-48,-4*s],[-6,-4*s],[21,7*s]],black,h)
    for(let j=0;j<4;j++)box(g,-43+8*j,-5*s,h+3,6,8,9,steel,1)
    pin(g,-10,-11*s,h+6,4)
    pin(g,13,5*s,h+6,4)
   }
  }
  pin(body,37,0,10,9)
  for(const s of [-1,1])pin(body,70,12*s,11.8,2.8)
 }
 function pose(progress:number,reverse=false){
  const s=reverse?-1:1
  body.rotation.y=k==='driver'?-.8:k==='power'?-.48:-.15
  body.rotation.x=k==='driver'?s*progress*PI*4:.04
  if(k==='power'){
   body.children[0].rotation.x=progress*24*PI
   body.position.x=-Math.sin(progress*118)*1.6
  }
  jaws.forEach((g,i)=>g.rotation.z=(i?1:-1)*(.258-.247*Math.min(1,progress*1.35)))
 }
 pose(0)
 return {root,pose}
}
const dock=document.getElementById('toolDock')!,ring=document.getElementById('holdRing')!
type Hold={key:string;x:number;y:number;start:number;initial:number;progress:number;pointer:number;reverse:boolean;commit:()=>void}
export class Toolkit{
 tool:Tool='hand'
 private scene=studio()
 private camera=new T.OrthographicCamera(-1,1,1,-1,.1,1500)
 private models=new Map<Tool,ReturnType<typeof toolModel>>()
 private buttons=new Map<Tool,HTMLButtonElement>()
 private run?:Hold
 private at?:{x:number;y:number}
 private taps={key:'',progress:0,time:0}
 private width=0;private height=0
 onChange:()=>void=()=>{}
 constructor(private renderer:T.WebGLRenderer,private redraw:()=>void,private notify:(s:string)=>void,private sound:(k:Tool)=>void){
  const c=this.camera
  c.position.z=650
  c.left=-112;c.right=112;c.top=78;c.bottom=-78;c.updateProjectionMatrix()
  this.renderer.setSize(176,122,false)
  for(const [i,k] of tools.entries()){
   const m=toolModel(k)
   this.models.set(k,m);this.scene.add(m.root)
   m.root.rotation.z=k==='power'?.57:.48
   m.root.position.set(k==='power'?-88:-66,k==='power'?0:-35,0)
   if(k==='power')m.root.scale.setScalar(.9)
   this.renderer.render(this.scene,c)
   const image=this.renderer.domElement.toDataURL();m.root.visible=false
   const button=document.createElement('button')
   button.innerHTML='<img alt="" src="'+image+'"><span>'+names[k]+'</span><kbd>'+(i+1)+'</kbd>'
   button.title=names[k]+' · '+(i+1);button.setAttribute('aria-label',names[k])
   button.onclick=()=>this.select(k)
   dock.appendChild(button);this.buttons.set(k,button)
  }
  window.addEventListener('pointerup',e=>this.up(e.pointerId))
  window.addEventListener('pointercancel',()=>this.cancel())
  window.addEventListener('blur',()=>this.cancel())
 }
 configure(visible:boolean,wire:boolean,need:Tool){
  dock.hidden=!visible
  dock.classList.toggle('fasteners',!wire)
  for(const [k,b] of this.buttons){
   b.hidden=!wire&&k!=='driver'&&k!=='power'
   b.classList.toggle('suggested',need===k)
   b.setAttribute('aria-pressed',String(this.tool===k))
  }
  if(!visible)this.cancel()
 }
 select(tool:Tool){
  this.cancel();this.tool=tool
  this.onChange()
 }
 choose(code:string){
  const k=tools[Number(code.slice(-1))-1]
  if(k&&!dock.hidden&&!this.buttons.get(k)!.hidden){this.select(k);return true}
  return false
 }
 cancel(){
  this.run=undefined;this.at=undefined;ring.hidden=true
  this.taps.key=''
  this.redraw()
 }
 progress(key:string){return this.run?.key===key?this.run.progress:0}
 hover(x?:number,y?:number){
  if(this.run)return
  this.at=x===undefined?undefined:{x,y:y!}
  this.redraw()
 }
 attach(b:HTMLElement,x:number,y:number,key:string,commit:()=>void,reverse=false){
  b.onpointerenter=()=>this.hover(x,y)
  b.onpointerleave=()=>this.hover()
  b.onpointerdown=e=>{
   if(e.button!==0||this.run)return
   e.preventDefault();e.stopPropagation()
   b.setPointerCapture(e.pointerId)
   const now=performance.now()
   this.at={x,y}
   const initial=this.taps.key===key&&now-this.taps.time<2200?this.taps.progress:0
   this.run={key,x,y,reverse,commit,progress:initial,initial,start:now,pointer:e.pointerId}
   ring.style.left=x+'px';ring.style.top=y+'px';ring.hidden=false
   if(this.tool==='power')this.sound('power')
   this.redraw()
  }
  b.onkeydown=e=>{
   if(e.code==='Enter'||e.code==='Space'){e.preventDefault();if(!e.repeat&&!this.run)commit()}
  }
 }
 private up(id:number){
  const r=this.run;if(!r||id!==r.pointer)return
  const p=Math.max(r.initial+.28,r.initial+(performance.now()-r.start)/duration[this.tool])
  if(p>=1)this.finish()
  else{
   this.taps={key:r.key,time:performance.now(),progress:p}
   this.run=undefined;ring.hidden=true;this.at=undefined;this.redraw()
   this.notify('Удерживай ЛКМ до заполнения кольца · '+Math.round(p*100)+'%')
  }
 }
 private finish(){
  const r=this.run;if(!r)return
  this.cancel();this.notify('')
  this.sound(this.tool)
  r.commit()
 }
 tick(){
  const r=this.run
  if(!r)return
  r.progress=r.initial+(performance.now()-r.start)/duration[this.tool]
  ring.style.setProperty('--sweep',Math.round(r.progress*360)+'deg')
  if(r.progress>=1)this.finish()
  this.redraw()
 }
 paint(width:number,height:number){
  if(!this.at||this.tool==='hand'||dock.hidden)return
  const c=this.camera
  if(this.width!==width||this.height!==height){
   c.left=0;c.right=width;c.bottom=0;c.top=height;c.updateProjectionMatrix()
   this.width=width;this.height=height
  }
  const m=this.models.get(this.tool)!,g=m.root
  g.visible=true
  g.position.set(this.at.x,height-this.at.y,0)
  g.rotation.z=this.at.x>width-165?-2.56:-.56
  g.scale.setScalar(Math.min(1.25,width/580,height/370))
  m.pose(this.run?.progress||0,this.run?.reverse)
  this.renderer.autoClear=false;this.renderer.clearDepth();this.renderer.render(this.scene,c);this.renderer.autoClear=true
  g.visible=false
 }
}
