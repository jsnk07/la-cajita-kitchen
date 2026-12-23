// La Cajita Kitchen · the shore
// The river mouth at El Zonte seen from the water: the restaurant on its raised deck, the river beside it,
// black sand, round stones, palms and hills. The still part is a picture made for this page (img/hero/shore.webp,
// clear where there is sky or water). Under it a canvas draws what moves: sky, river and surf, in the same
// light and seen from the same spot, so the water runs between the very same stones.
// It keeps El Zonte's own time: day, the golden hour round sunrise and sunset, and night with the lamps lit.
// To look at one on purpose, add ?sky=day, ?sky=gold or ?sky=night to the address.
// Used by ocean.js: LCShore(gl, img, onReady, onFail) -> { size(w, h, aspect), draw(time) }, LCShore.place(img, w, h).

(() => {
  // the picture's frame, in slopes from the eye: 1.36 to each side, from .25 above the horizon to .62 below
  const QX = 1.36, QT = 0.25, QB = -0.62, CAM = 9;
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // wide screens see the whole beach; phones look at the river and La Cajita
  function view(aspect) {
    const w = ss(0.55, 1.35, aspect);
    return { lens: Math.max(mix(1.1, 1.7, w), aspect / (QX - 0.02)), pan: mix(0.53, 0, w), rise: mix(0.72, 0.64, w) };
  }

  // how high the sun stands over El Zonte right now, in degrees
  function sunHeight(now = new Date()) {
    const LAT = 13.495, LON = -89.444, rad = Math.PI / 180;
    const d = now / 864e5 - 10957.5;                                  // days since noon, 1 Jan 2000
    const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const hour = (280.46062 + 360.98564737 * d + LON) * rad - ra;
    return Math.asin(Math.sin(LAT * rad) * Math.sin(dec) + Math.cos(LAT * rad) * Math.cos(dec) * Math.cos(hour)) / rad;
  }
  function skyNow() {
    const asked = /[?&]sky=(day|gold|night)\b/.exec(location.search);
    if (asked) return asked[1];
    const h = sunHeight();
    return h > 11 ? 'day' : h > -5 ? 'gold' : 'night';
  }
  // the light in each: horizon, zenith, cloud lit and shaded, where the sun or moon stands and its colour, shade, water's own colour
  const LIGHT = {
    day: { low: [.66, .75, .83], high: [.20, .36, .62], c1: [.95, .96, .98], c0: [.70, .75, .81], sun: [-.80, .60, -.42], sunC: [1.55, 1.42, 1.20], amb: [.42, .52, .66], glow: [1, 1, 1], night: 0 },
    gold: { low: [.98, .60, .36], high: [.25, .31, .50], c1: [1.05, .62, .42], c0: [.42, .36, .46], sun: [-.91, .19, -.36], sunC: [1.15, .66, .36], amb: [.34, .33, .42], glow: [.62, .60, .66], night: .25 },
    night: { low: [.040, .062, .115], high: [.007, .012, .032], c1: [.060, .078, .125], c0: [.022, .030, .055], sun: [-.55, .72, -.42], sunC: [.20, .26, .37], amb: [.040, .060, .110], glow: [.075, .095, .15], night: 1 },
  };

  const WATER = `
    precision highp float;
    varying vec2 v;
    uniform sampler2D u_bed, u_waves, u_foam;
    uniform float u_aspect, u_time, u_lens, u_pan, u_rise, u_night;
    uniform vec3 u_low, u_high, u_c1, u_c0, u_sun, u_sunC, u_amb, u_glow;

    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
    }
    // the lie of the land under the picture
    float riverX(float z) {
      return mix(-4., 9.8, pow(smoothstep(15., 48., z), 1.25)) + 2.4 * sin(z * .19 + 1.2) * (1. - smoothstep(34., 48., z)) + .5 * sin(z * .55);
    }
    float riverW(float z) { return 2.2 + smoothstep(38., 50., z) + 5.5 * (1. - smoothstep(18., 33., z)); }
    float coastZ(float x) { return 20.5 + 1.1 * sin(x * .16 + .6) + .5 * sin(x * .43); }
    float ground(vec2 p) {
      float up = p.y - coastZ(p.x), side = abs(p.x - riverX(p.y)) - riverW(p.y);
      float g = up > 0. ? .03 + .011 * min(up, 19.) : max(up * .05, -.7) + .03;
      g += (noise(p * vec2(.35, .5)) - .5) * .09 + (noise(p * 1.7) - .5) * .025;
      float bar = smoothstep(.5, .72, noise(vec2((p.x - riverX(p.y)) * .75, p.y * .22 + 3.))) * (1. - smoothstep(30., 38., p.y));
      return g - .4 * (1. - smoothstep(-.9, .5, side)) * (1. - bar * .95) * smoothstep(-5., 1., up);
    }

    vec4 pic(vec2 q) { return texture2D(u_bed, vec2(q.x / ${(2 * QX).toFixed(2)} + .5, (q.y - (${QB})) / ${(QT - QB).toFixed(2)})); }
    vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
    vec3 film(vec3 x) { x *= 1.35; return pow(clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); }

    vec3 sky(vec3 rd) {
      float y = max(rd.y, 0.);
      vec3 c = mix(u_low, u_high, 1. - exp(-y * mix(3.2, 5., u_night))) * .95;
      if (u_night > .5) { vec2 k = rd.xy / rd.z * 190., b = floor(k); float r = hash(b); c += vec3(.9, .95, 1.) * step(.985, r) * smoothstep(.32, .0, length(fract(k) - .5)) * (.25 + .75 * hash(b + 3.)) * (.75 + .25 * sin(u_time * 2. + r * 900.)) * smoothstep(.0, .12, rd.y); }
      vec2 p = rd.xz / (y + .22) * 1.1 + vec2(u_time * .008, 0.);
      float d = 0., a = .5;
      for (int i = 0; i < 5; i++) { d += a * noise(p); p = p * 2.1 + 5.3; a *= .5; }
      return mix(c, mix(u_c1, u_c0, smoothstep(.55, .8, d)), smoothstep(.42, .66, d) * .85);
    }
    // slope (xy) and height (z) of the sea: one simulated patch, laid over itself at four sizes
    vec3 wave(vec2 p, float s, vec2 dir, float sp) {
      vec3 w = texture2D(u_waves, p / s - dir * u_time * sp / s).rgb * 2. - 1.;
      return w;
    }

    void main() {
      float t = u_time;
      vec2 q = vec2(u_pan + v.x * u_aspect / u_lens, (v.y - u_rise) / u_lens);
      vec3 rd = normalize(vec3(q, 1.));
      vec4 st = pic(q);
      if (q.y > -.147) {
        vec3 c = film(sky(rd));
        gl_FragColor = vec4(q.y > -.01 ? mix(c, st.rgb, st.a) : st.rgb, 1.);
        return;
      }
      float z = ${CAM}. / -q.y;
      vec2 p = vec2(q.x * z, z);
      vec3 sun = normalize(u_sun), sunC = u_sunC, amb = u_amb;
      float off = coastZ(p.x) - z, g = ground(p);
      float o = smoothstep(-1.5, 5., off);                         // 0 in the river .. 1 out at sea
      float rx = riverX(z), rw = riverW(z), lat = (p.x - rx) / rw;
      float cur = smoothstep(1.4, .7, abs(lat)) * smoothstep(6., -1., off);

      // ---- surface
      vec2 toShore = vec2(.12, 1.);
      vec3 a = wave(p, 17., toShore, 1.5), b = wave(p.yx + 3.7, 7.3, vec2(.9, .3), .9), c1 = wave(p * mat2(.8, .6, -.6, .8), 2.9, vec2(.2, .8), .55);
      vec2 sl = a.xy * .40 + b.yx * .30 + c1.xy * .30;
      float h = a.z * .6 + b.z * .3;
      vec2 rp = vec2((p.x - rx) * 1.0, z * .62);
      vec3 r1 = wave(rp, 4.3, vec2(.05, -1.), 1.15), r2 = wave(rp.yx + 1.3, 2.1, vec2(-1., .1), 1.7);
      vec2 rs = (r1.xy * .13 + r2.yx * .11) * (.35 + cur);
      sl = mix(rs, sl, o);

      // ---- breakers: lines that roll in, rear up, and leave torn foam behind
      float bend = 1.3 * sin(p.x * .11 + t * .04) + 2.6 * (noise(vec2(p.x * .13, 3.)) - .5) + .9 * (noise(vec2(p.x * .55, t * .2)) - .5) + 1.1 * (texture2D(u_foam, p * .09 + vec2(0., t * .012), 3.).b - .5);
      float ph = (off + bend) / 6.4 + t * .155, f = fract(ph), id = floor(ph);
      float broke = smoothstep(.22, .62, noise(vec2(p.x * .085 + id * 5.7, id * 3.1)) + .42 * smoothstep(9., 1., off));
      float zone = smoothstep(-1.2, 1.2, off), reach = smoothstep(17., 8., off);
      float back = f * 6.4, ahead = (1. - f) * 6.4;                    // metres behind / in front of a line
      float size = zone * (.35 + .65 * reach) * mix(.35, 1., smoothstep(0., 6., off));
      float lip = exp(-ahead * ahead * 5.) + exp(-back * back * 1.1) * step(back, 5.);
      float rough = texture2D(u_foam, p * .11 + vec2(0., t * .03)).r;
      sl.y += size * (-.85 * exp(-ahead * ahead * 6.) + .20 * exp(-back * 1.3)) * (.7 + .6 * rough);
      vec3 n = normalize(vec3(-sl.x, 1., -sl.y));

      // ---- how high the water stands on the sand
      float run = sin(t * .62 + 3. * noise(vec2(p.x * .13, t * .07)) + p.x * .05);
      float near = smoothstep(-9., 0., off);
      float lvl = (.035 + .05 * run) * near - .02 * (1. - near) + (r1.z * .012 + (rough - .5) * .018);
      float depth = lvl - g;

      // ---- the bed through the water, and the land where it is only wet
      vec3 dry = st.rgb;
      vec3 bed = lin(pic(q + sl * vec2(.10, .05) * clamp(depth * 5., 0., 1.) / (1. + z * .05)).rgb);
      vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
      vec3 refl = sky(rr);
      if (z < 48.) {                                                     // trees and roofs mirrored
        float s = (48. - z) / max(rr.z, .12);
        vec2 m = vec2(p.x + rr.x * s, rr.y * s - ${CAM}.) / 48.;
        vec4 tr = pic(m);
        refl = mix(refl, mix(vec3(dot(lin(tr.rgb), vec3(.33))), lin(tr.rgb), .55 + .45 * u_night) * (.75 + 1.6 * u_night * u_night), mix(.72, 1., u_night) * tr.a * step(-.19, m.y) * step(m.y, .24) * smoothstep(mix(9., 20., u_night), -3., off));
      }
      refl = mix(refl, vec3(.040, .055, .040) * u_glow, smoothstep(41., 50., z) * .8);          // up under the trees
      float cosv = max(dot(n, -rd), 0.), fr = .02 + .98 * pow(1. - cosv, 5.);
      fr = mix(fr, min(1., fr * 1.5 + .03), 1. - o) * (1. - .75 * size * exp(-ahead * ahead * 5.));

      float dep = max(depth, 0.) / max(-rd.y, .25);
      vec3 clear = exp(-dep * mix(vec3(1.7, .85, .75), vec3(4.2, 2.2, 1.7), o));
      vec3 lit = u_glow * (.55 + .45 * max(dot(n, sun), 0.) / .6);
      vec3 glow = mix(vec3(.048, .088, .092), mix(vec3(.040, .100, .105), vec3(.012, .046, .070), smoothstep(1., 11., off)), o) * lit;
      float thin = size * exp(-ahead * ahead * 7.);                       // light through the rearing face
      glow += vec3(.02, .16, .15) * thin * .75 * u_glow;
      vec3 w = bed * vec3(.95, 1.02, 1.0) * clear + glow * (1. - clear);
      w = mix(w, refl, fr);
      w += sunC * pow(max(dot(rr, sun), 0.), 140.) * 1.2;

      // ---- foam
      vec2 fp = p + sl * .25 + vec2(0., -t * .28) * o;
      float laceA = texture2D(u_foam, fp / 8.5).b, laceB = texture2D(u_foam, fp.yx / 3.9 + .37).b, bub = texture2D(u_foam, fp / 1.35).g;
      float lace = laceA * .58 + laceB * .36 + bub * .22 - .08;
      float D = broke * size * (.98 * exp(-back * 1.25) + .46 * exp(-back * .34) * (.4 + 1.1 * rough));       // dense at the line, torn further back
      D += .20 * zone * reach * smoothstep(.45, .9, rough);
      D += .55 * thin * broke * smoothstep(.45, .7, rough);
      float edge = smoothstep(.030, .004, abs(depth - .010)) * near;                       // the lace edge of each wash
      D = max(D, edge * (.45 + .4 * rough));
      vec2 px = vec2(.20, 0.) / z;
      float rock = max(max(pic(q + px).a, pic(q - px).a), pic(q - px.yx).a);
      D = max(D, smoothstep(.62, .95, rock) * mix(.34 * cur, .62 * zone, o) * (.4 + rough));  // white water round the stones
      float riff = texture2D(u_foam, vec2((p.x - rx) / 5., z / 13. + t * .085)).b;
      D = max(D, cur * (1. - o) * smoothstep(.66, 1., riff) * .5 * smoothstep(.3, .7, rough));
      D *= smoothstep(-.004, .012, depth);
      float cover = smoothstep(1. - D, 1. - D + .42, lace) * smoothstep(0., .08, D);
      float thick = smoothstep(.55, 1.2, D);
      vec3 fc = (sunC * (.45 + .55 * max(dot(normalize(n + vec3(bub - .5, 0., laceB - .5) * .9), sun), 0.)) + amb * .62) * (.30 + .46 * bub + .20 * thick);
      w = mix(w, fc, clamp(cover * (.62 + .38 * thick), 0., .96));

      // ---- wet sand shines
      float damp = smoothstep(-.085, -.005, depth);
      vec3 land = lin(dry) * mix(1., .55, damp);
      vec3 flatR = reflect(rd, vec3(0., 1., 0.));
      land = mix(land, sky(flatR), damp * (.03 + .97 * pow(1. - flatR.y, 5.)) * .8);

      vec3 col = film(mix(land, w, smoothstep(-.003, .010, depth)));
      col = mix(dry, col, step(z, 61.) * smoothstep(-.12, -.08, depth));
      gl_FragColor = vec4(col, 1.);
    }`;

  window.LCShore = function LCShore(gl, img, ready, failed = () => {}) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main() { v = p; gl_Position = vec4(p, 0., 1.); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, WATER));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const U = (n) => gl.getUniformLocation(p, n), time = U('u_time');
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    let sky = skyNow();
    const texs = [], load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const upload = (i, repeat, x = gl.createTexture()) => {
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !repeat);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repeat ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (repeat) {
        gl.generateMipmap(gl.TEXTURE_2D);
        const an = gl.getExtension('EXT_texture_filter_anisotropic');
        if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      if (!texs.includes(x)) texs.push(x);
    };
    const small = Math.min(innerWidth, innerHeight) < 720 && devicePixelRatio < 2.5;
    const picture = (k) => `img/hero/shore-${k}${small ? '-m' : ''}.webp`, under = (k) => load(`img/hero/bed-${k}.webp`);
    const light = () => {
      const l = LIGHT[sky];
      gl.useProgram(p);
      [['u_low', 'low'], ['u_high', 'high'], ['u_c1', 'c1'], ['u_c0', 'c0'], ['u_sun', 'sun'], ['u_sunC', 'sunC'], ['u_amb', 'amb'], ['u_glow', 'glow']].forEach(([u, k]) => gl.uniform3fv(U(u), l[k]));
      gl.uniform1f(U('u_night'), l.night);
    };
    img.src = picture(sky);
    Promise.all([under(sky), load('img/hero/waves.webp'), load('img/hero/foam.webp'), img.decode()])
      .then(([bed, waves, foam]) => { if (gl.isContextLost()) return; upload(bed, false); upload(waves, true); upload(foam, true); light(); ready(); })
      .catch(failed);              // no pictures: the open sea stays

    // a page left open follows the sun
    setInterval(() => {
      const next = skyNow();
      if (next === sky || texs.length < 3 || document.hidden) return;
      Promise.all([under(next), load(picture(next))]).then(([bed, still]) => {
        if (gl.isContextLost()) return;
        sky = next;
        img.src = still.src;
        upload(bed, false, texs[0]); light();
      }).catch(() => {});
    }, 60000);

    return {
      tint: { day: [1, 1, 1], gold: [1.04, .74, .60], night: [.09, .13, .24] }[sky],      // for the entrance wave
      size(w, h, aspect) {
        const V = view(aspect);
        gl.useProgram(p);
        gl.uniform1f(U('u_aspect'), aspect); gl.uniform1f(U('u_lens'), V.lens); gl.uniform1f(U('u_pan'), V.pan); gl.uniform1f(U('u_rise'), V.rise);
        ['u_bed', 'u_waves', 'u_foam'].forEach((n, i) => gl.uniform1i(U(n), i));
      },
      draw(t) {
        gl.useProgram(p);
        gl.uniform1f(time, t);
        texs.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  };

  // lay the picture exactly over the canvas
  window.LCShore.place = function place(img, w, h) {
    const { lens, pan, rise } = view(w / Math.max(1, h)), u = h / 2 * lens;
    img.style.width = 2 * QX * u + 'px';
    img.style.height = (QT - QB) * u + 'px';
    img.style.left = w / 2 - (QX + pan) * u + 'px';
    img.style.top = h / 2 * (1 - rise) - QT * u + 'px';
  };
})();
