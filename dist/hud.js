import {nextJump} from './stunts.js'
import {canEnter} from './gptrack.js'
import {miniAt,miniPath,lapAt,lapLength,locationGP,progress,sectorStarts,energyZone} from './porto.js'
import {hoops,upcoming,entrySpeed,runup} from './gp-stunts.js'
import {gearGP,brakeGuide,timeLap,timing,driverName,gapToLeader} from './grandprix.js'
import {ready as ramReady,target} from './contact.js'
import {drivers} from './fleet.js'
import {district,forks,sector} from './route.js'
import {objective,names,maps} from './tour.js'
import {paints} from './car.js'
import {at,zone,total,heading,branch,stages,nextFork,adjacent,separation} from './route.js'
import {format,drivetrain,shifted} from './race.js'
const paths={
 eclipse:'M16 4A9 9 0 1 0 20 8M18 2V10M14 6H22M14 14A5 5 0 0 0 9 7A6 6 0 1 0 17 15',
 alpine:'M2 20L9 6L12 11L15.5 4L22 20ZM7 10L9 12L11 10M13 9L16 12L18 10',
 dirt:'M3 20L9 4M21 20L15 4M8 19L9 16M16 19L15 16M10 12L10.5 10M14 12L13.5 10',
 rain:'M6 14A4 4 0 0 1 6 6A6 6 0 0 1 17.4 7.4A3.5 3.5 0 0 1 18 14H6ZM8 17L7 20M13 17L12 20M18 17L17 20',
 body:'M4 10L6.5 5H17.5L20 10L22 12V18H2V12ZM4 10H20M5 14H8M16 14H19M5 18V20M19 18V20',
 sound:'M2 9H6L11 5V19L6 15H2ZM15 8Q19 12 15 16M18.5 5Q25 12 18.5 19',
 muted:'M2 9H6L11 5V19L6 15H2ZM16 9L22 15M22 9L16 15',
 camera:'M2 7H7L9 4H15L17 7H22V20H2ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
 pause:'M8 6H9V18H8ZM15 6H16V18H15Z',
 ram:'M3 4L11 12L3 20M12 4L20 12L12 20',
 slide:'M5 5H18L20 8L17 12H4L2 8ZM6 15C0 18 11 18 5 22M16 15C10 18 21 18 15 22',
 left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',
 boost:'M14 2L4 14H11L10 22L20 9H13Z',
 gas:'M5 20V5L19 2V20ZM9 9V16M12 8V16M15 7V16',
 brake:'M5 18L3 7Q2 5 5 5H19Q22 5 21 7L19 18ZM8 9L9 14M12 9V14M16 9L15 14',
 timer:'M10 2H14M12 2V5M19 7L21 5M12 9V13L15 15M20.2 13.2A8.2 8.2 0 1 1 3.8 13.2A8.2 8.2 0 1 1 20.2 13.2',
 flag:'M3 22V3M3 4C9 0 14 8 21 4V15C14 19 9 11 3 15M9 4V14M15 6V16M3 9C9 5 14 13 21 9'
}
export const $=id=>document.getElementById(id)
const h=React.createElement,div=(className,...children)=>h('div',{className},...children)
const item=(id,cls='')=>h('span',{id,className:cls})
const svg=(box,attrs,...c)=>h('svg',{viewBox:box,'aria-hidden':'true',...attrs},...c)
const path=(d,attrs={})=>h('path',{d,...attrs})
const icon=(name,id)=>svg('0 0 24 24',{},path(paths[name],{id}))
function button(id,label,name){return h('button',{id,title:label,'aria-label':label},icon(name,id+'Icon'))}
function gauge(){
 let ticks=Array.from({length:61},(_,i)=>path('M100 7V'+(i%5?14:19),{key:i,stroke:'currentColor',strokeWidth:i%5?2:3,transform:'rotate('+(i*4.4-132)+' 100 100)'}))
 const arc='M31 163A93.5 93.5 0 1 1 169 163',boost='M48 177Q100 212 152 177'
 return div('meter',svg('0 0 200 200',{className:'dial'},
   h('g',{color:'#fff9'},...ticks),
   path(arc,{stroke:'#fff5',strokeWidth:1.3,fill:'none'}),
   path(arc,{stroke:'#ff5622',id:'rpm',pathLength:100,strokeWidth:5,fill:'none'}),
   path(boost,{stroke:'#ffffff50',strokeWidth:5,fill:'none',strokeLinecap:'round'}),
   path(boost,{stroke:'#ff7b38',id:'nitro',pathLength:100,strokeWidth:5,fill:'none',strokeLinecap:'round'})),
   item('speed','mph'),div('label','KM/H'),item('gear','gear'))
}
function map(){
  return div('mini',svg('0 0 200 150',{},
    ...[14,6].map((w,i)=>path('',{key:i,id:'line'+i,stroke:i?'white':'#12131bb8',strokeWidth:w,fill:'none',strokeLinejoin:'round'})),
    ...[0,1].map(i=>path('',{key:'alt'+i,id:'alt'+i,stroke:i?'#ffbc55':'#59e1bf',strokeWidth:4.8,fill:'none',strokeLinejoin:'round'})),
    h('g',{className:'gpDots'},...hoops.map(g=>{
      const [cx,cy]=miniAt(g.s)
      return h('circle',{key:g.i,cx,cy,r:5.1,stroke:'#ffb735',fill:'#181a23',strokeWidth:3})
    })),
    ...Array.from({length:6},(_,i)=>h('circle',{key:i,id:'dot'+(i+1),r:4,stroke:'#16171c',strokeWidth:1.5,fill:'#fff'})),
    ...[0,1].map(n=>path('M-5 -4H5L0 5Z',{key:'t'+n,id:'traffic'+n,fill:'#ff6939',stroke:'#101214',strokeWidth:1.5})),
    path('M100 106L89 132L100 128L111 132Z',{id:'playerDot',fill:'#ff5721',stroke:'white',strokeWidth:2.5,strokeLinejoin:'round'})))
}
function standings(id){
 const live=id==='gpOrder'
 return h(live?'button':'div',{id,hidden:true,...live?{'aria-label':'Toggle race standings','aria-expanded':false}:{}},
  h('span',{className:'raceTitle'},h('b',null,live?'Live':'Finish order'),item(id+'Counter')),
  ...drivers.map((_,i)=>h('span',{className:'pilot',key:i},
    h('b',null,i+1),h('i'),item(id+'Name'+i),item(id+'Gap'+i))))
}
export function gpTable(r,id){
 const list=timing(r),box=$(id)
 content(id+'Counter',id==='gpOrder'?r.rings+'/'+(hoops.length*r.stage.laps)+' rings':r.longest+' best streak')
 for(const [i,c] of list.entries()){
    const el=box.children[i+1],me=c===r.me
    if(el.hidden)el.hidden=false
    const important=me||i===(r.rank===1?1:r.rank-2)
    const state='pilot'+(me?' player':'')+(important?' near':'')
    if(el.className!==state)el.className=state
    const paint='#'+c.paint.toString(16).padStart(6,'0')
    if(el.dataset.col!==paint){
      el.style.setProperty('--driver',paint);el.dataset.col=paint
    }
    content(id+'Name'+i,driverName(r,c))
    content(id+'Gap'+i,gapToLeader(c,list[0]))
 }
 for(let i=list.length+1;i<box.children.length;i++)if(!box.children[i].hidden)box.children[i].hidden=true
}
function HUD(){
 return h('main',null,
  h('div',{id:'rivalTags','aria-hidden':'true',hidden:true},...drivers.slice(1).map((name,i)=>h('span',{key:i,id:'rival'+(i+1),hidden:true},name))),
  h('header',null,svg('0 0 58 42',{},path('M1 3H14L24 23L39 3H50L22 40Z',{fill:'#ff5426'}),path('M51 3H58L31 40H24Z',{fill:'white'})),div('name',div('word','VELORA'),div('sub','Alpine Run'))),
  div('tele',div('readout',icon('timer'),item('clock')),div('bar',h('b',{id:'progress'}),...[20,40,60,80].map(p=>h('i',{key:p,style:{left:p+'%'}}))),item('route','route')),
  h('nav',null,button('sound','Mute engine','sound'),button('camera','Change camera (C)','camera'),button('pause','Race menu (Esc)','pause')),
  h('aside',{id:'vitals',hidden:true},
   ...[['body','Body'],['boost','Nitro']].map(([k,label])=>h('div',{key:k,className:'status '+k},icon(k),h('span',{id:k+'Label'},label),h('i',null,h('b',{id:k+'Bar'})),item(k+'Pct')))),
  standings('gpOrder'),
  h('div',{id:'mission',hidden:true},item('what'),item('how'),item('rating')),
  h('div',{id:'target',hidden:true}),
  h('div',{id:'warning',hidden:true},'Oncoming traffic'),
  h('div',{id:'choice',hidden:true},item('roadL'),item('distance'),item('roadR')),
  map(),div('pos',div('place',item('rank'),h('i',null,'/'),h('small',{id:'field'},'7')),div('',div('label','POSITION'),item('loc','loc'))),gauge(),
  h('div',{id:'combat',hidden:true},item('ko'),item('strike')),
  h('div',{id:'guide',hidden:true},item('hintLeft'),item('hintRight'),h('i',{id:'aimLine',hidden:true},h('b',{id:'reticle'}))),
  h('button',{id:'enterGP',hidden:true},icon('flag'),'Porto GP',h('b',null,'3 laps'),h('kbd',null,'F')),
  h('div',{id:'launch',hidden:true}),
  h('div',{className:'message',id:'message','aria-live':'polite'}),
  div('controls',...['left','right','slide','boost','brake','gas','ram'].map((k,i)=>h('button',{key:k,'data-k':k,'aria-label':['Steer left','Steer right','Drift','Boost','Brake','Accelerate','Ram rival'][i],className:'pedal'},icon(k)))),
  h('dialog',{id:'menu'},div('sub','Velora  /  Alpine Run'),h('h1',{id:'title'}),h('p',{id:'description'}),
   standings('gpResult'),
   h('div',{id:'medal'}),h('button',{id:'next',className:'primary'},'Next event'),h('button',{id:'backHome'},'World menu'),
   div('label','PAINT'),div('swatches',...paints.map((hex,i)=>h('button',{key:i,className:'swatch','data-paint':hex,'aria-label':['Racing red','Sunburst yellow','Lapis blue','Pearl white','Graphite','Turquoise'][i],style:{background:'#'+hex.toString(16).padStart(6,'0')}}))),
   div('label','CAMERA'),div('modes',...['Chase','Wide','Bonnet'].map((v,i)=>h('button',{key:v,'data-mode':i},v))),
   h('button',{className:'primary',id:'resume'},'Resume'),
   div('options',h('button',{id:'restart'},'Restart'),h('button',{id:'help'},'Controls'),h('button',{id:'full'},'Full screen'))))
}
export function mount(){
  const root=ReactDOM.createRoot($('app'))
  ReactDOM.flushSync(()=>root.render(h(HUD)))
}
export function setSound(value){
  $('soundIcon').setAttribute('d',paths[value?'sound':'muted'])
  $('sound').title=value?'Mute engine (M)':'Enable sound (M)'
  $('sound').setAttribute('aria-label',$('sound').title)
}
function aim(r){return ramReady(r)?target(r,r.me,r.aimDir)||target(r):null}
// Screen positions derive from the same chase, wide or bonnet camera as the scene.
export function tagRivals(r,camera,fov,hide){
  const group=$('rivalTags')
  group.hidden=hide||!!r.me.flightFrame||!r.stage.gp&&!r.stage.world||r.cars.length<2||r.state!=='race'||r.time<.77||r.repair>0
  if(group.hidden)return
  const p=r.me,focus=r.stage.gp?null:aim(r),inv=camera.clone().invert(),W=innerWidth,H=innerHeight,small=W<730||H<500
  const scale=H*.5/Math.tan(fov*Math.PI/360)
  const taken=[],h=small?23:31,w=small?58:80
  for(let el of group.children)el.hidden=true
  const rivals=r.cars.slice(1).filter(d=>!d.flightFrame&&d.path===p.path&&!d.finish&&!d.spinTime&&d.s-p.s<42&&(d.s-p.s>1.4||d===focus))
  rivals.sort((a,b)=>a===focus?-1:b===focus?1:a.s-b.s)
  for(let d of rivals){
    const selected=d===focus,threat=d.threat===p||d.ram&&d.aim===p
    if(!selected&&!threat&&(taken.length>=(small?1:3)||small&&d.s-p.s>18))continue
    const pos=at(d.s,d.l,(d.model===6?1.89:d.model===5?1.75:1.57)+(d.lift||0),d.path).applyMatrix4(inv)
    const z=Math.max(.15,-pos.z)
    let x=W*.5+pos.x*scale/z,y=H*.5-pos.y*scale/z
    let edge=''
    if(pos.z>-.25||x<w*.6||x>W-w*.6||y>H*.67){
      if(!selected&&!threat)continue
      edge=d.l<p.l?' port':' starboard'
      x=edge===' port'?w*.65:W-w*.65
      y=H*.54
    }
    if(y<H*.22||y>H*.76||!edge&&taken.some(([a,b])=>Math.abs(a-x)<w&&Math.abs(y-b)<h))continue
    if(!edge&&r.callTime>0&&Math.abs(x-W*.5)<135&&y<H*.38+h*.6)continue
    const tag=$('rival'+d.id)
    tag.className=(threat?'danger':selected?'locked':'')+edge
    tag.style.cssText='--car:#'+d.paint.toString(16).padStart(6,'0')+';left:'+Math.round(x)+'px;top:'+Math.round(y)+'px;opacity:'+(selected||threat?1:Math.max(.48,1-(d.s-p.s)*.013))
    tag.hidden=false
    taken.push([x,y])
  }
}
// Online races can have fewer cars, and players can leave mid-race: park unused dots off the map
function hideDots(r){const ids=new Set(r.cars.map(c=>c.id));for(let i=1;i<7;i++)if(!ids.has(i))$('dot'+i)?.setAttribute('cx',-60)}
function mini(r){
  let p=r.me,o=at(p.s,p.l,0,p.path),hd=heading(p.s,p.path)
  if(r.stage.gp){
    for(let i=0;i<2;i++){
      $('line'+i).setAttribute('d',miniPath)
      $('alt'+i).setAttribute('d','')
      $('traffic'+i).setAttribute('transform','translate(-50 0)')
    }
    hideDots(r)
    for(let c of r.cars.slice(1)){
      let dot=$('dot'+c.id),[x,y]=miniAt(c.s)
      dot.setAttribute('cx',x);dot.setAttribute('cy',y)
      dot.style.fill='#'+c.paint.toString(16).padStart(6,'0')
    }
    const [x,y]=miniAt(p.s)
    $('playerDot').setAttribute('transform','translate('+x+' '+y+') rotate('+(hd*180/Math.PI)+') scale(.73) translate(-100 -119)')
    return
  }
  $('playerDot').removeAttribute('transform')
  function x(s,l=0,b=0){
    let d=at(s,l,0,b).sub(o)
    return 100+.47*(Math.cos(hd)*d.x+Math.sin(hd)*d.z)+l*.37
  }
  let path='M100 155',sides=['','']
  for(let i=0;i<42;i++){
    let s=p.s+5*i,f=branch(s),y=120-i*3.1
    if(f)for(let j=0;j<2;j++){
      let h=j?1:-1,pt=x(s,0,h)+' '+y
      if(r.stage.path&&h!==r.stage.path)continue
      sides[j]+=(sides[j]?' L':'M')+pt
    }
    path+=' L'+x(s,0,f?p.path||Math.sign(p.l)||1:0)+' '+y
  }
  for(let j=0;j<2;j++){
    $('line'+j).setAttribute('d',path)
    $('alt'+j).setAttribute('d',sides[j])
  }
  let upcoming=r.traffic.filter(t=>t.s>p.s&&t.s<r.end&&t.s-p.s<180&&!t.crash)
  for(let i=0;i<2;i++){
    let t=upcoming[i]
    $('traffic'+i).setAttribute('transform',t?'translate('+(x(t.s,t.l,t.path)-3)+' '+(120-.62*(t.s-p.s))+')':'translate(-50 0)')
  }
  hideDots(r)
  for(let c of r.cars.slice(1)){
    let dot=$('dot'+c.id)
    dot.setAttribute('cx',x(c.s,c.l,c.path));dot.setAttribute('cy',120-.62*(c.s-p.s))
    dot.style.fill='#'+c.paint.toString(16).padStart(6,'0')
  }
}
function content(id,value){const el=$(id);if(el.textContent!==String(value))el.textContent=value}
function guidance(r){
  const p=r.me,g=$('guide'),f=p.flight
  g.hidden=true;$('aimLine').hidden=true;$('enterGP').hidden=!canEnter(r)
  if(r.state!=='race'||r.repair||r.quest)return
  if(r.stage.gp){
    const t=brakeGuide(p)
    const task=upcoming(r)
    if(task&&(p.flyGP||t.gap>0&&!t.late||task.meters<73)){
      const {g:a,meters}=task
      g.hidden=false
      if(a.kind==='wall'){
        const clear=p.l*a.side<-.85
        g.className=clear?'aligned':meters<40?'late':''
        content('hintLeft',a.side>0?'Keep left':'Keep right')
        content('hintRight','Tyres  ·  '+Math.max(0,Math.ceil(meters-2))+' m')
        return
      }
      const gap=p.l-a.l,lined=Math.abs(gap)<(p.flyGP?1.9:2.52)
      g.className=lined&&(p.v>=entrySpeed||p.flyGP)?'aligned':''
      $('aimLine').hidden=false
      $('reticle').style.left=Math.max(1,Math.min(99,50+gap*7.21))+'%'
      if(p.flyGP){
        content('hintLeft',p.flyGP.passed?'Land on cyan':'Through the ring')
        content('hintRight',Math.round(p.s-p.flyGP.start)+' m air')
      }else{
        const dist=Math.ceil(meters-runup)
        content('hintLeft',dist<=0?'Launch':(a.side<0?'Left':'Right')+' ramp  ·  '+dist+' m')
        content('hintRight',p.v<entrySpeed?'108+ km/h':lined?'On line':'Ring '+(a.i+1))
      }
      return
    }
    if(t.gap>178)return
    g.hidden=false;g.className=t.late?'late':t.gap<0?'aligned':''
    content('hintLeft',(t.dir==='Left'?'↰  ':'↱  ')+'T'+t.number+(t.gap>0?'  ·  '+Math.ceil(t.gap)+' m':'  ·  '+t.dir))
    content('hintRight',(t.late?'Brake  ':'')+t.speed+' km/h')
    return
  }
  if(!r.stage.world)return
  const a=f?.a||p.ramp||nextJump(p)
  if(!a)return
  const aligned=f?Math.abs(f.offset)<1.56:!!p.ramp||Math.abs(p.l-a.l)<2.78
  g.hidden=false;g.className=aligned?'aligned':''
  if(f){
    content('hintLeft','Air  ·  '+Math.round(f.u*a.metres)+' m')
    content('hintRight',a.to)
    $('aimLine').hidden=false
    $('reticle').style.left=50+f.offset*9.23+'%'
  }else{
    content('hintLeft',p.ramp?'Launch':(a.l<0?'↖  Left':'Right  ↗')+' ramp')
    content('hintRight',p.ramp?'To '+a.to:Math.max(0,Math.ceil(a.s-p.s-22))+' m  ·  '+a.to)
  }
}
export function hud(r,flash){
  const gp=!!r.stage.gp
  let p=r.me,[gear,rpm]=shifted(gp?gearGP(p.v):drivetrain(p.v,r.gas))
  document.body.classList.toggle('gp',gp)
  $('edges').classList.toggle('boost',!!r.charge);$('edges').style.setProperty('--impact',Math.max(0,r.hit*.56));content('rank',r.rank);content('loc',gp?locationGP(p.s):zone(p.s,p.path));content('clock',format(r.time));content('gear',gear)
  content('speed',Math.round(3.6*Math.abs(p.v)))
  $('rpm').setAttribute('stroke-dasharray',(rpm*100)+' 100')
  $('nitro').setAttribute('stroke-dasharray',r.boost*100+' 100')
  $('nitro').setAttribute('stroke',r.charge?'#90efff':'#ff9a58')
  $('launch').hidden=true
  const grid=r.state==='grid'
  document.querySelector('main').hidden=grid
  $('lobby').hidden=!grid
  $('gpOrder').hidden=!gp||grid||r.state==='finish'
  if(grid)return
  if(gp)gpTable(r,'gpOrder')
  const q=r.quest
  document.querySelector('header .sub').textContent=gp?'Porto GP':r.stage.world?district(p.s):names[maps.indexOf(r.stage)]
  const duel=r.cars.length>1&&!gp&&!p.flightFrame
  document.querySelector('[data-k=slide]').hidden=gp
  content('boostLabel',gp?'ERS':'Nitro')
  guidance(r)
  const hitButton=document.querySelector('[data-k=ram]')
  $('combat').hidden=!gp&&(!duel||!!q)
  hitButton.hidden=!duel
  if(gp){
    $('combat').className=r.drs?'drs':''
    content('ko',timeLap(r.time-r.lapStart))
    const best=r.times.length?'Best '+timeLap(Math.min(...r.times)):'Lap time'
    content('strike',r.ers?'ERS  ·  Deploy':r.drs?'DRS open':energyZone(p.s)?'DRS zone':best)
  }else if(duel){
    const mark=aim(r)
    hitButton.classList.toggle('within',!!mark)
    hitButton.classList.toggle('recover',!!p.cooldown)
    $('combat').className=mark?'within':''
    content('ko',p.knocks+' KO'+(r.jumps?'  ·  '+r.jumps+' AIR':''))
    content('strike',p.spinTime?'Spin out':p.cooldown?'RAM  '+p.cooldown.toFixed(1)+'s':mark?'RAM  ·  '+drivers[mark.id]:p.v>13?'RAM ready':'RAM  ·  47 km/h')
  }
  content('field',r.cars.length)
  document.querySelector('.pos').hidden=r.cars.length===1
  $('mission').hidden=!q
  $('target').hidden=true
  if(q){
    const [label,value]=objective(r)
    content('what',label);content('how',value)
    content('rating',r.run?'':'★'.repeat(q.stars)+'☆'.repeat(3-q.stars))
    $('mission').className=q.active?'active':''
    const m=q.marks[q.next]
    if(m&&m.s-p.s<145&&r.state==='race'&&r.time>.9&&!r.repair){
      const dx=m.x-p.l
      const tag={gates:'Gate',rush:'Time',avoid:'Dodge',jump:'Ramp',speed:'Radar'}[m.type]
      const direction=m.type==='speed'?'':m.type==='avoid'?(Math.abs(dx)<2.5?(m.x>=0?'← ':'→ '):'✓ '):Math.abs(dx)<m.half?'✓ ':dx<0?'← ':'→ '
      content('target',direction+tag+'  ·  '+Math.ceil(m.s-p.s)+' m')
      $('target').hidden=false;$('target').className=m.type
    }
  }
  for(let [i,tick] of document.querySelectorAll('.bar i').entries()){
    const pct=gp?(sectorStarts[i+1]??lapLength)/lapLength*100:r.stage.world?(i+1)*20:1600*(i+1)/(r.end-r.startAt)*100
    tick.hidden=pct>=100;tick.style.left=pct+'%'
  }
  $('vitals').hidden=r.state==='grid'
  $('vitals').classList.toggle('critical',r.integrity<35)
  $('vitals').classList.toggle('charging',!!r.charge)
  for(let [k,n] of [['body',Math.ceil(r.integrity)],['boost',Math.round(r.boost*100)]]){
    $(k+'Bar').style.width=n+'%';content(k+'Pct',n+'%')
  }
  $('warning').hidden=!!p.flightFrame||r.state!=='race'||r.repair>0||!r.traffic.some(t=>!t.crash&&t.s<r.end+4&&t.s-p.s>4&&t.s-p.s<Math.max(34,(p.v+t.v)*1.32)&&adjacent(t,p)&&Math.abs(separation(t,p))<2.63)

  let f=nextFork(p.s)
  let choosing=r.state==='race'&&!p.path&&!r.repair&&f&&f.a-p.s<190
  $('choice').hidden=!choosing
  if(choosing){
    const plan=r.plan?.[forks.indexOf(f)]
    content('roadL',(plan===-1?'★  ':'↖  ')+f.left);content('roadR',f.right+(plan===1?'  ★':'  ↗'))
    content('distance',Math.max(1,Math.round(f.a-p.s))+' m')
    $('choice').className=p.l<0?'left':'right'
  }
  $('progress').style.width=(gp?(p.finish?100:progress(p.s)/lapLength*100):Math.max(0,(p.s-r.startAt)/(r.end-r.startAt)*100))+'%'
  content('route',gp?'LAP '+lapAt(p.s,r.stage.laps)+' / '+r.stage.laps+'   ·   S'+r.segment:(Math.max(p.s-r.startAt,0)/1000).toFixed(2)+' / '+((r.end-r.startAt)/1000).toFixed(2)+' KM')
  mini(r)
  let ready=r.state==='ready',go=r.state==='race'&&r.time<.7
  let text=ready?Math.ceil(r.count):go?'GO!':r.wreck?r.wreck.label:r.repair?'Repairing  '+r.repair.toFixed(1)+'s':flash||(r.callTime>0?r.callout:!r.gas&&p.v<.2&&r.state==='race'?'Accelerate to drive':r.showSplit&&!r.run?'Checkpoint '+r.split+' / '+(Math.ceil((r.end-r.startAt)/1600)-1):'')
  content('message',text);$('message').className='message '+(ready||go?'large':text?'small':'')
}
