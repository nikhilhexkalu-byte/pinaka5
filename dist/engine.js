import {Vector3,Matrix4,Quaternion,Euler} from './three.js'
export const V=(...args)=>new Vector3(...args),I=new Matrix4(),clamp=(a,b,c)=>Math.min(c,Math.max(b,a)),mix=(a,b,t)=>a+(b-a)*t
export const mat=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new Matrix4().makeRotationFromEuler(new Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
export const color=c=>Array.isArray(c)?c:[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]
export const tint=(c,t)=>color(c).map(n=>n*t)
export function rng(seed=37){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
export class Batch{
  constructor(){this.data=new Map()}
  use(key=0){
    if(!this.data.has(key))this.data.set(key,{vertices:[],indices:[],key})
    this.current=this.data.get(key);return this
  }
  p(v,n,uv,col,t=-1){
    let a=this.current.vertices,i=a.length/12
    a.push(v.x,v.y,v.z,n.x,n.y,n.z,...uv,...color(col),t);return i
  }
  tri(...a){this.current.indices.push(...a)}
  quad(a,b,c,d,col=0xffffff,t=-1,uv=[0,0,1,1],bottom=col){
    let n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize(),[u,v,s,w]=uv
    let i=this.p(a,n,[u,v],col,t)
    this.p(b,n,[s,v],col,t);this.p(c,n,[s,w],bottom,t);this.p(d,n,[u,w],bottom,t)
    this.tri(i,i+1,i+2,i,i+2,i+3)
  }
  geometry(geo,m,col,finish=0,scale=[1,1,1]){
    const {position,normal,uv}=geo.attributes
    const v=V(),n=V(),base=this.current.vertices.length/12
    for(let j=0;j<position.count;j++){
      v.fromBufferAttribute(position,j);n.fromBufferAttribute(normal,j)
      v.x*=scale[0];v.y*=scale[1];v.z*=scale[2];v.applyMatrix4(m)
      n.x/=scale[0];n.y/=scale[1];n.z/=scale[2];n.transformDirection(m)
      this.p(v,n,uv?[uv.getX(j),1-uv.getY(j)]:[0,0],col,finish)
    }
    const idx=geo.index?.array
    for(let k=0;k<(idx?.length||position.count);k++)this.current.indices.push(base+(idx?idx[k]:k))
  }
}
export function sheet(w,h,draw){
  const node=document.createElement('canvas');node.width=w;node.height=h
  const c=node.getContext('2d',{willReadFrequently:true})
  draw(c,w,h);return node
}
async function initWasm(){
  let bytes=await (await fetch('pipeline.wasm')).arrayBuffer()
  let {instance}=await WebAssembly.instantiate(bytes)
  return instance.exports
}
// Both render paths use the same world, cameras, surface lighting and depth test.
function webgl(gl){
  const vs=`#version 300 es
  layout(location=0) in vec3 p;
  layout(location=1) in vec2 uv;
  layout(location=2) in vec4 col;
  layout(location=3) in float height;
  out vec2 v;out vec4 c;out float clip;
  uniform vec2 screen;
  void main(){gl_Position=vec4(p.xy*screen, p.z-.174,p.z);v=uv;c=col;clip=height;}`
  const fs=`#version 300 es
  precision highp float;
  in vec2 v;in vec4 c;in float clip;
  uniform vec2 screen;
  uniform sampler2D mirrorMap;uniform float strength;uniform bool mirroring;uniform vec3 haze;
  uniform sampler2D tex;uniform int mode;
  out vec4 result;
  void main(){
    if(mirroring&&clip<0.)discard;
    vec4 m=texture(tex,v);if(mode==1&&m.a<.42)discard;
    vec3 rgb=c.rgb*m.rgb;
    if(mode==4){
      float grey=dot(rgb,vec3(.24,.64,.12));
      rgb=mix(rgb,grey*vec3(.79,.94,1.16),clamp(2.86*c.a,0.,1.));
    }
    if(mode==3&&strength>0.&&!mirroring){
      vec2 coord=gl_FragCoord.xy*abs(screen)*.5;
      float rough=(m.r-.318)*.4*(1.15-m.a);
      vec2 uv=coord+vec2(.21,-1.)*rough;
      vec2 smear=vec2(0.,.003+.013*(1.-m.a));
      vec3 reflection=.56*texture(mirrorMap,uv).rgb+.22*(texture(mirrorMap,uv-smear).rgb+texture(mirrorMap,uv+smear).rgb);
      float a=strength*clamp(clip,0.,1.)*(.25+.49*m.a+.1*clamp(1.-gl_FragCoord.w*5.,0.,1.));
      rgb=mix(rgb*(1.-.34*clip),reflection*1.075,a);
    }
    result=mode==5?vec4(rgb*(1.-clamp(c.a,0.,1.)),m.a):vec4(mix(rgb,haze,clamp(c.a,0.,1.)),mode==2?m.a:1.);
  }`
  const prog=gl.createProgram()
  for(let [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    let s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(prog,s)
  }
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  const screen=gl.getUniformLocation(prog,'screen'),mode=gl.getUniformLocation(prog,'mode')
  const strength=gl.getUniformLocation(prog,'strength'),mirroring=gl.getUniformLocation(prog,'mirroring')
  const haze=gl.getUniformLocation(prog,'haze')
  const capture=gl.createFramebuffer(),zbuf=gl.createRenderbuffer(),reflection=gl.createTexture(),blank=gl.createTexture()
  gl.uniform1i(gl.getUniformLocation(prog,'mirrorMap'),1)
  gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.bindTexture(gl.TEXTURE_2D,reflection)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  let lastW=0,lastH=0
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  for(let [i,n,offset] of [[0,3,0],[1,2,12],[2,4,20],[3,1,36]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,offset)
  }
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic")
  return {
    texture(src,existing){
      const t=existing||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)
      return t
    },
    index(idx){let i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);return i},
    begin(w,h,mirror,wet,night){
      gl.uniform3f(haze,...(night?[.186,.21,.31]:[.58,.635,.701]))
      gl.uniform1f(strength,wet);gl.uniform1i(mirroring,mirror?1:0)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,!mirror&&wet?reflection:blank)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindFramebuffer(gl.FRAMEBUFFER,mirror?capture:null)
      if(mirror&&(lastW!==w||lastH!==h)){
        lastW=w;lastH=h
        gl.bindTexture(gl.TEXTURE_2D,reflection)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,reflection,0)
        gl.bindRenderbuffer(gl.RENDERBUFFER,zbuf)
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,zbuf)
        gl.bindTexture(gl.TEXTURE_2D,null)
      }
      gl.viewport(0,0,w,h);gl.uniform2f(screen,2/w,-2/h);gl.clearColor(.43,.48,.51,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    },
    draw({tex,idx,count},data){
      gl.bindTexture(gl.TEXTURE_2D,tex.obj);gl.uniform1i(mode,tex.mode)
      const blend=tex.mode===2||tex.mode===5
      if(blend){gl.enable(gl.BLEND);gl.depthMask(false);if(tex.mode===5)gl.blendFunc(gl.SRC_ALPHA,gl.ONE)}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW)
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
      if(blend){gl.disable(gl.BLEND);gl.depthMask(true);if(tex.mode===5)gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
    }
  }
}
export async function engine(canvas){
  let wasm=await initWasm(),mem=wasm.memory,head=wasm.__heap_base.value
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
  const gpu=gl&&webgl(gl),ctx=!gpu&&canvas.getContext('2d',{alpha:false})
  function alloc(size){
    const p=head;head+=Math.ceil(size/16)*16
    if(head>mem.buffer.byteLength)mem.grow(Math.ceil((head-mem.buffer.byteLength)/65536)+6)
    return p
  }
  const M=alloc(64),textures={},limit=2600000,out=alloc(40*65536),buf=!gpu&&alloc(limit*4),depth=!gpu&&alloc(limit*4)
  let serial=0,output,reflecting=false
  const mirrorBuffer=!gpu&&alloc(4*186000)
  // A changing LED display keeps its handle, storage and material across repaints.
  function texture(name,src,mode=0,repaint=false){
    const prior=repaint&&textures[name]
    const id=prior?prior.id:serial++
    let {width:w,height:h}=src
    if(prior&&(prior.w!==w||prior.h!==h))throw Error('Display size changed')
    const t=textures[name]=prior||{w,h,mode,id,reflect:['light','falls','plume','beam','glow','jets','corona','mistLight','bloom','taillight','spark'].includes(name)}
    if(['sky','dusk','glass'].includes(name)){
      const env=sheet(512,256,c=>c.drawImage(src,0,0,512,256)).getContext('2d').getImageData(0,0,512,256)
      const px=alloc(512*256*4)
      new Uint8Array(mem.buffer,px,512*256*4).set(env.data);wasm.texture(name==='sky'?127:name==='dusk'?126:125,px,512,256)
    }
    if(gpu){t.obj=gpu.texture(src,t.obj);return}
    const p=t.p??(t.p=alloc(w*h*6));wasm.texture(id,p,w,h)
    let s=p
    while(true){
      let pix=src.getContext('2d').getImageData(0,0,w,h)
      new Uint8Array(mem.buffer,s,w*h*4).set(pix.data)
      if(w<=2||h<=2)break
      s+=w*h*4;w/=2;h/=2
      src=sheet(w,h,c=>c.drawImage(src,0,0,w,h))
    }
  }
  texture(0,sheet(2,2,c=>{c.fillStyle='white';c.fillRect(0,0,2,2)}))
  // Reuse space for track meshes streamed in and out of view.
  const bins=new Map()
  function block(n,pooled){
    if(!pooled)return [alloc(n),0]
    let size=2**Math.ceil(Math.log2(n))
    if(!bins.has(size))bins.set(size,[])
    return [bins.get(size).pop()??alloc(size),size]
  }
  function release(model){
    for(let {v,idx,vbin,ibin} of model){
      if(vbin)bins.get(vbin).push(v)
      if(ibin)bins.get(ibin).push(idx)
      if(gpu)gl.deleteBuffer(idx)
    }
  }
  function upload(batch,pooled=false,vehicle=false){
    let model=[]
    for(let {key,vertices,indices} of batch.data.values()){
      if(indices.length===0)continue
      let tex=textures[key],n=vertices.length/12
      if(!tex)throw Error("Material missing: "+key)
      if(n>65536)throw Error('Mesh too large '+key+' '+n)
      let [v,vbin]=block(vertices.length*4,pooled)
      new Float32Array(mem.buffer,v,vertices.length).set(vertices)
      let [idx,ibin]=gpu?[gpu.index(new Uint32Array(indices)),0]:block(indices.length*4,pooled)
      if(!gpu)new Uint32Array(mem.buffer,idx,indices.length).set(indices)
      model.push({v,n,tex,idx,vehicle,vbin,ibin,count:indices.length})
    }
    return model
  }
  function begin(camera,fov,weather={}){
    const {mirror=false,normal=V(0,1,0),offset=0,wet=0,rain=0,time=0,night=false}=weather
    reflecting=mirror
    const scale=Math.min(.5,Math.sqrt((gpu?349000:116000)/(canvas.width*canvas.height)))
    const rw=Math.max(1,canvas.width*scale|0),rh=Math.max(1,canvas.height*scale|0)
    const w=mirror?rw:canvas.width,h=mirror?rh:canvas.height
    wasm.atmosphere(rain,time,mirrorBuffer,rw,rh,wet,mirror,normal.x,normal.y,normal.z,offset,night)
    if(w*h>limit&&!gpu)throw Error("Frame exceeds buffer")
    new Float32Array(mem.buffer,M,16).set(camera.clone().invert().elements)
    const eye=V().setFromMatrixPosition(camera)
    wasm.begin(mirror?mirrorBuffer:buf,depth,w,h,h*.5/Math.tan(fov*Math.PI/360),M,eye.x,eye.y,eye.z,!gpu)
    gpu?.begin(w,h,mirror,wet,night)
  }
  function draw(model,matrix=I,col=0xffffff,brake=0,shade=1,wear){
    new Float32Array(mem.buffer,M,16).set(matrix.elements)
    let [r,g,b]=color(col)
    for(let part of model){
      let {v,n,idx,count,tex}=part
      if(reflecting&&(tex.mode===3||tex.mode===2&&!tex.reflect))continue
      wasm.transform(v,out,n,M,r,g,b,brake,shade,wear?.[0]||0,wear?.[1]||0,wear?.[2]||0,wear?.[3]||0,part.vehicle?1:0)
      if(gpu)gpu.draw(part,new Float32Array(mem.buffer,out,n*10))
      else wasm.raster(out,idx,count,tex.id,tex.mode===5?2:tex.mode)
    }
  }
  function end(){
    if(!gpu){
      let w=canvas.width,h=canvas.height
      if(output?.width!==w||output?.height!==h||!output.data.length)output=new ImageData(new Uint8ClampedArray(mem.buffer,buf,w*h*4),w,h)
      ctx.putImageData(output,0,0)
    }
  }
  // One 128-pixel face per menu frame. A probe is shared by every paint and
  // wheel finish at the location. No synchronous pixel reads while driving.
  const sides=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
  const probes=new Map(),N=128,faceBytes=N*N*4
  const pixels=new Uint8Array(faceBytes)
  function coat(name,amount){
    const probe=probes.get(name)
    wasm.reflector(probe?.addr||0,probe?.done===6?amount:0)
  }
  function sample(name,eye,night,clock,paint){
    if(canvas.width<N||canvas.height<N)return
    if(!probes.has(name))probes.set(name,{done:0,addr:alloc(6*faceBytes)})
    const map=probes.get(name)
    if(map.done>=6)return
    const i=map.done,d=V(...sides[i]),up=d.y?V(0,0,d.y):V(0,1,0)
    const cam=mat(eye.x,eye.y,eye.z).lookAt(eye,eye.clone().add(d),up)
    reflecting=false
    wasm.atmosphere(0,clock,mirrorBuffer,1,1,0,0,0,1,0,0,night)
    new Float32Array(mem.buffer,M,16).set(cam.clone().invert().elements)
    wasm.begin(buf,depth,N,N,N*.5,M,eye.x,eye.y,eye.z,!gpu)
    gpu?.begin(N,N,false,0,night)
    paint()
    const dest=new Uint8Array(mem.buffer,map.addr+faceBytes*i,faceBytes)
    if(gpu){
      gl.readPixels(0,0,N,N,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      for(let j=0;j<N;j++)dest.set(pixels.subarray(j*N*4,(j+1)*N*4),(N-j-1)*N*4)
    }else dest.set(new Uint8Array(mem.buffer,buf,faceBytes))
    map.done++
  }
  return {begin,draw,end,texture,upload,release,coat,sample,hardware:!!gpu}
}
