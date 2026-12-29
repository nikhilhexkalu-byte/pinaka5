'use strict';
/* Who is standing in the crosshair? The camera only knows "a person". This file works out which player it is from
   what every phone in the room reports: where each phone points, whom it sees and how far away that person looks.
   Angles are radians, clockwise from the room's shared zero direction. Places are metres around this phone. */
const Fuse = (() => {
  const TAU = Math.PI * 2, DEG = Math.PI / 180, sq = x => x * x, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = a => a - TAU * Math.round(a / TAU), spot = (az, d) => [d * Math.sin(az), d * Math.cos(az)];
  const I0 = k => { let s = 1, t = 1; for (let i = 1; i < 14; i++) { t *= sq(k / 2 / i); s += t; } return s; };

  /* ---------- from the body outline ---------- */
  const ok = (k, i, c = .3) => k[i] && k[i][2] > c, mid = (k, a, b) => [(k[a][0] + k[b][0]) / 2, (k[a][1] + k[b][1]) / 2], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Pinhole camera: a body part of known size that looks p pixels long is focal * size / p metres away.
  // Bending or crouching only makes a part look shorter (= farther), so the nearest answer is the honest one.
  function distance(k, focal) {
    if (!ok(k, 5) || !ok(k, 6)) return null;
    const s = mid(k, 5, 6), c = [];
    if (ok(k, 11) && ok(k, 12)) c.push(.50 / gap(s, mid(k, 11, 12)));
    if (ok(k, 15, .35) && ok(k, 16, .35) && ok(k, 0)) c.push(1.45 / gap(k[0], mid(k, 15, 16)));
    if (!c.length) c.push(.36 / gap(k[5], k[6]));
    return clamp(focal * Math.min(...c), .5, 80);
  }
  // How far the chest is turned away from us: shoulders look narrower with the cosine of the turn. + = towards image right.
  function facing(k) {
    if (!ok(k, 5) || !ok(k, 6) || !ok(k, 11) || !ok(k, 12)) return null;
    const s = mid(k, 5, 6), t = gap(s, mid(k, 11, 12)); if (t < 6) return null;
    const c = clamp((k[5][0] - k[6][0]) / t / .72, -1, 1), nose = ok(k, 0, .35) ? k[0][0] - s[0] : 0;
    return { phi: Math.acos(c) * (nose < 0 ? -1 : 1), w: nose ? 1 : .7 };
  }

  /* ---------- where everyone stands: weighted least squares over all sightings of all phones ---------- */
  function invert(A) {
    const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => i === j ? 1 : 0)]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f) for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(r => r.slice(n));
  }
  // links: { a, b, az, d, s } = phone a saw player b at bearing az and distance d, give or take s metres
  function locate(me, links) {
    const near = new Set([me]);
    for (let grew = true; grew;) { grew = false; for (const l of links) if (near.has(l.a) !== near.has(l.b)) { near.add(l.a); near.add(l.b); grew = true; } }
    near.delete(me); const ids = [...near], ix = new Map(ids.map((id, i) => [id, i])), n = ids.length, out = new Map(); if (!n) return out;
    const use = links.filter(l => (l.a === me || ix.has(l.a)) && (l.b === me || ix.has(l.b)) && l.a !== l.b).map(l => ({ ...l, v: spot(l.az, l.d), k: 1 }));
    for (let pass = 0; pass < 4; pass++) {
      const A = ids.map(() => ids.map(() => 0)), b = ids.map(() => [0, 0]);
      for (const l of use) {
        const w = l.k / sq(l.s), i = ix.get(l.a), j = ix.get(l.b);
        if (j !== undefined) { A[j][j] += w; b[j][0] += w * l.v[0]; b[j][1] += w * l.v[1]; }
        if (i !== undefined) { A[i][i] += w; b[i][0] -= w * l.v[0]; b[i][1] -= w * l.v[1]; }
        if (i !== undefined && j !== undefined) { A[i][j] -= w; A[j][i] -= w; }
      }
      const V = invert(A); if (!V) return out;
      ids.forEach((id, i) => { let x = 0, y = 0; for (let j = 0; j < n; j++) { x += V[i][j] * b[j][0]; y += V[i][j] * b[j][1]; } out.set(id, { x, y, s: Math.sqrt(Math.max(1e-4, V[i][i])) }); });
      // A sighting that disagrees with all the others gets less say in the next pass.
      const P = id => id === me ? { x: 0, y: 0 } : out.get(id);
      for (const l of use) { const p = P(l.a), q = P(l.b), e = Math.hypot(q.x - p.x - l.v[0], q.y - p.y - l.v[1]) / l.s; l.k = e < 1.5 ? 1 : sq(1.5 / e); }
    }
    return out;
  }

  /* ---------- one phone's opinion about the person it sees ---------- */
  const NEAR = { red: ['orange', 'purple'], orange: ['red', 'yellow'], yellow: ['orange', 'green'], green: ['yellow'], blue: ['purple'], purple: ['blue', 'red'] };
  const NONE = '-';
  // area: m2 a player may stand in. face: how closely chest and phone point the same way. gain, keep: weight of new and old frames. sure, lead: when to commit to a name.
  const cfg = { area: 700, face: 2.5, gain: .5, first: .8, keep: .72, sure: .66, lead: 2.5, pub: .6, back: .65 };
  // z: { az, s, d, col, face, like } with az null while this phone's direction is unknown.
  // like: { id: proof } how well the clothes in view fit the players who were set in the lobby (mark.js); it replaces the shirt colour they typed in
  // list: [{ id, col, az, s, see: [{ id, p, az, d, age }] }], pos: result of locate()
  function score(me, z, list, pos) {
    const L = {}, A = Math.log(cfg.area), norm = I0(cfg.face), any = Math.log(z.col ? .17 : .4); // any: how often a passer-by shows this colour
    for (const j of list) {
      const other = !NEAR[j.col];
      const fit = z.like?.[j.id]; // other clothes speak louder than the right place: a stranger may well stand next to a player
      let l = fit != null ? fit < 0 ? fit * 1.8 : fit : Math.log(z.col ? other ? .12 : z.col === j.col ? .78 : NEAR[z.col].includes(j.col) ? .08 : .025 : other ? .8 : .3) - any;
      if (z.az != null) {
        const p = pos.get(j.id);
        if (p) { const [x, y] = spot(z.az, z.d), S = sq(p.s) + sq(.16 * z.d) + sq(z.d * z.s) + .1; l += Math.max(-9, -(sq(x - p.x) + sq(y - p.y)) / 2 / S) - Math.log(TAU * S); } else l -= A;
        if (z.face && j.az != null) l += z.face.w * Math.log(.85 * Math.exp(cfg.face * Math.cos(wrap(z.az + Math.PI - z.face.phi - j.az))) / norm + .15);
        // Does that phone see somebody in my direction, at the same distance? Two phones that look at each other differ by exactly half a turn.
        // How likely the person in view is to be looking back depends on whether the chest is turned to us.
        const y = j.see.find(q => q.age < 900 && q.az != null);
        if (y && j.az != null) {
          const back = (y.id && y.id !== me ? .3 : 1) * (.08 + cfg.back * Math.max(0, z.face ? Math.cos(z.face.phi) : .5));
          const s = Math.hypot(6 * DEG, z.s, j.s || 0, y.age / 1000 * 8 * DEG), a = wrap(y.az + Math.PI - z.az) / s, b = Math.log(y.d / z.d) / .3;
          l += Math.log(back * Math.exp(-(a * a + b * b) / 2) / (TAU * s * .3) * TAU * 1.6 + 1 - back);
        }
      } else l -= A;
      L[j.id] = l;
    }
    if (list.length) L[NONE] = Math.log(z.like ? .2 : .05) - A; // somebody who is not playing
    return L;
  }
  function softmax(L) { const ids = Object.keys(L), m = Math.max(...ids.map(i => L[i])), e = ids.map(i => Math.exp(L[i] - m)), t = e.reduce((a, b) => a + b, 0); return Object.fromEntries(ids.map((i, n) => [i, e[n] / t])); }

  /* The running state of one phone. `frame` = { off, s }: add off to the sensor's own angle to get the shared angle; null = unknown. */
  function brain(me) {
    let B = null, was = null, fix = 0, fixS = null, mine = new Map(), older = new Map(), look = 0, last = null, votes = 0; // look: number of the current uninterrupted view of one person
    const self = {
      get fix() { return fix; }, get mine() { return mine; },
      reset() { B = was = last = null; mine = new Map(); older = new Map(); },
      reframe() { fix = 0; fixS = null; votes = 0; self.reset(); },
      // shared direction of a sensor angle, with its doubt
      shared(az, frame) { return az == null ? { az: null, s: null } : frame ? { az: wrap(az + frame.off + fix), s: fixS ?? frame.s } : fixS != null ? { az: wrap(az + fix), s: fixS } : { az: null, s: null }; },
      links(players, now, fresh) { // fresh: leave out what this phone concluded during the current view, or it would confirm itself
        const out = [], add = (a, s0, q) => { if (q.az == null || !q.id || q.id === NONE || q.id === a || q.age > 6000 || q.p < cfg.pub) return; const s = Math.sqrt(sq(.16 * q.d) + sq(q.d * Math.hypot(s0 ?? .4, 2 * DEG)) + sq(q.age / 1000 * 1.1) + .08) / Math.sqrt(q.p); out.push({ a, b: q.id, az: q.az, d: q.d, s }); };
        mine.forEach((q, id) => { if (fresh && q.look === look) q = older.get(id); if (q) add(me, q.s, { ...q, id, age: now - q.t }); }); for (const j of players) for (const q of j.see) if (!(fresh && q.id === me && q.age < 900)) add(j.id, j.s, q); return out;
      },
      where(players, now) { return locate(me, self.links(players, now)); },
      // z: { raw, d, col, face }, players as in score(), only those still in the match in `alive`
      see(now, z, frame, players, alive) {
        const f = self.shared(z.raw, frame), q = { ...z, az: f.az, s: f.s == null ? null : Math.hypot(f.s, 1.5 * DEG) };
        // Same person as a moment ago? Then add this frame's evidence to what we knew, with old evidence fading.
        const same = was && now - was.t < 700 && (z.raw == null || was.raw == null || Math.abs(wrap(z.raw - was.raw)) < 10 * DEG + 1.2 / z.d) && Math.abs(Math.log(z.d / was.d)) < .4; if (!same) look++;
        const pos = locate(me, self.links(players, now, true)), L = score(me, q, players.filter(j => alive.has(j.id)), pos);
        const keep = same ? Math.pow(cfg.keep, clamp((now - was.t) / 90, .3, 4)) : 0, N = {}; for (const id in L) N[id] = (B && id in B ? B[id] * keep : 0) + L[id] * (same ? cfg.gain : cfg.first);
        const top = Math.max(...Object.values(N), -1e9); for (const id in N) N[id] = Math.max(N[id] - top, -14); B = N; was = { t: now, raw: z.raw, d: z.d };
        const P = softmax(N), r = Object.entries(P).sort((a, b) => b[1] - a[1]), [id, p] = r[0] || [NONE, 0], second = r[1]?.[1] || 0, sure = id !== NONE && p >= cfg.sure && p >= cfg.lead * second;
        last = { id: sure ? id : '', p, az: f.az, d: z.d, t: now, s: f.s }; if (sure) { const o = mine.get(id); if (o && o.look !== look) older.set(id, o); mine.set(id, { az: f.az, d: z.d, t: now, s: f.s, p, look }); }
        self.align(z, f, frame, players, sure && p > .85 ? id : null);
        return { id: sure ? id : null, p, best: id, P, pos, az: f.az, d: z.d };
      },
      lose() { B = was = last = null; },
      // Two phones that look at each other correct each other's compass: the bearings must differ by exactly half a turn.
      align(z, f, frame, players, id) {
        const j = players.find(q => q.id === id), y = j?.see.find(q => q.age < 500); if (z.raw == null || !j || !y || y.az == null || j.s == null || (y.id && y.id !== me) || Math.abs(Math.log(y.d / z.d)) > .45) return;
        if (f.az == null) { if (z.face && Math.abs(z.face.phi) > 60 * DEG) return; const o = wrap(y.az + Math.PI - z.raw); votes = votes && Math.abs(wrap(o - fix)) < 12 * DEG ? votes + 1 : 1; fix = votes === 1 ? o : wrap(fix + wrap(o - fix) / votes); if (votes >= 5) fixS = Math.hypot(j.s, 7 * DEG); return; }
        const e = wrap(y.az + Math.PI - f.az), s = f.s, m = Math.hypot(j.s, 5 * DEG); if (Math.abs(e) > 3 * Math.hypot(s, m)) return;
        const g = sq(s) / (sq(s) + sq(m)) * .12; fix = wrap(fix + g * e); fixS = Math.max(3.5 * DEG, s * Math.sqrt(1 - g));
      },
      // what this phone tells the room: the person in view first, then the last place of everyone it has recognised
      report(now) { const out = []; if (last && now - last.t < 700) out.push(last); mine.forEach((q, id) => { if (now - q.t > 6000) mine.delete(id); else if (id !== last?.id || now - last.t >= 700) out.push({ id, ...q }); }); return out.filter(q => q.az != null || q === last).slice(0, 6); }
    };
    return self;
  }
  return { cfg, brain, locate, score, softmax, distance, facing, wrap, spot, DEG, NONE };
})();
if (typeof module !== 'undefined') module.exports = Fuse;
