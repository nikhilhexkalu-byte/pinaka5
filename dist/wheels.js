import {Batch,V,mat,sheet,rng,tint,mix} from './engine.js'
import {BoxGeometry,CylinderGeometry,TorusGeometry} from './three.js'
import {wheelHeight} from './coachwork.js'
const {cos,sin,PI,abs}=Math
const tau=PI*2,box=new BoxGeometry()
export function rubber(E){
 E.texture('rotor',sheet(512,512,(c,w,h)=>{
   let rand=rng(581)
   c.translate(256,256)
   for(let i=0;i<258;i++){
     let v=(i<83?46:115)+rand()*46+14*sin(i*.6)
     c.beginPath();c.arc(0,0,i,0,tau);c.strokeStyle='rgb('+v+','+v+','+(v+5)+')';c.lineWidth=2;c.stroke()
   }
   for(let j=0;j<32;j++){
     c.rotate(tau/32)
     for(let i=0;i<4;i++){
       let x=105+i*35,y=.001*x*x
       c.fillStyle='#e0dcd599';c.beginPath();c.arc(x,y+1.8,5.2,0,tau);c.fill()
       c.fillStyle='#121421';c.beginPath();c.arc(x,y,5,0,tau);c.fill()
     }
   }
 }))
 E.texture('sidewall',sheet(512,512,c=>{
   c.translate(256,256);c.fillStyle='#242328';c.fillRect(-256,-256,512,512)
   for(let r of [181,190,203,206,235,241,245]){
     c.strokeStyle=r%2?'#18161a':'#323039';c.lineWidth=1.7
     c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
   }
   for(let j=0;j<162;j++){
     c.rotate(tau/162)
     c.fillStyle=j%3?'#302d33':'#19191d';c.fillRect(237,-1,18,2)
   }
   for(let a=0;a<4;a++){
     c.save();c.rotate(a*PI/2-.332)
     let words=a%2?'305/30 ZR20':'VELORA'
     c.textAlign='center'
     c.font=a%2?'bold 14px Arial':'italic 900 21px Arial'
     for(let letter of words){
       c.fillStyle='#101014';c.fillText(letter,.7,-213)
       c.fillStyle=a%2?'#595760':'#716e72';c.fillText(letter,0,-214)
       c.rotate(.662/words.length)
     }
     c.restore()
   }
 }))
}
const rims=[
// No. of arms, separation of paired spokes, sweep, finish, rim diameter ratio, caliper
 [5,.151,.085,0x72747c,.747,0xe21b11],
 [5,.236,.174,0x292a34,.78,0xffa009],
 [6,0,-.067,0xa07c57,.753,0xe9a614],
 [5,0,.086,0x4a4d59,.755,0xf34913],
 [10,.083,.26,0x343943,.791,0x00ace6],
 [12,0,.013,0xe0e4ea,.684,0xe2351c],
 [7,.163,.147,0x595862,.729,0xff352c]
]
export function wheel(E,id,lod,section){
 const b=new Batch(),[ns,split,sweep,paint,ratio,brake]=rims[id],radius=wheelHeight[id],size=radius*ratio
 const n=lod?15:40,breadth=id===6?.17:id===5?.138:.153
 const pt=(x,r,a)=>V(x,r*cos(a),r*sin(a))
 const ring=(x,r,t,col,mode=0)=>b.use().geometry(new TorusGeometry(r,t,lod?3:6,n),mat(x,0,0,0,PI/2),col,mode)
 const disk=(x,r,h,col,t=0)=>b.use().geometry(new CylinderGeometry(r,r,h,lod?12:26),mat(x,0,0,0,0,PI/2),col,t)
 function plate(x,ri,ro,key,c=0xffffff,t=0,h=0){
   section(b.use(key),n,lod?1:h?4:1,(u,v)=>pt(x+sin(v*PI)*h,mix(ri,ro,v),tau*u),c,t,true,
     (u,v)=>[.5-.495*mix(ri/ro,1,v)*sin(tau*u),.5-.495*mix(ri/ro,1,v)*cos(tau*u)])
 }
 section(b.use('tyre'),n,lod?4:12,(u,v)=>{
   let a=2*v-1,r=radius-.021*a**8
   return pt(a*breadth,r,u*tau)
 },0xd4d2d6,0,false,(u,v)=>[v,u*7])
 plate(breadth,size*.977,radius-.02,'sidewall',0xeae9ed,0,.009)
 disk(-breadth+.01,radius-.02,.015,0x101119,-1)
 disk(breadth-.077,size,.075,0x13141a,5)
 if(!lod){
   plate(breadth-.038,.001,size*.827,'rotor',0xe0dfe3,0)
   ring(breadth-.031,size*.812,.003,0x9e9eaa)
   ring(breadth-.005,size,.008,0x4e5057,5)
   ring(breadth+.003,size*.966,.004,0xbbbbc0,3)
   ring(breadth+.003,size*.873,.006,paint,5)
   disk(breadth-.028,.082,.025,0x202029,5)
 }
 // Bent, tapered spokes have a milled edge and a much darker inner wall.
 for(let i=0;i<ns;i++)for(let k of split?[-1,1]:[0]){
   let angle=i*tau/ns
   function spoke(u,v,h=0){
     const r=mix(.045,size*.952,u),width=(split?.013:ns>7?.014:.031)*(1.15-.42*sin(PI*u))
     const a=angle+sweep*u**1.35+k*split*(.21+.42*u*u)+(2*v-1)*width/r
     return pt(breadth+.017-.01*u-.023*(1-u)**3+h,r,a)
   }
   if(lod){
     if(i%2&&ns>8)continue
     b.use().quad(spoke(0,0),spoke(1,0),spoke(1,1),spoke(0,1),paint,0)
   }else{
     section(b.use(),6,3,(u,v)=>spoke(u,v,.005*sin(v*PI)),(u,v)=>tint(paint,v===0||v===1?1.142:.92),id===5?0:5)
     for(let side of [0,1]){
       section(b.use(),5,1,(u,v)=>spoke(u,side,-v*.025),0x22232c,0,!!side)
       if(id!==5)section(b,6,1,(u,v)=>spoke(u,abs(side-v*.095),.002),0x90939c,3)
     }
   }
 }
 disk(breadth+.003,.063,.032,paint,5)
 if(!lod){
   disk(breadth+.024,.034,.013,0x18191e,5)
   ring(breadth+.028,.031,.002,0xc6c3c2,3)
   for(let j=0;j<5;j++){
     let a=tau*j/5
     b.geometry(new CylinderGeometry(.007,.008,.014,6),mat(breadth+.021,.047*cos(a),.047*sin(a),0,0,PI/2),0xb0aeb0,3)
   }
   for(let k of [-1,1])b.geometry(box,mat(breadth+.032,.002,.007*k,.002,PI/2+.45*k),0xc2c3c8,3,[.004,.028,.006])
 }
 const rim=E.upload(b,false,true)
 if(lod)return {rim}
 // The caliper is bolted to the upright and turns with steering, never with the disc.
 let fixed=new Batch().use()
 for(let j=-2;j<=2;j++){
   let angle=.19*j
   fixed.geometry(box,mat(breadth-.022,-.74*size*sin(angle),.74*size*cos(angle),angle),brake,0,[.022,j===0?.078:.045,size*(.356-.05*abs(j))])
 }
 for(let i=-1;i<=1;i++)fixed.geometry(box,mat(breadth-.009,i*.013,size*.77),0x1d1623,0,[.005,.007,.032])
 return {rim,caliper:E.upload(fixed)}
}
