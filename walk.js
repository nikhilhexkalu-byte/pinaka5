'use strict';
/* Where has the player walked? The direction sensor only says where the phone points. This file watches the ground in the camera picture:
   the phone is about EYE metres above it, and the sensor says how every pixel looks down on it, so each spot of the ground has a known
   place in metres. When the player walks, the pattern of the ground slides by exactly as much as he moved. Old pictures of the ground
   are kept, so that a player who comes back finds himself at the old place again. If the ground shows nothing (dark, plain, covered),
   his steps are counted instead. World axes: east, north, up, as in sense.js. Place: metres east and north of the start. */
const Walk = (() => {
  const EYE = 1.4, LONG = 256, LEVELS = 3, MAXP = 420, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { sin, cos, hypot, abs, sqrt } = Math;
  let pos = [0, 0], vel = [0, 0], seenAt = -1e9, keys = [], key = null, good = 0, last = -1e9, info = { q: 0, n: 0, by: '' };
  let felt = 0, slow = 0, quick = 0, up = false, stepAt = -1e9, row = 0, stepGap = 550, stride = .68, course = 0; // steps: felt: when the motion sensor last spoke, row: steps in one go, stride: metres per step, course: walking direction seen from the view direction

  /* ---------- pictures: brightness is taken out, so that only the pattern counts ---------- */
  let S = null; // integral pictures, kept between calls
  function clean(g, w, h) { // g: grey bytes. Each pixel minus the mean of its surroundings, divided by their contrast
    const W = w + 1, R = Math.max(3, Math.round(Math.max(w, h) / 36)), o = new Float32Array(w * h); if (!S || S.a.length !== W * (h + 1)) S = { a: new Float64Array(W * (h + 1)), b: new Float64Array(W * (h + 1)) }; const { a, b } = S;
    for (let y = 0, i = 0; y < h; y++) { let p = 0, q = 0; for (let x = 0; x < w; x++, i++) { const v = g[i]; p += v; q += v * v; const k = (y + 1) * W + x + 1; a[k] = a[k - W] + p; b[k] = b[k - W] + q; } }
    for (let y = 0, i = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1); for (let x = 0; x < w; x++, i++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), n = (x1 - x0) * (y1 - y0), k = y1 * W, l = y0 * W, m = (a[k + x1] - a[k + x0] - a[l + x1] + a[l + x0]) / n, s = (b[k + x1] - b[k + x0] - b[l + x1] + b[l + x0]) / n - m * m; o[i] = (g[i] - m) / (sqrt(Math.max(0, s)) + 5); } }
    return o;
  }
  function half(a, w, h) { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * 2 * w + x * 2; o[y * W + x] = (a[k] + a[k + 1] + a[k + w] + a[k + w + 1]) / 4; } return o; }
  function picture(g, w, h, F, A) { const l = [{ a: clean(g, w, h), w, h, F }]; for (let i = 1; i < LEVELS; i++) { const p = l[i - 1]; l.push({ a: half(p.a, p.w, p.h), w: p.w >> 1, h: p.h >> 1, F: p.F / 2 }); } return { l, A }; }
  const read = (p, x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * p.w + i, a = p.a; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + p.w] * (1 - u) + a[k + p.w + 1] * u) * v; };

  /* ---------- a picture of the ground to compare the next ones with ---------- */
  function makeKey(P, at) {
    const p = P.l[0], { w, h, F } = p, { f, r, u } = P.A, C = Math.max(8, Math.round(w / 14)), best = new Map();
    for (let y = 3; y < h - 3; y += 2) for (let x = 3; x < w - 3; x += 2) {
      const X = (x + .5 - w / 2) / F, Y = (y + .5 - h / 2) / F, z = f[2] + r[2] * X - u[2] * Y, l = sqrt(1 + X * X + Y * Y), dn = -z / l; if (dn < .13 || dn > .9) continue; // 7.5 to 64 degrees below the horizon
      const k = y * w + x, a = p.a, gx = a[k + 1] - a[k - 1], gy = a[k + w] - a[k - w], s = gx * gx + gy * gy; if (s < .12) continue;
      const c = ((y / C) | 0) * 64 + ((x / C) | 0), e = best.get(c); if (!e) best.set(c, [[s, x, y]]); else if (e.length < 3) { e.push([s, x, y]); e.sort((m, n) => n[0] - m[0]); } else if (s > e[2][0]) { e[2] = [s, x, y]; e.sort((m, n) => n[0] - m[0]); }
    }
    let L = [...best.values()].flat(); if (L.length > MAXP) { L.sort((m, n) => n[0] - m[0]); L.length = MAXP; } const n = L.length, X = new Float32Array(n * 2), T = P.l.map(() => new Float32Array(n));
    L.forEach(([, x, y], i) => { const a = (x + .5 - w / 2) / F, b = (y + .5 - h / 2) / F, v = [0, 1, 2].map(j => f[j] + r[j] * a - u[j] * b), k = -EYE / v[2]; X[i * 2] = v[0] * k; X[i * 2 + 1] = v[1] * k; P.l.forEach((q, m) => { const s = 2 ** m; T[m][i] = read(q, clamp((x + .5) / s - .5, 0, q.w - 1.01), clamp((y + .5) / s - .5, 0, q.h - 1.01)); }); });
    return { at: [...at], n, X, T, A: P.A, t: 0 };
  }

  /* ---------- how far has the ground slid? ---------- */
  // Five unknowns: the move east and north, and a small error of the sensor about its three axes. d, e: first guess and result
  const M = new Float64Array(25), B = new Float64Array(5);
  function solve() { // Gauss with the small symmetric system M x = B
    for (let c = 0; c < 5; c++) { let p = M[c * 6]; if (abs(p) < 1e-9) return false; for (let r = c + 1; r < 5; r++) { const f = M[r * 5 + c] / p; if (!f) continue; for (let k = c; k < 5; k++) M[r * 5 + k] -= f * M[c * 5 + k]; B[r] -= f * B[c]; } }
    for (let r = 4; r >= 0; r--) { let s = B[r]; for (let k = r + 1; k < 5; k++) s -= M[r * 5 + k] * B[k]; B[r] = s / M[r * 6]; } return true;
  }
  function slide(K, P, level, turns, d, e, pd, sd, se) { // pd, sd: where the move is expected and how sure; se: how wrong the sensor may be (radians)
    const p = P.l[level], { w, h, F } = p, { f, r, u } = P.A, T = K.T[level], cut = .9;
    for (let it = 0; it < turns; it++) {
      M.fill(0); B.fill(0); let n = 0;
      for (let i = 0; i < K.n; i++) {
        const x = K.X[i * 2] - d[0], y = K.X[i * 2 + 1] - d[1]; let a = x * r[0] + y * r[1] - EYE * r[2], b = x * u[0] + y * u[1] - EYE * u[2], c = x * f[0] + y * f[1] - EYE * f[2]; const a0 = a, b0 = b, c0 = c; a += -e[1] * c0 - e[2] * b0; b += e[2] * a0 + e[0] * c0; c += -e[0] * b0 + e[1] * a0; if (c < .3) continue;
        const X = F * a / c + w / 2 - .5, Y = -F * b / c + h / 2 - .5; if (X < 1.5 || Y < 1.5 || X > w - 3 || Y > h - 3) continue;
        const v = read(p, X, Y), g = v - T[i], gx = (read(p, X + 1, Y) - read(p, X - 1, Y)) / 2, gy = (read(p, X, Y + 1) - read(p, X, Y - 1)) / 2, q = abs(g) / cut; if (q >= 1) continue; const k = (1 - q * q) ** 2; n++;
        const s = F / c / c, X1 = gx * s, Y1 = -gy * s, J0 = X1 * (-r[0] * c + a * f[0]) + Y1 * (-u[0] * c + b * f[0]), J1 = X1 * (-r[1] * c + a * f[1]) + Y1 * (-u[1] * c + b * f[1]); // how the brightness changes with each unknown
        const J2 = X1 * (a * b) + Y1 * (c * c + b * b), J3 = X1 * (-c * c - a * a) + Y1 * (-a * b), J4 = X1 * (-b * c) + Y1 * (a * c), J = [J0, J1, J2, J3, J4];
        for (let m = 0; m < 5; m++) { const z = k * J[m]; B[m] -= z * g; for (let o = m; o < 5; o++) M[m * 5 + o] += z * J[o]; }
      }
      if (n < 30) return false; const noise = .12, pr = noise / (sd * sd), ps = noise / (se * se);
      for (let m = 0; m < 5; m++) for (let o = 0; o < m; o++) M[m * 5 + o] = M[o * 5 + m]; for (let m = 0; m < 2; m++) { M[m * 6] += pr; B[m] -= pr * (d[m] - pd[m]); } for (let m = 2; m < 5; m++) { M[m * 6] += ps; B[m] -= ps * e[m - 2]; }
      if (!solve()) return false; const big = hypot(B[0], B[1]), lim = .35, s = big > lim ? lim / big : 1; d[0] += B[0] * s; d[1] += B[1] * s; for (let m = 0; m < 3; m++) e[m] += clamp(B[m + 2], -.03, .03); if (big < .002) break;
    }
    return true;
  }
  function judge(K, P, d, e) { // how well do both pictures of the ground agree, and how much of the old one is still in view?
    const p = P.l[1], { w, h, F } = p, { f, r, u } = P.A, T = K.T[1]; let n = 0, st = 0, si = 0, sx = 0;
    for (let i = 0; i < K.n; i++) { const x = K.X[i * 2] - d[0], y = K.X[i * 2 + 1] - d[1]; let a = x * r[0] + y * r[1] - EYE * r[2], b = x * u[0] + y * u[1] - EYE * u[2], c = x * f[0] + y * f[1] - EYE * f[2]; const a0 = a, b0 = b, c0 = c; a += -e[1] * c0 - e[2] * b0; b += e[2] * a0 + e[0] * c0; c += -e[0] * b0 + e[1] * a0; if (c < .3) continue;
      const X = F * a / c + w / 2 - .5, Y = -F * b / c + h / 2 - .5; if (X < 1 || Y < 1 || X > w - 2.5 || Y > h - 2.5) continue; const v = read(p, X, Y), t = T[i]; n++; st += t * t; si += v * v; sx += t * v; }
    return { q: n > 30 ? sx / (sqrt(st * si) + 1e-6) : 0, n, share: n / Math.max(1, K.n) };
  }

  /* ---------- steps ---------- */
  // a: strength of the acceleration with gravity (m/s2). A step is one clear swing up and down again.
  function shake(a, t) {
    const dt = clamp((t - felt) / 1000, .001, .2), first = t - felt > 1000; felt = t; if (first) { slow = quick = a; return; } slow += (a - slow) * (1 - Math.exp(-dt * 1.6)); quick += (a - quick) * (1 - Math.exp(-dt * 26)); const v = quick - slow;
    if (!up && v > .75 && t - stepAt > 270) { up = true; if (t - stepAt < 1000) { stepGap += (t - stepAt - stepGap) * .4; row++; } else { stepGap = 550; row = 1; } stepAt = t; } else if (up && v < -.25) up = false;
  }
  const walking = t => row > 2 && t - stepAt < Math.max(650, stepGap * 1.35), stepper = t => t - felt < 700; // stepper: is there a motion sensor at all?

  /* Has this piece of ground been seen before? The older picture has gathered less error, so the place is taken from it. */
  function recall(P, attempt) {
    let best = null; const f = P.A.f, now = key ? key.c : 1e9;
    for (const K of keys) { if (K === key || K.c > now - 4 || hypot(pos[0] - K.at[0], pos[1] - K.at[1]) > .9 || K.A.f[0] * f[0] + K.A.f[1] * f[1] + K.A.f[2] * f[2] < .8 || (best && K.c >= best.c)) continue; if (judge(K, P, [pos[0] - K.at[0], pos[1] - K.at[1]], [0, 0, 0]).share > .62) best = K; }
    if (!best) return null; const r = attempt(best, .12, pos); return r && r.q > .72 && r.share > .6 && r.n > 80 && hypot(r.d[0] - pos[0] + best.at[0], r.d[1] - pos[1] + best.at[1]) < .35 ? { ...r, K: best } : null;
  }

  /* One picture. g: grey bytes, w x h, F: focal length in its pixels, A: axes of the phone when it was taken, t: ms, spin: how fast the phone turns (radians per second) */
  function feed(g, w, h, F, A, t, spin = 0) {
    const P = picture(g, w, h, F, A), dt = last < 0 ? .05 : clamp((t - last) / 1000, .01, .5), look = Math.atan2(A.f[0], A.f[1]); last = t; const se = .004 + spin * .02;
    // standing (no steps for a second): expect no move
    const calm = stepper(t) && !walking(t) && t - stepAt > 900 ? .35 : 1, guess = [pos[0] + vel[0] * dt * calm, pos[1] + vel[1] * dt * calm]; let done = false, was = [...pos]; const lost = clamp((t - seenAt) / 1000 - dt, 0, 3);
    const attempt = (K, near, from = guess) => { // near: how far the guess may be off
      const pd = [from[0] - K.at[0], from[1] - K.at[1]], d = [...pd], e = [0, 0, 0]; if (!slide(K, P, 2, 8, d, e, pd, near, se) || !slide(K, P, 1, 6, d, e, pd, near, se) || !slide(K, P, 0, 4, d, e, pd, near, se)) return null; const j = judge(K, P, d, e); return { d, e, ...j };
    };
    const near = calm < 1 ? .018 + 2 * dt * dt + .05 * lost : Math.min(.5, .025 + 4 * dt * dt + .3 * lost); // nobody changes his speed at once
    if (key) { const r = attempt(key, near); if (r && r.q > .5 && hypot(r.d[0] - (guess[0] - key.at[0]), r.d[1] - (guess[1] - key.at[1])) < near * 4) { seenAt = t; pos = [key.at[0] + r.d[0], key.at[1] + r.d[1]]; info = { q: r.q, n: r.n, by: 'ground', share: r.share, e: r.e }; done = true; good = Math.min(9, good + 1); } else info = { q: r?.q || 0, n: r?.n || 0, by: 'lost', share: r?.share || 0 }; }
    if (done) { const a = clamp(dt / .25, 0, 1), v = [(pos[0] - was[0]) / dt, (pos[1] - was[1]) / dt], s = hypot(...v), m = s > 3 ? 3 / s : 1; vel = vel.map((o, i) => o + (v[i] * m - o) * a); } else { good = 0; const v = stepper(t) ? walking(t) ? stride / stepGap * 1000 : 0 : null; if (v == null) vel = vel.map(q => q * Math.exp(-dt * 3)); else { const a = 1 - Math.exp(-dt * 6), c = look + course; vel = [vel[0] + (sin(c) * v - vel[0]) * a, vel[1] + (cos(c) * v - vel[1]) * a]; if (v) info.by = 'steps'; } pos = [pos[0] + vel[0] * dt, pos[1] + vel[1] * dt]; }
    const speed = hypot(...vel); if (done && stepper(t)) { // the ground teaches how long his steps are and where they go
      if (walking(t) && good > 5 && speed > .5) { stride = clamp(stride + (speed * stepGap / 1000 - stride) * dt * .4, .4, .95); const o = Math.atan2(vel[0], vel[1]) - look - course; course += (o - 6.28319 * Math.round(o / 6.28319)) * dt * 1.2; }
      if (!walking(t) && t - stepAt > 1100 && speed > .9) { key = null; vel = [0, 0]; done = false; info.by = 'odd'; } // fast without a single step: a wrong match
    }
    if (!key || !done || info.share < .55 || hypot(pos[0] - key.at[0], pos[1] - key.at[1]) > .7) {
      const old = recall(P, attempt); if (old) { key = old.K; pos = [key.at[0] + old.d[0], key.at[1] + old.d[1]]; info = { q: old.q, n: old.n, by: 'known', share: old.share }; seenAt = t; }
      else { const k = makeKey(P, pos); if (k.n >= 60) { k.c = done && key ? key.c + 1 : key ? key.c + 9 : 0; key = k; keys.push(k); if (keys.length > 70) keys.splice(1, 1); } else if (!done) key = null; }
    }
    return pos;
  }
  return { EYE, LONG, feed, shake,
    at(t) { const d = clamp((t - last) / 1000, 0, .22); return [pos[0] + vel[0] * d, pos[1] + vel[1] * d]; }, get seen() { return seenAt; }, get speed() { return hypot(...vel); }, get pos() { return pos; }, get info() { return info; }, get key() { return key; }, get steps() { return { at: stepAt, gap: stepGap, stride, course }; }, reset() { pos = [0, 0]; vel = [0, 0]; key = null; keys = []; good = 0; last = seenAt = -1e9; course = 0; } };
})();
if (typeof module !== 'undefined') module.exports = Walk;
