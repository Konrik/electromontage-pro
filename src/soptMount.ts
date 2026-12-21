import {initial,isolated,Sopt} from './sopt'
import {makeKit,cable,complete,Build,Cable,Fixture,Pin,Point,unfinishedLead} from './mountKit'
export * from './mountKit'

// Physical coordinates in the two training cabinets. Terminal designations
// belong to this game, not to a particular manufacturer's terminal strip.
export type Lead={a:Pin;b:Pin;link:number;color:number;returning:boolean;tray:Point[]}
export const fixtures:Fixture[]=[],leads:Lead[]=[]
const left=-.495,right=.495
function part(id:string,name:string,x:number,y:number,z:number,width:number,height:number,rail?:string){
 fixtures.push({id,name,center:[x,y,z],width,height,rail})
}
const port=(unit:string,name:string,x:number,y:number,z:number):Pin=>({unit,name:unit+' · '+name,at:[x,y,z]})
function pair(a:Pin,b:Pin,link:number,color:number,via:number[][],returning=false){
 leads.push({a,b,link,color,returning,tray:via.map(([x,y])=>[x,y,depth(x,y)])})
}
function depth(x:number,y:number){
 if(Math.abs(x)<.095)return .367
 return x<0&&y<.53?.277:.157
}
export function bend(x:number,y:number):Point{
 const round=(v:number)=>Math.round(v*200)/200
 return [round(x),round(y),depth(round(x),round(y))]
}
export function validPoint(p:Point){
 return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=.92&&p[1]>=-.96&&p[1]<=.985&&p[2]===depth(p[0],p[1])
}
for(let i=0;i<2;i++){
 const x=i?right:left
 part('КК'+(i+1),'Кабельные каналы',x,i?.087:.55,-.05,.72,.066)
}
const rails=[.73,-.04,.688,.29,-.092,-.402]
rails.forEach((y,i)=>part('DR'+(i+1),'DIN-рейка',i<2?left:right,y,-.122,.76,.067))
for(let i=0;i<2;i++){
 const q='QF'+(i+1),k='KM'+(i+1),x=left-.18+i*.36
 part(q,'Вводной автомат',x-.081,.73,.125,.165,.224,'DR1')
 part(k,'Контактор',x+.09,.73,.098,.135,.224,'DR1')
 for(let j=0;j<3;j++){
  const a=x-.081+(j-1)*.055,b=x+.09+(j-1)*.041
  const corridor=x+.006+(j-1)*.014
  pair(port(q,'T'+(j+1),a,.643,.075),port(k,'L'+(j+1),b,.82,.083),i,2+j,
   [[a,.555-j*.013],[corridor,.555-j*.013],[corridor,.918-j*.013],[b,.918-j*.013]])
 }
 for(let j=0;j<3;j++){
  const a=x+.09+(j-1)*.041,b=x+(j-1)*.055,y=.556-.015*j
  pair(port(k,'T'+(j+1),a,.64,.083),port('ЗПУ','IN'+(i+1)+'.'+(j+1),b,.458,.229),2,2+j,[[a,y],[b,y]])
 }
}
part('ЗПУ','Зарядное устройство',left,.32,.239,.71,.32)
part('QS','Выключатель батареи',left,-.045,.178,.228,.15,'DR2')
part('GB','Батарейный блок',left,-.604,.23,.762,.74)
for(const d of [1,-1])part(d===1?'Ш+':'Ш−','Сборная шина',right+d*.323,.39,-.008,.041,1.094)
for(const d of [1,-1]){
 const sign=d===1?'+':'−',c=d===1?0:1,bus='Ш'+sign,x=right+d*.323
 pair(port('GB',sign,left+d*.343,-.23,.21),port('QS','АБ'+sign,left+d*.082,-.093,.152),4,c,
  [[left+d*.343,-.164],[left+d*.082,-.164]],d===-1)
 for(const battery of [false,true]){
  const a=battery?left+d*.082:left+d*.14,y=.093+d*.012+(battery?-.026:.026),ty=battery?.04:.12
  pair(battery?port('QS','DC'+sign,a,.005,.152):port('ЗПУ','DC'+sign,a,.177,.228),
   port(bus,battery?'АБ':'ЗПУ',x,ty,.007),battery?4:3,c,
   [[a,y],[-.085,y],[.085,y],[x,y]],d===-1)
 }
}
for(let i=0;i<6;i++){
 const row=Math.floor(i/3),col=i%3,x=right+(col-1)*.2,y=rails[row+2]
 const q='QF'+(i+11)
 part(q,'Линейный автомат',x,y,.125,.11,.224,'DR'+(row+3))
}
for(let j=0;j<2;j++)part('XT'+(j+1),'Клеммный ряд',right,rails[j+4],.06,.67,.152,'DR'+(j+5))
for(let i=0;i<6;i++){
 const row=Math.floor(i/3),col=i%3,x=right+(col-1)*.2,y=rails[row+2]
 const q='QF'+(i+11),xt='XT'+(row+1)
 for(const d of [1,-1]){
  const sign=d===1?'+':'−',c=d===1?0:1,bus='Ш'+sign,bx=right+d*.323,p=x-d*.0275
  const tap=.85-i*.137,entry=y+.19+.013*(col*2+c-2)
  pair(port(bus,'F'+(i+1),bx,tap,.005),port(q,'IN'+sign,p,y+.087,.075),5+i,c,[[bx,entry],[p,entry]],d===-1)
  const slot=col*7+2+c*2,tx=right+(slot-10)*.032,ty=rails[row+4]
  const lane=x+.088*(col===2?-1:1)+d*.009
  const out=y-.18-.013*(col*2+c-2),end=ty+.17+.013*(col*2+c-2)
  pair(port(q,'OUT'+sign,p,y-.087,.075),port(xt,String(slot+1),tx,ty+.045,.064),5+i,c,
   [[p,out],[lane,out],[lane,end],[tx,end]],d===-1)
 }
}

export function route(c:Cable){
 const {a,b}=leads[c.id]
 const path:Point[]=[a.at]
 for(const p of [...c.via,b.at]){
  const prev=path[path.length-1]
  // Bridge the partition in front of the cabinet frame, regardless of direction.
  const edges=prev[0]<p[0]?[-.083,.083]:[.083,-.083]
  for(const x of edges)if((x-prev[0])*(x-p[0])<0){
   const f=(x-prev[0])/(p[0]-prev[0])
   path.push([x,prev[1]+(p[1]-prev[1])*f,.367])
  }
  path.push(p)
 }
 return path
}
export const kit=makeKit(fixtures,leads,bend,validPoint,route)
export const {ready,fresh,lengthMm,mount,cut,restoreBuild}=kit
export const coldStand=()=>initial(3)
export function syncBuild(m:Build,s:Sopt){
 const finished=leads.map((_,i)=>{const w=cable(m,i);return !!w&&complete(w)&&ready(m,i)})
 s.wired=s.wired.map((_,link)=>leads.every((p,i)=>p.link!==link||finished[i]))
 // The two three-pole contactors share the charger. One fully wired input
 // may power it while the other one is still incomplete.
 for(let i=0;i<2;i++)s.wired[i]=s.wired[i]&&leads.every((p,j)=>p.a.unit!=='KM'+(i+1)||finished[j])
 s.wired[2]=s.wired[0]||s.wired[1]
}
export function interlock(m:Build,s:Sopt){
 if(!isolated(s))return 'Отключи питание перед монтажом'
 return unfinishedLead(m)
}
