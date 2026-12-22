import type {Workshop} from './mountDesk'
import {tag} from './mountKit'
import {RelayPost,relayName,postById} from './relayPlan'
import {groupCheck,readRelay,relayKits,signalState,storeKey,branchNames,testLink,Link} from './relayKit'
import {relayModel} from './relayModel'

export function relayWorkshop(p:RelayPost):Workshop{
 const kit=relayKits[p.id],{leads}=kit
 return {
  name:relayName(p),hash:'relay',relay:p,storage:storeKey(p),kit,
  cameras:[['Терминал',0,.527,2.07],['Весь шкаф',0,0,1.1],['Зажимы',0,-.52,2.28]],
  branch:i=>branchNames[leads[i].branch],
  groups:branchNames.map((name,i)=>({name,first:leads.findIndex(w=>w.branch===i)})),
  controls:`<div class="dcTelemetry"><small>${p.device} · ${p.section.title}</small><b id="dcMode"></b><div id="loadState"></div></div>
   <div class="relayKeys"><button id="relayPower">Ввод QF1</button><button id="relayEvent">${p.event}</button>
   <button id="relayReset">Сброс события</button><button id="relayOff">Обесточить</button></div>
   <h2>Сверка монтажа</h2><div id="driveCheck"></div><div id="relayLinks"></div><p id="relayReceipt"></p>`,
  create({canvas,testing,btn,el,build,text,inspect,tell}){
   const view=relayModel(canvas,p,toggle)
   let on=false,pulse=false,stamp=''
   let link:Link|undefined
   const local=(q:RelayPost)=>q===p?build():readRelay(q)
   function reset(){pulse=false;link=undefined}
   function toggle(){
    if(!testing())return
    if(!build().mounted.includes('QF1'))return tell('Поставь QF1')
    on=!on;reset()
   }
   btn('relayPower').onclick=toggle
   btn('relayOff').onclick=()=>{on=false;reset()}
   btn('relayEvent').onclick=()=>{pulse=true}
   btn('relayReset').onclick=reset
   function prepare(){
    on=false;reset();stamp=''
    view.indicator(false,false,false)
    const state=signalState(p,build(),false,false)
    const check=el('driveCheck')
    check.replaceChildren()
    function row(name:string,id:number){
     const b=document.createElement('button')
     b.disabled=id<0
     b.innerHTML='<span>'+name+'</span><b>'+(id<0?'✓':tag(id)+' →')+'</b>'
     b.onclick=()=>inspect(id)
     check.append(b)
    }
    state.missing.forEach((id,i)=>row(branchNames[i],id))
    row('Бирки, цвет, сечение',state.review[0]??-1)
   }
   prepare()
   return {view,prepare,locked:()=>on?'Сначала обесточь стенд':'',
    tick(loom,flow){
     const key=[on,pulse,flow,link?.a,link?.b].join()
     if(key===stamp)return
     stamp=key
     const transit=link&&testLink(link,local(postById(link.a)),local(postById(link.b)))
     const n=signalState(p,build(),on,pulse||!!(transit&&link?.a===p.id&&transit.sent))
     view.indicator(on,n.powered,n.output)
     btn('relayPower').setAttribute('aria-pressed',String(on))
     btn('relayEvent').disabled=!n.received||pulse||!!link
     btn('relayReset').disabled=!pulse&&!link
     btn('dcFlow').setAttribute('aria-pressed',String(flow))
     text('dcMode',n.output?p.result:!on?'Ввод отключён':!n.powered?'Разрыв питания':!n.received?'Разрыв входа':pulse?'Разрыв выхода':'Готов к событию')
     text('loadState','A1 '+(n.powered?'в работе':'отключён')+'   ·   HL1 '+(n.output?'горит':'погашен'))
     text('dcMission',!n.ready?'Сними питание и выбери строку со стрелкой для проверки.':!on?'Включи QF1.':!pulse?'Подай тестовый сигнал «'+p.event+'».':'✓ Реакция получена. Сбрось событие и отключи питание.')
     const links=el('relayLinks')
     links.replaceChildren()
     text('relayReceipt','')
     for(const l of groupCheck(p,local).filter(l=>l.a===p.id||l.b===p.id)){
      const b=document.createElement('button')
      b.disabled=!l.pass||!on||pulse||!!link
      b.textContent=(l.pass?'Проверить ':'Собери ')+relayName(postById(l.a))+' → '+relayName(postById(l.b))
      b.onclick=()=>link=l
      links.append(b)
     }
     if(transit&&link){
      text('dcMode',transit.blocked?'Команда заблокирована':transit.echo?'Сигнал принят':'Нет связи')
      text('dcMission',link.label+' · Для нового опыта нажми «Сброс события».')
      text('relayReceipt',relayName(postById(link.a))+' → '+relayName(postById(link.b))+' · '+(transit.received?link.label:'Проверь сборку обоих постов'))
     }
     loom.light(i=>{
      const {branch,ac}=leads[i]
      if(!flow||![n.powered,n.received,n.output][branch])return 0
      if(ac)return 2
      if(branch===0)return i>=2?-1:1
      return branch===1&&(i-4)%4>=2?-1:1
     })
    }
   }
  }
 }
}
