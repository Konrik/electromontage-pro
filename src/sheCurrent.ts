import {sheView} from './sheModel'
import {partById} from './sheKit'
import {Circuit,Frame} from './sheProtection'
import {Point} from './mountKit'

export const palette={dc:'#6effbd',ac:'#4edbff',trip:'#ff8049',signal:'#ffd459'}
// Project the actual cable centre lines only when the camera or the circuit
// changes. Animating arrows does not redraw hundreds of WebGL objects.
export function currentLayer(parent:HTMLElement,view:ReturnType<typeof sheView>){
 const canvas=document.createElement('canvas')
 canvas.className='sheCurrent'
 parent.append(canvas)
 const g=canvas.getContext('2d')!
 type Series={points:Point[];type:Circuit['type']}
 const curves=new Map<number,Series>()
 let frame:Frame|undefined,enabled=true,raf=0
 let lines:{points:number[][];length:number;type:Circuit['type']}[]=[]
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 function project(){
  const w=parent.clientWidth,h=parent.clientHeight,dpr=Math.min(2,devicePixelRatio)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);g.scale(dpr,dpr)
  lines=[]
  if(enabled)for(const {points,type} of curves.values()){
   let length=0,x=0,y=0
   const xy=points.map((p,i)=>{
    const [u,v]=view.screen(p)
    if(i)length+=Math.hypot(u-x,v-y)
    x=u;y=v;return [x,y,length]
   })
   if(length>1)lines.push({points:xy,type,length})
  }
  cancelAnimationFrame(raf);draw(performance.now())
 }
 function draw(now:number){
  g.clearRect(0,0,canvas.width,canvas.height)
  if(!frame)return
  g.lineCap='round';g.lineJoin='round'
  for(const {points,type} of lines){
   g.beginPath()
   for(const [x,y] of points)g.lineTo(x,y)
   g.lineWidth=3.8;g.strokeStyle='#081825b8';g.stroke()
   g.lineWidth=2.1;g.strokeStyle=palette[type];g.stroke()
  }
  // Several conductors can run through one duct. Leave room between arrows.
  const occupied=new Set<number>()
  for(const {points,type,length} of lines){
   if(length<22)continue
   const reverse=type==='ac'&&Math.sin(now*.003)<0
   const pitch=Math.min(length,110),offset=still?.5:(now*.00072)%1
   let i=1
   for(let t=(reverse?1-offset:offset)*pitch;t<length;t+=pitch){
    while(i<points.length-1&&points[i][2]<t)i++
    const [x,y,s]=points[i-1],[u,v,e]=points[i]
    if(e-s<.001)continue
    const f=(t-s)/(e-s),cx=x+(u-x)*f,cy=y+(v-y)*f
    const cell=Math.floor(cx/17)+Math.floor(cy/17)*10000
    if(occupied.has(cell))continue
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)occupied.add(cell+a+10000*b)
    g.save();g.translate(cx,cy)
    g.rotate(Math.atan2(v-y,u-x)+(reverse?Math.PI:0))
    g.beginPath();g.moveTo(6,0);g.lineTo(-4,-4);g.lineTo(-2,0);g.lineTo(-4,4);g.closePath()
    g.strokeStyle='#09202b';g.lineWidth=2;g.stroke();g.fillStyle=palette[type];g.fill();g.restore()
   }
  }
  for(const id of [...frame.relays,...frame.lights,'A1','A2','A3']){
   const p=partById.get(id)!,cpu=p.kind==='cpu',lamp=p.kind==='lamp'
   const [x,y,z]=p.center
   const [u,v]=view.screen([x,y+(cpu?p.height*.44:lamp?0:-.023),z+.037])
   const color=cpu?palette.dc:lamp?(id==='HL2'||id==='HL4'?'#ff5546':'#ffdc52'):id==='K17'?palette.ac:palette.trip
   const r=cpu?4:lamp?7:5
   g.beginPath();g.arc(u,v,r,0,Math.PI*2)
   g.shadowColor=color;g.shadowBlur=12;g.fillStyle=color;g.fill();g.shadowBlur=0
   g.strokeStyle='#18313f';g.lineWidth=1.4;g.stroke()
  }
  if(lines.length&&!still)raf=requestAnimationFrame(draw)
 }
 return {
  project,
  set(value:Frame|undefined,loops:Circuit[],on:boolean){
   frame=value;enabled=on;curves.clear()
   if(on)for(const loop of loops)for(const step of loop.steps){
    if(step.id<0)continue
    const points=view.track(step.id)
    curves.set(step.id,{points:step.reverse?points.reverse():points,type:loop.type})
   }
   project()
  },
  dispose(){cancelAnimationFrame(raf);canvas.remove()}
 }
}
