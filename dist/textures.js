import {rng,sheet,clamp} from './engine.js'
const {PI,sin,cos,pow,random}=Math
function paving(c,w,h){
  const rand=rng(397)
  const values=new Float32Array(w*h)
  // Multi-scale wear, pebbles, and tyre marks in the direction of travel
  for(let [size,amp] of [[128,22],[64,12],[32,12],[16,8],[8,7],[4,8],[2,12],[1,42]]){
    const n=w/size,g=Float32Array.from({length:n*n},()=>rand()-.5)
    for(let j=0;j<h;j++){
      let iy=j/size|0,r=j/size-iy
      for(let i=0;i<w;i++){
        let ix=i/size|0,s=i/size-ix,a=(ix+1)%n,b=(iy+1)%n
        values[j*w+i]+=amp*((g[iy*n+ix]*(1-s)+g[iy*n+a]*s)*(1-r)+(g[b*n+ix]*(1-s)+g[b*n+a]*s)*r)
      }
    }
  }
  const img=c.createImageData(w,h)
  let streak=Array.from({length:w},()=>rand()*4)
  for(let i=0;i<w*h;i++){
    let x=i%w,y=i/w|0,d=Math.abs(x/w-.5),grit=values[i]
    let rubber=Math.exp(-((d-.32)**2)/.0016)+Math.exp(-((d-.117)**2)/.0018)
    let center=(d<.0062&&y<.39*h),border=d>.444&&d<.457
    let l=83+grit+streak[x]-rubber*12-230*Math.max(0,d-.40)+4*cos(x*.32)
    if(rand()<.024)l-=27
    img.data[i*4]=l+1;img.data[i*4+1]=l;img.data[i*4+2]=l+(center||border?-13:3);img.data[i*4+3]=255
  }
  c.putImageData(img,0,0)
  for(let j=0;j<14;j++){
    let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y)
    for(let i=0;i<20;i++)c.lineTo(x+=(rand()-.5)*15,y+=rand()*8)
    c.lineWidth=rand()*2;c.strokeStyle='#15131575';c.stroke()
  }
}
export async function materials(E){
  let img=await Promise.all(['alps','ground','rock','forest','tree','villa','shrub','grove','rim','masonry'].map(async key=>{
    let i=new Image();i.src=key+'.webp';await i.decode();return i
  }))
  for(let [i,key,w,h,mode] of [[0,'sky',2048,1024,4],[1,'field',512,512,0],[2,'rock',1024,1024,0],[3,'broad',1024,512,1],[4,'pine',1024,1024,1],[5,'villa',512,512,0],[6,'shrub',1024,256,1],[7,'grove',1024,512,1],[8,'rim',1024,512,1],[9,'masonry',512,512,0]]){
    E.texture(key,sheet(w,h,c=>{
      c.drawImage(img[i],0,0,w,h)
      if(key==='broad'){
        // Separate overlapping crowns on the foliage sheet with an irregular silhouette.
        const px=c.getImageData(0,0,w,h),r=rng(248)
        for(let y=0;y<h;y++){
          let edge=11+7*sin(y*.21)+6*cos(y*.13)+15*(1-cos((y-h*.4)*.015))
          for(let k=-104;k<104;k++){
            let cut=edge+4*sin(k*.4+y*.26)+11*r()+3*cos(k*.19-y*.2)
            if(Math.abs(k)<cut)px.data[(y*w+w/2+k)*4+3]=0
          }
        }
        c.putImageData(px,0,0)
      }
    }),mode)
  }
  E.texture('water',sheet(512,512,(c,w,h)=>{
    let r=rng(890),v=c.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let k=4*(y*w+x),a=x*PI*2/w,b=y*PI*2/h
      let n=168+32*cos(b*23+sin(a*4+b*11)*2)+18*sin(b*34+a*4)+14*cos(b*17+sin(a*3+b*9)*2)+13*r()
      v.data[k]=v.data[k+1]=v.data[k+2]=n;v.data[k+3]=255
    }
    c.putImageData(v,0,0)
    for(let i=0;i<3800;i++){
      c.fillStyle=r()>.6?'#ffffff53':'#26364130'
      c.fillRect(r()*512,r()*512,2+r()*36,.4+r()*2)
    }
  }))
  E.texture('scree',sheet(512,512,(c,w,h)=>{c.drawImage(img[2],0,0,w,h);c.fillStyle='#b1b4b93d';c.fillRect(0,0,w,h)}))
  E.texture('hill',sheet(512,512,(c,w,h)=>{
    for(let x of [-1,1])for(let y of [-1,1]){
      c.save();c.translate(256,256);c.scale(x,y)
      c.drawImage(img[8],img[8].width*.36,img[8].height*.56,img[8].width*.25,img[8].height*.225,0,0,256,256)
      c.restore()
    }
  }))
  E.texture('vault',sheet(512,512,(c,w,h)=>{
    c.drawImage(img[2],0,0,w,h);c.fillStyle='#afaa9dd7';c.fillRect(0,0,w,h)
    for(let i=0;i<8;i++){
      c.fillStyle='#26293869';c.fillRect(i*64,0,1,w);c.fillRect(0,i*64,w,2)
      c.fillStyle='#ffffff4f';c.fillRect(0,i*64+2,w,1)
    }
  }))
  E.texture('road',sheet(1024,1024,paving))
  E.texture('sun',sheet(256,256,(c,w,h)=>{
    let g=c.createRadialGradient(128,128,1,128,128,127)
    g.addColorStop(0,'#fffbd4ec');g.addColorStop(.024,'#fff4babe');g.addColorStop(.105,'#fff1a65c');g.addColorStop(.35,'#ffc26927');g.addColorStop(1,'#ffb25500')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),2)
  E.texture('arrow',sheet(128,128,(c,w,h)=>{
    c.fillStyle='#22202b';c.fillRect(0,0,w,h);c.fillStyle='#ffce36';c.fillRect(3,3,122,122);c.fillStyle='#101112';c.beginPath()
    ;[[12,10],[61,10],[114,64],[61,118],[12,118],[64,64]].forEach(p=>c.lineTo(...p));c.fill()
  }))
  for(let [id,text] of [['goal','FINISH'],['split','CHECKPOINT'],['start','VELORA']]){
    E.texture(id,sheet(1024,128,(c,w,h)=>{
      c.fillStyle='#161921';c.fillRect(0,0,w,h);c.fillStyle='#ffffff';c.font='900 italic 82px Arial';c.textAlign='center';c.fillText(text,512,95)
      for(let i=0;i<2;i++)for(let j=0;j<5;j++){
        c.fillStyle=['#fc4c20','#f65720','#dc471f','#bb3b17','#923014'][j]
        let x=i?1008-j*34:172-j*34;c.beginPath();c.moveTo(x,0);c.lineTo(x-70,128);c.lineTo(x-96,128);c.lineTo(x-26,0);c.fill()
      }
    }))
  }
  E.texture('check',sheet(64,64,c=>{c.fillStyle='#18171b';c.fillRect(0,0,64,64);c.fillStyle='#fff5dd';c.fillRect(0,0,32,32);c.fillRect(32,32,32,32)}))
  E.texture('flag',sheet(128,512,(c,w,h)=>{
    c.fillStyle='#ed411a';c.fillRect(0,0,w,h)
    c.translate(0,512);c.rotate(-PI/2);c.fillStyle='white';c.font='bold italic 86px Arial';c.textAlign='center';c.fillText('VELORA',256,94)
  }))
  E.texture('leafshade',sheet(256,256,(c,w,h)=>{
    let r=rng(679)
    for(let j=0;j<400;j++){
      let a=r()*6.28,l=r()*104,x=128+cos(a)*l,y=128+sin(a)*l
      c.fillStyle='rgba(15,18,29,.22)';c.beginPath();c.ellipse(x,y,9+r()*12,3+r()*12,a,0,6.283);c.fill()
    }
  }),2)
}
