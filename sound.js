'use strict';
/* Every sound is made here in code; there are no audio files. */
const Snd = (() => {
  let ac, out, low, gain, on = true, files = null; const playing = new Set(); const B = {}, TAU = 6.2832;
  const peak = d => { let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); return p || 1; };
  // Each layer is brought to the same level first, so the mix weights below mean what they say.
  const mix = (len, layers, drive = 1, echo = []) => {
    const sr = ac.sampleRate, n = Math.ceil(len * sr), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), l = new Float32Array(n);
    for (const [w, fn] of layers) { const f = fn(sr); for (let i = 0; i < n; i++) l[i] = f(i / sr); const p = w / peak(l); for (let i = 0; i < n; i++) d[i] += l[i] * p; }
    if (drive !== 1) for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * drive);
    for (const [at, g] of echo) { const k = Math.floor(at * sr); let s = 0; const dry = d.slice(); for (let i = k; i < n; i++) { s += .16 * (dry[i - k] - s); d[i] += s * g * 1.8; } }
    const p = .95 / peak(d), f = Math.floor(sr * .03); for (let i = 0; i < n; i++) d[i] *= p * (i > n - f ? (n - i) / f : 1);
    return b;
  };
  const crack = dec => () => { let q = 0; return t => { const n = Math.random() * 2 - 1, v = n - q; q = n; return v * Math.exp(-t * dec); }; };
  const blast = (f0, f1, fall, dec) => sr => { let a = 0, b = 0; return t => { const k = 1 - Math.exp(-TAU * (f1 + (f0 - f1) * Math.exp(-t * fall)) / sr); a += k * (Math.random() * 2 - 1 - a); b += k * (a - b); return b * Math.min(1, t * 1500) * Math.exp(-t * dec); }; };
  const thump = (f0, f1, fall, dec) => sr => { let p = 0; return t => { p += TAU * (f1 + (f0 - f1) * Math.exp(-t * fall)) / sr; return Math.sin(p) * Math.exp(-t * dec); }; };
  const rumble = (f, dec) => sr => { let a = 0, b = 0; const k = 1 - Math.exp(-TAU * f / sr); return t => { a += k * (Math.random() * 2 - 1 - a); b += k * (a - b); return b * Math.min(1, t * 30) * Math.exp(-t * dec); }; };
  const ring = (fs, dec, at = 0) => () => t => t < at ? 0 : fs.reduce((s, f, i) => s + Math.sin(TAU * f * (t - at) + i) / (i + 1), 0) * Math.exp(-(t - at) * dec);
  const tick = (dec, at = 0) => () => { let q = 0; return t => { const n = Math.random() * 2 - 1, v = n - q * .7; q = n; return t < at ? 0 : v * Math.exp(-(t - at) * dec); }; };
  const scrape = (at, len, f) => sr => { let a = 0; const k = 1 - Math.exp(-TAU * f / sr); return t => { const n = Math.random() * 2 - 1; a += k * (n - a); return t < at || t > at + len ? 0 : (n - a) * Math.sin((t - at) / len * 3.1416) * (.6 + .4 * Math.sin(t * 900)); }; };
  const hiss = dec => () => { let q = 0; return t => { const n = Math.random() * 2 - 1, v = n - q * .75; q = n; return v * Math.min(1, t * 9) * Math.exp(-t * dec); }; };
  function build() {
    B.shot0 = mix(.9, [[.55, crack(200)], [1, blast(6200, 700, 22, 24)], [.8, thump(260, 70, 30, 24)], [.28, rumble(900, 7)]], 2.4, [[.11, .22], [.25, .12]]);
    B.shot1 = mix(1, [[.6, crack(230)], [1, blast(7000, 600, 26, 26)], [.95, thump(210, 55, 26, 20)], [.34, rumble(760, 6.5)]], 3, [[.1, .24], [.22, .15], [.38, .08]]);
    B.shot2 = mix(2.4, [[.7, crack(120)], [1.1, blast(8500, 420, 11, 9)], [1.25, thump(180, 34, 13, 7)], [.6, rumble(520, 2.4)]], 3.6, [[.14, .34], [.33, .24], [.6, .16], [.95, .09]]);
    B.shot3 = mix(.9, [[.75, crack(250)], [1, blast(8200, 760, 28, 30)], [.8, thump(230, 62, 28, 24)], [.3, rumble(880, 7.5)]], 2.8, [[.09, .22], [.2, .13], [.34, .07]]);
    B.shot4 = mix(.6, [[.6, crack(280)], [1, blast(6800, 1000, 32, 36)], [.55, thump(280, 95, 36, 34)], [.18, rumble(1100, 11)]], 2.2, [[.08, .16], [.17, .09]]);
    B.shot5 = mix(1.7, [[.6, crack(130)], [1.2, blast(5200, 380, 14, 12)], [1.25, thump(150, 38, 15, 9)], [.5, rumble(480, 3.4)]], 3.6, [[.12, .3], [.28, .2], [.5, .12]]);
    B.shellIn = mix(.26, [[.7, scrape(0, .07, 1500)], [.9, tick(210, .06)], [.6, ring([1150, 1900, 3100], 60, .06)], [.5, thump(260, 110, 40, 46)]], 1.5);
    B.grab = mix(.34, [[.6, scrape(0, .11, 1300)], [.7, tick(190, .08)], [.55, ring([1320, 1980], 26, .10)], [.4, ring([1760, 2640], 24, .16)]], 1.2);
    B.zip = mix(.8, [[1, scrape(0, .34, 2600)], [.9, scrape(.40, .30, 2200)], [.4, tick(120, .74)]]);
    B.heal = mix(.7, [[1, ring([587, 1174], 9)], [1, ring([880, 1760], 8, .10)], [.4, tick(200, .02)]], 1.1);
    B.thud = mix(.26, [[1, blast(1500, 180, 30, 26)], [1, thump(170, 62, 26, 26)], [.3, tick(260)]], 2);
    B.crash = mix(1.1, [[1, blast(2600, 240, 9, 8)], [.8, thump(120, 45, 12, 9)], [.5, tick(26)], [.4, tick(30, .14)], [.35, tick(34, .31)]], 2.2, [[.13, .2]]);
    B.rise = mix(.95, [[.9, rumble(420, 4.2)], [.8, scrape(0, .5, 700)], [.7, thump(110, 50, 9, 8)], [.6, thump(150, 55, 24, 20)]], 1.8);
    B.whizz = mix(.24, [[1, sr => { let a = 0, p = 0; return t => { const n = Math.random() * 2 - 1; a += .35 * (n - a); p += TAU * (3300 - 7600 * t) / sr; return (n - a) * .7 * Math.sin(p) * Math.sin(Math.min(1, t / .2) * 3.1416) + .35 * Math.sin(p) * Math.exp(-((t - .09) ** 2) * 500); }; }]]);
    B.boom = mix(2.4, [[.6, crack(60)], [1.2, blast(3200, 130, 7, 5)], [1.4, thump(100, 28, 6, 4.5)], [.7, rumble(320, 2.1)]], 3.6, [[.2, .3], [.46, .2], [.8, .1]]);
    B.hiss = mix(2.6, [[1, hiss(1.3)], [.5, thump(160, 70, 30, 22)]]);
    B.magOut = mix(.28, [[.8, tick(260)], [.6, ring([1450, 2300, 3900], 70)], [.5, scrape(.03, .16, 2400)]]);
    B.magIn = mix(.34, [[.9, thump(240, 90, 40, 38)], [.8, tick(180)], [.7, ring([980, 1730, 2900], 48)], [.8, tick(300, .055)], [.5, ring([2100, 3600], 80, .055)]], 1.6);
    B.rackBack = mix(.24, [[.7, scrape(0, .12, 1800)], [.8, tick(240, .1)], [.6, ring([1250, 2500, 4100], 60, .1)]], 1.4);
    B.rackFwd = mix(.36, [[1, tick(130)], [.9, ring([860, 1640, 2750, 4300], 34)], [.7, thump(300, 110, 40, 42)]], 1.9);
    B.dry = mix(.08, [[.7, tick(420)], [.5, ring([2600, 4200], 120)]]);
    B.shell = mix(.5, [[1, ring([5200, 7350, 9100], 26)], [.45, ring([5600, 7900], 34, .13)], [.25, ring([5900, 8200], 40, .22)]]);
    B.hit = mix(.2, [[1, blast(2600, 300, 40, 34)], [.9, thump(300, 85, 34, 30)]], 2);
    B.head = mix(.6, [[.8, blast(3600, 400, 40, 34)], [1, ring([2093, 3140, 4186], 13)], [.6, thump(320, 90, 34, 30)]], 1.4);
    B.hurt = mix(.3, [[1, thump(190, 60, 26, 20)], [.8, blast(1500, 220, 30, 26)]], 2.2);
    B.beep = mix(.12, [[1, ring([880, 1760], 26)]]); B.go = mix(.5, [[1, ring([660, 1320], 12)], [1, ring([1320, 2640], 9, .1)]], 1.3);
    B.kill = mix(.75, [[1, ring([523, 1046], 10)], [1, ring([784, 1568], 9, .09)], [1.1, ring([1046, 2092], 7, .18)]], 1.2);
  }
  // Real recordings (see CREDITS.md) replace the sounds made in code as soon as they have loaded.
  const decode = () => { for (const n in files) { const b = files[n]; delete files[n]; new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); p?.then?.(ok, no); }).then(q => B[n] = q).catch(e => console.warn('sound', n, e)); } };
  return {
    async load(base, v, names) { const got = {}; await Promise.all(names.map(async n => { try { const q = await fetch(base + n + '.mp3' + v); if (q.ok) got[n] = await q.arrayBuffer(); } catch {} })); files = { ...files, ...got }; if (ac) decode(); },
    // A blast close by: the ears ring and everything else sounds dull for a moment. k: 0 to 1
    daze(k) { if (!on || !ac || k < .05) return; const t = ac.currentTime, f = low.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.setValueAtTime(20000, t + .16); f.exponentialRampToValueAtTime(380 + 1500 * (1 - k), t + .34); f.setValueAtTime(380 + 1500 * (1 - k), t + .5 + k * 1.2); f.exponentialRampToValueAtTime(20000, t + 1.6 + k * 2.6);
      for (const [hz, v] of [[3650, .05], [5480, .028], [7310, .014]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz * (.98 + Math.random() * .04); g.gain.setValueAtTime(0, t + .12); g.gain.linearRampToValueAtTime(v * k, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4 + k * 3); o.connect(g).connect(gain); o.start(t + .12); o.stop(t + 1.5 + k * 3); } },
    hush() { for (const q of playing) { try { q.g.gain.setTargetAtTime(0, ac.currentTime, .12); q.s.stop(ac.currentTime + .6); } catch {} } playing.clear(); }, // stop long sounds
    start() {
      if (!ac) try {
        ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain();
        c.threshold.value = -12; c.ratio.value = 5; c.attack.value = .002; c.release.value = .12; low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 20000; out.connect(low).connect(c).connect(ac.destination); gain = c; build(); if (files) decode();
      } catch (e) { console.warn('sound', e); }
      ac?.resume?.().catch(() => {});
    },
    play(name, vol = 1, rate = 1, at = 0) {
      if (!on || !out || !B[name]) return; const s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = B[name]; s.playbackRate.value = rate * (.97 + Math.random() * .06); g.gain.value = vol; s.connect(g).connect(out); s.start(ac.currentTime + at); if (s.buffer.duration > 3) { const q = { s, g }; playing.add(q); s.onended = () => playing.delete(q); }
    },
    set on(v) { on = v; }, get on() { return on; }, buffers: B
  };
})();
