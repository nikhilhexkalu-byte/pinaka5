'use strict';
/* First-person guns in three.js r149: 0 pistol, 1 rifle, 2 sniper, 3 M4, 4 SMG, 5 pump shotgun. The guns drawn in code below are only
   a stand-in until the models in assets/ have loaded (see CREDITS.md); then load() swaps the first three in, together with real arms,
   and more() brings the other three, which have to be found on the map anyway. The world itself is drawn elsewhere (nades.js).
   Axes: forward = -z, up = +y, right = +x, metres. Side profiles are lists of [forward, up]. Bore is at y = 0. */
function makeGuns(canvas, still) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
  const col = h => new T.Color(h).convertSRGBToLinear();
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .02, 12);

  /* ---------- light: a dark room with a few bright strips, so metal gets sharp highlights ---------- */
  const room = new T.Scene(); room.background = new T.Color(.13, .12, .13);
  const lamp = (c, k, x, y, z, w, h) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  lamp('#ffffff', 7, -.6, 4, .5, 1.2, 7); lamp('#ffe3c2', 5, 4.5, 2.2, 1, 1.2, 5); lamp('#bcd3ff', 4, -4.5, 1.4, 1.5, 1.4, 5);
  lamp('#ffffff', 2.4, 0, 1.6, 5, 5, 1.2); lamp('#7a5a48', .7, 0, -4, 0, 9, 9);
  scene.environment = new T.PMREMGenerator(r).fromScene(room, .02).texture;
  const sun = new T.DirectionalLight(col('#fff0dc'), 1.9); sun.position.set(-.7, 1.5, .45); sun.target.position.set(.05, -.1, -.55);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .0015;
  Object.assign(sun.shadow.camera, { left: -.6, right: .6, top: .6, bottom: -.6, near: .1, far: 4 }); scene.add(sun, sun.target);

  /* ---------- textures drawn in code ---------- */
  const tex = (n, rep, paint, srgb) => {
    const c = document.createElement('canvas'); c.width = c.height = n; paint(c.getContext('2d'), n);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
    if (srgb) t.encoding = T.sRGBEncoding; return t;
  };
  const speck = (g, n, lo, hi) => {
    const im = g.createImageData(n, n);
    for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = rnd(lo, hi); im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  };
  const grain = tex(128, 14, (g, n) => speck(g, n, 90, 165));
  const worn = tex(256, 7, (g, n) => { speck(g, n, 150, 200);
    for (let i = 0; i < 90; i++) { const x = rnd(0, n), y = rnd(0, n), a = rnd(-.25, .25), l = rnd(8, 70); g.strokeStyle = Math.random() < .6 ? 'rgba(70,70,70,.5)' : 'rgba(255,255,255,.4)'; g.lineWidth = rnd(.4, 1.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  const stipple = tex(128, 16, (g, n) => { g.fillStyle = '#333'; g.fillRect(0, 0, n, n); g.fillStyle = '#ddd'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc(x * 8 + (y % 2) * 4 + 2, y * 8 + 4, 2.4, 0, 7); g.fill(); } });
  const weave = tex(64, 40, (g, n) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#aaa' : '#555'; g.fillRect(x * 4, y * 4, 4, 4); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x * 4 + 3, y * 4, 1, 4); } });
  const camo = tex(512, 3.6, (g, n) => { g.fillStyle = '#403d2a'; g.fillRect(0, 0, n, n);
    for (const [c, k] of [['#565239', 22], ['#262b1c', 30], ['#352618', 20], ['#141710', 20]]) for (let i = 0; i < k; i++) { const x = rnd(0, n), y = rnd(0, n), q = [...Array(9)].map(() => rnd(.35, 1)), s = rnd(20, 48);
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j <= 9; j++) { const a = j / 9 * 6.283, w = q[j % 9] * s; g.lineTo(x + ox + Math.cos(a) * w * 1.6, y + oy + Math.sin(a) * w * .7); } g.fill(); } } }, true);

  const M = (c, roughness, metalness, o) => new T.MeshStandardMaterial({ color: col(c), roughness, metalness, ...o });
  const steel = M('#5c6068', .56, .95, { roughnessMap: worn, bumpMap: grain, bumpScale: .00008 });
  const bright = M('#b9bcc2', .38, 1, { roughnessMap: worn });
  const black = M('#2b2d31', .74, .55, { roughnessMap: worn, bumpMap: grain, bumpScale: .0001 });
  const poly = M('#34362a', .78, .02, { bumpMap: grain, bumpScale: .00022 });
  const tan = M('#4f4230', .8, .02, { bumpMap: grain, bumpScale: .00022 });
  const grip = M('#1c1d20', .86, .02, { bumpMap: stipple, bumpScale: .0006 });
  const hole = M('#050506', 1, 0), brass = M('#d9a441', .3, 1), copper = M('#b8643a', .34, 1);
  const glove = M('#191a1d', .9, 0, { bumpMap: weave, bumpScale: .0005 }), pad = M('#0e0f11', .6, .05);
  const sleeve = M('#c4c4c4', .94, 0, { map: camo, bumpMap: weave, bumpScale: .0006 });
  const glass = new T.MeshStandardMaterial({ color: col('#0e2233'), roughness: .06, metalness: .95 });
  const pane = new T.MeshStandardMaterial({ color: col('#7cc4e8'), roughness: .05, metalness: .2, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false });
  const dot = new T.MeshBasicMaterial({ color: col('#8dff9a'), toneMapped: false });

  /* ---------- building blocks ---------- */
  const uv = (g, su, sv) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); return g; };
  const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const trace = (s, pts) => { pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
  const extrude = (pts, len, b, holes) => {
    const s = trace(new T.Shape(), pts); (holes || []).forEach(h => s.holes.push(trace(new T.Path(), h)));
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.0002, len - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
    return g.translate(0, 0, -Math.max(.0002, len - 2 * b) / 2);
  };
  // P: side profile given a thickness w. S: cross-section [x, y] swept from a0 to a1.
  const P = (g, m, pts, w, x = 0, b = .002, holes) => add(g, extrude(pts, w, b, holes).rotateY(Math.PI / 2), m, x);
  const S = (g, m, pts, a0, a1, b = .0015, holes) => add(g, extrude(pts, a1 - a0, b, holes), m, 0, 0, -(a0 + a1) / 2);
  // L: turned part, pts = [radius, forward], forward rising = outside surface
  const L = (g, m, pts, x = 0, y = 0, seg = 36) => { const len = Math.abs(pts[pts.length - 1][1] - pts[0][1]) || .02; return add(g, uv(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), .1, len).rotateX(-Math.PI / 2), m, x, y); };
  const arc = (g, m, rad, a0, a1, t0, t1, y = 0) => add(g, new T.CylinderGeometry(rad, rad, a1 - a0, 10, 1, true, t0, t1 - t0).rotateX(-Math.PI / 2), m, 0, y, -(a0 + a1) / 2);
  const pin = (g, m, rad, a, y, x, w) => add(g, new T.CylinderGeometry(rad, rad, w, 18).rotateZ(Math.PI / 2), m, x, y, -a);
  const knob = (g, m, rad, h, a, y, x = 0) => add(g, new T.CylinderGeometry(rad * .94, rad, h, 24), m, x, y, -a);
  const slot = (a, y, l, h) => { const c = h * .32; return [[a + c, y], [a + l - c, y], [a + l, y + c], [a + l, y + h - c], [a + l - c, y + h], [a + c, y + h], [a, y + h - c], [a, y + c]]; };
  const rail = (a0, a1, y0, y1, y2) => { const p = [[a0, y0]]; for (let a = a0; a < a1 - .004; a += .01) p.push([a, y2], [a + .0052, y2], [a + .0052, y1], [a + .01, y1]); p.push([a1, y0]); return p; };
  const link = (g, m, a, b, r0, r1, fold) => {
    const d = b.clone().sub(a), l = d.length(), geo = uv(new T.CylinderGeometry(r1, r0, l, fold ? 32 : 16, fold ? 30 : 1), 6.28 * r0, l);
    if (fold) { const p = geo.attributes.position; // cloth folds
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(x, z), k = 1 + (.0032 * Math.sin(y * 150 + Math.sin(th * 2) * 2.2) + .0026 * Math.sin(th * 3 + y * 40)) / r0; p.setX(i, x * k); p.setZ(i, z * k); }
      geo.computeVertexNormals(); }
    const o = add(g, geo, m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
  };
  const chain = (g, m, pts, rad) => { pts = pts.map(p => V(...p)); pts.forEach((p, i) => { add(g, uv(new T.SphereGeometry(rad[i], 16, 12), .06, .03), m, p.x, p.y, p.z); if (i) link(g, m, pts[i - 1], p, rad[i - 1], rad[i]); }); };
  const lump = (g, m, x, y, z, a, b, c) => { const o = add(g, uv(new T.SphereGeometry(1, 24, 16), .12, .06), m, x, y, z); o.scale.set(a, b, c); return o; };
  const arm = (g, w, e) => { // glove cuff, strap and camo sleeve from wrist to elbow
    const a = V(...w), b = V(...e), d = b.clone().sub(a).normalize(), at = k => a.clone().addScaledVector(d, k);
    link(g, glove, at(-.012), at(.045), .0235, .029); link(g, pad, at(.008), at(.026), .0285, .0295); link(g, sleeve, at(.034), at(.05), .0335, .036); link(g, sleeve, at(.05), b, .036, .056, true);
  };
  const decal = (g, text, a, y, x, h) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const k = c.getContext('2d'); k.font = '600 44px "Saira Condensed","Arial Narrow",sans-serif'; k.fillStyle = '#d9d9d4'; k.textBaseline = 'middle'; k.fillText(text, 4, 34);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const o = add(g, new T.PlaneGeometry(h * 8, h), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .8, opacity: .7 }), x, y, -a); o.rotation.y = -Math.PI / 2;
  };
  const round = (g, a, y, k = 1) => { L(g, brass, [[.0001, a], [.0046 * k, a], [.0047 * k, a + .032 * k], [.0036 * k, a + .036 * k]], 0, y, 16); L(g, copper, [[.0036 * k, a + .036 * k], [.0034 * k, a + .042 * k], [.0018 * k, a + .05 * k], [.0001, a + .053 * k]], 0, y, 16); };
  // One mesh per material in each moving part keeps draw calls low on phones.
  const fuse = g => {
    const by = new Map();
    for (const o of [...g.children]) {
      if (o.isGroup) { fuse(o); continue; }
      o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrix);
      by.has(o.material) || by.set(o.material, []); by.get(o.material).push(q); g.remove(o);
    }
    by.forEach((list, m) => {
      const geo = new T.BufferGeometry();
      for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const arr = new Float32Array(list.reduce((s, q) => s + q.attributes[name].array.length, 0)); let at = 0; for (const q of list) { arr.set(q.attributes[name].array, at); at += q.attributes[name].array.length; } geo.setAttribute(name, new T.BufferAttribute(arr, n)); }
      const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = !m.transparent && m !== dot; o.frustumCulled = false; g.add(o);
    });
  };
  const sub = g => { const s = new T.Group(); g.add(s); return s; };

  /* ---------- hands ---------- */
  const support = (g, a, y) => { // left hand under a fore-end, centred at forward a, underside at y
    const z = -a, dy = y + .028;
    lump(g, glove, -.006, -.05 + dy, z, .03, .019, .046); lump(g, glove, -.027, -.043 + dy, z + .002, .013, .023, .042); lump(g, pad, -.036, -.042 + dy, z - .012, .006, .015, .026);
    chain(g, glove, [[-.024, -.048 + dy, z + .032], [-.037, -.024 + dy, z + .004], [-.0345, -.003 + dy, z - .026], [-.031, .006 + dy, z - .046]], [.0145, .0128, .011, .0092]);
    for (let i = 0; i < 4; i++) { const q = z - .036 + i * .0215; chain(g, glove, [[-.024, -.052 + dy, q], [.007, -.062 + dy, q - .002], [.031, -.044 + dy, q - .004], [.034, -.018 + dy, q - .006]], [.0116, .0112, .0102, .0086]); }
    arm(g, [-.022, -.064 + dy, z + .052], [-.125, -.25 + dy, z + .37]);
  };
  const firing = (g, z, y, w) => { // right hand on a pistol grip centred at z, top at y
    lump(g, glove, .010, y - .038, z + .022, .023, .038, .024); lump(g, pad, .027, y - .032, z + .02, .006, .02, .015);
    for (let i = 0; i < 3; i++) { const q = y - .03 - i * .0215, k = i * .007; chain(g, glove, [[w + .011, q, z + .012 + k], [w + .009, q - .002, z - .022 + k], [0, q - .002, z - .032 + k], [-w - .004, q, z - .02 + k]], [.0115, .0108, .0102, .0088]); }
    chain(g, glove, [[w + .008, y - .012, z + .008], [w + .006, y - .010, z - .034], [.007, y - .011, z - .058]], [.0112, .0102, .0086]);
    chain(g, glove, [[.002, y - .004, z + .03], [-w - .006, y + .001, z + .01], [-w - .007, y + .002, z - .02]], [.0135, .0115, .0095]);
    arm(g, [.013, y - .07, z + .052], [.12, y - .28, z + .30]);
  };

  /* ---------- the three guns ---------- */
  const pistol = g => {
    const slide = sub(g), mag = sub(g), lh = sub(g), rh = sub(g);
    S(slide, steel, [[-.0138, -.0125], [.0138, -.0125], [.0138, .0098], [.0092, .0155], [-.0092, .0155], [-.0138, .0098]], -.096, .1, .0014);
    for (const [a, n] of [[-.09, 8], [.055, 5]]) for (let i = 0; i < n; i++) { const q = a + i * .0053; P(slide, black, [[q, -.0095], [q + .0022, -.0095], [q + .0048, .0085], [q + .0026, .0085]], .0284, 0, 0); }
    P(slide, bright, [[0, .001], [.042, .001], [.042, .0161], [0, .0161]], .0215, .0037, .0006); P(slide, hole, [[-.003, .0008], [.0004, .0008], [.0004, .0158], [-.003, .0158]], .0216, .0036, 0);
    P(slide, black, [[.081, .0155], [.093, .0155], [.093, .0205], [.085, .022]], .0042, 0, .0005);
    S(slide, black, [[-.011, .0152], [.011, .0152], [.0098, .0228], [.0028, .0228], [.0028, .018], [-.0028, .018], [-.0028, .0228], [-.0098, .0228]], -.092, -.079, .0005);
    for (const [x, y, a] of [[0, .0196, .0806], [-.0062, .0202, -.0924], [.0062, .0202, -.0924]]) add(slide, new T.SphereGeometry(.0012, 10, 8), dot, x, y, -a);
    L(g, bright, [[.0001, -.05], [.0069, -.05], [.0069, .105], [.0062, .106], [.0045, .106], [.0045, .05]]);
    P(g, poly, [[-.088, -.0125], [.092, -.0125], [.092, -.029], [.041, -.031], [.037, -.036], [.035, -.061], [.027, -.0685], [-.012, -.067], [-.023, -.06], [-.026, -.076], [-.040, -.134], [-.044, -.139], [-.088, -.137], [-.092, -.131], [-.081, -.086], [-.075, -.052], [-.086, -.037], [-.101, -.029], [-.101, -.021]], .029, 0, .0035,
      [[[.0295, -.036], [-.015, -.036], [-.0175, -.055], [-.0095, -.061], [.0225, -.0625], [.0292, -.057]]]);
    P(g, grip, [[-.030, -.063], [-.069, -.058], [-.076, -.086], [-.087, -.127], [-.047, -.131], [-.035, -.082]], .0312, 0, .0012);
    P(g, poly, rail(.045, .085, -.028, -.0305, -.0335).map(p => [p[0], p[1]]), .02, 0, .0004);
    P(g, black, [[-.001, -.034], [.008, -.034], [.006, -.046], [.0095, -.057], [.0045, -.058], [-.0005, -.046]], .0075, 0, .001);
    P(g, black, [[-.034, -.0135], [.022, -.0135], [.022, -.0185], [-.022, -.019], [-.034, -.0225]], .004, -.0148, .0008); pin(g, black, .0045, -.0205, -.0535, -.0148, .004); pin(g, steel, .0022, .012, -.0225, 0, .0302); pin(g, steel, .0022, -.066, -.028, 0, .0302);
    decal(slide, 'RANG  RS-9', .02, -.001, -.0141, .0062);
    P(mag, steel, [[-.036, -.05], [-.070, -.046], [-.0868, -.134], [-.048, -.138]], .0195, 0, .002); P(mag, grip, [[-.034, -.1365], [-.093, -.1335], [-.0955, -.1455], [-.036, -.1495]], .031, 0, .0025); round(mag, -.066, -.043, .8);
    firing(rh, .062, -.045, .0145);
    lump(lh, glove, -.026, -.09, .066, .014, .034, .031); lump(lh, pad, -.036, -.082, .064, .006, .017, .02);
    for (let i = 0; i < 4; i++) { const y = -.074 - i * .019, k = i * .006; chain(lh, glove, [[-.027, y, .056 + k], [-.02, y - .002, .024 + k], [.008, y - .002, .014 + k], [.032, y, .027 + k]], [.0112, .0108, .0102, .0088]); }
    chain(lh, glove, [[-.026, -.056, .078], [-.0275, -.037, .046], [-.0245, -.0305, .012]], [.0135, .0116, .0095]); arm(lh, [-.036, -.115, .098], [-.17, -.30, .36]);
    return { slide, mag, lh, rh, muzzle: [0, 0, -.12], port: [.012, .016, -.02], hip: [.036, -.092, -.40], ads: [0, -.0208, -.40], onMag: [.018, -.09, .004], axis: [0, -1, .16], len: [-.1, .11, -.15, .024] };
  };

  const rifle = g => {
    const stock = sub(g), slide = sub(g), mag = sub(g), lh = sub(g), rh = sub(g);
    P(g, steel, [[-.115, -.018], [.106, -.018], [.106, .027], [.098, .033], [-.1, .033], [-.115, .024]], .042);
    P(g, black, rail(-.1, .34, .031, .0375, .042), .0212, 0, .0006);
    P(g, black, [[-.115, -.017], [.086, -.017], [.086, -.06], [.079, -.066], [.018, -.066], [.012, -.052], [-.06, -.046], [-.115, -.04]], .035);
    P(g, black, [[.014, -.054], [.089, -.054], [.090, -.069], [.013, -.069]], .0385, 0, .0025);
    P(g, black, [[-.062, -.043], [.017, -.05], [.017, -.082], [.005, -.0905], [-.048, -.0865], [-.062, -.071]], .0145, 0, .0012, [[[-.056, -.048], [.0105, -.054], [.0105, -.079], [.0015, -.085], [-.0455, -.0815], [-.056, -.068]]]);
    P(g, bright, [[-.024, -.046], [-.015, -.046], [-.0125, -.06], [-.0185, -.075], [-.0235, -.074], [-.0195, -.06]], .0072, 0, .001);
    P(g, grip, [[-.058, -.042], [-.1, -.039], [-.108, -.055], [-.14, -.147], [-.135, -.156], [-.098, -.158], [-.092, -.15], [-.066, -.075]], .032, 0, .006);
    L(g, black, [[.0001, -.25], [.0145, -.25], [.0145, -.112]], 0, .004); L(g, steel, [[.0145, -.128], [.0185, -.127], [.0185, -.116]], 0, .004);
    P(stock, tan, [[-.165, .028], [-.3, .03], [-.318, .022], [-.322, -.1], [-.31, -.112], [-.292, -.108], [-.262, -.045], [-.18, -.026], [-.165, -.012]], .041, 0, .006, [[[-.268, -.028], [-.296, -.03], [-.3, -.082], [-.292, -.082]]]);
    P(stock, grip, [[-.318, .026], [-.332, .022], [-.336, -.102], [-.32, -.114]], .043, 0, .004);
    const hg = [[-.0125, .034], [.0125, .034], [.0245, .021], [.0262, -.013], [.0165, -.028], [-.0165, -.028], [-.0262, -.013], [-.0245, .021]];
    S(g, tan, hg, .107, .342, .002); S(g, black, hg.map(p => [p[0] * 1.05, p[1] * 1.05]), .336, .347, .001); S(g, black, hg.map(p => [p[0] * 1.05, p[1] * 1.05]), .106, .114, .001);
    for (const x of [-.0256, .0256]) for (let i = 0; i < 4; i++) P(g, hole, slot(.128 + i * .051, -.004, .037, .0115), .0012, x, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const o = P(g, hole, slot(.128 + i * .051, 0, .037, .008), .001, 0, 0); o.position.set(s * .0193, .0275 - .004, 0); o.rotation.z = -s * .82; o.position.x = s * .0188; }
    L(g, steel, [[.0105, .10], [.0105, .372], [.0088, .378], [.0088, .47]]); L(g, black, [[.0088, .352], [.0135, .354], [.0135, .374], [.0088, .376]]); P(g, black, [[.352, .008], [.376, .008], [.37, .026], [.356, .026]], .012, 0, .0015);
    L(g, black, [[.0088, .458], [.0128, .46], [.0142, .467], [.0142, .53], [.0122, .536], [.0062, .536], [.0062, .47]]);
    for (const x of [-.0139, .0139]) for (let i = 0; i < 3; i++) P(g, hole, slot(.474 + i * .019, -.0065, .011, .013), .0014, x, 0);
    // red-dot sight
    P(g, black, [[-.038, .041], [.032, .041], [.03, .051], [-.034, .051]], .032, 0, .002); pin(g, steel, .005, -.018, .046, .018, .008); pin(g, steel, .005, .014, .046, .018, .008);
    S(g, black, [[-.021, .049], [.021, .049], [.0242, .054], [.0242, .087], [.0185, .0945], [-.0185, .0945], [-.0242, .087], [-.0242, .054]], -.03, .024, .002, [[[-.0172, .0545], [.0172, .0545], [.0188, .0572], [.0188, .0835], [.0146, .0885], [-.0146, .0885], [-.0188, .0835], [-.0188, .0572]]]);
    add(g, new T.PlaneGeometry(.0376, .034), pane, 0, .0715, -.019); knob(g, steel, .006, .005, -.004, .0965); pin(g, steel, .006, -.004, .07, .0265, .006);
    P(g, black, [[.292, .042], [.33, .042], [.33, .05], [.318, .055], [.296, .05]], .015, 0, .0015);
    // left-side controls, port and pins
    P(g, steel, [[-.002, -.028], [.012, -.028], [.012, -.05], [.004, -.056], [-.002, -.05]], .005, -.0188, .001); pin(g, steel, .0072, -.076, -.03, -.0186, .006); P(g, bright, [[-.08, -.034], [-.05, -.0305], [-.05, -.0265], [-.08, -.026]], .004, -.0222, .001);
    for (const [a, y] of [[.076, -.026], [-.103, -.029], [-.034, -.032], [-.05, -.038]]) pin(g, bright, .0034, a, y, 0, .0362);
    P(g, hole, [[-.012, -.007], [.058, -.007], [.058, .015], [-.012, .015]], .001, .0208, 0); P(slide, bright, [[-.010, -.005], [.056, -.005], [.056, .013], [-.010, .013]], .0011, .0211, 0); P(g, steel, [[-.03, -.008], [-.013, -.008], [-.013, .016], [-.026, .012]], .007, .0225, .002); pin(g, steel, .008, -.07, .008, .024, .012);
    P(slide, black, [[-.126, .0225], [-.112, .0225], [-.112, .0315], [-.126, .0315]], .046, 0, .002); P(slide, black, [[-.113, .024], [-.06, .024], [-.06, .031], [-.113, .031]], .014, 0, .001);
    decal(g, 'RANG ARMORY  RS-4  AUTO', .062, .008, -.0213, .0072);
    // curved magazine
    P(mag, black, [[.022, -.045], [.078, -.045], [.08, -.08], [.087, -.125], [.101, -.175], [.112, -.2], [.106, -.208], [.062, -.222], [.055, -.216], [.044, -.18], [.03, -.13], [.0235, -.085]], .026, 0, .003);
    P(mag, grip, [[.034, -.075], [.044, -.075], [.0505, -.127], [.0705, -.194], [.0615, -.197], [.0405, -.13]], .0278, 0, .001); P(mag, grip, [[.058, -.075], [.068, -.075], [.0745, -.127], [.0935, -.187], [.0845, -.19], [.0645, -.13]], .0278, 0, .001);
    P(mag, black, [[.108, -.197], [.116, -.206], [.113, -.214], [.06, -.23], [.053, -.223], [.056, -.213]], .031, 0, .002); round(mag, .025, -.041, .95);
    support(lh, .235, -.028); firing(rh, .098, -.05, .016);
    return { stock, slide, mag, lh, rh, muzzle: [0, 0, -.55], port: [.026, .01, -.02], hip: [.05, -.118, -.42], ads: [0, -.0715, -.185], onMag: [.012, -.178, .158], axis: [0, -1, -.12], len: [-.34, .54, -.235, .098] };
  };

  const sniper = g => {
    const slide = sub(g), mag = sub(g), lh = sub(g), rh = sub(g);
    L(g, steel, [[.0001, -.126], [.016, -.126], [.0182, -.121], [.0182, .114], [.0165, .12]]); P(g, black, rail(-.11, .11, .013, .0215, .0255), .0212, 0, .0006); arc(g, hole, .0186, -.035, .052, .55, 1.75);
    L(slide, bright, [[.0001, -.15], [.0098, -.15], [.011, -.146], [.011, -.12], [.0088, -.118], [.0088, .05]]); arc(slide, bright, .0189, -.03, .048, .75, 1.6);
    link(slide, bright, V(.012, -.002, .1), V(.05, -.019, .108), .0052, .0045); lump(slide, black, .058, -.023, .11, .0125, .0125, .0125);
    P(g, poly, [[.3, -.011], [.3, -.036], [.284, -.047], [.1, -.053], [.095, -.069], [.02, -.071], [.012, -.056], [-.055, -.052], [-.068, -.075], [-.1, -.145], [-.108, -.151], [-.145, -.147], [-.149, -.138], [-.123, -.07], [-.13, -.052], [-.19, -.045], [-.25, -.075], [-.33, -.112], [-.355, -.108], [-.36, -.02], [-.35, .012], [-.2, .014], [-.165, -.004], [-.125, -.011]], .046, 0, .0065);
    P(g, grip, [[-.076, -.08], [-.114, -.074], [-.14, -.138], [-.106, -.143]], .0478, 0, .002);
    P(g, grip, [[-.21, .011], [-.335, .011], [-.33, .031], [-.225, .031]], .037, 0, .005); P(g, grip, [[-.355, .013], [-.372, .008], [-.374, -.1], [-.356, -.111]], .047, 0, .004);
    for (const x of [-.023, .023]) for (let i = 0; i < 3; i++) P(g, hole, slot(.13 + i * .054, -.0365, .04, .0125), .0014, x, 0);
    P(g, black, [[-.056, -.05], [.018, -.054], [.018, -.086], [.006, -.092], [-.045, -.09], [-.056, -.076]], .0145, 0, .0012, [[[-.05, -.055], [.012, -.059], [.012, -.083], [.003, -.0865], [-.0425, -.085], [-.05, -.073]]]);
    P(g, bright, [[-.022, -.052], [-.013, -.052], [-.0105, -.065], [-.0165, -.079], [-.0215, -.078], [-.0175, -.065]], .0072, 0, .001);
    L(g, steel, [[.0165, .118], [.0165, .17], [.0128, .19], [.0118, .2], [.0118, .6]]); for (let i = 0; i < 7; i++) arc(g, hole, .01195, .235, .53, i * .8976, i * .8976 + .34);
    L(g, black, [[.0118, .586], [.0165, .59], [.0182, .6], [.0182, .664], [.016, .672], [.0072, .672], [.0072, .61]]); for (const x of [-.0177, .0177]) for (let i = 0; i < 3; i++) P(g, hole, slot(.604 + i * .021, -.0095, .0135, .019), .0018, x, 0);
    // scope
    const sy = .0635; L(g, black, [[.0168, -.152], [.0206, -.152], [.0222, -.147], [.0222, -.106], [.0198, -.098], [.0152, -.08], [.0152, .044], [.0168, .052], [.0282, .096], [.0292, .102], [.0292, .158], [.028, .161], [.025, .161], [.025, .14]], 0, sy, 48);
    for (let i = 0; i < 4; i++) L(g, grip, [[.0222, -.134 + i * .0062], [.0232, -.133 + i * .0062], [.0232, -.1305 + i * .0062], [.0222, -.1295 + i * .0062]], 0, sy, 48);
    add(g, new T.CircleGeometry(.0168, 40), glass, 0, sy, .1505); add(g, new T.CircleGeometry(.025, 40).rotateY(Math.PI), glass, 0, sy, -.143);
    knob(g, black, .0125, .012, -.018, sy + .02); knob(g, steel, .0112, .012, -.018, sy + .031); pin(g, black, .0125, -.018, sy, .02, .012); pin(g, steel, .0112, -.018, sy, .031, .012);
    for (const a of [-.066, .026]) { L(g, steel, [[.0152, a], [.0192, a + .0005], [.0192, a + .0145], [.0152, a + .015]], 0, sy); P(g, steel, [[a, .0245], [a + .015, .0245], [a + .0135, .048], [a + .0015, .048]], .021, 0, .0012); pin(g, bright, .0032, a + .0075, .031, 0, .028); }
    for (const x of [-.0145, .0145]) { L(g, black, [[.0001, .135], [.0052, .135], [.0052, .25], [.0042, .252], [.0042, .3], [.0066, .302], [.0066, .318], [.0001, .32]], x, -.0575); }
    P(g, black, [[.262, -.045], [.29, -.045], [.286, -.062], [.266, -.062]], .04, 0, .002); decal(g, 'RANG  RS-50  LONG RANGE', .27, -.021, -.0234, .0068);
    P(mag, black, [[.028, -.045], [.088, -.045], [.09, -.104], [.03, -.108]], .027, 0, .003); P(mag, grip, [[.036, -.076], [.081, -.075], [.082, -.098], [.037, -.101]], .0286, 0, .001); round(mag, .03, -.041, 1.05);
    support(lh, .2, -.047); firing(rh, .1, -.056, .0215);
    return { slide, mag, lh, rh, muzzle: [0, 0, -.69], port: [.02, .012, -.01], hip: [.05, -.128, -.44], ads: [0, -sy, -.34], onMag: [.012, -.045, .14], axis: [0, -1, 0], len: [-.375, .675, -.155, .1] };
  };

  let guns = [pistol, rifle, sniper].map(f => { const g = new T.Group(), d = f(g); fuse(g); g.visible = false; scene.add(g); return { g, ...d }; });

  /* ---------- real models: loaded in the background, then swapped in ---------- */
  const PALM = V(.006, -.021, -.066); // middle of the palm, seen from the wrist
  let real = null; // { arms, frag, can, tex } once everything is here
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
  const shrink = (i, max) => { if (Math.max(i.width, i.height) <= max) return i; const k = max / Math.max(i.width, i.height), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; };
  const small = (navigator.deviceMemory || 8) <= 3;
  const pack = (base, v, name) => Promise.all(['json', 'bin'].map(e => fetch(base + name + '.' + e + v).then(q => { if (!q.ok) throw Error(name); return e === 'bin' ? q.arrayBuffer() : q.json(); })));
  const picMap = async (base, v, n, srgb) => { const t = new T.Texture(shrink(await picture(base + n + v), small ? 1024 : 2560)); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; return t; };
  const sheet = async (base, v, n, o) => { const [c, nor, orm] = await Promise.all([picMap(base, v, n + '_c.webp', true), picMap(base, v, n + '_n.jpg'), picMap(base, v, n + '_o.webp')]); return new T.MeshStandardMaterial({ map: c, normalMap: nor, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: 1, metalness: 1, ...o }); };
  const unpack = (head, data) => n => { // stored as 16 bit steps around a centre
    const d = head[n], g = new T.BufferGeometry(), q = new Int16Array(data, d.p, d.n * 3), p = new Float32Array(d.n * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 32767 * d.s + d.c[i % 3];
    const u = new T.BufferAttribute(new Uint16Array(data, d.uv, d.n * 2), 2, true); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(data, d.nn, d.n * 4), 4, true)); g.setAttribute('uv', u); g.setAttribute('uv2', u); g.setIndex(new T.BufferAttribute(new Uint16Array(data, d.ix, d.i), 1));
    if (d.si) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(data, d.si, d.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(data, d.sw, d.n * 4), 4, true)); } return g; };
  async function load(base, v) {
    const [head, data] = await pack(base, v, 'models'), map = (n, srgb) => picMap(base, v, n, srgb);
    const mats = {}; await Promise.all([['akm', 1.15], ['snp', 1.1], ['acc', 1], ['pst', 1.15], ['mk2', 1.1], ['can', 1], ['arm', .8]].map(async ([n, env]) => {
      const [map1, nor, orm] = await Promise.all([map(n + '_c.webp', true), map(n + '_n.jpg'), n === 'arm' ? null : map(n + '_o.webp')]);
      mats[n] = new T.MeshStandardMaterial({ map: map1, normalMap: nor, roughness: orm ? 1 : .82, metalness: orm ? 1 : 0, ...(orm ? { roughnessMap: orm, metalnessMap: orm, aoMap: orm } : {}), envMapIntensity: env });
    }));
    mats.arm.color.setRGB(.74, .72, .72); mats.glass = new T.MeshStandardMaterial({ color: col('#1b2a44'), roughness: .03, metalness: .95, envMapIntensity: 2.2 });
    const geo = unpack(head, data);
    const part = (g, n, at) => { const o = new T.Mesh(geo(n), mats[head[n].mat]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (at) { o.geometry.translate(-at[0], -at[1], -at[2]); const s = sub(g); s.position.set(...at); s.add(o); return s; } g.add(o); return o; };
    const box = (g, n, at) => { const s = sub(g); part(s, n, at); return s; };

    /* the arms: joints as measured on the model, hand at the origin, fingers to -z, back of the hand up, thumb to -x */
    const A = head.arm, J = A.bones.map(b => V(...(b === 'Forearm' ? [0, 0, 0] : A.joints[b]))), REST = V(...A.joints.Forearm).normalize(), up1 = i => i < 2 ? (i ? 0 : -1) : (i - 2) % 3 ? i - 1 : 0;
    const armGeo = geo('arm');
    const thumb = J[3].clone().sub(J[2]).normalize(), bend = thumb.clone().cross(V(.75, -.45, -.35)).normalize(), tq = new T.Quaternion(), tv = V(0, 0, 0), te = new T.Euler();
    const makeArm = left => {
      const top = new T.Group(), root = new T.Group(), mesh = new T.SkinnedMesh(armGeo, mats.arm), bones = A.bones.map((n, i) => { const b = new T.Bone(); b.position.copy(J[i]); return b; });
      bones.forEach((b, i) => { const u = up1(i); if (u < 0) mesh.add(b); else { b.position.sub(J[u]); bones[u].add(b); } }); mesh.bind(new T.Skeleton(bones, J.map(j => new T.Matrix4().makeTranslation(-j.x, -j.y, -j.z))), new T.Matrix4());
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); top.add(root); if (left) top.scale.x = -1; top.visible = false;
      return { top, root, hand: bones[0], fore: bones[1], set(p, pull = 0) { // p: a pose, see below
        root.quaternion.copy(p.q); root.position.copy(PALM).applyQuaternion(p.q).negate().add(p.at);
        bones[1].quaternion.setFromUnitVectors(REST, tv.copy(p.e).sub(root.position).applyQuaternion(tq.copy(p.q).invert()).normalize());
        for (let f = 0; f < 4; f++) for (let j = 0; j < 3; j++) { const b = bones[5 + f * 3 + j]; b.rotation.set(-(p.f[f * 3 + j] + (f ? 0 : pull * [.05, .3, .15][j])), j ? 0 : (1.35 - f) * p.f[12], 0); }
        bones[2].quaternion.setFromEuler(te.set(p.f[13], p.f[14], p.f[15], 'YXZ')); bones[3].quaternion.setFromAxisAngle(bend, p.f[16]); bones[4].quaternion.setFromAxisAngle(bend, p.f[17]);
      } };
    };
    /* A pose. at: where the middle of the palm is, r: pitch, yaw and roll of the hand, e: where the elbow is,
       f: bends of index, middle, ring and little finger (three joints each), spread, then the thumb. Left hands are written as mirrored right hands. */
    const pose = (at, r, e, f, left) => ({ at: V(left ? -at[0] : at[0], at[1], at[2]), q: new T.Quaternion().setFromEuler(new T.Euler(r[0], r[1], r[2], 'YXZ')), e: V(left ? -e[0] : e[0], e[1], e[2]), f });
    const moved = (p, d, left) => ({ ...p, at: p.at.clone().add(V(left ? -d[0] : d[0], d[1], d[2])), e: p.e.clone().add(V(left ? -d[0] : d[0], d[1], d[2])) });
    const mix = { at: V(0, 0, 0), q: new T.Quaternion(), e: V(0, 0, 0), f: Array(18).fill(0) };
    const blend = (p, keys) => { // keys: [[progress, pose], ...]
      if (p <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (p < keys[i][0]) { let u = (p - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]); u = u * u * (3 - 2 * u); const a = keys[i - 1][1], b = keys[i][1]; if (a === b) return a; mix.at.lerpVectors(a.at, b.at, u); mix.q.slerpQuaternions(a.q, b.q, u); mix.e.lerpVectors(a.e, b.e, u); for (let j = 0; j < 18; j++) mix.f[j] = a.f[j] + (b.f[j] - a.f[j]) * u; return mix; } return keys[keys.length - 1][1]; };
    const F = { // finger shapes
      grip: [.42, .62, .25, 1.12, 1.42, .75, 1.18, 1.45, .8, 1.22, 1.4, .8, .04, .1, -.15, -.35, .25, .3],
      support: [.62, .85, .4, .7, .95, .5, .75, .95, .5, .8, .95, .5, .05, -.15, .35, .2, .15, .1],
      mag: [.75, 1.0, .5, .85, 1.05, .55, .9, 1.05, .55, .95, 1.0, .5, .02, -.25, .1, .1, .3, .35],
      hook: [.9, 1.25, .7, .95, 1.3, .7, 1.1, 1.35, .7, 1.2, 1.35, .7, .02, .05, -.1, -.2, .35, .4],
      ball: [.66, .70, .42, .70, .70, .40, .80, .80, .42, 1.12, .98, .5, .10, -.2, .15, .15, .3, .25],
      open: [.15, .25, .15, .12, .22, .12, .15, .25, .12, .2, .3, .15, .12, -.05, .25, .2, .05, .05] };

    /* a small red dot sight on a side rail, for the rifle */
    const optic = (g, y) => { const o = sub(g); o.position.y = y;
      P(o, black, [[-.038, .041], [.032, .041], [.03, .051], [-.034, .051]], .032, 0, .002); pin(o, steel, .005, -.018, .046, .018, .008); pin(o, steel, .005, .014, .046, .018, .008);
      S(o, black, [[-.021, .049], [.021, .049], [.0242, .054], [.0242, .087], [.0185, .0945], [-.0185, .0945], [-.0242, .087], [-.0242, .054]], -.03, .024, .002, [[[-.0172, .0545], [.0172, .0545], [.0188, .0572], [.0188, .0835], [.0146, .0885], [-.0146, .0885], [-.0188, .0835], [-.0188, .0572]]]);
      add(o, new T.PlaneGeometry(.0376, .034), pane, 0, .0715, -.019); knob(o, steel, .006, .005, -.004, .0965); pin(o, steel, .006, -.004, .07, .0265, .006);
      P(o, black, [[-.034, .043], [.028, .043], [.026, .0], [.012, -.018], [-.02, -.018], [-.032, .0]], .0045, -.0205, .001); pin(o, steel, .0042, -.012, -.006, -.0235, .004); pin(o, steel, .0042, .008, -.006, -.0235, .004); fuse(o); return o; };

    const list = [];
    { const g = new T.Group(); part(g, 'pst.body'); const slide = box(g, 'pst.slide'), mag = box(g, 'pst.mag'), trig = part(g, 'pst.trigger', [0, -.0215, -.031]), hammer = part(g, 'pst.hammer', [0, -.0125, .0475]);
      list.push({ kind: 'pistol', g, slide, mag, trig, hammer, muzzle: [0, 0, -.16], port: [.012, .012, -.03], hip: [.036, -.082, -.36], ads: [0, -.0178, -.345], len: [-.08, .16, -.12, .024] }); }
    { const g = new T.Group(); part(g, 'akm.body'); const slide = box(g, 'akm.slide'), mag = sub(g); part(mag, 'akm.mag', [0, -.022, -.14]); const trig = part(g, 'akm.trigger', [0, -.034, .068]); optic(g, .0025);
      list.push({ kind: 'akm', g, slide, mag, trig, muzzle: [0, 0, -.56], port: [.022, .022, -.05], hip: [.050, -.110, -.38], ads: [0, -.074, -.185], len: [-.43, .56, -.225, .055] }); }
    { const g = new T.Group(); for (const n of ['body', 'wrap', 'scope', 'glass']) part(g, 'snp.' + n); const slide = box(g, 'snp.slide'), mag = box(g, 'snp.mag'), trig = part(g, 'snp.trigger', [0, -.045, .125]);
      list.push({ kind: 'bolt', g, slide, mag, trig, muzzle: [0, 0, -.77], port: [.012, .012, .03], hip: [.052, -.105, -.40], ads: [0, -.0348, -.2], len: [-.48, .76, -.165, .05] }); }
    const ready = G => { G.lh = sub(G.g); G.rh = sub(G.g); G.g.visible = false; scene.add(G.g); G.real = true; }; list.forEach(ready);

    /* grenades: the frag as modelled; the smoke can wears the same fuse */
    const nade = smoke => { const g = new T.Group(), o = { g }; if (smoke) { const pts = [[.0001, -.062], [.026, -.062], [.0285, -.0605], [.0295, -.058], [.0285, -.056], [.0285, .046], [.0295, .048], [.0285, .0505], [.024, .053], [.012, .055], [.0001, .055]].map(q => new T.Vector2(...q)), lathe = new T.LatheGeometry(pts, 40), at = lathe.attributes.uv, y = lathe.attributes.position; for (let i = 0; i < at.count; i++) at.setXY(i, at.getX(i), 1 - (y.getY(i) + .062) / .117); lathe.setAttribute('uv2', at); const m = new T.Mesh(lathe, mats.can); m.rotation.y = -.75; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); } else part(g, 'mk2.body');
      const top = sub(g); if (smoke) top.position.y = .0125; part(top, 'mk2.top'); o.lever = part(top, 'mk2.lever', [.004, .064, 0]); o.pin = part(top, 'mk2.pin'); o.ring = part(top, 'mk2.ring'); return o; };
    real = { list, pose, moved, blend, F, ready, optic, right: makeArm(false), left: makeArm(true), arm: makeArm, nade, mats, frag: nade(false), can: nade(true), geo, part }; { const g = new T.Group(), a = part(g, 'mk2.pin'), b = part(g, 'mk2.ring'); g.position.set(-.046, -.088, -.114); g.visible = false; real.pulled = g; real.left.hand.add(g); }
    const throwing = new T.Group(); scene.add(throwing); real.throwing = throwing; throwing.visible = false; for (const n of [real.frag, real.can]) { n.g.visible = false; }
    const tip = (a, b, c) => { const f = F.grip.slice(); f[0] = a; f[1] = b; f[2] = c; return f; }; // index finger on the trigger
    const [P0, P1, P2] = list;
    P0.R = pose([.021, -.060, .036], [-.10, .06, -1.45], [.10, -.30, .34], tip(.30, .55, .35));
    P0.L = pose([-.034, -.060, -.004], [.05, .18, -1.45], [-.12, -.30, .28], F.support, true);
    P0.mL = pose([-.012, -.128, .030], [.55, .75, 2.75], [-.17, -.36, .26], F.mag, true);
    P1.R = pose([.021, -.079, .134], [-.30, .13, -1.44], [.13, -.29, .45], tip(.16, .50, .30));
    P1.L = pose([-.006, -.050, -.205], [.22, .72, 2.85], [-.16, -.28, .14], F.support, true);
    P1.mL = pose([-.026, -.125, -.075], [-.05, .35, -1.35], [-.18, -.36, .18], F.mag, true);
    P1.cR = pose([.050, .000, -.072], [-.10, .35, -1.05], [.16, -.22, .24], F.hook);
    P2.R = pose([.021, -.056, .196], [-.38, .16, -1.22], [.13, -.28, .52], tip(.22, .52, .30));
    P2.L = pose([-.004, -.055, -.150], [.20, .72, 2.85], [-.17, -.29, .18], F.support, true);
    P2.mL = pose([-.018, -.108, .030], [.10, .55, -2.2], [-.18, -.36, .30], F.mag, true);
    P2.cR = pose([.058, -.034, .085], [-.12, .40, -1.05], [.17, -.25, .40], F.hook);
    real.hold = { // hands with a grenade, in front of the eye
      R: { low: pose([.10, -.46, -.38], [.20, .40, -1.2], [.20, -.80, -.04], F.ball), hold: pose([.066, -.082, -.385], [.10, .42, -1.42], [.17, -.38, -.05], F.ball), back: pose([.160, .045, -.28], [1.35, .15, -.75], [.25, -.24, .04], F.ball), front: pose([.030, .025, -.54], [.30, .12, -.35], [.15, -.23, -.22], F.open), down: pose([-.030, -.40, -.48], [-.6, .20, -.3], [.13, -.68, -.14], F.open) },
      L: { low: pose([-.17, -.44, -.36], [.4, .6, -1.2], [-.24, -.76, -.04], F.hook, true), ring: pose([-.036, -.046, -.355], [.10, .95, -1.15], [-.20, -.34, -.07], F.hook, true), pull: pose([-.125, -.072, -.300], [.05, .70, -1.15], [-.26, -.35, .0], F.hook, true) } };
    guns.forEach(G => scene.remove(G.g)); guns = list; last = -1;
    for (const t of Object.values(mats)) for (const k of ['map', 'normalMap', 'roughnessMap']) if (t[k] && r.initTexture) r.initTexture(t[k]);
  }
  /* the second pack: M4, SMG and pump gun for the hand; cover, loot and the soldier for the world (kept in gear, used by nades.js) */
  let gear = null, gearing = null; const getGear = (base, v) => gearing ||= pack(base, v, 'gear').then(([head, data]) => gear = { head, geo: unpack(head, data), sheet: (n, o) => sheet(base, v, n, o) });
  async function more(base, v) {
    const { geo } = await getGear(base, v), mat = await gear.sheet('g2', { envMapIntensity: 1.15 }), { pose, F, ready } = real, tip = (a, b, c) => { const f = F.grip.slice(); f[0] = a; f[1] = b; f[2] = c; return f; };
    const part = (g, n, at) => { const o = new T.Mesh(geo(n), mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (at) o.geometry.translate(-at[0], -at[1], -at[2]); const s = sub(g); if (at) s.position.set(...at); s.add(o); return s; }, own = (g, n) => { const s = sub(g); part(s, n); return s; };
    const L = [];
    { const g = new T.Group(); for (const n of ['body', 'optic']) part(g, 'm4.' + n); L.push({ kind: 'm4', g, slide: own(g, 'm4.slide'), bolt: own(g, 'm4.bolt'), mag: own(g, 'm4.mag'), trig: part(g, 'm4.trigger', [-.001, -.0618, .070]), muzzle: [0, 0, -.41], port: [.020, .006, -.02], hip: [.050, -.112, -.43], ads: [0, -.068, -.20], len: [-.44, .41, -.24, .115],
      R: pose([.020, -.108, .138], [-.34, .13, -1.44], [.13, -.31, .45], tip(.16, .50, .30)), L: pose([-.006, -.056, -.215], [.22, .72, 2.85], [-.16, -.28, .14], F.support, true), mL: pose([-.024, -.170, -.045], [-.05, .35, -1.35], [-.18, -.40, .20], F.mag, true), cR: pose([.030, .034, .160], [-.10, .45, -.85], [.16, -.18, .46], F.hook) }); }
    { const g = new T.Group(); part(g, 'smg.body'); L.push({ kind: 'smg', g, slide: own(g, 'smg.slide'), bolt: own(g, 'smg.bolt'), mag: own(g, 'smg.mag'), trig: sub(g), muzzle: [0, 0, -.185], port: [.018, .008, -.02], hip: [.042, -.085, -.44], ads: [0, -.0405, -.34], len: [-.165, .185, -.225, .055],
      R: pose([.021, -.092, .098], [-.16, .10, -1.45], [.12, -.30, .42], tip(.20, .50, .30)), L: pose([-.020, -.078, -.128], [.0, .16, -1.45], [-.15, -.32, .16], F.support, true), mL: pose([-.020, -.150, -.075], [-.05, .35, -1.35], [-.18, -.38, .20], F.mag, true), cL: pose([-.042, .018, -.110], [.10, .5, -1.0], [-.20, -.26, .16], F.hook, true) }); }
    { const g = new T.Group(); part(g, 'pmp.body'); const pump = own(g, 'pmp.pump'), slide = own(g, 'pmp.slide'); L.push({ kind: 'pump', g, slide, pump, mag: sub(g), trig: part(g, 'pmp.trigger', [0, -.0241, .188]), muzzle: [0, 0, -.44], port: [.018, .010, .07], hip: [.050, -.104, -.44], ads: [0, -.038, -.29], len: [-.55, .44, -.16, .035],
      R: pose([.021, -.040, .262], [-.40, .16, -1.20], [.13, -.27, .58], tip(.22, .52, .30)), L: pose([-.004, -.052, -.137], [.20, .72, 2.85], [-.17, -.28, .20], F.support, true), mL: pose([-.012, -.082, .070], [.35, .62, 2.80], [-.18, -.34, .32], F.mag, true) }); }
    { const s = new T.Group(), hull = M('#a81f1c', .55, .02), y = [[.0001, 0], [.0098, 0], [.0098, .044], [.0001, .046]].map(q => new T.Vector2(...q)), z = [[.0001, -.014], [.0106, -.014], [.0106, -.0115], [.0100, -.011], [.0100, .002], [.0001, .002]].map(q => new T.Vector2(...q)); s.add(new T.Mesh(new T.LatheGeometry(y, 20), hull), new T.Mesh(new T.LatheGeometry(z, 20), brass)); s.visible = false; real.left.hand.add(s); s.position.set(-.012, -.052, -.090); s.rotation.set(Math.PI / 2 - .2, 0, .5); real.shell = s; real.hull = hull; } // a cartridge between the fingers
    for (const G of L) { ready(G); guns.push(G); } for (const k of ['map', 'normalMap', 'roughnessMap']) r.initTexture?.(mat[k]); last = -1;
  }

  /* ---------- flash, smoke, shells ---------- */
  const flashTex = [0, 1, 2].map(() => tex(256, 1, (g, n) => { // overlapping soft tongues of flame
    g.translate(n / 2, n / 2); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const len = i < 9 ? rnd(80, 124) : rnd(40, 84), w = i < 9 ? rnd(5, 11) : rnd(9, 20), q = g.createLinearGradient(0, 0, len, 0);
      q.addColorStop(0, 'rgba(255,238,190,.55)'); q.addColorStop(.35, 'rgba(255,170,70,.34)'); q.addColorStop(.75, 'rgba(255,96,24,.12)'); q.addColorStop(1, 'rgba(255,70,10,0)');
      g.save(); g.rotate(i < 9 ? i / 9 * 6.283 + rnd(-.25, .25) : rnd(0, 6.283)); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w * .5); g.quadraticCurveTo(len * .4, -w * 1.3, len, 0); g.quadraticCurveTo(len * .4, w * 1.3, 0, w * .5); g.fill(); g.restore();
    }
    const q = g.createRadialGradient(0, 0, 2, 0, 0, 74); q.addColorStop(0, 'rgba(255,250,225,1)'); q.addColorStop(.25, 'rgba(255,214,130,.75)'); q.addColorStop(.6, 'rgba(255,130,40,.22)'); q.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = q; g.fillRect(-n / 2, -n / 2, n, n);
  }, true));
  const spr = (map, add) => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); s.visible = false; scene.add(s); return s; };
  const boomLight = new T.PointLight(col('#ffa45a'), 0, 0, 1.2); scene.add(boomLight); // an explosion nearby lights up gun and hands
  const fire = spr(flashTex[0], true), blaze = new T.PointLight(col('#ffb25c'), 0, 1.6, 1.6); scene.add(blaze);
  const smokeTex = tex(128, 1, (g, n) => { for (let i = 0; i < 70; i++) { const a = rnd(0, 6.3), d = Math.sqrt(Math.random()) * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = rnd(10, 28), q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(235,232,228,.075)'); q.addColorStop(1, 'rgba(235,232,228,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); } }, true);
  const smoke = [...Array(16)].map(() => { const s = spr(smokeTex); s.userData = { life: 0 }; return s; }); let smokeAt = 0;
  const caseGeo = new T.LatheGeometry([[.0001, 0], [.0046, 0], [.0046, .0015], [.0037, .002], [.0037, .0032], [.0047, .0042], [.0046, .033], [.0035, .038], [.0035, .046], [.0029, .046], [.0029, .036]].map(p => new T.Vector2(...p)), 18).translate(0, -.022, 0);
  const shells = [...Array(12)].map(() => { const m = new T.Mesh(caseGeo, brass); m.visible = false; m.userData = { life: 0, v: V(0, 0, 0), w: V(0, 0, 0) }; scene.add(m); return m; }); let shellAt = 0;

  /* ---------- motion ---------- */
  const spring = { z: [0, 0], y: [0, 0], x: [0, 0], rx: [0, 0], ry: [0, 0], rz: [0, 0] };
  const key = (p, k) => { if (p <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (p < k[i][0]) { let u = (p - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); u = u * u * (3 - 2 * u); const a = k[i - 1][1], b = k[i][1]; return a.map ? a.map((v, j) => v + (b[j] - v) * u) : a + (b - a) * u; } return k[k.length - 1][1]; };
  const O = [0, 0, 0], off = [-1, -1, -1];
  // tilt of the gun while the magazine is changed: [progress, [x, y, z, pitch, yaw, roll]]
  const TILT = [
    [[0, [0, 0, 0, 0, 0, 0]], [.16, [-.02, .10, -.02, .42, .42, -.42]], [.56, [-.02, .095, -.02, .38, .4, -.46]], [.66, [-.02, .07, .0, .18, .16, -.1]], [.80, [-.02, .07, .0, .18, .16, -.1]], [1, [0, 0, 0, 0, 0, 0]]],
    [[0, [0, 0, 0, 0, 0, 0]], [.14, [-.012, .125, -.09, .34, .42, -.5]], [.58, [-.012, .12, -.09, .3, .42, -.55]], [.68, [-.02, .05, -.10, .1, .2, -.28]], [.82, [-.02, .05, -.09, .1, .2, -.28]], [1, [0, 0, 0, 0, 0, 0]]],
    [[0, [0, 0, 0, 0, 0, 0]], [.12, [-.02, .05, -.02, .14, .22, -.2]], [.22, [-.012, .115, -.08, .28, .4, -.5]], [.6, [-.012, .11, -.08, .26, .4, -.52]], [.7, [-.02, .05, -.03, .1, .18, -.15]], [.88, [-.02, .05, -.03, .1, .18, -.15]], [1, [0, 0, 0, 0, 0, 0]]]];
  TILT.push(TILT[1], [[0, [0, 0, 0, 0, 0, 0]], [.14, [-.012, .10, -.03, .30, .40, -.45]], [.58, [-.012, .095, -.03, .28, .40, -.48]], [.68, [-.01, .05, -.02, .12, .30, -.25]], [.82, [-.01, .05, -.02, .12, .30, -.25]], [1, [0, 0, 0, 0, 0, 0]]], [[0, [0, 0, 0, 0, 0, 0]], [.10, [-.03, .075, -.05, .20, .34, -.62]], [.88, [-.03, .075, -.05, .20, .34, -.62]], [1, [0, 0, 0, 0, 0, 0]]]);
  const FETCH = [[.10, .16, .30, .36, .50, .56, .64], [.10, .17, .30, .36, .51, .575, .63], [.20, .26, .38, .42, .55, .60, .67]]; FETCH.push(FETCH[1], FETCH[1], FETCH[1]); // let go, drop, hand down, new mag, at well, seated, hand leaves
  let W = 1, H = 1, tall = true, ads = 0, now = 0, shotAge = 9, flashAge = 9, swap = 0, last = -1, expo = 1.05, wantExpo = 1.05, tip = [0, 0], ratio = Math.min(devicePixelRatio || 1, 2);
  const tmp = V(0, 0, 0);
  const world = (G, p) => tmp.set(...p).applyMatrix4(G.g.matrixWorld);
  const KICK = [{ z: .9, rx: 5.6, y: .1, ry: .8, rz: 1.2, fl: .27 }, { z: .95, rx: 1.7, y: .06, ry: .7, rz: .9, fl: .36 }, { z: 2.9, rx: 5.2, y: .4, ry: .5, rz: 1.6, fl: .66 }, { z: .8, rx: 1.4, y: .05, ry: .55, rz: .7, fl: .32 }, { z: .65, rx: 1.5, y: .05, ry: .7, rz: .8, fl: .25 }, { z: 2.3, rx: 6.4, y: .3, ry: .7, rz: 1.6, fl: .62 }];
  const BIG = [2, 5], gunOf = i => guns[i] || guns[1]; // BIG: guns with a heavy blast. gunOf: the rifle stands in while the second pack is on its way

  const clamp1 = v => Math.max(0, Math.min(1, v));
  // slide, bolt, magazine, trigger and both hands of a real gun
  function handle(G, i, p, c, empty, n) { // n: cartridges that go into the pump gun
    if (!G.R) return;
    const { right, left, blend, moved } = real, pull = clamp1(1.35 - shotAge / .11), f = FETCH[i]; let back = 0, lift = 0;
    if (i === 0) { back = shotAge < .08 ? Math.sin(shotAge / .08 * Math.PI) * .031 : 0; if (empty && (p < 0 || p < .755)) back = .031; }
    if (i === 1) { back = shotAge < .085 ? Math.sin(shotAge / .085 * Math.PI) * .082 : 0; if (p >= 0) back = key(p, [[.715, 0], [.768, .085], [.785, .085], [.80, 0]]); }
    if (i === 2) { const k = p >= 0 ? key(p, [[.03, [0, 0]], [.08, [1, 0]], [.15, [1, 1]], [.74, [1, 1]], [.80, [1, 0]], [.85, [0, 0]]]) : c >= 0 ? key(c, [[.12, [0, 0]], [.28, [1, 0]], [.44, [1, 1]], [.52, [1, 1]], [.68, [1, 0]], [.80, [0, 0]]]) : [0, 0]; lift = k[0] * 1.12; back = k[1] * .088; }
    if (G.kind === 'm4') { const q = p >= 0 ? key(p, [[.715, 0], [.768, .07], [.785, .07], [.80, 0]]) : 0; back = q; G.bolt.position.z = Math.max(q * .8, shotAge < .07 ? Math.sin(shotAge / .07 * Math.PI) * .055 : 0); }
    if (G.kind === 'smg') { back = p >= 0 ? key(p, [[.735, 0], [.79, .07], [.81, .07], [.825, 0]]) : 0; G.bolt.position.z = Math.max(back * .5, shotAge < .055 ? Math.sin(shotAge / .055 * Math.PI) * .034 : 0); }
    let pumped = 0; if (G.kind === 'pump') { pumped = c >= 0 ? key(c, [[.06, 0], [.36, 1], [.46, 1], [.76, 0]]) : p >= 0 && empty ? key(p, [[.89, 0], [.93, 1], [.945, 1], [.975, 0]]) : 0; G.pump.position.z = pumped * .082; back = pumped * .068; }
    G.slide.position.z = back; G.slide.rotation.z = lift; G.trig.rotation.x = -.28 * pull; if (G.hammer) G.hammer.rotation.x = -Math.min(1, back / .02) * .7;

    // left hand: hold the gun, fetch a new magazine
    let L = pumped ? moved(G.L, [0, 0, pumped * .082], true) : G.L; const well = [0, i === 0 ? -.125 : -.05, i === 0 ? .02 : -.03], far = [-.12, -.30, .06];
    if (real.shell) real.shell.visible = false;
    if (p >= 0 && G.kind === 'pump') { // one cartridge after the other: down for it, up to the port, in
      const m = G.mL, down = moved(m, [-.10, -.26, .08], true), at = moved(m, [-.004, -.045, -.004], true), k = [[0, G.L]], d = .84 / n; for (let j = 0; j < n; j++) { const a = .03 + j * d; k.push([a + d * .30, down], [a + d * .36, down], [a + d * .66, at], [a + d * .84, m]); if (p > a + d * .32 && p < a + d * .84) real.shell.visible = true; } k.push([.89, L]); L = p > .89 ? L : blend(p, k);
    } else if (p >= 0) { const m = G.mL, k = [[0, G.L], [f[0] - .035, m], [f[0], m], [f[1], moved(m, well, true)], [f[2], moved(m, far, true)], [f[3], moved(m, far, true)], [f[4], moved(m, well, true)], [f[5], m], [f[6] - .02, m]];
      if (G.cL) k.push([.725, G.cL], [.735, G.cL], [.79, moved(G.cL, [0, 0, .07], true)], [.81, moved(G.cL, [.008, 0, .07], true)], [.85, moved(G.cL, [.05, .01, .05], true)], [.96, G.L]); else k.push([f[6] + .13, G.L]); L = blend(p, k); }
    const on = p >= f[0] - .002 && p < f[5] && G.kind !== 'pump'; if (on) G.mag.position.set(-L.at.x - (-G.mL.at.x), L.at.y - G.mL.at.y, L.at.z - G.mL.at.z); else G.mag.position.set(0, 0, 0);
    G.mag.rotation.x = on && (i === 1 || i === 3 || i === 4) ? key(p, [[f[0], 0], [f[1], .32], [f[2], .7], [f[3], .5], [f[4], .32], [f[5], 0]]) : 0; left.set(L);

    // right hand: grip, and the bolt or charging handle
    let R = G.R; const b = a => moved(G.cR, a);
    if (i === 1 && p > .6) R = blend(p, [[.625, G.R], [.70, b([.012, 0, 0])], [.715, b([0, 0, 0])], [.768, b([0, 0, .085])], [.785, b([.004, 0, .085])], [.82, b([.045, -.02, .06])], [.93, G.R]]);
    if (i === 2 && (p >= 0 || c >= 0)) { const kx = .036, ky = -.024, at = (l, z) => { const a = l * 1.12; return b([kx * Math.cos(a) - ky * Math.sin(a) - kx, kx * Math.sin(a) + ky * Math.cos(a) - ky, z * .088]); };
      R = p >= 0 ? blend(p, [[0, G.R], [.03, at(0, 0)], [.08, at(1, 0)], [.15, at(1, 1)], [.23, G.R], [.67, G.R], [.735, at(1, 1)], [.80, at(1, 0)], [.85, at(0, 0)], [.94, G.R]]) : blend(c, [[0, G.R], [.12, at(0, 0)], [.28, at(1, 0)], [.44, at(1, 1)], [.52, at(1, 1)], [.68, at(1, 0)], [.80, at(0, 0)], [1, G.R]]); }
    if (G.kind === 'm4' && p > .6) R = blend(p, [[.625, G.R], [.70, b([.012, .01, 0])], [.715, b([0, 0, 0])], [.768, b([0, 0, .07])], [.785, b([.004, 0, .07])], [.82, b([.05, -.02, .07])], [.93, G.R]]);
    right.set(R, R === G.R ? pull : 0);
  }
  /* Throwing: the gun goes down, the hands come up with the grenade, the pin is pulled, the arm swings, and the gun returns.
     The real grenade leaves the hand after WIND seconds; the world effects take over from there. */
  const WIND = .52; let toss = null;
  function throwHands(t) { // seconds since the button; returns how far the gun is down, 0 to 1
    const H = real.hold, { right, left, blend, throwing } = real, on = t > .10 && t < .78, n = toss.type === 's' ? real.can : real.frag; throwing.visible = on;
    if (on) {
      for (const [q, w] of [[right, throwing], [left, throwing]]) if (q.top.parent !== w) w.add(q.top);
      right.set(blend(t, [[.10, H.R.low], [.235, H.R.hold], [.33, H.R.hold], [.445, H.R.back], [.53, H.R.front], [.60, H.R.front], [.77, H.R.down]]));
      left.set(blend(t, [[.10, H.L.low], [.225, H.L.ring], [.255, H.L.ring], [.335, H.L.pull], [.44, H.L.low]])); left.top.visible = t < .46;
      if (n.g.parent !== right.hand) right.hand.add(n.g); real.frag.g.visible = n === real.frag && t < WIND; real.can.g.visible = n === real.can && t < WIND;
      n.g.position.set(-.004, n === real.can ? -.050 : -.052, -.086); n.g.rotation.set(0, .25, Math.PI / 2); n.pin.visible = n.ring.visible = t < .262; real.pulled.visible = t >= .262 && t < .46;
    }
    return t < .12 ? (t / .12) ** 1.6 : t < .72 ? 1 : clamp1(1 - (t - .72) / .2) ** 2;
  }

  const api = {
    load, more, getGear, WIND, room, get gear() { return gear; }, get expo() { return expo; }, small, get ready() { return !!real; }, get real() { return real; }, renderer: r, scene, cam, sun,
    throwNade(type, t) { toss = { type, t }; }, dropNade() { toss = null; }, get busy() { return !!toss; },
    boom(k, v) { boomLight.position.set(...v).multiplyScalar(1.2); boomLight.userData.k = Math.max(boomLight.userData.k || 0, k); }, // k: strength, v: direction as seen by the eye
    size(w, h) { W = w; H = h; tall = W < H; r.setPixelRatio(ratio); r.setSize(W, H, false); cam.aspect = W / H; cam.fov = tall ? 60 : 46; cam.updateProjectionMatrix(); },
    grade(k) { ratio = Math.min(devicePixelRatio || 1, [2, 1.5, 1.15][k]); sun.castShadow = k < 2; api.size(W, H); }, // 0: full quality, 2: for slow phones
    light(k) { wantExpo = .5 + k * .95; }, // brightness of the real scene, 0 to 1
    muzzle: () => tip,
    shot(i) { const k = KICK[i], s = still ? .3 : 1; shotAge = flashAge = 0; spring.z[1] += k.z * s; spring.rx[1] += k.rx * s; spring.y[1] += k.y * s; spring.ry[1] += rnd(-k.ry, k.ry) * s; spring.rz[1] += rnd(-k.rz, k.rz) * s;
      fire.material.map = flashTex[Math.floor(Math.random() * 3)]; fire.material.rotation = rnd(0, 6.3); if (!BIG.includes(i)) api.eject(i); api.puff(i, BIG.includes(i) ? 6 : 1); },
    jolt(y, z, roll = 0) { if (still) return; spring.y[1] += y; spring.z[1] += z; spring.rz[1] += roll; },
    eject(i) { const s = shells[shellAt++ % shells.length], G = gunOf(i), u = s.userData; s.material = i === 5 && real?.hull || brass; world(G, G.port); s.position.copy(tmp); s.visible = true; u.life = 1; u.v.set(rnd(.35, .75), rnd(.75, 1.15), rnd(.05, .4)); u.w.set(rnd(-20, 20), rnd(-14, 14), rnd(-26, 26)); s.rotation.set(1.57, 0, rnd(-.4, .4)); s.scale.set(...[[1, .5, 1], [1, 1, 1], [1.45, 1.45, 1.45], [.85, .95, .85], [1, .5, 1], [2.1, 1.2, 2.1]][i]); },
    puff(i, n) { for (let j = 0; j < n; j++) { const s = smoke[smokeAt++ % smoke.length]; world(gunOf(i), gunOf(i).muzzle); s.position.copy(tmp).add(V(rnd(-.01, .01), rnd(-.01, .01), rnd(-.05, .02))); s.userData = { life: 1, k: rnd(.9, 1.5), v: V(rnd(-.06, .06), rnd(.07, .17), rnd(-.3, .05)), s: BIG.includes(i) ? .15 : .075 }; s.material.rotation = rnd(0, 6.3); } },
    draw(s) { // s: t, dt, gun, scoped, show, reload (0..1 or -1), empty, cycle (0..1 or -1), shells
      const G = gunOf(s.gun), dt = s.dt; now += dt; shotAge += dt; flashAge += dt;
      if (last !== s.gun) { last = s.gun; swap = 1; ads = 0; guns.forEach(q => q.g.visible = q === G); }
      swap = Math.max(0, swap - dt * 4); ads += ((s.scoped ? 1 : 0) - ads) * (1 - Math.exp(-dt * 16)); expo += (wantExpo - expo) * Math.min(1, dt * 3); r.toneMappingExposure = expo;
      for (let left = Math.min(dt, .1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); for (const n in spring) { const q = spring[n]; q[1] += (-420 * q[0] - 23 * q[1]) * h; q[0] += q[1] * h; } }
      const p = s.reload, R = p >= 0 ? key(p, TILT[s.gun]) : [0, 0, 0, 0, 0, 0], sw = still ? 0 : 1 - ads * .85, up = swap * swap, c = s.cycle;
      const hx = tall ? G.hip[0] : G.hip[0] * 2.6, hy = tall ? G.hip[1] - .012 : G.hip[1], tilt = c >= 0 && s.gun === 2 ? key(c, [[0, 0], [.2, 1], [.8, 1], [1, 0]]) : 0, a1 = 1 - ads;
      G.g.position.set(hx * a1 + G.ads[0] * ads + Math.sin(now * 1.1) * .0032 * sw + R[0] + spring.x[0], hy * a1 + G.ads[1] * ads + Math.sin(now * 1.75) * .003 * sw + R[1] + spring.y[0] - up * .3, G.hip[2] * a1 + G.ads[2] * ads + R[2] + spring.z[0]);
      const one = s.grab || 0, low = s.low || 0; if (low) { G.g.position.x += .03 * low; G.g.position.y -= .075 * low; } if (one) { G.g.position.x += .035 * one; G.g.position.y -= .085 * one; G.g.position.z += .05 * one; } // the left hand is busy with a thing on the ground
      G.g.rotation.set(-.16 * one - .10 * low + .035 * a1 + R[3] + spring.rx[0] * (1 - ads * .45) - up * .8 + tilt * .05, (tall ? .085 : .13) * a1 + R[4] + spring.ry[0], R[5] + spring.rz[0] - tilt * .16 + up * .3 - .3 * one);

      // slide or bolt
      let back = shotAge < .075 ? Math.sin(shotAge / .075 * Math.PI) * [.034, .04, 0][s.gun] : 0, lift = 0;
      if (s.gun === 0) { if (p >= 0) back = s.empty ? (p < .74 ? .034 : 0) : key(p, [[.64, 0], [.72, .034], [.745, .034], [.76, 0]]); else if (s.empty) back = .034; }
      if (s.gun === 1 && p >= 0) back = key(p, [[.70, 0], [.765, .05], [.785, .05], [.80, 0]]);
      if (s.gun === 2) { const k = p >= 0 ? key(p, [[.03, [0, 0]], [.08, [1, 0]], [.15, [1, 1]], [.74, [1, 1]], [.80, [1, 0]], [.85, [0, 0]]]) : c >= 0 ? key(c, [[.12, [0, 0]], [.28, [1, 0]], [.44, [1, 1]], [.52, [1, 1]], [.68, [1, 0]], [.80, [0, 0]]]) : [0, 0]; lift = k[0] * 1.05; back = k[1] * .075; }
      const tossed = toss && real ? (s.t - toss.t) / 1000 : -1; if (tossed > .95) toss = null; const away = toss && tossed >= 0 ? throwHands(tossed) : 0; G.g.visible = away < .98; if (away) { G.g.position.y -= away * .34; G.g.rotation.x -= away * .5; }
      if (real) { real.throwing.visible = tossed >= 0 && real.throwing.visible; real.right.top.visible = real.left.top.visible = true; if (away < .98 || !real.throwing.visible) for (const q of [real.right, real.left]) if (q.top.parent !== G.g) G.g.add(q.top); if (tossed > .10 && tossed < .78) throwHands(tossed); }
      const bk = boomLight.userData.k || 0; boomLight.intensity = bk * 15; boomLight.userData.k = bk > .004 ? bk * Math.exp(-dt * 9) : 0;
      if (real) real.left.top.visible = real.left.top.visible && one < .25;
      if (G.real) { if (!(tossed > .10 && tossed < .78)) handle(G, s.gun, p, c, s.empty, s.shells || 1); } else {
      if (G.stock) G.stock.visible = ads < .5; G.slide.position.z = back; G.slide.rotation.z = lift;

      // magazine and left hand
      G.lh.position.set(0, 0, 0); G.lh.rotation.set(0, 0, 0); G.mag.position.set(0, 0, 0); G.mag.rotation.set(0, 0, 0); G.mag.visible = true; G.rh.position.set(0, 0, 0);
      if (p >= 0) {
        const f = FETCH[s.gun], m = G.onMag, far = [m[0] - .10, m[1] - .24, m[2] + .06], well = [m[0] - .006, m[1] - .085, m[2] + .004], top = s.gun === 1 ? [[.70, [-.036, .072, .345]], [.765, [-.036, .072, .395]], [.80, [-.05, .07, .39]]] : [];
        const lh = key(p, [[f[0], O], [f[2], far], [f[3], far], [f[4], well], [f[5], m], [f[6], m], ...top, [s.gun === 1 ? .95 : .84, O]]); G.lh.position.set(...lh); const turn = key(p, [[f[0], 0], [f[2], 1], [f[6], 1], [f[6] + .1, 0]]); G.lh.rotation.set(turn * -.22, 0, turn * .1);
        if (p < f[3]) { const d = p < f[1] ? key(p, [[f[0], 0], [f[1], .03]]) : .03 + ((p - f[1]) / (f[3] - f[1])) ** 1.6 * .55; G.mag.position.set(-d * .06, G.axis[1] * d, G.axis[2] * d * (d < .1 ? 1 : .3)); G.mag.rotation.x = Math.max(0, d - .1) * 1.2; }
        else if (p < f[5]) G.mag.position.set(lh[0] - m[0], lh[1] - m[1], lh[2] - m[2]);
      }
      if (s.gun === 2) { const k = p >= 0 ? key(p, [[0, off], [.03, O], [.08, [0, 1, 0]], [.15, [0, 1, 1]], [.22, off], [.68, off], [.735, [0, 1, 1]], [.80, [0, 1, 0]], [.85, O], [.93, off]]) : c >= 0 ? key(c, [[0, off], [.12, O], [.28, [0, 1, 0]], [.44, [0, 1, 1]], [.52, [0, 1, 1]], [.68, [0, 1, 0]], [.80, O], [1, off]]) : off, on = 1 + k[0]; if (on > 0) G.rh.position.set(.042 * on, .062 * on + Math.max(0, k[1]) * .036, .004 * on + Math.max(0, k[2]) * .07); }

      }
      G.g.updateMatrixWorld(true); world(G, G.muzzle); fire.visible = flashAge < .055 && s.show; const z = KICK[s.gun].fl * (1.15 - flashAge * 9) * rnd(.85, 1.15); fire.position.copy(tmp); fire.scale.set(z, z, 1); blaze.position.copy(tmp).add(V(0, .03, .05)); blaze.intensity = fire.visible ? (BIG.includes(s.gun) ? 9 : 5) : 0;
      tmp.project(cam); tip = [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H];
      for (const q of smoke) { const u = q.userData; if (u.life > 0) { u.life -= dt * 1.15; q.visible = u.life > 0; q.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - dt * 1.4); const k = u.s * (1 + (1 - u.life) * 2.2) * u.k; q.scale.set(k, k, 1); q.material.opacity = Math.max(0, u.life) ** 1.4 * .6; } }
      for (const q of shells) { const u = q.userData; if (u.life > 0) { u.life -= dt * 1.1; q.visible = u.life > 0; u.v.y -= 4.6 * dt; q.position.addScaledVector(u.v, dt); q.rotation.x += u.w.x * dt; q.rotation.y += u.w.y * dt; q.rotation.z += u.w.z * dt; } }
      canvas.style.visibility = s.show ? 'visible' : 'hidden';
      if (s.show) r.render(scene, cam);
    },
    icons() { // side views for the gun buttons
      const c = new T.OrthographicCamera(-1, 1, 1, -1, .1, 5), out = []; r.setPixelRatio(1);
      for (const G of guns) { const [a, b, lo, hi] = G.len, w = 264, h = 88, k = Math.max((b - a) / w, (hi - lo) / h) * 1.04; r.setSize(w, h, false); Object.assign(c, { left: -w / 2 * k, right: w / 2 * k, top: h / 2 * k, bottom: -h / 2 * k }); c.updateProjectionMatrix(); c.position.set(2, (lo + hi) / 2, -(a + b) / 2); c.lookAt(0, (lo + hi) / 2, -(a + b) / 2);
        guns.forEach(q => q.g.visible = q === G); G.g.position.set(0, 0, 0); G.g.rotation.set(0, 0, 0); G.lh.visible = G.rh.visible = false; if (real) real.right.top.visible = real.left.top.visible = false; r.setClearColor(0, 0); r.clear(); r.render(scene, c); out.push(canvas.toDataURL()); G.lh.visible = G.rh.visible = true; }
      last = -1; api.size(W, H); return out;
    }
  };
  return api;
}
