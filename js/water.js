// La Cajita Kitchen · clear water
// A fixed layer behind the page that paints faint, moving caustic light in the logo's blue,
// like sunlight through shallow water over white sand. Glass panels blur it as it passes behind them.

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
    uniform vec2 u_res;
    uniform float u_time, u_scroll;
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
    void main() {
      vec2 uv = v * vec2(u_res.x / u_res.y, 1.);
      uv.y -= u_scroll;
      float k = caustic(mod(uv * 2.2 * 6.2832, 6.2832) - 250., u_time * .35 + 11.);
      // a second, larger and slower net gives depth
      float k2 = caustic(mod(uv * 1.1 * 6.2832 + 2., 6.2832) - 250., u_time * .22 + 40.);
      float a = k * .09 + k2 * .05;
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
  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uScroll = gl.getUniformLocation(prog, 'u_scroll');

  // Drawn at half resolution and ~30fps: it is soft light, it doesn't need more.
  const SCALE = 0.5;
  function resize() {
    canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
    canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, innerWidth, innerHeight);
  }
  resize();
  addEventListener('resize', resize);

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 33) return;
    last = now;
    gl.uniform1f(uTime, now / 1000);
    gl.uniform1f(uScroll, (scrollY / innerHeight) * 0.35);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();
