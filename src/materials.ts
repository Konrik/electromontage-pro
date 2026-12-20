import * as T from 'three'
// Periodic noise fields are generated once. World-space texture density is set in scene.ts.
let seed=347692
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function fractal(n:number,start:number,decay:number,stretch=1){
 const field=new Float32Array(n*n)
 for(let size=start,amp=1;size<=n;size*=2,amp*=decay){
  const cols=Math.max(2,size/stretch)
  const tile=Float32Array.from({length:cols*size},()=>rand()-.5)
  for(let i=0;i<n;i++){
   const fy=i*size/n,row=Math.floor(fy),a=row*cols,b=(row+1)%size*cols
   let v=fy-row;v=v*v*(3-2*v)
   for(let x=0;x<n;x++){
    const fx=x*cols/n,j=Math.floor(fx),k=(j+1)%cols
    let u=fx-j;u=u*u*(3-2*u)
    field[i*n+x]+=amp*((1-v)*(tile[a+j]*(1-u)+tile[a+k]*u)+v*(tile[b+j]*(1-u)+tile[b+k]*u))
   }
  }
 }
 return field
}
function texture(data:Uint8Array,n:number,rgb=false){
 const t=new T.DataTexture(data,n,n)
 if(rgb)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true
 return t
}
function skin(type:string,n:number,rough:number,metal:number,strength:number){
 const slab=type==='slab',wall=type==='wall',grain=type==='wood',steel=type==='iron',paper=type==='paper'
 const stretch=grain?16:steel?8:1
 const cloud=fractal(n,4,.76,stretch),pores=fractal(n,n/8,1,stretch)
 const height=new Float32Array(n*n)
 const pigment=new Uint8Array(n*n*4),detail=new Uint8Array(pigment.length)
 const byte=(v:number)=>Math.max(0,Math.min(255,v))
 for(let i=0;i<n*n;i++){
  const f=i*4,a=cloud[i],b=pores[i],dust=rand()-.5
  let light=241+a*18+b*6+dust*6,h=b*.13+dust*.24,r=rough+a*.1+dust*.06
  if(slab||wall){
   const pit=b+dust*.55>1.12?1:0
   light=(slab?148:207)+a*40+b*14+dust*17-pit*58
   h=b*.51+a*.8+dust*.5-pit*.96
   r+=a*.18+b*.055+pit*.3
  }else if(grain){
   const rings=Math.sin(i/n*.79+a*4)*.5+Math.sin(i/n*.15+b*.3+a*3)*.5
   light=210+35*a+23*b+rings*29+dust*10
   h=b*.34+dust*.16+rings*.21
  }else if(steel){
   light=229+a*28+b*13+dust*7
   h=b*.3+dust*.28
   r+=b*.067
  }else if(paper){
   light=236+a*16+b*9+dust*14-Math.max(0,Math.sin(i*1.57))*7
  }
  pigment[f]=byte(light+(slab?2:wall?2:0));pigment[f+1]=byte(light)
  pigment[f+2]=byte(light+(wall?-8:slab?-3:0));pigment[f+3]=255
  detail[f+1]=byte(255*r);detail[f+3]=255
  height[i]=h
 }
 // Worn forklift tracks and aggregate fractures affect both albedo and specularity.
 function mark(x:number,y:number,v:number){
  const i=((Math.round(x)&(n-1))+(Math.round(y)&(n-1))*n)
  for(let f=4*i;f<4*i+3;f++)pigment[f]=byte(pigment[f]*(1-v))
  height[i]-=v*1.2;detail[4*i+1]=byte(detail[4*i+1]+v*65)
 }
 if(slab||steel||grain){
  for(let k=0;k<(slab?64:125);k++){
   let x=rand()*n,y=rand()*n,a=slab?rand()*6.28:rand()*.17
   const thick=slab&&k%3===0?20:1,length=rand()*n*.22+6
   for(let j=0;j<length;j++){
    x+=Math.cos(a);y+=Math.sin(a);a+=thick===1&&slab?(rand()-.5)*.88:.0003
    for(let t=0;t<thick;t++){
     if(thick>1&&rand()<.48)continue
     mark(x+Math.sin(a)*t,y-Math.cos(a)*t,(thick===1?(slab?.34:.15):.115)*rand())
    }
   }
  }
 }
 // Pack normal XY in RB and roughness in G. Unpack into tangent space in one shader lookup.
 for(let i=0;i<n*n;i++){
  const dx=(height[i]-height[i%n===n-1?i+1-n:i+1])*strength
  const dy=(height[i]-height[(i+n)%(n*n)])*strength
  const s=127/Math.sqrt(1+dx*dx+dy*dy)
  detail[i*4]=128+s*dx;detail[i*4+2]=128+s*dy
 }
 const mat=new T.MeshStandardMaterial({map:texture(pigment,n,true),roughnessMap:texture(detail,n),roughness:1,metalness:metal,vertexColors:!slab&&!wall})
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
   vec2 ua=dFdx(vMapUv),ub=dFdy(vMapUv);
   vec3 nx=cross(dpdy,normal),ny=cross(normal,dpdx);
   vec3 tx=nx*ua.x+ny*ub.x,ty=nx*ua.y+ny*ub.y;
   vec2 delta=texelRoughness.rb*2.-1.;
   normal=normalize(normal+(tx*delta.x+ty*delta.y)*inversesqrt(max(1e-12,max(dot(tx,tx),dot(ty,ty)))));
  `)
 }
 return mat
}
export function surfaces(){
 const floor=skin('slab',1024,.53,.03,.215),plaster=skin('wall',512,.87,0,.26)
 for(const m of [floor,plaster])for(const t of [m.map!,m.roughnessMap!])t.repeat.set(m===floor?2.8:3,m===floor?2.4:1.24)
 return {floor,plaster,paint:skin('paint',256,.39,.24,.17),rubber:skin('rubber',256,.73,.025,.33),
  bare:skin('iron',512,.33,.78,.19),oak:skin('wood',512,.52,.015,.2),carton:skin('paper',256,.86,.0,.25)}
}
// A small HDR reflection panorama approximates the same shop windows and overhead luminaires.
let ibl:T.DataTexture
export function reflection(scene:T.Scene,intensity:number){
 if(!ibl){
  const w=512,h=256,env=new Uint16Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const u=i/w,v=j/h,f=(i+j*w)*4
   const high=v>.57
   let c=high?.28:v<.44?.17:.092
   if(v>.508&&v<.623&&(u>.833||u<.196)&&u*45%1>.075&&v*34%1>.065)c=3.8
   if(v>.654&&v<.925&&(v*12%1)<.122&&u*9%1>.34)c=8.8
   if(v>.405&&v<.502&&u*15%1<.06)c=.59
   env[f]=T.DataUtils.toHalfFloat(c*(v>.5?.88:1.07))
   env[f+1]=T.DataUtils.toHalfFloat(c);env[f+2]=T.DataUtils.toHalfFloat(c*(v>.5?1.09:.92))
   env[f+3]=T.DataUtils.toHalfFloat(1)
  }
  ibl=new T.DataTexture(env,w,h,T.RGBAFormat,T.HalfFloatType)
  ibl.mapping=T.EquirectangularReflectionMapping;ibl.minFilter=ibl.magFilter=T.LinearFilter;ibl.needsUpdate=true
 }
 scene.environment=ibl;scene.environmentIntensity=intensity
}
