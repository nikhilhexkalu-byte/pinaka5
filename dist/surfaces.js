import {rng,sheet,clamp} from './engine.js'
const {PI,cos,sin,exp,abs,max,min}=Math
// Tileable fractal noise. The same gravel and puddle boundaries are visible
// when looking back or reversing.
export function noise(w,h,octaves,seed){
 const result=new Float32Array(w*h),r=rng(seed)
 for(const [nx,ny,amt] of octaves){
   const grid=Float32Array.from({length:nx*ny},()=>r()-.5)
   for(let y=0;y<h;y++){
     let b=y*ny/h,j=b|0,v=b-j,v2=v*v*(3-2*v),j0=nx*j,j1=nx*((j+1)%ny)
     for(let x=0;x<w;x++){
       let a=x*nx/w,i=a|0,i1=(i+1)%nx,u=a-i,u2=u*u*(3-2*u)
       const z=grid[j0+i]+u2*(grid[j0+i1]-grid[j0+i])
       result[y*w+x]+=amt*(z+v2*(grid[j1+i]+u2*(grid[j1+i1]-grid[j1+i])-z))
     }
   }
 }
 return result
}
function puddles(c,w,h){
 const mask=noise(w,h,[[6,4,1],[12,8,.6],[32,16,.36],[64,32,.21],[128,64,.115],[256,128,.073]],785)
 const grain=noise(w,h,[[50,51,9],[132,136,8],[78,427,14]],704)
 let pix=c.createImageData(w,h),r=rng(7)
 for(let i=0;i<w*h;i++){
   let x=i%w,y=i/w|0,l=abs(x/w-.5),scratch=cos(118*l+.3*sin(y*2*PI/h))
   let pool=clamp(.27+(mask[i]+.038*scratch)*2.5,.07,.99)
   let a=82+(grain[i]+(r()-.5)*52+scratch*2)*(1-.62*pool)
   pix.data[4*i]=a;pix.data[4*i+1]=a+1;pix.data[4*i+2]=a+6;pix.data[4*i+3]=pool*255
 }
 c.putImageData(pix,0,0)
}
function dirt(c,w,h){
 const r=rng(640),pix=c.createImageData(w,h)
 const shades=noise(w,h,[[4,5,32],[11,9,30],[36,22,19],[54,61,14],[119,111,19],[231,242,16],[512,512,28]],562)
 const grooves=noise(w,h,[[88,3,11],[162,13,13],[373,17,10]],3496)
 const band=x=>exp(-x*x)
 for(let y=0;y<h;y++){
   let t=y*PI*2/h,wander=.07*sin(t)+.09*cos(2*t)+.06*sin(t*3)
   for(let x=0;x<w;x++){
     let i=y*w+x,d=abs(11.24*(x/w-.5)-wander)
     let rut=band((d-1.27-.095*cos(t*2))/.30)+band((d-3.09-.15*cos(t*2))/.34)
     let mound=band((d-2.20)/.63)+.74*band(d/.77)
     let base=158+shades[i]+grooves[i]+(r()-.5)*38+8*mound-34*rut
     let rim=clamp((d-4)*.75,0,1)
     let high=base*(1-.32*rim)
     pix.data[4*i]=high;pix.data[4*i+1]=high*.718+rim*9;pix.data[4*i+2]=high*.495+2;pix.data[4*i+3]=255
   }
 }
 c.putImageData(pix,0,0)
 // Staggered tyre tread, offset pairs of shadows and highlights on each stone.
 for(let side of [-1,1])for(let tire of [-1,1]){
   for(let j=0;j<105;j++){
     let y=j*h/105,t=2*PI*j/105,x=w*(.5+(side*(2.18+tire*.916+.112*cos(2*t))+.07*sin(t)+.09*cos(t*2)+.06*sin(t*3))/11.24)
     c.strokeStyle='rgba(58,32,12,'+(.04+r()*.22)+')';c.lineWidth=1+r()*3
     c.beginPath();c.moveTo(x-13,y);c.lineTo(x,y+3.4);c.lineTo(x+13,y);c.stroke()
   }
 }
 for(let j=0;j<17400;j++){
   const x=r()*w,y=r()*h,m=abs(x/w-.5),a=r()*PI
   let size=.5+r()**5*(m>.39?6.3:2.55)
   if(r()>.45&&(abs(m-.114)<.04||abs(m-.28)<.04))continue
   c.fillStyle='#341e165b';c.beginPath();c.ellipse(x+.48*size,y+.62*size,size*1.24,size*.83,a,0,PI*2);c.fill()
   c.fillStyle=['#cda979bc','#746552cc','#946648bf','#604c3dad','#dcc39bb2'][r()*5|0]
   c.beginPath();c.ellipse(x,y,size,size*.71,a,0,PI*2);c.fill()
   if(size>2){c.fillStyle='#ffe6c272';c.fillRect(x-.43*size,y-.52*size,.63*size,.68)}
 }
}
function spray(c,w,h){
 const field=noise(w,h,[[6,5,1],[13,17,.64],[25,23,.38],[42,47,.21]],144)
 let v=c.createImageData(w,h)
 for(let i=0;i<w*h;i++){
   let x=i%w/w*2-1,y=(i/w|0)/h*2-1
   let alpha=max(0,1-(x*x+y*y))**1.68*clamp(.75+field[i],.12,1)*92
   v.data[i*4]=239;v.data[i*4+1]=249;v.data[i*4+2]=255;v.data[i*4+3]=alpha
 }
 c.putImageData(v,0,0)
}
function fallingWater(c,w,h){
 let fields=noise(w,h,[[15,2,1],[47,3,.72],[96,5,.63],[164,12,.67],[240,37,.49],[93,53,.21]],6047)
 let fine=noise(w,h,[[12,7,1],[41,31,.64],[68,77,.37],[128,144,.18]],6048)
 let v=c.createImageData(w,h),r=rng(768)
 for(let i=0;i<w*h;i++){
   let u=i%w/w,a=fields[i],cloud=fine[i]
   let edge=clamp((min(u,1-u)-.03)*12+a*.26,0,1)
   let l=clamp(.84+.20*a+.135*cloud+.095*r(),.5,1)
   v.data[i*4]=232*l;v.data[i*4+1]=250*l;v.data[i*4+2]=255*l
   v.data[i*4+3]=edge*clamp(.77+.48*a+.33*cloud,.086,.99)*255
 }
 c.putImageData(v,0,0)
}
function glint(c,w,h){
 let r=rng(670),v=c.createImageData(w,h)
 for(let y=0;y<h;y++){
   let drift=(r()-.5)*.15,shine=r()*.65+.42
   for(let x=0;x<w;x++){
     let d=abs(x/w*2-1+drift),t=y/h,i=4*(y*w+x)
     let val=clamp((exp(-d*d*14)*.52+exp(-d*d*3)*.32)*shine,0,1)*sin(PI*t)**.61
     v.data[i]=v.data[i+1]=v.data[i+2]=255
     v.data[i+3]=val*(.8+.2*r())*255
   }
 }
 c.putImageData(v,0,0)
}
export function surfaceMaterials(E){
 E.texture('wet',sheet(512,512,puddles),3)
 E.texture('dirt',sheet(1024,1024,dirt))
 E.texture('plume',sheet(128,128,spray),2)
 E.texture('falls',sheet(256,512,fallingWater),2)
 E.texture('glint',sheet(128,256,glint),2)
}
