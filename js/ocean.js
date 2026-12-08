// La Cajita Kitchen · ocean hero
// A live open-water scene behind the hero: rolling swell to the horizon, a cloudy sky that
// the water reflects, sun glints, and a camera that floats and drifts toward the cursor.
// One fragment shader: a ray from the camera meets the sea plane, the surface normal comes
// from a sum of sharp-crested swells, and the colour mixes deep water with the reflected sky.

(() => {
  const host = document.querySelector('[data-ocean]');
  if (!host) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'ocean';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return;
  host.prepend(canvas);
  host.classList.add('has-ocean');

  const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 u_res, u_mouse;
    uniform float u_time, u_still;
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
      float pitch = -.06 + u_mouse.y * .05 + .015 * sin(t * .7);
      float roll = .02 * sin(t * .5);
      vec3 rd = normalize(vec3(uv.x + roll * uv.y, uv.y + pitch * 1.6, 1.7));
      rd.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * rd.xz;

      vec3 col;
      vec3 fogCol = vec3(.78, .86, .95);
      if (rd.y < -0.001) {
        float dist = (ro.y - .45) / -rd.y;
        vec3 p = ro + rd * dist;
        float e = .02 + dist * .0025;
        float h = sea(p.xz, t);
        vec3 n = normalize(vec3(sea(p.xz - vec2(e, 0.), t) - sea(p.xz + vec2(e, 0.), t), 2. * e,
                                sea(p.xz - vec2(0., e), t) - sea(p.xz + vec2(0., e), t)));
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
        col = mix(col, fogCol, smoothstep(0., 1., 1. - exp(-dist * .018)));   // haze to the horizon
      } else {
        col = skyCol(rd, t);
      }
      col = mix(col, fogCol, exp(-abs(rd.y) * 22.) * .55);                     // soft horizon band

      // cinematic finish: vignette and grain
      col *= 1. - .22 * dot(v * .7, v * .7);
      col += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .035;
      gl_FragColor = vec4(col, 1.);
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); host.classList.remove('has-ocean'); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['u_res', 'u_mouse', 'u_time', 'u_still'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  function resize() {
    const r = host.getBoundingClientRect();
    const scale = (coarse ? 0.55 : 0.6) * Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(r.width * scale));
    canvas.height = Math.max(1, Math.round(r.height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.u_res, r.width, r.height);
  }
  resize();
  addEventListener('resize', resize);

  let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = -((e.clientY / innerHeight) * 2 - 1); }, { passive: true });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);

  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    mx += (tx - mx) * 0.03;
    my += (ty - my) * 0.03;
    gl.uniform2f(U.u_mouse, mx, my);
    gl.uniform1f(U.u_time, reduce ? 12 : 12 + (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();
