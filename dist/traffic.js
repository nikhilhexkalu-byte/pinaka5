import {rampLane} from './launches.js'
import {wreck,wreckStep,gates} from './wreck.js'
import {clamp,rng} from './engine.js'
import {total,sector,shadow,branch,forks,limit,adjacent,separation,stride,transfer} from './route.js'
const colors=[0xe6ecf1,0xff9a2c,0x296095,0x81191e,0x61746f,0xeee5d1,0x2b2d36]
const {min,max,abs,sign,sin,cos}=Math
export function initTraffic(r){
  r.traffic=[];r.events=[];r.particles=[];r.integrity=100;r.repair=0;r.grace=0;r.scrape=0;r.closeCalls=0;r.crashes=0
  r.me.dents=[0,0,0,0];r.boostTimer=0;r.callout='';r.callTime=0
  r.rng=rng(847);r.serial=0;r.smokeAt=0
  r.pads=[]
  if(r.stage.gp){r.closed=true;return}
  const spots=[117,370,551,750,978,1176,1472,1660,1890,2090,2288,2490,2694,2950,3169,3300,3472,3660,3880,4090,4280,4456,4660,4860,5000,5200,5410,5600,5780,5968,6144,6310,6510,6812,7060,7356,7530,7736,7896]
  if(r.stage.end)spots.splice(0,spots.length,...[145,350,589,798,958,1108,1372,1555,1738,1968,2200,2360,2520,2750,2912,3072].map(d=>r.startAt+d))
  if(r.end>12800){
    spots.length=0
    for(let s=r.startAt+135;s<r.end-84;s+=178+Math.floor(r.rng()*105))spots.push(s)
  }
  spots.forEach((s,i)=>{
    for(let path of branch(s)?[-1,1]:[0]){
      let l=path?[2.17,-1.89,1.82,.28,2.12][(i+path+5)%5]:[2,6.35,2.13,-2.2,6.3][i%5]
      l=clamp(l,-limit(s,path)+.49,limit(s,path)-.49)
      r.pads.push({s,l,path,used:false})
    }
  })
  while(r.traffic.length<7)spawn(r)
}
function spawn(r){
  const id=r.serial++,s=(r.traffic.at(-1)?.s??r.startAt)+(id?99+r.rng()*78:188)
  let route=r.stage.path||(id%3===1?1:-1)
  r.traffic.push({id:100+id,path:branch(s)?route:0,route,s,l:-2.44,v:19.6,spin:0,yaw:0,dim:1,paint:colors[id%colors.length],model:id%3,crash:0,passed:false})
}
function note(r,text,secs=1){
  r.callout=text;r.callTime=secs
}
function emit(r,kind,s,l,y,vz,vx,vy,life,size,c,path=r.me.path){
  if(r.particles.length>142)r.particles.shift()
  r.particles.push({kind,path,s,l,y,vz,vx,vy,life,max:life,size,c,phase:r.rng()*6.28})
}
export function burst(r,s,l,speed,strength,car=r.me){
  const rand=r.rng
  for(let i=0;i<15+strength*27;i++){
    let k=i%4?0:1
    emit(r,k,s,l,.36+rand()*.45,speed*(.05+rand()*.61)-rand()*13,(rand()-.5)*17,rand()*7.5+.6,.38+rand()*.67,k?.04+rand()*.12:.028+rand()*.029,k?(i%8?car.paint:0x36383c):rand()>.5?0xffb441:0xffefba,car.path)
  }
  for(let i=0;i<7;i++)emit(r,2,s,l,.63,speed*rand()*.34-3,6*rand()-3,rand()*2.3,.68+rand()*.86,.45+rand()*.68,0xb5aba1,car.path)
}
export function impact(r,kind,side,force){
  let p=r.me
  if(r.repair||r.grace||r.scrape>0&&kind!=='traffic'||force<2)return
  let head=kind==='traffic',wall=kind==='wall'
  let damage=head?clamp(14+force*.34,17,47):wall?clamp(force*.245,2,16):clamp(force*.40,1,18)
  r.scrape=head?.79:wall?.59:.48
  r.hit=clamp(force*.021,.16,head?1:.65)
  const k=side<0?2:3,part=kind==='rear'?1:head||kind==='front'?0:k
  const wear=(idx,d)=>p.dents[idx]=min(1,p.dents[idx]+d)
  wear(part,damage/35);wear(k,damage/56);wear(1,damage/120)
  r.damage+=damage;r.integrity=max(0,r.integrity-damage)
  r.events.push({kind:'impact',level:r.hit});r.crashes++
  if(head||force>23){r.boostTimer=0;r.charge=false;p.boosting=false}
  burst(r,p.s+(part===0?1.62:part===1?-1.85:-.69),p.l+side*.89,abs(p.v),r.hit)
  if(!r.integrity)wreck(r)
}
function restore(r,amt){
  r.integrity=min(100,r.integrity+amt)
  r.me.dents=r.me.dents.map(d=>max(0,d-amt/50))
}
export function checkpoint(r){
  if(r.run)return
  restore(r,30);r.boost=min(1,r.boost+.33);r.events.push({kind:'bonus'})
  note(r,'Checkpoint '+r.split+' / '+(r.stage.end?(r.end-r.startAt)/sector-1:total/sector-1)+'  ·  Repaired',1.35)
}
export function trafficAI(r,c){
  let warn=false
  for(let t of r.traffic){
    let gap=t.s-c.s
    if(!t.crash&&t.path===c.path&&gap>-6&&gap<(t.v+c.v)*1.58+18){warn=true;break}
  }
  return warn
}
export function updateWorld(r,dt){
  let p=r.me,rand=r.rng
  for(const k of ['scrape','callTime','grace','boostTimer'])r[k]=max(0,r[k]-dt)
  gates(r)
  if(r.wreck)wreckStep(r,dt)
  else if(r.repair>0){
    r.repair=max(0,r.repair-dt)
    p.v=0;p.lat=0;p.yaw*=.9;p.boosting=false;r.charge=false
    if(!r.repair){
      restore(r,100);r.grace=1.65;r.boost=.85
      r.events.push({kind:'bonus'});note(r,'Repaired',1.12)
    }
  }
  for(let pad of r.pads){
    if(p.flightFrame||pad.path!==p.path||pad.used||pad.s<p.s-4||pad.s>p.s+3||abs(pad.l-p.l)>1.76||r.repair||p.v<1)continue
    pad.used=true;r.boost=min(1,r.boost+.45);r.boostTimer=1.15
    note(r,'Nitro surge');r.events.push({kind:'bonus'})
  }
  for(let t of r.traffic){
    t.spin-=t.v*dt/.347;t.s-=dt*t.v/(t.s>r.end+250?1:stride(t.s,t.l,t.path))
    if(t.s>r.end+300)continue
    if(t.crash)transfer(t)
    else t.path=branch(t.s)?t.route:0
    t.dim=shadow(t.s,t.path)
    if(t.crash){
      t.crash+=dt;t.v*=Math.exp(-dt*2.8)
      // Keep the rotated body inside the two barriers, including the outer corners.
      let edge=limit(t.s,t.path)
      t.l=clamp(t.l+t.side*dt*6.8*Math.exp(-t.crash*2.6),-edge,edge)
      let angle=max(.08,(edge+.21-abs(t.l))/2.40)
      t.yaw=clamp(t.yaw+t.side*dt*3.7*Math.exp(-t.crash*1.5),-angle,angle)
      continue
    }
    let sway=.146*sin(t.s*.025+t.id)
    if(t.path)t.l=r.stage.world&&!r.quest?rampLane(t,-2.24+sway):-2.24+sway
    else {
      let lane=t.id%2?-6.33:-2.26
      for(let f of forks){
        let gap=t.s>=f.b?t.s-f.b:f.a-t.s
        if(gap>=0&&gap<86){let q=1-gap/86;lane+=(t.route*4.6-2.24-lane)*q*q*(3-2*q)}
      }
      t.l=max(-limit(t.s,t.path)+.12,lane+sway)
    }
    for(let c of r.cars){
      if(c.flightFrame||c.finish||c.spinTime||abs(t.s-c.s)>4.54||!adjacent(t,c)||abs(separation(t,c))>=2.02)continue
      if(c===p){
        if(r.grace||r.repair||p.lift>1.72)continue
        let side=separation(t,c)<0?-1:1
        if(abs(c.l)>limit(c.s,c.path)-1.4)side=-sign(c.l)
        impact(r,'traffic',side,abs(c.v)+t.v)
        t.v=clamp(5.25-c.v*.35,-14,4);c.v*=.19;c.lat=-side*7.35;c.yaw=-side*.36;t.crash=.001;t.side=side;t.passed=true
        break
      }else{
        // Opponents yield to the uphill lane before it reaches them.
        if(t.path===c.path){
          let dir=c.l>=t.l?1:-1,edge=limit(c.s,c.path)
          if(abs(t.l+dir*2.1)>edge)dir=-dir
          c.l=clamp(t.l+dir*2.1,-edge,edge);c.lat=dir*1.55;c.v*=.86
        }
      }
    }
    if(!t.passed&&t.s<p.s){
      t.passed=true
      if(p.flightFrame||!adjacent(p,t))continue
      let delta=abs(separation(t,p))
      if(delta>=2.02&&delta<3.26&&p.v>50/3.6&&!r.grace&&!r.repair){
        r.boost=min(1,r.boost+.23);r.closeCalls++;note(r,'Close pass  +23% nitro')
      }
      r.events.push({kind:'pass',level:clamp(1-delta*.12,.2,1)})
    }
  }
  for(let i=r.traffic.length-1;i>=0;i--){
    if(r.traffic[i].s<p.s-65)r.traffic.splice(i,1)
  }
  if(!r.closed)while(r.traffic.length<7)spawn(r)
  if((r.integrity<66||r.repair)&&r.time>r.smokeAt){
    let heavy=r.integrity<28
    r.smokeAt=r.time+(heavy?.064:.135)
    emit(r,2,p.s+1.14,p.l+(rand()-.5)*1.13,.94,p.v*.54,rand()-.5,1.27+rand()*1.16,.96,.44+rand()*.27,heavy?0x39353b:0x949396)
  }
  if(p.v>13&&abs(p.yaw)>.24&&rand()<dt*21){
    emit(r,2,p.s-1.6,p.l+(rand()>.5?.94:-.94),.15,4,rand()-.5,1.08,.71,.45,0xbec3c4)
  }
  for(let x of r.particles){
    x.life-=dt;x.s+=x.vz*dt;x.l+=x.vx*dt;x.y+=x.vy*dt
    if(x.kind!==2){x.vy-=16*dt;if(x.y<.055){x.y=.055;x.vy=abs(x.vy)*.42;x.vx*=.7;x.vz*=.6}}
  }
  if(r.particles.length)r.particles=r.particles.filter(x=>x.life>0&&x.s>p.s-13)
}
