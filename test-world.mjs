import assert from 'node:assert/strict'
import {Race} from './dist/race.js'
import {world,at,forks,branch,tunnel,bend,altitude,stride,transfer,limit,half,sector} from './dist/route.js'
import {garage} from './dist/fleet.js'
import {target,ready} from './dist/contact.js'
import {events,configure,profileData,available,nextEvent} from './dist/tour.js'
const {min,max,abs}=Math
for(const f of forks)for(const k of [-1,1]){
 for(const s of [f.a,f.b]){
   const car={s,path:s===f.a?0:k,l:s===f.a?4.6*k:0}
   const before=at(s,car.l,0,car.path)
   transfer(car)
   assert.ok(before.distanceTo(at(s,car.l,0,car.path))<.02,'Broken lane '+s)
 }
}
for(let s=0;s<world.end;s++){
 let f=branch(s)
 for(let path of f?[-1,1]:[0]){
   assert.ok(at(s,0,0,path).distanceTo(at(s+1,0,0,path))<2.3,'Road step '+s)
   assert.ok(stride(s,limit(s,path),path)>.6)
   if(f?.fly&&s>f.a+64&&s<f.b-64&&abs(at(s,0,0,path).x-at(s,0,0,-path).x)<13)
      assert.ok(abs(altitude(s,path)-altitude(s,-path))>8,'Overpass at '+s)
 }
}
for(let g of garage){
 const r=new Race();r.reset(g.paint,world,g.id)
 assert.equal(r.me.model,g.id)
 assert.equal(new Set(r.cars.map(c=>c.model)).size,7)
 r.start();r.state='race';r.traffic=[]
 const player=r.me,victim=r.cars[1]
 player.v=victim.v=41;victim.s=1;victim.l=-1
 for(let i=0;i<54;i++)r.step(1/120,{gas:true,turn:0,ram:i===0})
 assert.equal(player.knocks,1,g.name+' ram')
 assert.ok(victim.spinTime>0&&abs(victim.twist)>0&&victim.v<22&&r.particles.length>0)
 for(let i=0;i<166;i++)r.step(1/120,{gas:true,turn:0})
 assert.equal(victim.spinTime,0)
}
console.log('All ramps, 7 models, side impacts, spin and recovery passed')
for(let mode of [0,1,2]){
 const r=new Race()
 r.reset(garage[mode].paint,world,mode);r.start()
 let visible=0,steps=0,hit=0,peak=0
 for(let t=0;t<105000&&r.state!=='finish';t++){
   const p=r.me
   const f=forks.find(a=>a.a>=p.s)
   let lane=p.path?2.12:f&&f.a-p.s<117?(mode===1?-4.55:4.55):2.1
   const turn=min(1,max(-1,(lane-p.l)*.91-p.lat*.135+bend(p.s,p.path)*p.v**2*.023))
   const ram=mode!==2&&ready(r)&&target(r)&&t%11===0
   r.step(1/120,{gas:true,turn:mode===2?0:turn,ram,boost:mode!==2&&t%1900<384})
   if(r.time>10&&t%24===0){
      steps++
      if(r.cars.some(c=>c.id&&abs(c.s-p.s)<65&&c.path===p.path))visible++
      if(p.spinTime>0)hit++
      peak=max(peak,r.cars.filter(c=>c.id&&abs(c.s-p.s)<85).length)
   }
   if(t%50===0)for(let c of r.cars)assert.ok(abs(c.l)<=limit(c.s,c.path)+.01&&Number.isFinite(c.s)&&!!branch(c.s)===!!c.path)
   r.events.length=0
 }
 assert.ok(r.me.finish&&r.me.s===world.end)
 assert.equal(r.split,world.end/sector-1)
 assert.equal(r.choices.length,forks.length)
 console.log(mode,'finish',r.time.toFixed(1),'rank',r.rank,'KO',r.me.knocks,'all',r.cars.map(c=>c.knocks),'pack coverage',Math.round(visible/steps*100),'spin secs',(hit/5).toFixed(1),'forks',r.choices.map(c=>c.path>0?'R':'L').join(''), 'gaps',r.cars.map(c=>Math.round(r.me.s-c.s)))
}
