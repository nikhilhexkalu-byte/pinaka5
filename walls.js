'use strict';
/* Where does the floor end, and what stands there? A small model that was trained for this game looks at one camera picture. It also gets
   from the direction sensor how far below the horizon every pixel looks, so it knows where an empty floor would be, and only has to say
   what sticks out of it. People are not walls: it was taught to look past them. Used while a grenade or smoke is about, not all the time.
   It also tells walk.js roughly how far away everything is. The map stays fixed in the world while the phone turns.
   World axes here: x = east, y = up, z = south, metres, the phone at (0, eye, 0). */
const Walls = (() => {
  const EYE = 1.4, SHORT = 128, LONG = 224; let map = null, busy = false, last = -1e9;
  const pic = document.createElement('canvas'), g = pic.getContext('2d', { willReadFrequently: true });
  /* One look: video, focal length F in its pixels, axes A of the phone when the picture was taken (east, north, up), its place p (east, north, height). */
  async function look(video, F, A, p = [0, 0, EYE], stamp = null) { // stamp: the time of the picture, for eye.js
    if (!Nets.ready || busy || !A || !video.videoWidth) return map; busy = true; last = performance.now();
    try {
      const vw = video.videoWidth, vh = video.videoHeight, tall = vh >= vw, w = tall ? SHORT : LONG, h = tall ? LONG : SHORT, k = Math.max(vw / w, vh / h), f = F / k, d = new Float32Array(w * h); let small = null; // k: video pixels per pixel of the small picture
      if (Eye.ok) small = await Eye.ask({ x: (vw - w * k) / 2, y: (vh - h * k) / 2, w: w * k, h: h * k, W: w, H: h, fill: .467, stamp }).then(a => new ImageData(new Uint8ClampedArray(a.buffer), w, h), () => null);
      if (!small) { pic.width = w; pic.height = h; g.fillStyle = '#777'; g.fillRect(0, 0, w, h); g.drawImage(video, (w - vw / k) / 2, (h - vh / k) / 2, vw / k, vh / k); small = g.getImageData(0, 0, w, h); }
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) d[i] = -(A.f[2] + A.r[2] * (x + .5 - w / 2) / f - A.u[2] * (y + .5 - h / 2) / f);
      const u = await Nets.walls(small.data, w, h, d); // nets.js: the inverse distance times the height of the phone, for every fourth pixel
      return map = { u, w: w / 4, h: h / 4, f: f / 4, A, p, eye: p[2], t: last, k: 1 };
    } catch (e) { console.warn('walls', e); return map; } finally { busy = false; }
  }
  const spot = (m, i, j) => { const z = m.eye / Math.max(.02, m.u[j * m.w + i]) * m.k, x = (i + .5 - m.w / 2) / m.f, y = (j + .5 - m.h / 2) / m.f, a = m.A; return [(a.f[0] + a.r[0] * x - a.u[0] * y) * z, m.eye + (a.f[2] + a.r[2] * x - a.u[2] * y) * z, -(a.f[1] + a.r[1] * x - a.u[1] * y) * z]; }; // where a cell of the map lies in the world
  /* How far is the first thing in the way at bearing az, on the level a thrown grenade flies? Infinity if the way is free or not in the picture. */
  function ahead(az, wide = .06) {
    const m = map; if (!m || performance.now() - m.t > 4000) return Infinity; const l = [], n = m.w * m.h; if (!m.rays) { // for each cell once: direction, distance on the ground, height against the phone
      m.rays = [0, 1, 2].map(() => new Float32Array(n)); const k = m.k; m.k = 1; for (let i = 0; i < n; i++) { const [x, y, z] = spot(m, i % m.w, Math.floor(i / m.w)); m.rays[0][i] = Math.atan2(x, -z); m.rays[1][i] = Math.hypot(x, z); m.rays[2][i] = y - m.eye; } m.k = k; }
    const [a, d, h] = m.rays, k = m.k; for (let i = 0; i < n; i++) { const e = a[i] - az; if (Math.abs(e - 6.2832 * Math.round(e / 6.2832)) >= wide) continue; const y = m.eye + h[i] * k; if (y >= .35 && y <= 2.1) l.push(d[i] * k); }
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
  return { look, ahead, beyond, sheet, get ready() { return Nets.ready; }, get map() { return map; }, get last() { return last; }, get busy() { return busy; }, clear() { map = null; }, EYE };
})();
