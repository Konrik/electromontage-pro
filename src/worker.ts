import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {physical} from './kit'
const navy=0x18354a,blue=0x275376,trim=0xd3ddda,band=0xfa7622,rubber=0x192129,boot=0x29272a,skin=0xbc805a
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.77})
const satin=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.28})
// Build a compact skinned silhouette with separate hip, knee, shoulder and neck pivots.
function bone(parent:T.Group,x:number,y:number,z:number){
 const g=new T.Group()
 g.position.set(x,y,z);parent.add(g)
 const batch=new Map<T.Material,T.BufferGeometry[]>()
 function add(geo:T.BufferGeometry,x:number,y:number,z:number,tint:number,mat:T.Material){
  geo.translate(x,y,z)
  const col=new T.Color(tint),a=new Float32Array(geo.attributes.position.count*3)
  for(let i=0;i<a.length;i+=3)col.toArray(a,i)
  geo.setAttribute('color',new T.BufferAttribute(a,3))
  if(!batch.has(mat))batch.set(mat,[])
  batch.get(mat)!.push(geo.index?geo.toNonIndexed():geo)
 }
 const orb=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,m=cloth)=>add(new T.SphereGeometry(1,18,12).scale(w/2,h/2,d/2),x,y,z,c,m)
 const pad=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=.012,m=cloth)=>add(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,c,m)
 const tube=(x:number,y:number,z:number,a:number,b:number,h:number,d:number,c:number,m=cloth)=>add(new T.CylinderGeometry(a,b,h,22).scale(1,1,d),x,y,z,c,m)
 function join(){
  for(const [m,parts] of batch)g.add(new T.Mesh(mergeGeometries(parts),m))
  return g
 }
 return {orb,pad,tube,g,join}
}
export function worker(id:number){
 const model=new T.Group(),body=bone(model,0,0,0)
 const helmet=[0xffb71f,0xf2f5f0,0xff671a,0x4f94ce][id%4],vest=id%2?band:0xffb826
 body.tube(0,1.183,0,.239,.167,.533,.642,blue)
 body.orb(0,1.391,0,.506,.202,.306,navy)
 body.orb(0,.907,0,.388,.239,.298,navy)
 body.tube(0,.953,0,.19,.193,.064,.77,rubber)
 body.pad(0,.953,-.148,.081,.046,.016,0x7f888d,.005,satin)
 for(const side of [-1,1]){
  body.pad(side*.178,.922,.035,.072,.13,.128,boot,.017)
  body.pad(side*.19,.942,.035,.074,.043,.136,navy)
  body.pad(side*.188,.907,-.092,.02,.173,.019,band)
  body.pad(side*.119,1.335,0,.07,.238,.29,vest,.014)
  body.pad(side*.119,1.35,0,.036,.23,.295,trim,.006)
  body.pad(side*.105,1.232,-.125,.105,.115,.034,navy)
  body.pad(side*.105,1.271,-.138,.112,.041,.022,blue)
  body.orb(side*.107,1.268,-.15,.011,.011,.005,trim)
 }
 body.pad(0,1.196,-.139,.016,.507,.014,rubber)
 body.tube(0,1.084,0,.212,.198,.084,.751,vest)
 body.tube(0,1.084,0,.212,.205,.039,.761,trim)
 body.tube(0,1.457,0,.099,.146,.08,.93,navy)
 body.tube(0,1.504,0,.072,.077,.086,.91,skin)
 const head=bone(body.g,0,1.519,0)
 head.orb(0,.114,0,.208,.254,.222,skin)
 head.pad(0,.061,-.028,.157,.139,.165,skin,.059)
 head.orb(0,.13,.047,.207,.219,.158,0x3c302a)
 head.orb(0,.087,-.112,.034,.062,.036,skin)
 head.pad(0,.045,-.112,.047,.006,.004,0x834738)
 for(const s of [-1,1]){
  head.orb(.102*s,.093,0,.028,.058,.04,skin)
  head.pad(.096*s,.133,-.049,.013,.017,.147,rubber)
  head.pad(.045*s,.12,-.107,.087,.063,.04,0x273944,.02,satin)
  head.pad(.045*s,.137,-.128,.059,.005,.001,0x7999a6,.002,satin)
  head.orb(.106*s,.086,-.005,.016,.03,.015,0x905a46)
 }
 head.pad(0,.14,-.119,.177,.017,.021,rubber)
 head.pad(0,.127,-.12,.025,.018,.022,rubber)
 head.tube(0,.176,0,.112,.114,.033,1.1,navy)
 head.orb(0,.2,0,.245,.203,.267,helmet,satin)
 head.tube(0,.18,-.023,.132,.134,.012,1.259,helmet,satin)
 for(let k=-1;k<=1;k++)head.orb(k*.033,.273,-.006,.017,.062,.156,helmet,satin)
 head.pad(0,.225,-.132,.085,.039,.013,0x283b4b,.005,satin)
 head.pad(0,.225,-.141,.052,.009,.004,trim)
 const neck=head.join()
 const limbs=[-1,1].map(s=>{
  const thigh=bone(body.g,s*.101,.884,0)
  thigh.orb(0,-.034,0,.184,.199,.233,navy)
  thigh.tube(0,-.185,0,.101,.081,.385,1.205,navy)
  thigh.pad(s*.085,-.192,.017,.035,.143,.145,blue)
  thigh.pad(s*.094,-.143,.017,.039,.048,.15,navy)
  thigh.pad(s*.097,-.151,-.02,.037,.02,.039,vest)
  thigh.orb(0,-.374,0,.17,.174,.204,navy)
  const shin=bone(thigh.g,0,-.388,0)
  shin.tube(0,-.18,0,.085,.078,.355,1.08,navy)
  shin.pad(0,-.016,-.077,.128,.165,.063,rubber,.025)
  for(const k of [-1,0,1])shin.pad(0,k*.036-.02,-.11,.097,.008,.006,navy)
  shin.tube(0,-.242,0,.087,.086,.07,1.073,band)
  shin.tube(0,-.242,0,.088,.087,.038,1.087,trim)
  shin.tube(0,-.354,0,.082,.08,.112,1.05,boot)
  shin.pad(0,-.412,-.048,.16,.135,.277,boot,.053)
  shin.pad(0,-.474,-.049,.169,.042,.283,0x101519,.014)
  shin.orb(0,-.412,-.135,.166,.106,.128,rubber)
  for(let k=0;k<4;k++)shin.pad(0,-.327-.01*k,-.085-.013*k,.105,.012,.014,0x786750)
  const arm=bone(body.g,s*.24,1.381,0)
  arm.orb(0,-.02,0,.162,.175,.187,vest)
  arm.tube(0,-.152,0,.081,.067,.269,1.1,blue)
  arm.tube(0,-.105,0,.08,.08,.064,1.125,vest)
  arm.tube(0,-.105,0,.081,.081,.033,1.13,trim)
  arm.orb(0,-.292,0,.14,.128,.15,navy)
  const lower=bone(arm.g,0,-.295,0)
  lower.tube(0,-.114,0,.072,.048,.245,1.068,navy)
  lower.tube(0,-.232,0,.055,.055,.046,1.058,vest)
  lower.pad(0,-.297,0,.09,.129,.112,rubber,.033)
  lower.orb(s*.031,-.283,0,.049,.11,.107,boot)
  lower.orb(-s*.029,-.286,-.05,.042,.073,.041,rubber)
  for(let k=0;k<4;k++)lower.orb(-s*.019,-.344,-.036+k*.026,.055,.055,.025,rubber)
  return {hip:thigh.join(),knee:shin.join(),arm:arm.join(),lower:lower.join(),s}
 })
 const trunk=body.join()
 const shadowPlane=document.createElement('canvas');shadowPlane.width=shadowPlane.height=64
 const pen=shadowPlane.getContext('2d')!,shade=pen.createRadialGradient(32,32,1,32,32,31)
 shade.addColorStop(0,'#000000ad');shade.addColorStop(.4,'#010a1364');shade.addColorStop(1,'#0c182200')
 pen.fillStyle=shade;pen.fillRect(0,0,64,64)
 const blob=new T.Mesh(new T.PlaneGeometry(.96,.72),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowPlane),transparent:true,depthWrite:false}))
 blob.position.set(0,.009,0);blob.rotation.x=-Math.PI*.5;model.add(blob)
 model.userData.free=()=>{blob.material.map?.dispose();blob.material.dispose()}
 model.scale.setScalar(physical.stature/1.78)
 model.userData.pose=(dt:number,speed:number,pitch:number,carry:boolean)=>{
  const u=model.userData
  u.walk=(u.walk||0)+speed*dt*4.4
  u.amp=T.MathUtils.lerp(u.amp||0,Math.min(1,speed*.49),1-Math.exp(-11*dt))
  trunk.position.y=Math.abs(Math.sin(u.walk))*.036*u.amp
  neck.rotation.x=pitch*.7
  for(const {hip,knee,arm,lower,s} of limbs){
   const gait=Math.sin(u.walk)*s*u.amp,hold=s===1&&carry
   hip.rotation.x=.5*gait
   knee.rotation.x=-.06-u.amp*Math.max(0,Math.cos(u.walk)*s)*.59
   arm.rotation.x=hold?.2:-gait*.315-.062
   arm.rotation.z=s*.074
   lower.rotation.x=hold?.84:.16+Math.abs(gait)*.22
  }
 }
 return model
}
