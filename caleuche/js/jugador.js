// Jugador en primera persona: caminar, correr (resistencia), agacharse,
// inclinarse, subir escalones, linterna con batería, esconderse.
import * as THREE from 'three';
import { J, emit, clamp, lerp } from './estado.js';
import { mover, suelo, techo, rayo } from './fisica.js';
import { calidad } from './config.js';

const ALTO = 1.62, ALTO_AG = 1.05, RADIO = 0.3;

export class Jugador {
  constructor(camara, escena) {
    this.cam = camara;
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.incl = 0; this.alturaOjos = ALTO;
    this.resistencia = 1; this.agachado = false; this.corriendo = false; this.enSuelo = true;
    this.bob = 0; this.pasoAcum = 0; this.quieto = 0; this.escondido = null; this.bloqueado = false;
    this.giroAcum = 0; // para "sin mirar atrás"
    // linterna
    this.linterna = new THREE.SpotLight(0xfff1d6, 0, 26, 0.52, 0.55, 1);
    this.linterna.position.set(0.18, -0.15, 0.1);
    this.linterna.target.position.set(0.1, -0.2, -5);
    this.linterna.castShadow = false;
    this.linterna.shadow.mapSize.set(512, 512); this.linterna.shadow.camera.near = 0.3; this.linterna.shadow.camera.far = 25;
    camara.add(this.linterna); camara.add(this.linterna.target);
    this.luzCerca = new THREE.PointLight(0xfff1d6, 0, 3.5, 2); camara.add(this.luzCerca); // relleno suave para legibilidad
    this.encendida = false; this.ahorro = false; this.parpadeo = 0;
    escena.add(camara);
    J.jugador = this;
  }
  colocar(p) { this.pos.set(p.x, p.y || 0, p.z); this.yaw = p.yaw || 0; this.pitch = 0; this.vel.set(0, 0, 0); this.escondido = null; this.actualizarCamara(0); }
  get bateria() { return J.partida ? J.partida.bateria : 1; }
  set bateria(v) { if (J.partida) J.partida.bateria = v; }

  alternarLinterna() {
    if (!J.inv.tiene('linterna')) { emit('mensaje', 'No tienes linterna.'); return; }
    if (!this.encendida && this.bateria <= 0.001) {
      if (J.inv.tiene('pila')) { this.cambiarPila(); }
      else { emit('mensaje', 'La linterna no tiene batería. Busca pilas; la luz vuelve un poco si la dejas descansar.'); emit('sonido', { tipo: 'clic' }); return; }
    }
    this.encendida = !this.encendida;
    emit('sonido', { tipo: 'clic' }); emit('linterna', this.encendida);
  }
  alternarAhorro() { this.ahorro = !this.ahorro; emit('mensaje', this.ahorro ? 'Linterna en modo ahorro (luz más débil, dura el doble).' : 'Linterna a plena luz.'); }
  cambiarPila() { if (J.inv.quitar('pila')) { this.bateria = 1; emit('mensaje', 'Cambias las pilas de la linterna.'); emit('sonido', { tipo: 'pila' }); } }

  actualizar(dt, e) {
    const A = J.ajustes;
    if (this.bloqueado) { this.actualizarLinterna(dt); this.actualizarCamara(dt); return; }
    // mirar
    const giro = e.lx;
    this.yaw -= e.lx; this.pitch = clamp(this.pitch - e.ly, -1.45, 1.45);
    this.giroAcum += giro;
    if (this.escondido) { this.yaw = clamp(this.yaw, this.escondido.yaw - 0.6, this.escondido.yaw + 0.6); this.actualizarLinterna(dt); this.actualizarCamara(dt); return; }
    // agacharse (no se puede levantar bajo techo bajo)
    let quiereAg = e.agachar;
    if (!quiereAg && this.agachado && techo(this.pos.x, this.pos.z, RADIO * 0.9, this.pos.y + ALTO_AG, this.pos.y + ALTO + 0.1)) quiereAg = true;
    this.agachado = quiereAg;
    // correr y resistencia
    const mov = Math.hypot(e.mx, e.mz) > 0.1;
    this.corriendo = e.correr && mov && !this.agachado && this.resistencia > 0.05 && e.mz < 0.2;
    if (this.corriendo) this.resistencia = Math.max(0, this.resistencia - dt / 6.5);
    else this.resistencia = Math.min(1, this.resistencia + dt / (mov ? 9 : 5));
    if (this.resistencia <= 0.05 && !this._jadeo) { this._jadeo = true; emit('jadeo'); }
    if (this.resistencia > 0.5) this._jadeo = false;
    const vmax = this.agachado ? 1.25 : this.corriendo ? 4.6 : 2.45;
    // dirección local → mundo
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const dx = (e.mx * c + e.mz * s) * vmax, dz = (-e.mx * s + e.mz * c) * vmax;
    this.vel.x = lerp(this.vel.x, dx, Math.min(1, dt * 10)); this.vel.z = lerp(this.vel.z, dz, Math.min(1, dt * 10));
    // colisiones horizontales
    const pies = this.pos.y, cabeza = this.pos.y + (this.agachado ? ALTO_AG : ALTO) + 0.1;
    const n = mover(this.pos, this.vel.x * dt, this.vel.z * dt, RADIO, pies, cabeza);
    const movido = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
    this.pos.x = n.x; this.pos.z = n.z;
    // suelo, escalones y gravedad
    const sg = suelo(this.pos.x, this.pos.z, this.pos.y, RADIO);
    const base = this.pos.y > -0.6 ? 0 : -Infinity; // terreno exterior a nivel 0 (bajo tierra no hay)
    let h = Math.max(sg.h, base); if (h === -Infinity) h = this.pos.y;
    const tipoSuelo = sg.h === -Infinity || sg.h <= 0.001 ? (J.mundo.zonaActual && J.mundo.zonaActual.suelo) || 'barro' : sg.tipo || 'madera';
    if (this.pos.y > h + 0.02) { this.vel.y -= 18 * dt; this.pos.y = Math.max(h, this.pos.y + this.vel.y * dt); }
    else { this.pos.y = lerp(this.pos.y, h, Math.min(1, dt * 14)); this.vel.y = 0; }
    // pasos
    const v = movido / Math.max(dt, 1e-4);
    if (v > 0.3) {
      this.quieto = 0;
      this.pasoAcum += movido;
      const largo = this.corriendo ? 1.25 : this.agachado ? 0.55 : 0.8;
      if (this.pasoAcum > largo) { this.pasoAcum = 0; emit('paso', { suelo: tipoSuelo, fuerza: this.corriendo ? 1 : this.agachado ? 0.35 : 0.65 }); }
      this.bob += dt * v * 2.6;
    } else this.quieto += dt;
    this.velocidad = v;
    // inclinarse (sin atravesar paredes)
    let inc = e.inclinar * 0.42;
    if (inc) { const lx = Math.cos(this.yaw) * Math.sign(inc), lz = -Math.sin(this.yaw) * Math.sign(inc); const d = rayo({ x: this.pos.x, y: this.pos.y + this.alturaOjos, z: this.pos.z }, { x: lx, y: 0, z: lz }, 0.7); if (d < 0.6) inc = Math.sign(inc) * Math.max(0, d - 0.2); }
    this.incl = lerp(this.incl, inc, Math.min(1, dt * 8));
    this.alturaOjos = lerp(this.alturaOjos, this.agachado ? ALTO_AG - 0.12 : ALTO, Math.min(1, dt * 9));
    this.actualizarLinterna(dt);
    this.actualizarCamara(dt);
  }
  actualizarLinterna(dt) {
    const L = this.linterna;
    if (this.encendida) {
      this.bateria = Math.max(0, this.bateria - dt / (this.ahorro ? 520 : 260));
      if (this.bateria <= 0) { this.encendida = false; emit('mensaje', 'La linterna se apagó. Necesitas pilas.'); emit('linterna', false); }
    } else if (this.bateria < 0.12) this.bateria = Math.min(0.12, this.bateria + dt / 400); // descanso: nunca bloquea del todo
    let k = this.encendida ? (this.ahorro ? 0.55 : 1) * (0.55 + 0.45 * Math.min(1, this.bateria * 4)) : 0;
    if (this.encendida && this.bateria < 0.15 && Math.random() < 0.04) k *= 0.2;
    if (this.parpadeo > 0) { this.parpadeo -= dt; if (Math.random() < 0.45) k *= Math.random() * 0.3; }
    L.intensity = k * 9; L.distance = this.ahorro ? 16 : 26;
    this.luzCerca.intensity = k * 0.5;
    const sombras = J.ajustes.sombras && calidad().sombras;
    if (L.castShadow !== sombras) L.castShadow = sombras;
  }
  actualizarCamara(dt) {
    const A = J.ajustes, cam = this.cam;
    let by = 0, bx = 0;
    if (A.balanceo && !A.reducirMovimiento && !this.escondido) { by = Math.sin(this.bob * 2) * 0.035 * Math.min(1, (this.velocidad || 0) / 2); bx = Math.cos(this.bob) * 0.025 * Math.min(1, (this.velocidad || 0) / 2); }
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const ox = this.escondido ? this.escondido.x : this.pos.x, oz = this.escondido ? this.escondido.z : this.pos.z, oy = this.escondido ? this.escondido.y : this.pos.y + this.alturaOjos;
    cam.position.set(ox + rx * (this.incl + bx), oy + by, oz + rz * (this.incl + bx));
    cam.rotation.set(this.pitch, this.yaw, -this.incl * 0.25 + (A.reducirMovimiento ? 0 : bx * 0.15), 'YXZ');
  }
  // esconderse en un armario: la cámara queda dentro, mirando por la rendija
  esconder(lugar) {
    if (this.escondido) { this.escondido = null; this.pos.set(lugar.salida.x, this.pos.y, lugar.salida.z); emit('escondido', false); return; }
    this.escondido = lugar; this.yaw = lugar.yaw; this.pitch = 0; this.encendida = false; emit('linterna', false); emit('escondido', true);
  }
  get ojos() { return this.cam.position; }
}
