import {Batch,V,mat,sheet,rng,tint,mix,clamp} from './engine.js'
import {at,heading,branch,forks,half,tunnels,total,sector,altitude,harbor,bayEnd,city,mesa,polar,mesaEnd,polarEnd} from './route.js'
import {BoxGeometry} from './three.js'
const {PI,cos,sin,abs,min,max}=Math,box=new BoxGeometry()
export function highwayMaterials(E){
  E.texture('directions',sheet(2048,2048,c=>{
  for(let [i,f] of forks.entries())for(let sign of [-1,1]){
    let left=sign<0
    const w=1024,h=256
    c.save();c.translate(left?0:1024,i*128);c.scale(1,.5)
      c.fillStyle='#192024';c.fillRect(0,0,w,h)
      c.fillStyle='#f1f2e8';c.fillRect(6,6,w-12,h-12)
      c.fillStyle=i===4?(left?'#9c5126':'#185473'):left?'#086754':'#155493';c.fillRect(15,15,w-30,h-30)
      c.fillStyle=left?'#91e8cc':'#ffc64e';c.fillRect(19,h-30,w-38,12)
      c.save();c.translate(left?115:910,129);c.rotate(sign*PI/4);c.beginPath()
      for(let [x,y] of [[0,-81],[-62,-8],[-29,-8],[-14,-25],[-14,71],[14,71],[14,-25],[29,-8],[62,-8]])c.lineTo(x,y)
      c.closePath();c.fillStyle='white';c.fill();c.restore()
      let a=left?230:56
      c.fillStyle='#073536';c.fillRect(a,36,136,55);c.strokeStyle='#ffffffd4';c.lineWidth=3;c.strokeRect(a,36,136,55)
      c.fillStyle='white';c.font='700 42px Arial';c.fillText((left?'SS ':'A ')+(14+i*7),a+14,78)
      const type=i===4?(left?'GRAVEL':'WET ROAD'):f.fly?(f.lift[left?0:1]>0?'FLYOVER':'LOWER DECK'):(left?'RIVIERA':'AUTOSTRADA')
      c.font='600 35px Arial';c.fillText(type,a+172,77)
      c.font='700 104px Arial';c.fillText(left?f.left:f.right,a-3,193,735)
      c.restore()
  }
  }))
  E.texture('ramp',sheet(256,512,c=>{
    c.fillStyle='#e5e0d1e0';c.beginPath()
    for(let [x,y] of [[20,10],[25,193],[81,136],[104,250],[104,502],[150,502],[150,228],[121,113],[218,133]])c.lineTo(x,y)
    c.closePath();c.fill()
  }),2)
  E.texture('light',sheet(256,128,(c,w,h)=>{
    c.scale(2,1)
    let g=c.createRadialGradient(64,64,0,64,64,63)
    g.addColorStop(0,'#fffecd');g.addColorStop(.08,'#ffe2a687');g.addColorStop(.23,'#ffc4603b');g.addColorStop(1,'#ffcf7900')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  }),2)
  E.texture('island',sheet(128,256,(c,w,h)=>{
    c.fillStyle='#16191f';c.fillRect(0,0,w,h);c.fillStyle='#ffb421'
    for(let i=0;i<4;i++){let y=i*68;c.beginPath();c.moveTo(0,y+57);c.lineTo(64,y);c.lineTo(128,y+57);c.lineTo(128,y+94);c.lineTo(64,y+37);c.lineTo(0,y+94);c.fill()}
  }))
}
export function beam(B,a,b,r,col,t=0){
  let d=b.clone().sub(a),k=d.length(),p=a.clone().add(b).multiplyScalar(.5)
  B.use().geometry(box,mat(p.x,p.y,p.z,-Math.asin(d.y/k),Math.atan2(d.x,d.z)),col,t,[r,r,k])
}
export const overpasses=[142,1648,2886,3268,4690,6180,7940,9460,12820,14548,16164,17062,19160,20672,22532,24364,25106,26928]
export function highway(ctx){
  let {B,S,block,pt,wide,path,base,last}=ctx
  function mast(s,k){
    let x=k*(wide(s)+.44),a=x-k*2.12
    block(s,x,4.27,.137,8.52,.137,0x68727c)
    block(s,x,.45,.34,.91,.34,0x53535b)
    beam(B,pt(s,x,8.49),pt(s,x-k*1.92,8.98),.127,0x838894)
    block(s,a,8.98,.94,.157,.33,0x3f4950)
    block(s,a,8.88,.84,.085,.278,0xffe3a0,-8)
    S.use('light').quad(pt(s-.18,a-1.69,9.61),pt(s-.18,a+1.69,9.61),pt(s-.18,a+1.69,8.17),pt(s-.18,a-1.69,8.17))
  }
  function gate(s,key){
    let w=wide(s)+.52
    for(let k of [-1,1])block(s,k*w,3.7,.45,7.45,.58,0x262933)
    block(s,0,6.81,w*2+.4,1.74,.5,0x181b21,-1)
    const span=min(w,8)
    B.use(key).quad(pt(s-.29,-span,7.6),pt(s-.29,span,7.6),pt(s-.29,span,5.96),pt(s-.29,-span,5.96))
    B.use('check').quad(pt(s+.58,-w+1,.028),pt(s+.58,w-1,.028),pt(s-.56,w-1,.028),pt(s-.56,-w+1,.028),0xe1dbca,-1,[0,0,2*w,1])
  }
  function gantry(s,j){
    let w=wide(s)+.48
    for(let k of [-1,1]){
      block(s,k*w,4.3,.255,8.55,.3,0x73787a)
      block(s,k*w,.64,.59,1.3,.62,0x858077)
      const x=k*4.5
      block(s-.23,x,7.24,8.63,2.44,.24,0x19212c)
      const u=k<0?0:.5
      B.use('directions').quad(pt(s-.38,x-4.27,8.43),pt(s-.38,x+4.27,8.43),pt(s-.38,x+4.27,6.06),pt(s-.38,x-4.27,6.06),0xffffff,-1,[u+.001,j/16+.0005,u+.499,(j+1)/16-.0005])
      for(let dx of [-2.4,2.4]){
        block(s-.63,x+dx,8.56,.095,.09,1.35,0x292d34)
        block(s-1.24,x+dx,8.49,.93,.14,.24,0x575e5c)
        block(s-1.24,x+dx,8.4,.84,.026,.23,0xffe39e,-1)
      }
    }
    for(let y of [6.19,8.24])block(s,0,y,2*w,.19,.25,0x767874)
    for(let i=-8;i<8;i++)beam(B,pt(s,i*w/8,i%2?6.24:8.19),pt(s,(i+1)*w/8,i%2?8.19:6.24),.109,0x666963)
  }
  if(!path){
    for(let [j,f] of forks.entries()){
      for(let s of [f.a-48,f.a-(j===0?202:128)])if(s>=base&&s<last)gantry(s,j)
      for(let s of [f.a-106,f.a-66,f.a-22])if(s>=base&&s<last)for(let k of [-1,1])for(let l of [2.16,6.32]){
        let x=k*l
        S.use('ramp').quad(pt(s+3.2,x-k*.93,.024),pt(s+3.2,x+k*.93,.024),pt(s-3.2,x+k*.93,.024),pt(s-3.2,x-k*.93,.024))
      }
    }
    for(let s=0;s<=polarEnd;s+=sector){
      const q=s||-10
      if(q>=base&&q<last)gate(q,s===0?'start':s===polarEnd?'goal':'split')
    }
    for(let s of overpasses)if(s>=base&&s<last){
      const a=-heading(s)+.28,center=pt(s,0,9.78)
      function slab(x,y,z,w,h,d,c,t=0){
        B.use().geometry(box,mat(center.x+x*cos(a)+z*sin(a),center.y+y,center.z-x*sin(a)+z*cos(a),0,a),c,t,[w,h,d])
      }
      slab(0,0,0,310,1.12,11,0x918e84)
      slab(0,.59,0,310,.13,10.46,0x393840)
      for(let d of [-1,1]){
        slab(0,.78,d*5.46,310,.63,.36,0x9b9586)
        slab(0,1.14,d*5.46,310,.13,.37,0xe0b772)
        slab(0,1.59,d*5.42,310,.088,.087,0x555b5d)
        for(let j=-25;j<=25;j++)slab(j*4,1.36,d*5.4,.084,.5,.085,0x76777b)
        for(let j=0;j<5;j++){
          let x=d*(18+30*j)
          slab(x,-24,0,2.5,47,7.6,0xa9a599);slab(x,-1.08,0,6,1.28,10.93,0x989688)
          slab(x,4.4,d*5.2,.18,7.3,.18,0x77737a);slab(x,8.03,d*4.42,.22,.14,1.74,0x57565b)
        }
      }
      for(let j=-2;j<=2;j++)slab(0,-.76,j*2.3,310,.47,.49,0x565862)
    }
  }
  if(path)for(let s=sector;s<polarEnd;s+=sector)if(s>=base&&s<last)gate(s,'split')
  for(let [a,b,p] of tunnels)if(path===p)for(let s of [a,b]){
    if(s<base||s>=last)continue
    const tube=path&&branch(s)?.fly
    let w=wide(s)+.34,outer=w+1.08
    const portal=(i,R)=>pt(s,R*cos(PI*i/18),3.72+.67*R*sin(PI*i/18))
    for(let i=0;i<18;i++){
      let u=portal(i,outer),v=portal(i+1,outer)
      B.use('vault').quad(portal(i,w),portal(i+1,w),v,u,0xf6e9cd,-1,[0,0,.8,.27])
      if(tube){
        B.use().quad(portal(i,w+.07),portal(i+1,w+.07),portal(i+1,w+.98),portal(i,w+.98),0x344459,-1)
        for(let r of [w+.13,w+.94])beam(B,portal(i,r),portal(i+1,r),.13,r<w+.2?0xffc66a:0xc7d1dc,-8)
        if(i%3===0)beam(B,portal(i,w+.22),portal(i,w+.84),.14,0x68788a,-1)
      }else{
        const peak=i=>pt(s+(s===a?1:-1)*(2.7+.68*sin(i*1.4+s)),outer*cos(PI*i/18),18.6+2.3*cos(i*.62+s)+1.5*sin(i*4.6+s))
        B.use('rock').quad(u,v,peak(i+1),peak(i),0x9a8e7d,-1,[i/7,1,(i+1)/7,0],0xccbd9e)
      }
    }
    for(let k of [-1,1]){
      if(!tube){
        const sign=s===a?1:-1,j=k>0?0:18
        let edge=pt(s+sign*(2.7+.68*sin(j*1.4+s)),outer*k,18.6+2.3*cos(j*.62+s)+1.5*sin(j*4.6+s))
        const ridge=[edge,pt(s+sign*1.1,k*(outer+6),17+2*sin(s+k)),pt(s+sign*3.3,k*(outer+12),12.31+cos(s)),pt(s+sign*7,k*(outer+22),.8)]
        let prev=pt(s,k*outer,3.72)
        for(let i=1;i<ridge.length;i++){
          const foot=pt(s-sign*(i+1),k*(outer+6*i),i===1?2:0)
          B.use('rock').quad(prev,foot,ridge[i],ridge[i-1],0x897862,-1,[i*.6,1,(i+1)*.6,0],0xb4a389)
          B.use('rock').quad(prev,foot,V(foot.x,foot.y-48,foot.z),V(prev.x,prev.y-48,prev.z),0x78695b,-1,[i*.6,0,(i+1)*.6,4],0x454944)
          prev=foot
        }
      }else{
        block(s,k*(w+.55),1.56,1.23,4.54,1.38,0x364153)
        block(s,k*(w+.55),-.59,1.37,1.17,1.45,0x697589)
        block(s-.74,k*(w+.55),2.96,.18,1.6,.14,0xffd689,-8)
      }
      block(s,(w+.49)*k,1.85,.99,3.72,1.1,0xaca79d)
      B.use('island').quad(pt(s-.57,(w+.47)*k-.28,2.1),pt(s-.57,(w+.47)*k+.28,2.1),pt(s-.57,(w+.47)*k+.28,.12),pt(s-.57,(w+.47)*k-.28,.12))
      const y=3.72+.67*w*.887
      block(s-.63,k*(w*.46),(y+6.02)*.5,.083,y-5.92,.092,0x40434c)
      block(s-.63,k*(w*.46),6.02,1,.58,.13,0x131622,-1)
      for(let j of [-1,1])beam(B,pt(s-.73,k*(w*.46)+j*.22,6.1),pt(s-.73,k*(w*.46),5.88),.095,0x39ff86,-1)
    }
  }
  return mast
}
export function vault(ctx,s,e){
  const {B,S,pt,wide,block}=ctx
  let w=wide(s)+.34
  let a=(q,i,off=0)=>pt(q,(wide(q)+.34-off)*cos(i*PI/14),3.72+(.67*(wide(q)+.34)-off)*sin(i*PI/14))
  if(ctx.path&&branch(s)?.fly){
    // A steel-clad gallery carries the upper roadway across the lake.
    const arch=(q,i)=>pt(q,(wide(q)+1.42)*cos(i*PI/18),3.72+.67*(wide(q)+1.42)*sin(i*PI/18))
    for(let i=0;i<18;i++){
      B.use('vault').quad(arch(s,i),arch(s,i+1),arch(e,i+1),arch(e,i),tint(0xb1c1cb,.7+.24*sin(i*PI/18)),-1,[i*.29,s/6,i*.29+.29,e/6])
      if(s%16===0)beam(B,arch(s,i),arch(s,i+1),.21,0x39485b)
    }
    for(let k of [-1,1]){
      const out=(q,y)=>pt(q,k*(wide(q)+1.42),y)
      B.use('vault').quad(out(s,3.73),out(e,3.73),out(e,-.24),out(s,-.24),0x95a6b7,-1,[s/5,0,e/5,.74],0x3f5468)
      B.use().quad(out(s,-.24),out(e,-.24),pt(e,0,-1.54),pt(s,0,-1.54),0x454757)
      if(s%16===0)block(s,k*(w+1.08),1.76,.32,4.18,.33,0x344257)
      if(s%8===0)beam(B,out(s,3.4),out(s+8,3.4),.145,0xffbd4a,-8)
    }
  }
  const lamp=q=>.54+.27*cos(q*PI/6)
  if(city(s))for(let sign of [-1,1]){
    let a=sign*3.52
    B.use().quad(aPt(s),aPt(e),aPt(e,.22),aPt(s,.22),sign<0?0xff9245:0x80eaff,-8)
    function aPt(q,off=0){return pt(q,a+sign*off,3.72+.67*w*Math.sqrt(1-((a+sign*off)/w)**2)-.134)}
  }
  for(let i=0;i<14;i++){
    B.use('vault').quad(a(s,i),a(s,i+1),a(e,i+1),a(e,i),tint(0x69717c,lamp(s)),-1,[i*.23,s/6,i*.23+.23,e/6],tint(0x69717c,lamp(e)))
    if(s%12===0)B.use().quad(a(s,i,.08),a(s+.19,i,.08),a(s+.19,i+1,.08),a(s,i+1,.08),0x292c32)
  }
  for(let k of [-1,1]){
    let x=k*w
    let z=(wide(e)+.34)*k
    B.use('vault').quad(pt(s,x,3.73),pt(e,z,3.73),pt(e,z,-.1),pt(s,x,-.1),tint(0xf6dca5,lamp(s)),-1,[s/6,0,e/6,.69],tint(0x817464,lamp(e)))
    for(let [y,h,c] of [[.1,.43,0x343642],[.56,.076,0xffbe4c],[1.48,.135,0xbe581d],[3.33,.36,0x181a23],[3.52,.065,0xe49c45]]){
      let d=x*.99-(y===3.52?.03*k:0)
      let u=d+(z-x)*.99
      B.use().quad(pt(s,d,y+h),pt(e,u,y+h),pt(e,u,y),pt(s,d,y),c)
    }
    if(s%12===0){
      let l=k*(w-.46)
      block(s,l,3.98,.32,.19,2.5,0x15151b,-1)
      block(s,l-.04*k,3.85,.345,.105,2.29,0xffe59a,-1)
      S.use('light').quad(pt(s-1.16,l-2.13,5.07),pt(s-1.16,l+2.13,5.07),pt(s-1.16,l+2.13,2.64),pt(s-1.16,l-2.13,2.64))
      block(s,k*(w-.4),.71,.11,.13,.19,0xffdba1,-1)
      if(s%60===0){block(s,k*(w-.15),1.44,.34,1.09,.94,0xc12914);block(s,k*(w-.45),2.54,.13,.62,.68,0x46ee9b,-1)}
    }
  }
}
