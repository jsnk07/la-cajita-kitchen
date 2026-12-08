// La Cajita Kitchen · entrance
// Real footage: a wave rushes at the screen and its whitewater fills it. The foam settles
// into a white page, the logo draws itself on it, then the white drains away like a wave
// pulling back, uncovering the hero.
//
// Plays once per browser session; add ?intro to the URL to see it again.
// Video and timing live on <html>: data-intro-video (base name, .webm + .mp4), data-intro-white (second in the clip
// when the foam covers the screen). If the clip can't play, the intro is skipped.

(() => {
  const root = document.documentElement;
  if (!root.classList.contains('intro-running')) return;

  const SRC = root.dataset.introVideo || 'video/wave'; // base name: .webm and .mp4 are offered
  const WHITE_AT = Number(root.dataset.introWhite || 2.2);

  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.append(n);
    return n;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const W = innerWidth;
  const H = innerHeight;

  // ---------- layers: video, then the white page with the logo ----------
  const wrap = document.createElement('div');
  wrap.className = 'intro';
  wrap.setAttribute('aria-hidden', 'true');

  const video = document.createElement('video');
  video.className = 'intro-video';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  ['webm', 'mp4'].forEach((ext) => {
    const source = document.createElement('source');
    source.src = `${SRC}.${ext}`;
    source.type = `video/${ext}`;
    video.append(source);
  });
  wrap.append(video);

  const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', class: 'intro-white' });
  wrap.append(svg);
  const defs = make('defs', {}, svg);
  const clip = make('clipPath', { id: 'iw-clip' }, defs);
  const clipPath = make('path', { d: `M0 0H${W}V${H}H0Z` }, clip);
  const page = make('g', { 'clip-path': 'url(#iw-clip)' }, svg);
  const white = make('rect', { width: W, height: H, fill: '#fff' }, page);

  const size = clamp(Math.min(W, H) * 0.34, 150, 270);
  const logoG = make('g', {}, page);
  const logo = make('svg', { x: (W - size) / 2, y: H / 2 - size * 0.66, width: size, height: size, viewBox: '14 22 334 334', overflow: 'visible' }, logoG);
  const fill = make('g', { class: 'intro-fill' }, logo);
  const draw = make('g', { class: 'intro-draw' }, logo);
  const word = make('text', { class: 'intro-word', x: W / 2, y: H / 2 + size * 0.5, 'text-anchor': 'middle', 'font-size': clamp(Math.min(W, H * 1.5) * 0.045, 26, 44) }, logoG);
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

  // ---------- timeline (seconds after the foam covers the screen) ----------
  const T = { wash: 0.45, logo: 0.35, exit: 2.0, end: 2.85 };
  let whiteStart = 0;   // performance.now() when the wash began
  let finished = false;
  let exiting = false;

  function finish() {
    if (finished) return;
    finished = true;
    root.classList.remove('intro-running');
    wrap.remove();
  }

  function startWhite() {
    if (whiteStart) return;
    whiteStart = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    if (finished) return;
    const t = (now - whiteStart) / 1000;

    // the foam turns into a clean white page
    white.setAttribute('opacity', clamp(t / T.wash).toFixed(3));
    if (t > T.wash) video.pause();

    if (t >= T.logo && !fill.classList.contains('on')) [fill, draw, word].forEach((n) => n.classList.add('on'));

    // the white drains downward with a wavy edge, the hero appears from the top
    if (t >= T.exit) {
      if (!exiting) {
        exiting = true;
        wrap.classList.add('leaving');
        video.remove();
        root.classList.remove('intro-running');
      }
      const e = easeInOut(clamp((t - T.exit) / (T.end - T.exit)));
      const edge = -110 + e * (H + 230);
      const amp = 10 + 26 * Math.sin(Math.PI * e);
      let c = `M0 ${H + 200}L${W} ${H + 200}`;
      for (let x = W; x >= 0; x -= W / 24) c += `L${x} ${edge + Math.sin(x * 0.011 + t * 6) * amp + Math.sin(x * 0.027 - t * 4) * amp * 0.35}`;
      clipPath.setAttribute('d', `${c}Z`);
      logoG.setAttribute('transform', `translate(0 ${e * H * 0.18})`);
      logoG.setAttribute('opacity', (1 - clamp(e * 1.6)).toFixed(3));
    }
    if (t >= T.end) return finish();
    requestAnimationFrame(loop);
  }

  // ---------- video ----------
  white.setAttribute('opacity', '0');
  video.addEventListener('timeupdate', () => { if (video.currentTime >= WHITE_AT) startWhite(); });
  video.addEventListener('ended', startWhite);
  video.lastElementChild.addEventListener('error', finish); // every source failed
  // If the clip hasn't started soon (slow network, autoplay blocked), don't make anyone wait.
  const watchdog = setTimeout(() => { if (video.currentTime === 0) finish(); }, 2500);
  video.addEventListener('playing', () => clearTimeout(watchdog), { once: true });

  // Click, tap, key or wheel jumps straight to the white page.
  const skip = () => { if (!whiteStart) { video.pause(); startWhite(); } else if (!exiting) whiteStart = performance.now() - T.exit * 1000; };
  wrap.addEventListener('pointerdown', skip);
  addEventListener('keydown', skip, { once: true });
  addEventListener('wheel', skip, { once: true, passive: true });

  document.body.append(wrap);
  root.classList.add('intro-mounted');
  try { sessionStorage.setItem('lck-intro', '1'); } catch (e) { /* private mode */ }
  const p = video.play();
  if (p && p.catch) p.catch(finish);
})();
