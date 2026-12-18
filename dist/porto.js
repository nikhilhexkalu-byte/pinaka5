// Porto sits on the west side of the Crown Coast waterfront. Distances along
// the course are true centreline metres. The home straight crosses station 0.
import {V,clamp,mix} from './engine.js'
const {PI,sin,cos,tan,abs,sign,min,max,atan2,sqrt,hypot,floor}=Math
const pins=[
 [0,0],[0,-348,68],[-132,-483,45],[-271,-412,58],[-407,-556,69],
 [-751,-533,103],[-803,-302,70],[-303,-245,32],[-460,-148,52],
 [-550,-25,58],[-687,-127,49],[-882,52,83],[-869,343,57],
 [-557,390,111],[-439,193,54],[-305,339,71],[0,360,82]
]
const turn=(a,b)=>atan2(b[0]-a[0],a[1]-b[1])
const ray=(a,h,t)=>[a[0]+t*sin(h),a[1]-t*cos(h)]
const parts=[],add=part=>{part.start=length;length+=part.size;part.end=length;parts.push(part)}
export const turns=[]
let prev=pins[0],length=0
function line(end){
 const h=turn(prev,end),start=prev
 add({h,size:hypot(end[0]-start[0],end[1]-start[1]),k:0,read:t=>[...ray(start,h,t),h]})
 prev=end
}
for(let i=1;i<pins.length;i++){
 const p=pins[i],next=pins[(i+1)%pins.length],h=turn(pins[i-1],p),h2=turn(p,next)
 const delta=atan2(sin(h2-h),cos(h2-h)),r=p[2],radius=r*sign(delta)
 const cut=abs(r*tan(delta/2))
 const start=ray(p,h,-cut),end=ray(p,h2,cut)
 if((start[0]-prev[0])*sin(h)-(start[1]-prev[1])*cos(h)<6)throw Error('Insufficient exit from corner '+(i-1))
 line(start)
 const ox=start[0]+radius*cos(h),oz=start[1]+radius*sin(h)
 const a={h,k:1/radius,number:i,r,delta,size:r*abs(delta),read:d=>{
   const t=h+d/radius
   return [ox-radius*cos(t),oz-radius*sin(t),t]
 }}
 add(a);turns.push(a);prev=end
}
line(pins[0])
export const lapLength=length,laps=[1,3,5],lapKm=(length/1000).toFixed(2)
export const makeGP=(n=3)=>({id:'porto'+n,name:'Porto GP',gp:true,laps:n,path:2,start:0,end:n*length})
export const progress=s=>((s%length)+length)%length
export const lapAt=(s,n)=>max(1,min(n,1+floor(s/length)))
export const sectorStarts=[0,turns[5].end+93,turns[10].end+74]
export const sectorAt=s=>progress(s)<sectorStarts[1]?1:progress(s)<sectorStarts[2]?2:3
export const energyZone=s=>progress(s)>turns[15].end+19||progress(s)<turns[0].start-65||progress(s)>turns[5].end+32&&progress(s)<turns[6].start-76
export const nextTurn=s=>{
 const d=progress(s)
 const t=turns.find(x=>x.end>d)||turns[0]
 return {t,gap:t.start-d+(t.end<=d?length:0)}
}
const climb=(x,z)=>7.2+(-x/884)**2*(8+5.2*cos(z*.008)+3.2*cos(x*.015))
function sample(s){
 const d=progress(s),a=parts.find(x=>x.end>d)||parts[0]
 const [x,z,h]=a.read(d-a.start)
 return {x:x-217,z:z-2240,y:climb(x,z),dx:cos(h),dz:sin(h),curve:a.k,h,len:1}
}
const count=Math.ceil(length*2),unit=length/count,A=Array.from({length:count},(_,i)=>sample(i*unit))
export function gpRead(s,k){
 const t=progress(s)/unit,i=floor(t)%count,a=A[i],b=A[(i+1)%count]
 if(k==='h')return atan2(mix(a.dz,b.dz,t-floor(t)),mix(a.dx,b.dx,t-floor(t)))
 return mix(a[k],b[k],t-floor(t))
}
export function gpAt(s,l=0,h=0){
 const t=progress(s)/unit,i=floor(t)%count,a=A[i],b=A[(i+1)%count],v=t-floor(t)
 return V(mix(a.x+l*a.dx,b.x+l*b.dx,v),mix(a.y,b.y,v)+h,mix(a.z+l*a.dz,b.z+l*b.dz,v))
}
export const lineAt=s=>{
 const d=progress(s)
 for(const t of turns){
   const side=sign(t.delta)
   if(d>=t.start&&d<=t.end)return side*(-2.42+6.53*sin(PI*(d-t.start)/t.size)**1.35)
   if(t.start>d&&t.start-d<77)return -side*2.42*max(0,min(1,(77-t.start+d)/33))
 }
 return 0
}
export const turnSpeed=t=>min(83,sqrt(32*t.r)+3.5)
export function paceAt(s){
 const {t,gap}=nextTurn(s),v=turnSpeed(t)
 return min(94,sqrt(v*v+2*31*max(0,gap-7)))
}
export const previewPoints=Array.from({length:256},(_,i)=>{
 const {x,z}=sample(length*i/256)
 return [(x+1099)*.179+18,(z+2796)*.142+7]
})
export const miniPath='M'+previewPoints.map(([x,z])=>x.toFixed(2)+' '+z.toFixed(2)).join(' L')+' Z'
export function miniAt(s){let p=gpAt(s);return [(p.x+1099)*.179+18,(p.z+2796)*.142+7]}
export const locationGP=s=>{
 const {t,gap}=nextTurn(s)
 if(gap<110)return 'Turn '+t.number
 return energyZone(s)?'DRS straight':'Sector '+sectorAt(s)
}
