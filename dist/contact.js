import {adjacent,limit,transfer,separation} from './route.js'
import {garage,drivers} from './fleet.js'
import {clamp} from './engine.js'
import {impact,burst} from './traffic.js'
const {abs,min,max,sign,sin,PI}=Math
export function ready(r,c=r.me){
 return !c.flightFrame&&c.v>13&&!c.spinTime&&!c.cooldown&&!(c===r.me&&r.repair)&&r.cars.length>1
}
export function target(r,c=r.me,dir=0){
 let best=null,range=20
 for(const d of r.cars){
   if(d===c||d.flightFrame||d.finish||d.guard||d.spinTime||c.path!==d.path)continue
   const dx=d.l-c.l,dz=d.s-c.s
   if(dz< -3.9||dz>8.8||abs(dx)>5.95||dir&&dx*dir<-.2)continue
   if(dz>4.46&&c.v+8<d.v+(dz-4.5)*1.5)continue
   let cost=abs(dz)*1.35+abs(dx)
   if(cost<range){range=cost;best=d}
 }
 return best
}
function say(r,t,span=1.15){r.callout=t;r.callTime=span}
// Online play listens for knockouts between players
export const contactHooks={knock:null}
export function struck(r,attacker,victim,direction,force){
 if(victim.guard||victim.spinTime||victim.finish||r.repair&&victim===r.me)return
 knock(r,attacker,victim,direction,force)
}
function lunge(c,d){
 c.ram=.46
 c.cooldown=c.id?6.8+c.id*.47:3.25
 c.aim=d
 c.v=min(82,c.v+6.8)
 c.boosting=true
}
export function combat(r,keys,dt){
 const p=r.me
 for(let c of r.cars){
   for(let prop of ['cooldown','guard','ram','spinTime','strike','warning'])c[prop]=max(0,c[prop]-dt)
   c.push*=Math.exp(-3.8*dt)
   c.twist=0
   if(c.spinTime){
     const t=1-c.spinTime/1.27
     const full=2*PI*(1-(1-t)**2)
     c.twist=full*c.spinDir
     c.braking=true
   }
   if(c.ram&&(!c.aim||c.aim.path!==c.path))c.ram=0
 }
 r.aimDir=keys.turn||0
 if(keys.ram&&!r.ramHeld&&r.cars.length>1){
   const d=target(r,p,keys.turn)||target(r)
   if(ready(r)&&d){lunge(p,d);say(r,'Ram  ·  '+drivers[d.id],.53)}
   else if(!p.spinTime)say(r,p.cooldown?'Ram charging':p.v<=13?'Ram above 47 km/h':'Move closer to a rival',.8)
 }
 r.ramHeld=!!keys.ram
 if(!r.stage.world||r.time<4.5)return
 for(const c of r.cars.slice(1)){
   if(c.finish||c.remote||!ready(r,c))continue
   if(c.threat){
     if(!c.warning){
       let d=c.threat;c.threat=null
       if(d===target(r,c)&&!d.guard&&!d.ram&&(!d.id?r.time>r.safeUntil:true))lunge(c,d)
     }
   }else if(r.time>c.nextAttack){
     c.nextAttack=r.time+2.7+c.id*.27
     const d=target(r,c)
     if(!d||d.ram||d.id===0&&r.time<r.safeUntil||abs(d.l-c.l)>4.8)continue
     if(d.id===0){
       if(r.cars.some(a=>a.threat===p))continue
       say(r,drivers[c.id]+' attacking from '+(c.l<p.l?'left':'right'),.88)
     }
     c.threat=d;c.warning=d.id?.18:.85
   }
 }
}
export function steerContact(c,dt){
 if(c.ram&&c.aim){
   const d=c.aim.l-c.l
   c.lat=clamp(d*7,-14,14)
   c.boosting=true
 }
 if(c.spinTime)c.lat*=Math.exp(-19*dt)
 c.lat+=c.push*dt*9
}
function knock(r,attacker,victim,direction,force){
 const player=r.me
 const dmg=clamp(.55+force*.03,.6,1)
 victim.spinTime=1.27;victim.spinDir=direction
 victim.push=direction*9.5*dmg;victim.lat=direction*6
 victim.guard=4.3;victim.ram=0;victim.threat=null;victim.warning=0
 victim.v*=.35;victim.cooldown=4.5
 attacker.v*=.95;attacker.push=-direction*2.2
 attacker.knocks++;attacker.ram=0
 victim.dents[direction>0?2:3]=min(1,victim.dents[direction>0?2:3]+.54)
 if(victim===player||attacker===player)r.safeUntil=r.time+6.7
 if(victim===player){
   r.scrape=0;impact(r,'side',-direction,30)
   r.grace=1.44;say(r,drivers[attacker.id]+' spun you out',1.32)
 }else if(attacker===player){
   r.boost=min(1,r.boost+.31);r.hit=.44
   r.events.push({kind:'impact',level:.63})
   say(r,'Knockout  ·  '+drivers[victim.id]+'   +31% nitro',1.47)
 }else if(abs(player.s-victim.s)<46){
   r.events.push({kind:'impact',level:.24})
   if(r.callTime<=0)say(r,drivers[attacker.id]+' knocked '+drivers[victim.id],.94)
 }
 if(abs(player.s-victim.s)<72)burst(r,victim.s,victim.l,victim.v,.8,victim)
 victim.burn=2.4
 contactHooks.knock?.(r,attacker,victim,direction,force)
}
export function contacts(r){
 const p=r.me
 for(let i=0;i<r.cars.length;i++)for(let j=i+1;j<r.cars.length;j++){
   const a=r.cars[i],b=r.cars[j],ds=a.s-b.s,dl=separation(a,b)
   if(a.flightFrame||b.flightFrame||a.finish||b.finish||!adjacent(a,b)||abs(ds)>=4.61||abs(dl)>=2.09||a.spinTime||b.spinTime||a===p&&(r.repair||r.grace))continue
   const rear=ds>0?b:a,front=rear===a?b:a
   const side=abs(ds)<3.48||abs(dl)>1.95
   const speed=max(0,rear.v-front.v),closing=max(0,(dl>0?-1:1)*(a.lat-b.lat))
   const aHit=a.ram&&a.aim===b,bHit=b.ram&&b.aim===a
   let attacker=aHit||bHit?(aHit&&bHit?(a.v*garage[a.model].mass>b.v*garage[b.model].mass?a:b):aHit?a:b):null
   if(!attacker){
     if(!side&&speed>13&&rear.boosting)attacker=rear
     if(side&&closing>5.8&&(a.boosting||b.boosting))attacker=a.boosting?a:b
   }
   if(attacker&&attacker.v>12){
     const victim=attacker===a?b:a
     if(!victim.guard&&!attacker.strike){
       const dir=abs(dl)>.25?sign((attacker===a?-1:1)*dl):victim.l>0?-1:1
       knock(r,attacker,victim,dir,(speed+closing+8)*garage[attacker.model].mass/garage[victim.model].mass)
       attacker.strike=.63
       continue
     }
   }
   if(!side){
     rear.s=max(r.startAt-2,front.s-4.625);transfer(rear)
     if(speed>0){rear.v-=speed*.89;front.v=min(80,front.v+speed*.21)}
   }else{
     const t=garage[b.model].mass/(garage[a.model].mass+garage[b.model].mass)
     const diff=(2.115-abs(dl))*(dl>=0?1:-1)
     a.l=clamp(a.l+diff*t,-limit(a.s,a.path),limit(a.s,a.path))
     b.l=clamp(b.l-diff*(1-t),-limit(b.s,b.path),limit(b.s,b.path))
     if(!a.strike&&!b.strike){
       const push=(2.6+closing*.62)*sign(diff)
       a.lat+=push*t;b.lat-=push*(1-t)
       a.push=push*t;b.push=-push*(1-t)
       a.strike=b.strike=.27
     }
   }
   if(a===p)r.contact(side?'side':rear===p?'front':'rear',dl>0?-1:1,side?closing+speed*.31:speed)
 }
}
