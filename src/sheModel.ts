import * as T from 'three'
import {assembly,panelScene} from './panelParts'
import {fillet} from './panelLoom'
import {toolModel} from './tools'
import {Tool} from './wiring'
import {Build,Cable,Pin,Point,colors} from './mountKit'
import {Part,parts,strips,panels,channels,route,wires} from './sheKit'

const ink=0x172939,steel=0x748592,nickel=0xc3ced4,cream=0xe1e3d7,blue=0x14627e,orange=0xee862e
function panel(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,
 paint:(g:CanvasRenderingContext2D,w:number,h:number)=>void,res=128){
 const c=document.createElement('canvas')
 c.width=res;c.height=Math.max(26,Math.round(res*h/w))
 const g=c.getContext('2d')!
 g.textAlign='center';g.textBaseline='middle';paint(g,c.width,c.height)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 root.add(mesh);mesh.position.set(x,y,z)
}
function plaque(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,id:string,bg='#eff2ed',fg='#1a2e39'){
 panel(root,x,y,z,w,h,(g,u,v)=>{
  g.fillStyle=bg;g.fillRect(0,0,u,v)
  g.fillStyle=fg;g.font='bold '+v*.8+'px Consolas';g.fillText(id,u/2,v*.54,u*.94)
 })
}
function frame(scene:T.Scene){
 const groups=panels.map((x,i)=>{
  const a=assembly(scene),{box,root}=a
  root.position.x=x
  if(i===2){
   box(0,-.45,-.015,.755,1.1,.033,nickel)
   box(0,.91,-.015,.755,.18,.033,nickel)
   for(const side of [-1,1]){
    box(side*.357,.46,-.015,.041,.72,.033,nickel)
    box(side*.329,.46,.004,.016,.723,.022,ink)
    box(0,.46+side*.36,.004,.674,.016,.022,ink)
   }
   box(-.359,-.236,.038,.021,.165,.066,ink,.004)
   for(const y of [-.79,-.15,.79])box(.376,y,0,.025,.097,.048,steel,.004)
  }else{
   box(0,0,-.216,.755,2,.43,steel)
   box(0,0,0,.737,1.96,.012,0xa5b4be)
   for(const side of [-1,1]){
    box(.371*side,0,.03,.02,2,.1,ink)
    box(0,.984*side,.03,.752,.021,.11,ink)
    for(let j=-15;j<=15;j++)box(.37*side,j*.061,.081,.009,.018,.003,steel)
    for(const y of [-.936,-.63,-.27,.36,.936]){
     a.knob(.346*side,y,.009,.007,.007,steel,8)
     box(.346*side,y,.013,.009,.001,.001,ink,0,.42)
    }
   }
   if(!i)for(const y of [.743,.505,.313,.118,-.131,-.356,-.472,-.588,-.725]){
    box(0,y,.016,.658,.044,.012,steel)
    for(let j=-12;j<=12;j++)box(j*.025,y,.023,.014,.006,.002,ink)
    for(const s of [-1,1])box(0,y+s*.019,.023,.66,.006,.01,cream)
   }
   box(0,-1.036,-.165,.75,.074,.48,ink)
   box(0,-1.034,.076,.633,.026,.009,steel)
  }
  plaque(root,0,.941,.025,.395,.042,['01   /   РЕЛЕ','ШЭ2607   150','ШЭ2607   150     /     Т1'][i],'#203f4c','#f0faf8')
  a.finish()
  return root
 })
 const a=assembly(scene)
 for(const [i,x] of strips.entries()){
  a.box(x,0,0,.131,1.96,.056,steel)
  a.box(x,0,.028,.049,1.88,.012,nickel)
  plaque(a.root,x,.951,.033,.115,.031,['X  02','X  03','X0  XL','X  01'][i])
 }
 return {groups,racks:a.finish()}
}
function device(p:Part,scene:T.Scene){
 const {center:[x,y,z],id,kind,width:w,height:h}=p
 const a=assembly(scene),{box,knob,root}=a
 root.position.set(x,y,z)
 const face=new T.Group(),rear=new T.Group()
 root.add(face,rear)
 const title=(dy=0,dz=.023,width=w*.82,height=Math.min(h*.2,.023))=>plaque(root,0,dy,dz,width,height,id)
 if(kind==='channel'){
  const run=(cx:number,cy:number,vertical:boolean)=>{
   const n=vertical?82:30
   box(cx-x,cy-y,-.012,vertical?w:.68,vertical?1.86:h,.072,steel)
   for(let i=0;i<n;i++){
    const s=(i-(n-1)/2)*.0224
    box(cx-x+(vertical?0:s),cy-y+(vertical?s:0),.026,vertical?w:.018,vertical?.018:h,.009,nickel)
   }
  }
  if(id==='КК1')channels.forEach(v=>run(v,0,true))
  else panels.forEach(v=>run(v,y,false))
 }else if(kind==='terminal'){
  box(0,0,-.004,w,h*.95,.048,p.name.includes('6-T')?0x90b2bd:0xb4c3cb)
  box(0,0,.021,.06,h*.85,.008,cream)
  for(const s of [-1,1]){
   knob(s*.043,0,.023,.0066,.006,ink,8)
   knob(s*.043,0,.027,.0048,.004,steel,8)
   box(s*.043,0,.0293,.007,.0014,.001,ink,0,.67)
  }
  title(0,.027,.029,.013)
 }else if(kind==='bridge'){
  box(0,0,0,w,h,.012,orange)
  for(let i=0;i<p.needs.length;i++)knob(0,(i-(p.needs.length-1)/2)*.01645,.006,.0033,.003,nickel,8)
 }else if(kind==='clip'){
  for(const s of [-1,1])box(s*w*.47,0,0,.003,h,.014,nickel)
  box(0,.008,.009,w,.004,.004,nickel)
 }else if(kind==='rc'||kind==='contact'||kind==='cover'){
  box(0,0,0,w,h,.013,kind==='cover'?steel:kind==='rc'?blue:orange,.002)
  if(kind==='cover'){
   for(let i=-2;i<=2;i++)box(i*.012,0,.008,.006,h,.008,ink)
   for(const s of [-1,1])box(s*.032,0,.01,.006,.038,.012,orange)
   title(0,.018,.042,.014)
  }
 }else if(kind==='resistor'){
  box(0,0,0,w*.94,.008,.009,nickel)
  box(0,0,0,w*.73,h*.51,.037,0x497766,.007)
  for(let i=-6;i<=6;i++)box(i*w*.046,0,.018,.002,h*.44,.002,0x25474b)
  title(0,.021,w*.29,.015)
 }else if(kind==='cpu'||kind==='display'){
  box(0,0,-.013,w,h,.066,ink,.006)
  const b=assembly(face)
  b.box(0,0,.022,w-.012,h-.012,.009,0x66bbb8)
  const big=kind==='cpu'
  if(big){
   for(let col=-1;col<=1;col++){
    b.box(col*w*.267,h*.22,.027,w*.205,h*.35,.007,0x344653)
    for(let j=-3;j<=3;j++){
     b.box(col*w*.267,h*(.22+j*.046),.031,w*.169,h*.037,.004,cream)
     b.knob(col*w*.267-w*.092,h*(.22+j*.046),.033,.002,.002,0xc44936,6)
    }
   }
   for(let i=0;i<16;i++)b.box(w*(.108+i%4*.067),h*(-.146-Math.floor(i/4)*.068),.034,w*.052,h*.052,.013,blue)
  }
  b.box(big?-w*.165:0,big?-h*.185:0,.031,w*(big?.388:.78),h*.209,.009,ink)
  b.finish()
  plaque(face,0,-h*.41,.043,w*.51,h*.085,id+'   '+(big?p.name.split(' ')[1]:'РПН'))
  if(big){
   panel(rear,0,0,.029,w-.005,h-.005,(g,u,v)=>{
    g.fillStyle='#223442';g.fillRect(0,0,u,v)
    g.fillStyle='#eaf5f1';g.font='bold 40px Arial';g.fillText(id+'   /   РАЗЪЁМЫ',u/2,v*.042)
    const cols=Math.ceil(p.pins.length/18),cw=u*.84/cols,ch=v*.87/Math.ceil(p.pins.length/cols)
    for(const pin of p.pins){
     const sx=u*(.5+(pin.at[0]-x)/(w-.005)),sy=v*(.5-(pin.at[1]-y)/(h-.005))
     g.fillStyle=pin.name.startsWith('XA')?'#38948e':'#637889';g.fillRect(sx-cw*.48,sy-ch*.48,cw*.96,ch*.96)
     g.fillStyle='#121c21';g.beginPath();g.arc(sx,sy,ch*.192,0,Math.PI*2);g.fill()
     g.fillStyle='#fff';g.font='bold '+ch*.31+'px Consolas';g.fillText(pin.name,sx,sy-ch*.29,cw*.91)
    }
   },1024)
  }
 }else if(['switch','lamp','button'].includes(kind)){
  box(0,0,-.013,w,h,.034,ink,.003)
  knob(0,0,.009,w*.37,.011,nickel)
  knob(0,0,.02,w*.313,.014,ink)
  if(kind==='switch'){
   box(0,0,.034,.013,.043,.021,ink,.002,-.49)
   box(-.005,-.009,.045,.003,.012,.002,cream,0,-.49)
  }else knob(0,0,.03,w*.255,.014,id==='SB2'?ink:id==='HLG1'?0x29bd80:['HL1','HL3','HL5'].includes(id)?0xf4b221:0xc73332)
  title(-h*.354,.016,w*.77,.013)
 }else{
  const color=kind==='earth'?0xc79354:kind==='light'?0xfaf7e9:kind==='ground'?0x69b67e:kind==='relay'?0x3890a2:kind==='base'||kind==='test'?ink:cream
  box(0,0,kind==='relay'?0:-.004,w,h,kind==='relay'?.026:.046,color,.002)
  if(['module','port','power','filter'].includes(kind)){
   for(let i=-3;i<=3;i++)box(i*w*.101,h*.195,.019,w*.045,h*.113,.004,ink)
   box(0,-h*.115,.02,w*.95,h*.042,.005,blue)
  }
  if(kind==='ground')box(0,0,.021,.015,h,.009,0xf4df2a)
  if(kind!=='base'&&kind!=='test')title(0,kind==='relay'?.016:.026,w*.74,Math.min(h*.22,.02))
  if(kind==='test')title(0,.025)
 }
 if(!['cpu','terminal'].includes(kind)){
  const b=assembly(rear)
  for(const pin of p.pins){
   const [u,v,d]=pin.at,r=Math.min(.005,w/Math.max(p.pins.length,2)*.62)
   b.knob(u-x,v-y,d-z-.004,r,.009,ink,8)
   b.knob(u-x,v-y,d-z,r*.68,.002,nickel,8)
   b.box(u-x,v-y,d-z+.001,r,.001,.001,ink,0,.67)
  }
  if(p.pins.length)b.finish()
  if(p.pins.length>1&&!['light','earth','lamp','button','resistor'].includes(kind)){
   const v=p.pins[0].at[2]-z+.002
   const layer=new T.Group();rear.add(layer)
   panel(layer,0,0,v,w,h,(g,u,t)=>{
    g.clearRect(0,0,u,t)
    for(const pin of p.pins){
     const sx=u*(.5+(pin.at[0]-x)/w),sy=t*(.5-(pin.at[1]-y)/h)
     const step=u/Math.ceil(p.pins.length/2)
     const size=Math.min(t*.1,step*.5,u*.007/w)
     const top=sy>t*.5?sy+size*1.2:sy-size*1.2
     g.fillStyle='#203340';g.fillRect(sx-step*.43,top-size*.52,step*.86,size*1.05)
     g.fillStyle='#fff';g.font='bold '+size+'px Consolas'
     g.fillText(pin.name,sx,top,step*.8)
    }
   },256)
   ;((layer.children[0] as T.Mesh).material as T.MeshBasicMaterial).alphaTest=.48
  }
 }
 a.finish()
 return {root,face,rear}
}

function release(root:T.Object3D){
 root.traverse(o=>{
  if(o instanceof T.Mesh||o instanceof T.Line){
   o.geometry.dispose()
   if(o.material.map)o.material.map.dispose()
   // The shared assembly finish belongs to the whole game.
   if(!o.material.vertexColors)o.material.dispose()
  }
 })
 root.removeFromParent()
}
export function sheView(canvas:HTMLCanvasElement,onDraw:()=>void){
 const {scene,camera,renderer}=panelScene(canvas)
 renderer.shadowMap.autoUpdate=false
 const hand=new Map<Tool,ReturnType<typeof toolModel>>()
 let motion:{tool:ReturnType<typeof toolModel>;start:number}|undefined
 function act(key:Tool,at:Point){
  if(motion)motion.tool.root.visible=false
  if(!hand.has(key)){
   const model=toolModel(key);hand.set(key,model);scene.add(model.root)
  }
  const tool=hand.get(key)!
  tool.root.position.set(...at);tool.root.position.z+=.026
  tool.root.rotation.z=at[0]>aim.x?Math.PI+.49:-.49
  tool.root.scale.setScalar(Math.min(.0018,.004/zoom))
  tool.root.visible=true;motion={tool,start:performance.now()};draw()
 }
 const {groups,racks}=frame(scene),built=new Map<string,ReturnType<typeof device>>()
 const cables=new Map<number,T.Mesh>(),aim=new T.Vector3(0,0,0)
 const box=new T.Box3Helper(new T.Box3(),0x00ffd2)
 ;(box.material as T.Material).depthTest=false;box.renderOrder=10;scene.add(box)
 let zoom=1,yaw=-.13,pitch=.045,folded=false,span=2.3,raf=0
 function paint(){
  raf=0
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
  if(motion){
   const value=Math.min(1,(performance.now()-motion.start)/380)
   motion.tool.pose(value)
   if(value>=1){motion.tool.root.visible=false;motion=undefined}
   else draw()
  }
  span=Math.max(2.32,3.22*h/w)/zoom
  camera.left=-span*w/h/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-camera.top
  camera.position.set(0,0,6).applyEuler(new T.Euler(pitch,yaw,0,'YXZ')).add(aim)
  camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  renderer.render(scene,camera)
  onDraw()
 }
 function draw(){if(!raf)raf=requestAnimationFrame(paint)}
 const observer=new ResizeObserver(draw);observer.observe(canvas)
 const screen=([x,y,z]:Point)=>{
  const v=new T.Vector3(x,y,z).project(camera)
  return [(v.x+1)*canvas.clientWidth/2,(1-v.y)*canvas.clientHeight/2]
 }
 function point(e:MouseEvent,z=.16):Point{
  const rect=canvas.getBoundingClientRect(),r=new T.Raycaster(),at=new T.Vector3()
  r.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera)
  r.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-z),at)
  return [at.x,at.y,at.z]
 }
 function pick(e:PointerEvent){
  const rect=canvas.getBoundingClientRect()
  let distance=Math.max(9,canvas.clientHeight*.004/span),nearest:Pin|undefined
  for(const p of parts){
   if(!built.get(p.id)?.root.visible)continue
   for(const pin of p.pins){
    const [u,v]=screen(pin.at),d=Math.hypot(e.clientX-rect.left-u,e.clientY-rect.top-v)
    if(d<distance){distance=d;nearest=pin}
   }
  }
  return nearest
 }
 function focus(x=0,y=0,factor=1,z=.08){
  aim.set(x,y,z);zoom=factor;draw()
 }
 function magnify(k:number){zoom=T.MathUtils.clamp(zoom*k,.88,28);draw()}
 canvas.onwheel=e=>{
  e.preventDefault()
  const [x,y]=point(e),prev=zoom
  magnify(Math.exp(-e.deltaY*.0015))
  aim.x=x+(aim.x-x)*prev/zoom;aim.y=y+(aim.y-y)*prev/zoom
 }
 let drag:{x:number;y:number;pan:boolean;moved:boolean}|undefined
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,pan:e.button===0&&!e.shiftKey,moved:false};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<4)return
  drag.x=e.clientX;drag.y=e.clientY;drag.moved=true
  const clamp=T.MathUtils.clamp
  if(drag.pan){
   aim.x=clamp(aim.x-dx*span/canvas.clientHeight,-1.51,1.51)
   aim.y=clamp(aim.y+dy*span/canvas.clientHeight,-1.08,1.08)
  }else{
   yaw=clamp(yaw-dx*.006,-.94,.94);pitch=clamp(pitch-dy*.005,-.62,.62)
  }
  draw()
 }
 const tap=(e:PointerEvent,fn:(p:Point)=>void)=>{if(!drag?.moved&&e.button===0&&!e.shiftKey)fn(point(e));drag=undefined}
 let preview:T.Mesh|undefined
 const tips=assembly(scene)
 const sleeves=[0,1].map(()=>{
  const cap=new T.Mesh(new T.CylinderGeometry(.004,.004,.016,10).rotateX(Math.PI/2),new T.MeshStandardMaterial())
  const end=new T.Mesh(new T.CylinderGeometry(.002,.002,.012,10).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0xb9c5c8,metalness:.65}))
  end.position.z=-.013;cap.add(end);tips.root.add(cap)
  return cap
 })
 function run(c:Cable,active:boolean){
  const g=new T.TubeGeometry(fillet(route(c)),Math.max(24,c.via.length*10+14),.00165+c.gauge*.00045,6,false)
  const mat=new T.MeshStandardMaterial({color:active?0xffbd42:colors[c.color],emissive:active?0x835008:0,roughness:.48})
  const mesh=new T.Mesh(g,mat)
  mesh.userData.cable=c
  if(active){mesh.renderOrder=4;mat.depthTest=false}
  scene.add(mesh);return mesh
 }
 function show(m:Build,selected:Part|undefined,draft:Cable|undefined,mode:'frame'|'part'|'wire'|'audit'|'front'|'test',highlight:number,hide=false,active?:Set<number>){
  folded=mode==='front'
  const mounted=new Set(m.mounted)
  racks.visible=!folded
  groups[0].visible=!folded
  groups[2].position.set(folded?panels[1]:panels[2],0,folded?.158:0)
  box.visible=!!selected&&!folded
  if(selected){
   const {center:[x,y,z],height:h,width:w}=selected
   box.box.min.set(x-w*.51,y-h*.51,z-.018);box.box.max.set(x+w*.51,y+h*.51,z+.049)
  }
  for(const p of parts){
   const [x]=p.center
   const visible=mounted.has(p.id)&&(!folded||x>-.22&&x<1.28&&p.kind!=='channel'&&p.kind!=='port')
   let item=built.get(p.id)
   if(!item&&visible){item=device(p,scene);built.set(p.id,item)}
   if(!item)continue
   item.root.visible=visible
   item.root.position.x=x+(folded&&x>.52?panels[1]-panels[2]:0)
   item.root.position.z=p.center[2]+(folded&&x>.52?.158:0)
   const reverse=mode==='wire'||mode==='audit'||mode==='test'
   item.face.visible=!reverse
   item.rear.visible=p.kind!=='cpu'||reverse
  }
  const ids=new Set(m.cables.map(c=>c.id))
  for(const [id,mesh] of cables)if(!ids.has(id)){release(mesh);cables.delete(id)}
  if(preview){release(preview);preview=undefined}
  for(const c of m.cables){
   const previous=cables.get(c.id)
   if(previous?.userData.cable!==c){
    if(previous)release(previous)
    cables.set(c.id,run(c,false))
   }
   const mesh=cables.get(c.id)!
   mesh.visible=!folded&&(!hide||!!active?.has(c.id))&&c.id!==highlight
  }
  if(draft&&!folded)preview=run(draft,true)
  tips.root.visible=!!draft
  if(draft)for(const [i,pin] of [wires[draft.id].a,wires[draft.id].b].entries()){
   const stage=draft.ends[i],cap=sleeves[i]
   cap.position.set(...pin.at);cap.position.z+=stage===3?.016:.036
   cap.material.color.set([0x29323b,0xd98340,0x77a6c7,0x3cb58e][stage])
   cap.children[0].visible=stage>0
  }
  renderer.shadowMap.needsUpdate=true
  draw()
 }
 return {focus,magnify,screen,tap,show,act,pick,
  track(id:number){
   const g=cables.get(id)?.geometry as T.TubeGeometry|undefined
   return g?.parameters.path.getSpacedPoints(g.parameters.tubularSegments).map(p=>p.toArray() as Point)??[]
  },
  home(){yaw=-.13;pitch=.045;focus()},
  front(){yaw=0;pitch=0;focus(.13,0,1.03)},
  locate(p:Part){focus(p.center[0],p.center[1],Math.min(19,Math.max(1.15,.94/Math.max(p.width,p.height))),p.center[2])},
  fitCable(id:number){
   const cable=cables.get(id)?.userData.cable as Cable|undefined
   if(!cable)return
   // The tray can be well outside the rectangle between the two pins.
   const inv=camera.quaternion.clone().invert()
   const bounds=new T.Box3().setFromPoints(route(cable).map(p=>new T.Vector3(...p).applyQuaternion(inv)))
   bounds.getCenter(aim).applyQuaternion(camera.quaternion)
   const size=bounds.getSize(new T.Vector3()),aspect=canvas.clientWidth/canvas.clientHeight
   zoom=Math.min(20,.78*Math.max(2.32,3.22/aspect)/Math.max(size.y,size.x/aspect))
   draw()
  },
  wire(id:number){
   const {a,b}=wires[id],u=a.at,v=b.at
   focus((u[0]+v[0])/2,(u[1]+v[1])/2,Math.max(1,Math.min(14,1.65/Math.max(Math.abs(u[0]-v[0]),Math.abs(u[1]-v[1])))))
  },
  dispose(){
   observer.disconnect();cancelAnimationFrame(raf)
   scene.children.forEach(o=>{if(o instanceof T.DirectionalLight)o.shadow.dispose()})
   release(scene);box.dispose();renderer.dispose();renderer.forceContextLoss()
  }
 }
}
