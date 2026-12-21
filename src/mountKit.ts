export type Point=[number,number,number]
export type Fixture={id:string;name:string;center:Point;width?:number;height?:number;rail?:string}
export type Pin={unit:string;name:string;at:Point}
export type Pair={a:Pin;b:Pin;color:number;tray:Point[];gauge?:number}
export const colors=['#ed563b','#2399f3','#faa927','#855beb','#29c59f','#edf2ee','#354050']
export const gauges=[.75,1.5,2.5,4]
export type Cable={id:number;color:number;gauge:number;mark:string;via:Point[];ends:[number,number]}
export type Build={mounted:string[];cables:Cable[]}
export const emptyBuild=():Build=>({mounted:[],cables:[]})
export const complete=(c:Cable)=>c.ends[0]===3&&c.ends[1]===3
export const tag=(id:number)=>'W'+String(id+1).padStart(2,'0')
export const cable=(m:Build,id:number)=>m.cables.find(w=>w.id===id)
export function unfinishedLead(m:Build){
 const w=m.cables.find(c=>!complete(c))
 return w?'Не закреплены концы '+w.mark:''
}
export function terminate(c:Cable,end:0|1,tool:string){
 const step=c.ends[end]
 if(step===3)return 'Этот конец уже закреплён'
 if(['strip','press','driver'][step]!==tool)return ['Сначала зачисти конец','Сначала обожми наконечник','Затяни клемму отвёрткой'][step]
 c.ends[end]++
 return ''
}

export function makeKit(fixtures:Fixture[],leads:Pair[],bend:(x:number,y:number)=>Point,
 validPoint:(p:Point)=>boolean,route:(c:Cable)=>Point[]){
 const ready=(m:Build,id:number)=>!!leads[id]&&[leads[id].a,leads[id].b].every(pin=>m.mounted.includes(pin.unit))
 const fresh=(id:number):Cable=>({id,color:leads[id].color,gauge:leads[id].gauge??1.5,mark:tag(id),via:[],ends:[0,0]})
 function lengthMm(c:Cable){
  const path=route(c)
  return Math.round(1000*path.slice(1).reduce((sum,[x,y,z],i)=>sum+Math.hypot(x-path[i][0],y-path[i][1],z-path[i][2]),0))
 }
 function mount(m:Build,id:string,remove=false){
  const f=fixtures.find(p=>p.id===id)
  if(!f)return 'Выбери аппарат из комплекта'
  if(m.mounted.includes(id)!==remove)return remove?'Место пустует':'Аппарат уже установлен'
  if(remove){
   const child=fixtures.find(p=>p.rail===id&&m.mounted.includes(p.id))
   if(child)return 'Сначала сними '+child.id
   const w=m.cables.find(c=>[leads[c.id].a.unit,leads[c.id].b.unit].includes(id)||id.startsWith('КК'))
   if(w)return 'Сначала убери провод '+w.mark
   m.mounted=m.mounted.filter(v=>v!==id)
  }else{
   if(f.rail&&!m.mounted.includes(f.rail))return 'Сначала закрепи '+f.rail
   m.mounted.push(id)
  }
  return ''
 }
 function cut(m:Build,c:Cable){
  if(!ready(m,c.id))return 'Установи оба аппарата этой цепи'
  if(cable(m,c.id))return 'Клеммы уже заняты'
  if(!['КК1','КК2'].every(id=>m.mounted.includes(id)))return 'Сначала поставь оба комплекта каналов'
  if(!Number.isInteger(c.color)||!colors[c.color]||!gauges.includes(c.gauge))return 'Выбери цвет и сечение'
  if(typeof c.mark!=='string'||!/^[-А-Яа-яЁёA-Za-z0-9_]{1,12}$/.test(c.mark))return 'Бирка — от 1 до 12 букв, цифр, дефисов или знаков подчёркивания'
  if(m.cables.some(w=>w.mark.toUpperCase()===c.mark.toUpperCase()))return 'Эта бирка уже занята'
  if(!Array.isArray(c.via)||c.via.length>18||!c.via.every(validPoint))return 'Точки трассы должны находиться в шкафу'
  const pts=route(c)
  if(pts.some(([x,y,z],i)=>i>0&&Math.hypot(x-pts[i-1][0],y-pts[i-1][1],z-pts[i-1][2])<.001))return 'Две точки совпадают. Убери последний изгиб.'
  m.cables.push({...c,ends:[0,0],via:c.via.slice()})
  return ''
 }
 function restoreBuild(value:unknown):Build{
  const m=emptyBuild(),raw=value as Build
  if(!Array.isArray(raw?.mounted)||!Array.isArray(raw?.cables))return m
  for(const f of fixtures)if(raw.mounted.includes(f.id))mount(m,f.id)
  for(const c of raw.cables.slice(0,leads.length)){
   if(!c||!Number.isInteger(c.id)||!Array.isArray(c.ends)||c.ends.length!==2||!c.ends.every(v=>Number.isInteger(v)&&v>=0&&v<=3))continue
   if(!cut(m,c))m.cables[m.cables.length-1].ends=[c.ends[0],c.ends[1]]
  }
  return m
 }
 return {fixtures,leads,ready,fresh,bend,validPoint,route,lengthMm,mount,cut,restoreBuild}
}
export type Kit=ReturnType<typeof makeKit>
