import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {toolModel} from './tools'
import {buildRelayHall} from './relayHall'
import {layout,hallLayout,front,hinge,width} from './world'
import {extension,rackShift,cartShift,benchWidth,benchDepth,posts,tables,printClip,corner} from './hall'
const dark=0x202c34,iron=0x43525c,black=0x10181f,steel=0x98a6ac,white=0xe1e6e5,
 orange=0xf36820,blue=0x166187,red=0xb4321f,yellow=0xf4b328,wood=0xbe8d59,teal=0x28505b
type Paint=number|T.Material
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,20)
function paint(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d')!)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
function sign(label:string,bg:string,fg='#ffffff',ratio=4){
 const w=Math.round(192*ratio)
 const map=paint(w,192,g=>{
  g.fillStyle=bg;g.fillRect(0,0,w,192)
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle'
  g.font='900 148px Arial';g.fillText(label,w/2,104,w*.9)
 })
 return new T.MeshBasicMaterial({map,transparent:true})
}
import {rand,surfaces,reflection} from './materials'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export function workshop(scene:T.Scene,panelName='ЩР-01',extended=false){
 let root=new T.Group();scene.add(root)
 const {floor:slab,plaster:wall,paint:base,bare,rubber,oak,carton:board}=surfaces()
 const metalColors=[iron,steel,0x85949b,0x727f8b,0x98a6ac,0x8795a1,0x73828b,0xb6bfc5,0xc8d1d4,0xb8c0c5]
 function finish(p:number){
  return metalColors.includes(p)?bare:p===wood?oak:p===black?rubber:p===0xb8895b?board:base
 }
 const batches=new Map<T.Material,T.BufferGeometry[]>()
 function flush(){
  for(const [mat,parts] of batches){
   const mesh=new T.Mesh(mergeGeometries(parts),mat)
   mesh.receiveShadow=true;mesh.castShadow=mat.vertexColors
   root.add(mesh);parts.forEach(p=>p.dispose())
  }batches.clear()
 }
 function put(geo:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,p:Paint,rx=0,ry=0,rz=0){
  const size=Math.min(w,h,d)
  const smooth=geo===cube&&typeof p==='number'&&size>=.022&&Math.max(w,h,d)<4&&Math.max(w,h,d)>.105
  const g=smooth?new RoundedBoxGeometry(w,h,d,1,Math.min(size*.19,.009)):geo.clone().scale(w,h,d)
  const m=typeof p==='number'?finish(p):p
  if(typeof p==='number'){
   const pos=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal
   const repeat=m===oak?.67:m===board?2.1:m===bare?1.7:1.28
   for(let i=0;i<uv.count;i++){
    const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i))
    if(geo===cube)uv.setXY(i,((nx>ny&&nx>nz?pos.getZ(i):pos.getX(i))+x*.72)*repeat,((ny>nz&&ny>=nx?pos.getZ(i):pos.getY(i))+z+y)*repeat)
    else uv.setXY(i,uv.getX(i)*w*3.142*repeat,uv.getY(i)*h*repeat)
   }
  }
  if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry)
  g.translate(x,y,z)
  if(typeof p==='number'){
   const col=new T.Color(p),a=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<a.length;i+=3)col.toArray(a,i)
   g.setAttribute('color',new T.BufferAttribute(a,3))
  }
  if(!batches.has(m))batches.set(m,[])
  batches.get(m)!.push(g.index?g.toNonIndexed():g)
 }
 const plane=new T.PlaneGeometry()
 const b=(x:number,y:number,z:number,w:number,h:number,d:number,p:Paint,rz=0,ry=0)=>put(cube,x,y,z,w,h,d,p,0,ry,rz)
 const cyl=(x:number,y:number,z:number,r:number,len:number,p:Paint,axis='y')=>put(cylinder,x,y,z,r*2,len,r*2,p,axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0)
 const face=(x:number,y:number,z:number,w:number,h:number,m:T.Material,ry=0)=>put(plane,x,y,z,w,h,1,m,0,ry)
 const floor=(x:number,y:number,z:number,w:number,d:number,m:T.Material,rot=0)=>put(plane,x,y,z,w,d,1,m,-Math.PI/2,rot)
 function tube(xyz:number[][],r:number,c:number){
  const curve=new T.CatmullRomCurve3(xyz.map(p=>new T.Vector3(p[0],p[1],p[2])))
  put(new T.TubeGeometry(curve,Math.max(20,xyz.length*4),r,7),0,0,0,1,1,1,c)
 }
 function bolt(x:number,y:number,z:number,r=.014){
  cyl(x,y,z,r,.008,dark,'z')
  put(new T.CylinderGeometry(r*.76,r*.76,.012,6),x,y,z+.006,1,1,1,steel,Math.PI/2)
  b(x,y,z+.012,r,.002,.002,black,.7)
 }
 const glow=new T.MeshBasicMaterial({color:new T.Color(3.9,4.15,4.36)})
 const strips=[-4,0,4].map(()=>panelName==='ЩО-01'?glow.clone():glow)
 const ao=new T.MeshBasicMaterial({transparent:true,opacity:.41,depthWrite:false,map:paint(256,256,g=>{
  for(let i=0;i<64;i++){g.fillStyle='rgba(9,17,25,0.038)';g.fillRect(i,i,256-i*2,256-i*2)}
 })})
 function shade(x:number,z:number,w:number,d:number,y=.006){floor(x,y,z,w*1.52,d*1.7,ao)}
 const props=new T.Group(),wing=new T.Group(),shelving=new T.Group(),chest=new T.Group()
 scene.add(props,wing,shelving,chest)
 function endWall(x:number){
  b(x+.06,2.6,0,.12,5.2,12,wall)
  for(const [y,h,p] of [[.85,1.7,teal],[1.75,.045,0x54818a],[.09,.18,dark]])b(x-.025,y,0,.05,h,12,p)
  for(let z=-5.4;z<=5.4;z+=2.68)b(x-.17,2.55,z,.22,5.1,.22,iron)
  for(let z=-5;z<=5;z+=2)shade(x-.1,z,.6,2.72)
 }
 floor(0,0,0,14,12,slab)
 for(let i=-6;i<=6;i+=2)b(i,.0001,0,.005,.001,12,0x41413f)
 for(let i=-5;i<=5;i+=2)b(0,.0001,i,14,.001,.005,0x41413f)
 for(const s of [-1,1]){
  b(0,2.6,s*6.06,14,5.2,.12,wall)
  if(s<0)b(-7.06,2.6,0,.12,5.2,12,wall)
  for(const [y,h,p] of [[.85,1.7,teal],[1.75,.045,0x54818a],[.09,.18,dark]]){
   b(0,y,s*5.976,14,h,.05,p);if(s<0)b(-6.975,y,0,.05,h,12,p)
  }
  for(let i=-6;i<=6;i+=3){
   b(i,2.55,s*5.87,.21,5.1,.23,iron);b(i,2.55,s*5.735,.31,5.1,.045,dark)
   b(i,.39,s*5.72,.34,.78,.08,yellow)
   for(let j=0;j<3;j++)b(i,.19+j*.21,s*5.673,.375,.104,.012,black,.47)
  }
  for(let j=0;j<4;j++)b(0,2.16+j*.69,s*5.99,14,.018,.024,0x929da2)
  for(let j=0;j<3;j++)cyl(0,3.54+j*.16,s*5.58,.052,14,j?iron:red,'x')
  for(let x=-6;x<=6;x+=1.5)b(x,3.7,s*5.58,.052,.5,.136,steel)
  for(let x=-6;x<=6;x+=3)shade(x,5.89*s,3.8,.51)
  if(s<0)for(let z=-5;z<=5;z+=2)shade(-6.9,z,.6,2.72)
 }
 b(0,5.16,0,14,.12,12,iron)
 for(let x=-7;x<7;x+=.32)b(x,5.07,0,.108,.075,12,0x73828b)
 for(let z=-5.4;z<=5.4;z+=2.68){
  for(const y of [4.23,4.98])b(0,y,z,14,.12,.19,dark)
  for(let j=-7;j<7;j++)b(j+.5,4.61,z,1.27,.086,.093,iron,j%2?.65:-.65)
  b(-6.83,2.55,z,.22,5.1,.22,iron)
 }
 for(const x of [-4,0,4])for(const z of [-3.98,-1.3,1.38,4.06]){
  for(const a of [-.87,.87])cyl(x+a,4.45,z,.012,1.16,black)
  b(x,3.91,z,2.28,.116,.34,steel);b(x,3.844,z,2.18,.024,.295,strips[x/4+1])
 }
 for(const x of [-5.7,2.2,2.47]){
  cyl(x,4.02,0,x<0?.29:.076,12,x<0?steel:red,'z')
  for(let z=-5;z<=5;z+=2)cyl(x,4.02,z,x<0?.302:.084,.061,iron,'z')
 }
 // Frosted panes and steel window mullions
 const glass=new T.MeshBasicMaterial({map:paint(256,512,g=>{
  const grad=g.createLinearGradient(0,0,0,512)
  grad.addColorStop(0,'#a9d2ec');grad.addColorStop(.58,'#fcffff');grad.addColorStop(1,'#b4d2da')
  g.fillStyle=grad;g.fillRect(0,0,256,512)
  for(let i=0;i<256;i+=4){g.fillStyle='#ffffff33';g.fillRect(i,0,1.5,512)}
  for(let i=0;i<10000;i++){g.fillStyle='#5f737c20';g.fillRect(rand()*256,rand()*512,.5+rand()*2,rand()*6)}
 })})
 for(const z of [-4.06,-1.38,1.3,3.98]){
  b(-6.925,2.9,z,.09,2.56,2.47,glass)
  for(let j=-2;j<=2;j++)b(-6.85,2.9,z+j*.6,.08,2.55,.051,dark)
  for(let j=-2;j<=2;j++)b(-6.84,2.9+j*.63,z,.1,.049,2.49,dark)
  b(-6.8,1.6,z,.36,.065,2.55,steel)
 }
 for(const x of [-4.5,4.5]){
  b(x,2.68,-5.93,2.72,1.46,.08,glass)
  for(let j=-2;j<=2;j++)b(x+j*.67,2.68,-5.87,.055,1.51,.06,iron)
  for(let j=-1;j<=1;j++)b(x,2.68+j*.71,-5.87,2.72,.065,.09,iron)
 }
 // Window heads stop direct light above the clerestory.
 b(-6.97,4.68,0,.045,1.0,12,0xbbc3c8)
 for(const z of [-5.45,-2.72,-.04,2.64,5.32])b(-6.923,2.87,z,.12,2.54,.19,0xb0b7b3)
 // Conduit tray with a rolled edge, threaded hangers and service cables.
 for(const y of [3.06,3.16])b(.47,y+.244,-5.29,13,.021,.041,steel)
 b(.47,3.299,-5.46,13,.025,.36,iron)
 for(let i=-31;i<=34;i++)b(i*.2,3.35,-5.29,.021,.104,.034,steel)
 for(const x of [-5.8,-2.87,.12,3.1,5.97]){
  cyl(x,3.729,-5.24,.012,.916,iron)
  b(x,3.265,-5.42,.065,.042,.48,iron);cyl(x,3.244,-5.24,.021,.035,steel)
 }
 for(let i=0;i<4;i++){
  const x=.86+i*.064,y=3.334+i*.015
  tube([[4,y,-5.39],[x+.27,y,-5.39],[x,y-.045,-5.39],[x-.05,3.09,-5.42],[x-.065,2.66,-5.75],[x-.07,1.6,-5.79]],.023,i===2?blue:black)
 }
 b(.902,1.499,-5.787,.452,.317,.159,iron)
 b(.902,1.498,-5.696,.426,.293,.037,0x839199)
 for(const x of [.738,1.066])for(const y of [1.39,1.605])bolt(x,y,-5.675,.01)
 for(let i=0;i<4;i++)cyl(.79+i*.064,1.675,-5.79,.03,.055,steel)
 for(const y of [2.29,2.534])b(.902,y,-5.738,.405,.038,.02,steel)
 // Painted bay markings
 const stripe=new T.MeshStandardMaterial({map:paint(512,64,g=>{
  g.fillStyle='#edb324';g.fillRect(0,0,512,64);g.fillStyle='#20262a'
  for(let i=-128;i<=512;i+=128){g.beginPath();g.moveTo(i,0);g.lineTo(i+64,0);g.lineTo(i+128,64);g.lineTo(i+64,64);g.fill()}
 })})
 for(const x of [-1.34,1.34]){
  if(!extended||x<0)b(x,.002,-2.61,.063,.003,2.75,yellow)
  b(x,.002,3.12,.069,.003,5.76,yellow)
  b(x*3.4,.002,.22,6.44,.003,.069,yellow)
 }
 for(const z of [-3.98,-1.24])b(0,.002,z,2.74,.003,.065,yellow)
 for(const x of [-.99,.99])floor(x,.005,-1.24,.75,.095,stripe)
 b(-1.59,2.62,-5.905,1.78,1.43,.085,0x194350)
 face(-1.59,2.79,-5.856,1.31,1.09,sign('01','transparent','#f3f5ef',1.25))
 face(-1.59,2.182,-5.855,1.24,.24,sign('МОНТАЖ','transparent','#fcfcf7',5.2))
 b(-2.46,2.62,-5.85,.084,1.43,.025,orange)
 // Conduits and service boxes
 for(const x of [.58,.67,.76,2.26,2.33])cyl(x,1.73,-5.82,.024,3.46,steel)
 for(const y of [.5,1.44,2.7,3.26])b(.67,y,-5.82,.33,.045,.089,iron)
 b(2.3,1.51,-5.75,.68,1.01,.31,steel)
 b(2.3,1.51,-5.58,.62,.94,.045,white)
 for(let j=0;j<3;j++)cyl(2.15+j*.145,1.76,-5.54,.034,.06,[red,yellow,0x268e58][j],'z')
 face(2.29,1.406,-5.549,.16,.145,new T.MeshBasicMaterial({map:paint(256,256,g=>{
  g.fillStyle='#ffc73d';g.fillRect(0,0,256,256);g.fillStyle='#111821';g.font='900 183px Arial';g.fillText('!',101,196)
 })}))
 const poster=new T.MeshStandardMaterial({map:paint(512,678,g=>{
  g.fillStyle='#e7e4d6';g.fillRect(0,0,512,678)
  g.fillStyle='#1d4357';g.fillRect(0,0,512,88)
  g.fillStyle='#f8faf9';g.font='bold 36px Arial';g.fillText(panelName+'    /    СХЕМА',32,56)
  g.strokeStyle='#173544';g.lineWidth=4;g.font='bold 21px Arial';g.fillStyle='#1f3643'
  for(let i=0;i<3;i++){
   const x=78+i*143
   g.fillText('L'+(i+1),x-12,147)
   g.strokeRect(x-23,190,46,70);g.strokeRect(x-23,368,46,67)
   g.fillText('QF'+(i+2),x+30,402)
   g.fillText('XT'+(i+1),x-21,564)
   g.fillRect(x-2,159,4,31);g.fillRect(x-2,260,4,108);g.fillRect(x-2,435,4,74)
   g.strokeRect(x-14,509,28,25)
  }
  g.fillStyle='#df8021';g.fillRect(30,592,450,9);g.fillStyle='#273542';g.fillText('МОНТАЖНЫЙ УЧАСТОК      /      01',31,642)
 })})
 b(1.49,2.164,-5.921,.576,.768,.054,iron)
 face(1.49,2.165,-5.89,.53,.711,poster)
 // Main switchboard
 const warning=new T.MeshStandardMaterial({transparent:true,map:paint(512,448,g=>{
  g.fillStyle='#ffc511';g.lineJoin='round';g.lineWidth=28;g.strokeStyle='#14171a'
  g.beginPath();g.moveTo(256,20);g.lineTo(492,427);g.lineTo(20,427);g.closePath();g.fill();g.stroke()
  g.fillStyle='#11151a';g.fill(new Path2D('M250 115L305 115L248 231L330 202L238 363L270 347L227 393L221 331L233 353L264 254L189 283Z'))
 })})
 flush()
 const plant=root,cabinet=new T.Group()
 scene.add(cabinet);root=cabinet
 cabinet.scale.set(.7/1.1,.91,.43/.66)
 cabinet.position.z=front*(1-cabinet.scale.z)
 shade(0,-2.68,1.28,.86)
 b(0,.087,-2.68,1.08,.174,.655,dark);b(0,.096,-2.344,.855,.093,.019,iron)
 for(const x of [-.48,.48])cyl(x,.09,-2.342,.021,.022,steel,'z')
 b(0,1.145,-2.984,1.1,1.95,.052,steel)
 b(0,1.145,-2.934,1,1.84,.045,0xbdc7cb)
 for(const s of [-1,1]){
  b(.525*s,1.145,-2.67,.05,1.95,.64,white)
  b(0,1.145+s*.95,-2.67,1.1,.052,.64,white)
  b(.489*s,1.15,-2.41,.03,1.85,.074,steel)
  for(let j=0;j<36;j++)b(.489*s,.27+j*.05,-2.371,.012,.021,.005,dark)
  for(const y of [.29,2])cyl(.434*s,y,-2.9,.023,.04,iron,'z')
 }
 for(const y of [.34,1.15,1.956])cyl(-.55,y,front,.021,.147,iron)
 b(0,2.137,-2.685,1.136,.04,.7,0xc8d1d4)
 // Folded uprights, a perforated mounting frame and wire inlets
 for(const s of [-1,1]){
  b(.387*s,1.166,-2.884,.056,1.701,.044,0xb6bfc5)
  b(.414*s,1.166,-2.854,.008,1.716,.032,0x727f8b)
  for(let i=0;i<52;i++)b(.387*s,.347+i*.032,-2.86,.015,.023,.006,iron)
  for(const y of [.41,.94,1.881]){
   cyl(.385*s,y,-2.852,.019,.021,steel,'z')
   b(.385*s,y,-2.84,.025,.005,.003,iron,.7)
  }
  b(.338*s,1.546,-2.87,.047,.678,.087,0x8595a0)
  for(let j=0;j<38;j++)b(.336*s,1.225+j*.017,-2.82,.037,.007,.013,dark)
  b(.342*s,1.542,-2.797,.054,.683,.026,0xcbd2d4)
 }
 for(const y of [1.308,1.784]){
  b(0,y,-2.864,.752,.052,.055,0x86949f)
  for(let i=-10;i<=10;i++)b(.032*i,y,-2.833,.016,.01,.01,iron)
 }
 for(let j=0;j<7;j++){
  const x=(j-3)*.092
  cyl(x,.78,-2.856,.016,1.047,j%2?0x263748:0x455765)
  for(const y of [.334,1.26]){
   cyl(x,y,-2.856,.029,.065,iron);cyl(x,y,-2.856,.032,.026,steel)
  }
 }
 for(const y of [.43,.82,1.152]){
  b(0,y,-2.807,.747,.045,.04,0xb8c0c5)
  for(const x of [-.356,.356])cyl(x,y,-2.782,.012,.01,iron,'z')
 }
 face(0,1.897,-2.84,.335,.053,sign(panelName+'  /  3 ~','#273948','#f8f8ee',6))
 // Signal tower above the enclosure. Its state follows the shared circuit.
 const stackX=.384,stackZ=-2.81
 cyl(stackX,2.17,stackZ,.082,.029,dark)
 cyl(stackX,2.198,stackZ,.052,.037,iron)
 cyl(stackX,2.255,stackZ,.02,.091,steel)
 cyl(stackX,2.311,stackZ,.059,.033,black)
 const lensMats:T.MeshStandardMaterial[]=[]
 const halos:T.Sprite[]=[]
 const haloTexture=paint(128,128,g=>{
  const grad=g.createRadialGradient(64,64,2,64,64,64)
  grad.addColorStop(0,'#ffffffe0');grad.addColorStop(.3,'#ffffff58')
  grad.addColorStop(.62,'#ffffff15');grad.addColorStop(1,'#ffffff00')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
 })
 for(const [i,hue] of [0x33ff82,0xff9c16,0xff2520].entries()){
  const y=2.369+.092*i
  const lens=new T.MeshStandardMaterial({color:hue,metalness:.16,roughness:.21,emissive:hue,emissiveIntensity:0})
  lens.color.multiplyScalar(.23)
  lensMats.push(lens)
  cyl(stackX,y,stackZ,.056,.09,lens)
  for(const j of [-2,-1,0,1,2])cyl(stackX,y+j*.014,stackZ,.057,.0035,lens)
  cyl(stackX,y+.046,stackZ,.058,.009,black)
  const sprite=new T.Sprite(new T.SpriteMaterial({map:haloTexture,color:hue,blending:T.AdditiveBlending,transparent:true,opacity:.81,depthWrite:false}))
  sprite.position.set(stackX,y,stackZ+.078);sprite.scale.set(.54,.36,1);sprite.visible=false
  cabinet.add(sprite);halos.push(sprite)
 }
 cyl(stackX,2.612,stackZ,.059,.021,black)
 const signal=new T.PointLight(0xffffff,0,.9,1.45)
 signal.position.set(.244,2.17,-2.54);scene.add(signal)
 function tower(index:number){
  lensMats.forEach((m,k)=>{m.emissiveIntensity=index===k?3.3:0;halos[k].visible=index===k})
  signal.intensity=index===-1?0:.39
  if(index!==-1)signal.color.copy(lensMats[index].emissive)
 }
 const stat=plant;flush()
 const door=new T.Group();scene.add(door);root=door;door.position.set(hinge,0,front);door.scale.copy(cabinet.scale)
 b(.55,1.147,0,1.075,1.915,.045,steel)
 b(.55,1.147,.019,1.062,1.898,.023,0xdbe1e1)
 b(.55,1.147,-.026,1.019,1.849,.014,dark)
 b(.55,1.147,-.034,.982,1.808,.012,0xc9d1d1)
 for(const x of [.143,.956])b(x,1.148,-.07,.041,1.65,.057,steel)
 b(.55,.626,-.068,.593,.364,.046,iron)
 face(.55,1.368,-.043,.514,.61,poster,Math.PI)
 for(const y of [.431,1.794]){
  b(.995,y,-.064,.046,.11,.047,iron)
  bolt(.99,y,.034,.012)
 }
 cyl(.993,1.139,-.096,.007,1.53,steel)
 for(const x of [.066,1.034])for(const y of [.239,2.048])bolt(x,y,.031,.009)
 const plate=new T.MeshStandardMaterial({map:paint(640,330,g=>{
  g.fillStyle='#b5bfc0';g.fillRect(0,0,640,330)
  g.lineWidth=5;g.strokeStyle='#273239';g.strokeRect(10,10,620,310)
  g.fillStyle='#22282b';g.font='bold 48px Arial';g.fillText('ЭМ    |    '+panelName+'    3~',35,66)
  for(const [i,t] of ['МОДЕЛЬ     ЭМ.001-01','СЕРИЯ         01 / 0603','СТЕНД        230 / 400 В'].entries()){
   g.font='bold 34px Arial';g.fillText(t,37,144+i*65);g.fillRect(20,93+i*65,600,3)
  }
 })})
 face(.201,1.935,.032,.252,.098,plate)
 for(const x of [.089,.317])for(const y of [1.977,1.897])bolt(x,y,.033,.006)
 b(.991,1.147,.03,.087,.343,.018,0xb8c1be)
 for(const y of [1.016,1.275])bolt(.992,y,.069,.009)
 for(const y of [.367,1.17,1.99]){b(.032,y,.034,.054,.093,.016,iron);bolt(.038,y,.044,.009)}
 face(.55,1.403,.033,.222,.195,warning)
 b(.55,1.833,.036,.425,.135,.014,dark)
 face(.55,1.833,.044,.405,.12,sign(panelName,'#182731','#f6f7f5',3.4))
 for(const x of [.353,.747])for(const y of [1.785,1.881])cyl(x,y,.046,.006,.009,steel,'z')
 b(.991,1.144,.047,.061,.302,.038,black)
 b(.99,1.17,.078,.035,.194,.036,iron)
 cyl(.991,1.054,.069,.017,.017,steel,'z');b(.991,1.054,.079,.004,.02,.004,black)
 for(const x of [.31,.79]){
  b(x,.45,.038,.391,.22,.022,0xd0d8da)
  for(let i=0;i<9;i++){
   b(x,.368+i*.02,.051,.35,.011,.005,iron)
   b(x,.374+i*.02,.056,.355,.009,.015,0xabb9be)
  }
 }
 flush()
 // ШП-404 sits under the window behind the tool bench. Local origin at the display.
 const box=new T.Group(),lid=new T.Group(),screen=new T.MeshBasicMaterial({color:black})
 box.position.set(corner.x,corner.y,corner.z)
 scene.add(box);box.add(lid);root=box
 b(0,0,-.091,.688,.774,.14,steel)
 b(0,0,-.023,.66,.746,.028,iron)
 b(0,.031,-.011,.598,.596,.019,black)
 face(0,.031,0,.544,.544,screen)
 for(const s of [-1,1]){
  for(const y of [-.332,.332])bolt(s*.31,y,-.009,.011)
  cyl(s*.19,-.926,-.102,.012,1.122,steel)
  cyl(s*.19,-.396,-.102,.024,.051,dark)
  b(s*.19,-.876,-.102,.058,.027,.037,iron)
 }
 for(let j=0;j<13;j++)b(-.227+j*.018,-.314,-.008,.009,.044,.006,black)
 face(.123,-.313,-.008,.156,.038,sign('ШП-404','#162632'))
 cyl(.24,-.313,-.003,.02,.012,black,'z')
 cyl(.24,-.313,.004,.013,.007,new T.MeshBasicMaterial({color:0x56ffb1}),'z')
 flush();root=lid
 lid.position.set(.34,0,.019)
 b(-.34,0,0,.678,.766,.038,0xea921b)
 b(-.34,0,-.02,.638,.725,.012,dark)
 b(-.34,0,-.026,.609,.697,.008,0xc9d3d3)
 face(-.266,0,-.031,.332,.292,new T.MeshStandardMaterial({map:paint(512,450,g=>{
  g.fillStyle='#17313c';g.fillRect(0,0,512,450)
  g.fillStyle='#ffb735';g.fillRect(0,0,512,14)
  g.fillStyle='#f5f0dc';g.textAlign='center';g.font='bold 60px Arial'
  g.fillText('ПЕРЕРЫВ',256,93)
  g.fillRect(183,198,140,69);g.fillRect(162,277,187,9)
  g.strokeStyle=g.fillStyle;g.lineWidth=11
  g.beginPath();g.arc(323,225,22,-Math.PI/2,Math.PI/2);g.stroke()
  for(const x of [222,253,284]){
   g.beginPath();g.moveTo(x,178);g.bezierCurveTo(x+24,157,x-24,152,x,125);g.stroke()
  }
  g.fillStyle='#ffb735';g.font='bold 100px monospace';g.fillText('00:06',256,401)
 })}),Math.PI)
 for(const y of [-.239,.239]){
  cyl(0,y,0,.019,.112,iron)
  cyl(0,y,0,.021,.05,steel)
  b(-.062,y,.021,.11,.057,.012,iron);bolt(-.092,y,.027,.009)
 }
 face(-.34,.24,.02,.296,.081,sign('ШП-404','#182834','#ffffff',3.8))
 for(const x of [-.504,-.176])bolt(x,.24,.02,.01)
 face(-.34,.048,.021,.211,.185,warning)
 face(-.34,-.11,.021,.307,.046,sign('НЕ ОТКРЫВАТЬ','#182834','#fff4ca',7))
 for(let i=0;i<4;i++)b(-.34,-.195-i*.024,.02,.221,.01,.005,dark)
 face(-.34,-.34,.021,.659,.049,stripe)
 b(-.603,0,.033,.058,.205,.031,black)
 b(-.603,.015,.061,.036,.126,.032,iron)
 cyl(-.603,-.074,.05,.015,.009,steel,'z')
 b(-.603,-.074,.055,.004,.017,.002,black)
 flush();root=stat
 const sticker=new T.MeshStandardMaterial({map:paint(384,164,g=>{
  g.fillStyle='#f3f0dd';g.fillRect(0,0,384,164)
  g.fillStyle='#21282e';g.font='900 26px Arial';g.fillText('ЭМ    /    0063-42      ↑↑',15,37)
  for(let x=16;x<365;x+=4+rand()*11)g.fillRect(x,50,1+rand()*4,65)
  g.font='21px monospace';g.fillText('7 490 291 303 067    '+panelName,18,145)
 })})
 function carton(x:number,y:number,z:number,w:number,h:number,d:number){
  b(x,y+h/2,z,w,h,d,0xb8895b)
  b(x,y+h/2,z,.088,h+.005,d+.004,0xcba977)
  face(x-w*.23,y+h*.54,z+d/2+.004,w*.31,h*.222,sticker)
  b(x,y+h+.003,z,.003,.002,d,0x866038)
  for(const s of [-1,1])b(x+s*w*.39,y+h*.74,z+d/2+.003,w*.08,h*.023,.002,0x915e37)
 }
 function spool(x:number,y:number,z:number,r:number,p:number){
  for(const s of [-1,1]){
   cyl(x,y,z+s*r*.69,r,.032,wood,'z')
   cyl(x,y,z+s*(r*.69+.019),r*.235,.016,dark,'z')
   cyl(x,y,z+s*(r*.69+.028),r*.175,.007,black,'z')
   for(let j=-2;j<=2;j++){
    const u=j*.354
    b(x,y+u*r,z+s*(r*.69+.0168),2*r*Math.sqrt(.992-u*u),.002,.001,0x825232)
   }
   for(let j=0;j<6;j++)cyl(x+Math.cos(j*1.047)*r*.58,y+Math.sin(j*1.047)*r*.58,z+s*(r*.69+.021),r*.037,.017,iron,'z')
  }
  cyl(x,y,z,r*.809,1.376*r,p,'z')
  for(let i=-9;i<=9;i++)put(new T.TorusGeometry(r*.827,r*.036,6,36),x,y,z+i*r*.0702,1,1,1,p)
  for(let i=0;i<2;i++)put(new T.TorusGeometry(r*(.25+i*.55),r*.012,5,44),x,y,z+r*.69+.017,1,1,1,0x805028)
 }
 function rack(x:number,z:number,w:number,d:number){
  for(const i of [-1,0,1])for(const j of [-1,1]){
   const u=x+i*(w/2-.055),v=z+j*(d/2-.05)
   b(u,1.336,v,.088,2.672,.092,0x18446c)
   b(u,.06,v,.145,.12,.145,iron)
   for(let k=0;k<31;k++)b(u,.18+k*.08,v+.047,.024,.044,.006,black)
  }
  for(let i=0;i<5;i++){
   const y=.16+i*.589
   for(const k of [-1,1])face(x+k*.78,y,z+d/2-.012,.22,.044,sign('А'+(i+1)+(k<0?'  •  01':'  •  02'),'#f2efe2','#17212a',5))
   b(x,y,z,w-.08,.067,d-.045,orange)
   b(x,y+.045,z,w-.15,.032,d-.112,steel)
   if(i===2||i===3){
    for(let j=0;j<10;j++){
     const u=x+(j-4.5)*(w-.25)/10+(j<5?-.035:.035),v=z+.08+rand()*.126
     const color=[blue,blue,0x227e94,red,red,0x206792,blue,yellow,yellow,blue][(j+3*i)%10]
     b(u,y+.176,v,.265,.224,.463,color)
     b(u,y+.288,v,.231,.009,.414,dark)
     b(u,y+.273,v+.235,.282,.045,.02,color)
     b(u,y+.172,v+.233,.157,.068,.009,white)
     face(u,y+.172,v+.239,.139,.056,sticker)
     for(const s of [-1,1])b(u+s*.117,y+.186,v+.234,.012,.186,.019,color)
    }
   }else if(i===1){
    for(let j=0;j<5;j++)spool(x+(j-2)*.617,y+.291,z+.093,.23,[blue,red,black,orange,black][j])
   }else for(let j=0;j<6;j++){
    if(i===4&&(j===2||j===4))continue
    carton(x+(j-2.5)*(w-.22)/6,y+.063,z+.05,.45,.28+((i+j)%3)*.07,.6)
   }
  }
 }
 // Fasteners and cross-bracing on the storage rack.
 flush();root=shelving
 for(const x of [1.935,3.57,5.205]){
  for(let i=0;i<5;i++){
   b(x,.16+i*.589,-3.301,.117,.136,.018,orange)
   for(const y of [.126,.194])bolt(x,y+i*.589,-3.289,.012)
  }
  for(const s of [-1,1]){
   const angle=s*.559
   for(let i=0;i<2;i++)put(cube,x,.75+i*1.18,-3.82,.047,1.425,.032,iron,angle)
  }
 }
 rack(layout[2][0],-3.82,3.38,1.03)
 flush();root=stat
 const holes=paint(64,64,g=>{g.fillStyle='#364850';g.fillRect(0,0,64,64);g.fillStyle='#101820';g.fillRect(20,15,24,34)})
 holes.wrapS=holes.wrapT=T.RepeatWrapping;holes.repeat.set(78,26)
 const peg=new T.MeshStandardMaterial({map:holes})
 const benchX=-3.38
 function drawers(x:number,z:number,w:number,h:number,d:number,n:number,p:number){
  b(x,h/2+.085,z,w,h,d,dark)
  for(let j=0;j<n;j++){
   const y=.085+(j+.5)*h/n
   b(x,y,z+d/2,w-.042,h/n-.015,.035,p)
   b(x,y+h/n*.28,z+d/2+.032,w*.83,.028,.034,steel)
   b(x,y+h/n*.28-.02,z+d/2+.022,w*.83,.019,.016,black)
   face(x-w*.266,y-.01,z+d/2+.019,.114,.033,sticker)
   b(x,y+h/n*.28+.012,z+d/2+.051,w*.825,.005,.008,0xd9dbdc)
  }
 }
 b(benchX,.893,-3.22,3.55,.088,.91,wood)
 b(benchX,.836,-3.22,3.54,.046,.88,iron)
 for(const x of [-4.7,-2.06]){
  drawers(x,-3.23,.846,.735,.78,5,blue)
  for(const s of [-1,1])b(x+s*.36,.064,-3.23,.057,.128,.709,black)
 }
 b(benchX,1.541,-3.602,3.54,1.18,.065,iron)
 face(benchX,1.54,-3.565,3.47,1.115,peg)
 for(const x of [-5.097,-1.663])b(x,1.594,-3.604,.065,1.39,.109,dark)
 b(benchX,2.244,-3.459,3.55,.087,.408,iron)
 b(benchX,2.189,-3.37,3.32,.031,.13,glow)
 for(let j=0;j<8;j++){
  const x=-4.884+j*.118,len=.25+.029*j
  b(x,1.938-len/2,-3.509,.031,len,.029,steel)
  for(const y of [1.938,1.938-len]){
   cyl(x,y,-3.51,.045,.028,steel,'z');cyl(x,y,-3.49,.025,.02,black,'z')
  }
 }
 for(let j=0;j<7;j++){
  const x=-3.736+j*.109
  cyl(x,1.65,-3.476,.011,.425,steel)
  cyl(x,1.904,-3.476,.033,.194,j%3?orange:yellow)
  cyl(x,1.853,-3.476,.036,.047,black)
 }
 b(-3.409,1.8,-3.474,.81,.032,.136,iron)
 // The rack uses the same articulated tools as the work surface. Bake their rest pose for batching.
 function equipment(k:'cut'|'strip'|'press'|'power',x:number,y:number,z:number,scale:number,rz:number,ry:number){
  const {root,pose}=toolModel(k);pose(.38)
  root.rotation.set(0,ry,rz,'YXZ');root.scale.setScalar(scale);root.position.set(x,y,z)
  root.updateMatrixWorld(true)
  root.traverse(obj=>{
   if(!(obj instanceof T.Mesh))return
   const geo=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
   put(geo,0,0,0,1,1,1,obj.material.color.getHex())
   geo.dispose();obj.geometry.dispose()
  })
 }
 for(const [j,k] of (['cut','press','strip','cut'] as const).entries()){
  const x=-2.934+j*.176
  const y=1.909+.019*(j%2)
  equipment(k,x,y,-3.509,k==='press'?.00201:.00186,-Math.PI/2,0)
  for(const s of [-1,1]){
   cyl(x+s*.033,y-.073,-3.52,.008,.102,steel,'z')
   cyl(x+s*.033,y-.073,-3.467,.013,.008,black,'z')
  }
 }
 equipment('power',-5.058,1.137,-3.068,.00148,0,.37)
 for(let j=0;j<10;j++){
  b(-4.825+.32*j,1.194,-3.424,.294,.145,.25,j%3?blue:orange)
  b(-4.825+.32*j,1.266,-3.424,.261,.008,.218,dark)
  b(-4.825+.32*j,1.195,-3.297,.14,.044,.007,white)
 }
 face(-3.16,.85,-2.757,1.057,.106,sign('КОМПЛЕКТ  /  '+panelName,'#152936','#f9fcff',9.8))
 function toolbox(x:number,y:number,z:number){
  b(x,y+.113,z,.53,.224,.274,orange)
  b(x,y+.183,z,.545,.033,.287,dark)
  for(const s of [-1,1]){
   b(x+s*.174,y+.168,z+.148,.053,.094,.025,steel)
   b(x+s*.093,y+.247,z,.019,.081,.033,black)
  }
  b(x,y+.281,z,.201,.026,.037,black)
 }
 toolbox(-4.348,.942,-3.025)
 // Rolling tool chest
 flush();root=chest
 equipment('power',2.049,1.121,-.957,.00138,0,.62)
 for(const x of [1.897,2.658])for(const z of [-1.04,-.66]){
  cyl(x,.086,z,.083,.061,black,'z');cyl(x,.086,z,.038,.071,steel,'z')
 }
 drawers(2.28,-.85,.96,.762,.544,6,orange)
 b(2.28,.884,-.85,1.019,.087,.58,black)
 b(2.28,.93,-.85,.944,.009,.505,iron)
 for(let j=0;j<3;j++){
  cyl(2.53,.952,-1+j*.109,.014,.27,steel,'x');cyl(2.65,.96,-1+j*.109,.03,.149,j?red:yellow,'x')
 }
 b(1.727,.802,-.85,.036,.036,.465,steel)
 for(const z of [-1.052,-.648])b(1.79,.802,z,.142,.036,.036,steel)
 // Inspection lamp, coiled leads, a test instrument, and a retractable reel.
 for(const x of [1.889,2.669])for(const y of [.145,.764])bolt(x,y,-.536,.011)
 for(const x of [1.802,2.759]){
  b(x,.47,-.579,.019,.727,.019,steel)
  b(x,.157,-.85,.042,.08,.545,black)
  b(x,.803,-.85,.042,.084,.545,black)
 }
 for(let i=0;i<6;i++){
  b(1.795,.417+i*.029,-.855,.016,.01,.298,black)
  b(1.792,.424+i*.029,-.855,.021,.005,.299,iron)
 }
 b(2.037,.971,-.85,.149,.064,.243,yellow)
 b(2.037,1.005,-.85,.13,.014,.218,dark)
 b(2.037,1.015,-.921,.11,.013,.056,0x9eb3a0)
 cyl(2.037,1.024,-.829,.039,.019,black)
 for(let i=0;i<2;i++){
  const x=2.018+i*.042,p=i?red:black
  cyl(x,1.022,-.768,.013,.022,p)
  tube([[x,1.022,-.768],[x,1.044,-.706],[x+.062,1.01,-.561],[x+.097,.934,-.521],[x+.117,.623,-.508],[x+.258,.522-i*.044,-.493],[x+.355,.713,-.497],[x+.362,.927,-.531],[x+.32,.961,-.655],[x+.303,.951,-.86]],.0055,p)
  cyl(x+.303,.954,-.859,.013,.152,p,'z');cyl(x+.303,.954,-.966,.004,.072,steel,'z')
 }
 flush();root=stat
 for(let i=0;i<2;i++){
  const x=-1.88-.304*i
  b(x,1.968,-3.5,.106,.052,.132,iron)
  for(let k=0;k<5;k++)put(new T.TorusGeometry(.117+.004*k,.009,7,48),x,1.865,-3.497+k*.017,1,1.29,1,i?black:blue)
  tube([[x-.12,1.84,-3.411],[x-.091,1.595,-3.398],[x+.064,1.462,-3.41],[x+.09,1.52,-3.437]],.009,i?black:blue)
 }
 for(let i=0;i<8;i++){
  const x=-4.884+i*.118
  cyl(x,1.94,-3.509,.012,.142,iron,'z')
  b(x,1.927-(.25+.029*i)/2,-3.493,.009,.123,.002,0xc7c7bd)
 }
 for(let i=0;i<7;i++){
  const x=-3.736+i*.109
  cyl(x,2.001,-3.476,.03,.016,black)
  for(let k=0;k<4;k++)cyl(x,1.903+.021*k,-3.476,.034,.004,dark)
 }
 for(let i=0;i<10;i++)face(-4.825+.32*i,1.196,-3.291,.11,.036,sticker)
 // Bench-mounted cast vise
 b(-2.012,.969,-3.008,.281,.057,.26,blue)
 cyl(-2.012,1.013,-3.008,.1,.04,iron)
 b(-2.012,1.09,-3.009,.248,.099,.132,blue)
 for(const s of [-1,1]){
  b(-2.012+s*.098,1.151,-3.009,.065,.124,.149,blue)
  b(-2.012+s*.091,1.222,-3.009,.053,.033,.151,steel)
  for(const z of [-3.101,-2.914])cyl(-2.012+s*.107,1.004,z,.013,.02,steel)
 }
 cyl(-1.86,1.087,-3.009,.032,.14,iron,'x')
 cyl(-1.797,1.068,-3.009,.009,.196,steel)
 for(const y of [.967,1.169])cyl(-1.797,y,-3.009,.016,.02,iron)
 // Cable stock, lockers, assembly island and loading bay
 for(let j=0;j<3;j++){
  const x=-4.35+j*.76
  b(x,1.083,5.48,.746,2.122,.824,iron)
  b(x,1.107,5.052,.699,2.018,.052,0x6593a3)
  for(let k=0;k<5;k++)b(x,1.793+k*.037,5.021,.39,.016,.018,dark)
  b(x+.246,1.034,5.008,.044,.242,.062,black)
  face(x,1.559,5.022,.244,.092,sign('0'+(j+1),'#e3eaed','#233035',2.6),Math.PI)
 }
 b(0,1.863,5.914,4.351,3.722,.096,dark)
 for(let j=0;j<24;j++)b(0,.082+j*.15,5.832,4.125,.141,.064,0x85949b)
 for(const x of [-2.064,2.064])for(let j=0;j<6;j++)b(x,.139+j*.25,5.745,.165,.128,.078,yellow,.4)
 face(0,3.986,5.73,1.2,.3,sign('ВЫХОД','#087852'),Math.PI)
 for(let j=0;j<3;j++){
  spool(-6.31,.568,.788+j*1.016,.45,[black,blue,red][j])
  b(-6.35,.061,.788+j*1.016,.994,.12,.98,wood)
  for(const s of [-1,1])b(-6.31+s*.217,.167,.788+j*1.016,.082,.094,.72,wood)
 }
 flush();root=props
 endWall(width)
 if(extended)b(1.34,.002,-2.61,.063,.003,2.75,yellow)
 b(5.98,.914,2,1.2,.076,3.15,wood)
 b(5.98,.253,2,1.135,.069,3.08,iron)
 for(const x of [5.47,6.49])for(const z of [.53,3.47])b(x,.451,z,.079,.902,.079,dark)
 for(let j=0;j<4;j++)carton(5.86,.288,1+j*.638,.724,.405,.57)
 toolbox(5.944,.952,1.099)
 for(let j=0;j<3;j++)b(5.91,.956+j*.006,2.3,.604,.005,.868,white,0,.136*j)
 for(let j=0;j<2;j++){
  const z=-2.345+j*.894
  b(6.357,1.06,z,.863,2.12,.881,steel)
  b(5.908,1.06,z,.038,2.064,.834,white)
  face(5.886,1.5,z,.24,.21,warning,-Math.PI/2)
  b(5.85,1.05,z+.32,.082,.221,.044,dark)
 }
 face(6.926,2.811,1.38,2.29,.485,sign('КОМПЛЕКТАЦИЯ','#244550','#ffffff',5.9),-Math.PI/2)
 for(const [x,z,w,d] of layout){shade(x,z,w,d);shade(x,z,w*1.19,d*1.36)}
 flush();root=stat
 for(let j=0;j<3;j++)for(let k=0;k<2;k++)carton(2.67+j*1.05,k*.61,5.36,.989,.604,.938)
 flush()
 if(extended){
  root=wing
  buildWing()
  for(const [x,z,w,d] of hallLayout){shade(x,z,w,d);shade(x,z,w*1.19,d*1.36)}
  flush()
 }
 function buildWing(){
  const east=width+extension,mid=width+extension/2
  endWall(east)
  floor(mid,0,0,extension,12,slab)
  for(let x=8;x<east;x+=2)b(x,.0001,0,.005,.001,12,0x41413f)
  for(let z=-5;z<=5;z+=2)b(mid,.0001,z,extension,.001,.005,0x41413f)
  b(mid,5.16,0,extension,.12,12,iron)
  for(let x=width;x<east;x+=.32)b(x,5.07,0,.108,.075,12,0x73828b)
  for(let z=-5.4;z<=5.4;z+=2.68){
   for(const y of [4.23,4.98])b(mid,y,z,extension,.12,.19,dark)
   for(let j=width;j<east;j++)b(j+.5,4.61,z,1.27,.086,.093,iron,j%2?.65:-.65)
  }
  for(const s of [-1,1]){
   b(mid,2.6,s*6.06,extension,5.2,.12,wall)
   for(const [y,h,p] of [[.85,1.7,teal],[1.75,.045,0x54818a],[.09,.18,dark]])b(mid,y,s*5.976,extension,h,.05,p)
   for(let j=0;j<3;j++)cyl(mid,3.54+j*.16,s*5.58,.052,extension,j?iron:red,'x')
   for(let x=9;x<east;x+=3){
    b(x,2.55,s*5.87,.21,5.1,.23,iron);b(x,2.55,s*5.735,.31,5.1,.045,dark)
    b(x,.39,s*5.72,.34,.78,.08,yellow)
    for(let j=0;j<3;j++)b(x,.19+j*.21,s*5.673,.375,.104,.012,black,.47)
    b(x,3.7,s*5.58,.052,.5,.136,steel)
    shade(x,5.89*s,3.8,.51)
    b(x-1.5,2.68,s*5.93,2.72,1.46,.08,glass)
    for(let j=-2;j<=2;j++)b(x-1.5+j*.67,2.68,s*5.87,.055,1.51,.06,iron)
    for(let j=-1;j<=1;j++)b(x-1.5,2.68+j*.71,s*5.87,2.72,.065,.09,iron)
   }
  }
  for(const x of [8,12,14.6,18,22,26,30,34.5])for(const z of [-3.98,-1.3,1.38,4.06]){
   for(const a of [-.87,.87])cyl(x+a,4.45,z,.012,1.16,black)
   b(x,3.91,z,2.28,.116,.34,steel);b(x,3.844,z,2.18,.024,.295,glow)
  }
  flush()
  buildRelayHall({b,cyl,face,floor,sign,paint,stripe,glow})
  flush()
  // Continue the centre aisle. Reserve the opposite side for future panels.
  b(11.78,.002,.22,8,.003,.069,yellow)
  b(8.67,.002,1.84,14.65,.003,.069,yellow)
  for(const [i,x] of [8.2,13.1].entries()){
   for(const s of [-1,1]){
    for(let j=0;j<7;j++)b(x-1.8+j*.6,.002,3.97+s*1.44,.39,.003,.05,0xddd5ab)
    for(let j=0;j<5;j++)b(x+2.05*s,.002,2.77+j*.6,.05,.003,.36,0xddd5ab)
   }
   floor(x,.005,3.46,2.32,.31,sign('Р'+(i+1)+'   /   РЕЗЕРВ','transparent','#e9deab',7),Math.PI)
  }
  // A full-depth table for the motor and its control panel.
  const m=posts.motor
  b(m.x,.914,m.z,2.62,.076,1.2,wood)
  b(m.x,.253,m.z,2.56,.069,1.135,iron)
  for(const x of [-1.22,1.22])for(const z of [-.51,.51])b(m.x+x,.451,m.z+z,.079,.902,.079,dark)
  for(let j=-1;j<=1;j++)carton(m.x+j*.739,.288,m.z,.67,.38,.75)
  for(const key of tables){
   const {desk:x,benchZ:z,name,number,x:cx}=posts[key]
   const left=key==='main'?-1.34:x-.84,right=key==='main'?2.01:cx+1.51
   const ink=key==='motor'?'#ffb45a':key==='sopt'?'#77ebda':'#f8d256'
   if(key!=='main'){
    for(const u of [left,right])b(u,.002,-2.74,.063,.003,3.52,yellow)
    for(const v of [-4.5,-.98])b((left+right)/2,.002,v,right-left+.06,.003,.065,yellow)
    for(const u of [left+.43,right-.43])floor(u,.005,-.98,.88,.098,stripe)
    // Suspended double-sided station signs
    for(const u of [-.82,.82])cyl(cx+u,3.93,-3.53,.011,2.27,iron)
    b(cx,2.94,-3.53,2.21,.42,.068,dark)
    for(const s of [-1,1])face(cx,2.94,-3.53+s*.036,2.165,.39,sign(number+'    /    '+name,'#15333e',ink,5.2),s>0?0:Math.PI)
   }else{
    b(1.68,.002,-3.98,.68,.003,.065,yellow)
    b(2.01,.002,-2.61,.063,.003,2.75,yellow)
    floor(1.68,.005,-1.24,.68,.096,stripe)
   }
   floor(cx,.007,key==='main'?-1.04:-.75,1.38,.242,sign(name,'#273237','#ffcc58',5))
   // Black rubber mat and parallel anti-slip ribs.
   const mz=key==='main'?-1.78:-1.72,mw=key==='main'?1.12:2.14
   b(cx,.008,mz,mw,.011,.98,black)
   for(let i=0;i<30;i++)b(cx,.014,mz-.44+i*.03,mw-.066,.004,.01,0x354046)
   // Tool bench with a perforated backboard, cable reels and a drawing clip.
   const accent=key==='sopt'?0x218e91:key==='motor'?orange:blue
   b(x,.897,z,benchWidth,.076,benchDepth,wood)
   for(const s of [-1,1]){
    for(const d of [-1,1])b(x+s*.655,.441,z+d*.302,.06,.882,.061,iron)
    b(x+s*.655,1.497,z-.343,.055,1.18,.065,iron)
   }
   drawers(x-.33,z,.59,.68,.59,4,accent)
   b(x+.32,.198,z,.64,.039,.636,iron)
   for(let i=0;i<3;i++)spool(x+.107+i*.216,.324,z+.063,.103,[red,blue,black][i])
   b(x,1.526,z-.353,1.337,1.07,.04,dark)
   face(x,1.519,z-.33,1.27,1.044,peg)
   b(x,2.075,z-.293,1.42,.106,.217,iron)
   face(x,2.076,z-.183,1.38,.095,sign('ВЕРСТАК     /     '+name,'#162932',ink,12))
   b(x,2.014,z-.283,1.24,.016,.125,glow)
   for(const [i,tool] of (['cut','strip','press'] as const).entries()){
    const u=x-.535+i*.155
    equipment(tool,u,1.767,z-.262,.00159,-Math.PI/2,0)
    for(const s of [-1,1])cyl(u+s*.029,1.701,z-.263,.008,.134,steel,'z')
   }
   for(let i=0;i<3;i++){
    const u=x-.068+i*.063
    cyl(u,1.745,z-.26,.009,.333,steel)
    cyl(u,1.86,z-.26,.026,.137,i===0?yellow:red)
    cyl(u,1.82,z-.26,.028,.021,dark)
   }
   b(x-.01,1.752,z-.284,.208,.023,.107,iron)
   const print=new T.MeshStandardMaterial({map:paint(384,454,g=>{
    g.fillStyle='#f1f0de';g.fillRect(0,0,384,454)
    g.fillStyle='#254655';g.font='bold 36px Arial';g.fillText(name,32,59)
    g.strokeStyle='#23465a';g.lineWidth=3;g.strokeRect(16,16,352,422)
    g.strokeRect(35,88,314,276)
    function node(x:number,y:number,t:string){
     g.fillStyle='#f1f0de';g.fillRect(x-35,y-19,70,38);g.strokeRect(x-35,y-19,70,38)
     g.fillStyle='#254655';g.font='bold 24px Consolas';g.textAlign='center';g.fillText(t,x,y+9,65)
    }
    if(key==='motor'){
     g.fillRect(190,94,4,264)
     for(const [i,t] of ['QF1','KM1','FR1','M1'].entries())node(192,128+i*64,t)
    }else if(key==='main'){
     g.fillRect(83,206,219,4);g.fillRect(190,92,4,116)
     node(192,145,'QF1')
     for(let i=0;i<3;i++){
      const u=84+i*108
      g.fillRect(u-2,206,4,148);node(u,245,'QF'+(i+2));node(u,318,'XT'+(i+1))
     }
    }else{
     for(const [i,t] of ['QF1','QF2','GB'].entries()){
      const u=84+i*108
      g.fillRect(u-2,97,4,139);node(u,129,t);node(u,195,i<2?'KM'+(i+1):'QS')
     }
     g.fillRect(82,232,110,4);g.fillRect(137,232,4,92);node(138,276,'ЗПУ')
     g.fillRect(298,233,4,91);g.fillRect(70,320,244,7)
    }
    g.textAlign='left';g.font='bold 25px Arial';g.fillText('B    /    СХЕМЫ',40,412)
   })})
   face(x+printClip.x,printClip.y,z+printClip.z,printClip.width,printClip.height,print)
   b(x+.354,1.94,z-.295,.14,.032,.026,steel)
   for(let i=0;i<4;i++){
    const u=x-.45+i*.3
    b(u,1.18,z-.22,.28,.147,.195,i===3?accent:blue)
    b(u,1.255,z-.22,.255,.006,.166,iron)
    face(u,1.185,z-.121,.219,.062,sign(['НШВИ','БИРКИ','ВИНТЫ','ЗАЖИМЫ'][i],'#e7ebdf','#193540',4))
   }
   b(x,1.091,z-.22,1.27,.034,.23,steel)
   b(x,.942,z+.086,1.31,.012,.51,0x263b47)
   face(x,.895,z+.382,1.14,.07,sign('КОМПЛЕКТ     /     '+name,'#23323b','#f3f2ed',13))
  }
 }
 function useHall(on:boolean){
  props.visible=!on;wing.visible=on
  shelving.position.x=on?rackShift:0
  chest.position.x=on?cartShift:0
 }
 useHall(extended)
 scene.background=new T.Color(0xb7d3dd)
 reflection(scene,.72)
 glass.color.setRGB(2.05,2.3,2.54)
 const sky=new T.HemisphereLight(0xdceaff,0xbca590,.54);scene.add(sky)
 scene.fog=new T.FogExp2(0x9eb7bf,.019)
 const sun=new T.DirectionalLight(0xffdaa0,4.75)
 sun.position.set(-10,4.08,4.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 const span=extended?16:9
 Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:36})
 sun.shadow.normalBias=.007;sun.shadow.bias=-.00013;sun.shadow.radius=3
 scene.add(sun)
 const over=new T.DirectionalLight(0xd5e9fc,1.28)
 over.position.set(2.8,10,3.2);over.castShadow=true;over.shadow.mapSize.set(1536,1536)
 const limit=extended?16:7.5
 Object.assign(over.shadow.camera,{left:-limit,right:limit,top:limit,bottom:-limit,near:.1,far:28})
 over.shadow.normalBias=.008;over.shadow.bias=-.00016
 scene.add(over)
 function light(x:number,y:number,z:number,color:number,intensity:number,range:number){
  const l=new T.PointLight(color,intensity,range,2);l.position.set(x,y,z);scene.add(l)
  return l
 }
 light(-3.41,2.062,-3.15,0xffe4b7,2.44,2.2)
 const rows=[
  light(-3.4,3.45,-1.25,0xffedd7,6,6),
  light(.23,3.59,-1.34,0xe3f6ff,11.5,6),
  light(4.05,3.56,2,0xfff1d3,13,7)
 ]
 const side=light(-5.71,2.79,1.79,0xcdeaff,15,6)
 if(extended)wing.add(light(9,3.48,-1.15,0xfff5df,15,8),light(13,3.45,2,0xdeeaff,10,6))
 function illuminate(mask:number){
  rows.forEach((lamp,i)=>{
   const on=mask&(1<<i)
   lamp.intensity=on?24:0
   if(on)strips[i].color.copy(glow.color)
   else strips[i].color.setHex(0x43505d)
  })
  side.intensity=mask&1?14:0
 }
 return {door,tower,illuminate,useHall,lid,screen,shift:(night:boolean)=>{
  sun.intensity=night?.075:4.75;sky.intensity=night?.12:.54;over.intensity=night?.66:1.28
  scene.environmentIntensity=night?.35:.72
  glass.color.setRGB(...(night?[.026,.085,.19]:[2.05,2.3,2.54]) as [number,number,number])
  scene.fog=new T.FogExp2(night?0x121f30:0x9eb7bf,night?.044:.019)
 }}
}
