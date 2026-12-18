import {showGP} from './gp-show.js'
import {Batch,V,mat,sheet,rng,tint,clamp} from './engine.js'
import {BoxGeometry} from './three.js'
import {sky} from './land.js'
import {beam} from './highway.js'
import {at} from './route.js'
import {gpAt as pt,gpRead,turns,lapLength as L,progress,lineAt,nextTurn} from './porto.js'
const {sin,cos,PI,floor,abs,max,min}=Math
const white=0xfff8eb,steel=0x444754,ink=0x1d2531,red=0xed3028,teal=0x00c3be
const cube=new BoxGeometry(),N=40,span=L/N,steps=32,step=span/steps
const block=(b,s,x,y,w,h,d,c,t=0,roll=0)=>{
 const p=pt(s,x,y)
 b.use().geometry(cube,mat(p.x,p.y,p.z,0,-gpRead(s,'h'),roll),c,t,[w,h,d])
}
function sign(c,w,h,label,accent='#ff5224'){
 c.fillStyle='#161724';c.fillRect(0,0,w,h)
 c.fillStyle=accent;c.fillRect(0,0,w,h*.049);c.fillRect(0,h*.946,w,h*.054)
 for(let k of [-1,1]){
   c.save();c.translate(k<0?0:w,0);c.scale(-k,1)
   for(let j=0;j<3;j++){
     c.beginPath();let x=j*w*.043
     c.moveTo(x,h);c.lineTo(x+w*.029,h);c.lineTo(x+w*.067,0);c.lineTo(x+w*.038,0)
     c.fill()
   }
   c.restore()
 }
 c.fillStyle='#fff8f1';c.font='italic 900 '+h*.72+'px Arial';c.textAlign='center';c.fillText(label,w*.5,h*.752,w*.68)
}
export const canEnter=r=>r.stage.world&&!r.quest&&r.state==='race'&&!r.repair&&r.me.path===-1&&r.me.s>=1800&&r.me.s<=2780
export function pitEntry(E){
 E.texture('pitEntry',sheet(1024,128,(c,w,h)=>sign(c,w,h,'PORTO GP   /   PIT ENTRY')))
 const b=new Batch()
 for(let s of [2004,2394,2662]){
   const p=(x,y)=>at(s,x,y,-1)
   for(let k of [-1,1])beam(b,p(k*6,-2),p(k*6,8),.35,ink)
   beam(b,p(-6,7.97),p(6,7.97),.32,ink)
   b.use('pitEntry').quad(p(-6.19,7.8),p(6.19,7.8),p(6.19,6.27),p(-6.19,6.27),white,-8)
   b.use('check').quad(p(-6,6.27),p(6,6.27),p(6,5.97),p(-6,5.97),white,-1,[0,0,40,1])
 }
 const model=E.upload(b)
 return r=>{if(canEnter(r))E.draw(model)}
}
function circuitMaterials(E){
 E.texture('gpBrand',sheet(1024,512,(c,w,h)=>{
   for(let [i,[name,color]] of [['PORTO  GP','#ff5023'],['V E L O R A','#37e5d0'],['CROWN   COAST','#ffca49'],['GRAND   PRIX','#ed2750']].entries()){
     c.save();c.translate(0,i*128);sign(c,w,128,name,color);c.restore()
   }
 }))
 E.texture('gpMesh',sheet(128,128,c=>{
    c.strokeStyle='#2228349d';c.lineWidth=2
    for(let i=-128;i<=128;i+=16){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+128,128);c.moveTo(i,128);c.lineTo(i+128,0);c.stroke()
    }
    c.fillStyle='#2c303b';c.fillRect(0,124,128,4)
 }),2)
 E.texture('gpBoard',sheet(256,512,c=>{
   c.fillStyle='#eeeae0';c.fillRect(0,0,256,512)
   for(let [i,word] of ['150','100','50','DRS'].entries()){
    c.fillStyle='#151b26';c.font='italic 900 116px Arial';c.textAlign='center';c.fillText(word,128,i*128+104,236)
   }
 }))
 E.texture('spectators',sheet(1024,512,(c,w,h)=>{
   let R=rng(414),clothes=['#ebaf2b','#e82f24','#fa4330','#d34129','#176f90','#003047','#1f3141','#192635','#dedde3','#ffffff','#f2bc46','#cedfe3']
   c.fillStyle='#383c47';c.fillRect(0,0,w,h)
   for(let y=0;y<=h;y+=32){
     c.fillStyle='#1b2430';c.fillRect(0,y,w,25)
     for(let j=0;j<62;j++){
       let x=j*16.5+3+R()*6
       if(R()<.09)continue
       c.fillStyle=clothes[floor(R()*clothes.length)]
       c.fillRect(x-7,y+10,14,16);c.fillRect(x-4,y+8,9,6)
       c.fillStyle=R()>.4?'#d39b75':'#916255';c.fillRect(x-4,y+1,8,9)
       c.fillStyle=R()>.5?'#382934':clothes[floor(R()*clothes.length)]
       c.fillRect(x-5,y,10,4)
       if(R()<.14)c.fillRect(x-7,y-8,2,20)
     }
     c.fillStyle='#8094a377';c.fillRect(0,y+26,w,2)
   }
 }))
}
const uv=(i,n=1)=>[0,i*.25+.004,n,(i+1)*.25-.004]
function horizon(E){
 const b=new Batch(),R=rng(912)
 b.use('field').quad(V(-3200,1,-4700),V(1850,1,-4700),V(1850,1,260),V(-3200,1,260),0xb5a972,-1,[0,0,193,192])
 for(let band of [0,1]){
   b.use(band?'scree':'hill')
   for(let j=0;j<=216;j++){
     let a=j/108*PI,height=(band?370:165)*(.63+.2*sin(a*7+band)+.16*sin(17*a)+.09*sin(a*33)+R()*.14)
     for(let n=0;n<=6;n++){
       let radius=700+band*468+n*(band?107:61)+sin(7*a+band)*51+R()*16
       let p=V(-650+cos(a)*radius,height*(n/6)**1.26-17+n*4*R(),-2230+sin(a)*radius)
       let i=b.p(p,V(0,1,0),[j*.37,n*.43],tint(band?0x859bbb:0x7a956d,.77+.24*cos(a*47)+.18*R()),-5)
       if(j&&n)b.tri(i,i-1,i-8,i,i-8,i-7)
     }
   }
 }
 for(let i=0;i<60;i++){
   const x=-48+R()*160,z=-2880+R()*1190,h=27+R()*84,w=14+R()*24
   b.use().geometry(cube,mat(x,h/2,z),0x707e8e,2,[w,h,w])
   for(let j=2;j<h;j+=4)b.use().quad(V(x-w/2-.1,j,z+w/2),V(x-w/2-.1,j,z-w/2),V(x-w/2-.1,j+.72,z-w/2),V(x-w/2-.1,j+.72,z+w/2),0xa8b4bb)
 }
 return E.upload(b)
}
function shadeTree(b,s,x,h,r){
 const root=pt(s,x,-1.1),a=r()*PI
 for(let j=0;j<2;j++){
   let d=V(cos(a+j*1.57),0,sin(a+j*1.57)).multiplyScalar(h*.34),y=V(0,h,0)
   let p=root.clone().sub(d),q=root.clone().add(d)
   b.use('pine').quad(p.clone().add(y),q.clone().add(y),q,p,tint(0xfff7cd,.79+.24*r()),-1,[.361,.003,.998,.997],0x756e65)
 }
}
function grandstand(b,s,k){
 const x=(t,y,f=0)=>pt(s+f,t*k,y)
 block(b,s,23.3*k,2.1,15,4.4,18.9,steel)
 for(let j=0;j<8;j++){
   const y=3.1+j*1.04,a=14.2+j*2.07
   b.use('spectators').quad(x(a+2.07,y+1.04,-9.5),x(a+2.07,y+1.04,9.5),x(a,y,9.5),x(a,y,-9.5),j>4?0xb0b1ba:white,-1,[0,(7-j)/8,.64,(8-j)/8])
   beam(b,x(a,y,-9.5),x(a,y,9.5),.124,steel)
 }
 for(let j of [-9.4,0,9.4]){
   beam(b,x(29,-1,j),x(29,16,j),.44,steel)
   beam(b,x(28.9,14.2,j),x(13,15.48,j),.22,0xdcdcda)
   beam(b,x(30,17.65,j),x(12,15.55,j),.155,steel)
   beam(b,x(30,15.1,j),x(30,17.8,j),.28,ink)
 }
 block(b,s,21*k,15.31,19,.3,19.1,0xf8ede1,0,-k*.053)
 block(b,s,11.62*k,15.67,.26,.85,19.1,red)
 b.use('gpBrand').quad(x(14.15,3.55,-9.5),x(14.15,3.55,9.5),x(14.15,1.5,9.5),x(14.15,1.5,-9.5),white,-1,k<0?uv(1):[1,.254,0,.496])
}
function pits(b,s,j){
 block(b,s,17.95,-.14,16,.2,19.02,0x747782)
 block(b,s,21.7,6.05,4,12.8,19.02,0x8792a1,2)
 for(let i of [-6.3,0,6.3]){
  block(b,s+i,19.61,1.98,.3,4,5.6,0x191d25)
  block(b,s+i,19.2,4.42,.9,.68,6.28,[teal,red,0xffba23,0x467eef][j%4])
  block(b,s+i,19,4.06,1.5,.1,5.66,white,-8)
  block(b,s+i,15.2,.012,6,.015,.1,white)
  block(b,s+i,18.71,8.75,.22,7,.16,white)
 }
 for(let i of [5.1,8.64,12.26])block(b,s,20.4,i,6.45,.37,19.07,white)
 for(let i of [6.4,10.4])block(b,s,19.35,i,1.3,3.12,18.81,0x819aae,2)
 block(b,s,20.42,13.3,8,.39,19.09,0xffeee3,0,.095)
 for(let t of [-9,0,9])beam(b,pt(s+t,22,12),pt(s+t,16.67,13),.18,steel)
}
function bridge(b,s,i){
 for(let k of [-1,1]){
   block(b,s,10.42*k,4,.5,10,1.44,steel)
   block(b,s,10.4*k,2,.66,4.3,1.74,red)
 }
 block(b,s,0,8.06,21.6,2.84,1.61,ink)
 b.use('gpBrand').quad(pt(s-1,-10.8,9.49),pt(s-1,10.8,9.49),pt(s-1,10.8,6.68),pt(s-1,-10.8,6.68),white,-8,uv(i))
 for(let j of [-.67,.67])block(b,s+j,0,6.54,21.6,.13,.12,white,-8)
 b.use().quad(pt(s+2,-9.76,.044),pt(s+2,9.76,.044),pt(s-1.2,9.76,.044),pt(s-1.2,-9.76,.044),0x353640)
}
function chunk(E,num){
 const b=new Batch(),R=rng(98+num*7),start=span*num
 const has=s=>s>=start&&s<start+span
 for(let i=0;i<steps;i++){
   let n=num*steps+i,s=n*step,e=s+step,main=s<226||s>L-200,curve=abs(gpRead(s,'curve'))>.001
   const band=(a,d,y,c,key=0,uv,t=-1,to=y)=>b.use(key).quad(pt(e,a,y),pt(e,d,to),pt(s,d,to),pt(s,a,y),c,t,uv)
   let [a,d]=[lineAt(s),lineAt(e)]
   for(let j=-2;j<2;j++){
     const x=j*3.4
     band(x,x+3.4,0,tint(0xffebd8,1.13-.047*abs(j+.5)),'road',[x/9,-e/9,(x+3.4)/9,-s/9])
   }
   for(let k of [-1,1]){
     const x=t=>k*t
     band(x(6.57),x(6.81),.014,white)
     band(x(6.8),x(7.74),.005,(n%2?red:white),0,undefined,-1,.101)
     band(x(7.74),x(7.84),.102,0x757676,0,undefined,-1,0)
     band(x(7.84),x(9.85),0,curve?0x49b5b5:main?0x5b6168:0x82986b,'road',[0,e/4,.55,s/4])
     band(x(8.03),x(8.19),.017,white)
     band(x(9.7),x(26),-.15,0xb5ab79,'field',[0,e/9,1.8,s/9])
     band(x(26),x(34),-.15,0xa99877,'field',[0,e/9,1,s/9],-1,-23)
     const side=s,tail=e
     const wall=(t,y)=>pt(t,x(9.81),y)
     b.use().quad(wall(s,1.26),wall(e,1.26),wall(e,-.21),wall(s,-.21),0xdbd5d0,-1,undefined,0x696873)
     b.use('gpBrand').quad(pt(side,x(9.768),1.19),pt(tail,x(9.768),1.19),pt(tail,x(9.768),.21),pt(side,x(9.768),.21),white,-1,uvPart(n,k))
     if(main||curve||n%80<29){
       b.use('gpMesh').quad(wall(s,3.77),wall(e,3.77),wall(e,1.22),wall(s,1.22),white,-1,[0,0,1.5,1])
       if(!(n%2)){
          beam(b,wall(s,1.23),wall(s,3.84),.091,steel)
          beam(b,wall(s,3.82),pt(s,x(9.24),4.21),.088,steel)
       }
       beam(b,wall(s,3.8),wall(e,3.8),.058,steel)
     }
     if(!main){
       let h=8+R()*14
       if(R()>.21)shadeTree(b,s,x(15+R()*10),h,R)
       if(n%5===0&&!curve&&n%108<35){
         const z=x(12.38)
         beam(b,pt(s,z,0),pt(s,z,7.68),.073,ink)
         const x0=k<0?z:z-.96,x1=k<0?z+.96:z
         b.use('flag').quad(pt(s,x0,7.6),pt(s,x1,7.6),pt(s,x1,3.75),pt(s,x0,3.75))
       }
       if(!curve&&R()>.42)shadeTree(b,s,x(25+R()*4),h*1.3,R)
     }
     if(n%25===0){
       beam(b,pt(s,x(11),0),pt(s,x(11),12),.19,steel)
       beam(b,pt(s,x(11),11.9),pt(s,x(8.8),12.45),.16,steel)
       block(b,s,x(8.8),12.4,1.3,.46,2.7,steel)
       for(let j of [-.8,0,.8])block(b,s+j,x(8.8),12.136,1.2,.09,.66,white,-8)
     }
   }
   // Faint rubber deposited on the approach to each corner follows the fast line.
   const {gap}=nextTurn(s)
   if(gap<115)for(const k of [-1,1]){
     const u=a+.84*k,v=d+.84*k
     b.use('road').quad(pt(e,v-.18,.014),pt(e,v+.18,.014),pt(s,u+.18,.014),pt(s,u-.18,.014),0xd5c9c0,-1,[u/9,-e/9,(u+.36)/9,-s/9])
   }
   if(n%2===0&&gap<132){
     let col=gap>82?0xffae42:gap>0?0xfe5632:0x7af3d6
     b.use().quad(pt(e,d-.106,.038),pt(e,d+.106,.038),pt(s,a+.106,.038),pt(s,a-.106,.038),col,-8)
   }
 }
 for(let j=-9;j<=10;j++){
   let s=progress(j*19)
   if(has(s)){grandstand(b,s,-1);pits(b,s,j+9)}
 }
 for(let s of [963,1514,2679,3547])for(let j=-2;j<=2;j++)if(has(s+j*19))grandstand(b,s+j*19,j%2===0&&s===2679?-1:1)
 for(let [s,j] of [[54,0],[788,2],[1580,3],[2354,1],[2958,2],[L-185,3]])if(has(s))bridge(b,s,j)
 if(!num){
   for(let i=0;i<7;i++){
     const s=i*7.35+2.91,x=i%2?-2.17:2.17
     block(b,s,x,.024,3.25,.019,.16,white,-1)
     for(let k of [-1,1])block(b,s-.84,x+k*1.56,.023,.139,.02,1.78,white,-1)
   }
   b.use('check').quad(pt(.47,-6.64,.027),pt(.47,6.64,.027),pt(-.47,6.64,.027),pt(-.47,-6.64,.027),white,-1,[0,0,14,1])
   block(b,53,0,5.71,5.04,1.79,.54,ink)
 }
 for(let t of turns){
   let prev=turns[(t.number+14)%16],room=progress(t.start-prev.end)
   for(let [i,m] of [150,100,50].entries()){
     let s=t.start-m
     if(has(s)&&room>m+8)board(b,s,-Math.sign(t.delta),i)
   }
 }
 for(let s of [L-245,1510])if(has(s))board(b,s,-1,3)
 return E.upload(b,true)
}
function uvPart(n,k){
 const j=floor(n/16)%4,i=n%3/3
 return [k<0?i:1-i,j/4+.004,k<0?i+1/3:2/3-i,j/4+.246]
}
function board(b,s,k,i){
 let x=k*8.78
 b.use('gpBoard').quad(pt(s,x-.96,3.15),pt(s,x+.96,3.15),pt(s,x+.96,2.18),pt(s,x-.96,2.18),white,-8,uv(i))
 block(b,s+.14,x,2.68,2.04,1.09,.21,ink)
}
export function gpTrack(E){
 circuitMaterials(E)
 const skies=sky(E),hills=horizon(E),chunks=new Map(),stunts=showGP(E)
 const lights=Array.from({length:6},(_,i)=>{
   let b=new Batch()
   for(let j=0;j<5;j++)for(let h of [5.38,6.09]){
     let x=(j-2)*.97,p=(a)=>pt(52.69,x+.283*cos(a),h+.283*sin(a))
     for(let k=0;k<12;k+=2)b.use().quad(pt(52.69,x,h),p(k*PI/6),p((k+1)*PI/6),p((k+2)*PI/6),j<i?0xff2611:0x353641,-8)
   }
   return E.upload(b)
 })
 function visit(group){
   for(let [n,m] of chunks)if(!group.includes(n)){E.release(m);chunks.delete(n)}
   for(let n of group){
     if(!chunks.has(n))chunks.set(n,chunk(E,n))
     E.draw(chunks.get(n))
   }
 }
 function draw(r,eye){
   const pos=mat(eye.x,eye.y,eye.z)
   for(let m of skies)E.draw(m,pos)
   E.draw(hills)
   let n=floor(progress(r.me.s)/span)
   visit(Array.from({length:E.hardware?8:6},(_,i)=>(N+n-1+i)%N))
   stunts(r)
   if(chunks.has(0))E.draw(lights[r.state==='ready'?min(5,1+floor((3-r.count)*1.75)):0])
 }
 draw.paddock=r=>{if(canEnter(r)&&r.me.s>1880&&r.me.s<2600)visit([N-2,N-1,0,1])}
 return draw
}
