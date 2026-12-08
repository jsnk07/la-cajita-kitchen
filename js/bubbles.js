// La Cajita Kitchen · bubbles
// The site's ambient life: bubbles rising at three depths over the whole page.
// They wobble as they climb, part around the cursor, stream off it as it moves,
// burst out of every click or tap, and lag behind the scroll like things underwater.

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'bubbles';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const coarse = matchMedia('(pointer: coarse)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  let W = 0;
  let H = 0;

  // One pre-drawn bubble sprite, scaled per bubble: a thin blue rim, a white glint and a soft inner glow,
  // so it reads on both the white page and the dark photos.
  const SPR = 128;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = SPR;
  (() => {
    const g = sprite.getContext('2d');
    const c = SPR / 2;
    const r = c - 3;
    const body = g.createRadialGradient(c - r * 0.25, c - r * 0.3, r * 0.1, c, c, r);
    body.addColorStop(0, 'rgba(255,255,255,0.05)');
    body.addColorStop(0.75, 'rgba(255,255,255,0.10)');
    body.addColorStop(0.93, 'rgba(255,255,255,0.55)');
    body.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = body;
    g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,40,126,0.38)';
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(c, c, r - 1.5, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath(); g.arc(c, c, r * 0.68, Math.PI * 1.12, Math.PI * 1.42); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(c + r * 0.38, c + r * 0.4, r * 0.07, 0, Math.PI * 2); g.fill();
  })();

  const rand = (a, b) => a + Math.random() * (b - a);
  const bubbles = [];
  const MAX = coarse ? 60 : 120;
  const AMBIENT = coarse ? 18 : 34;

  function spawn(x, y, depth, kick = 0) {
    if (bubbles.length >= MAX) bubbles.shift();
    const z = depth ?? Math.random(); // 0 far, 1 near
    bubbles.push({
      x, y, z,
      r: (coarse ? 3 : 4) + z * z * (coarse ? 16 : 22) * rand(0.6, 1.2),
      vx: rand(-20, 20) * kick, vy: -rand(20, 60) * kick,
      rise: 18 + z * 42 + rand(0, 14),
      ph: rand(0, Math.PI * 2), wob: rand(0.8, 2.2), amp: rand(6, 18),
      life: kick ? rand(1.6, 3.2) : Infinity, age: 0,
      a: 0.35 + z * 0.55,
    });
  }

  function resize() {
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  addEventListener('resize', resize);
  for (let i = 0; i < AMBIENT; i++) spawn(rand(0, W), rand(0, H), undefined);

  // ---------- input ----------
  let mx = -1e4, my = -1e4, pmx = mx, pmy = my, moved = 0;
  addEventListener('pointermove', (e) => {
    mx = e.clientX; my = e.clientY;
    if (e.pointerType !== 'mouse') return;
    const d = Math.hypot(mx - pmx, my - pmy);
    moved += d;
    if (pmx > -1e3 && moved > 38) { moved = 0; spawn(mx + rand(-6, 6), my + rand(-6, 6), rand(0.15, 0.55), 1); }
    pmx = mx; pmy = my;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = pmx = pmy = -1e4; });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('.intro')) return;
    for (let i = 0; i < (coarse ? 7 : 11); i++) spawn(e.clientX + rand(-10, 10), e.clientY + rand(-10, 10), rand(0.2, 0.9), rand(1.2, 2.6));
  }, { passive: true });

  let lastScroll = scrollY;
  let sv = 0;

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const dy = scrollY - lastScroll;
    lastScroll = scrollY;
    sv += (dy - sv) * 0.2;

    ctx.clearRect(0, 0, W, H);
    if (document.documentElement.classList.contains('intro-running')) { requestAnimationFrame(frame); return; }

    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.age += dt;

      // rise, wobble, and lag behind the scroll (near bubbles lag more: depth)
      b.vy += (-b.rise - b.vy) * 0.8 * dt;
      b.vx *= 1 - 1.6 * dt;
      b.x += (b.vx + Math.cos(t * b.wob + b.ph) * b.amp * 0.9) * dt;
      b.y += b.vy * dt - sv * (0.15 + b.z * 0.55);

      // part around the cursor like water around a hand
      const dx = b.x - mx;
      const dyc = b.y - my;
      const dist = Math.hypot(dx, dyc);
      const reach = 120 + b.r * 2;
      if (dist < reach && dist > 0.1) {
        const f = (1 - dist / reach) ** 2 * 900 * dt;
        b.vx += (dx / dist) * f;
        b.vy += (dyc / dist) * f;
      }

      let alpha = b.a;
      if (b.life !== Infinity) {
        alpha *= Math.min(1, b.age * 4) * Math.max(0, 1 - b.age / b.life);
        if (b.age >= b.life) { bubbles.splice(i, 1); continue; }
      } else {
        alpha *= Math.min(1, b.age * 0.8);
        // ambient bubbles recycle from the bottom
        if (b.y < -b.r * 2 || b.y > H + 200) {
          b.y = H + b.r * 2 + rand(0, 80); b.x = rand(0, W); b.age = 0;
        }
        if (b.x < -60) b.x = W + 40; else if (b.x > W + 60) b.x = -40;
      }

      // bubbles stretch a little when they rush
      const sq = Math.min(0.18, Math.abs(b.vy) / 900);
      const s = b.r * 2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, b.x - b.r * (1 + sq * 0.5), b.y - b.r * (1 - sq * 0.5), s * (1 + sq * 0.5), s * (1 - sq * 0.5));
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
