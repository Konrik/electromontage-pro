import * as T from 'three'
import {toolModel} from './tools'
import {Tool} from './wiring'
import {cabinetView} from './soptModels'
import {Build,Cable,Point,leads,colors,route,complete,bend,validPoint} from './soptMount'
import {Sopt,supply} from './sopt'

type View=ReturnType<typeof cabinetView>
const vec=(p:Point)=>new T.Vector3(...p)
const up=new T.Vector3(0,1,0)
function fillet(points:Point[]){
 const path=new T.CurvePath<T.Vector3>()
 const pts=points.map(vec)
 let last=pts[0]
 for(let i=1;i<pts.length-1;i++){
  const p=pts[i],before=p.distanceTo(pts[i-1]),after=p.distanceTo(pts[i+1])
  const r=Math.min(.018,before*.29,after*.29)
  if(r<.00001)continue
  const a=p.clone().lerp(pts[i-1],r/before),b=p.clone().lerp(pts[i+1],r/after)
  path.add(new T.LineCurve3(last,a))
  path.add(new T.QuadraticBezierCurve3(a,p,b))
  last=b
 }
 path.add(new T.LineCurve3(last,pts[pts.length-1]))
 return path
}

export class Loom{
 private runs=new Map<number,{group:T.Group;path:T.CurvePath<T.Vector3>;body:T.MeshStandardMaterial;arrow:T.Mesh;reverse:boolean}>()
 private guide=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffbb55,depthTest:false}))
 private tips=new T.Group()
 private tools=new Map<Tool,ReturnType<typeof toolModel>>()
 private motion?:{tool:ReturnType<typeof toolModel>;start:number;ms:number;done:()=>void}
 private outline=new T.Box3Helper(new T.Box3(),0xffb250)
 private cone=new T.ConeGeometry(.014,.036,10)
 private arrowPaint=new T.MeshBasicMaterial({color:0xffffce})
 private ferrule=new T.CylinderGeometry(.007,.007,.023,10)
 private metals=[0x394853,0xe18949,0xd0e4ef,0x55f1bc].map(color=>new T.MeshStandardMaterial({color}))
 constructor(private view:View,private canvas:HTMLCanvasElement){
  view.scene.add(this.guide,this.tips,this.outline)
  this.guide.renderOrder=6
  this.guide.visible=this.outline.visible=false
 }
 project(p:Point){
  const q=vec(p).project(this.view.camera)
  return {x:(q.x+1)*this.canvas.clientWidth/2,y:(1-q.y)*this.canvas.clientHeight/2}
 }
 marker(e:PointerEvent){
  const r=this.canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),this.view.camera)
  const point=new T.Vector3()
  const plane=new T.Plane(new T.Vector3(0,0,1),-.16)
  ray.ray.intersectPlane(plane,point)
  plane.constant=-bend(point.x,point.y)[2]
  ray.ray.intersectPlane(plane,point)
  const p=bend(point.x,point.y)
  return validPoint(p)?p:undefined
 }
 rayPart(e:PointerEvent){
  const rect=this.canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),this.view.camera)
  const items=Array.from(this.view.pieces).filter(([,g])=>g.visible)
  const hit=ray.intersectObjects(items.map(([,g])=>g),true)[0]
  return hit?items.find(([,g])=>g===hit.object.parent)?.[0]:undefined
 }
 parts(m:Build,selected:string,stage:boolean){
  for(const [id,g] of this.view.pieces){
   g.visible=m.mounted.includes(id)||stage&&id===selected
   g.position.z=stage&&id===selected?.083:0
  }
  this.outline.visible=false
  if(selected){
   const g=this.view.pieces.get(selected)!
   g.updateWorldMatrix(true,true)
   this.outline.box.setFromObject(g)
   this.outline.visible=true
  }
  this.view.invalidate()
 }
 draft(points:Point[]){
  this.guide.visible=points.length>1
  if(this.guide.visible){
   this.guide.geometry.dispose()
   this.guide.geometry=new T.BufferGeometry().setFromPoints(points.map(vec))
  }
  this.view.invalidate()
 }
 sync(m:Build,selected:number){
  for(const [id,run] of this.runs)if(!m.cables.some(c=>c.id===id)){
   this.view.scene.remove(run.group)
   ;(run.group.children[0] as T.Mesh).geometry.dispose()
   run.body.dispose();this.runs.delete(id)
  }
  this.tips.clear()
  for(const w of m.cables){
   if(!this.runs.has(w.id))this.make(w)
   const run=this.runs.get(w.id)!
   run.body.color.set(colors[w.color])
   if(selected>=0&&selected!==w.id)run.body.color.multiplyScalar(.46)
   const pts=route(w)
   for(const end of [0,1] as const){
    const at=vec(end?pts[pts.length-1]:pts[0]),next=vec(end?pts[pts.length-2]:pts[1])
    const tip=new T.Mesh(this.ferrule,this.metals[w.ends[end]])
    tip.position.copy(at).lerp(next,Math.min(.4,.011/at.distanceTo(next)))
    tip.quaternion.setFromUnitVectors(up,next.sub(at).normalize())
    this.tips.add(tip)
   }
  }
  this.view.invalidate()
 }
 private make(w:Cable){
  const group=new T.Group(),path=fillet(route(w))
  const body=new T.MeshStandardMaterial({roughness:.46})
  const tube=new T.Mesh(new T.TubeGeometry(path,Math.max(24,Math.ceil(path.getLength()*130)),.0038+.001*Math.sqrt(w.gauge),8,false),body)
  const arrow=new T.Mesh(this.cone,this.arrowPaint);arrow.visible=false
  group.add(tube,arrow);this.view.scene.add(group)
  this.runs.set(w.id,{group,path,body,arrow,reverse:false})
 }
 power(m:Build,s:Sopt,flow:boolean){
  const net=supply(s)
  for(const c of m.cables){
   const run=this.runs.get(c.id)!,lead=leads[c.id]
   const on=flow&&complete(c)&&net.current[lead.link]&&(lead.link!==2||net.input===(c.id<6?0:1))
   run.arrow.visible=on
   run.reverse=lead.returning!==(lead.link===4&&net.charging)
   run.body.emissive.setHex(on?0x187959:0)
  }
  this.view.sync(s)
 }
 get busy(){return !!this.motion}
 work(k:Tool,at:Point,done:()=>void){
  if(this.motion)return
  if(!this.tools.has(k))this.tools.set(k,toolModel(k))
  const tool=this.tools.get(k)!
  this.view.scene.add(tool.root)
  tool.root.position.set(...at);tool.root.position.z+=.08
  tool.root.rotation.z=at[0]>.35?Math.PI+.46:-.48
  tool.root.scale.setScalar(.00195)
  this.motion={tool,start:performance.now(),ms:k==='driver'?500:340,done}
  this.view.invalidate()
 }
 frame(now:number){
  if(this.motion){
   const {tool,start,ms,done}=this.motion
   const t=Math.min(1,Math.max(0,(now-start)/ms))
   tool.pose(t)
   if(t===1){this.view.scene.remove(tool.root);this.motion=undefined;done()}
   this.view.invalidate()
  }
  for(const {arrow,path,reverse} of this.runs.values())if(arrow.visible){
   const t=now*.00032/path.getLength()%1,f=reverse?1-t:t
   arrow.position.copy(path.getPoint(f))
   arrow.quaternion.setFromUnitVectors(up,path.getTangent(f).multiplyScalar(reverse?-1:1))
   this.view.invalidate()
  }
 }
}
