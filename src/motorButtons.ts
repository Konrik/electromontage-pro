import type {MotorAction} from './motor'

// Capture keeps the release paired with its press even outside the button.
export function momentary(b:HTMLElement,down:MotorAction,up:MotorAction,act:(key:MotorAction)=>void){
 let pointer:number|undefined
 b.onpointerdown=e=>{
  if(e.button!==0||pointer!==undefined)return
  pointer=e.pointerId
  b.setPointerCapture(e.pointerId)
  act(down)
 }
 b.onlostpointercapture=e=>{
  if(e.pointerId!==pointer)return
  pointer=undefined
  act(up)
 }
 b.onkeydown=e=>{
  if(e.key!==' '&&e.key!=='Enter')return
  e.preventDefault()
  if(!e.repeat)act(down)
 }
 b.onkeyup=e=>{
  if(e.key===' '||e.key==='Enter'){e.preventDefault();act(up)}
 }
 b.onblur=()=>{if(pointer===undefined)act(up)}
 b.onclick=e=>{if(e.detail===0){act(down);act(up)}}
}
