import {Batch,mat,V,tint,rng,clamp,mix} from './engine.js'
import {at,altitude,half,fade} from './route.js'
import {IcosahedronGeometry} from './three.js'
const {abs,min,max,cos,sin,PI,sqrt}=Math
const rock=new IcosahedronGeometry(1,0),up=V(0,1,0)
export const falls=[
 // station, branch, side, height, stream offsets and widths
 [1184,1,1,32,[[-10,3],[-4,6],[5,8.7]]],
 [8068,0,-1,37,[[-10,4],[-2,6],[8,4.3]]],
 [6336,0,1,25,[[-8,4],[-3,2.7],[4,8]]],
 [6778,1,1,21,[[-12,1.8],[-8,4.2],[.8,11],[8.9,3.1]]],
 [7152,1,1,39,[[-11,2.5],[-4,7.8],[3,3.5],[7,2.3]]],
 [7630,1,1,24,[[-7,5],[-2,3.6],[5,5.3]]],
 [6972,-1,-1,29,[[-10,3],[-4,4.8],[4,9.3]]],
 [7364,-1,-1,16,[[-8,6.5],[1.8,9.7],[10,2.2]]]
]
export const nearFall=(s,path,k)=>falls.find(([q,p,side])=>s>=q-88&&s<q+46&&p===path&&side===k)
export function fallsVolume(s,path){
 let value=0
 for(const [q,p] of falls)if(p===path)value=max(value,1/(1+((q-s)*.037)**2))
 return value
}
function wall(f,s){
 const x=s-f[0]
 return 16-clamp(.6*x,-19,9)+.67*sin(s*.35)+.48*cos(s*.59)
}
// Behind each curtain, pull the roadside rock out and down to form a plunge pool.
export function ravine(ctx,f,s,e,tree,grove){
 const {B,wide,pt}=ctx,[q,p,k,H]=f
 function profile(a,j){
   const t=fade(a,q-88,q+46,23),delta=altitude(q,p)-altitude(a,p)
   const d=wall(f,a),w=wide(a),h=H+delta
   const wave=1.8*sin(a*.42+.3*j)+.86*cos(a*1.18+j)+1.35*sin(a*.699+.2*j)
   let x=[.26,2.42,max(2.74,d-5.1),d-.33+wave*.49,d+1.6+wave*.7,d+1.7+wave*.56,d+2.2,d+9.6,d+22][j]
   let y=[-.24,-.93+delta,-.85+delta,.62+delta+wave*.6,h*.36+wave,h*.75+.87*wave,h-.21+.44*sin(a*.48),h+.19+wave*.15,h+5+wave][j]
   return pt(a,k*(w+mix(.34+j*2.45,x,t)),mix(j*.92-1,y,t))
 }
 for(let j=0;j<8;j++){
   let a=profile(s,j),b=profile(e,j),c=profile(e,j+1),d=profile(s,j+1)
   const shade=tint(0x948d80,.79+.21*sin(s*.42+j*.34)+.096*cos(s*2.5))
   let col=j===1?0x549a9b:j>5?0x989f75:shade
   if(s===q-88||e===q+46){
     const A=s===q-88?a:b,D=s===q-88?d:c,offset=V(0,-68,0)
     B.use('rock').quad(A,D,D.clone().add(offset),A.clone().add(offset),0x887e68)
   }
   B.use(j===1?'water':j>5?'field':'rock').quad(a,b,c,d,col,-1,[s/9,j*.63,e/9,(j+1)*.63],j===1?0x90b9b3:col)
 }
 if(p===1&&q===1184){
   // Ground the elevated waterfall all the way into the lake when seen from below.
   const foot=(a,j)=>{const v=profile(a,j);return V(v.x,-7,v.z)}
   for(let j of [0,8]){
     const a=profile(s,j),b=profile(e,j)
     B.use('rock').quad(a,b,foot(e,j),foot(s,j),0x7c7666,-1,[s/10,0,e/10,5],0x393c3f)
   }
 }
 if(s%8===0){
   let pos=profile(s,7)
   grove(s,k*(wide(s)+wall(f,s)+8),pos.y-altitude(s,p)-5.8,18+sin(s)*4)
 }
 if(s%10===0&&abs(s-q)>28)tree(s,k*(wide(s)+.93),6+3*sin(s),2)
 const rand=rng(8093+s)
 if(abs(s-q)>30)return
 for(let j=0;j<6;j++){
   const u=s+rand()*2,t=rand(),a=wall(f,u)
   let pos=pt(u,k*(wide(u)+(j===0?1.72+rand()*2:j===1?a-4.5+rand()*1.5:a+rand()*.98)),
    altitude(q,p)-altitude(u,p)+(j<2?-.73:t*H-.88))
   let z=1.22+rand()*2.8,b=j===0?.65:j===1?.92:1.4
   B.use('rock').geometry(rock,mat(pos.x,pos.y,pos.z,.05+rand()*.41,rand()*.6,-.23+rand()*.49),
    tint(j===0?0xa69582:0x786f60,.75+rand()*.55),0,[b,z,z*1.23])
 }
}
function curtain(E,f){
 const [q,p,k,H,streams]=f,mesh=new Batch().use('falls'),random=rng(q)
 function trace(a,down,layer,edge){
   let u=a+edge*down*down*.59+.127*cos(down*15+a*3.2)+.085*sin(34*down+a)
   let base=altitude(q,p)-altitude(u,p)
   let y=H*(1-down)+base+cos(a*.49)*.45-.58*down
   let hop=sqrt(down+.007)
   let x=wall(f,u)+.66-4.8*hop-layer*.87-.27*cos(a*2)
   return at(u,k*(half(u,p)+x),y,p)
 }
 // Falling water accelerates. Map distance down the face to time of flight.
 for(let [off,width] of streams){
   for(let j=0;j<5;j++){
     let span=j?width*(.1+.39*random()):width
     let center=q+off+(j?(random()-.5)*width*1.11:0)
     let columns=j?4:12
     let phase=random()*7,shade=j?.77+random()*.32:.80
     for(let u=0;u<=columns;u++)for(let y=0;y<=18;y++){
       let edge=2*u/columns-1,a=center+span*.5*edge,t=y/18
       let point=trace(a,t*t,j*.25,edge)
       let col=tint(j?0xe2f8ff:0xc4e6ec,shade*(.73+.31*t+.09*cos(a*3.1)+.13*cos(5*edge)))
       let n=mesh.p(point,up,[u/columns,phase+t*(2.3+.024*H)+.036*cos(a*.54)],col,j%2===0?-6:-7)
       if(u&&y)mesh.tri(n,n-1,n-20,n,n-20,n-19)
     }
   }
 }
 const mist=[]
 for(let [off,w] of streams)for(let j=0;j<14;j++){
    const a=q+off+w*(random()-.5)
    let loc=trace(a,1,random()*1.65,0)
    loc.y=altitude(q,p)+.19
    mist.push({loc,phase:random()*2*PI,scale:1.03+2.67*random(),speed:1.12+random()*1.6})
 }
 return {q,p,k,model:E.upload(mesh),mist}
}
export function cascades(E){
 const models=falls.map(f=>curtain(E,f))
 let cloud=new Batch().use('plume')
 cloud.quad(V(-1,1,0),V(1,1,0),V(1,-1,0),V(-1,-1,0),0xf1faff,-8)
 const splash=E.upload(cloud)
 return (s,path,eye,time,mirror)=>{
   for(let {q,p,k,model,mist} of models){
     if(q<s-40||q>s+270||p*path===-1&&abs(q-s)>115)continue
     E.draw(model)
     if(mirror||abs(q-s)>165)continue
     for(let {loc,phase,scale,speed} of mist){
       let t=phase+time*speed
       let v=mat(loc.x-k*(.51+.93*cos(t)),loc.y+.37*scale+.8*sin(t),loc.z+.82*sin(t),
        0,Math.atan2(eye.x-loc.x,eye.z-loc.z),.19*sin(t))
       E.draw(splash,v.scale(V(scale*1.75,scale*(1+.24*cos(t)),1)))
     }
   }
 }
}
