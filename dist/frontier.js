import {Batch,mat,V,tint,rng,clamp,sheet} from './engine.js'
import {canyon,ice,at,heading,regionStart,mesa,polar} from './route.js'
import {beam} from './highway.js'
import {BoxGeometry,CylinderGeometry,IcosahedronGeometry} from './three.js'
const {abs,sin,cos,PI,max,min,floor}=Math,T=2*PI
const unit=new BoxGeometry(),cyl=new CylinderGeometry(.74,1,1,9),rock=new IcosahedronGeometry(1,0),up=V(0,1,0)
export function forest(ctx,s,k,cold=false,ground=null){
 const {B,L,S,pt,wide,path}=ctx,r=rng(468137*s+k*6071+621)
 // Isolated trunks and branch fans stand at different depths beneath the upper crowns.
 for(let j=0;j<3;j++){
   if(j===1&&s%8!==0||j===2&&s%12!==0)continue
   const z=s+3*r(),d=[2.8,8,18][j]+r()*[2.9,7,11][j]
   const h=(13.8+12*r()+j*5)*(cold?1.1:1)
   const base=ground?ground(z,d):0
   if(!Number.isFinite(base))continue
   let a=pt(z,k*(wide(z)+d),base-1.6-j*1.8)
   let f=heading(z,path)+r()*.82, fir=cold||r()>.23, w=min(d+.33,h*(fir?.186:.245))
   let key=fir?'pine':'broad',u=fir?.363:r()<.5?.008:.504,v=fir?.998:u+.485
   let col=tint(cold?0xc4edff:r()>.6?0xcde990:0xf4e3bf,.75+.38*r())
   if(j===0){
     const base=mat(a.x,a.y+.19*h,a.z,0,f,r()*.061-.03)
     L.use().geometry(cyl,base,cold?0x425b6f:0x503521,0,[h*.014,h*.53,h*.014])
     for(let n=0;n<4;n++){
       let b=a.clone().add(V(0,h*(.2+.057*n),0)),angle=n*1.89+f
       let c=b.clone().add(V(cos(angle)*w*.54,h*.097,sin(angle)*w*.54))
       beam(L,b,c,h*.0058,cold?0x4d5565:0x453024)
     }
     if(k<0&&s%8===0){
       const a=wide(s)
       S.use('leafshade').quad(pt(s,-a,.034),pt(s,1.4,.034),pt(s+7,1.4,.034),pt(s+7,-a,.034),0xffffff)
     }
   }
   for(let n=0;n<(j===0?3:2);n++){
     let ang=f+n*PI/(j===0?3:2),dir=V(cos(ang)*w,0,sin(ang)*w)
     let b=a.clone().sub(dir),c=a.clone().add(dir),rise=V(.63*cos(z),h,.49*sin(s))
     B.use(key).quad(b.clone().add(rise),c.clone().add(rise),c,b,col,-1,[u,.003,v,.995],tint(col,.48))
   }
   if(j===0){
     const x=k*(wide(z)+1.9),w=2+r()*1.9
     L.use('shrub').quad(pt(z-w,x,2.2),pt(z+w,x,2.2),pt(z+w,x,-.2),pt(z-w,x,-.2),cold?0x90a7be:0xcede91,-1,[0,0,1,1],0x393f2a)
   }
 }
}
function dome(E,cold){
 const id=cold?'boreal':'amber',r=rng(72319)
 E.texture(id,sheet(2048,512,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    const stops=cold?['#020822','#07163b','#12365c','#415780','#9e9fd3','#31577a']:['#1e55a4','#6198d9','#f49360','#ffd38a','#ffaf6b','#d5725a']
    ;[0,.26,.48,.6,.68,1].forEach((v,i)=>grad.addColorStop(v,stops[i]))
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    if(cold){
      for(let n=0;n<3200;n++){
        c.fillStyle='rgba(215,250,255,'+r()*.94+')'
        let a=r()*r()*1.74+.38;c.fillRect(r()*w,r()*300,a,a)
      }
      c.globalCompositeOperation='lighter'
      for(let k=0;k<3;k++)for(let x=0;x<w;x++){
        const a=x/w*T,b=sin(a*6+k)+.37*sin(a*15+k*1.34)+.31*cos(27*a-k*.62)
        const y=138+54*k+39*b+24*cos(a*4+.8*k)+6*cos(79*a)
        const t=(.54+.34*sin(11*a+k)+.08*cos(x)+r()*.17)*(k===1?.7:1)
        let g=c.createLinearGradient(0,y-171+39*b,0,y+22)
        for(const [p,v] of [[0,0],[.4,.096],[.69,.43],[.866,.77],[.89,.6],[1,0]])g.addColorStop(p,'rgba('+(k===1?'107,66,244':'10,235,169')+','+(t*v)+')')
        c.fillStyle=g;c.fillRect(x,0,1,h)
      }
    }else for(let j=0;j<120;j++){
      let x=r()*w,y=95+r()*222
      for(let t=0;t<14;t++){
        c.fillStyle='rgba(255,230,202,'+r()*.132+')'
        c.beginPath();c.ellipse(x+7*t,y+6*sin(.3*t)+r()*4,9+r()*25,1+5*r(),-.033,0,T);c.fill()
      }
    }
    c.globalCompositeOperation='source-over'
    let x=cold?1085:1114,y=cold?210:249,size=cold?11:17
    c.translate(x,y);c.scale(1,1.72)
    let sun=c.createRadialGradient(0,0,0,0,0,112)
    sun.addColorStop(0,cold?'#e9fbff':'#fffbe2');sun.addColorStop(size/112,cold?'#c7efff':'#fffdd1')
    sun.addColorStop((size+1)/112,cold?'#8febff83':'#fff38de9');sun.addColorStop(1,cold?'#5fe1ff00':'#ffa02e00')
    c.fillStyle=sun;c.fillRect(-115,-115,230,230)
 }))
 let sky=new Batch().use(id)
 for(let j=0;j<=128;j++){
   let a=(j/128-.5)*T
   for(let i=0;i<5;i++){
     let n=sky.p(V(10200*sin(a),10200*[3.15,.79,.31,0,-.6][i],-10200*cos(a)),up,[j/128,[.001,.034,.365,.68,.98][i]],0xffffff,-3)
     if(i&&j)sky.tri(n,n-1,n-6,n,n-6,n-5)
   }
 }
 return E.upload(sky)
}
function butte(B,x,y,z,h,w,r,cold){
 const levels=cold?[[0,1.27],[.34,.84],[.81,.40],[.98,.14],[1,0]]:[[0,1.29],[.25,.95],[.29,.79],[.62,.71],[.65,.60],[.88,.56],[.93,.60],[1,.53],[1,0]]
 const ring=Array.from({length:12},()=>.91+.22*r()),rot=r()*PI,lean=.24*(r()-.5)*h
 function pt(i,j){
   let [v,u]=levels[j],a=i*T/12+rot,d=u*ring[i%12]*(1+.051*cos(7*a+j*.77))
   return V(x+w*cos(a)*d+v*lean,y+h*v*(1+.05*cos(4*a+j*.28)*u),z+w*sin(a)*d)
 }
 for(let j=1;j<levels.length;j++)for(let i=0;i<12;i++){
   let shade=.8+.30*cos(i*T/12+rot-.82)+r()*.135
   let col=cold?(j>=3?0xe2fbff:j===2?0x9bccfa:0x456498):[0,0xed793c,0xffad64,0xcf602b,0xff9652,0xe77a3e,0x992e16,0xea6734,0xffc389][j]
   B.use('rock').quad(pt(i,j),pt(i+1,j),pt(i+1,j-1),pt(i,j-1),tint(col,1.77*shade),-5,[i*.48,-4*levels[j][0],(i+1)*.48,-4*levels[j-1][0]],tint(col,1.26*shade))
 }
}
export function frontierRoad({base,last,B,pt}){
 if(!canyon(base))return
 for(const d of [118,680,1388,1936,2690,3068,3460,4080,4210,4620]){
  const q=mesa+d
  if(q<base||q>=last)continue
  for(let i=0;i<24;i++){
    let a=PI*i/24,b=PI*(i+1)/24
    const P=(t,j)=>pt(q+3.3*sin(t*4)+(j<2?-4:4),cos(t)*([20,14,14,20][j]+.56*sin(23*t)),sin(t)*(j===0||j===3?22:16)+.45*sin(t*41)-1.2)
    for(let j=0;j<4;j++){
      let k=(j+1)%4
      B.use('rock').quad(P(a,j),P(b,j),P(b,k),P(a,k),tint([0xe67534,0x913d22,0xcc4c21,0xffac59][j],1.4+.17*cos(i*9)),-5,[i*.25,0,(i+1)*.25,.68])
    }
  }
 }
}
export function frontierSide(ctx,s,e,k){
 const {B,S,L,block,pt,wide}=ctx,cold=ice(s),q=s-regionStart(s),r=rng(s*9817+k*231)
 const w=wide(s),u=wide(e)
 const rows=[0,1.5,4,9,15,28,52,86]
 function point(t,i){
   let offset=rows[i],sw=sin(t*.041+k*5),crest=clamp(.38+.54*cos(t*.006+k*1.4)+.39*sin(.019*t+4*k),0,1)
   let h=[-.06,.02,.35,1.2,2.4,4.5+crest*11,8+crest*17,3][i]+min(1,offset/13)*(.64*sin(t*.325)+1.3*sw+.41*cos(i*23+t*.7))
   return pt(t,k*(wide(t)+offset),h-max(0,i-5)*10)
 }
 for(let j=0;j<rows.length-1;j++){
   const shade=cold?0x8cbbea:j<3?0xff9e56:0xeb7842
   B.use(cold?'rock':j>3?'rock':'dirt').quad(point(s,j),point(e,j),point(e,j+1),point(s,j+1),tint(shade,(cold?1.9:1.28)*(.88+.16*cos(q*.19+j*.81))),-5,[s/15,rows[j]/16,e/15,rows[j+1]/16])
 }
 if(cold){
   B.use().quad(pt(s,k*(w+.09),.64),pt(e,k*(u+.09),.64),pt(e,k*(u+.09),.30),pt(s,k*(w+.09),.30),0xa8c8d6,-8,[0,0,1,1],0x294165)
   if(s%6===0){
     block(s,k*(w+.21),.49,.19,1.1,.22,0x385165,-8)
     block(s,k*(w+.21),1.06,.24,.29,.24,k===1?0x71ffff:0xff9c40,-8)
   }
   if(s%4===0&&(k<0||q>168&&cos(q*.0041+k*2)<.76))forest(ctx,s,k,true)
 }else{
   if(s%10===0){
     block(s,k*(w+.16),.51,.16,1.16,.19,0xe3bb82)
     block(s,k*(w+.16),.91,.19,.22,.22,0xf04615,-8)
   }
   if(s%12===2&&r()>.18){
     let h=1.29+r()*3.2,x=k*(w+2.2+r()*4),c=0x537241
     block(s,x,h*.5,.31,h,.30,c)
     for(let d of [-1,1]){
       let y=(d>0?.58:.33)*h
       block(s,x+d*.31,y,.81,.21,.2,c);block(s,x+d*.71,y+h*.13,.2,.26*h,.21,c)
     }
   }
   if(s%4===0)for(let j=0;j<3;j++){
     let a=pt(s+r()*2,k*(w+.87+r()*7),.13),d=.22+r()**4*.81
     L.use('rock').geometry(rock,mat(a.x,a.y,a.z,.48,r()*6),tint(0xe98340,1.5),-1,[d*2,d,d*1.25])
   }
   if(s%62===0&&(q>310||k<0))butte(B,...pt(s,k*(w+36+r()*23),-4).toArray(),28+r()*68,15+r()*13,r,false)
 }
}
function balloon(E,color){
 const B=new Batch(),profile=[[0,.76],[2.1,1.15],[4.8,3.8],[9,6.16],[12.3,6.65],[15.4,5.91],[17.56,4.23],[18.57,2.18],[18.91,0]]
 const p=(i,j)=>V(cos(T*i/24)*profile[j][1],profile[j][0],sin(T*i/24)*profile[j][1])
 for(let i=0;i<24;i++)for(let j=2;j<profile.length;j++){
   let a=tint(i%4<2?color:0xffe4ab,.77+.3*cos(T*i/24-.81))
   B.use().quad(p(i,j),p(i+1,j),p(i+1,j-1),p(i,j-1),a,-5)
 }
 for(let k of [0,6,12,18])beam(B,p(k,0),p(k,1),.07,0x785234)
 B.use().geometry(unit,mat(0,-.29,0),0x653419,0,[1.39,1.23,1.39])
 return E.upload(B)
}
function windFarm(E){
 const tower=new Batch(),blades=new Batch()
 tower.use().geometry(cyl,mat(0,-29.5,0),0x9bcef8,-5,[1.24,62,1.24])
 tower.geometry(unit,mat(0,0,0),0xa5bdc8,-5,[2.3,2,4.6])
 tower.geometry(unit,mat(0,1.33,0),0xff316c,-8,[.46,.68,.46])
 for(let i=0;i<3;i++){
   const m=mat(0,0,0,0,0,i*T/3),p=(x,y)=>V(x,y,0).applyMatrix4(m)
   blades.use().quad(p(-.18,28),p(.36,28),p(1.24,4),p(-1.51,4),0xe5ffff,-5)
   beam(blades,p(0,0),p(0,5),1.13,0x91c7ec,-5)
   beam(blades,p(0,26),p(0,28),.68,0xfc5e49,-8)
 }
 return [E.upload(tower),E.upload(blades)]
}
export function frontierWorld(E,cold){
 const sky=dome(E,cold),land=[new Batch(),new Batch()],start=cold?polar:mesa,len=cold?6400:4800,r=rng(cold?321:852)
 for(let k of [-1,1])for(let n=0;n<2;n++)for(let z=-500;z<len+1550;z+=n?309:131){
   let x=at(start+clamp(z,0,len),0).x,d=n?350+r()*240:122+r()*104
   if(z<600)d+=90
   butte(land[k<0?0:1],x+k*d,-22,-start-z,(cold?1.48:1)*(n?130+r()*213:54+r()*110),d*(.29+.21*r()),r,cold)
 }
 const far=land.map(b=>E.upload(b)),props=cold?windFarm(E):[0xff4c14,0x009999,0x354ae8].map(c=>balloon(E,c))
 return (s,eye,time)=>{
   for(let model of far)E.draw(model)
   for(let n=max(0,floor((s-start)/160)-2);n<=floor((s-start)/160)+6;n++){
     const q=start+158+160*n,k=(n%3===2||n===0)?1:-1
     let v=at(q,k*(n===0?53:58+24*cos(n*24)),cold?45:40+14*cos(n*34.1)+sin(time*.7+n))
     if(cold){
       let m=mat(v.x,v.y,v.z,0,-heading(q)-.19)
       E.draw(props[0],m);E.draw(props[1],m.clone().multiply(mat(0,0,2.46,0,0,n+time*.51)))
     }else{
       v.x+=sin(time*.24+n)*5
       E.draw(props[n%3],mat(v.x,v.y,v.z,0,n+time*.16))
       if(n%3===0)E.draw(props[1],mat(v.x-31,v.y-13,v.z-46,0,time*.2))
     }
   }
   E.draw(sky,mat(eye.x,eye.y,eye.z))
 }
}
