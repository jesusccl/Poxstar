/* PoxStar — portal: destacados, catálogo (buscador, filtros, orden, favoritos,
   vistas previas), continuar jugando, arcade con récords, sorpresa y vídeos.
   Lee los datos de #datos-juegos (los escribe tools/construir.mjs) y usa
   window.PoxStar (js/poxstar-core.js). Si el core no está, todo lo que no
   depende de él sigue funcionando. */
(function () {
  // arranca justo después del primer pintado: la portada se ve antes y la interacción llega unos ms después
  var arrancar = function (f) { if (document.visibilityState === 'hidden') return f(); requestAnimationFrame(function () { setTimeout(f, 0); }); };
  arrancar(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var PX = window.PoxStar || null;
  var quieto = matchMedia('(prefers-reduced-motion: reduce)');
  var tactil = matchMedia('(pointer: coarse)');
  var JUEGOS = [];
  try { JUEGOS = JSON.parse($('#datos-juegos').textContent); } catch (e) {}
  var porId = {}; JUEGOS.forEach(function (j) { porId[j.id] = j; });
  var emitir = function (n, d) { if (PX) PX.events.emit(n, d || {}); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };

  /* ── fichas con capturas (diálogos) ────────────────────────────── */
  function activarFichas() {
    var t = document.getElementById('plantilla-fichas'); if (!t) return;
    var frag = t.content; t.remove();
    $$('dialog.ficha', frag).forEach(prepararFicha);
    document.body.appendChild(frag);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ficha]');
    if (b) activarFichas();
    var d = b && document.getElementById(b.dataset.ficha);
    if (d && d.showModal) { d.showModal(); emitir('gallery_opened', { gameId: d.id.replace('ficha-', '') }); }
  });
  $$('dialog.dialogo').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
  function prepararFicha(d) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    var g = $('.galeria', d); if (!g) return;
    var num = $('.num', d), ant = $('.ant', d), sig = $('.sig', d), total = g.children.length, pend = 0;
    var ir = function (p) { g.scrollBy({ left: p * g.clientWidth, behavior: quieto.matches ? 'auto' : 'smooth' }); };
    ant.addEventListener('click', function () { ir(-1); });
    sig.addEventListener('click', function () { ir(1); });
    var cuenta = function () {
      pend = 0;
      var i = g.clientWidth ? Math.round(g.scrollLeft / g.clientWidth) : 0;
      num.textContent = (i + 1) + ' / ' + total; ant.disabled = i <= 0; sig.disabled = i >= total - 1;
    };
    g.addEventListener('scroll', function () { if (!pend) pend = requestAnimationFrame(cuenta); }, { passive: true });
    cuenta();
  }

  /* ── carrusel de destacados ────────────────────────────────────── */
  (function () {
    var c = $('[data-carrusel]'); if (!c) return;
    var slides = $$('.destacado', c), puntos = $$('.punto', c), btnPausa = $('[data-pausa]', c);
    var i = 0, timer = 0, pausadoPorUsuario = quieto.matches, encima = false;
    var MS = 7000;
    // las diapositivas ocultas no descargan su imagen hasta después de cargar la página (no compiten con la primera)
    var listo = document.readyState === 'complete';
    function cargar(s) { var im = $('img[data-src]', s); if (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); } }
    if (!listo) addEventListener('load', function () { listo = true; cargar(slides[(i + 1) % slides.length]); });
    function mostrar(n, foco) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) {
        var on = k === i;
        s.classList.toggle('activo', on);
        s.setAttribute('aria-hidden', on ? 'false' : 'true');
        $$('a,button', s).forEach(function (x) { if (on) x.removeAttribute('tabindex'); else x.setAttribute('tabindex', '-1'); });
        if (on) cargar(s);
      });
      puntos.forEach(function (p, k) { if (k === i) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current'); });
      // precarga la siguiente para que el cambio no muestre un hueco
      if (listo) cargar(slides[(i + 1) % slides.length]);
      if (foco) { var a = $('.btn', slides[i]); if (a) a.focus({ preventScroll: true }); }
    }
    function programar() {
      clearInterval(timer);
      if (pausadoPorUsuario || encima || document.hidden) return;
      timer = setInterval(function () { mostrar(i + 1); }, MS);
    }
    function pintaPausa() {
      btnPausa.setAttribute('aria-pressed', String(pausadoPorUsuario));
      btnPausa.setAttribute('aria-label', pausadoPorUsuario ? 'Reanudar el carrusel' : 'Pausar el carrusel');
      btnPausa.firstElementChild.textContent = pausadoPorUsuario ? '▶' : '❚❚';
    }
    $$('[data-paso]', c).forEach(function (b) { b.addEventListener('click', function () { mostrar(i + (+b.dataset.paso)); programar(); }); });
    puntos.forEach(function (p) { p.addEventListener('click', function () { mostrar(+p.dataset.ir); programar(); }); });
    btnPausa.addEventListener('click', function () { pausadoPorUsuario = !pausadoPorUsuario; pintaPausa(); programar(); });
    c.addEventListener('mouseenter', function () { encima = true; programar(); });
    c.addEventListener('mouseleave', function () { encima = false; programar(); });
    c.addEventListener('focusin', function () { encima = true; programar(); });
    c.addEventListener('focusout', function (e) { if (!c.contains(e.relatedTarget)) { encima = false; programar(); } });
    c.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { mostrar(i + 1, true); programar(); }
      else if (e.key === 'ArrowLeft') { mostrar(i - 1, true); programar(); }
    });
    var x0 = null, y0 = 0;
    c.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
    c.addEventListener('pointerup', function (e) {
      if (x0 == null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { mostrar(i + (dx < 0 ? 1 : -1)); pausadoPorUsuario = true; pintaPausa(); programar(); }
    });
    document.addEventListener('visibilitychange', programar);
    $$('.destacado a.btn', c).forEach(function (a) { a.addEventListener('click', function () { emitir('featured_click', { gameId: a.closest('.destacado').dataset.id }); }); });
    pintaPausa(); mostrar(0); programar();
  })();

  /* ── favoritos ─────────────────────────────────────────────────── */
  function pintaFavs() {
    if (!PX) return;
    $$('[data-fav]').forEach(function (b) {
      var on = PX.favoritos.es(b.dataset.fav), t = porId[b.dataset.fav];
      b.setAttribute('aria-pressed', String(on));
      if (t && b.classList.contains('fav')) b.setAttribute('aria-label', (on ? 'Quitar ' : 'Guardar ') + t.titulo + (on ? ' de favoritos' : ' en favoritos'));
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fav]'); if (!b || !PX) return;
    e.preventDefault();
    var on = PX.favoritos.alternar(b.dataset.fav);
    b.classList.remove('salta'); void b.offsetWidth; if (on) b.classList.add('salta');
    pintaFavs();
    if (filtro === 'favoritos') aplicar();
    PX.avisar(on ? 'Guardado en favoritos' : 'Quitado de favoritos');
  });

  /* ── catálogo: búsqueda, filtros y orden ───────────────────────── */
  var rejilla = $('#rejilla'), tarjetas = $$('.tarjeta', rejilla), buscar = $('#buscar'), ordenar = $('#ordenar');
  var contador = $('#contador'), restablecer = $('#restablecer'), sinRes = $('#sin-resultados');
  var filtro = 'todos';
  var ordenOriginal = tarjetas.slice();
  var SINONIMOS = {
    auto: ['autos', 'coche', 'coches', 'carro', 'carros', 'carreras', 'conducir', 'manejar'],
    pelota: ['futbol', 'balon', 'gol'], soccer: ['futbol'], futbol: ['pelota', 'balon', 'pichanga'],
    nave: ['naves', 'espacio', 'planetas'], planeta: ['planetas', 'espacio', 'galaxia'],
    youtuber: ['creador', 'videos', 'canal', 'streamer'], streamer: ['creador', 'youtuber'],
    mitos: ['mitologia'], monstruos: ['criaturas'], pokemon: ['criaturas', 'polemon'], bichos: ['criaturas'],
    disparar: ['shooter', 'disparos'], puzle: ['puzzle'], rompecabezas: ['puzzle'], multiplayer: ['multijugador', 'online', 'amigos'],
  };
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var prev = p[0]; p[0] = i;
      for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return p[b.length];
  }
  function coincide(blob, palabras, token) {
    var variantes = [token].concat(SINONIMOS[token] || []);
    if (token.length > 3 && token.slice(-1) === 's') variantes.push(token.slice(0, -1));
    for (var v = 0; v < variantes.length; v++) if (blob.indexOf(variantes[v]) >= 0) return true;
    if (token.length < 4) return false;
    var tol = token.length >= 7 ? 2 : 1;
    for (var k = 0; k < palabras.length; k++) {
      var w = palabras[k]; if (w.length < 3) continue;
      if (lev(token, w) <= tol || lev(token, w.slice(0, token.length)) <= tol - (w.length > token.length ? 0 : 1)) return true;
    }
    return false;
  }
  var palabrasDe = new Map();
  tarjetas.forEach(function (t) { palabrasDe.set(t, t.dataset.buscar.split(/[^a-z0-9ñ]+/)); });
  function pasaFiltro(t) {
    var g = ' ' + t.dataset.generos + ' ', m = ' ' + t.dataset.modos + ' ', tg = ' ' + t.dataset.tags + ' ';
    switch (filtro) {
      case 'todos': return true;
      case 'nuevos': return / (nuevo|estreno) /.test(tg);
      case 'multijugador': return / (online|local) /.test(m);
      case 'un-jugador': return m.indexOf(' un-jugador ') >= 0;
      case 'arcade': return t.dataset.arcade === '1' || g.indexOf(' arcade ') >= 0;
      case 'celular': return t.dataset.tactil === '1';
      case 'favoritos': return !!(PX && PX.favoritos.es(t.dataset.juego));
      default: return g.indexOf(' ' + filtro + ' ') >= 0;
    }
  }
  var buscarTimer = 0;
  function aplicar() {
    var q = norm(buscar.value).trim(), tokens = q.split(/\s+/).filter(function (x) { return x.length >= 2; });
    var visibles = 0;
    tarjetas.forEach(function (t) {
      var ok = pasaFiltro(t) && tokens.every(function (tk) { return coincide(t.dataset.buscar, palabrasDe.get(t), tk); });
      t.hidden = !ok; if (ok) visibles++;
    });
    // orden
    var modo = ordenar.value, lista = ordenOriginal.slice();
    if (modo === 'recientes') lista.sort(function (a, b) { return b.dataset.alta.localeCompare(a.dataset.alta); });
    else if (modo === 'nombre') lista.sort(function (a, b) { return $('h3', a).textContent.localeCompare($('h3', b).textContent, 'es'); });
    else if (modo === 'jugados' && PX) lista.sort(function (a, b) {
      var ra = PX.juego.registro(a.dataset.juego), rb = PX.juego.registro(b.dataset.juego);
      return ((rb && rb.ultima) || '').localeCompare((ra && ra.ultima) || '');
    });
    lista.forEach(function (t) { rejilla.appendChild(t); });
    var filtrado = filtro !== 'todos' || tokens.length || modo !== 'destacados';
    rejilla.classList.toggle('filtrada', !!filtrado);
    contador.innerHTML = '<b>' + visibles + '</b> ' + (visibles === 1 ? 'juego' : 'juegos') + (filtrado && visibles < tarjetas.length ? ' de ' + tarjetas.length : '');
    restablecer.hidden = !filtrado;
    sinRes.hidden = visibles > 0;
    if (!visibles) sugerir();
    return visibles;
  }
  function sugerir() {
    var caja = $('#sugerencias'); caja.textContent = '';
    JUEGOS.filter(function (j) { return j.etiquetas.indexOf('destacado') >= 0; }).slice(0, 4).forEach(function (j) {
      var a = document.createElement('a'); a.className = 'chip'; a.href = j.externo ? j.url : j.url; a.textContent = j.titulo;
      if (j.externo) { a.target = '_blank'; a.rel = 'noopener'; }
      caja.appendChild(a);
    });
  }
  function ponerFiltro(f, desdeAcceso) {
    filtro = f;
    $$('[data-filtro]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === f)); });
    var n = aplicar();
    emitir('filter_used', { filtro: f, resultados: n, desde: desdeAcceso ? 'acceso' : 'catalogo' });
  }
  $$('[data-filtro]').forEach(function (b) { b.addEventListener('click', function () { ponerFiltro(b.dataset.filtro); }); });
  $$('[data-acceso]').forEach(function (a) { a.addEventListener('click', function () { ponerFiltro(a.dataset.acceso, true); }); });
  buscar.addEventListener('input', function () {
    aplicar();
    clearTimeout(buscarTimer);
    buscarTimer = setTimeout(function () { if (buscar.value.trim()) emitir('search', { longitud: buscar.value.trim().length }); }, 800);
  });
  ordenar.addEventListener('change', aplicar);
  restablecer.addEventListener('click', function () { buscar.value = ''; ordenar.value = 'destacados'; ponerFiltro('todos'); buscar.focus(); });

  /* ── vistas previas: capturas reales que se van turnando ───────── */
  // (no hay vídeos de juego todavía; cuando existan, ver docs/AGREGAR-JUEGOS.md)
  var previas = new Map();
  function empezarPrevia(t) {
    var j = porId[t.dataset.juego]; if (!j || j.capturas.length < 2 || previas.has(t)) return;
    var caja = $('.tarjeta-img', t);
    var im = document.createElement('img'); im.className = 'previa'; im.alt = ''; im.decoding = 'async';
    var marca = document.createElement('span'); marca.className = 'previa-marca'; marca.textContent = 'Vista previa';
    caja.appendChild(im); caja.appendChild(marca);
    var k = 0;
    var paso = function () { k = (k + 1) % j.capturas.length; im.onload = function () { im.classList.add('ver'); }; im.classList.remove('ver'); im.src = j.capturas[k]; };
    paso();
    var timer = setInterval(paso, 1400);
    previas.set(t, { timer: timer, im: im, marca: marca });
    var b = $('[data-vista]', t); if (b) b.setAttribute('aria-pressed', 'true');
    emitir('preview_shown', { gameId: j.id });
  }
  function pararPrevia(t) {
    var p = previas.get(t); if (!p) return;
    clearInterval(p.timer); p.im.remove(); p.marca.remove(); previas.delete(t);
    var b = $('[data-vista]', t); if (b) b.setAttribute('aria-pressed', 'false');
  }
  tarjetas.forEach(function (t) {
    var espera = 0;
    t.addEventListener('mouseenter', function () { if (tactil.matches || quieto.matches) return; espera = setTimeout(function () { empezarPrevia(t); }, 500); });
    t.addEventListener('mouseleave', function () { clearTimeout(espera); pararPrevia(t); });
    var b = $('[data-vista]', t);
    if (b) b.addEventListener('click', function () { if (previas.has(t)) pararPrevia(t); else { previas.forEach(function (_, o) { pararPrevia(o); }); empezarPrevia(t); } });
  });
  // la vista previa se apaga sola si la tarjeta sale de la pantalla
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (!en.isIntersecting) pararPrevia(en.target); }); });
    tarjetas.forEach(function (t) { io.observe(t); });
  }

  /* ── jugar: registra los juegos externos (los internos se registran solos) ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-jugar], .tarjeta h3 a'); if (!a) return;
    var id = a.dataset.jugar || (a.closest('.tarjeta') || {}).dataset && a.closest('.tarjeta').dataset.juego;
    var j = porId[id]; if (!j) return;
    emitir('game_launch', { gameId: id, desde: a.closest('.maquina') ? 'arcade' : a.closest('.destacado') ? 'destacado' : 'catalogo' });
    if (j.externo && PX) PX.juego.lanzado(id);
  });

  /* ── continuar jugando ─────────────────────────────────────────── */
  function hace(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 3600) return 'hace un rato';
    if (s < 86400) return 'hoy';
    var d = Math.round(s / 86400);
    return d === 1 ? 'ayer' : 'hace ' + d + ' días';
  }
  function pintaContinuar() {
    if (!PX) return;
    var ids = PX.recientes(6), caja = $('#lista-continuar');
    $('#continuar').hidden = !ids.length;
    caja.textContent = '';
    ids.forEach(function (id) {
      var j = porId[id], r = PX.juego.registro(id); if (!j) return;
      var datos = PX.juego.datos(id) || {};
      var seguir = j.guardado === 'progreso' && datos.guardado;
      var el = document.createElement('div'); el.className = 'reciente';
      var im = document.createElement('img'); im.src = j.portada; im.alt = ''; im.loading = 'lazy'; im.width = 96; im.height = 60;
      var tx = document.createElement('div');
      var b = document.createElement('b'); b.textContent = j.titulo;
      var sm = document.createElement('small'); sm.textContent = (seguir ? 'Partida guardada · ' : '') + 'jugado ' + hace(r.ultima);
      var a = document.createElement('a'); a.className = 'btn btn-primario btn-chico'; a.href = j.url; a.dataset.jugar = id;
      a.textContent = seguir ? 'Continuar' : 'Volver a jugar';
      if (j.externo) { a.target = '_blank'; a.rel = 'noopener'; }
      tx.append(b, sm, a); el.append(im, tx); caja.appendChild(el);
    });
  }

  /* ── arcade: récords reales de cada juego ──────────────────────── */
  function fmt(n) { return Math.round(n).toLocaleString('es-CL'); }
  function pintaArcade() {
    $$('[data-record]').forEach(function (dd) {
      var id = dd.dataset.record, d = PX ? PX.juego.datos(id) : null, r = PX ? PX.juego.registro(id) : null;
      var rec = d && d.record > 0 ? d.record : 0;
      dd.textContent = rec ? fmt(rec) : '—';
      var p = $('[data-partidas="' + id + '"]'); if (p) p.textContent = r ? r.sesiones : '0';
      var b = $('[data-compartir-record="' + id + '"]'); if (b) b.hidden = !rec;
    });
  }
  // tarjeta para compartir, dibujada aquí mismo con el récord real
  var lienzo = $('#lienzo-compartir'), dlgC = $('#dlg-compartir'), blobUrl = null, archivo = null;
  function estrellaPixel(ctx, x, y, t, color) {
    var F = ['.......#.......', '......###......', '......###......', '.....#####.....', '###############', '.#############.', '..###########..', '...#########...', '...#########...', '..#####.#####..', '..####...####..', '.###.......###.', '.##.........##.'];
    ctx.fillStyle = color;
    F.forEach(function (f, r) { for (var c = 0; c < f.length; c++) if (f[c] === '#') ctx.fillRect(x + c * t, y + r * t, t, t); });
  }
  function dibujarRecord(id) {
    var j = porId[id], rec = PX.juego.datos(id).record, ctx = lienzo.getContext('2d'), W = 1080;
    ctx.fillStyle = '#0B0B14'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(255,255,255,.035)'; for (var y = 0; y < W; y += 6) ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = j.acento.c || '#FF4A1C'; ctx.fillRect(60, 60, W - 120, 10); ctx.fillRect(60, W - 70, W - 120, 10);
    estrellaPixel(ctx, W / 2 - 75, 130, 10, '#FF4A1C');
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFD447';
    ctx.font = '900 44px Archivo, system-ui, sans-serif'; ctx.fillText('★ POXSTAR ARCADE', W / 2, 340);
    ctx.fillStyle = '#F4F3EF'; ctx.font = '900 84px Archivo, system-ui, sans-serif'; ctx.fillText(j.titulo, W / 2, 480, W - 160);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 190px ui-monospace, Menlo, monospace'; ctx.fillText(fmt(rec), W / 2, 700, W - 160);
    ctx.fillStyle = j.acento.c || '#33D6FF'; ctx.font = '800 46px Archivo, system-ui, sans-serif'; ctx.fillText('RÉCORD PERSONAL', W / 2, 790);
    ctx.fillStyle = '#B9B8C6'; ctx.font = '700 40px Archivo, system-ui, sans-serif'; ctx.fillText('poxstar.com', W / 2, 930);
    lienzo.setAttribute('aria-label', 'Tarjeta: mi récord en ' + j.titulo + ' es ' + fmt(rec) + ' puntos, en poxstar.com');
    return new Promise(function (ok) {
      lienzo.toBlob(function (b) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        blobUrl = URL.createObjectURL(b); archivo = new File([b], 'poxstar-' + id + '-record.png', { type: 'image/png' });
        var a = $('#compartir-bajar'); a.href = blobUrl; a.download = archivo.name;
        ok();
      }, 'image/png');
    });
  }
  var compartiendo = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-compartir-record]'); if (!b || !PX) return;
    compartiendo = b.dataset.compartirRecord;
    dibujarRecord(compartiendo).then(function () { dlgC.showModal(); });
  });
  $('#compartir-ya').addEventListener('click', function () {
    var j = porId[compartiendo]; if (!j) return;
    var texto = 'Mi récord en ' + j.titulo + ': ' + fmt(PX.juego.datos(compartiendo).record) + '. ¿Lo superas? https://poxstar.com/' + j.url;
    if (navigator.canShare && archivo && navigator.canShare({ files: [archivo] })) navigator.share({ files: [archivo], text: texto }).catch(function () {});
    else if (navigator.share) navigator.share({ text: texto, url: 'https://poxstar.com/' + j.url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(texto).then(function () { PX.avisar('Texto copiado: pégalo donde quieras'); });
    emitir('score_shared', { gameId: compartiendo });
  });

  /* ── dame una sorpresa ─────────────────────────────────────────── */
  var dlgS = $('#dlg-sorpresa');
  function sorpresa() {
    var cand = JUEGOS.filter(function (j) { return !tactil.matches || j.tactil; });
    var nuevos = PX ? cand.filter(function (j) { return !PX.juego.registro(j.id); }) : [];
    var base = nuevos.length ? nuevos : cand;
    var j = base[Math.floor(Math.random() * base.length)];
    var c = $('#sorpresa-cuerpo'); c.textContent = '';
    var im = document.createElement('img'); im.src = j.portada; im.alt = ''; im.style.cssText = 'width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px';
    var h = document.createElement('h3'); h.style.fontSize = '28px'; h.textContent = j.titulo;
    var p = document.createElement('p'); p.textContent = j.resumen;
    var n = document.createElement('p'); n.className = 'nota';
    n.textContent = nuevos.length ? 'Todavía no lo has probado en este navegador.' : 'Ya los has probado todos: aquí va uno al azar.';
    var acc = document.createElement('div'); acc.className = 'ficha-acciones';
    var a = document.createElement('a'); a.className = 'btn btn-primario'; a.href = j.url; a.dataset.jugar = j.id; a.textContent = 'Jugar a ' + j.titulo;
    if (j.externo) { a.target = '_blank'; a.rel = 'noopener'; }
    var otra = document.createElement('button'); otra.type = 'button'; otra.className = 'btn btn-borde'; otra.textContent = 'Otra sorpresa'; otra.addEventListener('click', sorpresa);
    acc.append(a, otra); c.append(im, h, p, n, acc);
    if (!dlgS.open) dlgS.showModal();
    a.focus();
    emitir('surprise', { gameId: j.id });
  }
  $$('[data-sorpresa]').forEach(function (b) { b.addEventListener('click', sorpresa); });
  dlgS.addEventListener('click', function (e) { if (e.target === dlgS) dlgS.close(); });
  dlgC.addEventListener('click', function (e) { if (e.target === dlgC) dlgC.close(); });

  /* ── vídeos del canal: la miniatura se cambia por el reproductor ─ */
  (function () {
    var yt = $('.yt'); if (!yt) return;
    var lista = $('.yt-lista');
    function reproduce() {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + yt.dataset.id + '?autoplay=1&rel=0&playsinline=1';
      f.title = $('.yt-titulo', yt).textContent;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
      $('.yt-play, iframe', yt).replaceWith(f); f.focus();
      emitir('video_play', { videoId: yt.dataset.id });
    }
    yt.addEventListener('click', function (e) { if (e.target.closest('.yt-play')) reproduce(); });
    if (lista) lista.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-id]');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var datos = $('.yt-datos', yt);
      yt.dataset.id = a.dataset.id;
      $('.yt-titulo', yt).textContent = $('b', a).textContent;
      datos.replaceChildren.apply(datos, Array.prototype.slice.call($('small', a).cloneNode(true).childNodes));
      $('.yt-etiqueta', yt).hidden = a !== $('a[data-id]', lista);
      $$('a[aria-current]', lista).forEach(function (x) { x.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'true');
      reproduce();
    });
  })();

  /* ── arranque ──────────────────────────────────────────────────── */
  function todo() { pintaFavs(); pintaContinuar(); pintaArcade(); if (filtro === 'favoritos') aplicar(); }
  if (PX) {
    PX.logros.evaluar();
    PX.events.on('profile_changed', todo);
    window.addEventListener('pageshow', function (e) { if (e.persisted) todo(); });   // al volver con «atrás»
    window.addEventListener('storage', todo);
  }
  todo();
  aplicar();
  });
})();
