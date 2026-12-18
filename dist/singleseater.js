import {V,mat,Batch,sheet,clamp,tint} from './engine.js'
import {BoxGeometry,CylinderGeometry,TorusGeometry,SphereGeometry} from './three.js'
import {beam} from './highway.js'
import {section} from './car.js'
const {sin,cos,PI,sqrt,abs}=Math
const cube=new BoxGeometry(),carbon=0x121823,gun=0x323442,white=0xf5f6ef,paint=0xffffff
const plate=(b,x,y,z,w,h,d,c=carbon,t=5,p=0,r=0,roll=0)=>b.use().geometry(cube,mat(x,y,z,p,r,roll),c,t,[w,h,d])
function body(E,low,hood){
 const b=new Batch().use(),box=(...args)=>plate(b,...args),pipe=(a,c,w,col=carbon,m=5)=>beam(b,V(...a),V(...c),w,col,m)
 function pod(arr,k=0,color=paint,material=1){
   const columns=low?9:22
   b.use()
   section(b,columns,arr.length-1,(u,v)=>{
     const [z,y,r,h,x=0]=arr[Math.round(v*(arr.length-1))]
     return V(x*k+r*cos(u*2*PI),y+h*sin(u*2*PI),z)
   },color,material)
 }
 // Front wing, articulated wishbones and tapered monocoque.
 pod([[-2.69,.29,.032,.018],[-2.58,.286,.139,.107],[-2.16,.343,.162,.132],[-1.65,.431,.195,.169],[-1.12,.54,.258,.224],[-.62,.549,.343,.24],[-.33,.516,.379,.235],[.18,.488,.4,.23],[.87,.473,.343,.26],[1.6,.43,.237,.242],[2.12,.426,.13,.134],[2.2,.415,.09,.066]])
 if(!low){
   // Follow the crown of the nose from the wing to the cockpit.
   const stations=[[-2.58,.394,.11],[-2.16,.476,.123],[-1.65,.6,.154],[-1.12,.765,.206],[-.62,.791,.272]]
   for(let k of [-1,1]){
     section(b,3,4,(u,v)=>{
       let [z,y,r]=stations[v*4]
       return V(k*r*(.628+.149*u),y-.086*r-.117*r*u,z)
     },white,0,k>0)
   }
   b.use('gpNumber').quad(V(-.089,.732,-1.262),V(.089,.732,-1.262),V(.087,.629,-1.596),V(-.087,.629,-1.596))
   b.use()
 }
 box(0,.154,-2.37,1.998,.051,.444)
 box(0,.128,.205,1.875,.07,2.445)
 box(0,.246,1.22,1.31,.13,1.86,carbon,5,-.065)
 for(let k of [-1,1]){
   for(let i=0;i<3;i++)box(k*.563,.19+.067*i,-2.451+i*.139,.867,.033,.186,i===1?white:paint,i===1?0:1,-.27,0,-k*.082)
   box(k*.982,.273,-2.374,.026,.278,.547,paint,1,-.12)
   box(k*.34,.297,-2.371,.018,.155,.36)
   for(let end of [-1,1]){
     for(let h of [.24,.457]){
       pipe([.21*k,h,end*1.16],[.84*k,h-.012,end*1.647],.036)
       pipe([.21*k,h,end*1.956],[.834*k,h-.029,end*1.63],.038)
     }
     pipe([.172*k,.596,end*1.376],[k*.83,.182,end*1.638],.047,gun)
   }
   // Undercut sidepods, inlet lips, mirrors and floor fences.
   pod([[-.77,.53,.028,.027,.634],[-.687,.496,.286,.186,.607],[-.48,.472,.32,.231,.598],[.07,.443,.333,.247,.593],[.53,.391,.262,.195,.53],[1.08,.302,.147,.132,.376],[1.48,.282,.081,.088,.302]],k)
   box(k*.61,.484,-.695,.478,.16,.036)
   box(k*.598,.581,-.691,.472,.027,.07,white,0)
   box(k*.891,.218,.066,.039,.13,1.92,carbon)
   box(k*.902,.271,.06,.023,.033,1.904,paint,1)
   pipe([.32*k,.654,-.559],[.766*k,.8,-.645],.031)
   box(.802*k,.807,-.647,.214,.082,.127,paint,1)
   box(.808*k,.808,-.571,.176,.061,.01,gun,3)
   if(!low){
     // Match the livery to each curved sidepod, including its undercut.
     const podRings=[[-.687,.496,.286,.186,.607],[-.48,.472,.32,.231,.598],[.07,.443,.333,.247,.593],[.53,.391,.262,.195,.53],[1.08,.302,.147,.132,.376]]
     const flank=(u,v,lo,span)=>{
       let [z,y,r,h,x]=podRings[u*4],a=lo+span*v
       return V(k*(x+(r+.006)*cos(a)),y+(h+.006)*sin(a),z)
     }
     section(b.use(),4,5,(u,v)=>flank(u,v,-.69,.52),0x161926,5,k>0)
     section(b.use(),4,2,(u,v)=>flank(u,v,-.173,.119),white,0,k>0)
     section(b.use('gpWing'),4,5,(u,v)=>flank(k>0?1-u:u,v,.46,-.46),paint,-8,false,(u,v)=>[u,v])
     b.use()
     for(let i=0;i<3;i++)box(.947*k,.207+.03*i,-.782+.134*i,.018,.117,.221,carbon,5,0,k*.211)
     for(let j=0;j<6;j++)box(k*(.542-j*.022),.678-.022*j,.078+j*.092,.208,.015,.044,carbon,5,.13,k*.21)
     for(let j=0;j<4;j++)box(k*(.36+j*.137),.153,1.982,.02,.215,.68,carbon,5,-.09)
   }
 }
 // Tub, halo, driver and rolling air intake.
 box(0,.738,-.054,.661,.133,.871)
 for(let k of [-1,1]){
   pipe([.359*k,.74,.479],[.379*k,.947,.239],.07,paint,1)
   pipe([.379*k,.947,.239],[.375*k,.963,-.29],.054)
   pipe([.375*k,.963,-.29],[.212*k,.954,-.499],.056)
   pipe([.212*k,.954,-.499],[0,.95,-.565],.055)
   pipe([k*.355,.739,.378],[k*.331,.768,-.43],.064,paint,1)
 }
 pipe([0,.749,-.603],[0,.948,-.565],.044)
 if(!hood){
   const globe=new SphereGeometry(1,low?9:22,low?7:12)
   b.use().geometry(globe,mat(0,.854,-.03),0xf7eede,0,[.196,.207,.21])
   b.geometry(globe,mat(0,.862,-.051),0x091520,2,[.205,.104,.213])
   b.geometry(globe,mat(0,.934,-.03),paint,1,[.197,.137,.211])
   pod([[.251,.754,.198,.179],[.322,.834,.302,.33],[.474,.814,.309,.401],[.79,.736,.265,.372],[1.32,.635,.195,.254],[1.94,.494,.091,.122],[2.138,.462,.051,.045]])
   box(0,1.043,.301,.296,.164,.106)
   box(0,1.204,.426,.158,.094,.178,carbon)
   box(0,1.257,.426,.127,.026,.147,0xffdf18,-8)
   box(0,.863,1.169,.034,.338,1.226,paint,1,.298)
   box(0,.58,1.999,.268,.271,.348,carbon)
   if(!low){
     b.use().geometry(new CylinderGeometry(.098,.11,.243,28),mat(0,.506,2.175,PI/2),0x7f776f,3)
     b.geometry(new CylinderGeometry(.081,.079,.007,28),mat(0,.506,2.299,PI/2),0x07080b,-1)
     b.geometry(new TorusGeometry(.091,.007,6,30),mat(0,.506,2.297),0xd9d8db,3)
     for(let k of [-1,1]){
       for(let i=0;i<5;i++)box(k*.641,.721+i*.029,2.21,.018,.012,.237,gun,5,-.074)
       box(k*.616,.915,2.37,.039,.337,.021,carbon)
       for(let i=0;i<8;i++)box(k*.616,.79+i*.036,2.387,.024,.024,.008,0xf20e2b,7)
       pipe([k*.107,.461,1.99],[k*.766,.356,1.74],.042,0x767b86,3)
     }
   }
   // Multi-element rear wing, centre rain light and diffuser strakes.
   for(let k of [-1,1]){
     pipe([k*.159,.339,1.958],[k*.128,.941,2.161],.071)
     box(.616*k,.87,2.025,.045,.503,.675,paint,1,.067)
     box(.638*k,.918,2.055,.019,.079,.649,white,0,.067)
     box(.61*k,.283,2.027,.089,.16,.196,0xc30614,7)
   }
   box(0,.614,2.079,1.196,.051,.274,carbon,5,-.19)
   box(0,.861,1.979,1.21,.092,.427,paint,1,-.297)
   box(0,.311,2.206,.132,.238,.095)
   for(let i=-2;i<=2;i++)box(0,.319+i*.034,2.259,.088,.024,.017,0xff1422,7)
   for(let dx of [-1,1])for(let j=1;j<4;j++)box(dx*.16*j,.207,2.207,.028,.235,.44)
 }
 return E.upload(b,false,true)
}
function wheel(E,low){
 const b=new Batch().use(),N=low?14:48
 // Smooth racing slick with a thin shoulder radius and recessed wheel cover.
 section(b,N,6,(u,v)=>{
   const r=.356-.022*(2*v-1)**6
   return V((v-.5)*.39,cos(2*u*PI)*r,sin(2*u*PI)*r)
 },(u,v)=>tint(0x25252a,.93+.09*sin(PI*v)),0)
 const disk=(x,r,c,t)=>b.use().geometry(new CylinderGeometry(r,r,.014,N),mat(x,0,0,0,0,PI/2),c,t)
 disk(.19,.336,0x1a191d,0);disk(.201,.241,0x090b10,0);disk(.207,.219,0x282936,5);disk(.215,.041,0x9999a3,3)
 if(!low){
   section(b.use('gpSlick'),N,5,(u,v)=>{
     let r=.236+v*.1,a=u*2*PI
     return V(.201+.012*sin(v*PI),cos(a)*r,sin(a)*r)
   },0xffffff,0,true,(u,v)=>[.5-(.35+.146*v)*sin(u*2*PI),.5-(.35+.146*v)*cos(u*2*PI)])
   b.use()
   disk(-.186,.332,0x101015,0)
   b.geometry(new TorusGeometry(.226,.007,6,N),mat(.212,0,0,0,PI/2),0x4f5260,3)
   b.geometry(new CylinderGeometry(.034,.034,.027,6),mat(.23,0,0,0,0,PI/2),0xceae66,3)
   disk(.242,.019,0x17171c,5)
 }else b.geometry(new TorusGeometry(.278,.009,4,N),mat(.202,0,0,0,PI/2),0xff3827,-8)
 if(!low)for(let i=0;i<11;i++){
   let a=PI*i/5.5
   plate(b,.22,.148*cos(a),.148*sin(a),.009,.126,.022,0x12151d,5,a+.21)
 }
 return E.upload(b,false,true)
}
export function openWheel(E){
 E.texture('gpNumber',sheet(128,256,(c,w,h)=>{
   c.fillStyle='#121724';c.fillRect(0,0,w,h)
   c.font='italic 900 154px Arial';c.fillStyle='white';c.textAlign='center';c.fillText('V',64,183,115)
 }))
 E.texture('gpSlick',sheet(512,512,(c,w,h)=>{
   c.translate(256,256);c.fillStyle='#191a20';c.fillRect(-256,-256,w,h)
   for(let r of [182,193,236,245]){
     c.beginPath();c.arc(0,0,r,0,2*PI)
     c.lineWidth=r===193?6:3;c.strokeStyle=r===193||r===236?'#ea271c':'#484650';c.stroke()
   }
   for(let i=0;i<4;i++){
     const word=i%2?'SOFT':'VELORA'
     c.save();c.rotate(i*PI/2-.059*(word.length-1))
     c.fillStyle=i%2?'#dbdadd':'#ff3826';c.font='italic 900 30px Arial';c.textAlign='center'
     for(let ch of word){c.fillText(ch,0,-203);c.rotate(.118)}
     c.restore()
   }
 }))
 E.texture('gpWing',sheet(512,64,(c,w,h)=>{
   c.fillStyle='#10111c';c.fillRect(0,0,w,h);c.fillStyle='#faf6ee'
   c.font='bold italic 51px Arial';c.textAlign='center'
   ;[...'VELORA'].forEach((letter,i)=>c.fillText(letter,66+i*76,51))
 }))
 const high=body(E,false),far=body(E,true),inside=body(E,false,true),front=[wheel(E,false),wheel(E,true)]
 const shadow=new Batch().use('shadow')
 shadow.quad(V(-1.45,.04,-3.05),V(1.45,.04,-3.05),V(1.45,.04,2.98),V(-1.45,.04,2.98))
 const blade=new Batch()
 plate(blade,0,-.082,-.057,1.226,.173,.11,carbon,5,-.158)
 plate(blade,0,.003,-.06,1.23,.022,.116,paint,1)
 blade.use('gpWing').quad(V(-.577,-.002,.02),V(.577,-.002,.02),V(.577,-.156,0),V(-.577,-.156,0))
 const flap=E.upload(blade,false,true),under=E.upload(shadow)
 return (car,pose,low,hood)=>{
   if(!(car.lift>.14))E.draw(under,pose)
   if(car.lift>0||car.land>0){
     const bounce=car.land>0?.042*sin(car.land*24)*car.land/.26:0
     pose=pose.clone().multiply(mat(0,(car.lift||0)+bounce,0,car.bank||0,0,car.lift>0?-car.steer*.079:0))
   }
   const rigid=pose.clone().multiply(mat(0,car.kerb||0,0,car.pitch,0,car.lean))
   E.draw(hood?inside:low?far:high,rigid,car.paint,car.braking?1:0,1,car.dents)
   if(!hood)E.draw(flap,rigid.clone().multiply(mat(0,1.095,2.296,1.31*car.flap)),car.paint)
   for(let k of [-1,1])for(let end of [-1,1]){
     if(hood&&end>0)continue
     const m=mat(.833*k,.356,1.648*end,0,(k<0?PI:0)-(end<0?car.steer*.33:0))
     m.multiply(mat(0,0,0,car.spin*k)).scale(V(end<0?.84:1,1,1))
     E.draw(front[low?1:0],pose.clone().multiply(m))
   }
 }
}
