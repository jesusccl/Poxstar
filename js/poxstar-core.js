/* ══════════════════════════════════════════════════════════════════
   PoxStar Core — lo que comparten el portal y los juegos.

   Perfil local (sin cuenta), favoritos, juegos recientes, sesiones y
   tiempo jugado, logros y avisos. Todo se guarda en ESTE navegador, en
   una sola clave propia (`poxstar_v1`), con versión para poder migrar.
   Las partidas de cada juego NO se tocan: los logros que dependen de un
   juego leen sus claves en solo lectura.

   En un juego basta con:
     <script src="js/poxstar-core.js" data-juego="pichanga" defer></script>
   Si este archivo falla o el almacenamiento está bloqueado, el juego
   sigue funcionando igual: nada de aquí es imprescindible.

   API: window.PoxStar (ver docs/POXSTAR-CORE.md).
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PoxStar) return;

  var CLAVE = 'poxstar_v1';
  var VERSION = 1;

  /* catalogo:inicio — lo escribe tools/construir.mjs desde data/juegos.json; no editar a mano */
  var CATALOGO = [{"id":"el-caleuche","titulo":"El Caleuche","arcade":false,"externo":false,"url":"caleuche.html"},{"id":"pichanga","titulo":"Pichanga","arcade":false,"externo":false,"url":"pichanga.html"},{"id":"battle-universe","titulo":"Battle Universe","arcade":false,"externo":false,"url":"battle-universe.html"},{"id":"polemon","titulo":"Polemon","arcade":false,"externo":false,"url":"polemon.html"},{"id":"furious-cars-2","titulo":"Furious Cars 2","arcade":false,"externo":false,"url":"furious-cars-2.html"},{"id":"republica-de-lemuy","titulo":"República de Lemuy","arcade":false,"externo":true,"url":"https://dell.taila1b256.ts.net/"},{"id":"putup","titulo":"Putup","arcade":false,"externo":false,"url":"putup.html"},{"id":"carrera-loca","titulo":"Carrera Loca","arcade":true,"externo":false,"url":"carrera-loca.html"},{"id":"breach-2044","titulo":"BREACH // 2044","arcade":true,"externo":false,"url":"breach-2044.html"},{"id":"neon-runner","titulo":"NEON RUNNER","arcade":true,"externo":false,"url":"neon-runner.html"},{"id":"daemon","titulo":"DAEMON","arcade":true,"externo":false,"url":"daemon.html"},{"id":"furious-cars","titulo":"Furious Cars 1","arcade":true,"externo":false,"url":"furious-cars.html"}];
  /* catalogo:fin */

  /* ── almacenamiento seguro ─────────────────────────────────────── */
  var disponible = true;
  function leerCrudo(k) { try { return window.localStorage.getItem(k); } catch (e) { disponible = false; return null; } }
  function escribirCrudo(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { disponible = false; return false; } }
  function borrarCrudo(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function leerJSON(k) { var v = leerCrudo(k); if (v == null) return null; try { return JSON.parse(v); } catch (e) { return null; } }

  function nuevo() {
    return {
      version: VERSION,
      creado: new Date().toISOString(),
      perfil: { alias: '', avatar: 0 },
      prefs: { avisos: true, sonido: true },
      favoritos: [],
      juegos: {},          // id → { primera, ultima, sesiones, segundos }
      dias: [],            // días (AAAA-MM-DD) con alguna partida
      logros: {},          // id → fecha ISO
    };
  }
  function migrar(d) {
    if (!d || typeof d !== 'object') return nuevo();
    var base = nuevo();
    // v1 es la primera versión: aquí irán las migraciones futuras (if (d.version < 2) {...})
    var r = {
      version: VERSION,
      creado: typeof d.creado === 'string' ? d.creado : base.creado,
      perfil: Object.assign(base.perfil, d.perfil && typeof d.perfil === 'object' ? d.perfil : {}),
      prefs: Object.assign(base.prefs, d.prefs && typeof d.prefs === 'object' ? d.prefs : {}),
      favoritos: Array.isArray(d.favoritos) ? d.favoritos.filter(function (x) { return typeof x === 'string'; }) : [],
      juegos: d.juegos && typeof d.juegos === 'object' ? d.juegos : {},
      dias: Array.isArray(d.dias) ? d.dias.filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x); }).slice(-400) : [],
      logros: d.logros && typeof d.logros === 'object' ? d.logros : {},
    };
    r.perfil.alias = String(r.perfil.alias || '').slice(0, 24);
    r.perfil.avatar = Math.max(0, Math.min(11, r.perfil.avatar | 0));
    return r;
  }
  var estado = migrar(leerJSON(CLAVE));
  function guardar() { escribirCrudo(CLAVE, JSON.stringify(estado)); }

  /* ── eventos ───────────────────────────────────────────────────── */
  var oyentes = {};
  var events = {
    on: function (nombre, fn) { (oyentes[nombre] = oyentes[nombre] || []).push(fn); return function () { events.off(nombre, fn); }; },
    off: function (nombre, fn) { oyentes[nombre] = (oyentes[nombre] || []).filter(function (f) { return f !== fn; }); },
    emit: function (nombre, datos) {
      datos = datos || {};
      (oyentes[nombre] || []).concat(oyentes['*'] || []).forEach(function (fn) { try { fn(datos, nombre); } catch (e) {} });
      evaluarLogros(nombre, datos);
    },
  };

  /* ── utilidades ────────────────────────────────────────────────── */
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function porId(id) { for (var i = 0; i < CATALOGO.length; i++) if (CATALOGO[i].id === id) return CATALOGO[i]; return null; }
  function registro(id) {
    var j = estado.juegos[id];
    if (!j) j = estado.juegos[id] = { primera: new Date().toISOString(), ultima: null, sesiones: 0, segundos: 0 };
    return j;
  }
  function numero(k) { var v = parseFloat(leerCrudo(k)); return isFinite(v) ? v : 0; }

  /* ── sesiones de juego ─────────────────────────────────────────── */
  var sesion = null;
  function iniciarJuego(id) {
    if (!porId(id) || sesion) return;
    var j = registro(id);
    j.sesiones += 1; j.ultima = new Date().toISOString();
    var d = hoy(); if (estado.dias.indexOf(d) < 0) estado.dias.push(d);
    guardar();
    sesion = { id: id, desde: Date.now(), acumulado: 0 };
    events.emit('game_started', { gameId: id });
    // el tiempo cuenta solo con la pestaña visible; se apunta cada 15 s y al salir
    document.addEventListener('visibilitychange', function () { if (document.hidden) apuntarTiempo(); else if (sesion) sesion.desde = Date.now(); });
    window.addEventListener('pagehide', apuntarTiempo);
    setInterval(function () { if (!document.hidden) apuntarTiempo(); }, 15000);
  }
  function apuntarTiempo() {
    if (!sesion || !sesion.desde) return;
    var s = Math.round((Date.now() - sesion.desde) / 1000);
    sesion.desde = document.hidden ? 0 : Date.now();
    if (s <= 0 || s > 3600) return;           // un salto enorme es un reloj raro: no se cuenta
    estado = migrar(leerJSON(CLAVE) || estado); // otra pestaña pudo escribir mientras tanto
    registro(sesion.id).segundos += s;
    guardar();
  }
  // Abrir un juego que no puede llevar este archivo (Lemuy, en otro servidor) desde el portal
  function registrarLanzamiento(id) {
    var j = registro(id);
    j.sesiones += 1; j.ultima = new Date().toISOString();
    var d = hoy(); if (estado.dias.indexOf(d) < 0) estado.dias.push(d);
    guardar();
    events.emit('game_started', { gameId: id, externo: true });
  }

  /* ── favoritos y recientes ─────────────────────────────────────── */
  var favoritos = {
    es: function (id) { return estado.favoritos.indexOf(id) >= 0; },
    alternar: function (id) {
      var i = estado.favoritos.indexOf(id);
      if (i >= 0) estado.favoritos.splice(i, 1); else estado.favoritos.push(id);
      guardar();
      events.emit('favorite_changed', { gameId: id, favorito: i < 0 });
      return i < 0;
    },
    lista: function () { return estado.favoritos.slice(); },
  };
  function recientes(n) {
    return Object.keys(estado.juegos)
      .filter(function (id) { return porId(id) && estado.juegos[id].ultima; })
      .sort(function (a, b) { return estado.juegos[b].ultima.localeCompare(estado.juegos[a].ultima); })
      .slice(0, n || 6);
  }

  /* ── lo que cada juego guarda (solo lectura) ───────────────────── */
  var lectores = {
    'battle-universe': function () {
      var p = leerJSON('bu_progreso_v1'), est = p && Array.isArray(p.estrellas) ? p.estrellas : [];
      var des = leerJSON('bu_desafio_v1');
      return { guardado: est.some(Boolean), sectores: est.filter(Boolean).length, estrellas: est.reduce(function (a, b) { return a + (b | 0); }, 0), tresEstrellas: est.some(function (x) { return x >= 3; }), desafios: des ? Object.keys(des).length : 0 };
    },
    'el-caleuche': function () {
      var s = leerJSON('caleuche_v1'), g = s && s.global && typeof s.global === 'object' ? s.global : {};
      var r = s && Array.isArray(s.ranuras) ? s.ranuras.filter(Boolean) : [];
      return { guardado: r.length > 0, capitulo: g.capitulos | 0, finales: g.finales ? Object.keys(g.finales).length : 0, logros: g.logros && typeof g.logros === 'object' ? g.logros : {} };
    },
    'polemon': function () {
      var s = leerJSON('polemon_save_v1') || leerJSON('bolsimon_save_v1');
      if (!s || typeof s !== 'object') return { guardado: false, capturas: 0, medallas: 0 };
      return { guardado: true, capturas: s.dex && s.dex.caught ? Object.keys(s.dex.caught).length : 0, medallas: Array.isArray(s.badges) ? s.badges.filter(Boolean).length : 0 };
    },
    'putup': function () {
      var s = leerJSON('putup-v1');
      return { guardado: !!s, videos: s && Array.isArray(s.videos) ? s.videos.length : 0, subs: s ? (s.subs | 0) : 0 };
    },
    'furious-cars-2': function () {
      var mejor = 0;
      [1, 3, 5].forEach(function (v) { var t = numero('fc2_best_' + v); if (t > 0 && (!mejor || t < mejor)) mejor = t; });
      return { guardado: mejor > 0, mejorTiempo: mejor };
    },
    'carrera-loca': function () { return { record: numero('carreraLocaBest') }; },
    'breach-2044': function () { return { record: numero('pox-breach-best') }; },
    'neon-runner': function () { return { record: numero('pox-runner-best') }; },
    'daemon': function () { return { record: numero('pox-daemon-best') }; },
    'furious-cars': function () { return { record: numero('furiousCarsBest') }; },
  };
  function datosDeJuego(id) { try { return lectores[id] ? lectores[id]() : {}; } catch (e) { return {}; } }

  /* ── logros ────────────────────────────────────────────────────── */
  // cat: exploracion, participacion, arcade, deportes, estrategia, aventuras, carreras, especiales, terror
  function jugados() { return Object.keys(estado.juegos).filter(function (id) { return porId(id) && estado.juegos[id].sesiones > 0; }); }
  var LOGROS = [
    { id: 'primera-partida', cat: 'exploracion', titulo: 'Primera partida', texto: 'Abrir un juego de PoxStar por primera vez.', cumple: function () { return jugados().length >= 1; } },
    { id: 'explorador', cat: 'exploracion', titulo: 'Explorador', texto: 'Probar cinco juegos diferentes.', cumple: function () { return jugados().length >= 5; } },
    { id: 'coleccionista', cat: 'exploracion', titulo: 'Coleccionista', texto: 'Probar todos los juegos del catálogo.', cumple: function () { var j = jugados(); return CATALOGO.every(function (g) { return j.indexOf(g.id) >= 0; }); } },
    { id: 'favorito', cat: 'participacion', titulo: 'Favorito', texto: 'Guardar tu primer juego favorito.', cumple: function () { return estado.favoritos.length >= 1; } },
    { id: 'jugador-frecuente', cat: 'participacion', titulo: 'Jugador frecuente', texto: 'Jugar en cinco días diferentes.', cumple: function () { return estado.dias.length >= 5; } },
    { id: 'una-hora', cat: 'participacion', titulo: 'Una hora en PoxStar', texto: 'Sumar una hora de juego desde que existe Mi PoxStar.', cumple: function () { return tiempoTotal() >= 3600; } },
    { id: 'arcade-lover', cat: 'arcade', titulo: 'Arcade lover', texto: 'Probar todos los arcades de bolsillo.', cumple: function () { var j = jugados(); return CATALOGO.filter(function (g) { return g.arcade; }).every(function (g) { return j.indexOf(g.id) >= 0; }); } },
    { id: 'primer-record', cat: 'arcade', titulo: 'Primer récord', texto: 'Tener un récord guardado en cualquier arcade.', cumple: function () { return CATALOGO.some(function (g) { return g.arcade && (datosDeJuego(g.id).record || 0) > 0; }); } },
    { id: 'pichanga-saque', juego: 'pichanga', cat: 'deportes', titulo: 'Saque inicial', texto: 'Entrar a la cancha de Pichanga.', cumple: function () { return (estado.juegos.pichanga || {}).sesiones > 0; } },
    { id: 'bu-primer-planeta', cat: 'estrategia', titulo: 'Primer planeta conquistado', texto: 'Conquistar un planeta en Battle Universe.', evento: 'planet_conquered', juego: 'battle-universe' },
    { id: 'bu-primer-sector', juego: 'battle-universe', cat: 'estrategia', titulo: 'Primer sector', texto: 'Ganar un sector de la campaña de Battle Universe.', cumple: function () { return datosDeJuego('battle-universe').sectores >= 1; } },
    { id: 'bu-tres-estrellas', juego: 'battle-universe', cat: 'estrategia', titulo: 'Tres estrellas', texto: 'Ganar un sector de Battle Universe con tres estrellas.', cumple: function () { return !!datosDeJuego('battle-universe').tresEstrellas; } },
    { id: 'bu-campana', juego: 'battle-universe', cat: 'estrategia', titulo: 'El universo es tuyo', texto: 'Completar los doce sectores de la campaña de Battle Universe.', cumple: function () { return datosDeJuego('battle-universe').sectores >= 12; } },
    { id: 'bu-desafio', juego: 'battle-universe', cat: 'estrategia', titulo: 'Desafío del día', texto: 'Ganar un Desafío del día en Battle Universe.', cumple: function () { return datosDeJuego('battle-universe').desafios >= 1; } },
    { id: 'polemon-captura', juego: 'polemon', cat: 'aventuras', titulo: 'Primera captura', texto: 'Tener un Polemon capturado en tu partida.', cumple: function () { return datosDeJuego('polemon').capturas >= 1; } },
    { id: 'polemon-coleccion', juego: 'polemon', cat: 'aventuras', titulo: 'Coleccionista de criaturas', texto: 'Capturar 30 especies en Polemon.', cumple: function () { return datosDeJuego('polemon').capturas >= 30; } },
    { id: 'polemon-medalla', juego: 'polemon', cat: 'aventuras', titulo: 'Primera medalla', texto: 'Ganar una medalla de gimnasio en Polemon.', cumple: function () { return datosDeJuego('polemon').medallas >= 1; } },
    { id: 'putup-video', juego: 'putup', cat: 'especiales', titulo: 'Primer vídeo publicado', texto: 'Publicar un vídeo en Putup.', cumple: function () { return datosDeJuego('putup').videos >= 1; } },
    { id: 'fc2-meta', juego: 'furious-cars-2', cat: 'carreras', titulo: 'Bandera a cuadros', texto: 'Terminar una carrera en Furious Cars 2.', cumple: function () { return !!datosDeJuego('furious-cars-2').guardado; } },
    { id: 'lemuy-viaje', juego: 'republica-de-lemuy', cat: 'aventuras', titulo: 'Rumbo a Lemuy', texto: 'Entrar a República de Lemuy desde PoxStar.', cumple: function () { return ((estado.juegos['republica-de-lemuy'] || {}).sesiones || 0) > 0; } },
    { id: 'caleuche-la-carta', juego: 'el-caleuche', cat: 'terror', titulo: 'La carta', texto: 'Leer la carta de Tomás en El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['la-carta']; } },
    { id: 'caleuche-pueblo-fantasma', juego: 'el-caleuche', cat: 'terror', titulo: 'Pueblo fantasma', texto: 'Revisar las cuatro casas abiertas del pueblo en El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['pueblo-fantasma']; } },
    { id: 'caleuche-frecuencia-perdida', juego: 'el-caleuche', cat: 'terror', titulo: 'Frecuencia perdida', texto: 'Logro secreto de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['frecuencia-perdida']; } },
    { id: 'caleuche-mala-hora', juego: 'el-caleuche', cat: 'terror', titulo: 'Mala hora', texto: 'Logro secreto de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['mala-hora']; } },
    { id: 'caleuche-invitado-especial', juego: 'el-caleuche', cat: 'terror', titulo: 'Invitado especial', texto: 'Aceptar la invitación y quedarse en la fiesta de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['invitado-especial']; } },
    { id: 'caleuche-coleccionista', juego: 'el-caleuche', cat: 'terror', titulo: 'Archivo completo', texto: 'Reunir todos los documentos esenciales en una partida de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['coleccionista']; } },
    { id: 'caleuche-sin-mirar-atras', juego: 'el-caleuche', cat: 'terror', titulo: 'Sin mirar atrás', texto: 'Cruzar el pasillo del Caleuche sin mirar atrás.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['sin-mirar-atras']; } },
    { id: 'caleuche-el-ultimo-pasajero', juego: 'el-caleuche', cat: 'terror', titulo: 'El último pasajero', texto: 'Tomar el lugar de tu hermano en El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['el-ultimo-pasajero']; } },
    { id: 'caleuche-amanece-en-chiloe', juego: 'el-caleuche', cat: 'terror', titulo: 'Amanece en Chiloé', texto: 'Logro secreto de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['amanece-en-chiloe']; } },
    { id: 'caleuche-siete-anos-despues', juego: 'el-caleuche', cat: 'terror', titulo: 'Siete años después', texto: 'Volver a casa sin Tomás en El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['siete-anos-despues']; } },
    { id: 'caleuche-todas-las-historias', juego: 'el-caleuche', cat: 'terror', titulo: 'Todas las historias', texto: 'Descubrir los cuatro finales de El Caleuche.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['todas-las-historias']; } },
    { id: 'caleuche-hijo-de-la-isla', juego: 'el-caleuche', cat: 'terror', titulo: 'Hijo de la isla', texto: 'Terminar El Caleuche sin que nadie te atrape.', cumple: function () { return !!(datosDeJuego('el-caleuche').logros || {})['hijo-de-la-isla']; } },
  ];
  function tiempoTotal() { var t = 0; for (var id in estado.juegos) t += estado.juegos[id].segundos || 0; return t; }
  var evaluando = false;
  function evaluarLogros(evento, datos) {
    if (evaluando) return [];
    evaluando = true;
    var nuevos = [];
    LOGROS.forEach(function (l) {
      if (estado.logros[l.id]) return;
      var ok = false;
      try { ok = l.evento ? (evento === l.evento && (!l.juego || datos.gameId === l.juego)) : (l.cumple ? l.cumple() : false); } catch (e) { ok = false; }
      if (ok) { estado.logros[l.id] = new Date().toISOString(); nuevos.push(l); }
    });
    if (nuevos.length) {
      guardar();
      nuevos.forEach(function (l) {
        avisar('Logro desbloqueado: ' + l.titulo, { logro: l });
        (oyentes.achievement_unlocked || []).forEach(function (fn) { try { fn({ id: l.id }); } catch (e) {} });
      });
    }
    evaluando = false;
    return nuevos;
  }

  /* ── avisos (discretos, abajo, sin bloquear nada) ──────────────── */
  var caja = null;
  function avisar(texto, opts) {
    if (!estado.prefs.avisos || !document.body) return;
    if (!caja) {
      caja = document.createElement('div');
      caja.setAttribute('role', 'status'); caja.setAttribute('aria-live', 'polite');
      caja.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;display:grid;gap:8px;pointer-events:none;width:max-content;max-width:calc(100vw - 32px)';
      document.body.appendChild(caja);
    }
    var a = document.createElement('div');
    a.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 16px 10px 10px;border-radius:12px;background:#111114;color:#FAFAF7;font:600 14px/1.3 Archivo,system-ui,sans-serif;box-shadow:0 10px 30px -12px rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.12);opacity:0;transform:translateY(8px);transition:opacity .25s,transform .25s';
    if (opts && opts.logro) a.appendChild(insignia(opts.logro, 30));
    a.appendChild(document.createTextNode(texto));
    caja.appendChild(a);
    requestAnimationFrame(function () { a.style.opacity = '1'; a.style.transform = 'none'; });
    if (opts && opts.logro && estado.prefs.sonido) campanita();
    setTimeout(function () { a.style.opacity = '0'; setTimeout(function () { a.remove(); }, 300); }, 4200);
  }
  function campanita() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var c = avisar.ctx || (avisar.ctx = new AC());
      if (c.state !== 'running') return;          // sin gesto previo no suena: mejor callar que molestar
      [880, 1320].forEach(function (f, i) {
        var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.09;
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) {}
  }

  /* ── insignias en pixel art: la estrella de PoxStar sobre el color de su categoría ── */
  var COLOR_CAT = { exploracion: '#FF4A1C', participacion: '#FFB020', arcade: '#E0338F', deportes: '#2F9E44', estrategia: '#5B6CFF', aventuras: '#1F9E8F', carreras: '#D7261E', especiales: '#8B5CF6', terror: '#9B2A22' };
  var ESTRELLA = ['.......#.......', '......###......', '......###......', '.....#####.....', '###############', '.#############.', '..###########..', '...#########...', '...#########...', '..#####.#####..', '..####...####..', '.###.......###.', '.##.........##.'];
  function insignia(l, tam, apagada) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 17 17'); s.setAttribute('width', tam || 48); s.setAttribute('height', tam || 48);
    s.setAttribute('aria-hidden', 'true'); s.style.flex = 'none'; s.setAttribute('shape-rendering', 'crispEdges');
    var col = apagada ? '#6B6B73' : (COLOR_CAT[l.cat] || '#FF4A1C');
    var fondo = document.createElementNS(ns, 'path');
    fondo.setAttribute('d', 'M2 0h13v1h1v1h1v13h-1v1h-1v1H2v-1H1v-1H0V2h1V1h1z'); fondo.setAttribute('fill', col);
    s.appendChild(fondo);
    var d = '';
    ESTRELLA.forEach(function (fila, y) { for (var x = 0; x < fila.length; x++) if (fila[x] === '#') d += 'M' + (x + 1) + ' ' + (y + 2) + 'h1v1h-1z'; });
    var est = document.createElementNS(ns, 'path');
    est.setAttribute('d', d); est.setAttribute('fill', apagada ? '#3A3A40' : '#FAFAF7');
    s.appendChild(est);
    return s;
  }

  /* ── perfil: exportar, importar, borrar ────────────────────────── */
  function exportar() { return JSON.stringify({ tipo: 'poxstar-perfil', exportado: new Date().toISOString(), datos: estado }, null, 2); }
  function importar(texto) {
    var o = JSON.parse(texto);
    if (!o || o.tipo !== 'poxstar-perfil' || !o.datos) throw new Error('Ese archivo no es un perfil de PoxStar.');
    estado = migrar(o.datos);
    guardar();
    events.emit('profile_changed', {});
    return true;
  }
  function borrar() {               // solo el perfil de PoxStar: las partidas de cada juego quedan intactas
    borrarCrudo(CLAVE);
    estado = nuevo();
    events.emit('profile_changed', {});
  }

  // otra pestaña cambió el perfil: lo releemos
  window.addEventListener('storage', function (e) { if (e.key === CLAVE) estado = migrar(leerJSON(CLAVE)); });

  window.PoxStar = {
    version: VERSION,
    get disponible() { return disponible; },
    catalogo: CATALOGO,
    events: events,
    datos: function () { return JSON.parse(JSON.stringify(estado)); },
    perfil: {
      get: function () { return Object.assign({}, estado.perfil); },
      set: function (p) { estado.perfil = migrar({ perfil: Object.assign({}, estado.perfil, p) }).perfil; guardar(); events.emit('profile_changed', {}); },
    },
    prefs: {
      get: function () { return Object.assign({}, estado.prefs); },
      set: function (p) { Object.assign(estado.prefs, p); guardar(); },
    },
    juego: { iniciar: iniciarJuego, lanzado: registrarLanzamiento, datos: datosDeJuego, registro: function (id) { return estado.juegos[id] ? Object.assign({}, estado.juegos[id]) : null; } },
    favoritos: favoritos,
    recientes: recientes,
    tiempoTotal: tiempoTotal,
    logros: {
      lista: function () { return LOGROS.map(function (l) { return { id: l.id, cat: l.cat, titulo: l.titulo, texto: l.texto, juego: l.juego || null, fecha: estado.logros[l.id] || null }; }); },
      evaluar: function () { return evaluarLogros('check', {}); },
      insignia: function (id, tam, apagada) { var l = LOGROS.filter(function (x) { return x.id === id; })[0]; return l ? insignia(l, tam, apagada) : null; },
    },
    avisar: avisar,
    exportar: exportar,
    importar: importar,
    borrar: borrar,
  };

  // Si este script lo carga un juego (data-juego="..."), se registra la sesión
  var yo = document.currentScript;
  var idJuego = yo && yo.getAttribute('data-juego');
  if (idJuego) {
    var arrancar = function () { iniciarJuego(idJuego); evaluarLogros('check', {}); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
  }
})();
