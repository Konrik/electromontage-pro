import {Motor,circuit} from './motor'

// Functional view: the three power conductors are represented by one line.
export function motorDiagram(s:Motor,flow:boolean,picked:string){
 const n=circuit(s)
 const line=(d:string,on:boolean)=>`<path class="trace${on&&flow?' hot':''}" d="${d}"/>`+
  (on&&flow?`<path class="pulse" d="${d}"/>`:'')
 const label=(x:number,y:number,str:string,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${str}</text>`
 const dot=(x:number,y:number)=>`<circle class="terminal" cx="${x}" cy="${y}" r="4"/>`
 function contact(x:number,y:number,closed:boolean,active:boolean,vertical=false){
  return `<g transform="translate(${x} ${y}) rotate(${vertical?90:0})">`+
   line(closed?'M-25 0H25':'M-25 0L21 -23',active&&closed)+dot(-25,0)+dot(25,0)+'</g>'
 }
 function port(x:number,id:string){
  if(s.link)return dot(x,318)
  return `<g class="joint${picked===id?' picked':''}" data-port="${id}" tabindex="0" role="button" aria-label="Клемма ${id}">
   <circle cx="${x}" cy="318" r="21" fill="transparent"/><circle cx="${x}" cy="318" r="9"/></g>`
 }
 const state=s.coil?'on':'',guard=s.tripped?'alarm':''
 return `<svg viewBox="0 0 780 478" aria-label="Функциональная схема пуска M1">
 <rect class="sheet" x="10" y="10" width="215" height="458" rx="14"/>
 <rect class="sheet" x="239" y="10" width="531" height="458" rx="14"/>
 ${label(117,48,'СИЛОВАЯ ЦЕПЬ','title')}${label(504,48,'ЦЕПЬ УПРАВЛЕНИЯ','title')}
 ${label(79,86,'3~')}${line('M79 98V128',s.coil)}
 ${contact(79,153,s.power,s.coil,true)}${label(151,146,'QF1')}${label(151,168,s.power?'Включён':'Отключён','sub')}
 ${line('M79 178V222',s.coil)}${contact(79,247,s.coil,s.coil,true)}
 ${label(151,241,'KM1')}${label(151,264,s.coil?'Замкнут':'Разомкнут','sub')}
 ${line('M79 272V369',s.coil)}
 <rect class="symbol ${guard}" x="61" y="303" width="36" height="40" rx="3"/>
 ${line('M79 303V314H70V332H79V343',s.coil)}
 ${label(151,320,'FR1')}${label(151,342,s.tripped?'Авария':'Реле','sub')}
 <circle class="symbol ${state}" cx="79" cy="402" r="33"/>${label(79,410,'М','big')}
 ${label(151,400,'M1')}${label(151,423,s.coil?'Работа':'Откл.','sub')}

 ${label(282,106,'L · QF1')}${label(372,105,'SB1')}${label(479,105,'FR1')}${label(609,105,'SB2')}
 ${label(372,130,'Стоп · НЗ','sub')}${label(479,130,'95–96 · НЗ','sub')}${label(609,130,'Пуск · НО','sub')}
 ${line('M282 122V184H347',s.coil)}${contact(372,184,!s.stop,s.coil)}${line('M397 184H454',s.coil)}
 ${contact(479,184,!s.tripped,s.coil)}${line('M504 184H536',s.coil)}
 ${line('M536 184H584',n.throughStart)}${contact(609,184,s.start,n.throughStart)}${line('M634 184H671',n.throughStart)}
 ${line('M671 184H720V279',s.coil)}${dot(536,184)}${dot(671,184)}
 ${line('M536 184V228H408V318H474M634 318H671V184',n.throughLink)}
 ${s.link?line('M474 318H584',n.throughLink):'<path class="gap" d="M474 318H584"/>'}
 ${label(474,294,'X1','sub')}${label(578,294,'13','sub')}${label(644,294,'14','sub')}
 ${contact(609,318,s.coil,n.throughLink)}${label(609,352,'KM1.1 · НО')}
 ${port(474,'X1')}${!s.link?port(584,'13'):''}
 ${label(490,352,s.link?'Провод':'Обрыв',s.link?'sub':'fault')}
 <rect class="symbol ${state}" x="698" y="279" width="44" height="78" rx="3"/>
 ${label(740,269,'A1','sub')}${label(720,325,'KM1')}${label(740,380,'A2','sub')}
 ${line('M720 357V389H282',s.coil)}${label(282,416,'N')}
 ${label(504,449,'НЗ — нормально замкнутый   ·   НО — нормально открытый','sub')}
 </svg>`
}
