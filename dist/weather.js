import {mat,V,Batch,sheet,mix,clamp,rng} from './engine.js'
import {at,pose,half,rain,wet,dirt,ice,city,tunnel} from './route.js'
import {fallsVolume} from './cascades.js'
const {sin,cos,PI,abs,min,max,floor}=Math
const fract=t=>t-floor(t)

// Matrix for reflection across the local road surface. Use the same scene,
// traffic transforms and clock as the full-resolution pass.
export function watchRoad(E,camera,fov,race,render,clock=race.time){
 const p=race.me,s=p.s,path=p.path
 let wetness=wet(s,path),storm=rain(s,path)
 const options={wet:wetness,rain:storm,time:clock,night:path!==2&&city(s)}
 if(wetness>.005){
   let n=V(0,1,0).transformDirection(pose(s,p.l,0,path)),d=n.dot(at(s,p.l,0,path))
   let {x,y,z}=n
   const reflected=mat().set(
     1-2*x*x,-2*x*y,-2*x*z,2*d*x,
     -2*y*x,1-2*y*y,-2*y*z,2*d*y,
     -2*z*x,-2*z*y,1-2*z*z,2*d*z,
     0,0,0,1
   ).multiply(camera)
   E.begin(reflected,fov,{...options,mirror:true,normal:n,offset:d})
   render(reflected,true,storm)
 }else options.wet=0
 E.begin(camera,fov,options)
 render(camera,false,storm)
 E.end()
}

export function spray(E){
 const g=new Batch().use('plume')
 g.quad(V(-1,1,0),V(1,1,0),V(1,-1,0),V(-1,-1,0),0xffffff,8)
 const plume=E.upload(g)
 const streaks=[.81,1.26,1.8].map(w=>{
   let b=new Batch().use('glint')
   for(let side of [-1,1]){
     let x=.72*side
     b.quad(V(x-w*.32,.044,2.06),V(x+w*.32,.044,2.06),V(x+w*.44,.044,2.5+2.1*w),V(x-w*.44,.044,2.5+2.1*w),0xffffff,8)
   }
   return E.upload(b)
 })
 E.texture('patter',sheet(64,64,c=>{
    c.strokeStyle='#f3fbff79';c.lineWidth=1.7;c.beginPath();c.arc(32,32,28,0,PI*2);c.stroke()
    c.strokeStyle='#4c627f68';c.lineWidth=2.6;c.beginPath();c.arc(32,32,24,.71,4.5);c.stroke()
 }),2)
 let ring=new Batch().use('patter')
 ring.quad(V(-1,.05,-1),V(1,.05,-1),V(1,.05,1),V(-1,.05,1),0xdaebff,-8)
 const ripple=E.upload(ring)
 let rand=rng(5398)
 let splashes=Array.from({length:90},()=>[rand()*18,rand()*2-1,rand(),rand()])
 return (r,camera,clock=r.time)=>{
   const p=r.me,storm=rain(p.s,p.path),s=p.s
   const billows=[],all=r.cars.concat(r.traffic)
   for(const c of all){
     let gap=c.s-s,incoming=c.id>=100,speed=abs(c.v),direction=incoming?-1:1
     if(c.flightFrame||c.lift>.06||c.finish||c.crash||gap>91||gap<-12||c.path*p.path===-1)continue
     const gravel=dirt(c.s,c.path),water=wet(c.s,c.path)
     if(!gravel&&water<.16)continue
     const base=pose(c.s,c.l,c.yaw,c.path)
     if(water){
       const brightness=(incoming?1.05:c.braking?1:.82)*water
       let paint=incoming?[1.38,1.34,1.12]:c.boosting?[.22,.77,1.38]:[1.53,.084,.025]
       E.draw(streaks[incoming?2:c===p?0:1],base,paint.map(v=>v*brightness))
     }
     if(speed<4)continue
     const strength=min(1,(speed-4)/22)
     let count=(c===p?8:gap>45?4:6)
     for(let i=0;i<count;i++)for(let side of [-1,1]){
       const seed=side*.53+c.id*.167+i*69.31
       let phase=fract(clock*(gravel?.98:1.59)+i/count+side*.21+.179*c.id)
       let self=c===p
       let age=phase*(self?.23:gravel?.81:.41)
       let long=1.57+(self?phase*4.12:age*(speed*.71+4.1))
       let lateral=side*(.95+.14*sin(seed)+age*(gravel?2.25:1.49))
       let size=(.22+age*(self?2.85:1.69))*(1+.21*cos(seed))*strength*min(1,(1-phase)*4.1)
       let point=V(lateral,.17+age*((self?1.68:1.21)+.26*sin(seed)),direction*long).applyMatrix4(base)
       let transform=camera.clone().setPosition(point).multiply(mat(0,0,0,0,0,seed+age*.49))
       transform.scale(V(size*1.56,size,1))
       billows.push({transform,col:gravel?[.84,.605,.393]:[.74,.84,.91]})
     }
   }
   if(storm>.11)for(let j=0;j<splashes.length*storm;j++){
     let [z,l,life,scale]=splashes[j]
     let a=z+18*Math.floor((s+15-z)/18)
     let f=fract(clock*3.14+life),d=(.023+f*.195)*(.43+.61*scale)
     if(f>.85||!wet(a,p.path))continue
     let m=pose(a,(half(a,p.path)-.32)*l,0,p.path)
     E.draw(ripple,m.scale(V(d,1,d)))
   }
   for(let i=billows.length-1;i>=0;i--)E.draw(plume,billows[i].transform,billows[i].col)
 }
}

// Raindrops traverse a repeating volume outside the car. Project a short
// exposure of their velocity relative to the moving camera onto the lens.
export function rainfall(canvas){
 const ctx=canvas.getContext('2d'),r=rng(8817)
 let drops=Array.from({length:2460},()=>[r(),r(),r(),r(),r()])
 let beads=Array.from({length:86},()=>[r(),r(),r(),r(),r()])
 let active=false
 return (race,camera,fov,clock)=>{
   const p=race.me,amount=rain(p.s,p.path),mist=p.path===2?0:fallsVolume(p.s,p.path)
   const flakes=p.path!==2&&ice(p.s)&&!tunnel(p.s,p.path)
   if(!active&&amount<=.005&&mist<.15&&!flakes)return
   const ratio=min(1.5,devicePixelRatio),w=floor(innerWidth*ratio),h=floor(innerHeight*ratio)
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   ctx.clearRect(0,0,w,h)
   if(flakes){
     active=true
     for(let i=0;i<640*clamp(.6+.64*sin(p.s*.003),.24,1);i++){
       const [a,b,d,k,z]=drops[i],q=fract(z+clock*.044+p.s*.0072),spread=.4+1.62*q*q
       const x=w*(.5+(a-.5)*spread+.019*sin(d*30+clock)+.048*k*q)
       const y=h*(.46+(fract(b+clock*(.04+.04*d))-.5)*spread)
       ctx.fillStyle='rgba(217,244,255,'+(.1+.62*q)*(1-q**8)+')'
       ctx.beginPath();ctx.arc(x,y,(.55+.84*q+1.9*k*q)*ratio,0,2*PI);ctx.fill()
     }
     return
   }
   active=amount>.005||mist>.15
   if(!active)return
   const focal=.5*h/Math.tan(fov*PI/360)
   const v=V(0,0,-1).transformDirection(pose(p.s,p.l,0,p.path)).multiplyScalar(p.v)
   let inv=camera.clone().invert().elements,eye=V().setFromMatrixPosition(camera)
   let windX=1.7+sin(clock*1.8)
   // Pin the cells to the mountain with a 36 m wrap on either horizontal axis.
   if(amount>.005)for(let level=0;level<3;level++){
     ctx.strokeStyle='rgba(223,239,254,'+amount*[.22,.36,.53][level]+')'
     ctx.lineWidth=ratio*[.66,.9,1.12][level]
     ctx.beginPath()
     for(let i=level;i<drops.length;i+=3){
       let [a,b,d,k,e]=drops[i],speed=8.1+6.2*k
       let x=36*(fract(a+(2*clock-eye.x)/36)-.5)
       let z=36*(fract(b+(.46*clock-eye.z)/36)-.5)
       let y=14*(fract(d-(speed*clock+eye.y)/14)-.5)
       if(y < -3.4)continue
       let depth=-(x*inv[2]+y*inv[6]+z*inv[10])
       if(depth<.84)continue
       let px=focal*(x*inv[0]+y*inv[4]+z*inv[8])/depth
       let py=-focal*(x*inv[1]+y*inv[5]+z*inv[9])/depth
       if(abs(px)>.55*w||abs(py)>.55*h)continue
       let dx=windX-v.x,dy=-speed-v.y,dz=.46-v.z
       let kx=dx*inv[0]+dy*inv[4]+dz*inv[8],ky=dx*inv[1]+dy*inv[5]+dz*inv[9],kz=dx*inv[2]+dy*inv[6]+dz*inv[10]
       let span=(.009+.0075*e)/max(2.7,depth)*(1.1-.41*min(1,abs(p.v)/41))
       ctx.moveTo(w/2+px,h/2+py)
       ctx.lineTo(w/2+px+span*(focal*kx+px*kz),h/2+py+span*(-focal*ky+py*kz))
     }
     ctx.stroke()
   }
   // Highlight the lower and shade the upper edge of water on the camera.
   let lens=max(amount,mist*.73)
   for(let [a,b,k,u,z] of beads){
     const t=fract(clock*(.15+.32*z)+k)
     let x=(a+.008*t*sin(u*13))*w,y=(b+.105*t**3)*h
     if(abs(x-w*.5)<w*.25&&abs(y-h*.49)<h*.29)continue
     let rad=ratio*(.68+3.49*u**2)*min(1,t*12,(1-t)*5)
     if(rad<.46)continue
     ctx.lineWidth=.72*ratio
     ctx.strokeStyle='rgba(22,36,47,'+.53*lens+')'
     ctx.beginPath();ctx.ellipse(x,y,rad,rad*(1+.43*z),.09,PI-.27,2*PI+.3);ctx.stroke()
     ctx.strokeStyle='rgba(238,251,255,'+.78*lens+')'
     ctx.beginPath();ctx.ellipse(x,y,rad,rad*(1+.43*z),.09,.26,2.55);ctx.stroke()
   }
 }
}
