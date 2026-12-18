import {resetStunts,rollTyres,raceLine,obstacles} from './gp-stunts.js'
import {drivers} from './fleet.js'
import {clamp,mix} from './engine.js'
import {impact,updateWorld} from './traffic.js'
import {gpRead,lapLength,progress,sectorAt,lineAt,paceAt,nextTurn,energyZone,turnSpeed} from './porto.js'
const {PI,sin,cos,abs,min,max,exp,sign,floor}=Math
const damp=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt))
const pace=[1,.862,.921,.89,.934,.95,.966]
export const gearGP=v=>v<.5?['N',.35]:[1+[17,29,40,51,62,73,83].filter(t=>v>=t).length,clamp((v%11)/27+.57,0,1)]
export function driverName(r,c){
 return c.id?drivers[c.id]:r.driver||'You'
}
export function timing(r){
 return r.cars.slice().sort((a,b)=>b.s-a.s||(a.finish||Infinity)-(b.finish||Infinity)||a.id-b.id)
}
export function gapToLeader(c,first){
 if(first===c)return c.finish?timeLap(c.finish):'Leader'
 if(c.finish&&first.finish)return '+'+(c.finish-first.finish).toFixed(2)+'s'
 const metres=Math.round(first.s-c.s)
 return metres>=lapLength?'+'+floor(metres/lapLength)+'L':metres+' m'
}
export function setGP(r){
 resetStunts(r)
 r.lapStart=0;r.times=[];r.lastLap=0;r.segment=1;r.drs=false;r.ers=false;r.aimDir=0
 r.cars.forEach((c,i)=>{
    Object.assign(c,{s:i*7.35,l:i%2?-2.17:2.17,steer:0,wing:true,flap:0,slip:0,attempt:0,aimSide:0,kerb:0})
 })
}
function message(r,text,d=1.23){r.callout=text;r.callTime=d}
export function timeLap(t){const ms=Math.round(t*1000);return floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0')}
function announceLap(r){
 const t=r.time-r.lapStart
 r.lapStart=r.time;r.lastLap=t
 r.times.push(t)
 if(r.me.finish){r.callTime=0;return}
 r.integrity=min(100,r.integrity+22)
 r.boost=min(1,r.boost+.4)
 r.events.push({kind:'bonus'})
 message(r,(r.times.length===r.stage.laps-1?'Final lap':'Lap '+(r.times.length+1))+'  ·  '+timeLap(t),2.36)
}
export function brakeGuide(c){
 const {t,gap}=nextTurn(c.s),limit=turnSpeed(t)
 const late=c.v>limit+3&&gap<(c.v*c.v-limit*limit)/64+23
 return {number:t.number,late,gap,dir:t.delta<0?'Left':'Right',speed:Math.round(limit*3.6),k:t.k}
}
// Closed course. A car losing a lap can still be caught on the actual tarmac.
export const relative=(a,b)=>progress(a.s-b.s+lapLength*.5)-lapLength*.5
function contacts(r){
 const n=r.cars.length
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const a=r.cars[i],b=r.cars[j]
   if(a.finish||b.finish||abs(a.lift-b.lift)>1.05||!i&&(r.repair||r.grace))continue
   const d=relative(a,b),w=a.l-b.l
   if(abs(d)>5.04||abs(w)>2.07)continue
   const back=d>0?b:a,front=d>0?a:b,rel=max(0,back.v-front.v)
   const side=abs(d)<4.04||abs(w)>1.85
   const closing=side?abs(a.lat-b.lat):rel
   if(!i&&closing>2)impact(r,side?'side':back===a?'front':'rear',w>=0?-1:1,closing*.74)
   if(side){
     const push=(2.085-abs(w))*(w>=0?1:-1)*.51
     a.l=clamp(a.l+push,-8.64,8.64);b.l=clamp(b.l-push,-8.64,8.64)
     a.lat+=push*6;b.lat-=push*6
   }else{
     back.s=max(0,back.s-(5.06-abs(d)))
     back.v=max(0,back.v-rel*.94-.17);front.v=min(95,front.v+.1*rel)
   }
 }
}
export function driveGP(r,keys,dt){
 const p=r.me
 r.gas=(keys.gas||keys.boost)&&!keys.brake&&!r.repair
 r.drs=r.ers=r.charge=false
 rollTyres(r,dt)
 const lapBefore=floor(p.s/lapLength)
 for(let c of r.cars){
   if(c.finish||c.remote)continue
   const human=!c.id,s=c.s,k=gpRead(s,'curve'),v=c.v,lim=paceAt(s),onEdge=abs(c.l)>6.78
   let behind=Infinity,block=null,carGap=Infinity
   for(let d of r.cars){
     if(c===d||d.finish)continue
     const gap=relative(d,c)
     if(gap<=0||gap>85)continue
     behind=min(behind,gap)
     if(gap<carGap&&abs(c.l-d.l)<2.3){block=d;carGap=gap}
   }
   const drs=energyZone(s)&&v>33&&behind<min(72,v*1.12)
   let input=0,braking=false,acc=0
   if(human){
     input=r.repair?0:keys.turn||0
     braking=!!keys.brake||!!keys.slide
     r.drs=drs&&!braking
     r.charge=r.ers=!!keys.boost&&r.gas&&r.boost>.006&&v>5
     c.boosting=r.ers
     r.boost=clamp(r.boost+dt*(r.ers?-.163:braking&&v>8?.144:.002),0,1)
     acc=braking?-36:r.gas?16.3-.00204*v*v+ (r.drs?5.25:0)+(r.ers?10.6:0):-5.4
     if(r.repair)acc=0
   }else{
     const gap=p.s-c.s
     const strength=pace[c.id]*clamp(1+gap*.00029,.85,1.125)
     let goal=lim*strength
     if(gap< -90&&s<r.end-460)goal=max(lim*.67,goal+max(-15,(gap+90)*.067))
     c.boosting=goal>80&&c.id%3===floor(r.time*.32)%3&&s>74
     if(drs)goal+=5
     c.attempt=max(0,c.attempt-dt)
     const ideal=lineAt(c.s+min(v*.24,15))
     if(s>=70&&block&&carGap<max(16,v*.6)&&!c.attempt&&block.v<c.v+4){
       const lane=block.l>0?-1:1
       const open=d=>d===c||d.finish||abs(relative(d,c))>13||abs(d.l-(block.l+lane*2.9))>2.2
       if(r.cars.every(open)){
         c.aimSide=clamp(block.l+lane*3.1,-5.7,5.7)
         c.attempt=1.26
       }
     }
     let goalL=s<80?(c.id%2?-2.17:2.17):c.attempt?c.aimSide:ideal*.71+sin(s/81+c.id*2.63)*1.14
     for(let d of r.cars)if(c!==d&&!d.finish&&abs(relative(d,c))<5.9&&abs(d.l-c.l)<2.73&&abs(goalL-d.l)<2.65)
       goalL=clamp(d.l+(c.l<d.l?-2.61:2.61),-6.46,6.46)
     goalL=raceLine(c,goalL)
     if(block&&carGap<11&&!c.attempt)goal=min(goal,max(0,block.v+1.1*(carGap-7)))
     const torque=14+c.id*.32+(c.boosting?4:0)+(drs?3:0)
     acc=clamp((goal-v)*3.2,-35,torque-.00158*v*v)
     if(r.time<c.id*.046+.075)acc=0
     braking=acc< -5
     input=clamp((goalL-c.l)*.263-c.lat*.035+(k*v*v*.118)/12,-1,1)
   }
   c.flap=damp(c.flap,drs&&!braking?1:0,13,dt)
   if(onEdge)acc-=abs(c.l)>7.82?max(14,v*.49):.11*v
   // Slip only when lateral demand exceeds grip. Grass and gravel slow the car.
   const slip=max(0,abs(k)*v*v-40)
   const drift=sign(k)*min(21,abs(k)*v*v*.118+slip*.27)
   if(slip>4)acc-=min(18,slip*.39)
   c.steer=damp(c.steer,input,human?13:16,dt)
   if(c.flyGP){
     acc=0
     c.lat=damp(c.lat,c.steer*5.15,3.15,dt)
   }else c.lat=damp(c.lat,c.steer*min(12.8,v*.57)-drift,9,dt)
   c.l+=c.lat*dt
   if(abs(c.l)>8.65){
      if(human&&v>12&&sign(c.l)*c.lat>.8)impact(r,'wall',sign(c.l),min(34,v*.38+abs(c.lat)))
      c.l=8.61*sign(c.l);c.lat*=-.21;acc-=v*.58
   }
   c.v=clamp(v+acc*dt,0,human?(r.drs||r.ers?97:92):96)
   c.s+=c.v*dt/max(.6,1-k*c.l)
   c.braking=braking
   c.spin-=c.v*dt/.356
   c.yaw=damp(c.yaw,clamp(c.lat/max(v,17)*.56+c.steer*.04,-.29,.29),11,dt)
   c.pitch=damp(c.pitch,braking&&v>5?-.021:.006,9,dt)
   c.lean=damp(c.lean,clamp(k*v*.041,-.055,.055),8,dt)
   c.kerb=abs(c.l)>6.54&&abs(c.l)<7.82?.032*sin(c.s*3):0
   obstacles(r,c,s,dt)
   c.dim=1
   if(c.s>=r.end){c.s=r.end;c.finish=r.time}
 }
 contacts(r);updateWorld(r,dt)
 r.rank=timing(r).indexOf(p)+1
 r.segment=sectorAt(p.s)
 if(p.finish||floor(p.s/lapLength)>lapBefore&&floor(p.s/lapLength)>r.times.length)announceLap(r)
 if(p.finish)r.state='finish'
}
