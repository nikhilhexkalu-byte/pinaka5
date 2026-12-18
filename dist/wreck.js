// Wrecks: a destroyed car explodes and burns, then warps back to the last checkpoint and drops in
// through a beam of light. Fire also shows on badly damaged cars and on rivals that get knocked out.
import {V,Batch,sheet,clamp,mix} from './engine.js'
import {at} from './route.js'

const {sin,cos,PI,min,max,abs,exp,random,floor,atan2,hypot}=Math
export const BURN=2.3,WARP=.62,DROP=1.35
const GATE=400
const ease=x=>x*x*(3-2*x)

// ---------- respawn checkpoints ----------
// A checkpoint is saved every 400 m while the car is on the road, so a wreck never costs much distance
export function gates(r){
  const p=r.me
  if(!r.respawn)r.respawn={s:p.s,l:clamp(p.l,-2.4,2.4),path:p.path}
  if(r.wreck||r.repair||p.flight||p.ramp||p.flightFrame||p.finish||abs(p.v)<4)return
  const g=floor((p.s-(r.startAt||0))/GATE)
  // Also save on entering or leaving a fork, so a respawn never undoes the route the player chose
  if(g>r.gate||p.path!==r.respawn.path){r.gate=max(r.gate,g);r.respawn={s:p.s,l:clamp(p.l,-2.6,2.6),path:p.path}}
}

// ---------- wreck sequence ----------
export function wreck(r){
  const p=r.me
  if(r.wreck)return
  r.wreck={phase:1,t:0,moved:false,side:random()<.5?-1:1,boomed:false,label:''}
  r.repair=99;r.charge=false;r.boostTimer=0;p.boosting=false
  r.hit=1;r.timeScale=.28;r.callTime=0
  if(!r.stage.gp){p.spinTime=1.27;p.spinDir=r.wreck.side}
  r.events.push({kind:'boom'})
  r.cine={orbit:0,tilt:0}
}
export function wreckStep(r,dt){
  const w=r.wreck,p=r.me
  w.t+=dt/(r.timeScale||1)
  r.timeScale=w.t<.65?.28:min(1,.28+(w.t-.65)*1.5)
  r.repair=99;r.charge=false;r.boostTimer=0;p.boosting=false;p.braking=true
  if(w.phase===1){
    // The burning car slides to a stop while the camera swings round it in slow motion
    p.v*=exp(-dt*2.1);if(abs(p.v)<.4)p.v=0
    p.lat*=exp(-dt*3)
    const u=clamp(w.t/BURN,0,1)
    if(r.stage.gp)p.twist=w.side*ease(min(1,u*2.2))*.9
    r.cine={orbit:w.side*(.3+1.6*ease(u)),tilt:.22+.6*ease(u)}
    if(w.t>=BURN){w.phase=2;r.events.push({kind:'warp'})}
  }else if(w.phase===2){
    p.v=0;p.lat=0
    const u=clamp((w.t-BURN)/WARP,0,1)
    r.cine={orbit:w.side*1.9*(1-ease(u)),tilt:.82*(1-u)+.45*u}
    if(!w.moved&&u>=.5){
      const g=r.respawn||{s:p.s,l:0,path:p.path}
      Object.assign(p,{s:g.s,l:g.l,path:g.path,v:0,lat:0,yaw:0,twist:0,steer:0,spinTime:0,flight:null,flightFrame:null,ramp:null,
        ram:0,aim:null,push:0,hover:3.6,lean:0,pitch:0,dents:[0,0,0,0]})
      r.integrity=100;w.moved=true
    }
    if(u>=1){w.phase=3;w.label=''}
  }else{
    // Drop in from the light beam, turning into line, with a small bounce
    const u=clamp((w.t-BURN-WARP)/DROP,0,1),fall=min(1,u/.72)
    p.v=0;p.lat=0
    p.hover=3.6*(1-fall)*(1-fall)+(u>.72?.16*sin((u-.72)/.28*PI)*(1-u)*3:0)
    p.twist=(1-ease(min(1,u*1.25)))*PI*2*w.side
    r.cine={orbit:.5*(1-ease(u))*w.side,tilt:.45*(1-u)}
    if(u>.72&&!w.landed){w.landed=true;r.hit=.5;r.events.push({kind:'impact',level:.35})}
    if(u>=1){
      p.hover=0;p.twist=0;p.braking=false
      r.wreck=null;r.cine=null;r.timeScale=1;r.repair=0
      r.grace=1.8;r.boost=max(r.boost,.85)
      r.callout='Back on track';r.callTime=1.2
      r.events.push({kind:'bonus'})
    }
  }
}

// ---------- fire, smoke and light ----------
function textures(E){
  // Procedural textures, faded to nothing well inside their edges so no square borders show
  const noise=(x,y,seed)=>{
    const h=(a,b)=>{const n=sin(a*127.1+b*311.7+seed*74.7)*43758.5453;return n-floor(n)}
    const xi=floor(x),yi=floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf)
    return mix(mix(h(xi,yi),h(xi+1,yi),u),mix(h(xi,yi+1),h(xi+1,yi+1),u),v)
  }
  const paint=(w,h,fn)=>sheet(w,h,(c)=>{
    const img=c.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const [r,g,b,a]=fn(x/(w-1),y/(h-1)),i=(y*w+x)*4
      img.data[i]=r;img.data[i+1]=g;img.data[i+2]=b;img.data[i+3]=clamp(a,0,1)*255
    }
    c.putImageData(img,0,0)
  })
  E.texture('wfFlame',paint(128,128,(u,v)=>{
    // A flickering teardrop: wide and white-hot at the base, ragged orange tongues at the tip
    const up=1-v,x=(u-.5)*2
    const width=.78*Math.pow(clamp((up-.04)/.96,0,1),.42)*(1-up*.55)+.02
    const ragged=.55+.6*noise(u*5.5,v*7,1)+.25*noise(u*13,v*15,2)
    const across=1-clamp(abs(x)/(width*ragged+.001),0,1)
    const height=clamp(up/.12,0,1)*clamp((1-up)/(.75*ragged),0,1)
    let a=Math.pow(across,1.4)*height
    const edge=clamp(1-hypot(x,(v-.5)*2)*1.02,0,1)
    a*=clamp(edge*3,0,1)
    const heat=clamp(a*1.6-(1-v)*.5,0,1)
    return [255,mix(120,250,heat),mix(30,215,heat*heat),a*.95]
  }),5)
  E.texture('wfEmber',paint(32,32,(u,v)=>{
    const d=hypot(u-.5,v-.5)*2,a=clamp(1-d,0,1)**2.2
    return [255,mix(150,255,a),mix(60,230,a*a),a]
  }),5)
  E.texture('wfSoot',paint(128,128,(u,v)=>{
    const d=hypot(u-.5,v-.5)*2
    const billow=.55+.45*noise(u*4,v*4,3)+.2*noise(u*9,v*9,4)
    const a=clamp((1-d/(.62+.3*billow))*1.6,0,1)*clamp((1-d)*3,0,1)
    const shade=200+55*noise(u*6+3,v*6,5)
    return [shade,shade,shade,a*.62]
  }),2)
  E.texture('wfShock',sheet(256,256,(c,w,h)=>{
    const g=c.createRadialGradient(128,128,0,128,128,128)
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.62,'rgba(255,255,255,0)')
    g.addColorStop(.8,'rgba(255,255,255,.95)');g.addColorStop(.88,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),5)
  E.texture('wfGlow',sheet(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'rgba(255,255,255,.85)');g.addColorStop(.35,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),5)
  E.texture('wfPillar',sheet(64,256,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const across=exp(-(((x-31.5)/9)**2)),core=exp(-(((x-31.5)/2.6)**2)),up=(1-y/h)
      const a=min(1,(across*.75+core*.6)*(1-up)**.55*min(1,up*14))
      const i=(y*w+x)*4
      img.data[i]=255;img.data[i+1]=255;img.data[i+2]=255;img.data[i+3]=a*255
    }
    c.putImageData(img,0,0)
  }),5)
}
function meshes(E){
  const card=tex=>{const b=new Batch().use(tex);b.quad(V(-1,1,0),V(1,1,0),V(1,-1,0),V(-1,-1,0),0xffffff,8);return E.upload(b)}
  const flat=tex=>{const b=new Batch().use(tex);b.quad(V(-1,.06,-1),V(1,.06,-1),V(1,.06,1),V(-1,.06,1),0xffffff,8);return E.upload(b)}
  const beam=()=>{const b=new Batch().use('wfPillar');b.quad(V(-1,1,0),V(1,1,0),V(1,0,0),V(-1,0,0),0xffffff,8);return E.upload(b)}
  return {flame:card('wfFlame'),ember:card('wfEmber'),soot:card('wfSoot'),glow:card('wfGlow'),shock:flat('wfShock'),pool:flat('wfGlow'),beam:beam()}
}

export function fireFX(E,hardware=true){
  textures(E)
  const M=meshes(E),parts=[],cap=hardware?320:170
  let last=performance.now()
  const add=p=>{if(parts.length<cap)parts.push(p)}
  // Where to put flames on a car: somewhere over its body, or at its flight position mid-jump
  const spot=(c,dx,dz,h)=>{
    if(c.flightFrame){const o=c.flightFrame.loc;return V(o.x+dx*.8,o.y+h,o.z+dz*.8)}
    return at(c.s+dz,c.l+dx,h+(c.hover||0),c.path)
  }
  function heat(r,c){
    if(c===r.me){
      const w=r.wreck
      if(w)return w.phase===1?1-.15*w.t/BURN:w.phase===2&&!w.moved?.55:0
      return r.integrity<20?.24:0
    }
    if(c.remote){
      if(c.netWreck===1)return 1
      if(c.netWreck===2&&c.netWreckT<BURN+WARP*.5)return .55
      return c.netIntegrity<20?.24:0
    }
    return c.burn>0?min(1,c.burn/2.4)*.75:0
  }
  function burn(c,k,dt){
    // Flames lick up from the body, embers spit out, and black smoke rolls away
    for(let n=k*150*dt*(.6+random()*.8);n>0;n--){
      if(n<1&&random()>n)break
      const p=spot(c,(random()-.5)*1.5,(random()-.5)*3.3,.45+random()*.35)
      add({k:0,x:p.x,y:p.y,z:p.z,vx:(random()-.5)*.8,vy:1.6+random()*2.4,vz:(random()-.5)*.8,life:0,max:.3+random()*.45,size:(.5+random()*.6)*(.5+k*.75),rot:(random()-.5)*.35,seed:random()})
    }
    for(let n=k*22*dt;n>0;n--){
      if(n<1&&random()>n)break
      const p=spot(c,(random()-.5)*1.2,(random()-.5)*2.4,1.1)
      add({k:1,x:p.x,y:p.y,z:p.z,vx:(random()-.5)*.6,vy:1.2+random()*1.1,vz:(random()-.5)*.6,life:0,max:1.6+random()*1.3,size:.9+random()*.6,rot:random()*6,seed:random()})
    }
    for(let n=k*20*dt;n>0;n--){
      if(n<1&&random()>n)break
      const p=spot(c,(random()-.5)*1.4,(random()-.5)*3,.7)
      add({k:2,x:p.x,y:p.y,z:p.z,vx:(random()-.5)*4,vy:2+random()*4.5,vz:(random()-.5)*4,life:0,max:.55+random()*.7,size:.05+random()*.05,rot:0,seed:random(),hot:1})
    }
  }
  function explode(c){
    const p=spot(c,0,0,.9)
    add({k:3,x:p.x,y:p.y,z:p.z,vx:0,vy:1.2,vz:0,life:0,max:.62,size:1,rot:random()*6,seed:random()})
    add({k:4,x:p.x,y:p.y-.85,z:p.z,vx:0,vy:0,vz:0,life:0,max:.55,size:1,rot:0,seed:0,yaw:0})
    for(let i=0;i<14;i++){
      const a=random()*PI*2,s=3+random()*6
      add({k:0,x:p.x,y:p.y,z:p.z,vx:cos(a)*s,vy:2+random()*5,vz:sin(a)*s,life:0,max:.45+random()*.35,size:.9+random()*.8,rot:random(),seed:random()})
    }
    for(let i=0;i<46;i++){
      const a=random()*PI*2,s=5+random()*13
      add({k:2,x:p.x,y:p.y,z:p.z,vx:cos(a)*s,vy:3+random()*9,vz:sin(a)*s,life:0,max:.7+random()*.9,size:.05+random()*.07,rot:0,seed:random(),hot:1})
    }
    for(let i=0;i<10;i++){
      const a=random()*PI*2,s=1+random()*2.5
      add({k:1,x:p.x,y:p.y+.4,z:p.z,vx:cos(a)*s,vy:1.5+random()*1.5,vz:sin(a)*s,life:0,max:2.2+random(),size:1.3+random(),rot:random()*6,seed:random()})
    }
  }
  function beamAt(r,g,k,t,eye,draw){
    // Checkpoint light: a pulsing column, rings racing out over the road and rising sparks
    const base=at(g.s,g.l,0,g.path)
    const yaw=atan2(eye.x-base.x,eye.z-base.z)
    const pulse=.85+.15*sin(t*31)
    draw(M.beam,mat4(base.x,base.y,base.z,yaw,1.9*k,15*k,1),col(.45*k*pulse,.95*k*pulse,1.25*k*pulse))
    draw(M.beam,mat4(base.x,base.y,base.z,yaw,.7*k,15*k,1),col(.9*k,1*k,1*k))
    for(let i=0;i<3;i++){
      const u=((t*1.25+i/3)%1),s=1+u*4.2
      draw(M.shock,mat4(base.x,base.y+.02,base.z,0,s,1,s),col(.25*(1-u)*k,.85*(1-u)*k,1.1*(1-u)*k))
    }
    draw(M.pool,mat4(base.x,base.y+.03,base.z,0,3.2,1,3.2),col(.2*k,.55*k,.75*k))
    if(random()<k*.9){
      const a=random()*PI*2,d=.6+random()*1.6
      add({k:5,x:base.x+cos(a)*d,y:base.y+.2,z:base.z+sin(a)*d,vx:0,vy:2.5+random()*3,vz:0,life:0,max:.8+random()*.6,size:.06+random()*.05,rot:0,seed:random()})
    }
  }
  // Matrix helpers without allocating per particle more than needed
  let camera=null
  const mat4=(x,y,z,yaw,sx,sy,sz)=>{
    const m=camera.clone().identity()
    const c=cos(yaw),s=sin(yaw)
    m.set(c*sx,0,s*sz,x, 0,sy,0,y, -s*sx,0,c*sz,z, 0,0,0,1)
    return m
  }
  const card=(x,y,z,sx,sy,rot)=>{
    const m=camera.clone()
    const c=cos(rot),s=sin(rot),e=m.elements
    // keep the camera's facing, spin around the view axis, then scale
    const r0=[e[0],e[1],e[2]],r1=[e[4],e[5],e[6]]
    e[0]=(c*r0[0]+s*r1[0])*sx;e[1]=(c*r0[1]+s*r1[1])*sx;e[2]=(c*r0[2]+s*r1[2])*sx
    e[4]=(-s*r0[0]+c*r1[0])*sy;e[5]=(-s*r0[1]+c*r1[1])*sy;e[6]=(-s*r0[2]+c*r1[2])*sy
    e[8]*=sx;e[9]*=sx;e[10]*=sx
    e[12]=x;e[13]=y;e[14]=z
    return m
  }
  const col=(r,g,b)=>(clamp(floor(r*255),0,255)<<16)|(clamp(floor(g*255),0,255)<<8)|clamp(floor(b*255),0,255)
  const fireColor=(u,k=1)=>u<.18?col(1*k,.95*k,.75*k):u<.5?col(1*k,mix(.78,.42,(u-.18)/.32)*k,mix(.4,.12,(u-.18)/.32)*k):col(mix(1,.45,(u-.5)/.5)*k*(1-u),mix(.42,.08,(u-.5)/.5)*k*(1-u),.04*k*(1-u))

  return function draw(r,cam){
    camera=cam
    const now=performance.now(),dt=min(.05,(now-last)/1000)*(r.timeScale||1)
    last=now
    const eye=V(cam.elements[12],cam.elements[13],cam.elements[14])
    const d=(mesh,m,c)=>E.draw(mesh,m,c)
    // Emit from every burning car near the camera
    for(const c of r.cars){
      if(c.finish&&c!==r.me)continue
      if(abs(c.s-r.me.s)>260&&!c.flightFrame)continue
      if(c.burn>0)c.burn=max(0,c.burn-dt)
      const k=heat(r,c)
      const wrecked=c===r.me?!!r.wreck&&r.wreck.phase===1:c.netWreck===1
      if(wrecked&&!c.boomed){c.boomed=true;explode(c)}
      if(!wrecked&&!(c===r.me?r.wreck:c.netWreck))c.boomed=false
      if(k>0){
        burn(c,k,dt)
        const g=spot(c,0,0,0),flick=.75+.25*sin(now*.031+c.id)*sin(now*.017)
        d(M.pool,mat4(g.x,g.y-(c.hover||0)+.02,g.z,0,2.9*k+.6,1,3.4*k+.6),fireColor(.3,.55*k*flick))
      }
    }
    // Checkpoint light for our own respawn, and for other players' respawns
    const w=r.wreck
    if(w&&r.respawn&&w.phase>=2){
      const u=w.phase===2?clamp((w.t-BURN)/WARP,0,1)*.9:1-clamp((w.t-BURN-WARP)/DROP,0,1)
      beamAt(r,r.respawn,clamp(w.phase===2?u*1.6:u*1.15,0,1),now/1000,eye,d)
    }
    for(const c of r.cars){
      if(!c.remote||c.finish||!(c.netWreck>=2))continue
      const u=c.netWreck===2?clamp((c.netWreckT-BURN)/WARP,0,1):1-clamp((c.netWreckT-BURN-WARP)/DROP,0,1)
      if(abs(c.s-r.me.s)<220)beamAt(r,{s:c.s,l:c.l,path:c.path},clamp(u*1.2,0,1),now/1000,eye,d)
    }
    // Move and draw particles: smoke first (blended), then light (additive)
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]
      p.life+=dt
      if(p.life>=p.max){parts[i]=parts[parts.length-1];parts.pop();continue}
      if(p.k===2||p.k===5){p.vy-=(p.k===2?9.8:-.5)*dt;p.vx*=exp(-dt*1.2);p.vz*=exp(-dt*1.2)}
      else if(p.k===1){p.vx*=exp(-dt*.6);p.vz*=exp(-dt*.6);p.vy*=exp(-dt*.35)}
      else if(p.k===0){p.vx*=exp(-dt*2.5);p.vz*=exp(-dt*2.5);p.vy+=1.2*dt}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
    }
    for(const p of parts){
      if(p.k!==1)continue
      const u=p.life/p.max,s=p.size*(1+u*2.6)*min(1,(1-u)*3)
      const shade=mix(.16,.42,u)
      d(M.soot,card(p.x,p.y,p.z,s,s,p.rot+u*.8),col(shade,shade*.95,shade*.92))
    }
    for(const p of parts){
      const u=p.life/p.max
      if(p.k===0){
        const s=p.size*(1-u*.35)*(u<.15?u/.15:1)
        d(M.flame,card(p.x,p.y,p.z,s*.8,s*1.35,p.rot),fireColor(u,1.05))
      }else if(p.k===2||p.k===5){
        const v=hypot(p.vx,p.vy,p.vz),s=p.size*(1-u*.5)
        d(M.ember,card(p.x,p.y,p.z,s,s+min(.45,v*.018),atan2(p.vx,p.vy)),p.k===2?fireColor(u*.6,1.2):col(.4*(1-u),.9*(1-u),1.2*(1-u)))
      }else if(p.k===3){
        const s=1.2+u*6.5
        d(M.flame,card(p.x,p.y+u*1.5,p.z,s,s*1.1,p.rot),fireColor(u*.9,1.3))
        d(M.glow,card(p.x,p.y,p.z,s*1.6,s*1.6,0),col(1*(1-u),.55*(1-u),.18*(1-u)))
      }else if(p.k===4){
        const s=1+u*13
        d(M.shock,mat4(p.x,p.y,p.z,0,s,1,s),col(1*(1-u),.62*(1-u),.3*(1-u)))
      }
    }
  }
}

// ---------- screen effects ----------
let box=null,shown=0
export function wreckOverlay(){
  if(box)return
  box=document.createElement('div')
  box.id='wreckfx';box.setAttribute('aria-live','polite')
  box.innerHTML='<i class="wf-flash"></i><b class="wf-title"></b><span class="wf-sub"></span>'
  document.body.append(box)
}
export function syncOverlay(r){
  if(!box)return
  const w=r?.wreck,phase=w?w.phase:0
  if(phase===shown)return
  shown=phase
  box.className=['','boom','warp','drop'][phase]
  box.querySelector('.wf-title').textContent=['','WRECKED','CHECKPOINT',''][phase]
  box.querySelector('.wf-sub').textContent=['','',r?.stage?.gp?'Back to the last sector':'Back to the last checkpoint',''][phase]
  document.body.classList.toggle('warping',phase===2)
}
