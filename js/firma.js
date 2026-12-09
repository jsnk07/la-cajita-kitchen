/* Firma jsnk07: se dibuja una vez al llegar al footer */
(function () {
  var mark = document.querySelector('.jjb');
  if (!mark) return;
  if ('IntersectionObserver' in window) {
    mark.classList.add('jjb-ready');
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { mark.classList.add('jjb-drawn'); io.disconnect(); }
    }, { threshold: 0.6 });
    io.observe(mark);
  }
  console.log(
    '%c \\|/ \\|/  /\\ \n  J   J _/  \\_ \n%c jsnk07 · Juan José Barrera Montano ',
    'font:12px monospace;color:#0F6E56',
    'font:11px monospace;background:#111;color:#fff;padding:3px 6px'
  );
})();
