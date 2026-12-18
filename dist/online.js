// Online races: rooms with a code or link, quick match, and other players' cars in your race.
// Every player simulates their own car; the room server forwards each car's state about 15 times a second.
import {drivers,garage} from './fleet.js'
import {V,clamp} from './engine.js'
import {limit,shadow} from './route.js'
import {struck,contactHooks} from './contact.js'

const {abs,min,max,exp,round}=Math
const SEND=1/15,STALE=6000
const r2=x=>round(x*100)/100,r3=x=>round(x*1000)/1000
const hex=c=>'#'+(c>>>0).toString(16).padStart(6,'0').slice(-6)
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')

let api=null,ws=null,myId=0,room=null,rtt=150,retry=0,wanted=false,pingTimer=0,startTimer=0
let race=null,sendClock=0,results=false
const remotes=new Map(),snaps=new Map(),finishes=new Map(),credited=new Map()
let original=null
const el={}

// ---------- connection ----------
function connect(){
  if(ws&&ws.readyState<2)return
  status('Connecting…')
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live')
  ws.onopen=()=>{retry=0;hello();status('');clearInterval(pingTimer);pingTimer=setInterval(ping,4000);ping();pending?.();pending=null}
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}handle(m)}
  ws.onclose=()=>{
    ws=null;clearInterval(pingTimer)
    if(room){
      room=null;dropRemotes()
      if(race?.online)api.announce('Disconnected from the online room',2200)
      draw()
    }
    if(wanted){status('Connection lost. Reconnecting…');setTimeout(connect,min(8000,700*2**retry++))}
  }
}
let pending=null
function whenOpen(fn){if(ws?.readyState===1)fn();else{pending=fn;connect()}}
const say=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const ping=()=>say({t:'ping',c:performance.now()})
function hello(){
  const p=api.profile()
  say({t:'hi',name:p.name||'Driver',model:p.model,paint:p.paint,wing:!!p.wing})
}

function handle(m){
  switch(m.t){
    case 'welcome':myId=m.id;break
    case 'pong':rtt=.8*rtt+.2*min(2000,performance.now()-m.c);break
    case 'err':status(m.m,true);break
    case 'left':room=null;draw();break
    case 'room':{
      const before=room?.code
      room=m.room;autoAt=room.auto?performance.now()+room.auto*1000:0
      if(before!==room.code)history.replaceState(null,'','?room='+room.code)
      if(!race?.online&&!results)open()
      draw();break
    }
    case 'start':
      room=m.room;results=false
      status('');draw('Get ready…')
      clearTimeout(startTimer)
      startTimer=setTimeout(()=>{close();hideResults();finishes.clear();credited.clear();api.start({gp:room.mode==='gp',laps:room.laps})},max(0,m.in-rtt/2))
      break
    case 'st':{
      const c=remotes.get(m.i)
      if(c)snaps.set(m.i,unpack(m.d))
      break
    }
    case 'ev':onEvent(m);break
    case 'fin':{
      finishes.set(m.i,m.time)
      const c=remotes.get(m.i)
      if(c&&race){c.finish=m.time;c.s=race.end}
      if(results)showResults();break
    }
    case 'gone':removeRemote(m.i);if(results)showResults();break
    case 'over':
      if(race?.online&&!results){results=true}
      if(results)showResults(true)
      break
  }
}

// ---------- car state ----------
// [s,l,v,lat,path,yaw,twist,steer,lean,pitch,flags,ram,aim,spinTime,spinDir,guard,wreck,wreckT,hover,integrity,lift,land,bank,kerb,flap,d0,d1,d2,d3,(x,y,z,dir,angle,roll)]
function pack(r){
  const c=r.me,f=c.flightFrame,w=r.wreck
  const d=[r2(c.s),r3(c.l),r2(c.v),r2(c.lat||0),c.path,r3(c.yaw||0),r3(c.twist||0),r3(c.steer||0),r3(c.lean||0),r3(c.pitch||0),
    (c.braking?1:0)|(c.boosting?2:0)|(c.wing?4:0),r2(c.ram||0),c.aim?.pid||0,r2(c.spinTime||0),c.spinDir||0,r2(c.guard||0),
    w?w.phase:0,w?r2(w.t):0,r2(c.hover||0),round(r.integrity??100),
    r3(c.lift||0),r3(c.land||0),r3(c.bank||0),r3(c.kerb||0),r3(c.flap||0),...[0,1,2,3].map(i=>r2(c.dents?.[i]||0))]
  if(f)d.push(r2(f.loc.x),r2(f.loc.y),r2(f.loc.z),r3(f.direction),r3(f.angle),r3(f.roll))
  return d
}
function unpack(d){
  const s={at:performance.now(),s:d[0],l:d[1],v:d[2],lat:d[3],path:d[4],yaw:d[5],twist:d[6],steer:d[7],lean:d[8],pitch:d[9],flags:d[10],
    ram:d[11],aim:d[12],spinTime:d[13],spinDir:d[14],guard:d[15],wreck:d[16],wreckT:d[17],hover:d[18],integrity:d[19],
    lift:d[20],land:d[21],bank:d[22],kerb:d[23],flap:d[24],dents:d.slice(25,29),fly:null}
  if(d.length>=35)s.fly=d.slice(29,35)
  return s
}

// Called by the game every frame of an online race: moves other players' cars and sends ours
export function update(r,dt){
  if(!r.online||r!==race)return false
  const now=performance.now()
  for(const [pid,c] of remotes){
    const s=snaps.get(pid)
    if(!s){continue}
    if(now-s.at>STALE){removeRemote(pid);continue}
    if(c.finish)continue
    // Predict where the car is now from its last report, then ease out the error
    const lead=min(.4,(now-s.at)/1000+rtt/2000)
    const gp=s.path===2,edge=gp?8.6:limit(s.s,s.path)
    const ps=s.s+s.v*lead,pl=clamp(s.l+s.lat*lead*.5,-edge,edge)
    if(c.path!==s.path||abs(ps-c.s)>30){c.path=s.path;c.s=ps;c.l=pl}
    else{
      const k=1-exp(-dt*9)
      c.s+=s.v*dt;c.s+=(ps-c.s)*k;c.l+=(pl-c.l)*k
    }
    Object.assign(c,{v:s.v,lat:s.lat,yaw:s.yaw,twist:s.twist,steer:s.steer,lean:s.lean,pitch:s.pitch,
      braking:!!(s.flags&1),boosting:!!(s.flags&2),wing:!!(s.flags&4),ram:max(0,s.ram-lead),
      spinTime:max(0,s.spinTime-lead),spinDir:s.spinDir,guard:max(0,s.guard-lead),
      hover:s.hover,lift:s.lift,land:s.land,bank:s.bank,kerb:s.kerb,flap:s.flap,
      netWreck:s.wreck,netWreckT:s.wreckT+lead,netIntegrity:s.integrity})
    c.aim=s.aim===myId?r.me:s.aim?remotes.get(s.aim)||null:null
    for(let i=0;i<4;i++)c.dents[i]=s.dents[i]||0
    c.spin-=c.v*dt/.353
    c.dim=gp?1:shadow(c.s,c.path)
    if(s.fly){
      const [x,y,z,direction,angle,roll]=s.fly
      const prev=c.flightFrame
      c.flightFrame={loc:V(x,y,z),direction,angle,roll,zoom:0}
      // Carry the flight forward along its last motion so jumps stay smooth
      if(prev&&c.flyFrom){
        const span=(s.at-c.flyFrom.at)/1000
        if(span>.01&&span<.5)c.flightFrame.loc.addScaledVector(V(x-c.flyFrom.x,y-c.flyFrom.y,z-c.flyFrom.z),lead/span)
      }
      if(!c.flyFrom||c.flyFrom.at!==s.at)c.flyFrom={x,y,z,at:s.at}
    }else{c.flightFrame=null;c.flyFrom=null}
  }
  if(r.state!=='grid'&&ws?.readyState===1){
    sendClock+=dt
    if(sendClock>=SEND){sendClock=0;say({t:'st',d:pack(r)})}
  }
  return remotes.size>0
}

// ---------- race setup ----------
// After the game has reset a race for this room, replace the AI rivals with the room's players
export function populate(r){
  race=r;r.online=true;results=false
  if(!original)original=drivers.slice()
  remotes.clear();snaps.clear()
  const grid=r.cars.map(c=>({s:c.s,l:c.l,target:c.target}))
  const slot=i=>grid[clamp(i|0,0,grid.length-1)]
  const players=room?.players||[]
  const me=players.find(p=>p.id===myId)
  Object.assign(r.me,slot(me?.slot??0))
  const template=r.cars[1]||r.me,cars=[r.me]
  let id=1
  for(const p of players){
    if(p.id===myId||p.out||id>6)continue
    const c={...template,...slot(p.slot),id,pid:p.id,remote:true,model:p.model,paint:p.paint,wing:!!p.wing,
      v:0,lat:0,steer:0,yaw:0,twist:0,spin:0,lean:0,pitch:0,dents:[0,0,0,0],finish:0,flight:null,flightFrame:null,ramp:null,
      ram:0,aim:null,guard:0,strike:0,spinTime:0,knocks:0,cooldown:0,push:0,threat:null,warning:0,burn:0}
    drivers[id]=p.name
    const tag=document.getElementById('rival'+id);if(tag)tag.textContent=p.name
    cars.push(c);remotes.set(p.id,c);id++
  }
  r.cars=cars
  r.rank=1+cars.filter(c=>c.remote&&c.s>r.me.s).length
  r.respawn=null
  sendClock=0
}
function removeRemote(pid){
  const c=remotes.get(pid)
  remotes.delete(pid);snaps.delete(pid)
  if(!c||!race)return
  const i=race.cars.indexOf(c)
  if(i>0)race.cars.splice(i,1)
  for(const d of race.cars)if(d.aim===c){d.aim=null;d.ram=0}
}
function dropRemotes(){for(const pid of [...remotes.keys()])removeRemote(pid)}
function restoreNames(){
  if(!original)return
  original.forEach((n,i)=>{drivers[i]=n;const tag=document.getElementById('rival'+i);if(tag&&i)tag.textContent=n})
}
// The player left an online race (back to the lobby, restart, or the race was reset)
export function abandon(){
  if(race&&race.online){race.online=false}
  if(room&&room.state==='race'&&!finishes.has(myId))say({t:'quit'})
  remotes.clear();snaps.clear();race=null;restoreNames()
  hideResults()
  if(room)open()
}
export function finished(r){
  if(!r.online)return
  finishes.set(myId,r.time)
  say({t:'fin',time:r2(r.time)})
  results=true;showResults()
}

// ---------- RAM and knockouts between players ----------
contactHooks.knock=(r,a,v,dir,force)=>{
  if(!r.online||r!==race)return
  if(a===r.me&&v.remote){credited.set(v.pid,performance.now());say({t:'ev',k:'hit',to:v.pid,a:[dir,r2(force)]})}
  else if(v===r.me&&a.remote)say({t:'ev',k:'ko',to:a.pid,a:[]})
}
function onEvent(m){
  if(!race?.online)return
  const from=remotes.get(m.from)
  if(m.k==='hit'&&from)struck(race,from,race.me,m.a[0]>0?1:-1,clamp(m.a[1]||20,5,80))
  if(m.k==='ko'&&from){
    if(credited.get(m.from)>performance.now()-3000)return
    credited.set(m.from,performance.now())
    race.me.knocks++;race.boost=min(1,race.boost+.31);race.hit=.44
    race.events.push({kind:'impact',level:.63})
    race.callout='Knockout  ·  '+drivers[from.id]+'   +31% nitro';race.callTime=1.47
  }
}

// ---------- interface ----------
let autoAt=0,mode='race',laps=3
function build(){
  const button=document.createElement('button')
  button.id='onlineBtn';button.type='button'
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg><span>Online</span>'
  button.onclick=()=>{open();whenOpen(()=>{})}
  const panel=document.createElement('div')
  panel.id='online';panel.hidden=true
  panel.innerHTML=`<div class="ol-sheet" role="dialog" aria-modal="true" aria-labelledby="olTitle">
    <div class="ol-top"><b id="olTitle">Online race</b><button type="button" class="ol-x" aria-label="Close">×</button></div>
    <div class="ol-home">
      <label class="ol-name"><span>Your name</span><input id="olName" maxlength="12" autocomplete="off" spellcheck="false" placeholder="Driver"></label>
      <div class="ol-seg" data-k="mode"><button type="button" data-v="race">Grand Race</button><button type="button" data-v="gp">Formula GP</button></div>
      <div class="ol-seg ol-laps" data-k="laps"><button type="button" data-v="1">1 lap</button><button type="button" data-v="3">3 laps</button><button type="button" data-v="5">5 laps</button></div>
      <div class="ol-row"><button type="button" class="ol-primary" id="olQuick">Quick match</button><button type="button" id="olCreate">Create room</button></div>
      <div class="ol-row ol-join"><input id="olCode" maxlength="4" autocomplete="off" spellcheck="false" placeholder="Room code" aria-label="Room code"><button type="button" id="olJoin">Join</button></div>
    </div>
    <div class="ol-room">
      <div class="ol-code"><span>Room</span><b id="olCodeText"></b><button type="button" id="olShare">Share link</button></div>
      <div class="ol-seg" data-k="rmode"><button type="button" data-v="race">Grand Race</button><button type="button" data-v="gp">Formula GP</button></div>
      <div class="ol-seg ol-laps" data-k="rlaps"><button type="button" data-v="1">1 lap</button><button type="button" data-v="3">3 laps</button><button type="button" data-v="5">5 laps</button></div>
      <ul class="ol-players"></ul>
      <div class="ol-row"><button type="button" id="olLeave">Leave</button><button type="button" class="ol-primary" id="olStart">Start race</button></div>
    </div>
    <p class="ol-status" aria-live="polite"></p>
  </div>`
  const board=document.createElement('div')
  board.id='olResults';board.hidden=true
  board.innerHTML='<div class="ol-sheet"><div class="ol-top"><b id="olResTitle">Results</b></div><ol class="ol-list"></ol><div class="ol-row"><button type="button" class="ol-primary" id="olBack">Back to room</button></div></div>'
  document.body.append(button,panel,board)
  Object.assign(el,{button,panel,board,
    name:panel.querySelector('#olName'),code:panel.querySelector('#olCode'),status:panel.querySelector('.ol-status'),
    players:panel.querySelector('.ol-players'),codeText:panel.querySelector('#olCodeText'),start:panel.querySelector('#olStart'),
    list:board.querySelector('.ol-list'),resTitle:board.querySelector('#olResTitle')})
  panel.querySelector('.ol-x').onclick=close
  panel.onclick=e=>{if(e.target===panel)close()}
  el.name.oninput=()=>{api.setName(el.name.value);hello()}
  el.code.oninput=()=>{el.code.value=el.code.value.toUpperCase().replace(/[^A-Z]/g,'')}
  el.code.onkeydown=e=>{if(e.key==='Enter')joinCode()}
  panel.querySelector('#olQuick').onclick=()=>{if(!named())return;whenOpen(()=>say({t:'quick',mode,laps}));status('Finding a race…')}
  panel.querySelector('#olCreate').onclick=()=>{if(!named())return;whenOpen(()=>say({t:'create',mode,laps}))}
  panel.querySelector('#olJoin').onclick=joinCode
  panel.querySelector('#olLeave').onclick=()=>{say({t:'leave'});room=null;history.replaceState(null,'',location.pathname);draw()}
  el.start.onclick=()=>say({t:'start'})
  panel.querySelector('#olShare').onclick=share
  board.querySelector('#olBack').onclick=()=>{hideResults();api.lobby()}
  for(const seg of panel.querySelectorAll('.ol-seg'))seg.onclick=e=>{
    const b=e.target.closest('button');if(!b)return
    const k=seg.dataset.k,v=b.dataset.v
    if(k==='mode')mode=v;else if(k==='laps')laps=+v
    else if(k==='rmode')say({t:'set',mode:v});else if(k==='rlaps')say({t:'set',laps:+v})
    draw()
  }
  // Keep game keys out of the text fields
  for(const input of [el.name,el.code])input.addEventListener('keydown',e=>e.stopPropagation())
  const lobby=document.getElementById('lobby')
  const sync=()=>button.classList.toggle('away',!!lobby?.hidden||!!race?.online)
  if(lobby)new MutationObserver(sync).observe(lobby,{attributes:true,attributeFilter:['hidden']})
  sync()
  setInterval(()=>{if(room?.pub&&autoAt&&!el.panel.hidden)draw()},500)
}
function named(){if(el.name.value.trim())return true;el.name.focus();status('Enter your name first',true);return false}
function joinCode(){
  const code=el.code.value.trim().toUpperCase()
  if(code.length!==4){status('Room codes have 4 letters',true);return}
  if(!named())return
  whenOpen(()=>say({t:'join',code}))
}
async function share(){
  const url=location.origin+location.pathname+'?room='+room.code
  try{
    if(navigator.share){await navigator.share({title:'Velora',text:'Race me in Velora! Room '+room.code,url});return}
    await navigator.clipboard.writeText(url);status('Link copied')
  }catch{status(url)}
}
function status(text,bad=false){if(!el.status)return;el.status.textContent=text;el.status.classList.toggle('bad',bad)}
function open(){
  el.panel.hidden=false
  if(!el.name.value)el.name.value=api.profile().name||''
  wanted=true;connect();draw()
}
function close(){el.panel.hidden=true}
function draw(note){
  if(!el.panel)return
  const inRoom=!!room
  el.panel.classList.toggle('inroom',inRoom)
  const set=(k,v)=>el.panel.querySelectorAll(`[data-k="${k}"] button`).forEach(b=>b.classList.toggle('on',b.dataset.v===String(v)))
  set('mode',mode);set('laps',laps)
  el.panel.querySelector('.ol-home .ol-laps').hidden=mode!=='gp'
  if(!inRoom)return
  const host=room.host===myId
  el.codeText.textContent=room.code
  set('rmode',room.mode);set('rlaps',room.laps)
  el.panel.querySelector('.ol-room .ol-laps').hidden=room.mode!=='gp'
  for(const b of el.panel.querySelectorAll('[data-k="rmode"] button,[data-k="rlaps"] button'))b.disabled=!host
  el.players.innerHTML=room.players.map(p=>`<li><i style="--c:${hex(p.paint)}"></i><b>${esc(p.name)}</b><span>${esc(garage[p.model]?.name||'')}</span>${p.id===room.host?'<em>Host</em>':''}${p.id===myId?'<em class="you">You</em>':''}</li>`).join('')
  el.start.hidden=!host
  const left=autoAt?max(0,Math.ceil((autoAt-performance.now())/1000)):0
  status(note||(room.state==='race'?'Race in progress…':room.pub&&left?'Starting in '+left+' s':host?(room.players.length<2?'Share the code, or start now':'Ready when you are'):'Waiting for the host to start'))
}
function showResults(final=false){
  if(!el.board)return
  const rows=[...(room?.players||[])].map(p=>{
    const mine=p.id===myId,c=remotes.get(p.id)
    const time=finishes.get(p.id)??p.fin
    const s=mine?race?.me.s:c?.s
    return {p,time,s:s??0,out:p.out}
  })
  rows.sort((a,b)=>(a.time??Infinity)-(b.time??Infinity)||b.s-a.s)
  const fmt=t=>{const m=Math.floor(t/60),s=(t%60).toFixed(2).padStart(5,'0');return m+':'+s}
  el.list.innerHTML=rows.map(({p,time,out})=>`<li class="${p.id===myId?'me':''}"><i style="--c:${hex(p.paint)}"></i><b>${esc(p.name)}</b><span>${time!=null?fmt(time):out?'Left':final?'DNF':'Racing…'}</span></li>`).join('')
  el.resTitle.textContent=final?'Final results':'Results'
  el.board.hidden=false
}
function hideResults(){if(el.board)el.board.hidden=true;results=false}

export function mountOnline(options){
  api=options
  build()
  const code=new URLSearchParams(location.search).get('room')
  if(code&&/^[a-z]{4}$/i.test(code)){
    open();el.code.value=code.toUpperCase()
    if(el.name.value.trim())whenOpen(()=>say({t:'join',code:code.toUpperCase()}))
    else status('Enter your name, then tap Join')
  }
}
