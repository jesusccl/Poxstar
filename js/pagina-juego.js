/* Fichas de juego (juegos/<id>/): favorito, compartir y logros del juego. */
(function () {
  'use strict';
  var PX = window.PoxStar;
  var fav = document.querySelector('.juego-hero [data-fav]');
  function pinta() {
    if (!PX) return;
    document.querySelectorAll('[data-fav]').forEach(function (b) {
      var on = PX.favoritos.es(b.dataset.fav);
      b.setAttribute('aria-pressed', String(on));
      var t = b.querySelector('[data-fav-texto]'); if (t) t.textContent = on ? 'En favoritos' : 'Favorito';
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fav]'); if (!b || !PX) return;
    e.preventDefault();
    var on = PX.favoritos.alternar(b.dataset.fav); pinta();
    PX.avisar(on ? 'Guardado en favoritos' : 'Quitado de favoritos');
  });
  var comp = document.querySelector('[data-compartir]');
  if (comp) comp.addEventListener('click', function () {
    var datos = { title: document.title, url: location.href.split('#')[0] };
    if (navigator.share) navigator.share(datos).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(datos.url).then(function () { if (PX) PX.avisar('Enlace copiado'); });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-jugar]'); if (!a || !PX) return;
    var j = PX.catalogo.filter(function (x) { return x.id === a.dataset.jugar; })[0];
    if (j && j.externo) PX.juego.lanzado(j.id);
  });
  var sec = document.querySelector('[data-logros-juego]');
  if (sec && PX) {
    var id = sec.dataset.logrosJuego, ul = sec.querySelector('ul');
    var lista = PX.logros.lista().filter(function (l) { return l.juego === id; });
    lista.forEach(function (l) {
      var li = document.createElement('li'); li.className = 'logro' + (l.fecha ? '' : ' bloqueado');
      li.appendChild(PX.logros.insignia(l.id, 44, !l.fecha));
      var d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
      b.textContent = l.titulo; s.textContent = l.texto + (l.fecha ? ' · ' + new Date(l.fecha).toLocaleDateString('es-CL') : '');
      d.append(b, s); li.appendChild(d); ul.appendChild(li);
    });
    sec.hidden = !lista.length;
  }
  if (PX) PX.logros.evaluar();
  pinta();
})();
