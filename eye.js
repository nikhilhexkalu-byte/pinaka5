'use strict';
/* The picture of the camera for everything that calculates with it: the way of the player, the search for people, the walls. Taking a picture out of the
   video with an ordinary canvas stops the whole game for many milliseconds on a phone. Here the graphics chip makes the picture small, and the result
   is fetched a moment later, when it is ready: nobody waits. If a phone cannot do that, ok stays false and the ordinary way is used. */
const Eye = (() => {
  const HEAD = `#version 300 es
    precision highp float; uniform sampler2D v; uniform vec4 r; uniform vec2 n; uniform vec4 b; out vec4 o; // r: part of the video (0 to 1), n: size of the result, b: colour outside of the video
    vec4 at(vec2 p) { vec2 s = r.zw / n, c = r.xy + r.zw * p / n; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1.) return b; vec4 a = vec4(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) a += texture(v, c + s * (vec2(i, j) * .25 - .375)); return a / 16.; }
    `, RGB = HEAD + 'void main() { o = vec4(at(gl_FragCoord.xy).rgb, 1.); }',
    GREY = HEAD + 'float g(float x) { return dot(at(vec2(x, gl_FragCoord.y)).rgb, vec3(.3, .586, .114)); } void main() { float x = floor(gl_FragCoord.x) * 4.; o = vec4(g(x + .5), g(x + 1.5), g(x + 2.5), g(x + 3.5)); }', // four grey pixels in one
    FULL = '#version 300 es\nvoid main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }';
  let gl = null, video = null, tex = null, prog = {}, have = null, ok = false, timer = 0, failed = 0, delay = 0; const jobs = [], spare = new Map(), goals = new Map(), now = () => performance.now(); // have: which picture the graphics chip holds. failed: how often this went wrong. delay: ms until a result is there
  function build(code) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, FULL], [gl.FRAGMENT_SHADER, code]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('eye: ' + gl.getProgramInfoLog(p)); return { p, ...Object.fromEntries(['r', 'n', 'b'].map(k => [k, gl.getUniformLocation(p, k)])) }; }
  function goal(w, h) { // something to draw on
    const k = w + 'x' + h; let f = goals.get(k); if (f) return f; const t = gl.createTexture(); f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('eye: no target'); goals.set(k, f); return f; }
  function start(v) { // v: the video, already playing
    video = v; if (ok || gl || failed > 2 || window.__inline) return;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 4; gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) { failed = 9; return; }
      const mine = gl; c.addEventListener('webglcontextlost', () => mine === gl && stop()); prog = { rgb: build(RGB), grey: build(GREY) }; tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, q] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[q]); proof(mine, 4, 60);
    } catch (e) { stop(e.message); }
  }
  function stop(why) { // the ordinary way takes over; start() may try again
    if (why && !document.hidden) { console.info('eye', why); failed++; } ok = false; have = null; clearTimeout(timer); gl = null; spare.clear(); goals.clear(); for (const j of jobs.splice(0)) j.no(Error('eye closed')); }
  /* Is it really the picture, the right way up, and does it come soon? Compared once with the ordinary canvas, as the mean brightness of 12 x 20 fields. A plain or dark picture proves nothing, so it waits for another */
  async function proof(mine, left, wait) {
    if (mine !== gl) return; const again = (l, k, ms) => setTimeout(() => proof(mine, l, k), ms);
    try {
      if (!video.videoWidth) return void again(left, wait - 1, 300); const tall = video.videoHeight >= video.videoWidth, w = tall ? 180 : 320, h = tall ? 320 : 180, fw = tall ? 15 : 16, fh = 31 - fw, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.imageSmoothingQuality = 'medium';
      const p = ask({ W: w, H: h, grey: true }); g.drawImage(video, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, a = await p, n = w * h / fw / fh, A = new Float32Array(n), B = new Float32Array(n), row = w / fw; let x = 0, y = 0, xx = 0, yy = 0, xy = 0;
      for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { const f = Math.floor(j / fh) * row + Math.floor(k / fw); A[f] += a[i]; B[f] += d[i * 4] * .3 + d[i * 4 + 1] * .586 + d[i * 4 + 2] * .114; }
      for (let i = 0; i < n; i++) { const u = A[i] / fw / fh, v = B[i] / fw / fh; x += u; y += v; xx += u * u; yy += v * v; xy += u * v; } const vx = xx / n - (x / n) ** 2, vy = yy / n - (y / n) ** 2, r = (xy / n - x * y / n / n) / Math.sqrt(vx * vy + 1e-6), plain = vy < 4;
      if (!plain && r > .8) ok = mine === gl; else if (plain && wait > 0) again(left, wait - 1, 700); else if (left > 0) again(left - 1, wait, 250); else stop('not the same picture ' + r.toFixed(2));
    } catch (e) { if (mine === gl) stop(e.message); }
  }
  /* A part of the video (x, y, w, h in its pixels, without them the whole picture), made W x H pixels large. Returns a promise of W * H grey bytes, or of
     RGBA bytes. fill: grey outside of the video, 0 to 1. stamp: the time of the picture; two questions about the same picture load it only once */
  function ask({ x = 0, y = 0, w = video.videoWidth, h = video.videoHeight, W, H, grey, fill = 0, stamp = null }) {
    try {
      const vw = video.videoWidth, vh = video.videoHeight; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); if (stamp == null || stamp !== have) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video); have = stamp; }
      const g = prog[grey ? 'grey' : 'rgb'], tw = grey ? W / 4 : W, n = tw * H * 4, f = goal(tw, H); gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, tw, H); gl.useProgram(g.p); gl.uniform4f(g.r, x / vw, y / vh, w / vw, h / vh); gl.uniform2f(g.n, W, H); gl.uniform4f(g.b, fill, fill, fill, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const b = spare.get(n)?.pop() || gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); gl.readPixels(0, 0, tw, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      if (!s) throw Error('no fence'); clearTimeout(timer); timer = setTimeout(poll, 4); return new Promise((yes, no) => jobs.push({ s, b, n, yes, no, t: now() }));
    } catch (e) { stop(e.message); return Promise.reject(e); }
  }
  function poll() { // which results are ready?
    clearTimeout(timer); try {
      while (gl && jobs.length) {
        const j = jobs[0], r = gl.clientWaitSync(j.s, 0, 0); if (r === gl.TIMEOUT_EXPIRED) { if (now() - j.t > 1500 && !document.hidden) stop('too slow'); else timer = setTimeout(poll, 3); return; } if (r === gl.WAIT_FAILED) return stop('wait'); jobs.shift(); gl.deleteSync(j.s);
        const a = new Uint8Array(j.n); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, j.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (!spare.has(j.n)) spare.set(j.n, []); spare.get(j.n).push(j.b); delay += (now() - j.t - delay) * .1; j.yes(a); }
    } catch (e) { stop(e.message); } }
  return { start, stop, ask, poll, get ok() { return ok; }, get delay() { return delay; } };
})();
