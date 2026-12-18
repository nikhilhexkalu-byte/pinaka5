import {V,mat,Batch,tint,mix,clamp,rng} from './engine.js'
import {at,half,heading,harbor,bayEnd,sector,tunnel,railStops,trainX} from './route.js'
import {bayMaterials} from './bay-materials.js'
import {beam} from './highway.js'
import {BoxGeometry} from './three.js'
const {PI,sin,cos,min,max,abs,floor}=Math
const box=new BoxGeometry(),up=V(0,1,0),line=2*PI
const cyan=0x78f7ff,gold=0xffab50,ice=0xd7faff,red=0xff3140,steel=0x586078
const windows=['glass','office','hotel']
const turn=s=>-heading(s)+.32
const put=(b,m,x,y,z,w,h,d,c,finish=-8,angle=0)=>b.use().geometry(box,m.clone().multiply(mat(x,y,z,0,angle)),c,finish,[w,h,d])
function glimmer(B,loc,w,h,col,streak=false){
 const p=(x,y)=>V(loc.x+x,loc.y+y,loc.z)
 B.use(streak?'spark':'bloom').quad(p(-w,h),p(w,h),p(w,-h),p(-w,-h),col,-8)
}
// Each facade is placed on its own volume, including rear and side elevations.
function tower(B,m,w,d,h,seed,near=false){
 const r=rng(seed),levels=h>85?2+floor(r()*2):1,key=windows[abs(seed)%3]
 const trim=[0xff9850,0x68deff,0xf9d8b4,0x9697fc][abs(seed)%4]
 let y=0
 for(let j=0;j<levels;j++){
   let ledge=j===levels-1?h:y+(h-y)*(.47+r()*.31)
   const sides=seed%9===2?12:4,point=(i,Y,scale=1)=>{
     let u=PI*(2*i+1)/sides,f=sides===4?.70710678:1
     return V(scale*.5*w*cos(u)/f,Y,scale*.5*d*sin(u)/f).applyMatrix4(m)
   }
   for(let i=0;i<sides;i++){
     let p=point(i,y),a=point(i,ledge),b=point(i+1,ledge),q=point(i+1,y)
     const col=tint(i%2?0xb3d1ff:0xfff1e8,.69+.38*r())
     const u=r(),v=r()
     B.use(key).quad(a,b,q,p,col,-5,[u,v,u+a.distanceTo(b)/53,v+(ledge-y)/105],tint(col,.78))
     if(near||h>85){
       B.use().quad(point(i,ledge+.04,1.012),point(i+1,ledge+.04,1.012),point(i+1,ledge-.42,1.012),point(i,ledge-.42,1.012),trim,-5)
       if(sides===4&&seed%3!==1)beam(B,a,p,near?.168:.32,i%2?trim:0x475779,-5)
     }
   }
   put(B,m,0,ledge+.11,0,w*.86,.48,d*.86,0x212739,-5)
   y=ledge;w*=.72+r()*.18;d*=.82
 }
 if(h>71){
   const a=5+seed%21
   put(B,m,0,h+a/2,0,.59,a,.59,0x272942,-5)
   put(B,m,0,h+a,0,.69,.58,.69,red,-5)
   put(B,m,0,h+1.3,0,w*.53,2.74,d*.45,0x152039,-5)
 }
}
function horizon(E){
 const B=new Batch().use('dusk')
 const p=(a,k)=>V(11000*sin(a),11000*k,-11000*cos(a))
 for(let j=0;j<=112;j++){
   const a=(j/112-.5)*line
   for(let i=0;i<=6;i++){
     let y=[3.6,1.12,.62,.32,.114,0,-1][i]
     let n=B.p(p(a,y),up,[j/112,[.001,.01,.087,.32,.509,.63,.98][i]],0xffffff,-3)
     if(i&&j)B.tri(n,n-1,n-8,n,n-8,n-7)
   }
 }
 const a=-.063,h=.182,moon=new Batch().use('corona'),k=.255
 function pt(x,y){return V(9070*(sin(a)+x*cos(a)),9070*(h+y),-9070*(cos(a)-x*sin(a)))}
 moon.quad(pt(-k,k),pt(k,k),pt(k,-k),pt(-k,-k),0xffffff,-3)
 const sea=new Batch().use('channel')
 for(let x=-2100;x<2100;x+=210)for(let z=-300;z<=4200;z+=120){
   sea.quad(V(x,0,-harbor-z),V(x+210,0,-harbor-z),V(x+210,0,-harbor-z-120),V(x,0,-harbor-z-120),0xf2dbe5,-5,[x/66,z/54,(x+210)/66,(z+120)/54])
 }
 return [E.upload(B),E.upload(moon),E.upload(sea)]
}
function blockOfCity(E,n){
 const r=rng(912+n*73),B=new Batch(),F=new Batch()
 for(let k of [-1,1])for(let layer=0;layer<3;layer++)for(let l=0;l<5;l++){
   let s=harbor+n*320+64*l+13*r()
   let x=k*(151+layer*136+r()*71)
   if(s<harbor+370&&s>harbor-110&&k>0)x+=86
   let y=(.47+r()**2)*(112+layer*43)
   if(k<0&&s>harbor+330&&s<harbor+1650&&abs(x/(s-harbor)+.11)<.116)y=min(y,(s-harbor)*.086)
   const m=mat(x,-.35,-s,0,(r()-.5)*.77)
   tower(B,m,26+r()*27,27+r()*23,y,1569+n*311+l*13+layer*8+k)
   if(!layer){
     put(B,m,0,1,0,84,2.7,91,0x11182f,-5)
     put(B,m,-k*38,3,0,.7,.46,79,0xffcc87,-5)
     for(let j=0;j<8;j++){
       let w=1+r()*3,z=-s+j*7-23,u=x-42*k,v=u-k*(44+r()*62)
       F.use('glint').quad(V(u,.1,z-w),V(u,.1,z+w),V(v,.1,z+w*1.8),V(v,.1,z-w*1.8),tint([cyan,gold,ice,0xff7454][j%4],.75),-5)
     }
   }
 }
 return [E.upload(B),E.upload(F)]
}
function wheel(E){
 const B=new Batch(),halo=new Batch()
 const point=(a,z,r=42)=>V(r*cos(a),r*sin(a),z)
 for(let i=0;i<64;i++){
   let a=line*i/64,b=line*(i+1)/64
   const t=(i%16)<8?0xff773a:0xffb354
   for(let [z,r,c,size] of [[0,42,0x393442,.94],[1,41.5,t,.53],[1.5,39.9,0xffd397,.3],[1.25,37.6,0xff7f34,.25]]){
     beam(B,point(a,z,r),point(b,z,r),size,c,-8)
   }
   if(i%2===0){
     beam(B,point(a,1,40),point(a+.15,2,4),.24,tint(t,.77),-8)
     beam(B,point(a,0,40),point(a-.22,1,4),.24,0x835c68,-8)
     const p=point(a,1.1,42)
     B.use().geometry(box,mat(p.x,p.y,p.z),0xffdca4,-8,[2.28,1.41,2.49])
     glimmer(halo,point(a,3,42),6.6,6.6,0xff7136)
   }
 }
 for(let j=0;j<16;j++)beam(B,point(line*j/16,1,4),point(line*(j+1)/16,1,4),.99,gold,-8)
 let base=new Batch()
 for(let k of [-1,1])beam(base,V(0,0,0),V(k*18,-52,-4),1.87,0x724c46,0)
 return [E.upload(B),E.upload(halo),E.upload(base)]
}
function express(E){
 let B=new Batch(),m=mat()
 for(let i=0;i<5;i++){
   let x=-i*19
   put(B,m,x,0,0,18.82,2.88,3.24,0xb7c8d3)
   put(B,m,x,1.48,0,18.4,.19,3.02,0x373e56)
   put(B,m,x,-1.61,0,17,.43,2.7,0x25293b)
   for(let k of [-1,1]){
     put(B,m,x,.12,k*1.63,18.73,1.07,.05,0x222837)
     put(B,m,x,-.71,k*1.64,18.7,.16,.09,cyan)
     for(let j=0;j<11;j++)put(B,m,x+1.58*(j-5),.14,k*1.669,1.24,.67,.042,j%3?0xffdf9b:0xeff3cf)
   }
 }
 return E.upload(B)
}
export function bayWorld(E){
 bayMaterials(E)
 const [sky,sun,sea]=horizon(E),[disc,flares,stand]=wheel(E),train=express(E),districts=new Map()
 return (s,eye,time,mirror,orbit)=>{
   const n=floor((s-harbor)/320),m=mat(eye.x,eye.y,eye.z)
   let lo=n-(orbit?4:1),hi=n+(mirror?2:4)
   for(let j=lo;j<=hi;j++){
     if(!districts.has(j))districts.set(j,blockOfCity(E,j))
     E.draw(districts.get(j)[0])
   }
   if(!mirror)E.draw(sea)
   for(let d of [202,1810,3040])if(abs(harbor+d-s)<720){
     let base=mat(d===1810?-136:148,48,-harbor-d,0,d===1810?.42:-.42)
     E.draw(stand,base)
     let t=base.clone().multiply(mat(0,0,0,0,0,.061*time))
     E.draw(disc,t);if(!mirror)E.draw(flares,t)
   }
   for(let d of railStops)if(abs(harbor+d-s)<215){
     const q=harbor+d,mid=at(q,0,12.75)
     const rail=mat(mid.x,mid.y,mid.z,0,turn(q))
     E.draw(train,rail.multiply(mat(trainX(time,d),0,0)))
   }
   E.draw(sky,m);E.draw(sun,m)
   if(!mirror)for(let j=lo;j<=min(n+2,hi);j++)E.draw(districts.get(j)[1])
 }
}
function halo(ctx,s,scale){
 const {B,S,pt}=ctx
 let r=half(s)+4.08
 const ring=(u,i)=>pt(s+sin(u)*6.5,(r+i)*cos(u),.26+(r*scale+i)*sin(u))
 for(let j=0;j<40;j++){
   let a=j*PI/40,b=(j+1)*PI/40
   beam(B,ring(a,.77),ring(b,.77),1.24,0x7c8494,0)
   beam(B,ring(a,0),ring(b,0),.35,0xc5e5ed,-8)
   beam(B,ring(a,1.54),ring(b,1.54),.21,0xffab4f,-8)
   if(j%2===0){
     const q=ring(a,0);q.z+=.32
     glimmer(S,q,1.9,1.9,0x9ceeff)
   }
 }
 for(let k of [-1,1]){
   ctx.block(s,k*(r+.7),-13,2.9,26,4.2,0x525869)
   for(let i=0;i<8;i++){
     let angle=.13+.126*i
     let u=k===-1?PI-angle:angle
     beam(B,ring(u,.75),pt(s-8-4*i,k*(half(s-8-4*i)+.27),.8),.081,0xadbdce,-8)
     beam(B,ring(u,.75),pt(s+16+4*i,k*(half(s+16+4*i)+.27),.8),.073,0x78919d,-8)
   }
 }
}
export function bayRoad(ctx){
 const {B,base,last,pt,block}=ctx
 for(let d of [77,178,279,2560,2665,2770,2875]){
   let s=harbor+d;if(s>=base&&s<last)halo(ctx,s,d>2000?1.46:1.28)
 }
 for(let d of railStops){
   let s=harbor+d;if(s<base||s>=last)continue
   let c=pt(s,0,10.42),m=mat(c.x,c.y,c.z,0,turn(s))
   put(B,m,0,0,0,330,1.37,6.52,0x585969,0)
   for(let k of [-1,1]){
     put(B,m,0,.59,k*3.24,330,.24,.19,ice)
     put(B,m,0,-.48,k*3.21,330,.11,.15,gold)
     for(let j=0;j<5;j++)put(B,m,k*(20+31*j),-19,0,2.67,37,5.67,0x434553)
   }
 }
}
export function baySide(ctx,s,e,k){
 const {B,S,wide,pt,block}=ctx,w=wide(s),v=wide(e),q=s-harbor
 const urban=(q>=558&&q<956)||(q>=1320&&q<2148)||(q>2348&&q<2510)
 for(let [offset,y,h,col] of [[.25,-1.08,1.9,0x202334],[.19,.29,.05,0x545561],[.18,.78,.09,0xb2b7c3],[.22,.83,.15,0x4a5066],[.29,1.24,.066,0x858590]]){
   let x=k*(w+offset),u=k*(v+offset)
   B.use().quad(pt(s,x,y+h),pt(e,u,y+h),pt(e,u,y),pt(s,x,y),col,-8)
 }
 const color=k<0?gold:cyan
 if(s%4===0)block(s,k*(w+.29),1.09,.087,.39,.081,0x686c7b,-8)
 if(s%6===0){
   let x=k*(w+.17),u=k*(v+.17)
   B.use().quad(pt(s,x,.61),pt(e,u,.61),pt(e,u,.7),pt(s,x,.7),color,-8)
   block(s,x,.645,.095,.16,.25,color,-8)
   glimmer(S,pt(s-.09,x,.65),1.01,.85,color)
 }
 if(s%24===0){
   let x=k*(w+.49),u=x-k*2.38
   block(s,x,4.27,.14,8.5,.15,0x343646,-8)
   beam(B,pt(s,x,8.49),pt(s,u,9.14),.14,0x46536e,-8)
   block(s,u,9.01,1.41,.19,.55,0x343646,-8)
   block(s,u,8.9,1.26,.095,.47,k<0?0xffefc7:ice,-8)
   glimmer(S,pt(s-.345,u,8.88),4.78,4.78,k<0?0xffbd6b:0xa7dcff)
   glimmer(S,pt(s-.38,u,8.88),3.85,.247,k<0?0xffd38d:ice,true)
   for(let i=0;i<8;i++){
     let z=s-18+2*i,l=k*(wide(z)-1.69)
     S.use('glint').quad(pt(z,l-1.05,.03),pt(z,l+1.05,.03),pt(z+2,l+1.12,.03),pt(z+2,l-1.12,.03),tint(color,.89),-8,[0,i/8,1,(i+1)/8])
   }
 }
 if(!urban){
   if(s%32===0)block(s,k*(w-1),-13,1.62,24,3.17,0x363849)
   return
 }
 B.use('vault').quad(pt(s,k*w,-.1),pt(e,k*v,-.1),pt(e,k*(v+67),-.1),pt(s,k*(w+67),-.1),0x525a77,-1,[s/6,0,e/6,9])
 if(s%32===0){
   let seed=(q+800)*3+19*k,origin=pt(s,k*(w+19.5),-.81)
   tower(B,mat(origin.x,origin.y,origin.z,0,-heading(s)),18.5,23,35+seed%78,seed,true)
   if(seed%3){
     let a=k*(w+5.6),u=k*(w+9.3),x=pt(s,a,3.2),y=pt(s+8,u,3.2)
     B.use('district'+(floor(q/32)+(k>0?0:2))%4).quad(x.clone().add(V(0,5.3,0)),y.clone().add(V(0,5.3,0)),y,x,0xfffffe,-8)
     block(s,a,1.64,.24,3.32,.28,0x474659)
   }
 }
}
