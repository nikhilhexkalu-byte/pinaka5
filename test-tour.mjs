import assert from 'node:assert/strict'
import {Race} from './dist/race.js'
import {events,configure,available,profileData,objective,starCount,nextEvent} from './dist/tour.js'
import {bend,limit} from './dist/route.js'
const {min,max,abs}=Math
function simulate(e,assist){
 const r=new Race()
 r.reset(r.me.paint,e.track);configure(r,e);r.start()
 const q=r.quest,p=r.me
 for(let [i,m] of q.marks.entries())assert.ok(m.s<r.end-20&&m.s-(q.marks[i-1]?.s||r.startAt)>45,e.key)
 for(let t=0;t<44000&&r.state!=='finish';t++){
   const m=q.marks[q.next]
   let lane=2.1,slide=false,boost=false,brake=false
   if(m&&m.s-p.s<max(74,p.v*1.27)){
     if(m.type==='avoid')lane=m.x>0?(p.path?-1.78:6.2):2.6
     else if(m.type!=='speed')lane=m.x
   }
   if(e.type==='pass')lane=.24
   if(e.type==='drift'&&p.v>17){
     lane=q.points>e.targets[2]?1.2:Math.sin(r.time*2.9)*2.94
     slide=q.points<e.targets[2]&&abs(lane-p.l)>1&&p.v>18
   }
   if(e.type==='draft'){
     let ahead=r.cars.slice(1).find(c=>c.s>p.s&&c.s-p.s<26)
     if(ahead){lane=ahead.l;brake=ahead.s-p.s<9&&p.v>ahead.v}
   }
   if(e.type==='duel'||e.type==='pace'||e.type==='boost'||e.type==='pack')boost=t%1800<320
   if(e.type==='speed')boost=m&&m.s-p.s<84
   if(e.type==='clean')brake=p.v>(e.track.id==='polar'?40:43)
   let turn=max(-1,min(1,(lane-p.l)*.93-.14*p.lat+bend(p.s,p.path)*p.v**2*.024))
   r.step(1/120,{gas:true,turn:assist?turn:0,boost:assist&&boost,slide:assist&&slide,brake:assist&&brake})
   assert.ok(abs(p.l)<=limit(p.s,p.path)+.002&&Number.isFinite(p.s))
   if(t%40===0)assert.ok(!objective(r).join('').includes('NaN'))
   r.events.length=0
 }
 assert.equal(r.state,'finish',e.key)
 return [q.stars,Number(q.points.toFixed(1)),Math.round(r.time),r.failed]
}
let profile=profileData()
for(let e of events.flat()){
 assert.ok(available(profile,e))
 let a=simulate(e,false),b=simulate(e,true)
 assert.equal(a[0],0,e.key+' should require control')
 assert.ok(b[0]>0,e.key+' must be winnable')
 console.log(e.key,a[0],b[0],b.slice(1).join(' '))
 profile.stars[e.key]=3
}
console.log('36 event simulations complete')
