import {setGP,driveGP} from './grandprix.js'
import {planJump,rampEntry,flyStep} from './stunts.js'
import {advance} from './tour.js'
import {impact,initTraffic,updateWorld,trafficAI,checkpoint} from './traffic.js'
import {clamp,mix} from './engine.js'
import {garage} from './fleet.js'
import {combat,steerContact,contacts} from './contact.js'
import {bend,shadow,total,sector,transfer,limit,stride,adjacent,separation,nextFork,stages,dirt,wet} from './route.js'
const {abs,max,min,sign,exp,sin}=Math
export const approach=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt))
export function format(seconds){
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0')+'.'+String(Math.floor(seconds*100)%100).padStart(2,'0')
}
export function drivetrain(v,gas){
  if(v<-.4)return ['R',.24+abs(v)*.06]
  let g=[14,25,37,49,62,90].findIndex(x=>x>v)
  if(g<0)g=5
  return [v<=.4?'N':g+1,clamp((v/[14,25,37,49,62,82][g])*.86+.08+(gas?.055:0),.1,1)]
}
// Automatic gear selector (P R N D) shared by the cockpit, HUD and engine sound
export const shifter={gear:'D',rev:0}
export function shifted([g,rpm]){
  const s=shifter.gear
  if(s==='P'||s==='N')return [s,.1+shifter.rev*.78]
  if(s==='R')return ['R',g==='R'?rpm:.12+shifter.rev*.2]
  return [g==='N'||g==='R'?'D':g,rpm]
}
// Pedals through an automatic gearbox: the brake never reverses, R reverses on the throttle, P holds the car
export function pedals(v,gear,throttle,brakePedal){
  let gas=false,brake=false
  const hold=()=>{if(v>.3)brake=true;else if(v< -.3)gas=true}
  if(brakePedal||gear==='P')hold()
  else if(throttle){if(gear==='D')gas=true;else if(gear==='R')brake=true}
  return {gas,brake}
}
const stageProgress=r=>r.me.s-(r.stage.end?r.startAt:0)
export class Race{
  constructor(){this.reset(garage[0].paint)}
  reset(paint,stage=this.stage||stages[0],model=0){
    shifter.gear='D';shifter.rev=0
    this.respawn=null;this.gate=0;this.wreck=null;this.cine=null;this.timeScale=1
    this.stage=stage;this.startAt=stage.start;this.end=stage.end||total
    const line=stage.start
    this.jumps=0;this.airMetres=0;this.perfect=0;this.ramHeld=false;this.safeUntil=7;this.choices=[];this.crossings=0
    this.cars=garage.map((_,i)=>{
      const slot=i===0?model:i===model?0:i
      const p=garage[slot].paint
      return {
      model:slot,knocks:0,spinTime:0,twist:0,push:0,cooldown:0,ram:0,guard:0,strike:0,warning:0,nextAttack:5.6+i*.89,dents:[0,0,0,0],
      id:i,path:stage.path,paint:i===0?paint:p===paint?garage[model].paint:p,l:i%2?-2.13:2.13,s:line+8*(i>>1)+(i%2?3.4:0),
      v:0,lat:0,steer:0,yaw:0,spin:0,dim:1,lean:0,pitch:0,braking:false,wing:[0,2,4,5].includes(slot),finish:0,
      target:i%2?-2.13:2.13
    }})
    this.me=this.cars[0];this.state='grid';this.time=0;this.boost=1;this.charge=false;this.hit=0;this.light=0;this.split=stage.end?0:Math.floor(line/sector);this.showSplit=0;this.count=3;this.rank=this.cars.length;this.gas=false;this.closed=false;this.damage=0;this.quest=null;this.run=null;this.failed="";initTraffic(this)
    if(stage.gp)setGP(this)
  }
  contact(type,side,v){impact(this,type,side,v)}
  start(){if(this.state==='grid')this.state='ready'}
  step(dt,keys){
    if(this.state==='ready'){
      this.count-=dt
      if(this.count<=0)this.state='race'
      else return
    }
    if(this.state!=='race')return
    this.time+=dt;this.hit=max(0,this.hit-dt*2.1);this.showSplit=max(0,this.showSplit-dt)
    let p=this.me
    if(this.stage.gp)return driveGP(this,keys,dt)
    combat(this,keys,dt)
    const disabled=this.repair>0||p.spinTime>0
    for(let c of this.cars){
      if(c.finish||c.remote)continue
      if(c.flight){flyStep(this,c,keys,dt);continue}
      const previousS=c.s
      let human=c===p,v=c.v,curve=bend(c.s,c.path),edge=limit(c.s,c.path),fast=abs(v)
      let input=0,acc=0
      const spec=garage[c.model],grand=this.stage.world
      const loose=dirt(c.s,c.path),damp=loose?0:wet(c.s,c.path)
      const grip=(loose?.73:1-.14*damp)*(human?spec.grip:1)
      if(human){
        input=disabled?0:keys.turn
        this.gas=!disabled&&(!!keys.gas||this.boostTimer>0)
        this.charge=!disabled&&!keys.brake&&!keys.slide&&v>1&&(this.boostTimer>0||!!keys.boost&&this.boost>.005&&this.gas)
        c.boosting=this.charge
        this.boost=clamp(this.boost+dt*(this.boostTimer>0?0:this.charge?-.235:!keys.boost&&!this.hit?.046:0),0,1)
        c.braking=keys.brake||keys.slide
        if(keys.brake)acc=v>.15?-24:-5
        else if(this.gas)acc=(v<0?21:spec.power)*(.8+.002*this.integrity)-v*v*spec.power/(spec.top*spec.top)+(this.charge?18:0)
        else acc=-sign(v)*(2.9+v*v*.00108)
        if(keys.slide)acc=-sign(v)*(this.gas?6:14)
        if(!this.gas&&!keys.brake&&abs(acc*dt)>fast)acc=-v/dt
        if(disabled)acc=0
      }else{
        let limit=this.quest?.type==='duel'?this.quest.e.rivalPace:39.4+4.05*c.id+2.4*sin(c.s*.014+c.id*4)
        const corner=max(abs(curve),abs(bend(c.s+24,c.path)),abs(bend(c.s+54,c.path)))
        limit*=(loose?.87:1-.06*damp)*(1-min(.38,corner*15.6))
        if(this.quest?.type==="duel")limit*=1.055
        c.boosting=false
        if(grand){
          const gap=p.s-c.s
          const cruise=(spec.top*.998+2.4*sin(c.s*.013+c.id*3))*(loose?.81:1-.045*damp)*(1-min(.23,corner*7.15))
          // Real catch-up using a limited speed advantage. All cars traverse both forks normally.
          const chase=clamp((gap+4*c.id-9)*.27,-25,24)
          limit=cruise+chase
          if(gap< -62)limit=min(limit,max(16,p.v+8+(gap+62)*.21))
          c.boosting=gap>15&&sin(this.time*.81+c.id*7.3)>.48&&corner<.009
          if(c.boosting)limit+=7
          limit=clamp(limit,14,82)
          if(this.end-c.s<650)limit=mix(min(79,cruise),limit,clamp((this.end-c.s)/650,0,1))
        }
        const yieldLane=trafficAI(this,c)
        const fork=nextFork(c.s),pick=fork&&fork.a-c.s<154&&!c.path
        const route=pick?((c.id+Math.floor(fork.a/1500))%2?1:-1):0
        if(pick)c.target=route*(c.id%3?2.3:5.96)
        else if(yieldLane||c.s>50&&sin(c.s/97+c.id)<.12)c.target=c.path?2:2.14+4.25*(c.id%2)
        else if(c.id%2===1&&c.s>140&&sin(c.s/49+c.id)>.46)c.target=-1.92
        let lead=null
        for(let d of this.cars){
          if(c===d||d.finish||d.s<c.s||d.s-c.s>26||!adjacent(c,d)||abs(separation(c,d))>2.23)continue
          if(!lead||d.s<lead.s)lead=d
        }
        if(lead){
          let other=lead.l>0?-2.24:2.24
          if(!yieldLane&&!pick&&lead.v<c.v+2&&abs(other-c.l)>2.3&&!this.cars.some(d=>d!==c&&c.path===d.path&&abs(d.l-other)<2.23&&d.s>c.s-9&&d.s<c.s+19))c.target=other
          if(lead.s-c.s<11&&!c.ram)limit=min(limit,max(0,lead.v+(lead.s-c.s-6.5)*2.5))
        }
        acc=clamp((limit-v)*2.1,-16,grand?spec.power+(c.boosting?6:0):7.25+c.id*.4)
        // Hold the staggered grid lanes on launch. The first car ahead can
        // use the outer lane to leave the player a clear run to the first bend.
        if(this.time<2.8){
          c.target=c.id%2?-2.13:c.id===2&&!c.path&&this.time>.88?5.82:2.13
          acc=min((34.5-v)*2.1,c.id===1?9.3:12.18+.15*c.id)
        }else if(!pick&&!c.ram&&p.path===c.path&&abs(p.s-c.s)<10&&abs(c.target-p.l)<2.48&&abs(c.l-p.l)>2.29){
          const lane=p.l+sign(c.l-p.l)*2.83
          c.target=clamp(lane,.44-edge,edge-.44)
        }
        if(this.quest?.type==='duel'){
          c.target=c.path?2.1:Math.min(6.3,edge-.13)
          acc=clamp((limit-v)*2.6,-20,11.36)
        }
        if(this.time<.03+.01*c.id)acc=0
        c.braking=acc<-4
        c.target=planJump(this,c,c.target)
        input=clamp((c.target+.29*sin(c.s*.025+c.id)-c.l)*.56+curve*v*v*.01165,-1,1)
      }
      if(human&&!disabled){
        if(loose)acc-=v*.027+v*fast*.00095
        if(c.braking&&v>.15)acc*=grip
      }
      if(c.spinTime){acc=-min(4,c.v);input=0;c.boosting=false}
      c.v=clamp(c.v+acc*dt,human?-8:0,human?(this.charge||c.ram?82:Math.max(spec.top,v-dt*4)):grand?82:63)
      let drift=human&&keys.slide&&!disabled
      c.steer=approach(c.steer,input,drift?6:10.7*grip,dt)
      let outward=-curve*v*v*(drift?.209:(human&&(this.quest||grand)?.235:.119)/grip)
      if(human&&(this.quest||grand))outward=clamp(outward,-8.7,8.7)
      if(human&&this.quest?.type==='clean')outward+=clamp(fast*.12,0,5)*sin((c.s-this.startAt)*.034+.6)
      let sideforce=c.steer*min(fast*.51,human&&(this.quest||grand)?11.4:10.1)*(v<0?-1:1)
      c.lat=approach(c.lat,sideforce+outward,drift?2.35:7.75*grip*grip,dt)
      steerContact(c,dt)
      c.l+=c.lat*dt
      if(abs(c.l)>edge){
        if(human&&abs(c.lat)>.6&&c.lat*c.l>0){impact(this,'wall',sign(c.l),abs(c.v)*.46+abs(c.lat)*1.9);if(this.hit>.14)c.v*=.94}
        c.l=(edge-.04)*sign(c.l);if(c.l*c.lat>0){c.lat*=-.33;c.v*=exp(-dt*3.55)}
      }
      c.s=max(this.startAt-2,c.s+c.v*dt/stride(c.s,c.l,c.path))
      const pathBefore=c.path
      transfer(c)
      if(human&&grand&&!pathBefore&&c.path&&(!this.choices.length||c.s-this.choices.at(-1).s>250))this.choices.push({s:c.s,path:c.path})
      c.l=clamp(c.l,-limit(c.s,c.path),limit(c.s,c.path))
      if(c.s===this.startAt-2&&c.v<0)c.v=0
      c.yaw=approach(c.yaw,clamp(c.lat/max(13,fast)*.58+c.steer*min(.12,fast*.01)+(drift?c.steer*.23:0),-.54,.54),8,dt)
      c.lean=approach(c.lean,clamp(curve*fast*.046+.034*c.steer*min(fast*.08,1),-.075,.075),5.8,dt)
      c.pitch=approach(c.pitch,clamp(acc*.00155,-.039,.023),6,dt)
      c.spin-=dt*c.v/.353;c.dim=shadow(c.s,c.path)
      rampEntry(this,c,previousS)
      if(c.s>=this.end){c.finish=this.time;c.s=this.end}
    }
    contacts(this)
    updateWorld(this,dt)
    this.rank=1+this.cars.slice(1).filter(c=>c.s>p.s||c.finish&&(!p.finish||c.finish<p.finish)).length
    if((stageProgress(this))>=sector*(this.split+1)&&this.split<(this.stage.end?(this.end-this.startAt)/sector-1:total/sector-1)){this.split++;this.showSplit=1.5;checkpoint(this)}
    if(this.quest)advance(this,keys,dt)
    if(p.finish)this.state='finish'
  }
}
