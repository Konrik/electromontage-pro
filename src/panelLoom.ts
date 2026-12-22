import * as T from 'three'
import {WireMarkers} from './wireMarkers'
import {toolModel} from './tools'
import {Tool} from './wiring'
import {Build,Cable,Point,colors,Kit} from './mountKit'

export type MountView={
 dispose():void
 scene:T.Scene;camera:T.OrthographicCamera;pieces:Map<string,T.Group>
 invalidate():void;editing(callback?: (e:PointerEvent)=>void):void
 focus(x:number,y:number,zoom:number):void;render(dt:number):boolean|undefined
}
const vec=(p:Point)=>new T.Vector3(...p)
const up=new T.Vector3(0,1,0)
export function fillet(points:Point[]){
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
 private runs=new Map<number,{group:T.Group;path:T.CurvePath<T.Vector3>;body:T.MeshStandardMaterial;arrow:T.Mesh;direction:number}>()
 private guide=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffbb55,depthTest:false}))
 private tips=new T.Group()
 private marks:WireMarkers
 private tools=new Map<Tool,ReturnType<typeof toolModel>>()
 private motion?:{tool:ReturnType<typeof toolModel>;start:number;ms:number;done:()=>void}
 private outline=new T.Box3Helper(new T.Box3(),0xffb250)
 private cone=new T.ConeGeometry(.014,.036,10)
 private arrowPaint=new T.MeshBasicMaterial({color:0xffffce})
 private ferrule=new T.CylinderGeometry(.007,.007,.023,10)
 private metals=[0x394853,0xe18949,0xd0e4ef,0x55f1bc].map(color=>new T.MeshStandardMaterial({color}))
 constructor(private view:MountView,private canvas:HTMLCanvasElement,private kit:Kit){
  view.scene.add(this.guide,this.tips,this.outline)
  this.marks=new WireMarkers(view.scene)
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
  plane.constant=-this.kit.bend(point.x,point.y)[2]
  ray.ray.intersectPlane(plane,point)
  const p=this.kit.bend(point.x,point.y)
  return this.kit.validPoint(p)?p:undefined
 }
 rayPart(e:PointerEvent){
  const rect=this.canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),this.view.camera)
  const items=Array.from(this.view.pieces).filter(([,g])=>g.visible)
  const hit=ray.intersectObjects(items.map(([,g])=>g),true)[0]
  return hit?items.find(([,g])=>g.getObjectById(hit.object.id))?.[0]:undefined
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
  this.marks.clear(m.cables.map(c=>c.mark))
  for(const w of m.cables){
   if(!this.runs.has(w.id))this.make(w)
   const run=this.runs.get(w.id)!
   if(selected<0||selected===w.id)this.marks.add(run.path,w.mark)
   run.body.color.set(colors[w.color])
   if(selected>=0&&selected!==w.id)run.body.color.multiplyScalar(.46)
   const pts=this.kit.route(w)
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
  const group=new T.Group(),path=fillet(this.kit.route(w))
  const body=new T.MeshStandardMaterial({roughness:.46})
  const tube=new T.Mesh(new T.TubeGeometry(path,Math.max(24,Math.ceil(path.getLength()*130)),.0038+.001*Math.sqrt(w.gauge),8,false),body)
  const arrow=new T.Mesh(this.cone,this.arrowPaint);arrow.visible=false
  group.add(tube,arrow);this.view.scene.add(group)
  this.runs.set(w.id,{group,path,body,arrow,direction:0})
 }
 // 1 / -1 for DC, 2 for the alternating path.
 light(direction:(id:number)=>number){
  for(const [id,run] of this.runs){
   run.direction=direction(id)
   run.arrow.visible=!!run.direction
   run.body.emissive.setHex(run.direction?0x187959:0)
  }
  this.view.invalidate()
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
  for(const {arrow,path,direction} of this.runs.values())if(arrow.visible){
   const reverse=direction===2?Math.cos(now*.003)<0:direction<0
   const t=now*.00032/path.getLength()%1
   const f=direction===2?.5+.5*Math.sin(now*.003):reverse?1-t:t
   arrow.position.copy(path.getPoint(f))
   arrow.quaternion.setFromUnitVectors(up,path.getTangent(f).multiplyScalar(reverse?-1:1))
   this.view.invalidate()
  }
 }
}
