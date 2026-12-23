// La Cajita Kitchen · status badge, menu tabs and reveal-on-scroll

// One photo per category (Coffee and Bowls show the bar, since there is no dish photo yet)
const PHOTOS = [
  ['img/food-galette.jpg', 'A buckwheat galette with salmon, spinach and an egg'],
  ['img/food-burger.jpg', 'A burger with bacon, blue cheese and arugula, potato wedges on the side'],
  ['img/place-bar-inside.jpg', 'The bar under the palm roof, with long tables set for lunch'],
  ['img/place-bar-sea.jpg', 'Bar stools along a wooden counter facing the sea, striped umbrellas overhead'],
  ['img/place-night-table.jpg', 'A table set at dusk, the sunset over the sea beyond the palm roof'],
];

const MENU = [
  { name: 'Crepes', items: [['Complete'], ['Goat'], ['Banana Nutella']] },
  { name: 'Burgers', items: [['Smash burger'], ['Smashed potatoes'], ['Breakfast burrito']] },
  { name: 'Coffee', items: [['Cocomax'], ['Iced volcano coffee'], ['Oat or almond milk'], ['Tea, black or green']] },
  { name: 'Bowls', items: [['La Cajita açaí bowl'], ['Sunset smoothie'], ['Make your own smoothie']] },
  {
    name: 'Sunset',
    items: [
      ['Aperol spritz'],
      ['Negroni'],
      ['Margarita classic'],
      ['French wine by the glass'],
      ['Zero proof, ask Vladi'],
    ],
  },
];

// ---------- Open / closed badge (El Salvador time, UTC-6, no DST) ----------
function elSalvadorNow() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/El_Salvador',
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, hour: Number(get('hour')) };
}

function statusText({ day, hour }) {
  const MONDAY = 1, SUNDAY = 0;
  if (day !== MONDAY && hour >= 11 && hour < 21) return 'Open now, until 9pm';
  if (day !== MONDAY && hour < 11) return 'Opens today at 11am';
  if (day === SUNDAY) return 'Back Tuesday at 11am';
  return 'Back tomorrow at 11am';
}

function updateStatus() {
  const text = statusText(elSalvadorNow());
  document.querySelectorAll('[data-status]').forEach((el) => { el.textContent = text; });
}

// ---------- Menu tabs ----------
function initMenu() {
  const boards = [...document.querySelectorAll('[data-board]')];
  const card = document.querySelector('[data-card]');
  if (!boards.length || !card) return;
  const title = card.querySelector('h3');
  const list = card.querySelector('ul');
  const drop = document.querySelector('.tab-drop');
  const photo = document.querySelector('[data-menu-photo]');
  PHOTOS.forEach(([src]) => { const im = new Image(); im.src = src; });   // warm the cache so tabs swap instantly
  let flip = false;

  // The active tab sits in a blue drop that springs from tab to tab.
  function moveDrop() {
    const on = boards.find((b) => b.getAttribute('aria-pressed') === 'true');
    if (!drop || !on) return;
    drop.style.width = `${on.offsetWidth}px`;
    drop.style.transform = `translateX(${on.offsetLeft}px)`;
  }

  function render(i) {
    const cat = MENU[i];
    boards.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    title.textContent = cat.name;
    list.replaceChildren(
      ...cat.items.map(([name, price = '']) => {
        const li = document.createElement('li');
        const n = document.createElement('span');
        const p = document.createElement('span');
        n.textContent = name;
        p.textContent = price;
        li.append(n, p);
        return li;
      })
    );
    // Alternate between two identical keyframe sets so the entrance replays on every switch.
    flip = !flip;
    card.className = `card k${i} ${flip ? 'b' : 'a'}`;
    moveDrop();
    if (photo && PHOTOS[i]) {
      photo.classList.add('out');
      setTimeout(() => {
        photo.src = PHOTOS[i][0];
        photo.alt = PHOTOS[i][1];
        photo.onload = () => photo.classList.remove('out');
        if (photo.complete) photo.classList.remove('out');
      }, 220);
    }
  }

  boards.forEach((b) => b.addEventListener('click', () => render(Number(b.dataset.board))));
  moveDrop();
  addEventListener('resize', moveDrop);
  document.fonts?.ready.then(moveDrop);
}

// ---------- Cocomax: the moving picture pans from the logo down to the drink as the section scrolls ----------
function initCocoPoster() {
  const sec = document.querySelector('.coco');
  const img = sec?.querySelector('.coco-bg');
  if (!img) return;
  const portrait = matchMedia('(max-aspect-ratio: 9/10)');
  const W = 1440, H = 1440, FOCUS_X = 0.3;
  let queued = false, pan = 0;
  function layout() {
    if (portrait.matches) { sec.style.height = ''; img.style.width = ''; img.style.transform = ''; sec.dataset.navTheme = 'dark'; sec.classList.remove('logo-first'); document.documentElement.classList.remove('over-logo'); return; }
    const vw = innerWidth, vh = innerHeight;
    const s = Math.max(vw / W, vh / H);
    img.style.width = `${W * s}px`;
    pan = Math.max(0, H * s - vh);
    sec.style.height = `${vh + pan * 1.15}px`;
    update();
  }
  function update() {
    queued = false;
    if (portrait.matches) return;
    const vw = innerWidth, vh = innerHeight;
    const s = Math.max(vw / W, vh / H);
    const r = sec.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
    const ox = -(W * s - vw) * FOCUS_X, oy = -pan * p;
    img.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    // what sits under the header right now: the white logo disc needs dark links, the rest light ones
    const y = (44 - oy) / s;
    const theme = y > 125 && y < 560 ? 'light' : 'dark';
    sec.dataset.navTheme = theme;
    const root = document.documentElement;
    // the logo first, on its own; the card comes in with the drink
    sec.classList.toggle('logo-first', p < 0.6);
    root.classList.toggle('over-logo', r.top <= 44 && r.bottom > 44 && y < 480);
    if (r.top <= 44 && r.bottom > 44 && !root.classList.contains('menu-open')) root.dataset.navTheme = theme;
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', layout);
  portrait.addEventListener('change', layout);
  layout();

  // the film loads as the section comes near, plays only while it is on screen, and stays a still for reduced motion
  const film = img.querySelector('video');
  if (!film || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  film.addEventListener('timeupdate', () => { if (film.currentTime > 0) film.classList.add('on'); });
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { film.pause(); return; }
    if (!film.src) film.src = innerWidth * Math.min(devicePixelRatio || 1, 2) < 1000 ? film.dataset.srcSmall : film.dataset.src;
    film.play().catch(() => {});
  }, { rootMargin: '40% 0px' }).observe(sec);
}

// ---------- Kitchen photo strip: an endless loop ----------
// The six photos are repeated on both sides (copies hidden from screen readers). Whenever the strip
// settles near either end, it jumps by exactly one set, so it lands on the same photo and never runs out.
function initKitchen() {
  const row = document.querySelector('.kitchen-row');
  if (!row) return;
  const originals = [...row.children];
  if (!originals.length) return;
  const copy = () => originals.map((f) => {
    const c = f.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.inert = true;
    c.querySelectorAll('img').forEach((im) => { im.alt = ''; });
    return c;
  });
  row.prepend(...copy());
  row.append(...copy());

  const setWidth = () => originals[0].offsetLeft - row.children[0].offsetLeft;
  const jump = (dx) => {
    row.style.scrollSnapType = 'none';
    row.scrollLeft += dx;
    requestAnimationFrame(() => { row.style.scrollSnapType = ''; });
  };
  const wrap = () => {
    const w = setWidth();
    if (!w) return;
    if (row.scrollLeft < w * 0.5) jump(w);
    else if (row.scrollLeft > w * 1.5) jump(-w);
  };
  // start on the real set
  const start = () => { row.style.scrollSnapType = 'none'; row.scrollLeft = setWidth(); requestAnimationFrame(() => { row.style.scrollSnapType = ''; }); };
  start();
  addEventListener('load', start, { once: true });
  addEventListener('resize', () => { const w = setWidth(); row.scrollLeft = w + (row.scrollLeft % w); });

  // the mouse wheel over the strip keeps scrolling the page; only sideways swipes (trackpad, shift+wheel) move the photos
  row.addEventListener('wheel', (e) => {
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation();
  }, { passive: true });

  let settle = 0;
  row.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(wrap, 140); }, { passive: true });
  row.addEventListener('scrollend', wrap);

  const step = () => (originals[1]?.offsetLeft ?? 0) - originals[0].offsetLeft || 300;
  document.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    wrap();
    row.scrollBy({ left: Number(b.dataset.k) * step(), behavior: 'smooth' });
  }));
  row.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      document.querySelector(`[data-k="${e.key === 'ArrowRight' ? 1 : -1}"]`)?.click();
    }
  });
}

// ---------- Reveal on scroll ----------
function initReveal() {
  const items = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  items.forEach((el) => io.observe(el));
}

updateStatus();
setInterval(updateStatus, 60_000);
initMenu();
initReveal();
initKitchen();
initCocoPoster();
