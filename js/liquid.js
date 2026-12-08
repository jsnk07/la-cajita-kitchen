// La Cajita Kitchen · liquid scroll
// Photos marked data-liquid are redrawn in WebGL so they behave like water:
// they sag and ripple with scroll speed, split their colors slightly when moving fast,
// ripple under the cursor, and carry a drifting underwater caustic light. The <img> stays in the page for layout, SEO and fallback.

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const imgs = [...document.querySelectorAll('img[data-liquid]')];
  if (!imgs.length) return;
  const probe = document.createElement('canvas').getContext('webgl');
  if (!probe) return;

  const VERT = `
    attribute vec2 p;
    varying vec2 v_uv;
    void main() { v_uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

  const FRAG = `
    precision mediump float;
    uniform sampler2D u_tex;
    uniform vec2 u_res, u_img, u_mouse;
    uniform float u_vel, u_time, u_hover, u_edge, u_pos, u_caust;
    varying vec2 v_uv;

    vec2 cover(vec2 uv) {
      float ra = u_res.x / u_res.y, ia = u_img.x / u_img.y;
      vec2 s = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.);
      return (uv - .5) * s + .5 + vec2(0., u_pos * (1. - s.y)); // u_pos = object-position y - 50%
    }
    vec2 mirror(vec2 uv) { return 1. - abs(1. - abs(uv)); }

    // underwater light: a moving caustic net, the bright web you see on a sandy sea floor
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
      return pow(abs(c), 8.);
    }

    void main() {
      vec2 uv = v_uv;
      float v = u_vel;
      // the sheet sags in the middle as the scroll drags it, like a water surface
      uv.y -= v * .09 * sin(uv.x * 3.14159);
      // a swell running across it
      uv.x += v * .018 * sin(uv.y * 9. + u_time * 2.2);
      uv.y += abs(v) * .012 * sin(uv.x * 14. - u_time * 3.);
      // rings spreading from the cursor
      vec2 d = (uv - u_mouse) * vec2(u_res.x / u_res.y, 1.);
      float r = length(d);
      uv += normalize(d + 1e-5) * sin(r * 48. - u_time * 7.) * .007 * u_hover * smoothstep(.42, 0., r);

      if (u_edge > .5 && (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.)) discard;
      uv = mirror(uv);

      float sh = v * .014;
      vec3 c;
      c.r = texture2D(u_tex, cover(mirror(uv + vec2(0., sh)))).r;
      c.g = texture2D(u_tex, cover(uv)).g;
      c.b = texture2D(u_tex, cover(mirror(uv - vec2(0., sh)))).b;
      vec2 cp = mod(uv * vec2(u_res.x / u_res.y, 1.) * 1.4 * 6.2832, 6.2832) - 250.;
      float k = clamp(caustic(cp, u_time * .45 + 23.), 0., 1.);
      c += vec3(.82, .88, 1.) * k * u_caust;
      gl_FragColor = vec4(c, 1.);
    }`;

  const DPR = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1 : 1.5);
  const items = [];

  function setup(img) {
    const canvas = document.createElement('canvas');
    canvas.className = `liquid ${img.dataset.liquid || ''}`.trim();
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
    if (!gl) return;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));

    const u = {};
    ['u_tex', 'u_res', 'u_img', 'u_mouse', 'u_vel', 'u_time', 'u_hover', 'u_edge', 'u_pos', 'u_caust'].forEach((n) => { u[n] = gl.getUniformLocation(prog, n); });

    const item = {
      img, canvas, gl, u, ready: false, visible: false, hover: 0, mx: 0.5, my: 0.5,
      edge: img.closest('.tile') ? 1 : 0,
      pos: img.closest('.hero') ? 0.1 : 0,
      caust: Number(img.dataset.caustic || 0.08),
    };

    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      item.ready = true;
      img.style.visibility = 'hidden';
    };
    img.insertAdjacentElement('afterend', canvas);
    if (img.complete && img.naturalWidth) upload();
    else img.addEventListener('load', upload, { once: true });
    // srcset may swap to a bigger file on resize
    img.addEventListener('load', () => item.ready && upload());

    items.push(item);
  }

  imgs.forEach(setup);
  if (!items.length) return;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const it = items.find((i) => i.img === e.target);
      if (it) it.visible = e.isIntersecting;
    });
  }, { rootMargin: '200px 0px' });
  items.forEach((it) => io.observe(it.img));

  // ---------- scroll speed ----------
  let lastY = scrollY;
  let vel = 0;
  let pointer = null;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer = null; });

  function draw(it, t) {
    const { img, canvas, gl, u } = it;
    const parent = canvas.offsetParent || img.parentElement;
    const pr = parent.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));

    // cursor
    let target = 0;
    if (pointer && pointer[0] >= r.left && pointer[0] <= r.right && pointer[1] >= r.top && pointer[1] <= r.bottom) {
      target = 1;
      it.mx = (pointer[0] - r.left) / r.width;
      it.my = (pointer[1] - r.top) / r.height;
    }
    it.hover += (target - it.hover) * 0.06;

    const cs = canvas.style;
    cs.left = `${r.left - pr.left}px`;
    cs.top = `${r.top - pr.top}px`;
    cs.width = `${w}px`;
    cs.height = `${h}px`;
    if (img.closest('.hero')) cs.filter = getComputedStyle(img).filter;
    const bw = Math.round(w * DPR);
    const bh = Math.round(h * DPR);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }

    gl.viewport(0, 0, bw, bh);
    gl.uniform1i(u.u_tex, 0);
    gl.uniform2f(u.u_res, w, h);
    gl.uniform2f(u.u_img, img.naturalWidth, img.naturalHeight);
    gl.uniform2f(u.u_mouse, it.mx, it.my);
    gl.uniform1f(u.u_vel, vel);
    gl.uniform1f(u.u_time, t);
    gl.uniform1f(u.u_hover, it.hover);
    gl.uniform1f(u.u_edge, it.edge);
    gl.uniform1f(u.u_pos, it.pos);
    gl.uniform1f(u.u_caust, it.caust);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function frame(now) {
    const y = scrollY;
    const target = Math.max(-1, Math.min(1, (y - lastY) / 70));
    lastY = y;
    vel += (target - vel) * 0.1;
    if (Math.abs(vel) < 0.0005) vel = 0;
    const t = now / 1000;
    items.forEach((it) => { if (it.ready && it.visible) draw(it, t); });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
