// Entrada unificada: teclado + ratón, táctil (joystick y deslizar para mirar) y mando.
import { J, emit } from './estado.js';

const teclas = new Set();
const pulsadas = new Set();      // acciones de un solo toque en este cuadro
let mirarX = 0, mirarY = 0;
let joy = { x: 0, y: 0 }, tcCorrer = false;
let mandoPrevio = {};
export const estadoEntrada = { tactil: matchMedia('(pointer: coarse)').matches, mando: false, bloqueado: false };

const MAPA = {
  KeyE: 'interactuar', KeyF: 'linterna', Tab: 'inventario', KeyI: 'inventario', KeyJ: 'diario', KeyR: 'radio', Escape: 'pausa', KeyP: 'pausa',
  KeyB: 'ahorro', Enter: 'aceptar', Space: 'aceptar',
};

export function accion(a) { pulsadas.add(a); emit('accion', a); }

export function iniciarEntrada(lienzo) {
  addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Tab' || e.code === 'Space' || (e.ctrlKey && J.modo === 'juego')) e.preventDefault();
    if (!teclas.has(e.code) && MAPA[e.code]) accion(MAPA[e.code]);
    teclas.add(e.code);
  });
  addEventListener('keyup', e => teclas.delete(e.code));
  addEventListener('blur', () => teclas.clear());
  // ratón con bloqueo de puntero
  lienzo.addEventListener('click', () => {
    if (J.modo === 'juego' && !estadoEntrada.tactil && document.pointerLockElement !== lienzo) {
      try { const p = lienzo.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => lienzo.requestPointerLock()); } catch (e) { lienzo.requestPointerLock(); }
    }
  });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement === lienzo) { mirarX += e.movementX; mirarY += e.movementY; }
  });
  addEventListener('mousedown', e => { if (document.pointerLockElement === lienzo && e.button === 0) accion('interactuar'); });
  document.addEventListener('pointerlockchange', () => {
    estadoEntrada.bloqueado = document.pointerLockElement === lienzo;
    if (!estadoEntrada.bloqueado && J.modo === 'juego' && !estadoEntrada.tactil && !J.prueba) emit('perdioPuntero');
  });
  addEventListener('gamepadconnected', () => { estadoEntrada.mando = true; emit('mando', true); });
  addEventListener('gamepaddisconnected', () => { estadoEntrada.mando = !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)); });
  addEventListener('touchstart', () => { if (!estadoEntrada.tactil) { estadoEntrada.tactil = true; emit('tactil', true); } }, { passive: true });
}

// controles táctiles: joystick izquierdo, zona de mirar a la derecha, botones
export function iniciarTactil(raiz) {
  const base = raiz.querySelector('#tc-joy'), palo = raiz.querySelector('#tc-palo'), zona = raiz.querySelector('#tc-mirar');
  let idJoy = null, cx = 0, cy = 0, idMir = null, lx = 0, ly = 0;
  const R = 48;
  base.addEventListener('pointerdown', e => {
    idJoy = e.pointerId; base.setPointerCapture(e.pointerId);
    const b = base.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; moverJoy(e);
  });
  function moverJoy(e) {
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    joy.x = dx / R; joy.y = dy / R; palo.style.transform = `translate(${dx}px,${dy}px)`;
    tcCorrer = d > R * 0.98 && raiz.dataset.correrAuto === '1';
  }
  base.addEventListener('pointermove', e => { if (e.pointerId === idJoy) moverJoy(e); });
  const soltar = e => { if (e.pointerId === idJoy) { idJoy = null; joy.x = joy.y = 0; palo.style.transform = ''; } };
  base.addEventListener('pointerup', soltar); base.addEventListener('pointercancel', soltar);
  zona.addEventListener('pointerdown', e => { if (idMir === null) { idMir = e.pointerId; zona.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; } });
  zona.addEventListener('pointermove', e => { if (e.pointerId !== idMir) return; mirarX += (e.clientX - lx) * 1.6; mirarY += (e.clientY - ly) * 1.6; lx = e.clientX; ly = e.clientY; });
  const soltarM = e => { if (e.pointerId === idMir) idMir = null; };
  zona.addEventListener('pointerup', soltarM); zona.addEventListener('pointercancel', soltarM);
  raiz.querySelectorAll('[data-tc]').forEach(b => {
    const a = b.dataset.tc;
    if (a === 'correr') {
      b.addEventListener('pointerdown', e => { e.preventDefault(); tcCorrer = !tcCorrer; b.setAttribute('aria-pressed', tcCorrer); });
    } else if (a === 'agachar') {
      b.addEventListener('pointerdown', e => { e.preventDefault(); agacharTc = !agacharTc; b.setAttribute('aria-pressed', agacharTc); });
    } else b.addEventListener('pointerdown', e => { e.preventDefault(); accion(a); });
  });
}
let agacharTc = false;

// lee el mando (Gamepad API)
function leerMando() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const g = [...pads].find(Boolean); if (!g) return null;
  estadoEntrada.mando = true;
  const zm = v => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
  const bt = i => !!(g.buttons[i] && g.buttons[i].pressed);
  const ahora = { a: bt(0), b: bt(1), x: bt(2), y: bt(3), lb: bt(4), rb: bt(5), back: bt(8), start: bt(9), l3: bt(10), arriba: bt(12), abajo: bt(13), izq: bt(14), der: bt(15) };
  const borde = k => ahora[k] && !mandoPrevio[k];
  if (borde('a')) accion('interactuar'); if (borde('x')) accion('linterna'); if (borde('y')) accion('inventario');
  if (borde('lb')) accion('radio'); if (borde('back')) accion('diario'); if (borde('start')) accion('pausa');
  if (borde('b')) accion('atras'); if (borde('arriba')) accion('arriba'); if (borde('abajo')) accion('abajo'); if (borde('izq')) accion('izq'); if (borde('der')) accion('der');
  const res = { mx: zm(g.axes[0] || 0), mz: zm(g.axes[1] || 0), lx: zm(g.axes[2] || 0), ly: zm(g.axes[3] || 0), correr: ahora.rb || ahora.l3, agachar: ahora.b, lt: (g.buttons[6] && g.buttons[6].value) || 0, rt: (g.buttons[7] && g.buttons[7].value) || 0 };
  mandoPrevio = ahora;
  return res;
}

// estado de entrada de este cuadro
export function leer(dt) {
  const A = J.ajustes;
  const m = leerMando();
  let mx = 0, mz = 0;
  if (teclas.has('KeyW') || teclas.has('ArrowUp')) mz -= 1;
  if (teclas.has('KeyS') || teclas.has('ArrowDown')) mz += 1;
  if (teclas.has('KeyA') || teclas.has('ArrowLeft')) mx -= 1;
  if (teclas.has('KeyD') || teclas.has('ArrowRight')) mx += 1;
  mx += joy.x; mz += joy.y;
  let lx = mirarX * 0.0022 * A.sensibilidad, ly = mirarY * 0.0022 * A.sensibilidad;
  mirarX = mirarY = 0;
  let correr = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || tcCorrer;
  let agachar = teclas.has('ControlLeft') || teclas.has('ControlRight') || teclas.has('KeyC') || agacharTc;
  let inclinar = (teclas.has('KeyQ') ? -1 : 0) + (teclas.has('KeyX') ? 1 : 0);
  if (m) {
    mx += m.mx; mz += m.mz;
    lx += m.lx * dt * 2.6 * A.sensMando; ly += m.ly * dt * 2.0 * A.sensMando;
    correr = correr || m.correr; agachar = agachar || m.agachar;
    inclinar += m.rt > 0.5 ? 1 : 0; inclinar -= m.lt > 0.5 ? 1 : 0;
  }
  if (A.invertirY) ly = -ly;
  const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
  const res = { mx, mz, lx, ly, correr, agachar, inclinar: Math.max(-1, Math.min(1, inclinar)), acciones: new Set(pulsadas) };
  pulsadas.clear();
  return res;
}
export function limpiar() { teclas.clear(); pulsadas.clear(); mirarX = mirarY = 0; joy.x = joy.y = 0; }
export function soltarPuntero() { if (document.pointerLockElement) document.exitPointerLock(); }
