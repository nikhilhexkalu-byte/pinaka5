// Velora online rooms over WebSocket: create or join with a code, quick match, start, and relay car state.
// Each player's own game simulates their car; the server only keeps rooms and forwards messages.
import {WebSocketServer} from 'ws'

const MAX_PLAYERS = 7, MAX_ROOMS = 400, CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const MODES = new Set(['race', 'gp']), LAPS = new Set([1, 3, 5])
const AUTO_START = 15000, START_DELAY = 3000, AFTER_WINNER = 60000
const rooms = new Map()
let nextId = 1

const clean = s => Array.from(String(s ?? '').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').trim()).slice(0, 12).join('')
const int = (v, lo, hi, d) => Number.isInteger(v) && v >= lo && v <= hi ? v : d
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)) }

function newCode() {
  for (;;) {
    let c = ''
    for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    if (!rooms.has(c)) return c
  }
}
function info(r) {
  return {
    code: r.code, host: r.host, mode: r.mode, laps: r.laps, state: r.state, pub: r.pub,
    auto: r.autoAt ? Math.max(0, Math.ceil((r.autoAt - Date.now()) / 1000)) : 0,
    players: [...r.players.values()].map(p => ({id: p.id, name: p.name, model: p.model, paint: p.paint, wing: p.wing, slot: p.slot, fin: p.fin, out: p.out}))
  }
}
function broadcast(r, msg, except) {
  const text = JSON.stringify(msg)
  for (const p of r.players.values()) if (p !== except) send(p.ws, text)
}
const update = r => broadcast(r, {t: 'room', room: info(r)})

function freeSlot(r) {
  const used = new Set([...r.players.values()].map(p => p.slot))
  for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i
  return -1
}
function join(client, r) {
  if (r.state !== 'lobby') return send(client.ws, {t: 'err', m: 'That race has already started. Try again when it ends.'})
  const slot = freeSlot(r)
  if (slot < 0) return send(client.ws, {t: 'err', m: 'That room is full (7 players).'})
  leave(client)
  Object.assign(client, {room: r, slot, fin: null, out: false})
  r.players.set(client.id, client)
  if (!r.players.has(r.host)) r.host = client.id
  schedule(r); update(r)
}
function leave(client) {
  const r = client.room
  if (!r) return
  r.players.delete(client.id); client.room = null
  if (!r.players.size) {
    clearTimeout(r.timer); clearTimeout(r.autoTimer); clearTimeout(r.finalTimer)
    rooms.delete(r.code); return
  }
  if (r.host === client.id) r.host = r.players.keys().next().value
  broadcast(r, {t: 'gone', i: client.id})
  if (r.state === 'race') checkOver(r)
  schedule(r); update(r)
}
function create(client, mode, laps, pub) {
  if (rooms.size >= MAX_ROOMS) return send(client.ws, {t: 'err', m: 'The server is busy. Try again in a minute.'})
  const r = {code: newCode(), host: client.id, mode, laps, pub, state: 'lobby', players: new Map(), timer: null, autoTimer: null, finalTimer: null, autoAt: 0}
  rooms.set(r.code, r)
  join(client, r)
}
// Public (quick match) rooms start on their own once a second driver arrives
function schedule(r) {
  clearTimeout(r.autoTimer); r.autoTimer = null; r.autoAt = 0
  if (!r.pub || r.state !== 'lobby' || r.players.size < 2) return
  r.autoAt = Date.now() + AUTO_START
  r.autoTimer = setTimeout(() => start(r), AUTO_START)
}
function start(r) {
  if (r.state !== 'lobby' || !r.players.size) return
  clearTimeout(r.autoTimer); r.autoTimer = null; r.autoAt = 0
  r.state = 'race'
  for (const p of r.players.values()) { p.fin = null; p.out = false }
  const room = info(r)
  for (const p of r.players.values()) send(p.ws, {t: 'start', in: START_DELAY, room})
  // Safety net so a room never stays stuck in a race
  clearTimeout(r.timer)
  r.timer = setTimeout(() => over(r), (r.mode === 'gp' ? r.laps * 240 : 900) * 1000 + START_DELAY)
}
function checkOver(r) {
  const racing = [...r.players.values()].filter(p => p.fin == null && !p.out)
  if (!racing.length) return over(r)
  if (!r.finalTimer && [...r.players.values()].some(p => p.fin != null)) r.finalTimer = setTimeout(() => over(r), AFTER_WINNER)
}
function over(r) {
  if (r.state !== 'race') return
  clearTimeout(r.timer); clearTimeout(r.finalTimer); r.timer = r.finalTimer = null
  r.state = 'lobby'
  broadcast(r, {t: 'over'})
  schedule(r); update(r)
}

function handle(client, m) {
  const r = client.room, ws = client.ws
  switch (m.t) {
    case 'hi':
      client.name = clean(m.name) || 'Driver'
      client.model = int(m.model, 0, 6, 0); client.paint = int(m.paint, 0, 0xffffff, 0xff2417); client.wing = !!m.wing
      if (r && r.state === 'lobby') update(r)
      break
    case 'ping': send(ws, {t: 'pong', c: Number(m.c) || 0}); break
    case 'create': create(client, MODES.has(m.mode) ? m.mode : 'race', LAPS.has(m.laps) ? m.laps : 3, false); break
    case 'join': {
      const room = rooms.get(String(m.code || '').toUpperCase().slice(0, 4))
      if (!room) send(ws, {t: 'err', m: 'Room not found. Check the code.'})
      else if (room !== r) join(client, room)
      break
    }
    case 'quick': {
      const mode = MODES.has(m.mode) ? m.mode : 'race', laps = LAPS.has(m.laps) ? m.laps : 3
      let best = null
      for (const room of rooms.values())
        if (room !== r && room.pub && room.state === 'lobby' && room.mode === mode && room.players.size < MAX_PLAYERS && (!best || room.players.size > best.players.size)) best = room
      if (best) join(client, best); else create(client, mode, laps, true)
      break
    }
    case 'leave': leave(client); send(ws, {t: 'left'}); break
    case 'set':
      if (r && r.host === client.id && r.state === 'lobby') {
        if (MODES.has(m.mode)) r.mode = m.mode
        if (LAPS.has(m.laps)) r.laps = m.laps
        update(r)
      }
      break
    case 'start': if (r && r.host === client.id) start(r); break
    case 'st':
      if (r && r.state === 'race' && Array.isArray(m.d) && m.d.length <= 40 && m.d.every(n => Number.isFinite(n)))
        broadcast(r, {t: 'st', i: client.id, d: m.d}, client)
      break
    case 'ev':
      if (r && r.state === 'race' && (m.k === 'hit' || m.k === 'ko') && Array.isArray(m.a) && m.a.length <= 4 && m.a.every(n => Number.isFinite(n))) {
        const to = r.players.get(m.to)
        if (to && to !== client) send(to.ws, {t: 'ev', k: m.k, from: client.id, a: m.a})
      }
      break
    case 'fin':
      if (r && r.state === 'race' && client.fin == null && !client.out && Number.isFinite(m.time) && m.time > 0) {
        client.fin = Math.round(m.time * 1000) / 1000
        broadcast(r, {t: 'fin', i: client.id, time: client.fin})
        update(r); checkOver(r)
      }
      break
    case 'quit':
      if (r && r.state === 'race' && client.fin == null && !client.out) {
        client.out = true
        broadcast(r, {t: 'gone', i: client.id}, client)
        update(r); checkOver(r)
      }
      break
  }
}

export function attachLive(server) {
  const wss = new WebSocketServer({server, path: '/live', maxPayload: 2048})
  wss.on('connection', ws => {
    const client = {id: nextId++, ws, name: 'Driver', model: 0, paint: 0xff2417, wing: false, room: null, slot: 0, fin: null, out: false, alive: true, budget: 40, last: Date.now()}
    ws.client = client
    send(ws, {t: 'welcome', id: client.id})
    ws.on('pong', () => { client.alive = true })
    ws.on('message', (data, binary) => {
      if (binary) return
      // About 40 messages a second at most per player
      const now = Date.now()
      client.budget = Math.min(40, client.budget + (now - client.last) * .04); client.last = now
      if (client.budget < 1) return
      client.budget--
      let m
      try { m = JSON.parse(data) } catch { return }
      if (m && typeof m === 'object' && typeof m.t === 'string') handle(client, m)
    })
    ws.on('close', () => leave(client))
    ws.on('error', () => {})
  })
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.client.alive) { ws.terminate(); continue }
      ws.client.alive = false
      try { ws.ping() } catch {}
    }
  }, 25000)
  wss.on('close', () => clearInterval(beat))
  return wss
}
