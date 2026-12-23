// La Cajita Kitchen · the shore
// The river mouth at El Zonte seen from the water: green hills, palms, the restaurant's palm roof on the
// right, and the river winding out beside it over black sand and round stones into the surf.
// Everything that stands still (hills, trees, palms, roof, stones) is built as geometry and drawn once into
// a texture; each frame draws only the sky and the moving water over it, so it stays light on phones.
// Used by ocean.js: LCShore(gl) -> { size(w, h, aspect), draw(time, mx, my) }.

(() => {
  const CAM = 9;            // metres above the water
  const LENS = 1.7;
  const TREES = 50;         // how far away the tree line stands

  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
    }
    float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 7.3; a *= .5; } return s; }`;

  // the lie of the land, shared by the still picture and the water. u_k pulls it in on narrow screens
  const LAND = `
    uniform float u_k, u_top, u_tilt;                     // u_top: where the river leaves the trees
    float riverX(float z) {
      return mix(-4. * u_k, u_top, pow(smoothstep(15., 48., z), 1.25)) + u_k * 2.4 * sin(z * .19 + 1.2) * smoothstep(48., 34., z) + .5 * sin(z * .55);
    }
    float riverW(float z) { return mix(.62, 1., u_k) * (2.2 + 1.0 * smoothstep(38., 50., z) + 5.5 * smoothstep(33., 18., z)); }
    float coastZ(float x) { return 20.5 + 1.1 * sin(x * .16 + .6) + .5 * sin(x * .43); }
    float ground(vec2 p) {
      float up = p.y - coastZ(p.x);
      float side = abs(p.x - riverX(p.y)) - riverW(p.y);
      float g = up > 0. ? .03 + .011 * min(up, 19.) : max(up * .05, -.7) + .03;
      g += (noise(p * vec2(.35, .5)) - .5) * .09 + (noise(p * 1.7) - .5) * .025;
      float bar = smoothstep(.5, .72, noise(vec2((p.x - riverX(p.y)) * .75, p.y * .22 + 3.))) * smoothstep(38., 30., p.y);   // sand bars split the mouth
      return g - .4 * smoothstep(.5, -.9, side) * (1. - bar * .95) * smoothstep(-5., 1., up);
    }`;

  const QUAD = 'attribute vec3 p; varying vec2 v; void main() { v = p.xy; gl_Position = vec4(p.xy, .9999, 1.); }';

  // ---------- still picture: hills and sand (full screen), then the geometry over them ----------
  const LANDSCAPE = `
    precision highp float;
    varying vec2 v;
    uniform vec2 u_span, u_mid;
    uniform float u_aspect;
    ${NOISE}
    ${LAND}
    void main() {
      vec2 q = u_mid + v * u_span;
      float A = u_aspect / ${LENS}, x = q.x / max(A, .62);
      vec4 o = vec4(.55, .64, .70, 0.);
      for (int i = 0; i < 4; i++) {
        float f = float(i);
        float r;
        if (i == 0) r = .115 + .05 * sin(x * 3.1 + 2.) + .03 * sin(x * 8. + 1.);
        else if (i == 1) r = .085 + .15 * exp(-pow((x + .12) * 2.1, 2.)) + .05 * exp(-pow((x + .02) * 9., 2.)) + .06 * smoothstep(.45, 1.1, x);
        else if (i == 2) r = .055 + .075 * smoothstep(.3, 1., x) + .06 * smoothstep(-.35, -1., x) + .015 * sin(x * 9.);
        else r = .012 + .016 * sin(x * 6. + 2.);
        r *= mix(.62, 1., smoothstep(.3, .9, A));
        float s = 62. + 26. * f;
        r += (fbm(vec2(q.x * s, f * 7.)) - .5) * (.010 + .007 * f);
        if (q.y < r) {
          vec2 t = q * vec2(s, s * 1.9) + f * 13.;
          float lump = fbm(t), hi = fbm(t + vec2(.35, -.55));                 // canopy lit from the upper left
          vec3 c = mix(vec3(.05, .12, .08), vec3(.24, .35, .18), clamp(.42 + (lump - hi) * (1. + .5 * f) + (fbm(q * 14. + f) - .5) * .9, 0., 1.));
          c = mix(c, vec3(.60, .70, .80), .66 - .17 * f);
          o = vec4(c, 1.);
        }
      }
      if (q.y < -.02) {
        float z = ${CAM}. / -q.y;
        vec2 p = vec2(q.x * z, z);
        if (z < ${TREES + 11}.) {
          float g = ground(p);
          float fine = noise(p * 9.) * .5 + noise(p * 23.) * .5, big = fbm(p * .45);
          vec3 c = mix(vec3(.13, .125, .135), vec3(.27, .25, .245), big * .8 + (fine - .5) * .25);         // volcanic sand
          float peb = noise(p * vec2(5., 3.2)); c *= mix(1., .62, smoothstep(.72, .8, peb));            // gravel
          c = mix(c, vec3(.10, .15, .08), smoothstep(${TREES - 5}., ${TREES + 1}., z + 3. * noise(p * .6)) * smoothstep(1.5, 3.5, abs(p.x - riverX(z)) - riverW(z) + 1.));
          c = mix(c, vec3(.55, .62, .68), smoothstep(30., 90., z) * .3);
          o = vec4(c, 0.);
        }
      }
      gl_FragColor = o;
    }`;

  const MESH_V = `
    attribute vec3 p, n, c; attribute vec2 m;
    uniform vec2 u_span, u_mid;
    varying vec3 vp, vn, vc; varying vec2 vm;
    void main() {
      vp = p; vn = n; vc = c; vm = m;
      float y = p.y - ${CAM}.;
      gl_Position = vec4((p.x - u_mid.x * p.z) / u_span.x, (y - u_mid.y * p.z) / u_span.y, 1.02 * p.z - 4.04, p.z);
    }`;
  // m.x: 0 stone, 1 leaves and wood, 2 thatch. m.y: 0 dark at the foot .. 1 open to the sky
  const MESH_F = `
    precision highp float;
    varying vec3 vp, vn, vc; varying vec2 vm;
    ${NOISE}
    void main() {
      vec3 n = normalize(vn), sun = normalize(vec3(-.5, .74, -.45)), c = vc;
      float a = 1.;
      if (vm.x < .5) {
        n = normalize(n + (vec3(noise(vp.xz * 13. + vp.y * 9.), noise(vp.zy * 13. + 4.), noise(vp.xy * 13. + 8.)) - .5) * .35);
        c *= .72 + .55 * fbm(vp.xz * 5. + vp.y * 7.);
        float wet = smoothstep(.16, .02, vp.y);
        float d = max(dot(n, sun), 0.);
        c = c * mix(1., .55, wet) * (vec3(.40, .47, .58) * (.4 + .6 * n.y) + vec3(1.25, 1.17, 1.03) * d) * mix(.25, 1., vm.y) * 1.25;
        vec3 hv = normalize(sun + normalize(vec3(0., ${CAM}., 0.) - vp));
        c += vec3(.9, .95, 1.) * pow(max(dot(n, hv), 0.), 30.) * mix(.06, .5, wet);
        a = clamp(.1 + vp.y * .8, .1, .9);
      } else {
        if (vm.x > 1.5) c *= .62 + .75 * noise(vec2(vp.x * 7. + vp.y * 1.5, vp.y * 1.6)) ;
        float d = vm.x > 1.5 ? max(dot(n, sun), 0.) : .5 + .5 * dot(n, sun);
        c *= (vec3(.42, .48, .52) + vec3(1.05, 1., .78) * d) * mix(.28, 1.1, vm.y);
        c = mix(c, vec3(.60, .70, .80), smoothstep(30., 130., vp.z) * .35);
      }
      gl_FragColor = vec4(c, a);
    }`;

  // ---------- each frame: sky, river and surf ----------
  const WATER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v;
    uniform sampler2D u_still;
    uniform vec2 u_span, u_mid, u_mouse;
    uniform float u_aspect, u_time;
    ${NOISE}
    ${LAND}
    vec4 still(vec2 q) { return texture2D(u_still, (q - u_mid) / u_span * .5 + .5); }

    vec3 sky(vec3 rd) {
      vec3 col = mix(vec3(.80, .88, .96), vec3(.20, .43, .80), pow(clamp(rd.y * 1.9, 0., 1.), .6));
      if (rd.y > 0.) {
        vec2 cp = rd.xz / (rd.y + .1) * .7 + vec2(u_time * .010, 0.);
        float c = fbm(cp * 1.3);
        col = mix(col, mix(vec3(1.), vec3(.74, .81, .91), smoothstep(.4, .9, fbm(cp * 2.6 + 4.))), smoothstep(.44, .8, c) * smoothstep(0., .12, rd.y) * .85);
      }
      return col;
    }
    // small swell rolling in to the beach (toward +z)
    float sea(vec2 p) {
      float t = u_time, h = 0., amp = .5, fr = .55;
      mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      p.y -= t * .5;
      for (int i = 0; i < 4; i++) {
        float fi = float(i), c = 1. - abs(sin(dot(p, vec2(.22, .97)) * fr - t * (.5 + .25 * fi) + noise(p * fr * .7 + fi * 3.1) * 2.4));
        h += amp * c * c; p = m * p; fr *= 1.5; amp *= .45;
      }
      return h;
    }

    void main() {
      float t = u_time;
      vec2 uv = v * vec2(u_aspect, 1.);
      vec3 rd = normalize(vec3(uv.x, uv.y - u_tilt + u_mouse.y * .025 + .006 * sin(t * .5), ${LENS}));
      float yaw = u_mouse.x * .05 + .012 * sin(t * .21);
      rd.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * rd.xz;
      vec2 q = rd.xy / rd.z;
      vec4 st = still(q);
      vec3 col = sky(rd);

      float z = rd.y < 0. ? ${CAM}. * rd.z / -rd.y : 1e4;
      if (q.y < -.02 && z < ${TREES + 11}.) {
        vec2 p = vec2(q.x * z, z);
        float off = coastZ(p.x) - z;                            // metres out from the shoreline
        float o = smoothstep(-1., 6., off);
        float g = ground(p);
        float rx = riverX(z), rw = riverW(z), lat = (p.x - rx) / rw;
        float cur = smoothstep(1.35, .8, abs(lat)) * smoothstep(7., 0., off);

        // ripples: the river runs toward us, the sea rolls toward the beach
        float e = .05 + z * .003;
        float h = sea(p);
        vec2 sl = vec2(h - sea(p + vec2(e, 0.)), h - sea(p + vec2(0., e))) / e * .3 * o;
        float warp = noise(p * .8 + vec2(0., t * .4)) * 1.7;
        vec2 fl = vec2((p.x - rx) * 1.7, z * .55 + t * 1.15) + warp;
        vec2 f2 = vec2((p.x - rx) * 5., z * 1.7 + t * 3.1) + warp;
        float r1 = noise(fl), s1 = noise(f2);
        sl += (vec2(r1 - noise(fl + vec2(.15, 0.)), r1 - noise(fl + vec2(0., .15))) * 1.1
             + vec2(s1 - noise(f2 + vec2(.2, 0.)), s1 - noise(f2 + vec2(0., .2))) * .7) * (1. - o) / (1. + z * .012);
        vec3 n = normalize(vec3(sl.x, 1., sl.y));

        // waves run up the flat sand and slide back
        float swash = sin(t * .62 + 3. * noise(vec2(p.x * .13, t * .07)) + p.x * .05);
        float lvl = (.035 + .05 * swash) * smoothstep(-9., 0., off) + (r1 - .5) * .03 * cur - .02 * (1. - smoothstep(-9., 0., off));
        float depth = lvl - g;

        // reflections: the sky, and the trees standing at the back of the beach
        vec3 rr = reflect(rd, n);
        vec3 refl = sky(rr);
        if (z < ${TREES}. && rr.z > .05) {
          float s = (${TREES}. - z) / rr.z;
          vec4 tr = still(vec2(p.x + rr.x * s, rr.y * s - ${CAM}.) / ${TREES}.);
          refl = mix(refl, tr.rgb * .8, smoothstep(.93, 1., tr.a) * .85 * (1. - o));
        }
        float fres = clamp(pow(1. - max(dot(n, -rd), 0.), 3.) * .95 + .05, 0., 1.);

        vec3 sand = mix(vec3(.17, .165, .17), still(q + sl * .012).rgb, 1. - o);
        float damp = smoothstep(-.10, .0, depth);
        vec3 land = mix(st.rgb, st.rgb * .62, damp);
        land = mix(land, refl, damp * fres * .55);

        vec3 body = mix(vec3(.13, .38, .50), mix(vec3(.04, .17, .36), vec3(.12, .42, .60), clamp(h * 1.1 - .15, 0., 1.)), o);
        float murk = 1. - exp(-max(depth, 0.) * mix(7., 9., o));
        vec3 w = mix(sand * vec3(.55, .72, .78), body, murk);
        w = mix(w, refl, fres * mix(.95, .8, o));
        vec3 sun = normalize(vec3(-.3, .5, .8));
        w += vec3(1., .98, .94) * pow(max(dot(rr, sun), 0.), 60.) * .55;

        // foam: lines of surf, the lace they leave behind, and white threads on the current
        float lace = fbm(p * vec2(1.5, 1.9) + vec2(0., (cur * (1. - o) - .35 * o) * t));
        float net = 1. - abs(2. * fbm(p * vec2(1.1, 1.5) + vec2(3., -t * .12)) - 1.);
        float ph = (off + 1.2 * sin(p.x * .11 + t * .05) + 2. * noise(vec2(p.x * .15, 3.))) / 5.2 + t * .15;
        float f = fract(ph), ln = floor(ph);
        float broke = smoothstep(.2, .55, noise(vec2(p.x * .1 + ln * 5.7, ln * 3.1)) + .3 * smoothstep(8., 0., off));
        float zone = smoothstep(-1.5, .8, off);
        float foam = smoothstep(0., .05, f) * exp(-f * 3.6) * broke * zone * smoothstep(.18 + f * .5, .42 + f * .5, lace) * 1.3;
        foam += smoothstep(.84, 1., net) * zone * .34 * smoothstep(.35, .6, lace);
        foam += smoothstep(.035, .0, abs(depth - .008)) * smoothstep(-8., 0., off) * smoothstep(.34, .55, lace) * .8;       // the edge of the wash
        float thread = noise(vec2((p.x - rx) * 3.4 + warp, z * .32 + t * .7));
        foam += smoothstep(.70, .92, thread) * smoothstep(.4, .6, lace) * cur * (1. - o) * .6;
        w = mix(w, vec3(.05, .24, .40), smoothstep(.82, .985, f) * zone * broke * .5);

        // stones stand in the water; the sea and the current break white round them
        float beach = step(z, 49.5);
        float isStone = smoothstep(.05, .1, st.a) * beach;
        float near = max(max(still(q + vec2(.16, 0.) / z).a, still(q - vec2(.16, 0.) / z).a), still(q + vec2(0., .16) / z).a);
        foam += beach * smoothstep(.12, .4, near) * smoothstep(.36, .6, lace) * mix(.4 * cur, .6, zone);
        w = mix(w, vec3(.95, .975, 1.), clamp(foam, 0., .96));

        vec3 c = mix(land, w, smoothstep(-.004, .012, depth));
        float sub = smoothstep(.0, .05, lvl + .03 * (h - .4) * o - (st.a - .1) / .8);               // the foot of a stone goes under
        vec3 stone = mix(st.rgb, w, sub * .85 * smoothstep(0., .03, depth));
        c = mix(c, st.rgb, step(.95, st.a));
        col = mix(c, stone, isStone * step(st.a, .95));
        col = mix(col, vec3(.70, .79, .88), smoothstep(25., 100., z) * .22 * step(st.a, .95));
      } else {
        col = mix(col, st.rgb, q.y < -.01 ? 1. : smoothstep(.3, .8, st.a));
      }
      col *= 1. - .16 * dot(v * .7, v * .7);
      col += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .025;
      gl_FragColor = vec4(col, 1.);
    }`;

  // ---------- geometry ----------
  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  function sphere() {               // icosahedron, split once: 42 points, 80 faces
    const g = (1 + Math.sqrt(5)) / 2, P = [], F = [];
    [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]]
      .forEach((a) => { const l = Math.hypot(...a); P.push(a.map((c) => c / l)); });
    const base = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const seen = {};
    const half = (a, b) => {
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (!(k in seen)) { const m = P[a].map((c, i) => c + P[b][i]), l = Math.hypot(...m); seen[k] = P.push(m.map((c) => c / l)) - 1; }
      return seen[k];
    };
    base.forEach(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); F.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); });
    return { P, F };
  }

  function build(k, A, top, hutX) {
    const R = rng(7), chunks = [];
    let V = [], I = [], count = 0;
    const flush = () => { if (I.length) chunks.push({ v: new Float32Array(V), i: new Uint16Array(I) }); V = []; I = []; count = 0; };
    const room = (n) => { if (count + n > 65000) flush(); };
    const vert = (p, n, c, kind, ao) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], kind, ao); return count++; };
    const face = (pts, n, c, kind, ao) => {
      room(pts.length);
      const id = pts.map((p, j) => vert(p, n, c, kind, Array.isArray(ao) ? ao[j] : ao));
      for (let j = 2; j < id.length; j++) I.push(id[0], id[j - 1], id[j]);
    };

    // same lie of the land as LAND above
    const riverX = (z) => mix(-4 * k, top, Math.pow(ss(15, 48, z), 1.25)) + k * 2.4 * Math.sin(z * .19 + 1.2) * (1 - ss(34, 48, z)) + .5 * Math.sin(z * .55);
    const riverW = (z) => mix(.62, 1, k) * (2.2 + 1.0 * ss(38, 50, z) + 5.5 * (1 - ss(18, 33, z)));
    const coastZ = (x) => 20.5 + 1.1 * Math.sin(x * .16 + .6) + .5 * Math.sin(x * .43);

    // stones: round, river-worn, black basalt to pale grey
    const ball = sphere();
    const stone = (x, y, z, r, pale) => {
      room(ball.P.length);
      const a = R() * 6.28, ca = Math.cos(a), sa = Math.sin(a);
      const sx = r * mix(.95, 1.4, R()), sy = r * mix(.55, .85, R()), sz = r * mix(.8, 1.05, R());
      const w = [R() * 6, R() * 6, R() * 6], b = mix(.13, .46, Math.pow(R(), 1.6)) + (pale ? .16 : 0), warm = (R() - .45) * .05;
      const c = [b + warm, b, b * 1.06 - warm], first = count;
      ball.P.forEach((q) => {
        const d = 1 + .09 * Math.sin(q[0] * 2.6 + w[0]) + .08 * Math.sin(q[2] * 3.1 + w[1]) + .06 * Math.sin(q[1] * 3.7 + w[2]);
        const lx = q[0] * sx * d, lz = q[2] * sz * d;
        let nx = q[0] / sx, ny = q[1] / sy, nz = q[2] / sz; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        vert([x + ca * lx + sa * lz, y + q[1] * sy * d, z - sa * lx + ca * lz], [ca * nx + sa * nz, ny, -sa * nx + ca * nz], c, 0, ss(-.45, .5, q[1]));
      });
      ball.F.forEach((f) => I.push(first + f[0], first + f[1], first + f[2]));
    };
    const patch = (x, z) => .5 + .25 * Math.sin(x * .31 + z * .22 + 1) + .25 * Math.sin(x * .17 - z * .41 + 4) + .22 * Math.sin(x * .83 + z * .6);
    const n = Math.round(15000 * Math.min(1, A * 1.05 + .12));
    for (let i = 0; i < n; i++) {
      const z = 12 + 37 * Math.pow(R(), .8), x = (R() * 2 - 1) * z * (A + .12);
      const side = Math.abs(x - riverX(z)) - riverW(z), up = z - coastZ(x);
      let keep = .06 + .62 * ss(.45, .95, patch(x, z));
      keep += .45 * Math.exp(-Math.pow((up - 2.5) / 3.2, 2));              // a belt of cobbles along the tide line
      keep += .5 * Math.exp(-Math.pow((side - .5) / .8, 2));                // and along the river's edges
      if (side < 0) keep *= .16 + .2 * (1 - ss(20, 30, z));
      if (up < 0) keep *= ss(-5, 0, up) * .55;
      if (z > 41) keep *= .5;
      if (R() > keep) continue;
      const big = R();
      const r = big > .988 ? mix(.4, .62, R()) : big > .87 ? mix(.22, .36, R()) : mix(.09, .2, R());
      stone(x, r * .22 + (up > 0 ? .02 + .011 * up : up * .03) - (side < 0 ? .08 : 0), z, r, R() > .9);
    }

    // palms
    const palm = (x, z, h, lean) => {
      const seg = 9, tr = [], bend = lean * h * .28, col = [.44, .40, .34];
      for (let i = 0; i <= seg; i++) { const t = i / seg; tr.push([x + bend * t * t, h * t, z]); }
      for (let i = 0; i < seg; i++) {
        const a = tr[i], b = tr[i + 1], w0 = mix(.2, .11, i / seg), w1 = mix(.2, .11, (i + 1) / seg);
        face([[a[0] - w0, a[1], z], [a[0], a[1], z - .1], [b[0], b[1], z - .1], [b[0] - w1, b[1], z]], [-.8, .3, -.5], col, 1, .75);
        face([[a[0], a[1], z - .1], [a[0] + w0, a[1], z], [b[0] + w1, b[1], z], [b[0], b[1], z - .1]], [.8, .1, -.5], col, 1, .55);
      }
      const T = tr[seg], fr = 19;
      for (let j = 0; j < fr; j++) {
        const az = j / fr * 6.28 + R() * .3, rise = mix(-.3, 1.25, ((j * 7) % fr) / fr), L = h * .16 + mix(1.7, 2.3, R());
        const dx = Math.cos(az), dz = Math.sin(az), shade = mix(.55, 1, ss(-.4, .8, rise));
        const gr = mix(.24, .35, R()), c = [gr * mix(.5, .8, R()), gr, mix(.09, .14, R())];
        const at = (t) => { const o = L * t * (1 - .12 * t); return [T[0] + dx * o, T[1] + L * (rise * t * .8 - .72 * t * t * (1.1 - rise * .3)), T[2] + dz * o]; };
        for (let i = 1; i < 24; i++) {
          const t = i / 24, a = at(t), b = at(t + .032), len = L * .27 * Math.sin(Math.PI * Math.min(1, t * .85 + .13)), dn = len * mix(.2, .6, R());
          [-1, 1].forEach((sd) => {
            const tip = [a[0] - dz * sd * len + dx * len * .45, a[1] - dn, a[2] + dx * sd * len + dz * len * .45];
            face([a, b, tip], [dx * .2 - dz * sd * .5, .8, -.4], c, 1, [shade, shade, shade * .8]);
          });
        }
        for (let i = 0; i < 8; i++) { const a = at(i / 8), b = at((i + 1) / 8); face([a, [a[0], a[1] + .05, a[2]], [b[0], b[1] + .05, b[2]], b], [0, 1, -.3], [.27, .31, .14], 1, shade); }
      }
    };

    // broad trees: a cloud of leaves over each crown
    const crown = (x, y, z, rx, ry, dark) => {
      const N = 620, tone = R();
      for (let i = 0; i < N; i++) {
        const u = R() * 6.283, w = R() * 1.7 - .7, s = Math.sqrt(Math.max(0, 1 - w * w));
        const nx = Math.cos(u) * s, ny = w, nz = -Math.abs(Math.sin(u) * s);
        const lump = .82 + .2 * Math.sin(u * 3 + tone * 9) * Math.cos(w * 5 + tone * 5) + .12 * R();
        const c0 = [x + nx * rx * lump, y + ny * ry * lump, z + nz * rx * .7 * lump], e = mix(.13, .3, R()), q = R() * 6.28;
        const gr = mix(.19, .30, tone) * mix(.8, 1.2, R()), c = [gr * mix(.5, .72, R()), gr, .095];
        const p = (a) => [c0[0] + Math.cos(q + a) * e, c0[1] + Math.sin(q + a) * e * .7, c0[2]];
        face([p(0), p(1.7), p(3.1), p(4.7)], [nx, ny, nz], c, 1, mix(.22, 1, ss(-.6, .75, ny + .25 * (lump - .8))) * dark);
      }
    };

    const half = (TREES + 8) * (A + .1), hut = { x: hutX, z: 46 };
    const inHut = (x) => Math.abs(x - hut.x) < 5.4;
    const inRiver = (x, z) => Math.abs(x - riverX(z)) < riverW(z) + 1.6;
    for (let row = 2; row >= 0; row--) {
      const z = TREES + 1 + row * 6;
      for (let x = -half; x < half; x += mix(2.6, 4.2, R())) {
        if (row === 0 && inRiver(x, z)) continue;              // the back rows close behind the river's bend
        const rx = mix(1.9, 3.2, R()), ry = mix(1.5, 2.6, R());
        crown(x, 2 + row * .9 + R() * 1.6, z + R() * 2, rx, ry, row === 0 ? 1 : .85);
      }
    }
    const step = mix(2.7, 4, k);
    for (let x = -half; x < half; x += step * mix(.6, 1.4, R())) {
      const z = TREES - 1 + R() * 9;
      if (inRiver(x, z) || (inHut(x) && z < 53)) continue;
      palm(x, z, mix(6.5, 11.5, R()), (R() - .5) * 1.5);
    }
    palm(hut.x - 5.3, 45.4, 8.6, -.7);                                     // two that lean out over the river by the roof
    palm(hut.x + 5.6, 45, 9.8, .5);

    // La Cajita: a steep palm-thatch roof on posts, open to the river
    (() => {
      const { x, z } = hut, y = .75, W = 4.4, D = 3, E = 2.75, H = 5.7, rg = 1.7;
      const straw = [.50, .42, .31], wood = [.30, .22, .16], v3 = (a, b, c) => [x + a, y + b, z + c];
      face([v3(-W + .4, E, -D + .5), v3(W - .4, E, -D + .5), v3(W - .4, 0, D), v3(-W + .4, 0, D)], [0, 0, -1], [.10, .08, .07], 1, .5);      // cool dark inside
      for (let i = 0; i < 7; i++) {                                          // warm lamps under the roof
        const lx = -3.3 + i * 1.1, s = .1; face([v3(lx - s, 2.05, -D + .4), v3(lx, 1.93, -D + .4), v3(lx + s, 2.05, -D + .4), v3(lx, 2.17, -D + .4)], [-.5, .74, -.45], [1.5, 1.1, .6], 1, 1);
      }
      for (let i = 0; i < 5; i++) { const px = -W + .5 + i * (2 * W - 1) / 4; face([v3(px - .1, 0, -D + .2), v3(px + .1, 0, -D + .2), v3(px + .1, E + .2, -D + .2), v3(px - .1, E + .2, -D + .2)], [-.4, .3, -.8], wood, 1, 1); }
      face([v3(-W, .95, -D + .15), v3(W, .95, -D + .15), v3(W, 1.08, -D + .15), v3(-W, 1.08, -D + .15)], [0, .6, -.8], [.45, .34, .24], 1, 1);     // bar counter
      const A1 = v3(-W - .5, E - .25, -D - .5), B1 = v3(W + .5, E - .25, -D - .5), C1 = v3(W + .5, E - .25, D), D1 = v3(-W - .5, E - .25, D), r0 = v3(-rg, H, 0), r1 = v3(rg, H, 0);
      face([A1, B1, r1, r0], [0, .72, -.7], straw, 2, [.8, .8, 1.05, 1.05]);
      face([D1, A1, r0], [-.8, .6, 0], straw, 2, [.7, .75, 1]);
      face([B1, C1, r1], [.8, .6, 0], straw, 2, [.5, .5, .8]);
      for (let i = 0; i < 90; i++) { const fx = -W - .5 + (2 * W + 1) * i / 89, l = mix(.18, .5, R()); face([[x + fx - .08, A1[1] + .05, A1[2] - .02], [x + fx + .08, A1[1] + .05, A1[2] - .02], [x + fx, A1[1] - l, A1[2]]], [0, .5, -.8], straw, 2, .75); }   // ragged fringe
      for (let i = 0; i < 230; i++) stone(x - W - .8 + R() * (2 * W + 1.6), R() * .95, z - D - .4 - R() * .35, mix(.17, .32, R()), R() > .75);     // the stone wall it sits on
    })();
    flush();
    return chunks;
  }

  // ---------- drawing ----------
  window.LCShore = function LCShore(gl) {
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const link = (vs, fs, attrs) => {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const U = {};
      ['u_span', 'u_mid', 'u_k', 'u_top', 'u_tilt', 'u_aspect', 'u_time', 'u_mouse'].forEach((n) => { U[n] = gl.getUniformLocation(p, n); });
      return { p, U };
    };
    const land = link(QUAD, LANDSCAPE, ['p']), mesh = link(MESH_V, MESH_F, ['p', 'n', 'c', 'm']), water = link(QUAD, WATER, ['p']);
    if (!land || !mesh || !water) return null;

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
    const full = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    let tex = null, made = '';

    return {
      size(w, h, aspect) {
        const most = Math.min(2560, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
        const sc = Math.min(1.7, most / Math.max(w, h)), tw = Math.round(w * sc), th = Math.round(h * sc);
        const key = tw + 'x' + th;
        if (key === made) return;
        made = key;
        const k = Math.max(0.42, Math.min(1, aspect / 1.6)), A = aspect / LENS;
        const hutX = 46 * A * mix(0.5, 0.7, ss(0.55, 1.35, aspect)), top = hutX - mix(7.2, 9.6, k);
        const tilt = mix(0.66, 0.42, ss(0.55, 1.35, aspect));               // phones look down a little more, so the roof clears the title
        const set = ({ p, U }) => {
          gl.useProgram(p);
          gl.uniform2f(U.u_span, A + 0.1, 0.64); gl.uniform2f(U.u_mid, 0, -tilt / LENS);
          gl.uniform1f(U.u_top, top); gl.uniform1f(U.u_tilt, tilt);
          gl.uniform1f(U.u_k, k); gl.uniform1f(U.u_aspect, aspect);
        };
        if (!tex) tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer(), zb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, zb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, tw, th);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zb);
        gl.viewport(0, 0, tw, th);
        gl.clearDepth(1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        set(land); full();
        gl.enable(gl.DEPTH_TEST);
        set(mesh);
        for (let i = 1; i < 4; i++) gl.enableVertexAttribArray(i);
        build(k, A, top, hutX).forEach(({ v, i }) => {
          const vb = gl.createBuffer(), ib = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STREAM_DRAW);
          [[3, 0], [3, 12], [3, 24], [2, 36]].forEach(([n, at], j) => gl.vertexAttribPointer(j, n, gl.FLOAT, false, 44, at));
          gl.drawElements(gl.TRIANGLES, i.length, gl.UNSIGNED_SHORT, 0);
          gl.deleteBuffer(vb); gl.deleteBuffer(ib);
        });
        for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
        gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(zb);
        gl.viewport(0, 0, w, h);
        set(water);
      },
      draw(time, mx, my) {
        gl.useProgram(water.p);
        gl.uniform1f(water.U.u_time, time);
        gl.uniform2f(water.U.u_mouse, mx, my);
        full();
      },
    };
  };
})();
