import {gpRead,gpAt} from './porto.js'
import {V,mat,mix,clamp} from './engine.js'
const {sin,cos,min,max,abs}=Math
export const total=8000,sector=1600,harbor=9600,bayEnd=12800
export const mesa=14400,mesaEnd=19200,polar=20800,polarEnd=27200
export const city=s=>s>=harbor-512&&s<mesa-512
export const canyon=s=>s>=mesa-512&&s<polar-512
export const ice=s=>s>=polar-512
export const frontier=s=>s>=mesa-512
export const regionStart=s=>ice(s)?polar:canyon(s)?mesa:city(s)?harbor:0
export const regionEnd=s=>ice(s)?polarEnd:canyon(s)?mesaEnd:city(s)?bayEnd:total
export const railStops=[462,854,1348,2100,2408,2914]
export const world={id:'interstate',name:'Crown Coast',start:0,path:0,end:polarEnd,world:true}
export const district=s=>s<6608?'Alpine Run':s<8000?'Cascata':s<9088?'Coast Link':s<13888?'Eclipse Bay':s<20288?'Red Mesa':'Polar Run'
export const trainX=(time,d)=>((time*29+d*.8)%464)-180
export const stages=[
 {id:'alpine',name:'Alpine',start:0,path:0},
 {id:'dirt',name:'Dirt Pass',start:6720,path:-1},
 {id:'rain',name:'Rain Run',start:6720,path:1},
 {id:'eclipse',name:'Eclipse',start:harbor,path:0,end:bayEnd},
 {id:'mesa',name:'Red Mesa',start:mesa,path:0,end:mesaEnd},
 {id:'polar',name:'Polar Run',start:polar,path:0,end:polarEnd}
]
export const forks=[
 {a:256,b:1296,span:38,left:'Lago Blu',right:'Monte Alto',lift:[-6,10],fly:true},
 {a:1776,b:2832,span:76,left:'Porto',right:'Val Verde',lift:[-15,6]},
 {a:3376,b:4544,span:68,left:'San Luca',right:'Panorama',lift:[-8,18]},
 {a:5056,b:6080,span:51,left:'Viadotto',right:'Bellavista',lift:[-10,11]},
 {a:6608,b:7824,span:68,left:'Dirt Pass',right:'Rain Run',lift:[6,-6]},
 {a:8176,b:8752,span:25,left:'Falls Way',right:'Bay Link',lift:[11,-4],fly:true},
 {a:10976,b:11632,span:29,left:'Marina',right:'Skyway',lift:[-3,11],fly:true},
 {a:12960,b:13536,span:23,left:'West Port',right:'Jetty',lift:[11,-3],fly:true},
 {a:14704,b:15728,span:41,left:'Dust Trail',right:'High Pass',lift:[-4,14],fly:true},
 {a:17472,b:18464,span:35,left:'Mesa Ridge',right:'Quarry',lift:[11,-5],fly:true},
 {a:19360,b:19936,span:22,left:'North Cut',right:'Ice Link',lift:[-4,12],fly:true},
 {a:21104,b:22016,span:33,left:'Glacier',right:'Wind Road',lift:[11,-5],fly:true},
 {a:22736,b:23744,span:35,left:'Ice Shelf',right:'Sky Lift',lift:[-5,14],fly:true},
 {a:25312,b:26688,span:55,left:'Frost Lake',right:'Summit',lift:[-6,13],fly:true}
]
export const tunnels=[[624,832,1],[8816,9360,0],[13632,14160,0],[20016,20592,0],[1392,1552,0],[2080,2448,1],[2976,3152,0],[3632,4048,-1],[4256,4352,1],[5376,5680,1],[harbor+976,harbor+1312,0],[harbor+2160,harbor+2336,0],[mesa+2288,mesa+2464,0],[polar+1328,polar+1552,0],[polar+3792,polar+4104,0]]
export const branch=s=>forks.find(f=>s>=f.a&&s<f.b),nextFork=s=>forks.find(f=>s<f.a)
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
export const fade=(s,a,b,r)=>ease(min((s-a)/r,(b-s)/r))
export function half(s,p=0){
 if(p===2)return 9.8
 let f=branch(s)
 if(p)return 4.6+(f?(f.fly?1.61:1.02)*fade(s,f.a,f.b,108):0)
 if(s>=8000){
   const link=forks.find(r=>r.fly&&s>=r.a-180&&s<=r.b+180)
   const outside=ice(s)||canyon(s)?8.84+1.28*cos(s*.0053)+.77*sin(s*.0081):city(s)?9.3+3.87*(fade(s,harbor+432,harbor+944,96)+fade(s,harbor+1360,harbor+2016,94)+fade(s,harbor+2500,bayEnd+160,148)):9.2+4.06*fade(s,7824,8064,80)
   if(link){const ramp=9.2+3.95*fade(s,link.a-158,link.a,67)+3.95*fade(s,link.b,link.b+162,72);return mix(outside,ramp,fade(s,link.a-180,link.b+180,58))}
   for(const end of [9088,13888,20288])if(abs(s-end)<216)return mix(outside,9.2,fade(s,end-216,end+216,90))
 }
 if(frontier(s))return 8.84+1.28*cos(s*.0053)+.77*sin(s*.0081)
 if(city(s))return 9.3+3.87*(fade(s,harbor+432,harbor+944,96)+fade(s,harbor+1360,harbor+2016,94)+fade(s,harbor+2500,bayEnd+160,148))
 return 9.2+4.06*(fade(s,0,224,65)+fade(s,1552,1776,63)+fade(s,3168,3360,68)+fade(s,4544,5056,93)+fade(s,6080,6608,88)+fade(s,7824,8064,80))
}
export const dirt=(s,p)=>p!==2&&(p===-1&&s>=6640&&s<7800||canyon(s)&&s>=mesa-80&&p!==1&&(s<mesa+1520||s>=mesa+2688&&s<mesa+3968))
// Driven by position, so stopping, reversing, and replaying keep weather consistent.
export function rain(s,p=0){
 if(p===2||tunnel(s,p))return 0
 if(s>=8000&&s<8816)return fade(s,8000,8816,148)
 if(city(s))return .83*fade(s,harbor+1360,harbor+2150,152)
 const intensity=Math.max(
   .91*fade(s,823,1365,127), .78*fade(s,2272,3000,173),
   fade(s,4378,5120,173), p>0?fade(s,6580,7824,95):0)
 if(!intensity||tunnel(s,p))return 0
 let roof=1
 for(let [a,b,k] of tunnels)if(p===k)roof=Math.min(roof,ease((Math.max(a-s,s-b))/19))
 return intensity*roof
}
export function wet(s,p=0){
 if(p===2||tunnel(s,p)||dirt(s,p))return 0
 if(s>=8000&&s<8816)return fade(s,8000,8816,105)
 if(ice(s))return .71+.19*sin(s*.008)
 if(city(s))return 1-.92*Math.max(fade(s,harbor+923,harbor+1365,51),fade(s,harbor+2108,harbor+2388,51))
 return Math.max(fade(s,776,1392,82),fade(s,2224,2976,104),fade(s,4352,5200,135),p>0?fade(s,6608,7824,88):0)
}
export const limit=(s,p=0)=>half(s,p)-1.18
export const tunnel=(s,p=0)=>tunnels.some(([a,b,k])=>k===p&&s>=a&&s<b)
export const shadow=(s,p=0)=>tunnels.reduce((v,[a,b,k])=>k!==p?v:v*(1-.6*fade(s,a-3,b+3,13)),1)
export const village=(s,p=0)=>!p?s>=4560&&s<4816:p<0?(s>=1920&&s<2624)||(s>=4136&&s<4344):(s>=5760&&s<5976)||(s>=2616&&s<2688)
export const bridge=(s,p=0)=>p<0&&((s>=352&&s<1168)||(s>=5200&&s<5920))||p>0&&s>=3680&&s<4136||!p&&s>=4816&&s<5040
export const zone=(s,p=0)=>p&&branch(s)?.fly?(p===1?branch(s).right:branch(s).left):tunnel(s,p)?(city(s)?'Underground':'Galleria'):canyon(s)?(['Sunset Arch','Dust Bowl','Quarry','Copper Bend'][clamp(Math.floor((s-mesa)/1200),0,3)]):ice(s)?(['Frost Lake','Wind Farm','Blue Gorge','Ice Ridge'][clamp(Math.floor((s-polar)/1600),0,3)]):city(s)?(s<harbor+560?'Halo Bridge':s<harbor+1460?'Marina':s<harbor+2040?'Neon Mile':s<harbor+2500?'East Rail':'Skyline Bay'):p?(p<0?branch(s)?.left:branch(s)?.right)||'Autostrada':s<1300?'Riviera':s<3200?'Costa Verde':s<4550?'Dolomiti':s<6080?'Monte Rosa':s<6608?'Valle d’Oro':'Cascata'
function cityAxis(d){
 return -36*(1-cos(d/112))+34*(1-cos(d/76))+21*(1-cos(d/58))*(.13+.87*fade(d,150,3340,346))
}
function winding(d,cold){
 return (1-cos(d/149))*71*(cold?1.21:1)-(1-cos(d/86))*31+(1-cos(d/52))*12*fade(d,100,6880,265)+fade(d,282,6810,387)*(19*sin(d/68)+8*cos(d/(cold?48:43))+11*sin(d/(cold?102:38)))
}
// Crossfade the position and grade, not the rendered images. Each region
// change is inside a connected, lit tunnel on the same road surface.
const alpineAxis=s=>41*sin((s-88)/133)+30*sin((s+148)/90)+17*sin((s-42)/65)+10*cos((s+3)/54)
const mountainY=s=>24.5+5.8*cos((s+50)/162)+3.2*cos(s/103)+5*sin(s/347-.34)
const bayY=d=>15.05+3.2*cos(d/153)+2.8*cos(d/98)-9*fade(d,815,1424,175)-6*fade(d,2068,2440,130)
const wildY=t=>26+7*sin(t/191)+4*cos(t/91)+3.6*cos(t/69)+2*cos(t/49)
function link(s,vertical){
 const axes=vertical?[mountainY,bayY,wildY,wildY]:[alpineAxis,cityAxis,d=>winding(d,false),d=>winding(d,true)]
 const starts=[0,harbor,mesa,polar]
 let i=s<total?0:s<bayEnd?1:s<mesaEnd?2:3
 if(i===0||s>=starts[i]-80)return axes[i](s-starts[i])
 const d=starts[i]-s
 return mix(axes[i-1](s-starts[i-1]),axes[i](-d),ease((1520-d)/1440))
}
const base=s=>link(s,false)
// Parallel reference lines match the parent lane at both ends of every fork.
const axes=[]
for(let p=-1;p<=1;p++){
 let a=[]
 for(let s=-400;s<=polarEnd+1500;s++){
  let yaw=Math.atan((base(s+1)-base(s-1))/2),f=branch(s)
  let x=base(s)+p*4.6*cos(yaw),z=-s+p*4.6*sin(yaw),y=link(s,true)
  if(canyon(s)&&dirt(s,p)){
    const t=s-mesa
    y+=(.084*sin(t*.26)+.041*sin(.49*t))*fade(t,-80,4800,48)*(f?fade(s,f.a,f.b,32):min(1,...forks.filter(r=>r.a>=mesa).map(r=>min(abs(s-r.a),abs(s-r.b))/32)))
  }
  if(p&&f?.fly){
   const q=(s-f.a)/(f.b-f.a),e=fade(q,0,1,.20)
   // The two decks exchange sides twice. Both return to the main carriageway.
   x+=p*e*f.span*(.07+.93*cos(2*Math.PI*q))
   y+=e*(f.lift[p<0?0:1]+1.15*sin(4*Math.PI*q))
  }else if(p&&f){
   let q=(s-f.a)/(f.b-f.a)
   x+=p*fade(s,f.a,f.b,275)*(f.span+13*sin(q*16+p*.43)+7*cos(q*21))
   y+=fade(s,f.a,f.b,295)*(f.lift[p<0?0:1]+2.9*sin(q*14+p))
  }
  if(p<0&&f?.a===6608){
    let b=fade(s,6640,7800,57)
    y+=b*(.18*sin(s*.22)+.073*cos(s*.46)+.021*sin(s*.78))
    x+=b*(2.4*sin(s*.057)+.95*cos(s*.079))
  }
  a.push({x,y:max(7,y),z})
 }
 for(let i=1;i<a.length-1;i++){
  let r=a[i-1],v=a[i],b=a[i+1]
  v.h=Math.atan2(b.x-r.x,r.z-b.z)
  v.dx=cos(v.h);v.dz=sin(v.h);v.len=.5*Math.hypot(b.x-r.x,r.z-b.z)
 }
 for(let i=2;i<a.length-2;i++)a[i].curve=(a[i+1].h-a[i-1].h)*.5/a[i].len
 axes.push(a)
}
function read(s,p,k){if(p===2)return gpRead(s,k);let n=Math.floor(s),i=n+400,a=axes[p+1];return mix(a[i][k],a[i+1][k],s-n)}
export const heading=(s,p=0)=>read(s,p,'h'),altitude=(s,p=0)=>read(s,p,'y'),bend=(s,p=0)=>read(s,p,'curve')
export const stride=(s,l,p=0)=>read(s,p,'len')*(1-l*bend(s,p))
export function at(s,l=0,h=0,p=0){
 if(p===2)return gpAt(s,l,h)
 let n=Math.floor(s),i=n+400,a=axes[p+1],v=a[i],w=a[i+1],f=s-n
 return V(mix(v.x,w.x,f)+mix(v.dx,w.dx,f)*l,mix(v.y,w.y,f)+h,mix(v.z,w.z,f)+mix(v.dz,w.dz,f)*l)
}
export function pose(s,l,dir=0,p=0){
 let v=at(s,l,.009,p),grade=Math.atan2(altitude(s+1,p)-altitude(s-1,p),2*stride(s,l,p))
 return mat(v.x,v.y,v.z,grade,-heading(s,p)).multiply(mat(0,0,0,0,-dir))
}
export function transfer(c){
 let f=branch(c.s)
 if(!c.path&&f){
  c.path=c.l<0?-1:1;c.l-=4.6*c.path
  c.l=clamp(c.l,-limit(c.s,c.path),limit(c.s,c.path));c.target=1.96
 }else if(c.path&&!f){c.l+=4.6*c.path;c.path=0;c.target=c.l}
}
export const adjacent=(a,b)=>a.path===b.path||(!a.path||!b.path)&&abs(a.s-b.s)<5
export const separation=(a,b)=>a.l-b.l+4.6*(a.path-b.path)
