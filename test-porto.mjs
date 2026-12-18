import assert from 'node:assert/strict'
import {makeGP,lapLength,turns,lineAt,paceAt,gpRead,progress,gpAt} from './dist/porto.js'
import {Race} from './dist/race.js'
import {at,pose,limit,heading} from './dist/route.js'
import {brakeGuide,timeLap} from './dist/grandprix.js'
const {abs,min,max,sin,hypot}=Math
assert.equal(timeLap(59.9999),'1:00.000')
assert.equal(turns.length,16)
for(let i=0;i<lapLength;i++){
 const a=at(i,0,0,2),b=at(i+1,0,0,2)
 assert.ok(abs(a.distanceTo(b)-1)<.04,'centreline distance '+i)
 assert.ok(at(i,0,0,2).distanceTo(at(i+lapLength,0,0,2))<.0001)
}
for(let [n,skill] of [[1,0],[1,1],[3,2],[5,2]]){
 let r=new Race()
 r.reset(0xff1010,makeGP(n),1);r.start()
 let count=0,drsTime=0,passed=0
 for(let t=0;t<95000&&r.state!=='finish';t++){
  let p=r.me
  const k=gpRead(p.s,'curve'),target=lineAt(p.s+min(p.v*.19,12))*.74
  const turn=min(1,max(-1,(target-p.l)*.38-p.lat*.068+k*p.v**2*.0098))
  const brake=skill===2?p.v>paceAt(p.s)-1:skill===1&&brakeGuide(p).late
  const boost=skill===2&&paceAt(p.s)>87&&p.v<71&&p.v>14
  let old=r.rank
  r.step(1/120,{gas:true,turn:skill?turn:0,brake,boost})
  if(t%34===0)for(let c of r.cars)assert.ok(abs(c.l)<8.75&&Number.isFinite(c.s)&&c.path===2&&c.s<=r.end)
  if(r.drs){drsTime++;assert.ok(r.me.flap>0)}
  if(r.rank<old)passed++
  if(r.me.v<=.1&&r.state==='race')count++
  r.events.length=0
 }
 console.log(n,'laps, steering',skill,'rank',r.rank,'integrity',r.integrity.toFixed(0),'time',r.time.toFixed(2),'DRS',Math.round(drsTime/120),'passes',passed,'times',r.times.map(t=>t.toFixed(1)),'rivals',r.cars.slice(1).map(c=>c.finish?+c.finish.toFixed(1):Math.round(c.s-r.end)))
 assert.ok(r.state==='finish'&&r.rank<=7)
 assert.equal(r.times.length,n)
 assert.ok(drsTime>0&&passed>0)
 assert.ok(abs(r.times.reduce((a,b)=>a+b)-r.time)<1e-6)
 assert.equal(r.traffic.length,0)
}
