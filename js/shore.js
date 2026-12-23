// La Cajita Kitchen · the shore
// The river mouth at El Zonte seen from the water: green hills, palms, the restaurant's palm roof on the
// right, and the river winding out beside it over black sand and round stones into the surf.
// La Cajita stands on the right on its raised timber deck; the sea wall and the open beach places on the left.
// Everything that stands still is built as geometry and drawn once, at the screen's full sharpness, on its own
// canvas; under it a second canvas draws the sky and the moving water every frame, so it stays light on phones.
// Used by ocean.js: LCShore(gl) -> { size(w, h, aspect), draw(time) }, LCShore.still(canvas, aspect).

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
    uniform float u_aspect, u_sharp;
    ${NOISE}
    ${LAND}
    // round tree crowns packed together, lit from the upper left: x = light, y = which tree
    vec2 canopy(vec2 p) {
      vec2 b = floor(p), best = vec2(.2, 0.); float top = -9.;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = b + vec2(float(i), float(j)); float r = hash(c + 3.7);
        vec2 d = p - c - vec2(hash(c), hash(c + 9.1)); d += (vec2(noise(p * 5.), noise(p * 5. + 7.)) - .5) * .34;
        float R = .55 + .4 * r, e = dot(d, d) / (R * R);
        if (e < 1.) { float h = sqrt(1. - e) * R - c.y * .6; if (h > top) { top = h; best = vec2(clamp(.42 - .55 * d.x / R + .75 * d.y / R, 0., 1.), r); } }
      }
      return best;
    }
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
        r *= .66;
        float s = 62. + 26. * f;
        r += (fbm(vec2(q.x * s, f * 7.)) - .5) * (.010 + .007 * f);
        if (q.y < r) {
          vec2 cn = canopy(q * vec2(1., 1.7) * (70. - 11. * f) + f * 13.);
          float leaf = noise(q * 900.) * .5 + noise(q * 430.) * .5;
          vec3 c = mix(vec3(.05, .15, .07), vec3(.38, .56, .22), clamp(cn.x * .85 + (leaf - .5) * .35 + (fbm(q * 14. + f) - .5) * .7, 0., 1.));
          c = mix(c, c * vec3(1.18, 1.05, .8), cn.y * .7);
          c = mix(c, vec3(.60, .70, .80), .56 - .16 * f);
          o = vec4(c, 1.);
        }
      }
      if (q.y < -.02) {
        float z = ${CAM}. / -q.y;
        vec2 p = vec2(q.x * z, z);
        if (z < ${TREES + 11}.) {
          float g = ground(p);
          float fine = noise(p * 14.) * .4 + noise(p * 37.) * .6, big = fbm(p * .45);
          vec3 c = mix(vec3(.13, .125, .135), vec3(.27, .25, .245), big * .8 + (fine - .5) * .25);         // volcanic sand
          float peb = noise(p * vec2(5., 3.2)); c *= mix(1., .62, smoothstep(.72, .8, peb));            // gravel
          c = mix(c, vec3(.10, .15, .08), smoothstep(${TREES - 5}., ${TREES + 1}., z + 3. * noise(p * .6)) * smoothstep(1.5, 3.5, abs(p.x - riverX(z)) - riverW(z) + 1.));
          c = mix(c, vec3(.55, .62, .68), smoothstep(30., 90., z) * .3);
          o = vec4(c, 0.);
          if (u_sharp > .5) o.a = smoothstep(.13, .19, g);                       // dry sand; wet sand belongs to the water canvas
        }
      }
      gl_FragColor = u_sharp > .5 ? vec4(o.rgb * o.a, o.a) : o;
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
  // m.x: 0 stone, 1 leaves and wood, 2 thatch, 3 stone wall, 4 tin and tile, 5 light. m.y: 0 dark at the foot .. 1 open to the sky
  const MESH_F = `
    precision highp float;
    varying vec3 vp, vn, vc; varying vec2 vm;
    uniform float u_sharp;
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
        a = u_sharp > .5 ? smoothstep(.0, .09, vp.y) : clamp(.1 + vp.y * .8, .1, .9);
      } else {
        if (vm.x > 4.5) { gl_FragColor = vec4(c, 1.); return; }
        if (vm.x > 3.5) c *= .78 + .2 * step(.5, fract(vp.x * 2.6)) + .25 * noise(vp.xy * vec2(3., 9.));
        else if (vm.x > 2.5) {                                               // laid stones, dark joints
          vec2 w = vp.xy * vec2(2.1, 2.7), b = floor(w); float m1 = 9., m2 = 9., id = 0.;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = b + vec2(float(i), float(j)); float d = length(w - g - .15 - .7 * vec2(hash(g), hash(g + 5.3)));
            if (d < m1) { m2 = m1; m1 = d; id = hash(g + 2.); } else m2 = min(m2, d);
          }
          c *= mix(.35, 1., smoothstep(.02, .16, m2 - m1)) * (.65 + .75 * id);
        } else if (vm.x > 1.5) c *= .55 + .6 * noise(vec2((vp.x + vp.z) * 16., vp.y * 2.2)) + .3 * noise(vec2((vp.x + vp.z) * 47., vp.y * 4.));
        else c *= .86 + .28 * noise(vp.xy * vec2(9., 17.));
        float d = vm.x > 1.5 ? max(dot(n, sun), 0.) : .5 + .5 * dot(n, sun);
        c *= (vec3(.42, .48, .52) + vec3(1.05, 1., .78) * d) * mix(.28, 1.1, vm.y);
        c = mix(c, vec3(.60, .70, .80), smoothstep(30., 130., vp.z) * .35);
      }
      gl_FragColor = u_sharp > .5 ? vec4(c * a, a) : vec4(c, a);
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
    uniform vec2 u_span, u_mid;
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
      vec3 rd = normalize(vec3(uv.x, uv.y - u_tilt, ${LENS}));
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
          refl = mix(refl, tr.rgb * .8, smoothstep(.93, 1., tr.a) * .85 * (1. - o) * smoothstep(.0, .06, depth));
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
        float foam = smoothstep(0., .05, f) * exp(-f * 5.2) * broke * zone * smoothstep(.18 + f * .5, .42 + f * .5, lace) * 1.3;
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

  function build(k, A, top, hutX, S0) {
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
      if (x > hutX - 8.6 * S0 && z > 36 - 3.4 * S0) continue;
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

    const v = (o, S) => (a, b, c) => [o.x + a * S, o.y + b * S, o.z + c * S];
    const box = (P, x0, y0, z0, x1, y1, z1, c, kind = 1, ao = 1) => {
      face([P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], [0, .25, -1], c, kind, ao);
      face([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], [0, 1, 0], c, kind, ao);
      face([P(x0, y0, z1), P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1)], [-1, .2, 0], c, kind, ao * .95);
      face([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], [1, .1, 0], c, kind, ao * .6);
    };
    const bar = (a, b, w, c, ao = 1) => {                                   // a straight timber between two points
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
      face([[a[0] - nx, a[1] - ny, a[2]], [a[0] + nx, a[1] + ny, a[2]], [b[0] + nx, b[1] + ny, b[2]], [b[0] - nx, b[1] - ny, b[2]]], [-.3, .4, -.85], c, 1, ao);
    };
    const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    // one slope of palm thatch: a base sheet, then rows of hanging leaf ends, eaves first
    const slope = (a, b, c, d, n, S, dense, dim) => {
      face([a, b, c, d], n, [.33 * dim, .29 * dim, .24 * dim], 2, .7);
      const rows = 19;
      for (let r = 0; r <= rows; r++) {
        const t = r / rows, L = lerp(a, d, t), M = lerp(b, c, t), W = Math.hypot(M[0] - L[0], M[2] - L[2]), k2 = Math.max(6, Math.round(W * dense));
        for (let i = 0; i <= k2; i++) {
          const p = lerp(L, M, (i + (R() - .5) * .8) / k2), w = W / k2 * mix(.6, 1.1, R()), l = S * mix(.35, 1.05, R() * R() + .1) * (r ? 1 : .6); p[1] += (R() - .5) * .22 * S;
          const down = lerp(a, d, Math.max(0, t - .1)), sx = (down[0] - L[0]), sz = (down[2] - L[2]), q = Math.hypot(sx, sz, .001), g = mix(.30, .50, R()) * dim;
          const ux = (b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1), uz = (b[2] - a[2]) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1);
          const out = r ? .62 : .1;
          face([[p[0] - ux * w, p[1] + .05, p[2] - uz * w - .05], [p[0] + ux * w, p[1] + .05, p[2] + uz * w - .05], [p[0] + sx / q * l * out + (R() - .5) * .1, p[1] - l * (r ? .74 : 1), p[2] + sz / q * l * out - .08]],
            n, [g, g * .91, g * .78], 2, [1, 1, .72]);
        }
      }
    };
    const thatch = (P, x0, x1, z0, z1, eave, top, hip, S, dense = 5, dim = 1) => {
      const m = (z0 + z1) / 2, A0 = P(x0, eave, z0), B0 = P(x1, eave, z0), C0 = P(x1, eave, z1), D0 = P(x0, eave, z1), e0 = P(x0 + hip, top, m), e1 = P(x1 - hip, top, m);
      slope(D0, A0, e0, e0, [-.75, .62, -.1], S, dense, dim * .95);
      slope(B0, C0, e1, e1, [.75, .62, -.1], S, dense, dim);
      slope(A0, B0, e1, e0, [-.1, .72, -.68], S, dense, dim);
      for (let i = 0; i < 26; i++) { const t = i / 25, p = lerp(e0, e1, t); face([[p[0] - .16 * S, p[1] - .18 * S, p[2] - .1], [p[0] + .16 * S, p[1] - .18 * S, p[2] - .1], [p[0] + (R() - .5) * .1, p[1] + S * mix(.08, .2, R()), p[2]]], [0, .8, -.6], [.5 * dim, .45 * dim, .37 * dim], 2, 1); }
    };
    // navy and white striped umbrella, as on the terrace
    const umbrella = (P, x, y, z, r) => {
      bar(P(x, y, z), P(x, y + 2.35, z), .035, [.12, .12, .14]);
      const sg = 8, rings = 7;
      for (let i = 0; i < sg; i++) for (let j = 0; j < rings; j++) {
        const a = i / sg * 6.283 + .2, b = (i + 1) / sg * 6.283 + .2, t0 = j / rings, t1 = (j + 1) / rings, h = (t) => y + 2.75 - .72 * t * (.75 + .25 * t);
        const q = (g, t) => P(x + Math.cos(g) * r * t, h(t), z + Math.sin(g) * r * t);
        if (Math.sin((a + b) / 2) > .55) continue;
        face([q(a, t0), q(b, t0), q(b, t1), q(a, t1)], [Math.cos((a + b) / 2) * .6, .7, Math.sin((a + b) / 2) * .6], j % 2 ? [.10, .15, .36] : [.86, .88, .92], 1, 1);
      }
    };

    const half = (TREES + 8) * (A + .1), edge = 46 * (A + .06);
    const inHut = (x) => x > hutX - 9 * S0 && x < hutX + 10 * S0;
    const inRiver = (x, z) => Math.abs(x - riverX(z)) < riverW(z) + 1.6;
    for (let row = 2; row >= 0; row--) {
      const z = TREES + 2 + row * 6;
      for (let x = -half; x < half; x += mix(2.2, 3.8, R())) {
        if (row === 0 && inRiver(x, z)) continue;              // the back rows close behind the river's bend
        crown(x, 2 + row * 1.3 + R() * 2.2, z + R() * 2, mix(1.9, 3.4, R()), mix(1.6, 2.9, R()), row === 0 ? 1 : .85);
      }
    }
    for (let x = -half; x < half; x += mix(1.8, 4.6, R())) {
      const z = TREES + R() * 9;
      if (!inRiver(x, z)) palm(x, z, mix(7, 12.5, R()), (R() - .5) * 1.5);
    }

    // the places along the beach, left of the river
    const end = top - 6.5, L0 = end - 27;                                    // the long open restaurant ends by the river
    (() => {
      const P = v({ x: 0, y: .25, z: 45.5 }, 1);
      const roofs = [[.60, .62, .64], [.50, .24, .17], [.78, .79, .78], [.74, .75, .74], [.48, .23, .17], [.70, .71, .70]];
      const w = 27 / 6;
      box(P, L0, 0, .8, end, 3, 4, [.055, .05, .05], 1, .8);                  // deep shade inside
      for (let i = 0; i < 6; i++) {
        const a = L0 + i * w, b = a + w, h = 3 + .16 * Math.sin(i * 2.3), up = h + .95;
        if (b < -edge) continue;
        face([P(a - .1, h - .15, -1.3), P(b + .1, h - .15, -1.3), P(b + .1, up, 3.2), P(a - .1, up, 3.2)], [0, .85, -.5], roofs[i], 4, 1);
        face([P(a - .1, h - .28, -1.31), P(b + .1, h - .28, -1.31), P(b + .1, h - .15, -1.31), P(a - .1, h - .15, -1.31)], [0, .1, -1], [.35, .33, .31], 1, .8);
        box(P, a + .1, 0, -1.1, a + .34, h - .2, -.9, [.80, .80, .77]);         // white posts
        for (let t = 0; t < 2; t++) {                                        // tables in the shade, a lamp over each
          const x = a + 1.4 + t * 1.8; box(P, x - .5, .95, -.4, x + .5, 1.03, .2, [.50, .36, .22]); box(P, x - .06, .2, -.2, x + .06, .95, -.1, [.3, .22, .15]);
          face([P(x - .09, 2.2, -.3), P(x, 2.1, -.3), P(x + .09, 2.2, -.3), P(x, 2.34, -.3)], [0, 0, -1], [1, .80, .45], 5, 1);
        }
      }
      for (let i = 0; i < 150; i++) {                                        // driftwood fence
        const x = L0 + R() * 27, h = mix(.5, 1.25, R()), g = mix(.22, .42, R());
        bar(P(x, -.2, -2.4), P(x + (R() - .5) * .7, h, -2.4), .05, [g, g * .9, g * .78]);
      }
      for (let i = 0; i < 26; i++) { const x = L0 + i * 1.04, y = mix(.3, .85, R()); bar(P(x, y, -2.45), P(x + mix(1.2, 2.4, R()), y + (R() - .5) * .3, -2.45), .06, [.36, .32, .27]); }
      for (let i = 0; i < 420; i++) stone(L0 + R() * 27.5, .3 + R() * .25, 42.6 - R() * 1.6, mix(.14, .3, R()), R() > .8);

      // stone sea wall, terrace and the houses above it
      const wl = Math.min(L0 - .3, -edge + 2) - 40, W1 = L0 - .5;
      face([P(wl, -.4, -3), P(W1, -.4, -3), P(W1, 2.5, -2.6), P(wl, 2.5, -2.6)], [0, .25, -1], [.40, .39, .38], 3, 1);
      face([P(wl, 2.5, -2.7), P(W1, 2.5, -2.7), P(W1, 2.68, -2.7), P(wl, 2.68, -2.7)], [0, .5, -1], [.66, .65, .62], 1, 1);
      face([P(wl, 2.68, -2.7), P(W1, 2.68, -2.7), P(W1, 2.75, 4), P(wl, 2.75, 4)], [0, 1, 0], [.20, .33, .13], 1, 1);
      const house = (x, w2, h, c, roof) => {
        box(P, x, 2.7, 1.5, x + w2, 2.7 + h, 4.5, c);
        for (let f = 0; f < Math.floor(h / 2.6); f++) for (let i = 0; i + 1.6 < w2; i += 1.7) box(P, x + .5 + i, 3.4 + f * 2.6, 1.44, x + 1.5 + i, 4.9 + f * 2.6, 1.46, [.10, .15, .19]);
        face([P(x - .4, 2.6 + h, .9), P(x + w2 + .4, 2.6 + h, .9), P(x + w2 + .4, 3.6 + h, 4.8), P(x - .4, 3.6 + h, 4.8)], [0, .85, -.5], roof, 4, 1);
      };
      house(W1 - 8, 6, 2.8, [.84, .83, .79], [.62, .64, .66]);
      house(W1 - 15.5, 4.2, 5.4, [.50, .46, .41], [.44, .55, .66]);
      house(W1 - 25, 7, 2.9, [.80, .76, .68], [.50, .25, .18]);
      [-3.2, -10.5, -18].forEach((d) => { bar(P(W1 + d, 2.7, -1), P(W1 + d, 4.6, -1), .06, [.35, .27, .2]); thatch(P, W1 + d - 1.5, W1 + d + 1.5, -2.2, .2, 4.5, 5.7, 1.4, 1, 4); });
      for (let x = L0 + 4.4; x < end; x += 9) palm(x + R(), 42.7, mix(4.6, 6.6, R()), (R() - .5));
      for (let x = W1 - 2; x > -edge - 3; x -= 6.5) palm(x, 46, mix(9, 12, R()), (R() - .5) * 1.4);
    })();

    // La Cajita: up on its timber deck, under the big palm roof
    (() => {
      const P = v({ x: hutX, y: .3, z: 36 }, S0), wood = [.40, .27, .17], trunk = [.27, .19, .13], pale = [.62, .44, .27];
      thatch(v({ x: hutX + 6.5 * S0, y: .3, z: 41 }, S0), -3.6, 3.6, -2.5, 2.5, 6.4, 10.3, 2.7, S0, 5, .8);       // the second roof behind
      box(P, -8, 0, -2.4, 9, 2.75, 4, [.075, .06, .05], 1, .8);                  // shade under the deck
      face([P(-8.1, -.4, -2.8), P(9.2, -.4, -2.8), P(9.2, 1.0, -2.6), P(-8.1, 1.0, -2.6)], [0, .25, -1], [.42, .41, .40], 3, 1);
      for (let i = 0; i <= 8; i++) { const x = -8 + i * 2.12; bar(P(x, .6, -3), P(x + .05, 2.8, -3), .13 * S0, trunk, .9); if (i < 8 && i % 2 === 0) bar(P(x, 1.3, -2.95), P(x + 2.1, 2.7, -2.95), .06 * S0, trunk, .7); }
      box(P, -8.3, 2.72, -3.4, 9.3, 3.0, 4, wood);                               // deck
      for (let x = -8.3; x < 9.3; x += .3) bar(P(x, 2.73, -3.42), P(x, 2.99, -3.42), .012 * S0, [.16, .10, .07]);
      // inside: warm wood, the bar at the back, shell lamps
      face([P(-1.6, 3, 2.6), P(9, 3, 2.6), P(9, 6.3, 2.6), P(-1.6, 6.3, 2.6)], [0, .2, -1], [.17, .105, .065], 1, 1);
      box(P, 3.4, 3, 1.6, 8, 4.15, 2.2, [.50, .33, .19]); box(P, 3.2, 4.12, 1.4, 8.2, 4.24, 2.2, pale);
      for (let i = 0; i < 12; i++) { const x = 3.9 + i * .34; box(P, x, 4.9, 2.3, x + .12, 4.9 + mix(.25, .5, R()), 2.4, [[.62, .20, .15], [.24, .42, .30], [.72, .56, .28]][i % 3]); }
      for (let i = 0; i < 5; i++) { const x = -.4 + i * 1.5; box(P, x - .5, 3.75, -.6, x + .5, 3.84, .3, pale); bar(P(x, 3, -.2), P(x, 3.75, -.2), .05 * S0, trunk); [-.75, .75].forEach((d) => box(P, x + d - .16, 3, -.3, x + d + .16, 3.95, 0, [.60, .55, .47])); }
      [[.8, 5.5], [3.9, 5.7], [7, 5.5]].forEach(([x, y]) => {
        for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const a = -.36 + i * .12, h = y - r * .16; face([P(x + a - .05, h, -.8), P(x + a + .05, h, -.8), P(x + a, h - .15, -.8)], [0, 0, -1], [1, mix(.62, .80, R()), .34], 5, 1); }
      });
      // big roof on tree-trunk posts, umbrellas on the open side
      [-1.7, 1.9, 5.5, 9].forEach((x) => bar(P(x, 3, -2.9), P(x + .08, 6.2, -2.7), .14 * S0, [.36, .25, .17]));
      thatch(P, -2.7, 10, -4.1, 4.2, 5.75, 9.9, 3.9, S0, 5.5);
      bar(P(-8, 3, -3.1), P(-7.95, 6.1, -3.1), .1 * S0, trunk);
      umbrella(P, -6.4, 3, -1.4, 1.65); umbrella(P, -3.9, 3, -.6, 1.55);
      // counter rail with crossed timbers and stools
      box(P, -8.3, 4.02, -3.75, 9.3, 4.13, -3.2, pale);
      for (let i = 0; i <= 11; i++) {
        const x = -8.2 + i * 1.588; bar(P(x, 3, -3.4), P(x, 4.05, -3.4), .06 * S0, wood);
        if (i < 11) { bar(P(x, 3.08, -3.38), P(x + 1.588, 3.98, -3.38), .032 * S0, wood); bar(P(x, 3.98, -3.39), P(x + 1.588, 3.08, -3.39), .032 * S0, wood); }
        if (i < 11 && i % 3 !== 2) { const c = x + .8; box(P, c - .2, 3.75, -2.9, c + .2, 3.82, -2.6, wood); box(P, c - .16, 3.82, -2.62, c + .16, 4.38, -2.58, [.47, .31, .18]); }
      }
      // string lights
      const hang = (a, b, sag, n) => { let q = null; for (let i = 0; i <= n; i++) { const t = i / n, p = lerp(P(...a), P(...b), t); p[1] -= sag * S0 * 4 * t * (1 - t); if (q) bar(q, p, .012, [.08, .08, .1]); q = p; if (i % 2) face([[p[0] - .05, p[1] - .06, p[2] - .02], [p[0], p[1] - .16, p[2] - .02], [p[0] + .05, p[1] - .06, p[2] - .02], [p[0], p[1], p[2] - .02]], [0, 0, -1], [1, .90, .62], 5, 1); } };
      hang([-7.95, 6.05, -3.2], [-2.5, 5.75, -4], .35, 18);
      // stairs down to the sand, and the green that grows under the deck
      for (let i = 0; i < 9; i++) box(P, -9.9 + i * .18, .1 + i * .32, -3 + i * .05, -8.3, .2 + i * .32, -2.4, wood);
      [[-5.6, 1.1, 1.9, 1.1], [-2.6, .8, 1.6, .95], [1.4, .9, 1.5, .9], [5.2, 1, 2, 1.15], [8.6, 1.3, 2, 1.4], [11, 1.5, 2, 1.6]].forEach(([x, y, rx, ry]) => { const q = P(x, y, -4); crown(q[0], q[1], q[2], rx * S0, ry * S0, 1); });
      const a = P(-9.6, 0, 1.5), b = P(11.2, 0, -2.6); palm(a[0], a[2], 10.5 * S0, -.9); palm(b[0], b[2], 9.6 * S0, .7);
      for (let i = 0; i < 260; i++) stone(hutX + mix(-9.5, 11, R()) * S0, .22 + R() * .22, 36 - 4.6 * S0 - R() * 1.6, mix(.13, .32, R()), R() > .75);
    })();
    flush();
    return chunks;
  }

  // ---------- drawing ----------
  const compile = (gl, type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  function link(gl, vs, fs, attrs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const U = {};
    ['u_span', 'u_mid', 'u_k', 'u_top', 'u_tilt', 'u_aspect', 'u_time', 'u_sharp'].forEach((n) => { U[n] = gl.getUniformLocation(p, n); });
    return { p, U };
  }

  // where things stand for this screen shape: on phones La Cajita moves in and the river passes on its left
  let plan = null;
  function layout(aspect) {
    if (plan && plan.aspect === aspect) return plan;
    const A = aspect / LENS, wide = ss(0.55, 1.35, aspect), k = Math.max(0.42, Math.min(1, aspect / 1.6));
    const S0 = mix(0.62, 0.92, wide), hutX = Math.min(24, 32 * A - 10.4 * S0);      // all of it in view
    plan = { aspect, A, k, S0, hutX, top: hutX - mix(8.6, 10.5, wide) * S0 - 2.4, tilt: 0.70 };
    return plan;
  }
  const uniforms = (gl, { p, U }, L, sharp) => {
    gl.useProgram(p);
    gl.uniform2f(U.u_span, L.A, 1 / LENS); gl.uniform2f(U.u_mid, 0, -L.tilt / LENS);
    gl.uniform1f(U.u_top, L.top); gl.uniform1f(U.u_tilt, L.tilt); gl.uniform1f(U.u_k, L.k);
    gl.uniform1f(U.u_aspect, L.aspect); gl.uniform1f(U.u_sharp, sharp ? 1 : 0);
  };

  // the still part, into whatever is bound now
  function painter(gl) {
    const land = link(gl, QUAD, LANDSCAPE, ['p']), mesh = link(gl, MESH_V, MESH_F, ['p', 'n', 'c', 'm']);
    if (!land || !mesh) return null;
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
    const full = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const paint = (L, sharp) => {
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      uniforms(gl, land, L, sharp); full();
      gl.enable(gl.DEPTH_TEST);
      uniforms(gl, mesh, L, sharp);
      for (let i = 1; i < 4; i++) gl.enableVertexAttribArray(i);
      if (!L.parts) L.parts = build(L.k, L.A, L.top, L.hutX, L.S0);
      L.parts.forEach(({ v, i }) => {
        const vb = gl.createBuffer(), ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STREAM_DRAW);
        [[3, 0], [3, 12], [3, 24], [2, 36]].forEach(([n, at], j) => gl.vertexAttribPointer(j, n, gl.FLOAT, false, 44, at));
        gl.drawElements(gl.TRIANGLES, i.length, gl.UNSIGNED_SHORT, 0);
        gl.deleteBuffer(vb); gl.deleteBuffer(ib);
      });
      for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
      gl.disable(gl.DEPTH_TEST);
    };
    return { full, paint };
  }

  window.LCShore = function LCShore(gl) {
    const pen = painter(gl), water = link(gl, QUAD, WATER, ['p']);
    if (!pen || !water) return null;
    let tex = null, made = '';
    return {
      size(w, h, aspect) {
        const L = layout(aspect), key = w + 'x' + h;
        if (key === made) return;
        made = key;
        if (!tex) tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer(), zb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, zb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zb);
        gl.viewport(0, 0, w, h);
        pen.paint(L, false);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(zb);
        uniforms(gl, water, L, false);
      },
      draw(time) {
        gl.useProgram(water.p);
        gl.uniform1f(water.U.u_time, time);
        pen.full();
      },
    };
  };

  // the still part on its own canvas at the screen's real pixels, edges smoothed; the 3D context is let go after
  window.LCShore.still = function still(canvas, cssW, cssH) {
    const dpr = Math.min(devicePixelRatio || 1, 3), fit = Math.min(1, Math.sqrt(6e6 / (cssW * cssH * dpr * dpr)));
    const w = Math.round(cssW * dpr * fit), h = Math.round(cssH * dpr * fit);
    if (canvas.width === w && canvas.height === h && canvas.dataset.done) return true;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const gl = c.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true });
    const pen = gl && painter(gl);
    if (!pen) return false;
    gl.viewport(0, 0, w, h);
    pen.paint(layout(cssW / Math.max(1, cssH)), true);
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(c, 0, 0);
    canvas.dataset.done = '1';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  };
})();
