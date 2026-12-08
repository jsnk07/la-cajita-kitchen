// La Cajita Express · the ride
// Any link to #express sends a surfer across the screen on a wave; the page scrolls
// under the wave and the surfer drops you at the La Cajita Express section.
// Scrolling down into the section by hand sends a smaller wave and surfer across too.
// Drawn in the same line style as the logo. Falls back to a plain jump with reduced motion.

(() => {
  const target = document.getElementById('express');
  if (!target) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.append(n);
    return n;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  let riding = false;
  let armed = true; // a passing ride plays once each time you scroll down into the section

  function ride(carry = true) {
    if (riding) return;
    riding = true;
    const W = innerWidth;
    const H = innerHeight;
    const S = Math.min(W, H);

    const svg = make('svg', { class: 'ride', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const defs = make('defs', {}, svg);
    const g = make('linearGradient', { id: 'ride-water', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    make('stop', { offset: 0, 'stop-color': '#5a6bbd', 'stop-opacity': 0.92 }, g);
    make('stop', { offset: 0.45, 'stop-color': '#14287e', 'stop-opacity': 0.95 }, g);
    make('stop', { offset: 1, 'stop-color': '#0b1748', 'stop-opacity': 0.98 }, g);

    const water = make('path', { fill: 'url(#ride-water)' }, svg);
    const foam = make('path', { fill: 'none', stroke: '#fff', 'stroke-width': Math.max(3, S * 0.006), 'stroke-linecap': 'round', opacity: 0.9 }, svg);
    const foam2 = make('path', { fill: 'none', stroke: '#fff', 'stroke-width': Math.max(2, S * 0.003), 'stroke-linecap': 'round', opacity: 0.55 }, svg);

    // surfer: blue outline under white line art, like the logo reversed out of the wave
    const surfer = make('g', {}, svg);
    const scale = clamp(S / 420, 0.75, 1.6);
    const parts = 'M-16 38 L-20 22 L-6 8 M18 36 L22 20 L8 6 M1 7 L-4 -22 M-3 -18 L-26 -10 L-42 -2 M-3 -18 L18 -26 L36 -20';
    const board = 'M-56 44 Q0 30 58 38 Q10 52 -56 44Z';
    make('path', { d: board, fill: '#fff', stroke: '#14287e', 'stroke-width': 3, 'stroke-linejoin': 'round' }, surfer);
    make('path', { d: 'M-40 43 Q2 36 46 39', fill: 'none', stroke: '#14287e', 'stroke-width': 1.6, opacity: 0.6 }, surfer);
    make('path', { d: parts, fill: 'none', stroke: '#14287e', 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, surfer);
    make('path', { d: parts, fill: 'none', stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, surfer);
    make('circle', { cx: -2, cy: -33, r: 9, fill: '#14287e' }, surfer);
    make('circle', { cx: -2, cy: -33, r: 6, fill: '#fff' }, surfer);

    document.body.append(svg);

    const startY = scrollY;
    const endY = target.getBoundingClientRect().top + scrollY - 12;
    const D = Number(document.documentElement.dataset.rideMs || (carry ? 2100 : 1700));
    const swell = carry ? 1 : 0.62; // a passing wave is lower than the one that carries you
    let t0 = 0;
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    // crest profile: a steep peak at px that curls forward (to the right)
    const crest = (x, px, top, base, reach) => {
      const d = x - px;
      if (d > 0) return base - (base - top) * Math.exp(-((d / (reach * 0.35)) ** 2));     // steep face ahead
      return base - (base - top) * Math.exp(-((d / (reach * 1.4)) ** 2));                 // long back slope
    };

    function frame(now) {
      if (!t0) t0 = now;
      const p = clamp((now - t0) / D);

      // the swell rises, runs across, then settles away
      const rise = easeOut(clamp(p / 0.22));
      const fall = easeInOut(clamp((p - 0.78) / 0.22));
      const base = H - (H * 0.5 * swell) * rise + (H * 0.62) * fall;
      const top = base - H * 0.32 * swell * rise;
      const px = -W * 0.25 + W * 1.45 * easeInOut(clamp(p / 0.92));
      const reach = Math.max(W, H) * 0.32;
      const tt = now / 1000;

      let d = `M-20 ${H + 20}`;
      let f = '';
      let f2 = '';
      for (let x = -20; x <= W + 20; x += 12) {
        const y = crest(x, px, top, base, reach) + Math.sin(x * 0.018 + tt * 5) * 4;
        d += `L${x} ${y}`;
        f += `${f ? 'L' : 'M'}${x} ${y}`;
        f2 += `${f2 ? 'L' : 'M'}${x} ${y + 16 + Math.sin(x * 0.03 - tt * 6) * 5}`;
      }
      // lip pitching forward off the peak
      const lipX = px + reach * 0.22;
      d += `L${W + 20} ${H + 20}Z`;
      water.setAttribute('d', d);
      foam.setAttribute('d', `${f}M${px} ${top}Q${lipX} ${top - 10} ${lipX + reach * 0.08} ${top + reach * 0.18}`);
      foam2.setAttribute('d', f2);

      // the surfer rides the face just ahead of the peak, carving up and down
      const carve = Math.sin(p * Math.PI * 3) * 0.35;
      const sx = px + reach * (0.12 + 0.06 * carve);
      const sy = crest(sx, px, top, base, reach) - 30 * scale;
      const tilt = -12 + carve * 22;
      surfer.setAttribute('transform', `translate(${sx} ${sy}) rotate(${tilt}) scale(${scale})`);
      surfer.setAttribute('opacity', clamp(Math.min(p / 0.12, (1 - p) / 0.1)).toFixed(3));

      // the page travels under the wave
      if (carry) scrollTo(0, startY + (endY - startY) * easeInOut(clamp((p - 0.18) / 0.62)));

      if (p < 1) requestAnimationFrame(frame);
      else {
        svg.remove();
        html.style.scrollBehavior = prevBehavior;
        riding = false;
        armed = false;
        if (carry) {
          history.replaceState(null, '', '#express');
          target.querySelector('h2')?.setAttribute('tabindex', '-1');
          target.querySelector('h2')?.focus({ preventScroll: true });
        }
      }
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#express"]');
    if (!a || reduce.matches || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    // let the tide menu close first if the link was inside it
    setTimeout(() => ride(true), a.closest('.wmenu') ? 350 : 0);
  });

  // ---------- scrolling down into the section ----------
  let prevY = scrollY;
  let down = false;
  addEventListener('scroll', () => { const y = scrollY; if (y !== prevY) down = y > prevY; prevY = y; }, { passive: true });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) { armed = true; return; }
      if (armed && down && !riding && !reduce.matches && !document.documentElement.classList.contains('intro-running')) ride(false);
    });
  }, { threshold: 0.25 });
  io.observe(target);
})();
