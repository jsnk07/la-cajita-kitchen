// La Cajita Kitchen · water navigation
// A liquid drop slides between links on springs: the leading blob snaps to the target,
// the trailing blob lags behind, and the goo filter melts them together like water.

(() => {
  const nav = document.querySelector('.wnav');
  if (!nav) return;

  const root = document.documentElement;
  const glass = nav.querySelector('.wnav-glass');
  const links = [...nav.querySelectorAll('.wnav-links a')];
  const lead = nav.querySelector('.wnav-drop.lead');
  const tail = nav.querySelector('.wnav-drop.tail');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Spring-driven drop ----------
  const s = { x: 0, vx: 0, w: 0, vw: 0, x2: 0, vx2: 0, k: 0, vk: 0, tx: 0, tw: 0, tk: 0 };
  let hovered = null;
  let current = null; // section link the reader is in
  let raf = 0;
  let last = 0;

  function spring(pos, vel, target, stiffness, damping, dt) {
    const acc = stiffness * (target - pos) - damping * vel;
    vel += acc * dt;
    return [pos + vel * dt, vel];
  }

  function render() {
    const scale = Math.max(0, s.k);
    lead.style.width = `${s.w}px`;
    lead.style.transform = `translateX(${s.x}px) scale(${scale})`;
    const tw = s.w * 0.62;
    tail.style.width = `${tw}px`;
    tail.style.transform = `translateX(${s.x2 + (s.w - tw) / 2}px) scale(${scale * 0.92})`;
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    [s.x, s.vx] = spring(s.x, s.vx, s.tx, 240, 22, dt);
    [s.w, s.vw] = spring(s.w, s.vw, s.tw, 240, 22, dt);
    [s.x2, s.vx2] = spring(s.x2, s.vx2, s.tx, 70, 11, dt);
    [s.k, s.vk] = spring(s.k, s.vk, s.tk, 180, 16, dt);
    render();
    const moving = Math.abs(s.tx - s.x) + Math.abs(s.tx - s.x2) + Math.abs(s.tw - s.w) + Math.abs(s.tk - s.k) +
      Math.abs(s.vx) + Math.abs(s.vx2) + Math.abs(s.vk);
    raf = moving > 0.05 ? requestAnimationFrame(tick) : 0;
  }

  function settleNow() {
    s.x = s.x2 = s.tx; s.w = s.tw; s.k = s.tk; s.vx = s.vx2 = s.vw = s.vk = 0;
    render();
  }

  function aim() {
    const el = hovered || current;
    links.forEach((a) => a.classList.toggle('is-on', a === el));
    if (el) {
      // A drop that is forming appears where it is needed instead of sliding in from nowhere.
      if (s.k < 0.05) { s.x = s.x2 = el.offsetLeft; s.w = el.offsetWidth; }
      s.tx = el.offsetLeft; s.tw = el.offsetWidth; s.tk = 1;
    } else {
      s.tk = 0;
    }
    if (reduce.matches) return settleNow();
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  // ---------- Ripples through the glass ----------
  function ripple(e, big) {
    if (reduce.matches) return;
    const r = glass.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = big ? 'rip big' : 'rip';
    const x = e.clientX ? e.clientX - r.left : r.width / 2;
    const y = e.clientY ? e.clientY - r.top : r.height / 2;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    glass.append(dot);
    dot.addEventListener('animationend', () => dot.remove());
  }

  links.forEach((a) => {
    a.addEventListener('pointerenter', (e) => { hovered = a; aim(); ripple(e, false); });
    a.addEventListener('focus', () => { hovered = a; aim(); });
    a.addEventListener('blur', () => { if (hovered === a) { hovered = null; aim(); } });
    a.addEventListener('click', (e) => ripple(e, true));
  });
  glass.addEventListener('pointerleave', () => { hovered = null; aim(); });

  // ---------- Theme per section + which section the reader is in ----------
  const themed = [...document.querySelectorAll('[data-nav-theme]')];
  const targets = links.map((a) => document.querySelector(a.getAttribute('href')));
  let queued = false;

  function measure() {
    queued = false;
    const probe = nav.getBoundingClientRect();
    const y = probe.top + probe.height / 2;
    let theme = 'dark';
    for (const sec of themed) {
      const r = sec.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) theme = sec.dataset.navTheme; // later (nested/overlapping) sections win
    }
    if (root.classList.contains('menu-open')) theme = 'dark';
    nav.dataset.theme = theme;
    root.dataset.navTheme = theme; // the logo button follows the same light/dark switch

    const line = innerHeight * 0.4;
    let found = null;
    targets.forEach((t, i) => {
      if (!t) return;
      const r = t.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) found = links[i];
    });
    if (found !== current) { current = found; aim(); }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(measure); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => { queue(); if (current || hovered) aim(); });
  measure();
  // Web fonts change link widths once they load.
  document.fonts?.ready.then(() => { if (current || hovered) aim(); });

  // ---------- Mobile tide menu ----------
  const toggle = nav.querySelector('.wnav-toggle');
  const menu = document.getElementById('wmenu');
  if (!toggle || !menu) return;
  const label = toggle.querySelector('span');
  menu.inert = true;

  function setOpen(open) {
    menu.classList.toggle('open', open);
    menu.inert = !open;
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
    measure();
    if (open) setTimeout(() => menu.querySelector('a')?.focus({ preventScroll: true }), 450);
  }

  toggle.addEventListener('click', (e) => { ripple(e, true); setOpen(!menu.classList.contains('open')); });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setOpen(false); toggle.focus(); }
  });
})();
