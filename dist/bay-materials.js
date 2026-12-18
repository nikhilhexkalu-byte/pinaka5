import {sheet,rng,clamp,mix} from './engine.js'
import {noise} from './surfaces.js'
const {PI,sin,cos,exp,sqrt,max,min,abs,hypot,atan2}=Math
const sat=t=>clamp(t,0,1)
function atmosphere(c,w,h){
 const r=rng(7207),img=c.createImageData(w,h)
 const mass=noise(w,h,[[13,7,1],[38,14,.64],[85,37,.46],[148,58,.297],[380,117,.19],[600,237,.13],[1523,394,.086]],733)
 const gradient=[[0,3,8,22],[.305,12,26,53],[.46,54,68,105],[.55,162,93,100],[.60,255,145,76],[.63,255,187,113],[.72,92,49,86],[1,28,20,58]]
 for(let y=0;y<h;y++){
   let v=y/h,j=gradient.findIndex(a=>a[0]>v),a=gradient[j-1],b=gradient[j]
   let f=(v-a[0])/(b[0]-a[0]),rgb=a.slice(1).map((t,i)=>mix(t,b[i+1],f))
   for(let x=0;x<w;x++){
     let i=y*w+x,u=x/w,az=2*PI*(u-.5)+.109
     let vicinity=exp(-az*az*.65),value=mass[i]+.114*sin(43*v)+.06*cos(113*v+az*2)
     let cloud=sat((value+.06)*5),rim=sat(1-abs(value+.04)*8)*max(0,v-.35)*3
     let d=exp(-2.5*abs(.63-v)),lit=vicinity*(.39+.61*cloud)
     let high=1-cloud*.63,band=sat((v-.4)*3.6)
     let glint=r()>.9991&&v<.49?45+r()*170:0
     let grain=3*r()-1.5+glint
     img.data[4*i]=grain+rgb[0]*high*(.25+.75*vicinity)+lit*rim*145+cloud*band*43
     img.data[4*i+1]=grain+rgb[1]*high*(.34+.66*vicinity)+lit*rim*66+cloud*band*32
     img.data[4*i+2]=grain+rgb[2]*(.83+.17*d)*(.98-.26*cloud)+lit*rim*23
     img.data[4*i+3]=255
   }
 }
 c.putImageData(img,0,0)
}
function corona(c,w,h){
 const pix=c.createImageData(w,h),r=rng(443)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let a=(x-w*.5)/(w*.121),b=(y-h*.5)/(h*.121),d=hypot(a,b),phi=atan2(b,a),edge=d-1
   let i=4*(y*w+x),ray=.34*sin(23*phi)+.2*sin(50*phi)+.097*sin(143*phi)+.067*cos(273*phi)
   let flare=exp(-hypot(a-.812,b-.582)*7.6)
   let rad=exp(-abs(edge)*18)+.46*exp(-abs(edge)*(3.1+ray*1.7))
   let rim=sat(1-abs(edge+.019*cos(phi+.75))*23)
   let halo=1.04*exp(-abs(edge)*1.68)+rad*.17+flare*.55
   let px=8+r()*1.53
   let light=flare+rim+rad+max(0,ray)*.52*rad
   let hot=edge<-.026?sat((edge+.22)*5):1
   pix.data[i]=px+hot*(210+light*88)
   pix.data[i+1]=px+5+hot*(57+light*108)
   pix.data[i+2]=px+19+hot*(8+light*36+rim*196+flare*223)
   pix.data[i+3]=255*(edge<0?1:sat(halo)*sat(4.08-d))
 }
 c.putImageData(pix,0,0)
}
function facade(c,w,h,id){
 const r=rng(3912+id*1299)
 const sets=[['#fed39b','#cbdafb','#faf0e1','#7191c2','#ff9a53'],['#84ccd8','#fff4de','#81aede','#eec184','#578bc0'],['#ffb55f','#ffeecc','#ff8b39','#ffffd1','#ffc177']]
 let colors=sets[id],n=[26,16,21][id],m=[42,23,32][id],sx=w/n,sy=h/m
 c.fillStyle='#111628';c.fillRect(0,0,w,h)
 for(let j=0;j<m;j++){
   const lobby=j===0||j%14===1,occupancy=r()*.34+.11
   let last=colors[r()*5|0],lit=false
   for(let i=0;i<n;i++){
     if(r()>(id===1?.76:.42)||i%6===0){last=colors[r()*5|0];lit=r()<occupancy}
     const x=i*sx,y=j*sy,wide=sx*(id===1?.93:.81),high=sy*(id===2?.53:.76)
     c.fillStyle=['#191f32','#142236','#222940','#222b47','#141929','#253047'][r()*6|0]
     c.fillRect(x+1,y+1,sx-2,sy-2)
     if(lobby||lit){
       c.fillStyle=lobby?colors[id===2?0:2]:last
       c.globalAlpha=.26+r()*.64
       c.fillRect(x+1,y+1,wide,high)
       c.globalAlpha=.92;c.fillRect(x+1,y+1,wide,high*.16)
       c.globalAlpha=.34;c.fillStyle='#16182b'
       c.fillRect(x+sx*.49,y+1,sx*.043,high)
       if(r()>.55)c.fillRect(x+sx*.12,y+high*.55,wide*.79,high*.48)
       c.globalAlpha=1
     }
   }
   if(id!==2){c.fillStyle='#090e1c96';c.fillRect(0,j*sy+sy-2,w,2)}
 }
 for(let i=0;i<n;i+=id===1?4:9){
   c.fillStyle='#859ac53a';c.fillRect(i*sx,0,1,h)
 }
}
export function bayMaterials(E){
 E.texture('dusk',sheet(2048,512,atmosphere))
 E.texture('corona',sheet(512,512,corona),2)
 for(let i=0;i<3;i++)E.texture(['glass','office','hotel'][i],sheet(512,512,(c,w,h)=>facade(c,w,h,i)))
 E.texture('bloom',sheet(128,128,(c,w,h)=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(let [u,a] of [[0,1],[.049,.98],[.085,.74],[.18,.31],[.29,.13],[.68,.029],[1,0]])g.addColorStop(u,'rgba(255,255,255,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,w,h)
 }),2)
 E.texture('spark',sheet(256,64,(c,w,h)=>{
   c.scale(4,1);const g=c.createRadialGradient(32,32,0,32,32,32)
   g.addColorStop(0,'#ffffffee');g.addColorStop(.09,'#ffffffa9');g.addColorStop(.36,'#ffffff4c');g.addColorStop(1,'#ffffff00')
   c.fillStyle=g;c.fillRect(0,0,64,64)
 }),2)
 E.texture('channel',sheet(512,512,(c,w,h)=>{
    const r=rng(319)
    c.fillStyle='#151f3c';c.fillRect(0,0,w,h)
    for(let j=0;j<12000;j++){
      c.fillStyle=['#485b9777','#8191b46e','#080c1ca1','#11183685'][j%4]
      c.fillRect(r()*w,r()*h,3+r()*36,.36+r()*1.45)
    }
 }))
 for(let i=0;i<4;i++){
   E.texture('district'+i,sheet(512,256,(c,w,h)=>{
     c.fillStyle=['#172039','#941a12','#123b59','#132039'][i];c.fillRect(0,0,w,h)
     c.fillStyle=['#ff8547','#ffce95','#6ffaff','#f6b7e7'][i]
     const accent=c.fillStyle
     for(let j=0;j<13;j++){
       c.globalAlpha=.1+.023*j;c.beginPath();c.moveTo(8+47*j,0);c.lineTo(101+47*j,0);c.lineTo(-54+47*j,h);c.lineTo(-132+47*j,h)
       c.fill()
     }
     c.globalAlpha=1;c.fillStyle='#ffffff';c.font='900 italic 87px Arial';c.textAlign='center'
     c.shadowColor=accent;c.shadowBlur=15
     c.fillText(['VELORA','APEX','MARINA','ORBIT'][i],256,147,476)
     c.fillStyle=accent;c.font='700 25px Arial'
     c.fillText(['E C L I P S E   B A Y','M O T O R S P O R T','S O U T H   P I E R','E L E C T R I C'][i],256,199,418)
     c.fillRect(0,5,w,4);c.fillRect(0,h-8,w,4)
   }))
 }
}
