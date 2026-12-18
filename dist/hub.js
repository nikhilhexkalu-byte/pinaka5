import {hoops} from './gp-stunts.js'
import {lapKm,miniPath,miniAt,laps} from './porto.js'
import {maps,names,events,km,brief,requirements,completed,score,unit,available,finishes} from './tour.js'
import {garage as fleet} from './fleet.js'
import {forks,world} from './route.js'
import {paints} from './car.js'
const h=React.createElement
const block=(className,...children)=>h('div',{className},...children)
const button=(label,cls,fn,...c)=>h('button',{className:cls,'aria-label':label,onClick:fn},...c)
const icons={
 star:'M12 2.5l3 6 6.5 1-4.75 4.7L18 21l-6-3.15L6 21l1.25-6.8L2.5 9.5l6.5-1Z',
 list:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 flag:'M4 21V4q4-3 8 0t8 0v11q-4 3-8 0t-8 0M4 9q4-3 8 0t8 0M9 3v11M15 5v11',
 volume:'M11 4 6 9H2v6h4l5 5ZM15 9q4 3 0 6M18 6q7 6 0 12',
 mute:'M11 4 6 9H2v6h4l5 5ZM16 9l6 6M22 9l-6 6',
 help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9.4 9a2.7 2.7 0 1 1 4 2.3q-1.4.6-1.4 2.1m0 3.4v-.2',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 check:'m4 12 5 5 11-11',arrow:'M3 12h17M13 5l7 7-7 7',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
 close:'M5 5l14 14M19 5 5 19',pin:'M12 22s8-8.2 8-13A8 8 0 0 0 4 9c0 4.8 8 13 8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 trophy:'M6 3h12v5a6 6 0 0 1-12 0zM6 5H2q0 8 6 7M18 5h4q0 8-6 7M12 14v6m-5 1h10'
}
const ic=(key,fill=false)=>h('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},h('path',{d:icons[key],stroke:'currentColor',strokeWidth:1.85,strokeLinejoin:'round',strokeLinecap:'round',fill:fill?'currentColor':'none'}))
const stars=n=>block('stars',...[1,2,3].map(i=>h('i',{key:i,className:n>=i?'gold':''},ic('star',true))))
const num=n=>String(n).padStart(2,'0')
export const tabs=['Events','Grand Race','Endless','Garage','Formula GP']
const ribbon=[
 [6,[5],'Alpine Run','Start'],[27,[0,1],'Dirt / Rain','6.6 km'],[49,[2],'Eclipse Bay','9.6 km'],[70,[3],'Red Mesa','14.4 km'],[93,[4],'Polar Run','Finish']
]
const svgLine=(tag,stroke,w,d,extra={})=>h('path',{key:tag,d,stroke,strokeWidth:w,'vectorEffect':'non-scaling-stroke',fill:'none',strokeLinecap:'round',...extra})
function circuit(api,quick){
 const line='M 57,48 C87,74 100,4 142,36 S217,78 258,40 S309,82 357,44 S444,6 490,40 S537,69 588,46 S626,27 662,46 S706,60 733,31 S798,83 843,39 S879,37 930,41'
 const alternate='M 145,38 C180,73 208,-2 268,34 S318,40 364,40 M 491,41 C533,66 541,5 585,47 M 731,34 C770,-5 811,70 851,32'
 return h('button',{className:'circuit',onClick:api.list,'aria-label':'Plan the route through 14 junctions'},
   block('lineup',block('hat',ic('pin'),'Route overview'),block('dashline'),h('span',null,'14 junctions'),h('i'),h('span',null,'15 tunnels'),quick?h('i'):null,quick?h('span',null,'20 jumps'):null),
   block('atlas',h('svg',{className:'roadArt',viewBox:'0 0 1000 90',preserveAspectRatio:'none','aria-hidden':'true'},
    svgLine(0,'#0b111c',9,line),svgLine(1,'#0b111c',7,alternate),svgLine(2,'#50d9cd',2.5,alternate),svgLine(3,'#ff6032',3.4,line),svgLine(4,'#ffffff77',1,line,{strokeDasharray:'5 7'})),
    ...ribbon.map(([x,ids,title,location],i)=>h('span',{className:'waypoint',style:{left:x+'%'},key:i},
      block('rings',...ids.map(j=>h('img',{key:j,src:maps[j].id+'-track.webp',alt:'',draggable:false}))),
      h('b',null,title),h('small',null,location)))))
}
function planner(profile,api){
 return block('eventShade',block('eventWindow routePlan',
   block('sheetHeading',block('hat',ic('pin'),'Crown Coast  /  27.2 km'),button('Close route map','tiny',api.list,ic('close'))),
   h('h2',null,'Plan your route'),
   h('p',null,'Steer at a fork to choose your exit. Take the orange ramps to switch roads in midair. Turn left at Porto to enter the Grand Prix.'),
   block('junctions',...forks.map((f,j)=>h('div',{key:j,className:'junction'},
     h('span',null,num(j+1),h('small',null,(f.a/1000).toFixed(2)+' km')),
     ...[-1,1].map((k,i)=>h('button',{key:k,'aria-pressed':profile.plan[j]===k,className:profile.plan[j]===k?'planned':'',onClick:()=>api.plan(j,k)},
       h('small',null,i?'Right':'Left',f.fly?(f.lift[i]>0?' · High ramp':' · Low ramp'):j===1&&!i?' · GP':''),
       h('b',null,i?f.right:f.left)))))),
   block('raceActs',button('Clear plan','secondary',api.clear,'Clear plan'),button('Done','play',api.list,'Done',ic('check')))))
}
let root
export function hub(s,api){
 if(!root)root=ReactDOM.createRoot(document.getElementById('lobby'))
 const {page,route,job,profile,paint,sound,list,hint,best,model}=s,st=page===0?maps[route]:world,e=events[route][job]
 const career=page===0,quick=page===1,garage=page===3,gp=page===4
 const progress=maps.reduce((a,b,i)=>a+score(profile,i),0)
 function stage(i){
   const active=i===route
   return h('button',{key:i,className:'track'+(active?' current':''),'aria-label':names[i],'aria-pressed':active,onClick:()=>api.select(i)},
    h('img',{alt:'',src:maps[i].id+'-track.webp',draggable:false}),
    block('tileName',names[i]),block('tileData',km(maps[i]),career?block('earned',ic('star',true),score(profile,i)+'/18'):null),
    active?h('i',{className:'picked'},ic('check')):null)
 }
 function selection(){
   if(!career)return circuit(api,quick)
   return block('schedule',
    block('lineup',block('hat',ic('pin'),'Event districts'),block('dashline'),
      h('span',null,num(route+1),' / 06'),
      button('Previous location','tiny',()=>api.select((route+5)%6),ic('left')),button('Next location','tiny',()=>api.select((route+1)%6),ic('right'))),
    block('strip',...maps.map((_,i)=>stage(i))))
 }
 const title=st.world?['Crown','Coast']:names[route].split(' ')
 function hero(){
   return block('intro',
     block('hat kicker',h('i'),career?'Chapter '+num(route+1)+' / 06':quick?'7 drivers':'Endless relay',h('b'),career?km(st):'27.2 km'),
     h('h1',null,title[0],' ',h('em',null,title[1])),
     career?block('missionName',h('span',null,num(job+1)),e.title,stars(profile.stars[e.key])):block('missionName',quick?ic('flag'):ic('trophy'),quick?fleet[model].name:'Best distance',quick?null:block('best',best)),
     h('p',null,career?brief(e):quick?'Jump between highways on orange ramps. Ram six rivals and race to Polar Run.':'Cross cyan gates to repair the car. Keep driving until the car breaks down.'),
     block('raceActs',button(career?'Start event':quick?'Start race':'Start endless','play',api.launch,ic('flag'),career?'Start event':quick?'Start race':'Start run'),
     career?button('All events','secondary',api.list,ic('list'),'Events',h('small',null,'06')):button('Route map','secondary',api.list,ic('pin'),'Route map')))
 }
 function formula(){
   return block('intro formula',
     block('hat kicker',h('i'),'7 drivers',h('b'),lapKm+' km per lap'),
     h('h1',null,'Porto ',h('em',null,'GP')),
     block('missionName',ic('flag'),'Formula  ·  '+hoops.length+' tyre jumps'),
     h('p',null,'Take orange ramps at 108+ km/h. Land on cyan to recharge ERS. Dodge the tyre walls.'),
     block('raceActs',button('Start Grand Prix','play',api.launch,ic('flag'),'Start GP'),button('How to race','secondary',api.help,ic('help'),'Controls')))
 }
 function distance(){
   const [x,y]=miniAt(0)
   return block('gpRoute',
      block('gpOptions',block('hat','Laps'),block('lapOptions',...laps.map(n=>h('button',{key:n,'aria-label':n+(n===1?' lap':' laps'),'aria-pressed':n===s.lapCount,onClick:()=>api.laps(n)},n,h('span',null,n===1?' lap':' laps'))))),
      h('label',{className:'gpOptions gpDriver'},block('hat','Driver name'),h('input',{type:'text',maxLength:9,spellCheck:false,placeholder:'YOU',defaultValue:s.driver,autoComplete:'off',enterKeyHint:'done',
        onBlur:e=>{e.currentTarget.value=api.driver(e.currentTarget.value)},onChange:e=>api.driver(e.currentTarget.value)})),
      block('gpStat',block('hat','Personal best'),h('strong',null,best)),
      block('gpStat layout',block('hat','Porto circuit'),h('strong',null,'16 turns  /  2 DRS')),
      h('svg',{viewBox:'0 0 200 150','aria-label':'Porto circuit map'},
       svgLine(0,'#ff5926',4,miniPath),
       ...hoops.map(g=>{const [cx,cy]=miniAt(g.s);return h('circle',{key:'ring'+g.i,cx,cy,r:5,fill:'#071722',stroke:'#ffbe38',strokeWidth:2.6})}),
       h('circle',{cx:x,cy:y,r:6.1,stroke:'#141b29',strokeWidth:2,fill:'#fff'})))
 }
 function garageBay(){
   const colors=[...paints.map((c,i)=>[['Racing red','Sunburst','Lapis','Pearl','Graphite','Turquoise'][i],c]),...finishes]
   return block('intro garage',
     block('hat kicker',h('i'),'Garage  /  '+num(model+1)+' of 07'),h('h1',null,fleet[model].name),
     block('switcher',button('Previous car','tiny',()=>api.car(-1),ic('left')),block('trim',fleet[model].style),button('Next car','tiny',()=>api.car(1),ic('right'))),
     block('carData',...[['Speed',Math.round(fleet[model].top*3.6)+' km/h'],['Grip',Math.round(fleet[model].grip*100)],['Mass',Math.round(fleet[model].mass*1420)+' kg']].map(([label,value])=>h('span',{key:label},h('small',null,label),h('b',null,value)))),
     h('p',null,hint||colors.find(a=>a[1]===paint)?.[0]||'Paint finish'),
     block('colors',...colors.map(([name,c],i)=>{
       const lock=i>5&&!profile.stars[events[i-6][5].key]
       return h('button',{key:c,className:'tone'+(paint===c?' chosen':''),style:{background:'#'+c.toString(16).padStart(6,'0')},title:name,'aria-label':name+(lock?' locked':''),'aria-pressed':paint===c,onClick:()=>lock?api.hint('Beat '+events[i-6][5].count+' in '+names[i-6]+' to unlock '+name+'.'):api.paint(c)},lock?ic('lock'):paint===c?ic('check'):null)
     })),
     block('raceActs',button('Toggle rear wing','secondary',api.wing,'Rear wing · '+(profile.wing?'On':'Off')),
     button('Done','play',api.done,'Done',ic('check'))))
 }
 function selector(){
   return block('eventShade',block('eventWindow',
     block('sheetHeading',block('hat',ic('pin'),names[route],'  /  '+completed(profile,route)+' of 6 cleared'),button('Close events','tiny',api.list,ic('close'))),
     h('h2',null,'Choose event'),
     block('eventList',...events[route].map((m,i)=>{
       const locked=!available(profile,m),n=requirements[i]-completed(profile,route)
       return h('button',{key:i,disabled:locked,onClick:()=>api.choose(m),className:'entry'+(job===i?' active':'')},
         h('b',null,locked?ic('lock'):i===5?ic('trophy'):num(i+1)),
         block('entryBody',block('entryTitle',m.title,stars(profile.stars[m.key])),
         h('p',null,locked?'Clear '+n+' more '+(n===1?'event':'events')+' here to unlock.':brief(m)),
         !locked?block('scores',...m.targets.map((t,j)=>h('span',{key:j},ic('star',true),unit(m.type,t)))):null),
         !locked&&job===i?ic('check'):null)
     }))))
 }
 ReactDOM.flushSync(()=>root.render(h(React.Fragment,null,
  block('topline',block('logo',h('svg',{viewBox:'0 0 60 44'},h('path',{fill:'#ff5321',d:'M1 3h13l10 20L39 3h11L22 41Z'}),h('path',{fill:'white',d:'M51 3h8L31 41h-8Z'})),h('strong',null,'VELORA')),
   block('modeTabs',...[1,4,0,2,3].map(i=>h('button',{key:i,'aria-pressed':i===page,onClick:()=>api.page(i)},tabs[i]))),
   block('tools',block('starTotal',ic('star',true),progress,h('small',null,'/ 108')),button(sound?'Mute audio':'Enable audio','tiny',api.audio,ic(sound?'volume':'mute')),button('How to play','tiny',api.help,ic('help')))),
  gp?formula():garage?garageBay():hero(),gp?distance():garage?block('inspect','Drag the car to rotate'):selection(),
  list?career?selector():planner(profile,api):null)))
}
