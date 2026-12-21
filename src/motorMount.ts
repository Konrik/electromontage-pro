import {Build,Cable,Fixture,Pair,Pin,Point,cable,complete,makeKit} from './mountKit'
import {Motor,circuit,motor} from './motor'

// The plug-in training panel has a pre-fed XT1 and two common junctions X1/X2.
// Each physical pin accepts exactly one wire. X1 and X2 each have three taps.
export const fixtures:Fixture[]=[]
function part(id:string,name:string,center:Point,rail?:string){
 fixtures.push({id,name,center,rail})
}
part('КК1','Горизонтальные каналы',[-.77,.843,.02])
part('КК2','Вертикальные каналы',[-1.298,.03,.02])
part('DR1','Верхняя DIN-рейка',[-.77,.49,-.08])
part('DR2','Средняя DIN-рейка',[-.77,-.015,-.08])
part('DR3','Нижняя DIN-рейка',[-.77,-.674,-.08])
part('QF1','Вводной автомат',[-1.023,.49,.22],'DR1')
part('KM1','Контактор с блок-контактом',[-.552,.48,.20],'DR1')
part('FR1','Тепловое реле',[-.552,0,.18],'DR2')
part('X1/X2','Разветвители управления',[-1.02,0,.12],'DR2')
part('XT1','Ввод и выходы на двигатель',[-.84,-.67,.11],'DR3')
part('SB1','Кнопка «Стоп» · НЗ',[.769,.516,.15])
part('SB2','Кнопка «Пуск» · НО',[.418,.516,.15])
part('XM1','Колодка двигателя M1',[.77,.108,.18])

type Branch='line'|'earth'|'control'|'starter'|'link'
type MotorLead=Pair&{branch:Branch}
export const leads:MotorLead[]=[]
export const branchNames={line:'Силовая',earth:'PE',control:'Управление',starter:'Пуск',link:'Самоподхват'}
const pin=(unit:string,label:string,x:number,y:number,z=.16):Pin=>({unit,name:unit+' · '+label,at:[x,y,z]})
const xt=(i:number,label:string,out=false)=>pin('XT1',label,-1.168+i*.082,out?-.732:-.613,.109)
const xm=(i:number,label:string)=>pin('XM1',label,.485+i*.19,.111,.187)
function bend(x:number,y:number):Point{
 return [Math.round(x*200)/200,Math.round(y*200)/200,.284]
}
function validPoint(p:Point){
 return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&p[0]>=-1.39&&p[0]<=1.39&&Math.abs(p[1])<=.97&&p[2]===.284
}
function wire(branch:Branch,a:Pin,b:Pin,color:number,via:number[][]=[]){
 const gauge=branch==='line'||branch==='earth'?2.5:1.5
 leads.push({a,b,color,branch,gauge,tray:via.map(([x,y])=>bend(x,y))})
}
const q=-1.023,k=-.552
for(let i=0;i<3;i++){
 const x=q+(i-1)*.105,y=k+(i-1)*.108,c=[2,6,3][i],phase='L'+(i+1),out='T'+(i+1)
 const t=xt(i,phase),u=xt(6+i,'UVW'[i]),v=xt(6+i,'UVW'[i]+'↓',true)
 const left=-1.32+i*.025,right=-.275+i*.022,top=.87-i*.028,low=-.41+i*.025
 wire('line',t,pin('QF1',phase,x,.655),c,[[t.at[0],low],[left,low],[left,top],[x,top]])
 wire('line',pin('QF1',out,x,.329),pin('KM1',phase,y,.633),c,[[x,.173+i*.025],[-.81+i*.02,.173+i*.025],[-.81+i*.02,.763+i*.025],[y,.763+i*.025]])
 wire('line',pin('KM1',out,y,.326),pin('FR1',phase,y,.145),c)
 wire('line',pin('FR1',out,y,-.14),u,c,[[y,low],[u.at[0],low]])
 const lane=-.92+i*.026,head=-.042+i*.021
 wire('line',v,xm(i,'UVW'[i]+'1'),c,[[v.at[0],lane],[right,lane],[right,head],[.485+i*.19,head]])
}
wire('earth',xt(4,'PE'),xm(3,'PE'),4,[[-.84,-.32],[-.16,-.32],[-.16,-.064],[1.055,-.064]])
const junction=(i:number,row:number)=>pin('X1/X2','X'+row+'.'+(i+1),-1.13+i*.105,row===1?.056:-.086,.134)
const sb=(unit:string,i:number,label:string)=>pin(unit,label,(unit==='SB1'?.769:.418)+(i?1:-1)*.073,.288,.108)
wire('control',pin('QF1','Lc',-1.023,.236),sb('SB1',0,'11'),0,[[-1.023,.197],[-.19,.197],[.696,.197]])
wire('control',sb('SB1',1,'12'),pin('FR1','95',-.702,.063,.2),0,[[.842,.176],[-.74,.176],[-.74,.063]])
wire('control',pin('FR1','96',-.405,.063,.2),junction(0,1),0,[[-.315,.063],[-.315,-.29],[-1.22,-.29],[-1.22,.056]])
wire('control',junction(1,2),pin('KM1','A1',-.698,.528,.201),0,[[-.783,-.086],[-.783,.528]])
wire('control',pin('KM1','A2',-.406,.528,.201),xt(3,'N'),1,[[-.215,.528],[-.215,-.452],[-.922,-.452]])
wire('starter',junction(1,1),sb('SB2',0,'13'),2,[[-.872,.056],[-.872,.138],[.345,.138]])
wire('starter',sb('SB2',1,'14'),junction(0,2),2,[[.491,.116],[-.306,.116],[-.306,-.254],[-1.13,-.254]])
wire('link',junction(2,1),pin('KM1','13',-.698,.429,.201),3,[[-.85,.056],[-.85,.429]])
wire('link',pin('KM1','14',-.406,.429,.201),junction(2,2),3,[[-.337,.429],[-.337,-.222],[-.92,-.222]])

function route(c:Cable):Point[]{
 const {a,b}=leads[c.id]
 // Lift both ends out of the terminal faces, even for a direct run.
 return [a.at,[a.at[0],a.at[1],.243],...c.via,[b.at[0],b.at[1],.243],b.at]
}
export const kit=makeKit(fixtures,leads,bend,validPoint,route)
export function testMotor(m:Build){
 const s=motor()
 const connected=leads.map((_,i)=>{
  const w=cable(m,i)
  return !!w&&complete(w)&&kit.ready(m,i)
 })
 const has=(branch:Branch)=>leads.every((l,i)=>l.branch!==branch||connected[i])
 // The trainer inhibits the motor on any missing phase or PE conductor.
 s.line=has('line')&&has('earth')
 s.control=connected[0]&&has('control')
 s.starter=has('starter')
 s.link=has('link')
 return s
}
export function liveLead(s:Motor,id:number){
 const n=circuit(s)
 switch(leads[id].branch){
  case 'earth':return false
  case 'line':return n.running||id===0&&s.coil
  case 'control':return s.coil
  case 'starter':return n.throughStart
  case 'link':return n.throughLink
 }
}
