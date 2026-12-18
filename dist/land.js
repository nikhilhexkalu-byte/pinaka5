import {Batch,V,mat,tint,rng,mix,clamp} from './engine.js'
import {BoxGeometry} from './three.js'
import {total} from './route.js'
const {PI,cos,sin,abs,min,max,floor}=Math
const up=V(0,1,0),box=new BoxGeometry()
export function sky(E){
  const b=new Batch().use('sky'),pt=(a,r)=>V(10500*sin(a),10500*r,-10500*cos(a))
  const az=.212
  // Shared vertices give continuous UVs across each strip of clouds.
  for(let j=0;j<=160;j++){
    let t=j/160*PI*2-PI+az,u=.005+.99*(1-abs(1-abs(.584+(t-az)/PI)))
    let v=.225+.208*Math.exp(-((t-az)**2)/.068)
    let h=[2.7,.68,.015,-.4],c=[0x4f739a,0xbfdeff,0xffe2bb,0x9eafbb]
    for(let i=0;i<4;i++){
      let n=b.p(pt(t,h[i]),up,[u,[.002,.011,v,v-.015][i]],c[i],-3)
      if(i&&j)b.tri(n,n-1,n-5,n,n-5,n-4)
    }
  }
  let g=new Batch().use('sun')
  g.quad(pt(az-.25,.41),pt(az+.25,.41),pt(az+.25,-.065),pt(az-.25,-.065),0xfff9e4,-3)
  return [E.upload(b),E.upload(g)]
}
const noise=v=>{let n=sin(v*73.635+2.98)*47856.46;return n-floor(n)}
function range(E,side,layer,cap=false){
  const b=new Batch().use(layer?'scree':'hill'),dx=[33,48,70][layer],count=cap?118:Math.ceil(12000/dx),cols=13
  for(let i=0;i<=count;i++){
    let z=-2200+i*dx,u=z+782*side+318*layer+(cap?421:0)
    let shore=[365,790,1440][layer]+[113,220,360][layer]*sin(u*.0037)+46*cos(u*.011)
    let peak=(.62+.14*sin(u*.0074)+.22*cos(u*.0037)+.066*sin(u*.016)+.067*noise(u))*[92,264,496][layer]
    for(let k=0;k<=cols;k++){
      let t=k/cols,j=t/.745
      let sea=shore+([310,737,1270][layer]*t)+(noise(k*57+u)-.5)*dx*.81
      let crags=.06*cos(.029*u-k*.41)+.039*sin(.037*u+k*.2)+.078*noise(u*.45+k*943)-.061
      let y=k?(t<.743?j**1.09:1.06-(j-1)*2.2)*peak+crags*peak*(.4+t)-9:-24
      let point=cap?V((i/count-.5)*5250,y,-total-1640-sea):V(side*sea,y,-z)
      let light=.78+.15*cos(u*.022-k*.33)+.18*cos(u*.065+k*.24)+.24*noise(u+7*k)
      let snow=clamp((y-320+crags*544)*.015,0,1)
      let base=layer?tint(y>160?0x818da6:0x486976,light*1.21):tint(0xc2d4b8,light)
      let col=base.map((x,n)=>mix(x,[1.79,1.72,1.68][n]*light,snow))
      let n=b.p(point,up,[i*.246,k*.322],col,-5)
      if(i&&k)b.tri(n,n-1,n-cols-2,n,n-cols-2,n-cols-1)
    }
  }
  return E.upload(b)
}
function lake(E){
  const b=new Batch().use('water')
  const xx=[-1750,-830,-572,-448,-356,-310,-260,-222,-185,-155,-130,-111,-98,-83,-70,-57,-45,-33,-22,-12,0,12,22,33,45,57,70,83,98,111,130,155,185,222,260,310,356,448,640,1090,1750]
  for(let i=0;i<=64;i++)for(let j=0;j<xx.length;j++){
    let x=xx[j],z=-i*10,n=b.p(V(x,0,z),up,[x/49,z/26],0xffffff,-4)
    if(i&&j)b.tri(n,n-1,n-xx.length-1,n,n-xx.length-1,n-xx.length)
  }
  return E.upload(b)
}
function islands(E,index){
  const r=rng(index*887+8931),b=new Batch()
  for(let k=0;k<5;k++){
    const x=-260-r()*76,z=-640*index-k*128-40,radius=50+35*r(),h=31+48*r()
    for(let i=0;i<23;i++){
      let a=PI*2*i/23,c=PI*2*(i+1)/23
      const pt=(u,t)=>V(x+radius*cos(u)*(1-t)+t*20,h*t*(.86+.10*sin(5*u)*(1-t)+.07*cos(9*u)*(1-t))-4,z+1.46*radius*sin(u)*(1-t))
      for(let j=0;j<5;j++){
        let l=j/5,t=l+.2
        b.use('hill').quad(pt(a,l),pt(c,l),pt(c,t),pt(a,t),tint(0xfff1d3,.66+.38*r()),-5,[i*.17,j*.12,(i+1)*.17,j*.12+.12],tint(0xcddbb5,.76+.33*r()))
      }
    }
    if(k%2===1)continue
    for(let n=0;n<8;n++){
      const p=V(x+radius-11+5*r(),1.6,z+(n-4)*9)
      let d=5+r()*8,c=[0xffe3b7,0xe3d8c5,0xc18568][n%3]
      b.use().geometry(box,mat(p.x+1,1+d/2,p.z),tint(c,.72),-5,[9.86,d+2,7])
      for(let v of [-1,1]){
        b.use('villa').quad(V(p.x+6,d+2,p.z-3.5),V(p.x+6,d+2,p.z+3.5),V(p.x+6,0,p.z+3.5),V(p.x+6,0,p.z-3.5),c,-5)
        b.quad(V(p.x-4,d+2,p.z+v*3.52),V(p.x+6,d+2,p.z+v*3.52),V(p.x+6,0,p.z+v*3.52),V(p.x-4,0,p.z+v*3.52),tint(c,.8),-5)
        b.use().geometry(box,mat(p.x+1,d+2.55,p.z+v*1.89,v*.28),0xac5132,-5,[10.6,.24,4.18])
      }
    }
  }
  return E.upload(b)
}
function sail(E){
  let b=new Batch().use()
  b.geometry(box,mat(0,.54,0),0xeee3d7,0,[2.12,1.17,8.77])
  b.geometry(box,mat(0,6.54,0),0x532e21,0,[.13,13,.13])
  b.quad(V(0,13,0),V(0,2.3,-4.8),V(0,1.9,-4.8),V(0,2,0),0xffeed0)
  b.quad(V(0,11,.4),V(0,2,.4),V(0,2,3.49),V(0,2.51,3.49),0xbd482a)
  for(let x of [-1,1])b.quad(V(.6*x,.17,2),V(1.14*x,.18,2),V(3.1*x,.12,16),V(3*x,.12,16),0xafc7c2)
  return E.upload(b)
}
export function landscape(E){
  const [clouds,glow]=sky(E),ranges=[],waves=lake(E),boat=sail(E)
  for(let k=0;k<3;k++){for(let side of [-1,1])ranges.push(range(E,side,k));ranges.push(range(E,1,k,true))}
  const isles=Array.from({length:12},(_,i)=>islands(E,i-1))
  return (s,eye,time,mirror=false,storm=0)=>{
    let k=floor(s/640),skypos=mat(eye.x,eye.y,eye.z)
    if(mirror){E.draw(clouds,skypos);return}
    for(let n=k-1;n<=k+2;n++){
      if(isles[n+1])E.draw(isles[n+1])
      E.draw(boat,mat(-185-13*sin(n*3.55+time*.044),.1+.08*cos(time*2),-n*640-((time*5.7+n*318)%610),0,.07,.033*sin(time*1.6)))
    }
    for(let n=k-2;n<=k+4;n++)E.draw(waves,mat(0,0,-n*640),0xffffff,time)
    for(let m of ranges)E.draw(m)
    E.draw(clouds,skypos);if(storm<.47)E.draw(glow,skypos)
  }
}
