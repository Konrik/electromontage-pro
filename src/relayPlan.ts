// Training stands based on the model designations on i-mt.net/products/shkafy-rza/.
// The signals and links describe this game, not factory secondary diagrams.
type Row=[id:string,name:string,title:string,device:string,input:string,event:string,result:string,kind:Kind]
type Kind='protect'|'voltage'|'control'|'alarm'|'meter'|'power'|'battery'|'recorder'
export type Section={
 code:string;title:string;ink:string;x:number;side:1|-1
 rows:Row[];links:[string,string,string,'block'?][]
}
export const sections:Section[]=[
 {code:'А',title:'Трансформатор Т1',ink:'#54dbcf',x:16.9,side:1,
  rows:[
   ['t','ШТ-МТ','Защита трансформатора','ОЗТ','Токи Т1','Небаланс Т1','Отключение Т1','protect'],
   ['tap','ШРКТ-МТ','Регулирование напряжения','АРКТ','Напряжение Т1','Снижение U','Команда РПН','control']
  ],links:[['t','tap','Запрет РПН при срабатывании защиты Т1','block']]},
 {code:'Б',title:'Присоединения 110–220 кВ',ink:'#ffbc64',x:21.9,side:1,
  rows:[
   ['hvvt','ШТН-МТ','Шинный ТН · ВН','ТН-ВН','U шин ВН','Потеря U шин','Нет U на шинах','voltage'],
   ['hvbus','ШСВ-МТ','Секционный выключатель · ВН','СВ-ВН','Ток секции ВН','КЗ на секции','Отключение СВ','protect'],
   ['hvline','ШЗЛ-МТ','Защита линии · ВН','ВЛ-ВН','Линия ВН','КЗ на линии ВН','Отключение ВЛ','protect']
  ],links:[['hvvt','hvbus','Нет напряжения · запрет включения СВ','block'],['hvvt','hvline','Потеря цепей U · сигнал в защиту линии']]},
 {code:'В',title:'Присоединения 6–35 кВ',ink:'#8ec2ff',x:28,side:1,
  rows:[
   ['in','ШВВ-МТ','Вводной выключатель','ВВ','Ввод 1','Защита ввода','Отключение ВВ','protect'],
   ['auto','ШАВР-МТ','Ввод резерва','АВР','Ввод 1 / 2','Отказ ввода 1','Запрос резерва','control'],
   ['bus','ШСВ-МТ','Секционный выключатель · СН','СВ-СН','Секция 2','КЗ на секции 2','Отключение СВ','protect'],
   ['vt','ШТН-МТ','Шинный ТН · СН','ТН-СН','Шины 1','Потеря U секции','Нет U секции 1','voltage'],
   ['line','ШЗЛ-МТ','Защита отходящей линии','ВЛ-СН','Фидер 1','КЗ на фидере','Отключение фидера','protect']
  ],links:[['in','auto','Положение вводного выключателя'],['vt','auto','Контроль напряжения секции 1'],['auto','bus','Запрос на включение СВ'],['line','bus','Сигнал резервирования защиты']]},
 {code:'Г',title:'Управление и сигнализация',ink:'#cbabff',x:16.9,side:-1,
  rows:[
   ['lock','ШОБ-МТ','Оперативная блокировка','ОБ','Положение аппарата','Запрет операции','Блокировка','alarm'],
   ['ctrl','ШУ-МТ','Управление с мнемосхемой','ПЛК','Ключ управления','Поворот ключа','Запрос включения','control'],
   ['alarm','ШЦС-МТ','Центральная сигнализация','ЦС','Сбор сигналов','Аварийный контакт','Общая тревога','alarm'],
   ['log','ШРАС-МТ','Регистрация аварий','РАС','Вход пуска','Пуск записи','Запись события','recorder'],
   ['aux','ШЭ-МТ','Общеподстанционная автоматика','АВТ','Дискретный вход','Смена состояния','Выход автоматики','control']
  ],links:[['lock','ctrl','Запрет команды управления','block'],['ctrl','alarm','Сигнал положения аппарата'],['aux','alarm','Сигнал автоматики'],['alarm','log','Пуск регистратора по тревоге']]},
 {code:'Д',title:'Питание и учёт',ink:'#a7dc76',x:25,side:-1,
  rows:[
   ['meter','ШУЭ-МТ','Учёт электроэнергии','УЧЁТ','Импульсы счётчика','Пакет импульсов','Учтена энергия','meter'],
   ['ac','ЩСН-МТ','Собственные нужды','СН','Сеть СН','Потеря сети СН','Нет питания СН','power'],
   ['dc','ШОТ-МТ','Оперативный ток','DC','Ввод ЗПУ','Отказ ЗПУ','Запрос резерва АБ','power'],
   ['bat','ШАБ-МТ','Аккумуляторная батарея','АБ','Контроль АБ','Разряд АБ','Сигнал разряда','battery']
  ],links:[['ac','meter','Контроль нагрузки собственных нужд'],['ac','dc','Исчезновение питания ЗПУ'],['bat','dc','Состояние батареи на шинах DC']]},
 {code:'Е',title:'Навесной и ретрофит',ink:'#ff9381',x:32,side:-1,
  rows:[
   ['wall','Навесной','Защита двухобмоточного Т2','ОЗТ-2','Токи Т2','Небаланс Т2','Отключение Т2','protect'],
   ['retro','Ретрофит','Замена релейного отсека','БЗП','Ячейка КРУ','КЗ в ячейке','Защита ячейки','protect']
  ],links:[]}
]
export const spacing=1.12
let serial=4
export const relayPosts=sections.flatMap(section=>section.rows.map(([id,name,title,device,input,event,result,kind],i)=>{
 const {side,x}=section
 return {id,name,title,device,input,event,result,kind,section,number:String(serial++).padStart(2,'0'),
  x:x+1.55+i*spacing,z:-side*3.55,desk:x,side}
}))
export type RelayPost=typeof relayPosts[number]
export type RelayTarget={post:RelayPost;desk:boolean}
export const postById=(id:string)=>relayPosts.find(p=>p.id===id)!
export const relayName=(p:RelayPost)=>p.section.code+p.number+' · '+p.name
export const relayStop=({post:p,desk}:RelayTarget)=>({x:desk?p.desk:p.x,z:p.z+p.side*(desk?1.72:2.81)})
export const relayBlocks=[
 ...sections.map(s=>[s.x,-s.side*3.55,1.46,.8]),
 ...relayPosts.map(p=>[p.x,p.z,1.01,.84])
]
export function nearRelay(p:{x:number;z:number;yaw:number}):RelayTarget|undefined{
 let best:RelayTarget|undefined,distance=Infinity
 for(const post of relayPosts){
  const dz=p.z-post.z
  if(dz*post.side<.5||dz*post.side>2.86||Math.cos(p.yaw)*post.side<.45)continue
  const aim=p.x-Math.tan(p.yaw)*dz
  for(const desk of [false,true]){
   const x=desk?post.desk:post.x,d=Math.abs(x-aim)
   if(d<distance&&d<(desk?.78:spacing/2)&&Math.abs(x-p.x)<1.85){
    distance=d;best={post,desk}
   }
  }
 }
 return best
}
