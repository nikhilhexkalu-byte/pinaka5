'use strict';
{
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COLORS = [
  { id: 'red', name: 'Red', css: '#e8323c' }, { id: 'orange', name: 'Orange', css: '#ff8a1f' },
  { id: 'yellow', name: 'Yellow', css: '#ffd92e' }, { id: 'green', name: 'Green', css: '#35b34a' },
  { id: 'blue', name: 'Blue', css: '#3c82f0' }, { id: 'purple', name: 'Purple', css: '#9b4fe0' }];
const SHIRTS = [...COLORS, { id: 'other', name: 'Other', css: '#cfc6cc' }];
const TEAM = { b: { name: 'Blue', css: '#4b93ff' }, r: { name: 'Red', css: '#ff4b55' } };
const colorOf = id => COLORS.find(c => c.id === id), shirtOf = id => SHIRTS.find(c => c.id === id) || SHIRTS[6];
/* dmg = damage on the body, gap = ms between shots, kick = crosshair climb in px, spread = random px, fly = bullet time in ms, hum = vibration.
   big: heavy blast. glass: aims through a lens. pellets: that many at once, inside cone (radians); then dmg is for each of them */
const GUNS = [
  { name: 'Pistol', dmg: 34, mag: 15, gap: 190, auto: false, kick: 20, spread: 3, zoom: 1.5, reload: 1500, shake: 5, punch: .012, fly: 80, hum: 32, vol: .8 },
  { name: 'Rifle', dmg: 30, mag: 30, gap: 104, auto: true, kick: 14, spread: 6, zoom: 2, reload: 2200, shake: 4, punch: .010, fly: 75, hum: 24, vol: .78 },
  { name: 'Sniper', dmg: 220, mag: 5, gap: 1250, auto: false, kick: 54, spread: 9, zoom: 4, reload: 3000, shake: 17, punch: .055, fly: 95, hum: 95, vol: 1, big: true, glass: true },
  { name: 'M4', dmg: 25, mag: 30, gap: 82, auto: true, kick: 9, spread: 4, zoom: 3, reload: 2100, shake: 3, punch: .008, fly: 72, hum: 20, vol: .74, glass: true },
  { name: 'SMG', dmg: 19, mag: 30, gap: 66, auto: true, kick: 8, spread: 10, zoom: 1.6, reload: 2000, shake: 3, punch: .006, fly: 85, hum: 16, vol: .66 },
  { name: 'Shotgun', dmg: 26, mag: 6, gap: 850, auto: false, kick: 46, spread: 4, zoom: 1.4, reload: 560, shake: 14, punch: .045, fly: 85, hum: 80, vol: .95, big: true, pellets: 9, cone: .036 }]; // reload of the shotgun: for each cartridge
const PART = { head: { x: 2.5, name: 'Headshot' }, body: { x: 1, name: 'Body' }, limb: { x: .75, name: 'Arm or leg' } };
// what is heard and felt at each point of the reload: [progress, sound, push up, push back, roll]
const RELOAD = [
  [[.10, 'magOut', -.15, 0, .4], [.56, 'magIn', .75, 0, -.6], [.70, 'rackBack', 0, .3, 0], [.755, 'rackFwd', 0, -.7, .3]],
  [[.10, 'magOut', -.15, 0, .5], [.575, 'magIn', .8, 0, -.8], [.72, 'rackBack', 0, .5, 0], [.795, 'rackFwd', 0, -.8, .4]],
  [[.07, 'rackBack', 0, .4, .3], [.21, 'magOut', -.15, 0, .4], [.60, 'magIn', .8, 0, -.7], [.77, 'rackFwd', 0, -.8, .5]],
  [[.10, 'magOut', -.15, 0, .5], [.575, 'magIn', .8, 0, -.8], [.72, 'rackBack', 0, .5, 0], [.795, 'rackFwd', 0, -.7, .4]],
  [[.10, 'magOut', -.12, 0, .4], [.575, 'magIn', .7, 0, -.7], [.79, 'rackBack', 0, .4, 0], [.825, 'rackFwd', 0, -.6, .3]], []];
const shellsIn = (n, dry) => [...[...Array(n)].map((_, j) => [.03 + (j + .84) * .84 / n, 'shellIn', .35, -.2, -.3]), ...(dry ? [[.93, 'rackBack', 0, .6, 0], [.972, 'rackFwd', 0, -.8, .4]] : [])]; // the shotgun is loaded cartridge by cartridge
const HP = 2000; // health of every player and every target; the damage of the guns is in GUNS
const VERSION = 7, MATCH_S = 180, ROOM_S = 300, VS_MS = 3200, HIDE_MS = 6000, GRAB = 256, ART = '?v=1', FUSE = { g: 2300, s: 1500 }, FOG_MS = 12500, FOG_R = 2.4, WALL_MS = 60000, HEAL = 800, HEAL_MS = 2100, OVER = 1.03, still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- settings ---------- */
let set = { mode: 'practice', mine: 'blue', foes: ['red', 'green'], sound: true, name: '', shirt: 'blue' };
function useSet(o) {
  if (!o || typeof o !== 'object') return;
  if (['practice', 'color', 'room'].includes(o.mode)) set.mode = o.mode;
  if (colorOf(o.mine)) set.mine = o.mine;
  if (Array.isArray(o.foes)) { const f = COLORS.map(c => c.id).filter(id => o.foes.includes(id) && id !== set.mine); if (f.length) set.foes = f; }
  if (typeof o.sound === 'boolean') set.sound = o.sound;
  if (typeof o.name === 'string') set.name = Net.clean(o.name);
  if (SHIRTS.some(c => c.id === o.shirt)) set.shirt = o.shirt;
}
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
try { useSet(JSON.parse(keep.get('rang-strike') || '{}')); } catch {}
const saveSet = () => keep.set('rang-strike', JSON.stringify(set));
const TIPS = { practice: 'Keep the crosshair on one person: only that person becomes the soldier, and he shoots back. Walk up to guns, ammo, medkits and bags and pick them up by hand. Some lie on your real table, chair or bed: go close to see them.', color: 'On one phone: every player wears a T-shirt of a different color. A shot only counts on the matching color.', room: 'Blue team against Red team. Every player opens this game on their own phone and picks a team inside the room.' };
function drawSet() {
  Snd.on = set.sound; $('sound').textContent = set.sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', set.sound);
  for (const [b, m] of [['mPractice', 'practice'], ['mColor', 'color'], ['mRoom', 'room']]) $(b).setAttribute('aria-pressed', set.mode === m);
  $('colorSet').hidden = set.mode !== 'color'; $('roomSet').hidden = set.mode !== 'room'; $('soloSet').hidden = set.mode === 'room'; $('modeTip').textContent = TIPS[set.mode];
  const sw = (el, all, on, dis, pick) => el.replaceChildren(...all.map(c => {
    const b = document.createElement('button'); b.id = el.id + '-' + c.id; b.style.setProperty('--c', c.css); b.textContent = c.name; b.disabled = dis(c.id);
    b.setAttribute('aria-pressed', on(c.id)); b.onclick = () => { pick(c.id); saveSet(); drawSet(); $(b.id)?.focus({ preventScroll: true }); }; return b;
  }));
  sw($('mine'), COLORS, c => c === set.mine, () => false, c => { set.mine = c; set.foes = set.foes.filter(f => f !== c); if (!set.foes.length) set.foes = [COLORS.find(k => k.id !== c).id]; });
  sw($('foes'), COLORS, c => set.foes.includes(c), c => c === set.mine, c => { const has = set.foes.includes(c); if (has && set.foes.length === 1) return; set.foes = has ? set.foes.filter(f => f !== c) : [...set.foes, c]; });
  sw($('shirt'), SHIRTS, c => c === set.shirt, () => false, c => { set.shirt = c; });
}
for (const [b, m] of [['mPractice', 'practice'], ['mColor', 'color'], ['mRoom', 'room']]) $(b).onclick = () => { set.mode = m; $('roomSet').classList.remove('guest'); $('go').textContent = 'Join'; saveSet(); drawSet(); if (m === 'room') Net.start(); };
$('sound').onclick = () => { set.sound = !set.sound; saveSet(); drawSet(); if (set.sound) { Snd.start(); Snd.play('rackFwd', .8); } };
$('name').value = set.name; $('name').oninput = () => { set.name = Net.clean($('name').value); saveSet(); };
drawSet();
/* Vibration. Safari has no navigator.vibrate. Up to iOS 26.4 a hidden switch that is flipped by code gives a tick of the haptic engine;
   later versions only tick when a finger really flips it, so on iPhone the buttons also carry an invisible switch (hap). */
const IOS = !navigator.vibrate && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const flip = IOS ? (() => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.style.display = 'none'; l.append(i); document.body.append(l); return () => l.click(); })() : null;
const buzz = p => { try { if (navigator.vibrate) return void navigator.vibrate(p); if (!flip) return; let at = 0; [].concat(p).forEach((ms, i) => { if (!(i & 1)) for (let k = 0; k < ms; k += 45) setTimeout(flip, at + k); at += ms; }); } catch {} };
const hap = b => { if (!IOS || b.querySelector('.hap')) return; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hap'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); b.style.position ||= 'relative'; b.append(i); };

/* ---------- state ---------- */
let W = 1, H = 1, playing = false, lobby = false, dead = false, source = 'demo', gun = 0, ammo = [], zoom = 1, zoomTo = 1, eye = 0, scoped = false, empty = false, loading = 0, steps = [];
let reloadUntil = 0, reloadP = 0, cycleP = 0, shotAt = -1e9, nextShot = 0, holding = false, left = MATCH_S, foes = [], stats, person = null, track = null;
let recoil = 0, recoilX = 0, kick = 0, shake = 0, sx = 0, sy = 0, punch = 0, flash = 0, votes = {}, panX = 0, panY = 0;
let marks = [], shots = [], bits = [], splats = [], holes = [], props = [], banner = null, thrown = [], arm = null, quake = 0, tilt = 0, flare = null, dirt = null, bodies = [], tone = [1, .86, .88];
let only = null, tap = null, tapFx = null, other = null, note = null, tag = null, hunt = []; const book = Mark.book(); // only: the one person chosen by a tap. other: somebody in the crosshair who is not that person. tag: whose clothes the lobby is learning
const room = () => set.mode === 'room', viewing = () => playing || lobby;
Loot.guns = GUNS; let kit = Loot.kit(), field = null, wallN = 0, gather = null, healUntil = 0, inbound = [], moved = 0; const my = { hp: HP, back: 0, outs: 0 }, enemy = { next: 0, seen: 0, left: 0, fire: 0 }, lean = { x: 0, y: 0, h: 1.4, s: .5, fx: 0, fy: 0 }; // kit: what I carry. field: the map (loot.js). my: my health when I play alone. lean: my place on the map, h: how high the phone is
const cam = $('cam'), demo = $('demo'), dx = demo.getContext('2d'), mid = $('mid'), mx = mid.getContext('2d'), fx = $('fx'), cx = fx.getContext('2d');
const grab = document.createElement('canvas'); grab.width = grab.height = GRAB;
const gx = grab.getContext('2d', { willReadFrequently: true });
let guns = null, icons = [], gear = null, world = null, flatOnly = false, sharp = 2;
function size() {
  W = innerWidth; H = innerHeight; const r = Math.min(devicePixelRatio || 1, sharp); // sharp: see Grade
  demo.width = W * r; demo.height = H * r; dx.setTransform(r, 0, 0, r, 0, 0);
  for (const [c, g] of [[mid, mx], [fx, cx]]) { c.width = W * r; c.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); }
  guns?.size(W, H); world?.size(W, H);
}
addEventListener('resize', size);

/* ---------- colour of the shirt ---------- */
function hueName(r, g, b) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  if (hi < 45 || d / (hi || 1) < .38) return null;
  let h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  if (h < 13 || h >= 338) return 'red'; if (h < 41) return 'orange'; if (h < 68) return 'yellow';
  if (h < 168) return 'green'; if (h >= 185 && h < 252) return 'blue'; if (h >= 252 && h < 320) return 'purple';
  return null;
}
// q = left shoulder, right shoulder, left hip, right hip, in grab-canvas px
function shirt(q, data) {
  const n = {}; let tot = 0;
  for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) {
    const u = .12 + .76 * i / 8, v = .08 + .72 * j / 8;
    const x = Math.round((q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[2][0] * (1 - u) + q[3][0] * u) * v);
    const y = Math.round((q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[2][1] * (1 - u) + q[3][1] * u) * v);
    if (x < 0 || y < 0 || x >= GRAB || y >= GRAB) continue;
    const k = (y * GRAB + x) * 4, c = hueName(data[k], data[k + 1], data[k + 2]); tot++; if (c) n[c] = (n[c] || 0) + 1;
  }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best && tot > 8 && best[1] / tot >= .4 ? best[0] : null;
}
function vote(c) { // a few frames must agree, so one bad frame does not hit the wrong player
  for (const k in votes) votes[k] *= .75;
  if (c) votes[c] = (votes[c] || 0) + 1;
  const b = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return b && b[1] > .9 ? b[0] : null;
}

/* ---------- person from key points (screen px) ---------- */
function makePerson(k, now) {
  const ok = i => k[i] && k[i][2] > .28, avg = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (!ok(5) || !ok(6)) return null;
  const ms = avg(k[5], k[6]), sw = Math.hypot(k[5][0] - k[6][0], k[5][1] - k[6][1]);
  const hips = ok(11) && ok(12), mh = hips ? avg(k[11], k[12]) : [ms[0], ms[1] + sw * 1.35];
  const t = Math.max(Math.hypot(ms[0] - mh[0], ms[1] - mh[1]), sw * .8);
  if (t < 9) return null;
  const face = [0, 1, 2, 3, 4].filter(ok), head = face.length
    ? [face.reduce((s, i) => s + k[i][0], 0) / face.length, face.reduce((s, i) => s + k[i][1], 0) / face.length] : [ms[0], ms[1] - t * .5];
  const caps = [], limb = (a, b, r) => ok(a) && ok(b) && Math.hypot(k[a][0] - k[b][0], k[a][1] - k[b][1]) < t * 1.5 && caps.push([k[a], k[b], t * r]); // a longer limb belongs to two people
  limb(5, 7, .15); limb(7, 9, .13); limb(6, 8, .15); limb(8, 10, .13); limb(11, 13, .19); limb(13, 15, .15); limb(12, 14, .19); limb(14, 16, .15);
  return { k, ms, mh, t, head, hr: t * .27, br: Math.max(sw * .52, t * .26), caps, at: now, color: null,
    quad: [k[5], k[6], hips ? k[11] : [k[5][0], mh[1]], hips ? k[12] : [k[6][0], mh[1]]] };
}
function seg(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], u = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - u * x, p[1] - a[1] - u * y);
}
function hitPart(p, o) {
  if (!o) return null;
  if (Math.hypot(p[0] - o.head[0], p[1] - o.head[1]) < o.hr) return 'head';
  if (seg(p, o.ms, o.mh) < o.br) return 'body';
  return o.caps.some(c => seg(p, c[0], c[1]) < c[2]) ? 'limb' : null;
}
// Paint marks are kept in body coordinates, so they stay on the player as the player moves.
const axes = p => { const l = Math.hypot(p.mh[0] - p.ms[0], p.mh[1] - p.ms[1]) || 1; return [(p.mh[0] - p.ms[0]) / l, (p.mh[1] - p.ms[1]) / l]; };
function pinTo(p, at, head) { const o = head ? p.head : p.ms, [a, b] = axes(p), x = at[0] - o[0], y = at[1] - o[1]; return [(x * a + y * b) / p.t, (-x * b + y * a) / p.t]; }
function unpin(p, s) { const o = s.head ? p.head : p.ms, [a, b] = axes(p); return [o[0] + (s.u * a - s.v * b) * p.t, o[1] + (s.u * b + s.v * a) * p.t]; }

/* ---------- camera + pose model + direction sensor ---------- */
let stream = null, busy = false, cropK = 1, lost = 0, lastBody = -1e9, seen = 0, every = 80; // every: smoothed ms between two looks at people
let focal = clamp(Number(keep.get('rang-strike-focal')) || .77, .55, 1.25), pans = [], trail = [], focalAt = 0; // focal: lens length as a share of the picture's long side
const lib = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('lib')); document.head.append(s); });
let loaded = null; function loadModel() { // the models that see people and walls (nets.js)
  $('load').hidden = Nets.up; return loaded ||= Nets.load('assets/', ART, GRAB, p => { $('loadBar').style.width = p.toFixed(1) + '%'; }).then(() => { $('load').hidden = true; }, e => { loaded = null; throw e; });
}
// When was the picture now on screen taken? Needed to pair it with the right sensor reading.
let taken = 0; const onPic = (now, m) => { const c = m.captureTime ?? (m.presentationTime ?? now) - 45, t = performance.now(); taken = c > t - 400 && c <= t ? c : t - 60; if (stream) cam.requestVideoFrameCallback(onPic); };
let late = clamp(Number(keep.get('rang-strike-late')) || 0, -90, 90), timed = 0, tuned = 0; // late: by how many ms this phone tells the time of its pictures wrong. walk.js measures it, and the lens. timed, tuned: how often
const stampOf = t => taken > t - 400 ? taken : null, picTime = () => { const t = performance.now(); return Math.min(t, (taken > t - 400 ? taken : t - 60) + late); }, axesAt = (t = picTime()) => { const A = Sense.axes(t); return A && Way.fix(A); }; // axesAt: how the phone was turned, with the small correction from the picture
// While the phone turns, how far a person slides across the picture, divided by the turn, is the focal length. So every phone measures its own lens.
function learnFocal(p, A, t, long) {
  if (!A || tuned > 1) return; if (trail.length && t - trail[trail.length - 1].t > 320) trail = []; trail.push({ p, A, t }); while (t - trail[0].t > 240) trail.shift(); const b = trail[0]; if (t - b.t < 90) return;
  const s = Sense.dot(b.A.f, A.r) / Sense.dot(b.A.f, A.f), F = focal * long, x = p[0] - b.p[0]; // s: the turn, seen as a slide on a picture one unit away
  if (Math.abs(s) < .1 || Math.abs(s) > .5 || Math.abs(b.p[0]) > .3 * F || Math.abs(x - F * s) > Math.abs(F * s) * .5 + 4) return; // too slow, or another person
  pans.push(x / s / (1 + (b.p[0] / F) ** 2) / long); if (pans.length > 60) pans.shift(); if (pans.length < 20) return;
  const v = [...pans].sort((a, c) => a - c), m = v[v.length >> 1], off = v.map(q => Math.abs(q - m)).sort((a, c) => a - c)[v.length >> 1]; if (off / m > .22) return;
  focal = clamp(focal + (m - focal) * .06, .55, 1.25); if (t - focalAt > 5000) { focalAt = t; keep.set('rang-strike-focal', focal.toFixed(3)); }
}
// Where to look: at the crosshair, at the spot just tapped, or after the chosen person for as long as the camera has him.
function aimCrop(now, A, F, side) {
  if (tap) { const p = tap.v && A ? Sense.proj(tap.v, F, A) : tap.p; if (p) { tap.at = p; return { x: p[0], y: p[1], s: side * [.5, .27, .95, .16][tap.n] }; } }
  const o = only?.last; if (o && now - o.t < Math.max(420, every * 2.2)) { const p = o.v && A ? Sense.proj(o.v, F, A) : o.p; if (p && Math.abs(p[0]) < cam.videoWidth * .52 && Math.abs(p[1]) < cam.videoHeight * .52) return { x: p[0], y: p[1], s: clamp(o.px / .25 * (now - o.t > every * 1.5 ? 1.3 : 1), side * .13, side * 1.5), down: o.px * .5 }; }
  if (only) { // lost him: go through everybody in the picture, one after the other
    const n = hunt.shift(), p = n && (n.v && A ? Sense.proj(n.v, F, A) : n.p); return p ? { x: p[0], y: p[1], s: n.s } : { x: 0, y: 0, s: side, wide: true };
  }
  const b = track, m = b && now - b.at < Math.max(420, every * 2.2) && (b.v && A ? Sense.proj([0, 1, 2].map(i => b.v[5][i] + b.v[6][i] + b.v[11][i] + b.v[12][i]), F, A) : b.mid); if (m && Math.abs(m[0]) < b.px * 1.3 && Math.abs(m[1]) < b.px * 2.4) return { x: m[0], y: m[1], s: clamp(b.px / .25, side * .13, side * 1.5), down: b.px * .5 }; // he stands in the crosshair: look at all of him, down to the feet
  return { x: 0, y: 0, s: side * cropK };
}
/* The phone knows how high it is above the ground and how steeply it looks down on his feet. That gives his distance much better than his
   size does, as long as the feet are in view. */
function onFeet(d, k, raw, F, A) {
  if (!d || !A) return d; const e = [15, 16].filter(i => k[i][2] > .32 && raw[i][1] < GRAB * .97 && raw[i][1] > raw[11][1]).map(i => Sense.el(Sense.ray(k[i][0], k[i][1], F, A))); if (!e.length) return d; const l = -Math.min(...e); if (l < .055) return d;
  const g = (lean.h - .09) / Math.tan(l), r = g / d; if (r < .6 || r > 1.65) return d; const a = 1 / .13 ** 2, b = 1 / (.035 + .009 * g + (e.length < 2 ? .03 : 0)) ** 2; return Math.exp((Math.log(d) * a + Math.log(g) * b) / (a + b));
}
const pace = () => tap || (only && performance.now() - lastBody > 400) ? 60 : (performance.now() - lastBody < 3000 ? 80 : 130) * (1 + Grade.k * .3); // ms between two looks at people: the phone must not run hot
async function look() {
  if (busy || !Nets.up || !viewing() || source !== 'cam' || cam.readyState < 2 || performance.now() - seen < pace()) return;
  busy = true;
  try {
    const now = performance.now(), vw = cam.videoWidth, vh = cam.videoHeight, t = picTime(), A = axesAt(t), long = Math.max(vw, vh), F = focal * long, crop = aimCrop(now, A, F, Math.min(vw, vh)), s = crop.s; if (crop.down) { const u = A ? Math.hypot(A.u[2], A.r[2]) || 1 : 1; crop.x += A ? -A.r[2] / u * crop.down : 0; crop.y += (A ? A.u[2] / u : 1) * crop.down; } // down: towards the ground, also when the phone is tilted
    const x = vw / 2 + crop.x - s / 2, y = vh / 2 + crop.y - s / 2; let img = null; if (seen) every += (clamp(now - seen, 10, 900) - every) * .2; seen = now;
    if (Eye.ok) { img = await Eye.ask({ x, y, w: s, h: s, W: GRAB, H: GRAB, stamp: stampOf(now) }).then(a => new ImageData(new Uint8ClampedArray(a.buffer), GRAB, GRAB), () => null); if (!viewing()) return; } // eye.js, else the ordinary way
    if (!img) { const x0 = Math.max(0, x), y0 = Math.max(0, y), w = Math.min(vw, x + s) - x0, h = Math.min(vh, y + s) - y0, k = GRAB / s; gx.fillStyle = '#000'; gx.fillRect(0, 0, GRAB, GRAB); if (w > 2 && h > 2) gx.drawImage(cam, x0, y0, w, h, (x0 - x) * k, (y0 - y) * k, w * k, h * k); img = gx.getImageData(0, 0, GRAB, GRAB); }
    const i1 = performance.now(); let R0 = 0, G0 = 0, B0 = 0, N0 = 1e-6; for (let i = 0; i < img.data.length; i += 388) { const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2]; if (r + g + b < 3) continue; R0 += r; G0 += g; B0 += b; N0++; }
    const lum = (R0 * .3 + G0 * .6 + B0 * .1) / N0; guns?.light(clamp(lum / 165, .12, 1)); { const k = clamp(.34 + lum / 230, .36, 1.02), w = lum + 12; tone = [R0, G0, B0].map((v, i) => tone[i] + (k * (1 + (clamp((v / N0 + 12) / w, .6, 1.5) - 1) * .22) - tone[i]) * .15); } // the gun gets the light of the real place
    const i0 = performance.now(); Speed.add('see', i0 - i1); const a = await Nets.people(img.data, GRAB, lum); Speed.add('model', performance.now() - i0); const raw = [], k = [], c = []; if (!viewing()) return;
    for (let i = 0; i < 17; i++) { const y = a.joints[i * 3], x = a.joints[i * 3 + 1]; c.push(a.joints[i * 3 + 2]); raw.push([x * GRAB, y * GRAB, c[i]]); k.push([(x - .5) * s + crop.x, (y - .5) * s + crop.y, c[i]]); } // k: camera pixels from the middle
    const p = makePerson(raw, now), d = onFeet(Fuse.distance(k, F), k, raw, F, A), see = a.out && Mark.outline(a.out), cov = p && see ? Mark.cover(p, see, GRAB) : null, body = [(k[5][0] + k[6][0]) / 2, (k[5][1] + k[6][1]) / 2];
    if (crop.wide && see) hunt = [...see.bodies().slice(0, 4).map(b => { const p = [(b.x - .5) * s, (b.y - .5) * s]; return { p, v: A && Sense.ray(p[0], p[1], F, A), s: clamp(b.h * s * 1.12, s * .13, s) }; }), { p: [0, 0], s: s * .6 }, { p: [0, 0], s: s * .35 }];
    // Both models have to agree that somebody is there: the joints model alone also finds people in walls and curtains.
    if (p && d && (c[5] + c[6]) / 2 > .32 && !(cov && cov.all < .35) && !fogged(A && Sense.az(Sense.ray(body[0], body[1], F, A)), d)) {
      const u = s / GRAB, mid = [(p.ms[0] + p.mh[0]) / 2 * u - s / 2 + crop.x, (p.ms[1] + p.mh[1]) / 2 * u - s / 2 + crop.y], px = p.t * u, v = A && k.map(q => Sense.ray(q[0], q[1], F, A)), az = v ? Sense.az(v[5].map((e, i) => e + v[6][i])) : null, o = track; learnFocal(body, A, t, long);
      // Smooth small jitter, follow big moves at once. Directions in the world do not move when only the phone turns.
      const dt = o ? now - o.at : 1e9, near = dt < Math.max(420, every * 2.4) && Math.abs(Math.log(d / o.d)) < .4 && (v && o.v ? Math.acos(clamp(Sense.dot(v[5], o.v[5]), -1, 1)) < (.35 + dt * .0022) / d + .02 : Math.hypot(body[0] - o.body[0], body[1] - o.body[1]) < px * (.35 + dt * .003));
      const wear = Mark.clothes(img.data, GRAB, p, see, [R0 / N0, G0 / N0, B0 / N0]), z = { look: wear, at: az == null ? null : { az, d }, near, all: cov ? cov.all : 1 }; let self = near ? o.self : null, same = near;
      if (tap) { // is this the body that was tapped?
        const x = ((tap.at[0] - crop.x) / s + .5) * GRAB, y = ((tap.at[1] - crop.y) / s + .5) * GRAB, on = Math.hypot(tap.at[0] - mid[0], tap.at[1] - mid[1]) < px * 2.4 && (hitPart([x, y], p) || (see ? see.near(x / GRAB, y / GRAB, .03) > .5 : false));
        if (!on) return missTap(); self = { look: wear, mem: (near && o.self.mem) || book.find(z, now), sure: true }; same = false; choose(self, z, now);
      } else if (set.mode === 'practice') {
        const r = book.step(self, z, now, only); if (only && r.mem !== only) { other = { t: now, at: mid, px, F, A }; return missed(now, null, crop, A, F); } // somebody, but not the chosen one: no frame, no hits
        same = near && (r.same || (!!r.mem && r.mem === self?.mem)); self = same ? Object.assign(self, r) : r;
      } else self = same ? Object.assign(self, { look: Mark.mix(self.look, wear, .1) }) : { look: wear, mem: null };
      const mix = (q, w, u) => q.map((e, i) => e * (1 - u) + w[i] * u), col = shirt(p.quad, img.data); if (!same) votes = {}; // the shirt of the last person says nothing about this one
      const lap = o ? clamp((t - o.tp) / 1000, .02, .6) : 1, mids = q => [0, 1, 2].map(i => (q[5][i] + q[6][i] + q[11][i] + q[12][i]) / 4), go = same && v && o.v ? mids(v).map((e, i) => clamp((e - mids(o.v)[i] - 0) / lap, -1.1, 1.1)) : [0, 0, 0], w = same && o.w ? o.w.map((e, i) => e * .45 + go[i] * .55) : [0, 0, 0], calm = (q, i) => { const old = o.v[i].map((e, j) => e + w[j] * lap), r = Math.hypot(q[0] - old[0], q[1] - old[1], q[2] - old[2]) / (px / F); return mix(q, old, clamp(.60 - 5 * r, .10, .60)); }; // w: how fast he moves across the view
      track = { v: v && (same && o.v ? v.map(calm) : v), w, tp: t, slip: [0, 0], k: same ? k.map((q, i) => mix(q, o.k[i], .3)) : k, c, body, mid, px, d: same ? o.d * .7 + d * .3 : d, at: now, color: vote(col), who: null, sure: 0, self, see, cov, crop, A, F, blink: 0 };
      if (only && self.mem === only) only.last = { t: now, v: v && Sense.ray(mid[0], mid[1], F, A), p: mid, px };
      if (tag?.on && (!cov || cov.all > .8) && wear) learnTag(wear);
      if (room()) {
        const flat = v ? v.map((q, i) => [Fuse.wrap(Sense.az(q) - az) * 1000, -Sense.el(q) * 1000, c[i]]) : k; // the body as seen with a level phone
        const like = likes(wear), r = brain.see(now, { raw: v ? az : null, d: track.d, col, face: Fuse.facing(flat), like }, R.frame, R.list, new Set(R.list.map(q => q.id))); track.who = r.id || (same && o.who && r.best === o.who && r.p > .4 && !(like?.[o.who] < -.5) ? o.who : null); track.sure = r.p; // one doubtful picture does not take the name away, other clothes do
      }
      lost = 0; lastBody = now; if (!crop.x && !crop.y) cropK = clamp(cropK * (1 + (p.t / GRAB / .26 - 1) * .3), .14, 1); // zoom the detector in on far players: aim for a torso of a quarter of the crop
    } else if (tap) missTap(); else missed(now, see, crop, A, F, !a.out);
  } catch (e) { console.warn(e); } finally { busy = false; }
}
/* Nobody found, or not the right one. A body that went behind a wall is gone at once: no frame, no hits.
   Only when the outline still shows a body in the same place did the joints model just blink; then the last picture holds for a moment. */
function missed(now, see, crop, A, F, blind) {
  const o = track; lost++;
  if (o && o.blink < 2 && now - o.at < 600) {
    if (blind && lost < 2) return; // no outline model at all: one bad picture is let through
    if (see) { let n = 0; for (const [a, b, u] of [[5, 11, .15], [6, 12, .15], [5, 12, .5], [6, 11, .5], [5, 11, .8], [6, 12, .8]]) { const e = i => o.v && A ? Sense.proj(o.v[i], F, A) : o.k[i], x = e(a), y = e(b); if (x && y && see.at((x[0] + (y[0] - x[0]) * u - crop.x) / crop.s + .5, (x[1] + (y[1] - x[1]) * u - crop.y) / crop.s + .5) > .55) n++; } if (n >= 4) { o.blink++; return; } }
  }
  track = null; cropK = [1, .6, .35][lost % 3]; if (now - lastBody > 700) { votes = {}; brain.lose(); }
}
// Where is that person on the screen in this very frame? The sensor carries the last detection along while the phone turns.
function place(now) {
  if (!track || now - track.at > Math.max(450, every * 2.6)) { person = track = null; return; }
  const vw = cam.videoWidth, vh = cam.videoHeight, Q = Math.max(W / vw, H / vh) * OVER * zoom, A = track.v && axesAt(), F = focal * Math.max(vw, vh) * Q;
  const o = track, lag = A && o.w ? clamp((picTime() - o.tp) / 1000, 0, .32) : 0, w = lag ? o.w.map(e => e * lag) : null; o.slip = w && o.A ? [o.F * Sense.dot(w, o.A.r), -o.F * Sense.dot(w, o.A.u)] : [0, 0];
  const k = track.k.map((q, i) => { const r = A ? Sense.proj(w ? track.v[i].map((e, j) => e + w[j]) : track.v[i], F, A) : [q[0] * Q, q[1] * Q]; return r ? [r[0] + W / 2, r[1] + H / 2, track.c[i]] : [-9999, -9999, 0]; });
  person = makePerson(k, track.at); if (person) Object.assign(person, { color: track.color, who: track.who, sure: track.sure, d: track.d, self: track.self, cov: track.cov });
  if (person && (fogged(A && Sense.az(track.v[5].map((e, i) => e + track.v[6][i])), track.d) || fogOn(person, now))) person = null;
}
/* Does the camera really see the body at this spot of the screen, or is there a wall, a pillar, a car in front of it? */
const camScale = () => Math.max(W / (cam.videoWidth || 1), H / (cam.videoHeight || 1)) * OVER * zoom;
function toCrop(x, y) { // from the screen as it is now to the picture that was judged last
  const o = track, Q = camScale(), A = o.A && axesAt(); let p = [(x - W / 2) / Q, (y - H / 2) / Q]; if (A) p = Sense.proj(Sense.ray(p[0], p[1], o.F, A), o.F, o.A); return p && [(p[0] - o.slip[0] - o.crop.x) / o.crop.s + .5, (p[1] - o.slip[1] - o.crop.y) / o.crop.s + .5];
}
function onScreen(p, F, A0) { // from a picture taken a moment ago (camera pixels from its middle) to the screen now
  const Q = camScale(), A = A0 && axesAt(), q = A ? Sense.proj(Sense.ray(p[0], p[1], F, A0), F, A) : p; return q && [q[0] * Q + W / 2, q[1] * Q + H / 2];
}
const toScreen = (u, v) => onScreen([(u - .5) * track.crop.s + track.crop.x + track.slip[0], (v - .5) * track.crop.s + track.crop.y + track.slip[1]], track.F, track.A);
function inView(at) { const o = track; if (!o) return false; if (!o.see) return true; const q = toCrop(at[0], at[1]); return !q || o.see.hit(q[0], q[1], .07 * o.px / o.crop.s); }
const onBody = (at, p) => { const h = hitPart(at, p); return h && (p.fig || inView(at)) ? h : null; };
const lensPx = () => source === 'demo' ? 543 * clamp(H / 640, .8, 1.5) * zoom : lens();
const lens = () => focal * Math.max(cam.videoWidth, cam.videoHeight) * Math.max(W / (cam.videoWidth || 1), H / (cam.videoHeight || 1)) * OVER * zoom; // focal length in screen px
async function openCam() {
  const m = navigator.mediaDevices; if (!m?.getUserMedia) throw Object.assign(Error('no camera'), { name: 'NotFoundError' });
  if (!stream) stream = await m.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  cam.srcObject = stream; cam.hidden = false; await cam.play(); cam.requestVideoFrameCallback?.(onPic); Way.start(); Eye.start(cam); navigator.wakeLock?.request('screen').catch(() => {});
}
function closeCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; cam.srcObject = null; cam.hidden = true; track = person = null; }

/* ---------- drawn range (no camera) ---------- */
const figs = COLORS.map((c, i) => ({ c, x: 0, d: 1, ph: i * 1.7, out: 0, fall: 0, splats: [], live: true }));
function layout(ids) {
  const depth = [1.5, 1, 1.9, 1.15, 2.2, 1.3]; figs.forEach(f => { f.live = ids.includes(f.c.id); f.out = f.fall = 0; f.splats = []; });
  ids.forEach((id, i) => { const f = figs.find(q => q.c.id === id); f.x = (i - (ids.length - 1) / 2) * 190; f.d = depth[(i + (ids.length < 3 ? 1 : 0)) % 6]; });
  panX = -figs.find(q => q.c.id === ids[Math.min(ids.length - 1, ids.length >> 1)]).x + 60; panY = 36;
}
layout(COLORS.map(c => c.id));
function drawDemo(t) {
  const z = zoom * (1 + punch), u = clamp(H / 640, .8, 1.5) * z, hz = H / 2 + (panY - 40) * z + sy, now = performance.now();
  let g = dx.createLinearGradient(0, hz - H * .75 * z, 0, hz);
  g.addColorStop(0, '#6a3f78'); g.addColorStop(.55, '#e4657a'); g.addColorStop(1, '#ffbf8a'); dx.fillStyle = g; dx.fillRect(0, 0, W, H);
  const X = (x, p) => W / 2 + (x + panX * p) * z + sx;
  g = dx.createRadialGradient(X(160, .15), hz - 70 * z, 20 * z, X(160, .15), hz - 70 * z, 190 * z); g.addColorStop(0, 'rgba(255,240,207,.8)'); g.addColorStop(1, 'rgba(255,200,150,0)'); dx.fillStyle = g; dx.fillRect(0, 0, W, Math.max(0, hz));
  dx.fillStyle = '#fff0cf'; dx.beginPath(); dx.arc(X(160, .15), hz - 70 * z, 44 * z, 0, 7); dx.fill();
  const hill = (p, h, w, col) => { dx.fillStyle = col; dx.beginPath(); dx.moveTo(-10, hz + 2);
    for (let x = -10; x <= W + 10; x += 12) { const q = ((x - W / 2) / z - panX * p) / w; dx.lineTo(x, hz - (h * (.6 + .4 * Math.sin(q) + .22 * Math.sin(q * 2.3 + 1))) * z); }
    dx.lineTo(W + 10, hz + 2); dx.fill(); };
  hill(.2, 90, 170, '#b5566f'); hill(.35, 52, 95, '#84405f');
  g = dx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#6d3a55'); g.addColorStop(1, '#3a2140'); dx.fillStyle = g; dx.fillRect(0, hz, W, H);
  props = [];
  for (let i = -4; i < 5; i++) { const s = (i & 1 ? 1 : .7) * u, x = X(i * 210 + 105, .75), y = hz + 74 * s;
    dx.fillStyle = 'rgba(30,12,34,.4)'; dx.beginPath(); dx.ellipse(x + 20 * s, y, 52 * s, 9 * s, 0, 0, 7); dx.fill();
    if (i & 1) { props.push([x - 24 * s, y - 72 * s, 48 * s, 72 * s, '#54324a']); dx.fillStyle = '#54324a'; dx.fillRect(x - 24 * s, y - 72 * s, 48 * s, 72 * s); dx.fillStyle = '#8f5b62'; dx.fillRect(x - 24 * s, y - 72 * s, 13 * s, 72 * s); dx.fillStyle = '#3f2238'; dx.fillRect(x - 24 * s, y - 50 * s, 48 * s, 4 * s); dx.fillRect(x - 24 * s, y - 26 * s, 48 * s, 4 * s); }
    else { props.push([x - 38 * s, y - 58 * s, 76 * s, 58 * s, '#a06a5c']); dx.fillStyle = '#7a4a4e'; dx.fillRect(x - 38 * s, y - 58 * s, 76 * s, 58 * s); dx.strokeStyle = '#4e2b3b'; dx.lineWidth = 6 * s; dx.strokeRect(x - 35 * s, y - 55 * s, 70 * s, 52 * s); dx.beginPath(); dx.moveTo(x - 35 * s, y - 3 * s); dx.lineTo(x + 35 * s, y - 55 * s); dx.stroke(); } }
  for (const h of holes) { const x = X(h.x, h.p), y = H / 2 + (h.y + panY) * z + sy, r = h.r * z; dx.globalAlpha = clamp((9000 - now + h.t) / 1500, 0, 1); dx.fillStyle = h.c; dx.beginPath(); dx.ellipse(x, y, r * 1.9, r * (h.g ? .8 : 1.8), 0, 0, 7); dx.fill(); dx.fillStyle = '#150a18'; dx.beginPath(); dx.ellipse(x, y, r, r * (h.g ? .45 : 1), 0, 0, 7); dx.fill(); dx.globalAlpha = 1; }
  let best = null, bd = 1e9; bodies = [];
  for (const f of [...figs].sort((a, b) => b.d - a.d)) {
    if (!f.live || f.out > now) continue;
    const down = f.fall ? clamp((now - f.fall) / 480, 0, 1) : 0; if (f.fall && now - f.fall > 1500) continue;
    const mv = f.mv = still || f.fall ? f.stop || 0 : f.stop = Math.sin(t / 1300 + f.ph) * 60, s = 190 / f.d * u, x = X(f.x + mv, 1), y = hz + 124 / f.d * u;
    const st = still || f.fall ? .15 : Math.sin(t / 150 + f.ph) * .26 * Math.abs(Math.cos(t / 1300 + f.ph)), k = pose(x, y, s, st);
    if (down) { const a = down * down * 1.45, c = Math.cos(a), q = Math.sin(a); k.forEach(p => { const px = p[0] - x, py = p[1] - y; p[0] = x + px * c - py * q; p[1] = y + px * q + py * c; }); dx.globalAlpha = clamp((1500 - now + f.fall) / 500, 0, 1); }
    drawFig(k, s, f.c.css); const p = makePerson(k, now); if (p) { paint(dx, p, f.splats, now); if (!f.fall) bodies.push([p, f.d * 5]); } dx.globalAlpha = 1;
    const d = Math.abs(x - W / 2); if (p) p.fig = f; if (p && !f.fall && (!only || f.foe === only) && d < bd && d < W * .48 && !fogFig(f.x + mv, f.d, now)) { bd = d; best = p; }
  }
  if (playing && source === 'demo') {
    person = best;
    if (person) { const s = Math.min(W, H), r = demo.width / W;
      gx.drawImage(demo, (W - s) / 2 * r, (H - s) / 2 * r, s * r, s * r, 0, 0, GRAB, GRAB);
      person.color = vote(shirt(person.quad.map(q => [(q[0] - (W - s) / 2) * GRAB / s, (q[1] - (H - s) / 2) * GRAB / s]), gx.getImageData(0, 0, GRAB, GRAB).data)); }
  }
}
function pose(x, y, s, st) { // feet at y, s = height
  const p = (a, b) => [x + a * s, y - b * s, 1], k = [];
  k[0] = p(0, .9); k[5] = p(-.12, .8); k[6] = p(.12, .8); k[7] = p(-.17, .65); k[8] = p(.18, .67); k[9] = p(-.03, .66); k[10] = p(.07, .7);
  k[11] = p(-.075, .5); k[12] = p(.075, .5); k[13] = p(-.08 + st * .35, .26); k[14] = p(.08 - st * .35, .26); k[15] = p(-.08 + st * .7, .02); k[16] = p(.08 - st * .7, .02); return k;
}
function drawFig(k, s, col) {
  const L = (w, c, ...i) => { dx.strokeStyle = c; dx.lineWidth = w * s; dx.lineCap = dx.lineJoin = 'round'; dx.beginPath(); i.forEach((n, j) => dx[j ? 'lineTo' : 'moveTo'](...(n.length ? n : k[n]).slice(0, 2))); dx.stroke(); };
  const at = (a, b, u) => [k[a][0] + (k[b][0] - k[a][0]) * u, k[a][1] + (k[b][1] - k[a][1]) * u];
  dx.fillStyle = 'rgba(30,12,34,.45)'; dx.beginPath(); dx.ellipse((k[15][0] + k[16][0]) / 2 + .14 * s, Math.max(k[15][1], k[16][1]) + .02 * s, .3 * s, .035 * s, 0, 0, 7); dx.fill();
  L(.085, '#2b2035', 12, 14, 16); L(.09, '#3b2d49', 11, 13, 15); L(.05, '#1d1524', 16, 16); L(.05, '#1d1524', 15, 15);
  dx.fillStyle = dx.strokeStyle = col; dx.lineWidth = .07 * s; dx.beginPath(); [5, 6, 12, 11].forEach((n, j) => dx[j ? 'lineTo' : 'moveTo'](k[n][0], k[n][1])); dx.closePath(); dx.fill(); dx.stroke();
  L(.03, 'rgba(30,10,40,.28)', at(5, 11, .1), at(5, 11, .98)); L(.03, '#2b2035', at(11, 12, -.1), at(11, 12, 1.1));
  L(.05, '#a8714f', at(5, 6, .5), 0); L(.065, col, 5, 7); L(.065, col, 6, 8); L(.05, '#b9805f', 7, 9); L(.05, '#b9805f', 8, 10);
  L(.028, '#1b1320', at(9, 10, -.7), at(9, 10, 2)); L(.035, '#1b1320', at(9, 10, .2), at(9, 10, 1)); // toy blaster
  const [hx, hy] = k[0], a = Math.atan2(k[0][0] - (k[5][0] + k[6][0]) / 2, (k[5][1] + k[6][1]) / 2 - k[0][1]);
  dx.save(); dx.translate(hx, hy); dx.rotate(a);
  dx.fillStyle = '#c98f6c'; dx.beginPath(); dx.ellipse(0, 0, .06 * s, .075 * s, 0, 0, 7); dx.fill();
  dx.fillStyle = '#33243c'; dx.beginPath(); dx.arc(0, -.02 * s, .074 * s, Math.PI, 0); dx.fill(); dx.fillRect(-.08 * s, -.025 * s, .16 * s, .018 * s); dx.fillStyle = '#241830'; dx.fillRect(-.045 * s, 0, .09 * s, .022 * s); dx.restore();
}

/* ---------- bullets, sparks, colour powder ---------- */
const sprites = {};
const soft = c => sprites[c] ||= (() => { // grainy powder puff
  const k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d');
  for (let i = 0; i < 60; i++) { const a = rnd(0, 6.3), d = Math.sqrt(Math.random()) * 30, r = rnd(5, 17), x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c + '2b'); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  return k; })();
const glow = c => sprites['g' + c] ||= (() => { const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fffdf2ff'); q.addColorStop(.22, c + 'cc'); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return k; })();
function burst(at, scale, o) {
  const n = still ? .35 : 1, put = (type, count, f) => { for (let i = 0; i < count * n; i++) { const a = rnd(0, 6.283), v = f.v * Math.sqrt(Math.random()) * scale; bits.push({ type, x: at[0], y: at[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - (f.up || 0) * scale, g: f.g || 0, drag: f.drag || 0, age: 0, life: rnd(f.life * .6, f.life * 1.2), s: rnd(f.s * .6, f.s * 1.3) * scale, c: f.c, a: rnd(0, 6.28) }); } };
  bits.push({ type: 'star', x: at[0], y: at[1], vx: 0, vy: 0, g: 0, drag: 0, age: 0, life: .11, s: o.star * scale, c: '#ffb347', a: 0 });
  put('puff', o.puffs, { v: o.pv || 150, up: 26, drag: 5, life: o.last || .85, s: o.size || 34, c: o.color });
  put('spark', o.sparks, { v: 620, up: 60, g: 900, drag: 1.6, life: .34, s: 2.4, c: '#ffd07a' });
  put('chip', o.chips, { v: 330, up: 90, g: 1100, drag: .8, life: .7, s: 4, c: o.chip || o.color });
  if (bits.length > 420) bits.splice(0, bits.length - 420);
}
const splat = (p, at, part, c, big) => { const head = part === 'head', [u, v] = pinTo(p, at, head); return { u, v, head, r: (big ? .21 : .105) * rnd(.85, 1.2) * (head ? .8 : 1), q: [...Array(15)].map((_, i) => i % 3 ? rnd(.55, .85) : rnd(.95, 1.55)), drip: rnd(.8, 2.2), c, t: performance.now(), f: null }; };
function paint(g, p, list, now) {
  const keep = g.globalAlpha;
  for (const s of list) {
    const [x, y] = unpin(p, s), r = s.r * p.t, age = (now - s.t) / 1000; if (age > 8) continue;
    g.globalAlpha = keep * clamp((8 - age) / 1.5, 0, .92); g.fillStyle = s.c; g.beginPath(); const n = s.q.length, P = i => { const a = i / n * 6.283, w = s.q[(i + n) % n] * r; return [x + Math.cos(a) * w, y + Math.sin(a) * w]; };
    let [ax, ay] = P(0), [bx, by] = P(n - 1); g.moveTo((ax + bx) / 2, (ay + by) / 2); for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.fill();
    const d = Math.min(1, age * 1.4) * s.drip * r; g.beginPath(); g.moveTo(x - r * .22, y); g.lineTo(x - r * .1, y + d); g.arc(x, y + d, r * .13, Math.PI, 0, true); g.lineTo(x + r * .2, y); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - r * .25, y - r * .3, r * .3, r * .14, -.6, 0, 7); g.fill();
  }
  g.globalAlpha = keep;
}

/* ---------- room: 2 to 6 phones, blue team against red team ---------- */
/* Every phone publishes only its own facts: where it points, whom it sees, how much damage it has dealt.
   Health is the sum of what the others report, so all phones reach the same result without a referee.
   st = [round, 0 waiting | 1 playing | 2 over]; the highest one seen in the room wins. */
const brain = Fuse.brain(Net.me);
const R = { st: [0, 0], in: 0, j: 0, n: 0, k: {}, f: {}, h: [], old: new Map(), clk: new Map(), list: [], frame: null, pos: new Map(), hp: HP, team: 'b', auto: false, tm: {}, past: new Map(), score: { b: 0, r: 0 }, both: false, g: [], gs: new Set(), from: 0, free: 0, sent: 0, read: 0, hurt: [], table: [], known: false, ui: '', sg: {}, t: [], w: [], wd: {}, u: 0, had: new Set() };
const num = (v, lo, hi, d = null) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d, isId = s => typeof s === 'string' && /^[a-z0-9]{8}$/.test(s);
const tidy = (o, lo, hi) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, v]) => isId(id) && num(v, lo, hi) != null).slice(0, 12).map(([id, v]) => [id, num(v, lo, hi)]));
/* The clothes of the players: one friend points the camera at another in the lobby, and all phones of the room know him from then on.
   sg = { player: 42 characters }, see mark.js. */
const worn = new Map(), wearOf = t => { if (typeof t !== 'string' || t.length > 50) return null; if (!worn.has(t)) { if (worn.size > 60) worn.clear(); worn.set(t, Mark.unpack(t)); } return worn.get(t); };
const known = id => [R.sg[id] && wearOf(R.sg[id]), ...R.list.map(p => p.wear[id])].filter(Boolean);
const likes = wear => { if (!wear) return null; const o = {}; for (const p of R.list) { const l = known(p.id); if (l.length) o[p.id] = Math.max(...l.map(w => Mark.proof(w, wear))); } return Object.keys(o).length ? o : null; }; // how well the clothes in view fit each player
function learnTag(wear) { // six good pictures, then everybody in the room gets the result
  tag.look = Mark.mix(tag.look, wear); tag.t = performance.now(); if (++tag.n < 6) return; R.sg = { ...R.sg, [tag.id]: Mark.pack(tag.look) }; Net.set({ sg: R.sg }); brain.reset(); Snd.play('rackFwd', .8); Snd.play('beep', .5, 1.4, .12); buzz([25, 40, 45]); closeTag();
}
function openTag(id) { const p = mate(id); if (!p) return; tag = { id, on: false, n: 0, look: null, t: 0 }; $('tagName').textContent = p.name; $('tagTip').textContent = TAG_TIP; $('tagSet').disabled = false; $('lobby').hidden = true; $('tag').hidden = false; }
function closeTag() { tag = null; $('tag').hidden = true; $('lobby').hidden = !lobby; R.ui = ''; }
const TAG_TIP = 'Keep the crosshair on this player, with the whole body in view. Then tap the button. In the match, only players who were set get a frame and can be hit.';
function readRoom(now) { // what the others say is only data: check every value
  R.list = [];
  Net.people.forEach(({ p, at }, id) => {
    const m = num(p.m, 0, 1e13, 0); let c = R.clk.get(id); if (!c || Math.abs(at - m - c.off) > 5000) c = { off: at - m, m }; else if (m !== c.m) { c.off = Math.min(c.off + .4, at - m); c.m = m; } R.clk.set(id, c); // their clock against ours
    const s = shirtOf(p.c), mr = (v, lo, hi) => num(v, lo, hi) == null ? null : num(v, lo, hi) / 1000;
    R.list.push({ id, name: Net.clean(p.n) || 'Player', col: s.id, css: s.css, az: mr(p.a, -4000, 4000), s: mr(p.q, 0, 2000), sync: p.y === 1, lm: mr(p.l, -4000, 4000), tm: p.tm === 'r' ? 'r' : 'b', ...(q => ({ x: q ? q[0] / 100 : null, y: q ? q[1] / 100 : null, ps: q ? q[2] / 100 : 9 }))(Array.isArray(p.x) && p.x.length === 3 && p.x.every(v => num(v, -1e5, 1e5) != null) ? p.x : null),
      t: (Array.isArray(p.t) ? p.t : []).slice(-120).filter(v => num(v, 0, 1e5) != null), u: num(p.u, 0, 1e5, 0), wd: Object.fromEntries(Object.entries(p.wd && typeof p.wd === 'object' ? p.wd : {}).slice(0, 14).filter(([k, v]) => /^[a-z0-9:-]{2,14}$/.test(k) && num(v, 0, 1e5) != null)),
      w: (Array.isArray(p.w) ? p.w : []).slice(-4).filter(q => Array.isArray(q) && q.length === 5 && q.every(v => num(v, -1e13, 1e13) != null)).map(q => ({ n: q[0], x: clamp(q[1] / 100, -500, 500), y: clamp(q[2] / 100, -500, 500), a: q[3] / 1000, age: Math.max(0, now - q[4] - c.off) })), cam: p.v === 1, sen: p.o === 1, in: num(p.in, 0, 1e6, 0), j: num(p.j, 0, 1e15, 1e15),
      wear: Object.fromEntries(Object.entries(p.sg && typeof p.sg === 'object' ? p.sg : {}).slice(0, 8).map(([k, v]) => [k, isId(k) ? wearOf(v) : null]).filter(e => e[1])),
      st: Array.isArray(p.st) && num(p.st[0], 0, 1e6) != null ? [Math.floor(num(p.st[0], 0, 1e6)), Math.floor(num(p.st[1], 0, 2, 0))] : null, k: tidy(p.k, 0, 1e5), f: tidy(p.f, 0, 1),
      h: (Array.isArray(p.h) ? p.h : []).slice(-6).filter(q => Array.isArray(q) && isId(q[1])).map(q => ({ n: num(q[0], 0, 1e9, 0), v: q[1], d: num(q[2], 0, 500, 0), part: num(q[3], 0, 2, 0), gun: num(q[4], 0, 9, 0), fin: q[5] === 1 })),
      g: (Array.isArray(p.g) ? p.g : []).slice(-2).filter(q => Array.isArray(q) && num(q[0], 0, 1e15) != null).map(q => ({ key: q[0], type: q[1] === 1 ? 's' : 'g', az: mr(q[2], -4000, 4000), d: num(q[3], 100, 2500, 800) / 100, age: Math.max(0, now - num(q[4], 0, 1e13, 0) - c.off) })),
      see: (Array.isArray(p.z) ? p.z : []).slice(0, 6).filter(Array.isArray).map(q => ({ id: isId(q[0]) ? q[0] : '', p: num(q[1], 0, 100, 0) / 100, az: mr(q[2], -4000, 4000), d: num(q[3], 30, 9000, 500) / 100, age: Math.max(0, now - num(q[4], 0, 1e13, 0) - c.off) })) });
  });
  R.list.sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1));
}
const isHost = () => R.list.every(p => R.j < p.j || (R.j === p.j && Net.me < p.id)), mate = id => R.list.find(p => p.id === id), teamOf = id => R.tm[id] || mate(id)?.tm, ally = p => !!(p && p.who && room() && teamOf(p.who) === R.team);
const hello = () => ({ n: set.name, c: set.shirt, j: R.j, y: Sense.synced ? 1 : 0, l: Sense.landmark == null ? null : Math.round(Sense.landmark * 1000), v: 1, o: Sense.on ? 1 : 0, st: R.st, in: 0, k: {}, f: {}, h: [], g: [], sg: {}, x: null, t: [], w: [], wd: {}, u: 0, tm: R.team, z: [], a: null, q: null, m: Math.round(performance.now()) });
const WHY = { net: 'Could not reach the room. Check your internet and tap again.', full: 'The room is full (6 players).', none: 'There is no room with this code.', busy: 'The server is full right now. Try again in a little while.' };
async function enterRoom(code) { // null: open a new room
  set.name = Net.clean($('name').value); saveSet(); if (!set.name) { say('Enter your name first.'); $('name').focus(); return; }
  Snd.start(); say(''); $('make').disabled = $('go').disabled = true;
  try {
    if (!await openEyes()) return;
    Object.assign(R, { st: [0, 0], in: 0, j: Date.now(), k: {}, f: {}, h: [], g: [], t: [], w: [], wd: {}, u: 0, sg: {}, tm: {}, team: 'b', auto: !!code, list: [], hurt: [], known: false, ui: '', born: performance.now(), frame: null }); R.old.clear(); R.clk.clear(); brain.reframe();
    try { await (code ? Net.join(code, hello()) : Net.make(hello())); } catch (e) { closeCam(); say(WHY[e.why] || WHY.net); $('start').hidden = false; return; }
    toLobby();
  } finally { $('make').disabled = $('go').disabled = false; }
}
function setTeam(t) { R.team = t; Net.set({ tm: t }); R.ui = ''; }
function autoTeam(now) { // a newcomer goes to the smaller team of those who were here before
  const e = R.list.filter(p => p.j < R.j || (p.j === R.j && p.id < Net.me)), b = e.filter(p => p.tm === 'b').length, want = b > e.length - b ? 'r' : 'b';
  if (want !== R.team) setTeam(want); if (now - R.born > 2500) R.auto = false;
}
function toLobby() { for (const n of thrown) world?.drop(n); thrown = []; only = tap = null; hunt = []; $('free').hidden = true; lobby = true; reloadUntil = 0; playing = dead = false; source = 'cam'; demo.hidden = true; $('start').hidden = $('end').hidden = $('hud').hidden = $('aim').hidden = $('tag').hidden = true; tag = null; $('lobby').hidden = false; R.ui = ''; drawLobby(); }
function leaveRoom() { noVs(); Net.leave(); lobby = playing = dead = false; setScope(false); closeCam(); demo.hidden = false; layout(COLORS.map(c => c.id)); tag = null; for (const s of ['lobby', 'aim', 'tag', 'hud', 'end']) $(s).hidden = true; $('start').hidden = false; drawRooms(); }
function begin(r) { // a new round starts on this phone
  Object.assign(R, { in: r, k: {}, f: {}, h: [], g: [], t: [], w: [], wd: {}, u: 0, had: new Set(), gs: new Set(), hp: HP, auto: false, tm: { [Net.me]: R.team }, past: new Map(), score: { b: 0, r: 0 }, both: false, from: performance.now(), free: performance.now() + VS_MS + HIDE_MS, hurt: [], table: [], endAt: 0, sig: '' }); lobby = false; dead = false; tag = null; $('lobby').hidden = $('aim').hidden = $('tag').hidden = true;
  reset('cam', ROOM_S); foes = []; Net.set({ st: R.st, in: r, tm: R.team, k: {}, f: {}, h: [], g: [], t: [], w: [], wd: {}, u: 0 }); tally(performance.now()); banner = null; versus(); Snd.play('go', .8);
}
let vsAt = 0;
function versus() { // both teams face each other before the countdown to hide
  const el = $('vs'), all = [{ id: Net.me, name: set.name, tm: R.team, css: shirtOf(set.shirt).css }, ...R.list];
  for (const [id, t] of [['vsB', 'b'], ['vsR', 'r']]) $(id).querySelector('ul').replaceChildren(...all.filter(p => p.tm === t).map(p => { const li = document.createElement('li'), i = document.createElement('i'); i.style.background = p.css; li.append(i, p.name + (p.id === Net.me ? ' (you)' : '')); li.classList.toggle('me', p.id === Net.me); return li; }));
  el.classList.remove('bye'); el.hidden = false; const my = ++vsAt; Snd.play('boom', .55, 1.25, .45); setTimeout(() => my === vsAt && el.classList.add('bye'), VS_MS - 300); setTimeout(() => { if (my === vsAt) el.hidden = true; }, VS_MS);
}
const noVs = () => { vsAt++; $('vs').hidden = true; };
function follow() { // take over the newest state of the room
  const first = !R.known; let b = R.st; for (const p of R.list) if (p.st && (p.st[0] > b[0] || (p.st[0] === b[0] && p.st[1] > b[1]))) b = p.st; if (R.list.length || performance.now() - R.born > 2500) R.known = true; if (b === R.st) return;
  R.st = [...b]; Net.set({ st: R.st }); if (b[1] === 1 && !first) begin(b[0]); else if (b[1] === 2 && R.in === b[0] && playing) finish(); R.ui = '';
}
function tally(now) {
  if (!R.in) return; const here = [{ id: Net.me, name: set.name || 'You', k: R.k, f: R.f, u: R.u, tm: R.team, me: true }, ...R.list.filter(p => p.in === R.in)], took = {};
  for (const p of here) { R.tm[p.id] ??= p.tm; R.past.set(p.id, { id: p.id, name: p.name, k: p.k, f: p.f, u: p.u, me: p.me }); } // teams are fixed for the round; what a player did still counts after they leave
  const ids = new Set(here.map(p => p.id)), all = [...R.past.values()].map(p => ({ ...p, tm: R.tm[p.id], left: !ids.has(p.id) })), hits = (p, id) => R.tm[id] && R.tm[id] !== p.tm; // own team takes no damage
  for (const p of all) for (const id in p.k) if (hits(p, id)) took[id] = (took[id] || 0) + p.k[id];
  R.table = all.map(p => ({ ...p, css: TEAM[p.tm].css, hp: clamp(HP - (took[p.id] || 0) + (p.u || 0), 0, HP), kills: 0, dealt: Object.entries(p.k).reduce((s, [id, v]) => s + (hits(p, id) ? v : 0), 0) }));
  R.score = { b: 0, r: 0 }; R.both ||= new Set(here.map(p => R.tm[p.id])).size > 1;
  for (const v of R.table) if (!v.hp) { const c = all.filter(p => p.k[v.id] && hits(p, v.id)), l = c.filter(p => p.f[v.id]), by = (l.length ? l : c).sort((a, b) => b.k[v.id] - a.k[v.id] || (a.id < b.id ? -1 : 1))[0]; const t = by && R.table.find(q => q.id === by.id); if (t) { t.kills++; R.score[t.tm]++; v.by = by.id; } }
  const me = R.table[0], sig = R.table.map(p => p.id + p.hp + p.name + p.kills + p.left).join();
  if (me.hp !== R.hp || R.sig !== sig) { R.sig = sig; R.hp = me.hp; foes = R.table.slice(1).filter(p => !p.left).map(p => ({ id: p.id, name: p.name, css: p.css, tm: p.tm, hp: p.hp })); drawBoard(); drawLife(me.hp); if (!playing) results(); }
  if (!me.hp && !dead && playing) { dead = true; holding = false; setScope(false); reloadUntil = 0; $('hud').classList.add('dead'); banner = { t: now, txt: 'You are out', c: '#ff6a70', long: 1 }; Snd.play('kill', .5, .7); buzz([120, 60, 200]); }
  // One team left standing? Wait a moment for shots that are still on their way, so that every phone names the same winner.
  if (playing && now - R.from > VS_MS + 2500 && R.both && !(alive('b') && alive('r'))) { R.endAt ||= now + 1300; if (now > R.endAt) { R.st = [R.in, 2]; Net.set({ st: R.st }); finish(); } } else R.endAt = 0;
}
const alive = t => R.table.some(p => p.tm === t && !p.left && p.hp > 0);
const winner = () => { const b = alive('b'), r = alive('r'), s = R.score; return b !== r ? b ? 'b' : 'r' : s.b === s.r ? null : s.b > s.r ? 'b' : 'r'; }; // the team still standing; if time ran out, the one with more kills
function ouch(p, h, now) { // somebody hit me: from which side?
  const at = R.pos.get(p.id), y = p.see.find(q => q.id === Net.me && q.az != null); R.hurt.push({ t: now, az: at ? Math.atan2(at.x, at.y) : y ? Fuse.wrap(y.az + Math.PI) : null }); if (R.hurt.length > 4) R.hurt.shift(); shake = Math.min(20, shake + 9); Snd.play('hurt', .9); buzz([70, 30, 70]);
}
function roomTick(now) {
  if (!room()) return;
  if (!Net.code) { if (lobby || playing) { leaveRoom(); say('The room was closed or the connection was lost. Join again.'); } return; }
  if (now - R.read > 45) {
    R.read = now; readRoom(now); follow(); const f = Sense.frame(R.list); if ((f?.by) !== (R.frame?.by)) brain.reframe(); R.frame = f; R.pos = brain.where(R.list, now);
    for (const p of R.list) { const top = Math.max(0, ...p.h.map(h => h.n)); if (!R.old.has(p.id)) { R.old.set(p.id, top); continue; } for (const h of p.h) if (h.n > R.old.get(p.id) && p.in === R.in && playing) { if (h.v === Net.me) ouch(p, h, now); if (h.fin) feed(`${p.name} took out ${h.v === Net.me ? 'you' : mate(h.v)?.name || 'a player'}${h.gun === 9 ? ' with a grenade' : ''}`); } R.old.set(p.id, Math.max(top, R.old.get(p.id))); }
    if (playing) for (const p of R.list) if (p.in === R.in) for (const q of p.g) if (!R.gs.has(p.id + q.key)) { R.gs.add(p.id + q.key); if (q.age < FUSE.s + FOG_MS) incoming(p, q, now); }
    if (playing || !$('end').hidden) tally(now); if (playing) roomMap(now); if (lobby) { if (R.auto) autoTeam(now); drawLobby(); }
  }
  if (now - R.sent > 80 && viewing()) { R.sent = now; const s = brain.shared(Sense.heading(), R.frame), i = v => v == null ? null : Math.round(v * 1000); Net.set({ a: i(s.az), q: i(s.s), x: source === 'cam' && Sense.on ? [lean.x, lean.y, lean.s].map(v => Math.round(v * 100)) : null, m: Math.round(now), z: brain.report(now).map(q => [q.id, Math.round(q.p * 100), i(q.az), Math.round(q.d * 100), Math.round(q.t)]) }); }
}
function drawLobby() {
  const who = track ? (track.who ? mate(track.who)?.name || 'Player' : 'Player') + ', ' + Math.round(track.d) + ' m' : 'nobody', host = isHost(), n = R.list.filter(p => p.cam).length;
  const busyNow = R.st[1] === 1 && R.in !== R.st[0], sig = JSON.stringify([R.list.map(p => [p.id, p.name, p.css, p.sync, p.sen, p.tm, known(p.id).length > 0]), R.team, host, n, Sense.on, Sense.synced, busyNow, Net.up, set.shirt]);
  if ($('seen').textContent !== who) $('seen').textContent = who; if (sig === R.ui) return; R.ui = sig;
  $('roomCode').textContent = Net.code.toUpperCase(); $('invite').hidden = Net.kind !== 'server';
  const state = p => !p.sen ? 'no sensor, known by color' : p.sync ? 'direction set' : 'direction missing';
  $('people').replaceChildren(...[{ id: Net.me, name: set.name + ' (you)', css: shirtOf(set.shirt).css, sync: Sense.synced, sen: Sense.on, tm: R.team }, ...R.list].sort((a, b) => (a.tm > b.tm) - (a.tm < b.tm)).map(p => { const li = document.createElement('li'), i = document.createElement('i'), b = document.createElement('b'), s = document.createElement('span'); li.style.setProperty('--c', TEAM[p.tm].css); i.style.background = p.css; b.textContent = p.name; s.textContent = state(p); li.append(i, b, s);
    if (p.id !== Net.me) { const g = document.createElement('button'), ok = known(p.id).length > 0; g.className = 'tag' + (ok ? ' done' : ''); g.textContent = ok ? 'Set \u2713' : 'Set'; g.setAttribute('aria-label', (ok ? 'Set again: ' : 'Set ') + p.name); g.onclick = () => openTag(p.id); li.append(g); } return li; }));
  const nb = R.list.filter(p => p.tm === 'b').length + (R.team === 'b'), nr = R.list.length + 1 - nb, bare = !nb ? 'Blue' : !nr ? 'Red' : '';
  for (const [id, t, c] of [['teamB', 'b', nb], ['teamR', 'r', nr]]) { $(id).textContent = `${TEAM[t].name} team (${c})`; $(id).setAttribute('aria-pressed', R.team === t); }
  $('mark').hidden = !Sense.on; $('mark').textContent = Sense.synced ? 'Set direction again' : 'Set direction'; $('mark').classList.toggle('done', Sense.synced);
  $('begin').hidden = !host || busyNow; $('begin').disabled = !n || !!bare; $('roomTip').textContent = !Net.up ? 'Connection lost, joining again.' : busyNow ? 'A match is running. You can play in the next round.' : !n ? 'Waiting for friends. They open this page and join with this code.' : bare ? `${bare} team is empty. Somebody has to switch to it.` : R.list.some(p => !known(p.id).length) ? 'Tap "Set" once for every friend. Then nobody else on the street gets a frame.' : host ? '' : `${R.list[0].name} starts the match.`; $('roomTip').hidden = !$('roomTip').textContent;
}
function drawRooms() {
  const l = Net.rooms, k = Net.kind; $('roomsLab').textContent = k === 'server' ? 'Rooms on this Wi-Fi' : 'Open rooms';
  $('rooms').replaceChildren(...l.map(r => { const b = document.createElement('button'), s = document.createElement('b'), t = document.createElement('span'); s.textContent = 'Room of ' + (Net.clean(r.name) || 'a friend'); t.textContent = r.live ? `${r.n}/6, match running` : `${r.n}/6`; b.append(s, t); b.disabled = r.n >= Net.MAX; b.onclick = () => enterRoom(r.code); return b; }));
  $('roomsNone').hidden = l.length > 0; $('roomsNone').textContent = k === 'none' ? 'Rooms do not work here. Open the page in Chrome or Safari and sign in.' : k ? 'No open room right now.' : 'Connecting...'; $('make').disabled = $('go').disabled = !Net.up;
}
Net.on('list', drawRooms); Net.on('state', () => { drawRooms(); R.ui = ''; });
/* The same map on all phones: what others took is gone here too, their walls stand here too, and the damage of all counts together. */
function roomMap(now) {
  if (!field) return; for (const p of R.list) {
    if (p.in !== R.in) continue; for (const k of p.t) if (!R.had.has(p.id + k)) { R.had.add(p.id + k); field.gone(k, now); }
    for (const w of p.w) { const key = p.id + ':' + w.n; if (R.had.has(key)) continue; R.had.add(key); if (w.age > WALL_MS - 1000) continue; const t = now - w.age; field.cover.push({ key, kind: 'sand', x: w.x, y: w.y, r: -w.a, up: t, end: t + WALL_MS, hurt: 0, hard: Loot.HARD.sand, dead: 0, d: 9, who: p.id }); if (w.age < 1500) Snd.play('rise', clamp(1 - Math.hypot(w.x - lean.x, w.y - lean.y) / 18, .1, .7)); }
  }
  for (const c of field.cover) if (c.hard && !c.dead) { c.hurt = (c.mine || 0) + R.list.reduce((a, p) => a + (p.in === R.in && p.wd[c.key] || 0), 0); if (c.hurt >= c.hard) breakCover(c, now, false); }
  /* Whom I see, I see at a certain place. If his phone thinks he is somewhere else, both of us move a little towards the truth; and cover close to
     him stands for me where it stands for him: who is behind his wall on his screen is behind it on mine. */
  const o = track, p = o && o.who && now - o.at < 260 && o.v ? mate(o.who) : null; let ex = 0, ey = 0, by = null; if (p && p.x != null && person) {
    const q = spotOf(person); if (q) { by = p; ex = q.x - p.x; ey = q.y - p.y; if (o.at !== R.eyed) { R.eyed = o.at; const m = .3 + .1 * o.d, g = clamp(lean.s ** 2 / (lean.s ** 2 + p.ps ** 2 + m * m), 0, .6) * .3; if (Math.hypot(ex, ey) < 12) { lean.fx -= ex * g; lean.fy -= ey * g; lean.s *= 1 - g * .5; } } } }
  for (const c of field.cover) { const near = by && Math.hypot(c.x - by.x, c.y - by.y) < 3.2 && Math.hypot(ex, ey) < 4, u = near ? .35 : .04, tx = near ? ex : 0, ty = near ? ey : 0; c.ox = (c.ox || 0) + (tx - (c.ox || 0)) * u; c.oy = (c.oy || 0) + (ty - (c.oy || 0)) * u; c.moved = true; }
}
/* Radar: me in the middle, my view upwards. Players only while somebody of my team sees them; things on the ground and cover always. A tap makes it big. */
const rx = $('radar').getContext('2d'), big = $('map').getContext('2d');
const spotted = (id, now) => Math.min(now - (brain.mine.get(id)?.t ?? -1e9), ...R.list.filter(p => p.tm === R.team).flatMap(p => p.see.filter(q => q.id === id).map(q => q.age))); // ms since a phone of my team saw that player
let mapR = 11; // metres to the edge of the radar: less in a small place
function drawRadar(now) {
  const me = facing(), open = !$('map').hidden, off = !playing || source === 'demo' || me == null || needS(now) || !field; $('radar').hidden = off || open; if (off) { $('map').hidden = true; return; } const small = !room() && field.items.filter(q => q.fit === 2 && q.d < 4).length > 3; mapR += ((small ? 5 : 11) - mapR) * .12; plot(open ? big : rx, open ? 360 : 96, mapR * (open ? 1.45 : 1), me, now, open);
}
function plot(g, c, range, me, now, large) { // c: half the size in px, range: metres to the edge
  const k = (c - 8) / range, sc = c / 96, put = (x, y, edge, near) => { const dx = x - lean.x, dy = y - lean.y, d = Math.min(near || 99, Math.hypot(dx, dy)), a = Math.atan2(dx, dy) - me, q = d * k, m = c - 10 * sc; if (q > m && !edge) return null; const r = Math.min(q, m); return [c + Math.sin(a) * r, c - Math.cos(a) * r, a]; };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 2 * c, 2 * c); g.fillStyle = large ? 'rgba(32,18,38,.93)' : 'rgba(36,20,42,.80)'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,238,.13)'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c - 4, -1.571 - .42, -1.571 + .42); g.fill();
  g.strokeStyle = 'rgba(255,246,238,.24)'; g.lineWidth = 1.5 * sc ** .5; for (let r = 5; r <= range; r += 5) { g.beginPath(); g.arc(c, c, r * k, 0, 7); g.stroke(); } g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.stroke();
  if (gear?.ready) for (const q of field.cover) { if (q.dead || q.wait) continue; const s = put(q.x + (q.ox || 0), q.y + (q.oy || 0)); if (!s) continue; const [w, , d] = Loot.SIZE[q.kind]; g.save(); g.translate(s[0], s[1]); g.rotate(-q.r - me); g.fillStyle = q.kind === 'barrel' ? '#e2483d' : q.kind === 'sand' ? '#d9b67a' : '#8b8296'; if (q.kind === 'barrel') { g.beginPath(); g.arc(0, 0, Math.max(3.4 * sc, .35 * k), 0, 7); g.fill(); } else g.fillRect(-w * k / 2, -Math.max(d * k, 4 * sc) / 2, w * k, Math.max(d * k, 4 * sc)); g.restore(); }
  if (limited() && gear?.ready) for (const q of field.items) { const s = put(q.x, q.y, !large && /^(med|ammo)/.test(q.type) && q.d < range * 1.4, q.wait && range * .62), im = s && gear.icon(q.type); if (!im) continue; const h = large ? 50 : 25, gun = /^g/.test(q.type), w = gun ? h * 1.75 : h, y = gun ? w / 3 : h; g.globalAlpha = q.wait ? .72 : large || !gun ? 1 : .85; g.drawImage(im, s[0] - w / 2, s[1] - y / 2, w, y); g.globalAlpha = 1; } // the same symbols as above the things themselves
  if (room()) for (const m of R.table) { // the players
    if (m.me || m.left || !m.hp) continue; const ours = m.tm === R.team, old = ours ? 0 : spotted(m.id, now) - every * 1.6; if (old > 1500) continue; const q = R.pos.get(m.id), p = mate(m.id), at = q && q.s < 5 ? { x: lean.x + q.x, y: lean.y + q.y } : ours && p?.x != null && Sense.synced && p.sync ? { x: p.x, y: p.y } : null; if (!at) continue; const s = put(at.x, at.y, true); g.globalAlpha = clamp((1500 - old) / 600, 0, 1); g.fillStyle = m.css; g.strokeStyle = '#fff'; g.lineWidth = 3 * sc ** .6; g.beginPath(); g.arc(s[0], s[1], 9 * sc ** .75, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; }
  else if (only && person && foeOf(person) === only && only.hp > 0) { const q = spotOf(person), s = q && put(q.x, q.y, true); if (s) { g.fillStyle = '#ff4550'; g.strokeStyle = '#fff'; g.lineWidth = 3 * sc ** .6; g.beginPath(); g.arc(s[0], s[1], 8 * sc ** .75, 0, 7); g.fill(); g.stroke(); } }
  for (const n of thrown) { if (n.az == null || n.demo || n.barrel) continue; const a = mapAz(n), fog = n.type === 's'; if (fog ? now < n.bang : now > n.bang) continue; const s = put(lean.x + Math.sin(a) * n.d, lean.y + Math.cos(a) * n.d); if (!s) continue; g.globalAlpha = fog ? .55 * fogK(n, now) : 1; g.fillStyle = fog ? '#e4dfe2' : '#ffb347'; g.beginPath(); g.arc(s[0], s[1], fog ? FOG_R * k : 6 * sc, 0, 7); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = '#fff'; g.strokeStyle = 'rgba(20,10,26,.8)'; g.lineWidth = 2; const u = sc ** .7; g.beginPath(); g.moveTo(c, c - 11 * u); g.lineTo(c + 8 * u, c + 9 * u); g.lineTo(c, c + 5 * u); g.lineTo(c - 8 * u, c + 9 * u); g.closePath(); g.fill(); g.stroke();
}
for (const id of ['radar', 'map']) $(id).onclick = e => { e.stopPropagation(); $('map').hidden = !$('map').hidden; Snd.play('dry', .5); buzz(12); if (playing) drawRadar(performance.now()); };

/* ---------- the map: where I am, what lies around me, what stands between us ---------- */
const turnOf = () => room() ? brain.shared(0, R.frame).az ?? 0 : 0, facing = (t = performance.now()) => { const h = source === 'demo' ? 0 : Sense.heading(t); return h == null ? null : Fuse.wrap(h + turnOf()); }; // turnOf: from this phone's own zero direction to north on the map
const spy = document.createElement('canvas'), sp2 = spy.getContext('2d', { willReadFrequently: true }); let fedAt = 0, fedPic = 0, fetching = 0, toil = 0, rest = 31, askAt = 0, triedAt = 0; // fetching: how many pictures are on their way from the graphics chip. toil: ms one picture costs the game itself. rest: ms between two pictures
function stride(t) { // every new picture of the camera goes to walk.js, small and grey
  if (source !== 'cam' || cam.readyState < 2 || !Sense.on || fetching > 1 || !Way.ready(t) || t - fedAt < rest || (taken > t - 400 ? taken === fedPic : t - fedAt < 31)) return; const vw = cam.videoWidth, vh = cam.videoHeight, tp = picTime(), A = Sense.axes(tp); if (!A || !vw) return; fedAt = t; fedPic = taken; if (!Eye.ok && t - triedAt > 4000) { triedAt = t; Eye.start(cam); }
  const k = Walk.LONG / Math.max(vw, vh), w = Math.round(vw * k / 4) * 4, h = Math.round(vh * k), F = focal * Math.max(vw, vh) * k, a = Sense.axes(tp - 12), b = Sense.axes(tp + 12), D = Sense.dot, spins = [D(a.f, A.u) - D(b.f, A.u), D(b.f, A.r) - D(a.f, A.r), D(a.r, A.u) - D(b.r, A.u)].map(v => v / .024); // spins: how fast the phone turns: up and down, sideways, rolling
  const o = { w, h, F, A, at: tp, spin: Math.hypot(...spins), spins, shun: crowd(F, A, w, h), tops: sorted() && playing && (!Way.inline || toil < 13) }, x = (vw - w / k) / 2, y = (vh - h / k) / 2, done = () => { const ms = performance.now() - t; toil += (ms - toil) * .06; Speed.add('walk', ms); rest = Way.inline ? Math.max(Eye.ok ? 31 : 56, toil * 5) : Math.max(Grade.k > 1 ? 48 : 31, Way.ms * 1.7, toil * 4); };
  if (Eye.ok) { fetching++; Eye.ask({ x, y, w: w / k, h: h / k, W: w, H: h, grey: true, stamp: stampOf(t) }).then(g => { fetching--; Speed.add('eye', performance.now() - t); if (viewing()) Way.picture({ g, ...o }); }, () => { fetching--; }); done(); }
  else { // the ordinary way
    if (spy.width !== w || spy.height !== h) { spy.width = w; spy.height = h; } sp2.imageSmoothingQuality = 'medium'; sp2.drawImage(cam, x, y, w / k, h / k, 0, 0, w, h); const d = sp2.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; Way.picture({ g, ...o }); done(); }
  if (t - askAt > 500) { askAt = t; const l = Way.learned(); if (l && Math.abs(l[0]) < .4 && Math.abs(l[1]) < .15) { // every phone has its own lens and its own delay
    late = clamp(late + l[1] * 1000 * Math.max(.3, .9 / ++timed), -90, 90); if (l[0]) focal = clamp(focal * (1 + clamp(l[0] * Math.max(.2, .9 / ++tuned), -.06, .06)), .55, 1.25); keep.set('rang-strike-late', late.toFixed(1)); keep.set('rang-strike-focal', focal.toFixed(4)); } }
}
function crowd(F, A, w, h) { // where somebody stands in the small picture: he moves, so he says nothing about my way
  const o = track; if (!o?.v || performance.now() - o.at > 600) return []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; o.v.forEach((v, i) => { const p = o.c[i] > .2 && Sense.proj(v, F, A); if (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } }); if (x1 < x0) return []; const m = 3 + .12 * Math.max(x1 - x0, y1 - y0); return [[x0 - m + w / 2, y0 - m * 1.3 + h / 2, x1 + m + w / 2, y1 + m + h / 2]];
}
const ease = { x: 0, y: 0, h: 0, at: null }; // whoever was lost for a moment comes back with a jump; it is spread over some pictures
function follow2(t, dt) { // my place on the map at the moment when the picture on the screen was taken, so that everything sits still in it
  if (source === 'demo') { lean.x = lean.y = 0; lean.h = 1.4; ease.at = null; return; } const [e, n, h] = Way.at(picTime()), a = turnOf(), c = Math.cos(a), s = Math.sin(a), x = e * c + n * s, y = n * c - e * s, o = ease.at, k = Math.exp(-dt * 5), ox = lean.x, oy = lean.y;
  if (o) { const j = Math.hypot(x - o[0], y - o[1]); if (j > .04 + 2.6 * dt && j < 3) { ease.x += o[0] - x; ease.y += o[1] - y; } if (Math.abs(h - o[2]) > .03 + 1.8 * dt) ease.h += o[2] - h; } ease.at = [x, y, h]; ease.x *= k; ease.y *= k; ease.h *= k;
  lean.x = x + ease.x + lean.fx; lean.y = y + ease.y + lean.fy; lean.h = clamp(h + ease.h, .25, 2.4); const m = Math.hypot(lean.x - ox, lean.y - oy); moved += (m / Math.max(dt, .001) - moved) * .08; lean.s = Math.min(4, lean.s + Math.min(m, .2) * .03);
}
Way.grown = k => { // walk.js found out that everything is k times as far away as it thought: my things move along, so that in the picture they stay where they are
  if (room()) return; const x = Way.pos[0] + lean.fx, y = Way.pos[1] + lean.fy, far = q => { q.x = x + (q.x - x) * k; q.y = y + (q.y - y) * k; }; for (const q of field?.items || []) { far(q); if (q.shelf) q.z *= k; } for (const c of field?.cover || []) { far(c); c.moved = true; } for (const n of thrown) if (n.at) n.at = [x + (n.at[0] - x) * k, y + (n.at[1] - y) * k];
};
function newMap(src) { // a fresh map for a match
  Way.clear(); tight = 0; openAt = performance.now() + 1600; tellAt = performance.now() + 7500; if (src !== 'demo' && Sense.on && keep.get('rang-strike-late') == null) setTimeout(() => playing && hint('Look around slowly', 3800), 1200); // the first time on this phone: turning teaches walk.js its lens
  if (src !== 'demo' && !(room() && Sense.synced)) { Way.reset(); lean.fx = lean.fy = 0; lean.s = 1; ease.at = null; ease.x = ease.y = ease.h = 0; } if (!room()) lean.x = lean.y = 0; wallN = 0; if (flatOnly) kit.guns = GUNS.map((_, i) => i); let seed = Math.floor(Math.random() * 1e9); if (room()) { seed = R.in * 7919; for (const q of Net.code || '') seed = Math.imul(seed ^ q.charCodeAt(0), 16777619) >>> 0; }
  field = Loot.field(seed, src === 'demo' ? 0 : room() ? 0 : Sense.heading() ?? 0, room()); if (src === 'demo') { field.cover.length = 0; const c = -panX / (543 * clamp(H / 640, .8, 1.5)) * 4.2; field.items.forEach((q, i) => { q.x = c + ((i + 1) >> 1) * .74 * (i % 2 ? 1 : -1); q.y = i % 4 < 2 ? 4.5 : 3.7; }); } // drawn range: in front of the figures, side by side
}
const mapDir = (e, n) => { const a = turnOf(), c = Math.cos(a), s = Math.sin(a); return [e * c + n * s, n * c - e * s]; };
function rayAt(x, y) { // from a spot on the screen to a direction on the map
  const v = eyeView(), X = (x - v.cx) / v.F, Y = (y - v.cy) / v.F, d = v.A ? [0, 1, 2].map(i => v.A.f[i] + v.A.r[i] * X - v.A.u[i] * Y) : [X, 1, -Y], l = Math.hypot(...d), [mx1, my1] = mapDir(d[0] / l, d[1] / l); return { x: mx1, y: my1, z: d[2] / l };
}
function onMap(x, y, h) { // from a spot on the map, h metres above the ground, to the screen: [x, y, metres in front of the camera] or null
  const v = eyeView(), a = turnOf(), c = Math.cos(a), s = Math.sin(a), dx = x - lean.x, dy = y - lean.y, e = dx * c - dy * s, n = dx * s + dy * c, u = h - v.eye; if (!v.A) return n < .2 ? null : [v.cx + v.F * e / n, v.cy - v.F * u / n, n];
  const q = [e, n, u], p = Sense.proj(q, v.F, v.A); return p && [p[0] + v.cx, p[1] + v.cy, Sense.dot(q, v.A.f)];
}
const coverAt = (at, max) => field && gear?.ready ? Loot.block(field.cover, { x: lean.x, y: lean.y, h: eyeView().eye }, rayAt(...at), max) : null;
const spotOf = p => { // where on the map is the person in view?
  if (!p?.d) return null; const r = rayAt((p.ms[0] + p.mh[0]) / 2, (p.ms[1] + p.mh[1]) / 2), l = Math.hypot(r.x, r.y) || 1; return { x: lean.x + r.x / l * p.d, y: lean.y + r.y / l * p.d };
};
function dent(h, g, t) { // a bullet in the cover
  const { c, at, n } = h.c, k = g.big && !g.pellets ? 1.5 : 1, soft = c.kind === 'sand' || c.kind === 'hesco'; (field.holes ||= []).push({ key: c.key, at, n, s: (c.kind === 'sand' ? .05 : soft ? .065 : .07) * k * rnd(.85, 1.2), t }); if (field.holes.length > 70) field.holes.shift();
  const q = clamp(2.6 / Math.max(1, h.c.t) + .35, .4, 1.2); burst(h.at, q * k, { star: c.kind === 'barrel' ? 70 : 34, puffs: soft ? 9 : 7, sparks: c.kind === 'barrel' ? 16 : soft ? 2 : 6, chips: soft ? 5 : 9, size: 26, last: .8, color: { sand: '#c8ab7c', hesco: '#b7a37c', crate: '#a98a62', box: '#a98a62', desk: '#a98a62', barrel: '#a8463c' }[c.kind] || '#c9c3ba', chip: { sand: '#8e744c', crate: '#7a5a38', box: '#7a5a38', desk: '#7a5a38', barrel: '#7c2a22' }[c.kind] || '#8d857c' }); Snd.play(c.kind === 'barrel' ? 'hit0' : 'thud', clamp(.75 - h.c.t / 26, .2, .7), c.kind === 'barrel' ? 1.3 : 1);
}
function hurtCover(c, d, t) { // crates, barrels and sandbags break. In a room the damage of all players counts together
  if (!c.hard || c.dead) return; c.mine = (c.mine || 0) + d; c.hurt += d; if (room()) { R.wd[c.key] = Math.round(c.mine); const k = Object.keys(R.wd); if (k.length > 12) delete R.wd[k[0]]; Net.set({ wd: { ...R.wd } }); } if (c.hurt >= c.hard) breakCover(c, t, true);
}
function breakCover(c, t, own) {
  if (c.dead) return; c.dead = t; const s = onMap(c.x, c.y, .6), k = clamp(3 / Math.max(1, c.d), .4, 1.6);
  if (c.kind === 'barrel') { const dx = c.x - lean.x, dy = c.y - lean.y; thrown.push({ type: 'g', t: t - 60, bang: t, own, who: Net.me, at: [c.x, c.y], az: Fuse.wrap(Math.atan2(dx, dy) - turnOf()), sh: false, d: Math.max(.5, Math.hypot(dx, dy)), rot: rnd(0, 6), hit: 9, barrel: true }); return; }
  Snd.play('crash', clamp(1 - c.d / 22, .2, .9)); if (s && c.d < 30) for (let i = 0; i < 4; i++) burst([s[0] + rnd(-60, 60) * k, s[1] + rnd(-40, 30) * k], k, { star: 0, puffs: 9, sparks: 0, chips: 10, size: 46, last: 1.3, pv: 190, color: c.kind === 'sand' ? '#c8ab7c' : '#a98a62', chip: c.kind === 'sand' ? '#8e744c' : '#6e5032' });
}
function shockCover(x, y, t) { // an explosion next to cover
  for (const c of field?.cover || []) { const m = Math.hypot(c.x - x, c.y - y); if (!c.hard || c.dead || m > 3.4) continue; const d = 950 * (1 - m / 4), at = playing; setTimeout(() => at === playing && hurtCover(c, d, performance.now()), 90 + m * 60); }
}
function layWall(t) { // my own sandbags, right in front of me
  if (!playing || dead || !kit.wall || !field || !gear?.ready || needS(t)) return; const a = facing() ?? 0, d = source === 'demo' ? 3 : clamp(Walls.ahead(a - turnOf()) - .4, 1.15, 1.9), x = lean.x + Math.sin(a) * d, y = lean.y + Math.cos(a) * d; kit.wall--; field.cover.push({ key: Net.me + ':' + (++wallN), kind: 'sand', x, y, r: -a, up: t, end: t + WALL_MS, hurt: 0, hard: Loot.HARD.sand, dead: 0, d, own: true });
  if (room()) { R.w = [...R.w, [wallN, Math.round(x * 100), Math.round(y * 100), Math.round(a * 1000), Math.round(t)]].slice(-4); Net.set({ w: R.w }); } Snd.play('rise', .9); buzz([30, 30, 60, 30, 90]); shake = Math.min(20, shake + 6); drawNades();
}
/* Alone in a room or a yard: what the map put behind a real wall or a sofa comes in front of it. Every look at the walls (walls.js) sorts what
   lies in that direction; close to walls, things in directions nobody has looked at yet wait for that look. In a room of several players the map
   has to be the same for all, so there it stays as it is. */
let tight = 0, openAt = 0, tellAt = Infinity; // tight: until when this counts as a small place. openAt: at the start everything waits for the first look, but not for long
const sorted = () => !room() && source === 'cam' && Walls.ready && !!field, inShot = (az, el, F, A) => { const p = Sense.proj([Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)], F, A), w = cam.videoWidth, h = cam.videoHeight; return !!p && Math.abs(p[0]) < w * .47 && Math.abs(p[1]) < h * .47; };
function unsorted(t) { // is there something in view that no look has sorted yet?
  if (!sorted()) return false; const A = axesAt(), F = focal * Math.max(cam.videoWidth, cam.videoHeight); return !!A && [...field.items, ...field.cover].some(q => !q.fit && !q.own && !q.dead && q.on == null && inShot(Math.atan2(q.x - lean.x, q.y - lean.y), -.12, F, A));
}
function sortPlaces(A, me, t) {
  if (!sorted() || !Walls.map || !A) return; const F = focal * Math.max(cam.videoWidth, cam.videoHeight), mid = Sense.az(A.f), near = Math.min(...[-.3, -.15, 0, .15, .3].map(a => Walls.ahead(mid + a))); if (near < 5) tight = t + 45000; openAt = 0;
  const way = q => { const x = q.x - me.x, y = q.y - me.y; return [Math.atan2(x, y), Math.hypot(x, y)]; }, stands = field.cover.filter(c => !c.dead), free = (x, y, r, q) => field.items.every(o => o === q || !o.fit || Math.hypot(o.x - x, o.y - y) > r) && stands.every(c => c === q || !(c.fit || c.own) || Math.hypot(c.x - x, c.y - y) > Loot.SIZE[c.kind][0] / 2 + (q.kind ? Loot.SIZE[q.kind][0] / 2 + .8 : .3));
  const late = (q, near, far) => { const first = !q.fit; q.fit ||= 1; if (!(first ? near : far)) { q.off = 0; return false; } q.off = (q.off || 0) + 1; return first || q.off > 1; }; // what was sorted before moves only if two looks agree that it is far behind the wall
  for (const c of stands) { // cover first: at most three close by, and never so close that nobody can get past
    if (c.own) continue; const [a, d] = way(c); if (!inShot(a, -.12, F, A)) continue; const [w, , dp] = Loot.SIZE[c.kind], h = Math.atan(w / 2 / d), wall = Math.min(Walls.ahead(a), Walls.ahead(a - h), Walls.ahead(a + h)); if (!late(c, wall < d + dp / 2 + .2, wall < d - .4)) continue;
    const least = { barrel: 1.7, barrier: 2.1, box: 1.6, desk: 1.9 }[c.kind] || 2.5, few = stands.filter(o => o !== c && o.fit && !o.dead && way(o)[1] < 4).length < 3; let spot = null; if (few) for (const o of [0, .22, -.22, .45, -.45]) {
      const b = a + o; if (spot || !inShot(b, -.12, F, A)) continue; const e = Math.atan(w / 2 / 2.4), m = Math.min(d, Math.min(Walls.ahead(b), Walls.ahead(b - e), Walls.ahead(b + e)) - dp / 2 - .3), x = me.x + Math.sin(b) * m, y = me.y + Math.cos(b) * m; if (m > least && free(x, y, w / 2 + .3, c)) spot = [x, y, b]; }
    if (spot) { c.x = spot[0]; c.y = spot[1]; c.r = -spot[2] + (Loot.rnd(field.seed, c.i, 77) - .5) * .4; c.up = t; c.moved = true; c.off = 0; c.fit = 2; } else { c.dead = t; c.fold = true; }
  }
  for (const q of [...field.items]) {
    if (q.on != null || q.shelf) { q.fit = 1; continue; } const [a, d] = way(q); if (!inShot(a, -.12, F, A)) continue; const wall = Walls.ahead(a, .07), crowd = !q.fit && t < tight && d < 5 && !free(q.x, q.y, .7, q); if (!late(q, wall < d + .35 || crowd, wall < d - .4)) continue;
    const far = Math.max(1.3, Math.min(wall - .45, d)), room1 = /^g/.test(q.type) ? 1.1 : .9; let spot = null; for (const k of [1, .82, .66]) for (const o of [0, .16, -.16, .32, -.32]) { const m = far * k, b = a + o; if (spot || m < 1.25 || Walls.ahead(b, .07) < m + .3) continue; const x = me.x + Math.sin(b) * m, y = me.y + Math.cos(b) * m; if (free(x, y, room1, q)) spot = [x, y]; }
    if (spot) { [q.x, q.y] = spot; q.d = Math.hypot(q.x - lean.x, q.y - lean.y); q.born = t; q.off = 0; q.fit = 2; } else field.away(q, t); // no room for it now: it comes later
  }
}
/* Real furniture: when tops.js has measured a table, a chair, a bed or a step close by, one of the things of the map lies on it: something that nobody has
   seen yet. From then on it keeps its place like everything else; only its height follows if it is measured better. */
const NEED = { frag: .2, smoke: .2, med: .32, ammo: .32, g0: .3, bag1: .42, bag2: .46, bag3: .5, g4: .55, wall: .6, g3: .85, g1: .9, g5: .95, g2: 1.1 }; // how wide the top must be
let furnishAt = 0; function furnish(t, dt) {
  const on = field.items.filter(q => q.shelf); for (const q of on) if (gather?.q !== q && Math.abs(q.shelf.h - q.z) < .09) q.z += (q.shelf.h - q.z) * (1 - Math.exp(-dt * 3)); if (t < furnishAt || on.length > 2 || !sorted()) return; furnishAt = t + 300;
  for (const s of Way.tops) {
    const x = s.x + lean.fx, y = s.y + lean.fy, d = Math.hypot(x - lean.x, y - lean.y), far = q => Math.hypot(q.x - x, q.y - y); if (t - s.t > 1600 || d < .45 || d > 2.7 || !Tops.good(s) || t < (s.free || 0) || on.some(q => far(q) < .8) || field.cover.some(c => !c.dead && !c.wait && far(c) < Loot.SIZE[c.kind][0] / 2 + .3)) continue; const A = axesAt(), F = focal * Math.max(cam.videoWidth, cam.videoHeight); if (!A) return;
    const fits = q => q.on == null && !q.shelf && gather?.q !== q && (NEED[q.type] || 1) < s.wide, under = field.items.filter(q => q.on == null && !q.shelf && gather?.q !== q && far(q) < .3 + s.wide / 2); // what the map had put on the floor where the table stands
    const l = under.some(fits) ? under.filter(fits) : field.items.filter(q => fits(q) && (q.wait || q.d > 8 || !inShot(Math.atan2(q.x - lean.x, q.y - lean.y), Math.atan2(-lean.h, q.d), F, A))).sort((a, b) => b.d - a.d); if (!l.length) continue;
    const q = l[Math.floor(Math.random() * Math.min(4, l.length))]; Object.assign(q, { shelf: s, x, y, z: s.h, fit: 1, wait: false, born: t, d, away: 0 }); s.free = t + 40000; for (const o of under) if (o !== q) field.away(o, t); return;
  }
}
function waiting(t) { // called in every frame
  if (!sorted()) { for (const q of [...(field?.items || []), ...(field?.cover || [])]) q.wait = false; return; } const w = t < tight || t < openAt; for (const q of field.items) { if (q.on != null || q.shelf) continue; const n = w && !q.fit; if (q.wait && !n && q.fit !== 2) q.born = t; q.wait = n; } for (const c of field.cover) { const n = w && !c.fit && !c.own && !c.dead; if (c.wait && !n && c.fit !== 2) c.up = t; c.wait = n; }
}
/* Picking up: walk up to a thing until the hand can reach it. Then a hand appears on it; a tap on the thing or on the hand button takes it.
   ARM: metres from the phone to the thing. In the drawn range nobody can walk, so there the things come to the hand. */
const ARM = 1.85, WHY_NOT = { full: 'No room in the bag', have: 'You already have this', slots: 'No room: find a bigger bag' };
let handy = null, lowGun = 0, keptAt = 0; // handy: the thing my hand could take now: { q, s: its spot on the screen, can }. lowGun: the gun is held lower while something lies in front of me
const armTo = q => Math.hypot(q.d, eyeView().eye - (q.z || 0) - .15), inReach = q => source === 'demo' ? q.d < 7 : armTo(q) < ARM + blindReach();
const blindReach = () => clamp((performance.now() - Way.seen - 2500) / 1500, 0, 1) * 1.6; // dark or plain ground: the place on the map is only a guess, so the arm is longer
function lootTick(t) {
  handy = null; if (!field) return; field.tick(lean, t, room() ? null : kit, gun); field.sweep(t); waiting(t); furnish(t, Math.min(.1, (t - keptAt) / 1000)); keptAt = t; if (stats.loot) tellAt = Infinity; else if (t > tellAt && limited() && gear?.ready && !needS(t)) { tellAt = Infinity; hint('Loot lies around you: walk up to it', 3600); } if (!limited() || !gear?.ready) return;
  for (const q of field.items) q.focus = 0; if (gather) { if (dead || (!gather.got && !field.items.includes(gather.q))) gather = null; else { grabbing(t); return; } } if (dead || needS(t) || arm || healUntil || scoped) return;
  let top = 1e9; for (const q of field.items) { if (q.wait || q.d > 7 || !inReach(q)) continue; const s = onMap(q.x, q.y, (q.z || 0) + .12), near = q.d < .8; if (!near && (!s || s[0] < -20 || s[1] < -20 || s[0] > W + 20 || s[1] > H + 40 || coverAt(s, q.d - .5))) continue; const off = s ? Math.hypot(s[0] - W / 2, s[1] - H / 2) : H * .5, o = off + armTo(q) * 60; if (o < top && (source === 'cam' || off < 110)) { top = o; handy = { q, s }; } }
  if (handy) { handy.can = Loot.take(kit, handy.q.type, gun); handy.q.focus = handy.can.ok ? 1 : 0; if (!taught) { taught = true; hint('Tap it to pick it up', 2600); } }
}
let taught = false;
function takeIt(q, t) { // the hand goes out
  if (!playing || dead || gather || arm || needS(t)) return; const can = Loot.take(kit, q.type, gun), swap = !can.ok && can.why === 'slots'; if (!can.ok && !swap) return hint(WHY_NOT[can.why], 1500);
  holding = false; healUntil = 0; if (reloadUntil) { reloadUntil = 0; drawAmmo(); } if (scoped) setScope(false); gather = { q, t, swap, got: false }; nextShot = Math.max(nextShot, t + 700); Snd.play('throw', .35, 1.25); buzz(12); if ($('map').hidden === false) $('map').hidden = true;
}
function grabbing(t) {
  const h = gather, s = t - h.t; if (!h.felt && s >= gear.GRIP) { h.felt = true; Snd.play('grab', .9); buzz([16, 22, 30]); }
  if (!h.got && s >= gear.GRIP + 230) { h.got = true; h.swap ? swapGun(h.q, t) : pocket(h.q, t); } if (s >= gear.HOME + 60) gather = null;
}
const reaching = t => { if (!gather || !gear) return 0; const s = t - gather.t, e = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }; return e(s / 240) * (1 - e((s - gear.HOME + 160) / 260)); }; // 0 to 1: how far the gun has made room
function pocket(q, t) { // it is mine
  field.gone(q.key, t); const r = Loot.take(kit, q.type, gun, true); if (!r.ok) return; if (room() && q.key >= 0) { R.t.push(q.key); Net.set({ t: R.t.slice(-120) }); }
  Snd.play('zip', .5, 1.3); hint(q.type === 'ammo' ? (r.n > 0 ? '+' + r.n + ' rounds' : 'Ammo') : Loot.NAME[q.type], 1500); stats.loot = (stats.loot || 0) + 1; if (r.gun) { ammo[r.gun] = GUNS[r.gun].mag; if (!gun || !rounds(gun)) pick(r.gun); }
  if (/^bag/.test(q.type)) banner = { t, txt: 'Bag level ' + kit.level, c: '#ffd98a' }; if (q.type === 'ammo' && !ammo[gun] && !reloadUntil) reload(); drawNades(); drawGuns();
}
function swapGun(q, t) { // the big gun in hand goes down, the other one comes up
  const old = gun || kit.guns.find(i => i); if (!old || !/^g/.test(q.type)) return; kit.guns = kit.guns.filter(i => i !== old); kit.spare[old] = 0; field.items.push({ key: -Math.floor(t) - 1, slot: -1, gen: 0, type: 'g' + old, x: q.x, y: q.y, z: q.z || 0, on: q.on ?? null, shelf: q.shelf || null, laid: true, fit: 1, r: q.r + .6, born: t, d: q.d }); if (gun === old) gun = 0; reloadUntil = 0; pocket(q, t);
}
function tapLoot(x, y, t) { // was the finger on a thing?
  if (!field || !gear?.ready || !limited() || gather) return false; let best = null, top = 1; const F = eyeView().F; for (const q of field.items) { if (q.d > 10 || q.wait) continue; const s = onMap(q.x, q.y, (q.z || 0) + .2); if (!s || coverAt(s, q.d - .5)) continue; const o = Math.hypot(s[0] - x, s[1] - y) / Math.max(44, .5 * F / s[2]); if (o < top) { top = o; best = q; } }
  if (!best) return false; if (inReach(best)) takeIt(best, t); else hint(`Go closer (${best.d.toFixed(1)} m)`, 1400); return true;
}
function heal(t) { // a medkit takes two seconds, and shooting stops it
  const hp = room() ? R.hp : my.hp; if (!playing || dead || gather || !kit.med || healUntil || needS(t)) return; if (hp >= HP) return hint('Health is full', 1200); holding = false; if (scoped) setScope(false); reloadUntil = 0; healUntil = t + HEAL_MS; Snd.play('zip', .8); buzz([20, 60, 20]); drawAmmo();
}
function healed(t) {
  healUntil = 0; if (!kit.med || dead) return; kit.med--; const n = Math.min(HEAL, HP - (room() ? R.hp : my.hp)); if (n > 0) { if (room()) { R.u += n; Net.set({ u: R.u }); tally(t); } else { my.hp += n; drawLife(my.hp); } marks.push({ at: [W / 2 - 40, H * .62], t, txt: '+' + n, good: 1 }); } Snd.play('heal', .8); buzz([30, 40, 60]); drawNades();
}
function drawLife(hp) { $('life').hidden = !room() && !(set.mode === 'practice' && source === 'cam'); $('lifeBar').style.width = hp / HP * 100 + '%'; $('lifeNum').textContent = Math.round(hp); $('life').classList.toggle('low', hp <= HP * .35); $('med').classList.toggle('need', hp <= HP * .6 && kit.med > 0); }

/* ---------- alone: the soldier shoots back ---------- */
/* Only the one person who is the target, only while the camera sees him, in short bursts. Cover between him and me stops the bullets, and
   who keeps moving is hit less often. */
function enemyTick(t) {
  if (dead && my.back && t > my.back) { my.back = 0; my.hp = HP; dead = false; $('hud').classList.remove('dead'); enemy.next = t + 3500; drawLife(HP); drawNades(); Snd.play('go', .7); }
  if (set.mode !== 'practice' || source !== 'cam' || !gear?.man) return; const p = person, on = !dead && only && p && foeOf(p) === only && only.hp > 0 && p.d > 1; if (!on) { if (t - enemy.seen > 1200) { enemy.next = 0; enemy.left = 0; } return; }
  enemy.seen = t; if (!enemy.next) enemy.next = t + 2200 + rnd(0, 900); if (t < enemy.next) return; if (!enemy.left) enemy.left = 3 + Math.floor(rnd(0, 3)); enemy.left--; enemy.next = t + (enemy.left ? 118 : rnd(1700, 3600)); enemy.fire = t;
  const q = spotOf(p), dx = lean.x - q.x, dy = lean.y - q.y, l = Math.hypot(dx, dy) || 1, late = l / 343; Snd.play('shot1', clamp(.62 - l / 34, .14, .55), .92, late); const c = gear.ready ? Loot.block(field.cover, { x: q.x, y: q.y, h: 1.3 }, { x: dx / l, y: dy / l, z: rnd(-.03, .03) }, l) : null, from = muzzleOf() || [p.ms[0], p.ms[1]];
  if (c) { field.holes = [...(field.holes || []).slice(-60), { key: c.c.key, at: c.at, n: c.n, s: .08, t }]; Snd.play('thud', clamp(.8 - c.t / 30, .2, .6), 1, .05); hurtCover(c.c, 34, t); const s = onMap(q.x + dx / l * c.t, q.y + dy / l * c.t, c.at[1]); if (s) burst([s[0], s[1] - 6], clamp(2 / s[2], .3, 1), { star: 0, puffs: 6, sparks: 2, chips: 4, size: 26, last: .7, color: '#c8b393' }); return; }
  const hit = Math.random() < clamp(.60 - l * .022, .22, .5) * (moved > .5 ? .6 : 1); inbound.push({ t, from, to: hit ? [W / 2 + rnd(-50, 50), H * .92] : [W / 2 + (Math.random() < .5 ? -1 : 1) * W * rnd(.35, .8), H * rnd(.2, 1.1)] }); if (inbound.length > 12) inbound.shift();
  if (!hit) return Snd.play('whizz', .55, rnd(.9, 1.15), .03); my.hp = Math.max(0, my.hp - Math.round(rnd(30, 56))); R.hurt.push({ t, az: Math.atan2(-dx, -dy) }); if (R.hurt.length > 4) R.hurt.shift(); shake = Math.min(16, shake + 6); Snd.play('hurt', .8); buzz([50, 25, 40]); drawLife(my.hp);
  if (!my.hp) { dead = true; my.outs++; my.back = t + 3600; holding = false; healUntil = reloadUntil = 0; setScope(false); $('hud').classList.add('dead'); banner = { t, txt: 'You are out', c: '#ff6a70', long: 1 }; Snd.play('kill', .5, .7); buzz([120, 60, 200]); }
}
function muzzleOf() { // the end of his rifle on the screen
  const m = gear?.muzzle, v = m && eyeView(); if (!m) return null; const q = [m.x, -m.z, m.y - v.eye]; if (!v.A) return null; const p = Sense.proj(q, v.F, v.A); return p && [p[0] + v.cx, p[1] + v.cy];
}
/* One soldier: whoever stays in the crosshair for a moment, or is hit or tapped. Everybody else stays a passer-by. He is let go when nobody has seen him for a while. */
let stare = 0; function oneSoldier(t, dt) {
  if (set.mode !== 'practice' || source !== 'cam' || dead) return; if (only) { if (t - (only.last?.t ?? t) > 14000) { setOnly(null, true); stare = 0; } return; }
  const p = person; if (!p?.self || Math.abs(p.ms[0] - W / 2) > Math.max(40, p.t * 1.1) || Math.abs((p.ms[1] + p.mh[1]) / 2 - H / 2) > p.t * 2 || (p.cov && p.cov.all < .5)) { stare = Math.max(0, stare - dt); return; }
  if ((stare += dt) < .7) return; stare = 0; const z = { look: p.self.look, at: null }; p.self.mem ||= book.find(z, t) || book.add(z, t, newFoe()); p.self.mem.last = { t, v: null, p: track.mid, px: track.px }; setOnly(p.self.mem, true);
}

/* ---------- play ---------- */
function reset(src, secs) {
  source = src; playing = true; book.clear(); only = tap = tapFx = other = note = null; hunt = []; $('free').hidden = true; for (const f of figs) f.foe = null; left = secs; Walls.clear(); gun = 0; ammo = GUNS.map(g => g.mag); kit = Loot.kit(); person = track = null; votes = {}; cropK = 1; lost = seen = 0; every = 80;
  marks = []; shots = []; bits = []; splats = []; holes = []; for (const n of thrown) world?.drop(n); thrown = []; arm = flare = dirt = null; quake = tilt = 0; tone = [1, .86, .88]; guns?.dropNade?.(); Snd.hush(); banner = null; loading = healUntil = 0; steps = []; inbound = []; gather = handy = null; my.hp = HP; my.back = my.outs = 0; enemy.next = enemy.left = enemy.fire = 0; newMap(src); empty = false; slow.n = slow.t = 0; slow.fx = .016;
  holding = false; reloadUntil = nextShot = recoil = recoilX = kick = shake = punch = 0; shotAt = -1e9; setScope(false);
  stats = { shots: 0, hits: 0, heads: 0, kills: 0 }; guns?.light(.6); $('hud').classList.remove('dead'); $('hud').classList.toggle('team', room()); drawNades(); $('radar').hidden = $('map').hidden = true; drawLife(HP);
  $('start').hidden = $('end').hidden = true; $('hud').hidden = false; demo.hidden = src === 'cam'; $('feed').replaceChildren(); drawGuns(); drawBoard();
}
function start(src) { // one phone only
  dead = lobby = false; foes = set.mode === 'color' ? set.foes.map(id => ({ id, name: colorOf(id).name, css: colorOf(id).css, hp: HP })) : [];
  layout(set.mode === 'color' ? set.foes : COLORS.map(c => c.id)); reset(src, MATCH_S); Snd.play('rackFwd', .8); if (src === 'demo') feed('Drag to aim'); else if (set.mode === 'practice') hint('Keep the crosshair on one person: he becomes the soldier', 4200);
}
const line = (el, rows) => el.replaceChildren(...rows.flatMap(([a, b, c]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; if (c) { x.style.color = y.style.color = c; x.style.fontWeight = 800; } return [x, y]; }));
const mine = () => [['Headshots', stats.heads], ['Shots fired', stats.shots], ['Accuracy', (stats.shots ? Math.round(stats.hits / stats.shots * 100) : 0) + '%'], ...(stats.loot ? [['Things found', stats.loot]] : [])];
function stop(title) {
  $('map').hidden = true;   Snd.hush(); arm = null; for (const n of thrown) world?.drop(n); thrown = [];
  playing = holding = false; setScope(false); closeCam(); demo.hidden = false; layout(COLORS.map(c => c.id)); $('hud').hidden = true; $('end').hidden = false; $('endTitle').textContent = title;
  line($('stats'), [['Kills', stats.kills], ...(my.outs ? [['Times out', my.outs]] : []), ...mine()]); $('again').textContent = 'Play again'; $('home').textContent = 'Settings';
}
function finish() { $('map').hidden = true; Snd.hush(); arm = null; noVs(); playing = holding = false; setScope(false); $('hud').hidden = true; $('end').hidden = false; Snd.play('kill', .8); results(); }
function results() { // drawn again if a late report changes the table
  const w = winner(), order = w === 'r' ? ['r', 'b'] : ['b', 'r'];
  $('endTitle').textContent = !w ? 'Draw!' : w === R.team ? 'Your team wins!' : TEAM[w].name + ' team wins';
  line($('stats'), [...order.flatMap(t => [[TEAM[t].name + ' team', `${R.score[t]} kills`, TEAM[t].css], ...R.table.filter(p => p.tm === t).sort((a, b) => b.kills - a.kills || b.dealt - a.dealt).map(p => [p.name + (p.me ? ' (you)' : p.left ? ' (left)' : ''), `${p.kills} kills, ${Math.round(p.dealt)} damage`])]), ...mine()]); $('again').textContent = 'Back to the room'; $('home').textContent = 'Leave room';
}
function drawBoard() {
  if (room()) for (const [id, t] of [['scoreB', 'b'], ['scoreR', 'r']]) { const l = R.table.filter(p => p.tm === t && !p.left); $(id).querySelector('b').textContent = R.score[t]; $(id).setAttribute('aria-label', `${TEAM[t].name} team ${R.score[t]}`); $(id).querySelector('span').replaceChildren(...l.map(p => { const i = document.createElement('i'); i.classList.toggle('off', !p.hp); return i; })); $(id).classList.toggle('us', R.team === t); }
  $('board').replaceChildren(...(room() || set.mode === 'practice' ? [] : foes).map(f => { const d = document.createElement('div'); d.className = 'foe' + (f.hp <= 0 ? ' out' : ''); d.style.setProperty('--c', f.css); d.setAttribute('aria-label', f.name);
    const i = document.createElement('i'), b = document.createElement('b'); b.style.width = Math.max(0, f.hp) / HP * 100 + '%'; i.append(b); d.append(i); return d; }));
}
const rounds = i => ammo[i] + (limited() ? kit.spare[i] : 1e4), limited = () => !flatOnly; // without the 3D world there is nothing to find: then all guns are there and nothing runs out
const noWorld = e => { console.warn('world', e); flatOnly = true; if (playing) { kit.guns = GUNS.map((_, i) => i); drawGuns(); } };
function drawGuns() { // one button: the gun in hand. A tap takes the other one; with more than two guns it opens the rack
  const make = (i, act) => { const b = document.createElement('button'), n = document.createElement('span'); b.setAttribute('aria-label', GUNS[i].name); if (icons[i]) { const m = new Image(); m.src = icons[i]; m.alt = ''; m.draggable = false; b.append(m); } else b.append(GUNS[i].name); if (i !== gun) { n.className = 'n'; n.textContent = limited() ? rounds(i) : ''; b.append(n); } b.classList.toggle('dry', !rounds(i)); b.onclick = act; hap(b); return b; };
  const others = kit.guns.filter(i => i !== gun), rack = document.createElement('div'), b = make(gun, () => { if (others.length < 2) { if (others.length) pick(others[0]); else hint('Find another gun on the map'); } else if (rack.childElementCount) rack.replaceChildren(); else { rack.replaceChildren(...others.map(i => make(i, () => pick(i)))); clearTimeout(rackOff); rackOff = setTimeout(() => rack.replaceChildren(), 4000); } }); b.id = 'gunBtn'; rack.id = 'rack'; $('guns').replaceChildren(rack, b);
  $('nades').style.bottom = ''; $('bag').hidden = !kit.level; $('bag').querySelector('b').textContent = kit.level; $('bag').setAttribute('aria-label', 'Bag level ' + kit.level); drawAmmo();
}
let rackOff = 0;
function drawAmmo() {
  const a = $('ammo'), q = kit.spare[gun], m = document.createElement('small'); a.textContent = reloadUntil && !GUNS[gun].pellets ? '\u00b7\u00b7\u00b7' : ammo[gun]; if (limited()) { m.textContent = '/ ' + q; a.append(m); } a.classList.toggle('low', !reloadUntil && ammo[gun] <= GUNS[gun].mag * .2);
}
function feed(t) { const d = document.createElement('div'); d.textContent = t; $('feed').append(d); while ($('feed').children.length > 4) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 3200); }
function setScope(v) { scoped = v && !healUntil; zoomTo = scoped ? GUNS[gun].zoom : 1; $('scope').setAttribute('aria-pressed', v); if (source === 'demo') person = null; }
function pick(i) { if (!playing || dead || i === gun || !kit.guns.includes(i)) return; gun = i; reloadUntil = healUntil = 0; shotAt = -1e9; empty = !ammo[i]; nextShot = performance.now() + 320; setScope(false); Snd.play('dry', .8); Snd.play('rackFwd', .45, 1.15, .16); drawGuns(); if (empty) reload(); }
function reload() {
  const g = GUNS[gun]; if (!playing || dead || reloadUntil || healUntil || ammo[gun] === g.mag) return; const have = limited() ? kit.spare[gun] : g.mag; if (!have) return dryGun();
  const t = performance.now(), wait = g.big ? 260 : 120, start = Math.max(t, shotAt + wait); empty = !ammo[gun]; loading = Math.min(g.mag - ammo[gun], have); reloadP = -1; steps = g.pellets ? shellsIn(loading, empty) : RELOAD[gun]; reloadUntil = start + (g.pellets ? g.reload * loading / .84 : g.reload); if (scoped) setScope(false); drawAmmo();
}
const fill = n => { n = Math.min(n, GUNS[gun].mag - ammo[gun]); if (limited()) { n = Math.min(n, kit.spare[gun]); kit.spare[gun] -= n; } ammo[gun] += n; drawAmmo(); };
function dryGun() { // nothing left for this gun: say so once and take one that still shoots
  if (rounds(gun)) return; const t = performance.now(); if (!note || t > note.end) hint('Out of ammo! Find some on the map', 1800); const o = [...kit.guns].reverse().find(i => rounds(i)); if (o != null) { const g = gun; setTimeout(() => { if (gun === g && !rounds(g)) pick(o); }, 450); }
}
const needS = t => room() && t < R.free;
function shoot(t) {
  const g = GUNS[gun]; if (!playing || dead || gather || t < nextShot || needS(t)) return; if (healUntil) healUntil = 0;
  if (reloadUntil) { if (g.pellets && ammo[gun]) { reloadUntil = 0; drawAmmo(); nextShot = t + 200; } return; } // the shotgun may fire with what is in it
  if (!ammo[gun]) { if (!holding || !g.auto || t - nextShot > 260) { Snd.play('dry'); nextShot = t + 260; } rounds(gun) ? reload() : dryGun(); return; }
  nextShot = t + g.gap; shotAt = t; cycleP = 0; ammo[gun]--; stats.shots++; flash = 1; kick = Math.min(1.5, kick + (g.auto ? .5 : 1));
  shake = Math.min(20, shake + g.shake); punch = Math.min(.07, punch + g.punch); guns?.shot(gun);
  Snd.play('shot' + gun, g.vol); if (!g.big) Snd.play('shell', .13, 1, rnd(.32, .45)); buzz(g.hum); drawAmmo();
  const p = person, n = g.pellets || 1, wide = n > 1 ? g.cone * lensPx() : g.spread * (scoped ? .15 : 1), hidden = scoped && g.glass, hits = [];
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = (n > 1 ? Math.sqrt(Math.random()) : Math.random()) * wide, at = [W / 2 + recoilX + Math.cos(a) * sp, H / 2 - recoil + Math.sin(a) * sp]; let part = onBody(at, p), wall = !part && !!hitPart(at, p); const c = coverAt(at, part || wall ? p.d - .12 : 40); if (c) part = null, wall = false; hits.push({ at, part, wall, c }); }
  shots.push({ t, gun, from: hidden ? [W / 2 + 26, H * .5 + Math.min(W, H) * .42] : [...(guns?.muzzle() || [W * .6, H * .8])], aim: hits[0].at, hits, p, done: false });
  recoil = Math.min(110, recoil + g.kick * (scoped ? .7 : 1)); recoilX += rnd(-.5, .5) * g.kick * .6;
  if (!ammo[gun]) rounds(gun) ? reload() : setTimeout(dryGun, 250);
}
/* Whose health is it? In a room and by colour the players are known. In practice a person has health, paint and a frame only from the
   first hit or tap on; everybody else stays untouched. After a tap (only) nobody but that person can be hit. */
const newFoe = () => ({ id: '*', name: 'Soldier', css: '#fff6ee', hp: HP }), hint = (t, ms = 1700) => note = { t, end: performance.now() + ms };
const foeOf = p => !p ? null : room() ? foes.find(o => o.id === p.who) : set.mode === 'color' ? foes.find(o => o.id === p.color) : p.fig ? p.fig.foe : p.self?.mem;
function meet(p, t) { // practice: the first hit on this person
  if (only) return foeOf(p) === only ? only : null; if (p.fig) return p.fig.foe ||= newFoe();
  const e = p.self.mem ||= book.find({ look: p.self.look, at: null }, t) || book.add({ look: p.self.look, at: null }, t, newFoe()); if (set.mode === 'practice' && track) { e.last = { t, v: null, p: track.mid, px: track.px }; setOnly(e, true); } return e; // from now on he is the one
}
function setOnly(e, quiet) { only = e; hunt = []; $('free').hidden = !e; if (quiet && !e) return; hint(e ? 'Soldier found' : 'Soldier released'); Snd.play('rackFwd', .5, 1.3); buzz(e ? [20, 30, 40] : 20); }
function choose(self, z, now) { // a tap on a body: this one and nobody else. Another tap on him lets him go
  self.mem ||= book.add(z, now, newFoe()); if (tapFx) Object.assign(tapFx, { ok: true, end: now + 380 }); tap = null; setOnly(only === self.mem ? null : self.mem);
}
function missTap() { if (++tap.n > 3) { if (tapFx) Object.assign(tapFx, { ok: false, end: performance.now() + 380 }); tap = null; hint('Nobody seen there'); } }
function pointAt(x, y) { // practice: a tap on the picture
  if (!playing || dead) return; const t = performance.now(); if (tapLoot(x, y, t) || set.mode !== 'practice') return; tapFx = { x, y, t, ok: null, end: t + 1500 };
  if (source === 'demo') { const l = bodies.filter(([p]) => p.fig && (hitPart([x, y], p) || Math.hypot(x - p.ms[0], y - p.ms[1]) < p.t)).sort((a, b) => a[1] - b[1])[0]; tapFx.ok = !!l; tapFx.end = t + 380; if (l) { const f = l[0].fig; f.foe ||= newFoe(); setOnly(only === f.foe ? null : f.foe); } return; }
  const Q = camScale(), p = [(x - W / 2) / Q, (y - H / 2) / Q], A = axesAt(); tap = { p, at: p, n: 0, v: A && Sense.ray(p[0], p[1], focal * Math.max(cam.videoWidth, cam.videoHeight), A) };
}
const paintCss = () => (room() ? TEAM[R.team] : colorOf(set.mine)).css;
function land(s, t) { // the bullet arrives, or all the pellets of a shotgun together
  const { p } = s, g = GUNS[s.gun], gone = p && !p.fig && !track, body = gone ? [] : s.hits.filter(h => h.part), big = !!g.big && !g.pellets, ink = paintCss(); let n = 0; // gone: he is hidden behind a real wall by now
  for (const h of s.hits) { if (h.c) { if (n++ < 5) dent(h, g, t); hurtCover(h.c.c, g.dmg, t); } else if ((!h.part || gone) && n++ < 3) miss(h.at, big, h.wall || !!h.part); }
  if (!body.length) {
    const at = s.aim, q = only && other && t - other.t < 1000 && onScreen(other.at, other.F, other.A); if (q && Math.hypot(q[0] - at[0], q[1] - at[1]) < other.px * camScale() * 1.3 && !marks.some(m => m.miss && t - m.t < 600)) marks.push({ at, t, txt: 'Not the target', miss: 1 }); return;
  }
  const at = [0, 1].map(i => body.reduce((a, h) => a + h.at[i], 0) / body.length), part = body.length === 1 ? body[0].part : body.filter(h => h.part === 'head').length > body.length / 2 ? 'head' : 'body', sum = body.reduce((a, h) => a + PART[h.part].x, 0) * (g.pellets ? clamp(1.25 - (p.d || p.fig?.d * 5 || 5) / 26, .3, 1) : 1);
  let f = foeOf(p), why = '';
  if (room()) { why = !p.who ? 'Not recognised' : !f ? 'Not in this round' : f.tm === R.team ? 'Your own team!' : f.hp <= 0 ? f.name + ' is out' : ''; }
  else if (set.mode === 'color') { why = !p.color ? 'Color not clear' : !f ? colorOf(p.color).name + ' is not playing' : f.hp <= 0 ? f.name + ' is out' : ''; }
  else if (!(f = meet(p, t))) why = 'Not the target';
  if (why) { burst(at, .8, { star: 60, puffs: 4, sparks: 8, chips: 0, color: '#cfc4c0' }); if (!marks.some(m => m.miss && t - m.t < 600)) marks.push({ at, t, txt: why, miss: 1 }); return; }
  if (f.hp <= 0) return;
  const d = Math.round(g.dmg * sum), size = clamp(p.t / 95, .45, scoped ? 1.3 : 1.7) * (big ? 1.35 : 1);
  stats.hits++; if (part === 'head') stats.heads++;
  burst(at, size, { star: big ? 170 : 105, puffs: big ? 14 : 7, sparks: big ? 26 : 13, chips: big ? 20 : 9, size: 36, last: big ? 1 : .7, color: ink });
  const m = splat(p, at, part, ink, big); m.f = f; const list = p.fig ? p.fig.splats : splats; list.push(m); if (list.length > 14) list.shift();
  Snd.play(part === 'head' ? 'head' : 'hit', .9); buzz(30); harm(f, d, { part, gun: s.gun, fig: p.fig, at, t, size });
}
function harm(f, d, { part, gun: by, fig, at, t, size }) { // take d off f, tell the room, and see whether f is out
  const head = part === 'head', ink = paintCss(); f.hp -= d; f.hitT = t;
  if (room()) { R.k[f.id] = (R.k[f.id] || 0) + d; if (f.hp <= 0) R.f[f.id] = 1; R.h.push([++R.n, f.id, d, ['body', 'head', 'limb'].indexOf(part), by, f.hp <= 0 ? 1 : 0]); R.h = R.h.slice(-5); Net.set({ k: { ...R.k }, f: { ...R.f }, h: R.h }); }
  marks.push({ at, t, txt: String(d), head });
  if (f.hp <= 0) {
    stats.kills++; Snd.play('kill', .7, 1, .08); buzz([60, 40, 110]); feed(`${f.name} out${head ? ', headshot' : by === 9 ? ', grenade' : ''}`); banner = { t, txt: head ? 'Headshot!' : f.id === '*' ? 'Soldier out!' : f.name + ' out!', c: f.css };
    if (by !== 9) burst(at, size * 1.35, { star: 210, puffs: 11, sparks: 22, chips: 24, size: 42, last: 1, pv: 260, color: ink });
    if (fig) fig.fall = t;
    if (f.id === '*') setTimeout(() => { // practice: he is back after a moment, and nobody else has inherited anything
      f.hp = HP; splats = splats.filter(q => q.f !== f); if (fig) { fig.fall = 0; fig.splats = []; fig.foe = null; fig.out = performance.now() + 900; if (only === f) setOnly(null); } else if (only !== f) { book.drop(f); if (track?.self.mem === f) track.self.mem = null; } drawBoard(); }, 1500);
    else if (!room() && foes.every(o => o.hp <= 0)) { const m2 = foes; setTimeout(() => playing && foes === m2 && stop('You win'), 1400); }
  }
  drawBoard();
}

/* ---------- grenade and smoke: one of each per match ---------- */
/* A thrown thing lies at a bearing and a distance from this phone. az: room direction if sh, else this phone's own sensor angle.
   Without a sensor it stays where it was on the screen; in the drawn range it has a place in that scene.
   The thrower's phone works out who was hit, just as with bullets. Smoke hides whoever is behind it, on every phone. */
const ownAz = n => n.az == null ? null : n.sh ? (o => o == null ? null : Fuse.wrap(n.az - o))(brain.shared(0, R.frame).az) : n.az;
const fogK = (n, t) => clamp((t - n.bang) / 900, 0, 1) * clamp((n.bang + FOG_MS - t) / 2500, 0, 1), fogR = (n, t) => { const s = (t - n.bang) / 1000; return s < .2 || s > FOG_MS / 1000 - 2.4 ? 0 : FOG_R * (1 - Math.exp(-1.5 * s)); }, foggy = t => thrown.filter(n => n.type === 's' && fogR(n, t) > 0); // fogR: how far the smoke has spread
function fogged(az, d) { // is the line from me to a person at bearing az, d metres away, blocked by smoke?
  const t = performance.now(); return az != null && foggy(t).some(n => { const a = ownAz(n); return a != null && seg(Fuse.spot(a, n.d), [0, 0], Fuse.spot(az, d)) < fogR(n, t) * .85; });
}
function fogOn(p, t) { // smoke without a known place: straight ahead where it was thrown, or around the player who threw it
  return foggy(t).some(n => { if (n.demo || ownAz(n) != null) return false; if (n.own) { const s = where(n); return s && p.d > n.d - 2 && Math.hypot(p.ms[0] - s.x, p.ms[1] - s.y) < fogR(n, t) * s.m; } if (p.who !== n.who) return false; const A = axesAt(); if (A && track?.v) { n.az = Sense.az(track.v[5].map((e, i) => e + track.v[6][i])); n.d = track.d; n.sh = false; } else n.seen = { x: p.mh[0], y: p.mh[1] + p.t * 1.6, m: p.t * 2, t }; return true; });
}
const fogFig = (x, d, t) => source === 'demo' && foggy(t).some(n => d > n.d - .25 && Math.abs(x - n.x) < fogR(n, t) * .85 * where(n).m / zoom);
function where(n) { // the spot on the ground, on the screen now; m = px per metre there
  if (n.demo) { const z = zoom * (1 + punch), u = clamp(H / 640, .8, 1.5) * z; return { x: W / 2 + (n.x + panX) * z + sx, y: H / 2 + (panY - 40) * z + sy + 124 / n.d * u, m: 108 / n.d * u }; }
  const F = lens(), a = ownAz(n); if (a != null) { const A = axesAt(), e = -Math.atan(lean.h / n.d), r = A && Sense.proj([Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)], F, A); return r ? { x: r[0] + W / 2, y: r[1] + H / 2, m: F / n.d } : null; }
  if (n.own) return { x: W / 2, y: H / 2 + F / n.d * .9, m: F / n.d }; return n.seen && performance.now() - n.seen.t < 900 ? n.seen : null;
}
const POUCH = { g: 'frag', s: 'smoke' }; function drawNades() { for (const id of ['frag', 'smoke', 'wall', 'med']) { const b = $(id), n = kit[id]; b.disabled = b.hidden = !n; let c = b.querySelector('.n'); if (!c) { c = document.createElement('span'); c.className = 'n'; b.append(c); } c.textContent = n; c.hidden = n < 2; } drawLife(room() ? R.hp : my.hp); }
function toss(type) { // pull the pin; the arm swings and lets go a moment later
  const t = performance.now(); if (!playing || dead || arm || gather || !kit[POUCH[type]] || needS(t)) return; kit[POUCH[type]]--; drawNades(); holding = false; if (scoped) setScope(false); reloadUntil = healUntil = 0; drawAmmo();
  if (source === 'cam') lookWalls(t, true); arm = { type, t }; nextShot = Math.max(nextShot, t + 960); guns?.throwNade(type, t); Snd.play('pin', .9, 1, .17); Snd.play('throw', .8, 1, .36); buzz([0, 190, 22, 200, 35]);
}
function launch(type, t) {
  const p = person && t - person.at < 900 && Math.abs(person.ms[0] - W / 2) < Math.max(70, person.t * 1.6) ? person : null, n = { type, t, bang: t + FUSE[type], own: true, who: Net.me, from: [W * .55, H * .62], az: null, sh: false, rot: rnd(0, 6), hit: 0 };
  if (source === 'demo') Object.assign(n, { demo: true, x: -panX, d: p?.fig?.d || 1.3 });
  else { // as far as the player in the crosshair, else where the phone points at the ground, else 9 m
    const A = Sense.axes(t), e = A ? Sense.el(A.f) : 0, raw = Sense.heading(t) ?? (A ? Sense.az(A.f[2] < 0 ? A.u : A.u.map(v => -v)) : null), s = room() ? brain.shared(raw, R.frame).az : null;
    n.d = clamp(p ? p.d : e < -.12 ? lean.h / Math.tan(-e) : 9, 2, 20); n.az = s ?? raw; n.sh = s != null;
    const wall = raw == null ? Infinity : Math.max(Walls.ahead(raw), p ? p.d + .5 : 0); if (wall < 8 && wall < n.d + .35) { n.wall = wall; n.d = clamp(wall - .7 - rnd(0, .4), .7, 20); } // it bounces off the wall and comes to rest in front of it
    if (raw != null && field && gear?.ready) { const a = raw + turnOf(), c = Loot.block(field.cover, { x: lean.x, y: lean.y, h: .7 }, { x: Math.sin(a), y: Math.cos(a), z: 0 }, n.d + .3); if (c && c.t > .9) { n.wall = c.t; n.d = Math.max(.7, c.t - .6); } } // cover stops it as well
    if (room()) { R.g.push([Date.now(), type === 's' ? 1 : 0, s == null ? null : Math.round(s * 1000), Math.round(n.d * 100), Math.round(t)]); R.g = R.g.slice(-2); Net.set({ g: R.g }); }
    if (raw != null) pin(n, raw);
  }
  if (world?.ready) n.start = world.at(eyeView(), W * .55, H * .58, .55); thrown.push(n); if (!ammo[gun]) setTimeout(() => playing && !ammo[gun] && reload(), 480);
}
/* The walls around: measured when something is thrown, and again now and then while it flies, burns or smokes; alone, when things of the map
   come into view for the first time (sortPlaces); and while he walks, because walk.js wants to know roughly how far away everything is. */
function lookWalls(t, now) {
  if (!Walls.ready || Walls.busy || source !== 'cam' || !Sense.on) return; const slow = every > 200 ? 2 : 1, age = t - Walls.last;
  if (!now && !(thrown.length && age >= (thrown.some(n => t < n.bang + (n.type === 's' ? FOG_MS : 4500)) ? 650 : 2600) * slow) && !(age > 700 * slow && unsorted(t)) && !(age > 3200 * slow && t < tight && sorted()) && !(age > (Way.info.known < 20 && Way.info.by !== 'ground' && Way.speed > .2 ? 2500 : 9000) * slow)) return;
  const A = axesAt(), me = { x: lean.x, y: lean.y }, w0 = performance.now(); setTimeout(() => Speed.add('wallsync', performance.now() - w0), 0);
  Walls.look(cam, focal * Math.max(cam.videoWidth, cam.videoHeight), A, Way.at(picTime()), stampOf(t)).then(async m => { Speed.add('walls', performance.now() - w0); await Way.hint(m);
    if (person && track?.v) Walls.beyond(Sense.az(track.v[5].map((e, i) => e + track.v[6][i])), track.d + .4); for (const n of thrown) if (n.own) Walls.beyond(ownAz(n), n.d + .5); // what I see, and what I threw where I was looking, is not behind a wall
    for (const n of thrown) if (!n.own) { const a = ownAz(n); n.shut = a != null && Walls.ahead(a, .05) < n.d * .85 - 1; } if (playing) sortPlaces(A, me, performance.now()); }); // shut: a wall stands between it and me
}
function eyeView() { // the camera of the 3D world: the same picture as the video or the drawn range
  if (source === 'demo') { const z = zoom * (1 + punch), u = clamp(H / 640, .8, 1.5) * z; return { W, H, F: 543 * u, cx: W / 2 + panX * z + sx, cy: H / 2 + (panY - 40) * z + sy, eye: 1.142, A: null }; }
  return { W, H, F: Math.max(1, lens() * (1 + punch)), cx: W / 2 + sx, cy: H / 2 + sy, eye: lean.h, A: axesAt() };
}
function put3(n) { // place on the ground in metres for the 3D world
  if (!window.THREE) return; const P = n.pos ||= new THREE.Vector3(); if (n.demo) { const k = 5 * n.d; return P.set(n.x * k / (543 * clamp(H / 640, .8, 1.5)), 0, -k); }
  const a = ownAz(n); if (a != null) P.set(Math.sin(a) * n.d, 0, -Math.cos(a) * n.d); else if (n.own && !Sense.on) P.set(0, 0, -n.d); else { n.pos = null; return; }
  if (!n.start) { const o = n.origin, b = o && o.az; n.start = o ? new THREE.Vector3(Math.sin(b) * o.d, 1.45, -Math.cos(b) * o.d) : new THREE.Vector3(P.x * 1.5, 1.8, P.z * 1.5 - 1); }
}
function pin(n, raw) { const a = raw + turnOf(); n.az = raw; n.sh = false; n.at = [lean.x + Math.sin(a) * n.d, lean.y + Math.cos(a) * n.d]; } // it lies on the map and stays there while I walk
function pinned() { for (const n of thrown) if (n.at) { const x = n.at[0] - lean.x, y = n.at[1] - lean.y; n.az = Fuse.wrap(Math.atan2(x, y) - turnOf()); n.d = Math.max(.3, Math.hypot(x, y)); } }
const mapAz = n => n.az == null ? null : n.sh ? n.az : Fuse.wrap(n.az + turnOf());
function incoming(p, q, now) { // somebody else threw one: where is it, seen from here?
  const y = p.see.find(z => z.id === Net.me && z.az != null), at = R.pos.get(p.id) || (p.x != null && Sense.synced && p.sync ? { x: p.x - lean.x, y: p.y - lean.y } : null) || (y && (v => ({ x: v[0], y: v[1] }))(Fuse.spot(y.az + Math.PI, y.d))), t = now - q.age, n = { type: q.type, t, bang: t + FUSE[q.type], own: false, who: p.id, az: null, sh: false, d: 8, rot: q.key % 628 / 100, hit: 0 };
  if (at && q.az != null && brain.shared(0, R.frame).az != null) { const [x, z] = Fuse.spot(q.az, q.d); n.az = Math.atan2(at.x + x, at.y + z); n.d = Math.max(.6, Math.hypot(at.x + x, at.y + z)); n.sh = true; n.origin = { az: Fuse.wrap(Math.atan2(at.x, at.y) - turnOf()), d: Math.hypot(at.x, at.y) }; pin(n, ownAz(n)); }
  thrown.push(n); feed(`${p.name}: ${q.type === 's' ? 'smoke' : 'grenade'}!`);
  if (q.type === 'g' && p.tm !== R.team && !dead && (n.az == null || n.d < 7)) { banner = { t: now, txt: 'Grenade! Run!', c: '#ffb347' }; for (const s of [0, .22, .44]) Snd.play('beep', .7, 1.3, s); buzz([40, 60, 40]); }
}
/* A wall stops the blast. No phone knows the walls, but the camera shows whom they hide: the grenade lies where the thrower was looking,
   so it only harms players the thrower can see, or could see until he turned away. Whoever got behind something before the bang is safe. */
function exposed(id, t) {
  if (person?.who === id) return true; const o = brain.mine.get(id); if (!o || t - o.t > 2600) return false; if (t - o.t < 350) return true;
  const me = brain.shared(Sense.heading(), R.frame).az; if (me == null || o.az == null) return t - o.t < 700; return Math.abs(Fuse.wrap(o.az - me)) > Math.atan(W / 2 / lens()) * .92; // his place is in my picture, but he is not: he took cover
}
const blast = m => m > 5.5 ? 0 : Math.round(clamp(120 * (1 - (m - 1) / 4.5), 0, 110)); // damage at m metres: the full 110 up to 1.4 m, nothing beyond 5.5 m
const breakLook = n => { if (set.mode === 'practice' && n.d < 4.5 && !dead && source === 'cam') { my.hp = Math.max(1, my.hp - Math.round(420 * (1 - n.d / 5))); drawLife(my.hp); R.hurt.push({ t: performance.now(), az: mapAz(n) }); } }; // a barrel next to me hurts
function bang(n, t) {
  const s = where(n), m = n.demo ? n.d * 5 : n.az == null && !n.own ? 8 : n.d, late = m / 343; // sound needs time to arrive
  const dull = n.shut ? .45 : 1; if (n.type === 's') { Snd.play('gas', clamp(1.15 - m / 16, .18, 1) * dull, 1, late); return; } // behind a wall it is only heard, and less loud
  const k = clamp(1.25 - m / 15, .12, 1.1) * dull, w = clamp(1.3 - m / 15, .2, 1); Snd.play('boom', w * dull, 1, late); Snd.play('boomfar', .35 + .6 * (1 - w), 1, late); if (m < 7 && !n.shut) Snd.daze(1 - m / 7);
  quake = Math.max(quake, k); punch = Math.min(.09, punch + .06 * k); buzz(m < 6 ? [280, 30, 200, 40, 130, 50, 90, 60, 60, 70, 40] : m < 12 ? [190, 40, 110, 50, 60] : [90, 40, 40]); if (!n.shut) flare = { t, k: clamp(1.2 - m / 12, .1, 1), at: s ? [s.x, s.y - s.m * .6] : null }; if (m < 7.5 && !n.shut) dirt = { t, k: 1 - m / 7.5, seed: Math.random() * 99 };
  if (s && guns) { const F = lensPx(); guns.boom(k, [(s.x - W / 2) / F, -(s.y - H / 2) / F, -1]); }
  if (s && !world?.ready) { const k = clamp(s.m * 2.4 / 100, .5, 3.2), at = [s.x, s.y - s.m * .5]; burst(at, k, { star: 260, puffs: 16, sparks: 34, chips: 26, size: 52, last: 1.5, pv: 260, color: '#5d4f4c', chip: '#3a2d2c' }); burst(at, k * .7, { star: 150, puffs: 10, sparks: 0, chips: 0, size: 44, last: .5, pv: 200, color: '#ff9a3c' }); }
  if (n.barrel) breakLook(n); if (!n.own) return; const got = [], p = person, inSight = () => s && p ? Math.hypot((p.mh[0] - s.x) / s.m, n.d - p.d) : 99;
  if (n.demo) { const l = figs.filter(f => f.live && !f.fall && f.out < t).map(f => ({ fig: f, m: Math.hypot((f.x + f.mv - n.x) * zoom / s.m, (f.d - n.d) * 3) })).sort((a, b) => a.m - b.m); for (const q of l) got.push({ ...q, f: set.mode === 'color' ? foes.find(o => o.id === q.fig.c.id) : blast(q.m) < 5 ? null : meet({ fig: q.fig }, t) }); }
  else if (room()) { const c = n.az != null && Fuse.spot(mapAz(n), n.d); for (const f of foes) { if (f.tm === R.team || !exposed(f.id, t)) continue; const q = R.pos.get(f.id); got.push({ f, m: Math.min(c && q && q.s < 3 ? Math.hypot(q.x - c[0], q.y - c[1]) : 99, p?.who === f.id ? inSight() : 99) }); } }
  else if (p && blast(inSight()) >= 5) got.push({ f: set.mode === 'color' ? foes.find(o => o.id === p.color) : meet(p, t), m: inSight() });
  if (n.at) { const [x, y] = n.at; shockCover(x, y, t); }
  let any = false; for (const q of got) { const d = blast(q.m); if (!q.f || q.f.hp <= 0 || d < 5) continue; any = true; const seenNow = p && (q.fig ? p.fig === q.fig : !room() || p.who === q.f.id); harm(q.f, d, { part: 'body', gun: 9, fig: q.fig, at: seenNow ? [...p.ms] : s ? [s.x + rnd(-40, 40), s.y - s.m] : [W / 2, H * .4], t, size: 1 }); }
  if (!any && !n.barrel) feed('Grenade hit nobody');
}
const mist = () => sprites.mist ||= (() => { const k = document.createElement('canvas'); k.width = k.height = 192; const g = k.getContext('2d'); for (let i = 0; i < 70; i++) { const a = rnd(0, 6.3), d = Math.sqrt(Math.random()) * 58, r = rnd(16, 38), x = 96 + Math.cos(a) * d, y = 96 + Math.sin(a) * d, v = Math.round(rnd(188, 236)), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v},${v - 3},${v},.42)`); q.addColorStop(1, `rgba(${v},${v - 3},${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } return k; })();
function drawThrown(t) {
  const deep = world?.ready; for (const n of thrown) {
    if (!n.done && t >= n.bang) { n.done = true; if (t - n.bang < 1500) bang(n, t); else if (n.type === 's') Snd.play('gas', .3); }
    if (deep) { put3(n); if (n.pos && n.start && t < n.bang + 200) { const o = world.flight(n, (t - n.t) / 1000, probe), v = clamp(1.1 - n.pos.length() / 16, .12, 1); while (n.hit < Math.min(3, o.hit)) Snd.play('hit' + n.hit, v * [.9, .55, .3][n.hit++]); } continue; }
    const s = where(n), fog = n.type === 's'; if (t < n.bang) { if (!s) continue; const q = clamp((t - n.t) / 1000, 0, 1), from = n.own ? n.from : [s.x, s.y - s.m * 3], x = from[0] + (s.x - from[0]) * q, y = from[1] + (s.y - from[1]) * q - Math.sin(q * Math.PI) * H * (n.own ? .16 : .05), r = Math.max(5, s.m * .1) + (n.own ? 20 * (1 - q) ** 2 : 0); mx.fillStyle = fog ? '#aab3bd' : '#56663a'; mx.beginPath(); mx.ellipse(x, y, r * .75, r, n.rot + q * 9, 0, 7); mx.fill(); continue; }
    if (!fog || t > n.bang + FOG_MS) continue; const k = fogK(n, t), e = 1 - (1 - clamp((t - n.bang) / 1600, 0, 1)) ** 2;
    if (!n.demo && ownAz(n) != null && n.d < FOG_R) { mx.globalAlpha = k * .93; mx.fillStyle = '#cfcacf'; mx.fillRect(0, 0, W, H); } // standing in it
    if (!s) continue; const R0 = FOG_R * s.m * e, cy = s.y - 1.15 * s.m; if (s.x + R0 * 1.8 < 0 || s.x - R0 * 1.8 > W) continue;
    const im = mist(); for (let i = 0; i < 15; i++) { const a = i * 2.4 + n.rot, d = Math.sqrt(i / 15) * R0 * .72, w = still ? 0 : Math.sin(t / 1700 + i * 1.9) * R0 * .07, r = R0 * (.72 + (i * 7 % 5) * .07); mx.globalAlpha = k * .95; mx.save(); mx.translate(s.x + Math.cos(a) * d + w, cy + Math.sin(a) * d * .72); mx.rotate(a); mx.drawImage(im, -r, -r, r * 2, r * 2); mx.restore(); }
    mx.globalAlpha = 1;
  }
  mx.globalAlpha = 1; thrown = thrown.filter(n => { const live = t < n.bang + (n.type === 's' ? FOG_MS : 22000); if (!live) world?.drop(n); return live; });
}
const probe = { p: { set() {} }, hit: 0 }; let sheetOf = null; const sheetNow = () => sheetOf?.t === Walls.map.t && sheetOf.k === Walls.map.k ? sheetOf : sheetOf = Walls.sheet(), sheetHere = () => { const s = sheetNow(), p = Walls.map.p, q = Way.at(picTime()); s.at = [p[0] - q[0], q[1] - p[1]]; return s; }; // it stays where it was measured while I walk on
function manNow(t) { // the person in view: a soldier, or only somebody who covers what is behind him
  const p = person, o = track; if (!p || p.fig || !o || !gear?.man) return null; const f = foeOf(p), pal = room() ? mate(p.who) : null, on = f ? f.hp > 0 && (set.mode !== 'practice' || f === only) : !!pal;
  return { p, v: eyeView(), soldier: on, see: o.see && { a: o.see.a, F: o.F, x: o.crop.x + (o.slip?.[0] || 0), y: o.crop.y + (o.slip?.[1] || 0), s: o.crop.s, A: o.A }, id: o.self, at: o.at, team: room() && p.who ? TEAM[teamOf(p.who)]?.css : null, fire: t - enemy.fire < 62 && f === only ? 1 : 0, hit: f?.hitT ? .5 * Math.exp((f.hitT - t) / 90) : 0 };
}
const plain = p => !(gear?.man && !p.fig && source === 'cam' && gear.ready > 1); // no uniform to see: then a frame marks him
function drawWorld(t) {
  if (!world) return; const v = eyeView(); let some = false; world.look(v); if (gear?.ready) { if (playing && field) some = gear.show({ x: lean.x, y: lean.y, turn: turnOf(), items: limited() ? field.items.filter(q => !q.wait) : [], cover: field.cover.filter(c => !c.wait && !c.fold), holes: field.holes || [], man: manNow(t), hand: gather }, t, v.F); else gear.clear(); }
  const n = viewing() ? worldNow(t) : null; world.draw(n ? n.list : [], t, v, { ...n, amb: tone, gear: some, walls: n?.walls || null });
}
function worldNow(t) { // what the 3D world has to draw in this frame
  if (!thrown.length) return null; const near = Math.min(...thrown.filter(n => n.pos && t > n.bang && (n.type === 's' || t < n.bang + 3000)).map(n => n.demo ? n.d * 5 : n.d)), mask = [];
  for (const [p, d] of source === 'demo' ? bodies : person?.d ? [[person, person.d]] : []) if (d < near - .7) { mask.push([p.head, p.head, p.hr * 1.1], [p.ms, p.mh, p.br], ...p.caps.map(c => [c[0], c[1], c[2]])); }
  return { list: thrown, view: eyeView(), amb: tone, mask, walls: source === 'cam' && Walls.map && t - Walls.map.t < 6000 ? sheetHere() : null };
}
function miss(at, big, wall) {
  const k = big ? 1.5 : 1;
  if (source === 'cam' && wall) { // the bullet stops in what hides the person: dust, and a hole that stays on the wall
    burst(at, .85 * k, { star: 60, puffs: 12, sparks: 18, chips: 14, size: 30, last: 1.1, color: '#cfc6bb', chip: '#8d857c' }); Snd.play('hit0', .5, 1.5); const Q = camScale(), A = axesAt(), F = focal * Math.max(cam.videoWidth, cam.videoHeight);
    if (A) holes.push({ v: Sense.ray((at[0] - W / 2) / Q, (at[1] - H / 2) / Q, F, A), r: .034 * k / Math.max(1.5, (person?.d || track?.d || 6) * .8), a: rnd(0, 6), t: performance.now() }); if (holes.length > 40) holes.shift(); return;
  }
  if (source === 'cam') { burst(at, .75 * k, { star: 70, puffs: 7, sparks: 14, chips: 5, size: 30, color: '#d8d0c8', chip: '#8d857c' }); return; }
  const z = zoom * (1 + punch), hz = H / 2 + (panY - 40) * z, o = props.find(q => at[0] > q[0] && at[0] < q[0] + q[2] && at[1] > q[1] && at[1] < q[1] + q[3]), p = o ? .75 : 1;
  if (!o && at[1] < hz) return; // into the sky
  holes.push({ x: (at[0] - W / 2) / z - panX * p, y: (at[1] - H / 2) / z - panY, p, g: !o, r: (o ? 2.6 : 3.4) * k, c: o ? 'rgba(255,214,190,.35)' : 'rgba(30,12,34,.4)', t: performance.now() }); if (holes.length > 40) holes.shift();
  burst(at, .7 * k, { star: 60, puffs: 9, sparks: o ? 14 : 5, chips: o ? 12 : 9, size: 30, color: o ? '#c79a86' : '#a5708a', chip: o ? o[4] : '#7d4a63' });
}

/* ---------- overlay under the gun: paint, target frame, bullets, powder ---------- */
/* Paint stays on the visible body: where a wall hides him, the paint is hidden too. */
function paintBody(p, list, t) {
  const o = track; if (!o?.see) return paint(mx, p, list, t); const n = 68, half = p.t * 2.6, x0 = (p.ms[0] + p.mh[0]) / 2, y0 = (p.ms[1] + p.mh[1]) / 2, k = 256 / half, P = [[0, 0], [1, 0], [0, 1]].map(q => toScreen(...q)); if (P.some(q => !q)) return;
  const c = sprites.ink ||= Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d'); o.stencil ||= (() => { const e = document.createElement('canvas'); e.width = e.height = n; const h = e.getContext('2d'), d = h.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d.data[(j * n + i) * 4 + 3] = 255 * clamp((o.see.at((i + .5) / n, (j + .5) / n) - .42) / .2, 0, 1); h.putImageData(d, 0, 0); return e; })();
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 512); g.setTransform(k, 0, 0, k, 256 - x0 * k, 256 - y0 * k); paint(g, p, list, t);
  g.globalCompositeOperation = 'destination-in'; g.transform((P[1][0] - P[0][0]) / n, (P[1][1] - P[0][1]) / n, (P[2][0] - P[0][0]) / n, (P[2][1] - P[0][1]) / n, P[0][0], P[0][1]); g.drawImage(o.stencil, 0, 0); g.globalCompositeOperation = 'source-over'; mx.drawImage(c, x0 - half, y0 - half, half * 2, half * 2);
}
function drawHoles(t) { // bullet holes in walls keep their direction while the phone turns
  const A = holes.length && axesAt(); if (!A) return; const F = lens();
  for (const h of holes) { const p = Sense.proj(h.v, F, A), age = t - h.t; if (!p || age > 9000) continue; const x = p[0] + W / 2, y = p[1] + H / 2, r = Math.max(1.8, h.r * F); mx.globalAlpha = clamp((9000 - age) / 1500, 0, 1);
    mx.fillStyle = 'rgba(226,216,204,.6)'; mx.beginPath(); for (let i = 0; i < 9; i++) { const a = h.a + i * .698, q = r * (i % 2 ? 1.15 : 1.75 + .5 * Math.sin(h.a * 7 + i * 2.3)); mx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } mx.fill(); mx.fillStyle = 'rgba(70,60,54,.7)'; mx.beginPath(); mx.arc(x, y, r * .95, 0, 7); mx.fill(); mx.fillStyle = '#120d10'; mx.beginPath(); mx.arc(x, y, r * .58, 0, 7); mx.fill(); }
  mx.globalAlpha = 1; holes = holes.filter(h => t - h.t < 9000);
}
function drawMid(t, dt) {
  mx.clearRect(0, 0, W, H); if (!viewing()) return;
  const p = person, pal = p && room() ? mate(p.who) : null, f = p && foeOf(p);
  if (source === 'cam') drawHoles(t); const open = !p || p.fig || !coverAt(p.head, p.d - .1) || !coverAt(p.ms, p.d - .1); if (p && !p.fig && f) { const a = splats.filter(s => s.f === f && !coverAt(unpin(p, s), p.d - .1)); if (a.length) paintBody(p, a, t); }
  if (p && open && (playing ? f || pal : tag)) { // frame and health: only for a marked person or a player of this room, never for whoever walks by
    const col = pal ? TEAM[teamOf(p.who)].css : p.color && set.mode === 'color' ? colorOf(p.color).css : '#fff6ee', v = p.cov, a = v && !v.head ? p.ms[1] + (p.mh[1] - p.ms[1]) * v.from - p.t * .08 : p.head[1] - p.hr * (plain(p) ? 1.3 : 1.75), b = Math.max(a + p.t * .3, v && v.to < .9 ? p.ms[1] + (p.mh[1] - p.ms[1]) * v.to : p.mh[1] + p.t * .15), m = (p.ms[0] + p.head[0]) / 2, w = Math.max(p.br, p.hr) * 1.5, l = Math.max(8, p.t * .22);
    if (plain(p) || !playing || !f) { mx.lineCap = 'round'; for (const [c, q] of [['rgba(25,10,30,.55)', 6], [col, 3]]) { mx.strokeStyle = c; mx.lineWidth = q; mx.beginPath(); for (const [i, j] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const px = m + i * w, py = j ? b : a; mx.moveTo(px - i * l, py); mx.lineTo(px, py); mx.lineTo(px, py + (j ? -l : l)); } mx.stroke(); } }
    if (f && f.hp > 0) { mx.fillStyle = 'rgba(25,10,30,.7)'; mx.fillRect(m - w, a - 15, w * 2, 8); mx.fillStyle = f.hp < HP * .35 ? '#ff4550' : '#fff'; mx.fillRect(m - w + 1.5, a - 13.5, (w * 2 - 3) * f.hp / HP, 5); }
    if (only && f === only) { const x = m - w - 13, y = a - 11; mx.lineWidth = 2.5; mx.strokeStyle = '#ff4550'; mx.fillStyle = '#ff4550'; mx.beginPath(); mx.arc(x, y, 7, 0, 7); mx.stroke(); mx.beginPath(); mx.arc(x, y, 2.4, 0, 7); mx.fill(); } // chosen by a tap
    const tag = [pal?.name, p.d ? Math.round(p.d) + ' m' : ''].filter(Boolean).join('  '); if (tag) { mx.font = '600 17px Saira,system-ui,sans-serif'; mx.textAlign = 'center'; mx.lineJoin = 'round'; mx.lineWidth = 5; mx.strokeStyle = 'rgba(25,10,30,.8)'; mx.fillStyle = '#fff'; mx.strokeText(tag, m, a - 23); mx.fillText(tag, m, a - 23); }
  }
  if (playing) drawThrown(t);
  for (const s of shots) { // tracer: a hot streak that thins out with distance
    const q = (t - s.t) / GUNS[s.gun].fly, big = GUNS[s.gun].big && s.hits.length === 1; if (q >= 1 && !s.done) { s.done = true; land(s, t); }
    for (const h of s.hits.slice(0, 6)) { const aim = h.at, at = v => { const e = 1 - (1 - clamp(v, 0, 1)) ** 2.1; return [s.from[0] + (aim[0] - s.from[0]) * e, s.from[1] + (aim[1] - s.from[1]) * e, 1 - e]; };
    const dx0 = aim[0] - s.from[0], dy0 = aim[1] - s.from[1], L = Math.hypot(dx0, dy0) || 1, nx = -dy0 / L, ny = dx0 / L;
    const streak = (a, b, w0, w1, c) => { mx.fillStyle = c; mx.beginPath(); mx.moveTo(a[0] + nx * w0, a[1] + ny * w0); mx.lineTo(b[0] + nx * w1, b[1] + ny * w1); mx.lineTo(b[0] - nx * w1, b[1] - ny * w1); mx.lineTo(a[0] - nx * w0, a[1] - ny * w0); mx.fill(); };
    if (q < 1.25) { const a = at(q - .5), b = at(q + .12), k = big ? 1.9 : 1; streak(a, b, (2 + 9 * a[2]) * k, (1.6 + 9 * b[2]) * k, 'rgba(255,120,30,.35)'); streak(a, b, (1 + 4.6 * a[2]) * k, (1 + 4.6 * b[2]) * k, 'rgba(255,205,110,.85)'); streak(a, b, (.5 + 2.2 * a[2]) * k, (.6 + 2.2 * b[2]) * k, '#fffbe6'); const r = (12 + 34 * b[2]) * k; mx.drawImage(glow('#ffae45'), b[0] - r, b[1] - r, r * 2, r * 2); }
    const v = (t - s.t) / (big ? 750 : 220); if (v < 1 && q > .3) streak(at(0), at(1), (big ? 5 : 2.4) * (1 + v), big ? 1.6 : .8, `rgba(255,250,244,${(big ? .42 : .22) * (1 - v)})`); } // air trail
  }
  for (const b of inbound) { // his bullets: a short streak that grows towards me
    const q = (t - b.t) / 95; if (q > 1.4) continue; const e = v => { const u = clamp(v, 0, 1) ** 2.2; return [b.from[0] + (b.to[0] - b.from[0]) * u, b.from[1] + (b.to[1] - b.from[1]) * u, u]; }, a = e(q - .45), c = e(q + .1), l = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]) || 1, nx = -(b.to[1] - b.from[1]) / l, ny = (b.to[0] - b.from[0]) / l;
    for (const [w, k] of [[1, 'rgba(255,130,40,.45)'], [.45, '#fff3cf']]) { const w0 = (1 + 7 * a[2]) * w, w1 = (1 + 9 * c[2]) * w; mx.fillStyle = k; mx.beginPath(); mx.moveTo(a[0] + nx * w0, a[1] + ny * w0); mx.lineTo(c[0] + nx * w1, c[1] + ny * w1); mx.lineTo(c[0] - nx * w1, c[1] - ny * w1); mx.lineTo(a[0] - nx * w0, a[1] - ny * w0); mx.fill(); }
  }
  inbound = inbound.filter(b => t - b.t < 200);
  shots = shots.filter(s => t - s.t < 800 || !s.done);
  for (const b of bits) {
    b.age += dt; const q = b.age / b.life; if (q >= 1) continue; const e = Math.exp(-b.drag * dt); b.vx *= e; b.vy = b.vy * e + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.type === 'puff') { const r = b.s * (1 + q * 1.9); mx.globalAlpha = (1 - q) ** 1.3; mx.save(); mx.translate(b.x, b.y); mx.rotate(b.a + q * .5); mx.drawImage(soft(b.c), -r, -r, r * 2, r * 2); mx.restore(); }
    else if (b.type === 'star') { const r = b.s * (.6 + q * .6); mx.globalAlpha = 1 - q; mx.drawImage(glow(b.c), b.x - r, b.y - r, r * 2, r * 2); }
    else if (b.type === 'spark') { mx.globalAlpha = 1 - q * q; mx.strokeStyle = q < .35 ? '#fffbe0' : b.c; mx.lineWidth = b.s * (1 - q * .6); mx.lineCap = 'round'; mx.beginPath(); mx.moveTo(b.x, b.y); mx.lineTo(b.x - b.vx * .035, b.y - b.vy * .035); mx.stroke(); }
    else { mx.globalAlpha = Math.min(1, (1 - q) * 2.5); mx.fillStyle = b.c; mx.save(); mx.translate(b.x, b.y); mx.rotate(b.a + b.age * 9); mx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * .75); mx.restore(); }
  }
  mx.globalAlpha = 1; bits = bits.filter(b => b.age < b.life);
}

const speck = () => sprites.speck ||= (() => { const k = document.createElement('canvas'); k.width = k.height = 48; const g = k.getContext('2d'), q = g.createRadialGradient(24, 24, 2, 24, 24, 23); q.addColorStop(0, 'rgba(58,44,30,.95)'); q.addColorStop(.55, 'rgba(66,50,34,.75)'); q.addColorStop(1, 'rgba(70,54,38,0)'); g.fillStyle = q; g.fillRect(0, 0, 48, 48); return k; })();

/* ---------- the view through the sniper scope ---------- */
let glassPic = null, turnX = 0, turnY = 0, lookAt = null; // turnX, turnY: how fast the view turns, in px; the dark ring of the lens lags behind it
const lensR = () => W < H ? W * .56 : H * .49;
function makeLens(kind) { // tube, glass and reticle, drawn once per screen size
  const r = Math.min(devicePixelRatio || 1, 2), R = lensR(), S = Math.ceil(R * 1.12), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S * 2 * r; g.setTransform(r, 0, 0, r, S * r, S * r);
  const disc = (a, b) => { g.beginPath(); g.rect(-S, -S, S * 2, S * 2); g.moveTo(a, 0); g.arc(0, 0, a, 0, 7); g.fillStyle = b; g.fill('evenodd'); };
  disc(R, '#050406');
  let q = g.createLinearGradient(-R, -R, R, R); q.addColorStop(0, '#6d6a70'); q.addColorStop(.3, '#17151a'); q.addColorStop(.7, '#0c0b0e'); q.addColorStop(1, '#4b4950'); g.strokeStyle = q; g.lineWidth = R * .022; g.beginPath(); g.arc(0, 0, R * 1.012, 0, 7); g.stroke(); // rim of the eyepiece
  q = g.createRadialGradient(0, 0, R * .8, 0, 0, R); q.addColorStop(0, 'rgba(5,4,8,0)'); q.addColorStop(.6, 'rgba(5,4,8,.28)'); q.addColorStop(1, 'rgba(5,4,8,.96)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, R * .97, 0, 7); g.clip(); // coated glass: a faint colour at the edge and one soft reflection
  q = g.createRadialGradient(0, 0, R * .66, 0, 0, R * .97); q.addColorStop(0, 'rgba(90,140,255,0)'); q.addColorStop(.75, 'rgba(110,120,255,.07)'); q.addColorStop(1, 'rgba(210,120,255,.16)'); g.fillStyle = q; g.fillRect(-R, -R, R * 2, R * 2);
  q = g.createRadialGradient(-R * .42, -R * .55, 0, -R * .42, -R * .55, R * .62); q.addColorStop(0, 'rgba(225,238,255,.10)'); q.addColorStop(1, 'rgba(225,238,255,0)'); g.fillStyle = q; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
  if (kind === 3) { // M4: a red arrow head and a few holding marks
    const u = R / 11, stroke = (w, c, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); }; stroke(3.4, 'rgba(255,255,255,.18)', () => { g.moveTo(0, u * .5); g.lineTo(0, u * 5.4); }); stroke(1.7, '#08070a', () => { g.moveTo(0, u * .75); g.lineTo(0, u * 5.4); for (let k = 1; k <= 4; k++) { const a = u * (1.05 - k * .16); g.moveTo(-a, u * (k * 1.15 + .4)); g.lineTo(a, u * (k * 1.15 + .4)); } });
    stroke(6, 'rgba(255,60,50,.35)', () => { g.moveTo(-u * .55, u * .75); g.lineTo(0, 0); g.lineTo(u * .55, u * .75); }); stroke(2.8, '#ff3b30', () => { g.moveTo(-u * .55, u * .75); g.lineTo(0, 0); g.lineTo(u * .55, u * .75); }); return glassPic = { c, S, R, W, H, kind };
  }
  const m = R / 11, line = (w, c, f) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); }, cross = () => { // m: one mil
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(i * m * .42, j * m * .42); g.lineTo(i * R * .97, j * R * .97); }
    for (let k = 1; k <= 6; k++) { const a = k % 2 ? m * .2 : m * .34; for (const s of [-1, 1]) { g.moveTo(s * k * m, -a); g.lineTo(s * k * m, a); } g.moveTo(-a, k * m); g.lineTo(a, k * m); if (k < 5) { g.moveTo(-a, -k * m); g.lineTo(a, -k * m); } }
    for (let k = 2; k <= 6; k += 2) for (const s of [-1, 1]) for (let i = 1; i <= k / 2; i++) { g.moveTo(s * i * m - m * .07, k * m); g.lineTo(s * i * m + m * .07, k * m); } }; // dots for holding into the wind
  g.lineCap = 'butt'; line(2.6, 'rgba(255,255,255,.16)', cross); line(1.25, '#08070a', cross);
  const post = () => { for (const [i, j] of [[1, 0], [-1, 0], [0, 1]]) { g.moveTo(i * m * 7, j * m * 7); g.lineTo(i * R * .985, j * R * .985); } }; line(7, 'rgba(255,255,255,.12)', post); line(5, '#08070a', post);
  g.font = `600 ${Math.max(9, m * .62)}px "Saira Condensed","Arial Narrow",sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; for (let k = 2; k <= 6; k += 2) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillText(k, m * (k / 2 + .45) + .7, k * m + .7); g.fillStyle = '#08070a'; g.fillText(k, m * (k / 2 + .45), k * m); }
  return glassPic = { c, S, R, W, H, kind };
}
function drawLens(x, y, on, k) { // k: 0 to 1 while the eye moves up to the scope
  if (!glassPic || glassPic.W !== W || glassPic.H !== H || glassPic.kind !== gun) makeLens(gun); const { c, S, R } = glassPic; x += sx; y += sy; cx.save(); cx.globalAlpha = k;
  cx.fillStyle = '#050406'; cx.fillRect(0, 0, W, Math.max(0, y - S + 1)); cx.fillRect(0, y + S - 1, W, H); cx.fillRect(0, y - S, Math.max(0, x - S + 1), S * 2); cx.fillRect(x + S - 1, y - S, W, S * 2); cx.drawImage(c, x - S, y - S, S * 2, S * 2);
  const ox = clamp(turnX * .9 + recoilX * .7, -R * .4, R * .4), oy = clamp(turnY * .9 - recoil * .55, -R * .4, R * .4), far = Math.hypot(ox, oy); if (far > 1.5) { const g = cx.createRadialGradient(x + ox, y + oy, R * .74, x + ox, y + oy, R * 1.02); g.addColorStop(0, 'rgba(3,2,5,0)'); g.addColorStop(1, 'rgba(3,2,5,.98)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, R * 1.005, 0, 7); cx.fill(); } // the shadow that swings in when the eye is off the axis
  if (gun !== 3) { const g = cx.createRadialGradient(x, y, 0, x, y, on ? 9 : 6); g.addColorStop(0, on ? 'rgba(255,70,60,.95)' : 'rgba(255,60,50,.6)'); g.addColorStop(1, 'rgba(255,40,40,0)'); cx.fillStyle = g; cx.fillRect(x - 10, y - 10, 20, 20); cx.fillStyle = on ? '#ff5348' : '#e2352f'; cx.beginPath(); cx.arc(x, y, on ? 2.1 : 1.6, 0, 7); cx.fill(); }
  cx.fillStyle = 'rgba(255,255,255,.62)'; cx.font = '600 14px "Saira Condensed","Arial Narrow",sans-serif'; cx.textAlign = 'left'; cx.fillText(GUNS[gun].zoom + 'x' + (person?.d ? '   ' + Math.round(person.d) + ' m' : ''), Math.max(16, x - R * .68), y + R * .5); cx.restore();
}
function trackTurn(dt) { // how fast is the picture moving right now?
  const A = source === 'cam' ? Sense.axes(performance.now()) : null, n = A ? [Sense.az(A.f) * 900, -Sense.el(A.f) * 900] : [-panX * 1.4, -panY * 1.4], o = lookAt; lookAt = n; const wrapPx = 900 * Math.PI * 2;
  let vx = o ? n[0] - o[0] : 0, vy = o ? n[1] - o[1] : 0; if (A) vx -= wrapPx * Math.round(vx / wrapPx); const e = Math.exp(-dt * 9); turnX = turnX * e - vx * (1 - e) * 1.6; turnY = turnY * e - vy * (1 - e) * 1.6;
}

/* ---------- overlay above the gun: scope, crosshair, numbers ---------- */
const PALM = new Path2D('M10 17.500V8.500a2 2 0 0 1 4 0V15V5.500a2 2 0 0 1 4 0V15V7a2 2 0 0 1 4 0v9v-5.500a2 2 0 0 1 4 0v9.500c0 5.500-3.500 9-8.500 9-4.200 0-6.300-2-8.300-5l-4.300-6.700c-1.200-1.900 1.300-3.800 2.900-2.300z');
function drawFx(t) {
  cx.clearRect(0, 0, W, H); if (!viewing()) return;
  const x = W / 2 + recoilX, y = H / 2 - recoil, p = person, us = ally(p), part = us || (p && set.mode !== 'practice' && !foeOf(p)) ? null : onBody([x, y], p), sniping = GUNS[gun].glass && eye > .8;
  if (lobby) { for (const [c, w] of [['rgba(25,10,30,.7)', 6], ['#fff', 3]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.arc(W / 2, H / 2, 20, 0, 7); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(W / 2 + i * 12, H / 2 + j * 12); cx.lineTo(W / 2 + i * 32, H / 2 + j * 32); } cx.stroke(); } if (tag?.on) { cx.strokeStyle = '#7fdc8c'; cx.lineWidth = 6; cx.lineCap = 'butt'; cx.beginPath(); cx.arc(W / 2, H / 2, 20, -1.571, -1.571 + Math.max(.04, tag.n / 6) * 6.283); cx.stroke(); if (t - tag.t > 5000) { tag.on = false; tag.n = 0; tag.look = null; $('tagSet').disabled = false; $('tagTip').textContent = 'Nobody seen clearly. Step back until the whole body is in view, then tap again.'; } } return; }
  if (tapFx) { const q = (t - tapFx.t) / 1000, end = (tapFx.end - t) / 380; if (end <= 0) tapFx = null; else { const r = 24 + 22 * Math.exp(-q * 9) + (tapFx.ok === null ? 2.5 * Math.sin(q * 14) : 0); cx.globalAlpha = Math.min(1, end); for (const [c, w] of [['rgba(25,10,30,.6)', 6], [tapFx.ok === false ? '#ff6a70' : tapFx.ok ? '#7fdc8c' : '#fff', 3]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.arc(tapFx.x, tapFx.y, r, 0, 7); cx.stroke(); } cx.globalAlpha = 1; } } // where the finger was
  if (dead) { cx.fillStyle = 'rgba(24,8,28,.5)'; cx.fillRect(0, 0, W, H); }
  for (const h of R.hurt) { // red edge, and an arc towards the shooter
    const q = (t - h.t) / 1100; if (q >= 1) continue; const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, 'rgba(232,30,50,0)'); g.addColorStop(1, `rgba(232,30,50,${.6 * (1 - q) ** 1.5})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    const me = h.az == null ? null : facing(); if (me == null) continue; const a = h.az - me - Math.PI / 2, r = Math.min(W, H) * .33; cx.globalAlpha = 1 - q; cx.lineCap = 'butt'; for (const [c, w] of [['rgba(25,10,30,.7)', 18], ['#ff3040', 12]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.arc(W / 2, H / 2, r, a - .3, a + .3); cx.stroke(); } cx.globalAlpha = 1;
  }
  if (flare) { const q = (t - flare.t) / 1000, a = flare.k * (Math.exp(-q * 13) * .95 + flare.k * Math.exp(-q * 3.2) * .30); if (a < .01) flare = null; else { const [x0, y0] = flare.at || [W / 2, -H * .3], g = cx.createRadialGradient(x0, y0, 0, x0, y0, Math.max(W, H) * 1.1); g.addColorStop(0, `rgba(255,250,232,${Math.min(1, a * 1.15)})`); g.addColorStop(.5, `rgba(255,222,170,${a * .72})`); g.addColorStop(1, `rgba(255,190,130,${a * .42})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H); } }
  if (dirt) { const q = (t - dirt.t) / 1000; if (q > 5) dirt = null; else if (q > .12) { const h = (i, k) => { const v = Math.sin(i * 12.9 + k * 78.2 + dirt.seed) * 43758.5; return v - Math.floor(v); }, m = Math.min(W, H), n = Math.round(10 + 26 * dirt.k); for (let i = 0; i < n; i++) { const e = i * 2.4 + h(i, 1), l = .30 + .34 * h(i, 2), x0 = W / 2 + Math.cos(e) * l * W * 1.1, y0 = H / 2 + Math.sin(e) * l * H * 1.05 + q * q * 2 * h(i, 3), r = m * (.004 + .030 * h(i, 4) ** 3); cx.globalAlpha = (.35 + .4 * h(i, 5)) * clamp((4.6 - q) / 2.6, 0, 1); cx.drawImage(speck(), x0 - r * 1.6, y0 - r * 1.6, r * 3.2, r * 3.2); } cx.globalAlpha = 1; } }
  if (!dead) for (const n of thrown) if (n.type === 'g' && !n.own && t < n.bang && n.d < 9 && n.az != null) { const me = facing(); if (me == null) continue; const a = mapAz(n) - me - Math.PI / 2, r = Math.min(W, H) * .36, on = .55 + .45 * Math.sin(t / 60); cx.globalAlpha = on; cx.lineCap = 'butt'; for (const [c, w] of [['rgba(25,10,30,.7)', 16], ['#ffb347', 10]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.arc(W / 2, H / 2, r, a - .22, a + .22); cx.stroke(); } cx.globalAlpha = 1; } // a live grenade lies there
  if (flash > 0) { const [a, b] = sniping ? [W / 2, H / 2] : guns?.muzzle() || [W / 2, H * .7], r = Math.max(W, H) * (GUNS[gun].big ? .8 : .5), q = cx.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, `rgba(255,214,150,${.4 * flash})`); q.addColorStop(1, 'rgba(255,170,90,0)'); cx.fillStyle = q; cx.fillRect(0, 0, W, H); }
  const aimed = clamp((eye - .72) / .24, 0, 1), glass = GUNS[gun].glass ? aimed : 0; // the crosshair belongs to firing from the hip; behind a sight the sight does the work
  if (glass) drawLens(x, y, !!part, glass);
  else if (aimed && !reloadUntil && !dead) { const red = gun === 1, c = red || part ? '255,48,64' : '255,255,255', q = cx.createRadialGradient(x, y, 0, x, y, red ? 11 : 6); q.addColorStop(0, `rgba(${c},.55)`); q.addColorStop(1, `rgba(${c},0)`); cx.globalAlpha = aimed; cx.fillStyle = q; cx.fillRect(x - 12, y - 12, 24, 24); cx.fillStyle = `rgb(${c})`; cx.beginPath(); cx.arc(x, y, red ? 2.8 : 1.5, 0, 7); cx.fill(); cx.globalAlpha = 1; }
  else if (!reloadUntil && !dead && !scoped && !healUntil && !gather) { const gap = 8 + GUNS[gun].spread * .8 + kick * 10; cx.lineCap = 'round'; for (const [c, w] of [['rgba(25,10,30,.7)', 6], [part ? '#ff4550' : '#fff', 3]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(x + i * gap, y + j * gap); cx.lineTo(x + i * (gap + 13), y + j * (gap + 13)); } cx.moveTo(x, y); cx.lineTo(x, y + .1); cx.stroke(); } }
  if (handy && !gather) { // my hand can take this now
    const { q, s, can } = handy, a = clamp(s ? s[0] : W / 2, 44, W - 44), b = clamp(s ? s[1] : H * .7, 70, H - 70), pulse = still ? 0 : .5 + .5 * Math.sin(t / 170), c = can.ok || can.why === 'slots' ? '#7fdc8c' : '#ff9a5c'; cx.fillStyle = 'rgba(25,10,30,.62)'; cx.beginPath(); cx.arc(a, b, 25, 0, 7); cx.fill(); cx.strokeStyle = c; cx.lineWidth = 3.5; cx.beginPath(); cx.arc(a, b, 25 + 5 * pulse, 0, 7); cx.stroke();
    cx.save(); cx.translate(a - 15, b - 16); cx.scale(.94, .94); cx.lineWidth = 2.2; cx.lineCap = cx.lineJoin = 'round'; cx.strokeStyle = '#fff'; cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fill(PALM); cx.stroke(PALM); cx.restore();
    cx.font = '600 16px Saira,system-ui,sans-serif'; cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = 5; cx.strokeStyle = 'rgba(25,10,30,.85)'; cx.fillStyle = '#fff'; const n = Loot.NAME[q.type]; cx.strokeText(n, a, b + 50); cx.fillText(n, a, b + 50); }
  if (healUntil) { const q = clamp(1 - (healUntil - t) / HEAL_MS, 0, 1); cx.lineCap = 'butt'; for (const [c, w, e] of [['rgba(25,10,30,.65)', 11, 1], ['#4fce74', 7, q]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.arc(W / 2, H / 2, 34, -1.571, -1.571 + e * 6.283); cx.stroke(); } cx.fillStyle = '#fff'; cx.fillRect(W / 2 - 4, H / 2 - 13, 8, 26); cx.fillRect(W / 2 - 13, H / 2 - 4, 26, 8); }
  if (reloadUntil) { const q = clamp(reloadP, 0, 1); cx.lineCap = 'butt'; cx.lineWidth = 6; cx.strokeStyle = 'rgba(25,10,30,.6)'; cx.beginPath(); cx.arc(W / 2, H / 2, 26, 0, 7); cx.stroke(); cx.strokeStyle = '#fff'; cx.lineWidth = 4; cx.beginPath(); cx.arc(W / 2, H / 2, 26, -1.571, -1.571 + q * 6.283); cx.stroke(); }
  marks = marks.filter(m => t - m.t < 800); cx.textAlign = 'left'; cx.lineJoin = 'round';
  for (const m of marks) { const q = (t - m.t) / 800, [a, b] = m.at, pop = 1 + Math.max(0, .5 - q * 4); cx.globalAlpha = Math.min(1, (1 - q) * 2); cx.font = `800 ${(m.miss ? 20 : m.head ? 46 : 34) * pop}px "Saira Condensed","Arial Narrow",sans-serif`; cx.lineWidth = 6; cx.strokeStyle = 'rgba(25,10,30,.85)'; cx.fillStyle = m.good ? '#7fe89a' : m.head ? '#ff6a70' : '#fff';
    cx.strokeText(m.txt, a + 26, b - 18 - q * 40); cx.fillText(m.txt, a + 26, b - 18 - q * 40);
    if (!m.miss && !m.good && q < .3) { const o = q * 26; cx.strokeStyle = m.head ? '#ff4550' : '#fff'; cx.lineWidth = 4.5; cx.lineCap = 'round'; cx.beginPath(); for (const i of [-1, 1]) for (const j of [-1, 1]) { cx.moveTo(a + i * (8 + o), b + j * (8 + o)); cx.lineTo(a + i * (22 + o), b + j * (22 + o)); } cx.stroke(); } }
  if (banner) { const q = (t - banner.t) / (banner.long ? 3200 : 1500); if (q >= 1) banner = null; else { const s = still ? 1 : 1 + Math.max(0, 1 - q * 9) * .45; cx.globalAlpha = Math.min(1, (1 - q) * 3); cx.textAlign = 'center'; cx.font = `800 ${Math.min(64, W * .15, W * 2.1 / banner.txt.length) * s}px "Saira Condensed","Arial Narrow",sans-serif`; cx.lineWidth = 9; cx.strokeStyle = 'rgba(25,10,30,.9)'; cx.fillStyle = banner.c; cx.strokeText(banner.txt, W / 2, H * .27); cx.fillText(banner.txt, W / 2, H * .27); } }
  cx.globalAlpha = 1;
  if (room() && t < R.free && $('vs').hidden) { cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = 9; cx.strokeStyle = 'rgba(25,10,30,.9)'; cx.fillStyle = '#fff'; for (const [s, px, y] of [['Take cover!', 46, H * .24], [String(Math.ceil((R.free - t) / 1000)), 96, H * .24 + 92]]) { cx.font = `800 ${px}px "Saira Condensed","Arial Narrow",sans-serif`; cx.strokeText(s, W / 2, y); cx.fillText(s, W / 2, y); } }
  if (note && t > note.end) note = null; const txt = dead ? my.back ? 'Coming back...' : 'You are out. Watch the rest.' : note ? note.t : us ? 'Your team' : ''; // only what the picture does not show
  if ($('lock').textContent !== txt) $('lock').textContent = txt;
}

/* ---------- loop ---------- */
/* How fast is the game on this phone? Every 12 seconds of play with the camera one line of numbers goes to the log of the server (how many pictures a second,
   how long each part takes, size of the screen, version of the system). No picture, no name, no place. That is how slow phones are found. */
const Speed = (() => {
  let P = {}, D = [], from = 0, by = {}, sent = 0, c0 = [0, 0]; const now = () => performance.now(), r1 = v => Math.round(v * 10) / 10;
  return {
    add(k, ms) { const q = P[k] ||= [0, 0, 0]; q[0]++; q[1] += ms; q[2] = Math.max(q[2], ms); }, run(k, f) { const t = now(), v = f(); this.add(k, now() - t); return v; },
    frame(t, dt, on) {
      if (!on || dt > 1000) { P = {}; D = []; by = {}; from = t; c0 = Sense.counts; return; } D.push(dt); const w = Way.info.by || 'none'; by[w] = (by[w] || 0) + 1; if (t - from < (sent ? 12000 : 6000) || sent > 40) return; const s = (t - from) / 1000, l = [...D].sort((a, b) => a - b), ua = navigator.userAgent;
      const o = { v: VERSION, sys: (ua.match(/OS (\d+_\d+)/) || ua.match(/Android (\d+)/) || ['', '?'])[1], app: /CriOS|Chrome/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other', scr: [W, H, devicePixelRatio], cam: [cam.videoWidth, cam.videoHeight], fps: r1(D.length / s), mid: r1(l[l.length >> 1]), p95: r1(l[Math.floor(l.length * .95)]), max: r1(l[l.length - 1]), bad: r1(100 * l.filter(v => v > 35).length / l.length), parts: Object.fromEntries(Object.entries(P).map(([k, q]) => [k, [r1(q[0] / s), r1(q[1] / q[0]), r1(q[2])]])), walk: Object.fromEntries(Object.entries(by).map(([k, n]) => [k, Math.round(100 * n / D.length)])), grade: Grade.k, late: r1(late), focal: r1(focal * 100), trust: Way.info.trust ?? 9, toil: r1(toil), track: r1(Way.ms), nets: r1(Nets.ms), netw: Nets.beside ? 1 : 0, why: Nets.why, aside: Way.inline ? 0 : 1, chip: Eye.ok ? 1 : 0, feel: Sense.counts.map((v, i) => r1((v - c0[i]) / s)), seen: Way.info.known ?? 0, every: r1(every) };
      P = {}; D = []; by = {}; from = t; c0 = Sense.counts; sent++; try { fetch('speed', { method: 'POST', body: JSON.stringify(o), keepalive: true }).catch(() => {}); } catch {} } };
})();
/* Quality. Every two seconds of play the middle time between two pictures is looked at. If the phone is too slow, everything gets one step lighter: 3D less
   sharp, then no shadows and fewer looks at people. If that brings nothing, the reason is another one (a phone that saves power shows 30 pictures a second
   whatever it draws), and the sharp picture comes back. After a while without trouble the better quality gets one more chance. */
const Grade = (() => {
  let k = clamp(Number(keep.get('rang-strike-grade')) || 0, 0, 2), D = [], from = 0, rest = 0, was = 0, start = k, calm = 0, shut = false, tried = false; const LATE = 22; // was: the time before the first step down. shut: nothing helps, leave it. tried: the better quality had its chance
  const use = () => { sharp = [2, 1.5, 1.25][k]; guns?.grade(k); world?.grade(k, W, H); size(); }, to = (n, t) => { k = n; rest = t + 1500; use(); };
  return {
    get k() { return k; }, use, tick(t, ms) { // ms: since the last picture
      if (window.__inline) return; if (ms > 400 || t < rest) { D = []; from = t; return; } D.push(ms); if (t - from < 2000) return; D.sort((a, b) => a - b); const m = D[D.length >> 1]; D = []; from = t; if (shut) return;
      if (m > LATE) { calm = 0; if (k < 2) { if (!was) { was = m; start = k; } to(k + 1, t); } else if (was && m > was * .88) { shut = true; to(start, t); } return; }
      if (was) { was = 0; keep.set('rang-strike-grade', k); } if (++calm > 14 && k && !tried) { tried = true; calm = 0; keep.set('rang-strike-grade', k - 1); to(k - 1, t); } } };
})();
let last = performance.now(), slow = { fx: .016 }, beep = 0, radarAt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = clamp((t - last) / 1000, 0, .1); Speed.frame(t, t - last, playing && source === 'cam'); if (playing && gear?.ready) Grade.tick(t, t - last); last = t; t = performance.now(); let p = -1, c = -1;
  const near = playing && !scoped ? 1 + .15 * reaching(t) : zoomTo; zoom += (near - zoom) * (1 - Math.exp(-dt * 17)); if (Math.abs(zoom - near) < .004) zoom = near; eye += ((scoped ? 1 : 0) - eye) * (1 - Math.exp(-dt * 15)); // near: I lean in while my hand is out. eye: how far the eye has moved to the sight
  roomTick(t); if (viewing()) { if (source === 'cam') stride(t); follow2(t, dt); pinned(); } if (viewing() && source === 'cam') { place(t); look(); if (playing) Speed.run('tops', () => Way.work(2)); }
  if (playing) {
    left -= dt; const s = Math.max(0, Math.ceil(left)), ck = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if ($('clock').textContent !== ck) $('clock').textContent = ck;
    if (room()) { const n = Math.ceil((R.free - t) / 1000); if (n !== beep) { if (n > 0 && n < 4) Snd.play('beep', .7); else if (n === 0 && beep === 1) Snd.play('go', .9); beep = n; } }
    lootTick(t); oneSoldier(t, dt); enemyTick(t); if (healUntil && t > healUntil) healed(t);
    if (reloadUntil) {
      const g = GUNS[gun]; p = 1 - (reloadUntil - t) / (g.pellets ? g.reload * loading / .84 : g.reload);
      for (const [at, name, up, back, roll] of steps) if (reloadP < at && p >= at && !(gun === 0 && (name === 'rackBack' || (name === 'rackFwd' && !empty)))) { Snd.play(name); guns?.jolt(up, back, roll); buzz(name === 'magOut' || name === 'shellIn' ? 10 : 18); if (name === 'shellIn') fill(1); }
      reloadP = p; if (p >= 1) { reloadUntil = 0; p = -1; empty = false; if (!g.pellets) fill(g.mag); else drawAmmo(); } else p = Math.max(0, p);
    } else if (gun === 5) { // pump the shotgun
      const q = (t - shotAt - 130) / 640; if (q >= 0 && q < 1) { c = q; for (const [at, name, back] of [[.20, 'rackBack', .6], [.62, 'rackFwd', -.8]]) if (cycleP < at && q >= at) { Snd.play(name, .85); guns?.jolt(0, back, .3); buzz(12); if (name === 'rackBack') { guns?.eject(5); Snd.play('shell', .16, .55, .4); } } cycleP = q; }
    } else if (gun === 2) { // work the bolt between sniper shots
      const q = (t - shotAt - 230) / 900; if (q >= 0 && q < 1) { c = q; for (const [at, name, snd, back] of [[.14, 'dry', .6, 0], [.40, 'rackBack', .9, .5], [.64, 'rackFwd', .9, -.7]]) if (cycleP < at && q >= at) { Snd.play(name, snd); guns?.jolt(0, back, .2); if (name === 'rackBack') { if (!scoped) guns?.eject(2); Snd.play('shell', .2, .8, .4); } } cycleP = q; }
    }
    if (world?.ready && thrown.some(n => n.type === 's' ? t > n.bang + 800 : t > n.bang && t < n.bang + 2500)) { slow.fx += (dt - slow.fx) * .05; if (slow.fx > .036) world.slow(); } else slow.fx = .016;
    if (source === 'cam') lookWalls(t);
    if (arm && t >= arm.t + 520) { const a = arm; arm = null; if (!dead) launch(a.type, t); }
    if (holding && GUNS[gun].auto) shoot(t);
    const e = Math.exp(-dt * 7); recoil *= e; recoilX *= e; kick *= Math.exp(-dt * 13); shake *= Math.exp(-dt * 13); punch *= Math.exp(-dt * 11); flash = Math.max(0, flash - dt * 15);
    trackTurn(dt); const amp = still ? 0 : shake; sx = rnd(-amp, amp); sy = rnd(-amp, amp);
    if (quake > .004) { const q = quake * (still ? .2 : 1), a = t / 1000; sx += q * 20 * (Math.sin(a * 61) * .6 + Math.sin(a * 97 + 1) * .4); sy += q * 24 * (Math.sin(a * 71 + 2) * .6 + Math.sin(a * 113) * .4); tilt = q * .030 * Math.sin(a * 43 + .5); quake *= Math.exp(-dt * 3.4); } else tilt = quake = 0; // the ground shakes
    if (left <= 0) { if (room()) { R.st = [R.in, 2]; Net.set({ st: R.st }); finish(); } else stop('Time is up'); }
  } else sx = sy = punch = 0;
  if (viewing() && source === 'cam') cam.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${(zoom * OVER * (1 + punch) * (1 + quake * .09)).toFixed(4)}) rotate(${tilt.toFixed(4)}rad)`;
  if (!demo.hidden) drawDemo(t);
  lowGun += ((handy && !gather && !holding && source === 'cam' ? 1 : 0) - lowGun) * (1 - Math.exp(-dt * 7)); Speed.run('world', () => drawWorld(t)); const g = GUNS[gun], g0 = performance.now(); guns?.draw({ t, dt, gun: playing ? gun : 1, scoped, reload: p, empty, cycle: c, shells: loading, grab: reaching(t), low: lowGun, show: playing ? !dead && !healUntil && !(g.glass && eye > .86) : W >= 800 && !$('start').hidden });
  { const on = playing && !!handy && !gather; if ($('take').hidden === on) $('take').hidden = !on; } const g1 = performance.now(); Speed.add('gun', g1 - g0); drawMid(t, dt); drawFx(t); if (playing && t - radarAt > 66) { radarAt = t; drawRadar(t); } Speed.add('hud', performance.now() - g1); Speed.add('all', performance.now() - t);
}
size(); requestAnimationFrame(frame);
Snd.load('assets/', ART, ['boom', 'boomfar', 'pin', 'throw', 'hit0', 'hit1', 'hit2', 'gas']);
lib('https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js').then(() => Promise.race([document.fonts?.load('600 44px "Saira Condensed"').catch(() => {}), new Promise(ok => setTimeout(ok, 1200))])).then(async () => {
  const g = makeGuns($('gun'), still), look = () => { icons = g.icons(); g.pics = icons; if (playing) drawGuns(); }; g.size(W, H); icons = g.icons(); g.light(.6); guns = g; if (playing) drawGuns(); await g.load('assets/', ART); look();
  // the world: first what lies on the ground, because the match needs it, then smoke and fire, then the other guns for the hand
  try { const w = makeWorld($('world'), g, still); w.size(W, H); world = w; const e = makeGear(w, g, still); gear = e; await e.load('assets/', ART); } catch (e) { if (!gear?.ready) noWorld(e); else console.warn('world', e); }
  await Promise.all([world?.load('assets/', ART).catch(e => console.warn('fx', e)), g.more('assets/', ART).then(look).catch(e => console.warn('guns', e))]); if (Grade.k) Grade.use();
}).catch(e => { console.warn('gun', e); if (!gear?.ready) noWorld(e); });

/* ---------- controls ---------- */
const say = t => { $('msg').textContent = t; $('msg').hidden = !t; if (t) $('msg').scrollIntoView({ block: 'nearest' }); };
const ASK = 'rang-strike-ask', later = { set(v) { try { v ? sessionStorage.setItem(ASK, v) : sessionStorage.removeItem(ASK); } catch {} }, get() { try { return Number(sessionStorage.getItem(ASK) || 0); } catch { return 0; } } };
if (Date.now() - later.get() < 90000) say('If you allowed the camera, tap the same button again.'); later.set(0); // allowing the camera can reload the page
// On a Claude page one question can cover camera and direction sensor; elsewhere the browser asks by itself.
let perm = null, askFirst = false, told = false; // told: about motion access
(async () => { perm = await window.claude?.use?.('permissions') || null; if (!perm?.request) return; const s = await Promise.all(['camera', 'motion'].map(async n => { try { return await perm.state(n); } catch { return null; } })); askFirst = s.some(v => typeof v === 'string' && !['granted', 'denied', 'unavailable'].includes(v)); })().catch(() => {});
async function openEyes() { // camera, direction sensor and detector, all from one tap
  try {
    later.set(Date.now()); if (askFirst) { askFirst = false; await perm.request(['camera', 'motion']).catch(() => {}); }
    const s = Sense.start(); await openCam(); await s; if (!Sense.on && IOS && !told) { told = true; later.set(0); closeCam(); say('Your iPhone did not allow motion access, so loot cannot stay in its place. Close Safari completely, open this page again and tap Allow. Or tap the button once more to play without it.'); return false; } later.set(0); $('start').hidden = $('end').hidden = true; await loadModel(); return true;
  } catch (e) {
    console.warn(e); later.set(0); closeCam(); $('load').hidden = true; $('end').hidden = true; $('start').hidden = false;
    say(e.name === 'NotAllowedError' ? window.claude ? 'The camera did not open. Open the page in Chrome or Safari on your phone (the camera does not work inside the Claude app), allow the camera, then tap again.' : 'The camera did not open. Allow the camera for this site in your browser, then tap again.'
      : e.name === 'NotFoundError' ? 'No camera found on this device.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it and tap again.' : 'Player detection did not load. Check your internet and tap again.'); return false;
  }
}
async function playCam() { Snd.start(); say(''); $('goCam').disabled = true; try { if (await openEyes()) start('cam'); } finally { $('goCam').disabled = false; } }
$('goCam').onclick = playCam;
$('goDemo').onclick = () => { Snd.start(); say(''); start('demo'); };
$('make').onclick = () => enterRoom(null);
$('go').onclick = () => { const c = $('code').value.trim().toLowerCase(); if (/^[a-z0-9]{4}$/.test(c)) enterRoom(c); else { say('Enter the 4 character room code.'); $('code').focus(); } };
$('code').onkeydown = e => { if (e.key === 'Enter') $('go').click(); };
$('mark').onclick = () => { $('lobby').hidden = true; $('aim').hidden = false; };
$('skip').onclick = () => { $('aim').hidden = true; $('lobby').hidden = false; };
$('set').onclick = () => { $('skip').click(); if (Sense.mark()) { Way.reset(); lean.fx = lean.fy = 0; lean.s = .5; brain.reframe(); R.frame = null; Net.set({ y: 1, l: Sense.landmark == null ? null : Math.round(Sense.landmark * 1000) }); Snd.play('rackFwd', .7); buzz(30); R.ui = ''; } };
$('begin').onclick = () => { if (!isHost() || !R.list.length) return; const r = Math.max(R.st[0], ...R.list.map(p => p.st?.[0] || 0)) + 1; R.st = [r, 1]; begin(r); };
$('leave').onclick = leaveRoom;
$('teamB').onclick = () => { R.auto = false; setTeam('b'); }; $('teamR').onclick = () => { R.auto = false; setTeam('r'); };
for (const q of ['frag', 'smoke', 'wall', 'med', 'scope', 'reload', 'take']) hap($(q));
$('frag').onclick = () => toss('g'); $('smoke').onclick = () => toss('s'); $('take').onclick = () => { if (handy) takeIt(handy.q, performance.now()); }; $('wall').onclick = () => layWall(performance.now()); $('med').onclick = () => heal(performance.now());
$('invite').onclick = async () => { const url = location.origin + '/#' + Net.code; try { if (navigator.share) await navigator.share({ title: 'Rang Strike AR', text: 'Join my room: ' + Net.code.toUpperCase(), url }); else { await navigator.clipboard.writeText(url); $('invite').textContent = 'Link copied'; setTimeout(() => $('invite').textContent = 'Send link', 2000); } } catch {} };
$('again').onclick = () => { Snd.start(); if (room()) toLobby(); else source === 'cam' ? playCam() : start('demo'); };
$('home').onclick = () => { if (room()) return leaveRoom(); $('end').hidden = true; $('start').hidden = false; };
$('quit').onclick = () => room() ? leaveRoom() : stop('Match over');
$('reload').onclick = reload; $('scope').onclick = () => { if (!reloadUntil && !dead) { setScope(!scoped); Snd.play('dry', .4); } };
$('free').onclick = () => setOnly(null); $('tagBack').onclick = closeTag; $('tagSet').onclick = () => { tag.on = true; tag.n = 0; tag.look = null; tag.t = performance.now(); $('tagSet').disabled = true; $('tagTip').textContent = 'Hold still, looking...'; };
const fire = $('fire');
fire.addEventListener('pointerdown', e => { e.preventDefault(); try { fire.setPointerCapture(e.pointerId); } catch {} holding = true; shoot(performance.now()); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(n, () => holding = false);
document.addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
/* iPhone: Safari ignores the zoom limits of the page, so stop its gestures here. A quick second tap would zoom in; it still counts as a tap. */
for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); // two thumbs on the buttons are not a pinch
let tapAt = 0, downAt = [0, 0]; document.addEventListener('touchstart', e => { const c = e.changedTouches[0]; downAt = [c.clientX, c.clientY]; }, { passive: true });
document.addEventListener('touchend', e => {
  const t = performance.now(), fast = t - tapAt < 400, c = e.changedTouches[0]; tapAt = t; if (!fast || !e.cancelable || e.target.closest?.('input')) return;
  e.preventDefault(); const b = e.target.closest?.('button'); if (b && b.id !== 'fire' && !b.disabled && Math.hypot(c.clientX - downAt[0], c.clientY - downAt[1]) < 12) b.click();
}, { passive: false });
/* Full screen: the first tap in a room or match turns it on. iPhone has no full screen for web pages, there the Home Screen icon does it. */
const root = document.documentElement, goFull = root.requestFullscreen || root.webkitRequestFullscreen, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), alone = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
let wantFull = true, wasFull = false; const full = () => { try { goFull.call(root, { navigationUI: 'hide' })?.catch?.(() => {}); } catch {} }, drawFull = () => $('full').hidden = !goFull || alone || isFull();
if (goFull && !alone) document.addEventListener('click', e => { if (e.isTrusted && wantFull && viewing() && !isFull() && !e.target.closest?.('#quit,#leave,#invite')) full(); });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { if (wasFull && !isFull()) wantFull = false; wasFull = isFull(); drawFull(); }); // left it on purpose: do not force it again
$('full').onclick = e => { e.stopPropagation(); wantFull = true; full(); }; drawFull(); $('iosTip').hidden = alone || !!goFull || !/iPhone|iPod/.test(navigator.userAgent);
let drag = null, touch = null; const st = $('stage'); // a drag aims in the drawn range; a short tap chooses the person under the finger
st.addEventListener('pointerdown', e => { touch = { x: e.clientX, y: e.clientY, t: performance.now() }; if (playing && source === 'demo') { drag = [e.clientX, e.clientY]; try { st.setPointerCapture(e.pointerId); } catch {} } });
st.addEventListener('pointermove', e => { if (touch && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > 12) touch = null; if (!drag) return; panX = clamp(panX + (e.clientX - drag[0]) / zoom, -800, 800); panY = clamp(panY + (e.clientY - drag[1]) / zoom, -130, 170); drag = [e.clientX, e.clientY]; });
st.addEventListener('pointerup', () => { if (touch && performance.now() - touch.t < 350) pointAt(touch.x, touch.y); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => drag = touch = null);
addEventListener('keydown', e => {
  if (!playing) return; const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); if (!e.repeat) { holding = true; shoot(performance.now()); } }
  else if (k === 'r') reload(); else if (k === 'e') $('scope').click(); else if (k === 'g') toss('g'); else if (k === 'f') toss('s'); else if (k === 'x') $('take').click(); else if (k === 'c') $('wall').click(); else if (k === 'h') $('med').click(); else if (k === 'm') $('radar').click(); else if (/^[1-6]$/.test(k) && kit.guns[+k - 1] != null) pick(kit.guns[+k - 1]);
  else if (source === 'demo' && k.startsWith('arrow')) { e.preventDefault(); const s = 14 / zoom; panX += k === 'arrowleft' ? s : k === 'arrowright' ? -s : 0; panY += k === 'arrowup' ? s : k === 'arrowdown' ? -s : 0; }
});
addEventListener('keyup', e => { if (e.key === ' ') holding = false; });
document.addEventListener('visibilitychange', () => {
  holding = false; if (!room()) { if (document.hidden && playing) stop('Match stopped'); return; }
  if (!document.hidden && viewing()) { navigator.wakeLock?.request('screen').catch(() => {}); if (stream && stream.getVideoTracks()[0]?.readyState === 'ended') { stream = null; openCam().catch(e => console.warn(e)); } }
});
const hot = window.claude?.hot; hot?.snapshot?.(() => set); hot?.ready?.(d => { useSet(d); $('name').value = set.name; drawSet(); });
const link = /^#([a-z0-9]{4})$/i.exec(location.hash); if (link && navigator.standalone !== true) { set.mode = 'room'; const c = link[1].toUpperCase(); $('code').value = c; $('roomSet').classList.add('guest'); $('go').textContent = `Join room ${c}`; drawSet(); } // came through a friend's link
drawRooms(); if (room()) Net.start();
}
