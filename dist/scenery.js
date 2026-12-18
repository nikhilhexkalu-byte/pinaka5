import {BoxGeometry,IcosahedronGeometry} from './three.js'
import {V,Batch,mat,tint,rng,clamp,mix} from './engine.js'
import {at as loc,heading as angle,bend,tunnel,bridge,village,total,tunnels,forks,branch,half,altitude,dirt,wet} from './route.js'
import {bayWorld,bayRoad,baySide} from './bay.js'
import {city,ice,canyon,frontier,regionEnd,regionStart} from './route.js'
import {forest,frontierWorld,frontierRoad,frontierSide} from './frontier.js'
import {landscape} from './land.js'
import {surfaceMaterials} from './surfaces.js'
import {nearFall,ravine,cascades} from './cascades.js'
import {highway,highwayMaterials,vault,overpasses,beam} from './highway.js'
const {PI,sin,cos,abs,max,min}=Math
const unit=new BoxGeometry(),rock=new IcosahedronGeometry(1,0),up=V(0,1,0)
const length=64
function build(E,base,last,path){
  const at=(s,x=0,h=0)=>loc(s,x,h,path),heading=s=>angle(s,path),wide=s=>half(s,path)
  const median=(s,k)=>path&&k!==path
  const space=s=>{let f=branch(s);return f?min(s-f.a,f.b-s):-1}
  let rand=rng(base*389+134)
  let B=new Batch(),L=new Batch(),S=new Batch()
  function block(s,x,y,w,h,d,col,t=0,a=0,detail=B){
    let p=at(s,x,y);detail.use().geometry(unit,mat(p.x,p.y,p.z,0,-heading(s)+a),col,t,[w,h,d])
  }
  let ctx={B,L,S,block,pt:at,wide,path,base,last}
  let mast=highway(ctx),night=city(base)
  if(night&&!path)bayRoad(ctx)
  if(frontier(base)&&!path)frontierRoad(ctx)
  function gravelEdge(s,e,k){
    const w=wide(s),v=wide(e)
    // Low wooden rail, reflective trail markers and scattered shale along the shoulder.
    if(s%6===0){
      const x=k*(w+.15)
      block(s,x,.38,.151,.83,.15,0x634634)
      if(s%18===0){
        block(s,x,.90,.14,.25,.15,0xefe7c3)
        block(s,x-.02*k,.92,.16,.095,.159,0xf67325,-1)
      }
    }
    B.use().quad(at(s,k*(w+.1),.44),at(e,k*(v+.1),.44),at(e,k*(v+.1),.61),at(s,k*(w+.1),.61),0x70513b,-1,[0,0,1,1],0x48311b)
    for(let j=0;j<7;j++){
      let h=.022+rand()**3*.102,p=at(s+rand()*2,k*(w-.065-rand()*.88),h*.18)
      L.use().geometry(rock,mat(p.x,p.y,p.z,rand()*.36,rand()*3),tint(0x956c50,.5+rand()*.88),0,[h*1.52,h,h*2.23])
    }
  }
  function lightPool(s,k){
    for(let i=0;i<6;i++){
      let q=s-17+i*2.84,r=q+2.84,v=i/6
      let x=k*(wide(q)-1.92),z=k*(wide(r)-1.92)
      S.use('glint').quad(at(q,x-1.51,.028),at(q,x+1.51,.028),at(r,z+1.51,.028),at(r,z-1.51,.028),0xffb76c,-8,[0,v,1,v+1/6])
    }
  }
  function rail(s,e,k){
    let x=(wide(s)+.09)*k,v=(wide(e)+.09)*k
    for(let [lo,hi,c] of [[.413,.51,0x403e3e],[.51,.62,0xaaa9a1],[.62,.69,0x595452],[.69,.82,0xada9a5]]){
      B.use().quad(at(s,x,lo),at(e,v,lo),at(e,v,hi),at(s,x,hi),c)
    }
    B.quad(at(s,x,.82),at(e,v,.82),at(e,v+.14*k,.82),at(s,x+.14*k,.82),0xd4cbbc)
    if(s%4===0){
      block(s,x+.09*k,.406,.13,.82,.125,0x807e76,0,0,L)
      if(s%12===0){
        block(s,x,.88,.123,.216,.077,0x222023)
        block(s-.055,x,.92,.099,.115,.036,k>0?0xff4729:0xfff1b9,-1)
      }
    }
  }
  function tree(s,x,h,kind){
    let [key,u1,u2,ratio]=[['broad',0,.50,1],['broad',.50,1,1],['pine',.361,1,.64],['pine',0,.36,.36]][kind]
    let y=x<0?-.87:Math.min(2.8,(x-wide(s))*.25)
    let p=at(s,x,y-.32),w=h*ratio*.5
    let tone=tint(0xfff5eb,.73+rand()*.26)
    if(h>4)block(s,x,.155*h,.024*h,.43*h,.024*h,0x4e3925,0,0,L)
    for(let j=0;j<2;j++){
      let a=heading(s)+.27+.18*sin(s)+j*1.57
      let dx=V(cos(a)*w,0,sin(a)*w)
      let q=p.clone().sub(dx),r=p.clone().add(dx)
      B.use(key).quad(q.clone().add(V(0,h,0)),r.clone().add(V(0,h,0)),r,q,tone,-1,[u1+.001,.001,u2-.001,.998],tint(tone,.59))
    }
    if(x<0&&kind<3&&h>4){
      let d=s+4.2
      for(let j=-2;j<2;j++){
        let k=d+2*j,v=(j+2)/4
        S.use('leafshade').quad(at(k,-wide(s),.018),at(k,1,.018),at(k+2,1,.018),at(k+2,-wide(s),.018),0xffffff,-1,[0,v,1,v+.25])
      }
    }
  }
  function clump(s,x,h){
    let p=at(s,x,-.15),a=heading(s)+rand()-.5
    let w=h*1.48,dx=V(cos(a)*w,0,sin(a)*w),q=p.clone().sub(dx),r=p.clone().add(dx)
    L.use('shrub').quad(q.clone().add(V(0,h,0)),r.clone().add(V(0,h,0)),r,q,0xfff2dc,-1,[0,.01,1,.995],0x866d4f)
  }
  function grove(s,l,y,h){
    const a=at(s-13,l,y),b=at(s+13,l,y)
    B.use('grove').quad(a.clone().add(V(0,h,0)),b.clone().add(V(0,h,0)),b,a,0xffeed7,-1,[.005,.005,.995,.997],0x898179)
  }
  function stone(s,x){
    let z=1.2+rand()*2.1,h=.65+rand()*1.8,w=.45+rand()*.8
    let p=at(s,x,.24*h)
    L.use('rock').geometry(rock,mat(p.x,p.y,p.z,.4*rand(),-heading(s)+rand()*.46,.2-rand()),tint(0xcfcac5,.75+.35*rand()),0,[w,h,z])
  }
  function house(s,sign){
    const x=sign*(wide(s)+5.98+rand()*2.3),h=8.8+rand()*7.7,d=3.95+rand()*1.45
    const col=[0xffecc9,0xe9bda0,0xe9e6dd,0xf7c795,0xe0cec3][Math.floor(rand()*5)]
    const centre=at(s,x,-.58),a=heading(s),side=V(cos(a),0,sin(a)),front=V(sin(a),0,-cos(a))
    const corner=(x,z,y)=>centre.clone().addScaledVector(side,x).addScaledVector(front,z).add(V(0,y,0))
    for(let k of [-1,1]){
      let shade=k>0?.91:.69
      B.use('villa').quad(corner(-3,d*k,h),corner(3,d*k,h),corner(3,d*k,0),corner(-3,d*k,0),tint(col,shade),-1,[.015,.01,.985,.995],tint(col,shade*.66))
      B.quad(corner(k*3,-d,h),corner(k*3,d,h),corner(k*3,d,0),corner(k*3,-d,0),tint(col,1.02-.22*k),-1,[.005,.01,.995,.99],tint(col,.7-.18*k))
      let p=corner(k*1.63,0,h+.41)
      B.use().geometry(unit,mat(p.x,p.y,p.z,0,-a,-.302*k),0xa85435,0,[3.6,.245,2*d+.68])
      B.quad(corner(-3,k*d,h),corner(0,k*d,h+1),corner(3,k*d,h),corner(0,k*d,h),tint(col,.63))
    }
    block(s+.2,x+.9,h+.57,.58,1.6,.66,0x976852)
    block(s+.2,x+.9,h+1.4,.83,.15,.87,0x312421)
  }
  function cliff(s,i,k){
    let a=1.6*sin(s*.083)+.84*sin(s*.552)+.36*cos(s*.21)
    let rise=11+7*cos(s*.024)+3*sin(s*.11)+1.2*sin(s*.35)+3*sin(s*.045)
    let h=[-.52,.96+.4*sin(s*.41),max(1,rise*.58),rise+4,rise+7.5+4*sin(s*.042),rise+13][i]
    let x=[.32,1.62,4.44+a*.79,9.45+a,18+a*1.5,31+a*1.6][i]
    return at(s,k*(wide(s)+x),h)
  }
  function slope(s,e,k){
    for(let i=0;i<5;i++){
      let a=cliff(s,i,k),b=cliff(e,i,k),c=cliff(e,i+1,k),d=cliff(s,i+1,k)
      let n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize()
      let light=.84+.24*n.z+.17*n.y+.04*cos(s*.181)
      let shade=[.56,.8,1.04,1.21,1.34,1.29],key=i<3?'rock':'field'
      B.use(key).quad(a,b,c,d,tint(0xffe6c6,light*shade[i]),-1,[s/11,i*.51,e/11,i*.51+.51],tint(0xffebd4,light*shade[i+1]))
    }
    if(s%8===0)stone(s,k*(wide(s)+1.83+rand()*.6))
    if(s%12===0)tree(s,k*(wide(s)+1.4+rand()*2.8),9+rand()*9,rand()>.65?0:2)
    if(s%20===0)grove(s,k*(wide(s)+11.6),6+3*sin(s*.021),19+rand()*10)
    if(s%16===0)tree(s,k*(wide(s)+8.5),14+rand()*13,2)
  }
  function deck(s,e,k){
    let w=wide(s)+.36,w1=wide(e)+.36
    B.use().quad(at(s,w*k,.02),at(e,w1*k,.02),at(e,w1*k,-1.8),at(s,w*k,-1.8),0x706b61)
    B.quad(at(s,w*k,-1.8),at(e,w1*k,-1.8),at(e,0,-1.8),at(s,0,-1.8),0x3d3e48)
    if(s%40===0){
      block(s,k*(w-1.7),-20,1.47,38,3.22,0xb5a79a)
      block(s,k*(w-1.94),-2.39,4,1.71,3.55,0x82776a)
    }
    if(path<0){
      let f=branch(s),a=f.a+(f.a===256?240:256)
      if(s===a||s===a+304){
        let x=k*(w+.96)
        block(s,x,18,1.58,52,2.3,0xddd3c5)
        block(s,x,44.11,1.6,.36,2.4,0xf04429,-1)
        for(let y of [12,37])block(s,x*.5,y,w+1.43,1.9,2.22,0xd6cfc2)
        for(let j=1;j<9;j++)for(let dir of [-1,1]){
          let r=s+dir*(j*7.5+4)
          beam(B,at(s,x,27+j*1.9),at(r,k*(wide(r)+.6),.071),.109,0xede3cd)
        }
      }
    }
  }
  // Grade the land down to the water on both sides of the tunnel and viaduct.
  function bankWidth(q,k){
    const spread=median(q,k)?min(36,max(2,space(q)*.16)):46
    return spread*(.77+.14*sin(.08*q)+.08*cos(.41*q))
  }
  function grade(q,t,high=false){
    return mix(high?18:-.07,-altitude(q,path)-9,t)+t*(1-t)*(7*sin(q*.113)+6*cos(q*.49)+13*cos(t*6+q*.19))
  }
  function forestFloor(q,d,k){
    const t=max(0,(d-3.6)/bankWidth(q,k))
    if(t>.91)return NaN
    const u=Math.floor(t*4)/4
    return mix(grade(q,u),grade(q,u+.25),4*(t-u))
  }
  function shore(s,e,k,depth,high=false){
    function place(q,t){
      let x=wide(q)+depth+t*bankWidth(q,k)
      let h=grade(q,t,high)
      return at(q,k*x,h)
    }
    for(let j=0;j<4;j++){
      let u=j/4,v=u+.25
      B.use(j===0||j===3?'rock':'hill').quad(place(s,u),place(e,u),place(e,v),place(s,v),tint(0xded6b4,.77+.19*cos(.12*s+j)),-1,[s/22,j*.35,e/22,j*.35+.35],0x798974)
    }
    if(s%12===0&&(!median(s,k)||space(s)>135)){
      let pt=place(s,.33)
      grove(s,k*(wide(s)+depth+5.4),pt.y-altitude(s,path)-2,9+rand()*7)
    }
  }
  function face(s,e,k,town,into){
    let a=wide(s),b=wide(e),x=k*a,v=k*b
    let depth=town?22:3.6
    if(into)depth=min(depth,max(.4,space(s)*.078))
    B.use(town?'vault':'field').quad(at(s,x,-.036),at(e,v,-.036),at(e,v+k*depth,-.1),at(s,x+k*depth,-.1),town?0xb3a998:0xa18f62,-1,[s/4,0,e/4,depth/4],0x746f5b)
    shore(s,e,k,depth)
    if(town){
      if(s%12===0&&(k===1||s%36!==0))house(s,k)
      if(s%12===6)tree(s,k*(a+1.84),7.94,3)
      if(s%24===0)grove(s,k*(a+16),2,14)
    }else{
      if((s%44===16||s%76===32)&&(!into||space(s)>92))
        tree(s,k*(a+1.92+rand()*.74),6.5+rand()*5.8,s%76===32?3:rand()>.46?0:1)
      if(s%14===8)tree(s,k*(a+1.5),2.28+rand()*1.9,0)
      if(s%10===0&&sin(s*.021)<-.18)tree(s,k*(a+2.17),6.4+rand()*6,rand()>.65?2:3)
    }
  }
  function abutment(s,e,k,f){
    const cold=ice(s),dry=canyon(s),d=min(125,(f.b-f.a)*.18)
    const shape=(q,j)=>{
      const z=clamp(1-min(q-f.a,f.b-q)/d,0,1),weight=z*z*(3-2*z)
      const height=altitude(q,path)
      const peak=k>0?18.3:4.2
      const grain=1.23*cos(.33*q+.4*j)+2.7*sin(.13*q+.21*j)
      let h=[-.38,-.57,peak*.58+grain*.63,peak+grain,peak*.72+grain,-height-6][j]
      let x=[.28,3,8,16+grain,31+grain*2,57+grain*2][j]
      return at(q,k*(wide(q)+x),mix(-height-6,h,weight))
    }
    for(let j=0;j<5;j++){
      const col=cold?0xc4deff:dry?0xda905f:0xa6a68d
      B.use(j<3?'rock':'hill').quad(shape(s,j),shape(e,j),shape(e,j+1),shape(s,j+1),tint(col,.69+.12*sin(s*.47+j)),-1,[s/12,j*.41,e/12,j*.41+.41],col)
    }
    if(s%6===0&&space(s)<d*.6&&!dry){
      const root=shape(s,2)
      grove(s,k*(wide(s)+8),root.y-altitude(s,path)-3.6,14+rand()*9)
    }
  }
  for(let s=base;s<last;s+=2){
    const e=s+2,w=wide(s),v=wide(e),inside=tunnel(s,path),town=village(s,path),open=bridge(s,path)
    const gravel=dirt(s,path),puddle=wet(s+1,path)
    let fly=!path&&overpasses.some(a=>abs(s-a)<9)
    function lit(q,x,W){
      let shade=(1-.29*(x/W)**4)
      if(gravel)return tint(0xffeed7,shade*(1.09+.102*sin(q*.22+x*.27)+.075*cos(q*.073)+.07*cos(q*.57)))
      if(inside)return tint(0xffe1b1,(.528+.29*cos(q*PI/6)+.092*sin(x*.72))*shade)
      if(fly)return tint(0xbcc6e2,.59*shade)
      return tint(0xffebd8,shade*(1.013+.083*sin(q*.21)+.033*cos(q*.76)+.043*cos(q*.39+x*.56)+.083*sin(q*.227-x*.41)))
    }
    const tiles=path?4:6
    for(let j=0;j<=tiles;j++){
      let m=j*2/tiles-1,x=m*w,u=m*v
      let n=B.use(gravel?'dirt':puddle?'wet':'road').p(at(s,x),up,gravel?[m*.5+.5,-s/14]:[x/9,-s/9],lit(s,x,w),puddle?-9-wet(s,path):-1)
      B.p(at(e,u),up,gravel?[m*.5+.5,-e/14]:[u/9,-e/9],lit(e,u,v),puddle?-9-wet(e,path):-1)
      if(j)B.tri(n-2,n-1,n,n-1,n+1,n)
    }
    function stripe(x,u,size,col){
      if(gravel)return
      B.use().quad(at(s,x-size,.012),at(e,u-size,.012),at(e,u+size,.012),at(s,x+size,.012),col)
    }
    for(let k of [-1,1]){
      let x=w*k,u=v*k,inner=median(s,k)
      stripe(k*.112,k*.112,.051,inside?0xb98f4d:0xefbd55)
      stripe(x-.53*k,u-.53*k,.077,inside?0xd5b77c:0xe4ded2)
      if(!path&&s%10<4){
        stripe(k*4.22,k*4.22,.085,0xf4eedd)
        if(min(w,v)>9.57)stripe(k*8.41,k*8.41,.075,0xe8e2d6)
      }
      if(!gravel)B.use().quad(at(s,x-.06*k,.042),at(e,u-.06*k,.042),at(e,u+.38*k,.042),at(s,x+.38*k,.042),inside?0x665445:0x9d9587)
      if(inside&&!(path&&branch(s)?.fly))continue
      if(path&&branch(s)?.fly){
        const f=branch(s),outer=k===path,high=f.lift[path<0?0:1]>0
        const ink=high?0xffbd4a:0x51f7e3
        if(outer){
          const falls=nearFall(s,path,k)
          if(falls)ravine(ctx,falls,s,e,tree,grove)
          if(!city(s)&&space(s)<min(127,(f.b-f.a)*.18+2))abutment(s,e,k,f)
        }
        const edge=(q,off,h)=>at(q,k*(wide(q)+off),h)
        const skin=(x,y,u,z,c,t=0)=>B.use().quad(edge(s,x,y),edge(e,x,y),edge(e,u,z),edge(s,u,z),c,t)
        skin(.32,-.02,.32,-1.16,0x9d9c91)
        skin(.32,-1.16,-.83,-1.54,0x676871)
        skin(-.83,-1.54,-w,-1.54,0x444554)
        skin(.331,-.38,.331,-.24,ink,-8)
        if(!inside&&(outer||space(s)>11)){
          skin(-.02,.02,.18,.8,0x979799)
          skin(.18,.8,.41,.8,0xdad7c9)
          skin(.41,.8,.41,-.01,0x555a67)
          skin(.154,.78,.117,.69,ink,-8)
          if(s%8===0)block(s,x+k*.19,.9,.087,.35,.113,ink,-8)
          if(outer&&s%32===0){
            mast(s,k)
            if(puddle)lightPool(s,k)
          }
          if(s%12===0&&abs(bend(s,path))>.003&&bend(s,path)*k<0){
            block(s,x+k*.19,1.43,.08,1.12,.08,0x464b50)
            B.use('arrow').quad(at(s,x+k*.73,2.61),at(s,x-k*.35,2.61),at(s,x-k*.35,1.53),at(s,x+k*.73,1.53))
          }
        }
        if(k>0&&s%32===0&&space(s)>24){
          let clear=true
          for(let i=-24;i<=24;i+=2){
            let b=loc(s+i,0,0,-path),a=at(s)
            if(high&&Math.hypot(a.x-b.x,a.z-b.z)<14)clear=false
          }
          if(clear){
            block(s,0,-26,2.35,48.7,3.31,0x878889)
            block(s,0,-1.84,w*1.75,.96,3.71,0xb2aca0)
            for(let side of [-1,1])beam(B,at(s,0,-6.4),at(s,side*w*.69,-1.92),.91,0x8f8d8d)
          }
        }
        if(!gravel&&w>5.22&&s%8<4)stripe(k*3.29,k*3.29,.07,0xeceae9)
        continue
      }
      if(frontier(s)){frontierSide(ctx,s,e,k);continue}
      if(night){baySide(ctx,s,e,k);continue}
      if(gravel)gravelEdge(s,e,k)
      else if(!inner||space(s)>=10)rail(s,e,k)
      if(open){deck(s,e,k);if(s%36===0){mast(s,k);if(puddle)lightPool(s,k)}continue}
      if(inner&&space(s)<72){
        B.use('field').quad(at(s,x,-.06),at(e,u,-.06),at(e,u+k*8,-.5),at(s,x+k*8,-.5),0x8c854e)
        if(space(s)>10) {
          B.use('hill').quad(at(s,x+k*8,-.5),at(e,u+k*8,-.5),at(e,u+k*9,-altitude(e,path)-5),at(s,x+k*9,-altitude(s,path)-5),0x73684f,-1,[s/9,0,e/9,3],0x41443c)
          if(s%4===0&&space(s)>28)clump(s,x+k*1.12,.58+rand()*.63)
        }
        if(path===1&&space(s)===10){
          block(s,x,.5,.86,1,1.19,0xe5ad3e)
          B.use('island').quad(at(s-.69,x-.42,1.78),at(s-.69,x+.42,1.78),at(s-.69,x+.42,.035),at(s-.69,x-.42,.035))
        }
        continue
      }
      const waterfall=nearFall(s,path,k)
      if(waterfall){
        ravine(ctx,waterfall,s,e,tree,grove)
        if(s%16===0)stone(s,x+k*1.35)
        if(s%6===0)clump(s,x+k*.64,.62+rand()*.63)
        continue
      }
      const uphill=!town&&k>0&&(path>=0||space(s)>146&&s>3400&&s<4360)
      if(!town&&s%4===0&&(!inner||space(s)>121)){
        forest(ctx,s,k,false,uphill?(q,d)=>Math.min(14,d*.64):(q,d)=>forestFloor(q,d,k))
      }
      if(uphill)slope(s,e,k)
      else face(s,e,k,town,inner)
      if(!town){
        if(s%4===0)clump(s,x+k*.67,.61+rand()*.5)
        if(rand()>.65)clump(s+.83,x+k*.69,.45+rand()*.39)
        if(uphill&&sin(s*.045)>-.3){
          let a=x+k*.38,b=u+k*.38,h=1.31
          B.use('masonry').quad(at(s,a,h),at(e,b,h),at(e,b,-.08),at(s,a,-.08),0xe6ccac,-1,[s/3,0,e/3,.48],0x736555)
          B.use().quad(at(s,a,h),at(e,b,h),at(e,b+.32*k,h),at(s,a+.32*k,h),0xbaa58d)
        }
      }
      if(!gravel&&(!path&&s%32===20||town&&s%24===8||path&&puddle&&s%32===12)){
        mast(s,k)
        if(puddle>.28)lightPool(s,k)
      }
      if(s%10===0&&abs(bend(s,path))>.0065&&bend(s,path)*k<0){
        let X=x+k*.58
        block(s,X,.835,.083,1.72,.083,0x76716c)
        B.use('arrow').quad(at(s,X+k*.54,2.78),at(s,X-k*.54,2.78),at(s,X-k*.54,1.7),at(s,X+k*.54,1.7))
      }
    }
    if(inside){
      vault(ctx,s,e)
      if(branch(s)?.fly)continue
      let lo=wide(s)+11
      B.use('rock').quad(at(s,-lo,18),at(e,-lo,18),at(e,lo,18),at(s,lo,18),0x978974,-1,[s/11,0,e/11,3])
      for(let k of [-1,1]){
        shore(s,e,k,11,true)
        if(s%12===0)grove(s,k*(6+rand()*7),16,13+rand()*12)
      }
    }
    if((s>=0&&s<=52||s>=6722&&s<=6748)&&s%12===4){
      for(let k of [-1,1]){
        let x=k*(w+.52)
        block(s+.05,x,.94,.09,1.8,.084,0x25252a)
        B.use('flag').quad(at(s,x-.43,5.87),at(s,x+.43,5.87),at(s,x+.43,1.25),at(s,x-.43,1.25))
      }
    }
    if((s>=0&&s<=18||s>=6720&&s<=6738&&!gravel||s>=9600&&s<=9618||frontier(s)&&s-regionStart(s)>=0&&s-regionStart(s)<19)&&s%8===0){
      for(let k of [-1,1]){
        let l=k*2.13,q=s+(k===1?-2.64:.76)
        B.use().quad(at(q,l-1.43,.022),at(q,l+1.43,.022),at(q+.161,l+1.43,.022),at(q+.161,l-1.43,.022),0xe0d4bb)
        for(let j of [-1,1])B.quad(at(q,l+j*1.43,.021),at(q,l+j*1.3,.021),at(q+.88,l+j*1.3,.021),at(q+.88,l+j*1.43,.021),0xe0d4bb)
      }
    }
  }
  return {main:E.upload(B,true),detail:E.upload(L,true),shadows:E.upload(S,true)}
}
function chunk(E,id){
  let a=id*length,b=a+length,cuts=[a,...forks.flatMap(f=>[f.a,f.b]).filter(s=>s>a&&s<b),b],list=[]
  for(let j=0;j<cuts.length-1;j++){
    for(let p of branch(cuts[j])?[-1,1]:[0])list.push({path:p,...build(E,cuts[j],cuts[j+1],p)})
  }
  return list
}
export function scene(E){
  highwayMaterials(E);surfaceMaterials(E)
  const cache=new Map()
  let bay=null,land=null,falls=null,sand=null,frost=null
  const load=i=>{if(!cache.has(i))cache.set(i,chunk(E,i));return cache.get(i)}
  return (s,eye,orbit,sim,time=0,path=0,mirror=false,storm=0)=>{
    const metro=city(s)
    if((metro||city(s+490)||city(s-276))&&!bay)bay=bayWorld(E)
    if(canyon(s)&&!sand)sand=frontierWorld(E,false)
    if(ice(s)&&!frost)frost=frontierWorld(E,true)
    if(!metro&&!frontier(s)&&!land){land=landscape(E);falls=cascades(E)}
    const i=Math.floor(s/length),list=[],a=max(-3,i-(orbit?(mirror?2:4):1)),b=min(Math.floor(27200/length)+4,i+(mirror?2:sim?4:6))
    for(let [n,models] of cache)if(n<i-5||n>i+8){
      for(let m of models){E.release(m.main);E.release(m.detail);E.release(m.shadows)}
      cache.delete(n)
    }
    for(let n=a;n<=b;n++)for(let m of load(n)){
      let near=Math.abs(n-i)<(sim?2:3)&&(!path||!m.path||m.path===path)
      if((mirror||sim&&n>i+2)&&path*m.path===-1&&!branch(s)?.fly)continue
      E.draw(m.main)
      if(near){if(!mirror)E.draw(m.detail);list.push(m)}
    }
    if(!tunnel(s,path)||orbit||!tunnel(s+114,path)||!tunnel(s-16,path)){
      if(frontier(s))(ice(s)?frost:sand)(s,eye,time)
      else if(metro)bay(s,eye,time,mirror,orbit)
      else land(s,eye,time,mirror,storm)
    }
    if(!metro&&!frontier(s))falls(s,path,eye,time,mirror)
    for(let m of list)E.draw(m.shadows)
  }
}
