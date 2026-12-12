/* Mi PoxStar: perfil local, juegos, logros, estadísticas y datos (exportar, importar, borrar). */
(function () {
  'use strict';
  var PX = window.PoxStar;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var JUEGOS = []; try { JUEGOS = JSON.parse($('#datos-juegos').textContent); } catch (e) {}
  var porId = {}; JUEGOS.forEach(function (j) { porId[j.id] = j; });
  var listo = function () { $('#contenido').classList.add('listo'); };
  if (!PX) { $('#sin-core').hidden = false; listo(); return; }

  /* avatares originales en pixel art: 6 dibujos × 2 colores */
  var DIBUJOS = [
    ['...##...', '...##...', '########', '.######.', '..####..', '.##..##.', '##....##', '........'],   // estrella
    ['..####..', '.######.', '##.##.##', '########', '########', '##.##.##', '#.#..#.#', '........'],   // fantasmita
    ['.######.', '##.##.##', '########', '#.####.#', '##....##', '.######.', '..#..#..', '........'],   // robot
    ['..####..', '.#.##.#.', '########', '#.#..#.#', '########', '.######.', '..#..#..', '........'],   // pelota
    ['........', '..####..', '.######.', '##.##.##', '########', '.#.##.#.', '#......#', '........'],   // bicho
    ['...#....', '..###...', '.#####..', '#######.', '..#.#...', '..#.#...', '.##.##..', '........'],   // cohete
  ];
  var COLORES = [['#FF4A1C', '#111114'], ['#5B6CFF', '#FAFAF7'], ['#2F9E44', '#FAFAF7'], ['#FFD447', '#111114'], ['#E0338F', '#FAFAF7'], ['#1F9E8F', '#FAFAF7']];
  function avatar(n) {
    var d = DIBUJOS[n % 6], c = COLORES[(n + Math.floor(n / 6) * 3) % 6], ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 8 8'); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path'), path = '';
    d.forEach(function (f, y) { for (var x = 0; x < 8; x++) if (f[x] === '#') path += 'M' + x + ' ' + y + 'h1v1h-1z'; });
    p.setAttribute('d', path); p.setAttribute('fill', c[1]); s.appendChild(p);
    return { svg: s, fondo: c[0] };
  }

  function formatoTiempo(s) {
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? h + ' h ' + m + ' min' : m + ' min';
  }
  function tarjetaMini(j, boton) {
    var r = el('div', 'reciente');
    var im = el('img'); im.src = j.portada; im.alt = ''; im.loading = 'lazy'; im.width = 96; im.height = 60;
    var tx = el('div'); tx.appendChild(el('b', null, j.titulo));
    var reg = PX.juego.registro(j.id);
    tx.appendChild(el('small', null, reg ? reg.sesiones + (reg.sesiones === 1 ? ' sesión' : ' sesiones') + ' · ' + formatoTiempo(reg.segundos || 0) : 'Sin jugar todavía'));
    if (boton) tx.appendChild(boton);
    r.append(im, tx); return r;
  }
  function botonJugar(j) {
    var d = PX.juego.datos(j.id) || {}, seguir = j.guardado === 'progreso' && d.guardado;
    var a = el('a', 'btn btn-primario btn-chico', seguir ? 'Continuar' : (PX.juego.registro(j.id) ? 'Volver a jugar' : 'Jugar'));
    a.href = j.url; if (j.externo) { a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', function () { PX.juego.lanzado(j.id); }); }
    return a;
  }

  function pintar() {
    PX.logros.evaluar();
    var d = PX.datos(), perfil = d.perfil;
    // cabecera
    var av = avatar(perfil.avatar), caja = $('#avatar');
    caja.textContent = ''; caja.style.setProperty('--a', av.fondo); caja.appendChild(av.svg);
    $('#nombre').textContent = perfil.alias || 'Jugador sin nombre';
    var jugados = JUEGOS.filter(function (j) { return d.juegos[j.id] && d.juegos[j.id].sesiones > 0; });
    $('#exploracion').textContent = jugados.length + ' de ' + JUEGOS.length + ' juegos';
    $('#barra-exploracion').style.width = (jugados.length / JUEGOS.length * 100) + '%';
    $('#barra-exploracion').parentNode.setAttribute('aria-valuenow', jugados.length);
    $('#barra-exploracion').parentNode.setAttribute('aria-valuemax', JUEGOS.length);
    // alias y avatares
    $('#alias').value = perfil.alias;
    var lista = $('#avatares'); lista.textContent = '';
    for (var i = 0; i < 12; i++) (function (n) {
      var a = avatar(n), b = el('button'); b.type = 'button'; b.style.background = a.fondo; b.appendChild(a.svg);
      b.setAttribute('aria-label', 'Avatar ' + (n + 1)); b.setAttribute('aria-pressed', String(n === perfil.avatar));
      b.addEventListener('click', function () { PX.perfil.set({ avatar: n }); });
      lista.appendChild(b);
    })(i);
    // cifras
    var sesiones = Object.keys(d.juegos).reduce(function (a, k) { return a + (d.juegos[k].sesiones || 0); }, 0);
    var logros = PX.logros.lista(), obtenidos = logros.filter(function (l) { return l.fecha; });
    $('#c-juegos').textContent = jugados.length;
    $('#c-sesiones').textContent = sesiones;
    $('#c-tiempo').textContent = formatoTiempo(PX.tiempoTotal());
    $('#c-logros').textContent = obtenidos.length + ' / ' + logros.length;
    // continuar
    var cont = $('#continuar'); cont.textContent = '';
    var rec = PX.recientes(6);
    rec.forEach(function (id) { if (porId[id]) cont.appendChild(tarjetaMini(porId[id], botonJugar(porId[id]))); });
    $('#vacio-continuar').hidden = rec.length > 0;
    // favoritos
    var fav = $('#favoritos'); fav.textContent = '';
    d.favoritos.forEach(function (id) { if (porId[id]) fav.appendChild(tarjetaMini(porId[id], botonJugar(porId[id]))); });
    $('#vacio-favoritos').hidden = d.favoritos.length > 0;
    // logros
    var ul = $('#logros'); ul.textContent = '';
    logros.slice().sort(function (a, b) { return (b.fecha ? 1 : 0) - (a.fecha ? 1 : 0); }).forEach(function (l) {
      var li = el('li', 'logro' + (l.fecha ? '' : ' bloqueado'));
      li.appendChild(PX.logros.insignia(l.id, 44, !l.fecha));
      var tx = el('div'); tx.appendChild(el('b', null, l.titulo));
      tx.appendChild(el('small', null, l.texto + (l.fecha ? ' · ' + new Date(l.fecha).toLocaleDateString('es-CL') : '')));
      li.appendChild(tx); ul.appendChild(li);
    });
    $('#compartir-logros').hidden = !obtenidos.length;
    // historial por juego
    var tb = $('#historial'); tb.textContent = '';
    JUEGOS.forEach(function (j) {
      var r = d.juegos[j.id]; if (!r || !r.sesiones) return;
      var tr = el('tr');
      tr.append(el('th', null, j.titulo), el('td', null, r.sesiones), el('td', null, formatoTiempo(r.segundos || 0)), el('td', null, r.ultima ? new Date(r.ultima).toLocaleDateString('es-CL') : '—'));
      tb.appendChild(tr);
    });
    $('#vacio-historial').hidden = jugados.length > 0;
    $('#tabla-historial').hidden = !jugados.length;
    // preferencias
    $('#p-avisos').checked = d.prefs.avisos;
    $('#p-sonido').checked = d.prefs.sonido;
    $('#sin-almacenamiento').hidden = PX.disponible;
  }

  $('#form-alias').addEventListener('submit', function (e) {
    e.preventDefault();
    PX.perfil.set({ alias: $('#alias').value.trim() });
    PX.avisar('Nombre guardado');
  });
  $('#p-avisos').addEventListener('change', function () { PX.prefs.set({ avisos: this.checked }); });
  $('#p-sonido').addEventListener('change', function () { PX.prefs.set({ sonido: this.checked }); });

  // exportar / importar / borrar
  $('#exportar').addEventListener('click', function () {
    var b = new Blob([PX.exportar()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'mi-poxstar-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('#importar').addEventListener('change', function () {
    var f = this.files[0]; if (!f) return;
    var lector = new FileReader();
    lector.onload = function () {
      try { PX.importar(String(lector.result)); PX.avisar('Perfil importado'); }
      catch (err) { $('#estado-datos').textContent = 'No se pudo importar: ' + err.message; }
    };
    lector.readAsText(f);
    this.value = '';
  });
  var dlg = $('#dlg-borrar');
  $('#borrar').addEventListener('click', function () { $('#confirmar-texto').value = ''; $('#confirmar-borrar').disabled = true; dlg.showModal(); });
  $('#confirmar-texto').addEventListener('input', function () { $('#confirmar-borrar').disabled = this.value.trim().toUpperCase() !== 'BORRAR'; });
  $('#confirmar-borrar').addEventListener('click', function () { PX.borrar(); dlg.close(); PX.avisar('Perfil de PoxStar borrado. Tus partidas siguen intactas.'); });

  // tarjeta para compartir los logros
  $('#compartir-logros').addEventListener('click', function () {
    var c = $('#lienzo-logros'), ctx = c.getContext('2d'), W = 1080, d = PX.datos();
    var obt = PX.logros.lista().filter(function (l) { return l.fecha; });
    ctx.fillStyle = '#FF4A1C'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#111114'; ctx.fillRect(60, 60, W - 120, W - 120);
    ctx.textAlign = 'center'; ctx.fillStyle = '#FAFAF7';
    ctx.font = '900 92px Archivo, system-ui, sans-serif'; ctx.fillText('★ poxstar', W / 2, 220);
    ctx.font = '800 44px Archivo, system-ui, sans-serif'; ctx.fillStyle = '#FFD447'; ctx.fillText((d.perfil.alias || 'Mis logros').slice(0, 24), W / 2, 310);
    ctx.font = '900 220px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#FAFAF7'; ctx.fillText(String(obt.length), W / 2, 560);
    ctx.font = '800 48px Archivo, system-ui, sans-serif'; ctx.fillText(obt.length === 1 ? 'logro desbloqueado' : 'logros desbloqueados', W / 2, 640);
    ctx.font = '600 34px Archivo, system-ui, sans-serif'; ctx.fillStyle = '#B9B8C6';
    obt.slice(-4).reverse().forEach(function (l, i) { ctx.fillText('★ ' + l.titulo, W / 2, 740 + i * 52); });
    ctx.fillStyle = '#FF4A1C'; ctx.font = '700 38px Archivo, system-ui, sans-serif'; ctx.fillText('poxstar.com', W / 2, 980);
    c.hidden = false;
    c.toBlob(function (b) {
      var f = new File([b], 'mis-logros-poxstar.png', { type: 'image/png' });
      var a = $('#bajar-logros'); a.href = URL.createObjectURL(b); a.hidden = false;
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: 'Mis logros en PoxStar: https://poxstar.com' }).catch(function () {});
    }, 'image/png');
  });

  PX.events.on('profile_changed', pintar);
  PX.events.on('favorite_changed', pintar);
  window.addEventListener('storage', pintar);
  pintar();
  listo();
})();
