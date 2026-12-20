// Editing coordinates are enlarged. Convert to metres for every in-world model.
export const kinds=['rail','screw','main','single','block'] as const
export type Kind=typeof kinds[number]
export const catalog:Record<Kind,{name:string;tag:string;qty:number;note:string;span:number}>={
 rail:{name:'DIN-рейка',tag:'DR · Профиль',qty:2,span:0,note:'Основание для модульных аппаратов. Поставь рейку на панель и закрепи оба края винтами.'},
 screw:{name:'Винт с шайбой',tag:'Крепёж',qty:4,span:0,note:'Фиксирует край рейки на панели. В этом задании на каждую рейку нужны два винта.'},
 main:{name:'Автомат 3P',tag:'QF1 · Вводной',qty:1,span:3,note:'Три полюса с общей рукояткой. На монтажной панели занимает три соседних места в верхнем ряду.'},
 single:{name:'Автомат 1P',tag:'QF2–QF4 · Групповой',qty:3,span:1,note:'Однополюсный автомат. На чертеже для трёх групп предусмотрены позиции QF2, QF3 и QF4.'},
 block:{name:'Клеммный блок',tag:'XT1–XT4 · Двухместный',qty:4,span:1,note:'Пара клемм для соединения проводников. В учебной сборке четыре таких блока стоят на нижней рейке.'}
}
export const total=kinds.reduce((s,k)=>s+catalog[k].qty,0)
export type Bag=Record<Kind,number>
export function empty():Bag{return {rail:0,screw:0,main:0,single:0,block:0}}
export const amount=(bag:Bag)=>kinds.reduce((n,k)=>n+bag[k],0)
export const rows=[1.49,1.10]
export const pitch=.057,railLength=.847,panelZ=-2.911
export const physical={x:.018/pitch,y:.085/.255,z:.0785/.225,center:1.40,back:-2.643,eyes:1.66,stature:1.78}
export const cellX=(i:number,span=1)=>(i-5.5+(span-1)/2)*pitch
export type Part={kind:Kind;row:number;at:number}
export const plan:(Part&{label:string})[]=[]
for(const row of [0,1]){
 plan.push({kind:'rail',row,at:0,label:'DR'+(row+1)})
 for(const at of [0,1])plan.push({kind:'screw',row,at,label:'Винт '+(row*2+at+1)})
}
plan.push({kind:'main',row:0,at:1,label:'QF1'})
for(let i=0;i<3;i++)plan.push({kind:'single',row:0,at:i+6,label:'QF'+(2+i)})
for(let i=0;i<4;i++)plan.push({kind:'block',row:1,at:i+4,label:'XT'+(i+1)})
export const same=(a:Part,b:Part)=>a.kind===b.kind&&a.row===b.row&&a.at===b.at
export const mark=(a:Part)=>plan.find(p=>same(p,a))?.label
export const score=(parts:Part[])=>parts.filter(mark).length
export const has=(parts:Part[],p:Part)=>parts.some(a=>same(a,p))
export function seated(parts:Part[],row:number){
 return parts.some(p=>p.row===row&&p.kind==='rail')
}
export function ready(parts:Part[],row:number){
 return parts.filter(p=>p.row===row&&p.kind==='screw').length===2
}
export function position(p:Part){
 const x=p.kind==='rail'?0:p.kind==='screw'?(p.at?.386:-.386):cellX(p.at,catalog[p.kind].span)
 return {x,y:rows[p.row],z:panelZ+(catalog[p.kind].span?.024:p.kind==='screw'?.005:0)}
}
export function valid(p:Part){
 if(!p||!kinds.includes(p.kind)||![0,1].includes(p.row)||!Number.isInteger(p.at)||p.at<0)return false
 return p.at<=(p.kind==='rail'?0:p.kind==='screw'?1:12-catalog[p.kind].span)
}
export function problem(parts:Part[],p:Part):string{
 if(!valid(p))return 'Деталь выходит за край рейки'
 if(has(parts,p))return 'Это место уже занято'
 if(p.kind==='rail')return ''
 if(!seated(parts,p.row))return 'Сначала установи DIN-рейку'
 if(p.kind==='screw')return ''
 if(!ready(parts,p.row))return 'Сначала закрепи рейку двумя винтами'
 const span=catalog[p.kind].span
 return parts.some(a=>a.row===p.row&&catalog[a.kind].span&&a.at<p.at+span&&a.at+catalog[a.kind].span>p.at)?'Здесь недостаточно свободного места':''
}
export function removalProblem(parts:Part[],p:Part){
 if(!valid(p)||!has(parts,p))return 'Эта деталь уже снята'
 if(!catalog[p.kind].span&&parts.some(a=>a.row===p.row&&catalog[a.kind].span))return 'Сначала сними аппараты и клеммы с этой рейки'
 if(p.kind==='rail'&&parts.some(a=>a.row===p.row&&a.kind==='screw'))return 'Сначала сними крепёж'
 return ''
}
export function restore(value:unknown):Part[]{
 if(!Array.isArray(value)||value.length>total)return []
 const used=empty(),out:Part[]=[]
 for(const p of value){
  if(problem(out,p)||++used[p.kind as Kind]>catalog[p.kind as Kind].qty)return []
  out.push({kind:p.kind,row:p.row,at:p.at})
 }
 return out
}
export function nextPart(parts:Part[],bag:Bag){
 return plan.find(p=>bag[p.kind]&&!problem(parts,p))
}
export type Op={kind:'take'|'return';item:Kind|'all'}|{kind:'hold';item:Kind|null}|{kind:'install'|'remove';part:Part;rev:number;tool?:import('./wiring').Tool}
