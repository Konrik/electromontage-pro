import * as T from 'three'
import {WireMarkers} from './wireMarkers'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Wire,XY,channelsX,channelsY,colors,pathOf,jobs,distance,dest} from './wiring'
import {panelZ} from './kit'
const V=T.Vector3
function duct(){
 const pieces:T.BufferGeometry[]=[]
 const part=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number)=>{
  const g=new T.BoxGeometry(w,h,d).translate(x,y,panelZ+z)
  const arr=new Float32Array(g.attributes.position.count*3)
  const c=new T.Color(tint)
  for(let i=0;i<arr.length;i+=3)c.toArray(arr,i)
  g.setAttribute('color',new T.BufferAttribute(arr,3));pieces.push(g)
 }
 for(const y of channelsY){
  part(0,y,.006,.872,.082,.011,0x899aa7)
  for(let j=0;j<39;j++){
   const x=(j-19)*.022
   for(const s of [-1,1])part(x,y+.039*s,.029,.012,.006,.05,0xc0cbd2)
   if(j%4===0)part(x,y,.012,.028,.007,.002,0x526576)
  }
 }
 for(const x of channelsX){
  if(x===channelsX[1])continue
  for(const [a,b] of [[.992,1.052],[1.146,1.234],[1.316,1.447],[1.535,1.631]]){
   part(x,(a+b)/2,.006,.072,b-a,.011,0x899aa7)
   for(let y=a+.008;y<b;y+=.021)for(const s of [-1,1])part(x+s*.033,y,.029,.006,.013,.05,0xc0cbd2)
  }
 }
 for(const y of channelsY){
  for(const sign of [-1,1]){
   part(0,y+sign*.034,.012,.872,.003,.008,0x4c5e6b)
   for(let j=-19;j<20;j++)part(.022*j,y+sign*.037,.056,.012,.004,.003,0xf1f1ed)
  }
  for(let j=-4;j<=4;j++)part(.088*j,y,.013,.021,.004,.002,0x273742)
 }
 const m=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.54}))
 m.receiveShadow=true;return m
}
const sharedDuct=duct()
const materials=new Map<string,T.MeshStandardMaterial>()
function surface(color:string){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.325,metalness:.04}))
 return materials.get(color)!
}
function release(g:T.Group){
 g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
 g.clear()
}
function pipe(g:T.Group,a:T.Vector3,b:T.Vector3,r:number,color:string){
 const delta=b.clone().sub(a)
 const m=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),12),surface(color))
 m.position.copy(a).lerp(b,.5)
 m.quaternion.setFromUnitVectors(new V(0,1,0),delta.normalize());g.add(m)
}
function renderLead(g:T.Group,id:number,color:number,size:number,points:XY[],ends?:number[],to=id){
 if(points.length<2)return
 const r=.00345+Math.sqrt(size)*.0014
 const depth=panelZ+.106+id*.015
 const path=new T.CurvePath<T.Vector3>()
 const shade=colors[color]
 // Rounded elbows preserve the user's waypoints, including very short bends.
 const pts:T.Vector3[]=[]
 // Sample the spans as well as the bends. A straight diagonal can cross a
 // switch even though both endpoints lie in free space. Leave the duct
 // between the two groups clear so its wires stay flat against the panel.
 const rise=(x:number,y:number)=>{
  const ramp=(d:number)=>T.MathUtils.smoothstep(d,0,.048)
  const side=ramp(.394-Math.abs(x))
  const upper=side*Math.max(ramp(-.068-x),ramp(x+.046))
  const a=upper*ramp(.125-Math.abs(y-1.49))*.139
  const b=side*ramp(.082-Math.abs(y-1.10))*.07
  return Math.max(a,b)
 }
 for(let i=0;i<points.length;i++){
  const p=points[i],last=points[i-1]
  if(i&&distance(last,p)<.0005)continue
  const n=i?Math.max(1,Math.ceil(distance(last,p)/.016)):1
  for(let j=1;j<=n;j++){
   const x=i?last.x+(p.x-last.x)*j/n:p.x,y=i?last.y+(p.y-last.y)*j/n:p.y
   const z=depth+rise(x,y)
   // Collapse collinear intermediate samples, keeping the original waypoints.
   if(j>1&&pts.length>=2&&Math.abs(pts.at(-1)!.z*2-pts.at(-2)!.z-z)<1e-6)pts.pop()
   pts.push(new V(x,y,z))
  }
 }
 if(pts.length<2)return
 if(ends){
  for(const i of [0,1]){
   const pt=i?pts[pts.length-1]:pts[0]
   const far=i?pts[pts.length-2]:pts[1]
   const along=far.clone().sub(pt)
   const tip=pt.clone()
   pt.addScaledVector(along.normalize(),Math.min(.028,pt.distanceTo(far)*.26))
   const state=ends[i]
   const core=state===1?'#dc7935':state===2?'#deedfb':shade
   pipe(g,tip,pt,state===1?r*.65:r,core)
   if(state>=2){
    pipe(g,pt,pt.clone().lerp(tip,.42),r*1.25,'#f3eee1')
    pipe(g,pt.clone().lerp(tip,.405),pt.clone().lerp(tip,.48),r*1.22,'#606878')
    const collar=new T.Mesh(new T.SphereGeometry(r*1.05,12,8),surface(core))
    collar.position.copy(tip);g.add(collar)
   }
   if(state===3){
    const pin=tip.clone();pin.z=panelZ+(i&&(to<3||to===6)?.109:.087)
    pipe(g,tip,pin,r,shade)
   }
  }
 }
 let prev=pts[0]
 for(let i=1;i<pts.length;i++){
  if(i===pts.length-1){path.add(new T.LineCurve3(prev,pts[i]));break}
  const corner=pts[i],d0=corner.distanceTo(pts[i-1]),d1=corner.distanceTo(pts[i+1])
  const radius=Math.min(.025,d0*.44,d1*.44)
  const a=corner.clone().lerp(pts[i-1],radius/d0),b=corner.clone().lerp(pts[i+1],radius/d1)
  path.add(new T.LineCurve3(prev,a))
  path.add(new T.QuadraticBezierCurve3(a,corner,b))
  prev=b
 }
 const steps=Math.max(24,Math.min(420,Math.ceil(path.getLength()*140)))
 const cable=new T.Mesh(new T.TubeGeometry(path,steps,r,10,false),surface(shade))
 cable.castShadow=true;g.add(cable)
 if(!ends)return
 const shadow=new T.Mesh(new T.TubeGeometry(path,steps,r*1.35,6,false),shadowMat)
 shadow.position.set(.007,-.009,-.038);g.add(shadow)
 return path
}
const shadowMat=new T.MeshBasicMaterial({color:0x112131,transparent:true,opacity:.27,depthWrite:false})
export class Leads{
 group=new T.Group()
 private marks=new WireMarkers(this.group)
 channel=sharedDuct.clone()
 private committed=new T.Group()
 private preview=new T.Group()
 private previous=''
 constructor(scene:T.Object3D){
  scene.add(this.group);this.group.add(this.channel,this.committed,this.preview)
 }
 sync(wires:Wire[],showDuct:boolean){
  this.channel.visible=showDuct||wires.length>0
  const signature=JSON.stringify(wires)
  if(signature===this.previous)return
  this.previous=signature;release(this.committed)
  this.marks.clear(wires.map(w=>w.label))
  for(const w of wires){
   const path=renderLead(this.committed,w.id,w.color,w.size,pathOf(w),w.ends,dest(w))
   if(path)this.marks.add(path,w.label)
  }
 }
 draft(id:number,color:number,size:number,points:XY[]){
  release(this.preview)
  if(points.length>1&&jobs[id])renderLead(this.preview,id,color,size,points)
 }
}
