import {blocked,Player,clamp} from './world'
export type Destination='bench'|'cabinet'
type Point={x:number,z:number}
type Node=Point&{from?:Node}
function clearLine(a:Point,b:Point,door:number){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.04)
 for(let i=1;i<=n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,door))return false
 return true
}
// Search only when requested. Movement still goes through normal player input.
export function route(p:Point,to:Destination,door:number){
 const end=to==='bench'?{x:-3.16,z:-2.14}:{x:0,z:-1.23}
 const q:Node[]=[{x:p.x,z:p.z}],seen=new Set<number>()
 for(let i=0;i<q.length;i++){
  const cur=q[i]
  if(clearLine(cur,end,door)){
   const path:Point[]=[end]
   let via=cur
   while(via.from){
    while(via.from&&clearLine(via.from,path[0],door))via=via.from
    if(!via.from)break
    path.unshift(via);via=via.from
   }
   return path
  }
  for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const next={x:cur.x+x*.15,z:cur.z+z*.15,from:cur}
   const key=Math.round(next.x/.15)*128+Math.round(next.z/.15)
   if(seen.has(key)||blocked(next.x,next.z,door))continue
   q.push(next);seen.add(key)
  }
 }
 return []
}
export function approach(p:Player,goal:Point,to:Destination){
 const dx=goal.x-p.x,dz=goal.z-p.z,dist=Math.hypot(dx,dz)
 const normal=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw))
 const yaw=normal+clamp(-normal,-.07,.07)
 const c=Math.cos(yaw),s=Math.sin(yaw),scale=1/Math.max(.0375,dist)
 return {x:clamp((c*dx-s*dz)*scale,-1,1),z:clamp((s*dx+c*dz)*scale,-1,1),dist,
  yaw,pitch:p.pitch+clamp((to==='bench'?-.64:-.18)-p.pitch,-.04,.04)}
}
