import fs from 'node:fs'
import assert from 'node:assert/strict'
import {cars} from './dist/car.js'
import {garage} from './dist/fleet.js'
import {openWheel} from './dist/singleseater.js'
import {effects} from './dist/effects.js'
import {engine,V,mat} from './dist/engine.js'
import {Race} from './dist/race.js'
import {world,pose} from './dist/route.js'
const wasm=fs.readFileSync('dist/pipeline.wasm')
globalThis.fetch=async()=>({arrayBuffer:async()=>wasm})
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get(ctx,k){if(k==='createImageData')return (w,h)=>({data:new Uint8ClampedArray(w*h*4)});if(k==='getImageData')return (a,b,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(200)});if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop:()=>{}});return ()=>{}}})})}
globalThis.ImageData=class { constructor(data,w,h){this.data=data;this.width=w;this.height=h} }
const screen={width:730,height:490,getContext:k=>k==='webgl2'?null:{putImageData(){}}}
const e=await engine(screen)

const upload=e.upload,draw=e.draw
const shapes=new Set(),wheels=new Set()
let draws=0,vertices=0
e.upload=(b,...args)=>{
  for(let part of b.data.values()){
    const count=part.vertices.length/12
    assert.ok(count<=65536&&Number.isInteger(count))
    assert.ok(part.vertices.every(Number.isFinite),'finite geometry and material attributes')
    assert.ok(part.indices.every(i=>i>=0&&i<count&&Number.isInteger(i)))
    assert.equal(part.indices.length%3,0)
    vertices+=count
  }
  return upload(b,...args)
}
e.draw=(mesh,m,...args)=>{
  assert.ok(m.elements.every(Number.isFinite))
  draws++
  return draw(mesh,m,...args)
}
const render=cars(e),gp=openWheel(e),traffic=effects(e),r=new Race()
r.reset(garage[0].paint,world,0)
const me=r.me,base=pose(me.s,me.l,0,me.path)
const cam=base.clone().multiply(mat(0,1.83,6,-.183))
let samples=0
for(let i=0;i<9;i++)e.sample('grid',V(0,1.1,0),false,4,()=>{samples++})
assert.equal(samples,6,'capture one probe per garage')
e.coat('grid',1)
for(const {id,paint} of garage){
  const car={...me,model:id,paint,spin:13.5,steer:-.7,braking:true,boosting:true,dim:.86}
  let current=[]
  const emit=e.draw
  e.draw=(model,...args)=>{current.push(model);return emit(model,...args)}
  for(let lod of [false,true])for(let wing of [false,true]){
    car.wing=wing
    e.begin(cam,52)
    current=[]
    car.dents=[.12,.701,.56,.54]
    render(car,base,lod,false)
    const body=current[1]
    assert.ok(body.every(part=>part.vehicle))
    if(!lod&&wing){
      shapes.add(body.reduce((n,p)=>n+p.n,0))
      assert.ok(current.filter(x=>x.some(p=>p.n===200)).length>=2,'broken glass on both sides')
      const rotating=current.filter(x=>x.length>=3&&x!==body)
      assert.equal(rotating.length,4)
      wheels.add(rotating[0])
    }
    e.end()
  }
  e.begin(cam,52)
  render(car,base,false,true)
  e.end()
  e.draw=emit
}
assert.equal(shapes.size,garage.length)
assert.equal(wheels.size,garage.length)
for(let lod of [false,true]){
 e.coat('track',0)
 e.begin(cam,54)
 gp({...me,flap:1},base,lod,false)
 gp({...me,flap:0},base,lod,true)
 r.traffic=[0,1,2].map((model,j)=>({model,s:me.s+(lod?30:9)+j*4,l:j*2,yaw:0,path:me.path,spin:2,dim:1,paint:garage[j].paint}))
 traffic.road(r,cam)
 e.end()
}
console.log(garage.length,'bodies, wheel sets and hoods, GP, traffic, damage, probe, LOD and paint tested.',vertices,'uploaded vertices,',draws,'draws.')
