'use strict';
/* What stands and lies on the real ground: cover, things to pick up, and the one person who is a soldier.
   The map lies in the walking frame (walk.js): when the player walks, place moves the other way, so that everything stays where it is.
   The soldier is a uniform on a skeleton of 16 bones. It is laid over the real body: the joints model (game.js) says where shoulders, elbows,
   knees and so on are in the picture, and the known lengths of the limbs say how far forwards or backwards they point.
   World axes: x = east, y = up, z = south, metres, the phone at (0, eye, 0). Map: x east, y north. */
function makeGear(world, K, still) {
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, { stage, soft, bare } = world, SIZE = Loot.SIZE;
  const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, place = new T.Group(), dark = new T.Group(); stage.add(place); soft.add(dark); let ready = 0, geo = null, mats = {}, pics = [];
  const canvasMap = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const flat = (map, o) => new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, ...o }), lie = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // shade on the ground below a long thing: a soft box
  const slab = canvasMap(128, 64, (g, w, h) => { for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(0,0,0,.085)'; g.fillRect(2 + i, 1 + i, w - 4 - 2 * i, h - 2 - 2 * i); } });
  const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), bare); ground.renderOrder = -9; ground.visible = false; stage.add(ground); // hides what has not risen out of the ground yet

  /* ---------- small symbols above the things on the ground ---------- */
  const ICON = {
    med: g => { g.fillStyle = '#1f8f45'; g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(39, 22, 18, 52); g.fillRect(22, 39, 52, 18); },
    ammo: g => { for (const x of [28, 48, 68]) { g.fillStyle = '#e8b04a'; g.fillRect(x - 7, 40, 14, 34); g.fillStyle = '#c97a45'; g.beginPath(); g.moveTo(x - 7, 38); g.quadraticCurveTo(x - 6, 22, x, 18); g.quadraticCurveTo(x + 6, 22, x + 7, 38); g.fill(); g.fillStyle = '#fff6ee'; g.fillRect(x - 8, 74, 16, 5); } },
    bag: (g, n) => { g.strokeStyle = '#fff6ee'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(36, 26); g.quadraticCurveTo(36, 13, 48, 13); g.quadraticCurveTo(60, 13, 60, 26); g.stroke(); g.fillStyle = ['', '#8fa3b5', '#c79a62', '#6f9a4a'][n]; g.beginPath(); g.roundRect ? g.roundRect(22, 24, 52, 58, 13) : g.rect(22, 24, 52, 58); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 40px "Saira Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 48, 56); },
    frag: g => { g.strokeStyle = '#fff6ee'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 30); g.lineTo(40, 15); g.lineTo(58, 15); g.lineTo(72, 30); g.stroke(); g.fillStyle = '#6f9a4a'; g.beginPath(); g.ellipse(48, 57, 23, 27, 0, 0, 7); g.fill(); g.strokeStyle = '#39552a'; g.lineWidth = 4; g.beginPath(); g.moveTo(27, 48); g.lineTo(69, 48); g.moveTo(27, 66); g.lineTo(69, 66); g.moveTo(40, 32); g.lineTo(40, 82); g.moveTo(56, 32); g.lineTo(56, 82); g.stroke(); },
    smoke: g => { g.fillStyle = '#aab3bd'; g.fillRect(29, 26, 38, 56); g.fillStyle = '#fff6ee'; g.fillRect(29, 42, 38, 16); g.strokeStyle = '#fff6ee'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(42, 24); g.lineTo(42, 14); g.lineTo(58, 14); g.lineTo(70, 26); g.stroke(); },
    wall: g => { g.fillStyle = '#c9a66b'; g.strokeStyle = '#3a2a1c'; g.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const x = 14 + i * 24 + (j % 2 ? -8 : 0), y = 62 - j * 15; g.beginPath(); g.ellipse(x + 14, y + 8, 13, 8, 0, 0, 7); g.fill(); g.stroke(); } } };
  const plate = g => { g.fillStyle = 'rgba(30,16,36,.72)'; g.beginPath(); g.arc(48, 48, 47, 0, 7); g.fill(); }, iconMaps = {};
  function iconOf(type) { // guns: their own side view, white
    if (iconMaps[type]) return iconMaps[type]; const n = /^g(\d)$/.exec(type);
    if (n) { const im = pics[+n[1]]; if (!im?.complete || !im.width) return null; return iconMaps[type] = canvasMap(192, 64, g => { g.fillStyle = 'rgba(30,16,36,.72)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, 192, 64, 26) : g.rect(0, 0, 192, 64); g.fill(); const c = document.createElement('canvas'); c.width = 192; c.height = 64; const q = c.getContext('2d'); q.drawImage(im, 14, 5, 164, 54); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 192, 64); g.drawImage(c, 0, 0); }); }
    const b = /^bag(\d)$/.exec(type); return iconMaps[type] = canvasMap(96, 96, g => { plate(g); b ? ICON.bag(g, +b[1]) : ICON[type](g); });
  }

  /* ---------- load ---------- */
  async function load(base, v) {
    const G = await K.getGear(base, v); geo = G.geo; [mats.lot, mats.wal] = await Promise.all([G.sheet('lot', { envMapIntensity: .8 }), G.sheet('wal', { envMapIntensity: .5 })]); mats.wal.metalness = .85; upload(mats.lot); upload(mats.wal); ready = 1; warm();
    mats.man = await G.sheet('man', { envMapIntensity: .45, metalness: .6 }); upload(mats.man); makeMan(G.head.man); warm(); ready = 2;
  }
  const upload = m => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) world.renderer.initTexture?.(m[k]); };
  function warm() { // hand every shader to the graphics chip now, so that nothing stutters when the first soldier or wall appears
    try { if (!items.size && !covers.size) { showItems([{ key: 'w1', type: 'med', x: 0, y: 5, r: 0, born: 0, d: 5 }, { key: 'w2', type: 'frag', x: 1, y: 5, r: 0, born: 0, d: 5 }], 1000, 800); showCover([{ key: 'w3', kind: 'sand', x: 0, y: 6, r: 0, d: 6 }, { key: 'w4', kind: 'barrel', x: 2, y: 6, r: 0, d: 6 }], 1000); } world.renderer.compile(stage, world.cam); showItems([], 0, 1); showCover([], 0); } catch (e) { console.warn('warm', e); }
  }
  const forms = {}, form = n => forms[n] ||= geo(n); // every shape is unpacked once

  /* ---------- things to pick up ---------- */
  const items = new Map(), MESH = { med: 't.med', ammo: 't.ammo', bag1: 't.bag1', bag2: 't.bag2', bag3: 't.bag3', g0: 't.pst', g1: 't.akm', g2: 't.snp', g3: 't.m4', g4: 't.smg', g5: 't.pmp' };
  function makeItem(q) {
    const g = new T.Group(), body = new T.Group(); g.add(body); const add = (n, m) => { const o = new T.Mesh(form(n), m); body.add(o); return o; }; let r = .5;
    if (MESH[q.type]) { add(MESH[q.type], mats.lot); if (/^g/.test(q.type)) { r = q.type === 'g4' || q.type === 'g0' ? .55 : 1.1; body.position.y = .015; } }
    else if (q.type === 'wall') for (const [x, y, z, a] of [[0, 0, -.13, .1], [.03, 0, .15, -.12], [-.02, .14, .01, .3]]) { const o = add('w.sack', mats.wal); o.position.set(x, y, z); o.rotation.y = a; o.scale.setScalar(.8); }
    else { const n = K.real[q.type === 'smoke' ? 'can' : 'frag'].g.clone(true); n.visible = true; n.traverse(o => { o.visible = true; o.castShadow = false; }); n.scale.setScalar(1.9); n.position.y = .13; body.add(n); r = .32; }
    const s = new T.Mesh(lie, flat(world.shade)); s.position.y = .004; s.scale.set(r * (/^g/.test(q.type) ? .42 : 1.15), 1, r * 1.15); s.renderOrder = -2; g.add(s);
    const map = iconOf(q.type), i = new T.Sprite(new T.SpriteMaterial({ map: map || null, transparent: true, depthWrite: false, toneMapped: false, sizeAttenuation: false })); i.renderOrder = 5; i.visible = !!map; g.add(i); g.position.set(q.x, q.z || 0, -q.y); body.rotation.y = q.r; s.rotation.y = q.r; place.add(g); let high = .1; body.children.forEach(o => { const b = o.geometry && (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)); if (b) high = Math.max(high, b.max.y * o.scale.y + o.position.y); }); return { g, body, icon: i, shade: s, high, top: /^g/.test(q.type) ? .34 : q.type === 'bag3' ? .88 : q.type === 'wall' ? .55 : .70, wide: /^g/.test(q.type) };
  }
  function showItems(list, t, F) { // F: focal length of the view in px
    const live = new Set(); for (const q of list) {
      live.add(q.key); let o = items.get(q.key); if (!o) items.set(q.key, o = makeItem(q)); const age = (t - q.born) / 1000, k = still ? 1 : step(0, .35, age), w = q.focus || 0; o.g.visible = q.d < 26; o.g.position.set(q.x, q.z || 0, -q.y); o.shade.material.opacity = q.on != null || q.shelf || !q.z ? 1 : Math.max(0, 1 - q.z * 2);
      if (!o.icon.material.map) { const m = iconOf(q.type); if (m) { o.icon.material.map = m; o.icon.material.needsUpdate = true; o.icon.visible = true; } }
      o.body.scale.setScalar(k * (1 + .06 * w)); const px = (30 + 10 * w) * clamp(1.15 - q.d / 40, .7, 1.1) / F; o.icon.scale.set(px * (o.wide ? 2.3 : 1), px * (o.wide ? .77 : 1), 1); o.icon.position.y = o.top + .10 + (still ? 0 : .03 * Math.sin(t / 420 + q.x)) + px * q.d * .5; o.icon.material.opacity = k * clamp((24 - q.d) / 4, 0, 1) * clamp((q.d - 1.5) / .9, 0, 1); // close by the thing speaks for itself
    }
    for (const [k, o] of items) if (!live.has(k)) { place.remove(o.g); o.icon.material.dispose(); o.shade.material.dispose(); items.delete(k); }
  }

  /* ---------- my hand: it reaches for a thing, closes, and brings it back to the bag ---------- */
  /* The hand is really there: at the thing, in the same light, half hidden by what stands in front. h: { q: the thing, t: when it began }.
     Up to GRIP it goes there, then the thing hangs in the hand until HOME. Something out of reach (the drawn range) comes towards the hand. */
  const GRIP = 400, HOME = 860; let arm = null, held = null; const palm = new T.Mesh(lie, flat(world.shade)); palm.renderOrder = -1; palm.visible = false; stage.add(palm);
  const h0 = V(), h1 = V(), h2 = V(), h3 = V(), hUp = V(), hTo = V(), hB = V(), hq0 = new T.Quaternion(), hq1 = new T.Quaternion(), hm = new T.Matrix4(), hi = new T.Matrix4(), flip = v => { v.x = -v.x; return v; }, hand = { at: V(), q: new T.Quaternion(), e: V(), f: Array(18).fill(0) };
  const look = (to, up, q) => { // fingers along to, back of the hand towards up; written for the mirrored left hand
    const z = h2.copy(to).negate().normalize(); flip(z); const y = h3.copy(up); flip(y); y.addScaledVector(z, -y.dot(z)).normalize(); hB.crossVectors(y, z); return q.setFromRotationMatrix(hm.makeBasis(hB, y, z)); };
  function letGo() { if (held) { stage.remove(held.body); held = null; } }
  function showHand(h, t) {
    const real = K.real; if (!h || !real?.arm) { if (arm) arm.top.visible = false; palm.visible = false; letGo(); return false; } if (held && held.h !== h) letGo();
    if (!arm) { arm = real.arm(true); arm.top.traverse(o => { o.castShadow = o.receiveShadow = false; }); stage.add(arm.top); } const s = t - h.t, C = world.cam.matrixWorld, eye = h0.setFromMatrixPosition(C), o = items.get(h.q.key), away = (x, y, z, v) => v.set(x, y, z).applyMatrix4(C), dirOf = (x, y, z, v) => v.set(x, y, z).transformDirection(C);
    if (o && !held) { h.spot ||= V(); o.g.getWorldPosition(h.spot); h.high = o.high; } if (!h.spot) return false; arm.top.visible = true;
    const long = h.high < .12 ? .035 : .02, top = h1.copy(h.spot); top.y += h.high + long; const far = top.distanceTo(eye), k = far > 1.75 ? 1.5 / far : 1; if (k < 1) top.sub(eye).multiplyScalar(k).add(eye); // out of reach: the thing comes to the hand
    const u = step(0, 280, s), low = step(230, GRIP, s), back = step(GRIP + 60, HOME, s), close = step(270, GRIP + 20, s), out = u * (1 - back);
    // the way: from below the picture up over the thing, down on it, and back
    const rest = away(-.26, -.56, -.40, hand.at); rest.lerp(hTo.copy(top).setY(top.y + .15 * (1 - low) + .10 * Math.sin(Math.PI * u) * (1 - low)), out); { const P = world.cam.projectionMatrix.elements, z = .20 + (clamp(far * k - .60, .20, 1) - .20) * out; away(-Math.max(.17, z / P[0] + .05) - .12 * (1 - out), -Math.max(.40, z / P[5] + .10) - .42 * (1 - out), -z + .08 * (1 - out), hand.e); } hand.at.y += .10 * Math.sin(Math.PI * back); // the elbow: just outside the lower left corner of the picture, and farther away for a far thing, so that the arm does not become a rope
    look(dirOf(.12, .10, -1, hTo), dirOf(-.45, .85, .2, hUp), hq0); dirOf(0, 0, -1, hTo); hTo.y = 0; if (hTo.lengthSq() < .02) dirOf(0, 1, 0, hTo).setY(0); hTo.normalize().multiplyScalar(.74); hTo.y = -.62; look(hTo, hUp.set(0, 1, 0), hq1); hand.q.slerpQuaternions(hq0, hq1, Math.min(1, out * 1.15));
    const A = real.F.open, B = h.high < .12 ? real.F.ball : real.F.hook; for (let i = 0; i < 18; i++) hand.f[i] = A[i] + (B[i] - A[i]) * close; const l = hand.at.distanceTo(hand.e); flip(hand.at); flip(hand.e); arm.set(hand); arm.fore.scale.set(1, 1, clamp((l - .04) / .27, 1, 6)); arm.root.updateMatrixWorld(true); arm.top.updateMatrixWorld(true);
    if (o && !held && s < GRIP && k < 1) { const e = step(120, GRIP, s); h1.y -= h.high + long; h1.sub(h.spot).multiplyScalar(e); o.body.position.copy(o.g.worldToLocal(h1.add(h.spot))); }
    if (o && !held && s >= GRIP) { stage.attach(o.body); o.body.updateMatrix(); held = { h, body: o.body, m: new T.Matrix4().copy(arm.root.matrixWorld).invert().multiply(o.body.matrix), big: clamp(h.high / .5, .3, 1) }; o.body.matrixAutoUpdate = false; o.icon.visible = o.shade.visible = false; }
    if (held) { const z = 1 - .5 * held.big * back; hm.copy(arm.root.matrixWorld).multiply(held.m); held.body.matrix.copy(hm).multiply(hi.makeScale(z, z, z)); held.body.matrixWorldNeedsUpdate = true; }
    const d = clamp(1 - (Math.abs(top.y - h.high - long - (h.q.z || 0)) + (1 - low) * .5) * 1.2, 0, 1) * out; palm.visible = d > .02 && k === 1; palm.position.set(top.x, (h.q.z || 0) + .006, top.z); palm.scale.setScalar(.30); palm.material.opacity = .75 * d; return true;
  }

  /* ---------- cover ---------- */
  const covers = new Map(), M4 = new T.Matrix4(), Q4 = new T.Quaternion(), S3 = V(), P3 = V(), E3 = new T.Euler(), C3 = new T.Color();
  const BAGS = (() => { const l = []; for (let j = 0; j < 7; j++) { const n = j % 2 ? 3 : 4; for (let i = 0; i < n; i++) for (const z of j < 5 ? [-.11, .11] : [0]) l.push([(i - (n - 1) / 2) * .565 + (hash(l.length, 1) - .5) * .04, j * .168, z + (hash(l.length, 2) - .5) * .03, (hash(l.length, 3) - .5) * .16, (hash(l.length, 4) - .5) * .05]); } return l; })(); // sandbags: x, height, depth, turn, tilt
  const PARTS = { barrier: [['w.barrier', 0, 0, 0, 0]], hesco: [['w.hesco', -.69, 0, 0, 0], ['w.hesco', .69, 0, .02, 1.571]], crate: [['w.crateM', 0, 0, 0, 0], ['w.crateM', .05, .505, .02, .07], ['w.crateM', -.06, 1.01, -.01, -.12]], box: [['w.crateM', 0, 0, 0, 0]], desk: [['w.crateM', 0, 0, 0, 0], ['w.crateM', .03, .505, .01, .05]], barrel: [['w.barrel', 0, 0, 0, 0]] };
  function makeCover(q) {
    const g = new T.Group(), parts = []; g.position.set(q.x, 0, -q.y); g.rotation.y = q.r; let bags = null; const [w, h, d] = SIZE[q.kind];
    if (q.kind === 'sand') { bags = new T.InstancedMesh(form('w.sack'), mats.wal, BAGS.length); bags.frustumCulled = false; BAGS.forEach((b, i) => bags.setColorAt(i, C3.setScalar(.82 + .26 * hash(i, 7)))); g.add(bags); }
    else for (const [n, x, y, z, a] of PARTS[q.kind]) { const o = new T.Mesh(form(n), mats.wal); o.position.set(x, y, z); o.rotation.y = a + (q.kind === 'barrel' ? q.r * 7 : 0); g.add(o); parts.push(o); }
    const s = new T.Mesh(lie, flat(q.kind === 'barrel' ? world.shade : slab)); s.position.y = .005; s.renderOrder = -2; s.scale.set(...(q.kind === 'barrel' ? [1.15, 1, 1.15] : [w * 1.42, 1, d * 2 + .35])); g.add(s); place.add(g);
    const b = new T.Mesh(new T.BoxGeometry(w * .97, h, d * .9).translate(0, h / 2, 0), bare); b.position.copy(g.position); b.rotation.y = q.r; b.renderOrder = -8; dark.add(b); return { g, parts, bags, shade: s, box: b };
  }
  function showCover(list, t) {
    const live = new Set(); let rising = false; for (const q of list) {
      live.add(q.key); let o = covers.get(q.key); if (!o) covers.set(q.key, o = makeCover(q)); const up = q.up == null ? 1 : clamp((t - q.up) / 420, 0, 1), gone = q.dead ? (t - q.dead) / 1000 : -1; o.g.visible = q.d < 45; if (q.moved) { o.g.position.set(q.x + (q.ox || 0), 0, -(q.y + (q.oy || 0))); o.box.position.copy(o.g.position); o.g.rotation.y = o.box.rotation.y = q.r; }
      o.box.visible = gone < 0 && o.g.visible; o.shade.material.opacity = gone < 0 ? step(0, 1, up) : 1 - step(0, .7, gone); if (up < 1) rising = true;
      if (o.bags && (up < 1 || gone >= 0 || !o.set)) { o.set = up >= 1 && gone < 0; BAGS.forEach(([x, y, z, a, b], i) => { const e = 1 - (1 - step(0, 1, clamp(up * 1.9 - y * .75, 0, 1))) ** 2; let px = x, py = y - (1 - e) * (1.25 + y * .2), pz = z, turn = a, tilt = b, k = 1; // the wall comes out of the ground row by row; broken, it slumps and is gone
          if (gone >= 0) { const s = gone, vx = (hash(i, 11) - .5) * 1.6, vz = (hash(i, 12) - .5) * 2.4; py = Math.max(0, y + .8 * s * hash(i, 13) - 4.9 * s * s); const f = Math.min(s, .55); px += vx * f; pz += vz * f; turn += vx * f * 2; tilt += (hash(i, 14) - .5) * Math.min(1, s * 3) * 1.2; k = 1 - step(1.1, 2.0, s); }
          o.bags.setMatrixAt(i, M4.compose(P3.set(px, py, pz), Q4.setFromEuler(E3.set(0, turn, tilt)), S3.setScalar(Math.max(k, 1e-4)))); }); o.bags.instanceMatrix.needsUpdate = true; }
      if (gone >= 0) o.parts.forEach((p, i) => { p.visible = gone < 1.3 && q.kind !== 'barrel'; const [, x, y, z, a] = PARTS[q.kind][i], s = gone; p.position.set(x + (hash(i, 21) - .5) * 1.5 * s, Math.max(-.3 * s, y + 1.1 * s * hash(i, 22) - 4.9 * s * s), z + (hash(i, 23) - .5) * 1.5 * s); p.rotation.set((hash(i, 24) - .5) * 3 * s, a, (hash(i, 25) - .5) * 3 * s); p.scale.setScalar(1 - step(.5, 1.3, s)); });
    }
    for (const [k, o] of covers) if (!live.has(k)) { place.remove(o.g); dark.remove(o.box); o.box.geometry.dispose(); o.bags?.dispose(); covers.delete(k); } ground.visible = rising;
  }
  /* bullet holes: they stay on the cover. Each: { key, at: [across, height, depth] in the cover's own metres, n: side it faces, s: size, t } */
  const HOLES = 60, dent = canvasMap(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 31); q.addColorStop(0, 'rgba(8,6,6,.98)'); q.addColorStop(.26, 'rgba(12,9,8,.95)'); q.addColorStop(.38, 'rgba(70,60,52,.8)'); q.addColorStop(.62, 'rgba(205,192,176,.42)'); q.addColorStop(1, 'rgba(205,192,176,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(20,14,12,.55)'; g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { const a = i * .9 + hash(i, 1), l = 14 + 14 * hash(i, 2); g.beginPath(); g.moveTo(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9); g.lineTo(32 + Math.cos(a + .2) * l, 32 + Math.sin(a + .2) * l); g.stroke(); } });
  const pits = new T.InstancedMesh(new T.PlaneGeometry(1, 1), flat(dent, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), HOLES); pits.frustumCulled = false; pits.count = 0; pits.renderOrder = 1; place.add(pits); const SIDE = { f: [0, 0, 1], b: [0, 0, -1], l: [-1, 0, 0], r: [1, 0, 0], u: [0, 1, 0] };
  function showHoles(list, t) {
    let n = 0; for (const h of list.slice(-HOLES)) { const o = covers.get(h.key); if (!o || !o.box.visible) continue; const s = SIDE[h.n]; P3.set(...h.at).addScaledVector(S3.set(...s), .006); P3.applyQuaternion(o.g.quaternion).add(o.g.position); S3.set(...s).applyQuaternion(o.g.quaternion); Q4.setFromUnitVectors(V(0, 0, 1), S3); const k = h.s * clamp((h.t + 20000 - t) / 2000, 0.01, 1); pits.setMatrixAt(n++, M4.compose(P3, Q4, S3.set(k, k, k))); }
    pits.count = n; pits.visible = n > 0; if (n) pits.instanceMatrix.needsUpdate = true;
  }

  /* ---------- the soldier ---------- */
  let man = null; const REST = {}, HEAD0 = V(0, 1.682, .012), FACE = [[0, -.026, .128], [.032, .010, .095], [-.032, .010, .095], [.076, -.004, .0], [-.076, -.004, .0]]; // FACE: nose, eyes and ears, seen from the middle of the head
  function makeMan(H) {
    for (const n in H.joints) REST[n] = V(...H.joints[n]); const ident = H.bones.map(() => new T.Matrix4()), bones = H.bones.map(n => { const b = new T.Bone(); b.name = n; b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, ident), g = form('man'), h = form('helmet');
    const U = { tSee: { value: null }, sOn: { value: 0 }, sF: { value: V() }, sR: { value: V() }, sU: { value: V() }, sE: { value: V() }, sC: { value: new T.Vector4(1, 0, 0, 1) }, uTeam: { value: new T.Color(1, 1, 1) }, uBand: { value: 0 }, uHit: { value: 0 } };
    // only where the outline model sees a body: behind a real wall the uniform disappears with the person
    const cut = (m, band) => { m.onBeforeCompile = q => { Object.assign(q.uniforms, U); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vArm;').replace('#include <project_vertex>', `#include <project_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.)).xyz; { vec2 a = vec2(abs(position.x) - .21, position.y - 1.428); vArm = abs(position.x) > .235 && position.y > 1.18 ? dot(a, vec2(.721, -.693)) / .286 : -1.; }`);
        q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying float vArm; uniform sampler2D tSee; uniform float sOn, uBand, uHit; uniform vec3 sF, sR, sU, sE, uTeam; uniform vec4 sC;
        float seen(vec2 p) { return texture2D(tSee, (p * 16. + .5) / 17.).r; }`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (sOn > .5) { vec3 w = vWP - sE; float c = dot(w, sF); vec2 p = (vec2(dot(w, sR), -dot(w, sU)) / c * sC.x - sC.yz) / sC.w + .5; if (p.x > .0 && p.y > .0 && p.x < 1. && p.y < 1.) { float r = .042, m = max(seen(p), max(max(seen(p + vec2(r, 0.)), seen(p - vec2(r, 0.))), max(seen(p + vec2(0., r)), seen(p - vec2(0., r))))); if (m < .34) discard; } }`);
        if (band) q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        if (uBand > .5 && vArm > .40 && vArm < .66) diffuseColor.rgb = mix(diffuseColor.rgb, uTeam * (.55 + .9 * dot(diffuseColor.rgb, vec3(.6))), .92);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n        totalEmissiveRadiance += vec3(.55, .05, .04) * uHit;'); }; m.customProgramCacheKey = () => band ? 'man' : 'manhole'; return m; };
    const cloth = cut(mats.man, true), hole = cut(new T.MeshBasicMaterial({ colorWrite: false }), false), mk = m => { const s = new T.SkinnedMesh(g, m); s.bindMode = 'detached'; s.bind(skel, new T.Matrix4()); s.frustumCulled = false; s.visible = false; if (m === hole) s.renderOrder = -7; stage.add(s); const c = new T.Mesh(h, m); c.matrixAutoUpdate = false; c.frustumCulled = false; c.visible = false; if (m === hole) c.renderOrder = -7; stage.add(c); return [s, c]; };
    const gun = new T.Mesh(form('t.akm'), mats.lot); gun.matrixAutoUpdate = false; gun.visible = false; gun.frustumCulled = false; stage.add(gun);
    const spark = new T.Sprite(new T.SpriteMaterial({ map: canvasMap(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 62); q.addColorStop(0, 'rgba(255,252,235,1)'); q.addColorStop(.22, 'rgba(255,214,130,.9)'); q.addColorStop(.55, 'rgba(255,130,40,.3)'); q.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { g.save(); g.translate(64, 64); g.rotate(i * .7 + hash(i, 3)); g.fillStyle = 'rgba(255,190,90,.5)'; g.beginPath(); g.moveTo(0, -3); g.lineTo(38 + 24 * hash(i, 4), 0); g.lineTo(0, 3); g.fill(); g.restore(); } }), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); spark.visible = false; stage.add(spark);
    man = { bones, U, cloth: mk(cloth), hole: mk(hole), gun, spark, see: null, st: null, muzzle: V(), muzzleOn: false };
  }
  const at = (p, i, v) => [(p.k[i][0] - v.cx) / v.F, -(p.k[i][1] - v.cy) / v.F], sure = (p, i, c = .3) => p.k[i] && p.k[i][2] > c;
  const wrap = a => a - 6.28319 * Math.round(a / 6.28319), A3 = V(), B3 = V(), D3 = V(), qi = new T.Quaternion(), mR = new T.Matrix4(), mS = new T.Matrix4(), mT = new T.Matrix4(), mC = new T.Matrix4();
  // Which way do chest and head face? 0 = towards the camera, + = towards the right side of the picture. Called once per detection.
  function learnPose(p, s, dt) {
    const k = p.k, ms = p.ms, c = clamp((k[5][0] - k[6][0]) / p.t / .72, -1, 1), nose = sure(p, 0, .34) ? clamp((k[0][0] - ms[0]) / p.t / .33, -1, 1) : null; let sn = nose ?? (s ? Math.sin(s.yaw) * .92 : 0); if (c < -.2 && nose != null) sn *= .5; const l = Math.hypot(c, sn) || 1, u = s ? 1 - Math.exp(-dt / 190) : 1, o = s || { yaw: Math.atan2(sn, c), head: 0, nod: 0, wide: 1, dir: {} };
    const mix = (a, y, x, w) => Math.atan2(Math.sin(a) * (1 - w) + y * w, Math.cos(a) * (1 - w) + x * w); o.yaw = mix(o.yaw, sn / l, c / l, u);
    const pts = [0, 1, 2, 3, 4].filter(i => sure(p, i, .3)); let best = o.yaw, nod = 0; // the head: try all turns and take the one that fits nose, eyes and ears
    if (pts.length > 1 && c > -.55) { let low = 1e9; const m = p.t / .52, mx = pts.reduce((a, i) => a + k[i][0], 0) / pts.length, my = pts.reduce((a, i) => a + k[i][1], 0) / pts.length; for (let a = -1.4; a <= 1.41; a += .14) for (const e of [-.35, 0, .35]) { const y = o.yaw * .6 + a, cs = Math.cos(y), si = Math.sin(y), q = pts.map(i => { const [X, Y, Z] = FACE[i], z = -X * si + Z * cs; return [(X * cs + Z * si) * m, -(Y * Math.cos(e) - z * Math.sin(e)) * m]; }), qx = q.reduce((a, b) => a + b[0], 0) / q.length, qy = q.reduce((a, b) => a + b[1], 0) / q.length; let r = (wrap(y - o.yaw) / .9) ** 2 * m * m * .0006 + (e / .4) ** 2 * m * m * .0003; pts.forEach((i, j) => { r += (k[i][0] - mx - q[j][0] + qx) ** 2 + (k[i][1] - my - q[j][1] + qy) ** 2; }); if (r < low) { low = r; best = y; nod = e; } } }
    o.head = s ? mix(o.head, Math.sin(best), Math.cos(best), u) : best; o.nod += (nod - o.nod) * u * .6; if (Math.abs(c) > .8) o.wide += (clamp(Math.abs(k[5][0] - k[6][0]) / p.t / .72 / Math.max(.75, Math.abs(Math.cos(o.yaw))), .9, 1.22) - o.wide) * u * .5; return o;
  }
  // the joint at picture spot e, L metres from the joint P: there are two such places, one nearer and one further away. want: where the limb usually points
  function reach(P, e, L, want, prev, out) {
    A3.set(e[0], e[1], -1).normalize(); const b = A3.dot(P), c = P.lengthSq() - L * L, q = b * b - c; if (q <= 0) return out.copy(A3).multiplyScalar(b); const r = Math.sqrt(q); let top = -9; for (const t of [b - r, b + r]) { B3.copy(A3).multiplyScalar(t); D3.copy(B3).sub(P).divideScalar(L); const s = D3.dot(want) + (prev ? .9 * D3.dot(prev) : 0); if (s > top) { top = s; out.copy(B3); } } return out;
  }
  const bone = (i, from, q, sx, sy, rest, axis) => { // moves the rest point to from, turned by q; sy: stretch along the limb (axis), sx: across it
    mS.identity(); if (axis) { const d = axis, k = sy - sx, e = mS.elements; e[0] = sx + k * d.x * d.x; e[5] = sx + k * d.y * d.y; e[10] = sx + k * d.z * d.z; e[1] = e[4] = k * d.x * d.y; e[2] = e[8] = k * d.x * d.z; e[6] = e[9] = k * d.y * d.z; } else mS.makeScale(sx, sy, sx);
    man.bones[i].matrixWorld.makeRotationFromQuaternion(q).multiply(mS).multiply(mT.makeTranslation(-rest.x, -rest.y, -rest.z)); man.bones[i].matrixWorld.premultiply(mT.makeTranslation(from.x, from.y, from.z)).premultiply(mC); };
  const tmp = [...Array(12)].map(() => V()), qt = new T.Quaternion(), qu = new T.Quaternion(), ql = new T.Quaternion(), qh = new T.Quaternion();
  /* o: { p: person on the screen, v: view, soldier: true or false, see: outline with its crop, id: changes when it is another body, at: time of the last detection, team: colour or null, fire: 0..1 flash of his gun, hit: 0..1 } */
  function showMan(o, t) {
    if (!man) return; const on = !!o?.p, set = (l, v) => l.forEach(m => m.visible = v); set(man.cloth, on && o.soldier); set(man.hole, on && !o.soldier); man.gun.visible = man.spark.visible = man.muzzleOn = false; if (!on) { man.st = null; return; }
    const { p, v } = o; mC.copy(world.cam.matrixWorld); if (man.id !== o.id) { man.st = null; man.id = o.id; } if (!man.st || o.at !== man.at) { man.st = learnPose(p, man.st, clamp(o.at - (man.at || 0), 20, 600)); man.at = o.at; } const s = man.st, z = p.d;
    // the trunk: it stands upright in the world, leans as the picture shows, and faces s.yaw
    const S = [5, 6].map(i => at(p, i, v)), hips = sure(p, 11, .28) && sure(p, 12, .28), H = hips ? [11, 12].map(i => at(p, i, v)) : null, ms = [(S[0][0] + S[1][0]) / 2, (S[0][1] + S[1][1]) / 2], mh = H ? [(H[0][0] + H[1][0]) / 2, (H[0][1] + H[1][1]) / 2] : [ms[0], ms[1] - p.t / v.F];
    const [up, X, Z, MH, SH, EL, WR, dir, want, hd] = tmp, uz = clamp(mC.elements[9], -.8, .8), dl = Math.hypot(ms[0] - mh[0], ms[1] - mh[1]) || 1e-3, sq = Math.sqrt(1 - uz * uz), L = dl * z / Math.max(.6, sq), k = L / .533; up.set((ms[0] - mh[0]) / dl * sq, (ms[1] - mh[1]) / dl * sq, uz).normalize(); // seen from above, the head is nearer than the hips
    Z.set(0, 0, 1).addScaledVector(up, -up.z).normalize(); X.crossVectors(up, Z); const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw); D3.copy(Z); Z.multiplyScalar(cy).addScaledVector(X, sy); X.multiplyScalar(cy).addScaledVector(D3, -sy); MH.set(mh[0] * z, mh[1] * z, -z);
    qt.setFromRotationMatrix(mR.makeBasis(X, up, Z)); const g = k * 1.05 * s.wide, mid = REST.mid ||= V(0, .895, 0); for (const i of [0, 1, 2]) bone(i, MH, qt, g, k, mid); const onBody = (r, out) => out.copy(r).sub(mid).multiply(S3.set(g, k, g)).applyQuaternion(qt).add(MH);
    // arms and legs: joints of the picture, lengths of the body
    const limb = (n, side, i1, i2, i3, r0, r1, r2, w1, w2, flatEnd) => {
      const J0 = REST[r0], J1 = REST[r1], J2 = REST[r2], c0 = REST[r0 + '>'] ||= J1.clone().sub(J0), c1 = REST[r1 + '>'] ||= J2.clone().sub(J1), l0 = c0.length() * k, l1 = c1.length() * k, u0 = REST[r0 + '^'] ||= c0.clone().normalize(), u1 = REST[r1 + '^'] ||= c1.clone().normalize(), gr = k * (n < 10 ? 1.10 : 1.08);
      onBody(J0, SH); if (n < 10 && sure(p, i1, .35)) { const e = at(p, i1, v); SH.x += (e[0] * -SH.z - SH.x) * .5; SH.y += (e[1] * -SH.z - SH.y) * .5; }
      const turn = w => want.set(w[0] * side, w[1], w[2]).normalize().applyQuaternion(qt); turn(w1); if (sure(p, i2, .26)) reach(SH, at(p, i2, v), l0, want, s.dir[r0], EL); else EL.copy(SH).addScaledVector(s.dir[r0] || want, l0); dir.copy(EL).sub(SH); let m = dir.length() || 1e-3; dir.divideScalar(m); (s.dir[r0] ||= V()).copy(dir);
      qi.copy(qt).invert(); qu.setFromUnitVectors(u0, D3.copy(dir).applyQuaternion(qi)).premultiply(qt); bone(n, SH, qu, gr, m / c0.length(), J0, u0);
      turn(w2); if (sure(p, i3, .26)) reach(EL, at(p, i3, v), l1, want, s.dir[r1], WR); else WR.copy(EL).addScaledVector(s.dir[r1] || want, l1); dir.copy(WR).sub(EL); m = dir.length() || 1e-3; dir.divideScalar(m); (s.dir[r1] ||= V()).copy(dir);
      qi.copy(qu).invert(); ql.setFromUnitVectors(u1, D3.copy(dir).applyQuaternion(qi)).premultiply(qu); bone(n + 1, EL, ql, gr, m / c1.length(), J1, u1); if (flatEnd) { qh.setFromRotationMatrix(mR.makeBasis(X, up, Z)); bone(n + 2, WR, qh, gr, gr, J2); } else bone(n + 2, WR, ql, gr * 1.02, gr * 1.02, J2); return WR.clone(); };
    const lw = limb(4, 1, 5, 7, 9, 'lUp', 'lFore', 'lHand', [.18, -.95, .02], [.05, -.45, .75]), rw = limb(7, -1, 6, 8, 10, 'rUp', 'rFore', 'rHand', [.18, -.95, .02], [.05, -.45, .75]); limb(10, 1, 11, 13, 15, 'lThigh', 'lCalf', 'lFoot', [.05, -.97, .12], [.0, -.98, -.12], true); limb(13, -1, 12, 14, 16, 'rThigh', 'rCalf', 'rFoot', [.05, -.97, .12], [.0, -.98, -.12], true);
    // head and helmet
    const pts = [0, 1, 2, 3, 4].filter(i => sure(p, i, .28)); D3.set(0, 0, 1).addScaledVector(up, -up.z).normalize(); X.crossVectors(up, D3); Z.copy(D3).multiplyScalar(Math.cos(s.head)).addScaledVector(X, Math.sin(s.head)); X.multiplyScalar(Math.cos(s.head)).addScaledVector(D3, -Math.sin(s.head)); qh.setFromRotationMatrix(mR.makeBasis(X, up, Z)); qi.setFromAxisAngle(D3.set(1, 0, 0), s.nod * .8); qh.multiply(qi);
    onBody(HEAD0, hd); if (pts.length && cy > -.5) { let x = 0, y = 0; D3.set(0, 0, 0); for (const i of pts) { const e = at(p, i, v); x += e[0]; y += e[1]; D3.add(A3.set(...FACE[i])); } D3.divideScalar(pts.length).multiplyScalar(k).applyQuaternion(qh); const dz = -hd.z - D3.z; hd.set(x / pts.length * dz - D3.x, y / pts.length * dz - D3.y, hd.z); } else if (pts.length > 2) { let x = 0, y = 0; for (const i of pts) { const e = at(p, i, v); x += e[0]; y += e[1]; } hd.x += (x / pts.length * -hd.z - hd.x) * .6; hd.y += (y / pts.length * -hd.z - hd.y) * .6; }
    bone(3, hd, qh, k, k, HEAD0); { const m = mR.makeRotationFromQuaternion(qh), q = .0059 * k; m.scale(S3.set(q, q, q)); mT.makeTranslation(0, -23.5, -2.2); m.multiply(mT); for (const l of [man.cloth, man.hole]) { l[1].matrix.copy(m).premultiply(mT.makeTranslation(hd.x, hd.y, hd.z)).premultiply(mC); l[1].matrixWorldNeedsUpdate = true; mT.makeTranslation(0, -23.5, -2.2); } }
    // where is the body really in view?
    const U = man.U; U.sOn.value = o.see ? 1 : 0; if (o.see) { if (man.see !== o.see.a) { man.see = o.see.a; if (!U.tSee.value) { const x = U.tSee.value = new T.DataTexture(new Uint8Array(289), 17, 17, T.RedFormat); x.minFilter = x.magFilter = T.LinearFilter; x.unpackAlignment = 1; } const d = U.tSee.value.image.data; for (let i = 0; i < 289; i++) d[i] = clamp(o.see.a[i], 0, 1) * 255; U.tSee.value.needsUpdate = true; }
      const c = o.see; U.sC.value.set(c.F, c.x, c.y, c.s); if (c.A) { const w = (u, q) => u.value.set(q[0], q[2], -q[1]); w(U.sF, c.A.f); w(U.sR, c.A.r); w(U.sU, c.A.u); } else { U.sF.value.set(-mC.elements[8], -mC.elements[9], -mC.elements[10]); U.sR.value.set(mC.elements[0], mC.elements[1], mC.elements[2]); U.sU.value.set(mC.elements[4], mC.elements[5], mC.elements[6]); } U.sE.value.setFromMatrixPosition(mC); }
    U.uBand.value = o.team ? 1 : 0; if (o.team) U.uTeam.value.set(o.team).convertSRGBToLinear(); U.uHit.value = o.hit || 0;
    if (!o.soldier) return;
    // his rifle: in both hands if they are up in front of him, else across the chest on its sling; while he fires it points at the player
    const gap = lw.distanceTo(rw), high = q => D3.copy(q).sub(MH).dot(up) > .16 * k, held = sure(p, 9, .3) && sure(p, 10, .3) && gap < .5 * k && high(lw) && high(rw) && cy > -.3, G = man.gun.matrix; Z.set(0, 0, 1).applyQuaternion(qt); X.set(1, 0, 0).applyQuaternion(qt); // Z: forwards, X: his left
    const m = B3, h = A3, u = SH; // muzzle direction, middle and upper side of the rifle
    if (held || o.fire > 0) { m.copy(Z); if (o.fire > 0) m.copy(MH).negate().normalize().addScaledVector(Z, .25); else if (gap > .2 * k) m.lerp(D3.copy(lw).sub(rw).normalize(), .5); m.normalize(); if (held) h.copy(lw).add(rw).multiplyScalar(.5).addScaledVector(m, .10 * k); else h.copy(MH).addScaledVector(up, .42 * k).addScaledVector(Z, .26 * k).addScaledVector(X, -.10 * k); D3.crossVectors(m, up).normalize(); u.crossVectors(D3, m).normalize(); }
    else { m.copy(X).multiplyScalar(.60).addScaledVector(up, -.80).normalize(); h.copy(MH).addScaledVector(up, .30 * k).addScaledVector(Z, .175 * k); u.crossVectors(Z, m).normalize(); }
    mR.makeBasis(u, want.crossVectors(u, m), EL.copy(m).negate()); // in the pack it lies on its side: upper side x, muzzle -z
    G.copy(mR).scale(S3.setScalar(k * .96)); G.premultiply(mT.makeTranslation(h.x, h.y, h.z)).premultiply(mC); man.gun.matrixWorldNeedsUpdate = true; man.gun.visible = cy > -.35;
    man.muzzle.copy(h).addScaledVector(m, .47 * k).applyMatrix4(mC); man.muzzleOn = true; if (o.fire > 0) { man.spark.visible = true; man.spark.position.copy(man.muzzle); const w = (.34 + .22 * Math.random()) * o.fire; man.spark.scale.set(w, w, 1); man.spark.material.rotation = Math.random() * 6; }
  }

  /* ---------- one frame ---------- */
  // o: { x, y, turn: place and turn of the map as seen from the phone, items, cover, holes, man, hand }
  function show(o, t, F) {
    if (!ready) return false; if (!pics.length && K.pics) pics = K.pics.map(u => { const i = new Image(); i.src = u || ''; return i; }); else if (K.pics && pics.length !== K.pics.length) { pics = K.pics.map(u => { const i = new Image(); i.src = u || ''; return i; }); }
    for (const g of [place, dark]) { g.rotation.y = o.turn; g.position.set(-(o.x * Math.cos(o.turn) - o.y * Math.sin(o.turn)), 0, o.x * Math.sin(o.turn) + o.y * Math.cos(o.turn)); }
    showItems(o.items, t, F); showCover(o.cover, t); showHoles(o.holes, t); showMan(o.man, t); const busy = showHand(o.hand, t); return o.items.length + o.cover.length > 0 || !!o.man || busy;
  }
  return { load, show, GRIP, HOME, icon: n => ready ? iconOf(n)?.image : null, get ready() { return ready; }, get man() { return man; }, clear() { showItems([], 0, 1); showCover([], 0); showHoles([], 0); showMan(null, 0); showHand(null, 0); }, get muzzle() { return man?.muzzleOn ? man.muzzle : null; } };
}
