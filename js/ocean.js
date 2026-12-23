// La Cajita Kitchen · ocean hero
// A live open-water scene behind the hero: rolling swell to the horizon, a cloudy sky that
// the water reflects, sun glints, and a camera that floats and drifts toward the cursor.
// One fragment shader: a ray from the camera meets the sea plane, the surface normal comes
// from a sum of sharp-crested swells, and the colour mixes deep water with the reflected sky.
// For the entrance and La Cajita Express, setSwell(0..1) sends one big wave at the camera: it rises on
// the horizon, rushes in (ray-marched so it can tower over the view) and its foam whites out the screen.
// In the hero the wave carries you in: once its foam clears, the view is the shore (js/shore.js).

(() => {
  function makeOcean(host, { overlay = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'ocean';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return null;
    host.prepend(canvas);
    if (!overlay) host.classList.add('has-ocean');

    const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }';
    const FRAG = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 u_res, u_mouse;
      uniform float u_time, u_still, u_swell;
      uniform vec3 u_tint;
      varying vec2 v;

      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0., a = .5;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 7.3; a *= .5; }
        return s;
      }

      // sharp-crested swell: each octave turns, shortens and quickens
      float sea(vec2 p, float t) {
        float h = 0., amp = .62, freq = .17;
        mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float n = noise(p * freq * .7 + fi * 3.1) * 2.2;
          float w = sin(dot(p, vec2(.82, .57)) * freq + t * (.75 + .28 * fi) + n);
          float c = 1. - abs(w);
          h += amp * c * c;
          p = m * p;
          freq *= 1.85;
          amp *= .4;
        }
        return h;
      }

      // the entrance wave: a steep-faced ridge that travels toward the camera
      float bigShape(vec2 xz, float t) {
        if (u_swell <= 0.) return 0.;
        float zc = t * .9 + mix(70., -1.5, pow(u_swell, .65));
        float d = xz.y - zc;
        float s = d < 0. ? exp(-d * d / 5.) : exp(-d * d / 60.);      // steep face toward us, long back
        return s * (.72 + .28 * sin(xz.x * .11 + t * .45));             // the crest rises and falls along its length
      }
      float bigAmp() { return mix(.3, 5.4, smoothstep(0., .75, u_swell)); }
      float height(vec2 xz, float t) { return sea(xz, t) + bigAmp() * bigShape(xz, t); }

      vec3 skyCol(vec3 rd, float t) {
        vec3 horizon = vec3(.80, .88, .97);
        vec3 zenith = vec3(.20, .42, .78);
        vec3 col = mix(horizon, zenith, pow(max(rd.y, 0.), .5));
        // clouds on a high plane
        if (rd.y > 0.) {
          vec2 cp = rd.xz / (rd.y + .06) * .55 + vec2(t * .012, t * .02);
          float c = fbm(cp * 1.4);
          float cover = smoothstep(.42, .78, c) * smoothstep(0., .18, rd.y);
          vec3 cloud = mix(vec3(1.), vec3(.70, .77, .89), smoothstep(.4, .9, fbm(cp * 2.6 + 4.)));
          col = mix(col, cloud, cover * .92);
        }
        vec3 sun = normalize(vec3(.25, .32, 1.));
        col += vec3(1., .96, .88) * pow(max(dot(rd, sun), 0.), 180.) * .6;
        return col;
      }

      void main() {
        float t = u_time;
        vec2 uv = v * vec2(u_res.x / u_res.y, 1.);

        // camera floats on the swell and turns a little toward the cursor
        vec3 ro = vec3(0., 2.4 + .22 * sin(t * .55) + .1 * sin(t * 1.3), t * .9);
        float yaw = u_mouse.x * .16 + .04 * sin(t * .21);
        float pitch = -.06 + u_mouse.y * .05 + .015 * sin(t * .7) + u_swell * .12;
        float roll = .02 * sin(t * .5);
        vec3 rd = normalize(vec3(uv.x + roll * uv.y, uv.y + pitch * 1.6, 1.7));
        rd.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * rd.xz;

        vec3 col;
        vec3 fogCol = vec3(.78, .86, .95);
        bool hit = rd.y < -0.001;
        float dist = hit ? (ro.y - .45) / -rd.y : 0.;
        if (u_swell > 0.) {
          // march the ray so the big wave can rise above the horizon
          float tt = .3;
          hit = false;
          for (int i = 0; i < 90; i++) {
            vec3 q = ro + rd * tt;
            float gap = q.y - height(q.xz, t);
            if (gap < .02) { hit = true; break; }
            tt += max(.05, gap * .5);
            if (tt > 150.) break;
          }
          dist = tt;
        }
        float bsHit = 0.;
        if (hit) {
          vec3 p = ro + rd * dist;
          float e = .02 + dist * .0025;
          float h = height(p.xz, t);
          vec3 n = normalize(vec3(height(p.xz - vec2(e, 0.), t) - height(p.xz + vec2(e, 0.), t), 2. * e,
                                  height(p.xz - vec2(0., e), t) - height(p.xz + vec2(0., e), t)));
          // fine ripples fade with distance
          n = normalize(n + vec3(fbm(p.xz * 3. + t * .4) - .5, 0., fbm(p.xz * 3. - t * .4 + 9.) - .5) * .25 / (1. + dist * .08));

          float fres = clamp(pow(1. - max(dot(n, -rd), 0.), 4.) * .9 + .04, 0., 1.);
          vec3 refl = skyCol(reflect(rd, n), t);
          vec3 deep = vec3(.03, .12, .33);
          vec3 shallow = vec3(.10, .38, .62);
          vec3 water = mix(deep, shallow, clamp((h - .35) * 1.1, 0., 1.) * .8);
          col = mix(water, refl, fres);
          vec3 sun = normalize(vec3(.25, .32, 1.));
          col += vec3(1.) * pow(max(dot(reflect(rd, n), sun), 0.), 90.) * .9;
          col = mix(col, vec3(.95, .97, 1.), smoothstep(1.02, 1.25, h) * .45);   // foam on the crests
          float bs = bigShape(p.xz, t);
          bsHit = bs;
          // light through the thin face of the big wave, then whitewater only along its lip
          col = mix(col, vec3(.10, .42, .66), smoothstep(.25, .85, bs) * (1. - fres) * .55);
          col = mix(col, vec3(.97, .98, 1.), smoothstep(.8, .99, bs) * smoothstep(.45, .85, u_swell) * (.5 + .5 * fbm(p.xz * 1.8 + t * 1.5)));
          col = mix(col, fogCol, smoothstep(0., 1., 1. - exp(-dist * .018)) * (1. - .85 * smoothstep(.15, .5, bs)));   // haze to the horizon, not on the big wave
        } else {
          col = skyCol(rd, t);
        }
        col = mix(col, fogCol, exp(-abs(rd.y) * 22.) * .55 * (1. - smoothstep(.1, .45, bsHit)));   // soft horizon band (not over the big wave)

        // cinematic finish: vignette and grain
        col *= 1. - .22 * dot(v * .7, v * .7);
        col += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .035;
        col *= u_tint;                            // the hour at El Zonte
        // the wave breaks over the camera: foam fills the screen
        float wash = smoothstep(.88, 1., u_swell);
        col = mix(col, vec3(1.), wash * (.75 + .25 * fbm(v * 4. + t * 3.)));
        col = mix(col, vec3(1.), smoothstep(.97, 1., u_swell));
        gl_FragColor = vec4(col, 1.);
      }`;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); host.classList.remove('has-ocean'); return null; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const seaQuad = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    let ready = false, failed = false;                            // the shore's pictures are in, or will not come
    const still = !overlay && window.LCShore ? new Image() : null;  // the shore itself, over the water
    if (still) {
      still.className = 'shore-still'; still.alt = ''; still.decoding = 'async';
    }
    const shore = still && window.LCShore(gl, still, () => { ready = true; }, () => { failed = true; });
    if (shore) canvas.after(still);
    gl.useProgram(prog);
    gl.uniform3fv(gl.getUniformLocation(prog, 'u_tint'), shore ? shore.tint : [1, 1, 1]);
    let ashore = false, fine = 1;                                 // fine: how sharp the water is drawn, eased down on slow devices
    const U = {};
    ['u_res', 'u_mouse', 'u_time', 'u_still', 'u_swell'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    function resize() {
      const r = host.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      const scale = ashore ? Math.min(dpr, 2) * fine * (coarse ? 0.8 : 1) : (coarse ? 0.55 : 0.6) * Math.min(dpr, 1.5);
      canvas.width = Math.max(1, Math.round(r.width * scale));
      canvas.height = Math.max(1, Math.round(r.height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (shore) {
        window.LCShore.place(still, r.width, r.height);
        if (ashore) shore.size(canvas.width, canvas.height, r.width / Math.max(1, r.height));
      }
      gl.useProgram(prog);
      gl.uniform2f(U.u_res, r.width, r.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    let settle = 0;
    const onResize = () => { clearTimeout(settle); settle = setTimeout(() => { if (!alive) return; resize(); paint(performance.now()); }, 160); };      // resizing wipes the canvas: draw again at once
    addEventListener('resize', onResize);

    let mx = 0, my = 0, tx = 0, ty = 0;
    addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = -((e.clientY / innerHeight) * 2 - 1); }, { passive: true });

    let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);

    let swell = 0;
    let arrived = false;     // the entrance wave has broken
    let alive = true;

    let last = 0, slow = 16, seen = 0, landed = 0;
    const t0 = performance.now();
    const running = () => document.documentElement.classList.contains('intro-running');
    function frame(now) {
      if (!alive) return;
      requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = 0; return; }
      mx += (tx - mx) * 0.03;
      my += (ty - my) * 0.03;
      paint(now);
      if (ashore) pace(now);
    }
    // watch the pace once things have settled; if the device can't keep up, draw the water a little softer (the shore stays sharp)
    function pace(now) {
      if (now - landed < 1500) return;
      if (last) { slow = slow * .94 + Math.min(now - last, 100) * .06; seen += 1; }
      last = now;
      if (seen > 45 && slow > 24 && fine > .6) { fine *= .78; seen = 0; slow = 16; resize(); paint(now); last = 0; }
    }
    // the pictures came after the wave had gone: melt from the open sea into the shore instead of jumping
    function melt() {
      const c = document.createElement('canvas');
      c.width = canvas.width; c.height = canvas.height;
      c.className = 'ocean sea-melt';
      c.getContext('2d').drawImage(canvas, 0, 0);
      still.after(c);
      c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-in-out' }).onfinish = () => c.remove();
    }
    function paint(now) {
      const time = reduce ? 12 : 12 + (now - t0) / 1000;
      const entering = !arrived && running();
      if (shore && ready && !swell && !entering) {
        if (!ashore) {
          if (!running() && !reduce) { drawSea(time); melt(); }
          ashore = true; landed = now; host.classList.add('ashore'); resize();
        }
        shore.draw(time);
        return;
      }
      drawSea(time);
    }
    function drawSea(time) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, seaQuad);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.u_mouse, mx, my);
      gl.uniform1f(U.u_swell, swell);
      gl.uniform1f(U.u_time, time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    requestAnimationFrame(frame);

    return {
      settled: () => !shore || ashore || failed || !visible,      // is what the wave uncovers ready to be seen?
      setSwell: (x) => { if (swell > .5 && x <= 0) arrived = true; swell = Math.max(0, Math.min(1, x)); },
      destroy() {
        alive = false;
        removeEventListener('resize', onResize);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        canvas.remove();
        still?.remove();
      },
    };

  }

  // the hero's sea, and a factory so other moments (La Cajita Express) can open their own
  window.LCOceanMake = makeOcean;
  const host = document.querySelector('[data-ocean]');
  if (host) window.LCOcean = makeOcean(host);
})();
