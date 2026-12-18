// Automatic gearbox: P R N D through the real race physics
import assert from 'node:assert/strict'
import {Race,shifter,pedals,shifted,drivetrain} from './dist/race.js'
import {stages} from './dist/route.js'
import {garage} from './dist/fleet.js'

const r=new Race()
r.reset(garage[0].paint,stages[0],0)
assert.equal(shifter.gear,'D','a new race starts in D')
r.start();r.state='race';r.traffic=[]
const p=r.me
const drive=(seconds,gear,throttle,brakePedal,turn=0)=>{
  shifter.gear=gear
  for(let i=0;i<seconds*120;i++)r.step(1/120,{turn,...pedals(p.v,gear,throttle,brakePedal)})
}
drive(4,'D',true,false)
assert.ok(p.v>15,'D + gas accelerates: '+p.v)
drive(4,'D',false,true)
assert.ok(Math.abs(p.v)<.35,'brake stops the car: '+p.v)
drive(3,'D',false,true)
assert.ok(p.v>-.35,'holding the brake in D never reverses: '+p.v)
drive(3,'N',true,false)
assert.ok(Math.abs(p.v)<.35,'N + gas only revs: '+p.v)
drive(3,'P',true,false)
assert.ok(Math.abs(p.v)<.35,'P holds the car: '+p.v)
drive(3,'R',true,false)
assert.ok(p.v< -5,'R + gas reverses: '+p.v)
assert.ok(p.v>=-8.01,'reverse is speed limited: '+p.v)
drive(2,'R',false,true)
assert.ok(Math.abs(p.v)<.35,'brake stops a reversing car: '+p.v)
drive(3,'D',true,false)
assert.ok(p.v>5,'back to D drives forward: '+p.v)

// Gear readout for the HUD and engine sound
shifter.gear='N';shifter.rev=1
assert.equal(shifted(drivetrain(0,false))[0],'N')
assert.ok(shifted(drivetrain(0,false))[1]>.8,'N revs with the throttle')
shifter.gear='D';assert.equal(shifted(drivetrain(0,false))[0],'D')
assert.equal(shifted(drivetrain(20,true))[0],2)
shifter.gear='R';assert.equal(shifted(drivetrain(-3,false))[0],'R')
console.log('Gearbox tests passed')
