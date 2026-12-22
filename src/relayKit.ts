import {Build,Fixture,Pair,Pin,Point,makeKit,cable,complete,tag} from './mountKit'
import {RelayPost,relayPosts} from './relayPlan'

type SignalBank={id:string;label:string;terminals:string[];socket:string;contacts:number[];ac:boolean}
function inputs(p:RelayPost):SignalBank[]{
 const bank=(id:string,label:string,terminals:number[],contacts:number[],socket='X1',ac=true):SignalBank=>
  ({id,label,terminals:terminals.map(i=>'X'+i),contacts,socket,ac})
 const currents=[1,5,2,6,3,7],normal=[1,2,3,4,5,6]
 const phase=bank('SG1',p.input,currents,normal,p.section.code==='Б'?'XA1':'X1')
 switch(p.id){
  case 't':case 'wall':return [
   bank('SG1','Токи ВН',currents,[1,2,4,5,7,8],'XA1'),
   bank('SG4','Токи НН',[17,21,18,22,19,23],[19,20,22,23,25,26],'XA1')]
  case 'hvvt':return [bank('SG3','Шины ВН',[12,14,16,18],[15,17,19,20],'XA1')]
  case 'hvbus':return [phase,bank('SG2','ТН шин 2',[26,28],[25,26],'XA1')]
  case 'hvline':return [phase,bank('SG2','3I₀',[9,11],[13,14],'XA1')]
  case 'line':case 'retro':return [phase,bank('SG2','3I₀',[9,11],[7,8])]
  case 'in':case 'bus':return [phase]
  case 'vt':case 'tap':return [bank('SG1',p.input,[11,12,13,14],[11,12,13,14])]
  case 'auto':return [bank('SG1','Ввод 1',[1,2],[1,2]),bank('SG2','Ввод 2',[3,4],[3,4])]
  case 'meter':return [phase,bank('SG2','Напряжение',[11,12,13,14],[11,12,13,14])]
  case 'ac':return [bank('SG1',p.input,[1,2,3,4],[1,2,3,4])]
  case 'dc':case 'bat':return [bank('FU1',p.input,[1,2],[1,2],'U',false)]
  case 'ctrl':return [bank('SA1',p.input,[1,2],[1,2],'DI',false)]
  case 'log':case 'alarm':return [bank('XB1',p.input,[1,2,3,4,5,6],[1,2,3,4,5,6],'DI',false)]
  default:return [bank('XB1',p.input,[1,2,3,4],[1,2,3,4],'DI',false)]
 }
}
export const branchNames=['Питание','Входы','Выход']
type RelayLead=Pair&{branch:number;ac:boolean}
function design(p:RelayPost){
 const banks=inputs(p)
 const fixtures:Fixture[]=[],leads:RelayLead[]=[]
 function part(id:string,name:string,x:number,y:number,width:number,height:number,rail?:string){
  fixtures.push({id,name,center:[x,y,.04],width,height,rail})
 }
 part('DR1','Рейка испытательных блоков',0,.035,.84,.055)
 part('DR2','Рейка питания и сигналов',0,-.34,.84,.055)
 part('DR3','Рейка зажимов',0,-.735,.84,.055)
 part('КК1','Каналы по бокам',-.453,0,.045,1.84)
 part('КК2','Поперечные каналы',0,.202,.846,.052)
 part('A1',p.device+' · '+p.title,0,.572,.804,.48)
 part('QF1','Автомат стенда',-.303,-.34,.144,.206,'DR2')
 part('K1','Выходное реле',0,-.34,.164,.206,'DR2')
 part('HL1','Индикатор выхода',.303,-.34,.146,.206,'DR2')
 part('X','Ряд зажимов',0,-.735,.815,.146,'DR3')
 const pin=(unit:string,num:string,x:number,y:number):Pin=>({unit,name:unit==='X'?num:unit+':'+num,at:[x,y,.143]})
 const xt=(num:string,x:number)=>pin('X',num,x,-.66)
 const terminal=(num:string,x:number,top=false)=>pin('A1',num,x,top?.812:.332)
 function link(a:Pin,b:Pin,branch:number,color:number,gauge=1.5,ac=false){
  const [x,y]=a.at,[u,v]=b.at
  const lane=.446+(leads.length%5)*.006
  const channel=(h:number)=>h>.75?.91:h>.08?.202:h>-.3?-.137:-.56
  const start=channel(y),end=channel(v),edge=(x+u<0?-1:1)*lane
  const tray:Point[]=[[x,start,.16]]
  if(start!==end)tray.push([edge,start,.16],[edge,end,.16])
  if(start!==end||Math.abs(u-x)>.001)tray.push([u,end,.16])
  leads.push({a,b,branch,color,gauge,ac,tray})
 }
 for(const [i,s] of [-1,1].entries()){
  const x=-.303+s*.036
  link(xt(i?'XP−':'XP+',-.39+i*.049),pin('QF1',i?'3':'1',x,-.439),0,i)
  link(pin('QF1',i?'4':'2',x,-.241),terminal(i?'P−':'P+',-.29+i*.113,true),0,i)
 }
 const n=banks.reduce((s,b)=>s+b.contacts.length,0)
 let column=0
 banks.forEach((bank,index)=>{
  const cx=banks.length===1?0:index?.213:-.213
  const w=banks.length===1?.715:.387
  part(bank.id,bank.label,cx,.035,w,.174,'DR1')
  bank.contacts.forEach((contact,i)=>{
   const f=(column+++.5)/n-.5,x=cx+((i+.5)/bank.contacts.length-.5)*(w-.024)
   const pair=[2,4,3][Math.floor(i/2)%3],color=bank.ac?pair:i%2?1:0
   const gauge=bank.contacts.length===6?2.5:1.5
   link(xt(bank.terminals[i],f*.60),pin(bank.id,String(i*2+2),x,-.052),1,color,gauge,bank.ac)
   link(pin(bank.id,String(i*2+1),x,.122),terminal(bank.socket+':'+contact,f*.74),1,color,gauge,bank.ac)
  })
 })
 link(terminal('DO+',.18,true),pin('K1','A1',-.044,-.241),2,0)
 link(pin('K1','A2',.044,-.241),terminal('DO−',.292,true),2,1)
 link(xt('XS+',.341),pin('K1','13',-.044,-.439),2,0)
 link(pin('K1','14',.044,-.439),pin('HL1','+',.267,-.439),2,3)
 link(pin('HL1','−',.339,-.439),xt('XS−',.39),2,1)
 const kit=makeKit(fixtures,leads,(x,y)=>[x,y,.16],
  q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)&&Math.abs(q[0])<=.49&&Math.abs(q[1])<=.96&&q[2]===.16,
  c=>[leads[c.id].a.at,...c.via,leads[c.id].b.at])
 return {...kit,leads,banks}
}
export const relayKits=Object.fromEntries(relayPosts.map(p=>[p.id,design(p)]))
export const storeKey=(p:RelayPost)=>'relay.'+p.id+'.1'
export function readRelay(p:RelayPost){
 try{return relayKits[p.id].restoreBuild(JSON.parse(localStorage.getItem(storeKey(p))||'null'))}
 catch{return relayKits[p.id].restoreBuild(null)}
}
export function report(p:RelayPost,b:Build){
 const {leads,fixtures}=relayKits[p.id]
 const missing=[-1,-1,-1],review:number[]=[]
 leads.forEach((l,i)=>{
  const c=cable(b,i)
  if(!c||!complete(c)){
   if(missing[l.branch]<0)missing[l.branch]=i
  }else if(c.mark!==tag(i)||c.color!==l.color||c.gauge!==l.gauge)review.push(i)
 })
 const value=b.mounted.length+b.cables.filter(complete).length,total=fixtures.length+leads.length
 return {missing,review,value,total,ready:value===total&&!review.length&&missing.every(i=>i<0)}
}
export function signalState(p:RelayPost,b:Build,supply:boolean,trigger:boolean){
 const check=report(p,b)
 const powered=supply&&check.missing[0]<0
 const received=powered&&check.missing[1]<0
 const output=received&&trigger&&check.missing[2]<0
 return {...check,powered,received,output,passed:output&&check.ready}
}
// The fixed inter-panel harness is separate from the player's internal wiring.
export function groupCheck(p:RelayPost,build:(p:RelayPost)=>Build){
 const connected=new Set(relayPosts.filter(r=>r.section===p.section&&report(r,build(r)).ready).map(r=>r.id))
 return p.section.links.map(([a,b,label,mode])=>({a,b,label,mode,pass:connected.has(a)&&connected.has(b)}))
}
export type Link=ReturnType<typeof groupCheck>[number]
export function testLink(link:Link,source:Build,target:Build){
 const a=relayPosts.find(p=>p.id===link.a)!,b=relayPosts.find(p=>p.id===link.b)!
 const sent=signalState(a,source,true,true).passed
 const received=sent&&signalState(b,target,true,false).ready
 const blocked=received&&link.mode==='block'
 // Blocking links test permission for switching, never inhibit the trip circuit.
 return {sent,received,blocked,echo:received&&!blocked}
}
