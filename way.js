'use strict';
/* The way of the player for the game: where the phone is and how it is really turned. A worker (track.js) does the hard part with walk.js. Here is its last
   answer, and the motion sensor carries it on until the next one comes. Without a worker walk.js runs right here. Everything else is as in walk.js. */
const Way = (() => {
  const zero = b => ({ at: -1, p: [0, 0, Walk.EYE], v: [0, 0, 0], err: [0, 0, 0], off: [0, 0, 0], trust: 1, bias: b, seen: -1e9, info: { by: '' } }), now = () => performance.now(), imu = []; // imu: the last second of the motion sensor
  let work = null, last = zero(0), turn = 0, sent = 0, count = 0, waits = 0, out = [], tops = [], ms = 0, grown = null, taught = null, scaled = null; // waits: pictures the worker has not answered yet. count: how many in a row, -1: no worker. out: what the motion sensor said since the last picture. ms: how long the worker needs for a picture. scaled: who waits for the answer to hint()
  Walk.grown = k => { const [x, y] = Walk.pos; Tops.move(p => { p[0] = x + (p[0] - x) * k; p[1] = y + (p[1] - y) * k; p[2] *= k; }); grown?.(k); };
  function start() {
    if (work || count < 0 || (window.__inline && !window.__aside) || typeof Worker === 'undefined') return;
    try { work = new Worker('track.js'); work.onmessage = hear; work.onerror = e => { console.warn('track', e.message); if (last.at < 0) give(); }; work.postMessage({ t: 'reset', turn }); } catch (e) { console.warn('track', e); give(); } }
  function give() { work?.terminate(); work = null; count = -1; waits = 0; out = []; tops = []; Walk.reset(); Tops.reset(); } // it does not work on this phone: from now on right here
  function hear(e) {
    const m = e.data; if (m.t === 'way') { count = 0; waits = Math.max(0, waits - 1); ms += (m.ms - ms) * (ms ? .1 : 1); } if (m.turn !== turn) return;
    if (m.t === 'way') { last = m; const [x, y] = m.p; for (const k of m.sizes) { for (const s of tops) { s.x = x + (s.x - x) * k; s.y = y + (s.y - y) * k; s.h *= k; } grown?.(k); } if (m.learned) taught = m.learned; }
    else if (m.t === 'tops') tops = m.list.map(s => Object.assign(tops.find(o => o.id === s.id) || {}, s)); // the same object for the same table, because things lie on it
    else if (m.t === 'scale') scaled?.(m.k); }
  return {
    start, set grown(f) { grown = f; }, get inline() { return !work; }, get ms() { return ms; },
    shake(size, t) { if (work) out.push(t, size, NaN, 0, 0); else Walk.shake(size, t); },
    push(a, t) { imu.push([t, ...a]); while (imu.length > 90) imu.shift(); if (!work) return Walk.push(a, t); const n = out.length; if (n && out[n - 5] === t) { out[n - 3] = a[0]; out[n - 2] = a[1]; out[n - 1] = a[2]; } if (n > 1500) out.splice(0, 750); },
    ready(t) { return !work || waits < 2 || t - sent > 700; }, // one picture is in work, and one more may wait
    picture(o) { // { g: grey bytes, w, h, F, A, at, spin, spins, shun, tops }
      if (work && waits && ++count > 5) give(); // no answer again and again
      if (!work) { Walk.shun = o.shun; Walk.feed(o.g, o.w, o.h, o.F, o.A, o.at, o.spin, o.spins); if (o.tops && /ground|pins/.test(Walk.info.by)) Tops.feed(Walk.clear, o.w, o.h, o.F, Walk.fix(o.A), Walk.pos, o.at); return; }
      waits++; sent = now(); const f = Float64Array.from(out); out = []; work.postMessage({ t: 'pic', turn, imu: f, ...o }, [o.g.buffer, f.buffer]); },
    work(t) { if (!work && Tops.job) Tops.work(t); }, // tables: only without a worker
    async hint(m) { // what walls.js saw. Afterwards m.k says by how much it was wrong
      if (!m) return; if (!work) { Walk.hint(m); return; } const { u, w, h, f, A, p } = m; work.postMessage({ t: 'hint', turn, m: { u, w, h, f, A, p } }); const k = await new Promise(ok => { scaled = ok; setTimeout(ok, 160, 0); }); if (k) m.k = k; },
    learned() { if (!work) return Walk.learned(); const l = taught; taught = null; return l; },
    fix(A) { return work ? Walk.turned(A, last.off) : Walk.fix(A); }, get bias() { return work ? last.bias : Walk.bias; }, get seen() { return work ? last.seen : Walk.seen; }, get speed() { return work ? Math.hypot(last.v[0], last.v[1]) : Walk.speed; }, get info() { return work ? last.info : Walk.info; }, get pos() { return work ? last.p : Walk.pos; }, get tops() { return work ? tops : Tops.list; },
    at(t) { // the place at that moment: the last answer, and what the sensor says since then
      if (!work) return Walk.at(t); const p = [...last.p], v = [...last.v], end = Math.min(t, last.at + 350), n = imu.length; let t0 = last.at; if (t0 < 0 || end <= t0) return p;
      if (last.trust && n > 2 && imu[n - 1][0] > t0) { for (let i = 0; i < n && t0 < end; i++) { const e = i < n - 1 ? Math.min(end, (imu[i][0] + imu[i + 1][0]) / 2) : end; if (e <= t0) continue; const s = (e - t0) / 1000; for (let k = 0; k < 3; k++) { const a = imu[i][k + 1] * last.trust - last.err[k]; p[k] += v[k] * s + a * s * s / 2; v[k] += a * s; } t0 = e; } }
      else for (let k = 0; k < 3; k++) p[k] += v[k] * (end - t0) / 1000; return p; },
    clear() { tops = []; Tops.reset(); work?.postMessage({ t: 'clear', turn }); }, // forget the tables
    reset() { turn++; last = zero(last.bias); tops = []; taught = null; Walk.reset(); Tops.reset(); work?.postMessage({ t: 'reset', turn }); } };
})();
