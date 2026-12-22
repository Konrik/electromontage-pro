// Pure simulation. Units are metres, seconds and radians. No DOM or rendering.
import {Bag,Kind,Op,Part,kinds,empty,catalog,problem,removalProblem,same} from './kit'
import {Wire,WireOp,editCircuit,touches,drivers} from './wiring'
import {Power,cold,SwitchAction,operate} from './electric'
import {Ticket,ticket,Service,change,orders} from './orders'
import {extension,posts,tableBlocks,cartShift,rackShift,atTable} from './hall'
import {relayBlocks} from './relayPlan'
export const protocol=10, step=1/60, depth=6, width=7, hinge=-.35, front=-2.35
export const layout=[
 [0,-2.565,.7,.43],[-3.38,-3.22,3.55,.91],[3.57,-3.82,3.38,1.03],
 [2.28,-.85,1.02,.58],[-6.32,1.8,.99,3.2],[5.98,2,1.2,3.15],
 [-3.6,5.48,2.4,.85],[3.75,5.36,3.2,.96],[6.36,-1.9,.94,1.82],[2.3,-5.75,.68,.38]
]
export const hallLayout=[
 layout[0],layout[1],[layout[2][0]+rackShift,...layout[2].slice(1)],
 [layout[3][0]+cartShift,...layout[3].slice(1)],layout[4],layout[6],layout[7],layout[9],
 [posts.motor.x,posts.motor.z,2.62,1.2],[posts.sopt.x,posts.sopt.z,1.91,.97],
 ...tableBlocks,...relayBlocks
]
export type Player={x:number,z:number,yaw:number,pitch:number,seq:number,bag:Bag,hand:Kind|null}
export type World={task:Ticket,best:number[],power:Power,players:Record<string,Player>,door:number,open:boolean,revision:number,parts:Part[],wires:Wire[],rev:number}
export type Input={x:number,z:number,yaw:number,pitch:number,seq:number,fast:boolean}
export type Action={kind:'move',input:Input}|{kind:'door',revision:number}|Op|WireOp|SwitchAction|Service
export type Snapshot={version:number,id:string,world:World}
export function createWorld():World{return {task:ticket(),best:orders.map(()=>0),power:cold(),players:{},door:0,open:false,revision:0,parts:[],wires:[],rev:0}}
export function join(w:World,id:string){
 const slot=[0,1,2,3].find(k=>!Object.values(w.players).some(p=>Math.hypot(p.x-[0,1.35,-1.35,0][k],p.z-(k===3?3.7:2.22))<.55))??0
 return w.players[id]={x:[0,1.35,-1.35,0][slot%4],z:slot%4===3?3.7:2.22,yaw:0,pitch:-.106,seq:0,bag:empty(),hand:null}
}
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b))
function doorHit(x:number,z:number,angle:number){
 const dx=x-hinge,dz=z-front,c=Math.cos(angle),s=Math.sin(angle)
 const t=clamp(dx*c+dz*s,0,-2*hinge)
 return Math.hypot(dx-t*c,dz-t*s)<.30
}
export function blocked(x:number,z:number,angle:number,extended=false){
 return x<.35-width||x>width+(extended?extension:0)-.35||Math.abs(z)>depth-.34||(extended?hallLayout:layout).some(([a,b,w,d])=>
 Math.abs(x-a)<w/2+.27&&Math.abs(z-b)<d/2+.27)||doorHit(x,z,angle)
}
export function walk(p:Player,i:Input,door:number,extended=false){
 if(![i.x,i.z,i.yaw,i.pitch].every(Number.isFinite)||i.seq!==p.seq+1||Math.abs(i.x)>1||Math.abs(i.z)>1)return
 p.yaw=i.yaw%(2*Math.PI);p.pitch=clamp(i.pitch,-1.48,1.48);p.seq=i.seq
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),v=step*(i.fast?4:2.25)/Math.max(1,Math.hypot(i.x,i.z))
 const x=p.x+(i.x*c+i.z*s)*v,z=p.z+(i.z*c-i.x*s)*v
 if(!blocked(x,p.z,door,extended))p.x=x
 if(!blocked(p.x,z,door,extended))p.z=z
}
export function reachable(p:Player){
 const dx=-p.x,dz=front-p.z,d=Math.hypot(dx,dz)
 return p.z>front-.04&&d<2.6&&(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))>d*.62&&p.pitch<.38
}
export function bench(p:Player,extended=false){
 if(extended&&atTable(p,'main'))return true
 const dx=-3.16-p.x,dz=-3.04-p.z,d=Math.hypot(dx,dz)
 return p.z>-2.88&&d<=2.45&&(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))>d*.48
}
export const canBuild=(w:World,p:Player)=>reachable(p)&&w.open&&w.door>=2
// Each piece is either in someone's bag, installed or on the bench.
// Departing players automatically return all loose pieces.
export function stock(w:World){
 const b=empty()
 for(const k of kinds){
  b[k]=catalog[k].qty-w.parts.filter(p=>p.kind===k).length
  for(const p of Object.values(w.players))b[k]-=p.bag[k]
 }
 return b
}
export function apply(w:World,id:string,a:Action,extended=false):string{
 const p=w.players[id];if(!p||!a)return 'Нет игрока'
 switch(a.kind){
  case 'move': if(a.input)walk(p,a.input,w.door,extended);break
  case 'door':
   if(!reachable(p)||a.revision!==w.revision)return 'Проверь положение двери'
   w.open=!w.open;w.revision++;break
  case 'hold':
   if(a.item!==null&&(!kinds.includes(a.item)||!p.bag[a.item]))return 'Детали нет в инвентаре'
   p.hand=a.item;break
  case 'take':
  case 'return':{
   if(!bench(p,extended))return 'Подойди к верстаку с комплектом'
   const from=a.kind==='take'?stock(w):p.bag,sign=a.kind==='take'?1:-1
   let count=0
   for(const k of kinds){
    const n=a.item==='all'?from[k]:a.item===k?Math.min(from[k],1):0
    p.bag[k]+=n*sign;count+=n
    if(n&&sign===1&&(a.item!=='all'||!p.hand))p.hand=k
   }
   if(!count)return sign===1?'Все такие детали уже взяты':'В инвентаре нет этих деталей'
   break
  }
  case 'order':
  case 'reading':
  case 'accept':{
   const error=change(w,id,a,canBuild(w,p))
   if(error)return error
   w.rev++;break
  }
  case 'switch':{
   if(!canBuild(w,p))return 'Подойди к открытому шкафу'
   if(w.rev!==a.rev)return 'Состояние щита изменилось'
   const previous=w.power.trip
   const error=operate(w,a.index)
   if(error)return error
   if(!w.task.result&&previous<0&&w.power.trip>=0)w.task.trips++
   w.rev++;break
  }
  case 'cut':
  case 'finish':
  case 'discard':{
   if(!canBuild(w,p))return 'Подойди к открытому шкафу'
   if(w.power.feed)return 'Сними питание на вкладке «Испытания»'
   if(w.rev!==a.rev)return 'Сборка изменилась. Повтори действие'
   const error=editCircuit(w,a)
   if(error)return error
   if(a.kind==='discard')w.task.waste++
   w.rev++
   break
  }
  case 'install':
  case 'remove':{
   if(!canBuild(w,p))return 'Подойди к открытому шкафу'
   if(w.power.feed)return 'Сними питание на вкладке «Испытания»'
   if(w.rev!==a.rev)return 'Сборка изменилась. Выбери место ещё раз'
   const install=a.kind==='install',part=a.part
   const error=install?problem(w.parts,part):removalProblem(w.parts,part)
   if(error)return error
   const {kind,row,at}=part
   if(kind==='screw'&&(!a.tool||!drivers(a.tool)))return 'Возьми отвёртку или шуруповёрт'
   if(!install&&w.wires.some(cable=>touches(cable,part)))return 'Сначала отсоедини провод во вкладке «Проводка»'
   if(install){
    if(!p.bag[kind])return 'Сначала возьми деталь на верстаке'
    p.bag[kind]--;w.parts.push({kind,row,at})
   }else{
    p.bag[kind]++;w.parts.splice(w.parts.findIndex(q=>same(q,part)),1)
   }
   p.hand=kind;w.rev++;break
  }
  default:return 'Неизвестная команда'
 }
 if(['cut','discard','finish','install','remove'].includes(a.kind)){
  w.task.reads=0;w.task.result=0;w.task.team=0
 }
 if(!w.task.result&&['reading','take','install','switch','cut','finish','remove','discard'].includes(a.kind))w.task.running=true
 if(p.hand&&!p.bag[p.hand])p.hand=null
 return ''
}
export function tick(w:World){
 if(w.task.running&&Object.keys(w.players).length)w.task.elapsed++
 const angle=clamp(w.door+(w.open?1:-1)*step*2.35,0,2.06)
 if(angle!==w.door&&!Object.values(w.players).some(p=>doorHit(p.x,p.z,angle)))w.door=angle
}
