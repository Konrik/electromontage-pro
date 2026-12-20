import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {reflection} from './materials'
import {Sopt,supply} from './sopt'

const shell=0xc4cdd0,ice=0xe4e8e6,steel=0x88959c,slate=0x374955,black=0x18232c,blue=0x146293,orange=0xe37827
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.29})
function assembly(parent:T.Object3D){
 const root=new T.Group(),parts:T.BufferGeometry[]=[]
 parent.add(root)
 function push(g:T.BufferGeometry,c:number,x:number,y:number,z:number){
  const a=new Float32Array(3*g.attributes.position.count),col=new T.Color(c)
  for(let i=0;i<a.length;i+=3)col.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  parts.push(g.translate(x,y,z))
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=0){
  const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d).toNonIndexed()
  push(g,c,x,y,z)
 }
 function knob(x:number,y:number,z:number,r:number,d:number,c:number){
  push(new T.CylinderGeometry(r,r,d,16).rotateX(Math.PI/2).toNonIndexed(),c,x,y,z)
 }
 function wire(path:number[][],c:number,r=.005){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
  push(new T.TubeGeometry(curve,22,r,6,false).toNonIndexed(),c,0,0,0)
 }
 function finish(){
  const mesh=new T.Mesh(mergeGeometries(parts),paint)
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh);parts.forEach(g=>g.dispose())
  return root
 }
 return {root,box,knob,wire,finish}
}
function plate(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,str:string,bg='#173748',ink='#ffffff'){
 const c=document.createElement('canvas')
 c.width=512;c.height=Math.round(512*h/w)
 const g=c.getContext('2d')!
 g.fillStyle=bg;g.fillRect(0,0,c.width,c.height)
 g.fillStyle=ink;g.font='bold '+Math.floor(c.height*.66)+'px Arial'
 g.textAlign='center';g.textBaseline='middle';g.fillText(str,256,c.height*.53,481)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 root.add(m);m.position.set(x,y,z)
}
type Net=ReturnType<typeof supply>
export function cabinetView(canvas:HTMLCanvasElement,choose:(index:number)=>void,manual=false){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,20)
 reflection(scene,.7)
 const key=new T.DirectionalLight(0xfff6ed,2.05)
 key.position.set(-2,3,5);key.castShadow=true
 Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:2,far:10})
 key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00019;key.shadow.normalBias=.001
 const fill=new T.DirectionalLight(0xe3f4ff,.94);fill.position.set(4,1,3)
 scene.add(key,fill,new T.HemisphereLight(0xdeebff,0xb6a997,1.08))
 const floor=new T.Mesh(new T.PlaneGeometry(18,18),new T.ShadowMaterial({opacity:.35}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-1.15;floor.receiveShadow=true;scene.add(floor)
 const doors:T.Group[]=[],targets:T.Mesh[]=[],signals:((s:Sopt,n:Net)=>void)[]=[]
 const pieces=new Map<string,T.Group>()
 function light(parent:T.Group,x:number,y:number,z:number,active:(s:Sopt,n:Net)=>boolean,tint=0x50ffaf,r=.014){
  const m=new T.Mesh(new T.SphereGeometry(r,12,8),new T.MeshBasicMaterial())
  m.position.set(x,y,z);parent.add(m)
  signals.push((s,n)=>m.material.color.setHex(active(s,n)?tint:0x263843))
 }
 function hit(parent:T.Group,x:number,y:number,z:number,w:number,h:number,id:number){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({visible:false}))
  m.position.set(x,y,z);m.userData.id=id;parent.add(m);targets.push(m)
 }
 for(const [idx,side] of [-1,1].entries()){
  const a=assembly(scene),{root,box,knob,wire}=a
  const sections=new Map<string,ReturnType<typeof assembly>>()
  function part(key:string){
   if(!sections.has(key))sections.set(key,assembly(a.root))
   return sections.get(key)!
  }
  root.position.x=side*.495
  box(0,-1.084,0,.973,.13,.646,slate,.006)
  box(0,-1.072,.326,.881,.068,.01,black)
  box(0,.04,-.31,.98,2.12,.046,shell)
  box(0,.04,-.27,.914,2.02,.018,steel)
  for(const sign of [-1,1]){
   box(.473*sign,.04,0,.034,2.12,.64,shell,.004)
   box(.452*sign,.04,.313,.035,2.12,.028,ice)
   box(.432*sign,.04,.304,.01,2.08,.015,black)
   box(0,.04+sign*1.034,0,.976,.054,.644,shell)
   box(.402*sign,0,-.149,.058,1.92,.085,0x9eabb3)
   for(let k=0;k<68;k++)box(.402*sign,-.935+k*.028,-.102,.042,.012,.006,slate)
   for(let k=0;k<4;k++)box(.488*sign,-.84+k*.574,.325,.021,.089,.03,steel)
  }
  box(0,1.055,.326,.96,.082,.014,slate)
  plate(root,0,1.055,.335,.79,.061,idx?'02     РАСПРЕДЕЛЕНИЕ   /   DC':'01     ВВОД   /   ЗПУ   /   АБ')
  function duct(y:number){
   const {box}=part('КК'+(idx+1))
   box(0,y,-.12,.73,.065,.094,0x9ca9ae)
   for(let i=-16;i<=16;i++)box(i*.021,y,-.071,.009,.047,.004,0x62717a)
   box(0,y,-.065,.73,.032,.01,shell)
  }
  function rail(y:number,id:number){
   const {box}=part('DR'+id)
   box(0,y,-.153,.764,.067,.037,steel)
   for(const d of [-1,1])box(0,y+d*.03,-.13,.76,.009,.01,ice)
   for(let i=-15;i<=15;i++)box(i*.024,y,-.133,.014,.012,.01,slate)
  }
  function breaker(x:number,y:number,id:number){
   const {root,box,knob}=part('QF'+(id<2?id+1:id+7))
   const n=id<2?3:2,w=n*.055
   for(let i=0;i<n;i++){
    const dx=x+(i-(n-1)/2)*.055
    box(dx,y,-.033,.053,.222,.189,ice,.003)
    for(const d of [-1,1]){
     knob(dx,y+d*.087,.065,.014,.008,slate)
     box(dx,y+d*.087,.07,.017,.003,.002,steel)
     const color=d>0?(i===0?0xbe4233:blue):(i===0?0x313840:0x207ab8)
     if(!manual)wire([[dx,y+d*.109,-.013],[dx,y+d*.137,-.013],[dx+(i-1)*.016,y+d*.164,-.062],[dx+(i-1)*.016,y+d*.187,-.113]],color,.006)
    }
    box(dx,y,-.004,.053,.14,.183,0xd1dade,.003)
    box(dx,y-.017,.089,.028,.06,.012,black)
    box(dx,y+.057,.089,.051,.009,.004,blue)
   }
   plate(root,x,y+.032,.093,w-.009,.03,'QF'+(id<2?id+1:id+7),'#f0f3ed','#142936')
   const lever=new T.Mesh(new T.BoxGeometry(w-.018,.026,.026),new T.MeshStandardMaterial({color:black}))
   root.add(lever)
   signals.push(s=>lever.position.set(x,y+((id<2?s.inputs[id]:s.breakers[id-4])?-.004:-.033),.11))
   hit(root,x,y,.13,w,.226,id)
  }
  if(!idx){
   rail(.73,1);duct(.91);duct(.55)
   for(let i=0;i<2;i++){
    const x=i*.36-.18
    breaker(x-.081,.73,i)
    const {root,box,knob}=part('KM'+(i+1))
    box(x+.09,.73,-.03,.135,.223,.192,slate,.008)
    box(x+.09,.73,.071,.126,.16,.038,ice,.004)
    for(let j=-1;j<=1;j++)for(const d of [-1,1])knob(x+.09+j*.041,.73+d*.09,.071,.011,.012,black)
    plate(root,x+.09,.759,.092,.107,.034,'KM'+(i+1))
    light(root,x+.09,.703,.094,(_,n)=>n.input===i)
   }
   {
   const {root,box}=part('ЗПУ')
   box(0,.32,-.008,.717,.326,.408,slate,.01)
   box(0,.32,.203,.705,.309,.023,shell)
   for(let j=0;j<2;j++){
    const x=-.166+j*.332
    box(x,.32,.222,.323,.233,.026,black,.006)
    for(let k=-5;k<=5;k++)box(x,.298+k*.013,.237,.272,.005,.004,0x52626a)
    plate(root,x-.051,.404,.238,.183,.036,j?'ВЫПРЯМИТЕЛЬ':'ЗПУ   /   DC')
    light(root,x+.122,.401,.24,(_,n)=>n.rectifying)
   }
   hit(root,0,.32,.25,.7,.306,2)
   }
   duct(.091);rail(-.04,2)
   {
   const {root,box}=part('QS')
   box(0,-.045,-.009,.23,.151,.245,slate,.006)
   box(0,-.045,.126,.19,.114,.04,black)
   plate(root,0,-.013,.149,.131,.036,'АБ   /   QS')
   const handle=new T.Mesh(new T.BoxGeometry(.104,.029,.048),new T.MeshStandardMaterial({color:orange}))
   root.add(handle);handle.position.set(0,-.067,.171)
   signals.push(s=>handle.rotation.z=s.battery?Math.PI/2:0)
   hit(root,0,-.046,.21,.23,.163,3)
   for(const d of [-1,1]){
    for(let j=0;j<5;j++)box((.155+j*.039)*d,-.043,-.01,.034,.105,.16,j===0?orange:steel)
    if(!manual)wire([[d*.077,-.104,.04],[d*.095,-.151,.1],[d*.311,-.166,.204],[d*.314,-.242,.202]],d<0?blue:0xb94134,.011)
   }
   }
   for(let row=0;row<3;row++){
    const y=-.334-row*.269
    box(0,y-.11,-.012,.798,.036,.558,steel)
    box(0,y-.11,.278,.798,.047,.026,shell)
    for(let i=0;i<4;i++){
     const {root,box}=part('GB')
     const x=(i-1.5)*.192
     box(x,y,0,.181,.18,.451,0x293844,.008)
     box(x,y+.075,0,.184,.036,.464,black,.004)
     for(const d of [-1,1])box(x+d*.057,y+.104,.17,.04,.028,.041,d===1?0xc74434:blue)
     if(i<3)box(x+.096,y+.12,.17,.084,.009,.02,0x9e7250)
     plate(root,x,y,.228,.137,.056,'АБ  '+(row*4+i+1),'#ebece4','#1f3540')
     box(x,y-.04,.229,.136,.015,.006,blue)
    }
   }
  }else{
   for(const d of [-1,1]){
    const {root,box,knob}=part(d===1?'Ш+':'Ш−')
    box(d*.323,.39,-.039,.037,1.094,.034,0xba7144)
    for(let i=0;i<6;i++)knob(d*.323,.872-i*.177,-.014,.012,.017,steel)
    plate(root,d*.323,.915,.008,.05,.049,d===1?'+':'−',d===1?'#ae3d34':'#126cac')
   }
   for(let j=0;j<2;j++){
    const y=.688-j*.398
    rail(y,3+j);duct(y+.197)
    for(let i=0;i<3;i++){
     const x=(i-1)*.2,id=4+j*3+i
     breaker(x,y,id)
     light(part('QF'+(id+7)).root,x+.07,y+.03,.043,(_,n)=>n.outputs[id-4],0x56ffab,.011)
    }
   }
   duct(.086)
   for(let j=0;j<2;j++){
    const y=-.092-j*.31;rail(y,5+j)
    const {box,knob}=part('XT'+(j+1))
    for(let i=0;i<21;i++){
     const x=(i-10)*.032
     box(x,y,-.03,.029,.152,.158,i%7===0?orange:i%7===6?blue:0xc4d0d5)
     for(const d of [-1,1]){
      knob(x,y+.045*d,.052,.008,.008,black)
      if(!manual)wire([[x,y+d*.072,.01],[x,y+d*.097,.02],[x+.008,y+d*.13,-.105]],i%7===6?blue:i%3?0x263848:0xb44536,.0037)
     }
     box(x,y,.055,.026,.021,.009,ice)
    }
    duct(y-.16)
   }
   box(0,-.735,-.054,.721,.246,.235,slate)
   for(let i=0;i<6;i++){
    const x=(i-2.5)*.113
    box(x,-.723,.083,.102,.159,.042,ice,.004)
    knob(x,-.748,.112,.035,.035,blue);knob(x,-.748,.131,.02,.011,black)
    light(root,x,-.676,.111,(_,n)=>n.outputs[i],0x53ffbb,.009)
    wire([[x,-.75,.175],[x,-.857,.159],[x*1.19,-.972,.06]],black,.012)
   }
  }
  a.finish()
  for(const [id,section] of sections)pieces.set(id,section.finish())
  const door=assembly(root),leaf=door.root
  leaf.position.set(.49*side,0,.352);doors.push(leaf)
  const mid=-side*.482
  door.box(mid,.02,0,.956,2.028,.045,shell,.008)
  door.box(mid,.02,-.031,.879,1.968,.019,0x889398)
  door.box(mid,.02,-.043,.835,1.931,.009,shell)
  for(const y of [-.69,.835]){
   door.box(mid,y,.029,.652,.192,.015,steel)
   for(let k=-5;k<=5;k++)door.box(mid,y+k*.015,.04,.623,.008,.021,slate)
  }
  door.box(mid,.55,.035,.604,.231,.034,slate,.009)
  plate(leaf,mid,.572,.054,.525,.102,idx?'ШРОТ   /   02':'ШОТ   /   01','#10242f','#8afada')
  plate(leaf,mid,.484,.054,.525,.044,'СОПТ      •      СЕКЦИЯ  1')
  for(let j=0;j<3;j++){
   const x=mid+(j-1)*.165
   door.knob(x,.311,.04,.046,.04,black)
   light(leaf,x,.311,.063,(_,n)=>[n.mains,n.discharge,!n.bus||n.alarm][j],[0x42ff98,0xffaf35,0xff4a39][j],.032)
   plate(leaf,x,.222,.03,.143,.043,['ЗПУ','АБ','АВАРИЯ'][j])
  }
  door.box(mid-side*.375,-.024,.043,.043,.282,.047,black,.009)
  door.box(mid,-.158,-.068,.563,.318,.046,steel)
  plate(leaf,mid,-.217,.024,.25,.15,'⚡','#ffbc18','#16222b')
  door.finish()
 }
 let yaw=.13,pitch=.085,zoom=1,open=true,turn=1.96,pan=0,sidePan=0,dirty=true
 const ray=new T.Raycaster()
 function point(e:PointerEvent){
  const rect=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),camera)
  return ray.intersectObjects(targets.filter(t=>t.parent!.visible),false)[0]?.object.userData.id
 }
 let drag:{x:number;y:number;yaw:number;pitch:number;pan:number;side:number;slide:boolean}|undefined
 let editClick:((e:PointerEvent)=>void)|undefined
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,yaw,pitch,pan,side:sidePan,slide:e.button===2||e.shiftKey}
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointermove=e=>{
  if(!drag){
   canvas.style.cursor=!editClick&&open&&turn>1.6&&point(e)!==undefined?'pointer':'grab'
   return
  }
  if(drag.slide){
   const scale=(camera.top-camera.bottom)/canvas.clientHeight
   pan=T.MathUtils.clamp(drag.pan+(e.clientY-drag.y)*scale,-.95,.95)
   if(manual)sidePan=T.MathUtils.clamp(drag.side-(e.clientX-drag.x)*scale,-.95,.95)
  }
  else{
   yaw=T.MathUtils.clamp(drag.yaw+(drag.x-e.clientX)*.008,-1.2,1.2)
    pitch=T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.005,-.43,.67)
  }
  dirty=true
 }
 canvas.onpointercancel=()=>drag=undefined
 canvas.onpointerup=e=>{
  if(drag&&!drag.slide&&open&&turn>1.6&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
   if(editClick)editClick(e)
   else{
    const id=point(e)
    if(id!==undefined)choose(id)
   }
  }
  drag=undefined
 }
 canvas.onwheel=e=>{
  e.preventDefault()
  const next=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.8,manual?6:2.65)
  if(manual){
   const k=(1-zoom/next)*2
   sidePan=T.MathUtils.clamp(sidePan+(e.offsetX/canvas.clientWidth-.5)*camera.right*k,-.95,.95)
   pan=T.MathUtils.clamp(pan+(.5-e.offsetY/canvas.clientHeight)*camera.top*k,-.95,.95)
  }
  zoom=next;dirty=true
 }
 new ResizeObserver(()=>dirty=true).observe(canvas)
 return {
  scene,camera,pieces,
  invalidate(){dirty=true},
  editing(callback?:typeof editClick){editClick=callback},
  focus(x:number,y:number,z:number){
   yaw=.025;pitch=.034;pan=y;sidePan=x;zoom=z;dirty=true
  },
  showDoors(value:boolean){open=value},
  reset(){yaw=.13;pitch=.085;pan=0;sidePan=0;zoom=1;dirty=true},
  sync(s:Sopt){const n=supply(s);signals.forEach(f=>f(s,n));dirty=true},
  render(dt:number){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const target=open?1.96:0
   if(turn!==target){
    turn+=Math.sign(target-turn)*Math.min(Math.abs(target-turn),dt*3.3)
    dirty=true
   }
   if(!dirty)return
   dirty=false
   doors.forEach((door,i)=>door.rotation.y=(i?1:-1)*turn)
   if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
   const span=Math.max(2.74,3.47*h/w)/zoom
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*w/h/2;camera.left=-camera.right
   camera.position.set(sidePan+6*Math.sin(yaw),6*Math.tan(pitch)+pan,6*Math.cos(yaw))
   camera.lookAt(sidePan,pan,0);camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   return true
  }
 }
}
