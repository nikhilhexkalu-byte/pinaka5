'use strict';
/* The map of a match: what lies on the ground, what stands around as cover, and what a player carries.
   Only rules and numbers here; gear.js draws it, game.js asks it. Places are metres on the map (x east, y north), angles are radians clockwise from north.
   In a room every phone builds the same map from the same seed. A thing that was taken comes back later as something else at another place:
   slot = which thing, gen = how often it has come back; the number slot + 32 * gen is all a phone has to tell the others. */
const Loot = (() => {
  const TAU = 6.28319, DEG = TAU / 360, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => a - TAU * Math.round(a / TAU);
  // cover: width, height, depth in metres; HARD: what it takes to break it (missing: it never breaks)
  const SIZE = { barrier: [2.0, 1.42, .54], hesco: [2.76, 1.3, 1.36], crate: [1.5, 1.52, .98], barrel: [.6, .94, .6], sand: [2.3, 1.2, .5] }, HARD = { barrel: 130, crate: 900, sand: 1200 };
  // by level of the backpack (0 = none): how many big guns, how many spare magazines per gun, how many of each small thing
  const MAIN = [1, 2, 3, 5], MAGS = [3, 5, 7, 10], CAP = { med: [1, 2, 3, 5], frag: [1, 2, 3, 4], smoke: [1, 2, 3, 4], wall: [1, 2, 3, 4] };
  const NAME = { med: 'Medkit', ammo: 'Goliyan', bag1: 'Bag level 1', bag2: 'Bag level 2', bag3: 'Bag level 3', g0: 'Pistol', g1: 'Rifle', g2: 'Sniper', g3: 'M4', g4: 'SMG', g5: 'Shotgun', frag: 'Grenade', smoke: 'Smoke', wall: 'Deewar' };
  let GUNS = [];

  /* ---------- what a player carries ---------- */
  const kit = () => ({ level: 0, guns: [0], spare: [30, 0, 0, 0, 0, 0], med: 0, frag: 1, smoke: 1, wall: 1 });
  const room = (k, g) => GUNS[g].mag * MAGS[k.level] - k.spare[g], bigs = k => k.guns.filter(g => g > 0).length;
  // Would he take it? Returns { ok } or { ok: false, why }. in hand: the gun he holds. With really, it is put into the bag.
  function take(k, type, hand, really) {
    const n = /^(g|bag)(\d)$/.exec(type), i = n ? +n[2] : 0;
    if (type === 'ammo') { let got = 0; for (const g of k.guns) { const a = Math.min(Math.max(0, room(k, g)), GUNS[g].mag * (g === hand ? 2 : 1)); if (g === hand) got = got || a; else if (a) got = got || -1; if (really) k.spare[g] += a; } return got ? { ok: true, n: got } : { ok: false, why: 'full' }; }
    if (n && n[1] === 'bag') { if (i <= k.level) return { ok: false, why: 'have' }; if (really) k.level = i; return { ok: true }; }
    if (n) {
      if (k.guns.includes(i)) { const a = Math.min(Math.max(0, room(k, i)), GUNS[i].mag); if (really) k.spare[i] += a; return a ? { ok: true, n: a } : { ok: false, why: 'have' }; }
      if (bigs(k) >= MAIN[k.level]) return { ok: false, why: 'slots' }; if (really) { k.guns.push(i); k.guns.sort((a, b) => a - b); k.spare[i] = GUNS[i].mag; } return { ok: true, gun: i };
    }
    if (k[type] >= CAP[type][k.level]) return { ok: false, why: 'full' }; if (really) k[type]++; return { ok: true };
  }

  /* ---------- the map ---------- */
  const rnd = (seed, a, b = 0) => { let h = (seed ^ Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const BACK = 24000; // ms until something new lies there
  // the first things: what, how far, at which angle from the way everybody looks at the start
  const FIRST = [['g1', 2.7, -15], ['ammo', 3.5, 19], ['bag1', 4.9, -33], ['med', 5.2, 37], ['g4', 6.6, 60], ['ammo', 7.6, -58], ['bag2', 9.0, 13], ['g5', 6.2, -92], ['ammo', 5.6, 118], ['g3', 8.2, 148], ['med', 7.0, -165], ['bag3', 11.5, -128], ['g2', 9.6, 98], ['wall', 4.6, -78], ['frag', 6.0, 175], ['ammo', 9.4, -20]];
  const STAND = [['barrier', 6.4, -25], ['hesco', 8.8, 28], ['barrel', 6.0, -40], ['crate', 6.0, 66], ['barrel', 7.7, 12], ['barrier', 6.5, 152], ['crate', 7.4, -104], ['barrel', 5.9, 82]];
  const LATER = [['ammo', 36], ['med', 18], ['g1', 7], ['g3', 7], ['g4', 6], ['g5', 6], ['g2', 5], ['wall', 5], ['frag', 5], ['smoke', 5]];
  const pickType = (list, u) => { let s = list.reduce((a, q) => a + q[1], 0) * u; for (const [n, w] of list) if ((s -= w) < 0) return n; return list[0][0]; };
  function field(seed, north, shared) { // north: where everybody looks at the start. shared: the same map on every phone of a room
    const items = [], cover = [], lost = new Map(), done = new Set(); let me = { x: 0, y: 0 }; // lost: slot -> { gen, t }: empty at the moment. done: numbers of all things that were taken
    const put = (slot, gen, type, d, a, t, c = { x: 0, y: 0 }) => items.push({ key: slot + 32 * gen, slot, gen, type, x: c.x + Math.sin(a) * d, y: c.y + Math.cos(a) * d, r: rnd(seed, slot, gen + 90) * TAU, born: t, d: 9 });
    const stand = (i, gen, d, a, c = { x: 0, y: 0 }) => { const [kind] = STAND[i], tilt = (rnd(seed, i, gen + 50) - .5) * .5; return { key: 'c' + i + (gen ? '-' + gen : ''), i, gen, kind, x: c.x + Math.sin(a) * d, y: c.y + Math.cos(a) * d, r: -a + tilt, hurt: 0, hard: HARD[kind] || 0, dead: 0, d: 9 }; };
    const far = shared ? 1.2 : 1, spin = shared ? rnd(seed, 1, 2) * TAU : north; FIRST.forEach(([type, d, a], i) => put(i, 0, type, d * far, spin + a * DEG, 0)); STAND.forEach(([, d, a], i) => cover.push(stand(i, 0, d * far, spin + a * DEG)));
    const clear = (x, y, r) => items.every(q => Math.hypot(q.x - x, q.y - y) > r) && cover.every(q => Math.hypot(q.x - x, q.y - y) > SIZE[q.kind][0] / 2 + .5);
    function again(slot, gen, t, need) { // something new instead of what was taken
      let type = pickType(need || LATER, rnd(seed, slot * 3 + 1, gen)), d, a, x, y, n = 0; const c = shared ? { x: 0, y: 0 } : me; do { d = (3.4 + 6.4 * rnd(seed, slot * 3 + 2, gen * 9 + n)) * far; a = TAU * rnd(seed, slot * 3 + 3, gen * 9 + n); x = c.x + Math.sin(a) * d; y = c.y + Math.cos(a) * d; } while (++n < 8 && !clear(x, y, 1.5)); put(slot, gen, type, d, a, t, c);
    }
    return { items, cover, done, seed,
      gone(key, t) { if (done.has(key)) return null; done.add(key); const i = items.findIndex(q => q.key === key), slot = key % 32, gen = Math.floor(key / 32), o = lost.get(slot); if (!o || o.gen <= gen) lost.set(slot, { gen: gen + 1, t }); return i < 0 ? null : items.splice(i, 1)[0]; },
      away(q, t) { const i = items.indexOf(q); if (i < 0) return; items.splice(i, 1); lost.set(q.slot, { gen: q.gen + 1, t: t - BACK * .5 }); }, // no room for it here
      // where the player is, and what he lacks (only when he plays alone: then the map helps him)
      tick(p, t, k, hand) {
        me = p; for (const [slot, o] of lost) if (t - o.t > BACK) { lost.delete(slot); again(slot, o.gen, t, shared || !k ? null : wants(k, hand)); }
        for (const q of items) { if (!q.born) q.born = t; q.d = Math.hypot(q.x - p.x, q.y - p.y); if (!shared && q.d > 17) q.away = 1; } for (const q of cover) q.d = Math.hypot(q.x - p.x, q.y - p.y);
        if (shared) return; const i = items.findIndex(q => q.away); if (i >= 0) { const q = items.splice(i, 1)[0]; again(q.slot, q.gen + 1, t, wants(k, hand)); } // he walked away: the things come after him
        for (let j = 0; j < cover.length; j++) { const q = cover[j]; if (q.i != null && (q.d > 19 || (q.dead && t - q.dead > BACK))) { let n = 0, d, a, x, y; do { d = 5.5 + 5 * rnd(seed, j * 5 + 1, q.gen * 7 + n); a = TAU * rnd(seed, j * 5 + 2, q.gen * 7 + n); x = p.x + Math.sin(a) * d; y = p.y + Math.cos(a) * d; } while (++n < 9 && !clear(x, y, 1.2)); const c = stand(q.i, q.gen + 1, d, a, p); c.up = t; cover[j] = c; } }
      },
      sweep(t) { for (let j = cover.length - 1; j >= 0; j--) { const q = cover[j]; if (q.end && t > q.end && !q.dead) q.dead = t; if (q.dead && q.i == null && t - q.dead > 2200) cover.splice(j, 1); } }
    };
  }
  function wants(k, hand) { const l = LATER.map(q => [...q]), add = (n, w) => { const q = l.find(e => e[0] === n); if (q) q[1] = w; else l.push([n, w]); }, low = k.spare[hand] < GUNS[hand].mag; add('ammo', low ? 60 : 32); if (!k.med) add('med', 26); if (!k.wall) add('wall', 14); if (k.level < 3) add('bag' + (k.level + 1), 26); for (const g of k.guns) if (g) add('g' + g, 1); return l; }

  /* ---------- lines of fire ---------- */
  /* The first cover on the way from a (x, y, h) along v (x, y, up) within max metres: { c, t, at, n } or null.
     at: the spot in the cover's own metres (across, height, depth), n: the side that was hit */
  function block(cover, a, v, max) {
    let best = null; for (const c of cover) {
      if (c.dead || c.wait) continue; const [w, h, d] = SIZE[c.kind], s = Math.sin(c.r), k = Math.cos(c.r), x = a.x - c.x - (c.ox || 0), y = a.y - c.y - (c.oy || 0), o = [x * k + y * s, a.h, x * s - y * k], u = [v.x * k + v.y * s, v.z, v.x * s - v.y * k], lo = [-w / 2, 0, -d / 2], hi = [w / 2, h, d / 2]; let t0 = 0, t1 = best ? best.t : max, side = '';
      for (let i = 0; i < 3 && t0 < t1; i++) { if (Math.abs(u[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 1e9; continue; } let p = (lo[i] - o[i]) / u[i], q = (hi[i] - o[i]) / u[i], n = ['l', 'd', 'b'][i]; if (p > q) { [p, q] = [q, p]; n = ['r', 'u', 'f'][i]; } if (p > t0) { t0 = p; side = n; } t1 = Math.min(t1, q); }
      if (t0 < t1 && side && t0 < max) best = { c, t: t0, at: [0, 1, 2].map(i => o[i] + u[i] * t0), n: side === 'd' ? 'u' : side };
    } return best;
  }
  return { SIZE, HARD, MAIN, MAGS, CAP, NAME, BACK, kit, take, bigs, field, block, rnd, wrap, set guns(g) { GUNS = g; } };
})();
if (typeof module !== 'undefined') module.exports = Loot;
