import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import * as T from 'three'
import {assembly,panelScene,plate} from './panelParts'
import type {Motor,MotorAction} from './motor'

const shell=0xcbd4d6,ice=0xe5eae9,steel=0x8999a1,slate=0x364953,black=0x14212c,
 blue=0x186394,orange=0xff922b
type Parts=ReturnType<typeof assembly>

// Open cabinet, with one moving handle, contactor armature and trip flag.
function cabinet(a:Parts){
 const {box,wire,knob,root}=a
 const x=-.77
 box(x,-1.075,0,1.36,.15,.56,slate,.012)
 box(x,.03,-.224,1.36,2.06,.056,shell,.01)
 box(x,0,-.181,1.24,1.96,.032,steel)
 for(const sign of [-1,1]){
  box(x+.65*sign,.03,0,.056,2.06,.52,shell,.006)
  box(x,.03+sign*1.003,0,1.36,.056,.52,shell,.006)
  box(x+.61*sign,.03,.24,.028,2,.032,slate)
  const dx=x+.528*sign
  box(dx,0,-.076,.107,1.85,.163,0xa3b1b8)
  for(let j=0;j<36;j++)box(dx,j*.05-.875,.008,.08,.022,.005,slate)
  box(dx,0,.017,.054,1.85,.018,shell)
  for(let j=0;j<3;j++)box(x+.68*sign,j*.81-.79,.205,.03,.12,.068,steel,.01)
 }
 plate(root,x,1.007,.265,1.16,.105,'ШУД-01      /      ПРЯМОЙ ПУСК')
 for(const y of [.49,-.015,-.674]){
  box(x,y,-.12,.945,.111,.037,steel)
  for(const d of [-1,1])box(x,y+.05*d,-.096,.945,.013,.017,ice)
  for(let i=-9;i<=9;i++)box(x+i*.048,y,-.099,.021,.02,.009,slate)
 }
 for(const y of [.843,-.36,-.895]){
  box(x,y,-.08,.94,.105,.14,shell)
  for(let i=-11;i<=11;i++)box(x+i*.04,y,-.004,.021,.08,.012,slate)
  box(x,y,.006,.94,.05,.012,shell)
 }
 function screw(x:number,y:number,z:number){
  knob(x,y,z,.026,.018,black)
  knob(x,y,z+.008,.017,.01,steel)
  box(x,y,z+.014,.024,.004,.003,black)
 }
 const phases=[0x87442d,0x1b2633,0x687488]
 const q=-1.023,k=-.552
 for(let i=-1;i<=1;i++){
  const tx=q+i*.105,dx=k+i*.108,c=phases[i+1]
  box(tx,.493,.018,.102,.433,.225,ice,.006)
  box(tx,.493,.11,.102,.251,.107,shell,.004)
  box(tx,.47,.162,.067,.113,.014,black)
  box(tx,.59,.166,.1,.018,.005,blue)
  for(const d of [-1,1])screw(tx,.492+d*.163,.133)
  wire([[tx,.698,.053],[tx,.763,.053],[tx,.812,-.034]],c,.016)
  wire([[tx,.276,.065],[tx,.188-i*.04,.057],[tx-.012,.123-i*.04,.025],
   [tx-.055,.104-i*.04,-.052],[-1.2,.12-i*.04,-.065],[-1.26,.445,-.065],
   [-1.245,.8,-.075],[dx,.805,-.074],[dx,.75,.031],[dx,.68,.04]],c,.015)
  wire([[dx,.31,.041],[dx,.23,.05],[dx,.166,.05]],black,.02)
  wire([[dx,-.163,.058],[dx,-.243,.057],[dx,-.332,-.03],[dx,-.431,-.035],[dx,-.583,.045]],c,.016)
 }
 plate(root,q,.54,.168,.267,.064,'QF1','#193242')
 box(k,.483,.022,.376,.406,.237,slate,.012)
 box(k,.485,.136,.358,.247,.09,ice,.008)
 box(k,.445,.183,.255,.085,.023,black,.003)
 plate(root,k,.549,.183,.25,.08,'KM1')
 box(k,-.009,.016,.376,.358,.244,black,.011)
 box(k,.012,.141,.35,.205,.039,slate,.005)
 plate(root,k+.061,.049,.162,.184,.073,'FR1')
 knob(k-.103,.013,.17,.054,.023,ice)
 box(k-.103,.013,.184,.01,.077,.005,black,0,.65)
 knob(k+.107,-.046,.18,.035,.036,blue)
 for(let i=-1;i<=1;i++){
  for(const y of [.633,.326,-.14])screw(k+i*.108,y,.138)
 }
 for(let i=0;i<4;i++){
  const y=.02-i*.029
  wire([[-1.274,y-.16,.004],[-1.133,y-.16,.049],[-.865,y-.169,.034],[-.753,y,.04]],i%2?blue:0xc55630,.01)
 }
 for(let i=0;i<9;i++){
  const tx=-1.168+i*.082
  box(tx,-.671,-.012,.08,.208,.19,i<2?0x2276a8:i===2?0xd4bf28:ice,.005)
  for(const y of [-.613,-.732])screw(tx,y,.092)
  plate(root,tx,-.673,.095,.073,.052,['1','2','PE','4','5','6','U','V','W'][i])
  wire([[tx,-.768,.013],[tx,-.82,.013],[tx,-.87,-.041]],i<3?blue:black,.009)
 }
 plate(root,-1.029,-.516,-.066,.268,.071,'XT1')
 plate(root,-1.01,-.02,-.088,.278,.116,'3 ~','#ffbe47','#182231')
 wire([[-.535,-.946,.014],[-.48,-1.051,.014],[-.192,-1.066,.194],[.035,-.992,.343],[.142,-.473,.219],[.325,-.22,.03],[.69,-.204,.022]],black,.027)
 wire([[-.16,.669,-.116],[.002,.676,-.127],[.172,.664,-.138]],black,.024)
 const lever=assembly(root),arm=assembly(root),trip=assembly(root)
 lever.box(q,0,.192,.274,.065,.058,black,.008)
 lever.box(q,0,.223,.222,.012,.004,orange)
 arm.box(k,0,.204,.146,.048,.027,0x2881bc,.005)
 trip.box(k+.001,-.046,.164,.077,.039,.019,0xf84f28)
 lever.finish();arm.finish();trip.finish()
 return (s:Motor)=>{
  lever.root.position.y=s.power?.501:.444
  arm.root.position.y=s.coil?.43:.461
  trip.root.visible=s.tripped
 }
}

// Finned induction motor with an eccentric witness mark on the rotating hub.
function machine(a:Parts){
 const {box,root}=a
 box(.79,-1.09,.03,1.40,.12,1.14,slate,.018)
 box(.79,-1.017,.03,1.37,.036,1.10,steel,.008)
 plate(root,.79,-1.086,.604,.87,.084,'M1     /     ДВИГАТЕЛЬ  3~')
 const b=assembly(root)
 b.root.position.set(.79,-.59,.034);b.root.rotation.y=-.78
 const cyan=0x2678a1,navy=0x174868
 b.knob(0,0,0,.322,.904,cyan,48)
 for(let j=0;j<32;j++){
  const ang=Math.PI*j/16
  b.box(-.331*Math.sin(ang),.331*Math.cos(ang),0,.019,.052,.73,cyan,0,ang)
 }
 for(const sign of [-1,1]){
  b.knob(0,0,.41*sign,.36,.078,navy,48)
  b.knob(0,0,.458*sign,.33,.033,cyan,48)
  b.box(.24*sign,-.376,0,.19,.067,.796,navy,.009)
  b.box(.189*sign,-.298,0,.075,.18,.66,cyan)
  for(const end of [-1,1])b.box(.301*sign,-.328,end*.30,.042,.028,.042,steel)
 }
 b.knob(0,0,-.53,.315,.146,cyan,48)
 b.knob(0,0,.479,.259,.027,navy,48)
 b.knob(0,0,.504,.205,.053,steel,48)
 b.knob(0,0,.535,.169,.027,black,48)
 for(let i=0;i<8;i++){
  const ang=Math.PI*i/4
  b.knob(.289*Math.cos(ang),.289*Math.sin(ang),.478,.022,.023,steel,6)
 }
 b.box(0,.347,.015,.354,.14,.357,navy,.016)
 b.box(0,.421,.015,.383,.038,.391,cyan,.009)
 plate(b.root,0,.354,.196,.232,.084,'M1','#dbe9e9','#193954')
 const hub=assembly(b.root)
 hub.knob(0,0,.556,.143,.055,orange,40)
 hub.knob(0,0,.61,.067,.123,steel,32)
 hub.knob(0,0,.672,.033,.008,black)
 hub.box(.102,0,.586,.069,.038,.009,black)
 hub.box(0,.055,.645,.021,.025,.061,slate)
 b.finish()
 return hub.finish()
}

function controls(a:Parts){
 const {root,box,knob}=a
 box(.769,.61,-.12,1.231,.753,.254,slate,.036)
 box(.769,.61,.016,1.193,.713,.048,0xe0e3df,.021)
 box(.769,.811,.045,1.117,.246,.014,black,.012)
 for(const x of [.225,1.311]){
  box(x,-.373,-.289,.076,1.29,.074,steel)
  for(const y of [.303,.927])knob(x,y,.044,.013,.009,steel)
 }
 const lights:T.Mesh<T.SphereGeometry,T.MeshBasicMaterial>[]=[],buttons:T.Group[]=[]
 for(const [i,x] of [.418,.769,1.12].entries()){
  knob(x,.849,.054,.06,.036,slate,32)
  const lamp=new T.Mesh(new T.SphereGeometry(.046,24,16),new T.MeshBasicMaterial())
  lamp.position.set(x,.849,.075);root.add(lamp);lights.push(lamp)
  plate(root,x,.742,.054,.304,.071,['СЕТЬ','РАБОТА','АВАРИЯ'][i],'#13212c')
  knob(x,.516,.056,.125,.038,steel,40)
  knob(x,.516,.077,.112,.036,black,40)
  const button=assembly(root)
  button.knob(x,.516,.116,.09,.07,[0x14ab65,0xdc372b,blue][i],40)
  plate(root,x,.345,.044,.279,.082,['ПУСК','СТОП','СБРОС'][i])
  buttons.push(button.finish())
 }
 return (s:Motor)=>{
  const on=[s.power,s.coil,s.power&&s.tripped]
  lights.forEach((l,i)=>l.material.color.setHex(on[i]?[0xffcb64,0x40ffaf,0xff6950][i]:[0x765933,0x135642,0x772c28][i]))
  buttons[0].position.z=s.start?-.035:0
  buttons[1].position.z=s.stop?-.035:0
 }
}

export function motorView(canvas:HTMLCanvasElement,act:(key:MotorAction)=>void){
 const {renderer,camera,scene}=panelScene(canvas)
 const a=assembly(scene),syncCabinet=cabinet(a),syncControls=controls(a),hub=machine(a)
 a.finish()
 camera.position.set(1.06,1.04,6)
 const orbit=new OrbitControls(camera,canvas)
 orbit.minAzimuthAngle=-1.05;orbit.maxAzimuthAngle=1.05
 orbit.minPolarAngle=.87;orbit.maxPolarAngle=1.86
 orbit.minZoom=.86;orbit.maxZoom=4;orbit.zoomToCursor=true
 const ray=new T.Raycaster()
 const targets:T.Mesh[]=[]
 function hit(x:number,y:number,z:number,w:number,h:number,id:MotorAction){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({visible:false}))
  m.position.set(x,y,z);m.userData.id=id
  scene.add(m);targets.push(m)
 }
 hit(-1.023,.49,.23,.33,.44,'supply')
 hit(-.443,-.046,.21,.1,.102,'reset')
 hit(.418,.516,.15,.253,.263,'start')
 hit(.769,.516,.15,.253,.263,'stop')
 hit(1.12,.516,.15,.253,.263,'reset')
 function pick(e:PointerEvent):MotorAction|undefined{
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
  return ray.intersectObjects(targets,false)[0]?.object.userData.id
 }
 let pressed:number|undefined,release:MotorAction|undefined,dirty=true
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return
  const id=pick(e)
  if(!id)return
  e.stopImmediatePropagation()
  canvas.setPointerCapture(e.pointerId)
  pressed=e.pointerId
  release=id==='start'?'release':id==='stop'?'resume':undefined
  act(id)
 },true)
 canvas.addEventListener('lostpointercapture',e=>{
  if(e.pointerId!==pressed)return
  if(release)act(release)
  pressed=release=undefined
 })
 canvas.onpointermove=e=>{if(!e.buttons)canvas.style.cursor=pick(e)?'pointer':'grab'}
 orbit.addEventListener('change',()=>dirty=true)
 new ResizeObserver(()=>dirty=true).observe(canvas)
 return {
  reset(){orbit.reset();dirty=true},
  sync(s:Motor){syncCabinet(s);syncControls(s);dirty=true},
  render(s:Motor,dt:number){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h||(!dirty&&!s.rpm))return
   dirty=false
   if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
   const span=Math.max(2.54,3.32*h/w)
   camera.top=span/2;camera.bottom=-span/2;camera.right=span*w/h/2;camera.left=-camera.right
   camera.updateProjectionMatrix()
   // Slow apparent rotation so the orange marker remains legible at speed.
   hub.rotation.z-=s.rpm*dt*.0055
   renderer.render(scene,camera)
  }
 }
}
