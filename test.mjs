import fs from 'node:fs'
import assert from 'node:assert/strict'
import {watchRoad,spray} from './dist/weather.js'
import {stages} from './dist/route.js'
import {effects} from './dist/effects.js'
import {Race} from './dist/race.js'
import {at,pose,total,limit,branch,bend,forks,transfer} from './dist/route.js'
import {scene} from './dist/scenery.js'
import {cars} from './dist/car.js'
import {V,mat,engine} from './dist/engine.js'
const wasm=fs.readFileSync('dist/pipeline.wasm')
globalThis.fetch=async()=>({arrayBuffer:async()=>wasm})
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get(ctx,k){if(k==='createImageData')return (w,h)=>({data:new Uint8ClampedArray(w*h*4)});if(k==='getImageData')return (a,b,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(200)});if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop:()=>{}});return ()=>{}}})})}
globalThis.ImageData=class { constructor(data,w,h){this.data=data;this.width=w;this.height=h} }
const screen={width:730,height:490,getContext:k=>k==='webgl2'?null:{putImageData(){}}}
const e=await engine(screen)
for(const key of ['water','hill','scree','vault','field','road','rock','broad','pine','shrub','grove','rim','masonry','sun','arrow','villa','flag','goal','split','start','check','leafshade','sky']){
 const sheet=document.createElement()
 sheet.width=sheet.height=key==='sky'?1024:256
 e.texture(key,sheet,key==='sky'?4:key==='leafshade'?2:0)
}
let sceneDraw=scene(e),car=cars(e),fx=effects(e),r=new Race()
function draw(i){
  let cam=pose(i,1).multiply(mat(0,2.6,6.8,-.18)),eye=V().setFromMatrixPosition(cam)
  e.begin(cam,55)
  let time=performance.now()
  sceneDraw(i,eye,false,true)
  fx.road(r,cam)
  let split=performance.now()
  for(let a of r.cars)car(a,pose(i+a.s,a.l),a.id>0,false)
  fx.debris(r,cam)
  let end=performance.now()
  e.end()
  return [split-time,end-split]
}
for(let i=0;i<5;i++){let arr=[];for(let j=0;j<15;j++)arr.push(draw(j*.6))
console.log('mean CPU ms (world/cars)',[0,1].map(k=>Math.round(arr.reduce((sum,n)=>sum+n[k],0)/arr.length*10)/10))}
for(let i=0;i<=total;i+=45)draw(i)
for(let i=0;i<2;i++){
 r.reset(r.me.paint);r.start()
 for(let j=0;j<52000&&r.state!=='finish';j++){
   r.step(1/120,{turn:i?Math.max(-1,Math.min(1,-r.me.l*.61-r.me.lat*.13)):0,gas:true,boost:j>1500&&j<1900})
   for(let c of r.cars){assert.ok(Math.abs(c.l)<=limit(c.s,c.path)+.001);assert.ok(c.s>=-2&&c.s<=total);assert.ok(Number.isFinite(c.v))}
 }
 assert.equal(r.state,'finish');assert.equal(r.split,4)
 console.log('finish',r.rank,r.time.toFixed(2))
}
console.log('MB',process.memoryUsage().arrayBuffers/1e6,process.memoryUsage().external/1e6)
function nearCar(offset){
  let test=new Race();test.state='race';test.time=6;test.me.s=163;test.me.v=36
  test.me.l=offset;test.traffic[0].s=167.2
  return test
}
let crash=nearCar(-2.6)
crash.step(.008,{gas:true,turn:0})
assert.ok(crash.integrity<80&&crash.particles.length>15&&crash.me.v<13&&crash.me.dents[0]>.5)
assert.ok(crash.traffic[0].crash)
let close=nearCar(.14)
close.boost=.3
for(let i=0;i<15;i++)close.step(.008,{turn:0,gas:true})
assert.equal(close.closeCalls,1);assert.ok(close.boost>.51&&close.integrity===100)
let pad=nearCar(2);pad.me.s=115;pad.boost=.1
pad.step(.008,{turn:0,gas:true});pad.step(.008,{turn:0,gas:true})
assert.ok(pad.charge&&pad.boost>.5&&pad.boostTimer>0)
crash.scrape=0;crash.integrity=15;crash.contact('traffic',1,64)
assert.ok(crash.repair>2&&crash.wreck)
for(let j=0;j<900&&crash.wreck;j++)crash.step(.008,{turn:0,gas:true})
assert.equal(crash.integrity,100);assert.equal(crash.repair,0);assert.ok(!crash.wreck&&!crash.me.hover&&crash.timeScale===1)
console.log('Traffic, impact, near miss, nitro pad and repair passed')
// Verify that the wet-road pass mirrors a surface and continues after a stage change.
const sprayPass=spray(e)
for(const [id,distance] of [[3,0],[3,538],[3,1008],[3,1544],[3,2528],[3,3190],[2,0],[2,46],[1,211],[1,658],[0,942],[0,4740],[0,6340],[2,1266]]){
 const stage=stages[id]
 r.reset(r.me.paint,stage)
 let p=r.me;p.s=r.startAt+distance;p.v=36;p.path=branch(p.s)?stage.path||-1:0
 let cam=pose(p.s,p.l,0,p.path).multiply(mat(0,2.39,6.87,-.16))
 let calls=0
 watchRoad(e,cam,55,r,(view,mirror,storm)=>{
   calls++
   assert.ok(mirror?view.determinant()<0:view.determinant()>0)
   sceneDraw(p.s,V().setFromMatrixPosition(view),false,true,4,p.path,mirror,storm)
   car(p,pose(p.s,p.l,0,p.path),mirror,false)
   if(!mirror)sprayPass(r,cam,4)
 },4)
 assert.equal(calls,(id===3&&distance!==1008)||(id===2&&distance<1104)||[942,4740].includes(distance)?2:1)
}
console.log('Weather passes, stage switching and reflection plane passed')
