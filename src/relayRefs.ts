// Page numbers refer to the typical E3 documents, not to a commissioned site.
const root='https://ekra.ru/product/docs/'
const hv='rz-ps-110-750kv/za-sekt-shin-vyk/she2607/'
const tr='rz-ps-110-750kv/z-atr/she2607-she2710/'
const mv='rza-ps-6-35/sh-rza-be2502/she2607/'
const diagram=(dir:string,code:string,terminals:string)=>({
 label:'ЭКРА · ШЭ2607 '+code.split('_')[0],url:root+dir+encodeURIComponent('Схема ШЭ2607 '+code+'.pdf'),
 detail:'Э3 · '+terminals
})
const t=diagram(tr,'150','19 листов, зажимы 16–19')
const hvbus=diagram(hv,'015_400','7 листов, исполнение 400')
const hvline=diagram(hv,'011_402','7 листов, клеммники 6–7')
const input=diagram(mv,'163','18 листов, зажимы 15–18')
const bus=diagram(mv,'179','16 листов, зажимы 13–16')
const line=diagram(mv,'181','токовые цепи 1, зажимы 6')
const dc={label:'Энергомаш РЗА · ШОТ-01',url:'https://emrza.ru/upload/iblock/b67/hk6v51niy0cn9i43lp17v9ghrzwckfmy.pdf#page=126',detail:'Принципиальная схема · стр. 126'}
const bat={label:'МТ · ШОТ-МТ-1',url:'https://i-mt.net/upload/iblock/bb8/uo2m9p2q3kwjs373ceu1jmr26pj0wft2/SHOT_MT_1_tehnicheskoe_opisanie_resheniya.pdf#page=15',detail:'Включение АБ · структурная схема 1.3'}
const lock={label:'ЭКРА · АСУ ТП',url:'https://ekra.ru/catalogs/docs/EKRA_АСУ%20ТП.pdf#page=12',detail:'Обзор решений · блокировки и управление'}
const ac={label:'Промэнерго · ЩСН',url:'https://promenergozao.ru/images/prom/doc/shsn-i.pdf#page=17',detail:'Принципиальные схемы · приложение Б'}
const meter={label:'2БКТП · ШУ 1',url:'https://etigroup.ru/wp-content/uploads/2021/05/2БКТП-до-1600-кВА-на-КСО-208-610кВ-1.pdf#page=18',detail:'Пример схемы учёта на стороне 0,4 кВ'}
const log={label:'ЭКРА · ШЭ2607 91Х92Х',url:'https://ekra.ru/upload/iblock/19d/'+encodeURIComponent('РЭ на шкаф ШЭ2607 91Х92Х.pdf'),detail:'Руководство по эксплуатации РАС'}
const manuals:Record<string,typeof t>={
 t,tap:t,wall:t,hvbus,hvline,hvvt:hvbus,in:input,auto:input,bus,vt:bus,line,retro:line,dc,bat,log,
 lock,ctrl:{...hvline,detail:'Пример управления выключателем · лист 4'},
 alarm:{...bus,detail:'Пример сигнализации секции · лист 11'},aux:lock,ac,meter
}
export const reference=(id:string)=>manuals[id]
const terminals:Record<string,number>={t:16,tap:16,wall:16,hvline:6,in:15,auto:15,bus:13,vt:13,line:6,retro:6}
export function sourceLinks(id:string){
 const ref=reference(id),first=terminals[id]
 const anchor=(url:string,title:string)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`
 return `<div class="relaySource">${anchor(ref.url,ref.label)}<span>${ref.detail}</span>
  ${first?anchor(ref.url+'#page='+first,'Перейти к зажимам') : ''}</div>`
}
export function sourceNote(id:string){
 switch(id){
  case 't':case 'wall':return 'По листу 1 аналога сверены токовые цепи через SG1 и SG4 к A1. Остальные цепи стенда условны.'
  case 'hvbus':case 'hvline':case 'line':case 'in':case 'retro':
   return 'По листу 1 аналога сверены фазные токовые цепи от X через SG1. Прочие цепи стенда условны.'
  case 'hvvt':return 'По листу 1 аналога сверены основные входы напряжения SG3. Дополнительные перемычки и резисторы в упражнение не входят.'
  case 'tap':return 'В аналоге РПН входит в защиту трансформатора. Для занятия регулирование вынесено в отдельный шкаф.'
  case 'vt':return 'Пример цепей напряжения в составе ШЭ2607 179 на листах 5 и 8.'
  case 'bus':return 'Пример секционного выключателя в комплекте 01, листы 1–4. Нумерация стенда учебная.'
  case 'auto':return 'Пример автоматики ввода с АВР. В игре это отдельный пост.'
  case 'ctrl':case 'alarm':return 'В PDF приведена похожая цепь другого шкафа. Монтаж этого поста учебный.'
  case 'bat':return 'В источнике батарея показана в составе системы питания. На посту собирается цепь контроля АБ.'
  default:return 'Для этого поста нет сверенной заводской распиновки. В журнале показаны только игровые цепи.'
 }
}
