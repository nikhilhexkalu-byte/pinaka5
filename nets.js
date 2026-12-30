'use strict';
/* The small models that look at the picture: the joints of a person (MoveNet), the outline of everybody who is visible (BodyPix), and the walls (trained for
   this game). They need 20 to 40 milliseconds each time. So that the game never waits for them they run in a worker, on another core of the phone, as
   WebAssembly. A phone on which that is slow or impossible runs them on the graphics chip, as before. This file is both: the worker, and the game's side of it. */
const Nets = (() => {
  const LIB = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js', inside = typeof document === 'undefined', SLOW = 150, SHORT = 128, LONG = 224, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(); // inside: this is the worker. SLOW: ms for one look at a person
  let model = null, shape = null, W = null, plan = null;

  /* ---------- the models ---------- */
  const get = (u, how) => fetch(u).then(r => { if (!r.ok) throw Error('file ' + u); return r[how](); });
  async function graph(url, from, to, size, tell) { // from, to: its share of the loading bar in percent
    const res = await fetch(url); if (!res.ok) throw Error('model'); const rd = res.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(Math.min(to, from + n / size * (to - from))); }
    const m = JSON.parse(await new Blob(parts).text()), bin = atob(m.weights), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return tf.loadGraphModel(tf.io.fromMemory({ modelTopology: m.topology, weightSpecs: m.specs, weightData: buf.buffer }));
  }
  async function loadPeople(tell) {
    model = await graph('model.json', 10, 80, 6.4e6, tell); // MoveNet Lightning (Google, Apache-2.0), tfjs conversion from @vladmandic/human-models (MIT)
    shape = await graph('outline.json', 80, 96, 1.6e6, tell).catch(e => { console.warn(e); return null; }); // BodyPix (Google, Apache-2.0). Without it the game trusts the joints alone
  }
  async function loadWalls(base, v) { // weights: 8 bits each, with one scale per channel
    const [j, b] = await Promise.all([get(base + 'walls.json' + v, 'json'), get(base + 'walls.bin' + v, 'arrayBuffer')]); W = j.weights.map(({ at, shape, k, full }) => {
      const n = shape.reduce((a, c) => a * c, 1); if (full) return tf.tensor(new Float32Array(b.slice(at, at + n * 4)), shape);
      const q = new Int8Array(b, at, n), m = shape[j.deep[at] ? 2 : 3], s = new Float32Array(b.slice(k, k + 4 * m)), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = q[i] * s[i % m]; return tf.tensor(o, shape); });
    plan = j.plan; await wallsHere(new Uint8ClampedArray(LONG * SHORT * 4), SHORT, LONG, new Float32Array(LONG * SHORT)); // run once, so that the first throw does not stutter
  }
  const pixels = (d, w, h) => tf.browser.fromPixels({ data: new Uint8Array(d.buffer, d.byteOffset, d.length), width: w, height: h }); // d: red, green, blue and one more for each pixel
  async function peopleHere(d, n, lum) { // the joints, and for a grid over the picture the chance that a person is there. d: n x n pixels
    const o = tf.tidy(() => {
      const x = tf.expandDims(pixels(d, n, n), 0), l = [model.execute(tf.cast(tf.round(tf.image.resizeBilinear(x, [192, 192])), 'int32'))];
      if (shape) l.push(tf.sigmoid(shape.execute(tf.sub(tf.clipByValue(tf.mul(tf.image.resizeBilinear(x, [257, 257]), clamp(95 / Math.max(8, lum), 1, 4) / 127.5), 0, 2), 1), 'float_segments'))); return l; }); // dark pictures are made brighter for the outline
    const [joints, out] = await Promise.all(o.map(q => q.data())); o.forEach(q => q.dispose()); return { joints, out };
  }
  function net(x, p) { // the network of the walls is a list of steps; every step may use the result of any earlier one
    const o = [x, p], at = i => o[i], shrink = (t, h, w) => t.shape[1] === h ? t : tf.avgPool(t, [t.shape[1] / h, t.shape[2] / w], [t.shape[1] / h, t.shape[2] / w], 'valid');
    for (const s of plan) {
      const a = at(s.a); let r;
      if (s.op === 'conv') r = tf.add(tf.conv2d(a, W[s.w], s.s || 1, s.p || 0), W[s.b]); else if (s.op === 'deep') r = tf.add(tf.depthwiseConv2d(a, W[s.w], s.s || 1, s.p || 0), W[s.b]);
      else if (s.op === 'add') r = tf.add(a, at(s.c)); else if (s.op === 'up') r = tf.image.resizeNearestNeighbor(a, [a.shape[1] * 2, a.shape[2] * 2]); else if (s.op === 'down') r = tf.concat([a, shrink(at(1), a.shape[1], a.shape[2])], 3); // the floor again, at this size
      else if (s.op === 'end') r = tf.concat([tf.relu(shrink(at(1), a.shape[1], a.shape[2])), a], 3); // the last step is done below
      o.push(s.act ? tf.relu6(r) : r);
    }
    return o[o.length - 1];
  }
  async function wallsHere(d, w, h, p) { // p: how far below the horizon every pixel looks. Returns the inverse distance for every fourth pixel
    const q = tf.tidy(() => net(tf.expandDims(tf.sub(tf.div(pixels(d, w, h), 127.5), 1), 0), tf.tensor4d(p, [1, h, w, 1]))), a = await q.data(), u = new Float32Array(a.length / 2); q.dispose(); for (let i = 0; i < u.length; i++) { const v = a[i * 2 + 1]; u[i] = a[i * 2] + (v > 20 ? v : Math.log1p(Math.exp(v))); } return u;
  }

  /* ---------- the worker ---------- */
  if (inside) {
    const no = e => postMessage({ t: 'no', why: String(e?.message || e) }); self.regeneratorRuntime ??= null;
    onmessage = async e => {
      const m = e.data; try {
        if (m.t === 'load') {
          importScripts(m.lib, m.base + 'tf_wasm.js' + m.v); const one = m.base + 'tf_simd.wasm' + m.v; tf.wasm.setWasmPaths({ 'tfjs-backend-wasm-simd.wasm': one, 'tfjs-backend-wasm.wasm': one, 'tfjs-backend-wasm-threaded-simd.wasm': one }); if (!await tf.env().getAsync('WASM_HAS_SIMD_SUPPORT')) return no('no simd');
          tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false); if (!await tf.setBackend('wasm')) return no('no wasm'); await tf.ready(); await loadPeople(p => postMessage({ t: 'bar', p }));
          let ms = 1e9; const d = new Uint8ClampedArray(m.n * m.n * 4).fill(90); for (let i = 0; i < 4; i++) { const t = now(); await peopleHere(d, m.n, 90); ms = Math.min(ms, now() - t); } if (ms > SLOW) return no('slow ' + ms.toFixed(0)); postMessage({ t: 'ready', outline: !!shape, ms });
          try { await loadWalls(m.base, m.v); postMessage({ t: 'walls' }); } catch (e) { console.warn('walls', e); postMessage({ t: 'walls', no: true }); }
        } else if (m.t === 'see') { const t = now(), r = await peopleHere(m.d, m.n, m.lum); postMessage({ t: 'out', id: m.id, r, ms: now() - t }); } else if (m.t === 'look') { const r = await wallsHere(m.d, m.w, m.h, m.p); postMessage({ t: 'out', id: m.id, r }, [r.buffer]); }
      } catch (e) { if (m.id) postMessage({ t: 'out', id: m.id, no: String(e?.message || e) }); else no(e); } };
    return {};
  }

  /* ---------- the game's side ---------- */
  let work = null, id = 0, up = false, ready = false, ms = 0, bad = 0, why = '', last = null; const wait = new Map(); // up: people can be looked for. ready: the walls too. bad: questions without an answer. why: the reason why there is no worker
  const lib = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('lib')); document.head.append(s); });
  const ask = o => new Promise((yes, no) => { const n = o.id = ++id, late = setTimeout(() => { if (!wait.delete(n)) return; no(Error('no answer')); if (!document.hidden && ++bad > 2 && work) { fall('silent'); here(() => {}).catch(e => console.warn('nets', e)); } }, 5000); wait.set(n, [v => { clearTimeout(late); bad = 0; yes(v); }, e => { clearTimeout(late); no(e); }]); work.postMessage(o); });
  function fall(w) { why = String(w).slice(0, 60); console.info('nets', why); work?.terminate(); work = null; up = ready = false; for (const q of wait.values()) q[1](Error('closed')); wait.clear(); }
  function beside(base, v, n, tell) { // try the worker. Returns true when people can be looked for there
    if (window.__inline || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return Promise.resolve(false);
    return new Promise(done => {
      let over = false, walls = 0; const end = (ok, w) => { if (over) return; over = true; clearTimeout(late); clearTimeout(walls); if (ok) up = true; else fall(w); done(ok); }, late = setTimeout(end, 40000, false, 'late');
      try { work = new Worker('nets.js'); } catch (e) { return end(false, e.message); } work.onerror = e => end(false, e.message || 'worker');
      work.onmessage = e => { const m = e.data; if (m.t === 'bar') tell(m.p); else if (m.t === 'no') end(false, m.why); else if (m.t === 'ready') { ms = m.ms; walls = setTimeout(end, 5000, true); } else if (m.t === 'walls') { ready = !m.no; end(true); } else if (m.t === 'out') { const w = wait.get(m.id); wait.delete(m.id); if (m.ms) ms += (m.ms - ms) * .1; if (w) m.no ? w[1](Error(m.no)) : w[0](m.r); } }; // the walls are only needed for grenades and loot, so nobody waits long for them
      work.postMessage({ t: 'load', lib: LIB, base, v, n });
    });
  }
  async function here(tell) { // in the page itself, on the graphics chip
    window.regeneratorRuntime ??= null; // lets the library start without eval, which the page's security rules may block
    if (!window.tf) await lib(LIB); await tf.ready(); await loadPeople(tell); await Promise.race([loadWalls(last.base, last.v).then(() => { ready = true; }), new Promise(ok => setTimeout(ok, 5000))]).catch(e => console.warn('walls', e)); await peopleHere(new Uint8ClampedArray(last.n * last.n * 4), last.n, 128); up = true;
  }
  async function load(base, v, n, tell) { // n: size of the pictures of people. tell: moves the loading bar
    if (up) return; last = { base, v, n }; tell(4); if (!await beside(base, v, n, tell)) await here(tell);
  }
  return {
    load, people: (d, n, lum) => work ? ask({ t: 'see', d, n, lum }) : peopleHere(d, n, lum), walls: (d, w, h, p) => work ? ask({ t: 'look', d, w, h, p }) : wallsHere(d, w, h, p), // d: bytes of the picture, four for each pixel
    get up() { return up; }, get ready() { return ready; }, get beside() { return !!work; }, get ms() { return ms; }, get why() { return why; } };
})();
