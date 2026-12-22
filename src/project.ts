import {Post,posts} from './hall'
import {plan,has,catalog,position} from './kit'
import {Circuit,jobs,actual,suggested,colors as palette,dest,measured,pathOf,wireDraft} from './wiring'
import {Build,cable,colors,Kit,tag} from './mountKit'
import {RelayPost,relayName} from './relayPlan'

type XY=[number,number]
export type DrawingPart={id:string;name:string;at:XY;fitted:boolean;rail?:string}
export type Run={
 id:number;label:string;from:string;to:string;units:string[];path:XY[];gauge:number;color:string
 fitted?:{ends:number[];mark:string;mm:number;gauge:number;color:string;path:XY[];wrong?:string;unit:string}
}
export type Project={key:Post|'relay';name:string;parts:DrawingPart[];wires:Run[];lighting?:boolean;relay?:RelayPost}
export function panelProject(w:Circuit,lighting=false):Project{
 const xy=({x,y}:{x:number;y:number}):XY=>[420+x*766,259-(y-1.3)*462]
 const parts=plan.map(p=>({id:p.label,name:catalog[p.kind].name,at:xy(position(p)),fitted:has(w.parts,p),
  rail:p.kind==='rail'?undefined:'DR'+(p.row+1)}))
 const wires=jobs.map(({id,label,a,b})=>{
  const c=w.wires.find(t=>t.id===id),draft=wireDraft(id)
  return {id,label,from:a.tag,to:b.tag,units:[a.device,b.device],gauge:draft.size,color:palette[draft.color],
   path:[a,...suggested(id),b].map(xy),
   fitted:c&&{ends:c.ends,mark:c.label,mm:Math.round(measured(pathOf(c))*1000),gauge:c.size,
    color:palette[c.color],path:pathOf(c).map(xy),unit:actual(c).b.device,wrong:dest(c)===id?undefined:actual(c).b.tag}}
 })
 return {key:'main',name:lighting?'ЩО-01':'ЩР-01',lighting,parts,wires}
}
export function bayProject(key:Exclude<Post,'main'>|RelayPost,kit:Kit,build:Build):Project{
 const xy=([x,y]:number[]):XY=>[420+x*(typeof key==='object'?670:key==='motor'?254:370),257-y*207]
 const parts=kit.fixtures.map(f=>({id:f.id,name:f.name,at:xy(f.center),fitted:build.mounted.includes(f.id),rail:f.rail}))
 const wires=kit.leads.map(({a,b,tray,color,gauge},id)=>{
  const c=cable(build,id)
  return {id,label:tag(id),from:a.name,to:b.name,units:[a.unit,b.unit],gauge:gauge??1.5,color:colors[color],
   path:[a.at,...tray,b.at].map(xy),
   fitted:c&&{ends:c.ends,mark:c.mark,mm:kit.lengthMm(c),gauge:c.gauge,color:colors[c.color],path:[a.at,...c.via,b.at].map(xy),unit:b.unit}}
 })
 return typeof key==='object'?{key:'relay',name:relayName(key),relay:key,parts,wires}:{key,name:posts[key].name,parts,wires}
}
export const endState=['Отрезан','Зачищен','Обжат','Затянут']
export function checkRun(w:Run){
 const c=w.fitted
 if(!c)return 'Не проложен'
 if(c.wrong)return 'Проверить клемму Б'
 if(c.ends.some(s=>s!==3))return 'Не оконцован'
 if(c.gauge!==w.gauge)return 'Другое сечение'
 if(c.mark!==w.label)return 'Другая бирка'
 if(c.color!==w.color)return 'Другой цвет'
 return ''
}
