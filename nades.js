'use strict';
/* The 3D world in the camera picture, on its own canvas below the paint and the gun: grenade and smoke here, cover, loot and the soldier
   in gear.js.
   Explosion, dust and smoke are flipbooks of real fluid simulations (Unity Labs, CC0) on many camera-facing pieces that move,
   grow, get light and mix by depth; stones and sparks fly on real ballistic paths. Everything is a function of the time since the
   bang, so a phone that hears of a grenade late shows the same picture as the others.
   World axes: x = east, y = up, z = south, metres; ground at y = 0, the phone at (0, eye, 0). East and north are those of the
   phone's own direction sensor, which game.js hands over with every frame. */
function makeWorld(canvas, K, still) {
  const T = THREE, r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }), real = K.real, warmth = new T.PMREMGenerator(r).fromScene(K.room, .02).texture; let ratio = Math.min(devicePixelRatio || 1, 1.6); // no sharper than the camera picture behind it
 
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = false; r.setClearColor(0, 0);
  const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const solid = new T.Scene(), soft = new T.Scene(), hot = new T.Scene(), full = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .05, 120), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), inv = new T.Matrix4();
  cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; solid.environment = warmth;
  const sun = new T.DirectionalLight(0xffffff, 1.7), sky = new T.HemisphereLight(0xffffff, 0x8a7f74, .55); sun.position.set(-3, 6, 2); solid.add(sun, sky);
  // stage: cover, loot and soldier. Drawn first, so that the measured real walls below hide only grenades and smoke
  const stage = new T.Scene(), sun2 = sun.clone(), sky2 = sky.clone(), glow2 = new T.PointLight(0xff9a4a, 0, 0, 1.6); stage.environment = warmth; stage.add(sun2, sky2, glow2); const glowLight = new T.PointLight(0xff9a4a, 0, 0, 1.6); solid.add(glowLight);
  const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; // the same "random" numbers on every call
  let ready = false, view = { W: 1, H: 1, F: 1, cx: 0, cy: 0, eye: 1.4 }, scale = .5, amb = [1, 1, 1];

  /* ---------- pictures: colour (already multiplied by alpha) on the left half, alpha on the right ---------- */
  const SHEET = [['fire', 5, 5], ['dust', 5, 5], ['puffs', 8, 8], ['wisps', 6, 6]], maps = [];
  async function load(base, v) {
    if (!r.capabilities.isWebGL2) throw Error('no WebGL 2'); // then game.js draws plain smoke by itself
    for (const [n] of SHEET) {
      const i = await new Promise((ok, no) => { const q = new Image(); q.onload = () => ok(q); q.onerror = () => no(Error(n)); q.src = base + n + '.webp' + v; }), w = i.width / 2, h = i.height, c = document.createElement('canvas'); c.width = w * 2; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const a = g.getImageData(0, 0, w, h).data, b = g.getImageData(w, 0, w, h).data, col = n === 'fire', out = new Uint8Array(w * h * (col ? 4 : 2));
      if (col) for (let k = 0; k < out.length; k += 4) { out[k] = a[k]; out[k + 1] = a[k + 1]; out[k + 2] = a[k + 2]; out[k + 3] = b[k]; } else for (let k = 0, m = 0; k < out.length; k += 2, m += 4) { out[k] = a[m]; out[k + 1] = b[m]; }
      const t = new T.DataTexture(out, w, h, col ? T.RGBAFormat : T.RGFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; maps.push(t); r.initTexture?.(t); c.width = c.height = 0; await new Promise(q => setTimeout(q, 16));
    }
    maps.forEach((t, i) => mat.uniforms['t' + i].value = t); ready = true; warm();
  }

  /* ---------- soft pieces: smoke, dust, fire, glow ---------- */
  const MAX = 300, quad = new T.InstancedBufferGeometry(), attr = {};
  quad.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [n, k] of [['iP', 4], ['iA', 4], ['iB', 4], ['iC', 4]]) { attr[n] = new T.InstancedBufferAttribute(new Float32Array(MAX * k), k); attr[n].setUsage(T.DynamicDrawUsage); quad.setAttribute(n, attr[n]); }
  // iP place and the distance of the middle of its cloud, iA size, turn, frame, sheet (4 = glow, 5 = shock ring), iB colour and alpha, iC own light, fire glow, how far it has worn thin, contrast
  const mat = new T.ShaderMaterial({
    uniforms: { t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null }, uAmb: { value: V(1, 1, 1) } }, transparent: true, depthTest: false, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iP, iA, iB, iC; varying vec2 vA, vB, vQ; varying vec4 vCol, vC; varying float vMix, vS, vNear;
      vec2 cell(float f, vec2 g, vec2 q) { float c = mod(f, g.x), w = floor(f / g.x + .001); return (vec2(c, w) + vec2(q.x, 1. - q.y)) / g; }
      void main() { vec4 v = viewMatrix * vec4(iP.xyz, 1.); float s = sin(iA.y), c = cos(iA.y); vec2 q = position.xy; v.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iA.x; gl_Position = projectionMatrix * v; float w = max(-v.z, iP.w); gl_Position.z = (projectionMatrix[3][2] - projectionMatrix[2][2] * w) / w * gl_Position.w; // against walls the near half of a cloud counts as its middle: a cloud behind a wall must not peep through
        vNear = smoothstep(.12, .75, -v.z); vS = iA.w; vCol = iB; vC = iC; vQ = q * 2.; vec2 g = iA.w < 1.5 ? vec2(5.) : iA.w < 2.5 ? vec2(8.) : vec2(6.); float n = g.x * g.y, f = iA.w < 1.5 ? clamp(iA.z, 0., n - 1.001) : mod(iA.z, n), a = floor(f), b = iA.w < 1.5 ? min(a + 1., n - 1.) : mod(a + 1., n);
        vMix = f - a; vA = cell(a, g, q + .5); vB = cell(b, g, q + .5); }`,
    fragmentShader: `uniform sampler2D t0, t1, t2, t3; uniform vec3 uAmb; varying vec2 vA, vB, vQ; varying vec4 vCol, vC; varying float vMix, vS, vNear;
      void main() { float a = vCol.a * vNear; if (a < .004) discard;
        if (vS > 4.5) { float d = length(vQ), k = smoothstep(.62, .93, d) * smoothstep(1., .95, d); gl_FragColor = vec4(vCol.rgb * k * a, 0.); return; }
        if (vS > 3.5) { float d = max(0., 1. - length(vQ)); gl_FragColor = vec4(vCol.rgb * (d * d * .55 + pow(d, 7.) * 1.6) * a, 0.); return; }
        if (vS < .5) { vec4 t = mix(texture2D(t0, vA), texture2D(t0, vB), vMix); vec3 e = t.rgb / max(t.a, .02); gl_FragColor = vec4((t.rgb * vCol.rgb * mix(vec3(1.), uAmb, step(max(e.r, e.g), .3)) + t.rgb * e * vC.y) * a, t.a * a); return; }
        vec2 t = vS < 1.5 ? mix(texture2D(t1, vA).rg, texture2D(t1, vB).rg, vMix) : vS < 2.5 ? mix(texture2D(t2, vA).rg, texture2D(t2, vB).rg, vMix) : mix(texture2D(t3, vA).rg, texture2D(t3, vB).rg, vMix);
        float l = t.r / max(t.g, .03), k = t.g * smoothstep(vC.z * .9, vC.z * .9 + .28, t.g + .02) * a; // thin edges go first
        vec3 c = vCol.rgb * uAmb * vC.x * mix(1., smoothstep(.10, .78, l) * 1.05 + .28, vC.w) + vec3(1., .42, .10) * vC.y * (.35 + l); gl_FragColor = vec4(c * k, k); }`
  });
  const cloud = new T.Mesh(quad, mat); cloud.frustumCulled = false; soft.add(cloud);
  const pool = [...Array(MAX * 3)].map(() => ({})); let used = 0, mid = 0; // mid: how far the middle of the cloud now being drawn is
  const put = (x, y, z, size, turn, frame, sheet, cr, cg, cb, a, light = 1, glow = 0, thin = 0, contrast = 1) => { if (a < .006 || used >= pool.length) return; const p = pool[used++]; p.m = mid; p.x = x; p.y = y; p.z = z; p.s = size; p.t = turn; p.f = frame; p.h = sheet; p.r = cr; p.g = cg; p.b = cb; p.a = a; p.l = light; p.e = glow; p.n = thin; p.c = contrast; };

  /* the soft layer is drawn small and laid over the picture: smoke has no fine edges, and phones have to fill far fewer pixels */
  const rt = new T.WebGLRenderTarget(4, 4, { depthBuffer: true, stencilBuffer: false }); const CAPS = 14;
  const lay = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture }, uN: { value: 0 }, uC: { value: [...Array(CAPS)].map(() => new T.Vector4()) }, uR: { value: new Float32Array(CAPS) }, uS: { value: new T.Vector2(1, 1) } }, transparent: true, depthTest: false, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    // a person who stands in front of the smoke must stay visible: cut the body out, given as limbs with a thickness
    fragmentShader: `uniform sampler2D t; uniform int uN; uniform vec4 uC[${CAPS}]; uniform float uR[${CAPS}]; uniform vec2 uS; varying vec2 v;
      void main() { vec4 c = texture2D(t, v); float m = 1.; vec2 p = vec2(v.x, 1. - v.y) * uS;
        for (int i = 0; i < ${CAPS}; i++) { if (i >= uN) break; vec2 a = uC[i].xy, b = uC[i].zw - a, q = p - a; float d = length(q - b * clamp(dot(q, b) / max(dot(b, b), .01), 0., 1.)); m = min(m, smoothstep(uR[i] * .82, uR[i] * 1.25 + 1., d)); }
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; gl_FragColor = max(vec4(0.), c + n / 255. * step(.01, c.a)) * m; }` });
  const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), lay); sheet.frustumCulled = false; full.add(sheet);

  /* ---------- the walls of the real place: they go into the depth only, so whatever is behind them does not show ---------- */
  const bare = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }), form = new T.BufferGeometry(), veils = [solid, soft].map(s => { const m = new T.Mesh(form, bare); m.frustumCulled = false; m.renderOrder = -10; m.visible = false; s.add(m); return m; }); let formAt = null, formW = 0, formH = 0;
  function walls(s) { // s: Walls.sheet() or null
    const on = !!s; veils.forEach(m => { m.visible = on; if (on && s.at) m.position.set(s.at[0], 0, s.at[1]); }); if (!on || s === formAt) return; formAt = s; // at: where the look was taken, seen from here
    if (s.w !== formW || s.h !== formH) { formW = s.w; formH = s.h; const q = []; for (let j = 0; j + 1 < s.h; j++) for (let i = 0; i + 1 < s.w; i++) { const k = j * s.w + i; q.push(k, k + s.w, k + 1, k + 1, k + s.w, k + s.w + 1); } form.setIndex(q); form.setAttribute('position', new T.BufferAttribute(new Float32Array(s.points.length), 3)); }
    form.attributes.position.array.set(s.points); form.attributes.position.needsUpdate = true;
  }

  /* ---------- sparks: thin streaks along their own path ---------- */
  const SP = 150, sg = new T.InstancedBufferGeometry(), sA = new T.InstancedBufferAttribute(new Float32Array(SP * 3), 3), sB = new T.InstancedBufferAttribute(new Float32Array(SP * 3), 3), sC = new T.InstancedBufferAttribute(new Float32Array(SP * 4), 4); let sparks = 0;
  sg.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); for (const [n, a] of [['iF', sA], ['iT', sB], ['iC', sC]]) { a.setUsage(T.DynamicDrawUsage); sg.setAttribute(n, a); }
  const streak = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide,
    vertexShader: 'attribute vec3 iF, iT; attribute vec4 iC; varying vec2 q; varying vec3 c; void main() { vec4 a = viewMatrix * vec4(iF, 1.), b = viewMatrix * vec4(iT, 1.); vec2 d = b.xy / -b.z - a.xy / -a.z; d = length(d) > 1e-5 ? normalize(d) : vec2(1., 0.); vec4 v = mix(a, b, position.x); v.xy += vec2(-d.y, d.x) * position.y * max(iC.w, -v.z * .0012); q = position.xy; c = iC.rgb; gl_Position = a.z > -.1 || b.z > -.1 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }',
    fragmentShader: 'varying vec2 q; varying vec3 c; void main() { float k = (1. - q.y * q.y) * (.15 + .85 * q.x * q.x); gl_FragColor = vec4(c * k, 0.); }' })); streak.frustumCulled = false; hot.add(streak);

  /* ---------- stones and splinters ---------- */
  const ROCK = 90, rg = new T.IcosahedronGeometry(1, 0), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = .7 + .6 * hash(Math.round(rp.getX(i) * 31 + rp.getY(i) * 57 + rp.getZ(i) * 91), 3); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * .8, rp.getZ(i) * k); } rg.computeVertexNormals();
  const rocks = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: 0x6b5a48, roughness: .95 }), ROCK); rocks.frustumCulled = false; rocks.count = 0; solid.add(rocks); const M4 = new T.Matrix4(), Q4 = new T.Quaternion(), S3 = V(1, 1, 1), P3 = V(0, 0, 0), E3 = new T.Euler(), tint = new T.Color(); for (let i = 0; i < ROCK; i++) { const k = .55 + .8 * hash(i, 5); rocks.setColorAt(i, tint.setRGB(.42 * k, .34 * k, .26 * k)); }

  /* ---------- marks on the ground ---------- */
  const paint = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
  const burn = paint(256, (g, n) => { g.translate(n / 2, n / 2); const q = g.createRadialGradient(0, 0, 0, 0, 0, n * .3); q.addColorStop(0, 'rgba(10,8,7,.95)'); q.addColorStop(.5, 'rgba(18,14,11,.8)'); q.addColorStop(1, 'rgba(26,20,15,0)'); g.fillStyle = q; g.fillRect(-n / 2, -n / 2, n, n);
    for (let i = 0; i < 150; i++) { const a = hash(i, 1) * 6.283, l = n * (.16 + .32 * hash(i, 2) ** 1.6), w = 1 + 7 * hash(i, 3), s = g.createLinearGradient(0, 0, l, 0); s.addColorStop(0, 'rgba(14,11,9,.42)'); s.addColorStop(1, 'rgba(24,18,13,0)'); g.save(); g.rotate(a); g.fillStyle = s; g.beginPath(); g.moveTo(0, -w); g.lineTo(l, -w * .2); g.lineTo(l, w * .2); g.lineTo(0, w); g.fill(); g.restore(); }
    for (let i = 0; i < 260; i++) { const a = hash(i, 4) * 6.283, d = n * .48 * Math.sqrt(hash(i, 5)); g.fillStyle = `rgba(${20 + 60 * hash(i, 6)},${16 + 46 * hash(i, 6)},${12 + 34 * hash(i, 6)},${.25 + .5 * hash(i, 7)})`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, .6 + 2 * hash(i, 8), 0, 7); g.fill(); } });
  const shade = paint(64, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(.45, 'rgba(0,0,0,.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); });
  const ground = map => { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.renderOrder = -1; solid.add(m); return m; };
  const burns = [...Array(6)].map(() => ground(burn)), shades = [...Array(8)].map(() => ground(shade));

  /* ---------- the throw: first arc, two hops, a short roll ---------- */
  // n.wall: a wall stands in the way at that distance from the phone. Then it goes there, falls, and rolls back to where it comes to rest
  const G = 9.81, HOP = [.34, .20], path = n => n.way ||= (() => { if (n.wall) { const S = n.start, l = Math.hypot(n.pos.x, n.pos.z) || 1, B = V(n.pos.x / l * n.wall, 0, n.pos.z / l * n.wall), t1 = clamp(.32 + Math.hypot(B.x - S.x, B.z - S.z) * .045, .32, 1.1), h = .035, yw = clamp(S.y + .2 - n.wall * .05, .5, 1.5), t2 = Math.sqrt(2 * (yw - h) / G); return { S: S.clone(), B, t1, t2, h, yw, vy: (yw - S.y + G * t1 * t1 / 2) / t1, total: t1 + t2 + .30 }; } const S = n.start, D = Math.hypot(n.pos.x - S.x, n.pos.z - S.z), t1 = clamp(.50 + D * .045, .5, 1.4), h = n.type === 's' ? .035 : .034; return { S: S.clone(), t1, h, vy: (h - S.y + G * t1 * t1 / 2) / t1, total: t1 + HOP[0] + HOP[1] }; })();
  function flight(n, s, o) { // where is it s seconds after it left the hand? o: { p, spin, down (it lies on the ground), hit (which touch came last) }
    const w = path(n), E = n.pos, [a, b] = HOP; let u, y, hit = 0;
    if (w.B) {
      if (s < w.t1) { u = s / w.t1; o.p.set(lerp(w.S.x, w.B.x, u), w.S.y + w.vy * s - G * s * s / 2, lerp(w.S.z, w.B.z, u)); o.hit = 0; return o; } s -= w.t1;
      if (s < w.t2) { u = .60 * s / w.t2; y = w.yw - G * s * s / 2; hit = 1; } else if ((s -= w.t2) < .19) { u = .60 + .20 * s / .19; y = w.h + G / 2 * s * (.19 - s); hit = 2; } else if ((s -= .19) < .11) { u = .80 + .08 * s / .11; y = w.h + G / 2 * s * (.11 - s); hit = 3; } else { u = 1 - .12 * Math.exp(-(s - .11) * 5); y = w.h; hit = 3; }
      o.p.set(lerp(w.B.x, E.x, u), Math.max(w.h, y), lerp(w.B.z, E.z, u)); o.hit = hit; return o;
    }
    if (s < w.t1) { u = .80 * s / w.t1; y = w.S.y + w.vy * s - G * s * s / 2; } else if ((s -= w.t1) < a) { u = .80 + .13 * s / a; y = w.h + G / 2 * s * (a - s); hit = 1; } else if ((s -= a) < b) { u = .93 + .045 * s / b; y = w.h + G / 2 * s * (b - s); hit = 2; } else { s -= b; const k = 1 - Math.exp(-s * 5); u = .975 + .025 * k; y = w.h; hit = 3; }
    o.p.set(lerp(w.S.x, E.x, u), Math.max(w.h, y), lerp(w.S.z, E.z, u)); o.hit = hit; return o;
  }
  const air = { p: V(0, 0, 0), hit: 0 }, axis = V(0, 0, 0), qa = new T.Quaternion(), qb = new T.Quaternion(), UP = V(0, 1, 0);
  function showNade(n, s) { // s: seconds in the air
    if (!n.mesh) { const o = n.type === 's' ? real.can : real.frag; n.mesh = o.g.clone(true); n.mesh.visible = true; n.mesh.traverse(q => { q.visible = true; q.castShadow = false; }); const top = n.mesh.children[n.mesh.children.length - 1]; n.lever = top.children[1]; top.children[2].visible = top.children[3].visible = false; n.lever.userData.at = n.lever.position.clone(); solid.add(n.mesh); }
    flight(n, s, air); const w = path(n), total = w.total, turns = Math.min(s, total) * 11 + clamp(s - total, 0, .6) * 4, lie = step(w.t1 + (w.t2 || 0), total, s); axis.set(n.pos.z - w.S.z, 0, w.S.x - n.pos.x).normalize(); if (!axis.lengthSq()) axis.set(1, 0, 0);
    qa.setFromAxisAngle(axis, -turns); qb.setFromAxisAngle(axis, Math.PI / 2).premultiply(Q4.setFromAxisAngle(UP, (n.rot || 0) * .4)); n.mesh.quaternion.copy(qa).slerp(qb, lie); n.mesh.position.copy(air.p); n.mesh.scale.setScalar(1);
    n.lever.visible = s < .55; const k = Math.max(0, s - .05); n.lever.position.copy(n.lever.userData.at).add(P3.set(k * .9, k * .5, 0)); n.lever.rotation.set(0, 0, -k * 9); // the spoon springs off
    n.lying = lie > .98; return air;
  }
  function drop(n) { if (n.mesh) { solid.remove(n.mesh); n.mesh = null; } }

  /* ---------- the explosion ---------- */
  function blast(n, s, seed) { // s: seconds since the bang
    const { x, z } = n.pos, big = 1.06, R = k => hash(k, seed), flash = Math.exp(-s * 16);
    if (s < .5) { put(x, .7, z, 9 * (1 - .4 * s), 0, 0, 4, 1.0, .86, .62, flash * 1.5); put(x, .55, z, 3.4, 0, 0, 4, 1, .97, .9, Math.exp(-s * 26) * 2.2); }
    if (s < .22) put(x, .5, z, .6 + s * 56, 0, 0, 5, .85, .9, 1, .30 * (1 - s / .22)); // the pressure wave
    const fr = clamp(24 * (1 - Math.exp(-s * 1.55)) * 1.05, 0, 24); // fast at first, then the fire turns into smoke
    if (s < 2.9) for (let i = 0; i < 4; i++) { const a = R(i + 10) * 6.283, d = i ? .45 + .35 * R(i + 14) : 0, up = .55 + .75 * (1 - Math.exp(-s * 1.7)) + (i ? .5 * R(i + 18) - .15 : 0), size = (i ? 2.5 + .7 * R(i + 22) : 3.7) * big * (.86 + .34 * (1 - Math.exp(-s * 2.2)));
      put(x + Math.cos(a) * d * (1 + s * .3), up, z + Math.sin(a) * d * (1 + s * .3), size, (R(i + 26) - .5) * 1.6, fr * (.92 + .16 * R(i + 30)), 0, 1, 1, 1, (i ? .92 : 1) * (1 - step(1.5, 2.9, s)), 1, 1.35 * Math.exp(-s * 2.6)); }
    for (let i = 0; i < 13; i++) { const L = 2.3 + 1.7 * R(i + 40), q = s - .02 * R(i + 41); if (q < 0 || q > L) continue; const a = i / 13 * 6.283 + R(i + 42), el = .15 + 1.15 * R(i + 43), v = 5.5 + 6 * R(i + 44), k = (1 - Math.exp(-q * 3.4)) / 3.4, h = Math.cos(el) * v * k, o = q / L; // dirt and dust thrown up
      put(x + Math.cos(a) * h, Math.max(.25, .35 + Math.sin(el) * v * k * .95 - .10 * q * q), z + Math.sin(a) * h, (.9 + 1.9 * (1 - Math.exp(-q * 2.4)) + .5 * R(i + 45)) * big, (R(i + 46) - .5) * 2 + q * .1, 6 + 18 * o, 1, .61, .555, .48, .95 * step(0, .30, q) * (1 - step(.45, 1, o)), 1.12, .75 * Math.exp(-s * 7), o * .35, .9); }
    for (let i = 0; i < 7; i++) { const L = .9 + .5 * R(i + 60), o = s / L; if (o > 1) continue; const a = R(i + 61) * 6.283, v = 9 + 7 * R(i + 62), k = (1 - Math.exp(-s * 2.6)) / 2.6, y = v * k - 3.6 * s * s, t = .16 * v * k; // dark jets of earth
      put(x + Math.cos(a) * t, Math.max(.2, y), z + Math.sin(a) * t, .5 + 1.5 * o, R(i + 63) * 6, 36 * R(i + 64) + s * 14, 3, .30, .24, .19, .9 * (1 - o) ** .8, 1, .5 * Math.exp(-s * 9), .1 + o * .5, .7); }
    for (let i = 0; i < 18; i++) { const L = 1.5 + 1.1 * R(i + 80), o = s / L; if (o > 1) continue; const a = i / 18 * 6.283 + R(i + 81) * .4, v = 9 + 5 * R(i + 82), k = (1 - Math.exp(-s * 3.6)) / 3.6, d = .3 + v * k; // a ring of dust along the ground
      put(x + Math.cos(a) * d, .22 + .35 * o, z + Math.sin(a) * d, .6 + 1.7 * (1 - Math.exp(-s * 2.5)), (R(i + 83) - .5) * 3, 36 * R(i + 84) + s * 9, 3, .70, .65, .57, .85 * step(0, .04, s) * (1 - o) ** 1.2, 1.1, 0, o * .45, .55); }
    if (s > .5) for (let i = 0; i < 6; i++) { const L = 3.2 + 2 * R(i + 100), q = s - .5 - i * .22; if (q < 0 || q > L) continue; const o = q / L; put(x + (R(i + 101) - .5) * .6 + q * .16, .3 + q * .62, z + (R(i + 102) - .5) * .6, .8 + 1.9 * o, R(i + 103) * 6 + q * .15, 36 * R(i + 104) + q * 8, 3, .33, .31, .30, .5 * step(0, .4, q) * (1 - step(.4, 1, o)), 1, 0, o * .4, .7); }
    if (s < .75 && !n.shut) for (let i = 0; i < 46 && sparks < SP; i++) { const L = .22 + .5 * R(i + 120) ** 2; if (s > L) continue; const a = R(i + 121) * 6.283, el = Math.asin(R(i + 122) * .98), v = 9 + 21 * R(i + 123), at = (q, o) => { const k = (1 - Math.exp(-q * 2.6)) / 2.6; o[0] = x + Math.cos(a) * Math.cos(el) * v * k; o[1] = Math.max(.02, .3 + Math.sin(el) * v * k - 4.9 * q * q); o[2] = z + Math.sin(a) * Math.cos(el) * v * k; }, k = 1 - s / L, j = sparks++; at(Math.max(0, s - .028), tmpA); at(s, tmpB); sA.setXYZ(j, ...tmpA); sB.setXYZ(j, ...tmpB); sC.setXYZW(j, 1.0 * k + .2, (.72 * k + .05) * (.6 + .4 * k), .32 * k * k, .007 + .008 * R(i + 124)); }
    if (s < 3.4 && !n.shut) for (let i = 0; i < 44 && rocks.count < ROCK; i++) { const a = R(i + 140) * 6.283, el = .35 + 1.05 * R(i + 141), v = 3.2 + 7.5 * R(i + 142), vy = Math.sin(el) * v, vh = Math.cos(el) * v, t1 = (vy + Math.sqrt(vy * vy + 2 * G * .2)) / G, k = .012 + .032 * R(i + 143) ** 2.2, hop = .24, t2 = t1 * hop; let h, y, turn = s * (8 + 14 * R(i + 144));
      if (s < t1) { h = vh * s; y = .2 + vy * s - G * s * s / 2; } else if (s < t1 + t2) { const q = s - t1; h = vh * (t1 + q * .5); y = G / 2 * q * (t2 - q); } else { h = vh * (t1 + t2 * .5); y = 0; turn = (t1 + t2) * (8 + 14 * R(i + 144)); }
      const f = 1 - step(2.6, 3.4, s); P3.set(x + Math.cos(a) * h, y + k * .6, z + Math.sin(a) * h); Q4.setFromEuler(E3.set(turn, turn * .7 + i, turn * .4)); rocks.setMatrixAt(rocks.count++, M4.compose(P3, Q4, S3.setScalar(k * f + 1e-5))); }
    const l = Math.exp(-s * 6) * (s < .05 ? 1.6 : 1); if (l > glowLight.userData.k) { glowLight.userData.k = l; glowLight.position.set(x, 1, z); }
  }
  const tmpA = [0, 0, 0], tmpB = [0, 0, 0];

  /* ---------- the smoke: a dome that fills in two seconds, hangs, and thins out ---------- */
  const DOME = 2.5, LIFE = 12.5;
  const spread = s => 1 - Math.exp(-Math.max(0, s) * 1.5), thick = s => step(0, .5, s) * (1 - step(LIFE - 3.2, LIFE, s));
  function fog(n, s, seed, many) {
    const { x, z } = n.pos, N = many > 2 ? 34 : many > 1 ? 50 : 74, R = (i, k) => hash(i + seed * 13, k), wind = .05 * s, can = air;
    for (let i = 0; i < N; i++) { const born = 2.1 * (i / N) ** 1.25, q = s - born; if (q < 0) continue; const g = 1 - Math.exp(-q * 1.7), a = i * 2.39996 + seed, d = Math.sqrt((i * .618 + R(i, 1)) % 1), low = R(i, 2), end = LIFE - 1.5 * R(i, 3), rx = DOME * .80 * d, h = .30 + (DOME * .92 * Math.sqrt(1 - d * d * .82) - .1) * low;
      const wob = still ? 0 : .16, sx = wob * Math.sin(s * (.35 + .3 * R(i, 4)) + i), sy = wob * .7 * Math.sin(s * (.3 + .3 * R(i, 5)) + i * 2.1), sz = wob * Math.cos(s * (.33 + .3 * R(i, 6)) + i * 1.3), fade = 1 - step(end - 2.0, end, s), hi = h / 2.3;
      put(x + Math.cos(a) * rx * g + sx * g + wind, lerp(.12, h, g) + sy * g + .55 * (1 - fade), z + Math.sin(a) * rx * g + sz * g, (.35 + 1.75 * g + .35 * R(i, 7)) * (1 + .45 * (1 - fade)), (R(i, 8) - .5) * 1.3 + (still ? 0 : (R(i, 9) - .5) * .12 * s), 64 * R(i, 10) + s * (5 + 5 * R(i, 11)), i % 3 === 2 ? 3 : 2, .80, .805, .82, .97 * step(0, .25, q) * (fade ** 1.5), .80 + .26 * hi + .06 * R(i, 12), 0, .30 * (1 - fade), i % 3 === 2 ? .40 : .62); }
    if (s < LIFE - 4) for (let i = 0; i < 9; i++) { const L = .95, q = ((s + i * L / 9) % L) / L, b = Math.floor((s + i * L / 9) / L) * 9 + i; if (s < q * L) continue; const k = 1 - step(LIFE - 6, LIFE - 4, s); // gas shooting out of the can
      put(x + (R(b, 20) - .5) * 1.1 * q + wind * q, .10 + 1.35 * q ** .75, z + (R(b, 21) - .5) * 1.1 * q, .16 + 1.15 * q, R(b, 22) * 6, 36 * R(b, 23) + q * 12, 3, .86, .86, .87, .9 * k * step(0, .08, q) * (1 - q) ** .7, 1, 0, .05, .5); }
    // standing inside: the smoke fills the whole picture
    const e = Math.hypot(x, z), y = view.eye, inside = n.shut ? 0 : step(DOME * 1.02, DOME * .55, Math.hypot(e, Math.max(0, y - 1.2) * .8)) * spread(s) * thick(s); if (inside > white) white = inside;
  }
  let white = 0; const mistQuad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { uK: { value: 0 }, uC: { value: V(1, 1, 1) } }, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float uK; uniform vec3 uC; void main() { gl_FragColor = vec4(uC * uK, uK); }' })); mistQuad.frustumCulled = false; mistQuad.renderOrder = -1; soft.add(mistQuad);

  /* ---------- one frame ---------- */
  function look(v) { // v: { W, H, F (focal length in px), cx, cy (where straight ahead is on the screen), eye, A: { f, r, u } or null }
    view = v; const m = cam.matrix, A = v.A, e = v.eye; if (A) m.set(A.r[0], A.u[0], -A.f[0], 0, A.r[2], A.u[2], -A.f[2], e, -A.r[1], -A.u[1], A.f[1], 0, 0, 0, 0, 1); else m.identity().setPosition(0, e, 0);
    cam.matrixWorld.copy(m); cam.matrixWorldInverse.copy(m).invert(); const n = .05, f = 120; cam.projectionMatrix.makePerspective(-v.cx / v.F * n, (v.W - v.cx) / v.F * n, v.cy / v.F * n, -(v.H - v.cy) / v.F * n, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  const eyeV = V(0, 0, 0), order = [];
  function draw(list, t, v, o = {}) { // list: thrown things with pos (on the ground) and start (at the hand); t in ms; o.gear: cover, loot or a soldier is there. Returns false if there is nothing to draw.
    const live = ready && list.some(n => n.pos), any = live || !!o.gear; canvas.style.visibility = any ? 'visible' : 'hidden'; if (!any) { for (const n of list) drop(n); return false; } if (!live) { for (const n of list) drop(n); list = []; }
    amb = o.amb || amb; { const m = (amb[0] + amb[1] + amb[2]) / 3; r.toneMappingExposure = .30 + .85 * m; sun.color.setRGB(...amb.map(q => q / m)); sky.color.copy(sun.color); sun2.color.copy(sun.color); sky2.color.copy(sun.color); }
    look(v); walls(o.walls); mat.depthTest = !!o.walls || !!o.gear; used = sparks = 0; white = 0; rocks.count = 0; glowLight.userData.k = 0; burns.forEach(b => b.visible = false); shades.forEach(b => b.visible = false); let ib = 0, is = 0; const fogs = list.filter(n => n.pos && n.type === 's' && t > n.bang).length;
    for (const n of list) {
      if (!n.pos) { drop(n); continue; } const s = (t - n.t) / 1000, b = (t - n.bang) / 1000; n.seed ??= hash(n.rot || 1, 9) * 50;
      if (s >= 0 && (b < 0 || n.type === 's')) { const a = showNade(n, s); if (is < shades.length) { const q = shades[is++], h = a.p.y; q.visible = h < 1.2; q.position.set(a.p.x, .006, a.p.z); q.scale.setScalar(.16 + h * .3); q.material.opacity = .85 * (1 - h / 1.2); if (n.type === 's' && b > LIFE - .6) drop(n); } } else drop(n);
      if (b >= 0) { const I = cam.matrixWorldInverse.elements; mid = -(I[2] * n.pos.x + I[6] * .8 + I[10] * n.pos.z + I[14]); }
      if (b >= 0 && n.type === 'g') { blast(n, b, n.seed); if (ib < burns.length) { const q = burns[ib++]; q.visible = true; q.position.set(n.pos.x, .004 + ib * .0006, n.pos.z); q.rotation.y = n.seed; q.scale.setScalar(3.5); q.material.opacity = .86 * step(.05, .4, b) * (1 - step(16, 22, b)); } }
      if (b >= 0 && n.type === 's' && b < LIFE) fog(n, b, n.seed, fogs);
    }
    const L = glowLight.userData.k; glowLight.intensity = glow2.intensity = L * 60; glow2.position.copy(glowLight.position); mat.uniforms.uAmb.value.set(...amb); rocks.instanceMatrix.needsUpdate = true; sg.instanceCount = sparks; streak.visible = sparks > 0; if (sparks) sA.needsUpdate = sB.needsUpdate = sC.needsUpdate = true;
    // far pieces first
    const I = cam.matrixWorldInverse.elements; order.length = 0; for (let i = 0; i < used; i++) { const p = pool[i]; p.d = p.h > 3.5 ? 1e3 : I[2] * p.x + I[6] * p.y + I[10] * p.z + I[14]; if (p.h > 3.5 || p.d < -.12) order.push(p); } order.sort((a, b) => a.d - b.d); const c = Math.min(MAX, order.length), from = order.length - c, f = [attr.iP.array, attr.iA.array, attr.iB.array, attr.iC.array];
    for (let i = 0; i < c; i++) { const p = order[from + i], k = i * 4; f[0][k] = p.x; f[0][k + 1] = p.y; f[0][k + 2] = p.z; f[0][k + 3] = p.m; f[1][k] = p.s; f[1][k + 1] = p.t; f[1][k + 2] = p.f; f[1][k + 3] = p.h; f[2][k] = p.r; f[2][k + 1] = p.g; f[2][k + 2] = p.b; f[2][k + 3] = p.a; f[3][k] = p.l; f[3][k + 1] = p.e; f[3][k + 2] = p.n; f[3][k + 3] = p.c; }
    for (const n in attr) attr[n].needsUpdate = true; quad.instanceCount = c; cloud.visible = c > 0; mistQuad.visible = white > .01; mistQuad.material.uniforms.uK.value = white * .985; mistQuad.material.uniforms.uC.value.set(.62 * amb[0], .625 * amb[1], .64 * amb[2]);

    const size = r.getDrawingBufferSize(new T.Vector2()), w = Math.max(64, Math.round(size.x * scale)), h = Math.max(64, Math.round(size.y * scale)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    if (c || white > .01) { r.setRenderTarget(rt); r.clear(true, true, false); r.render(soft, cam); r.setRenderTarget(null); }
    r.clear(); if (o.gear) r.render(stage, cam); r.render(solid, cam); if (c || white > .01) { const m = (o.mask || []).slice(0, CAPS), u = lay.uniforms; u.uN.value = m.length; m.forEach((q, i) => { u.uC.value[i].set(...q[0], ...q[1]); u.uR.value[i] = q[2]; }); u.uS.value.set(v.W, v.H); r.render(full, flat); } if (sparks) r.render(hot, cam); return true;
  }
  function warm() { // compile and upload everything once, out of sight, so that the first bang does not stutter
    const n = { type: 'g', t: 0, bang: 0, pos: V(0, 0, -6), start: V(0, 1, -.5), rot: 1 }, m = { ...n, type: 's', pos: V(1, 0, -5) }; const keep = r.getRenderTarget(), q = new T.WebGLRenderTarget(8, 8); try { draw([n, m], 120, { W: 8, H: 8, F: 8, cx: 4, cy: 4, eye: 1.4, A: null }); } catch (e) { console.warn('fx', e); } drop(n); drop(m); r.setRenderTarget(keep); r.clear(); q.dispose();
  }
  return { load, look, draw, drop, flight, path, spread, thick, DOME, LIFE, stage, soft, cam, bare, shade, renderer: r, get ready() { return ready; }, slow() { scale = .34; }, set scale(v) { scale = v; },
    size(w, h) { r.setPixelRatio(ratio); r.setSize(w, h, false); }, grade(k, w, h) { ratio = Math.min(devicePixelRatio || 1, [1.6, 1.25, 1][k]); if (k > 1) scale = .34; this.size(w, h); }, // 0: full quality, 2: for slow phones
    // where a screen point lies, d metres away from the eye
    at(v, x, y, d) { look(v); return V((x - v.cx) / v.F * d, -(y - v.cy) / v.F * d, -d).applyMatrix4(cam.matrixWorld); } };
}
