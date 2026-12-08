// La Cajita Kitchen · clear water
// A fixed water surface behind the whole page: faint caustic light in the logo's blue,
// rings that spread from the cursor, a splash on every click or tap, and light that
// bends while you scroll. Glass panels blur it as it passes behind them.
// The rings are a small wave simulation run on the CPU and handed to the shader as a texture.

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'water';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return;
  document.body.prepend(canvas);

  const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
    precision mediump float;
    uniform sampler2D u_rip;
    uniform vec2 u_res, u_px;
    uniform float u_time, u_scroll, u_vel;
    varying vec2 v;

    float caustic(vec2 p, float t) {
      vec2 i = p;
      float c = 1.;
      for (int n = 0; n < 4; n++) {
        float tt = t * (1. - 3.5 / float(n + 1));
        i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
        c += 1. / length(vec2(p.x / (sin(i.x + tt) / .005), p.y / (cos(i.y + tt) / .005)));
      }
      c /= 4.;
      c = 1.17 - pow(c, 1.4);
      return clamp(pow(abs(c), 8.), 0., 1.);
    }
    float h(vec2 q) { return texture2D(u_rip, q).r * 2. - 1.; }

    void main() {
      // slope of the rippled surface
      vec2 g = vec2(h(v + vec2(u_px.x, 0.)) - h(v - vec2(u_px.x, 0.)), h(v + vec2(0., u_px.y)) - h(v - vec2(0., u_px.y)));

      vec2 uv = v * vec2(u_res.x / u_res.y, 1.);
      uv.y -= u_scroll;
      uv.x += sin(uv.y * 3. + u_time) * u_vel * .12;   // light bends while scrolling
      uv += g * .9;                                      // and refracts through the ripples

      float k = caustic(mod(uv * 2.2 * 6.2832, 6.2832) - 250., u_time * .35 + 11.);
      float k2 = caustic(mod(uv * 1.1 * 6.2832 + 2., 6.2832) - 250., u_time * .22 + 40.);
      float ring = clamp(length(g) * 4.5, 0., 1.);
      float a = k * .13 + k2 * .07 + ring * .16;
      vec3 blue = vec3(20., 40., 126.) / 255.;
      gl_FragColor = vec4(blue * a, a);
    }`;

  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['u_rip', 'u_res', 'u_px', 'u_time', 'u_scroll', 'u_vel'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
    .forEach(([k, val]) => gl.texParameteri(gl.TEXTURE_2D, k, val));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.uniform1i(U.u_rip, 0);

  // ---------- ripple simulation ----------
  let GW = 0, GH = 0, cur, prev, bytes;
  function grid() {
    GW = innerWidth > 900 ? 200 : 120;
    GH = Math.max(40, Math.round((GW * innerHeight) / innerWidth));
    cur = new Float32Array(GW * GH);
    prev = new Float32Array(GW * GH);
    bytes = new Uint8Array(GW * GH);
    gl.uniform2f(U.u_px, 1 / GW, 1 / GH);
  }

  function drop(clientX, clientY, radius, strength) {
    const gx = (clientX / innerWidth) * GW;
    const gy = (1 - clientY / innerHeight) * GH; // texture row 0 is the bottom of the screen
    const r = Math.ceil(radius);
    for (let y = Math.max(1, Math.floor(gy - r)); y < Math.min(GH - 1, gy + r); y++) {
      for (let x = Math.max(1, Math.floor(gx - r)); x < Math.min(GW - 1, gx + r); x++) {
        const d = Math.hypot(x - gx, y - gy);
        if (d < radius) cur[y * GW + x] += strength * (Math.cos((d / radius) * Math.PI) + 1) * 0.5;
      }
    }
    energy = 1;
  }

  let energy = 0;
  function step() {
    let e = 0;
    for (let y = 1; y < GH - 1; y++) {
      for (let x = 1; x < GW - 1; x++) {
        const i = y * GW + x;
        const n = ((cur[i - 1] + cur[i + 1] + cur[i - GW] + cur[i + GW]) * 0.5 - prev[i]) * 0.975;
        prev[i] = n;
        e += Math.abs(n);
      }
    }
    const t = prev; prev = cur; cur = t;
    energy = e / (GW * GH);
  }

  function upload() {
    for (let i = 0; i < cur.length; i++) {
      const val = 128 + cur[i] * 110;
      bytes[i] = val < 0 ? 0 : val > 255 ? 255 : val;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, GW, GH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
  }

  // ---------- input ----------
  let px = null, py = null;
  addEventListener('pointermove', (e) => {
    if (px !== null) {
      const d = Math.hypot(e.clientX - px, e.clientY - py);
      if (d > 2) drop(e.clientX, e.clientY, 2.6, Math.min(0.4, 0.08 + d * 0.008));
    }
    px = e.clientX; py = e.clientY;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { px = py = null; });
  addEventListener('pointerdown', (e) => drop(e.clientX, e.clientY, 5, 1.0), { passive: true });

  // ---------- size ----------
  const SCALE = 0.5; // soft light: half resolution is plenty
  function resize() {
    canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
    canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.u_res, innerWidth, innerHeight);
    grid();
    upload();
  }
  resize();
  addEventListener('resize', resize);

  // ---------- loop ----------
  let last = 0;
  let lastY = scrollY;
  let vel = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const active = energy > 0.0004 || Math.abs(vel) > 0.002;
    if (!active && now - last < 33) return; // 30fps when calm, every frame while rippling
    last = now;

    const dy = scrollY - lastY;
    lastY = scrollY;
    vel += (Math.max(-1, Math.min(1, dy / 60)) - vel) * 0.12;

    if (energy > 0.0001) { step(); upload(); }
    gl.uniform1f(U.u_time, now / 1000);
    gl.uniform1f(U.u_scroll, (scrollY / innerHeight) * 0.35);
    gl.uniform1f(U.u_vel, vel);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();
