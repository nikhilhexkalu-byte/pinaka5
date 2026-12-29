'use strict';
/* Who was marked, and how much of that body can the camera really see?
   The joints model also guesses joints behind a wall. A second small model says which part of the picture shows a person at all,
   so a bullet only counts where the body is visible. People are told apart by the colours of their clothes: 14 shares each for
   chest, thighs and shins. Only these numbers are kept or sent to the room, never a picture. */
const Mark = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const line = (P, x) => { let i = 1; while (i < P.length - 1 && x > P[i][0]) i++; const [a, b] = [P[i - 1], P[i]]; return b[1] + (a[1] - b[1]) * clamp((b[0] - x) / (b[0] - a[0]), 0, 1); };
  const N = 17, HUES = 8, GREYS = 6, BINS = HUES + GREYS, PARTS = ['top', 'thigh', 'shin'];
  const SEEN = .62; // from this chance on, a spot of the picture is a person. Measured on 260 photos of half hidden people.

  /* ---------- the visible part of the body ---------- */
  // a: N x N chances over the cropped picture; u, v: 0 to 1 across it
  function outline(a) {
    const at = (u, v) => { const x = clamp(u * (N - 1), 0, N - 1.001), y = clamp(v * (N - 1), 0, N - 1.001), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, k = j * N + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + N] * (1 - p) + a[k + N + 1] * p) * q; };
    const near = (u, v, r) => { let m = at(u, v); for (let i = 0; i < 8 && m < SEEN; i++) m = Math.max(m, at(u + Math.cos(i * .785) * r, v + Math.sin(i * .785) * r)); return m; };
    const bodies = () => { // the separate people in the picture: middle of the chest and height of each, the biggest first
      const todo = [...a].map(v => v > .5), out = []; for (let k = 0; k < N * N; k++) if (todo[k]) { const q = [k]; todo[k] = false; let n = 0, x0 = N, x1 = 0, y0 = N, y1 = 0; while (q.length) { const c = q.pop(), x = c % N, y = (c - x) / N; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < N && Y < N && todo[Y * N + X]) { todo[Y * N + X] = false; q.push(Y * N + X); } } } if (n > 1) out.push({ n, x: (x0 + x1) / 2 / (N - 1), h: (y1 - y0 + 1) / (N - 1), y: (y0 + (y1 - y0) * .33) / (N - 1) }); }
      return out.sort((p, q) => q.n - p.n);
    };
    return { a, at, near, bodies, hit: (u, v, r) => near(u, v, r) >= SEEN };
  }
  // o: person from makePerson in crop units of size G. all: share of chest and head in view; from, to: visible stretch of the chest, 0 = shoulders, 1 = hips
  function cover(o, s, G) {
    const on = (x, y) => s.at(x / G, y / G) > .5, X = o.mh[0] - o.ms[0], Y = o.mh[1] - o.ms[1]; let n = 0, from = 1, to = 0;
    for (let i = 0; i < 6; i++) { const q = .04 + i * .184, c = [-.6, 0, .6].filter(j => on(o.ms[0] + X * q + j * o.br, o.ms[1] + Y * q)).length; n += c; if (c) { from = Math.min(from, q); to = Math.max(to, q); } }
    const head = on(o.head[0], o.head[1]) || on(o.head[0], o.head[1] - o.hr * .5); n += (on(o.head[0], o.head[1]) + on(o.head[0], o.head[1] - o.hr * .5)) * 1.5;
    return { all: n / 21, head, from: head ? 0 : from - .04, to: Math.min(1, to + .09) };
  }

  /* ---------- the clothes ---------- */
  function bins(list, gain) { // share of each colour and of each grey
    const h = new Array(BINS).fill(0);
    for (const c of list) {
      const r = Math.min(255, c[0] * gain[0]), g = Math.min(255, c[1] * gain[1]), b = Math.min(255, c[2] * gain[2]), V = Math.max(r, g, b), C = V - Math.min(r, g, b), w = soft(.1, .25, C / (V || 1)) * soft(18, 50, V);
      if (w > 0) { const x = (V === r ? ((g - b) / C + 6) % 6 : V === g ? (b - r) / C + 2 : (r - g) / C + 4) / 6 * HUES, i = Math.floor(x), p = x - i; h[i % HUES] += w * (1 - p); h[(i + 1) % HUES] += w * p; }
      const L = clamp(((.3 * r + .6 * g + .1 * b) / 255) ** .75 * (GREYS - 1), 0, GREYS - 1.001), i = Math.floor(L), p = L - i; h[HUES + i] += (1 - w) * (1 - p); h[HUES + i + 1] += (1 - w) * p;
    }
    return h.map(v => v / list.length);
  }
  // data: RGBA pixels of the crop, G wide. tone: its mean colour. Only spots where the outline shows a person are read.
  function clothes(data, G, o, s, tone) {
    const k = o.k, ok = i => k[i] && k[i][2] > .28, got = { top: [], thigh: [], shin: [] };
    const add = (l, x, y) => { if (s && s.at(x / G, y / G) < SEEN) return; x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > G - 2 || y > G - 2) return; let r = 0, g = 0, b = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((y + j) * G + x + i) * 4; r += data[q]; g += data[q + 1]; b += data[q + 2]; } l.push([r / 9, g / 9, b / 9]); };
    const hips = ok(11) && ok(12), w = Math.max(Math.abs(k[5][0] - k[6][0]), hips ? Math.abs(k[11][0] - k[12][0]) : 0, o.t * .42) * .43; // seen from the side the shoulders fall together
    for (let i = 0; i < 11; i++) for (let j = 0; j < 13; j++) { const u = -1 + 2 * (i + .5) / 11, v = .06 + .86 * (j + .5) / 13; add(got.top, o.ms[0] * (1 - v) + o.mh[0] * v + u * w, o.ms[1] * (1 - v) + o.mh[1] * v); }
    const leg = (a, b, r, l, from, to, n) => { if (!ok(a) || !ok(b)) return; const x = k[b][0] - k[a][0], y = k[b][1] - k[a][1], m = Math.hypot(x, y) || 1; for (let i = 0; i < n; i++) for (const j of [-1, -.5, 0, .5, 1]) { const u = from + (to - from) * (i + .5) / n; add(l, k[a][0] + x * u - y / m * r * j, k[a][1] + y * u + x / m * r * j); } };
    for (const [h, n, a] of [[11, 13, 15], [12, 14, 16]]) { leg(h, n, o.t * .11, got.thigh, .12, .92, 9); leg(n, a, o.t * .075, got.shin, .1, .85, 8); }
    if (got.top.length < 36) return null; const m = (tone[0] + tone[1] + tone[2]) / 3 || 1, e = clamp(118 / m, .6, 2.2) ** .3, gain = tone.map(v => (1 + .35 * (m / (v || 1) - 1)) * e), out = {}; // a third of the way towards neutral light: more would let a coloured wall change the shirt
    for (const p of PARTS) out[p] = got[p].length >= 12 ? bins(got[p], gain) : null; return out;
  }
  /* What a likeness proves: log of how much more often it comes from the same person than from a stranger, part by part.
     From 462 true and 6242 false pairs in street videos. Legs count less: they are often hidden, or behind a bag. */
  const PROOF = { top: [[.4, -4.5], [.5, -3.4], [.6, -1.8], [.75, -1], [.84, -.2], [.9, 1], [.94, 1.9], [.96, 3], [1, 3.8]], thigh: [[.3, -3], [.5, -2.4], [.7, -1.5], [.8, -.4], [.88, .3], [.94, 1.2], [1, 2.3]], shin: [[.3, -1.5], [.6, -1.2], [.7, -.8], [.85, .2], [.94, .7], [1, 1.5]] };
  // The camera sets its brightness anew whenever a white wall or the sky comes into view, so b is also tried a little darker and brighter.
  const LIGHT = [[1, 0], [.82, .4], [1.22, .4], [.67, .8], [1.5, .8]].map(([k, pay]) => ({ pay, to: [...Array(GREYS)].map((_, i) => { const x = Math.min(GREYS - 1.001, i * k), j = Math.floor(x); return [j, x - j]; }) }));
  function proof(a, b) {
    if (!a || !b) return 0; let top = -99;
    for (const { pay, to } of LIGHT) {
      let l = -pay; for (const p of PARTS) { const x = a[p], y = b[p]; if (!x || !y) continue; let q = 0; for (let i = 0; i < HUES; i++) q += Math.sqrt(x[i] * y[i]); const g = new Array(GREYS).fill(0); to.forEach(([j, u], i) => { g[j] += y[HUES + i] * (1 - u); g[j + 1] += y[HUES + i] * u; }); for (let i = 0; i < GREYS; i++) q += Math.sqrt(x[HUES + i] * g[i]); l += line(PROOF[p], q); }
      top = Math.max(top, l);
    }
    return top;
  }
  // running mean of several looks; every part counts its own pictures (n), so a bad first view of the legs is soon outweighed
  function mix(a, b, least = 0) { if (!a || !b) return a || b; const o = { n: {} }; for (const p of PARTS) { const n = a.n?.[p] ?? 1, w = Math.max(least, 1 / (n + 1)); o[p] = a[p] && b[p] ? a[p].map((v, i) => v * (1 - w) + b[p][i] * w) : a[p] || b[p]; o.n[p] = a[p] && b[p] ? Math.min(n + 1, 99) : 1; } return o; }
  const D = '0123456789abcdefghijklmnopqrstuvwxyz', pack = a => PARTS.map(p => a[p] ? a[p].map(v => D[Math.round(Math.sqrt(clamp(v, 0, 1)) * 35)]).join('') : '-'.repeat(BINS)).join('');
  function unpack(t) { if (typeof t !== 'string' || !/^[0-9a-z]{14}([0-9a-z]{14}|-{14}){2}$/.test(t)) return null; const o = {}; PARTS.forEach((p, n) => { const s = t.slice(n * BINS, n * BINS + BINS); if (s[0] === '-') return o[p] = null; const v = [...s].map(c => (D.indexOf(c) / 35) ** 2), m = v.reduce((a, b) => a + b, 0); o[p] = m ? v.map(q => q / m) : null; }); return o.top ? o : null; }

  /* ---------- the people one phone has marked ---------- */
  function book(max = 14) {
    const all = [], turn = a => a - 6.2832 * Math.round(a / 6.2832), fits = (e, look) => Math.max(proof(e.look, look), proof(e.first, look));
    // How sure is it that the person now in view is e? Clothes, plus the last place: nobody jumps across the street in a second.
    // at: { az, d } bearing and distance, or null when this phone does not know where it points
    function odds(e, z, now) {
      let l = fits(e, z.look); const dt = (now - e.t) / 1000; if (dt < 4 && z.at && e.at) { const go = Math.hypot(turn(z.at.az - e.at.az) * Math.min(z.at.d, e.at.d), (z.at.d - e.at.d) * .4), can = .7 + 2.6 * dt; l += go < can ? 1.6 * (1 - dt / 4) : -clamp((go - can) * 1.2, 0, 5); } return l;
    }
    const find = (z, now, only) => { let best = null, top = only ? .7 : 1; for (const e of only ? [only] : all) { const l = odds(e, z, now) - (!only && now - e.t > 1500 ? .8 : 0); if (l > top) { top = l; best = e; } } return best; };
    return { all, odds, find, fits,
      add(z, now, more) { const e = { look: z.look, first: z.look, at: z.at, t: now, n: 1, ...more }; all.push(e); if (all.length > max) all.splice(all.findIndex(q => q !== e), 1); return e; },
      drop(e) { const i = all.indexOf(e); if (i >= 0) all.splice(i, 1); }, clear() { all.length = 0; },
      /* Is the body in this picture still the one from a moment ago, and is it a marked one?
         o: what step gave for the last picture, or null. z: { look, at, near, all }: near = close enough to be the same body, all = share of it in view.
         A marked person keeps the mark only while the clothes fit in every picture. One weak picture is let through, two are not.
         If only the head looks out from behind something there are no clothes to judge: then the place alone decides. */
      step(o, z, now, only) {
        const e0 = o && z.near && o.mem && (!only || o.mem === only) ? o.mem : null, blind = !z.look; if (e0 && !e0.look && !blind) e0.look = e0.first = z.look; // the first clear view of him
        const p = e0 ? fits(e0, z.look) : proof(o?.look, z.look), held = e0 && (blind || p >= .7 || (p >= -1 && o.sure)) ? e0 : null;
        const e = held || find(z, now, only), same = !!o && z.near && (held ? true : !e0 && !e && p > -2.5), r = { mem: e, sure: held ? blind ? o.sure : p >= 1.5 : !!e, same, look: same && o.look ? mix(o.look, z.look, .1) : z.look };
        if (e) { const q = held ? p : fits(e, z.look); if (z.look && z.all > .7) { if (held && e.n < 7 && q > .7) { e.first = mix(e.first, z.look); e.n++; } if (q > 2 || (held && e.n < 7)) e.look = mix(e.look, z.look, .05); } e.at = z.at; e.t = now; } // the light changes slowly
        return r;
      }
    };
  }
  return { N, SEEN, outline, cover, clothes, proof, mix, pack, unpack, book };
})();
if (typeof module !== 'undefined') module.exports = Mark;
