import {wheel,rubber} from './wheels.js'
import {customCar,lampsY,tailpipes,wheelHeight,wheelX} from './coachwork.js'
import {BoxGeometry,TorusGeometry,CylinderGeometry,SphereGeometry,TubeGeometry,CatmullRomCurve3} from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
import {V,Batch,mat,sheet,tint,clamp,mix} from './engine.js'
const {sin,cos,PI,sqrt,pow,abs}=Math
const box=new BoxGeometry(), ball=new SphereGeometry(1,16,10)
export const paints=[0xff2417,0xf6b624,0x2374f5,0xe6e5df,0x303139,0x33bf9d]
function paintTextures(E){
  const tags=['VL  812 GT','SV  610 V10','AL  320 RC','VA  888 ZA','TR  749 VX','LV  250 GT','AR  709 TX']
  tags.forEach((text,id)=>E.texture('plate'+id,sheet(512,128,(c,w,h)=>{
    c.fillStyle='#13151b';c.fillRect(0,0,w,h);c.fillStyle='#ebe9dc';c.fillRect(6,7,500,114)
    c.fillStyle='#08468c';c.fillRect(6,7,45,114);c.fillRect(462,7,44,114)
    c.fillStyle='white';c.font='bold 31px Arial';c.fillText('I',23,101)
    c.fillStyle='#16161b';c.textAlign='center';c.font='bold 88px Arial';c.fillText(text,256,97,382)
    c.fillStyle='#fae482';c.beginPath();c.arc(483,36,10,0,2*PI);c.fill()
    for(let j=0;j<12;j++){c.beginPath();c.arc(28+sin(j*PI/6)*14,37+cos(j*PI/6)*14,2.4,0,2*PI);c.fill()}
  })))
  E.texture('brand',sheet(512,64,(c,w,h)=>{
    c.fillStyle='#0c0c10';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='bold italic 54px Arial';c.textAlign='center'
    ;[...'VELORA'].forEach((l,i)=>c.fillText(l,48+83*i,51))
  }))
  E.texture('mesh',sheet(64,64,c=>{
    c.fillStyle='#08080a';c.fillRect(0,0,64,64);c.lineWidth=5
    for(let j=-1;j<4;j++)for(let i=-1;i<4;i++){
      c.beginPath();for(let k=0;k<=6;k++)c.lineTo(32*i+(j%2)*16+19*cos(k*PI/3),16*j+10*sin(k*PI/3))
      c.strokeStyle='#343136';c.stroke()
    }
  }))
  E.texture('tyre',sheet(128,128,c=>{
    c.fillStyle='#28272a';c.fillRect(0,0,128,128)
    for(let j=0;j<8;j++){
      c.strokeStyle='#1a191b';c.lineWidth=2;c.beginPath()
      c.moveTo(0,16*j);c.lineTo(64,16*j+12);c.lineTo(128,16*j);c.stroke()
    }
    for(let i=0;i<4;i++){c.fillStyle='#0d0c10';c.fillRect(20+i*29,0,4,128)}
  }))
  E.texture('shadow',sheet(128,256,(c,w,h)=>{
    for(let i=0;i<21;i++){
      c.fillStyle='rgba(7,4,9,.113)';c.beginPath();c.roundRect(i*.97,i*1.94,w-i*1.94,h-i*3.88,30-i);c.fill()
    }
  }),2)
  E.texture('jet',sheet(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,1,64,64,63)
    g.addColorStop(0,'#fffefa');g.addColorStop(.12,'#baffff');g.addColorStop(.29,'#20baffcc');g.addColorStop(.52,'#287dff6a');g.addColorStop(1,'#7633f500')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),2)
  E.texture('taillight',sheet(256,128,(c,w,h)=>{
    c.scale(2,1)
    const g=c.createRadialGradient(64,64,0,64,64,63)
    for(let [u,color] of [[0,'#ff4849bc'],[.16,'#ff14368e'],[.38,'#ff00273e'],[.69,'#ff002018'],[1,'#ff021000']])g.addColorStop(u,color)
    c.fillStyle=g;c.fillRect(0,0,128,128)
  }),2)
  E.texture('weave',sheet(256,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(let [u,color] of [[0,'#0b0d12'],[.33,'#596277'],[.66,'#232734'],[1,'#111421']])g.addColorStop(u,color)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<64;i++)for(let j=0;j<32;j++){
       c.fillStyle=(i+j)%4>1?'#05071378':'#bac5e02e'
       c.fillRect(i*4,j*4,3.6,4)
    }
  }))
  E.texture('glow',sheet(128,64,(c,w,h)=>{
    const g=c.createRadialGradient(64,32,1,64,32,32)
    g.addColorStop(0,'#ff9563cc');g.addColorStop(.25,'#ff201084');g.addColorStop(1,'#ff100000')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),2)
}
export function section(B,nu,nv,fn,col,t,flip=false,uv=(u,v)=>[u,v]){
  const nodes=[],norm=[],ids=[]
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)nodes.push(fn(i/nu,j/nv))
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    let k=j*(nu+1)+i
    let n=V().subVectors(nodes[k+(i<nu?1:0)],nodes[k-(i>0?1:0)]).cross(V().subVectors(nodes[k+(j<nv?nu+1:0)],nodes[k-(j>0?nu+1:0)])).normalize()
    if(flip)n.negate()
    let u=i/nu,v=j/nv
    ids.push(B.p(nodes[k],n,uv(u,v),typeof col==='function'?col(u,v):col,t))
    if(i&&j)B.tri(ids[k-nu-2],ids[k-nu-1],ids[k],ids[k-nu-2],ids[k],ids[k-1])
  }
}
function smooth(data,z){
  let i=0
  while(i<data.length-2&&data[i+1][0]<z)i++
  let [x,a]=data[i],[y,b]=data[i+1],p=data[Math.max(0,i-1)],n=data[Math.min(data.length-1,i+2)]
  let t=clamp((z-x)/(y-x),0,1)
  return a+(b-a)*t*t*(3-2*t)+t*(1-t)*(y-x)*((1-t)*(b-p[1])/(y-p[0])-t*(n[1]-a)/(n[0]-x))
}
const width=z=>smooth([[-2.25,.928],[-1.91,.997],[-1.39,1.013],[-.46,.968],[.28,.97],[1.31,1.06],[1.91,1.034],[2.25,.994]],z)
const line=z=>smooth([[-2.25,.55],[-1.88,.675],[-.73,.77],[0,.799],[1.25,.885],[1.95,.911],[2.25,.921]],z)
const haunch=z=>smooth([[-2.25,.01],[-1.43,.165],[-.7,.08],[0,.04],[1.36,.125],[2.25,.02]],z)
const crown=z=>smooth([[-1.14,0],[-.78,.142],[-.19,.444],[.07,.492],[.55,.48],[.92,.397],[1.61,.119],[1.92,0]],z)
function top(u,z){
  let a=abs(u)
  return V(u*width(z),line(z)+haunch(z)*Math.exp(-((a-.79)**2)/.037)-.066*a**9,z-.216*u**6*clamp((z-1.6)/.65,0,1)+.2*u**6*clamp((-z-1.6)/.65,0,1))
}
const rearZ=(x,y)=>2.25-.214*(x/.994)**6+.026*sin((y-.14)*4.6)
const bodypoint=(u,v)=>{let z=mix(-2.25,2.25,u),p=top(1,z)
 let gap=Math.min(abs(z-1.39),abs(z+1.38)),bottom=gap<.39?.352+sqrt(.39**2-gap**2):.14
 return V(p.x+.029*sin(v*PI*1.45)-.027*v**6,mix(p.y,bottom,v),p.z)}
function canopy(q,z){
  let u=q*(.781-.085*Math.max(0,crown(z)))
  let p=top(u,z)
  p.y+=Math.max(0,crown(z))*(1-.115*q*q-.885*q**8)+.005
  return p
}
export function cars(E){
  paintTextures(E)
  function shell(low,wing){
    const B=new Batch().use(),N=low?11:34,M=low?12:42
    function cube(x,y,z,w,h,d,c=0x19181d,t=0,rx=0,ry=0,rz=0,rad=0){
      if(rad&&!low)B.geometry(new RoundedBoxGeometry(w,h,d,1,rad),mat(x,y,z,rx,ry,rz),c,t)
      else B.geometry(box,mat(x,y,z,rx,ry,rz),c,t,[w,h,d])
    }
    function stroke(pts,r,c,t=-1){
      B.geometry(new TubeGeometry(new CatmullRomCurve3(pts),low?5:Math.max(8,pts.length),r,low?4:7),mat(),c,t)
    }
    section(B,M,N,(u,v)=>top(2*u-1,4.5*v-2.25),0xffffff,1,true)
    for(let sign of [-1,1]){
      section(B,low?20:76,low?3:8,(u,v)=>{let p=bodypoint(u,v);p.x*=sign;return p},(u,v)=>tint(0xffffff,1-.42*v**2),1,sign<0)
      cube(sign*.95,.151,0,.125,.094,2.03,0x161519,5)
      cube(sign*.97,.195,0,.087,.043,2.01,0xffffff,1)
      for(let z0 of [-1.38,1.39]){
        cube(sign*.912,.358,z0,.12,.665,.81,0x09090c,-1)
        if(!low){
          let arch=[]
          for(let j=0;j<=32;j++){
            let z=z0+.399*cos(PI*j/32)
            arch.push(V(sign*(width(z)+.023),.342+.407*sin(PI*j/32),z))
          }
          stroke(arch,.018,0xfefefe,1)
        }
      }
      if(!low){
        stroke([V(sign*.68,.903,-.64),V(sign*.94,.818,-.65),V(sign*1.001,.665,-.69),V(sign*.984,.24,-.64),V(sign*.995,.212,.57),V(sign*1.02,.52,.73),V(sign*1.044,.804,.733)],.004,0x310e0e)
        cube(sign*1.015,.73,.434,.023,.035,.184,0x101115,5,0,0,0,.011)
        stroke([V(sign*.722,.833,-.59),V(sign*.98,.922,-.512),V(sign*1.071,.922,-.52)],.025,0x111118,5)
        B.geometry(ball,mat(sign*1.105,.954,-.532,0,.12*sign),0xffffff,1,[.15,.069,.10])
        B.geometry(ball,mat(sign*1.105,.954,-.496,0,.12*sign),0x14151d,2,[.141,.064,.08])
      }
    }
    cube(0,.234,0,1.68,.23,4.14,0x0f0f14,-1)
    section(B,M,N,(u,v)=>canopy(2*u-1,-1.14+3.06*v),0x10151e,2,true)
    section(B,M,low?3:12,(u,v)=>canopy(1.59*(u-.5),-.18+.89*v).add(V(0,.009,0)),0xffffff,1,true)
    for(let sign of [-1,1]){
      const pillar=(start,end,q0,q1)=>section(B,5,low?7:20,(u,v)=>{let z=mix(start,end,v),q=mix(q0,q1,v)+u*.072
        return canopy(sign*q,z).add(V(.008*sign,.009,0))},0xffffff,1,sign>0)
      pillar(-1.14,-.17,.875,.71);pillar(.69,1.81,.71,.91);pillar(.9,1.9,.785,.725)
      if(!low)stroke(Array.from({length:14},(_,i)=>canopy(sign*.775,-.17+i*.068).add(V(0,.009,0))),.008,0x111115)
    }
    if(!low){
      // Heated rear window, gasket, deck seams and a set of functional-looking louvres.
      for(let i=0;i<9;i++){
        let a=.819+i*.098
        section(B,32,1,(u,v)=>canopy((u-.5)*1.32,a+v*.0041).add(V(0,.012,0)),0x23222b,-1)
      }
      for(let s of [-1,1]){
        const rail=(q,edge,r,col,t)=>stroke(Array.from({length:18},(_,i)=>{
          let a=.715+i*.0669
          return canopy(s*(q+i*edge),a).add(V(0,.013,0))
        }),r,col,t)
        rail(.681,.0024,.008,0x0c1017,5)
        rail(.713,.0026,.012,0xffffff,1)
        for(let j=0;j<4;j++){
          let z=1.41+.102*j
          section(B,5,2,(u,v)=>top(s*(.79+.108*u),z+v*.046-u*.042).add(V(0,.009,0)),0x0e0f17,5,true)
        }
      }
    }
    // Sculpted tail and rear fascia
    section(B,M,12,(u,v)=>{if(u===0||u===1){let edge=bodypoint(1,1-v);edge.x*=u===0?-1:1;return edge}let x=1.988*(u-.5),y=mix(.145,top(x/.994,2.25).y,v);return V(x*(1+(.029*sin((1-v)*PI*1.45)-.027*(1-v)**6)/.994),y,rearZ(x,y)-.026*(x/.994)**8*sin((y-.14)*4.6))},(u,v)=>tint(0xffffff,.45+.55*v),1)
    section(B,M,6,(u,v)=>{let x=(u-.5)*1.95,y=.621+.192*v+.043*(x**4)
      return V(x,y,rearZ(x,y)+.018)},0x100d14,5)
    section(B,M,4,(u,v)=>{let x=(u-.5)*1.9,y=.136+(.245+.05*x*x)*v
      return V(x,y,rearZ(x,y)+.023)},0x15151a,5)
    for(let sign of [-1,1]){
      let strip=(x0,x1,y0,y1,col,t,w)=>section(B,low?8:20,1,(u,v)=>{
        let x=sign*mix(x0,x1,u),y=mix(y0,y1,u)+.042*x**4+v*w
        return V(x,y,rearZ(x,y)+.033)},col,t)
      strip(0,.922,.754,.765,0xff0925,7,.021)
      strip(.922,.812,.765,.669,0xff0925,7,.022)
      strip(.277,.812,.708,.669,0xff1025,7,.015)
      strip(.15,.913,.765,.776,0xffadb0,7,.006)
      if(!low){
        for(let i=0;i<16;i++){
          let x=.354+i*.03,y=.718-(x-.36)*.063
          strip(x,x+.019,y,y+.016,i%4===0?0xff5662:0xd20612,7,.014)
        }
        strip(.04,.87,.814,.827,0x301b21,5,.006)
        strip(0,.74,.372,.36,0x696b71,3,.007)
        for(let i=0;i<3;i++){
           let x=.366+.053*i
           strip(x,x-.018,.44,.571,0x111218,5,.038)
        }
      }
      strip(.71,.883,.384,.392,0xea2516,7,.021)
      B.use('mesh')
      section(B,10,2,(u,v)=>{let x=sign*(.61+u*.297),y=.458+.139*v+.023*u
        return V(x,y,rearZ(x,y)+.014)},0xffffff,-1,false,(u,v)=>[4*u,3*v])
      B.use()
      for(let x of (low?[.68]:[.60,.757])){
        let X=x*sign,Z=rearZ(X,.256)+.049
        B.geometry(new CylinderGeometry(.079,.079,.124,low?8:18),mat(X,.272,Z,PI/2),0x7d7b79,3)
        B.geometry(new CylinderGeometry(.066,.066,.003,low?8:18),mat(X,.272,Z+.063,PI/2),0x080608,-1)
        if(!low)B.geometry(new TorusGeometry(.073,.007,6,26),mat(X,.272,Z+.064),0xeeeeef,3)
      }
      for(let x of low?[.40]:[.14,.30,.456])cube(x*sign,.198,2.245,.021,.183,.249,0x16141a,5,.22)
      // The GT has a continuous curved daytime strip over three individual optics.
      const lens=(u,v,d=.017)=>{
        const q=.485+.452*u-.022*v
        const p=top(sign*q,-2.25)
        return V(p.x,p.y-.015-(.093+.014*sin(PI*u))*v,p.z-d-.008*sin(v*PI))
      }
      section(B,low?8:24,4,lens,0x101319,5,sign<0)
      section(B,low?8:24,2,(u,v)=>lens(.025+u*.941,.06+.173*v,.042),0xe0f9ff,-8,sign<0)
      if(!low){
        for(let j=0;j<3;j++){
          const p=lens(.181+j*.258,.584,.037)
          B.geometry(ball,mat(p.x,p.y,p.z,0,-sign*.218),0xa0b7c9,3,[.043,.032,.015])
          B.geometry(ball,mat(p.x,p.y,p.z-.012),0xe5f9ff,-8,[.027,.018,.01])
        }
        stroke(Array.from({length:20},(_,i)=>lens(i/19,1,.024)),.006,0x616275,3)
        stroke(Array.from({length:20},(_,i)=>top(sign*(.482+.149*i/19),-2.223+1.21*i/19).add(V(0,.008,0))),.004,0x2c252a)
        for(let j=0;j<3;j++){
          section(B,6,3,(u,v)=>top(sign*(.682+.198*u),-1.796+.089*j-.116*u+.046*v).add(V(0,.009,0)),0x16171c,5,sign>0)
        }
        stroke(Array.from({length:12},(_,i)=>canopy(sign*(.05+.738*i/11),-.938+.04*i/11).add(V(0,.014,0))),.011,0x191923,5)
      }
      // Honeycomb behind tapered brake ducts with a rolled perimeter.
      for(let centre of [true,false]){
        const duct=(u,v,d=.021)=>{
          const x=centre?u*(.462+.056*v):.517+.313*u+(.059-.047*u)*v
          return V(x*sign,(centre?.412:.403)-.216*v+.022*u**4,-2.25+.2*(x/.928)**6-d)
        }
        B.use('mesh')
        section(B,14,4,duct,0xe1e5ef,-1,sign<0,(u,v)=>[u*(centre?7:5),v*4])
        B.use()
        if(!low){
          for(let edge of [0,1])stroke(Array.from({length:15},(_,i)=>duct(i/14,edge)),.011,0x282936,5)
          stroke(Array.from({length:9},(_,i)=>duct(1,i/8)),.013,0x242532,5)
          if(!centre)for(let j of [0,1])stroke(Array.from({length:12},(_,i)=>duct(i/11,.32+j*.31,.034)),.009,0x555562,3)
        }
      }
    }
    cube(0,.162,2.152,1.833,.054,.213,0x1d1b1f,5,.05,0,0,.025)
    cube(0,.49,2.274,.598,.183,.052,0x140f10,5,0,0,0,.024)

    B.use('brand').quad(V(-.26,.721,2.30),V(.26,.721,2.30),V(.26,.656,2.30),V(-.26,.656,2.30))
    B.use()
    for(let j=0;j<5;j+=low?2:1)cube(0,.963-j*.01,1.845+j*.056,1.08,.022,.031,0x15151a,5,.16)
    if(wing){
      for(let s of [-1,1]){
        cube(s*.527,1.042,2.05,.039,.248,.099,0x13141a,5,.415)
        cube(s*.951,1.165,2.096,.026,.13,.301,0x16161b,5,-.08,0,0,.012)
      }
      cube(0,1.158,2.099,1.918,.044,.251,0x16141a,5,-.12,0,0,.019)
      cube(0,1.172,2.219,1.9,.015,.021,0xffffff,1)
      if(!low){
        B.use('weave')
        section(B,40,5,(u,v)=>{
          let x=(u-.5)*1.87
          return V(x,1.166+.031*v+.017*x**4,1.97+.253*v-.032*x*x)
        },0xe7edff,-8,false,(u,v)=>[3*u,v])
        B.use()
        for(let s of [-1,1]){
          cube(.959*s,1.231,2.1,.024,.008,.274,0xffffff,1,-.075)
          cube(.527*s,1.003,2.121,.017,.189,.026,0xb3c6d5,3,-.51)
          for(let q of [1.993,2.181])cube(s*.972,1.16,q,.009,.014,.014,0xbbc9d5,3)
        }
      }
    }else{
      section(B,M,4,(u,v)=>{let x=(u-.5)*1.835;return V(x,.945+v*.042-.048*x*x,rearZ(x,.925)-.125+.152*v)},0x191920,5,true)
    }
    section(B,M,9,(u,v)=>{
      const q=2*u-1,p=top(q,-2.25),e=bodypoint(0,1-v)
      return V(q*e.x,mix(.14,p.y,v),p.z-.013*sin(PI*v)*(1-q**6))
    },(u,v)=>tint(0xffffff,.49+.51*v),1,true)
    section(B,M,5,(u,v)=>{
      const q=u*2-1
      return V(q*.943,.117+.047*v+.013*q**6,-2.32+.184*q**6-.022*sin(PI*v))
    },0x151821,5,true)
    section(B,M,5,(u,v)=>{
      const q=u*2-1
      return V(q*.943,.164+.013*q**6,-2.32+.184*q**6+.281*v)
    },0x1b1a24,5,true)
    if(!low){
      B.geometry(ball,mat(0,.481,-2.289),0xd0c5ab,3,[.052,.032,.011])
      B.geometry(ball,mat(0,.481,-2.296),0x1e1824,5,[.044,.023,.008])
      stroke([V(-.021,.491,-2.306),V(0,.47,-2.306),V(.021,.491,-2.306)],.004,0xfef6d2,3)
    }
    return E.upload(B,false,true)
  }
  rubber(E)
  const wheelsets=new Map()
  const getWheel=(id,lod)=>{
    const k=id*2+Number(lod)
    if(!wheelsets.has(k))wheelsets.set(k,wheel(E,id,lod,section))
    return wheelsets.get(k)
  }
  let shadow=new Batch().use('shadow')
  shadow.quad(V(-1.5,.028,-3.05),V(1.5,.028,-3.05),V(1.5,.028,3.05),V(-1.5,.028,3.05))
  let flare=new Batch().use('glow')
  for(let s of [-1,1])flare.quad(V(s*.708-.39,1.025,2.34),V(s*.708+.39,1.025,2.34),V(s*.708+.39,.441,2.34),V(s*.708-.39,.441,2.34))
  const tail=new Batch().use('taillight')
  for(let k of [-1,1]){
    let x=k*.634
    tail.quad(V(x-.618,1.03,2.36),V(x+.618,1.03,2.36),V(x+.618,.43,2.36),V(x-.618,.43,2.36))
    tail.quad(V(x-.47,.815,2.368),V(x+.47,.815,2.368),V(x+.47,.659,2.368),V(x-.47,.659,2.368))
  }
  const marker=E.upload(tail)
  const plate=new Batch().use('plate0')
  plate.quad(V(-.266,.559,2.303),V(.266,.559,2.303),V(.266,.427,2.303),V(-.266,.427,2.303))
  const firstPlate=E.upload(plate),custom=new Map(),hoods=[]
  function carBody(id,low,wing){
    const key=4*id+(low?2:0)+(wing?0:1)
    if(!custom.has(key))custom.set(key,id?customCar(E,id,low,wing,section):shell(low,wing))
    return custom.get(key)
  }
  const hoodMesh=new Batch().use()
  section(hoodMesh,42,18,(u,v)=>top(2*u-1,-2.25+v*1.65),0xffffff,1,true)
  for(let s of [-1,1]){
    section(hoodMesh,1,22,(u,v)=>top(s*(.528+v*.153+u*.004),-2.15+v*1.52).add(V(0,.003,0)),0x4a2828,-1)
  }
  // Cowl, windshield frame and fender returns close the near edge of the bonnet view.
  section(hoodMesh,36,6,(u,v)=>{
    const p=top(u*2-1,-.6)
    p.y-=v*.067;p.z+=v*.49;return p
  },0x181820,5,true)
  for(let side of [-1,1]){
    section(hoodMesh,14,4,(u,v)=>{
      const p=top(side,-2.25+u*1.65)
      p.x+=v*.14*side;p.y-=v*.26;return p
    },0xffffff,1,side>0)
  }
  hoods[0]=E.upload(hoodMesh,false,true)
  let blob=E.upload(shadow),lamps=E.upload(flare)
  const jets=tailpipes.map(ends=>Array.from({length:4},(_,phase)=>{
    let fire=new Batch().use('jet')
    for(let s of [-1,1])for(let [offset,y,zp,r] of ends){
      const x=offset*s,z=zp+.052,t=.52+.18*sin(x*11+phase*1.79)
      const w=r*2.19
      fire.quad(V(x-w,y+w,z),V(x+w,y+w,z),V(x+w,y-w,z),V(x-w,y-w,z))
      fire.quad(V(x-w,y,z-.14),V(x+w,y,z-.14),V(x+.12,y,z+t),V(x-.12,y,z+t))
      fire.quad(V(x-.48,.046,z-.7),V(x+.48,.046,z-.7),V(x+.48,.046,z+.8),V(x-.48,.046,z+.8),0x4b6195)
    }
    return E.upload(fire)
  }))
  // Cracked rear glass follows the curvature of the window.
  const cracked=[]
  function cracks(glass){
   return [-1,1].map(side=>{
    const shell=new Batch().use()
    for(let j=0;j<10;j++){
      let a=j*2*PI/10
      let x=.4*side,z=1.27
      for(let i=1;i<6;i++){
        let k=(.025+.009*(j%4))*i
        let x2=.4*side+k*cos(a)+sin(i*15+j)*.014,z2=1.27+k*sin(a)+cos(i*7+j*2)*.022
        shell.quad(glass(x-.003,z-.001),glass(x2-.0025,z2-.001),glass(x2+.003,z2+.004),glass(x+.003,z+.005),i%2?0x8497ab:0xd0d9de)
        x=x2;z=z2
      }
    }
    return E.upload(shell)
   })
  }
  const coupeGlass=(x,z)=>canopy(x,z).add(V(0,.017,.008))
  return (car,pose,lod,hood)=>{
    let {lean,pitch,spin,paint,steer,braking,wing,dim}=car
    if(!car.flightFrame)E.draw(blob,car.path<0&&car.s>6640?pose.clone().multiply(mat(0,.075,0)):pose)
    if(car.lift)pose=pose.clone().multiply(mat(0,car.lift,0,car.bank||0))
    const id=car.model||0
    if(hood){
      hoods[id]??=customCar(E,id,false,false,section,true)
      E.draw(hoods[id],pose,paint,0,dim,car.dents)
      return
    }
    let body=pose.clone().multiply(mat(0,0,0,pitch,0,lean))
    const model=carBody(id,lod,wing)
    E.draw(model,body,paint,braking?1:0,dim,car.dents)
    if(!id)E.draw(firstPlate,body,0xffffff,0,1,car.dents)
    if(!lod&&car.dents)for(let i=0;i<2;i++){
      if(car.dents[i+2]>.39||car.dents[1]>.58){
        cracked[id]??=cracks(id?model.rearGlass:coupeGlass)
        E.draw(cracked[id][i],body,0xffffff,0,1,car.dents)
      }
    }
    const {rim,caliper}=getWheel(id,!!lod)
    for(let s of [-1,1])for(let end of [-1,1]){
      const upright=pose.clone().multiply(mat(s*wheelX[id][end<0?0:1],wheelHeight[id],end*1.387,0,(s<0?PI:0)-(end<0?steer*.29:0)))
      if(caliper)E.draw(caliper,upright,0xffffff,0,dim)
      E.draw(rim,upright.multiply(mat(0,0,0,spin*s*.353/wheelHeight[id])),0xffffff,0,dim)
    }
    const tailM=body.clone().multiply(mat(0,lampsY[id]-.731,0))
    if(car.s>9000&&car.s<14000||car.s>20000||dim<.95)E.draw(marker,tailM)
    if(braking)E.draw(lamps,tailM,0xffffff,0,1,car.dents)
    if(car.boosting)E.draw(jets[id][Math.floor(abs(spin)*.51)%4],body,0xffffff,0,1,car.dents)
  }
}
