/* Antes del primer pintado: tema guardado (pox-theme) y temporada de Halloween
   (del 1 de octubre al 2 de noviembre; ?halloween=1 / ?halloween=0 la fuerzan). */
(function () {
  var h = document.documentElement, t = null;
  h.className += ' js';
  try { t = localStorage.getItem('pox-theme'); } catch (e) {}
  if (t === 'dark' || t === 'light') h.dataset.theme = t;
  var d = new Date(), m = d.getMonth(), q = /[?&]halloween=([01])/.exec(location.search);
  if (q ? q[1] === '1' : (m === 9 || (m === 10 && d.getDate() <= 2))) h.className += ' halloween';
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('tema');
    if (!b) return;
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var oscuro = function () { return h.dataset.theme ? h.dataset.theme === 'dark' : mq.matches; };
    var pinta = function () { b.setAttribute('aria-label', oscuro() ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'); };
    b.addEventListener('click', function () {
      var nuevo = oscuro() ? 'light' : 'dark';
      h.dataset.theme = nuevo;
      try { localStorage.setItem('pox-theme', nuevo); } catch (e) {}
      document.querySelectorAll('meta[name="theme-color"]').forEach(function (x) { x.setAttribute('content', nuevo === 'dark' ? '#0E0E10' : '#FAFAF7'); });
      pinta();
    });
    if (mq.addEventListener) mq.addEventListener('change', pinta);
    pinta();
  });
})();
