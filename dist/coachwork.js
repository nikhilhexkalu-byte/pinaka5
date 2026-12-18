import {V,mat,mix,clamp,tint,Batch} from './engine.js'
import {BoxGeometry,SphereGeometry,CylinderGeometry,TorusGeometry,TubeGeometry,CatmullRomCurve3} from './three.js'
import {beam} from './highway.js'
const {abs,sqrt,PI,cos,sin,exp,min,max,pow}=Math
const box=new BoxGeometry(),globe=new SphereGeometry(1,16,10)
const body=0xffffff,glass=0x0c1929,black=0x080910,rubber=0x111118,carbon=0x191924,metal=0x858795,
 silver=0xd6d9e2,red=0xfe0a1c,rose=0xff8184,ivory=0xf3ffff,amber=0xff9c29
const gauss=(x,w)=>exp(-x*x/(w*w))
const curve=(data,stations)=>z=>{
 let j=0
 while(j<stations.length-2&&z>stations[j+1])j++
 let k=j+1,i=max(0,j-1),m=min(stations.length-1,k+1),d=stations[k]-stations[j]
 let a=clamp((z-stations[j])/d,0,1)
 return mix(data[j],data[k],a*a*(3-2*a))+d*a*(1-a)*((1-a)*(data[k]-data[i])/(stations[k]-stations[i])-a*(data[m]-data[j])/(stations[m]-stations[j]))
}
// Each chassis is lofted through its own hood, doors, shoulder and deck stations.
// X is transverse, Y is height above the road, the front faces -Z.
const stations=[-2.25,-2.02,-1.4,-.83,-.12,.52,1.39,1.94,2.25]
const shapes=[null,
 {w:[.939,.996,1.013,.951,.924,.977,1.064,1.047,.978],y:[.474,.572,.684,.731,.759,.801,.841,.895,.868],c:[-1.42,-.27,.49,1.65,.626,.779,1.175],f:[.169,.156],round:[.229,.178],sill:.122,lip:.389},
 {w:[.894,.959,.994,.955,.93,.948,1.018,.974,.917],y:[.667,.738,.801,.811,.821,.85,.908,.936,.923],c:[-1.07,-.298,.642,1.487,.707,.858,1.368],f:[.065,.047],round:[.184,.144],sill:.14,lip:.39},
 {w:[.924,1.005,1.039,.984,.964,1.02,1.056,1.022,.971],y:[.693,.751,.814,.867,.864,.913,.984,1.018,.993],c:[-1.018,-.292,.498,1.535,.69,.86,1.356],f:[.084,.082],round:[.108,.123],sill:.154,lip:.396},
 {w:[.914,.991,1.024,.915,.842,.937,1.075,1.023,.91],y:[.421,.518,.632,.709,.708,.73,.778,.843,.86],c:[-1.354,-.188,.398,1.927,.555,.741,1.142],f:[.218,.215],round:[.351,.269],sill:.103,lip:.388},
 {w:[.894,.966,1.014,.941,.94,.96,1.012,.97,.906],y:[.702,.774,.815,.85,.874,.892,.939,.964,.962],c:[-1.23,-.478,1.249,2.1,.715,.862,1.511],f:[.064,.064],round:[.214,.198],sill:.158,lip:.409},
 {w:[.967,1.023,1.047,1.008,1.005,1.011,1.073,1.048,.972],y:[.845,.935,.974,.989,1.012,1.036,1.096,1.115,1.107],c:[-1.333,-.493,1.19,2.108,.774,.914,1.724],f:[.076,.063],round:[.163,.183],sill:.213,lip:.458}
]
export const lampsY=[.737,.717,.769,.814,.689,.828,.945]
export const tailpipes=[
 [[.6,.272,2.343,.069],[.757,.272,2.31,.069]],
 [[.603,.288,2.301,.075],[.776,.288,2.255,.075]],
 [[.678,.267,2.286,.094]],[[.677,.293,2.308,.08],[.852,.293,2.265,.069]],
 [[.149,.501,2.32,.087]],[[.21,.268,2.31,.079]],[[.677,.369,2.296,.083],[.84,.369,2.267,.073]]
]
export const wheelHeight=[.353,.353,.353,.361,.353,.359,.403]
export const wheelX=[[.862,.906],[.855,.898],[.84,.86],[.877,.899],[.863,.905],[.85,.864],[.875,.894]]
export const bonnetHeight=[1.172,1.108,1.251,1.312,1.081,1.364,1.52]
export function customCar(E,id,low,wing,section,hood=false){
 const b=new Batch().use(),def=shapes[id]
 const wedge=id===1,tuner=id===2,muscle=id===3,leman=id===4,rally=id===5,suv=id===6
 const exotic=wedge||leman,tall=suv||rally
 const half=curve(def.w,stations),belt=curve(def.y,stations)
 const [start,front,back,end,roofWidth,base,roof]=def.c,ty=wheelHeight[id],bottom=def.sill
 const patch=(n,m,fn,c=body,t=1,flip=false,key=0,uv)=>section(b.use(key),n,m,fn,c,t,flip,uv)
 function part(x,y,z,w,h,d,c=carbon,t=5,rx=0,ry=0,rz=0){
   b.use().geometry(box,mat(x,y,z,rx,ry,rz),c,t,[w,h,d])
 }
 function oval(x,y,z,w,h,d,c,t=0,ry=0){
   b.use().geometry(globe,mat(x,y,z,0,ry),c,t,[w,h,d])
 }
 // Rounded, continuous bead for panel joints, lamps, trim and rubber seals.
 function bead(fn,r,c=black,t=-1,n=12,sides=5){
   const count=low?max(2,Math.ceil(n*.4)):n
   const pts=Array.from({length:count+1},(_,j)=>fn(j/count))
   if(low){
     for(let i=0;i<count;i++)beam(b,pts[i],pts[i+1],r*1.8,c,t)
   }else b.use().geometry(new TubeGeometry(new CatmullRomCurve3(pts),count,r,sides),mat(),c,t)
 }
 function join(a,d,r,c=black,t=-1){beam(b,a,d,2*r,c,t)}
 const shoulder=(z,q)=>belt(z)+(def.f[z<0?0:1]*gauss(abs(z)-1.39,.57)+.017)*gauss(abs(q)-.818,.184)
        -(exotic?.043:.059)*pow(abs(q),10)+.013*gauss(abs(q)-.536,.04)*gauss(z+1.48,.71)
        +(muscle?.042*gauss(q,.363)*gauss(z+1.44,.58):0)
        +([0,.091,.025,.021,.126,.048,0][id])*gauss(z+1.42,.365)*gauss(abs(q)-1,.122)
 const turnIn=(q,z)=>z-Math.sign(z)*def.round[z<0?0:1]*q**6*clamp((abs(z)-1.84)/.41,0,1)**2
 const top=(q,z,dy=0)=>V(q*half(z),shoulder(z,q)+dy,turnIn(q,z))
 const line=(x,z)=>top(x/half(z),z)
 const flank=(k,z,y,off=0)=>{
   const up=shoulder(z,1),v=clamp((up-y)/(up-bottom),0,1)
   const pinch=(leman?.074:wedge?.06:.032)*gauss(v-.695,.18)*gauss(z-.18,1.02)
   const ridge=.013*gauss(v-.224,.07)+.015*gauss(v-.911,.075)
   return V(k*(half(z)+.03*sin(1.55*PI*v)-.026*v**5+ridge-pinch+off),y,turnIn(1,z))
 }
 const topN=low?18:54
 patch(topN,hood?23:low?23:54,(u,v)=>top(2*u-1,mix(-2.25,hood?-.36:2.25,v)),body,1,true)
 for(let k of [-1,1]){
   const crease=(u,dx=0)=>top(k*((exotic?.377:.459)+u*.18+dx),mix(-2.16,start+.13,u),.004)
   if(!low){
     bead(u=>crease(u),.0047,0x302b2e,-1,21,4)
     bead(u=>crease(u,.015),.006,body,1,19,4)
     bead(u=>top(k*(.65+.09*u),mix(-2.084,-1.07,u),.007),.009,body,1,17)
     if(exotic||rally||muscle){
       const z0=exotic?-1.86:-1.76,z1=exotic?-1.494:-1.36
       patch(6,7,(u,v)=>top(k*(.229+.131*u-.062*v),mix(z0,z1,v)-.057*u,.007),black,5,k>0)
       for(let j=0;j<4;j++)bead(u=>top(k*(.219+.128*u-.011*j),z0+.053+.078*j-.054*u,.014),.012,0x323443,5,6)
     }
   }
   if(muscle)patch(4,18,(u,v)=>top(k*(.041+.15*u),mix(-2.25,start+.13,v),.004),carbon,5,k>0)
 }
 if(hood){
   patch(34,3,(u,v)=>{let p=top(2*u-1,-.36);p.y-=v*.092;p.z+=v*.372;return p},carbon,5,true)
   return E.upload(b,false,true)
 }
 // Five strips meet at the exact wheel opening tangents. Arch spacing is
 // independent of mesh resolution, keeping the tyres exposed at a distance.
 for(let k of [-1,1]){
   const R=def.lip,axle=1.387
   function panel(side,lo,hi,segments){
     patch(segments,low?4:13,(u,v)=>{
       const z=side?side*axle-R*cos(PI*u):mix(lo,hi,u)
       const base=side?ty+R*sin(PI*u):bottom
       return flank(k,z,mix(shoulder(z,1),base,v))
     },(u,v)=>tint(body,1-.36*v**3),1,k<0)
   }
   panel(0,-2.25,-axle-R,low?3:12)
   panel(0,-axle+R,axle-R,low?9:35)
   panel(0,axle+R,2.25,low?3:12)
   for(let j of [-1,1]){
     let z0=axle*j
     panel(j,0,0,low?9:33)
     const arch=(u,d=.0,off=.0)=>flank(k,z0-(R+d)*cos(u*PI),ty+(R+d)*sin(u*PI),off)
     patch(low?9:33,2,(u,v)=>arch(u,0,-.214*v),black,-1,k<0)
     for(let sign of [-1,1]){
       const z=z0+sign*R
       patch(2,3,(u,v)=>flank(k,z,mix(bottom,ty,u),-.196*v),black,-1)
     }
     part(k*.748,ty,z0,.198,ty*1.75,2*R,black,-1)
     if(!low){
       patch(36,4,(u,v)=>arch(u,(suv?.036:rally?.03:.018)*v,.016+.013*sin(v*PI)),suv?rubber:body,suv?5:1,k<0)
       bead(u=>arch(u,.002,.012),.009,black,-1,30,4)
       if(rally)for(let i=0;i<8;i++){
         const p=arch((i+.7)/9,.018,.032)
         oval(p.x,p.y,p.z,.005,.008,.008,metal,3)
       }
     }
   }
   patch(low?5:24,5,(u,v)=>{
     const z=mix(-.982,.976,u),r=sin(v*PI)
     return V(k*(.943+.077*z*z+.031*r),bottom-.037+.087*v+.024*z*z,z)
   },carbon,5,k>0)
   bead(u=>V(k*(.966+.061*(2*u-1)**2),bottom+.045+.028*(2*u-1)**2,mix(-.982,.98,u)),.011,body,1)
   // Waist line, rear quarter scoops, recessed door handles, shaped mirrors.
   if(exotic){
     const intake=(u,v)=>flank(k,mix(.04+.33*v,.89-.042*v,u),mix(.682-.24*(1-u),.236+.044*(1-u),v),.019)
     patch(12,6,intake,0xbfc2cb,-1,k<0,'mesh',(u,v)=>[u*9,v*6])
     bead(u=>intake(u,0),.016,body,1)
     bead(v=>intake(1,v),.026,carbon,5)
     if(!low)for(let n=1;n<4;n++)bead(u=>intake(u,n/4),.009,0x454658,5,8)
   }
   if(!low){
     const seam=(z,y)=>flank(k,z,y,.006)
     const lowY=bottom+.095,doorTop=z=>shoulder(z,1)-.016
     for(let [a,d] of tall?[[-.865,.165],[.19,.939]]:[[-.901,exotic?.34:.815]]){
       bead(u=>seam(a+.08*u+.024*sin(u*PI),mix(doorTop(a),lowY,u)),.0052,black,-1,12,4)
       bead(u=>seam(mix(a+.08,d-.099,u),lowY-.025*sin(u*PI)),.0052,black,-1,16,4)
       bead(u=>seam(d-.099*u+.038*sin(u*PI),mix(doorTop(d),lowY,u)),.0052,black,-1,12,4)
       let z=d-.157,y=doorTop(z)-.096,pt=flank(k,z,y,.005)
       oval(pt.x,pt.y,pt.z,.018,.036,.111,rubber,5)
       oval(pt.x+k*.017,pt.y+.003,pt.z,.018,.017,.089,suv?metal:body,suv?3:1)
     }
     // The pressed line stops at the arch instead of passing over a wheel.
     bead(u=>{
       const z=mix(-axle+R+.008,axle-R-.008,u)
       return flank(k,z,belt(z)-.106-.023*u,.004+.005*sin(PI*u))
     },.005,body,1,24)
     const mz=exotic?-.682:-.792,h=belt(mz)+.17
     const foot=line(base*k,mz)
     const pivot=V(k*1.018,h-.037,mz+.048)
     join(foot,pivot,.022,rubber,5)
     oval(k*1.094,h,mz+.046,.154,.073,.109,carbon,5,k*.22)
     oval(k*1.096,h+.024,mz+.026,.155,.063,.099,body,1,k*.22)
     oval(k*1.096,h,mz+.097,.135,.052,.067,0x243451,2,k*.22)
     oval(k*1.124,h-.004,mz-.056,.089,.007,.017,ivory,-8,k*.25)
   }
 }
 part(0,bottom+.066,0,1.665,.134,4.293,black,-1)
 // Compound-curved glass and roof share the same rim, so the bodywork
 // meets the windscreen at the bonnet as well as at both rear haunches.
 function height(z){
   const v=clamp(min((z-start)/(front-start),(end-z)/(end-back)),0,1)
   return v+(exotic?.68:.51)*v*v*(1-v)
 }
 const roofPt=(q,z,up=0)=>{
   const f=height(z),r=base+.018*sin((z-start)/(end-start)*PI)
   const w=mix(r,roofWidth,f)
   const y0=line(q*r,z).y
   const hump=.025+.025*gauss(z-(front+back)*.5,.52)-.069*q*q-.017*q**8
   return V(q*w,mix(y0+.008,roof+hump,f)+up,z)
 }
 const sideGlass=(k,z,v,off=0)=>{
   const s=roofPt(k,z),r=base+.018*sin((z-start)/(end-start)*PI),basePt=line(k*r,z)
   return V(mix(s.x,k*r,v)+k*(off+.022*sin(v*PI)*height(z)),mix(s.y,basePt.y+.005,v),z)
 }
 for(let [lo,hi,mid] of [[start,front,false],[front,back,true],[back,end,false]]){
   patch(low?12:38,low?5:16,(u,v)=>roofPt(u*2-1,mix(lo,hi,v)),mid?(leman?carbon:body):glass,mid?(leman?5:1):2,true)
   for(let k of [-1,1]){
     patch(low?6:18,low?3:8,(u,v)=>sideGlass(k,mix(lo,hi,u),v),glass,2,k<0)
     const gasket=mid?.066:lo===back?(tall?.132:exotic?.148:.109):.067
     patch(4,low?4:18,(u,v)=>roofPt(k*(1-gasket*u),mix(lo,hi,v),.009),body,1,k<0)
     if(!low)bead(u=>roofPt(k*(1-gasket-.006),mix(lo,hi,u),.011),.007,rubber,5,16)
     const pillar=u=>mid?.064:lo===back?mix(.064,tall?.96:exotic?.997:.978,1-(1-u)**2):mix(.21,.064,u)
     patch(low?6:18,low?2:7,(u,v)=>sideGlass(k,mix(lo,hi,u),v*pillar(u),.008),body,1,k<0)
     if(!low)bead(u=>sideGlass(k,mix(lo,hi,u),pillar(u),.012),.007,rubber,5,17)
     bead(u=>sideGlass(k,mix(lo,hi,u),1,.009),.013,tall?metal:rubber,tall?3:5,11)
   }
 }
 if(!low){
   for(let sign of [-1,1])for(let z of sign<0?[start+.04,front-.017]:[back+.014,end-.037]){
     bead(u=>roofPt(mix(-.91,.91,u),z,.009),.009,rubber,5,25)
   }
   for(let k of [-1,1]){
     const lineZ=tall?.235:tuner?.354:.421
     patch(3,10,(u,v)=>sideGlass(k,lineZ+.077*u-.11*v,v,.014),0x10121a,5,k>0)
     if(tall)patch(4,10,(u,v)=>sideGlass(k,1.112+.102*u-.219*v,v,.014),0x171820,5,k>0)
     if(tall)bead(u=>roofPt(k*.859,mix(front+.052,back-.026,u),.052),suv?.023:.013,metal,suv?3:5,20)
     bead(u=>roofPt(k*mix(-.031,.814,u),start+.061+.049*u,.014),.009,black,5,10)
     if(muscle)patch(3,10,(u,v)=>roofPt(k*(.051+.198*u),mix(front,back,v),.006),carbon,5,k>0)
   }
   // Glass heater filaments or intake slats, following the engine cover.
   if(!exotic)for(let j=0;j<10;j++){
     let z=mix(back,end,(j+1)/11)
     patch(20,1,(u,v)=>roofPt(mix(-.835,.835,u),z+.003*v,.005),0x363036,-1)
   }
   if(tall)bead(u=>roofPt(mix(.046,.763,u),end-.109+.08*u,.034),.014,rubber,5,10)
 }
 if(exotic){
   for(let i=1;i<=7;i++){
     const z=mix(back,end,.104+i*.107)
     patch(low?10:24,4,(u,v)=>roofPt(mix(-.749,.749,u),z+.091*v,.017+.038*v),carbon,5,true)
     if(!low)bead(u=>roofPt(mix(-.74,.74,u),z+.087,.055),.006,0x626270,3,14)
   }
   for(let k of [-1,1])for(let i=0;i<6;i++){
     let z=1.21+.105*i
     patch(6,2,(u,v)=>top(k*(.762+.116*u),z+.051*v-.029*u,.009),black,5,k>0)
   }
 }
 if(muscle)for(let k of [-1,1])patch(4,10,(u,v)=>top(k*(.04+.15*u),mix(end,2.25,v),.006),carbon,5,k>0)
 if(!low&&(tall||tuner||muscle)){
   let z=back-.206
   part(0,roofPt(0,z).y+.039,z,.039,.087,.16,body,1,.32)
 }
 // Surface coordinates on a bumper are used by every light and vent.
 // Retain curved corners even on the distant meshes and during a collision.
 const cy=lampsY[id]
 for(let sign of [-1,1]){
   const rear=sign>0,z=sign*2.25,w=half(z),beltY=belt(z)
   const face=(x,y,d=0)=>{
     const q=x/w,v=clamp((shoulder(z,q)-y)/max(.12,shoulder(z,q)-bottom),0,1)
     const p=flank(q,z,y)
     const crown=(.048*sin(v*PI*1.2)-.028*gauss(v-.49,.126)-.018*gauss(v-.84,.09))*(1-q**6)
     return V(p.x,y,turnIn(q,z)+sign*(crown+d))
   }
   patch(low?20:54,low?6:18,(u,v)=>{
     const q=2*u-1
     return face(w*q,mix(bottom,shoulder(z,q),v))
   },(u,v)=>tint(body,.45+.55*v),1,!rear)
   const arch=(x,y,a=.05)=>y+a*(x/w)**4
   function band(k,x0,x1,y0,y1,h,c,t,d=.012,bow=0,key=0,slant=0,h1=h){
     const pt=(u,v)=>{
       const x=mix(x0,x1,u)-slant*v
       return face(x*k,arch(x,mix(y0,y1,u)-v*mix(h,h1,u),bow),d)
     }
     patch(low?6:19,low?2:h>.13?7:3,pt,c,t,sign*k>0,key,(u,v)=>key==='mesh'?[u*abs(x1-x0)*17,v*h*19]:[u,v])
     return pt
   }
   const lamp=(k,x1,x2,y1,y2,h,d=.047,c=red,bow=.022)=>band(k,x1,x2,y1,y2,h,c,7,d,bow)
   const trace=(k,x0,y0,x1,y1,r,c,t=-1,d=.052)=>bead(u=>face(k*mix(x0,x1,u),mix(y0,y1,u),d),r,c,t,low?4:9,5)
   function trim(pt,r=.009,c=0x494951){
     if(low)return
     for(let i of [0,1]){
       bead(u=>pt(u,i),r,c,5,12,4)
       bead(v=>pt(i,v),r,c,5,4,4)
     }
   }
   // Continuous front air dam, winglets and undertray.
   patch(low?18:42,5,(u,v)=>{
     const x=mix(-w,w,u)
     return face(x,bottom+.042+.043*(x/w)**4-.069*v,.013+.078*sin(v*PI))
   },carbon,5,sign>0)
   for(let k of [-1,1]){
     if(!rear){
       // Projector housings wrap up onto the hood of the two exotics.
       const y=beltY-.066
       if(exotic){
         const light=(u,v,dy=.011)=>top(k*(.528+.337*u+.133*v-.077*u*v),-2.183+.105*u+(.276+.16*u)*v,dy)
         patch(low?7:16,8,light,black,5,k>0)
         if(!low){
           trim(light,.007,0x393c48)
           for(let j of [0,1]){
             let p=light(.28+j*.334,.58,.018)
             oval(p.x,p.y,p.z,.051,.019,.069,silver,3)
             oval(p.x,p.y+.009,p.z,.039,.018,.054,0xd2f6ff,-8)
           }
         }
         for(let [x1,f1,x2,f2] of wedge?[[.035,.08,.911,.112],[.92,.114,.84,.917],[.527,.11,.267,.411]]:[[.09,.055,.951,.121],[.855,.117,.752,.897],[.591,.131,.539,.79]]){
           bead(u=>light(mix(x1,x2,u),mix(f1,f2,u),.043),.012,ivory,-8,11)
         }
         const sideVent=band(k,.466,.878,y,y+.018,y-.187,0xbec1cd,-1,.016,.005,'mesh',.063)
         trim(sideVent,.014)
         trace(k,.452,y-.018,.628,.18,.019,body,1)
         band(k,.0,.353,.313,.34,.139,0xa6aab8,-1,.012,0,'mesh',-.041)
         trace(k,.031,.172,.356,.186,.011,metal,3)
       }else{
         const w0=muscle?.383:suv?.551:.429
         const lampY=y+.022,ht=muscle?.143:.126
         const surround=band(k,w0,w*.966,lampY-.028,lampY,ht,black,5,.014,0,0,.023)
         trim(surround)
         const x1=w0+.079
         if(muscle){
           for(let n of [0,1]){
             const x=x1+.151*n,h=lampY-.085,m=face(x*k,h,.044)
             if(!low){
               oval(m.x,m.y,m.z,.072,.066,.023,metal,3)
               oval(m.x,m.y,m.z-.018,.051,.046,.024,glass,2)
             }
             bead(u=>face(k*(x+.054*cos(2*PI*u)),h+.051*sin(2*PI*u),.081),.009,ivory,-8,22)
           }
           for(let i=0;i<3;i++)trace(k,.723+.041*i,lampY-.046,.743+.041*i,lampY-.118,.011,i===2?amber:ivory,-8)
         }else{
           if(!low)for(let n of [0,1]){
             const x=x1+.143*n,h=lampY-.074,m=face(x*k,h,.048)
             oval(m.x,m.y,m.z,.062,.045,.022,metal,3)
             oval(m.x,m.y,m.z-.015,.042,.032,.024,0xd0f1ff,-8)
           }
           if(rally){
             trace(k,w0+.021,lampY-.048,w0+.104,lampY-.135,.012,ivory,-8)
             trace(k,w0+.104,lampY-.135,w*.911,lampY-.098,.012,ivory,-8)
             trace(k,w*.909,lampY-.101,w*.956,lampY-.009,.012,ivory,-8)
           }else{
             trace(k,w0+.023,lampY-.035,w*.945,lampY-.011,.012,ivory,-8)
             trace(k,w*.943,lampY-.008,w*.91,lampY-.105,.011,ivory,-8)
             if(!low&&tuner)for(let n=0;n<3;n++)trace(k,.733+.027*n,lampY-.062,.745+.027*n,lampY-.108,.005,ivory,-8)
           }
         }
         const gap=suv?.35:tuner?.159:.19
         let grille=band(k,0,w0-.017,y-.014,y-.025,gap,0xababbd,-1,.015,.001,'mesh',.029)
         trim(grille,.009,suv?metal:0x3c3f4a)
         if(!low)for(let i=0;i<(suv?5:2);i++){
           const h=y-.066-.052*i
           trace(k,0,h,w0-.054,h-.011,.006,suv?silver:metal,3,.032)
         }
         const topY=y-gap-.07
         trim(band(k,0,.491,topY,topY+.013,topY-bottom-.072,0xc8c8d6,-1,.016,0,'mesh',-.047))
         trim(band(k,.59,w*.91,topY+.031,topY+.083,topY-bottom-.058,0x858695,-1,.019,.01,'mesh',.022))
         if(rally){
           const p=face(k*.691,.323,.055)
           oval(p.x,p.y,p.z,.109,.094,.048,black,5)
           oval(p.x,p.y,p.z-.032,.086,.081,.034,metal,3)
           oval(p.x,p.y,p.z-.051,.068,.062,.029,0xffcc60,-8)
         }else trace(k,.644,topY-.027,.806,topY+.006,.009,ivory,-8)
       }
       continue
     }
     // Rear diffusers, bumper shoulders and lamps are model-specific.
     const dy=bottom+(suv?.239:exotic?.235:.207)
     band(k,0,w*.958,dy,dy+.054,dy-bottom-.01,0x15161f,5,.021,.0,0,.023)
     if(!low){
       trace(k,0,dy,.864,dy+.054,.008,suv?metal:0x48495a,3,.036)
       const reflect=suv?.483:rally?.412:.379
       lamp(k,.716,.866,reflect,reflect+.007,.018,.041,0xd51822)
       bead(u=>face(k*mix(.34,.92,u),mix(cy+.111,cy+.099,u),.014),.0043,0x251e27,-1,16)
     }
     if(wedge){
       const panel=band(k,0,.961,cy+.064,cy+.104,.184,black,5,.015,.002,0,.046)
       trim(panel,.008,0x363741)
       band(k,.313,.914,cy+.044,cy+.081,.119,0x6e0814,5,.026,.005,0,.058)
       lamp(k,.287,.923,cy+.052,cy+.071,.019,.046)
       lamp(k,.312,.904,cy+.05,cy+.07,.005,.051,rose)
       for(let j=0;j<3;j++){
         let x=.355+j*.177,h=cy+.022*j*.4
         trace(k,x,h+.021,x+.063,h-.041,.011,red,7)
         trace(k,x+.063,h-.041,x+.139,h+.023,.011,red,7)
         trace(k,x+.063,h-.041,x+.159,h-.042,.009,red,7)
       }
       const intake=band(k,.361,.905,.582,.613,.163,0xe1e3e6,-1,.021,0,'mesh',.058)
       trim(intake,.011)
       if(!low)for(let i=0;i<3;i++)trace(k,.45+i*.097,.429,.489+i*.097,.568,.008,black,5)
     }else if(tuner){
       band(k,.341,.895,cy+.103,cy+.102,.209,0x261821,5,.012,.0,0,.027)
       for(let [x,r] of [[.492,.103],[.759,.091]]){
         const p=face(k*x,cy,.041)
         const ring=(R,radius,col,t,z)=>b.use().geometry(new TorusGeometry(R,radius,low?4:7,low?12:28),mat(p.x,p.y,p.z+z,0,k*.147),col,t)
         oval(p.x,p.y,p.z,r*1.12,r*1.12,.032,0x650914,5,k*.147)
         ring(r,.014,rubber,5,0)
         ring(r*.805,.015,red,7,.022)
         if(!low){
           ring(r*.912,.004,rose,7,.026)
           ring(r*.568,.006,0xf71529,7,.028)
           oval(p.x,p.y,p.z+.033,r*.36,r*.36,.009,0xa41011,7)
         }
       }
       trace(k,.52,.609,.803,.621,.017,silver,3)
       band(k,.357,.587,.284,.294,.093,silver,-1,.043,0,'mesh')
     }else if(muscle){
       trim(band(k,0,.948,cy+.113,cy+.126,.238,black,5,.016,.012,0,.027))
       for(let x of [.424,.602,.78]){
         trace(k,x,cy-.083,x+.058,cy+.081,.045,0x6b1320,5,.037)
         trace(k,x,cy-.083,x+.058,cy+.081,.031,red,7,.056)
         if(!low)trace(k,x-.009,cy-.069,x+.042,cy+.07,.006,rose,7,.085)
       }
       if(!low)band(k,.343,.92,.639,.669,.017,0x363039,5,.007)
     }else if(leman){
       const panel=band(k,0,.887,cy+.072,cy+.085,.263,black,5,.02,.023,0,.068,.228)
       trim(panel)
       band(k,.281,.829,cy-.026,cy+.004,.148,0xb7b8c3,-1,.036,.0,'mesh',.043)
       bead(u=>face(k*.872*u,cy-.026+.095*u**3,.062),.019,red,7,23)
       if(!low)bead(u=>face(k*.866*u,cy-.019+.095*u**3,.08),.005,rose,7,23)
       trace(k,.872,cy+.065,.682,cy-.076,.013,red,7,.058)
       if(!low)for(let j=0;j<5;j++)trace(k,.352+.089*j,.437,.401+.089*j,.591,.008,carbon,5,.047)
     }else if(rally){
       trim(band(k,.392,.875,cy+.064,cy+.097,.174,0x280d19,5,.02,0,0,.04))
       lamp(k,.416,.856,cy+.039,cy+.062,.031)
       lamp(k,.501,.825,cy-.024,cy+.004,.019)
       trace(k,.85,cy+.051,.815,cy-.071,.016,red,7)
       if(!low)for(let i=0;i<9;i++)trace(k,.51+i*.036,cy-.059,.504+i*.036,cy-.079,.004,silver,3)
       band(k,.542,.826,.365,.397,.103,0xbec1cd,-1,.031,0,'mesh')
     }else{
       trim(band(k,0,.952,cy+.085,cy+.106,.211,black,5,.021,0,0,.018))
       lamp(k,0,.921,cy+.052,cy+.059,.021)
       lamp(k,.415,.886,cy-.044,cy-.003,.024,.052)
       trace(k,.9,cy+.074,.811,cy-.037,.012,red,7,.059)
       if(!low)for(let i=0;i<11;i++){
         let x=.461+.031*i
         trace(k,x,cy+.015,x+.023,cy-.028+.0028*i,.006,red,7,.053)
       }
       band(k,.42,.924,.479,.51,.135,0xb3b4bf,-1,.021,0,'mesh',.048)
     }
     if(exotic||muscle||suv)for(let x of leman?[.303,.461,.614]:[.118,.309,.457]){
       part(x*k,bottom+.036,2.152,.024,.169,.348,carbon,5,.16)
     }
     for(let [x,y,zp,r] of tailpipes[id]){
       const ring=(r0,r1,len,z,c,t)=>b.use().geometry(new CylinderGeometry(r0,r1,len,low?9:24),mat(k*x,y,z,PI/2),c,t)
       ring(r*1.14,r*1.23,.184,zp-.065,metal,3)
       ring(r*.95,r*.95,.016,zp+.028,black,-1)
       if(!low){
         ring(r*.783,r*.78,.008,zp+.034,0x040407,-1)
         b.use().geometry(new TorusGeometry(r*1.027,.007,7,28),mat(x*k,y,zp+.029),silver,3)
       }
     }
   }
   if(rear){
     const py=leman?.302:tall?.624:muscle?.532:.502
     const pz=leman?2.286:2.301
     part(0,py,pz-.043,.604,.186,.077,rubber,5)
     b.use('plate'+id).quad(V(-.263,py+.066,pz),V(.263,py+.066,pz),V(.263,py-.066,pz),V(-.263,py-.066,pz))
     if(!low)for(let k of [-1,1]){
       oval(.23*k,py+.051,pz+.003,.0049,.005,.003,metal,3)
       part(.151*k,py+.089,pz-.004,.081,.008,.019,ivory,-8)
     }
     if(!leman){
       const h=tuner?.711:cy-.013
       b.use('brand').quad(V(-.163,h+.022,2.31),V(.163,h+.022,2.31),V(.163,h-.022,2.31),V(-.163,h-.022,2.31))
     }
     if(tall||tuner||rally){
       const z=back+.116
       bead(u=>roofPt(.296*(2*u-1),z,.022),.012,red,7,15)
     }
   }else if(!low){
     const badge=face(0,beltY-.089,.053)
     oval(0,badge.y,badge.z,.064,.038,.011,metal,3)
     oval(0,badge.y,badge.z-.008,.048,.029,.009,black,5)
     for(let k of [-1,1])join(V(k*.033,badge.y+.013,badge.z-.021),V(0,badge.y-.015,badge.z-.021),.004,silver,3)
   }
 }
 // A curved carbon aerofoil with an actual underside and end plates.
 const deck=belt(2.22),y0=tall?roof+.119:deck+(tuner?.379:wedge?.24:leman?.242:.164)
 const wz=tall?back+.287:leman?2.059:2.104,radius=tall?.832:leman?1.019:.984
 if(!tall)patch(32,5,(u,v)=>{
   const p=top((u*2-1)*.93,2.128+v*.122,.016+.031*v)
   p.z+=.044*v
   return p
 },carbon,5,true)
 if(wing){
   for(let k of [-1,1]){
     const foot=tall?roofPt(k*.742,back-.011):top(k*.552,wz-.11)
     const edge=V(k*radius*.61,y0-.016,wz-.034)
     join(foot,edge,.027,carbon,5)
     join(foot.clone().add(V(0,0,.103)),edge.clone().add(V(0,0,.097)),.023,carbon,5)
     if(!low){
       join(foot.clone().add(V(.027*k,0,.038)),edge.clone().add(V(.027*k,0,.052)),.006,metal,3)
       for(let z of [-.116,.104])oval(k*(radius+.013),y0+.011,wz+z-.062,.005,.009,.009,metal,3)
     }
     part(k*radius,y0+.021,wz-.064,.024,tall?.088:.132,.311,tuner||rally?body:carbon,tuner||rally?1:5,-.097)
     part(k*radius,y0+(tall?.064:.089),wz-.067,.028,.009,.302,body,1,-.097)
   }
   const foil=(u,v,dy=0)=>{
     const q=2*u-1
     return V(q*radius,y0+.043*v+.021*q*q+.012*sin(v*PI)+dy,wz+(v-.5)*(tall?.366:.277)-.075*q**2)
   }
   patch(low?14:36,5,foil,tuner||rally?body:0xe0e2ef,tuner||rally?1:-1,true,tuner||rally?0:'weave',(u,v)=>[3*u,v])
   patch(18,3,(u,v)=>foil(u,v,-.024),carbon,5)
   for(let v of [0,1])patch(24,2,(u,t)=>foil(u,v,-.024*t),v?body:carbon,v?1:5,v===1)
 }else if(tall){
   patch(28,4,(u,v)=>roofPt((2*u-1)*.964,back-.074,.016+.037*v).add(V(0,0,v*.228)),body,1,true)
 }
 const model=E.upload(b,false,true)
 if(!low)model.rearGlass=(q,z)=>roofPt(q,mix(back,end,.49+(z-1.27)*.978),.017).add(V(0,0,.01))
 return model
}
