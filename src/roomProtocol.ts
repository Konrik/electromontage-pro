export const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const roomPattern=/^[A-HJ-NP-Z2-9]{12}$/
export const nickname=/^[a-zA-Zа-яА-ЯёЁ0-9_-][a-zA-Zа-яА-ЯёЁ0-9_ -]{0,17}$/
export function protocols(code:string,name:string,secret:string){
 const hex=Array.from(new TextEncoder().encode(name),b=>b.toString(16).padStart(2,'0')).join('')
 return ['em11','r.'+(code||'new'),'n.'+hex,'s.'+secret]
}
