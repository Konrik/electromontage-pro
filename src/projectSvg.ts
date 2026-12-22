import type {Project,DrawingPart,Run} from './project'
import {feeders} from './sopt'
import {zones} from './flow'
import {branchNames,relayKits} from './relayKit'
import {RelayPost,postById,relayName} from './relayPlan'

const text=(x:number,y:number,t:string,size=16,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${t}</text>`
const rect=(x:number,y:number,w:number,h:number,tone='paper')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="${tone}"/>`
const line=(d:string,c='')=>`<path d="${d}" class="${c}"/>`
const dot=(x:number,y:number,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}"/>`
const group=(x:number,y:number,children:string)=>`<g transform="translate(${x} ${y})">${children}</g>`
const copies=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
function device(p:Project,f:DrawingPart,selected:boolean){
 const main=p.key==='main',dc=p.key==='sopt',id=f.id
 let [x,y]=f.at
 const rail=id.startsWith('DR'),duct=id.startsWith('КК'),bus=id.startsWith('Ш'),screw=id.startsWith('Винт')
 let shape=''
 if(p.relay){
  const f=relayKits[p.relay.id].fixtures.find(f=>f.id===id)!
  const w=f.width!*670,h=f.height!*207
  if(rail)shape=rect(-w/2,-h/2,w,h,'metal')+text(-w/2-14,4,id,11)
  else if(duct)shape=id==='КК1'?rect(-14,-190,28,380,'metal')+rect(593,-190,28,380,'metal')+text(0,206,id,13):
   [.91,.202,-.137,-.56].map(d=>rect(-284,(.202-d)*207-6,568,12,'metal')).join('')+text(0,4,id,12)
  else shape=rect(-w/2,-h/2,w,h)+text(0,5,id==='A1'?id+'   /   '+p.relay.device:id,15)+
   p.wires.flatMap(q=>q.units.map((u,i)=>u===id?q.path[i?q.path.length-1:0]:undefined)).map(at=>at?dot(at[0]-x,at[1]-y,3):'').join('')
 }else if(rail){
  const half=main?326:dc?141:121
  shape=rect(-half,-9,half*2,18,'metal')+line(`M-${half} -5h${half*2}M-${half} 5h${half*2}`,'thin')+text(0,-39,id,14)
  if(main)shape=rect(-half,-9,half*2,18,'metal')+text(-half+16,-18,id,14)
  if(dc)shape=rect(-half,-9,half*2,18,'metal')+text(-half-16,5,id,13)
 }else if(duct){
  if(!dc&&id==='КК2')shape=rect(-8,-172,16,344,'metal')+rect(260,-172,16,344,'metal')+text(0,197,id,13)
  else if(!dc)shape=[-1,248,359].map(d=>rect(-131,d-7,262,14,'metal')).join('')+text(0,-13,id,13)
  else shape=rect(-137,-7,274,14,'metal')+text(0,4,id,12)
 }else if(bus){
  shape=rect(-9,-113,18,226,'copper')+text(0,-122,id,14)+copies(7,i=>dot(0,-94+i*29,3))
 }else if(screw){
  shape=dot(0,0,8)+line('M-5 0H5M0 -5V5')
 }else{
  const row=id.startsWith('XT'),button=id.startsWith('SB')
  const w=main?(id==='QF1'?123:41):dc?({'ЗПУ':254,GB:266,QS:95,XT1:214,XT2:214}[id]??55):
   row?193:id==='XM1'?201:button?68:92
  const h=main?(row?64:110):dc?({'ЗПУ':58,GB:141,QS:34,XT1:34,XT2:34}[id]??49):
   row||id==='XM1'?40:button?49:68
  const pins=row?(main?2:dc?21:9):id==='XM1'?4:(id==='QF1'||id==='KM1'||id==='FR1'||dc&&['QF2','KM2'].includes(id))?3:1
  shape=rect(-w/2,-h/2,w,h)
  if(id==='GB')shape=copies(3,i=>rect(-132,-68+46*i,264,44)+copies(4,j=>rect(-126+64*j,-63+46*i,59,33,'metal')))
  else if(button)shape+=dot(0,0,17)
  else shape+=copies(pins,i=>{
   const u=(i+.5)*w/pins-w/2
   return dot(u,6-h/2,2.3)+dot(u,h/2-6,2.3)
  })
  shape+=text(0,5,id,main?14:15)
  if(main&&!row)shape+=rect(10-w/2,17,w-20,12,'metal')
 }
 return `<g class="unit ${f.fitted?'fitted':''} ${selected?'chosen':''}" data-part="${id}" transform="translate(${x} ${y})"><title>${id} · ${f.name}</title>${shape}</g>`
}
export function mounting(p:Project,wire?:Run,part?:string,actual=false){
 const main=p.key==='main',dc=p.key==='sopt'
 const border=p.relay?rect(63,40,714,430,'rim'):main?rect(41,42,758,417,'rim'):dc?rect(48,40,365,431,'rim')+rect(427,40,365,431,'rim'):
  rect(56,40,335,430,'rim')+rect(449,91,331,204,'rim')+dot(615,393,62)+text(615,398,'M1   3 ~',21)
 const labels=p.relay?text(420,26,p.name+'   /   '+p.relay.title):main?text(420,27,'ПАНЕЛЬ    /    ВИД СПЕРЕДИ',15):dc?text(230,26,'01    ВВОД И АБ')+text(610,26,'02    РАСПРЕДЕЛЕНИЕ'):
  text(224,27,'УПРАВЛЕНИЕ ПРИВОДОМ',15)+text(613,76,'КНОПОЧНЫЙ ПОСТ',15)
 const fitted=actual?wire?.fitted:undefined,path=fitted?.path??wire?.path
 const units=fitted&&wire?[wire.units[0],fitted.unit]:wire?.units
 const run=path?`<g class="trace ${fitted?'traced':''}"><polyline points="${path.join(' ')}"/><polyline points="${path.join(' ')}"/>`+
  [path[0],path[path.length-1]].map(([x,y],i)=>dot(x,y,6)+text(x+(i?16:-16),y+5,i?'Б':'А',15)).join('')+'</g>':''
 return border+labels+p.parts.map(f=>device(p,f,part===f.id||!!units?.includes(f.id))).join('')+run
}
function pole(x:number,y:number,label:string,breaker=true){
 return group(x,y,line('M0 -25V-12M0 12V25M0 11L-13 -11')+dot(0,-12,2.6)+dot(0,12,2.6)+
  (breaker?line('M-5 -7L5 -17M-5 -17L5 -7'):'')+text(13,5,label,16,'start'))
}
function phaseBoard(lighting:boolean){
 const input=text(363,33,'L1    L2    L3')+line('M363 45V71M363 121V151M344 66L354 55M352 66L362 55M360 66L370 55')+
  pole(363,96,'QF1   3P')+line('M124 151H602','bus')+text(734,33,'N')+line('M734 45V330','neutral')+dot(734,339,8)+text(734,370,'XT4')
 return input+copies(3,i=>{
  const x=124+239*i
  return group(x,151,dot(0,0)+line('M0 0V61M0 111V180')+text(-13,29,'L'+(i+1),15,'end')+
   text(15,38,'W0'+(i+4),14,'start')+pole(0,86,'QF'+(i+2))+text(15,150,'W0'+(i+1),14,'start')+
   dot(0,188,8)+text(17,193,'XT'+(i+1),16,'start')+
   (lighting?line('M0 196V206M0 206L-11 224M0 228V240M0 268V286')+text(18,224,'S'+(i+1),14,'start')+
    dot(0,254,14)+line('M-10 244L10 264M-10 264L10 244')+text(0,313,zones[i]):
    line('M0 196V243l-6 -8M0 243l6 -8')+text(0,274,'Группа '+(i+1))))
 })+(lighting?line('M734 347V437H124','neutral'):text(734,397,'Общий N',15))
}
function drive(){
 const contact=(x:number,y:number,label:string,nc=false)=>group(x,y,line('M-37 0H-8M8 0H37M-8 -14V14M8 -14V14'+(nc?'M-14 15L14 -15':''))+text(0,-24,label,15))
 return text(135,31,'XT1    /    L1–L3')+line('M135 44V71M135 121V152M135 202V239M135 279V324M135 340V393')+
  pole(135,96,'QF1')+pole(135,177,'KM1',false)+rect(115,239,40,40)+line('M135 239v10h-9v20h9v10')+text(168,265,'FR1',16,'start')+
  dot(135,332,8)+text(154,337,'XT1   U V W',15,'start')+text(152,375,'XM1',15,'start')+dot(135,428,35)+text(135,433,'M1  3~')+
  line('M54 64V428H100','earth')+text(54,49,'PE')+line('M286 32V462','dash')+
  text(556,52,'ЦЕПЬ УПРАВЛЕНИЯ')+text(328,121,'QF1 · Lc',14)+line('M328 135V183H398M472 183H581M655 183H751V260H419V322')+
  contact(435,183,'SB1   11–12',true)+contact(618,183,'FR1   95–96',true)+text(435,218,'Стоп',14)+text(618,218,'Защита',14)+
  line('M419 322H494M568 322H646M419 322V407H494M568 407H646V322H693M749 322H797V435')+
  dot(419,322)+dot(646,322)+text(399,327,'X1')+text(649,303,'X2')+
  contact(531,322,'SB2   13–14')+text(531,350,'Пуск',14)+contact(531,407,'KM1   13–14')+text(531,441,'Самоподхват',14)+
  rect(693,303,56,38)+text(721,327,'KM1')+text(701,292,'A1',13)+text(745,292,'A2',13)+text(781,455,'XT1 · N',14)
}
function supply(){
 return copies(2,i=>group(98+179*i,0,text(0,28,'Ввод '+(i+1)+'    3~')+line('M0 40V62M0 112V139M0 189V210')+
  pole(0,87,'QF'+(i+1))+pole(0,164,'KM'+(i+1),false)))+
  line('M102 164H108M149 164H271','dash')+rect(168,151,50,26)+text(193,169,'АВР',14)+
  rect(63,210,255,45)+text(190,238,'ЗПУ     ~ / ⎓',18)+line('M190 255V292')+
  rect(600,46,104,52)+text(652,78,'GB   АБ')+line('M652 98V140M652 190V292')+pole(652,165,'QS',false)+
  text(430,276,'Ш+    /    Ш−      DC')+line('M57 292H783','bus')+dot(190,292)+dot(652,292)+
  feeders.map((t,i)=>group(81+135*i,292,dot(0,0)+line('M0 0V30M0 80V102')+pole(0,55,'QF'+(11+i))+dot(0,109,7)+
   text(0,137,'XT'+(i<3?1:2)+'   '+(3+i%3*7)+' / '+(5+i%3*7),14)+text(0,169,t,14))).join('')
}
export function singleLine(p:Project){
 if(p.relay)return relayLine(p.relay)
 return p.key==='motor'?drive():p.key==='sopt'?supply():phaseBoard(!!p.lighting)
}

function relayLine(p:RelayPost){
 const block=(x:number,y:number,w:number,t:string)=>rect(x-w/2,y-20,w,40)+text(x,y+5,t,15)
 const links=p.section.links.filter(([a,b])=>a===p.id||b===p.id)
 return text(420,32,p.section.code+'   /   '+p.section.title+'    •    '+p.title,18)+
  block(115,91,164,'XP   /   + −')+pole(293,91,'QF1')+line('M197 91H234V66H293M293 116V146H438V169')+
  block(110,189,185,p.input)+block(285,189,121,relayKits[p.id].banks.map(b=>b.id).join(' / '))+
  block(438,189,143,'A1 · '+p.device)+block(598,189,93,'K1')+block(728,189,95,'HL1')+
  line('M203 189H224M346 189H367M510 189H551M645 189H681')+
  text(420,254,p.event+'   →   '+p.result)+line('M50 281H790','dash')+
  text(420,311,links.length?'СВЯЗИ УЧЕБНОЙ ГРУППЫ':'САМОСТОЯТЕЛЬНОЕ УПРАЖНЕНИЕ',14)+
  links.map(([a,b,label],i)=>group(420,345+i*53,text(0,0,relayName(postById(a))+'  →  '+relayName(postById(b)))+text(0,20,label,13))).join('')
}

// The secondary circuit sheet and the 3D terminals share the very same pairs.
export function secondary(p:Project,active:number){
 const {leads}=relayKits[p.relay!.id]
 return text(420,27,p.name+'   /   ВТОРИЧНЫЕ ЦЕПИ СТЕНДА',17)+
  p.wires.map((w,i)=>{
   const x=14+412*Math.floor(i/17),y=55+(i%17)*25
   return `<g class="unit ${i===active?'chosen':''}" data-wire="${i}" transform="translate(${x} ${y})">`+
    rect(0,-12,402,24,i===active?'metal':'paper')+text(7,5,w.label,13,'start')+
    text(140,5,w.from,13,'end')+line('M150 0H225')+dot(150,0,3)+dot(225,0,3)+
    text(235,5,w.to,13,'start')+text(395,5,branchNames[leads[i].branch],12,'end')+'</g>'
  }).join('')
}
