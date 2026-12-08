// La Cajita Kitchen · entrance: a wave swells, pitches and breaks, its whitewater floods
// the screen, the logo draws itself on the foam, then the water pulls back to show the hero.
// Plays once per browser session. Add ?intro to the URL to see it again.

(() => {
  const root = document.documentElement;
  if (!root.classList.contains('intro-running')) return;

  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.append(n);
    return n;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const sineInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const rand = (a, b) => a + Math.random() * (b - a);
  const cubic = (a, b, c, d, u) => {
    const v = 1 - u;
    return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
  };

  const C = {
    sky: '#0b1748', blue: '#14287e', tint: '#5a6bbd', crest: '#2b3f9e', white: '#ffffff',
  };

  // Seconds. The break itself (pitch → impact) takes about 0.75s.
  const T = { swell: 0.55, pitch: 0.42, impact: 1.17, cover: 1.8, logo: 1.85, exit: 3.15, end: 3.95 };

  const W = innerWidth;
  const H = innerHeight;
  const S = Math.min(W, H * 1.5);
  const big = Math.hypot(W, H);

  // ---------- Scene ----------
  const wrap = document.createElement('div');
  wrap.className = 'intro';
  wrap.setAttribute('aria-hidden', 'true');
  const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
  wrap.append(svg);
  const defs = make('defs', {}, svg);

  const g1 = make('linearGradient', { id: 'iw-body', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  make('stop', { offset: 0, 'stop-color': C.crest }, g1);
  make('stop', { offset: 0.35, 'stop-color': C.blue }, g1);
  make('stop', { offset: 1, 'stop-color': C.sky }, g1);
  const g2 = make('linearGradient', { id: 'iw-lip', x1: 1, y1: 0, x2: 0, y2: 1 }, defs);
  make('stop', { offset: 0, 'stop-color': C.crest }, g2);
  make('stop', { offset: 1, 'stop-color': C.tint }, g2);

  const goo = make('filter', { id: 'iw-goo', filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
  make('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: Math.max(6, S * 0.011) }, goo);
  make('feColorMatrix', { values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10' }, goo);

  const clip = make('clipPath', { id: 'iw-clip' }, defs);
  const clipPath = make('path', { d: `M0 0H${W}V${H}H0Z` }, clip);

  const all = make('g', { 'clip-path': 'url(#iw-clip)' }, svg);
  make('rect', { width: W, height: H, fill: C.sky }, all);
  const back = make('path', { fill: C.blue, opacity: 0.55 }, all);
  const body = make('path', { fill: 'url(#iw-body)' }, all);
  const lip = make('path', { fill: 'url(#iw-lip)' }, all);
  const shine = make('path', {
    fill: 'none', stroke: C.white, 'stroke-width': Math.max(2, S * 0.0035), 'stroke-linecap': 'round', opacity: 0,
  }, all);
  const foamG = make('g', { filter: 'url(#iw-goo)', fill: C.white }, all);
  const sprayG = make('g', { fill: C.white }, all);
  const cover = make('rect', { width: W, height: H, fill: C.white, opacity: 0 }, all);

  // Logo on the foam
  const size = clamp(Math.min(W, H) * 0.34, 150, 270);
  const logoG = make('g', {}, all);
  const logo = make('svg', {
    x: (W - size) / 2, y: H / 2 - size * 0.66, width: size, height: size, viewBox: '14 22 334 334', overflow: 'visible',
  }, logoG);
  const fill = make('g', { class: 'intro-fill' }, logo);
  const draw = make('g', { class: 'intro-draw' }, logo);
  const word = make('text', {
    class: 'intro-word', x: W / 2, y: H / 2 + size * 0.5, 'text-anchor': 'middle',
    'font-size': clamp(S * 0.045, 26, 44),
  }, logoG);
  word.textContent = 'La Cajita Kitchen';

  fetch('img/logo.svg')
    .then((r) => (r.ok ? r.text() : Promise.reject()))
    .then((txt) => {
      const d = txt.match(/ d="([^"]+)"/)[1];
      make('path', { d, 'fill-rule': 'evenodd' }, fill);
      d.split(/(?=M)/).forEach((sub, i) => {
        const p = make('path', { d: sub, pathLength: 1 }, draw);
        p.style.setProperty('--d', `${(i % 12) * 0.035}s`);
      });
    })
    .catch(() => make('use', { href: 'img/logo.svg#mark' }, fill));

  // Foam along the curling lip, then the explosion at impact, plus loose spray.
  const lipFoam = Array.from({ length: 16 }, (_, i) => ({ u: 0.18 + (i / 15) * 0.82, j: rand(0.6, 1.25), el: make('circle', {}, foamG) }));
  const burst = [];
  const spray = [];
  let burstMade = false;

  function makeBurst(tx, ty, th) {
    burstMade = true;
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * rand(0.62, 1.55);
      const sp = S * rand(0.35, 1.25);
      burst.push({
        x: tx + rand(-th, th), y: ty + rand(-th * 0.5, th * 0.3),
        vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a)) * sp * 0.8,
        r0: th * rand(0.4, 1.1), rg: big * rand(0.1, 0.24),
        el: make('circle', {}, foamG),
      });
    }
    // A few big surges guarantee the whitewater covers every corner.
    [[0.1, 0.7], [0.5, 0.45], [0.9, 0.6], [0.3, 0.15], [0.75, 0.1]].forEach(([fx, fy]) => {
      burst.push({ x: tx, y: ty, vx: (W * fx - tx) / 0.7, vy: (H * fy - ty) / 0.7, r0: th, rg: big * 0.42, el: make('circle', {}, foamG) });
    });
    for (let i = 0; i < 34; i++) {
      spray.push({
        x: tx + rand(-th, th), y: ty, vx: -S * rand(0.2, 1.1), vy: -S * rand(0.5, 1.35),
        r: rand(1.5, 5), el: make('circle', { r: 0 }, sprayG),
      });
    }
  }

  // ---------- One frame of the whole sequence, as a pure function of time ----------
  let lastTip = [W * 0.3, H * 0.6, 20];
  let logoOn = false;
  let exiting = false;

  function frame(t) {
    const sw = easeOut(clamp(t / T.swell));
    const p = sineInOut(clamp((t - T.pitch) / (T.impact - T.pitch)));
    const y0 = H * (1 - 0.36 * sw);
    const A = Math.min(H * 0.34, S * 0.55) * sw * (0.8 + 0.2 * p);
    const fw = S * 0.32;
    const xc = W * 0.8 - W * 0.16 * p;
    const th = Math.max(12, A * 0.16);
    const L = fw * 1.3 * p;
    const D = Math.max(0, A - th * 0.5) * Math.pow(p, 1.35);
    const cy = y0 - A;
    const tx = xc - L;
    const ty = cy + D;
    const ux = xc + th * 0.35;
    const uy = cy + th * 0.95;
    const fx = xc - fw;

    if (t < T.cover + 0.1) {
      // swell line behind the wave
      let b = `M0 ${H}`;
      for (let x = 0; x <= W + 40; x += W / 14) b += `L${x} ${y0 - A * 0.28 + Math.sin(x * 0.009 - t * 2.4) * 8 * sw}`;
      back.setAttribute('d', `${b}L${W + 40} ${H}Z`);

      // wave body: trough → concave face → crest → back slope
      let d = `M0 ${H}L0 ${y0}`;
      for (let x = W / 16; x < fx; x += W / 16) d += `L${x} ${y0 + Math.sin(x * 0.012 + t * 4) * 5 * sw}`;
      d += `L${fx} ${y0}`;
      d += `C${xc - fw * 0.35} ${y0} ${xc - th * 0.3} ${y0 - A * 0.45} ${ux} ${uy}`;
      d += `C${xc + th * 0.9} ${cy + th * 0.35} ${xc + th * 0.5} ${cy} ${xc} ${cy}`;
      d += `C${xc + fw * 0.45} ${cy - A * 0.02} ${xc + fw * 0.85} ${y0 - A * 0.5} ${W + 60} ${y0 - A * 0.32 + Math.sin(t * 3) * 4}`;
      d += `L${W + 60} ${H}Z`;
      body.setAttribute('d', d);

      // light running up the face
      shine.setAttribute('d', `M${fx + fw * 0.2} ${y0 - A * 0.06}C${xc - fw * 0.15} ${y0 - A * 0.18} ${xc - th * 0.2} ${y0 - A * 0.55} ${xc + th * 0.05} ${uy + th * 0.7}`);
      shine.setAttribute('opacity', (0.45 * sw).toFixed(3));

      // the lip, thrown forward and curling down into the trough
      const o1x = xc - L * 0.3;
      const o1y = cy - A * 0.22 * Math.sin(Math.PI * Math.min(1, p * 1.2));
      const o2x = tx + L * 0.08;
      const o2y = ty - D * 0.8 - th * 0.3;
      if (p > 0.002) {
        lip.setAttribute('d', `M${xc + th * 0.2} ${cy}C${o1x} ${o1y} ${o2x} ${o2y} ${tx} ${ty}C${tx + th * 0.9} ${ty - D * 0.5} ${xc - L * 0.25} ${cy + th * 1.05} ${ux} ${uy}Z`);
      } else {
        lip.setAttribute('d', '');
      }

      // whitewater feathering off the lip
      const froth = clamp((t - T.pitch) / 0.25) * (t < T.impact ? 1 : 1 - clamp((t - T.impact) / 0.4));
      lipFoam.forEach((f) => {
        const x = cubic(xc, o1x, o2x, tx, f.u);
        const y = cubic(cy, o1y, o2y, ty, f.u);
        f.el.setAttribute('cx', x);
        f.el.setAttribute('cy', y - th * 0.15);
        f.el.setAttribute('r', Math.max(0, th * 0.42 * f.j * froth * (0.4 + f.u)));
      });
      lastTip = [tx, ty, th];
    }

    // impact
    if (t >= T.impact && !burstMade) makeBurst(...lastTip);
    if (burstMade && t < T.cover + 0.1) {
      const k = t - T.impact;
      const e = easeOut(clamp(k / 0.68));
      burst.forEach((b) => {
        b.el.setAttribute('cx', b.x + b.vx * 0.7 * e);
        b.el.setAttribute('cy', b.y + b.vy * 0.7 * e);
        b.el.setAttribute('r', b.r0 + b.rg * e);
      });
      spray.forEach((s) => {
        s.el.setAttribute('cx', s.x + s.vx * k);
        s.el.setAttribute('cy', s.y + s.vy * k + 0.5 * S * 2.4 * k * k);
        s.el.setAttribute('r', s.r * (1 - clamp(k / 0.8)));
      });
    }

    cover.setAttribute('opacity', clamp((t - (T.cover - 0.3)) / 0.3).toFixed(3));
    if (t >= T.cover + 0.1 && back.style.display !== 'none') {
      [back, body, lip, shine, foamG, sprayG].forEach((n) => { n.style.display = 'none'; });
    }

    if (t >= T.logo && !logoOn) {
      logoOn = true;
      [fill, draw, word].forEach((n) => n.classList.add('on'));
    }

    // the water pulls back, uncovering the hero from the top down
    if (t >= T.exit) {
      if (!exiting) {
        exiting = true;
        wrap.classList.add('leaving');
        root.classList.remove('intro-running'); // hero animations start under the receding water
      }
      const e = easeInOut(clamp((t - T.exit) / (T.end - T.exit)));
      // only the water below this wavy edge stays; the edge drains from the top to below the screen
      const edge = -110 + e * (H + 230);
      const amp = 10 + 26 * Math.sin(Math.PI * e);
      let c = `M0 ${H + 200}L${W} ${H + 200}`;
      for (let x = W; x >= 0; x -= W / 24) c += `L${x} ${edge + Math.sin(x * 0.011 + t * 6) * amp + Math.sin(x * 0.027 - t * 4) * amp * 0.35}`;
      clipPath.setAttribute('d', `${c}Z`);
      logoG.setAttribute('transform', `translate(0 ${e * H * 0.18})`);
      logoG.setAttribute('opacity', (1 - clamp(e * 1.6)).toFixed(3));
    }
  }

  // ---------- Clock ----------
  let start = 0;
  function loop(now) {
    if (!start) start = now;
    const t = (now - start) / 1000;
    frame(t);
    if (t < T.end) requestAnimationFrame(loop);
    else finish();
  }

  function finish() {
    root.classList.remove('intro-running');
    wrap.remove();
  }

  function skip() {
    const t = (performance.now() - start) / 1000;
    if (start && t < T.exit) start = performance.now() - T.exit * 1000;
  }
  wrap.addEventListener('pointerdown', skip);
  addEventListener('keydown', skip, { once: true });
  addEventListener('wheel', skip, { once: true, passive: true });

  document.body.append(wrap);
  root.classList.add('intro-mounted');
  try { sessionStorage.setItem('lck-intro', '1'); } catch (e) { /* private mode */ }
  requestAnimationFrame(loop);
})();
