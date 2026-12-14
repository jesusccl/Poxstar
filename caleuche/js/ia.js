// Entidades: máquinas de estado con percepción (vista, oído), memoria de la
// última posición conocida, navegación por nodos y colisión contra el mundo.
//  · El Marinero: patrulla el pueblo (cap. 2) y el cementerio (cap. 3); persigue.
//  · La Mujer de la orilla: aparece en el bosque al borde de la linterna.
//  · Los Invitados: en la cubierta solo avanzan cuando no los miras (cap. 5).
//  · El Hermano: apariciones guionizadas que se desvanecen al acercarte.
//  · El Capitán: sigue al jugador con la mirada; su farol late.
import * as THREE from 'three';
import { J, emit, on, r, clamp } from './estado.js';
import { mover, visible, suelo } from './fisica.js';
import { figura, animarFigura, dibujarCara } from './modelos.js';
import { hecho } from './narrativa.js';
import { atrapado } from './eventos.js';
import { BARCO } from './mapa.js';
import { CUBIERTA } from './zonas/barco.js';

const P = () => J.partida, F = () => J.partida.flags;
const S = () => J.sonido;
const tocar = (t, p, o) => S() && S().uno(t, p, o);
const ojos = () => ({ x: J.jugador.pos.x, y: J.jugador.pos.y + (J.jugador.agachado ? 1 : 1.55), z: J.jugador.pos.z });

function bfs(desde, hasta) {
  const N = J.mundo.nodos; if (!desde || !hasta) return [];
  const prev = new Map([[desde.id, null]]); const cola = [desde.id];
  while (cola.length) { const i = cola.shift(); if (i === hasta.id) break; for (const v of N[i].vec) if (!prev.has(v)) { prev.set(v, i); cola.push(v); } }
  if (!prev.has(hasta.id)) return [];
  const camino = []; for (let i = hasta.id; i != null; i = prev.get(i)) camino.unshift(N[i]);
  return camino;
}
function nodoCercano(x, z, zonas) {
  let m = null, md = Infinity;
  for (const n of J.mundo.nodos) { if (zonas && !zonas.includes(n.zona)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < md) { md = d; m = n; } }
  return m;
}

/* ── El Marinero ──────────────────────────────────────────────────── */
class Marinero {
  constructor() {
    this.g = figura('marinero', { color: '#2e3424', sem: 31 }); this.g.visible = false; J.escena.add(this.g);
    this.pos = this.g.position; this.estado = 'oculto'; this.t = 0; this.camino = []; this.memoria = null; this.alerta = 0; this.radio = 0.35;
    this.luz = new THREE.PointLight(0x9ab0a0, 0, 4, 2); this.luz.position.set(0, 1.8, 0.3); this.g.add(this.luz);
    this.pasoT = 0;
  }
  activo() {
    const p = P(); if (!p || J.modo === 'menu') return false;
    if (p.capitulo === 2 && F().marinero) return true;
    if (p.capitulo === 3 && F().marineroCementerio && !hecho('mausoleo')) return true;
    return false;
  }
  zonas() { return P().capitulo === 3 ? ['cementerio', 'calle'] : ['calle']; }
  aparecer() {
    // aparece lejos del jugador, fuera de su vista, en un nodo de patrulla
    const jg = J.jugador.pos; const cand = J.mundo.nodos.filter(n => this.zonas().includes(n.zona) && Math.hypot(n.x - jg.x, n.z - jg.z) > 22 && Math.hypot(n.x - jg.x, n.z - jg.z) < 45);
    if (!cand.length) return false;
    const n = cand[Math.floor(r() * cand.length)];
    this.pos.set(n.x, 0, n.z); this.g.visible = true; this.estado = 'patrulla'; this.camino = []; this.alerta = 0; this.memoria = null;
    return true;
  }
  ocultar() { this.g.visible = false; this.estado = 'oculto'; this.luz.intensity = 0; }
  percibir(dt) {
    const jg = J.jugador; if (jg.escondido) return 0;
    const o = ojos(); const dx = o.x - this.pos.x, dz = o.z - this.pos.z, d = Math.hypot(dx, dz);
    if (Math.abs(jg.pos.y - this.pos.y) > 2.5) return 0;
    const fx = Math.sin(this.g.rotation.y), fz = Math.cos(this.g.rotation.y);
    const cos = (dx * fx + dz * fz) / (d || 1);
    const red = J.ajustes.terrorReducido ? 0.7 : 1;
    let alcance = (jg.encendida ? 20 : 11) * (jg.agachado ? 0.55 : 1) * red;
    if (J.mundo.interior) alcance *= 0.4;
    let v = 0;
    if (d < alcance && cos > 0.35 && visible({ x: this.pos.x, y: this.pos.y + 1.9, z: this.pos.z }, o)) v = clamp(1.4 - d / alcance, 0.2, 1) * (cos > 0.8 ? 1.3 : 0.8);
    // oído: correr se escucha lejos, caminar cerca, agachado casi nada
    const ruido = jg.corriendo ? 14 : (jg.velocidad || 0) > 0.5 && !jg.agachado ? 5 : 1.5;
    if (d < ruido * red) v = Math.max(v, 0.35);
    return v * dt * 2.2;
  }
  actualizar(dt) {
    if (!this.activo()) { if (this.estado !== 'oculto') this.ocultar(); return; }
    if (this.estado === 'oculto') { this.t -= dt; if (this.t <= 0) { this.t = 6; this.aparecer(); } return; }
    const jg = J.jugador, jp = jg.pos;
    const d = Math.hypot(jp.x - this.pos.x, jp.z - this.pos.z);
    const p = this.percibir(dt);
    if (p > 0) { this.alerta = Math.min(1.5, this.alerta + p); this.memoria = { x: jp.x, z: jp.z }; }
    else this.alerta = Math.max(0, this.alerta - dt * 0.12);
    // transiciones
    const antes = this.estado;
    if (this.alerta >= 1) this.estado = 'persecucion';
    else if (this.alerta > 0.3) this.estado = this.estado === 'persecucion' ? 'buscar' : 'sospecha';
    else if (this.estado === 'persecucion' || this.estado === 'sospecha') this.estado = 'buscar';
    if (this.estado === 'buscar' && this.alerta <= 0.02) { this.estado = 'patrulla'; this.memoria = null; this.camino = []; }
    if (antes !== this.estado) this.alCambiar(antes);
    // destino según el estado
    let objetivo = null, vel = 1.3;
    if (this.estado === 'persecucion') {
      vel = J.ajustes.terrorReducido ? 2.9 : 3.6;
      // no entra a las casas: si te refugias, golpea la puerta y se aleja
      if (J.mundo.interior) { this.alerta = Math.min(this.alerta, 0.9); if (!this._golpeo) { this._golpeo = true; tocar('golpe', { x: this.pos.x, y: 1.4, z: this.pos.z }, { ref: 4 }); setTimeout(() => (this._golpeo = false), 5000); } }
      else objetivo = { x: jp.x, z: jp.z };
    } else if (this.estado === 'sospecha') { vel = 1.0; objetivo = this.memoria; }
    else if (this.estado === 'buscar') { vel = 1.6; objetivo = this.memoria; }
    // ruta: directo si hay línea de visión, si no por nodos
    let meta = null;
    if (objetivo) {
      if (visible({ x: this.pos.x, y: 1.2, z: this.pos.z }, { x: objetivo.x, y: 1.2, z: objetivo.z })) { meta = objetivo; this.camino = []; }
      else { if (!this.camino.length || this._recalc <= 0) { this.camino = bfs(nodoCercano(this.pos.x, this.pos.z, this.zonas()), nodoCercano(objetivo.x, objetivo.z, this.zonas())); this._recalc = 1.5; } meta = this.camino[0]; }
      this._recalc = (this._recalc || 0) - dt;
      if (this.memoria && Math.hypot(this.memoria.x - this.pos.x, this.memoria.z - this.pos.z) < 1.2 && this.estado !== 'persecucion') { this.memoria = null; this.alerta = Math.min(this.alerta, 0.25); }
    } else {
      if (!this.camino.length) { const ns = J.mundo.nodos.filter(n => this.zonas().includes(n.zona)); const dest = ns[Math.floor(r() * ns.length)]; this.camino = bfs(nodoCercano(this.pos.x, this.pos.z, this.zonas()), dest); }
      meta = this.camino[0];
    }
    if (meta) {
      const dx = meta.x - this.pos.x, dz = meta.z - this.pos.z, L = Math.hypot(dx, dz);
      if (L < 0.8 && this.camino[0] === meta) this.camino.shift();
      if (L > 0.05) {
        const n = mover(this.pos, dx / L * vel * dt, dz / L * vel * dt, this.radio, this.pos.y, this.pos.y + 2.1);
        const movido = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
        this.pos.x = n.x; this.pos.z = n.z;
        const sg = suelo(this.pos.x, this.pos.z, this.pos.y + 0.3, this.radio); this.pos.y = Math.max(0, sg.h === -Infinity ? 0 : sg.h);
        const obj = Math.atan2(dx, dz); let dif = obj - this.g.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif)); this.g.rotation.y += dif * Math.min(1, dt * 6);
        this.pasoT += movido; if (this.pasoT > 1.1) { this.pasoT = 0; tocar('paso', { x: this.pos.x, y: this.pos.y, z: this.pos.z }, { suelo: 'barro', fuerza: 1.1, ref: 3 }); }
        // atascado: salta al siguiente nodo
        if (movido < vel * dt * 0.2) { this._atasco = (this._atasco || 0) + dt; if (this._atasco > 1.5) { this._atasco = 0; this.camino.shift(); } } else this._atasco = 0;
      }
      animarFigura(this.g, this.estado === 'persecucion' ? 'caminar' : this.estado === 'buscar' ? 'buscar' : 'caminar', J.tiempo, vel / 1.6);
    } else animarFigura(this.g, 'buscar', J.tiempo);
    this.luz.intensity = this.estado === 'persecucion' ? Math.PI * 0.6 : Math.PI * 0.15;
    // te atrapa
    if (this.estado === 'persecucion' && d < 1.05 && !jg.escondido && Math.abs(jp.y - this.pos.y) < 1.5) { atrapado('marinero'); this.ocultar(); this.t = 25; }
    // demasiado lejos o el jugador lo perdió: desaparece y reaparece después
    if (d > 70 && this.estado === 'patrulla') { this.ocultar(); this.t = 12; }
    J.director.tension = Math.max(J.director.tension, this.estado === 'persecucion' ? 0.9 : this.estado === 'buscar' ? 0.6 : clamp(1 - d / 30, 0, 0.5));
  }
  alCambiar(antes) {
    if (this.estado === 'persecucion') { tocar('grito', { x: this.pos.x, y: 2, z: this.pos.z }, { vol: J.ajustes.terrorReducido ? 0.3 : 0.7, ref: 6 }); emit('subSonido', 'Un bramido, como de lobo marino'); emit('persecucion', true); dibujarCara(this.g.userData.caraTex.userData.ctx, 16, 16, 'marinero', 1); this.g.userData.caraTex.needsUpdate = true; }
    if (antes === 'persecucion') { emit('persecucion', false); emit('subSonido', 'Los pasos se alejan'); }
  }
}

/* ── Los Invitados (cubierta, cap. 5): avanzan solo si no los miras ─ */
class Invitados {
  constructor() {
    this.lista = [];
    for (let i = 0; i < 3; i++) {
      const g = figura('invitado', { color: ['#3a2a3a', '#2a3a2a', '#3a3a2a'][i], sombrero: i !== 1, falda: i === 1, colorPiel: 0xa0a8a4, sem: 90 + i });
      g.visible = false; J.escena.add(g);
      dibujarCara(g.userData.caraTex.userData.ctx, 16, 16, 'invitado', 2); g.userData.caraTex.needsUpdate = true;
      this.lista.push({ g, quieto: 0 });
    }
    this.activos = false;
  }
  debeEstar() { const p = P(); return p && p.capitulo === 5 && hecho('libro') && !hecho('tomas') && J.mundo.zonaActual && J.mundo.zonaActual.id === 'cubierta'; }
  colocar() {
    const X = BARCO.x, Z = BARCO.z;
    this.lista.forEach((o, i) => { o.g.position.set(X + (i - 1) * 1.6, CUBIERTA, Z + 13 + (i % 2)); o.g.rotation.y = Math.PI; o.g.visible = true; });
    this.activos = true; emit('mensaje', 'Tres invitados subieron a la cubierta. No se mueven mientras los miras.');
  }
  actualizar(dt) {
    if (!this.debeEstar()) { if (this.activos) { this.lista.forEach(o => (o.g.visible = false)); this.activos = false; } return; }
    if (!this.activos) this.colocar();
    const jg = J.jugador; const fx = -Math.sin(jg.yaw) * Math.cos(jg.pitch), fz = -Math.cos(jg.yaw) * Math.cos(jg.pitch);
    for (const o of this.lista) {
      const p = o.g.position; const dx = p.x - jg.pos.x, dz = p.z - jg.pos.z, d = Math.hypot(dx, dz) || 1;
      const lo = (dx * fx + dz * fz) / d > 0.55 && visible(ojos(), { x: p.x, y: p.y + 1.5, z: p.z });
      if (lo) { o.quieto += dt; animarFigura(o.g, 'quieto', 0); continue; }
      const vel = (J.ajustes.terrorReducido ? 1.2 : 2.1);
      const ax = -dx / d * vel * dt, az = -dz / d * vel * dt;
      let n = mover(p, ax, az, 0.3, p.y, p.y + 1.9);
      // trabado contra algo de la cubierta: rodearlo por un costado (y cambiar de lado si tampoco pasa)
      if (Math.hypot(n.x - p.x, n.z - p.z) < Math.hypot(ax, az) * 0.3) {
        o.lado = o.lado || (r() < 0.5 ? 1 : -1);
        let m = mover(p, -az * o.lado + ax * 0.3, ax * o.lado + az * 0.3, 0.3, p.y, p.y + 1.9);
        if (Math.hypot(m.x - p.x, m.z - p.z) < Math.hypot(ax, az) * 0.3) { o.lado = -o.lado; m = mover(p, -az * o.lado, ax * o.lado, 0.3, p.y, p.y + 1.9); }
        n = m;
      }
      if (Math.hypot(n.x - p.x, n.z - p.z) > 0.001 && r() < dt * 0.8) tocar('paso', { x: p.x, y: p.y, z: p.z }, { suelo: 'madera', fuerza: 0.4 });
      p.x = n.x; p.z = n.z; o.g.rotation.y = Math.atan2(-dx, -dz);
      animarFigura(o.g, 'bailar', J.tiempo, 0.6);
      if (d < 0.95) { atrapado('invitados'); this.colocar(); return; }
    }
  }
}

/* ── apariciones (el Hermano, la Mujer, el Marinero a lo lejos) ───── */
class Apariciones {
  constructor() {
    this.hermano = figura('hermano', { color: '#3a4a3a', alto: 1.74, sem: 12 }); this.hermano.visible = false; J.escena.add(this.hermano);
    this.mujer = figura('mujer', { color: '#b8b4a6', colorPiel: 0xb0b8b0, sem: 13 }); this.mujer.visible = false; J.escena.add(this.mujer);
    this.marinero = figura('marinero', { color: '#2e3424', sem: 14 }); this.marinero.visible = false; J.escena.add(this.marinero);
    this.actual = null; this.vida = 0;
    // apariciones guionizadas del hermano: una por lugar
    this.guion = [
      { id: 'h-calle', cap: [2], x: 0, z: -30, cuando: () => hecho('cabina'), dist: 30 },
      { id: 'h-cementerio', cap: [3], x: 30, z: -94, cuando: () => hecho('pasadizo'), dist: 22 },
      { id: 'h-muelle', cap: [5], x: -80, z: -18, y: 1.2, cuando: () => hecho('palafitos') && !hecho('muelle'), dist: 40 },
    ];
  }
  // aparición sorpresa (para el director): una figura a lo lejos que se esfuma
  sorpresa() {
    const p = P(); const jg = J.jugador;
    const fig = p.capitulo === 4 ? this.mujer : r() < 0.5 ? this.hermano : this.marinero;
    const fx = -Math.sin(jg.yaw), fz = -Math.cos(jg.yaw);
    const d = 14 + r() * 6, lat = (r() - 0.5) * 8;
    const x = jg.pos.x + fx * d + fz * lat, z = jg.pos.z + fz * d - fx * lat;
    if (!visible(ojos(), { x, y: 1.5, z })) return false;
    this.mostrar(fig, x, 0, z, 2.2 + r() * 2);
    return true;
  }
  mostrar(fig, x, y, z, vida) {
    if (this.actual) this.actual.visible = false;
    fig.position.set(x, y, z); fig.rotation.y = Math.atan2(J.jugador.pos.x - x, J.jugador.pos.z - z); fig.visible = true;
    this.actual = fig; this.vida = vida; J.director.cordura(0.04); J.director.subir(0.15);
    emit('aparicion', fig.userData.tipo);
  }
  actualizar(dt) {
    const p = P(); if (!p) return;
    for (const g of this.guion) {
      if (p.flags['ap-' + g.id] || !g.cap.includes(p.capitulo) || !g.cuando()) continue;
      const d = Math.hypot(J.jugador.pos.x - g.x, J.jugador.pos.z - g.z);
      if (d < g.dist && d > 10 && visible(ojos(), { x: g.x, y: (g.y || 0) + 1.5, z: g.z })) { p.flags['ap-' + g.id] = true; this.mostrar(this.hermano, g.x, g.y || 0, g.z, 6); emit('mensaje', 'Al fondo, alguien con la chaqueta de Tomás te mira. Levanta una mano.'); }
    }
    if (!this.actual) return;
    this.vida -= dt;
    const a = this.actual, jg = J.jugador;
    const d = Math.hypot(a.position.x - jg.pos.x, a.position.z - jg.pos.z);
    // la linterna directa o acercarse lo deshace
    const fx = -Math.sin(jg.yaw), fz = -Math.cos(jg.yaw); const cos = ((a.position.x - jg.pos.x) * fx + (a.position.z - jg.pos.z) * fz) / (d || 1);
    if (this.vida <= 0 || d < 7 || (jg.encendida && cos > 0.97 && d < 18)) { a.visible = false; this.actual = null; tocar('susurro', { x: a.position.x, y: 1.6, z: a.position.z }, { bus: 'voces', vol: 0.5 }); return; }
    animarFigura(a, 'mirar', J.tiempo);
  }
}

/* ── la Mujer del bosque (cap. 4): al borde de la linterna ────────── */
let proxMujer = 30;
function actualizarMujerBosque(dt, ap) {
  const p = P(); if (p.capitulo !== 4 || !J.mundo.zonaActual || J.mundo.zonaActual.id !== 'bosque' || ap.actual) return;
  proxMujer -= dt;
  if (proxMujer <= 0) { proxMujer = (J.ajustes.terrorReducido ? 80 : 45) + r() * 30; if (ap.sorpresa()) tocar('respiracion', null, { bus: 'voces', vol: 0.5 }); }
}

/* ── el Capitán (cap. 6) ──────────────────────────────────────────── */
function actualizarCapitan(dt) {
  const b = J.mundo.barco; if (!b || !b.capitan || P().capitulo !== 6) return;
  const c = b.capitan, jg = J.jugador;
  const obj = Math.atan2(jg.pos.x - c.position.x, jg.pos.z - c.position.z);
  let dif = obj - c.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
  const P_ = c.userData.p; if (P_) P_.cuello.rotation.y = clamp(dif, -0.9, 0.9);
  c.rotation.y += clamp(dif, -1, 1) * dt * 0.25;
  if (c.userData.farol) { const k = 0.7 + Math.sin(J.tiempo * 2.2) * 0.3; c.userData.farol.material.color.setRGB(k, k * 0.68, k * 0.37); }
  const d = Math.hypot(jg.pos.x - c.position.x, jg.pos.z - c.position.z);
  J.director.tension = Math.max(J.director.tension, clamp(1 - d / 14, 0, 0.8));
}

/* ── conjunto ─────────────────────────────────────────────────────── */
export function iniciarIA() {
  const marinero = new Marinero(), invitados = new Invitados(), ap = new Apariciones();
  J.ia = {
    marinero, invitados, ap,
    persiguiendo: () => marinero.estado === 'persecucion',
    aparicion: () => ap.sorpresa(),
    actualizar(dt) {
      if (J.modo !== 'juego' || !P()) return;
      marinero.actualizar(dt); invitados.actualizar(dt); ap.actualizar(dt); actualizarMujerBosque(dt, ap); actualizarCapitan(dt);
    },
    reiniciar() { marinero.ocultar(); marinero.t = 20; invitados.activos = false; invitados.lista.forEach(o => (o.g.visible = false)); if (ap.actual) { ap.actual.visible = false; ap.actual = null; } },
  };
  on('cargarPartida', () => J.ia.reiniciar());
  on('salirPartida', () => J.ia.reiniciar());
  on('reaparecer', () => { marinero.ocultar(); marinero.t = 30; });
  on('escondido', si => { if (si && marinero.estado === 'persecucion') { marinero.alerta = 0.7; } });
  return J.ia;
}
