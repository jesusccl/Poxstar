// Interfaz: capas del DOM (menú, paneles, HUD, inventario, diario, documentos,
// radio, elecciones, pausa, final). Todo lo que se ve encima del lienzo.
import * as THREE from 'three';
import { J, emit, on, clamp } from './estado.js';
import { DOCS, OBJETOS, CAPITULOS, EMISORAS, FINALES, ESENCIALES } from './textos.js';
import { objetivoActual, opcionales, textoReloj, hecho, completar, porcentaje } from './narrativa.js';
import { foco, textoDe } from './interacciones.js';
import { global, ranuras } from './guardado.js';
import { ajustar, guardarAjustes, POR_DEFECTO } from './config.js';
import { estadoEntrada, limpiar, soltarPuntero } from './entrada.js';
import { LOGROS } from './logros.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const raiz = $('#raiz');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ── capas ─────────────────────────────────────────────────────────── */
const pila = [];        // capas modales abiertas sobre el juego
let modoPrevio = 'juego';
export function abrirCapa(id, o = {}) {
  const el = $('#' + id); if (!el) return;
  if (!pila.includes(id)) pila.push(id);
  el.classList.add('visible');
  if (J.modo === 'juego') { modoPrevio = 'juego'; J.modo = 'panel'; soltarPuntero(); limpiar(); }
  if (!o.sinFoco) setTimeout(() => { const f = el.querySelector('[data-foco]') || el.querySelector('button:not([disabled]), input, a'); f && f.focus({ preventScroll: true }); }, 30);
  emit('capaAbierta', id);
}
export function cerrarCapa(id) {
  id = id || pila[pila.length - 1]; if (!id) return;
  const el = $('#' + id); el && el.classList.remove('visible');
  const i = pila.indexOf(id); if (i >= 0) pila.splice(i, 1);
  emit('capaCerrada', id);
  if (!pila.length && J.modo === 'panel') { J.modo = modoPrevio; limpiar(); if (J.modo === 'juego') pedirPuntero(); }
}
export const capaAbierta = () => pila[pila.length - 1] || null;
export function cerrarTodo() { [...pila].reverse().forEach(c => { $('#' + c).classList.remove('visible'); }); pila.length = 0; }
function pedirPuntero() {
  if (estadoEntrada.tactil || J.prueba) return;
  const l = $('#lienzo'); try { const p = l.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (e) {}
}
export function mostrar(id, si) { $('#' + id).classList.toggle('visible', !!si); }

$$('[data-cerrar]').forEach(b => b.addEventListener('click', () => cerrarCapa(b.closest('.capa').id)));
// clic fuera de la tarjeta cierra (salvo elección y final)
$$('.capa').forEach(c => c.addEventListener('pointerdown', e => {
  if (e.target === c && !['eleccion', 'final', 'aviso', 'carga', 'menu'].includes(c.id) && pila.includes(c.id)) cerrarCapa(c.id);
}));

/* ── HUD ───────────────────────────────────────────────────────────── */
const hud = { mensajes: $('#mensajes'), subs: $('#subs'), accion: $('#accion'), accionT: $('#accion-t'), accionK: $('#accion-k'), mira: $('#mira'), obj: $('#objetivo'), objT: $('#objetivo-t'), objC: $('#objetivo-c'), bat: $('#bateria'), batI: $('#bateria i') };
export function mostrarHud(si) { $('#hud').classList.toggle('oculto', !si); $('#tactil').classList.toggle('oculto', !si || !estadoEntrada.tactil); raiz.classList.toggle('jugando', !!si); }

const vistos = new Map();
export function mensaje(t, seg = 4.5) {
  if (!t) return;
  const ahora = performance.now();
  if (vistos.get(t) > ahora - 1500) return; vistos.set(t, ahora);
  const p = document.createElement('p'); p.textContent = t; hud.mensajes.appendChild(p);
  while (hud.mensajes.children.length > 3) hud.mensajes.firstChild.remove();
  setTimeout(() => { p.style.transition = 'opacity .8s'; p.style.opacity = 0; setTimeout(() => p.remove(), 800); }, seg * 1000);
}
on('mensaje', t => mensaje(t));

// subtítulos y diálogos
let colaSubs = Promise.resolve(), subActual = null, saltar = null;
export function subtitulo(linea, seg) {
  const m = /^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .]+):\s*(.*)$/.exec(linea);
  hud.subs.innerHTML = '';
  const p = document.createElement('p');
  p.style.fontSize = (18 * (J.ajustes.tamSubtitulos || 1)) + 'px';
  if (m) p.innerHTML = '<b>' + esc(m[1]) + ':</b> ' + esc(m[2]);
  else { p.innerHTML = '<i>' + esc(linea) + '</i>'; }
  hud.subs.appendChild(p); subActual = p;
  return new Promise(res => {
    const fin = () => { saltar = null; if (subActual === p) { p.remove(); subActual = null; } res(); };
    const t = setTimeout(fin, seg * 1000);
    saltar = () => { clearTimeout(t); fin(); };
  });
}
export function saltarSubtitulo() { if (saltar) { saltar(); return true; } return false; }
const durLinea = l => clamp(1.6 + l.length * 0.055, 2.2, 7.5);
export function dialogo(o) {
  const lineas = o.lineas || [];
  J.enDialogo = (J.enDialogo || 0) + 1;
  colaSubs = colaSubs.then(async () => {
    for (const l of lineas) {
      const m = /^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .]+):/.exec(l);
      if (m && J.sonido) {
        const quien = o.voz && (!o.vozDe || o.vozDe === m[1]) ? o.voz : vozDe(m[1]);
        J.sonido.voz(quien, l, o.pos || null, { radio: o.radio });
      }
      await subtitulo(l, durLinea(l) * (o.ritmo || 1));
    }
  }).then(() => { J.enDialogo--; o.alTerminar && o.alTerminar(); }).catch(e => { J.enDialogo--; console.error(e); });
  return colaSubs;
}
function vozDe(n) {
  n = n.toLowerCase();
  if (n.includes('tomás') || n.includes('tomas')) return 'tomas';
  if (n.includes('mamá') || n.includes('mama') || n.includes('señora') || n.includes('rosa') || n.includes('locutora')) return 'mama';
  if (n.includes('mujer')) return 'mujer';
  if (n.includes('capitán')) return 'capitan';
  if (n.includes('abuelo')) return 'abuelo';
  if (n.includes('matías')) return 'matias';
  if (n.includes('locutor')) return 'locutor';
  if (n.includes('niñ')) return 'nino';
  return 'hombre';
}
on('dialogo', o => dialogo(o));

// subtítulos de sonidos ([trueno], [música lejana]...)
let ultSonido = 0;
export function subSonido(t) {
  if (!J.ajustes.subtitulos || J.enDialogo || J.modo !== 'juego') return;
  const a = performance.now(); if (a - ultSonido < 2500) return; ultSonido = a;
  if (subActual) return;
  const p = document.createElement('p'); p.className = 'sonido'; p.style.fontSize = (15 * (J.ajustes.tamSubtitulos || 1)) + 'px'; p.innerHTML = '<i>[' + esc(t) + ']</i>';
  hud.subs.appendChild(p); setTimeout(() => p.remove(), 2400);
}
on('subSonido', subSonido);

// grabaciones (casetes): suena y se subtitula; el jugador puede seguir moviéndose
on('reproducir', o => {
  const d = DOCS[o.doc]; if (!d) return;
  J.inv.doc(o.doc, false);
  const pos = o.x != null ? { x: o.x, y: o.y ?? 1, z: o.z } : null;
  if (J.sonido) J.sonido.uno('clic', pos);
  if (o.doc === 'casete-cumple' && J.musica) J.musica.tocar('radio', { vol: 0.5, deg: 0 });
  dialogo({ lineas: d.texto, pos, radio: true, ritmo: 1.05, alTerminar: () => { if (o.doc === 'casete-cumple' && J.musica) J.musica.detener(0.4); o.alTerminar && o.alTerminar(); } });
});

// acción sobre lo enfocado
on('foco', it => {
  if (!it) { hud.accion.classList.remove('visible'); hud.mira.classList.remove('activa'); return; }
  hud.accionT.textContent = textoDe(it) || ''; hud.accion.classList.add('visible'); hud.mira.classList.add('activa');
  hud.accionK.textContent = estadoEntrada.tactil ? 'Usar' : estadoEntrada.mando ? 'A' : 'E';
});

// objetivo
export function actualizarObjetivo(resaltar = true) {
  if (!J.partida) return;
  const o = objetivoActual();
  hud.objC.textContent = 'Capítulo ' + J.partida.capitulo + ' · ' + textoReloj();
  hud.objT.textContent = o ? o.texto : (J.partida.capitulo === 6 ? 'Elige.' : '');
  if (resaltar) { hud.obj.classList.add('visible'); clearTimeout(hud.objTo); hud.objTo = setTimeout(() => hud.obj.classList.remove('visible'), 7000); }
}
on('objetivo', id => { if (CAPITULOS[J.partida.capitulo] && CAPITULOS[J.partida.capitulo].objetivos.some(o => o[0] === id)) { emit('sonido', { tipo: 'papel' }); } setTimeout(() => actualizarObjetivo(), 400); });
on('objetivoProgreso', () => actualizarObjetivo());
on('cargarPartida', () => actualizarObjetivo());

// título de capítulo
export function tituloCapitulo(n) {
  const c = CAPITULOS[n]; if (!c) return;
  const el = $('#cap-titulo');
  el.querySelector('small').textContent = 'CAPÍTULO ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n];
  el.querySelector('b').textContent = c.titulo;
  el.querySelector('span').textContent = 'Puerto Escondido · ' + c.hora;
  el.classList.add('visible'); setTimeout(() => el.classList.remove('visible'), 4200);
  setTimeout(() => actualizarObjetivo(), 4400);
}
on('capitulo', n => tituloCapitulo(n));

// guardando…
on('guardado', () => { const g = $('#guardando'); g.classList.add('visible'); clearTimeout(g._t); g._t = setTimeout(() => g.classList.remove('visible'), 1600); });

// logros
let colaLogros = Promise.resolve();
on('logroObtenido', l => {
  colaLogros = colaLogros.then(() => new Promise(res => {
    const el = $('#logro'); el.innerHTML = '<small>Logro desbloqueado</small>' + esc(l.titulo);
    el.classList.add('visible'); emit('sonido', { tipo: 'campanilla' });
    setTimeout(() => { el.classList.remove('visible'); setTimeout(res, 500); }, 3800);
  }));
});

// batería y otros indicadores por cuadro
export function actualizarHud() {
  const jg = J.jugador; if (!jg || !J.partida) return;
  const tieneL = J.inv.tiene('linterna');
  const b = jg.bateria;
  hud.bat.classList.toggle('visible', tieneL && (jg.encendida || b < 0.3));
  hud.bat.classList.toggle('baja', b < 0.2);
  hud.batI.style.width = Math.round(b * 100) + '%';
}

/* ── aviso inicial ────────────────────────────────────────────────── */
export function mostrarAviso() {
  return new Promise(res => {
    $('#aviso-destellos').checked = J.ajustes.reducirDestellos;
    $('#aviso-terror').checked = J.ajustes.terrorReducido;
    $('#aviso').classList.add('visible');
    setTimeout(() => $('#aviso-ok').focus(), 50);
    $('#aviso-ok').onclick = () => {
      J.ajustes.reducirDestellos = $('#aviso-destellos').checked;
      J.ajustes.terrorReducido = $('#aviso-terror').checked;
      J.ajustes.avisoVisto = true; guardarAjustes();
      $('#aviso').classList.remove('visible'); res();
    };
  });
}

/* ── menú principal ───────────────────────────────────────────────── */
export function mostrarMenu(si) {
  $('#menu').classList.toggle('visible', si);
  if (si) {
    const hay = ranuras().some(Boolean);
    $('#m-continuar').disabled = !hay;
    $('#menu-lista [data-m="capitulos"]').disabled = global().capitulos < 2 && !global().completadas;
    setTimeout(() => { const b = $('#menu-lista button:not([disabled])'); b && b.focus({ preventScroll: true }); }, 60);
  }
}
$('#menu-lista').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b || b.tagName === 'A') return;
  emit('iniciarAudio');
  const m = b.dataset.m;
  emit('sonido', { tipo: 'clic' });
  if (m === 'nueva') panelRanuras('nueva');
  else if (m === 'continuar') panelRanuras('continuar');
  else if (m === 'capitulos') panelCapitulos();
  else if (m === 'coleccion') panelColeccion();
  else if (m === 'finales') panelFinales();
  else if (m === 'config') panelConfig();
  else if (m === 'creditos') panelCreditos();
});

function panel(titulo, html) {
  $('#panel-t').textContent = titulo; $('#panel-c').innerHTML = html;
  abrirCapa('panel');
  return $('#panel-c');
}
const fecha = iso => { try { return new Date(iso).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } };
const duracion = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ' h ' : '') + m + ' min'; };

function panelRanuras(tipo) {
  const R = ranuras();
  const filas = R.map((r, i) => {
    const info = r ? `Capítulo ${r.capitulo} · ${esc(CAPITULOS[r.capitulo].titulo)}<br><small>${fecha(r.guardado)} · ${duracion(r.segundos)} jugados</small>` : '<small>Vacía</small>';
    const btn = tipo === 'nueva' ? `<button type="button" class="btn" data-r="${i}" style="width:auto">${r ? 'Sobrescribir' : 'Empezar aquí'}</button>`
      : (r ? `<button type="button" class="btn principal" data-r="${i}" style="width:auto">Cargar</button>` : '');
    return `<div class="ranura ficha"><div><b>Ranura ${i + 1}</b>${info}</div>${btn}</div>`;
  }).join('');
  const c = panel(tipo === 'nueva' ? 'Nueva partida' : 'Continuar', `<p class="ayuda">${tipo === 'nueva' ? 'Elige dónde guardar. El juego guarda solo al empezar cada capítulo y en cada avance importante.' : 'Retoma desde el último punto de control.'}</p>${filas}`);
  c.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.r;
    if (tipo === 'nueva' && R[i] && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = '¿Seguro? Se borrará'; return; }
    cerrarCapa('panel');
    emit(tipo === 'nueva' ? 'menuNueva' : 'menuCargar', { ranura: i });
  }));
}

function panelCapitulos() {
  const max = Math.max(global().capitulos, global().completadas ? 6 : 1);
  const libre = R => R.findIndex(x => !x);
  const c = panel('Seleccionar capítulo', '<p class="ayuda">Empieza una partida nueva desde un capítulo que ya alcanzaste. Recibes los objetos y documentos esenciales de los capítulos anteriores; las decisiones opcionales quedan sin tomar.</p><div class="rejilla">' +
    CAPITULOS.slice(1).map((c, i) => `<button type="button" class="ficha ${i + 1 > max ? 'bloq' : ''}" data-c="${i + 1}" ${i + 1 > max ? 'disabled' : ''} style="text-align:left;cursor:pointer;color:inherit;font:inherit"><small>Capítulo ${i + 1} · ${c.hora}</small><b>${i + 1 > max ? '???' : esc(c.titulo)}</b></button>`).join('') + '</div><p class="ayuda" id="cap-ranura"></p>');
  const R = ranuras(); let ran = libre(R); if (ran < 0) ran = 2;
  c.querySelector('#cap-ranura').textContent = 'Se guardará en la ranura ' + (ran + 1) + (R[ran] ? ' (se sobrescribe)' : '') + '.';
  c.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { cerrarCapa('panel'); emit('menuNueva', { ranura: ran, capitulo: +b.dataset.c }); }));
}

function panelColeccion() {
  const g = global(); const ids = Object.keys(DOCS);
  const n = ids.filter(k => g.documentos[k]).length;
  const logros = LOGROS.map(l => `<div class="ficha ${g.logros[l.id] ? '' : 'bloq'}"><b>${esc(l.titulo)}</b><small>${esc(g.logros[l.id] || !l.secreto ? l.texto : 'Logro secreto')}</small></div>`).join('');
  const c = panel('Coleccionables', `<p>Documentos encontrados: <b>${n}/${ids.length}</b> · Completado: <b>${porcentaje()}%</b></p>
    <div class="rejilla">${ids.map(k => `<button type="button" class="ficha ${g.documentos[k] ? '' : 'bloq'}" data-d="${k}" ${g.documentos[k] ? '' : 'disabled'} style="text-align:left;cursor:pointer;color:inherit;font:inherit"><small>${DOCS[k].esencial ? 'Esencial' : 'Opcional'}</small><b>${g.documentos[k] ? esc(DOCS[k].titulo) : '???'}</b></button>`).join('')}</div>
    <h3>Logros (${Object.keys(g.logros).filter(k => LOGROS.some(l => l.id === k)).length}/${LOGROS.length})</h3><div class="rejilla">${logros}</div>
    <h3>Estadísticas</h3><p class="ayuda">Partidas empezadas: ${g.partidas || 0} · Terminadas: ${g.completadas || 0} · Tiempo total: ${duracion(g.segundos)} · Veces atrapado: ${g.muertes || 0}</p>`);
  c.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => leerDocumento(b.dataset.d, true)));
}

function panelFinales() {
  const g = global();
  panel('Finales descubiertos', '<div class="rejilla">' + Object.entries(FINALES).map(([k, f]) => `<div class="ficha ${g.finales[k] ? '' : 'bloq'}"><small>Final ${f.n}</small><b>${g.finales[k] ? esc(f.titulo) : '???'}</b><small>${g.finales[k] ? esc(f.resumen) + ' (×' + g.finales[k] + ')' : (k === 'amanecer' ? 'Un final secreto. Requiere entender toda la historia.' : 'Sin descubrir')}</small></div>`).join('') + '</div>');
}

function panelCreditos() {
  panel('Créditos', `<div class="creditos">
    <p><b>EL CALEUCHE — La música de los desaparecidos</b></p>
    <p>Un juego de PoxStar · AugustoCLive.</p>
    <p>Diseño, programación, modelos, texturas y sonido: hechos para PoxStar. Todos los modelos, texturas, efectos de sonido y la música (vals en re menor para acordeón, guitarra y bombo) se generan por código en tu navegador.</p>
    <p>Motor 3D: three.js (licencia MIT). Tipografía: IM Fell, de Igino Marini (SIL Open Font License).</p>
    <p>Inspirado en la mitología de Chiloé. Puerto Escondido, sus habitantes y sus historias son ficción.</p>
    <p class="ayuda">Si en algún momento algo te afecta más de lo que quisieras, puedes activar el modo terror reducido o pausar cuando quieras.</p>
  </div>`);
}

/* ── configuración ────────────────────────────────────────────────── */
const AJ = [
  ['Imagen'],
  ['calidad', 'Calidad gráfica', 'sel', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']]],
  ['resDinamica', 'Resolución dinámica', 'si'],
  ['escala', 'Nitidez (resolución interna)', 'rango', 0.6, 1.4, 0.1],
  ['brillo', 'Brillo', 'rango', 0.6, 1.8, 0.05],
  ['contraste', 'Contraste', 'rango', 0.7, 1.4, 0.05],
  ['grano', 'Grano de película', 'rango', 0, 1, 0.1],
  ['particulas', 'Densidad de lluvia', 'rango', 0.3, 1, 0.1],
  ['Sonido'],
  ['volGeneral', 'Volumen general', 'rango', 0, 1, 0.05],
  ['volMusica', 'Música', 'rango', 0, 1, 0.05],
  ['volAmbiente', 'Ambiente', 'rango', 0, 1, 0.05],
  ['volEfectos', 'Efectos', 'rango', 0, 1, 0.05],
  ['volVoces', 'Voces', 'rango', 0, 1, 0.05],
  ['subtitulos', 'Subtítulos de sonidos', 'si'],
  ['tamSubtitulos', 'Tamaño de subtítulos', 'rango', 0.8, 1.6, 0.1],
  ['Controles'],
  ['sensibilidad', 'Sensibilidad (ratón / táctil)', 'rango', 0.3, 2.5, 0.1],
  ['sensMando', 'Sensibilidad del mando', 'rango', 0.3, 2.5, 0.1],
  ['invertirY', 'Invertir eje vertical', 'si'],
  ['Accesibilidad'],
  ['reducirMovimiento', 'Reducir movimiento', 'si'],
  ['balanceo', 'Balanceo de cámara al caminar', 'si'],
  ['reducirDestellos', 'Reducir destellos y parpadeos', 'si'],
  ['distorsion', 'Distorsiones de imagen', 'si'],
  ['terrorReducido', 'Modo terror reducido', 'si'],
];
export function panelConfig() {
  const A = J.ajustes;
  const html = AJ.map(a => {
    if (a.length === 1) return `<h3>${a[0]}</h3>`;
    const [k, n, t, ...o] = a; const id = 'aj-' + k;
    let ctl = '';
    if (t === 'sel') ctl = `<select id="${id}" data-k="${k}">${o[0].map(([v, l]) => `<option value="${v}" ${A[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    else if (t === 'si') ctl = `<input type="checkbox" id="${id}" data-k="${k}" ${A[k] ? 'checked' : ''}>`;
    else ctl = `<input type="range" id="${id}" data-k="${k}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${A[k]}">`;
    return `<div class="ajuste"><label for="${id}">${n}</label><div>${ctl}</div></div>`;
  }).join('') + '<p class="ayuda">El modo terror reducido baja la frecuencia de los sustos, hace más lentas las persecuciones y quita los latidos. Los diálogos siempre aparecen escritos.</p><button type="button" class="btn" id="aj-reset">Restablecer valores</button>';
  const c = panel('Configuración', html);
  c.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
    const k = el.dataset.k; const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    ajustar(k, v);
  }));
  c.querySelector('#aj-reset').addEventListener('click', () => { Object.assign(J.ajustes, POR_DEFECTO); guardarAjustes(); cerrarCapa('panel'); panelConfig(); });
}
on('ajustes', A => { raiz.classList.toggle('sin-movimiento', !!A.reducirMovimiento); });

/* ── inventario con visor 3D ──────────────────────────────────────── */
let visor = null, invSel = null;
function crearVisor() {
  const lz = $('#inv-3d');
  const r = new THREE.WebGLRenderer({ canvas: lz, antialias: false, alpha: true });
  r.setPixelRatio(1); r.setSize(160, 160, false); r.outputColorSpace = THREE.SRGBColorSpace;
  const e = new THREE.Scene(); const c = new THREE.PerspectiveCamera(35, 1, 0.05, 20); c.position.set(0, 0.15, 1.4); c.lookAt(0, 0, 0);
  e.add(new THREE.HemisphereLight(0xd8e0e8, 0x302820, 1.6 * Math.PI));
  const d = new THREE.DirectionalLight(0xffe8c8, 1.4 * Math.PI); d.position.set(1, 2, 2); e.add(d);
  const g = new THREE.Group(); e.add(g);
  visor = { r, e, c, g, rx: 0.3, ry: 0.6, arr: null };
  lz.addEventListener('pointerdown', ev => { visor.arr = { x: ev.clientX, y: ev.clientY }; lz.setPointerCapture(ev.pointerId); });
  lz.addEventListener('pointermove', ev => { if (!visor.arr) return; visor.ry += (ev.clientX - visor.arr.x) * 0.012; visor.rx += (ev.clientY - visor.arr.y) * 0.012; visor.arr = { x: ev.clientX, y: ev.clientY }; });
  lz.addEventListener('pointerup', () => (visor.arr = null)); lz.addEventListener('pointercancel', () => (visor.arr = null));
  lz.addEventListener('lost', () => {});
}
const M3 = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function texto2(lineas, fondo = '#e4dcc4') {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = fondo; x.fillRect(0, 0, 64, 64); x.fillStyle = '#2a2116'; x.font = '9px serif';
  lineas.forEach((l, i) => x.fillText(l, 4, 12 + i * 10));
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function modeloObjeto(id) {
  const g = new THREE.Group(); const B = (w, h, d, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); g.add(k); return k; };
  const C = (rt, rb, h, m, x = 0, y = 0, z = 0, s = 10) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); k.position.set(x, y, z); g.add(k); return k; };
  switch (id) {
    case 'linterna': { const a = C(0.07, 0.07, 0.5, M3(0x2a2a2a)); a.rotation.z = Math.PI / 2; const b = C(0.11, 0.08, 0.14, M3(0x3a3a3a), 0.3); b.rotation.z = Math.PI / 2; const v = C(0.1, 0.1, 0.01, M3(0xfff4d0, { emissive: 0x7a6a40 }), 0.375); v.rotation.z = Math.PI / 2; B(0.06, 0.04, 0.05, M3(0xa02020), 0.02, 0.08); break; }
    case 'pila': { C(0.08, 0.08, 0.3, M3(0x1a4a8a)); C(0.08, 0.08, 0.08, M3(0xc8a040), 0, 0.12); C(0.025, 0.025, 0.03, M3(0xb0b0b0), 0, 0.17); break; }
    case 'radio': { B(0.62, 0.32, 0.14, M3(0x1c1c1e)); for (const x of [-0.18, 0.18]) { const p = C(0.1, 0.1, 0.02, M3(0x3a3a3a), x, -0.02, 0.07, 14); p.rotation.x = Math.PI / 2; } B(0.16, 0.08, 0.02, M3(0x6a6a5a), 0, 0.08, 0.07); B(0.5, 0.02, 0.02, M3(0x909090), 0, 0.2, 0); B(0.12, 0.03, 0.04, M3(0xb04030), 0.22, 0.17, 0); break; }
    case 'casete-cumple': case 'casete-papa': { B(0.5, 0.32, 0.06, M3(id === 'casete-papa' ? 0x3a3020 : 0x1a1a1a)); const et = B(0.42, 0.14, 0.005, new THREE.MeshLambertMaterial({ map: texto2(id === 'casete-papa' ? ['', '  (barro)'] : ['Cumpleaños', '  1990']) }), 0, 0.06, 0.032); et.scale.y = 1; for (const x of [-0.11, 0.11]) { const r = C(0.04, 0.04, 0.07, M3(0xe0e0d0), x, -0.05, 0, 12); r.rotation.x = Math.PI / 2; } break; }
    case 'trozo-1': case 'trozo-2': case 'trozo-3': case 'trozo-4': case 'foto-familia': { const t = document.createElement('canvas'); t.width = 32; t.height = 24; import('./zonas/casa.js').then(m => { m.dibujarFotoFamilia(t.getContext('2d'), 32, 24, 0); tx.needsUpdate = true; }); const tx = new THREE.CanvasTexture(t); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace; const full = id === 'foto-familia'; const k = +id.slice(-1) - 1; if (!full) { tx.repeat.set(0.5, 0.5); tx.offset.set((k % 2) * 0.5, k < 2 ? 0.5 : 0); } B(full ? 0.8 : 0.4, full ? 0.6 : 0.3, 0.01, new THREE.MeshLambertMaterial({ map: tx })); break; }
    case 'llave-iglesia': case 'llave-mausoleo': { const m = M3(id === 'llave-iglesia' ? 0x5a5048 : 0x4a7a5a); const a = C(0.1, 0.1, 0.03, m, -0.25, 0, 0, 12); a.rotation.x = Math.PI / 2; B(0.5, 0.04, 0.03, m, 0.05); B(0.04, 0.12, 0.03, m, 0.25, -0.06); B(0.04, 0.08, 0.03, m, 0.17, -0.04); if (id === 'llave-iglesia') B(0.04, 0.2, 0.01, M3(0x5a2a6a), -0.28, -0.15); break; }
    case 'diario-tomas': { B(0.5, 0.66, 0.1, M3(0x3a2a1a)); B(0.46, 0.62, 0.105, M3(0xd8ccb0), 0.02); B(0.06, 0.66, 0.11, M3(0x2a1a10), -0.23); break; }
    case 'collar': { for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 1.7 - 0.5; const s = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 5), M3(i % 2 ? 0x2a3a5a : 0xd8d0c0)); s.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0); s.rotation.z = a; g.add(s); } const p = C(0.07, 0.07, 0.04, M3(0x6a6a62), 0, -0.36, 0, 7); p.rotation.x = Math.PI / 2; break; }
    case 'invitacion': { B(0.6, 0.4, 0.01, new THREE.MeshLambertMaterial({ map: texto2(['GRAN BAILE', ' A BORDO', '', 'M. BARRÍA', '  00:31'], '#d8ccae') })); break; }
    case 'vela': { C(0.06, 0.06, 0.4, M3(0xe8e0c8)); C(0.008, 0.008, 0.05, M3(0x111111), 0, 0.22); break; }
    default: B(0.3, 0.3, 0.3, M3(0x777777));
  }
  return g;
}
function renderVisor() {
  if (!visor || !$('#inv').classList.contains('visible')) return;
  if (!visor.arr) visor.ry += 0.008;
  visor.g.rotation.set(visor.rx, visor.ry, 0);
  visor.r.render(visor.e, visor.c);
  requestAnimationFrame(renderVisor);
}
function seleccionarObjeto(id) {
  invSel = id; const o = OBJETOS[id] || { nombre: id, desc: '' };
  $$('#inv-lista button').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
  $('#inv-nombre').textContent = o.nombre; $('#inv-desc').textContent = o.desc + (J.partida.inv[id] > 1 ? ' (×' + J.partida.inv[id] + ')' : '');
  if (!visor) { try { crearVisor(); } catch (e) { visor = null; } }
  if (visor) { visor.g.clear(); visor.g.add(modeloObjeto(id)); visor.rx = 0.3; visor.ry = 0.6; }
  const acc = $('#inv-acc'); acc.innerHTML = '';
  const boton = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.onclick = fn; acc.appendChild(b); };
  if (id === 'pila' && J.inv.tiene('linterna')) boton('Cambiar las pilas de la linterna', () => { J.jugador.cambiarPila(); seleccionarObjeto(J.inv.tiene('pila') ? 'pila' : 'linterna'); listaInv(); });
  if (id === 'linterna') boton(J.jugador.ahorro ? 'Desactivar modo ahorro' : 'Modo ahorro (dura el doble)', () => { J.jugador.alternarAhorro(); seleccionarObjeto('linterna'); });
  if (id === 'radio') boton('Usar la radio', () => { cerrarCapa('inv'); abrirRadio(); });
  if (id === 'diario-tomas') boton('Leer el diario', () => leerDocumento('diario-tomas'));
  if (id === 'invitacion') boton('Leer la invitación', () => leerDocumento('invitacion'));
  if (id === 'foto-familia') boton('Mirar la foto', () => leerDocumento('foto-familia'));
  if (/^casete/.test(id)) boton('Escuchar (en la radio)', () => { cerrarCapa('inv'); if (!J.inv.tiene('radio')) { emit('mensaje', 'Necesitas una radio con casetera.'); return; } emit('reproducir', { doc: id }); });
  if (/^trozo/.test(id)) boton('¿Dónde armarla?', () => emit('mensaje', 'En el escritorio de Tomás hay cinta adhesiva.'));
}
function listaInv() {
  const l = J.inv.lista();
  $('#inv-lista').innerHTML = l.map(o => `<li><button type="button" data-id="${o.id}" title="${esc(o.nombre || o.id)}"><span class="ic">${o.icono || '•'}</span>${o.n > 1 ? `<span class="n">×${o.n}</span>` : ''}</button></li>`).join('') || '<li class="ayuda">No llevas nada.</li>';
  $$('#inv-lista button').forEach(b => b.addEventListener('click', () => seleccionarObjeto(b.dataset.id)));
}
export function abrirInventario() {
  listaInv(); abrirCapa('inv');
  const l = J.inv.lista(); if (l.length) seleccionarObjeto(invSel && J.inv.tiene(invSel) ? invSel : l[0].id); else { $('#inv-nombre').textContent = ''; $('#inv-desc').textContent = ''; $('#inv-acc').innerHTML = ''; }
  requestAnimationFrame(renderVisor);
}

/* ── diario ───────────────────────────────────────────────────────── */
let pestana = 'objetivos';
export function abrirDiario(p) {
  if (p) pestana = p;
  pintarDiario(); abrirCapa('diario');
}
$$('#diario .pestanas button').forEach(b => b.addEventListener('click', () => { pestana = b.dataset.p; pintarDiario(); }));
function pintarDiario() {
  $$('#diario .pestanas button').forEach(b => b.classList.toggle('activa', b.dataset.p === pestana));
  const c = $('#diario-c'), p = J.partida;
  if (pestana === 'objetivos') {
    let h = '';
    for (let n = p.capitulo; n >= 1; n--) {
      const cap = CAPITULOS[n];
      h += `<h3>Capítulo ${n}: ${esc(cap.titulo)}</h3><ul>` + cap.objetivos.filter(([id], i) => p.objetivos[id] || i === cap.objetivos.findIndex(([j]) => !p.objetivos[j])).map(([id, t]) => `<li class="${p.objetivos[id] ? 'hecho' : ''}">${esc(t)}</li>`).join('') + '</ul>';
      if (n === p.capitulo) { const op = opcionales(); if (op.length) h += '<p><i>Opcional:</i></p><ul>' + op.map(o => `<li>${esc(o.texto)}</li>`).join('') + '</ul>'; }
      if (n === p.capitulo) h += `<p class="ayuda" style="color:#5a4a36">Son las ${textoReloj()}. Documentos esenciales: ${ESENCIALES.filter(k => p.docs[k]).length}/${ESENCIALES.length}.</p>`;
    }
    c.innerHTML = h;
  } else if (pestana === 'documentos') {
    const ids = Object.keys(DOCS).filter(k => p.docs[k]);
    c.innerHTML = ids.length ? '<div class="docs">' + ids.map(k => `<button type="button" data-d="${k}">${esc(DOCS[k].titulo)}${DOCS[k].esencial ? ' ·' : ''}</button>`).join('') + '</div><p class="ayuda" style="color:#5a4a36">· = documento esencial para entender la historia.</p>' : '<p>Todavía no encuentras nada escrito.</p>';
    c.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => leerDocumento(b.dataset.d)));
  } else {
    const notas = (p.notas || []).slice().reverse();
    c.innerHTML = notas.length ? '<ul>' + notas.map(n => `<li>${esc(n)}</li>`).join('') + '</ul>' : '<p>Aquí anotas lo que descubras.</p>';
  }
}
export function anotar(t) { const p = J.partida; if (!p) return; p.notas = p.notas || []; if (!p.notas.includes(t)) { p.notas.push(t); emit('mensaje', 'Anotado en el diario.'); } }
on('nota', anotar);

/* ── documentos ───────────────────────────────────────────────────── */
export function cifrar(t, k) {
  const A = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ', a = A.toLowerCase();
  return t.replace(/[A-Za-zÑñ]/g, ch => { const may = A.indexOf(ch), min = a.indexOf(ch); if (may >= 0) return A[(may + k + 27) % 27]; if (min >= 0) return a[(min + k + 27) % 27]; return ch; });
}
export function leerDocumento(id, desdeMenu) {
  const d = DOCS[id]; if (!d) return;
  $('#doc-t').textContent = d.titulo;
  const c = $('#doc-c');
  const clase = d.tipo === 'grabacion' ? 'grab' : '';
  let html = d.fecha ? `<p class="fecha">${esc(d.fecha)}</p>` : '';
  const descifrado = desdeMenu || (J.partida && J.partida.flags.descifrado);
  if (d.cifrado && !descifrado) {
    html += `<div class="cifrado" id="doc-cifra">${d.texto.map(l => `<p>${esc(cifrar(l, 7))}</p>`).join('')}</div>
      <div class="descifrador"><label for="doc-clave">Correr cada letra hacia atrás: <b id="doc-k">0</b></label>
      <input type="range" id="doc-clave" min="0" max="26" step="1" value="0" aria-label="Desplazamiento del alfabeto">
      <p class="ayuda" style="color:#5a4a36">En la tapa, Tomás dibujó un alfabeto (con Ñ) y escribió: «para el Mati: tantos como los años que me fui».</p></div>`;
  } else html += d.texto.map(l => `<p class="${clase}">${esc(l)}</p>`).join('');
  if (d.nota) html += `<p class="nota">${esc(d.nota)}</p>`;
  c.innerHTML = html;
  const r = c.querySelector('#doc-clave');
  if (r) r.addEventListener('input', () => {
    const k = +r.value; c.querySelector('#doc-k').textContent = k;
    c.querySelector('#doc-cifra').innerHTML = d.texto.map(l => `<p>${esc(cifrar(cifrar(l, 7), -k))}</p>`).join('');
    if (k === 7 && J.partida && !J.partida.flags.descifrado) {
      J.partida.flags.descifrado = true; completar('descifrar'); emit('descifrado');
      emit('sonido', { tipo: 'papel' });
      setTimeout(() => { if ($('#doc').classList.contains('visible')) leerDocumento(id); emit('mensaje', 'Siete. Los años que Tomás lleva desaparecido. Las palabras aparecen.'); }, 700);
    } else if (k > 0) emit('puzleIntento', 'diario');
  });
  if (desdeMenu && !pila.length) { $('#doc').classList.add('visible'); pila.push('doc'); }
  else abrirCapa('doc');
}
on('leer', id => leerDocumento(id));
on('documento', id => { const d = DOCS[id]; if (d && J.modo === 'juego' && !d.silencioso) emit('mensaje', 'Nuevo documento: ' + d.titulo + (estadoEntrada.tactil ? '' : ' (J)')); });

/* ── radio ────────────────────────────────────────────────────────── */
let radioF = 88.0, estaticaR = null, emisoraActual = null, radioTimer = 0, lineaRadio = 0;
(function escala() {
  const e = $('#dial-escala'); let h = '';
  for (let f = 76; f <= 108; f += 1) { const x = (f - 76) / 32 * 100; h += `<i style="left:${x}%;height:${f % 4 === 0 ? 14 : 7}px"></i>`; if (f % 4 === 0) h += `<span style="left:${x}%">${f}</span>`; }
  e.innerHTML = h;
})();
export function abrirRadio() {
  if (!J.inv.tiene('radio')) { emit('mensaje', 'No tienes una radio.'); return; }
  radioF = J.partida.radioF || 88.0;
  pintarRadio(); abrirCapa('radio');
  if (J.sonido && !estaticaR) estaticaR = J.sonido.bucle('estatica', null, { bus: 'efectos', vol: 1 });
  sintonizar(radioF, true);
}
function pintarRadio() {
  $('#radio-f').textContent = radioF.toFixed(1);
  $('#radio-rango').value = Math.round(radioF * 10);
  $('#dial-aguja').style.left = ((radioF - 76) / 32 * 100) + '%';
  $('#radio-casete').disabled = !(J.inv.tiene('casete-cumple') || J.inv.tiene('casete-papa'));
}
function sintonizar(f, forzar) {
  radioF = Math.round(clamp(f, 76, 108) * 10) / 10; J.partida.radioF = radioF; pintarRadio();
  let mejor = null, d = 9;
  for (const e of EMISORAS) { const dd = Math.abs(e.f - radioF); if (dd < d) { d = dd; mejor = e; } }
  const senal = d < 0.05 ? 1 : d < 0.25 ? 0.4 : 0;
  $('#radio-senal').textContent = senal >= 1 ? '▮▮▮' : senal > 0 ? '▮▯▯' : '▯▯▯';
  if (estaticaR) estaticaR.g.gain.setTargetAtTime((1 - senal * 0.85) * 0.06, J.sonido.contexto().currentTime, 0.05);
  const e = senal >= 1 ? mejor : null;
  if (e !== emisoraActual || forzar) {
    emisoraActual = e; lineaRadio = 0; radioTimer = 0.4;
    if (J.musica) { if (e && e.musica) J.musica.tocar('radio', { vol: 0.8 }); else if (J.musica.modo === 'radio' && J.musica.activa && !J.enDialogo) J.musica.detener(0.3); }
    if (e) alSintonizar(e);
  }
}
function alSintonizar(e) {
  const p = J.partida;
  if (e.clave === 'frecuencia') {
    if (p.capitulo < 2) { emitirRadio(['(Estática. Alguien respira muy cerca del micrófono. Nada más.)']); return; }
    if (!p.flags.frecuencia) { p.flags.frecuencia = true; setTimeout(() => completar('frecuencia'), 2500); anotar('104.7: Tomás dice que Don Luis sabe. «El libro de las deudas. La llave está donde guarda la plata.»'); }
  }
  if (e.clave === 'secreta' && !p.flags.secreta) { p.flags.secreta = true; J.inv.doc('grabacion-abuelo', false); emit('radioSecreta'); }
  emitirRadio(e.texto, e);
}
let cancelRadio = 0;
function emitirRadio(lineas, e) {
  const id = ++cancelRadio;
  (async () => {
    for (const l of lineas) {
      if (id !== cancelRadio || !$('#radio').classList.contains('visible')) return;
      const m = /^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .]+):/.exec(l);
      if (m && J.sonido) J.sonido.voz(vozDe(m[1]), l, null, { radio: true });
      const p = $('#radio .ayuda'); p.dataset.orig = p.dataset.orig || p.textContent;
      p.innerHTML = (e ? '<b>' + esc(e.nombre) + '</b> — ' : '') + esc(l);
      await new Promise(r => setTimeout(r, durLinea(l) * 1000));
    }
  })();
}
$('#radio-rango').addEventListener('input', e => sintonizar(+e.target.value / 10));
$$('#radio [data-r]').forEach(b => b.addEventListener('click', () => sintonizar(radioF + +b.dataset.r / 10)));
$('#radio-casete').addEventListener('click', () => {
  const c = J.inv.tiene('casete-papa') ? 'casete-papa' : 'casete-cumple';
  cerrarCapa('radio'); emit('reproducir', { doc: c });
});
on('capaCerrada', id => {
  if (id === 'radio') { cancelRadio++; if (estaticaR) { estaticaR.parar(); estaticaR = null; } emisoraActual = null; if (J.musica && J.musica.modo === 'radio' && !J.enDialogo) J.musica.detener(0.3); const p = $('#radio .ayuda'); if (p.dataset.orig) p.textContent = p.dataset.orig; }
});
// teclado dentro de la radio
addEventListener('keydown', e => {
  if (!$('#radio').classList.contains('visible')) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { sintonizar(radioF - (e.shiftKey ? 1 : 0.1)); e.preventDefault(); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { sintonizar(radioF + (e.shiftKey ? 1 : 0.1)); e.preventDefault(); }
});
on('accion', a => {
  if ($('#radio').classList.contains('visible')) { if (a === 'izq') sintonizar(radioF - 0.1); if (a === 'der') sintonizar(radioF + 0.1); if (a === 'arriba') sintonizar(radioF + 1); if (a === 'abajo') sintonizar(radioF - 1); }
});

/* ── elección ─────────────────────────────────────────────────────── */
export function eleccion(o) {
  $('#eleccion-t').textContent = o.titulo || '';
  const c = $('#eleccion-c'); c.innerHTML = '';
  o.opciones.forEach(op => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (op.principal ? ' principal' : '');
    b.innerHTML = esc(op.texto) + (op.sub ? `<small>${esc(op.sub)}</small>` : '');
    if (op.desactivada) b.disabled = true;
    b.onclick = () => { cerrarCapa('eleccion'); setTimeout(() => op.fn && op.fn(), 30); };
    c.appendChild(b);
  });
  abrirCapa('eleccion');
}
on('eleccion', o => eleccion(o));

/* ── pausa ────────────────────────────────────────────────────────── */
export function abrirPausa() {
  const p = J.partida;
  $('#pausa-info').textContent = `Capítulo ${p.capitulo} · ${CAPITULOS[p.capitulo].titulo} · ${textoReloj()} · ${duracion(p.segundos)} jugados`;
  abrirCapa('pausa'); emit('pausa', true);
}
$$('#pausa [data-pa]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.pa;
  if (a === 'seguir') cerrarCapa('pausa');
  else if (a === 'diario') abrirDiario();
  else if (a === 'config') panelConfig();
  else if (a === 'guardar') { emit('guardarAhora'); b.textContent = 'Guardado ✓'; setTimeout(() => (b.textContent = 'Guardar ahora'), 1500); }
  else if (a === 'punto') { cerrarTodo(); J.modo = 'juego'; emit('volverPunto'); }
  else if (a === 'menu') { cerrarTodo(); emit('salirMenu'); }
}));
on('capaCerrada', id => { if (id === 'pausa') emit('pausa', false); });

/* ── final y tarjeta para compartir ───────────────────────────────── */
let datosFinal = null;
export function mostrarFinal(d) {
  datosFinal = d;
  const f = FINALES[d.final];
  $('#final-n').textContent = 'FINAL ' + f.n + ' DE 4';
  $('#final-t').textContent = f.titulo;
  $('#final-r').textContent = f.resumen;
  $('#final-stats').innerHTML = `<span>Tiempo: ${duracion(d.segundos)}</span><span>Documentos: ${d.docs}/${Object.keys(DOCS).length}</span><span>Completado: ${d.porcentaje}%</span><span>Finales: ${Object.keys(global().finales).length}/4</span>`;
  dibujarTarjeta();
  $('#final').classList.add('visible'); pila.push('final');
  setTimeout(() => $('#final-compartir').focus(), 60);
}
function dibujarTarjeta() {
  const d = datosFinal; if (!d) return;
  const cv = $('#tarjeta'), x = cv.getContext('2d'), W = 1200, H = 630;
  const spoiler = $('#final-spoiler').checked;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c1418'); g.addColorStop(0.6, '#0a0f12'); g.addColorStop(1, '#040506'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // mar y barco
  x.fillStyle = '#0f1c22'; x.fillRect(0, 430, W, 200);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(160,190,200,${0.05 + Math.random() * 0.08})`; x.fillRect(Math.random() * W, 440 + Math.random() * 180, 30 + Math.random() * 80, 1); }
  x.fillStyle = '#05080a'; x.beginPath(); x.moveTo(720, 430); x.lineTo(1100, 430); x.lineTo(1060, 470); x.lineTo(760, 470); x.closePath(); x.fill();
  x.fillRect(820, 250, 6, 180); x.fillRect(940, 230, 6, 200); x.fillRect(1030, 280, 5, 150);
  for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(255,190,110,.9)'; x.fillRect(780 + i * 32, 446, 8, 6); }
  x.fillStyle = 'rgba(255,180,100,.08)'; x.fillRect(760, 470, 340, 120);
  // lluvia
  x.strokeStyle = 'rgba(180,200,210,.12)'; x.lineWidth = 1; for (let i = 0; i < 260; i++) { const a = Math.random() * W, b = Math.random() * H; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 6, b + 22); x.stroke(); }
  x.fillStyle = '#d7a54a'; x.font = '24px "IM Fell", Georgia, serif'; x.fillText('POXSTAR PRESENTA', 70, 90);
  x.fillStyle = '#ece2c6'; x.font = '84px "IM Fell", Georgia, serif'; x.fillText('EL CALEUCHE', 66, 180);
  x.font = 'italic 30px "IM Fell", Georgia, serif'; x.fillStyle = '#c8b994'; x.fillText('La música de los desaparecidos', 70, 224);
  x.font = '28px "IM Fell", Georgia, serif'; x.fillStyle = '#ece2c6';
  const f = FINALES[d.final];
  x.fillText('Final ' + f.n + ' de 4: ' + (spoiler ? '███████████' : f.titulo), 70, 310);
  x.fillStyle = '#a89c80'; x.font = '24px Georgia, serif';
  x.fillText('Tiempo: ' + duracion(d.segundos) + '   ·   Documentos: ' + d.docs + '/' + Object.keys(DOCS).length, 70, 360);
  x.fillText('Completado: ' + d.porcentaje + '%   ·   Finales: ' + Object.keys(global().finales).length + '/4', 70, 398);
  x.fillStyle = '#d7a54a'; x.font = '26px Georgia, serif'; x.fillText('poxstar.com', 70, 560);
  x.fillStyle = '#6a6252'; x.font = 'italic 20px Georgia, serif'; x.fillText('«Si escuchas la música, ya es demasiado tarde.»', 70, 596);
}
$('#final-spoiler').addEventListener('change', dibujarTarjeta);
$('#final-descargar').addEventListener('click', () => {
  const a = document.createElement('a'); a.download = 'el-caleuche-final.png'; a.href = $('#tarjeta').toDataURL('image/png'); a.click();
});
$('#final-compartir').addEventListener('click', async () => {
  const cv = $('#tarjeta'); const f = FINALES[datosFinal.final];
  const texto = 'Terminé El Caleuche en PoxStar' + ($('#final-spoiler').checked ? '' : ' (final: ' + f.titulo + ')') + '. ¿Te atreves? https://poxstar.com/caleuche.html';
  try {
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const archivo = new File([blob], 'el-caleuche.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], text: texto, title: 'El Caleuche' }); return; }
    if (navigator.share) { await navigator.share({ text: texto, title: 'El Caleuche', url: 'https://poxstar.com/caleuche.html' }); return; }
    await navigator.clipboard.writeText(texto); emit('mensajeFinal', 'Texto copiado. Descarga la imagen para compartirla.');
    $('#final-compartir').textContent = 'Texto copiado ✓';
  } catch (e) { if (e && e.name !== 'AbortError') $('#final-compartir').textContent = 'No se pudo compartir'; }
});
$('#final-menu').addEventListener('click', () => { $('#final').classList.remove('visible'); pila.length = 0; emit('salirMenu'); });

/* ── carga ────────────────────────────────────────────────────────── */
export function progresoCarga(k, t) { $('#carga-progreso').style.width = Math.round(k * 100) + '%'; if (t) $('#carga-texto').textContent = t; }
export function ocultarCarga() { $('#carga').classList.remove('visible'); raiz.classList.remove('cargando'); }
export function velo(negro) { $('#velo').classList.toggle('negro', !!negro); }

J.ui = { abrirCapa, cerrarCapa, capaAbierta, mensaje, dialogo, eleccion, abrirInventario, abrirDiario, abrirRadio, abrirPausa, leerDocumento, mostrarFinal, actualizarObjetivo, actualizarHud, mostrarHud, mostrarMenu, saltarSubtitulo, anotar, panelConfig, cerrarTodo, velo };
void ranuras; void hecho; void foco;
