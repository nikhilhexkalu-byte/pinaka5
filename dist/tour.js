import {stages,branch,total,tunnel,forks,adjacent,separation} from './route.js'
import {clamp,rng} from './engine.js'
import {impact} from './traffic.js'
const {abs,min,max,round,floor}=Math
const order=[4,3,0,1,2,5]
export const maps=order.map(i=>stages[[3,4,5,2,1,0][i]])
export const names=order.map(i=>['Eclipse Bay','Red Mesa','Polar Run','Rain Run','Dirt Pass','Alpine Run'][i])
export const finishes=order.map(i=>[['Solar flare',0xff6c0d],['Cactus lime',0xc1ee1c],['Ice blue',0x6de4ff],['Ultraviolet',0x993dff],['Rose alloy',0xf6489a],['Champagne',0xf5d088]][i])
export const km=route=>(((route.end||total)-route.start)/1000).toFixed(2)+' km'
export const eventTypes={gates:'Gate rush',jump:'Stunt run',speed:'Speed traps',rush:'Overtime',clean:'Safe delivery',pace:'Time trial',drift:'Drift distance',avoid:'Roadblocks',boost:'Nitro run',duel:'Rival duel',pack:'Road race',pass:'Close calls',draft:'Slipstream'}
// Targets are ordered from one to three stars. A duel uses winning margin in seconds.
const chapters=[
 [
 ['gates','Neon Circuit',[7,11,14],15],
 ['speed','Camera Flash',[5,8,10],10,180],
 ['draft','In the Wake',[185,450,950]],
 ['rush','Borrowed Time',[0,10,18],12,4,26],
 ['avoid','Night Shift',[16,17,18],18],
 ['duel','Midnight King',[0,5,12],'Kairo']
 ],[
 ['jump','Skyline Leap',[2,4,6],7],
 ['drift','Sidewinder',[65,155,290]],
 ['avoid','Rockfall',[16,20,23],23],
 ['boost','Heatwave',[490,895,1380]],
 ['gates','Split Canyon',[10,16,21],23],
 ['duel','Dust Devil',[0,8,17],'Petra']
 ],[
 ['speed','White Lightning',[8,12,15],16,175],
 ['gates','Northern Lights',[12,19,24],27],
 ['jump','Snow Flight',[3,6,9],10],
 ['rush','Polar Express',[0,19,42],21,6,51],
 ['clean','Frozen Freight',[63,81,95]],
 ['duel','Glacier Queen',[0,10,22],'Eira']
 ],[
 ['rush','Against the Rain',[0,4,7],7,3,10],
 ['clean','Glass Courier',[75,89,98]],
 ['pass','Spray Line',[3,6,9]],
 ['pace','Cloudburst',[30,26,22]],
 ['gates','Water Veil',[5,7,8],8],
 ['duel','Thunderhead',[0,3,6],'Indra']
 ],[
 ['drift','Gravel Slide',[20,55,105]],
 ['jump','Cliffhanger',[1,2,3],3],
 ['gates','Trail Marks',[4,6,8],9],
 ['avoid','Loose Stones',[6,8,9],9],
 ['pack','Rally Cross',[4,2,1]],
 ['duel','Trailblazer',[0,3,7],'Rei']
 ],[
 ['pack','Grand Traverse',[4,2,1]],
 ['boost','Full Throttle',[850,1600,2450]],
 ['speed','Mountain Radar',[10,16,21],23,173],
 ['gates','Twin Paths',[14,23,29],32],
 ['pace','Summit Attack',[179,150,130]],
 ['duel','Crown of the Alps',[0,12,26],'Aero']
 ]]
export const events=order.map((tuning,i)=>{
 const sequence=maps[i].id==='dirt'?[2,0,1,3,4,5]:[0,1,2,3,4,5]
 return sequence.map((slot,j)=>{
   const [type,title,targets,count,value,bank]=chapters[tuning][slot]
   return {key:maps[i].id+'-'+type,type,title,targets,count,value,bank,i,j,track:maps[i],label:eventTypes[type],seed:tuning*313+slot*37,rivalPace:58+tuning}
 })
})
export const requirements=[0,0,0,1,2,3]
export const completed=(p,i)=>events[i].filter(e=>p.stars[e.key]>0).length
export const score=(p,i)=>events[i].reduce((v,e)=>v+(p.stars[e.key]||0),0)
export const available=(p,e)=>completed(p,e.i)>=requirements[e.j]
export function nextEvent(p,e){
 const a=events.flat(),i=a.indexOf(e),list=[...a.slice(i+1),...a.slice(0,i)]
 return list.find(x=>available(p,x)&&!p.stars[x.key])||list.find(x=>available(p,x)&&p.stars[x.key]<3)||list[0]
}
export function profileData(){
 const p={stars:{},best:{},distance:0,wing:true,plan:forks.map(()=>0)}
 try{
   let v=JSON.parse(localStorage.veloraTour||'{}')
   for(const e of events.flat()){
     const n=v.stars?.[e.key],b=v.best?.[e.key]
     if(Number.isInteger(n)&&n>=0&&n<=3)p.stars[e.key]=n
     if(Number.isFinite(b)&&b>=0)p.best[e.key]=b
   }
   if(Number.isFinite(v.distance))p.distance=v.distance
   p.wing=v.wing!==false
   p.plan=p.plan.map((_,i)=>[-1,1].includes(v.plan?.[i])?v.plan[i]:0)
 }catch{}
 return p
}
export function saveTour(p){try{localStorage.veloraTour=JSON.stringify(p);return true}catch{return false}}
const ordinal=n=>['','1st','2nd','3rd','4th','5th','6th','7th'][n]||n
export function unit(type,n){
 if(['drift','boost','draft'].includes(type))return floor(n)+' m'
 if(type==='clean')return floor(n)+'%'
 if(type==='pack')return ordinal(n)
 if(['duel','pace','rush'].includes(type))return type==='duel'&&!n?'Win':round(n*10)/10+' s'
 return String(floor(n))
}
export function brief(e){
 const n=e.targets[0]
 switch(e.type){
  case 'gates':return 'Drive through '+n+' of '+e.count+' cyan gates before the finish.'
  case 'jump':return 'Land '+n+(n===1?' jump':' jumps')+' using the orange ramps above 75 km/h.'
  case 'speed':return 'Cross '+n+' radars at '+e.value+' km/h or faster.'
  case 'rush':return 'Beat the countdown. Each green gate adds '+e.value+' seconds.'
  case 'pace':return 'Finish within '+n+' seconds.'
  case 'clean':return 'Crosswinds! Deliver within '+(e.track.id==='polar'?210:39)+' s with at least '+n+'% cargo intact.'
  case 'drift':return 'Drift for '+n+' m. Hold drift and steer above 50 km/h.'
  case 'avoid':return 'Dodge '+n+' of '+e.count+' striped barricades.'
  case 'boost':return 'Cover '+n+' m with nitro. Blue pads refill your tank.'
  case 'draft':return 'Follow within 20 m of a rival for '+n+' m above 60 km/h.'
  case 'pass':return 'Make '+n+' close '+(n===1?'pass':'passes')+' by oncoming cars above 50 km/h.'
  case 'duel':return 'Beat '+e.count+' head-to-head to unlock '+finishes[e.i][0]+' paint.'
  case 'pack':return 'Finish '+ordinal(n)+' or better in a seven-car race.'
 }
}
const hasObjects=['gates','rush','speed','avoid','jump']
function layout(r,e,level){
 const seed=143+level*97+(e?e.seed:55)
 const rand=rng(seed),list=[],len=r.end-r.startAt,qty=e?e.count:floor(len/155)
 if(e&&!hasObjects.includes(e.type))return list
 const zig=[.47,.13,.68,.3,.76,-.37,.37,-.65,.05,.52,-.08,.67,.19,-.57,.4]
 let prev=0
 for(let i=0;i<qty;i++){
   const type=e?e.type:['gates','jump','avoid','gates','avoid','gates','jump'][i%7]
   let s=round(r.startAt+100+i*(len-100-(type==='jump'?165:80))/(qty-1))
   const valid=a=>a>prev+62&&!forks.some(f=>abs(f.a-a)<38||abs(f.b-a)<38)&&(type!=='jump'||!tunnel(a)&&!tunnel(a+70)&&!tunnel(a-14))
   if(!valid(s))for(let t=1;t<270;t++)if(valid(s+t)||valid(s-t)){s=valid(s+t)?s+t:s-t;break}
   prev=s
   let narrow=!!branch(s),u=e?.key==='eclipse-gates'?zig[i]:.65*Math.sin(i*2.08+seed*.127)+.32*(rand()-.5)
   let x=i===0?2.13:narrow?u*4.3:u*7.24
   if(type==='jump')x=i%3===2?-2.08:i%3===1?(narrow?-1.72:.45):2.13
   if(type==='rush')x=(i%2?-1:1)*(narrow?2.85:4.95)
   if(type==='jump'&&e?.track.id==='dirt')x=[-2.25,2.25,2.25][i]
   if(type==='speed')x=0
   if(type==='avoid')x=narrow?(i%3===1?-1.95:1.95):[2.18,-2.95,1.12,-1.25,2.06,3.58][i%6]
   list.push({s,x,type,narrow,half:type==='speed'?0:type==='jump'?2.48:type==='avoid'?1.46:narrow?1.89:2.28})
 }
 return list
}
export function configure(r,e=null,run=null,wing=true){
 r.me.wing=wing;r.quest=null;r.run=run;r.failed=''
 if(!e&&!run)return
 const type=e?.type||'endless'
 r.quest={e,type,points:type==='clean'?100:0,clock:e?.bank||0,marks:layout(r,e,run?.leg||0),next:0,air:null,active:false,stars:0,last:r.me.s}
 if(type==='duel'){
   const c=r.cars[1];c.l=c.target=-2.13;c.s=r.startAt;c.wing=true;c.paint=finishes[e.i][1]
   if(r.me.paint===c.paint)c.paint=0x202531
   r.cars.length=2
 }else if(!['draft','pack'].includes(type))r.cars.length=1
 if(hasObjects.includes(type)||run)r.pads=r.pads.filter(p=>r.quest.marks.every(t=>abs(p.s-t.s)>22))
 if(['jump','drift','gates','avoid','rush'].includes(type))r.pads=[]
 if(run){r.integrity=run.health;r.me.dents=run.dents.slice();r.boost=run.nitro}
 // Closed courses keep oncoming drivers out of the stunt zone and slalom.
 r.closed=['jump','drift','gates','avoid','rush'].includes(type)
 if(r.closed)r.traffic=[]
 r.rank=r.cars.length
}
function toast(r,str,good){
 r.callout=str;r.callTime=good?.91:.67
 if(good)r.events.push({kind:'bonus'})
}
function fail(r,why){r.failed=why;r.quest.stars=0;r.state='finish'}
export function starCount(q){
 const {type,points,e}=q
 if(!e||type==='duel'&&points<=0)return 0
 return e.targets.filter(t=>type==='pack'||type==='pace'?points<=t:points>=t).length
}
function passed(r,q,m,hit){
 const e=q.e
 if(m.type==='speed'){
   hit=r.me.v*3.6>=e.value
   toast(r,round(r.me.v*3.6)+' km/h  ·  '+(hit?'Speed target hit':'Below target'),hit)
 }else if(m.type==='avoid'){
   hit=!hit
   if(!hit){
     impact(r,'front',m.x>r.me.l?1:-1,32);r.me.v*=.58
     toast(r,'Barricade hit',false)
   }else toast(r,'Clear pass',true)
 }else if(m.type==='rush'){
   if(hit){q.clock+=e.value;toast(r,'+'+e.value+' seconds',true)}
   else toast(r,'Gate missed',false)
   return
 }else if(m.type==='gates'){
   if(hit){
     if(r.run){r.integrity=min(100,r.integrity+6);toast(r,'Body repaired  +6%',true)}
     else toast(r,'Gate  '+(q.points+1)+' / '+e.count,true)
   }else toast(r,'Gate missed',false)
 }
 if(hit)q.points++
}
export function advance(r,keys,dt){
 const q=r.quest,p=r.me,{type,e}=q
 const d=max(0,p.s-q.last)
 q.last=max(q.last,p.s);q.active=false
 if(type==='rush'){
   q.clock-=dt
   if(q.clock<=0){fail(r,'Time ran out');return}
 }
 if(type==='pace'){
   q.points=r.time
   if(r.time>e.targets[0]){fail(r,'Time ran out');return}
 }
 if(type==='drift')q.active=p.v>50/3.6&&abs(p.lat)>2.24&&keys.slide&&abs(keys.turn)>.1
 if(type==='boost')q.active=r.charge
 if(type==='draft')q.active=p.v>60/3.6&&r.cars.slice(1).some(c=>!c.finish&&c.s>p.s+4&&c.s<p.s+20&&adjacent(c,p)&&abs(separation(c,p))<1.62)
 if(q.active)q.points+=d
 if(type==='clean'){
   q.points=max(0,100-r.damage)
   if(r.time>(e.track.id==='polar'?210:39)){fail(r,'Late delivery');return}
   if(q.points<e.targets[0]){fail(r,'Cargo damaged');return}
 }
 if(type==='pack')q.points=r.rank
 if(type==='pass')q.points=r.closeCalls
 let m=q.marks[q.next]
 if(m){
   let z=p.s-m.s,hit=abs(p.l-m.x)<m.half+(m.type==='avoid'?.96:0)
   if(m.type==='jump'&&!q.air){
     if(z>=-10&&z< -8&&hit)m.entered=true
     if(z>=-10&&z<0&&m.entered&&hit){p.lift=(z+10)*.16;p.bank=.14}
     else{p.lift=0;p.bank=0}
   }
   if(z>=0){
     m.done=true;q.next++
     if(m.type==='jump'){
       if(hit&&m.entered){
          q.air={t:0,vy:min(7.9,p.v*.15),fast:p.v>75/3.6,s:m.s}
          p.lift=1.6
       }else{p.bank=p.lift=0;toast(r,'Ramp missed',false)}
     }else passed(r,q,m,hit)
   }
 }
 if(q.air){
   const a=q.air
   a.t+=dt;p.lift=1.6+a.vy*a.t-5.6*a.t*a.t
   p.bank=clamp((a.vy-11.2*a.t)/max(p.v,19),-.18,.18)
   if(p.lift<=0){
     q.air=null;p.lift=p.bank=0
     if(a.fast){q.points++;toast(r,'Landed  ·  '+round(p.s-a.s)+' m',true)}
     else toast(r,'Need 75 km/h',false)
   }
 }
 if(type==='duel'){
   let c=r.cars[1]
   q.points=c.finish?c.finish-r.time:(c.s<p.s?(p.s-c.s)/max(8,c.v):-(c.s-p.s)/max(8,p.v))
 }
 if(type==='rush')q.points=q.clock
 if(r.integrity<=0)fail(r,'Car wrecked')
 if(r.closed&&r.damage>(e.track.id==='alpine'?175:96))fail(r,'Damage limit reached')
 if(e&&['jump','speed','gates','avoid'].includes(type)&&q.points+q.marks.length-q.next+(q.air?1:0)<e.targets[0])fail(r,'Target missed')
 q.stars=r.failed?0:starCount(q)
}
export function objective(r){
 const q=r.quest,{e,type,points,clock}=q
 if(r.run)return ['Endless  ·  Leg '+(r.run.leg+1),((r.run.distance+max(0,r.me.s-r.startAt))/1000).toFixed(2)+' km']
 if(type==='rush')return ['Add '+e.value+'s per gate',max(0,clock).toFixed(1)+' s']
 if(type==='pace')return ['Time remaining',max(0,e.targets[0]-r.time).toFixed(1)+' s']
 if(type==='duel'){
   let gap=r.me.s-r.cars[1].s
   return [(gap>=0?'Leading ':'Chasing ')+e.count,abs(round(gap))+' m']
 }
 if(type==='pack')return ['Finish top '+e.targets[0],ordinal(r.rank)]
 if(type==='clean')return ['Cargo  ·  '+Math.ceil((e.track.id==='polar'?210:39)-r.time)+'s',floor(points)+'%']
 const label={gates:'Gates',speed:e.value+' km/h radars',jump:'Jumps landed',drift:'Drift',pass:'Close passes',boost:'Nitro',draft:'Slipstream',avoid:'Dodged'}
 return [label[type],floor(points)+' / '+unit(type,e.targets[min(2,q.stars)])]
}
