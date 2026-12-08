// La Cajita Kitchen · navigation
// Text links whose labels roll into an italic serif on hover, a dot on the section you're in,
// a header that turns white over dark sections and blue over light ones, and a round button
// that opens a side panel with large numbered links and a moving water edge.

(() => {
  const root = document.documentElement;
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  const links = [...bar.querySelectorAll('.links a')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- light / dark header and current section ----------
  const themed = [...document.querySelectorAll('[data-nav-theme]')];
  const targets = links.map((a) => document.querySelector(a.getAttribute('href')));
  let queued = false;
  function measure() {
    queued = false;
    const y = 44;
    let theme = 'dark';
    for (const sec of themed) {
      const r = sec.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) theme = sec.dataset.navTheme; // later (nested) sections win
    }
    if (root.classList.contains('menu-open')) theme = 'light';
    root.dataset.navTheme = theme;

    const line = innerHeight * 0.4;
    targets.forEach((t, i) => {
      const r = t ? t.getBoundingClientRect() : null;
      links[i].classList.toggle('is-on', !!r && r.top <= line && r.bottom > line);
    });
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(measure); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  measure();

  // ---------- side panel ----------
  const btn = bar.querySelector('.menu-btn');
  const panel = document.getElementById('panel');
  const label = btn.querySelector('.sr');
  const edge = panel.querySelector('.panel-edge path');
  panel.inert = true;
  let open = false;
  let raf = 0;

  // the panel's left edge is a slow-moving water line
  function wave(now) {
    const t = now / 1000;
    let d = 'M40 0';
    for (let y = 0; y <= 1000; y += 25) {
      const x = 18 + Math.sin(y * 0.012 + t * 1.6) * 9 + Math.sin(y * 0.031 - t * 2.3) * 4;
      d += `L${x.toFixed(1)} ${y}`;
    }
    edge.setAttribute('d', `${d}L40 1000Z`);
    if (open) raf = requestAnimationFrame(wave);
  }

  function setOpen(next) {
    open = next;
    panel.classList.toggle('open', open);
    panel.inert = !open;
    root.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close menu' : 'Open menu';
    measure();
    if (open) {
      cancelAnimationFrame(raf);
      if (reduce.matches) wave(0); else raf = requestAnimationFrame(wave);
      setTimeout(() => panel.querySelector('.panel-links a')?.focus({ preventScroll: true }), 450);
    }
  }

  btn.addEventListener('click', () => setOpen(!open));
  panel.querySelector('[data-close]').addEventListener('click', () => setOpen(false));
  panel.querySelectorAll('.panel-links a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { setOpen(false); btn.focus(); } });
  wave(0);
})();
