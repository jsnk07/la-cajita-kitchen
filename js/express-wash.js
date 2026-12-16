// La Cajita Express · arrival
// (Gliding past it from another in-page link, like "How to find us", doesn't trigger it.)
// Clicking a link to #express, or scrolling down into the section, plays the entrance's wave:
// the open sea fills the screen, a big wave rolls in and breaks, the page settles on the
// section under the foam, and the water washes back out to show the section (no logo).

(() => {
  const target = document.getElementById('express');
  if (!target) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  let washing = false;
  let armed = true; // plays once each time you scroll down into the section

  function settle() {
    if (window.lenis) { window.lenis.scrollTo(target, { offset: -12, immediate: true, force: true }); return; }
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    scrollTo(0, target.getBoundingClientRect().top + scrollY - 12);
    root.style.scrollBehavior = prev;
  }

  function wash({ fromLink = false } = {}) {
    if (washing || !window.LCWash) return false;
    washing = true;
    armed = false;
    root.classList.add('washing');
    const ok = window.LCWash.play({
      oceanOverlay: true,
      logo: false,
      onCovered: settle,
      onLeave: () => root.classList.remove('washing'),
      onDone: () => {
        washing = false;
        root.classList.remove('washing');
        if (fromLink) {
          history.replaceState(null, '', '#express');
          const h = target.querySelector('h2');
          h?.setAttribute('tabindex', '-1');
          h?.focus({ preventScroll: true });
        }
      },
    });
    if (!ok) { washing = false; root.classList.remove('washing'); }
    return ok;
  }

  // links
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#express"]');
    if (!a || reduce.matches || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    setTimeout(() => { if (!wash({ fromLink: true })) settle(); }, a.closest('.panel') ? 380 : 0);
  });

  // scrolling down into the section
  let prevY = scrollY;
  let down = false;
  addEventListener('scroll', () => { const y = scrollY; if (y !== prevY) down = y > prevY; prevY = y; }, { passive: true });
  new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) { armed = true; return; }
      if (armed && down && !washing && !reduce.matches && !root.classList.contains('intro-running') && !root.dataset.gliding) wash();
    });
  }, { threshold: 0.25 }).observe(target);
})();
