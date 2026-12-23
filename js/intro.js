// La Cajita Kitchen · entrance (about 2.4 seconds)
// With the hero ocean available, the entrance is the hero's own sea: a big swell rises on the
// horizon and breaks over the camera, its foam whites out the screen, the logo draws itself on
// the white, then the water washes back to the calm ocean. Without it, the painted version below plays.
// A painted shoreline seen from above, in the logo's blues: the swash rushes up the screen
// behind a ragged white foam line, lacy foam drifting on the water. The foam fills the
// screen with white, the logo draws itself on it, then the water washes back out and
// uncovers the site.
//
// Painted live in a WebGL shader (watercolour blotches, foam lace from noise contours).
// Plays on every page load (click, tap, key or wheel skips it). Skipped without WebGL.
// The same water is reused by the La Cajita Express section: window.LCWash.play({ waterOnly: true, onCovered, onDone }),
// which plays only the wash (no white screen, no logo) over the page.

(() => {
  const root = document.documentElement;

  function play({ word: label = 'La Cajita Kitchen', waterOnly = false, ocean = false, oceanOverlay = false, logo: showLogo = true, onCovered, onLeave, onDone, globalSkip = false } = {}) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return false;

    const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
    const FRAG = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 u_res;
      uniform float u_time, u_front, u_white, u_back, u_waterOnly;
      varying vec2 v;

      const vec3 WHITE = vec3(1.);
      const vec3 BLUE = vec3(20., 40., 126.) / 255.;
      const vec3 TINT = vec3(90., 107., 189.) / 255.;
      const vec3 MIST = vec3(232., 236., 249.) / 255.;

      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0., a = .5;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
        return s;
      }
      // lacy foam: contour lines of a drifting noise field
      float lace(vec2 p, float t) {
        float n = fbm(p * vec2(3.2, 5.5) + vec2(t * .04, -t * .22));
        float l = abs(fract(n * 7.) - .5);
        return smoothstep(.075, .025, l);
      }

      vec3 waterAt(vec2 p, float depth, float t, vec3 under) {
      float blot = fbm(p * vec2(2.4, 3.8) + vec2(0., t * .2));
      vec3 water = mix(TINT, BLUE, depth * .6 + (blot - .5) * .4);
      water = mix(under, water, .3 + .5 * depth);
      return water * mix(1., .9, smoothstep(.54, .6, fbm(p * vec2(5., 8.5) - vec2(0., t * .3))));
    }

    void main() {
        vec2 uv = v;
        vec2 p = vec2(uv.x * u_res.x / u_res.y, uv.y);
        float t = u_time;

        // white sand, like wet paper
        float grain = fbm(p * 7.);
        vec3 sand = mix(WHITE, MIST, .6 * grain);
        vec3 col = sand;
        float alpha = 1.;

        // ---- the swash rushing up the screen ----
        float fy = mix(-.25, 1.3, u_front) + .08 * (fbm(vec2(p.x * 2.1, t * .3)) - .5) + .025 * sin(p.x * 4. + t * 1.4);
        float d = fy - uv.y;                         // > 0: under the water
        float rag = (fbm(p * vec2(38., 52.) + t * .7) - .5) * .028;
        if (d > 0.) {
          float depth = clamp(d * 1.5, 0., 1.);
          col = waterAt(p, depth, t, sand);             // thin, see-through wash near the edge; watercolour blotches
          col = mix(col, WHITE, lace(p, t) * .8 * smoothstep(0., .07, d));
          float d2 = d - .34;                         // an older foam line further back
          col = mix(col, WHITE, .85 * smoothstep(-.005, .003, d2 + rag * .6) * smoothstep(.016, .008, d2 + rag * .6));
        }
        // the leading foam: a chunky, ragged white ribbon with a soft blue shadow behind it
        float w = .028 + .034 * fbm(vec2(p.x * 6., t));
        float foam = smoothstep(-.005, .004, d + rag + .006) * smoothstep(w + .006, w, d + rag);
        float sh = smoothstep(w + .045, w + .004, d + rag) * smoothstep(w - .004, w + .01, d + rag);
        col = mix(col, BLUE, sh * .22);
        col = mix(col, WHITE, foam);
        // water only: the page shows above the wash instead of sand
        alpha = mix(1., smoothstep(-.005, .004, d + rag + .006), u_waterOnly);

        // ---- foam spreads until the whole screen is white ----
        float th = 1. - 1.45 * u_white;
        float fill = smoothstep(th, th + .09, fbm(p * 2.6 + 4.) + .08 * noise(p * 30.));
        col = mix(col, mix(WHITE, MIST, .25 * grain), fill);

        // ---- the backwash: the white sheet slides back down, the site appears above it ----
        if (u_back > 0.) {
          float by = mix(1.25, -.35, u_back) + .08 * (fbm(vec2(p.x * 2.1, t * .3 + 9.)) - .5) + .03 * sin(p.x * 3.5 - t * 2.);
          float bd = by - uv.y;                       // > 0: still covered
          float rag2 = (fbm(p * vec2(38., 52.) - t * .7) - .5) * .028;
          float wb = .026 + .03 * fbm(vec2(p.x * 6., t + 3.));
          vec3 sheet = mix(mix(mix(WHITE, MIST, .3 * grain), TINT, lace(p, t + 5.) * .16),
                         mix(waterAt(p, .85, t, sand), WHITE, lace(p, t) * .7), u_waterOnly);
          float rim = smoothstep(-.005, .004, bd + rag2 + .006) * smoothstep(wb + .006, wb, bd + rag2);
          float line = smoothstep(.007, 0., abs(bd + rag2 - wb - .006));
          vec3 c = mix(mix(sheet, TINT, line * .55), WHITE, rim);
          float cover = smoothstep(-.006, .006, bd + rag2 + .008);
          // a thin film of water left behind the edge, fading as it drains
          float film = .32 * smoothstep(-.16, 0., bd + rag2) * (1. - cover);
          vec3 filmCol = mix(TINT, WHITE, lace(p, t + 2.) * .7);
          col = mix(filmCol, c, cover);
          alpha = max(cover, film);
        }
        gl_FragColor = vec4(col * alpha, alpha);
      }`;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['u_res', 'u_time', 'u_front', 'u_white', 'u_back', 'u_waterOnly'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    const W = innerWidth;
    const H = innerHeight;
    // painterly: a softer, lower-resolution buffer reads as brushwork and keeps phones smooth
    const SCALE = W * H > 1.2e6 ? 0.6 : 0.75;
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.u_res, W, H);
    gl.uniform1f(U.u_waterOnly, waterOnly ? 1 : 0);

    // ---------- logo on the white ----------
    const NS = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs = {}, parent) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.append(n);
      return n;
    };
    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);
    const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    const wrap = document.createElement('div');
    wrap.className = 'intro';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.append(canvas);
    document.body.append(wrap);

    // a sea of its own, full screen, for moments away from the hero (La Cajita Express)
    let seaHost = null;
    let sea = null;
    if (oceanOverlay && window.LCOceanMake) {
      seaHost = document.createElement('div');
      seaHost.className = 'intro-sea';
      wrap.prepend(seaHost);
      sea = window.LCOceanMake(seaHost, { overlay: true });
      if (!sea) { seaHost.remove(); seaHost = null; }
    }
    if (oceanOverlay && !sea) { waterOnly = true; gl.uniform1f(U.u_waterOnly, 1); }   // no WebGL ocean: the painted water instead
    const seaApi = sea || (ocean ? window.LCOcean : null);
    const over = make('svg', { class: 'intro-logo', viewBox: `0 0 ${W} ${H}` });
    if (!waterOnly && showLogo) wrap.append(over);
    const size = clamp(Math.min(W, H) * 0.34, 150, 270);
    const logoG = make('g', {}, over);
    const logo = make('svg', { x: (W - size) / 2, y: H / 2 - size * 0.66, width: size, height: size, viewBox: '14 22 334 334', overflow: 'visible' }, logoG);
    const fill = make('g', { class: 'intro-fill' }, logo);
    const draw = make('g', { class: 'intro-draw' }, logo);
    const word = make('text', { class: 'intro-word', x: W / 2, y: H / 2 + size * 0.5, 'text-anchor': 'middle', 'font-size': clamp(Math.min(W, H * 1.5) * 0.045, 26, 44) }, logoG);
    word.textContent = label;
    fetch('img/logo.svg')
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((txt) => {
        const d = txt.match(/ d="([^"]+)"/)[1];
        make('path', { d, 'fill-rule': 'evenodd' }, fill);
        d.split(/(?=M)/).forEach((sub, i) => {
          const pth = make('path', { d: sub, pathLength: 1 }, draw);
          pth.style.setProperty('--d', `${(i % 10) * 0.02}s`);
        });
      })
      .catch(() => make('use', { href: 'img/logo.svg#mark' }, fill));

    // ---------- timeline (seconds): rush, white, logo, backwash ----------
    const T = waterOnly
      ? { rush: 0.7, whiteFrom: 99, whiteTo: 0.72, logo: 99, back: 0.82, end: 1.5 }   // just the water: in and back out
      : seaApi && !showLogo
        ? { swell: 1.0, rush: 0, whiteFrom: 0, whiteTo: 1.0, logo: 99, back: 1.12, end: 1.8 }   // the wave breaks, then washes back
      : seaApi
        ? { swell: 1.05, rush: 0, whiteFrom: 0, whiteTo: 1.05, logo: 1.1, back: 1.8, end: 2.45 } // hero sea breaks, then white
        : { rush: 0.75, whiteFrom: 0.5, whiteTo: 0.95, logo: 0.85, back: 1.65, end: 2.3 };
    if (seaApi) canvas.style.visibility = 'hidden';
    let start = 0;
    let logoOn = false;
    let covered = false;
    let leaving = false;
    let before = 0;
    let waited = 0;

    function frame(now) {
      if (!start) start = now;
      // hold on the white page, logo and all, until the shore behind it is drawn (never more than 5 s)
      if (before && !leaving && !sea && seaApi?.settled && now - start >= (T.back - 0.05) * 1000 && !seaApi.settled() && waited < 5000) {
        waited += now - before;
        start = now - (T.back - 0.05) * 1000;
      }
      before = now;
      const t = (now - start) / 1000;

      if (seaApi) {
        // the sea brings the wave; the white page takes over once its foam fills the screen
        const sw = clamp(t / T.swell);
        seaApi.setSwell(t < T.swell ? sw * sw * (3 - 2 * sw) : 0);
        if (t >= T.swell && canvas.style.visibility === 'hidden') {
          canvas.style.visibility = '';
          if (sea) { sea.destroy(); seaHost.remove(); }
        }
      }
      gl.uniform1f(U.u_time, t * 1.6 + 3.0);
      gl.uniform1f(U.u_front, seaApi ? 1 : easeOut(clamp(t / T.rush)));
      gl.uniform1f(U.u_white, waterOnly ? 0 : seaApi ? 1 : easeInOut(clamp((t - T.whiteFrom) / (T.whiteTo - T.whiteFrom))));
      const back = easeInOut(clamp((t - T.back) / (T.end - T.back)));
      gl.uniform1f(U.u_back, back);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (t >= T.whiteTo && !covered) { covered = true; onCovered?.(); }
      if (t >= T.logo && !logoOn) { logoOn = true; [fill, draw, word].forEach((n) => n.classList.add('on')); }
      if (t >= T.back && !leaving) { leaving = true; wrap.classList.add('leaving'); if (!covered) { covered = true; onCovered?.(); } onLeave?.(); }
      if (leaving) {
        logoG.setAttribute('transform', `translate(0 ${back * H * 0.25})`);
        logoG.setAttribute('opacity', (1 - clamp((back - 0.1) / 0.3)).toFixed(3));
      }
      if (t < T.end) requestAnimationFrame(frame);
      else { wrap.remove(); onDone?.(); }
    }

    // click or tap (and, for the entrance, a key or the wheel): straight to the backwash
    const skip = () => { const t = (performance.now() - start) / 1000; if (start && t < T.back) start = performance.now() - T.back * 1000; };
    wrap.addEventListener('pointerdown', skip);
    if (globalSkip) {
      addEventListener('keydown', skip, { once: true });
      addEventListener('wheel', skip, { once: true, passive: true });
    }

    requestAnimationFrame(frame);
    return true;
  }

  window.LCWash = { play };

  // ---------- the entrance ----------
  if (!root.classList.contains('intro-running')) return;
  const done = () => root.classList.remove('intro-running');
  const ok = play({ ocean: !!window.LCOcean, globalSkip: true, onLeave: done, onDone: done });
  if (!ok) return done();
  root.classList.add('intro-mounted');
})();
