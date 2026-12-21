import {blocked,Player,clamp} from './world'
export type Bay='motor'|'sopt'
export type Destination='bench'|'cabinet'|Bay
export const bays={
 motor:{name:'ШУД-01',x:5.98,z:2,height:1.804,scale:.74,stop:3.94},
 sopt:{name:'СОПТ-01',x:6.36,z:-1.90,height:1.08,scale:.93,stop:3.9}
}
export function atBay(p:Player,id:Bay){
 const bay=bays[id],dx=bay.x-p.x,dz=bay.z-p.z,d=Math.hypot(dx,dz)
 return dx>.38&&d<2.7&&Math.abs(dz)<1.46&&(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))>d*.65
}
export const isBay=(to?:string):to is Bay=>to==='motor'||to==='sopt'
type Point={x:number,z:number}
type Node=Point&{from?:Node}
function clearLine(a:Point,b:Point,door:number){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.04)
 for(let i=1;i<=n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,door))return false
 return true
}
// Search only when requested. Movement still goes through normal player input.
export function route(p:Point,to:Destination,door:number){
 const end=isBay(to)?{x:bays[to].stop,z:bays[to].z}:to==='bench'?{x:-3.16,z:-2.14}:{x:0,z:-1.23}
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
export function approach(p:Player,goal:Point,to:Destination,shelf=false){
 const dx=goal.x-p.x,dz=goal.z-p.z,dist=Math.hypot(dx,dz)
 const target=isBay(to)?-Math.PI/2:0
 const turn=Math.atan2(Math.sin(target-p.yaw),Math.cos(target-p.yaw))
 const yaw=target-turn+clamp(turn,-.07,.07)
 const pitch=to==='bench'?(shelf?.47:-.64):to==='motor'?.06:to==='sopt'?-.215:-.18
 const c=Math.cos(yaw),s=Math.sin(yaw),scale=1/Math.max(.0375,dist)
 return {x:clamp((c*dx-s*dz)*scale,-1,1),z:clamp((s*dx+c*dz)*scale,-1,1),dist,
  yaw,aligned:Math.abs(turn)<.05,pitch:p.pitch+clamp(pitch-p.pitch,-.04,.04)}
}
