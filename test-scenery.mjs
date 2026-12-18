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

import {world} from './dist/route.js'
import {markers} from './dist/markers.js'
import {jumpModels} from './dist/stunts.js'
import {gpTrack,pitEntry} from './dist/gptrack.js'
import {makeGP,lapLength} from './dist/porto.js'
import {openWheel} from './dist/singleseater.js'
const signs=markers(e),launch=jumpModels(e),gate=pitEntry(e)
r.reset(r.me.paint,world,1)
let steps=[0,214,280,365,508,620,790,916,1096,1120,1184,1230,1280,2020,2300,3704,6746,7814,8004,8640,8762,8970,9070,9098,9412,9604,11068,11600,12688,13202,13787,13900,14344,15024,17560,19540,20178,20310,20900,21880,23440,25944,27006,27200]
for(let s of steps)for(let k of branch(s)?[-1,1]:[0]){
 const p=r.me;p.s=s;p.path=k
 let cam=pose(p.s,p.l,0,p.path).multiply(mat(0,2.39,6.87,-.16))
 watchRoad(e,cam,55,r,(view,mirror,storm)=>{
   sceneDraw(s,V().setFromMatrixPosition(view),false,false,4,k,mirror,storm)
   signs(r);launch(r);gate(r)
   for(let c of r.cars)car(c,pose(s+c.id*5,c.l,0,k),c.id>3,false)
 },4)
 console.log(s,k)
}
console.log('All climates, LODs, road links and 7 cars rendered')
const track=gpTrack(e),formula=openWheel(e)
r.reset(r.me.paint,makeGP(5),1)
for(let i=0;i<=58;i++){
 const p=r.me;p.s=i*lapLength/56
 let cam=pose(p.s,p.l,0,p.path).multiply(mat(0,2.39,6.87,-.16))
 watchRoad(e,cam,55,r,(view,mirror,storm)=>{
   track(r,V().setFromMatrixPosition(view))
   for(let c of r.cars)formula(c,pose(p.s+c.id*7,c.l,0,2),c.id>3,!c.id&&i%3===0)
 },4)
}
console.log('Rendered Porto GP, every corner, single-seater LODs and on-board')
