import {feeders,links,Sopt,supply} from './sopt'
type Pair=[number,number,number,number]
const pairs:Pair[]=[
 [135,85,135,151],[295,85,295,151],[370,177,424,177],
 [490,211,490,294],[664,211,664,294],
 ...feeders.map((_,i):Pair=>[90+i*124,294,90+i*124,394])
]
export function diagram(s:Sopt,flow:boolean,pick:number){
 const net=supply(s)
 const txt=(x:number,y:number,t:string,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${t}</text>`
 function device(x:number,y:number,w:number,h:number,name:string,note:string,active:boolean,id:number){
  return `<g role="button" tabindex="0" data-device="${id}" aria-label="Схема · ${name}" class="device ${active?'live':''}">
   <rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="7"/>
   ${txt(x,y-3,name)}${txt(x,y+16,note,'note')}</g>`
 }
 function contact(i:number,end:number,x:number,y:number){
  const focus=pick===i*2+end
  return `<g class="port ${focus?'picked':''}" role="button" tabindex="0" data-port="${i*2+end}" aria-label="Клемма ${links[i][end]}">
    <title>${links[i][end]}</title><circle class="hit" cx="${x}" cy="${y}" r="16"/><circle cx="${x}" cy="${y}" r="7"/></g>`
 }
 const arrows=(x:number,y:number,u:number,v:number)=>{
  const len=Math.hypot(u-x,v-y),duration=len/72
  const arrow='<path d="M-5 -5L2 0 -5 5" fill="none" stroke="#fff" stroke-width="3"/>'
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return `<g transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${Math.atan2(v-y,u-x)*180/Math.PI})">${arrow}</g>`
  return `<g><animateMotion path="M${x} ${y}L${u} ${v}" rotate="auto" dur="${duration}s" repeatCount="indefinite"/>${arrow}</g>`
 }
 const busColor=net.bus?'#47e6c0':'#55667a'
 let nodes='',wires='',ports=''
 for(const i of [0,1]){
  const x=135+i*160
  nodes+=device(x,54,139,62,'Ввод '+(i+1),s.inputs[i]?'QF'+(i+1)+'  •  ВКЛ':'QF'+(i+1)+'  •  ВЫКЛ',s.inputs[i],i)
  nodes+=txt(x,174,'KM'+(i+1),net.input===i?'selected':'')
  nodes+=txt(x,194,net.input===i?'Замкнут':'Разомкнут','note')
 }
 nodes+=device(490,177,132,68,'ЗПУ',net.rectifying?'~  →  ⎓':s.charger?'Нет питания':'Отключено',net.rectifying,2)
 nodes+=device(664,177,132,68,'АБ',net.charging?'Заряд':net.discharge?'Разряд':!net.connected?'Отключена':s.charge?'Резерв':'Разряжена',net.connected,3)
 for(const [i,name] of feeders.entries()){
  const x=90+i*124
  nodes+=device(x,426,114,64,'QF'+(11+i),!s.breakers[i]?'Отключён':net.outputs[i]?'Питание':'Нет питания',net.outputs[i],4+i)
  nodes+=txt(x,484,name,'note')
 }
 pairs.forEach(([x,y,u,v],i)=>{
  if(s.wired[i]){
   const hot=net.current[i]&&flow
   wires+=`<path d="M${x} ${y}L${u} ${v}" stroke="${hot?i===4?'#ffbd59':'#43e3bd':'#63768a'}" stroke-width="${hot?4:2.5}"/>`
   if(hot)wires+=i===4&&net.charging?arrows(u,v,x,y):arrows(x,y,u,v)
   ports+=`<circle cx="${x}" cy="${y}" r="4" fill="#a8bdcb"/><circle cx="${u}" cy="${v}" r="4" fill="#a8bdcb"/>`
  }else{
   ports+=contact(i,0,x,y)+contact(i,1,u,v)
   if(i>=5)ports+=txt(x,321,'Шина '+(i-4),'note')
   if(i===3||i===4)ports+=txt(x+37,278,i===3?'Шина':'Шина АБ','note')
  }
 })
 return `<svg viewBox="0 0 800 548" aria-label="Однолинейная схема СОПТ">
  <rect class="transfer" x="60" y="136" width="310" height="83" rx="10"/>
  ${txt(215,132,'АВР')}${txt(605,74,'Зарядное устройство и батарея','note')}
  <path d="M60 294H740" stroke="${busColor}" stroke-width="7" />
  ${txt(216,274,'ШИНЫ ПОСТОЯННОГО ТОКА','note')}
  ${wires}${nodes}${ports}
  ${txt(400,530,'Одна линия обозначает цепь целиком, включая обратный проводник.','note')}
 </svg>`
}
