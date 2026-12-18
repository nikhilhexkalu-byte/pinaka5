import {Batch,V,mat,sheet,tint} from './engine.js'
import {BoxGeometry} from './three.js'
import {gpAt,gpRead,lapAt,lapLength,progress} from './porto.js'
import {centreY,radius,bore,blocks,barriers,hoops,runup,rampY,rise} from './gp-stunts.js'
import {timing,driverName} from './grandprix.js'
const {sin,cos,PI,abs,min,max}=Math,tau=2*PI
const coral=0xff4921,amber=0xffb128,aqua=0x45ffdd,white=0xfff9ed,ink=0x101521,steel=0x38414e
const cube=new BoxGeometry()
const plate=(b,x,y,z,w,h,d,c,t=0,rx=0,ry=0,rz=0)=>b.use().geometry(cube,mat(x,y,z,rx,ry,rz),c,t,[w,h,d])
const frame=(s,l,y=0)=>{const p=gpAt(s,l,y);return mat(p.x,p.y,p.z,0,-gpRead(s,'h'))}
const across=(b,key,x,y,z,w,h,uv,c=0xffffff)=>b.use(key).quad(V(x-w/2,y+h/2,z),V(x+w/2,y+h/2,z),V(x+w/2,y-h/2,z),V(x-w/2,y-h/2,z),c,-8,uv)
const face=(b,key,x,y,w,h,uv,c=0xffffff)=>across(b,key,x,y,.015,w,h,uv,c)
const near=(a,b)=>progress(a-b+lapLength/2)-lapLength/2
const hex=c=>'#'+c.toString(16).padStart(6,'0')
function signage(E){
 const table=sheet(512,512,()=>{})
 let last=''
 function update(r){
   const order=timing(r),lap=lapAt(r.me.s,r.stage.laps)
   const key=[lap,r.stage.laps,r.driver,...order.map(d=>d.id+'-'+d.paint)].join('/')
   if(last===key)return
   last=key
   const c=table.getContext('2d')
   c.fillStyle='#101321';c.fillRect(0,0,512,512)
   c.fillStyle='#ff5020';c.fillRect(0,0,512,61)
   c.fillStyle='white';c.font='italic 900 42px Arial';c.textAlign='left';c.fillText('PORTO GP',16,47)
   c.textAlign='right';c.fillText('LAP '+lap+' / '+r.stage.laps,497,47)
   for(const [i,d] of order.entries()){
     const y=64*(i+1)
     c.fillStyle=d.id===0?'#134b4a':i%2?'#1d2331':'#111620';c.fillRect(0,y+1,512,62)
     c.fillStyle=i===0?'#ffbc31':d.id?'#e6e7ef':'#58ffdb';c.fillRect(0,y+1,86,62)
     c.fillStyle='#0a101a';c.font='italic 900 48px Arial';c.textAlign='center'
     c.fillText('P'+(i+1),42,y+50,76)
     c.fillStyle=hex(d.paint);c.fillRect(104,y+7,16,50)
     c.fillStyle=d.id?'#ffffff':'#79ffe1';c.font='italic 900 52px Arial';c.textAlign='left'
     c.fillText(driverName(r,d).toUpperCase(),139,y+51,360)
   }
   E.texture('gpTiming',table,0,true)
 }
 // The same seven rows feed the LED towers and the three leaders above the road.
 const towers=[[40,1],[925,-1],[1512,1],[2571,-1],[lapLength-125,1]]
 const decks=[54,788,1580,2354,2958,lapLength-185]
 let gantry,pylon
 function build(){
   let b=new Batch()
   plate(b,0,0,-.114,21.57,2.48,.18,ink)
   for(let i=0;i<3;i++){
     face(b,'gpTiming',(i-1)*7.12,.04,6.74,1.56,[.001,(i+1.02)/8,.997,(i+1.98)/8])
   }
   for(let k of [-1,1])plate(b,0,k*1.174,0,21.49,.068,.043,k<0?coral:amber,-8)
   gantry=E.upload(b)
   b=new Batch()
   for(let k of [-1,1]){
     plate(b,k*2,-5.65,0,.48,11.82,.66,steel)
     plate(b,k*3.88,5.4,-.31,.133,11.21,.83,0xd4d9dc)
     plate(b,k*3.88,5.4,.14,.05,11.14,.049,coral,-8)
   }
   plate(b,0,5.44,-.41,7.75,10.95,.81,ink)
   plate(b,0,11,-.28,8.04,.23,1.12,steel)
   face(b,'gpTiming',0,5.43,7.41,10.66,[0,0,1,1])
   pylon=E.upload(b)
 }
 return r=>{
   update(r)
   if(!gantry)build()
   const p=r.me.s
   for(const s of decks){
     const d=near(s,p)
     if(d> -16&&d<272)E.draw(gantry,frame(s-1.06,0,8.055))
   }
   for(let [s,k] of towers){
     const d=near(s,p)
     if(d<=-21||d>=305)continue
     const start=s===towers[0][0]
     const support=frame(s,k*13.48,start?5.99:5.82).multiply(mat(0,0,0,0,-k*.48))
     if(start)support.scale(V(.885,.537,1))
     E.draw(pylon,support)
   }
 }
}
function materials(E){
 E.texture('ringRubber',sheet(1024,1024,(c,w,h)=>{
   c.translate(512,512)
   const gradient=c.createRadialGradient(0,0,371,0,0,514)
   for(let [i,col] of [[0,'#030610'],[.21,'#252930'],[.4,'#11131b'],[.78,'#20232d'],[.96,'#434348'],[1,'#191b21']])gradient.addColorStop(i,col)
   c.fillStyle=gradient;c.fillRect(-512,-512,1024,1024)
   for(let r of [388,398,406,415,469,477,482,493,499]){
     c.strokeStyle=r===406||r===477?'#ffb525':r===469?'#644524':'#090b14'
     c.lineWidth=r===406||r===477?7:3
     c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
   }
   for(let j=0;j<120;j++){
     c.rotate(tau/120)
     c.fillStyle=j%2?'#090e16':'#323641';c.fillRect(-5,481,10,20)
   }
   const label=(word,a,space,col,size)=>{
     c.save();c.rotate(a-space*(word.length-1)*.5)
     c.font='italic 900 '+size+'px Arial';c.textAlign='center';c.fillStyle=col
     for(let l of word){c.fillText(l,0,-425);c.rotate(space)}
     c.restore()
   }
   label('VELORA',0,.103,'#ffbf27',57);label('RACING',PI,.096,'#ffbf27',53)
   for(let k of [-1,1]){
     label('PORTO GP',k*PI/2,.082,'#fff6e5',39)
     for(let a of [PI*.25,PI*.75])label('///',k*a,.038,'#ff581b',55)
   }
 }))
 E.texture('gpRamp',sheet(512,512,(c,w,h)=>{
   c.fillStyle='#2d303b';c.fillRect(0,0,w,h)
   for(let i=0;i<512;i+=4){c.fillStyle=i%16?'#41424c':'#171923';c.fillRect(0,i,w,1)}
   for(let k of [0,1]){
     c.save();if(k){c.translate(512,0);c.scale(-1,1)}
     c.fillStyle='#171923';c.fillRect(0,0,58,h)
     for(let j=-1;j<9;j++){
       c.fillStyle='#ff7024';c.beginPath();c.moveTo(0,j*64);c.lineTo(58,j*64-31)
       c.lineTo(58,j*64-1);c.lineTo(0,j*64+30);c.fill()
     }
     c.fillStyle='#ffbb35';c.fillRect(57,0,7,h)
     c.fillStyle='#191b20a6';c.fillRect(106,0,46,h)
     c.restore()
   }
   for(let j=0;j<3;j++){
     const y=42+160*j
     c.beginPath();c.moveTo(93,y+54);c.lineTo(256,y);c.lineTo(419,y+54);c.lineTo(419,y+103)
     c.lineTo(256,y+49);c.lineTo(93,y+103);c.closePath()
     c.fillStyle=j===0?'#fffac0':'#ffae24';c.fill()
     c.strokeStyle='#fff4d4';c.lineWidth=4;c.stroke()
   }
 }))
 E.texture('gpDodge',sheet(512,128,c=>{
   c.fillStyle='#171927';c.fillRect(0,0,512,128)
   c.fillStyle='#ffc435'
   for(let j=0;j<6;j++){
     let x=j*82+10
     c.beginPath();c.moveTo(x,64);c.lineTo(x+43,9);c.lineTo(x+76,9)
     c.lineTo(x+33,64);c.lineTo(x+76,119);c.lineTo(x+43,119);c.fill()
   }
 }))
}

function tyreGate(E){
 const b=new Batch(),N=88
 const p=(i,r,z)=>V(r*sin(i*tau/N),r*cos(i*tau/N),z)
 const uv=(i,r)=>[.5+.496*r*sin(i*tau/N)/radius,.5-.496*r*cos(i*tau/N)/radius]
 function band(i,a,z,d,w,c,tex=0,t=-1){
   b.use(tex).quad(p(i,a,z),p(i+1,a,z),p(i+1,d,w),p(i,d,w),c,t,tex?[0,0,1,1]:undefined)
 }
 for(let i=0;i<N;i++){
   for(let k of [-1,1]){
     const profile=[[bore,k*.59],[bore+.103,k*.774],[radius-.187,k*.796],[radius-.056,k*.698],[radius,k*.544]]
     for(let j=0;j<profile.length-1;j++){
       let [a,z]=profile[j],[d,w]=profile[j+1]
       for(let [f,r,x] of [[i,a,z],[i+1,a,z],[i+1,d,w],[i,d,w]]){
         const idx=b.use('ringRubber').p(p(f,r,x),V(0,0,k),uv(f,r),j===2?0xe7e4e0:0xffffff,-8)
         if(f===i&&r===d)b.tri(idx-3,idx-2,idx-1,idx-3,idx-1,idx)
       }
     }
     band(i,bore-.012,.565*k,bore+.041,.72*k,amber,0,-8)
     if(i%4!==0)band(i,bore,.45*k,bore,.575*k,0xffdd6d,0,-8)
   }
   band(i,bore,-.571,bore,.571,i%4?0x272936:0x121422)
   band(i,radius,-.55,radius,.55,i%2?0x252832:0x18191f,'tyre',0)
   if(i%2===0){
     let a=(i+.5)*tau/N
     plate(b,(radius+.009)*sin(a),(radius+.009)*cos(a),0,.266,.059,1.14,0x272932,0,0,0,-a)
   }
 }
 return E.upload(b)
}
function platform(E,g){
 const b=new Batch()
 const at=(d,x,y)=>gpAt(g.lip+d,g.l+x,y)
 // Raised ramp deck. Its vertical profile is the same one followed by the suspension.
 const ramp=(t,x,h=.024)=>at((t-1)*runup,x,rampY(t)+h)
 for(let i=0;i<14;i++){
   const u=i/14,v=(i+1)/14
   b.use('gpRamp').quad(ramp(v,-2.69),ramp(v,2.69),ramp(u,2.69),ramp(u,-2.69),white,-8,[0,1-v,1,1-u])
   for(let k of [-1,1]){
     const x=k*2.69
     b.use().quad(ramp(u,x),ramp(v,x),at((v-1)*runup,x,.017),at((u-1)*runup,x,.017),ink)
     b.use().quad(ramp(u,x,.041),ramp(v,x,.041),ramp(v,x-.11*k,.041),ramp(u,x-.11*k,.041),i%2?coral:white,-8)
   }
 }
 b.use().quad(ramp(1,-2.69),ramp(1,2.69),at(0,2.69,0),at(0,-2.69,0),ink)
 // Lead-in paint and turquoise landing zone.
 for(let k of [-1,1]){
   for(let i=0;i<6;i++){
     let d=-runup-5.45*i
     const x=k*(2.69+i*.081)
     b.use().quad(at(d,x,.038),at(d,x+.158*k,.038),at(d-3.64,x+.158*k,.038),at(d-3.64,x,.038),amber,-8)
   }
   for(let j=0;j<9;j++){
     const s=36+j*4.17
     b.use().quad(at(s,2.21*k,.045),at(s,2.51*k,.045),at(s+3.89,2.51*k,.045),at(s+3.89,2.21*k,.045),aqua,-8)
     if(j%2===0)b.use().quad(at(s,1.8*k,.044),at(s+1.2,0,.044),at(s+1.88,0,.044),at(s+.68,1.8*k,.044),0x46c8c3,-8)
   }
   for(let j=0;j<2;j++){
     const x=k*(2.5-j*.198)
     b.use().quad(at(-.03,x-.047,.035+rise),at(-.03,x+.047,.035+rise),at(-.03,x+.047,.028),at(-.03,x-.047,.028),coral,-8)
   }
 }
 return E.upload(b)
}
// A horizontal tyre has two rounded shoulders, a dark groove, sidewall and hollow centre.
const tyres=[0x25262f,0xd92324,0xe8e5d8]
function rubber(b,x,y,z,c,n=12,top=true,loose=false){
 const point=(j,r,h)=>V(x+cos(j*tau/n)*r,y+h,z+sin(j*tau/n)*r)
 for(let i=0;i<n;i++){
   const skin=(a,h,d,q,col)=>b.use().quad(point(i,a,h),point(i,d,q),point(i+1,d,q),point(i+1,a,h),col,0)
   skin(.404,-.169,.473,-.117,tint(c,.8))
   skin(.473,-.117,.473,.108,c)
   skin(.473,.108,.404,.169,tint(c,1.05))
   if(top){
     skin(.404,.169,.24,.169,c)
     skin(.24,.169,.24,loose?-.169:-.235,0x101017)
     if(loose)skin(.24,-.169,.404,-.169,c)
     else b.use().quad(point(i,.24,-.227),point(i+1,.24,-.227),point(i+1,0,-.227),point(i,0,-.227),0x08090b)
   }
 }
}
function pack(E,n,sign=0){
 const b=new Batch()
 for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*.945
    for(let j=0;j<4;j++)rubber(b,x,.18+j*.334,0,tyres[j===0?0:(i>>1)%2+1],12,j===3)
    if(i%2===0)plate(b,x,.675,.469,.068,1.33,.027,steel)
 }
 if(sign){
   plate(b,0,1.225,.526,n*.89,.98,.069,ink)
   across(b,'gpDodge',0,1.225,.568,n*.874,.882,sign>0?[0,0,1,1]:[1,0,0,1])
   for(let k of [-1,1]){
     plate(b,k*(n*.459),1.13,.12,.102,1.1,.11,steel)
     plate(b,k*(n*.459),1.756,.12,.182,.198,.18,amber,-8)
   }
 }
 const u=n*.473
 b.use('shadow').quad(V(-u-.57,.045,-1.02),V(u+.57,.045,-1.02),V(u+.57,.045,1.26),V(-u-.57,.045,1.26))
 return E.upload(b)
}
function wallMeshes(E){
 // Short four-column bundles follow each turn instead of cutting across its chord.
 const b=new Batch()
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)rubber(b,0,.178+.333*j,(i-1.5)*.923,
   tyres[j===0?0:i<2?1:2],9,j===3)
 for(let k of [-1,1])plate(b,k*.459,.734,0,.045,.086,3.705,0x262631)
 const group=E.upload(b)
 const places=[]
 for(const wall of barriers){
   let count=Math.ceil(wall.len/3.71)
   for(let i=0;i<count;i++){
     let s=wall.s+(i-(count-1)/2)*3.676
     const extra=abs(gpRead(s,'curve'))*9.2
     places.push([s,frame(s,9.197*wall.side).scale(V(1,1,1+extra))])
   }
 }
 return p=>{
   for(const [s,transform] of places){
     const d=near(s,p)
     if(d> -18&&d<147)E.draw(group,transform)
   }
 }
}
export function showGP(E){
 materials(E)
 const timingBoard=signage(E),hoop=tyreGate(E),walls=wallMeshes(E)
 const ramps=hoops.map(g=>platform(E,g))
 const bundles=[pack(E,6),pack(E,9,1),pack(E,9,-1)]
 const loose=tyres.map(col=>{
   const b=new Batch()
   rubber(b,0,0,0,col,14,true,true)
   return E.upload(b)
 })
 return r=>{
   const p=r.me.s
   timingBoard(r)
   walls(p)
   for(const g of hoops){
     const d=near(g.s,p)
     if(d< -66||d>338)continue
     E.draw(ramps[g.i])
     if(d> -11)E.draw(hoop,frame(g.s,g.l,centreY))
     if(d> -12&&d<195&&r.broken[g.i]<=r.time)E.draw(bundles[0],frame(g.s,g.l))
   }
   for(const g of blocks){
     const d=near(g.s,p)
     if(d< -14||d>216||r.broken[g.i]>r.time)continue
     E.draw(bundles[g.side>0?1:2],frame(g.s,g.l))
   }
   for(let t of r.loose){
     const d=near(t.s,p)
     if(d< -14||d>97)continue
     const m=frame(t.s,t.l,t.y).multiply(mat(0,0,0,t.a,t.a*.66,t.a*.37))
     const k=min(1,t.life*2.4)
     E.draw(loose[t.colour],m.scale(V(k,k,k)))
   }
 }
}
