import {createWorld,join,walk,apply,tick,protocol,Input,Snapshot,Action} from './world'
import {SwitchAction,scenario,cold,scenes} from './electric'
import {Op} from './kit'
import {gameMode} from './mode'
import {litMask,loadPaths,matchesPreset,presets} from './flow'
import {restoreBook,saveBook,Service,ticket} from './orders'
import {trainingKit,WireOp} from './wiring'
// Local prediction uses the same fixed-step rules as the authoritative room.
export class Session {
 world=createWorld();id='local';online=false;socket?:WebSocket
 pending:Input[]=[];out:Action[]=[]
 feedback:(msg:string)=>void=()=>{}
 connecting=false
 cloud=false
 names:Record<string,string>={}
 private lastFlush=0
 enterCloud(){
  this.personal=false;this.cloud=true;this.connecting=true;this.online=false
  this.out=[];this.pending=[]
 }
 receive(ws:WebSocket,data:Snapshot&{names:Record<string,string>,error?:string}){
  const {world,id,names,error}=data,p=world.players[id]
  this.pending=this.pending.filter(i=>i.seq>p.seq)
  for(const i of this.pending)walk(p,i,world.door)
  this.socket=ws;this.world=world;this.id=id;this.names=names
  this.connecting=false;this.online=true
  if(error)this.feedback(error)
 }
 mode=gameMode(location)
 vpn=this.mode.vpn
 lab=this.mode.lab
 lighting=this.lab&&location.hash.startsWith('#lighting')
 cabinet=this.lighting?'ЩО-01':'ЩР-01'
 switches=7
 completedLights=0
 exercise=0
 edited=false
 practice=this.mode.practice
 saveKey=this.lighting?'lighting-1.0':this.lab?'test-1.0':this.practice?'practice-1.0':'assembly-1.0'
 personal=this.mode.personal
 get extended(){return this.personal&&!this.practice}
 get me(){return this.world.players[this.id]}
 constructor(){
  const me=join(this.world,this.id)
  if(this.personal){
   if(this.practice){
    Object.assign(this.world,this.lab?scenario(0):trainingKit(),{open:true,door:2.06})
    me.z=-1.23;me.pitch=-.175
   }
   try{
    const raw=localStorage.getItem(this.saveKey)??localStorage.getItem(this.saveKey.replace('-1.0','07'))??(this.lab?null:this.practice?localStorage.getItem('practice05'):localStorage.getItem('assembly05')??localStorage.getItem('assembly03'))
    if(raw){
     const data=JSON.parse(raw)
     restoreBook(this.world,data)
     this.edited=!!data.edited
     if(this.lighting&&Number.isInteger(data.switches)&&data.switches>=0&&data.switches<=7)this.switches=data.switches
     if(this.lighting&&Number.isInteger(data.completedLights))this.completedLights=data.completedLights&((1<<presets.length)-1)
     if(this.lab&&Number.isInteger(data.exercise)&&scenes[data.exercise])this.exercise=data.exercise
    }
   }catch{}
   return
  }
  this.connecting=true
  const ws=this.socket=new WebSocket('ws://'+location.host+'/workshop'+(this.vpn?location.search:''))
  ws.onmessage=e=>{
   const {version,id,world,error}:Snapshot&{error?:string}=JSON.parse(e.data)
   if(version!==protocol)return ws.close()
   if(error)return this.feedback(error)
   const p=world.players[id]
   this.pending=this.pending.filter(i=>i.seq>p.seq)
   for(const i of this.pending)walk(p,i,world.door)
   this.world=world;this.id=id;this.online=true;this.connecting=false
  }
  ws.onclose=(e)=>{
   this.connecting=false
   this.feedback((e.code===1013?'Комната заполнена':'Нет связи с сервером')+' · Автономный режим без сохранения')
   this.online=false;this.world.power=cold();this.world.rev++;this.world.players={[this.id]:this.me}
   this.out=[];this.pending=[]
  }
 }
 update(i:Input){
  if(this.cloud){
   if(!this.online)return
   if(!i.x&&!i.z&&this.me.yaw===i.yaw%(2*Math.PI)&&this.me.pitch===i.pitch){tick(this.world);return}
  }
  apply(this.world,this.id,{kind:'move',input:i},this.extended);tick(this.world)
  if(this.online){
   this.pending.push(i);this.out.push({kind:'move',input:i})
   if(this.pending.length>180)this.socket?.close()
  }
 }
 flush(force=false){
  if(!this.out.length||this.socket?.readyState!==1)return
  const now=performance.now()
  if(this.cloud&&!force&&now-this.lastFlush<110)return
  this.socket.send(JSON.stringify(this.out.splice(0)))
  this.lastFlush=now
 }
 send(a:Service|Op|WireOp|SwitchAction|{kind:'door',revision:number}){
  if(this.connecting)return this.feedback('Подключение к мастерской…')
  if(this.online){this.out.push(a);this.flush(true);return}
  const rev=this.world.rev
  const error=apply(this.world,this.id,a,this.extended)
  if(error)this.feedback(error)
  if(this.personal&&rev!==this.world.rev){if(a.kind!=='switch'&&a.kind!=='reading'&&a.kind!=='accept')this.edited=true;this.save()}
 }
 recordLights(index:number){
  if(!this.lighting||!presets[index])return
  if(!matchesPreset(this.world,litMask(loadPaths(this.world,this.switches)),presets[index].mask))return
  this.completedLights|=1<<index
  this.save()
 }
 toggleZone(index:number){
  if(!this.lighting||![0,1,2].includes(index))return
  this.switches^=1<<index
  this.save()
 }
 private save(){
  try{
   const raw=saveBook(this.world)
   const lights=this.lighting?{switches:this.switches,completedLights:this.completedLights}:{}
   localStorage.setItem(this.saveKey,this.lab?JSON.stringify({...JSON.parse(raw),exercise:this.exercise,edited:this.edited,...lights}):raw)
  }catch{this.feedback('Браузер не разрешил сохранить сборку')}
 }
 loadExercise(i:number){
  if(!this.lab||!scenes[i]||this.world.power.feed)return
  this.exercise=i;this.edited=false
  Object.assign(this.world,scenario(i),{task:ticket(),power:cold()})
  this.world.rev++
  Object.assign(this.me,{bag:{rail:0,screw:0,main:0,single:0,block:0},hand:null})
  this.save()
 }
 toggle(){this.send({kind:'door',revision:this.world.revision})}
}
