// Touch cockpit: rotating steering wheel, P-R-N-D gear lever, landscape and fullscreen handling.
import {shifter} from './race.js'

const {atan2,PI,exp,abs,max,min}=Math
const LOCK=PI*1.25          // 225 degrees of wheel rotation from centre to full lock
const GEARS=['P','R','N','D']
const clamp=(v,a,b)=>max(a,min(b,v))

export const cockpit={turn:0,held:false,angle:0}

let speed=()=>0,say=()=>{},onTouch=()=>{}
let wheelEl,rimEl,leverEl,knobEl,readEl

const NS='http://www.w3.org/2000/svg'
function wheelSVG(){
  const spokes=[0,1,2].map(i=>{
    const a=[210,330,90][i]
    return `<path d="M0 0 L${(62*Math.cos(a*PI/180)).toFixed(1)} ${(62*Math.sin(a*PI/180)).toFixed(1)}" stroke="url(#ckSpoke)" stroke-width="${i===2?15:17}" stroke-linecap="round"/>`
  }).join('')
  const grips=Array.from({length:36},(_,i)=>{
    const a=i*10*PI/180
    return `<line x1="${(71*Math.cos(a)).toFixed(1)}" y1="${(71*Math.sin(a)).toFixed(1)}" x2="${(85*Math.cos(a)).toFixed(1)}" y2="${(85*Math.sin(a)).toFixed(1)}"/>`
  }).join('')
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true">
  <defs>
    <radialGradient id="ckRim" r=".62"><stop offset=".72" stop-color="#3a3f4a"/><stop offset=".86" stop-color="#16181d"/><stop offset="1" stop-color="#2b2f38"/></radialGradient>
    <linearGradient id="ckSpoke" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#5b616e"/><stop offset="1" stop-color="#22252c"/></linearGradient>
    <radialGradient id="ckHub"><stop offset="0" stop-color="#3b404b"/><stop offset="1" stop-color="#15171c"/></radialGradient>
  </defs>
  <circle r="78" fill="none" stroke="url(#ckRim)" stroke-width="17"/>
  <g stroke="#0b0c0f" stroke-width="1.4" opacity=".55">${grips}</g>
  <circle r="86.5" fill="none" stroke="#ffffff26" stroke-width="1.2"/>
  <circle r="69.5" fill="none" stroke="#00000080" stroke-width="1.2"/>
  ${spokes}
  <circle r="27" fill="url(#ckHub)" stroke="#5e6470" stroke-width="2"/>
  <path d="M-11 -7 L0 10 L11 -7" fill="none" stroke="#ff5a1f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  <rect x="-6" y="-94" width="12" height="18" rx="3" fill="#ff5a1f"/>
</svg>`
}

function el(tag,cls,html=''){const e=document.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;return e}

function buzz(ms){try{navigator.vibrate?.(ms)}catch{}}

// Real automatic gearbox rules: P and R only below walking pace, and no D while rolling back fast
export function setGear(g,quiet=false){
  if(!GEARS.includes(g)||g===shifter.gear)return false
  const v=speed()
  const blocked=(g==='P'&&abs(v)>1.4)||(g==='R'&&v>1.4)||(g==='D'&&v< -1.4)
  if(blocked){
    if(!quiet){say('Stop the car to shift to '+g);leverEl?.classList.remove('deny');void leverEl?.offsetWidth;leverEl?.classList.add('deny');buzz([18,40,18])}
    return false
  }
  shifter.gear=g;buzz(12);draw();return true
}
export function shift(dir){setGear(GEARS[clamp(GEARS.indexOf(shifter.gear)+dir,0,3)])}

function draw(){
  if(!leverEl)return
  const i=GEARS.indexOf(shifter.gear)
  knobEl.style.setProperty('--slot',i)
  leverEl.querySelectorAll('[data-gear]').forEach(s=>s.classList.toggle('on',s.dataset.gear===shifter.gear))
  readEl.textContent=shifter.gear
  leverEl.dataset.gear=shifter.gear
}

function bindWheel(){
  let id=null,last=0,cx=0,cy=0
  const angleOf=e=>atan2(e.clientY-cy,e.clientX-cx)
  wheelEl.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation()
    if(id!==null)return
    onTouch('wheel')
    const r=wheelEl.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2
    id=e.pointerId;wheelEl.setPointerCapture(id);last=angleOf(e);cockpit.held=true;wheelEl.classList.add('held')
  })
  wheelEl.addEventListener('pointermove',e=>{
    if(e.pointerId!==id)return
    const a=angleOf(e)
    let d=a-last
    if(d>PI)d-=2*PI;else if(d< -PI)d+=2*PI
    // Ignore jumps when the finger passes straight over the hub
    const r=Math.hypot(e.clientX-cx,e.clientY-cy)
    if(r>wheelEl.offsetWidth*.08)cockpit.angle=clamp(cockpit.angle+d,-LOCK,LOCK)
    last=a
  })
  const release=e=>{if(e.pointerId!==id)return;id=null;cockpit.held=false;wheelEl.classList.remove('held')}
  wheelEl.addEventListener('pointerup',release)
  wheelEl.addEventListener('pointercancel',release)
  wheelEl.addEventListener('lostpointercapture',release)
}

function bindLever(){
  let id=null
  const slotAt=e=>{
    const r=leverEl.querySelector('.ck-slot').getBoundingClientRect()
    return GEARS[clamp(Math.floor((e.clientY-r.top)/r.height*4),0,3)]
  }
  leverEl.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation()
    id=e.pointerId;leverEl.setPointerCapture(id);onTouch('lever')
    setGear(slotAt(e))
  })
  leverEl.addEventListener('pointermove',e=>{if(e.pointerId===id)setGear(slotAt(e),true)})
  const up=e=>{if(e.pointerId===id)id=null}
  leverEl.addEventListener('pointerup',up);leverEl.addEventListener('pointercancel',up)
}

let previous=performance.now()
function loop(now){
  const dt=min(.05,(now-previous)/1000);previous=now
  if(!cockpit.held&&cockpit.angle!==0){
    // Self-centring: the wheel unwinds faster at speed, like a real car's caster
    const k=4.5+min(9,abs(speed())*.22)
    cockpit.angle*=exp(-k*dt)
    if(abs(cockpit.angle)<.004)cockpit.angle=0
  }
  // Gentle curve near the centre for fine corrections, full lock at the stops
  const x=cockpit.angle/LOCK
  cockpit.turn=clamp(Math.sign(x)*Math.pow(abs(x),1.15),-1,1)
  if(rimEl)rimEl.style.transform=`rotate(${cockpit.angle}rad)`
  requestAnimationFrame(loop)
}

// Landscape: try fullscreen and orientation lock on the first touch, and ask to rotate in portrait
function landscape(){
  const go=()=>{
    const d=document.documentElement
    const lock=()=>screen.orientation?.lock?.('landscape').catch(()=>{})
    if(!document.fullscreenElement&&d.requestFullscreen)d.requestFullscreen({navigationUI:'hide'}).then(lock,lock)
    else lock()
  }
  const rotate=el('div','',`<div class="ck-phone"><i></i></div><b>Rotate your phone</b><span>Velora plays in landscape</span><button type="button">Play full screen</button>`)
  rotate.id='rotate'
  rotate.querySelector('button').onclick=go
  document.body.append(rotate)
  let first=true
  window.addEventListener('pointerdown',e=>{
    if(!first||e.pointerType!=='touch')return
    first=false;go()
  },{capture:true})
}

export function mountCockpit(options={}){
  speed=options.speed||speed;say=options.announce||say;onTouch=options.onTouch||onTouch
  const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
  const controls=document.querySelector('.controls')
  if(coarse)document.body.classList.add('cockpit')
  window.addEventListener('touchstart',()=>document.body.classList.add('cockpit'),{once:true,passive:true})
  if(controls){
    wheelEl=el('div','ck-wheel');wheelEl.setAttribute('role','slider');wheelEl.setAttribute('aria-label','Steering wheel')
    rimEl=el('div','ck-rim',wheelSVG());wheelEl.append(rimEl)
    leverEl=el('div','ck-lever',`<div class="ck-read"></div><div class="ck-slot">${GEARS.map(g=>`<span data-gear="${g}">${g}</span>`).join('')}<div class="ck-knob"></div></div>`)
    leverEl.setAttribute('aria-label','Gear lever P R N D')
    knobEl=leverEl.querySelector('.ck-knob');readEl=leverEl.querySelector('.ck-read')
    controls.append(wheelEl,leverEl)
    bindWheel();bindLever();draw()
  }
  landscape()
  requestAnimationFrame(loop)
}

export function syncCockpit(){draw()}
