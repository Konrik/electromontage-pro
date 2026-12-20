import {Board,Network,neutral,solve} from './electric'
import {Wire,complete,dest,done} from './wiring'

export const zones=['Верстак','Проход','Склад']
export const presets=[
 {name:'Дежурный свет',mask:2},
 {name:'Работа у верстака',mask:3},
 {name:'Приёмка на складе',mask:6},
 {name:'Полная смена',mask:7}
]
export type Path={phase:number;output:number;leads:Wire[]}

// Each socket takes one wire. Walk back from each load through the actual
// destinations, including links to breakers other than the planned one.
// The return from the simulated load to XT4 is internal, not a seventh lead.
export function loadPaths(board:Board,switches=7,net:Network=solve(board)){
 const paths:Path[]=[]
 if(net.fault!==-1||net.phases[neutral]!==0)return paths
 for(const [output,phase] of net.lamps.entries()){
  if(phase<=0||!(switches&(1<<output)))continue
  const leads:Wire[]=[]
  let target=output
  while(leads.length<board.wires.length){
   const wire=board.wires.find(w=>dest(w)===target&&complete(w))
   if(!wire||net.phases[wire.id]!==phase)break
   leads.unshift(wire)
   if(wire.id>=3){
    paths.push({phase,output,leads})
    break
   }
   target=3+wire.id
  }
 }
 return paths
}
export function litMask(paths:Path[]){
 return paths.reduce((mask,p)=>mask|(1<<p.output),0)
}
export function matchesPreset(board:Board,mask:number,target:number){
 return mask===target&&done(board)&&board.power.trip<0&&board.power.closed.every(Boolean)&&
  solve(board).lamps.every((phase,i)=>phase===i+1)
}
