'use strict';
/* Rang Strike AR server: sends the game to the phones and links the phones of one room.
   Start: npm install, then node server.js. All state is in memory, so run exactly one instance. */
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 10000, MAX_PLAYERS = 6, MAX_ROOMS = 300, GRACE = 9000; // GRACE: ms a dropped phone may take to come back
const LET = 'abcdefghjkmnpqrstuvwxyz23456789';

/* ---------- the game files ---------- */
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', bin: 'application/octet-stream', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', wasm: 'application/wasm', md: 'text/plain; charset=utf-8' };
const ART = fs.readdirSync(path.join(__dirname, 'assets')).filter(f => /^[a-z0-9_]+\.(json|bin|webp|jpg|mp3|js|wasm)$/.test(f)).map(f => 'assets/' + f); // models, pictures and sounds; the page asks for them with ?v=, so phones may keep them
const FILES = new Map(['index.html', 'game.js', 'guns.js', 'nades.js', 'sound.js', 'fusion.js', 'mark.js', 'walls.js', 'walk.js', 'tops.js', 'way.js', 'track.js', 'eye.js', 'nets.js', 'loot.js', 'gear.js', 'sense.js', 'net.js', 'model.json', 'outline.json', 'CREDITS.md', ...ART].map(f => {
  const raw = fs.readFileSync(path.join(__dirname, f)); return ['/' + f, { raw, gz: /\.(html|js|json|bin|md|wasm)$/.test(f) ? zlib.gzipSync(raw) : null, type: TYPES[f.split('.').pop()], tag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"', keep: f === 'model.json' || f === 'outline.json' ? 604800 : f.startsWith('assets/') ? 31536000 : 0 }]; }));
const HEAD = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ws: wss:; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), microphone=(), geolocation=()', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=31536000' };
/* The phones tell how fast the game runs: one line of numbers for the log, nothing is kept */
let lines = 0; setInterval(() => lines = 0, 60000).unref(); const tidy = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' ? v.replace(/[^\w. -]/g, '').slice(0, 40) : d < 3 && v && typeof v === 'object' ? Array.isArray(v) ? v.slice(0, 4).map(e => tidy(e, d + 1)) : Object.fromEntries(Object.entries(v).slice(0, 32).map(([k, e]) => [k.replace(/\W/g, '').slice(0, 10), tidy(e, d + 1)])) : null;
function speed(req, res) { let b = ''; req.on('data', c => { b += c; if (b.length > 3000) req.destroy(); }); req.on('error', () => {}); req.on('end', () => { try { if (lines++ < 30) console.log('speed ' + JSON.stringify(tidy(JSON.parse(b)))); } catch {} res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); }); }
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]; if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (url === '/speed' && req.method === 'POST') return speed(req, res);
  const f = FILES.get(url === '/' ? '/index.html' : url === '/credits' ? '/CREDITS.md' : url); if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(f ? 405 : 404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
  const h = { ...HEAD, 'Content-Type': f.type, ETag: f.tag, Vary: 'Accept-Encoding', 'Cache-Control': f.keep ? `public, max-age=${f.keep}${f.keep > 1e7 ? ', immutable' : ''}` : 'no-cache' };
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); return res.end(); }
  const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.raw; if (gz) h['Content-Encoding'] = 'gzip'; h['Content-Length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
});

/* ---------- rooms ---------- */
const rooms = new Map(), socks = new Set(); // code -> { code, home, name, born, people: Map(id -> { p, ws, gone }), news, timer }
const say = (ws, o) => { if (ws?.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const word = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 12);
// Phones on one Wi-Fi reach us from one public address, so that address tells which rooms are "on this Wi-Fi". IPv6: the first four groups.
function homeOf(req) { let ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || ''; ip = ip.replace(/^::ffff:/, ''); if (!ip.includes(':')) return ip; const [a, b] = ip.split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : []; return [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':'); }
const live = r => [...r.people.values()].some(q => q.p.st?.[1] === 1);
const listFor = home => JSON.stringify({ t: 'list', rooms: [...rooms.values()].filter(r => r.home === home && r.people.size).map(r => ({ code: r.code, name: r.name, n: r.people.size, live: live(r) })) });
function lists(home) { const m = listFor(home); for (const ws of socks) if (ws.home === home && ws.list !== m) { ws.list = m; say(ws, m); } }
function news(r, id, p) { // collect changes and send them together, 20 times a second at most
  r.news[id] = p && r.news[id] ? { ...r.news[id], ...p } : p; r.timer ||= setTimeout(() => { r.timer = null; const m = JSON.stringify({ t: 'up', u: r.news }); r.news = {}; for (const q of r.people.values()) if (q.ws && q.ws.bufferedAmount < 262144) say(q.ws, m); }, 45);
}
function open(code, ws, p) { const r = { code, home: ws.home, name: word(p.n), people: new Map(), news: {}, timer: null }; rooms.set(code, r); return r; }
function drop(r, id) { if (!r.people.delete(id)) return; if (r.people.size) news(r, id, null); else { clearTimeout(r.timer); rooms.delete(r.code); } lists(r.home); }
function enter(ws, r, p) {
  if (ws.room && ws.room !== r) drop(ws.room, ws.id); const old = r.people.get(ws.id); if (!old && r.people.size >= MAX_PLAYERS) return say(ws, { t: 'no', why: 'full' });
  if (old?.ws && old.ws !== ws) { old.ws.room = null; old.ws.close(4000, 'opened again'); }
  r.people.set(ws.id, { p, ws, gone: 0 }); ws.room = r; say(ws, { t: 'in', code: r.code, u: Object.fromEntries([...r.people].filter(([id]) => id !== ws.id).map(([id, q]) => [id, q.p])) }); news(r, ws.id, p); lists(r.home);
}
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 6144 });
wss.on('connection', (ws, req) => {
  ws.id = new URL(req.url, 'http://x').searchParams.get('k') || ''; if (!/^[a-z0-9]{8}$/.test(ws.id)) return ws.close(4001, 'bad id');
  Object.assign(ws, { home: homeOf(req), room: null, alive: true, list: '', quota: 80, at: Date.now() }); socks.add(ws); say(ws, ws.list = listFor(ws.home));
  ws.on('pong', () => ws.alive = true); ws.on('error', () => {});
  ws.on('message', data => {
    const now = Date.now(); ws.quota = Math.min(80, ws.quota + (now - ws.at) * .045); ws.at = now; if (ws.quota < 1) return; ws.quota--; ws.alive = true;
    let m; try { m = JSON.parse(data); } catch { return; } const p = m && m.p && typeof m.p === 'object' && !Array.isArray(m.p) ? m.p : {};
    if (m?.t === 'set') { const q = ws.room?.people.get(ws.id); if (!q || Object.keys(p).length > 32) return; const was = live(ws.room), next = { ...q.p, ...p }; if (JSON.stringify(next).length > 5000) return; q.p = next; news(ws.room, ws.id, p); if (live(ws.room) !== was) lists(ws.room.home); }
    else if (m?.t === 'make') { if (rooms.size >= MAX_ROOMS) return say(ws, { t: 'no', why: 'busy' }); let c; do c = [...crypto.randomBytes(4)].map(v => LET[v % LET.length]).join(''); while (rooms.has(c)); enter(ws, open(c, ws, p), p); }
    else if (m?.t === 'join') { const c = String(m.code || '').toLowerCase(); let r = rooms.get(c); if (!r && m.back && /^[a-z0-9]{4}$/.test(c) && rooms.size < MAX_ROOMS) r = open(c, ws, p); r ? enter(ws, r, p) : say(ws, { t: 'no', why: 'none' }); } // back: the phones were here before this server restarted
    else if (m?.t === 'leave' && ws.room) { const r = ws.room; ws.room = null; drop(r, ws.id); }
  });
  ws.on('close', () => { socks.delete(ws); const r = ws.room, q = r?.people.get(ws.id); if (q && q.ws === ws) { q.ws = null; q.gone = Date.now(); } });
});
setInterval(() => { for (const ws of socks) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000).unref();
setInterval(() => { const now = Date.now(); for (const r of [...rooms.values()]) for (const [id, q] of [...r.people]) if (!q.ws && now - q.gone > GRACE) drop(r, id); }, 1000).unref();
server.listen(PORT, '0.0.0.0', () => console.log('Rang Strike AR is running on port ' + PORT));
process.on('SIGTERM', () => { for (const ws of socks) ws.close(1012, 'restart'); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref(); });
