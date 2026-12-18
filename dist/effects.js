import {wheel} from './wheels.js'
import {BoxGeometry, SphereGeometry} from './three.js'
import {Batch,V,mat,sheet,rng,clamp,mix,tint} from './engine.js'
import {section} from './car.js'
import {at,pose,heading,total} from './route.js'
const {PI,sin,cos,min,max,abs}=Math,box=new BoxGeometry()
const falloff=(c,w,h,stops)=>{
  const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5)
  for(const [u,v] of stops)g.addColorStop(u,v)
  c.fillStyle=g;c.fillRect(0,0,w,h)
}
function materials(E){
  E.texture('mist',sheet(128,128,(c,w,h)=>{
    let rand=rng()
    for(let i=0;i<43;i++){
      const a=rand()*6.28,r=rand()*39,x=64+cos(a)*r,y=64+sin(a)*r
      let g=c.createRadialGradient(x,y,0,x,y,13+rand()*12)
      g.addColorStop(0,'#ffffff40');g.addColorStop(1,'#ffffff00')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
  }),2)
  E.texture('beam',sheet(128,128,(...x)=>falloff(...x,[[0,'#fffcef'],[.084,'#fffbdefb'],[.16,'#ffe4a889'],[.35,'#ffe2a14b'],[1,'#ffbd5700']])),2)
  E.texture('boostLane',sheet(256,512,(c,w,h)=>{
    c.fillStyle='#122337cc';c.fillRect(0,0,w,h)
    let g=c.createLinearGradient(0,0,w,0)
    for(let [t,v] of [[0,'#5fe5ff'],[.08,'#14b5ff'],[.47,'#005dbb'],[.92,'#14b5ff'],[1,'#5fe5ff']])g.addColorStop(t,v)
    c.fillStyle=g;c.fillRect(0,0,7,h);c.fillRect(w-7,0,7,h)
    c.shadowColor='#24c7ff';c.shadowBlur=17
    for(let i=0;i<4;i++){
      const y=i*125+8
      c.fillStyle=g;c.beginPath();c.moveTo(20,y+47);c.lineTo(128,y);c.lineTo(236,y+47);c.lineTo(236,y+108);c.lineTo(128,y+62);c.lineTo(20,y+108);c.fill()
      c.strokeStyle='#e2ffff';c.lineWidth=5;c.beginPath();c.moveTo(20,y+47);c.lineTo(128,y);c.lineTo(236,y+47);c.stroke()
    }
  }),2)
}
// Road users travelling toward the camera. The bonnet, glasshouse and lights
// are built separately so the three silhouettes use real wheelbase dimensions.
function vehicle(E,kind){
  let g=new Batch().use(),van=kind===2,suv=kind===1
  let w=van?1.01:suv?.97:.925,belt=van?1.07:suv?1.02:.855,roof=van?2.19:suv?1.78:1.435
  let tip=van?1.53:1.16,rear=van?-2.04:suv?-1.99:-1.62,r0=van?-2:suv?-1.81:-1.16,r1=van?1.04:suv?.57:.32
  function part(x,y,z,dx,dy,dz,col,t=0,rx=0,ry=0,rz=0){
    g.geometry(box,mat(x,y,z,rx,ry,rz),col,t,[dx,dy,dz])
  }
  const shell=new SphereGeometry(1,10,7)
  const oval=(x,y,z,sx,sy,sz,c,t)=>g.use().geometry(shell,mat(x,y,z),c,t,[sx,sy,sz])
  const edge=(x,z)=>V(x*w,belt-.122*max(0,z-1.1)-.047*x**6+.027*sin(PI*x*x)+.044*x**4,z-.26*x**4*(z/2.25)**3)
  section(g,16,10,(u,v)=>edge(2*u-1,4.5*v-2.25),0xffffff,1,true)
  for(let k of [-1,1]){
    section(g,36,3,(u,v)=>{
      let z=4.5*u-2.25,pt=edge(k,z),gap=abs(abs(z)-1.39)
      pt.x+=.014*k*sin(v*PI)
      pt.y=mix(pt.y,gap<.38?.33+Math.sqrt(.38*.38-gap*gap):.17,v)
      return pt
    },0xffffff,1,k<0)
    section(g,16,4,(u,v)=>{
      let p=edge(2*u-1,k*2.25)
      p.y=mix(.164,p.y,v);p.z+=k*.024*sin(v*PI)
      return p
    },0xffffff,1,k<0)
  }
  part(0,.271,0,1.6,.27,4.22,0x111115,-1)
  function roofPt(x,v){
    return V(x*(w*.975-.155*v),mix(belt-.025,roof,v)-.038*x*x,mix(tip,r1,v)-x*x*.078)
  }
  section(g,20,9,(u,v)=>roofPt(u*2-1,v),0x060a13,2)
  // Body-coloured pillars, edge seals, wipers and pressed bonnet seams.
  for(let sign of [-1,1]){
    for(let [off,width,t,c] of [[.937,.029,5,0x151419],[.96,.059,1,0xffffff]]){
      section(g,3,6,(u,v)=>roofPt(sign*(off+u*width),v).add(V(0,.012,.013)),c,t,sign<0)
    }
    section(g,8,1,(u,v)=>roofPt(sign*(.82*u+.04),.077+.061*u+v*.021).add(V(0,.01,.024)),0x101017,-1)
    section(g,2,8,(u,v)=>edge(sign*(.627+.17*(1-v)+.008*u),mix(1.07,2.24,v)).add(V(0,.003,.002)),0x332f32,-1)
  }
  section(g,12,1,(u,v)=>roofPt(u*2-1,.94+v*.056).add(V(0,.006,.013)),0x121316,5)
  section(g,12,1,(u,v)=>roofPt(u*2-1,.019+v*.037).add(V(0,.009,.013)),0x0d1017,5)
  section(g,12,4,(u,v)=>{let p=roofPt(u*2-1,1);p.z=mix(p.z,r0,v);return p},0xffffff,1)
  section(g,12,3,(u,v)=>{let p=roofPt(u*2-1,v);p.z=mix(rear,r0,v);return p},0x141a24,2,true)
  for(let k of [-1,1]){
    let pt=(u,v)=>{let p=roofPt(k,v);p.z=mix(p.z,mix(rear,r0,v),u);return p}
    for(let [a,b,t] of [[0,.045,1],[.045,.494,2],[.494,.54,5],[.54,.9,van?1:2],[.9,1,1]])
      section(g,3,3,(u,v)=>pt(mix(a,b,u),v),t===1?0xffffff:0x141821,t,k>0)
    oval(w*k,belt+.103,tip-.055,.148,.072,.091,0x13161f,5)
    oval(w*k,belt+.13,tip-.04,.151,.058,.083,0xffffff,1)
    for(let i=0;i<2;i++){
      const h=belt-.257,x=.492+.137*i,z=2.322-.033*i
      oval(k*x,h,z-.011,.061,.045,.022,0x99afca,3)
      oval(k*x,h,z,.045,.032,.02,0xdcf6ff,-8)
    }
    for(let i=0;i<2;i++){
      const z=.776-i*1.417
      part(k*(w+.015),belt*.61,z,.009,belt*.74,.008,0x17191d,5)
    }
    for(let axle of [-1,1]){
      section(g,18,3,(u,v)=>{
        const r=.377+.032*v
        let a=PI*u,z=axle*1.39+r*cos(a)
        return V(k*(edge(k,z).x*k+.017+.014*sin(v*PI)),.34+r*sin(a),edge(k,z).z)
      },suv||van?0x20242c:0xffffff,suv||van?5:1,k<0)
    }
    part(.614*k,belt-.233,2.218,.497,.161,.108,0x151617,5,0,k*.234)
    part(.627*k,belt-.181,2.294,.421,.021,.027,0xedffff,-8,0,k*.234)
    part(.753*k,belt-.271,2.248,.144,.055,.03,0xb9c5ce,3,0,k*.23)
    part(.664*k,.34,2.235,.34,.133,.087,0x101217,5,0,k*.26)
    part(k*w,.69*belt,0,.029,.023,1.96,0x18181b,5)
    for(let h of [-1,1])part(k*w,belt-.121,h*.60,.065,.046,.218,0x9f9e96,3)
    part(k*w,belt+.102,tip+.039,.149,.016,.015,0xffcd77,-8)
    part(.806*k,belt-.24,2.237,.041,.111,.041,0xffd57c,-1)
    part(.674*k,belt-.17,-2.25,.36,.136,.043,0xe91914,-1)
    part(k*.674,.329,2.292,.176,.028,.028,0xffdb94,-1)
    part(k*w,.21,0,.066,.072,2.04,0x202125,5)
    if(suv||van)part((w-.25)*k,roof+.034,(r1+r0)/2,.049,.064,r1-r0,0x3b3c3c,3)
  }
  part(0,belt-.314,2.283,.725,.278,.061,0x121316,-1)
  g.use('mesh').quad(V(-.36,belt-.18,2.315),V(.36,belt-.18,2.315),V(.36,belt-.444,2.315),V(-.36,belt-.444,2.315),0xffffff,-1,[0,0,9,4])
  g.use()
  part(0,.222,2.264,1.48,.112,.063,0x191a1b,5)
  part(0,.235,2.30,1.32,.024,.017,0x82817d,3)
  part(0,belt-.252,2.345,.106,.093,.019,0x918f8a,3,0,0,.78)
  for(let i=0;i<4;i++)part(0,belt-.208-i*.064,2.316,.682,.012,.014,0x676867,3)
  part(0,.353,2.323,.57,.172,.039,0x101217,-1)
  g.use('plate'+(kind+2)).quad(V(-.258,.415,2.345),V(.258,.415,2.345),V(.258,.291,2.345),V(-.258,.291,2.345))
  g.use()
  return E.upload(g,false,true)
}
export function effects(E){
  materials(E)
  const vehicles=[0,1,2].map(id=>vehicle(E,id))
  const streetWheels=[wheel(E,2,true,section),wheel(E,5,false,section)]
  const headlamps=new Batch().use('beam')
  for(let k of [-1,1]){
    let x=k*.62
    headlamps.quad(V(x-.96,.89,2.348),V(x+.96,.89,2.348),V(x+.96,-.89,2.348),V(x-.96,-.89,2.348))
    headlamps.quad(V(x-.66,-.56,1.8),V(x+.66,-.56,1.8),V(x+.86,-.56,5.26),V(x-.86,-.56,5.26),0x928462)
  }
  const lights=E.upload(headlamps)
  let blob=new Batch().use('shadow')
  blob.quad(V(-1.42,.03,3.02),V(1.42,.03,3.02),V(1.42,.03,-3.02),V(-1.42,.03,-3.02))
  const shadow=E.upload(blob)
  let padMesh=new Batch().use('boostLane')
  padMesh.quad(V(-1.43,.034,-3.6),V(1.43,.034,-3.6),V(1.43,.034,3.6),V(-1.43,.034,3.6))
  const pad=E.upload(padMesh)
  let haze=new Batch().use('mist')
  haze.quad(V(-1,1,0),V(1,1,0),V(1,-1,0),V(-1,-1,0),0xffffff,8)
  const smoke=E.upload(haze)
  const shards=[0,1].map(i=>{
    const m=new Batch().use();m.geometry(box,mat(),0xffffff,8,i?[1,.46,1.54]:[.58,.58,6.6]);return E.upload(m)
  })
  function road(r,camera){
    const p=r.me
    for(const a of r.pads){
      if(a.used||a.s<p.s-12||a.s>p.s+136)continue
      E.draw(pad,pose(a.s,a.l,0,a.path))
    }
    for(let t of r.traffic){
      if(t.s<max(-48,p.s-26)||t.s>min(r.end+55,p.s+205))continue
      let base=pose(t.s,t.l,t.yaw,t.path)
      const dist=abs(t.s-p.s)
      E.draw(shadow,base)
      E.draw(vehicles[t.model],base,t.paint,0,t.dim,t.crash?[0,.94,.38,.83]:undefined)
      let w=[.827,.872,.91][t.model]
      if(dist<108)for(let s of [-1,1])for(let z of [-1.39,1.39]){
        const {rim,caliper}=streetWheels[dist<19?1:0]
        const upright=base.clone().multiply(mat(s*w,.354,z,0,s<0?PI:0))
        if(caliper)E.draw(caliper,upright,0xffffff,0,t.dim)
        E.draw(rim,upright.multiply(mat(0,0,0,s*t.spin)),0xffffff,0,t.dim)
      }
      if(!t.crash)E.draw(lights,base.clone().multiply(mat(0,[.645,.81,.86][t.model],0)))
    }
  }
  function debris(r,camera){
    for(let x of r.particles){
      let f=x.life/x.max,d=x.size*(x.kind===2?min(1,(1.1-f)*2.5)*min(1,f*3):min(1,f*4))
      let a=at(x.s,x.l,x.y,x.path),spin=x.phase+f*7
      let transform=x.kind===2?camera.clone().setPosition(a).multiply(mat(0,0,0,0,0,x.phase+f)):mat(a.x,a.y,a.z,x.kind?spin:x.vy*.14,spin,x.phase)
      transform.scale(V(d,d,d));E.draw(x.kind===2?smoke:shards[x.kind],transform,x.c)
    }
  }
  return {road,debris}
}
