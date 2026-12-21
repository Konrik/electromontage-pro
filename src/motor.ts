// Учебный стенд прямого пуска. Инерция, нагрев и пороги условные.
export const lessons=['Пуск и стоп','Потеря питания','Перегрузка','Обрыв самоподхвата']
export const resetLimit=40
export type MotorAction='supply'|'start'|'release'|'stop'|'resume'|'load'|'reset'|'connect'
export function motor(lesson=0){
 return {lesson,step:0,power:false,coil:false,start:false,stop:false,link:lesson!==3,
  line:true,control:true,starter:true,
  overload:false,tripped:false,heat:0,rpm:0}
}
export type Motor=ReturnType<typeof motor>

export function circuit(s:Motor){
 const ready=s.power&&s.control&&!s.stop&&!s.tripped
 return {ready,running:s.coil&&s.line,throughStart:ready&&s.start&&s.starter,throughLink:ready&&s.coil&&s.link,
  canReset:s.tripped&&!s.overload&&s.heat<=resetLimit,
  holding:s.coil&&!s.start&&s.link}
}

// A new press is required after loss of supply, stop or a trip.
function drop(s:Motor){
 s.start=false
 s.coil=false
}
export function operate(s:Motor,action:MotorAction){
 const n=circuit(s)
 switch(action){
  case 'supply':
   if(s.lesson===1&&s.step===1&&n.holding)s.step=2
   s.power=!s.power
   if(!s.power)drop(s)
   else if(s.lesson===1&&s.step===2)s.step=3
   break
  case 'start':
   if(!s.power)return 'Сначала включи ввод QF1.'
   if(s.tripped)return 'Пуск заблокирован. Сработало реле FR1.'
   if(s.stop)return 'Отпусти кнопку «Стоп».'
   if(!s.control)return 'Разрыв цепи управления. Проверь ввод, «Стоп», FR1 и катушку.'
   if(!s.starter)return 'Не подключена ветвь «Пуск».'
   s.start=true
   s.coil=true
   break
  case 'release':
   if(!s.start)break
   s.start=false
   s.coil=n.throughLink
   if(s.lesson===0&&s.coil)s.step=Math.max(1,s.step)
   if(s.lesson===1&&s.coil)s.step=s.step===0?1:s.step===3?4:s.step
   if(s.lesson===2&&s.step===2&&s.coil)s.step=3
   if(s.lesson===3)s.step=s.coil?3:1
   break
  case 'stop':
   if(s.lesson===0&&n.holding&&s.step===1)s.step=2
   s.stop=true
   drop(s)
   break
  case 'resume':
   s.stop=false
   break
  case 'load':
   s.overload=!s.overload
   break
  case 'reset':
   if(!s.tripped)return 'FR1 в норме. Сброс не требуется.'
   if(s.overload)return 'Сначала сними перегрузку.'
   if(!n.canReset)return 'Дай реле остыть до '+resetLimit+' %.'
   s.tripped=false
   if(s.lesson===2&&s.step===1)s.step=2
   break
  case 'connect':
   if(s.link)return 'Связь уже восстановлена.'
   if(s.power)return 'Перед соединением отключи QF1.'
   if(s.step!==1)return 'Сначала проверь, что произойдёт после отпускания «Пуска».'
   s.link=true
   s.step=2
   break
 }
 return ''
}
export function advanceMotor(s:Motor,dt:number){
 const running=s.coil&&s.line
 const target=running?(s.overload?1150:1450):0
 const delta=dt*(running?1050:720)
 s.rpm+=Math.max(-delta,Math.min(delta,target-s.rpm))
 const heatTarget=running?(s.overload?100:32):0
 const rate=s.heat>heatTarget?16:s.overload?22:7
 s.heat+=Math.sign(heatTarget-s.heat)*Math.min(Math.abs(heatTarget-s.heat),rate*dt)
 if(s.heat>=100&&!s.tripped){
  s.tripped=true
  drop(s)
  if(s.lesson===2&&s.step===0)s.step=1
 }
}
export function done(s:Motor){
 return s.step===[2,4,3,3][s.lesson]
}
export function instruction(s:Motor){
 if(done(s))return [
  'Самоподхват проверен. «Стоп» разомкнул цепь катушки KM1.',
  'Питание вернулось без самозапуска. Двигатель запущен вручную.',
  'Защита отключила двигатель. После сброса ты снова запустил M1.',
  'Цепь восстановлена. Контакт 13–14 теперь удерживает KM1.'
 ][s.lesson]
 if(s.tripped)return s.overload?'Сработала защита FR1. Сними перегрузку.':
  s.heat>resetLimit?'Дождись охлаждения FR1 до '+resetLimit+' % и ниже.':'Нажми «Сброс FR1». Двигатель должен остаться выключенным.'
 if(s.lesson===3&&s.step===1)return s.power?'KM1 отпал. Отключи QF1 для восстановления цепи.':
  'На схеме соедини точку X1 с клеммой 13 контакта KM1.1.'
 if(!s.power)return s.lesson===1&&s.step===2?'Верни питание через QF1. Проверь, запустится ли M1 сам.':'Включи вводной автомат QF1 на шкафу или на пульте.'
 if(s.stop)return 'Отпусти «Стоп».'
 if(s.start)return 'Отпусти «Пуск» и посмотри, удержится ли контактор KM1.'
 if(!s.coil)return s.lesson===1&&s.step===3?'Самозапуска нет. Нажми и отпусти «Пуск» ещё раз.':
  'Нажми и отпусти зелёную кнопку «Пуск».'
 return [
  'KM1 удерживается через контакт 13–14. Нажми «Стоп».',
  'Отключи QF1 при работающем двигателе.',
  s.overload?'Следи за нагревом. При 100 % реле FR1 разомкнёт 95–96.':'Включи «Перегрузку» и дождись срабатывания FR1.'
 ][s.lesson]
}
