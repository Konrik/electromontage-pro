import * as T from 'three'
import {assembly,panelScene,plate} from './panelParts'
import {panelView} from './soptModels'
import {relayKits} from './relayKit'
import {RelayPost,relayName} from './relayPlan'

const steel=0x90a2aa,ivory=0xe0e6e6,dark=0x162b35,black=0x121d23,slate=0x455862,blue=0x247cad,orange=0xe88028
export function relayModel(canvas:HTMLCanvasElement,p:RelayPost,toggle:()=>void){
 const panel=panelScene(canvas),kit=relayKits[p.id]
 const {root,box,knob,finish}=assembly(panel.scene),pieces=new Map<string,T.Group>()
 const color=parseInt(p.section.ink.slice(1),16)
 box(0,-1.083,0,1.107,.134,.602,slate)
 box(0,.042,-.301,1.105,2.116,.036,steel)
 box(0,.04,-.184,1.02,1.939,.032,ivory)
 for(const s of [-1,1]){
  box(s*.537,.042,0,.038,2.112,.628,ivory,.004)
  box(s*.512,.04,.312,.033,2.04,.017,steel)
  box(s*.496,.04,.307,.009,2.01,.019,dark)
  box(0,.042+1.03*s,0,1.08,.048,.63,ivory)
  for(let j=0;j<6;j++)knob(.48*s,-.878+j*.348,-.162,.012,.018,slate)
 }
 plate(root,0,1.061,.321,1.085,.071,relayName(p)+'     /     '+p.device,'#15323b',p.section.ink)
 plate(root,0,-1.069,.306,.873,.053,p.title)
 finish()
 const led=new T.Mesh(new T.SphereGeometry(.045,18,12),new T.MeshBasicMaterial())
 const power=new T.Mesh(new T.SphereGeometry(.014,14,10),new T.MeshBasicMaterial())
 const lever=new T.Mesh(new T.BoxGeometry(.122,.038,.056),new T.MeshStandardMaterial({color:dark}))
 const target=new T.Mesh(new T.PlaneGeometry(.154,.214),new T.MeshBasicMaterial({visible:false}))
 for(const f of kit.fixtures){
  const a=assembly(root),id=f.id,[x,y]=f.center,w=f.width!,h=f.height!
  if(id.startsWith('DR')){
   a.box(x,y,-.135,w,h,.04,steel)
   for(const d of [-1,1])a.box(x,y+d*.026,-.111,w,.009,.017,ivory)
   for(let i=-12;i<=12;i++)a.box(i*.032,y,-.113,.017,.009,.005,slate)
  }else if(id.startsWith('КК')){
   if(id==='КК1')for(const s of [-1,1]){
    a.box(s*x,0,-.078,w,h,.172,steel)
    for(let i=-27;i<=27;i++)a.box(s*x,i*.033,.012,.031,.017,.006,slate)
   }
   else for(const yy of [.91,.202,-.137,-.56]){
    a.box(0,yy,-.078,w,h,.172,steel)
    for(let i=-13;i<=13;i++)a.box(i*.03,yy,.012,.015,.041,.005,slate)
    a.box(0,yy,.016,w,.012,.013,ivory)
   }
  }else{
   const control=id==='A1',row=id==='X',relay=id==='K1'
   a.box(x,y,-.006,w,h,.212,control||relay?slate:ivory,.006)
   a.box(x,y,.104,w-.012,h-.015,.018,control?dark:row?steel:ivory)
   if(control){
    a.box(-.119,y,.118,.439,.263,.023,slate)
    a.box(-.119,y,.134,.411,.241,.016,black)
    plate(a.root,-.119,y+.068,.144,.364,.051,p.device,'#0f333b',p.section.ink)
    plate(a.root,-.119,y-.02,.144,.362,.063,p.input,'#0f333b','#e1f4ef')
    for(let k=0;k<8;k++)a.box(-.277+k*.045,y-.081,.145,.034,.008,.007,k<4?color:slate)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)a.box(.157+i*.052,y+.085-j*.053,.131,.041,.036,.02,i===3?blue:slate,.005)
    power.position.set(.154,y-.126,.126);a.root.add(power)
    plate(a.root,.261,y-.129,.134,.137,.033,'A1')
    if(p.kind==='battery'||p.kind==='power'){
     for(let i=0;i<5;i++)a.box(-.31+i*.154,y+.167,.122,.125,.029,.017,i%2?blue:orange)
    }
   }else if(id==='QF1'){
    a.box(x,y,.123,.119,.108,.031,steel)
    a.box(x,y+.064,.119,.131,.014,.013,blue)
    lever.position.set(x,y-.026,.151);target.position.set(x,y,.185)
    a.root.add(lever,target)
   }else if(id==='HL1'){
    a.knob(x,y,.126,.058,.027,dark)
    led.position.set(x,y,.137);a.root.add(led)
   }else if(relay){
    a.box(0,y,.124,.113,.128,.036,blue)
    a.box(0,y+.023,.147,.082,.037,.014,orange)
   }else if(id==='SA1'){
    a.knob(x,y,.136,.058,.038,dark)
    a.box(x,y,.166,.022,.087,.024,ivory,.42)
   }else if(!row){
    a.box(x,y,.127,w-.026,.092,.03,slate)
    for(const s of [-1,1])a.knob(x+s*(w/2-.041),y,.157,.012,.022,orange)
    plate(a.root,x,y,.144,w-.132,.049,id+'  /  '+f.name)
   }
   if(!control&&id!=='SA1'&&!id.startsWith('SG')&&!id.startsWith('XB')&&!id.startsWith('FU'))
    plate(a.root,x,y-h/2-.023,.065,Math.min(.149,w),.033,id)
   const pins=kit.leads.flatMap(l=>[l.a,l.b]).filter(pin=>pin.unit===id)
   for(const pin of pins){
    const [u,v]=pin.at
    const d=v>y?1:-1
    if(row)a.box(u,y,.117,.045,h-.01,.018,u<-.3?blue:Math.abs(u)>.3?orange:ivory)
    a.knob(u,v,.126,.013,.02,dark);a.knob(u,v,.138,.009,.006,steel)
    a.box(u,v,.143,.014,.002,.002,black,0,.49)
    const label=row?pin.name.replace('X',''):pin.name.split(':').at(-1)!
    plate(a.root,u,v-d*.032,.145,row?.043:.048,.024,label,'#ebefe7','#142933')
   }
  }
  pieces.set(id,a.finish())
 }
 const view=panelView(canvas,panel,{pieces,doors:[],targets:[target]},toggle)
 return {...view,indicator(on:boolean,live:boolean,out:boolean){
  power.material.color.setHex(live?0x54ffaa:0x253534)
  led.material.color.setHex(out?0xff9a32:0x682f1b)
  lever.position.y=on?-.312:-.366
  view.invalidate()
 }}
}
