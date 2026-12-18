import {V,mat,clamp,mix,Batch,sheet} from './engine.js'
import {jumps,len,rise} from './launches.js'
export {jumps}
import {at,heading,limit,altitude} from './route.js'
import {beam} from './highway.js'
import {impact,burst} from './traffic.js'
const {min,max,round,abs,cos,sin,atan2,hypot,PI,sign}=Math
const perfect=1.56
const ease=t=>t*t*(3-2*t)
export const nextJump=c=>jumps.find(a=>c.path===a.path&&a.s>=c.s-1&&a.s-c.s<185)
const active=(c,a)=>!c.id||(a.id+c.id*2)%5<2
export function planJump(r,c,lane){
  if(!r.stage.world||r.quest||!c.path)return lane
  const a=nextJump(c)
  return a&&active(c,a)&&a.s-c.s<112?a.l:lane
}
export const inAir=c=>!!(c.flight||c.ramp)
function note(r,t,d){r.callTime=d;r.callout=t}
function climb(c,u){
  const h=rise*(.18*u+.82*u*u)
  c.flightFrame={loc:at(c.s,c.l,h,c.path),direction:heading(c.s,c.path)+c.yaw,angle:Math.atan((.18+1.64*u)*rise/len+(altitude(c.s+1,c.path)-altitude(c.s-1,c.path))*.5),roll:0,zoom:u*.31}
}
export function rampEntry(r,c,last){
  if(!r.stage.world||r.quest||!c.path||c.spinTime||c.finish||r.repair&&c===r.me)return
  let a=c.ramp||nextJump(c)
  if(!a)return
  if(!c.ramp){
    if(c.s<a.s-len)return
    if(last>a.s-len||abs(c.l-a.l)>2.78){
      // Keep cars using the bypass from clipping into the ramp's side.
      const side=-sign(a.l)
      if(c.s<a.s+1&&side*(c.l-a.l)<3.86){
        c.l=clamp(a.l+side*3.86,-limit(c.s,c.path),limit(c.s,c.path))
        if(c.lat*side<0)c.lat*=-.15
      }
      return
    }
    c.ramp=a;c.guard=max(c.guard,1.2);c.ram=0;c.warning=0;c.threat=null;c.push=0
    c.lat*=.3
    if(c===r.me){r.grace=max(r.grace,.86);r.events.push({kind:'pass',level:.59})}
  }
  const u=clamp(1-(a.s-c.s)/len,0,1)
  const offset=clamp(c.l-a.l,-2.7,2.7)
  c.l=clamp(a.l+offset,-limit(c.s,c.path),limit(c.s,c.path))
  // Powered launch strip. Line and entry speed both influence the jump.
  c.v=max(c.v,43+23*u);c.boosting=true
  climb(c,u)
  if(c.s<a.s)return
  c.ramp=null
  const origin=at(a.s,c.l,rise,a.path),dest=at(a.end,a.dest,0,-a.path)
  const span=hypot(dest.x-origin.x,dest.z-origin.z)
  const flightTime=clamp(span/max(69,c.v+7)+(a.low?.44:.32),a.low?1.86:1.47,2.87)
  const dh=dest.y-origin.y
  const arch=max(.125*19.8*flightTime**2,a.low?12+dh*.24:12.2)
  c.flight={a,origin,dest,span,arch,flightTime,time:0,u:0,offset:offset*.9,lat:c.lat*.18,v:c.v,first:heading(a.s,a.path),last:heading(a.end,-a.path)}
  c.guard=flightTime+.45;c.lat=0
  if(c===r.me){
    r.events.push({kind:'air'});r.hit=.12;r.grace=flightTime+.39
    r.callTime=0;r.charge=false;r.boostTimer=0
  }
}
// Horizontal travel uses end tangents from each real road. The vertical term is
// a ballistic arc with a constant downward acceleration for each flight.
export function flightPoint(f,u){
  const {span,origin,dest,first,last,arch}=f
  const scale=span*.65
  const p=origin.clone().lerp(dest,ease(u))
  const da=u*(1-u)*(1-u)*scale,db=u*u*(u-1)*scale
  p.x+=da*sin(first)+db*sin(last)
  p.z-=da*cos(first)+db*cos(last)
  p.y=mix(origin.y,dest.y,u)+4*arch*u*(1-u)
  return p
}
export function flyStep(r,c,keys,dt){
  const me=c===r.me,f=c.flight,{a}=f
  f.time+=dt
  const u=f.u=min(1,f.time/f.flightTime)
  const turn=me?keys.turn||0:clamp(-.45*f.offset,-1,1)
  f.lat=mix(f.lat,turn*4.1,1-Math.exp(-5*dt))
  f.offset=clamp(f.offset+dt*f.lat,-5.4,5.4)
  const pos=flightPoint(f,u),vel=flightPoint(f,u+.001).sub(flightPoint(f,u-.001))
  const yaw=atan2(vel.x,-vel.z)
  const x=f.offset*ease(u)
  pos.x+=x*cos(yaw);pos.z+=x*sin(yaw)
  const pitch=clamp(atan2(vel.y,hypot(vel.x,vel.z)),-.51,.47)
  const lean=sin(PI*u)*(sign(a.l)*.18+f.lat*.061)
  c.s=mix(a.s,a.end,u);c.path=u<.5?a.path:-a.path;c.l=u<.5?a.l:a.dest
  c.v=min(88,f.v+13*u);c.yaw=0;c.spin-=c.v*dt/.353;c.pitch=c.lean=0;c.twist=0;c.braking=false;c.boosting=u<.38
  c.flightFrame={loc:pos,direction:yaw,angle:pitch*(.54+.43*sin(PI*u)),roll:lean,zoom:(1-u)*.31+sin(u*PI)*.81}
  if(u<1)return
  const edge=limit(a.end,-a.path)
  const clean=abs(f.offset)<perfect,hard=abs(f.offset)>3.22
  c.flight=null;c.flightFrame=null;c.l=clamp(a.dest+f.offset,-edge+.32,edge-.32)
  c.lat=f.lat*.6;c.pitch=-.054;c.v=hard?max(34,f.v*.7):min(82,f.v+(clean?12:4))
  c.guard=.52;c.boosting=clean;c.target=c.l;c.strike=.25
  if(!me)return
  r.jumps++;r.airMetres+=a.metres;r.grace=0
  if(clean){
    r.perfect++;r.boost=min(1,r.boost+.43);r.boostTimer=1.02
    r.events.push({kind:'bonus'})
  }else if(hard)impact(r,'wall',sign(f.offset),29)
  r.grace=.54;r.hit=clean?.2:hard?.59:.29
  r.events.push({kind:'impact',level:hard?.6:.23})
  burst(r,c.s-1.6,c.l,c.v,.32,c)
  note(r,(clean?'Perfect landing':hard?'Hard landing':'Landed')+'  ·  '+a.metres+' m'+(clean?'  +43% nitro':''),1.57)
}
export function stuntPose(c){
  const {loc,direction,angle,roll}=c.flightFrame
  return mat(loc.x,loc.y+.015,loc.z,angle,-direction,roll)
}
export function flightView(c,mode,slim){
  const {loc,direction:h,angle,roll,zoom}=c.flightFrame
  const look=mode===2?1:0
  const y=(look?1.21:mode===1?3.95:2.59)+slim*.64+zoom*(look?.2:3.2)
  const back=look?-.19:(mode===1?9.1:6.95)+slim*1.45+zoom*3.34
  const eye=loc.clone().add(V(-sin(h)*back,y-angle*back*.38,cos(h)*back))
  let point=loc.clone().add(V(sin(h)*6,.63+angle*4.31,-cos(h)*6))
  if(c.flight){
    const {a,u}=c.flight
    const aim=at(a.end+5,a.dest,.18,-a.path)
    const d=aim.clone().sub(loc).normalize()
    const next=loc.clone().addScaledVector(d,6)
    next.y+=.55
    point.lerp(next,sin(PI*u)*.7)
  }
  return {eye,point,zoom,roll}
}
export function jumpModels(E){
  const ramp=new Batch(),target=new Batch()
  const p=(d,x)=>V(x,rise*(.18*d+.82*d*d)+.046,(1-d)*len)
  for(let i=0;i<16;i++){
    const a=i/16,b=a+1/16,w=2.84
    ramp.use('jumpTop').quad(p(b,-w),p(b,w),p(a,w),p(a,-w),0xffffff,-8,[0,1-b,1,1-a])
    for(let k of [-1,1]){
      const l=p(a,k*w),u=p(b,k*w)
      ramp.use().quad(l,u,V(k*w,-.28,u.z),V(k*w,-.28,l.z),i%3?0xf95516:0x141827,-1)
      beam(ramp,l,u,.153,0xffce72,-8)
      if(i%4===3)beam(ramp,l.clone().add(V(0,.08,0)),u.clone().add(V(0,.08,0)),.19,0xfff9ce,-8)
    }
  }
  ramp.use().quad(p(1,-2.84),p(1,2.84),V(2.84,-.24,0),V(-2.84,-.24,0),0x322f35)
  for(let t of [26,31,36,41,46,51])for(let k of [-1,1])beam(ramp,V(0,.072,t),V(k*1.65,.071,t+1.7),.195,0xff8d2d,-8)
  for(let k of [-1,1]){
    const x=k*2.84
    beam(ramp,V(x,.05,0),V(x,6.66,0),.16,0x14161f,-1)
    beam(ramp,V(x,5.23,0),V(x,6.67,0),.17,0xff7e25,-8)
    target.use().quad(V(x-.116,.06,-11),V(x+.116,.06,-11),V(x+.116,.06,11),V(x-.116,.06,11),0x27e7ec,-8)
    for(let j=-8;j<=8;j+=4)beam(target,V(0,.075,j),V(k*1.81,.076,j+1.56),.21,0x52ffff,-8)
  }
  // Conform each strip to changing grade and curvature, including the lead-in arrows.
  const ramps=[]
  for(const a of jumps){
    for(const takeoff of [true,false]){
      const S=takeoff?a.s:a.end,off=takeoff?a.l:a.dest,path=takeoff?a.path:-a.path
      const geo=new Batch()
      for(let {key,vertices,indices} of (takeoff?ramp:target).data.values()){
        geo.use(key)
        for(let i=0;i<vertices.length;i+=12){
          const v=at(S-vertices[i+2],off+vertices[i],vertices[i+1],path)
          geo.current.vertices.push(v.x,v.y,v.z,...vertices.slice(i+3,i+12))
        }
        geo.current.indices.push(...indices)
      }
      ramps.push([S,E.upload(geo)])
    }
  }
  return r=>{
    if(!r.stage.world||r.quest)return
    for(let [s,m] of ramps)if(s-r.me.s<280&&s-r.me.s> -31)E.draw(m)
  }
}
