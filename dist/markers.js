import {V,Batch,mat,sheet} from './engine.js'
import {branch,half,pose} from './route.js'
import {BoxGeometry} from './three.js'
import {beam} from './highway.js'
const cube=new BoxGeometry(),ink=0x101521
const block=(b,x,y,z,w,h,d,color)=>b.use().geometry(cube,mat(x,y,z),color,-8,[w,h,d])
const quad=(b,key,coords,col)=>b.use(key).quad(...coords.map(a=>V(...a)),col,-8)
function model(E,type){
 const b=new Batch(),ramp=type==='jump'
 const c=type==='rush'?0x61ff9b:type==='speed'?0xffb528:0x32faff
 if(ramp){
   quad(b,'jumpTop',[[-2.48,1.6,0],[2.48,1.6,0],[2.48,.043,10],[-2.48,.043,10]],0xffffff)
   for(let k of [-1,1]){
     const x=k*2.48
     quad(b,0,[[x,1.6,0],[x,.043,10],[x,.01,10],[x,.01,0]],0xdb4616)
     beam(b,V(x,1.6,0),V(x,.05,10),.12,0xffce55,-8)
   }
   block(b,0,.8,0,4.96,1.6,.07,ink)
 }else if(type==='avoid'){
   block(b,0,.56,0,2.92,1.1,.72,0xef4311)
   quad(b,'bars',[[-1.46,1.11,.38],[1.46,1.11,.38],[1.46,.06,.38],[-1.46,.06,.38]],0xffffff)
   for(let x of [-1.1,1.1]){
     block(b,x,1.21,0,.21,.34,.25,0xffbf1c)
     quad(b,'glint',[[x-.9,2.2,.23],[x+.9,2.2,.23],[x+.9,.4,.23],[x-.9,.4,.23]],0xff6518)
   }
 }else{
   for(let k of [-1,1]){
     let x=k*2.28
     block(b,x,1.67,0,.19,3.36,.21,ink)
     block(b,x,1.67,.13,.123,3.36,.08,c)
     block(b,x,.12,0,.35,.22,.51,c)
     beam(b,V(x,3.34,0),V(k*1.64,4,0),.14,c,-8)
     quad(b,'glint',[[x-.51,3.56,.2],[x+.51,3.56,.2],[x+.51,.02,.2],[x-.51,.02,.2]],c)
   }
   block(b,0,4,0,3.34,.127,.15,c)
   block(b,0,.037,0,4.56,.048,.28,c)
   block(b,0,3.92,.04,1.45,.53,.22,ink)
   quad(b,type,[[-.69,4.14,.17],[.69,4.14,.17],[.69,3.69,.17],[-.69,3.69,.17]],c)
   if(type!=='speed')for(let z of [3,6,9])for(let k of [-1,1])
    beam(b,V(0,.058,z),V(k*1.21,.058,z+.94),.115,c,-8)
 }
 return E.upload(b)
}
export function markers(E){
 E.texture('jumpTop',sheet(256,512,(c,w,h)=>{
   c.fillStyle='#232837';c.fillRect(0,0,w,h)
   for(let j=0;j<63;j++){c.fillStyle='#484d59';c.fillRect(0,j*8,w,3)}
   for(let i of [8,244]){c.fillStyle='#ff9d19';c.fillRect(i,0,6,h)}
   for(let j=0;j<4;j++){
     c.beginPath();c.moveTo(30,122+j*125);c.lineTo(128,32+j*125);c.lineTo(226,122+j*125)
     c.strokeStyle='#ff6415';c.lineWidth=26;c.stroke();c.strokeStyle='#fff2ac';c.lineWidth=7;c.stroke()
   }
 }))
 E.texture('bars',sheet(256,128,c=>{
    c.fillStyle='#fa5013';c.fillRect(0,0,256,128)
    c.strokeStyle='#fff2dc';c.lineWidth=26
    for(let i=-94;i<310;i+=55){c.beginPath();c.moveTo(i,12);c.lineTo(i+61,116);c.stroke()}
 }))
 const models={}
 for(const [key,label] of [['gates','GATE'],['rush','+ TIME'],['speed','RADAR'],['avoid',''],['jump','']]){
   if(label)E.texture(key,sheet(256,64,c=>{
     c.fillStyle='#061321';c.fillRect(0,0,256,64);c.fillStyle='white';c.font='bold italic 49px Arial';c.textAlign='center';c.fillText(label,128,49)
   }))
   models[key]=model(E,key)
 }
 return r=>{
   let p=r.me,q=r.quest
   if(!q||r.state==='grid')return
   for(let i=Math.max(0,q.next-1);i<q.marks.length;i++){
     let m=q.marks[i],gap=m.s-p.s
     if(gap>220)break
     if(gap< -15||m.done&&m.type!=='jump')continue
     const paths=branch(m.s)?p.path&&gap<42?[p.path]:[-1,1]:[0]
     for(let path of paths){
       let w=m.type==='speed'?half(m.s,path)/2.26:m.type==='gates'||m.type==='rush'?m.half/2.28:1
       E.draw(models[m.type],pose(m.s,m.x,0,path).scale(V(w,1,1)))
     }
   }
 }
}
