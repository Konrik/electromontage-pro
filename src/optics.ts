import * as T from 'three'
// Linear HDR buffer with resolved depth. Gather short-range contact shadows in view space.
export function optics(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:Math.min(4,renderer.capabilities.maxSamples),depthTexture:depth})
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2()
 const m=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{source:{value:target.texture},zbuffer:{value:depth},texel:{value:new T.Vector2()},
   clip:{value:new T.Vector2(camera.near,camera.far)},lens:{value:new T.Vector2()},viewWorld:{value:camera.matrixWorld},night:{value:0}},
  vertexShader:`varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 vUv;
   uniform sampler2D source,zbuffer;
   uniform vec2 texel,clip,lens;
   uniform mat4 viewWorld;
   uniform float night;
   vec3 pointAt(vec2 uv){
    float d=texture2D(zbuffer,uv).x;
    float z=clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
    return vec3((uv*2.-1.)*lens,-1.)*z;
   }
   float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
   vec3 fit(vec3 x){
    // Preserve the colour of painted tools while compressing luminous sky reflections.
    x=max(vec3(0.),x-.009);
    float peak=max(max(x.r,x.g),x.b);
    if(peak<.68)return x;
    float top=1.-.32*.32/(peak-.36);
    return mix(x*(top/peak),vec3(top),1.-1./(1.+.16*(peak-top)));
   }
   void main(){
    vec3 p=pointAt(vUv);
    float noise=hash(gl_FragCoord.xy);
    vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
    vec3 l=p-pointAt(vUv-dx),r=pointAt(vUv+dx)-p,d=p-pointAt(vUv-dy),u=pointAt(vUv+dy)-p;
    vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u)+vec3(0.,0.,1e-12));
    float a=noise*6.28318;
    vec2 v=vec2(cos(a),sin(a));
    mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
    float occ=0.;
    vec2 radius=min(.24, .18/(-p.z*lens.y))*vec2(lens.y/lens.x,1.);
    vec3 b=vec3(0.);
    for(int i=0;i<20;i++){
     float f=(float(i)+.6)/20.;
     vec3 o=pointAt(clamp(vUv+v*(radius*f*f+texel*2.),vec2(.001),vec2(.999)))-p;
     float len=length(o);
     occ+=max(0.,(dot(n,o)-.0007*abs(p.z))/(len+.0001)-.06)*max(0.,1.-len*2.85);
     if(i<10)b+=max(vec3(0.),min(vec3(4.),texture2D(source,vUv+v*texel*(2.+f*62.)).rgb)-1.05);
     v=rot*v;
    }
    vec3 c=texture2D(source,vUv).rgb;
    c*=max(.30,1.-occ*.155);
    float dist=length(p);
    vec3 world=(viewWorld*vec4(p,1.)).xyz;
    vec3 origin=viewWorld[3].xyz;
    float haze=0.;
    for(int i=0;i<10;i++){
     vec3 pos=mix(origin,world,(float(i)+noise)*.1);
     vec2 pane=pos.yz+(pos.x+6.9)*vec2(.408,.49);
     float top=smoothstep(0.,.16,min(4.13-pane.x,pane.x-1.69));
     float side=smoothstep(0.,.23,1.19-abs(mod(pane.y+.04,2.68)-1.34));
     haze+=top*side*step(abs(pane.y),5.2);
    }
    c+=b*.013;
    c+=dist*(vec3(.0019,.0031,.0044)+vec3(.00054,.00052,.00041)*haze)*(1.-night*.8);
    vec2 corner=vUv-.5;
    c*=1.10-.53*dot(corner,corner);
    c=fit(c);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(noise-.5)/255.;
   }`
 })
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),m))
 return (fast:boolean,night:boolean)=>{
  if(fast||!hdr){renderer.toneMapping=T.NeutralToneMapping;renderer.render(scene,camera);return}
  renderer.toneMapping=T.NoToneMapping
  renderer.getDrawingBufferSize(size)
  target.setSize(size.x,size.y)
  m.uniforms.texel.value.set(1/size.x,1/size.y)
  const tan=Math.tan(camera.fov*Math.PI/360)
  m.uniforms.lens.value.set(tan*camera.aspect,tan)
  m.uniforms.night.value=+night
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  renderer.setRenderTarget(null);renderer.render(screen,flat)
 }
}
