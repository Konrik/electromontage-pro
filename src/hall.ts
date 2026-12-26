// Floor plan in metres. Network rooms retain their original collision map.
export const extension=30
export const rackShift=10.4,cartShift=11.3
export const benchWidth=1.44,benchDepth=.76
// The wall box stays behind the walkable boundary in both versions of the hall.
export const corner={x:-5.51,y:1.49,z:-5.8}
export function atCorner(p:{x:number;z:number;yaw:number;pitch:number}){
 const dx=p.x-corner.x,dz=p.z-corner.z,d=Math.hypot(dx,dz)
 return dz>0&&d<1.95&&Math.abs(p.pitch)<1.1&&dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)>d*.72
}
export const printClip={x:.354,y:1.704,z:-.305,width:.39,height:.47}
export const posts={
 main:{name:'ЩР-01',number:'01',x:0,z:-2.565,desk:1.17,benchZ:-2.95,stop:-1.23},
 motor:{name:'ШУД-01',number:'02',x:5.25,z:-3.05,desk:3.05,benchZ:-2.95,stop:-1.01,height:1.804,scale:.74},
 sopt:{name:'СОПТ-01',number:'03',x:10.25,z:-3.05,desk:8.16,benchZ:-2.95,stop:-.59,height:1.08,scale:.93}
}
export type Post=keyof typeof posts
export const tables=Object.keys(posts) as Post[]
export const tableBlocks=tables.map(k=>[posts[k].desk,posts[k].benchZ,benchWidth,benchDepth])
export function atTable(p:{x:number;z:number;yaw:number},key:Post){
 const {desk,benchZ}=posts[key],dx=desk-p.x,dz=benchZ-p.z,d=Math.hypot(dx,dz)
 return dz<-.36&&Math.abs(dx)<1.3&&d<2.15&&(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))>d*.82
}
