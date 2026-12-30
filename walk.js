'use strict';
/* Where has the player walked, how high does he hold the phone, and how is it really turned?
   Two things are watched in every camera picture. (1) The ground: the phone is about EYE metres above it and the direction sensor says how it is
   turned, so each spot of the ground has a known place in metres. When the player walks, the pattern slides by exactly as much as he moved.
   (2) Pins: small corners anywhere, on furniture, walls or tiles. Each gets a place in the world; how far away it is becomes clear while the
   player moves. They help where the ground is plain, and they notice when a floor with a regular pattern is matched one tile too far.
   (3) Between two pictures, and when a picture is blurred or shows nothing, the motion sensor of the phone carries the place on. After about a
   second without a picture his steps are counted instead. World axes: east, north, up, as in sense.js; metres from the start. */
const Walk = (() => {
  const EYE = 1.4, LONG = 320, LEVELS = 3, MAXP = 360, MAXPIN = 130, HALF = 3, SIDE = HALF * 2 + 1, AREA = SIDE * SIDE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { sin, cos, hypot, abs, sqrt } = Math;
  let pos = [0, 0, EYE], vel = [0, 0, 0], seenAt = -1e9, keys = [], key = null, good = 0, last = -1, info = { q: 0, n: 0, by: '' }, pins = [], rest = [], id = 0, bias = 0, off = [0, 0, 0], frames = 0; // pins: in view. rest: known places that are out of view. bias: how far the compass has drifted. off: error of the sensor in this picture
  let home = null, odd = 0; // home: where a picture last knew the place for sure. odd: how often the motion sensor was wrong lately
  let felt = 0, slow = 0, quick = 0, up = false, stepAt = -1e9, row = 0, stepGap = 550, stride = .68, course = 0;

  /* ---------- the motion sensor carries the place from one picture to the next, and through a gap when a picture shows nothing ---------- */
  // For each axis: place, speed, error of the sensor. How sure they are is the same for east and north (PH) and different for the height (PV): [pp, ps, pe, ss, se, ee]
  const P0 = () => [1e-4, 0, 0, .5, 0, .02], IM = []; let PH = P0(), PV = P0(), err = [0, 0, 0], quiet = 1, moves = false; // IM: the last second of the sensor. quiet: how little the phone is moved (m/s2). moves: is there a sensor at all?
  function push(a, t) { // a: how the phone gains speed, metres per second squared, east, north, up, without gravity
    if (!a.every(isFinite) || hypot(...a) > 60) return; IM.push([t, ...a]); while (IM.length > 160 || (IM.length > 2 && IM[0][0] < t - 1500)) IM.shift(); quiet += (hypot(a[0] * trust - err[0], a[1] * trust - err[1], a[2] * trust - err[2]) - quiet) * .06; }
  function carry(t0, t1, used = true) { // from t0 to t1 (ms): what the sensor adds to speed and place. null without a sensor
    const n = IM.length; if (n < 3 || IM[n - 1][0] < t1 - 60 || IM[0][0] > t0 + 40) return null; const v = [0, 0, 0], p = [0, 0, 0];
    for (let i = 0; i < n; i++) { const a = i ? (IM[i - 1][0] + IM[i][0]) / 2 : -1e9, b = i < n - 1 ? (IM[i][0] + IM[i + 1][0]) / 2 : 1e12, x = Math.max(a, t0), y = Math.min(b, t1); if (y <= x) continue; const d = (y - x) / 1000; for (let k = 0; k < 3; k++) { const c = IM[i][k + 1] - (used ? err[k] : 0); p[k] += v[k] * d + c * d * d / 2; v[k] += c * d; } } return { v, p }; }
  /* Can the sensor be trusted? Whenever the picture is sure of the way, both are compared: how the speed changed within a fifth of a second. trust: 1 they agree,
     -1 the sensor counts the other way round (phones differ), 0 it says something else and is left out */
  let trust = 1, sum = { v: [0, 0, 0], p: [0, 0, 0] }, seenBy = [], xx = 0, xy = 0, yy = 0;
  function check(im, dt, t, ok) {
    if (!im) return; for (let i = 0; i < 3; i++) { sum.p[i] += sum.v[i] * dt + im.p[i]; sum.v[i] += im.v[i]; } if (!ok) { seenBy = []; return; } seenBy.push({ t, p: [...pos], s: [...sum.p] }); while (seenBy.length > 12 || t - seenBy[0].t > 330) seenBy.shift();
    const c = seenBy[seenBy.length - 1], b = seenBy.find(q => t - q.t < 125), a = seenBy[0]; if (!b || b === c || a === b || t - a.t < 160) return; const r = (c.t - b.t) / (b.t - a.t); let X = 0, Y = 0, x2 = 0; for (let i = 0; i < 3; i++) { const x = c.s[i] - b.s[i] * (1 + r) + a.s[i] * r, y = c.p[i] - b.p[i] * (1 + r) + a.p[i] * r; x2 += x * x; Y += x * y; X += y * y; }
    yy = yy * .99 + Math.min(X, .01); if (yy > .02 && xx < yy * .05) trust = 0; if (x2 < 2e-5 || X > .04) return; xx = xx * .99 + x2; xy = xy * .99 + Y; if (xx > .002) { const k = xy / xx; if (k > .45) trust = 1; else if (k < -.45) { trust = -1; } else if (k < .25 && k > -.25) trust = 0; } }
  function grow(C, d, S) { // time d passes. S: how much the speed may change by itself
    const [pp, ps, pe, ss, se, ee] = C, h = d * d / 2; // place += d speed - h error, speed -= d error
    C[0] = pp + 2 * d * ps - 2 * h * pe + d * d * ss - 2 * d * h * se + h * h * ee + S * d * d * d / 3; C[1] = ps - d * pe + d * ss - d * d * se - h * se + h * d * ee + S * d * d / 2; C[2] = pe + d * se - h * ee; C[3] = ss - 2 * d * se + d * d * ee + S * d; C[4] = se - d * ee; C[5] = Math.min(.03, ee + .002 * d); }
  function shrink(C, R) { // the picture has said where the phone is, good to the root of R. Returns what a surprise does to speed, sensor error and place
    const k = 1 / (C[0] + R), a = C[1] * k, b = C[2] * k, [pp, ps, pe, ss, se, ee] = C; C[0] = pp * R * k; C[1] = ps * R * k; C[2] = pe * R * k; C[3] = ss - a * ps; C[4] = se - a * pe; C[5] = ee - b * pe; return [a, b, pp * k]; }

  let base = EYE, lowAt = 0; const PULL = .5, FOLLOW = .025, GOOD = .66, MINN = 110, GAIN = 1.2, BIAS = .5, KEEP = 3, S0 = q => q.s0 * q.s0; // base: how high he holds the phone when he stands. GOOD, MINN: how well and at how many points the ground must fit

  /* ---------- pictures ---------- */
  let S = null; const kept = [], store = (i, n) => kept[i]?.length === n ? kept[i] : kept[i] = new Float32Array(n); // the same memory for every picture
  function clean(g, w, h) {
    const W = w + 1, R = Math.max(3, Math.round(Math.max(w, h) / 36)), o = store(0, w * h); if (!S || S.a.length !== W * (h + 1)) S = { a: new Float64Array(W * (h + 1)), b: new Float64Array(W * (h + 1)) }; const { a, b } = S;
    for (let y = 0, i = 0; y < h; y++) { let p = 0, q = 0; for (let x = 0; x < w; x++, i++) { const v = g[i]; p += v; q += v * v; const k = (y + 1) * W + x + 1; a[k] = a[k - W] + p; b[k] = b[k - W] + q; } }
    for (let y = 0, i = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1); for (let x = 0; x < w; x++, i++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), n = (x1 - x0) * (y1 - y0), k = y1 * W, l = y0 * W, m = (a[k + x1] - a[k + x0] - a[l + x1] + a[l + x0]) / n, s = (b[k + x1] - b[k + x0] - b[l + x1] + b[l + x0]) / n - m * m; o[i] = (g[i] - m) / (sqrt(Math.max(0, s)) + 5); } }
    return o;
  }
  function half(a, w, h, i) { const W = w >> 1, H = h >> 1, o = store(i, W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * 2 * w + x * 2; o[y * W + x] = (a[k] + a[k + 1] + a[k + w] + a[k + w + 1]) / 4; } return o; }
  function picture(g, w, h, F, A) { const l = [{ a: clean(g, w, h), w, h, F }]; for (let i = 1; i < LEVELS; i++) { const p = l[i - 1]; l.push({ a: half(p.a, p.w, p.h, i), w: p.w >> 1, h: p.h >> 1, F: p.F / 2 }); } return { l, A }; }
  const read = (p, x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * p.w + i, a = p.a; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + p.w] * (1 - u) + a[k + p.w + 1] * u) * v; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function turned(A, e) { // axes of the phone after a small correction e (about its right, up and forward axis)
    const { f, r, u } = A, F = [0, 1, 2].map(i => f[i] - e[0] * u[i] + e[1] * r[i]), lf = hypot(...F); for (let i = 0; i < 3; i++) F[i] /= lf; let R = [0, 1, 2].map(i => r[i] - e[1] * f[i] - e[2] * u[i]); const d = dot(R, F); R = R.map((v, i) => v - d * F[i]); const lr = hypot(...R); R = R.map(v => v / lr);
    return { f: F, r: R, u: [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]] };
  }

  /* ---------- six unknowns: place east, north, height, and the small error of the sensor about its three axes ---------- */
  const M = new Float64Array(36), B = new Float64Array(6), Z = new Float64Array(42);
  function solve(m, b, out) { // Gauss with the small symmetric system m x = b
    for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) Z[i * 7 + j] = m[i * 6 + j]; Z[i * 7 + 6] = b[i]; }
    for (let c = 0; c < 6; c++) { const p = Z[c * 8]; if (abs(p) < 1e-12) return false; for (let r = c + 1; r < 6; r++) { const f = Z[r * 7 + c] / p; if (!f) continue; for (let k = c; k < 7; k++) Z[r * 7 + k] -= f * Z[c * 7 + k]; } }
    for (let r = 5; r >= 0; r--) { let s = Z[r * 7 + 6]; for (let k = r + 1; k < 6; k++) s -= Z[r * 7 + k] * out[k]; out[r] = s / Z[r * 8]; } return true;
  }
  const D = new Float64Array(6);

  /* ---------- the ground ---------- */
  function makeKey(P, at, A, solid) { // solid(x, y): is this pixel known to be something that stands on the ground?
    const p = P.l[0], { w, h, F } = p, { f, r, u } = A, C = Math.max(8, Math.round(w / 14)), best = new Map();
    for (let y = 3; y < h - 3; y += 2) for (let x = 3; x < w - 3; x += 2) {
      const X = (x + .5 - w / 2) / F, Y = (y + .5 - h / 2) / F, z = f[2] + r[2] * X - u[2] * Y, l = sqrt(1 + X * X + Y * Y), dn = -z / l; if (dn < .13 || dn > .97) continue;
      const k = y * w + x, a = p.a, gx = a[k + 1] - a[k - 1], gy = a[k + w] - a[k - w], s = gx * gx + gy * gy; if (s < .12) continue; if (solid && solid(x, y)) continue;
      const c = ((y / C) | 0) * 64 + ((x / C) | 0), e = best.get(c); if (!e) best.set(c, [[s, x, y]]); else if (e.length < 3) { e.push([s, x, y]); e.sort((m, n) => n[0] - m[0]); } else if (s > e[2][0]) { e[2] = [s, x, y]; e.sort((m, n) => n[0] - m[0]); }
    }
    let L = [...best.values()].flat(); if (L.length > MAXP) { L.sort((m, n) => n[0] - m[0]); L.length = MAXP; } const n = L.length, X = new Float32Array(n * 2), T = P.l.map(() => new Float32Array(n));
    L.forEach(([, x, y], i) => { const a = (x + .5 - w / 2) / F, b = (y + .5 - h / 2) / F, v = [0, 1, 2].map(j => f[j] + r[j] * a - u[j] * b), k = -at[2] / v[2]; X[i * 2] = v[0] * k; X[i * 2 + 1] = v[1] * k; P.l.forEach((q, m) => { const s = 2 ** m; T[m][i] = read(q, clamp((x + .5) / s - .5, 0, q.w - 1.01), clamp((y + .5) / s - .5, 0, q.h - 1.01)); }); });
    return { at: [...at], n, X, T, A, t: 0 };
  }
  // add what the ground says to M x = B. K: old picture, d: place seen from the old one (x, y) and height, e: sensor error
  function ground(K, P, A, level, d, e, gain) {
    const p = P.l[level], { w, h, F } = p, { f, r, u } = A, T = K.T[level], cut = .9, H = d[2]; let n = 0;
    for (let i = 0; i < K.n; i++) {
      const x = K.X[i * 2] - d[0], y = K.X[i * 2 + 1] - d[1]; let a = x * r[0] + y * r[1] - H * r[2], b = x * u[0] + y * u[1] - H * u[2], c = x * f[0] + y * f[1] - H * f[2]; const a0 = a, b0 = b, c0 = c; a += -e[1] * c0 - e[2] * b0; b += e[2] * a0 + e[0] * c0; c += -e[0] * b0 + e[1] * a0; if (c < .3) continue;
      const X = F * a / c + w / 2 - .5, Y = -F * b / c + h / 2 - .5; if (X < 1.5 || Y < 1.5 || X > w - 3 || Y > h - 3) continue;
      const v = read(p, X, Y), g = v - T[i], gx = (read(p, X + 1, Y) - read(p, X - 1, Y)) / 2, gy = (read(p, X, Y + 1) - read(p, X, Y - 1)) / 2, q = abs(g) / cut; if (q >= 1) continue; const k = (1 - q * q) ** 2 * gain; n++;
      const s = F / c / c, X1 = gx * s, Y1 = -gy * s;
      D[0] = X1 * (-r[0] * c + a * f[0]) + Y1 * (-u[0] * c + b * f[0]); D[1] = X1 * (-r[1] * c + a * f[1]) + Y1 * (-u[1] * c + b * f[1]); D[2] = X1 * (-r[2] * c + a * f[2]) + Y1 * (-u[2] * c + b * f[2]);
      D[3] = X1 * (a * b) + Y1 * (c * c + b * b); D[4] = X1 * (-c * c - a * a) + Y1 * (-a * b); D[5] = X1 * (-b * c) + Y1 * (a * c);
      for (let m = 0; m < 6; m++) { const z = k * D[m]; B[m] -= z * g; for (let o = m; o < 6; o++) M[m * 6 + o] += z * D[o]; }
    }
    return n;
  }
  function judge(K, P, A, d, e) {
    const p = P.l[1], { w, h, F } = p, { f, r, u } = A, T = K.T[1], H = d[2]; let n = 0, st = 0, si = 0, sx = 0;
    for (let i = 0; i < K.n; i++) { const x = K.X[i * 2] - d[0], y = K.X[i * 2 + 1] - d[1]; let a = x * r[0] + y * r[1] - H * r[2], b = x * u[0] + y * u[1] - H * u[2], c = x * f[0] + y * f[1] - H * f[2]; const a0 = a, b0 = b, c0 = c; a += -e[1] * c0 - e[2] * b0; b += e[2] * a0 + e[0] * c0; c += -e[0] * b0 + e[1] * a0; if (c < .3) continue;
      const X = F * a / c + w / 2 - .5, Y = -F * b / c + h / 2 - .5; if (X < 1 || Y < 1 || X > w - 2.5 || Y > h - 2.5) continue; const v = read(p, X, Y), t = T[i]; n++; st += t * t; si += v * v; sx += t * v; }
    return { q: n > 30 ? sx / (sqrt(st * si) + 1e-6) : 0, n, share: n / Math.max(1, K.n) };
  }

  /* ---------- pins ---------- */
  // place of a pin: where it was first seen from (a), in which direction (v, unit), and the inverse of its distance (q) with its doubt (s)
  function patch(P, x, y) { // the small picture around a pin on two levels, with its slopes: everything the search needs
    const L = []; for (let m = 0; m < 2; m++) { const p = P.l[m], s = 1 << m, X = (x + .5) / s - .5, Y = (y + .5) / s - .5; if (X < HALF + 2 || Y < HALF + 2 || X > p.w - HALF - 3 || Y > p.h - HALF - 3) return null; const t = new Float32Array(AREA); for (let j = 0, i = 0; j < SIDE; j++) for (let k = 0; k < SIDE; k++, i++) t[i] = read(p, X + k - HALF, Y + j - HALF); L.push(t); }
    return L;
  }
  const gxs = new Float32Array(AREA), gys = new Float32Array(AREA);
  /* Where is the pin in this picture? Start at (x, y); G: 2 x 2 matrix that stretches and turns the small picture to how it should look now. */
  function find(P, T, x, y, G, out) {
    for (let m = 1; m >= 0; m--) {
      const p = P.l[m], s = 1 << m, t = T[m], w = p.w, h = p.h; let X = (x + .5) / s - .5, Y = (y + .5) / s - .5; const ex = (abs(G[0]) + abs(G[1])) * HALF + 2, ey = (abs(G[2]) + abs(G[3])) * HALF + 2;
      for (let it = 0; it < 7; it++) {
        if (X < ex || Y < ey || X > w - ex - 1 || Y > h - ey - 1) return 0; let a = 0, b = 0, c = 0, d = 0, e = 0;
        for (let j = -HALF, i = 0; j <= HALF; j++) for (let k = -HALF; k <= HALF; k++, i++) { const u = X + G[0] * k + G[1] * j, v = Y + G[2] * k + G[3] * j, gx = (read(p, u + 1, v) - read(p, u - 1, v)) / 2, gy = (read(p, u, v + 1) - read(p, u, v - 1)) / 2, r = t[i] - read(p, u, v); a += gx * gx; b += gx * gy; c += gy * gy; d += gx * r; e += gy * r; }
        const q = a * c - b * b; if (q < 1e-3) return 0; let dx = (c * d - b * e) / q, dy = (a * e - b * d) / q; const l = hypot(dx, dy); if (l > 2.5) { dx *= 2.5 / l; dy *= 2.5 / l; } X += dx; Y += dy; if (l < .02) break;
      }
      x = (X + .5) * s - .5; y = (Y + .5) * s - .5;
    }
    const p = P.l[0], t = T[0], ex = (abs(G[0]) + abs(G[1])) * HALF + 1.5, ey = (abs(G[2]) + abs(G[3])) * HALF + 1.5; if (x < ex || y < ey || x > p.w - ex - 1 || y > p.h - ey - 1) return 0; let st = 0, si = 0, sx = 0, mt = 0, mi = 0;
    for (let j = -HALF, i = 0; j <= HALF; j++) for (let k = -HALF; k <= HALF; k++, i++) { const v = read(p, x + G[0] * k + G[1] * j, y + G[2] * k + G[3] * j), a = t[i]; mt += a; mi += v; st += a * a; si += v * v; sx += a * v; }
    out[0] = x; out[1] = y; const n = AREA; return (sx - mt * mi / n) / (sqrt(Math.max(1e-6, st - mt * mt / n) * Math.max(1e-6, si - mi * mi / n)) + 1e-6);
  }
  const cs = [0, 0, 0], see = (A, X, p) => { const x = X[0] - p[0], y = X[1] - p[1], z = X[2] - p[2]; cs[0] = x * A.r[0] + y * A.r[1] + z * A.r[2]; cs[1] = x * A.u[0] + y * A.u[1] + z * A.u[2]; cs[2] = x * A.f[0] + y * A.f[1] + z * A.f[2]; return cs[2] > .15; };
  const at3 = q => [q.a[0] + q.v[0] / q.q, q.a[1] + q.v[1] / q.q, q.a[2] + q.v[2] / q.q];
  const out2 = [0, 0], G2 = [1, 0, 0, 1];
  let shun = []; const hidden = (x, y) => { for (const b of shun) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; return false; }; // shun: boxes in the small picture where somebody stands
  function follow(P, A, p) { // look for every pin near the place where it should be
    const { w, h, F } = P.l[0]; let n = 0; if (shun.length) pins = pins.filter(q => !q.z || !hidden(q.z[0], q.z[1]));
    const seek = (q, dormant) => {
      q.z = null; const X = at3(q); if (!see(A, X, p)) return false; const [a, b, c] = cs, x = F * a / c + w / 2 - .5, y = -F * b / c + h / 2 - .5; if (x < 5 || y < 5 || x > w - 6 || y > h - 6) return false;
      const s = q.c0 / c; if (s > 3 || s < .3) return false; const ro = (A.r[0] * q.A.u[0] + A.r[1] * q.A.u[1] + A.r[2] * q.A.u[2]), k = sqrt(Math.max(0, 1 - ro * ro)); // scale and roll against the picture it was cut from
      G2[0] = s * k; G2[1] = -s * ro; G2[2] = s * ro; G2[3] = s * k; if (A.r[0] * q.A.r[0] + A.r[1] * q.A.r[1] + A.r[2] * q.A.r[2] < .3) return false;
      const m = find(P, q.T, x, y, G2, out2); q.m = m; const d = hypot(out2[0] - x, out2[1] - y); if (m < (dormant ? .86 : .72) || d > (dormant ? 7 : 16)) return true; q.z = [out2[0], out2[1]]; n++; return true;
    };
    for (const q of pins) q.inview = seek(q, false);
    // known places come back into view
    if (rest.length) { let tries = 0; for (let i = rest.length - 1; i >= 0 && tries < 24; i--) { const j = (i + frames * 7) % rest.length, q = rest[j]; if (!q) continue; if (q.tried === frames) continue; const X = at3(q); if (!see(A, X, p) || abs(cs[0] / cs[2]) * F > w * .48 || abs(cs[1] / cs[2]) * F > h * .48) continue; tries++; q.tried = frames; if (seek(q, true) && q.z) { rest.splice(j, 1); q.lost = 0; q.back = true; pins.push(q); } } }
    return n;
  }
  /* What all pins say together about the place. d: place, e: sensor error, both are corrected. Lam: how sure (6 x 6), including what was expected (pd, sd) */
  const DIR = .1, SITE = .0016, PX = .8, ripe = q => q.n > 2 && q.s / q.q < .2; // PX: how exactly a pin is found, in pixels. ripe: its distance is known, so it may say how far I have moved
  let known = 0; const G6 = new Float64Array(6), E6 = new Float64Array(6), X6 = new Float64Array(6), doubt = [1, 1, 1]; // known: ripe pins in this picture. doubt: how wrong the place found by the pins may be (variance)
  function settle(P, A, d, e, pd, sd, se, turns, Lam, lean) { // lean: the ground tells the scale, so young pins must not guess it
    const { w, h, F } = P.l[0]; let used = 0, old = 0; for (const q of pins) if (q.z && ripe(q)) old++; const strict = old >= 8 || lean; known = old;
    for (let it = 0; it < turns; it++) {
      M.fill(0); B.fill(0); G6.fill(0); used = 0; let cc = 1, bc = 0; // G6, cc, bc: the distances of the pins may all be wrong by the same share. Many pins do not make that better, so it is an unknown of its own
      for (const q of pins) { if (!q.z) continue; const x = q.a[0] + q.v[0] / q.q - d[0], y = q.a[1] + q.v[1] / q.q - d[1], z = q.a[2] + q.v[2] / q.q - d[2], { f, r, u } = A; let a = x * r[0] + y * r[1] + z * r[2], b = x * u[0] + y * u[1] + z * u[2], c = x * f[0] + y * f[1] + z * f[2]; const a0 = a, b0 = b, c0 = c; a += -e[1] * c0 - e[2] * b0; b += e[2] * a0 + e[0] * c0; c += -e[0] * b0 + e[1] * a0; if (c < .15) continue;
        const rx = q.z[0] - (F * a / c + w / 2 - .5), ry = q.z[1] - (-F * b / c + h / 2 - .5), s = F / c / c; // residuals in pixels
        // how the picture spot moves with the inverse distance
        const k = -1 / (q.q * q.q), va = (q.v[0] * r[0] + q.v[1] * r[1] + q.v[2] * r[2]) * k, vb = (q.v[0] * u[0] + q.v[1] * u[1] + q.v[2] * u[2]) * k, vc = (q.v[0] * f[0] + q.v[1] * f[1] + q.v[2] * f[2]) * k, jx = s * (va * c - a * vc), jy = -s * (vb * c - b * vc);
        const v2 = PX * PX * (1 + 3 * (1 - q.m)), S = strict && !ripe(q) ? 9 : q.s * q.s, c11 = v2 + S * jx * jx, c12 = S * jx * jy, c22 = v2 + S * jy * jy, de = c11 * c22 - c12 * c12, w11 = c22 / de, w12 = -c12 / de, w22 = c11 / de, m2 = rx * rx * w11 + 2 * rx * ry * w12 + ry * ry * w22; q.m2 = m2;
        const cut = it < 2 ? 40 : 14, rb = m2 >= cut ? 0 : (1 - m2 / cut) ** 2; if (!rb) continue; used++;
        // two rows: the spot against east, north, height and the three sensor errors
        const Jx = [s * (-r[0] * c + a * f[0]), s * (-r[1] * c + a * f[1]), s * (-r[2] * c + a * f[2]), s * a * b, s * (-c * c - a * a), s * (-b * c)], Jy = [-s * (-u[0] * c + b * f[0]), -s * (-u[1] * c + b * f[1]), -s * (-u[2] * c + b * f[2]), -s * (c * c + b * b), -s * (-a * b), -s * (a * c)];
        const hx = jx * q.s, hy = jy * q.s, h1 = rb * (hx * w11 + hy * w12), h2 = rb * (hx * w12 + hy * w22); cc += h1 * hx + h2 * hy; bc += h1 * rx + h2 * ry;
        for (let m = 0; m < 6; m++) { G6[m] += h1 * Jx[m] + h2 * Jy[m]; const g1 = rb * (Jx[m] * w11 + Jy[m] * w12), g2 = rb * (Jx[m] * w12 + Jy[m] * w22); B[m] += g1 * rx + g2 * ry; for (let o = m; o < 6; o++) M[m * 6 + o] += g1 * Jx[o] + g2 * Jy[o]; }
      }
      for (let m = 0; m < 6; m++) { B[m] -= G6[m] * bc / cc; for (let o = m; o < 6; o++) M[m * 6 + o] -= G6[m] * G6[o] / cc; }
      for (let m = 0; m < 3; m++) { const pr = 1 / (sd[m] * sd[m]); M[m * 7] += pr; B[m] -= pr * (d[m] - pd[m]); const ps = 1 / (se * se); M[(m + 3) * 7] += ps; B[m + 3] -= ps * e[m]; }
      for (let m = 0; m < 6; m++) for (let o = 0; o < m; o++) M[m * 6 + o] = M[o * 6 + m]; if (Lam) Lam.set(M); if (!solve(M, B, D)) return 0;
      for (let m = 0; m < 3; m++) { d[m] += clamp(D[m], -.3, .3); e[m] += clamp(D[m + 3], -.03, .03); } if (it > 1 && hypot(D[0], D[1], D[2]) < .001) break;
    }
    for (let m = 0; m < 3; m++) { E6.fill(0); E6[m] = 1; doubt[m] = solve(M, E6, X6) ? X6[m] : 1; } return used;
  }
  function agree(P, A, d, e) { // which share of the pins with a well known distance is where it should be?
    const { w, h, F } = P.l[0], A1 = turned(A, e); let n = 0, ok = 0; for (const q of pins) { if (!q.z || !ripe(q) || q.s / q.q > .12 || !see(A1, at3(q), d)) continue; n++; if (hypot(q.z[0] - (F * cs[0] / cs[2] + w / 2 - .5), q.z[1] - (-F * cs[1] / cs[2] + h / 2 - .5)) < 2.5) ok++; } return n < 14 ? 1 : ok / n; }
  /* After the place is known: what does each pin say about its own distance? */
  function learn(P, A, p, se) {
    const { w, h, F } = P.l[0], { f, r, u } = A;
    for (const q of pins) { if (!q.z) { if (q.inview) q.lost++; continue; } const X = at3(q); if (!see(A, X, p)) { q.lost++; continue; } const [a, b, c] = cs, rx = q.z[0] - (F * a / c + w / 2 - .5), ry = q.z[1] - (-F * b / c + h / 2 - .5), s = F / c / c, k = -1 / (q.q * q.q), va = dot(q.v, r) * k, vb = dot(q.v, u) * k, vc = dot(q.v, f) * k, jx = s * (va * c - a * vc), jy = -s * (vb * c - b * vc), j2 = jx * jx + jy * jy, S = q.s * q.s, v2 = .8 + F * F * (DIR * (q.se * q.se + se * se) + (q.pv + PH[0] + SITE) * q.q * q.q); // v2: also the doubt about the direction and about my own place, then and now. While he stands still nothing can be learned, even if the place seems to wander a little
      const along = j2 > 1e-9 ? (rx * jx + ry * jy) / sqrt(j2) : 0, across = sqrt(Math.max(0, rx * rx + ry * ry - along * along)); if (across > 3 || (rx * rx + ry * ry > 9 * (v2 + S * j2) + 4)) { q.lost += 1; q.bad = (q.bad || 0) + 1; if (q.bad > 4) q.lost = 99; continue; } q.lost = 0; q.bad = Math.max(0, (q.bad || 0) - 1);
      const In = j2 / v2, If = 1 / S, qm = j2 > 1e-9 ? (jx * rx + jy * ry) / j2 : 0; q.q += qm * In / (In + If); q.s = 1 / sqrt(Math.max(1 / S0(q), Math.min(In + If, KEEP * In + 1 / S0(q)))); q.n++; if (q.q < 1 / 60) q.q = 1 / 60; if (q.q > 4) q.lost = 99; // the pictures of one pin are not independent of each other: only a wider view adds real knowledge
      if (q.v[2] < -.12 && ripe(q)) { const z = q.a[2] + q.v[2] / q.q; if (abs(z) < .09) { const g = -q.v[2] / q.a[2], sg = .03 * g, I1 = 1 / (q.s * q.s), I2 = 1 / (sg * sg); q.q = (q.q * I1 + g * I2) / (I1 + I2); q.s = 1 / sqrt(I1 + I2); q.floor = true; } else q.floor = false; }
      // the look changes when he comes closer: cut a new small picture now and then
      const sc = q.c0 / c; if (q.m > .75 && (sc > 1.3 || sc < .77 || q.m < .84)) { const T = patch(P, q.z[0], q.z[1]); if (T) { q.T = T; q.c0 = c; q.A = A; } } }
    pins = pins.filter(q => { if (q.lost > 90 || (q.lost > 2 && q.inview)) return false; if (!q.inview) { if (q.s / q.q < .12 && q.n > 6) { q.tried = 0; rest.push(q); } return false; } return true; }); if (rest.length > 500) rest.splice(0, rest.length - 500);
  }
  function plant(P, A, p, want, se) { // new pins at good corners where there are none yet
    const { w, h, F, a } = P.l[0], C = Math.max(10, Math.round(w / 11)), W = Math.ceil(w / C), H = Math.ceil(h / C), full = new Uint8Array(W * H); for (const q of pins) if (q.z) full[((q.z[1] / C) | 0) * W + ((q.z[0] / C) | 0)]++;
    const list = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (full[j * W + i]) continue; let top = .9, tx = 0, ty = 0; const x0 = Math.max(9, i * C), x1 = Math.min(w - 10, i * C + C), y0 = Math.max(9, j * C), y1 = Math.min(h - 10, j * C + C);
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { let A0 = 0, B0 = 0, C0 = 0; for (let v = -2; v <= 2; v += 1) { let k = (y + v) * w + x - 2; for (let z = 0; z < 5; z++, k++) { const gx = a[k + 1] - a[k - 1], gy = a[k + w] - a[k - w]; A0 += gx * gx; B0 += gx * gy; C0 += gy * gy; } } const m = (A0 + C0) / 2 - sqrt(((A0 - C0) / 2) ** 2 + B0 * B0); if (m > top) { top = m; tx = x; ty = y; } } if (tx) list.push([top, tx, ty]); }
    list.sort((m, n) => n[0] - m[0]); for (const [, x, y] of list.slice(0, want)) { if (hidden(x, y)) continue; const T = patch(P, x, y); if (!T) continue; const X = (x + .5 - w / 2) / F, Y = (y + .5 - h / 2) / F, v = [0, 1, 2].map(i => A.f[i] + A.r[i] * X - A.u[i] * Y), l = hypot(...v); for (let i = 0; i < 3; i++) v[i] /= l;
      const g = v[2] < -.02 ? -v[2] / p[2] : 0; let q = Math.max(g, .22), s = .16; if (g > .4) { q = g * 1.05; s = g * .28; } else if (g > .22) { q = g * 1.15; s = .14; } const w1 = ask(v); if (w1) { q = Math.max(g, 1 / (w1[0] * 1.08)); s = .32 * q + .01; } // below the horizon nothing can be farther away than the ground
      pins.push({ id: ++id, pv: PH[0], se, a: [...p], v, q, s, s0: s, T, A, c0: 1 / q / l, m: 1, n: 0, lost: 0, z: [x, y], inview: true }); }
  }
  const high = q => q.a[2] + q.v[2] / q.q; // metres above the ground

  /* ---------- how long is the lens, and how late is the picture? ---------- */
  /* From one picture to the next everything slides as the phone turns. The sensor knows the turn, so the slide tells how much longer the lens is than
     believed (the part a) and how many seconds the picture is younger than believed (b). What a step to the side could explain does not count.
     was: the last picture { A, p, t, turn }. sums: what all pictures say about a and b together: three numbers of a 2 x 2 matrix, two of the right side */
  let was = null, sums = [0, 0, 0, 0, 0, 0]; const H3 = new Float64Array(9), L = [];
  const inv3 = m => { const [a, b, c, d, e, f, g, h, i] = m, A0 = e * i - f * h, B0 = f * g - d * i, C0 = d * h - e * g, k = a * A0 + b * B0 + c * C0; return abs(k) < 1e-14 ? null : [A0 / k, (c * h - b * i) / k, (b * f - c * e) / k, B0 / k, (a * i - c * g) / k, (c * d - a * f) / k, C0 / k, (b * g - a * h) / k, (a * e - b * d) / k]; };
  function compare(P, A, p, t, turn) {
    const { F } = P.l[0], o = was; was = { A, p: [...p], t, turn }; const dt = o ? (t - o.t) / 1000 : 1, s = o && [-dot(A.f, o.A.u), dot(A.f, o.A.r), -dot(A.r, o.A.u)]; // s: the turn between both pictures
    if (o && turn && o.turn && dt < .14 && hypot(...s) < 4 * dt && hypot(...turn) + hypot(...o.turn) > .16) {
      const w = turn.map((v, i) => v - o.turn[i]); L.length = 0;
      const mv = [p[0] - o.p[0], p[1] - o.p[1], p[2] - o.p[2]], far = hypot(...mv) * F, W2 = P.l[0].w / 2 - .5, H2 = P.l[0].h / 2 - .5, T0 = [dot(mv, A.r), dot(mv, A.u), dot(mv, A.f)], R0 = [A.r, A.u, A.f].map(a => [dot(a, o.A.r), dot(a, o.A.u), dot(a, o.A.f)]);
      for (const q of pins) { // from the spot in the last picture to the spot where the sensor and my own way let it expect now
        if (!q.z || q.sat !== frames - 1 || q.n < 3 || !see(o.A, at3(q), o.p)) continue; const c = cs[2], x0 = (q.y[0] - W2) / F, y0 = (q.y[1] - H2) / F, a = R0.map((m, i) => (m[0] * x0 - m[1] * y0 + m[2]) * c - T0[i]); if (a[2] < .15) continue; const x1 = (q.z[0] - W2) / F, y1 = (q.z[1] - H2) / F, X = (x0 + x1) / 2, Y = (y0 + y1) / 2, k = q.s * far; // k: pixels that its unknown distance could explain
        L.push([x1 - a[0] / a[2], y1 + a[1] / a[2], [-X * Y, -(1 + X * X), -Y, -1 / a[2], 0, X / a[2]], [-(1 + Y * Y), -X * Y, X, 0, 1 / a[2], Y / a[2]], 1 / (1 + k * k * 6), 1]); }
      if (L.length >= 24) {
        const x = [0, 0, 0, 0, 0, 0]; let ok = true; for (let it = 0; it < 4 && ok; it++) { // first freely, turn and step: who does not go along with the others is left out
          M.fill(0); B.fill(0); const cut = (it < 2 ? 3 : 1.3) / F; for (const l of L) { let u = l[0], v = l[1]; for (let i = 0; i < 6; i++) { u -= l[2][i] * x[i]; v -= l[3][i] * x[i]; } const e = hypot(u, v) / cut; l[5] = e < 1 ? l[4] * (1 - e * e) ** 2 : 0; if (l[5]) for (let i = 0; i < 6; i++) { B[i] += l[5] * (l[2][i] * u + l[3][i] * v); for (let j = 0; j < 6; j++) M[i * 6 + j] += l[5] * (l[2][i] * l[2][j] + l[3][i] * l[3][j]); } }
          for (let i = 0; i < 6; i++) M[i * 7] += i < 3 ? 1e-3 : 1e-2; ok = solve(M, B, D); if (ok) for (let i = 0; i < 6; i++) x[i] += D[i]; }
        if (ok) { // then a and b, with the step taken out. Every picture counts once, however many pins it has; less if he steps to the side while he turns (side), because then the distances of the pins matter
          let aa = 0, ab = 0, bb = 0, ra = 0, rb = 0, n = 0, all = 0, deep = 0; const ta = [0, 0, 0], tb = [0, 0, 0], tr = [0, 0, 0]; H3.fill(0); H3[0] = H3[4] = H3[8] = 2;
          for (const [u, v, J, K, , k] of L) { if (!k) continue; n++; all += k; deep += k * hypot(J[3]); const XY = -J[0], X2 = -J[1] - 1, Y2 = -K[0] - 1, au = XY * s[0] - (1 - X2) * s[1], av = XY * s[1] - (1 - Y2) * s[0], bu = J[0] * w[0] + J[1] * w[1] + J[2] * w[2], bv = K[0] * w[0] + K[1] * w[1] + K[2] * w[2]; aa += k * (au * au + av * av); ab += k * (au * bu + av * bv); bb += k * (bu * bu + bv * bv); ra += k * (au * u + av * v); rb += k * (bu * u + bv * v); for (let i = 0; i < 3; i++) { ta[i] += k * (J[i + 3] * au + K[i + 3] * av); tb[i] += k * (J[i + 3] * bu + K[i + 3] * bv); tr[i] += k * (J[i + 3] * u + K[i + 3] * v); for (let j = 0; j < 3; j++) H3[i * 3 + j] += k * (J[i + 3] * J[j + 3] + K[i + 3] * K[j + 3]); } }
          const I = n > 18 && inv3(H3), side = 4 * (hypot(...mv) * deep / all / (hypot(...s) + 1e-4)) ** 2; if (I) { const mul = v => [0, 1, 2].map(i => I[i * 3] * v[0] + I[i * 3 + 1] * v[1] + I[i * 3 + 2] * v[2]), ia = mul(ta), ib = mul(tb), S = sums; for (let i = 0; i < 6; i++) S[i] *= .998; [aa - dot(ia, ta), ab - dot(ia, tb), bb - dot(ib, tb), ra - dot(ia, tr), rb - dot(ib, tr), all].forEach((v, i) => S[i] += v / all / (1 + side)); } }
      }
    }
    for (const q of pins) if (q.z) { q.y = q.z; q.sat = frames; }
  }
  let asked = 0; function learned() { // [a, b] or null, asked now and then: what has to change about the lens and about the time of the picture. While the time is very wrong the lens looks wrong too, so the time comes first
    const [aa, ab, bb, ra, rb, n] = sums, ka = 5e-4, kb = 1.5e-3, k = (aa + ka) * (bb + kb) - ab * ab, a = (ra * (bb + kb) - rb * ab) / k, b = (rb * (aa + ka) - ra * ab) / k, da = .001 * sqrt((bb + kb) / k), db = .001 * sqrt((aa + ka) / k); if (n < 12) return null; // da, db: how wrong they may still be
    if (abs(b) > .010 && db < abs(b) / 3.5) { sums = [0, 0, 0, 0, 0, 0]; return [0, b]; } if (da > .02 - .002 * asked) return null; asked = Math.min(5, asked + 1); sums = [0, 0, 0, 0, 0, 0]; return [a, db < .005 ? b : 0]; }

  /* ---------- the guide: the small model of walls.js says roughly what stands where ---------- */
  let guide = null; function hint(m) { // m: { u: inverse distance x height of the phone, w, h, f, A, p: place of the phone (east, north, height) }
    guide = m; if (!m) return; m.k = 1; const l = []; for (const q of pins) { if (!q.z || q.n < 6 || q.s / q.q > .12) continue; const X = at3(q), v = [X[0] - m.p[0], X[1] - m.p[1], X[2] - m.p[2]], d = hypot(...v), r = d > .3 && ask(v.map(e => e / d)); if (r && r[1] > .15) l.push(d / r[0]); } // one look is wrong by about the same factor everywhere: pins whose distance is known put it right
    if (l.length > 7) { l.sort((a, b) => a - b); m.k = clamp(l[l.length >> 1], .5, 2); } return m.k; }
  function ask(v) { // v: direction in the world. Returns [metres along v, height above the ground there] or null
    const m = guide; if (!m || hypot(pos[0] - m.p[0], pos[1] - m.p[1]) > .8) return null; const c = dot(v, m.A.f); if (c < .2) return null; const x = m.f * dot(v, m.A.r) / c + m.w / 2 - .5, y = -m.f * dot(v, m.A.u) / c + m.h / 2 - .5; if (x < 0 || y < 0 || x > m.w - 1.01 || y > m.h - 1.01) return null;
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * m.w + i, u = (m.u[k] * (1 - a) + m.u[k + 1] * a) * (1 - b) + (m.u[k + m.w] * (1 - a) + m.u[k + m.w + 1] * a) * b, g = -(m.A.f[2] + m.A.r[2] * (x + .5 - m.w / 2) / m.f - m.A.u[2] * (y + .5 - m.h / 2) / m.f), z = m.p[2] / Math.max(.02, u > g * 1.04 ? Math.max(g, u / m.k) : u) / c, l = hypot(...v); return [z * l, m.p[2] + v[2] * z]; } // where it says floor, it is the floor

  /* ---------- steps ---------- */
  function shake(a, t) {
    const dt = clamp((t - felt) / 1000, .001, .2), first = t - felt > 1000; felt = t; if (first) { slow = quick = a; return; } slow += (a - slow) * (1 - Math.exp(-dt * 1.6)); quick += (a - quick) * (1 - Math.exp(-dt * 26)); const v = quick - slow;
    if (!up && v > .75 && t - stepAt > 270) { up = true; if (t - stepAt < 1000) { stepGap += (t - stepAt - stepGap) * .4; row++; } else { stepGap = 550; row = 1; } stepAt = t; } else if (up && v < -.25) up = false;
  }
  const walking = t => row > 2 && t - stepAt < Math.max(650, stepGap * 1.35), stepper = t => t - felt < 700;

  /* Has this piece of ground been seen before? The older picture has gathered less error, so the place is taken from it. */
  let back = 0, fooled = 0; function recall(P, A, Af) {
    let best = null; const f = Af.f, now = key ? key.c : 1e9; for (const K of keys) { if (K === key || K.c > now - 4 || hypot(pos[0] - K.at[0], pos[1] - K.at[1]) > .9 || abs(pos[2] - K.at[2]) > .3 || dot(K.A.f, f) < .8 || (best && K.c >= best.c)) continue; if (judge(K, P, Af, [pos[0] - K.at[0], pos[1] - K.at[1], pos[2]], [0, 0, 0]).share > .6) best = K; }
    if (!best) return null; Lp.fill(0); for (let i = 0; i < 3; i++) { Lp[i * 7] = 1 / .0144; Lp[(i + 3) * 7] = 1 / 3.6e-5; } const r = land(P, A, best, pos, off); return r && r.q > .74 && r.share > .55 && r.n > 100 && hypot(r.d[0] + best.at[0] - pos[0], r.d[1] + best.at[1] - pos[1]) < .4 ? { ...r, K: best } : null;
  }

  let size = 1, grown = null; function resize(k) { // everything around me is k times as far away as I thought
    const move = p => { p[0] = pos[0] + (p[0] - pos[0]) * k; p[1] = pos[1] + (p[1] - pos[1]) * k; p[2] *= k; }; for (const K of keys) { move(K.at); for (let i = 0; i < K.X.length; i++) K.X[i] *= k; } if (key && !keys.includes(key)) { move(key.at); for (let i = 0; i < key.X.length; i++) key.X[i] *= k; }
    for (const l of [pins, rest]) for (const q of l) { q.a = [...q.a]; move(q.a); q.q /= k; q.s /= k; q.s0 /= k; q.c0 *= k; } if (guide) { guide.p = [...guide.p]; move(guide.p); } if (home) { home = [...home]; move(home); } if (was) was = null; seenBy = []; pos[2] *= k; base *= k; vel = vel.map(v => v * k); grown?.(k, pos); }

  const L6 = new Float64Array(36), Lp = new Float64Array(36); // Lp: what is expected, before the picture is looked at
  function land(P, A, K, from, e0) { // slide the old picture K of the ground until it fits, from coarse to fine
    const x = [from[0] - K.at[0], from[1] - K.at[1], from[2]], y = [...e0], c = [...x], c1 = [...y];
    for (const [lv, n] of [[2, 6], [1, 5], [0, 3]]) for (let it = 0; it < n; it++) {
      M.fill(0); B.fill(0); const m = ground(K, P, A, lv, x, y, GAIN); if (m < 30) return null; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) M[i * 6 + j] = M[j * 6 + i];
      for (let i = 0; i < 6; i++) { M[i * 7] += Lp[i * 7]; B[i] -= Lp[i * 7] * (i < 3 ? x[i] - c[i] : y[i - 3] - c1[i - 3]); }
      if (!solve(M, B, D)) return null; const l = hypot(D[0], D[1], D[2]), k = l > .35 ? .35 / l : 1; for (let i = 0; i < 3; i++) { x[i] += D[i] * k; y[i] += clamp(D[i + 3], -.03, .03); } if (l < .002) break;
    }
    return { d: x, e: y, ...judge(K, P, A, x, y) };
  }
  /* One picture. g: grey bytes, w x h, F: focal length in its pixels, A: axes of the phone when it was taken, t: ms, spin: how fast the phone turns
     (radians per second), turn: the same about its right, up and forward axis */
  function feed(g, w, h, F, A, t, spin = 0, turn = null) {
    const P = picture(g, w, h, F, A), dt = last < 0 ? .05 : clamp((t - last) / 1000, .01, .5), look = Math.atan2(A.f[0], A.f[1]); last = t; frames++;
    // what is expected: he goes on as before, and the motion sensor knows what changes
    const se = .004 + spin * .02, raw = carry(t - dt * 1000, t, false); let im = raw && trust && { v: raw.v.map((v, i) => v * trust - err[i] * dt), p: raw.p.map((v, i) => v * trust - err[i] * dt * dt / 2) }; const plain = pos.map((v, i) => v + vel[i] * dt), vel0 = [...vel]; let guess = im ? plain.map((v, i) => v + im.p[i]) : plain; if (im) vel = vel.map((v, i) => v + im.v[i]); moves = !!raw;
    grow(PH, dt, im ? .006 : .05); grow(PV, dt, im ? .006 : .02); let near = Math.min(.5, .003 + 1.6 * sqrt(PH[0])), sd = [near, near, Math.min(.25, .003 + 1.6 * sqrt(PV[0]))];
    let d, e, by = '', used = 0, q = 0, share = 0, nG = 0, fit = 1; const seek = () => { Lp.fill(0); for (let i = 0; i < 3; i++) { Lp[i * 7] = 1 / (sd[i] * sd[i]); Lp[(i + 3) * 7] = 1 / (se * se); } d = [...guess]; e = [0, 0, 0];
    // 1. the ground, where it shows a pattern: it gives the scale to everything else
    if (key) { const r = land(P, A, key, d, e); if (r) { const m = hypot(r.d[0] + key.at[0] - d[0], r.d[1] + key.at[1] - d[1]); q = r.q; share = r.share; nG = r.n; if (r.q > GOOD && r.n > MINN && m < near * 4) { d = [r.d[0] + key.at[0], r.d[1] + key.at[1], r.d[2]]; e = r.e; by = 'ground'; } } }
    // 2. else the pins. They also check the ground: a floor with a regular pattern looks right at more than one place
    follow(P, A, d); fit = by ? agree(P, A, d, e) : 1;
    if (!by || fit < .4) { const d2 = [...guess], e2 = [0, 0, 0]; used = settle(P, A, d2, e2, guess, sd, se, 6, L6); if (used >= 12 && (!by || agree(P, A, d2, e2) > fit + .25)) { d = d2; e = e2; if (by) { key = null; fooled++; } by = known >= 8 ? 'pins' : 'guess'; } } }; seek();
    /* Not found where the motion sensor says? Then the same without it, and where he was seen last. If that is right again and again, the sensor of this phone tells nonsense */
    if (im && (!by || by === 'guess')) { const keep = [d, e, by, used, q, share, nG, fit, guess, near, sd, key], ok = () => by === 'ground' || by === 'pins', again = (g, n) => { guess = g; near = Math.min(.5, n); sd = [near, near, Math.min(.25, sd[2] + .01)]; by = ''; used = 0; seek(); return ok(); };
      const g0 = guess, n0 = near, s0 = sd, vote = () => { const x = hypot(d[0] - g0[0], d[1] - g0[1]) / n0; odd += x > 1.6 ? 1 : .25; guess = g0; near = n0; sd = s0; }; // the place counts like any other; only if it is far from where the sensor said, the sensor gets a bad mark
      if (again(plain, near + 1.5 * dt * dt + .004)) vote(); else if (home && t - seenAt > 180 && t - seenAt < 2500 && again([...home], .04 + .0006 * (t - seenAt))) { odd += 1; vel = [0, 0, 0]; im = null; } else { [d, e, by, used, q, share, nG, fit, guess, near, sd, key] = keep; if (by) follow(P, A, d); } }
    if (im && !by && hypot(vel[0], vel[1]) > 2.4) { odd = 9; if (home) guess = [...home]; } odd = Math.max(0, odd - dt * .4); if (odd > 2.5) { trust = 0; xx = xy = yy = 0; odd = 0; vel = [0, 0, 0]; err = [0, 0, 0]; im = null; } // nobody runs that fast in this game
    const done = !!by; if (done) { seenAt = t; if (by !== 'guess') home = d; pos = d; off = e; good = Math.min(9, good + 1); const free = by !== 'ground', seen = (n, c) => free ? Math.max(1.6e-5, n * n * c / Math.max(1e-9, n * n - c)) : 1.6e-5, Rh = seen(near, (doubt[0] + doubt[1]) / 2), Rv = seen(sd[2], doubt[2]), h = shrink(PH, Rh), v = shrink(PV, Rv); for (let i = 0; i < 3; i++) { const k = i < 2 ? h : v, R = i < 2 ? Rh : Rv, x = clamp((d[i] - guess[i]) * (1 + R / (sd[i] * sd[i])), -4 * sd[i], 4 * sd[i]); if (free) pos[i] = guess[i] + k[2] * x; vel[i] += k[0] * x; err[i] = clamp(err[i] + k[1] * x, -.4, .4); } const s = hypot(vel[0], vel[1]); if (s > 3) { vel[0] *= 3 / s; vel[1] *= 3 / s; } }
    else { // 3. nothing to see: the motion sensor alone, and after a second his steps; if the phone is held still, he stands
      good = 0; off = [0, 0, 0]; pos = guess; const lost = t - seenAt, steps = stepper(t) && walking(t), c = look + course, v = stride / stepGap * 1000; by = 'lost';
      const slow = im ? quiet < .28 ? 6 : lost > 1200 ? 1.5 : 0 : steps ? 0 : stepper(t) ? 4 : 3, a = 1 - Math.exp(-dt * slow); vel = vel.map(v => v * (1 - a)); if (steps && (!im || lost > 700)) { const k = 1 - Math.exp(-dt * (im ? 3 : 6)); vel[0] += (sin(c) * v - vel[0]) * k; vel[1] += (cos(c) * v - vel[1]) * k; by = 'steps'; }
      if (lost > 900 && !(im && quiet < .28)) { if (PH[3] < .6) PH[3] += .4 * dt; if (PV[3] < .1) PV[3] += .05 * dt; } if (lost > 400) pos[2] += (EYE - pos[2]) * Math.min(1, dt); if (slow) for (const C of [PH, PV]) { C[1] *= 1 - a; C[4] *= 1 - a; C[3] = C[3] * (1 - a) ** 2 + .01 * a; } }
    check(raw, dt, t, by === 'ground' || by === 'pins');
    /* The pictures cannot tell how large the world is, only how the height changes. People stand most of the time, so slow drift of the height is a wrong
       scale: then the whole world is made a little larger or smaller around the player, which nobody can see. A quick change is somebody who bends down */
    if (abs(pos[2] - base) < .12) { base += clamp((pos[2] - base) * dt * 1.5, -FOLLOW * dt, FOLLOW * dt); lowAt = t; } else if (t - lowAt > 9000) base += (pos[2] - base) * Math.min(1, dt * .4);
    pos[2] = clamp(pos[2], .2, 3); size *= 1 + clamp((EYE / base - 1) * PULL, -.03, .03) * dt; if (abs(size - 1) > .004) { resize(size); size = 1; }
    if (done && stepper(t) && walking(t) && good > 5) { const speed = hypot(vel[0], vel[1]); if (speed > .5) { stride = clamp(stride + (speed * stepGap / 1000 - stride) * dt * .4, .4, .95); const o = Math.atan2(vel[0], vel[1]) - look - course; course += (o - 6.28319 * Math.round(o / 6.28319)) * dt * 1.2; } } // the picture teaches how long his steps are and where they go
    if (done) bias += dot([off[0] * A.r[0] + off[1] * A.u[0] + off[2] * A.f[0], off[0] * A.r[1] + off[1] * A.u[1] + off[2] * A.f[1], off[0] * A.r[2] + off[1] * A.u[2] + off[2] * A.f[2]], [0, 0, 1]) * -BIAS * dt; // the sensor slowly loses its zero direction: sense.js takes this out
    const Af = turned(A, off); compare(P, A, pos, t, turn); learn(P, Af, pos, se); if ((frames % 2 === 0 || pins.length < 50) && pins.length < MAXPIN) plant(P, Af, pos, Math.min(40, MAXPIN - pins.length), se);
    if (!key || by !== 'ground' || share < .42 || hypot(pos[0] - key.at[0], pos[1] - key.at[1], pos[2] - key.at[2]) > .8) { // time for a new picture of the ground
      const old = by && recall(P, A, Af); if (old) { const m = [old.d[0] + old.K.at[0] - pos[0], old.d[1] + old.K.at[1] - pos[1], old.d[2] - pos[2]]; key = old.K; pos = pos.map((v, i) => v + m[i]); for (const q of pins) q.a = q.a.map((v, i) => v + m[i]); back++; }
      else { // whatever stands on the ground must not be taken for ground: the pins and the wall model know it
        const p0 = P.l[0], odd = pins.filter(o => o.z && ripe(o) && o.v[2] < -.1 && abs(high(o)) > .15 && o.s / o.q < .1), solid = guide || odd.length || shun.length ? (x, y) => { if (hidden(x, y)) return true; for (const o of odd) if (abs(o.z[0] - x) < 9 && abs(o.z[1] - y) < 9) return true; const X = (x + .5 - p0.w / 2) / p0.F, Y = (y + .5 - p0.h / 2) / p0.F, r = ask([0, 1, 2].map(i => Af.f[i] + Af.r[i] * X - Af.u[i] * Y)); return !!r && r[1] > .10 + .02 * r[0]; } : null;
        const k = makeKey(P, pos, Af, solid); if (k.n >= 60) { k.c = key ? key.c + 1 : 0; key = k; keys.push(k); if (keys.length > 70) keys.splice(1, 1); } else if (by !== 'ground') key = null; }
    }
    info = { back, fooled, fit, moves, near, trust, scale: xx > .002 ? xy / xx : 0, q, n: nG, by, share, pins: used, known, all: pins.length, rest: rest.length };
    return pos;
  }
  return { EYE, LONG, feed, shake, push, hint, ask, learned, high, get clear() { return kept[0]; }, // clear: the last picture without light and shade
   
    turned, get state() { return { at: last, p: [...pos], v: [...vel], err: [...err], off: [...off], trust: moves ? trust : 0, bias, seen: seenAt, info }; }, // everything way.js needs when this runs in a worker
    set shun(v) { shun = v; }, set grown(f) { grown = f; }, // grown(k, place): called when the world around that place became k times as large
    fix(A) { return turned(A, off); }, get bias() { return bias; }, get pins() { return pins; }, get rest() { return rest; }, at3,
    at(t) { const d = clamp((t - last) / 1000, 0, .22); return [pos[0] + vel[0] * d, pos[1] + vel[1] * d, pos[2] + vel[2] * d]; }, get seen() { return seenAt; }, get speed() { return hypot(vel[0], vel[1]); }, get pos() { return pos; }, get info() { return info; }, get key() { return key; }, get base() { return base; },
    reset() { base = EYE; lowAt = 0; pos = [0, 0, EYE]; vel = [0, 0, 0]; PH = P0(); PV = P0(); err = [0, 0, 0]; seenBy = []; home = null; odd = 0; key = null; keys = []; pins = []; rest = []; good = 0; guide = null; shun = []; off = [0, 0, 0]; last = -1; seenAt = -1e9; course = 0; was = null; sums = [0, 0, 0, 0, 0, 0]; } };
})();
if (typeof module !== 'undefined') module.exports = Walk;
