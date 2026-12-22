import {blocked,Player,clamp} from './world'
import {posts,Post} from './hall'
import {RelayTarget,relayStop} from './relayPlan'
export type Bay='motor'|'sopt'
export type Table='mainTable'|'motorTable'|'soptTable'
export type Destination='bench'|'cabinet'|Bay|Table|RelayTarget
export const tableOf:Record<Table,Post>={mainTable:'main',motorTable:'motor',soptTable:'sopt'}
export const isTable=(to:Destination):to is Table=>typeof to==='string'&&to in tableOf
export const bays=posts
export function atBay(p:Player,id:Bay){
 const bay=bays[id],dx=bay.x-p.x,dz=bay.z-p.z,d=Math.hypot(dx,dz)
 return dz<-.38&&d<2.7&&Math.abs(dx)<1.46&&(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))>d*.65
}
export const isBay=(to?:unknown):to is Bay=>to==='motor'||to==='sopt'
type Point={x:number,z:number}
type Node=Point&{from?:Node}
function clearLine(a:Point,b:Point,door:number,extended:boolean){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.04)
 for(let i=1;i<=n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,door,extended))return false
 return true
}
// Search only when requested. Movement still goes through normal player input.
export function route(p:Point,to:Destination,door:number,extended=typeof to==='object'||isBay(to)||isTable(to)){
 const end=typeof to==='object'?relayStop(to):isTable(to)?{x:posts[tableOf[to]].desk,z:-1.41}:isBay(to)?{x:bays[to].x,z:bays[to].stop}:to==='bench'?{x:-3.16,z:-2.14}:{x:0,z:-1.23}
 if(!extended&&typeof to==='object')return []
 if(blocked(end.x,end.z,door,extended))return []
 if(clearLine(p,end,door,extended))return [end]
 // The east aisle gives a short path between rows without searching the whole floor.
 if(extended&&Math.max(p.x,end.x)>16){
  const a={x:p.x,z:.86},b={x:end.x,z:.86}
  if(clearLine(p,a,door,true)&&clearLine(a,b,door,true)&&clearLine(b,end,door,true))return [a,b,end]
 }
 const q:Node[]=[{x:p.x,z:p.z}],seen=new Set<number>()
 for(let i=0;i<q.length;i++){
  const cur=q[i]
  if(clearLine(cur,end,door,extended)){
   const path:Point[]=[end]
   let via=cur
   while(via.from){
    while(via.from&&clearLine(via.from,path[0],door,extended))via=via.from
    if(!via.from)break
    path.unshift(via);via=via.from
   }
   return path
  }
  for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const next={x:cur.x+x*.15,z:cur.z+z*.15,from:cur}
   const key=Math.round(next.x/.15)*128+Math.round(next.z/.15)
   if(seen.has(key)||blocked(next.x,next.z,door,extended))continue
   q.push(next);seen.add(key)
  }
 }
 return []
}
export function approach(p:Player,goal:Point,to:Destination,shelf=false){
 const dx=goal.x-p.x,dz=goal.z-p.z,dist=Math.hypot(dx,dz)
 const facing=typeof to==='object'&&to.post.side===-1?Math.PI:0
 const turn=Math.atan2(Math.sin(facing-p.yaw),Math.cos(facing-p.yaw))
 const yaw=facing-turn+clamp(turn,-.07,.07)
 const pitch=typeof to==='object'?(to.desk?-.29:-.082):isTable(to)?-.245:to==='bench'?(shelf?.47:-.64):to==='motor'?.06:to==='sopt'?-.215:-.18
 const c=Math.cos(yaw),s=Math.sin(yaw),scale=1/Math.max(.0375,dist)
 return {x:clamp((c*dx-s*dz)*scale,-1,1),z:clamp((s*dx+c*dz)*scale,-1,1),dist,
  yaw,aligned:Math.abs(turn)<.05,pitch:p.pitch+clamp(pitch-p.pitch,-.04,.04)}
}
