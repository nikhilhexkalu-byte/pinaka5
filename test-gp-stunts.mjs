import assert from 'node:assert/strict'
import {Race} from './dist/race.js'
import {lapLength,makeGP} from './dist/porto.js'
import {hoops,blocks,barriers,upcoming,rollTyres,entrySpeed} from './dist/gp-stunts.js'
import {timing,timeLap,gapToLeader,driverName} from './dist/grandprix.js'

const dt=1/120
function setup(s,l,v){
  const r=new Race()
  r.driver='Racer9'
  r.reset(0x2255f0,makeGP(3),1)
  r.state='race'
  r.time=1
  r.boost=.23
  Object.assign(r.me,{s,l,v})
  return r
}
function drive(r,to,gas=true){
  let peak=0
  for(let i=0;i<550&&r.me.s<to;i++){
    r.step(dt,{gas,turn:0})
    peak=Math.max(peak,r.me.lift)
    assert.ok(r.me.lift>=0)
  }
  assert.ok(r.me.s>=to,'Car should reach '+to)
  return peak
}
assert.equal(hoops.length,4)
assert.equal(blocks.length,6)
assert.equal(entrySpeed*3.6,108)
assert.equal(barriers.length,22)
for(const g of hoops){
  const r=setup(g.lip-22,g.l,52)
  assert.equal(upcoming(r).g,g)
  const peak=drive(r,g.s+52)
  assert.ok(peak>3&&peak<5)
  assert.equal(r.me.lift,0)
  assert.equal(r.jumps,1)
  assert.equal(r.rings,1)
  assert.equal(r.perfect,1)
  assert.equal(r.longest,1)
  assert.ok(r.boost>=.55&&r.boost<.6)
  assert.ok(r.airMetres>=36&&r.airMetres<74)
  const level=setup(lapLength+g.lip-22,-g.l,52)
  assert.equal(drive(level,lapLength+g.s+52),0)
  assert.equal(level.rings,0)
  assert.equal(level.tyreHits,0)
  assert.equal(level.integrity,100)
}
{
  const g=hoops[0],r=setup(g.lip-20,g.l,25)
  assert.ok(drive(r,g.s+1,false)<2.2)
  assert.equal(r.jumps,0)
  assert.equal(r.tyreHits,1)
  assert.equal(r.rings,0)
  assert.ok(r.integrity<100)
}
{
  const g=hoops[0],r=setup(g.lip-22,g.l-2.47,52)
  drive(r,g.s+5)
  assert.equal(r.jumps,1)
  assert.equal(r.rings,0)
  assert.equal(r.tyreHits,1)
  assert.ok(r.loose.length)
}
for(const g of blocks){
  const r=setup(g.s-9,g.l,47)
  drive(r,g.s+1)
  assert.ok(r.me.v<30&&r.integrity<100)
  assert.equal(r.tyreHits,1)
  assert.ok(r.broken[g.i]>r.time)
  assert.equal(r.loose.length,8)
  const y=r.loose[0].y
  rollTyres(r,dt)
  assert.ok(r.loose[0].y>y)
  for(let i=0;i<440;i++){r.time+=dt;rollTyres(r,dt)}
  assert.equal(r.loose.length,0)
  assert.ok(r.broken[g.i]>r.time,'A stack cannot respawn inside a car')
  r.me.s+=40;r.time+=1;rollTyres(r,dt)
  assert.equal(r.broken[g.i],0)
  const clean=setup(g.s-12,-g.side*1.7,46)
  drive(clean,g.s+1)
  assert.equal(clean.cleanBlocks,1)
  assert.ok(clean.boost>.3&&clean.integrity===100)
}
{
  const r=setup(21,7.73,45)
  r.me.lat=6
  drive(r,26)
  assert.ok(r.me.l<=7.68&&r.tyreHits>=1)
}
{
  const r=setup(0,2.17,0)
  r.time=0;r.boost=1
  assert.equal(driverName(r,r.me),'Racer9')
  assert.equal(timing(r)[6],r.me)
  assert.equal(gapToLeader(r.me,timing(r)[0]),'44 m')
  let rivalJump=false,above=false
  for(let i=0;i<900&&r.me.s<205;i++){
    r.step(dt,{gas:true,turn:0})
    rivalJump ||= r.cars.some(c=>c.id&&c.flyGP)
    above ||= !!(r.me.flyGP&&r.me.lift>3)
    assert.equal(r.rank,timing(r).indexOf(r.me)+1)
  }
  assert.ok(rivalJump&&above)
  assert.equal(r.rings,1)
  assert.equal(r.boost,1)
  assert.match(r.callout,/ERS full/)
  const [a,b]=r.cars
  a.s=b.s=r.end;a.finish=221.41;b.finish=221.17
  assert.equal(timing(r)[0],b)
  assert.equal(gapToLeader(b,b),timeLap(b.finish))
  assert.equal(gapToLeader(a,b),'+0.24s')
  r.reset(0x2255f0,makeGP(1),1)
  assert.equal(r.rings+r.longest+r.jumps+r.perfect+r.loose.length,0)
  assert.equal(driverName(r,r.me),'Racer9')
}
console.log('All four rings, bypass lanes, impacts, recovery, rivals and timing verified.')
