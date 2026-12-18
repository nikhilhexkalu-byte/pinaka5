// Wrecks: the car burns, then returns to the last checkpoint behind it and drops back onto the road
import assert from 'node:assert/strict'
import {Race} from './dist/race.js'
import {world} from './dist/route.js'
import {garage} from './dist/fleet.js'
import {makeGP} from './dist/porto.js'
import {BURN,WARP,DROP} from './dist/wreck.js'

for (const stage of [world, makeGP(3)]) {
  const r = new Race()
  r.reset(garage[0].paint, stage, 0)
  r.start(); r.state = 'race'; r.traffic = []; r.cars = [r.me]
  for (let i = 0; i < 120 * 25; i++) r.step(1 / 120, {gas: true, turn: 0})
  const p = r.me, gate = r.respawn
  assert.ok(gate && gate.s < p.s && p.s - gate.s < 420, 'a checkpoint is saved within 400 m behind the car')
  r.scrape = 0; r.grace = 0; r.integrity = 5; r.contact('side', 1, 60)
  assert.ok(r.wreck && r.wreck.phase === 1 && r.timeScale < 1, 'the wreck starts in slow motion')
  const crashAt = p.s
  let phases = new Set(), steps = 0
  while (r.wreck && steps < 2000) { phases.add(r.wreck.phase); r.step(1 / 120 * (r.timeScale || 1), {gas: true, turn: 1}); steps++ }
  assert.deepEqual([...phases], [1, 2, 3], 'burn, warp, then drop')
  assert.ok(!r.wreck && r.repair === 0 && r.integrity === 100 && r.timeScale === 1 && !r.cine)
  assert.ok(Math.abs(p.s - gate.s) < 1 && p.s < crashAt, 'the car is back at the checkpoint')
  assert.ok(!p.hover && !p.twist && r.grace > 1, 'it lands square and is protected for a moment')
  const seconds = steps / 120
  assert.ok(seconds > (BURN + WARP + DROP) * .6 && seconds < BURN + WARP + DROP + .5, 'the sequence takes about four seconds: ' + seconds)
  for (let i = 0; i < 240; i++) r.step(1 / 120, {gas: true, turn: 0})
  assert.ok(p.v > 10, 'the car drives on afterwards')
}
console.log('Wreck and checkpoint respawn tests passed')
