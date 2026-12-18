import {Race} from './dist/race.js'
import {branch,total,limit,bend,forks,transfer,at,stages,sector,rain,dirt,wet,tunnels} from './dist/route.js'
import assert from 'node:assert/strict'
for(const f of forks)for(let s of [f.a,f.b])for(let sign of [-1,1]){
 const c={s,path:s===f.a?0:sign,l:s===f.a?sign*5:.4*sign}
 let pos=at(c.s,c.l,0,c.path);transfer(c)
 assert.ok(pos.distanceTo(at(c.s,c.l,0,c.path))<.05)
}
const alpine=forks.filter(f=>f.a<total)
for(let n=0;n<2**alpine.length;n++){
 const r=new Race();r.start()
 let seq=[],wanted=alpine.map((_,i)=>n>>i&1?1:-1)
 for(let j=0;j<54000&&r.state!=='finish';j++){
  let p=r.me,old=p.path,targ=old?2.25:((wanted[seq.length]||1)>0?4:-3.8)
  let turn=Math.max(-1,Math.min(1,(targ-p.l)*.8-p.lat*.15+bend(p.s,p.path)*p.v**2*.011))
  r.step(1/120,{turn,gas:true,boost:j%1300<240})
  if(!old&&p.path)seq.push(p.path)
  for(let c of r.cars){
    assert.ok(Math.abs(c.l)<=limit(c.s,c.path)+.001&&c.s>=-2&&c.s<=total&&!!branch(c.s)===!!c.path)
  }
  r.events.length=0
 }
 assert.equal(r.state,'finish');assert.equal(r.split,total/sector-1)
 console.log(n,seq.join(','),r.time.toFixed(2),r.rank)
 assert.deepEqual(seq,wanted)
}
// On a normal launch, the grid should clear before lane changes begin.
for(let st of stages){
 const r=new Race();r.reset(r.me.paint,st);r.start()
 for(let i=0;i<660;i++)r.step(1/120,{turn:0,gas:true})
 assert.equal(r.integrity,100)
 assert.ok(r.me.v>20)
}
for(let st of stages.slice(1)){
 for(let assisted of [0,1]){
   let r=new Race();r.reset(r.me.paint,st);r.start()
   assert.equal(r.me.path,st.path);assert.equal(r.me.s,st.start)
   assert.equal(dirt(st.start,st.path),['dirt','mesa'].includes(st.id))
   assert.equal(wet(st.start,st.path)>0,!['dirt','mesa'].includes(st.id))
   assert.equal(rain(st.start,st.path),st.id==='rain'?1:0)
   let p=r.me
   for(let j=0;j<30000&&r.state!=='finish';j++){
     let turn=assisted?Math.max(-1,Math.min(1,(2-p.l)*.8-p.lat*.15+bend(p.s,p.path)*p.v**2*.011)):0
     r.step(1/120,{turn,gas:true,boost:assisted&&j%1300<240})
     assert.ok(p.s>=st.start-2&&p.s<=r.end)
     if(st.path&&branch(p.s))assert.equal(p.path,st.path)
     assert.ok(r.cars.every(c=>!!c.path===!!branch(c.s)))
     r.events.length=0
   }
   assert.equal(r.state,'finish')
   console.log(st.name,assisted,r.time.toFixed(2),r.rank)
 }
}
for(let [a,b,k] of tunnels)for(let d=a;d<b;d++){
  assert.equal(rain(d,k),0)
  assert.equal(wet(d,k),0)
}
