// La Cajita Kitchen · scroll
// Smooth, weighted scrolling (Lenis) and blocks of content that bend with its speed:
// each [data-bend] block tilts back like a sheet dragged through water, more the further
// it sits from the middle of the screen, and settles flat when the page stops.

(() => {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.Lenis) return;

  const lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
  window.lenis = lenis;
  root.classList.add('has-lenis');

  // pause while the intro, the Express wash or the menu panel hold the screen
  const hold = () => {
    const c = root.classList;
    if (c.contains('intro-running') || c.contains('washing') || c.contains('menu-open')) lenis.stop();
    else lenis.start();
  };
  new MutationObserver(hold).observe(root, { attributes: true, attributeFilter: ['class'] });
  hold();

  let glideEnd;
  // in-page links glide with the same feel (the Express link has its own arrival)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const id = a.getAttribute('href');
    if (id === '#' || id === '#express') return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    // mark the glide so sections it passes on the way (the Express arrival) don't hijack it
    clearTimeout(glideEnd);
    root.dataset.gliding = '1';
    const done = () => { clearTimeout(glideEnd); delete root.dataset.gliding; };
    const delay = a.closest('.panel') ? 380 : 0;
    glideEnd = setTimeout(done, delay + 2200);
    setTimeout(() => lenis.scrollTo(el, { offset: id === '#top' ? 0 : -12, duration: 1.5, onComplete: done }), delay);
  });

  // ---------- bending ----------
  const items = [...document.querySelectorAll('[data-bend]')];
  let tops = [];
  const layout = () => {
    items.forEach((el) => { el.style.rotate = ''; el.style.scale = ''; });
    tops = items.map((el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
  };
  layout();
  addEventListener('resize', layout);
  addEventListener('load', layout);
  document.fonts?.ready.then(layout);
  new ResizeObserver(layout).observe(document.body);

  let vel = 0;
  function frame(time) {
    lenis.raf(time);
    vel += (lenis.velocity - vel) * 0.12;
    const k = Math.max(-1, Math.min(1, vel / 45));
    const y = lenis.scroll;
    const H = innerHeight;
    items.forEach((el, i) => {
      const [top, h] = tops[i] || [0, 0];
      const c = (top + h / 2 - y) / H - 0.5;        // -0.5 top of screen, 0.5 bottom
      if (c < -1.2 || c > 1.2) return;
      if (Math.abs(k) < 0.002) { if (el.style.rotate) { el.style.rotate = ''; el.style.scale = ''; } return; }
      const rx = k * (5 + 14 * Math.min(Math.abs(c), 0.6)); // edges of the screen bend more than the middle (max ~13°)
      el.style.rotate = `x ${rx.toFixed(2)}deg`;
      el.style.scale = `1 ${(1 + Math.abs(k) * 0.05).toFixed(4)}`;
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
