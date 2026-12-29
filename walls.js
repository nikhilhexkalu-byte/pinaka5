'use strict';
/* Where does the floor end, and what stands there? A small model that was trained for this game looks at one camera picture. It also gets
   from the direction sensor how far below the horizon every pixel looks, so it knows where an empty floor would be, and only has to say
   what sticks out of it. People are not walls: it was taught to look past them. Used while a grenade or smoke is about, not all the time.
   It also tells walk.js roughly how far away everything is. The map stays fixed in the world while the phone turns.
   World axes here: x = east, y = up, z = south, metres, the phone at (0, eye, 0). */
const Walls = (() => {
  const EYE = 1.4, SHORT = 128, LONG = 224; let W = null, plan = null, map = null, busy = false, last = -1e9;
  const pic = document.createElement('canvas'), g = pic.getContext('2d', { willReadFrequently: true });
  // Weights: 8 bits each, with one scale per channel. fetch: get them; start: hand them to the graphics chip and run once, so that the first throw does not stutter
  const get = (u, how) => fetch(u).then(r => { if (!r.ok) throw Error('walls'); return r[how](); });
  const load = (base, v) => Promise.all([get(base + 'walls.json' + v, 'json'), get(base + 'walls.bin' + v, 'arrayBuffer')]);
  async function start([j, b]) {
    await tf.ready(); W = j.weights.map(({ at, shape, k, full }) => {
      const n = shape.reduce((a, c) => a * c, 1); if (full) return tf.tensor(new Float32Array(b.slice(at, at + n * 4)), shape);
      const q = new Int8Array(b, at, n), m = shape[j.deep[at] ? 2 : 3], s = new Float32Array(b.slice(k, k + 4 * m)), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = q[i] * s[i % m]; return tf.tensor(o, shape); });
    plan = j.plan; await run(tf.zeros([1, LONG, SHORT, 3]), tf.zeros([1, LONG, SHORT, 1]));
  }
  // The network as a list of steps; every step may use the result of any earlier one.
  function net(x, p) {
    const o = [x, p], at = i => o[i], shrink = (t, h, w) => t.shape[1] === h ? t : tf.avgPool(t, [t.shape[1] / h, t.shape[2] / w], [t.shape[1] / h, t.shape[2] / w], 'valid');
    for (const s of plan) {
      const a = at(s.a); let r;
      if (s.op === 'conv') r = tf.add(tf.conv2d(a, W[s.w], s.s || 1, s.p || 0), W[s.b]); else if (s.op === 'deep') r = tf.add(tf.depthwiseConv2d(a, W[s.w], s.s || 1, s.p || 0), W[s.b]);
      else if (s.op === 'add') r = tf.add(a, at(s.c)); else if (s.op === 'up') r = tf.image.resizeNearestNeighbor(a, [a.shape[1] * 2, a.shape[2] * 2]); else if (s.op === 'down') r = tf.concat([a, shrink(at(1), a.shape[1], a.shape[2])], 3); // the floor again, at this size
      else if (s.op === 'end') r = tf.add(tf.relu(shrink(at(1), a.shape[1], a.shape[2])), tf.softplus(a));
      o.push(s.act ? tf.relu6(r) : r);
    }
    return o[o.length - 1];
  }
  async function run(x, p) { const q = tf.tidy(() => net(x, p)), a = await q.data(); tf.dispose([q, x, p]); return a; }
  /* One look: video, focal length F in its pixels, axes A of the phone when the picture was taken (east, north, up), its place p (east, north, height). */
  async function look(video, F, A, p = [0, 0, EYE]) {
    if (!plan || busy || !A || !video.videoWidth) return map; busy = true; last = performance.now();
    try {
      const vw = video.videoWidth, vh = video.videoHeight, tall = vh >= vw, w = tall ? SHORT : LONG, h = tall ? LONG : SHORT, k = Math.max(vw / w, vh / h) , d = new Float32Array(w * h); pic.width = w; pic.height = h; // k: video pixels per pixel of the small picture
      g.fillStyle = '#777'; g.fillRect(0, 0, w, h); g.drawImage(video, (w - vw / k) / 2, (h - vh / k) / 2, vw / k, vh / k); const f = F / k;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) d[i] = -(A.f[2] + A.r[2] * (x + .5 - w / 2) / f - A.u[2] * (y + .5 - h / 2) / f);
      const img = tf.tidy(() => tf.expandDims(tf.sub(tf.div(tf.browser.fromPixels(g.getImageData(0, 0, w, h)), 127.5), 1), 0)), u = await run(img, tf.tensor4d(d, [1, h, w, 1]));
      return map = { u, w: w / 4, h: h / 4, f: f / 4, A, p, eye: p[2], t: last, k: 1 };
    } catch (e) { console.warn('walls', e); return map; } finally { busy = false; }
  }
  const spot = (m, i, j) => { const z = m.eye / Math.max(.02, m.u[j * m.w + i]) * m.k, x = (i + .5 - m.w / 2) / m.f, y = (j + .5 - m.h / 2) / m.f, a = m.A; return [(a.f[0] + a.r[0] * x - a.u[0] * y) * z, m.eye + (a.f[2] + a.r[2] * x - a.u[2] * y) * z, -(a.f[1] + a.r[1] * x - a.u[1] * y) * z]; }; // where a cell of the map lies in the world
  /* How far is the first thing in the way at bearing az, on the level a thrown grenade flies? Infinity if the way is free or not in the picture. */
  function ahead(az, wide = .06) {
    const m = map; if (!m || performance.now() - m.t > 4000) return Infinity; const l = [];
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const [x, y, z] = spot(m, i, j); if (y < .35 || y > 2.1) continue; const e = Math.atan2(x, -z) - az; if (Math.abs(e - 6.2832 * Math.round(e / 6.2832)) < wide) l.push(Math.hypot(x, z)); }
    if (l.length < 6) return Infinity; l.sort((a, b) => a - b); return l[Math.floor(l.length * .22)];
  }
  /* Somebody or something d metres away can be seen in that direction, so the wall there must be further away than that.
     One picture is wrong by about the same factor everywhere, so the whole map moves back (k). */
  function beyond(az, d) { if (!map || az == null) return; const w = ahead(az); if (w < d) map.k = Math.min(2, map.k * d / w); }
  /* The same map as a sheet of points for the 3D world: whatever lies behind it is hidden. It sits a little deeper than measured, so that
     nothing vanishes just because the measuring is not exact. */
  function sheet(m = map) {
    const w = m.w + 2, h = m.h + 2, o = new Float32Array(w * h * 3); let n = 0;
    for (let j = -1; j <= m.h; j++) for (let i = -1; i <= m.w; i++) { const [x, y, z] = spot(m, Math.max(0, Math.min(m.w - 1, i)), Math.max(0, Math.min(m.h - 1, j))), I = i < 0 ? -m.w * .2 : i === m.w ? m.w * 1.2 : i + .5, J = j < 0 ? -m.h * .2 : j === m.h ? m.h * 1.2 : j + .5, d = Math.hypot(x, y - m.eye, z), k = d * 1.13 + .3, a = m.A, X = (I - m.w / 2) / m.f, Y = (J - m.h / 2) / m.f, v = [a.f[0] + a.r[0] * X - a.u[0] * Y, a.f[2] + a.r[2] * X - a.u[2] * Y, -(a.f[1] + a.r[1] * X - a.u[1] * Y)], l = Math.hypot(...v); o[n++] = v[0] / l * k; o[n++] = m.eye + v[1] / l * k; o[n++] = v[2] / l * k; }
    return { points: o, w, h, t: m.t, k: m.k };
  }
  return { fetch: load, start, look, ahead, beyond, sheet, get ready() { return !!plan; }, get map() { return map; }, get last() { return last; }, get busy() { return busy; }, clear() { map = null; }, EYE };
})();
