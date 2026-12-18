import {garage as fleet,drivers} from './fleet.js'
import {gpTrack,pitEntry,canEnter} from './gptrack.js'
import {openWheel} from './singleseater.js'
import {timeLap,relative} from './grandprix.js'
import {hoops} from './gp-stunts.js'
import {makeGP,laps} from './porto.js'
import {jumpModels,stuntPose,flightView} from './stunts.js'
import {hub} from './hub.js'
import {markers} from './markers.js'
import {profileData,saveTour,maps,names,events,configure,brief,unit,available,nextEvent,finishes} from './tour.js'
import {watchRoad,rainfall,spray} from './weather.js'
import {effects} from './effects.js'
import {engine,mat,V,clamp,mix} from './engine.js'
import {materials} from './textures.js'
import {scene} from './scenery.js'
import {city,at,pose,heading,altitude,bend,half,stages,dirt,world,branch} from './route.js'
import {bonnetHeight} from './coachwork.js'
import {cars} from './car.js'
import {Race,approach,format,shifter,pedals} from './race.js'
import {cockpit,mountCockpit,shift,canGoFull,toggleFull} from './cockpit.js'
import {mountOnline,populate,update as onlineUpdate,abandon,finished} from './online.js'
import {fireFX,wreckOverlay,syncOverlay} from './wreck.js'
import {mount,hud,$,setSound,tagRivals,gpTable} from './hud.js'
import {AudioDrive} from './sound.js'
const {PI,sin,cos,min,max,abs}=Math
let fire=null,race=new Race(),touring=null,lapCount=3,drawGP,formulaCars,gate
const selectedStage=()=>page===4?makeGP(lapCount):page===0?maps[route]:world
const sound=new AudioDrive(),held=new Set(),touch=new Map()
let jumpMeshes,fx,env,renderCars,renderScene,ready=false,dirty=true,auto=false,paused=false,flash='',until=0,last=0,lastUI=0,quality=1,frameCount=0,mean=20
let mode=0,orbit=0,tilt=0,pointer=null,shake=0,zoom=0,camTurn=0,results='',help=false
let best=0,precip,tyres,gridTime=0,prevSky=-1e5
const bestKey=()=> 'velora5_'+race.stage.id+'_best'
const getBest=()=>{try{best=Number(localStorage[bestKey()])||0}catch{best=0}}
let page=1,model=1,route=0,job=0,list=false,hint='',previous=1,targets,medal='',next=null
const profile=profileData()
const shortName=value=>Array.from(value.replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').trim()).slice(0,9).join('')
race.driver=''
race.reset(fleet[model].paint,world,model)
try{
  race.driver=shortName(localStorage.veloraDriver||'')
  mode=clamp(Number(localStorage.alpineCamera)||0,0,2)
  const saved=Number(localStorage.veloraModel)
  if(fleet[saved])model=saved
  race.reset(fleet[saved]?Number(localStorage.alpinePaint)||fleet[model].paint:fleet[model].paint,world,model)
  sound.enabled=localStorage.alpineMute!=='yes'
  const event=events.flat().find(e=>e.key===localStorage.veloraLast)
  if(event&&available(profile,event)){route=event.i;job=event.j}
}catch{}
const save=(k,v)=>{try{localStorage[k]=v}catch{}}
let ramPending=false
const pressed=k=>held.has(k)||Array.from(touch.values()).includes(k)
// Pedals and the P-R-N-D selector act like a real automatic: brake never reverses, R reverses on the throttle
function keys(){
  const v=race.me.v,g=shifter.gear
  const turn=clamp(cockpit.turn+Number(pressed('right'))-Number(pressed('left')),-1,1)
  const throttle=pressed('gas')||pressed('boost')||auto&&g==='D',pedal=pressed('brake')
  const {gas,brake}=pedals(v,g,throttle,pedal)
  shifter.rev=throttle&&(g==='N'||g==='P')?1:0
  return {turn,gas,brake,boost:g==='D'&&pressed('boost'),slide:pressed('slide'),ram:ramPending||pressed('ram'),gear:g}
}
function announce(text,duration=1150){flash=text;until=performance.now()+duration;dirty=true}
const selected=()=>events[route][job]
function paint(c){
  const old=race.me.paint,other=race.cars.find(a=>a.paint===c)
  if(other)other.paint=old
  race.me.paint=c;save('alpinePaint',c);dirty=true
}
function clearView(){
  flash='';shake=zoom=orbit=tilt=camTurn=0;gridTime=0;prevSky=-1e5;lastUI=0;dirty=true
}
function refresh(){
  if(race.state!=='grid')return
  const value=page===1||page===4?(best?format(best):page===4?'Set a time':'– – : – –'):(profile.distance/1000).toFixed(2)+' km'
  hub({page,lapCount,driver:race.driver,route,job,list,profile,model,hint,paint:race.me.paint,sound:sound.enabled,best:value},api)
  const current=document.querySelector('.track.current')
  if(current&&current.parentElement.scrollWidth>current.parentElement.clientWidth)current.parentElement.scrollLeft=current.offsetLeft-current.parentElement.offsetLeft-12
  document.body.classList.toggle('garageOpen',page===3)
  dirty=true
}
function grid(){
  if(race.online)abandon()
  clearInputs();clearView();auto=false;list=false;hint='';paused=false;help=false
  $('menu').close();sound.mute()
  race.reset(race.me.paint,selectedStage(),model);race.me.wing=page===4||profile.wing;race.plan=profile.plan;getBest()
  hud(race,'');refresh()
}
function select(i){
  if(!ready||race.state!=='grid')return
  route=i;job=Math.max(0,events[i].findIndex(e=>available(profile,e)&&!profile.stars[e.key]))
  grid()
}
function choose(e){
  if(!available(profile,e))return
  page=0;route=e.i;job=e.j;save('veloraLast',e.key);grid()
}
const api={
 select,choose,
 laps(n){lapCount=n;grid()},
 driver(value){race.driver=shortName(value);save('veloraDriver',race.driver);dirty=true;return race.driver},
 page(i){if(page!==3)previous=page;page=i;grid()},
 car(delta){model=(model+delta+fleet.length)%fleet.length;save('veloraModel',model);paint(fleet[model].paint);grid()},
 plan(i,k){profile.plan[i]=profile.plan[i]===k?0:k;saveTour(profile);refresh()},
 clear(){profile.plan.fill(0);saveTour(profile);refresh()},
 list(){list=!list;refresh()},
 paint(c){paint(c);hint='';refresh()},
 hint(m){hint=m;refresh()},
 audio(){audio();refresh()},
 help(){pause();help=true;menuText()},
 wing(){profile.wing=!profile.wing;race.me.wing=profile.wing;saveTour(profile);refresh()},
 done(){page=previous;grid()},
 launch(){start(true)}
}
function start(automatic,relay=null){
  if(!ready||paused||list||page===3)return
  if(race.state==='grid'||relay){
    sound.activate()
    if(page===2&&!relay)relay={leg:0,distance:0,health:100,dents:[0,0,0,0],nitro:1}
    const stage=selectedStage()
    race.reset(race.me.paint,stage,model)
    race.plan=profile.plan
    const ev=page===0?selected():null
    if(ev)save('veloraLast',ev.key)
    clearView()
    configure(race,ev,relay,stage.gp||profile.wing)
    auto=automatic;race.start();last=performance.now()
    sound.beep(540,.22);hud(race,'');dirty=true
  }
}
function onlineStart(cfg){
  if(!ready)return
  if(paused){paused=false;help=false;$('menu').close()}
  race.online=false;list=false;touring=null
  page=cfg.gp?4:1
  if(cfg.gp)lapCount=cfg.laps
  grid();start(false)
  populate(race);hud(race,'');dirty=true
}
function enterGP(){
  if(!canEnter(race)||paused)return
  touring={race,auto}
  race=new Race();race.me.paint=touring.race.me.paint
  page=4;lapCount=3;grid();start(true)
}
function backHome(){
  if(!touring){grid();return}
  const color=race.me.paint
  page=1;race=touring.race;auto=touring.auto;touring=null
  clearInputs();clearView();getBest();paint(color)
  paused=false;help=false;$('menu').close();sound.activate();last=performance.now()
  hud(race,'');announce('Back on Crown Coast',1500)
}
function audio(){
  sound.enabled=!sound.enabled
  if(sound.enabled){sound.activate();sound.beep(660,.14)}else sound.mute()
  save('alpineMute',sound.enabled?'no':'yes');setSound(sound.enabled)
}
function switchCam(m){
  mode=m;save('alpineCamera',m);dirty=true;orbit=tilt=0
  if(!paused)announce(['Chase camera','Wide camera',race.stage.gp?'Cockpit camera':'Bonnet camera'][m])
  choices()
}
function clearInputs(){
  ramPending=false;pointer=null;touch.clear();held.clear()
  document.querySelectorAll('.pedal').forEach(b=>b.classList.remove('pressed'))
}
function choices(){
  document.querySelectorAll('[data-paint]').forEach(b=>b.classList.toggle('selected',+b.dataset.paint===race.me.paint))
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',+b.dataset.mode===mode))
}
function menuText(){
  const over=race.state==='finish',home=race.state==='grid',e=race.quest?.e
  const done=over&&e&&race.quest.stars>0
  $('gpResult').hidden=!(race.stage.gp&&over&&!help)
  if(!$('gpResult').hidden)gpTable(race,'gpResult')
  const ranking=['Victory','2nd place','3rd place','4th place','5th place','6th place','7th place']
  $('menu').className=(over?'over':'')+(help?' helping':'')
  document.querySelector('#menu .sub').textContent=(race.stage.gp?'Porto GP':race.stage.world?'Crown Coast':names[maps.indexOf(race.stage)])+(e?' / '+e.title:race.run?' / Endless':' / Velora')
  $('title').textContent=help?'How to play':over?race.failed||(e?done?'Event clear':'Try again':ranking[race.rank-1]):home?'Settings':'Paused'
  $('description').textContent=help?'Start gives you auto throttle. Steer with A / D or the arrows. W accelerates, S brakes, Shift boosts. Hold Space and steer to drift. Press X or tap RAM above 47 km/h near a rival. Watch for a counterattack. C changes camera. R retries. Choose your route by steering left or right at each split.':over?results:e?brief(e)+' Finish with your car intact.':race.run?'One car, one coast. Cross cyan gates to repair damage.':'Press X or tap RAM alongside a rival. A knockout restores nitro. Steer left or right at the junctions.'
  document.querySelector('[data-mode="2"]').textContent=race.stage.gp?'Cockpit':'Bonnet'
  if(race.stage.gp&&(help||!over)){
    $('description').textContent='Start GP uses auto throttle. Steer with A and D or the touch arrows. Take orange ramps at 108 km/h or more, fly through the tyre and land between the cyan lines for ERS. You can pass on the flat side. Follow yellow chevrons around tyre walls. Brake on red turns to recharge ERS. Hold Shift or tap the bolt to deploy it. DRS opens when following a rival on a marked straight. C changes camera.'
  }else if(help&&!e) $('description').textContent='Steer with A / D or arrows. W accelerates, S brakes, Shift boosts. Hold Space and turn to drift. Tap X beside a rival to ram. Take orange ramps and steer in the air to land on cyan. Take the Porto exit and press F for Formula GP. C changes camera. R retries.'
  $('backHome').textContent=touring?'Return to Coast':'World menu'
  $('medal').hidden=!over||help||!e
  $('medal').textContent=medal
  $('next').hidden=!done||help
  $('next').textContent='Next  ·  '+(next?.title||'Event')
  $('resume').textContent=over?'Retry':home?'Back':'Resume'
  $('restart').hidden=over||home||!!race.online
  $('backHome').hidden=home||help
  $('help').textContent=help?(home?'Settings':'Back'):'Controls'
  choices()
}
function pause(){
  if(paused||!ready)return
  paused=true;help=false;clearInputs();sound.mute();menuText();$('menu').showModal();dirty=true
}
function resume(){
  paused=false;last=performance.now();$('menu').close();dirty=true
  if(race.state!=='grid')sound.activate()
}
function reset(){
 const home=race.state==='grid'
 grid()
 if(!home)start(true)
}
function finish(){
  if(race.online){finished(race);clearInputs();dirty=true;return}
  const q=race.quest,e=q?.e,run=race.run
  if(run&&!race.failed){
    run.distance+=race.end-race.startAt
    run.leg++
    run.health=race.integrity;run.dents=race.me.dents.slice();run.nitro=race.boost
    clearInputs();start(true,run);return
  }
  next=null;medal=''
  if(run){
    const length=run.distance+race.me.s-race.startAt
    const record=length>profile.distance
    profile.distance=Math.max(profile.distance,length)
    results=(length/1000).toFixed(2)+' km  ·  Leg '+(run.leg+1)+(record?'  ·  New record':'  ·  Best '+(profile.distance/1000).toFixed(2)+' km')
    if(!saveTour(profile))results+='  ·  Session only'
  }else if(e){
    const n=q.stars,old=profile.stars[e.key]||0
    medal='★'.repeat(n)+'☆'.repeat(3-n)
    results=race.failed?brief(e):format(race.time)+'  ·  '+e.label+'  ·  '+unit(e.type,q.points)
    if(n){
      profile.stars[e.key]=Math.max(old,n)
      profile.best[e.key]=Math.min(profile.best[e.key]||Infinity,race.time)
      next=nextEvent(profile,e)
      if(!old&&e.type==='duel')results+='  ·  Unlocked '+finishes[e.i][0]+' paint'
      else if(!old)results+='  ·  '+events[e.i].filter(x=>profile.stars[x.key]).length+'/6 cleared'
      if(!saveTour(profile))results+='  ·  Session only'
    }else if(!race.failed)results+='  ·  '+brief(e)
  }else{
    const record=!best||race.time<best
    if(record){best=race.time;save(bestKey(),best)}
    results=format(race.time)+(record?' · New personal best':' · Best '+format(best))+' · '+race.me.knocks+' knockouts · '+race.jumps+' jumps · '+race.airMetres+' m airborne'
    if(race.stage.gp)results=timeLap(race.time)+'  ·  Fastest lap '+timeLap(Math.min(...race.times))+(record?'  ·  Personal best':'')+
      '  ·  '+race.rings+'/'+(hoops.length*race.stage.laps)+' rings  ·  '+race.perfect+' perfect  ·  '+race.airMetres+' m airborne'
  }
  pause()
}
function controls(){
  const board=$('gpOrder'),smallBoard=matchMedia('(max-height:765px),(max-width:970px)')
  const showAll=open=>board.setAttribute('aria-expanded',String(open))
  const fitBoard=()=>showAll(!smallBoard.matches)
  fitBoard()
  smallBoard.addEventListener('change',fitBoard)
  board.onclick=()=>showAll(board.getAttribute('aria-expanded')!=='true')
  $('pause').onclick=pause;$('camera').onclick=()=>switchCam((mode+1)%3)
  $('sound').onclick=audio;setSound(sound.enabled)
  $('resume').onclick=()=>{if(race.state==='finish')reset();else resume()}
  $('restart').onclick=reset
  $('next').onclick=()=>{if(next)choose(next)}
  $('backHome').onclick=backHome
  $('enterGP').onclick=enterGP
  $('help').onclick=()=>{help=!help;menuText()}
  $('menu').oncancel=e=>{e.preventDefault();if(race.state!=='finish')resume();else backHome()}
  $('full').hidden=!canGoFull()
  $('full').onclick=()=>toggleFull()
  document.onfullscreenchange=()=>$('full').textContent=document.fullscreenElement?'Exit full':'Full screen'
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchCam(+b.dataset.mode))
  document.querySelectorAll('[data-paint]').forEach(b=>b.onclick=()=>{
    paint(+b.dataset.paint);choices()
  })
  const bindings={KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',Space:'slide',KeyX:'ram',ShiftLeft:'boost',ShiftRight:'boost'}
  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT'){
      if(e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.target.blur()}
      return
    }
    if(!ready||paused||e.ctrlKey||e.metaKey||e.altKey)return
    if(list){if(e.code==='Escape')api.list();return}
    if(race.state==='grid'&&page===3){if(e.code==='Escape')api.done();if(['ArrowLeft','ArrowRight'].includes(e.code))api.car(e.code==='ArrowLeft'?-1:1);return}
    if(race.state==='grid'&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();if(!e.repeat)if(page===0)select((route+(e.code==='ArrowLeft'?5:1))%6);else if(page===4)api.laps(laps[(laps.indexOf(lapCount)+(e.code==='ArrowLeft'?2:1))%3]);else api.car(e.code==='ArrowLeft'?-1:1);return}
    const k=bindings[e.code]
    if(k||e.code==='Escape')e.preventDefault()
    if(e.repeat)return
    if(k){
      if(k==='gas'||k==='brake'&&!race.stage.gp)auto=false
      if(k==='ram'&&race.state==='race')ramPending=true
      held.add(k)
      if(k==='gas'||k==='boost')start(false)
    }
    if(e.code==='KeyQ'&&race.state!=='grid')shift(-1)
    if(e.code==='KeyE'&&race.state!=='grid')shift(1)
    if(e.code==='Escape'||e.code==='KeyP')pause()
    if(e.code==='KeyF')enterGP()
    if(e.code==='KeyC')switchCam((mode+1)%3)
    if(e.code==='KeyM'){audio();refresh()}
    if(e.code==='Enter'&&race.state==='grid'&&document.activeElement.tagName!=='BUTTON')start(true)
    if(e.code==='KeyR')reset()
  })
  window.addEventListener('keyup',e=>held.delete(bindings[e.code]))
  document.querySelectorAll('[data-k]').forEach(b=>{
    b.onpointerdown=e=>{
      if(!ready||paused)return
      e.preventDefault();b.setPointerCapture(e.pointerId)
      let k=b.dataset.k;touch.set(e.pointerId,k);b.classList.add('pressed')
      if(k==='ram'&&race.state==='race')ramPending=true
      if(k==='gas'||k==='brake'&&!race.stage.gp)auto=false
      if(k==='gas'||k==='boost')start(false)
    }
    b.onpointerup=b.onlostpointercapture=b.onpointercancel=e=>{touch.delete(e.pointerId);b.classList.remove('pressed')}
  })
  let road=$('road')
  road.onpointerdown=e=>{if(mode===2&&race.state!=='grid'||list||paused||!ready)return;road.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,id:e.pointerId,start:orbit,t:tilt}}
  road.onpointermove=e=>{
    if(pointer?.id!==e.pointerId)return
    orbit=pointer.start-(e.clientX-pointer.x)*4.7/innerWidth;tilt=clamp(pointer.t+(e.clientY-pointer.y)*4/innerHeight,-.86,3);dirty=true
  }
  road.onpointerup=road.onpointercancel=road.onlostpointercapture=e=>{if(pointer?.id===e.pointerId){pointer=null;orbit=(orbit+PI*9)%(PI*2)-PI;dirty=true}}
  window.onblur=()=>{clearInputs();if(['ready','race'].includes(race.state))pause()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)window.onblur()})
  window.onresize=()=>{dirty=true}
  road.addEventListener('webglcontextlost',e=>e.preventDefault())
  road.addEventListener('webglcontextrestored',()=>location.reload())
}
function render(){
  let canvas=$('road'),p=race.me,a=innerWidth/innerHeight
  const gp=!!race.stage.gp,home=race.state==='grid',garage=home&&page===3
  // Garage rotation persists after release. Restore full detail at every angle.
  const still=paused||(!pointer&&(garage||((home||race.state==='ready')&&abs(orbit)<.005)))
  const slim=1-clamp((a-.48)/.82,0,1)
  let pixels=still?(env.hardware?3000000:2300000):quality*(env.hardware?2120000:501000)
  let ratio=min(devicePixelRatio*(still?1.34:1),Math.sqrt(pixels/(innerWidth*innerHeight)))
  let W=max(1,Math.floor(innerWidth*ratio)),H=max(1,Math.floor(innerHeight*ratio))
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  let show=mode===0&&!pointer&&abs(orbit)<.02?clamp(1-race.time*.85,0,1):0
  let path=p.path,road=(s,l,y)=>at(s,l,y,path),h=heading(p.s,path),fov=(mode===2?66:mode===1?58:51)+zoom+slim*14
  let height=(mode===1?3.9:2.36)+show*.16+tilt+slim*.64
  let back=(mode===1?8.9:6.81)+slim*1.49+show*(.94+slim*.56)
  if(gp){height+=.44;back+=.46;fov+=3}
  let offset=mix(-camTurn*1.1,-2.34*(1-slim*.83),show)
  let local=p.l+offset
  let eye=road(p.s,local,height).add(V(-sin(h+orbit)*back,0,cos(h+orbit)*back))
  let grade=(altitude(p.s+6,path)-altitude(p.s-6,path))/12
  eye.y-=back*grade*cos(orbit)
  let target=road(p.s+(gp?7.65:mix(5,6.8,show)),p.l+camTurn*.7+show*(.93-.75*slim),.52+slim*.15-show*slim*.31)
  if(mode===1)target.y+=.32
  const inspect=abs(orbit)>.005||pointer
  if(inspect){
    const factor=pointer?1:clamp(abs(orbit)*3.6,0,1)
    const focus=road(p.s,p.l,.69)
    let inspectRadius=4.9+1.3*slim
    let d=min(inspectRadius,(sin(orbit)>0?half(p.s,path)+p.l:half(p.s,path)-p.l)/max(.001,abs(sin(orbit))))
    let pos=focus.clone().add(V(-sin(orbit+h)*d,1.36+tilt,cos(orbit+h)*d))
    eye.lerp(pos,factor);target.lerp(focus,factor)
  }
  if(mode===2){
    eye=road(p.s+.16,p.l,gp?1.172:bonnetHeight[model])
    target=road(p.s+10,p.l+p.yaw*9+.13,.58)
  }
  if(dirt(p.s,path)){
    const force=min(1,abs(p.v)/32)
    eye.y+=force*(.012*sin(p.s*1.8)+.008*cos(p.s*2.1))
    target.x+=force*.009*sin(p.s*1.54)
  }
  if(race.hit){
    eye.y+=.104*shake
    eye.x+=race.hit*.105*cos(race.time*84)
    fov+=race.hit*3.7
  }
  if(p.lift>0){
    const lift=p.lift*(mode===2?1:.61)
    eye.y+=lift
    target.y+=lift+(mode===2?p.bank*(gp?3:6):p.lift*(gp?.08:.22))
    if(gp)fov+=min(p.lift,4)*1.42
  }
  if(gp&&p.land>0&&!inspect)eye.y-=.077*Math.sin(p.land*24)*p.land/.26
  if(home){
    const tall=a<1.101,turn=orbit+(gp?(tall?.104:.312):garage?(tall?.26:.58):tall?.14:.443),dist=gp?(tall?9.12:8.57):tall?7.95:7.86
    const focus=road(p.s,p.l,gp?.8:model===6?1.01:model===5?.915:.8)
    fov=gp?(tall?53:clamp(60/a,38,49)):tall?51:clamp(57/a,34,49)
    // Keep the bumpers in view as the player turns to the wider side profile.
    const span=(gp?2.77:2.32)*abs(sin(turn))+1.085*abs(cos(turn))
    const radius=tall?min(gp?9.18:8.8,dist*(.51/Math.min(.51,a))):dist
    if(garage||inspect){
      const fit=span/((radius-.69)*a*(tall?.91:.591))
      fov=max(fov,Math.atan(fit)*360/PI)
    }
    const yaw=h+turn,aim=yaw-(tall?0:Math.atan(Math.tan(fov*PI/360)*a*.32))
    eye=focus.clone().add(V(-sin(yaw)*radius,(tall?1.25:1.0)+tilt+.06*cos(gridTime*.56),cos(yaw)*radius))
    target=eye.clone().add(V(sin(aim)*radius,-(eye.y-focus.y)+(gp?(tall?-.08:.475):tall?-.21:garage?0:-.095),-cos(aim)*radius))
  }
  if(p.flightFrame&&!inspect){
    const view=flightView(p,mode,slim)
    eye=view.eye;target=view.point;fov+=view.zoom*10
  }
  const camera=mat(eye.x,eye.y,eye.z).lookAt(eye,target,V(-p.lean*.39,1,0))
  const clock=race.time+gridTime
  if((gp||canEnter(race))&&!drawGP)drawGP=gpTrack(env)
  if(gp&&!formulaCars)formulaCars=openWheel(env)
  const vehicle=gp?formulaCars:renderCars
  const location=gp?'porto':String(race.startAt)
  if(home&&!pointer){
    const origin=road(p.s,p.l,1.1)
    env.sample(location,origin,!gp&&city(p.s),clock,()=>{
      if(gp)drawGP(race,origin)
      else renderScene(p.s,origin,true,true,clock,p.path,false,0)
    })
  }
  env.coat(location,home?1:gp?clamp(1-abs(relative(p,{s:0}))/294,0,1):clamp(1-(p.s-race.startAt)/213,0,1))
  watchRoad(env,camera,fov,race,(view,mirror,storm)=>{
   let eye=V().setFromMatrixPosition(view)
   if(gp)drawGP(race,eye)
   else renderScene(p.s,eye,inspect,mirror||!still&&!env.hardware,clock,p.path,mirror,storm)
   if(!home&&!gp){
     fx.road(race,view);targets(race);jumpMeshes(race);gate(race)
     if(!mirror)drawGP?.paddock(race)
   }
   for(let c of race.cars){
    if(home&&c!==p&&(page!==1&&!gp||pointer||Math.abs(orbit)>.005))continue
    if(mirror&&(c===p&&mode===2||abs(c.s-p.s)>86||c.path*p.path===-1))continue
    if(c.finish&&c!==p)continue
    if(p.flightFrame&&c!==p&&c.flightFrame&&c.flightFrame.loc.distanceTo(eye)<5.15)continue
    const gap=gp?relative(c,p):c.s-p.s
    if(c!==p&&(gap>(env.hardware?240:170)||gap<-(inspect?140:8)))continue
    const lod=mirror||(c!==p&&(abs(gap)>(gp?20:12)||(!env.hardware&&!still)))
    const placed=c.flightFrame?stuntPose(c):pose(c.s,c.l,c.yaw+c.twist,c.path)
    if(c.hover)placed.elements[13]+=c.hover
    vehicle(c,placed,lod,c===p&&mode===2&&!home)
  }
   if(!mirror){
     if(!gp)tyres(race,camera,clock)
     fx.debris(race,camera)
     fire?.(race,camera)
   }
  },clock)
  precip(race,camera,fov,clock)
  tagRivals(race,camera,fov,paused||inspect)
}
function frame(t){
  let dt=min(.55,max(0,(t-last)/1000));last=t
  if(!paused){
    if(race.state==='grid'||race.state==='ready'){
      gridTime+=dt
      if((race.stage.path===1||race.stage.end||page===3)&&!document.hidden&&t-prevSky>(env.hardware?65:176)){
        prevSky=t;dirty=true
      }
    }
    if(!pointer&&!(page===3&&race.state==='grid')&&(abs(orbit)>.001||abs(tilt)>.001)){orbit*=Math.exp(-dt*7);tilt*=Math.exp(-dt*7);dirty=true}
    if(race.cine&&!pointer){orbit=race.cine.orbit;tilt=race.cine.tilt;dirty=true}
    if(race.state==='race'||race.state==='ready'){
      let k=keys(),sdt=dt*(race.timeScale||1),iter=Math.ceil(sdt*120),count=Math.ceil(race.count)
      for(let i=0;i<iter;i++)race.step(sdt/iter,k)
      if(iter)ramPending=false
      if(Math.ceil(race.count)!==count)sound.beep(race.count>0?540:1050,race.count>0?.21:.52)
      shake=race.hit*sin(performance.now()*.115)
      camTurn=approach(camTurn,race.me.yaw*2.4,4.5,dt)
      zoom=approach(zoom,Math.abs(race.me.v)*.084+(race.charge?9:0),5,dt)
      sound.tick(race,k.slide&&race.me.v>6,race.time+gridTime)
      race.events.length=0
      if(race.state==='finish')finish()
      if(race.state==='ready'&&!dirty)hud(race,flash)
      else dirty=true
    }
  }
  if(race.online&&onlineUpdate(race,dt))dirty=true
  syncOverlay(race)
  if(flash&&t>until){flash='';dirty=true}
  if(dirty){
    let before=performance.now()
    render()
    if(t-lastUI>32||race.state!=='race'||flash){hud(race,flash);lastUI=t}
    dirty=false
    if(race.state==='race'&&!paused){
      mean=.8*mean+.2*(performance.now()-before)
      if(++frameCount%12===0){
        if(mean>30)quality=max(env.hardware?.42:.39,quality*.78)
        if(mean<16)quality=min(1,quality*1.1)
      }
    }
  }
  requestAnimationFrame(frame)
}
async function run(){
  mount();controls()
  mountCockpit({speed:()=>race.me.v,announce:t=>announce(t,1400),onTouch:k=>{if(k==='lever')auto=false}})
  wreckOverlay()
  mountOnline({
    start:onlineStart,
    lobby:()=>grid(),
    profile:()=>({name:race.driver,model,paint:race.me.paint,wing:race.me.wing}),
    setName:v=>{race.driver=shortName(v);save('veloraDriver',race.driver);refresh()},
    announce:(t,ms)=>announce(t,ms)
  })
  env=await engine($('road'))
  await materials(env)
  renderScene=scene(env);renderCars=cars(env);fx=effects(env);fire=fireFX(env,env.hardware);tyres=spray(env);precip=rainfall($('weather'))
  targets=markers(env);jumpMeshes=jumpModels(env);gate=pitEntry(env);grid();render()
  ready=true;dirty=false
  $('loading').style.opacity=0;setTimeout(()=>$('loading').remove(),300)
  requestAnimationFrame(frame)
}
run().catch(err=>{console.error(err);$('loadingText').textContent='Unable to start. Tap to reload.';$('loading').style.pointerEvents='auto';$('loading').onclick=()=>location.reload()})
