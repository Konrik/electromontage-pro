import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {reflection} from './materials'

const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.29})
export function assembly(parent:T.Object3D){
 const root=new T.Group(),parts:T.BufferGeometry[]=[]
 parent.add(root)
 function push(g:T.BufferGeometry,c:number,x:number,y:number,z:number){
  const a=new Float32Array(3*g.attributes.position.count),col=new T.Color(c)
  for(let i=0;i<a.length;i+=3)col.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  parts.push(g.translate(x,y,z))
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=0,angle=0){
  const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d).toNonIndexed()
  if(angle)g.rotateZ(angle)
  push(g,c,x,y,z)
 }
 function knob(x:number,y:number,z:number,r:number,d:number,c:number,segments=16){
  push(new T.CylinderGeometry(r,r,d,segments).rotateX(Math.PI/2).toNonIndexed(),c,x,y,z)
 }
 function wire(path:number[][],c:number,r=.005){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
  push(new T.TubeGeometry(curve,22,r,6,false).toNonIndexed(),c,0,0,0)
 }
 function finish(){
  const mesh=new T.Mesh(mergeGeometries(parts),paint)
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh);parts.forEach(g=>g.dispose())
  return root
 }
 return {root,box,knob,wire,finish}
}
export function plate(root:T.Object3D,x:number,y:number,z:number,w:number,h:number,str:string,bg='#173748',ink='#ffffff'){
 const c=document.createElement('canvas')
 c.width=512;c.height=Math.round(512*h/w)
 const g=c.getContext('2d')!
 g.fillStyle=bg;g.fillRect(0,0,c.width,c.height)
 g.fillStyle=ink;g.font='bold '+Math.floor(c.height*.66)+'px Arial'
 g.textAlign='center';g.textBaseline='middle';g.fillText(str,256,c.height*.53,481)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 root.add(m);m.position.set(x,y,z)
}

export function panelScene(canvas:HTMLCanvasElement){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,20)
 reflection(scene,.7)
 const key=new T.DirectionalLight(0xfff6ed,2.05)
 key.position.set(-2,3,5);key.castShadow=true
 Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:2,far:10})
 key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00019;key.shadow.normalBias=.001
 const fill=new T.DirectionalLight(0xe3f4ff,.94);fill.position.set(4,1,3)
 scene.add(key,fill,new T.HemisphereLight(0xdeebff,0xb6a997,1.08))
 const floor=new T.Mesh(new T.PlaneGeometry(18,18),new T.ShadowMaterial({opacity:.35}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-1.15;floor.receiveShadow=true;scene.add(floor)
 return {renderer,scene,camera}
}
