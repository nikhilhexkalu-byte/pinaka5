'use strict';
/* The worker: it follows the way of the phone (walk.js) and looks for real tables (tops.js) on another core, so that the game never waits for it. way.js talks to it. */
importScripts('walk.js', 'tops.js');
let turn = 0, sizes = [], n = 0; // turn: number of the match; answers for an old one are thrown away. sizes: how the world was resized since the last answer
Walk.grown = k => { sizes.push(k); const [x, y] = Walk.pos; Tops.move(p => { p[0] = x + (p[0] - x) * k; p[1] = y + (p[1] - y) * k; p[2] *= k; }); };
onmessage = e => {
  const m = e.data; if (m.t === 'reset') { turn = m.turn; Walk.reset(); Tops.reset(); sizes = []; return; } if (m.turn !== turn) return; if (m.t === 'clear') return Tops.reset(); if (m.t === 'hint') return postMessage({ t: 'scale', turn, k: Walk.hint(m.m) }); if (m.t !== 'pic') return;
  const t0 = performance.now(), s = m.imu; for (let i = 0; i < s.length; i += 5) { Walk.shake(s[i + 1], s[i]); if (s[i + 2] === s[i + 2]) Walk.push([s[i + 2], s[i + 3], s[i + 4]], s[i]); } // five numbers each: time, how strong, east, north, up (not a number: only the strength is known)
  Walk.shun = m.shun; Walk.feed(m.g, m.w, m.h, m.F, m.A, m.at, m.spin, m.spins); const by = Walk.info.by; postMessage({ t: 'way', turn, sizes, learned: ++n % 8 ? null : Walk.learned(), ms: performance.now() - t0, ...Walk.state }); sizes = [];
  if (m.tops && (by === 'ground' || by === 'pins')) { Tops.feed(Walk.clear, m.w, m.h, m.F, Walk.fix(m.A), Walk.pos, m.at); if (Tops.job && Tops.work(12)) postMessage({ t: 'tops', turn, list: Tops.list }); }
};
