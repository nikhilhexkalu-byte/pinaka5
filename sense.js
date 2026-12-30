'use strict';
/* Which way does this phone point? Reads the orientation sensors and keeps a second of history, so that a camera
   frame can be matched with the direction the phone had when that frame was taken.
   World axes: east, north, up. "North" is the sensor's own zero; mag and sync turn it into a direction phones can share. */
const Sense = (() => {
  const DEG = Fuse.DEG, wrap = Fuse.wrap, { sin, cos, atan2, asin, hypot, max, min } = Math;
  let on = false, turns = 0, moves = 0, hist = [], mag = null, magN = 0, sync = null, lm = null;
  const quat = (a, b, g) => { const z = a * DEG / 2, x = b * DEG / 2, y = g * DEG / 2, A = cos(x), B = cos(y), C = cos(z), a1 = sin(x), b1 = sin(y), c1 = sin(z);
    return [A * B * C - a1 * b1 * c1, a1 * B * C - A * b1 * c1, A * b1 * C + a1 * B * c1, A * B * c1 + a1 * b1 * C]; }; // W3C Z-X'-Y'' order
  const turn = ([w, x, y, z], [a, b, c]) => { const p = 2 * (y * c - z * b), q = 2 * (z * a - x * c), r = 2 * (x * b - y * a); return [a + w * p + y * r - z * q, b + w * q + z * p - x * r, c + w * r + x * q - y * p]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], az = v => atan2(v[0], v[1]), el = v => asin(max(-1, min(1, v[2])));
  const angle = () => (screen.orientation?.angle ?? window.orientation ?? 0) * DEG;
  const frameOf = q => { const a = angle(), c = cos(a), s = sin(a); return { f: turn(q, [0, 0, -1]), r: turn(q, [c, -s, 0]), u: turn(q, [s, c, 0]) }; }; // camera forward, screen right, screen up
  // The sensor slowly loses its zero direction. walk.js sees that in the picture; here it is taken out again, for everybody who asks for a direction
  const drift = q => { const b = Way.bias; if (!b) return q; const c = cos(b / 2), s = -sin(b / 2), [w, x, y, z] = q; return [c * w - s * z, c * x - s * y, c * y + s * x, c * z + s * w]; };
  function at(t) {
    const n = hist.length; if (!n) return null; if (t >= hist[n - 1].t) return hist[n - 1].q; let i = n - 1; while (i > 0 && hist[i - 1].t > t) i--; if (!i) return hist[0].q;
    const a = hist[i - 1], b = hist[i], u = (t - a.t) / (b.t - a.t || 1), sg = a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3] < 0 ? -1 : 1, q = a.q.map((v, j) => v * (1 - u) + b.q[j] * sg * u), l = hypot(...q); return q.map(v => v / l);
  }
  /* The sensors measure at an even pace, but when the phone is busy their news comes late and in bunches. This gives every value the time when it was really measured */
  const even = () => { let t = 0, gap = 16.7; const l = []; return now => { if (now - t > 250) { l.length = 0; t = now; } l.push(now); if (l.length > 120) l.shift(); if (l.length > 40) gap += (max(4, min(50, (now - l[0]) / (l.length - 1))) - gap) * .05; const e = t + gap; return t = e > now ? now : e + (now - e) * .04; }; }, when = even(), whenMoved = even();
  const learn = d => { magN++; mag = mag == null ? d : wrap(mag + wrap(d - mag) * max(.02, 1 / magN)); };
  function rel(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    const t = when(performance.now()), q = quat(e.alpha, e.beta, e.gamma); hist.push({ t, q }); if (hist.length > 90) hist.shift(); on = true; turns++;
    if (e.webkitCompassHeading != null && e.webkitCompassAccuracy >= 0 && e.webkitCompassAccuracy < 40) { const top = turn(drift(q), [0, 1, 0]); if (hypot(top[0], top[1]) > .6) learn(wrap(e.webkitCompassHeading * DEG - az(top))); } // iPhone
  }
  function abs(e) { // Android: same phone pose measured against magnetic north
    if (e.alpha == null || !hist.length) return; const a = quat(e.alpha, e.beta, e.gamma), b = drift(hist[hist.length - 1].q);
    const ax = [[0, 0, -1], [0, 1, 0]].map(v => turn(b, v)), i = hypot(ax[0][0], ax[0][1]) > hypot(ax[1][0], ax[1][1]) ? 0 : 1; learn(wrap(az(turn(a, [[0, 0, -1], [0, 1, 0]][i])) - az(ax[i])));
  }
  /* The motion sensor, for walk.js: steps, and how the phone gains speed (metres per second squared, east, north, up). An iPhone counts everything
     the other way round than other phones; gravity tells which kind it is. */
  let sign = 0; function feel(e) {
    const g = e.accelerationIncludingGravity, a = e.acceleration, t = whenMoved(performance.now()), n = hist.length; if (!g || g.x == null) return; moves++; Way.shake(hypot(g.x, g.y, g.z), t); if (!n || t - hist[n - 1].t > 100) return;
    const q = drift(hist[n - 1].q), w = turn(q, [g.x, g.y, g.z]); sign += (Math.sign(w[2]) - sign) * .1; const s = sign < 0 ? -1 : 1, v = a && a.x != null ? turn(q, [a.x, a.y, a.z]).map(c => c * s) : [w[0] * s, w[1] * s, w[2] * s - 9.81]; if (Math.abs(sign) > .5) Way.push(v, t);
  }
  return {
    // counts: how much both sensors have said so far. synced: he has set the common direction
    get on() { return on; }, get counts() { return [turns, moves]; }, get synced() { return sync != null; }, get landmark() { return lm; }, get compass() { return mag; },
    // Call it straight from a tap: iPhone only shows its question there.
    async start() {
      if (on) return true; const D = window.DeviceOrientationEvent; if (!D) return false;
      const ask = D.requestPermission ? D : window.DeviceMotionEvent?.requestPermission ? window.DeviceMotionEvent : null;
      try { await ask?.requestPermission(); } catch {} // whatever the answer, real readings below decide
      try { await window.DeviceMotionEvent?.requestPermission?.(); } catch {} addEventListener('devicemotion', feel, true); addEventListener('deviceorientation', rel, true); addEventListener('deviceorientationabsolute', abs, true);
      for (let i = 0; i < 12 && !on; i++) await new Promise(r => setTimeout(r, 100)); return on;
    },
    axes(t) { const q = on ? at(t) : null; return q && frameOf(drift(q)); },
    heading(t = performance.now()) { const A = this.axes(t); return A && hypot(A.f[0], A.f[1]) > .2 ? az(A.f) : null; },
    ray(x, y, F, A) { const v = [0, 1, 2].map(i => A.f[i] + A.r[i] * x / F - A.u[i] * y / F), l = hypot(...v); return v.map(c => c / l); }, // screen point (from the centre, y down) to a direction in the world
    proj(v, F, A) { const d = dot(v, A.f); return d > .05 ? [F * dot(v, A.r) / d, -F * dot(v, A.u) / d] : null; }, // and back
    az, el, dot,
    // Everyone points at the same far thing and taps once: from then on that direction is zero on all phones.
    mark() { const h = this.heading(); if (h == null) return false; sync = -h; lm = mag == null ? null : wrap(h + mag); return true; },
    unmark() { sync = lm = null; },
    // How to turn this phone's own angle into the shared one. others: [{ sync, lm }]
    frame(others) {
      if (!on) return null; if (sync != null) return { off: sync, s: 5 * DEG, by: 'mark' };
      const set = others.filter(o => o.sync); if (!set.length) return mag == null ? null : { off: mag, s: 20 * DEG, by: 'compass' };
      const l = set.map(o => o.lm).filter(v => v != null); if (!l.length || mag == null) return null;
      return { off: wrap(mag - atan2(l.reduce((s, v) => s + sin(v), 0), l.reduce((s, v) => s + cos(v), 0))), s: 22 * DEG, by: 'both' };
    }
  };
})();
