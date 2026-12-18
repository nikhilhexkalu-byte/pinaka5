import {at,forks} from './route.js'
const {min,round,hypot}=Math
export const len=22,rise=5.2
const even=n=>2*round(n/2)
// Each pair uses opposite decks and distinct air corridors. Stationing remains
// continuous, so a shortcut still counts the same race progress on landing.
export const jumps=forks.flatMap((f,j)=>{
  if(!f.fly)return []
  const d=f.b-f.a,upper=f.lift[0]>0?-1:1
  return [1,-1].map((direction,k)=>{
    const path=upper*direction
    const s=even(f.a+d*(k?.565:.114))
    const end=even(s+min(144,d*(k?.135:.098)))
    const l=(k?path:-path)*(j===0&&!k?2.48:2.33)
    const dest=1.91
    const start=at(s,l,rise,path),goal=at(end,dest,0,-path)
    const metres=round(hypot(goal.x-start.x,goal.z-start.z))
    return {path,s,end,l,dest,metres,id:j*2+k,from:path<0?f.left:f.right,to:path<0?f.right:f.left,low:!!k}
  })
})

export function rampLane(c,lane){
  // Traffic merges away from a ramp and returns to its lane beyond it.
  for(const a of jumps){
    if(a.path!==c.path||a.l>0||c.s<a.s-len-46||c.s>a.s+46)continue
    let u=min(1,(a.s+46-c.s)/40,(c.s-a.s+len+46)/40)
    return lane+(2.46-lane)*u*u*(3-2*u)
  }
  return lane
}
