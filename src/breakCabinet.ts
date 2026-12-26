import * as T from 'three'
import {corner} from './hall'

// The door and its player are local, including when other players share the room.
export function breakCabinet(lid:T.Group,screen:T.MeshBasicMaterial){
 const bar=document.querySelector<HTMLDialogElement>('#breakBar')!
 const film=bar.querySelector('video')!,meter=bar.querySelector('i')!
 const speaker=bar.querySelector<HTMLButtonElement>('[data-sound]')!
 const status=bar.querySelector<HTMLElement>('[role=status]')!
 const hud=document.getElementById('hud')!
 let progress=0,dirty=false
 const front=new T.Quaternion(),focus=new T.Vector3()
 film.volume=.65
 function mute(off:boolean){
  film.muted=off
  speaker.textContent=off?'Включить звук':'Выключить звук'
 }
 mute(false)
 speaker.onclick=()=>mute(!film.muted)
 film.onloadeddata=()=>{
  if(!screen.map){
   screen.map=new T.VideoTexture(film)
   screen.map.colorSpace=T.SRGBColorSpace
   screen.color.setHex(0xffffff)
   screen.needsUpdate=true
  }
  dirty=true
 }
 film.ontimeupdate=()=>{
  meter.style.transform='scaleX('+(film.currentTime/film.duration||0)+')'
 }
 film.onended=()=>{dirty=true}
 function play(){
  status.textContent=''
  film.currentTime=0
  film.play().catch(error=>{
   if(bar.open&&error.name!=='AbortError')status.textContent=film.error?'Браузер не смог открыть ролик':'Нажми «Повторить» для запуска'
  })
 }
 function close(){
  if(!bar.open)return
  film.pause()
  bar.close()
  hud.hidden=false
 }
 bar.querySelector<HTMLButtonElement>('[data-replay]')!.onclick=play
 bar.querySelector<HTMLButtonElement>('[data-close]')!.onclick=close
 bar.oncancel=e=>{e.preventDefault();close()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()})
 return {
  get active(){return bar.open},
  get muted(){return film.muted},
  mute,close,
  open(){
   hud.hidden=true
   bar.showModal()
   play()
  },
  frame(dt:number,camera:T.PerspectiveCamera){
   if(!bar.open&&!progress)return false
   // Reapply the close-up over the normal view, without moving the player.
   const before=progress
   progress=T.MathUtils.clamp(progress+(bar.open?1:-1)*dt/.52,0,1)
   const t=T.MathUtils.smoothstep(progress,0,1)
   lid.rotation.y=2.86*t
   const offset=T.MathUtils.clamp((camera.aspect-.82)*.47,0,.265)
   focus.set(corner.x+offset,corner.y+.024,corner.z+Math.max(.83,.65/camera.aspect))
   camera.position.lerp(focus,t)
   camera.quaternion.slerp(front,t)
   const draw=before!==progress||dirty||!film.paused
   dirty=false
   return draw
  }
 }
}
