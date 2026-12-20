// Cámara de persecución. Parte de Furious Cars 2 (updateCamera) con dos
// añadidos para la ciudad: no atraviesa fachadas (se acerca y sube si hay una
// pared entre el auto y la cámara) y mira hacia donde va el auto, no solo
// hacia donde apunta, para leer la calle en los derrapes.
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
const envolver = a => Math.atan2(Math.sin(a), Math.cos(a));

export const MODOS = [
  { nombre: 'cerca', dist: 6.0, alto: 2.3, mira: 1.1 },
  { nombre: 'alta', dist: 10.5, alto: 5.2, mira: 0.6 },
];

export class Camara {
  constructor(camera, rej) {
    this.cam = camera; this.rej = rej; this.modo = 0; this.h = 0; this.sacudida = 0; this.distAct = MODOS[0].dist;
    this.obj = new THREE.Vector3(); this.mira = new THREE.Vector3();
  }
  cambiar() { this.modo = (this.modo + 1) % MODOS.length; }

  // Coloca la cámara de golpe detrás del auto (al reiniciar).
  saltar(auto) { this.h = auto.h; this.distAct = MODOS[this.modo].dist; this.actualizar(1, auto, true); }

  actualizar(dt, auto, salto = false) {
    const M = MODOS[this.modo], v = auto.velocidad;
    // Rumbo de cámara: mezcla del morro y de la dirección de marcha.
    let rumbo = auto.h;
    if (v > 6) { const mov = Math.atan2(auto.vx, auto.vz); rumbo = auto.h + envolver(mov - auto.h) * 0.55; }
    if (auto.vF < -2) rumbo = auto.h; // en reversa no gira la cámara
    this.h += envolver(rumbo - this.h) * (salto ? 1 : Math.min(1, dt * 4.2));
    const fx = Math.sin(this.h), fz = Math.cos(this.h);

    let dist = M.dist + v * 0.05;
    // ¿Hay una fachada entre el auto y la cámara? Se acerca y sube.
    let libre = 1;
    for (let k = 1; k <= 8; k++) {
      const f = k / 8;
      if (this.rej.pared(auto.x - fx * dist * f, auto.z - fz * dist * f, 3)) { libre = (k - 1) / 8; break; }
    }
    const distObj = Math.max(2.4, dist * libre - 0.4);
    this.distAct = salto ? distObj : (distObj < this.distAct ? distObj : lerp(this.distAct, distObj, Math.min(1, dt * 2.5)));
    const alto = M.alto + v * 0.015 + (1 - this.distAct / dist) * 2.2;
    this.obj.set(auto.x - fx * this.distAct, alto, auto.z - fz * this.distAct);
    if (salto) this.cam.position.copy(this.obj); else this.cam.position.lerp(this.obj, Math.min(1, dt * 10));

    const adelante = 4 + v * 0.18;
    this.mira.set(auto.x + fx * adelante, M.mira, auto.z + fz * adelante);
    if (this.sacudida > 0) {
      this.cam.position.x += (Math.random() - 0.5) * this.sacudida * 0.5;
      this.cam.position.y += (Math.random() - 0.5) * this.sacudida * 0.35;
      this.sacudida = Math.max(0, this.sacudida - dt * 2.5);
    }
    this.cam.lookAt(this.mira);
    // En vertical se abre el ángulo para ver la calle a los lados.
    const fov = Math.min(90, 62 + v * 0.42 + (this.cam.aspect < 1 ? 14 : 0));
    this.cam.fov = salto ? fov : lerp(this.cam.fov, fov, Math.min(1, dt * 3));
    this.cam.updateProjectionMatrix();
  }
}
