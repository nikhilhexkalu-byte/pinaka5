'use strict';
/* Tables, chairs, beds, shelves: where could something lie? Two pictures of the camera from two places (walk.js knows both places exactly) tell how high
   every edge in the picture is: only at the right height does the edge fit into both. A top shows as two edges at the same height, one behind
   the other, with nothing between them that says something else; and then the whole patch has to prove that it moves like a level plane and not like a
   wall. Nothing is guessed by a model: what is found here is measured. It needs a player who comes closer. World axes: east, north, up, as in walk.js. */
const Tops = (() => {
  const PAUSE = 150, LOW = .26, HIGH = 1.22, STEP = .045, NH = 29, FAR = 4.2, R = 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { hypot, abs, sqrt, atan2 } = Math; // heights that are tried: -0.05 to 1.21
  let shots = [], job = null, list = [], id = 0, last = null, begun = -1e9; // shots: older pictures { a, w, h, F, A, p, t }. job: the pair at work. list: tops found so far
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], read = (a, w, x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v; };
  /* A new picture: a: brightness without light and shade (walk.js), F: focal length in its pixels, A: axes, p: place, all as walk.js knows them now */
  function feed(a, w, h, F, A, p, t) {
    if (last && hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) > .12 + (t - last.t) * .003) { shots = []; job = null; } last = { p: [...p], t }; // a jump: the old places are worth nothing
    const s = shots[shots.length - 1], far = s ? hypot(p[0] - s.p[0], p[1] - s.p[1], p[2] - s.p[2]) : 1; if (s && far < .05 && dot(s.A.f, A.f) > .995) return; const n = { a: Float32Array.from(a), w, h, F, A, p: [...p], t };
    if (!job && s && t - begun > PAUSE) { let best = null, top = .1; for (const o of shots) { const b = hypot(p[0] - o.p[0], p[1] - o.p[1], p[2] - o.p[2]), v = Math.min(b, .45) * (dot(o.A.f, A.f) - .75) * 4 * (t - o.t > 4000 ? .3 : 1); if (b > .1 && v > top) { top = v; best = o; } } if (best) { job = begin(n, best); begun = t; } }
    shots.push(n); if (shots.length > 12) shots.shift();
  }
  function begin(n, o) { const { w, h, F } = n, a = n.a, C = []; // the edges: strongest spots of each column, not above the horizon
    for (let x = 6; x < w - 6; x += 2) for (let y = 8; y < h - 8; y++) { const k = y * w + x, g = abs(a[k + w] - a[k - w]), s = abs(a[k + 1] - a[k - 1]), e = g + .5 * s; if (e < .55 || g < abs(a[k + 2 * w] - a[k]) || g <= abs(a[k] - a[k - 2 * w])) continue; const X = (x + .5 - w / 2) / F, Y = (y + .5 - h / 2) / F, v = [0, 1, 2].map(i => n.A.f[i] + n.A.r[i] * X - n.A.u[i] * Y); if (v[2] > -.10) continue; C.push([x, y, v]); }
    return { n, o, C, at: 0, out: [] }; }
  const cost = new Float32Array(NH), S = (2 * R + 1) ** 2, here = new Float32Array(S);
  function height([x, y, v], n, o) { // at which height does this edge fit into both pictures? [height, how clearly] or null
    let c0 = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) here[c0++] = n.a[(y + j) * n.w + x + i]; const { A, p, F, w, h, a } = o, z1 = 1; let best = 9, at = -1;
    for (let q = 0; q < NH; q++) { const H = -.05 + q * STEP, k = (H - n.p[2]) / v[2]; cost[q] = 9; if (k < .25) continue; const X = n.p[0] + v[0] * k - p[0], Y = n.p[1] + v[1] * k - p[1], Z = H - p[2], c = X * A.f[0] + Y * A.f[1] + Z * A.f[2]; if (c < .2) continue; const u = F * (X * A.r[0] + Y * A.r[1] + Z * A.r[2]) / c + w / 2 - .5, t = -F * (X * A.u[0] + Y * A.u[1] + Z * A.u[2]) / c + h / 2 - .5, s = k / c, m = R * s + 1.5; if (u < m || t < m || u > w - m - 1 || t > h - m - 1 || s > 2.2 || s < .45) continue;
      let e = 0, b = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = here[b++] - read(a, w, u + i * s, t + j * s); e += Math.min(1, d * d); } cost[q] = e / S; if (cost[q] < best) { best = cost[q]; at = q; } }
    if (at < 1 || at > NH - 2 || best > .22) return null; let second = 9; for (let q = 0; q < NH; q++) if (abs(q - at) > 2) second = Math.min(second, cost[q]); if (second < best * 1.5 + .06) return null;
    const l = cost[at - 1], r = cost[at + 1], bend = l + r - 2 * best; if (l > 8 || r > 8 || bend < .02) return null; return [-.05 + (at + clamp((l - r) / (2 * bend), -.6, .6)) * STEP, second - best]; }
  /* The whole patch must agree: does it slide from one picture to the other like a level plane at height h, or rather like a wall somewhere behind, straight or
     slanted, or like the floor? Returns how much better the level plane is than the best other answer (1: just as good), 0 if there is too little to see */
  const ALT = []; for (const turn of [0, -.7, .7]) for (let i = 0; i < 12; i++) ALT.push([turn, .75 + i * .13]); const sums = new Float64Array(ALT.length + 4);
  function proof(g, n, o) {
    const { w, h, F } = n, p = n.p, L = []; let N = 0; const pad = .05, P = o.A; sums.fill(0);
    const at = (vv, k) => { const x = p[0] + vv[0] * k - o.p[0], y = p[1] + vv[1] * k - o.p[1], z = p[2] + vv[2] * k - o.p[2], c = x * P.f[0] + y * P.f[1] + z * P.f[2]; if (!(c > .15)) return 9; const u = o.F * (x * P.r[0] + y * P.r[1] + z * P.r[2]) / c + w / 2 - .5, v = -o.F * (x * P.u[0] + y * P.u[1] + z * P.u[2]) / c + h / 2 - .5; return u < 2 || v < 2 || u > w - 4 || v > h - 4 ? 9 : read(o.a, w, u, v); };
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 12; j++) { const az = g.a0 - pad / g.d + (g.a1 - g.a0 + 2 * pad / g.d) * i / 14, d = g.d1 - pad + (g.d2 - g.d1 + 2 * pad) * j / 12, X = [Math.sin(az) * d, Math.cos(az) * d, g.h - p[2]], c = dot(X, n.A.f); if (c < .25) continue; const u = F * dot(X, n.A.r) / c + w / 2 - .5, v = -F * dot(X, n.A.u) / c + h / 2 - .5; if (u < 3 || v < 3 || u > w - 5 || v > h - 5) continue;
      const a = read(n.a, w, u, v), gr = abs(read(n.a, w, u + 1, v) - read(n.a, w, u - 1, v)) + abs(read(n.a, w, u, v + 1) - read(n.a, w, u, v - 1)); if (gr < .25) continue; const vv = [X[0] / c, X[1] / c, X[2] / c], b = at(vv, c); if (b > 8) continue; N++; const e = (x) => { const q = a - x; return Math.min(1.2, q * q); }; sums[0] += e(b);
      for (let k = 0; k < ALT.length; k++) { const [turn, far] = ALT[k], y = g.az + turn, D0 = Math.sin(y), D1 = Math.cos(y), f = vv[0] * D0 + vv[1] * D1; sums[k + 4] += f < .1 ? 1.2 : e(at(vv, g.d * far * Math.cos(turn) / f)); }
      sums[1] += e(at(vv, -p[2] / vv[2])); sums[2] += e(at(vv, (g.h - .13 - p[2]) / vv[2])); sums[3] += e(at(vv, (g.h + .13 - p[2]) / vv[2])); }
    if (N < 20) return 0; const l = sums[0] / N; let best = 9; for (let k = 1; k < sums.length; k++) best = Math.min(best, sums[k] / N); return l > .35 ? .1 : (best + .02) / (l + .02);
  }
  /* Work for at most ms milliseconds. Returns true when a pair of pictures is finished and the list may have changed */
  function work(ms, now = () => performance.now()) {
    if (!job) return false; const { n, o, C, out } = job, t0 = now(); while (job.at < C.length) { const c = C[job.at++], q = height(c, n, o); if (q) { const k = (q[0] - n.p[2]) / c[2][2], x = c[2][0] * k, y = c[2][1] * k; out.push({ az: atan2(x, y), d: hypot(x, y), h: q[0], x: n.p[0] + x, y: n.p[1] + y, el: -c[2][2] / hypot(c[2][0], c[2][1]), c: q[1], px: c[0], py: c[1] }); } if ((job.at & 7) === 0 && now() - t0 > ms) return false; }
    if (!job.found) { job.found = patches(job); job.sure = []; if (now() - t0 > ms) return false; } while (job.found.length) { const r = job.found.pop(); r.p = proof(r, n, o); if (r.p > SURE) job.sure.push(r); if (job.found.length && now() - t0 > ms) return false; }
    note(job.sure, n.t); raw = job.sure; job = null; return true; }
  // The spot for a thing is a hand behind the front edge, because the far edge is often something else
  const SURE = 1.1; let raw = []; function patches(j) { // two edges at the same height, one behind the other
    const n = j.n, bins = new Map(), W = .022; for (const e of j.out) { const b = Math.round(e.az / W); (bins.get(b) || bins.set(b, []).get(b)).push(e); } const segs = [];
    for (const [b, l0] of bins) { const l = [b - 1, b, b + 1].flatMap(k => bins.get(k) || []).sort((p, q) => q.el - p.el); // from near to far
      let best = null; for (let i = 0; i < l.length; i++) { const p = l[i]; if (p.h < LOW || p.h > HIGH || p.h > n.p[2] - .1) continue; for (let k = l.length - 1; k > i; k--) { const q = l[k], tol = .025 + .012 * p.d; if (abs(q.h - p.h) > tol || q.d - p.d < .2 || q.d - p.d > 2.2 || q.d > FAR) continue; let odd = 0, same = 0; for (let m = i + 1; m < k; m++) abs(l[m].h - p.h) < tol * 1.4 ? same++ : odd++; if (odd > .25 * (same + 2)) continue; const s = (q.d - p.d) * (1 + .1 * same); if (!best || s > best.s) best = { b, az: b * W, d1: p.d, d2: q.d, h: (p.h + q.h) / 2, s }; } } if (best) segs.push(best); }
    segs.sort((p, q) => p.b - q.b); const groups = []; for (const s of segs) { const g = groups.find(g => { const e = g[g.length - 1]; return s.b - e.b <= 3 && abs(s.h - e.h) < .06 && Math.min(s.d2, e.d2) - Math.max(s.d1, e.d1) > .1; }); g ? g.push(s) : groups.push([s]); } const res = [];
    for (const g of groups) { if (g.length < 3) continue; const md = a => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; }, h = md(g.map(s => s.h)), a0 = g[0].az, a1 = g[g.length - 1].az, mid = g.filter(s => abs(s.az - (a0 + a1) / 2) < Math.max(.03, (a1 - a0) * .25)), d1 = md(mid.length ? mid.map(s => s.d1) : g.map(s => s.d1)), d2 = md(mid.length ? mid.map(s => s.d2) : g.map(s => s.d2)), d = (d1 + d2) / 2, wide = (a1 - a0 + W) * d; if (wide < .2 || g.length < .5 * ((a1 - a0) / W + 1)) continue; const az = (a0 + a1) / 2, spot = d1 + Math.min(.2, (d2 - d1) / 2), x = n.p[0] + Math.sin(az) * spot, y = n.p[1] + Math.cos(az) * spot, r = { x, y, h, wide, deep: d2 - d1, d: spot, az, a0, a1, d1, d2: Math.min(d2, d1 + .5), n: g.length }; res.push(r); } return res; }
  function note(res, t) { // remember what was found, again and again better
    for (const r of res) { const s = list.find(s => hypot(s.x - r.x, s.y - r.y) < .22 + .1 * r.d && abs(s.h - r.h) < .07); if (s) { const k = 1 / Math.min(4, ++s.n); s.x += (r.x - s.x) * k; s.y += (r.y - s.y) * k; s.h += (r.h - s.h) * k; s.wide += (r.wide - s.wide) * k; s.deep += (r.deep - s.deep) * k; s.p += Math.min(4, r.p); s.t = t; s.near = Math.min(s.near, r.d); if (r.d < 2.4) s.best = Math.max(s.best, r.p); } else list.push({ id: ++id, n: 1, t, x: r.x, y: r.y, h: r.h, wide: r.wide, deep: r.deep, p: Math.min(4, r.p), near: r.d, best: r.d < 2.4 ? r.p : 0, t0: t }); } if (list.length > 40) list.splice(0, list.length - 40);
  }
  return { feed, work, get list() { return list; }, get raw() { return raw; }, get job() { return job; }, get shots() { return shots; }, good(s) { return s.near < 2.3 && s.wide > .24 && (s.n > 1 && s.best > 2 || s.n > 2 && s.p / s.n > 1.4); }, // found surely enough to put something on it
    move(f) { for (const s of shots) f(s.p); for (const s of list) { const p = [s.x, s.y, s.h]; f(p); [s.x, s.y, s.h] = p; } } // f changes a place [east, north, up]
   , reset() { shots = []; job = null; list = []; last = null; raw = []; begun = -1e9; } };
})();
if (typeof module !== 'undefined') module.exports = Tops;
