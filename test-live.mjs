// Online rooms: create, join by code, quick match, start, relay, finish and leave
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import WebSocket from 'ws'
import {attachLive} from './live.mjs'

const server = createServer()
attachLive(server)
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
const url = 'ws://127.0.0.1:' + server.address().port + '/live'

function player(name) {
  const ws = new WebSocket(url), inbox = []
  let waiting = null
  ws.on('message', d => { inbox.push(JSON.parse(d)); waiting?.() })
  const next = async (t, ok = () => true, ms = 3000) => {
    const end = Date.now() + ms
    for (;;) {
      const i = inbox.findIndex(m => m.t === t && ok(m))
      if (i >= 0) return inbox.splice(i, 1)[0]
      if (Date.now() > end) throw Error(name + ' waited for ' + t)
      await new Promise(ok => { waiting = ok; setTimeout(ok, 50) })
    }
  }
  const say = m => ws.send(JSON.stringify(m))
  return {ws, next, say, inbox, open: new Promise(ok => ws.on('open', ok))}
}

const a = player('A'), b = player('B'), c = player('C')
await Promise.all([a.open, b.open, c.open])
const idA = (await a.next('welcome')).id, idB = (await b.next('welcome')).id
await c.next('welcome')
a.say({t: 'hi', name: 'Asha<script>', model: 2, paint: 0x2471ff})
b.say({t: 'hi', name: 'Bilal', model: 9, paint: 'x'})
a.say({t: 'create', mode: 'gp', laps: 5})
let room = (await a.next('room')).room
assert.equal(room.code.length, 4)
assert.equal(room.host, idA)
assert.equal(room.mode, 'gp'); assert.equal(room.laps, 5)
assert.equal(room.players[0].name, 'Ashascript', 'names are cleaned')

b.say({t: 'join', code: room.code.toLowerCase()})
room = (await b.next('room')).room
assert.equal(room.players.length, 2)
assert.equal(room.players.find(p => p.id === idB).model, 0, 'bad model falls back to 0')
assert.notEqual(room.players[0].slot, room.players[1].slot)
await a.next('room')

b.say({t: 'start'})                        // only the host may start
a.say({t: 'set', mode: 'race', laps: 3})
assert.equal((await b.next('room')).room.mode, 'race')
a.say({t: 'start'})
const start = await b.next('start')
assert.equal(start.room.state, 'race'); assert.ok(start.in > 0)
await a.next('start')

c.say({t: 'join', code: room.code})
assert.match((await c.next('err')).m, /already started/)

a.say({t: 'st', d: [10.5, 1.2, 40]})
const st = await b.next('st')
assert.equal(st.i, idA); assert.deepEqual(st.d, [10.5, 1.2, 40])
a.say({t: 'st', d: [1, 'x']})              // bad state is dropped
a.say({t: 'ev', k: 'hit', to: idB, a: [1, 30]})
const ev = await b.next('ev')
assert.equal(ev.from, idA); assert.equal(ev.k, 'hit')

a.say({t: 'fin', time: 61.234})
assert.equal((await b.next('fin')).time, 61.234)
b.say({t: 'quit'})
await a.next('over')
room = (await a.next('room', m => m.room.state === 'lobby')).room
assert.equal(room.state, 'lobby')

// Quick match: C opens a public room, then A joins it
c.say({t: 'quick', mode: 'gp', laps: 1})
const pub = (await c.next('room')).room
assert.ok(pub.pub)
a.say({t: 'quick', mode: 'gp', laps: 3})
room = (await a.next('room', m => m.room.code === pub.code)).room
assert.equal(room.code, pub.code)
assert.ok(room.auto > 0, 'public rooms count down to an automatic start')

// Leaving hands the room to the next driver
c.say({t: 'leave'})
await c.next('left')
room = (await a.next('room', m => m.room.code === pub.code && m.room.players.length === 1)).room
assert.equal(room.host, idA)

for (const p of [a, b, c]) p.ws.close()
server.close()
console.log('Online room tests passed')
process.exit(0)
