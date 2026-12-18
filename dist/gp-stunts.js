// The lip, ring, tyre packs and driving aids share one set of track coordinates.
// All positions are in metres along a lap, measured from the start line.
import {progress,lapLength,turns} from './porto.js'
import {clamp,mix} from './engine.js'
import {impact} from './traffic.js'
const {abs,sign,max,min,floor,atan2}=Math
export const rise=1.44,runup=18,entrySpeed=30,centreY=4.31,bore=3.27,radius=4.29
export const hoops=[137,962,1633,2615].map((lip,i)=>({
  i,lip,s:lip+24,l:i%2?-3.58:3.58,side:i%2?-1:1,kind:'ring'
}))
// Opposed stacks protect the inside of three fast chicanes.
export const blocks=[2331,2414,2871,2950,3538,3621].map((s,i)=>({
  i:i+4,s,l:[1,-1,-1,1,1,-1][i]*4.74,side:[1,-1,-1,1,1,-1][i],kind:'wall'
}))
export const barriers=turns.map(t=>({s:t.start+t.size*.57,side:-sign(t.delta),len:min(25,t.size*.66)}))
// Shorter packs line the start lights and pit exit on both sides.
for(const side of [-1,1])for(const [s,len] of [[28,7.35],[50,11],[195.85,7.35]])barriers.push({s,len,side})
export const tasks=[...hoops,...blocks].sort((a,b)=>a.s-b.s)
export const rampY=u=>rise*u*u
const broken=(r,g)=>r.broken[g.i]>r.time
export function resetStunts(r){
 Object.assign(r,{rings:0,chain:0,longest:0,tyreHits:0,cleanBlocks:0,loose:[],broken:Array(tasks.length).fill(0)})
 for(const c of r.cars)Object.assign(c,{lift:0,bank:0,flyGP:null,takeoff:null,wallTime:0,fall:null,land:0})
}
export function upcoming(r){
 const p=r.me,s=progress(p.s)
 if(p.flyGP)return {g:p.flyGP.g,meters:p.flyGP.g.s-s}
 for(let g of tasks){
   const meters=(g.lip??g.s)-s
   if(meters<0||g.kind==='wall'&&broken(r,g))continue
   if(meters<=(g.kind==='ring'?163:118))return {g,meters}
   break
 }
 return null
}
// Stagger the field. Some racers target the hoop and some protect the level lane.
export function raceLine(c,l){
 const s=progress(c.s)
 for(const g of tasks){
   const d=(g.lip??g.s)-s
   if(d>(g.kind==='ring'?113:72))break
   if(g.kind==='wall'){
     if(d< -6)continue
     return mix(l,-g.side*(2.82+c.id*.263),clamp((72-d)/40,0,1))
   }
   if(d< -47)continue
   const take=c.v>24&&(c.id+g.i+floor(c.s/lapLength))%3===0
   const aim=take?g.l:-g.side*(1.55+(c.id%3)*1.76)
   return mix(l,aim,clamp((113-d)/53,0,1))
 }
 return l
}
function note(r,msg,secs=1.08){
 r.callout=msg;r.callTime=secs
}
function scatter(r,s,l,side,speed,number){
 const rand=r.rng
 for(let j=0;j<number;j++){
   r.loose.push({s:s+rand()*.7,l:l+rand()-.5,y:.36+rand()*.94,
     vx:rand()*13-6.5-side*2,vy:2.4+rand()*6,vs:speed*(.16+rand()*.57),
     a:rand()*6.28,spin:(rand()-.5)*25,life:2.65+rand()*.72,colour:j%3})
 }
 if(r.loose.length>34)r.loose.splice(0,r.loose.length-34)
}
export function rollTyres(r,dt){
 // Give the pack time to clear a broken stack before it is rebuilt.
 for(const g of tasks)if(r.broken[g.i]&&r.broken[g.i]<=r.time){
   r.broken[g.i]=r.cars.some(c=>!c.finish&&abs(progress(c.s)-g.s)<15)?r.time+.5:0
 }
 for(let t of r.loose){
   t.life-=dt;t.a+=dt*t.spin;t.s+=t.vs*dt;t.l+=t.vx*dt
   t.y+=dt*t.vy;t.vy-=14*dt
   if(t.y<.37){
     t.y=.37;t.vy=abs(t.vy)*.52;t.vs*=.81;t.vx*=.82;t.spin*=.9
   }
   if(abs(t.l)>9.2){t.l=sign(t.l)*9.2;t.vx*=-.46}
 }
 if(r.loose.length)r.loose=r.loose.filter(t=>t.life>0)
}
function crash(r,c,g,side,graze=false){
 const human=c===r.me,speed=c.v,edge=!g
 if(c.wallTime>0||human&&r.repair)return
 c.wallTime=graze?.61:.41
 const f=min(45,speed*(edge?.28:.51)+abs(c.lat)*.84)
 const l=edge?side*9.02:clamp(c.l+side*.4,-8.6,8.6)
 if(g)r.broken[g.i]=r.time+2.4
 if(speed>4)scatter(r,c.s+(edge?0:1.88),l,side,speed,edge?4:8)
 if(human){
   if(speed>4)impact(r,edge?'wall':'front',side,f)
   r.chain=0;r.tyreHits++
   note(r,edge?'Tyre wall':g.kind==='ring'?'Ring clipped':'Barrier hit',.82)
 }else{
   c.dents[edge?(side<0?2:3):0]=min(.75,c.dents[0]+.24)
 }
 c.v*=graze?.82:.565
 c.lat=-side*(graze?2.9:4.9)
 c.yaw+=side*.108
}
function recharge(r,amount){
 const before=r.boost
 r.boost=min(1,before+amount)
 const added=Math.round((r.boost-before)*100)
 return added?'+'+added+'% ERS':'ERS full'
}
function land(r,c,air){
 const gap=abs(c.l-air.g.l),clean=air.passed&&gap<2.2
 c.lift=c.bank=0;c.flyGP=null;c.land=.26
 if(c!==r.me){if(clean)c.v=min(96,c.v+3.5);return}
 const metres=Math.round(c.s-air.start)
 r.airMetres+=metres
 if(!air.passed){r.chain=0;return}
 if(!clean){
   r.chain=0
   c.v*=.88
   note(r,'Wide landing  ·  '+metres+' m')
   return
 }
 r.rings++;r.chain++;r.longest=max(r.longest,r.chain)
 const perfect=gap<=1.15&&air.offset<=1.12
 if(perfect)r.perfect++
 const reward=recharge(r,perfect?.32:.19)
 c.v=min(96,c.v+(perfect?7.5:4.5))
 r.events.push({kind:'bonus'})
 note(r,(perfect?'Perfect':'Clean')+'  ·  '+metres+' m  ·  '+(r.chain>1?'×'+r.chain+'  ·  ':'')+reward,1.38)
}
// Once clear of the lip, the car follows a ballistic trajectory with an
// additional speed-dependent vertical load. Steering cannot change airtime.
function flight(r,c,dt){
 const a=c.flyGP
 a.time+=dt
 c.lift=rise+a.vy*a.time-.5*a.gravity*a.time*a.time
 c.bank=atan2(a.vy-a.gravity*a.time,a.speed)*clamp(c.lift/.93,0,1)
 if(c.lift<=0)land(r,c,a)
}
export function obstacles(r,c,oldS,dt){
 const human=c===r.me,s=progress(c.s),before=s-(c.s-oldS)
 c.wallTime=max(0,c.wallTime-dt);c.land=max(0,c.land-dt)
 const wasOn=c.takeoff
 c.takeoff=null
 if(c.flyGP)flight(r,c,dt)
 else if(!c.fall)c.lift=c.bank=0
 if(human&&r.repair)return
 for(let g of hoops){
   const d=s-g.lip,offset=abs(c.l-g.l)
   if(d< -runup||d>28)continue
   if(!c.flyGP&&!c.fall&&offset<=2.56){
     if(d<0&&(wasOn===g||d< -runup*.42)){
       const u=1+d/runup
       c.lift=rampY(u);c.bank=atan2(2*rise*u,runup)
       c.takeoff=g
     }else if(d>=0&&before<g.lip&&wasOn===g&&c.v>=entrySpeed){
       const speed=c.v
       c.flyGP={g,start:c.s-d,vy:speed*2*rise/runup+1.65,gravity:9.81+.0048*speed*speed,
         speed,time:0,passed:false,offset}
       c.lat*=.6
       flight(r,c,d/speed)
       if(human){r.jumps++;r.events.push({kind:'air'})}
     }
   }
   if(before<g.s&&s>=g.s){
     if(c.flyGP?.g===g){
       const a=c.flyGP
       a.offset=offset
       // Farthest bottom/top corner of the open-wheel car must clear the bore.
       const side=offset+1.025,up=abs(c.lift+.64-centreY)+.64
       a.passed=side*side+up*up<bore*bore
       if(!a.passed)crash(r,c,g,sign(c.l-g.l)||g.side,true)
     }else if(offset<3.02&&!broken(r,g))crash(r,c,g,g.side)
     else if(human)r.chain=0
   }
 }
 if(c.flyGP)return
 // A slow approach or driving off the side drops the car back to the road.
 if(wasOn&&!c.takeoff&&!c.fall){
   const u=clamp(1+(before-wasOn.lip)/runup,0,1)
   c.fall={v:c.v*2*rise*u/runup,h:rampY(u)}
 }
 if(c.fall){
   c.fall.v-=16*dt;c.fall.h+=c.fall.v*dt
   c.lift=max(0,c.fall.h)
   c.bank=atan2(c.fall.v,max(18,c.v))*clamp(c.lift/.8,0,1)
   if(!c.lift){c.fall=null;c.land=.12}
 }
 for(let g of blocks){
   if(before+2<g.s&&s+2>=g.s&&!broken(r,g)){
     if(g.side*c.l>-.72)crash(r,c,g,g.side)
     else if(human){
       r.cleanBlocks++
       if(g.side*c.l> -2.14){
         const reward=recharge(r,.08)
         r.events.push({kind:'pass',level:.9})
         note(r,'Close shave  ·  '+reward,.74)
       }
     }
   }
 }
 if(abs(c.l)>7.68){
   for(let wall of barriers)if(wall.side*c.l>7.68&&abs(s-wall.s)<wall.len*.5+1.5){
     if(c.lat*wall.side>0||abs(c.l)>7.8)crash(r,c,null,wall.side,true)
     c.l=wall.side*7.676;c.lat=-wall.side*abs(c.lat)
   }
 }
}
