import * as T from 'three'

// One printed pair per lead. Discard its texture when that lead is removed.
export class WireMarkers{
 private labels=new Map<string,T.MeshBasicMaterial>()
 private card=new T.PlaneGeometry(.042,.017)
 private group=new T.Group()
 constructor(parent:T.Object3D){parent.add(this.group)}
 clear(retain:string[]){
  this.group.clear()
  for(const [key,m] of this.labels)if(!retain.includes(key)){
   m.map?.dispose();m.dispose();this.labels.delete(key)
  }
 }
 add(path:T.CurvePath<T.Vector3>,label:string){
  let ink=this.labels.get(label)
  if(!ink){
   const canvas=document.createElement('canvas')
   canvas.width=192;canvas.height=76
   const ctx=canvas.getContext('2d')!
   ctx.fillStyle='#f6f1dd';ctx.fillRect(0,0,192,76)
   ctx.fillStyle='#203440';ctx.fillRect(0,0,5,76);ctx.fillRect(187,0,5,76)
   ctx.textAlign='center';ctx.font='bold 61px Consolas, monospace'
   ctx.fillText(label,96,58,165)
   const map=new T.CanvasTexture(canvas)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   ink=new T.MeshBasicMaterial({map})
   this.labels.set(label,ink)
  }
  const d=Math.min(.24,.042/path.getLength())
  for(const t of [d,1-d]){
   const tag=new T.Mesh(this.card,ink)
   tag.position.copy(path.getPoint(t));tag.position.z+=.008
   this.group.add(tag)
  }
 }
}
