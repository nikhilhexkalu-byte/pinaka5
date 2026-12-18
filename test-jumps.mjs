import {jumps,flightPoint} from './dist/stunts.js'
import {Race} from './dist/race.js'
import {world,at,half,limit,heading,altitude} from './dist/route.js'
import assert from 'node:assert/strict'
import {rampLane} from './dist/launches.js'
assert.equal(jumps.length,20)
let low=99
for(const a of jumps){
 for(let s=a.s-24;s<a.s+3;s++){
   const traffic=rampLane({path:a.path,s},-2.24)
   assert.ok(Math.abs(traffic-a.l)>3.86)
 }
 let r=new Race();r.reset(0xffbb11,world,1);r.state='race';r.cars.length=1;r.closed=true;r.traffic=[];r.pads=[];r.time=10
 const c=r.me; Object.assign(c,{s:a.s-24,path:a.path,v:65,l:a.l})
 let count=0,above=0,closest=100,where
 for(let i=0;i<520;i++){
   const turn=Math.max(-1,Math.min(1,(a.l-c.l)*.49-c.lat*.21))
   r.step(1/120,{gas:true,turn:c.flight?0:turn})
   if(c.flight){
     count++
     const {loc:p}=c.flightFrame
     above=Math.max(above,p.y-c.flight.origin.y)
     if(count%4===1)for(let t=a.s-8;t<a.end+18;t+=.65)for(let k of [-1,1]){
        const mid=at(t,0,0,k),dx=p.x-mid.x,dz=p.z-mid.z,h=heading(t,k)
        const side=Math.abs(dx*Math.cos(h)+dz*Math.sin(h))
        if(Math.abs(dx*Math.sin(h)-dz*Math.cos(h))<1.84&&side<half(t,k)+1.4){
          const dy=p.y-mid.y
          if(k===a.path||c.flight.u<.9){
            if(dy<closest){closest=dy;where=[t.toFixed(1),k,side.toFixed(2)]}
          }
        }
     }
   }
   if(r.jumps)break
 }
 console.log(a.s,a.path,'to',a.end,a.metres,'m. apex',above.toFixed(1),'clear',closest.toFixed(1),where.join('/'))
 low=Math.min(low,closest)
 assert.ok(r.jumps===1&&c.path===-a.path&&c.s===a.end&&count>120)
 assert.ok(Math.abs(c.l)<limit(c.s,c.path)&&!c.flightFrame&&r.perfect===1)
}
console.log('Minimum clearance',low)
assert.ok(low>1.1)
for(const [entry,steer,expected] of [[0,1,'hard'],[1.9,0,'land'],[0,0,'perfect'],[4.8,0,'bypass']]){
 const r=new Race()
 r.reset(0xf6c10c,world,1);r.state='race';r.cars.length=1;r.closed=true;r.traffic=[];r.pads=[];r.time=10;r.boost=.1
 const p=r.me,a=jumps[0]
 Object.assign(p,{s:a.s-22.055,path:a.path,v:67,l:a.l+entry})
 for(let i=0;i<450&&!r.jumps&&p.s<a.end;i++)r.step(1/120,{turn:p.flight?steer:0,gas:true})
 if(expected==='bypass')assert.ok(r.jumps===0&&p.path===a.path)
 if(expected==='hard')assert.ok(r.jumps===1&&r.integrity<100)
 if(expected==='land')assert.ok(r.jumps===1&&r.perfect===0&&r.integrity===100)
 if(expected==='perfect')assert.ok(r.jumps===1&&r.boost>.53&&r.perfect===1)
}
console.log('Air control, hard landing, standard landing, nitro bonus and ramp bypass passed')
