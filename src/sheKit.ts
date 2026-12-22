import {Build,Cable,Fixture,Pin,Point,Pair,makeKit,complete} from './mountKit'
import {range,nets,sheets} from './sheNet'
import {purpose} from './sheTerminals'

export const sheKey='electromontage.she2607-150.v1'
export const sheName='ШЭ2607 150'
export const strips=[-1.41,-1.26,-1.11,1.4]
export const panels=[-.65,.13,.91]
export const channels=[-1.01,-.26,.52,1.29]
export const crossbar=-.262
export type Part=Fixture & {
 width:number;height:number;kind:string;page:number;needs:string[];pins:Pin[]
}
export const parts:Part[]=[]
export const partById=new Map<string,Part>()
function add(id:string,name:string,kind:string,x:number,y:number,w:number,h:number,page=0,needs:string[]=[],z=.058){
 const p:Part={id,name,kind,center:[x,y,z],width:w,height:h,page,needs,pins:[],rail:needs[0]}
 parts.push(p);partById.set(id,p)
}
const options='SG2 K8 SA17 SA18 PQ1 SAC1 SA36 HLR1 HLG1'.split(' ')
export const optional=(id:string)=>options.includes(id.split('/')[0])
add('КК1','Вертикальные короба','channel',-.26,0,.048,1.86,1)
add('КК2','Горизонтальные короба','channel',.13,crossbar,.68,.047,1)
add('PE','Шина корпуса','earth',-.65,-.84,.61,.06,3)
add('A1','Терминал БЭ2704 308XXX','cpu',-.011,.61,.356,.32)
add('A2','Терминал БЭ2704 207XXX','cpu',.318,.61,.264,.32)
add('A3','Терминал БЭ2502А0501','cpu',-.016,.252,.27,.249)
add('PQ1','Указатель положения УП 25-Г','display',.359,.189,.11,.103)
;[1,20,31].forEach((n,i)=>add('SA'+n,'Питание A'+(i+1)+' · DECA A204S','switch',i===1?.359:.216,i===2?.19:.332,.066,.068))
for(let i=1;i<=6;i++){
 const a=Math.ceil(i/2)
 add('UE'+i,'TTL → RS-485 · '+(i<=4?'Д3550':'Д3170')+' · A'+a+' / '+(i%2?'верх':'низ'),'port',-.136+(i-1)*.106,.041,.076,.103,15,['A'+a])
}
for(const [i,n] of [1,2,4,7,9,13,15].entries()){
 const id='SG'+n,size=[7,13,15].includes(n)?4:6,x=-.151+i*.094
 add(id,'Колодка FAME 6/'+size+'+1','test',x,-.523,.084,.118)
 add(id+'/WP','Крышка FAME-WP '+size+'+1','cover',x,-.523,.069,.052,0,[id],.093)
}
for(let n=1;n<=4;n++)add('Z'+n,'Блок фильтра П1712','filter',-.126+(n-1)*.17,-.781,.102,.145)
add('EL1','Освещение · LED 24 В','light',.13,.862,.43,.042)
add('SQ1','Концевой выключатель KV B2 S02','limit',.44,.864,.072,.05)
add('U1','Источник Step-PS 24 В','power',-.39,.118,.125,.165)
for(let i=1;i<=8;i++){
 const name=i<6?'Контроль изоляции · РКИГЗ':i===6?'Э2801':i===7?'Диодно-резисторный блок 001-37':'Диодно-резисторный блок 022'
 add('E'+i,name,'module',i<=5?-.902+(i-1)*.126:-.9+(i-6)*.17,i<=5?.743:.118,i<=5?.105:.133,.172)
}
const relays=[1,2,3,4,5,8,9,10,11,12,14,15,16,17,18,19,20,21,'CT1','CT2','QC1','CC1']
relays.forEach((n,i)=>{
 const x=-.94+i%11*.058,y=i<11?.505:.313,id='K'+n
 add(id+'/B','Колодка PT7874P','base',x,y,.054,.15)
 add(id,'Реле '+(+n>=14&&+n<=17?'PT570730':'PT570220'),'relay',x,y,.047,.086,0,[id+'/B'],.088)
 add(id+'/RC','Модуль PTMU0730','rc',x,y-.022,.041,.019,0,[id],.108)
 add(id+'/C','Клипса PT28800','clip',x,y+.014,.046,.04,0,[id+'/RC'],.108)
})
add('KQ1','Промежуточное реле РП11М','module',-.887,-.131,.137,.164)
for(let n=1;n<=12;n++){
 const i=n-1,big=n<=5||n>10
 add('R'+n,'С5-35В-'+(big?50:16)+' · '+(n>=6&&n<=8?'15':'3,9')+' кОм','resistor',
  -.897+i%4*.165,-.356-Math.floor(i/4)*.116,big?.143:.12,.076)
}
for(let i=1;i<=6;i++)add('XPE'+i+':1','Клемма WPE 6','ground',-.9+(i-1)*.099,-.725,.072,.067,0,['PE'])
;['HL2','HL1','HL4','SB1','HL3','HL5','SB2','HLR1','HLG1'].forEach((id,i)=>{
 const x=.647+[0,1,2,3,0,1,3,5,6][i]*.085,y=i<4?.04:-.05
 add(id,id[0]==='S'?'Кнопка DECA A204B':'Индикатор CL2',id[0]==='S'?'button':'lamp',x,y,.057,.069)
 if(id==='SB1')for(let n=1;n<=2;n++)add(id+'/'+n,'Контакт A20-E10P','contact',x+(n===1?-.017:.017),y-.032,.028,.013,0,[id],.089)
})
const switches:[string,string][]=[
 ['04.308','2 21'],['02.003','3 6 8 11 22 23 24 25 26 33'],['04.003','4 5 C1'],['04.001','10 17'],
 ['03.309','12 14 27 28 29 30'],['03.001','18'],['02.319','32'],['06.320','34'],['02.025','35'],['03.025','36']
]
const sa=switches.flatMap(([type,nums])=>nums.split(' ').map(n=>({n,type}))).sort((a,b)=>(parseInt(a.n)||99)-(parseInt(b.n)||99))
sa.forEach(({n,type},i)=>{
 const col=i<16?i%8:[0,4,5,6,7,2,3,4,7,0,1,2][i-16]
 const y=i<8?-.17:i<16?-.35:i<21?-.471:i<25?-.592:-.713
 add('SA'+n,'Переключатель CS 10-'+type+(n==='36'?' · без мостов 2–3 и 6–7':''),'switch',.622+col*.082,y,.066,.092)
})
function strip(x:number,prefix:string,nums:number[],page:number,offset=0){
 nums.forEach((n,i)=>{
  const large=prefix==='X'&&n<100
  const id=prefix+':'+n,model=large?'PTU 6-T-P':'PTU 4-MT-P'
  add(id,(purpose(id)||'Свободно')+' · '+model,'terminal',x,.894-(offset+i)*.01645,.113,.0158,page)
 })
}
strip(strips[3],'X',[...range(1,8),...range(17,24),...range(33,44),49,...range(58,64),...range(68,70),
 ...range(74,77),...range(100,123),...range(129,133),136,137,...range(140,147),...range(151,177)],16)
strip(strips[0],'X',range(200,260),17)
strip(strips[1],'X',range(261,358),18)
strip(strips[2],'X0',[...range(1,31),39,41,...range(43,55)],18)
strip(strips[2],'X0',range(56,58),19,46)
strip(strips[2],'XL',range(1,5),19,51)
for(const [a,b] of [[100,108],[140,142],[200,209],[231,233],[234,235],[237,238],[241,243],[249,251],[254,256],[301,305],[2,3],[6,7],[14,15],[1,2],[4,5]]){
 const prefix=a>=100?'X:':a===1||a===4?'XL:':'X0:',needs=range(a,b).map(n=>prefix+n),first=partById.get(needs[0])!
 const inside=a===231||a===249
 add(prefix+a+'–'+b,'Мостик · '+(inside?'внутри':'снаружи'),'bridge',first.center[0]+(inside?-.018:.018),
  first.center[1]-(b-a)*.01645/2,.009,(b-a)*.01645+.008,first.page,needs,.078)
}

// Include unused sockets for identification. Only drawn connections get a wire.
const names=new Map<string,Set<string>>()
function socket(id:string,name:string){
 if(!names.has(id))names.set(id,new Set())
 names.get(id)!.add(name)
}
const units=(end:string)=>end.split('.')[0]
for(const {page,ends} of nets)for(const end of ends){
 const id=units(end),p=partById.get(id)!
 p.page||=page
 socket(id,end.split('.')[1]??'')
}
for(const p of parts){
 if(!p.page)p.page=partById.get(p.id.split('/')[0])!.page
 if(p.kind==='port')range(1,7).forEach(i=>socket(p.id,String(i)))
 if(p.kind==='relay')range(1,14).forEach(i=>socket(p.id,String(i)))
 if(p.kind==='filter'){socket(p.id,'X1:1');socket(p.id,'X1:3')}
 if(p.id==='SG7')range(1,10).forEach(i=>socket(p.id,String(i)))
}
for(const [id,plugs] of Object.entries({
 A1:{XA1:35,XA2:35,X1:16,X2:16,X3:16,X4:16,X5:16,X31:16,X101:18,X102:18,X103:18,X104:18},
 A2:{XA1:22,X1:16,X2:16,X3:16,X4:16,X31:16,X101:18,X102:18},
 A3:{X1:16,X2:18,X3:18,X5:18,X6:18}
}))for(const [plug,count] of Object.entries(plugs))range(1,count).forEach(n=>socket(id,plug+':'+n))
export const label=(pin:Pin)=>pin.unit+(pin.name?' · '+pin.name:'')
const pinMap=new Map<string,Pin>(),sort=new Intl.Collator('en',{numeric:true})
for(const [id,set] of names){
 const p=partById.get(id)!,{width:w,height:h,center:[x,y,z],kind}=p
 const sorted=[...set].sort(sort.compare)
 const cols=kind==='cpu'?Math.ceil(set.size/18):kind==='earth'?9:Math.ceil(set.size/2)
 const rows=Math.ceil(set.size/cols)
 sorted.forEach((name,i)=>{
  const column=kind==='cpu'?Math.floor(i/rows):i%cols
  const line=kind==='cpu'?i%rows:Math.floor(i/cols)
  const dx=kind==='terminal'?(x<0?.043:-.043):w*.87*((column+.5)/cols-.5)
  const dy=kind==='cpu'?h*(.411-.884*(line+.5)/rows):rows===1?0:(line===0?1:-1)*(kind==='relay'?.061:h*.36)
  const pin:Pin={unit:id,name,at:[x+dx,y+dy,z+(kind==='test'?.042:.031)]}
  p.pins.push(pin);pinMap.set(name?id+'.'+name:id,pin)
 })
}
export const wires:(Pair & {page:number})[]=[]
for(const {ends,page} of nets)for(let i=1;i<ends.length;i++){
 const a=pinMap.get(ends[i-1])!,b=pinMap.get(ends[i])!
 const pe=[a,b].some(p=>p.unit==='PE'||p.unit.startsWith('XPE'))
 wires.push({a,b,page,tray:[],color:pe?4:page<=2?2:page===14?3:1,gauge:page===1?2.5:page===14?.75:1.5})
}

const valid=(p:Point)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=1.49&&Math.abs(p[1])<=.98&&p[2]>=.14&&p[2]<=.19
const bend=(x:number,y:number):Point=>[Math.round(x*500)/500,Math.round(y*500)/500,.16]
export function route(c:Cable):Point[]{
 const {a,b}=wires[c.id],z=.151+(c.id%13)*.002
 return [a.at,[a.at[0],a.at[1],z],...c.via,[b.at[0],b.at[1],z],b.at]
}
export function guide(id:number){
 const {a:{at:[x,y]},b:{at:[u,v]}}=wires[id]
 const z=.151+(id%13)*.002
 const nearest=(x:number)=>channels.reduce((l,r)=>Math.abs(x-l)<Math.abs(x-r)?l:r)
 const t=nearest(x),s=nearest(u),h=crossbar+((id%11)-5)*.003
 const path:Point[]=Math.abs(u-x)<.12||Math.abs(v-y)<.025?[]:t===s?[[t,y,z],[s,v,z]]:[[t,y,z],[t,h,z],[s,h,z],[s,v,z]]
 return path.filter(([px,py],i)=>[...path.slice(0,i),[x,y],[u,v]].every(([qx,qy])=>Math.hypot(px-qx,py-qy)>.002))
}
const kit=makeKit(parts,wires,bend,valid,route)
export function fit(m:Build,id:string,remove=false){
 const p=partById.get(id)
 if(!p)return 'Нет такой детали'
 const missing=p.needs.find(key=>!m.mounted.includes(key))
 if(!remove&&missing)return 'Сначала установи '+missing
 const blocker=remove&&parts.find(q=>q.needs.includes(id)&&m.mounted.includes(q.id))
 if(blocker)return 'Сначала сними '+blocker.id
 return kit.mount(m,id,remove)
}
export function restore(raw:unknown){
 const m=kit.restoreBuild(raw)
 m.mounted=m.mounted.filter(id=>partById.get(id)!.needs.every(n=>m.mounted.includes(n)))
 return m
}
export function readShe(){
 try{return restore(JSON.parse(localStorage.getItem(sheKey)||'null'))}
 catch{return restore(null)}
}
export const sheKit={...kit,mount:fit,restoreBuild:restore}
export const pages=sheets.map((title,i)=>{
 const page=i+1
 const ids=wires.map((_,j)=>j).filter(j=>wires[j].page===page)
 const units=new Set(ids.flatMap(j=>[wires[j].a.unit,wires[j].b.unit]))
 if(ids.length){units.add('КК1');units.add('КК2')}
 parts.forEach(p=>{if(p.page===page)units.add(p.id)})
 for(const id of units)for(const parent of partById.get(id)!.needs)units.add(parent)
 const list=parts.filter(p=>units.has(p.id))
 return {page,title,ids,list}
})
export function status(m:Build){
 const done=new Set(m.mounted),connected=new Set(m.cables.filter(complete).map(c=>c.id))
 const count=done.size+connected.size,total=parts.length+wires.length
 const progress=pages.map(({list,ids})=>({value:list.filter(p=>done.has(p.id)).length+ids.filter(id=>connected.has(id)).length,total:list.length+ids.length}))
 return {done,connected,count,total,progress}
}
