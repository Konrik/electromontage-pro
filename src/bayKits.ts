import {atBay,Bay} from './guide'
import {bench,Player} from './world'
import {atTable} from './hall'

// A personal workshop has one reusable case per job. It includes the remaining
// hardware, wire stock and tools. Installed pieces live only in the panel save.
export type CasePlace='bench'|'bag'|'bay'
export const jobs:Bay[]=['motor','sopt']
export class BayKits{
 places:Record<Bay,CasePlace>={motor:'bench',sopt:'bench'}
 selected:Bay='motor'
 get carrying(){return jobs.filter(id=>this.places[id]==='bag')}
 get hand():Bay|undefined{
  return this.places[this.selected]==='bag'?this.selected:this.carrying[0]
 }
 get destination(){
  return this.places[this.selected]==='bench'?'bench':this.selected
 }
 transfer(p:Player,id:Bay,next:CasePlace){
  const prev=this.places[id]
  if(prev===next)return false
  if(prev==='bench'||next==='bench'){
   if(!(bench(p)||atTable(p,id))||prev==='bay'||next==='bay')return false
  }else if(!atBay(p,id))return false
  this.places[id]=next;this.selected=id
  return true
 }
}
