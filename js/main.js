// La Cajita Kitchen · status badge, menu tabs and reveal-on-scroll

const MENU = [
  { name: 'Crepes', items: [['Complete'], ['Goat'], ['Banana Nutella']] },
  { name: 'Burgers', items: [['Smash burger'], ['Smashed potatoes'], ['Breakfast burrito']] },
  { name: 'Coffee', items: [['Cocomax'], ['Iced volcano coffee'], ['Oat or almond milk'], ['Tea, black or green']] },
  { name: 'Bowls', items: [['La Cajita açaí bowl'], ['Sunset smoothie'], ['Make your own smoothie']] },
  {
    name: 'Sunset',
    items: [
      ['Aperol spritz', '$8'],
      ['Negroni', '$8'],
      ['Margarita classic', '$8'],
      ['French wine by the glass', '$6'],
      ['Zero proof, ask Vladi', '$5'],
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
  const el = document.querySelector('[data-status]');
  if (el) el.textContent = statusText(elSalvadorNow());
}

// ---------- Menu tabs ----------
function initMenu() {
  const boards = [...document.querySelectorAll('[data-board]')];
  const card = document.querySelector('[data-card]');
  if (!boards.length || !card) return;
  const title = card.querySelector('h3');
  const list = card.querySelector('ul');
  const drop = document.querySelector('.tab-drop');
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
  }

  boards.forEach((b) => b.addEventListener('click', () => render(Number(b.dataset.board))));
  moveDrop();
  addEventListener('resize', moveDrop);
  document.fonts?.ready.then(moveDrop);
}

// ---------- 3D tilt (Max with the Cocomax) ----------
function initTilt() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    const zone = el.parentElement;
    zone.addEventListener('pointermove', (e) => {
      const r = zone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${x * 16}deg`);
      el.style.setProperty('--rx', `${-y * 12}deg`);
    });
    zone.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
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
initTilt();
