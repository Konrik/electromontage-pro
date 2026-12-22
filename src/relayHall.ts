import * as T from 'three'
import {relayPosts,relayName,sections,spacing} from './relayPlan'
type Surface=number|T.Material
type Tools={
 b:(x:number,y:number,z:number,w:number,h:number,d:number,c:Surface,rz?:number)=>void
 cyl:(x:number,y:number,z:number,r:number,h:number,c:Surface,axis?:string)=>void
 face:(x:number,y:number,z:number,w:number,h:number,m:T.Material,ry?:number)=>void
 floor:(x:number,y:number,z:number,w:number,d:number,m:T.Material,rot?:number)=>void
 sign:(text:string,bg:string,ink:string,ratio:number)=>T.Material
 paint:(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void)=>T.CanvasTexture
 stripe:T.Material;glow:T.Material
}
const dark=0x192d38,metal=0x62747a,alloy=0xbfcacc,white=0xe3e8e5,amber=0xffbc33
export function buildRelayHall({b,cyl,face,floor,sign,paint,stripe,glow}:Tools){
 // Sign faces, handles and controls look towards the central aisle in both rows.
 const screen=new T.MeshBasicMaterial({map:paint(256,128,g=>{
  g.fillStyle='#102f3c';g.fillRect(0,0,256,128)
  g.fillStyle='#1c5261';for(let i=0;i<256;i+=16)g.fillRect(i,0,1,128)
  for(let i=0;i<128;i+=16)g.fillRect(0,i,256,1)
  for(let i=0;i<3;i++){
   g.strokeStyle=['#7bffd5','#f2c572','#82ccff'][i];g.lineWidth=2;g.beginPath()
   for(let x=0;x<=256;x++)g.lineTo(x,64+Math.sin(x/20+i*2.094)*35)
   g.stroke()
  }
 })})
 const battery=new T.MeshBasicMaterial({map:paint(256,128,g=>{
  g.fillStyle='#102c36';g.fillRect(0,0,256,128)
  g.fillStyle='#90f5c6';g.font='bold 31px Consolas';g.fillText('DC   /   АБ',24,43)
  g.strokeStyle='#bcecdf';g.lineWidth=4;g.strokeRect(25,59,193,45)
  g.fillRect(220,68,12,26)
  for(let j=0;j<5;j++)g.fillRect(32+j*31,66,26,31)
 })})
 const meter=new T.MeshBasicMaterial({map:paint(256,128,g=>{
  g.fillStyle='#b2c9b8';g.fillRect(0,0,256,128)
  g.fillStyle='#162d31';g.font='bold 51px Consolas';g.fillText('00000.00',12,62)
  g.font='bold 31px Arial';g.fillText('Σ   кВт·ч',71,108)
 })})
 const digital=new T.MeshBasicMaterial({map:paint(256,128,g=>{
  g.fillStyle='#112a36';g.fillRect(0,0,256,128)
  g.strokeStyle='#74eecc';g.lineWidth=5;g.beginPath()
  for(let j=0;j<3;j++){
   const y=20+39*j,x=78+j*41
   g.moveTo(16,y);g.lineTo(x,y);g.lineTo(x,y+23);g.lineTo(239,y+23)
  }
  g.stroke()
 })})
 for(const s of [-1,1]){
  b(26,.002,s*.81,20,.003,.065,amber)
  for(let i=0;i<10;i++)b(17+i*2,.002,s*.637,.475,.003,.028,white)
  for(let i=0;i<3;i++)b(15.45+i*.24,.003,.89+s*.143,.366,.004,.065,amber)
 }
 for(let x=17;x<37;x+=4)for(const s of [-1,1]){
  for(const y of [3.94,4.02])b(x,y,s*3.6,4,.026,.34,metal)
  for(let i=0;i<14;i++)b(x-1.92+i*.28,3.98,s*3.6,.045,.072,.37,metal)
 }
 for(const section of sections){
  const {x,side:s,ink,code,title}=section,z=-s*3.55,rot=s===1?0:Math.PI
  const color=parseInt(ink.slice(1),16),row=relayPosts.filter(p=>p.section===section)
  const left=x-.85,right=row.at(-1)!.x+.62,mid=(left+right)/2,len=right-left
  const label=code+'    /    '+title.toUpperCase()
  for(const u of [left,right])b(u,.003,z+s*.62,.057,.004,3.31,color)
  for(const v of [z-s*1.03,z+s*2.27])b(mid,.003,v,len,.004,.055,color)
  for(const u of [left+.42,right-.42])floor(u,.006,z+s*2.27,.83,.105,stripe)
  for(const dx of [-1.58,1.58])cyl(mid+dx,3.93,z,.014,2.35,metal)
  b(mid,2.77,z,3.78,.42,.084,dark)
  b(mid,2.548,z,3.78,.036,.084,color)
  for(const dir of [1,-1])face(mid,2.776,z+dir*.044,3.73,.395,sign(label,'#122733',ink,9.4),dir>0?0:Math.PI)
  // Tools and individually marked cases on the group's issue bench.
  for(const d of [-1,1])for(const k of [-1,1])b(x+d*.65,.46,z+k*.305,.064,.92,.066,metal)
  b(x,.89,z,1.46,.086,.8,0xbf9061)
  b(x,.444,z,1.29,.707,.617,dark)
  for(let j=0;j<4;j++){
   b(x,.19+j*.167,z+s*.316,1.21,.151,.032,j?metal:color)
   b(x,.22+j*.167,z+s*.34,.62,.021,.028,dark)
  }
  b(x,1.477,z-s*.318,1.438,1.063,.063,dark)
  b(x,2.011,z-s*.21,1.46,.053,.28,metal)
  b(x,1.975,z-s*.208,1.37,.014,.171,glow)
  face(x,1.816,z-s*.279,1.29,.173,sign(code+'   /   КОМПЛЕКТЫ','#112a38',ink,7),rot)
  for(let j=0;j<6;j++){
   const u=x+s*(j*.117-.574)
   cyl(u,1.485,z-s*.208,.012,.34,alloy)
   cyl(u,1.348,z-s*.208,.033,.163,j%2?0xdb5a28:0x2d9caa)
  }
  b(x-s*.28,1.442,z-s*.233,.772,.04,.073,metal)
  const drawing=new T.MeshBasicMaterial({map:paint(256,320,g=>{
   g.fillStyle='#f0efe5';g.fillRect(0,0,256,320)
   g.strokeStyle=g.fillStyle='#144052';g.lineWidth=3;g.strokeRect(10,10,236,300)
   g.font='bold 24px Arial';g.fillText('РЗА    /    '+code,32,48)
   for(let j=0;j<4;j++){
    const y=82+j*42
    g.strokeRect(35,y,49,24);g.strokeRect(171,y,48,24)
    g.fillRect(84,y+10,87,3);g.fillRect(127,y+5,3,14)
   }
   g.font='bold 22px Arial';g.fillText('B   /   СХЕМЫ',33,287)
  })})
  face(x+s*.397,1.436,z-s*.26,.392,.487,drawing,rot)
  for(const [j,p] of row.entries()){
   const cx=p.x,wall=p.id==='wall',retro=p.id==='retro'
   const base=wall?.755:retro?.38:.127,top=retro?1.906:2.24,cy=(base+top)/2,h=top-base
   const w=wall?.846:.982
   if(wall||retro){
    for(const dx of [-.28,.28])b(cx+dx,1.096,z-s*.29,.071,2.19,.083,metal)
    b(cx,.06,z,.988,.12,.8,dark)
   }else b(cx,.067,z,.963,.134,.746,dark)
   b(cx,cy,z,w,h,.716,retro?metal:alloy)
   b(cx,cy,z+s*.361,w-.054,h-.041,.023,dark)
   b(cx,cy,z+s*.382,w-.075,h-.064,.031,white)
   const front=z+s*.403
   b(cx,top-.133,front,w-.081,.142,.017,color)
   face(cx,top-.133,front+s*.01,w-.092,.122,sign(relayName(p),ink,'#102332',7.5),rot)
   for(let k=0;k<3;k++)b(cx-s*(w/2-.024),base+.22+k*(h-.44)/2,front,.031,.113,.04,metal)
   b(cx+s*(w/2-.107),cy-.03,front,.044,.224,.055,dark)
   for(let k=0;k<5;k++)b(cx,base+.092+k*.026,front,.494,.01,.009,metal)
   for(let k=0;k<4;k++){
    cyl(cx+s*(k-1.5)*.137,top-.294,front,.029,.033,dark,'z')
    cyl(cx+s*(k-1.5)*.137,top-.294,front+s*.021,.02,.021,[0x289776,0xfeaa27,0xbd402a,0x53bde5][k],'z')
   }
   const module=(dx:number,y:number,width:number)=>{
    const u=cx+dx*s
    b(u,y,front,width,.275,.046,dark)
    b(u,y,front+s*.025,width-.032,.238,.018,metal)
    const display=p.id==='bat'||p.id==='dc'?battery:p.kind==='meter'?meter:
     ['alarm','recorder','control'].includes(p.kind)?digital:screen
    face(u-width*.135*s,y+.012,front+s*.036,width*.512,.142,display,rot)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)b(u+width*(.196+.079*i)*s,y+.060-.046*j,front+s*.042,.019,.02,.012,j===2?color:white)
   }
   const y=top-.557
   const double=['meter','voltage','power'].includes(p.kind)
   if(double){module(-.166,y,.311);module(.166,y,.311)}
   else module(0,y,.585)
   face(cx,y-.21,front+s*.009,w-.254,.075,sign(p.device+'    /    '+p.number,'#31424a','#ffffff',7),rot)
   if(p.id==='t'||p.kind==='recorder'||p.kind==='meter')module(0,y-.482,.574)
   else if(!wall){
    // Door mimic, with a bus, switching apparatus and three branch indicators.
    b(cx,y-.307,front,.54,.014,.012,dark)
    for(const delta of [-.205,0,.205]){
     b(cx+delta,y-.452,front,.009,.29,.011,dark)
     b(cx+delta,y-.432,front+s*.007,.067,.077,.016,dark)
     b(cx+delta,y-.432,front+s*.021,.046,.046,.018,delta?0x128564:0xb53727)
    }
   }
   for(let j=0;j<3;j++){
    const v=wall?y-.427:y-.768
    cyl(cx+(j-1)*.171,v,front,.05,.044,metal,'z')
    cyl(cx+(j-1)*.171,v,front+s*.022,.037,.032,j===2?0xb94534:dark,'z')
    if(!j)b(cx-.171,v,front+s*.045,.015,.055,.032,white,-.36)
   }
   b(cx,.008,z+s*1.01,spacing-.106,.011,.94,dark)
   for(let j=0;j<13;j++)b(cx,.014,z+s*(.61+j*.067),.948,.003,.012,0x364648)
   floor(cx,.006,z+s*1.885,.97,.171,sign(code+p.number,'#142631',ink,5.6),rot)
   if(j)b(cx-spacing/2,.004,z+s*1.165,.022,.004,2.15,color)
  }
 }
}
