// Estado de la carrera cronometrada y validación del recorrido. Sin three.js.
//
// Reglas (pensadas para poder repetirse tal cual en un servidor):
// 1. El cronómetro arranca al terminar la cuenta atrás.
// 2. El auto pasa por puntos de control invisibles; se guarda la primera vez
//    que toca cada uno.
// 3. Un recorrido es válido si contiene, en orden, la firma de alguna ruta
//    (mapa.js → RUTAS), luego el control FINAL de la recta común, y después
//    cruza el arco de meta hacia el este.
// 4. Un salto de posición imposible (más de SALTO_MAX metros en un paso)
//    invalida la carrera: así no vale teletransportarse.
// Si se cruza la meta sin recorrido válido, el cronómetro sigue corriendo.
//
// Reiniciar crea un estado nuevo desde cero: no hay nada que limpiar a mano.

import { CONTROLES, RUTAS, META } from './mapa.js';

export const SALTO_MAX = 3;
export const CUENTA = 3;
const TRAZA_DT = 0.05;

function estadoNuevo(modo) {
  return {
    modo,                                   // 'libre' | 'carrera'
    fase: modo === 'carrera' ? 'cuenta' : 'libre', // libre | cuenta | carrera | meta
    cuenta: CUENTA,
    t: 0,
    controles: [],                          // [{id, t}] primera pasada por cada control
    salto: false,
    resultado: null,                        // {tiempo, ruta, nombre}
    intentosMeta: 0,                        // cruces de meta sin recorrido válido
    prev: null,
    traza: [],                              // [[t, x, z, h]] cada 50 ms, para el fantasma
    trazaT: 0,
  };
}

export class Carrera {
  constructor() { this.s = estadoNuevo('libre'); }
  correr() { this.s = estadoNuevo('carrera'); }
  explorar() { this.s = estadoNuevo('libre'); }

  get fase() { return this.s.fase; }
  get tiempo() { return this.s.t; }
  get conduce() { return this.s.fase !== 'cuenta'; }

  paso(dt, auto) {
    const s = this.s, ev = [];
    if (s.fase === 'cuenta') {
      const antes = Math.ceil(s.cuenta);
      s.cuenta -= dt;
      if (Math.ceil(s.cuenta) !== antes && s.cuenta > 0) ev.push({ tipo: 'cuenta', n: Math.ceil(s.cuenta) });
      if (s.cuenta <= 0) { s.fase = 'carrera'; ev.push({ tipo: 'ya' }); }
      s.prev = { x: auto.x, z: auto.z };
      return ev;
    }
    if (s.fase !== 'carrera') { s.prev = { x: auto.x, z: auto.z }; return ev; }

    s.t += dt;
    const p = s.prev || { x: auto.x, z: auto.z };
    if (Math.hypot(auto.x - p.x, auto.z - p.z) > SALTO_MAX) s.salto = true;

    for (const id in CONTROLES) {
      const c = CONTROLES[id];
      if (s.controles.some(k => k.id === id)) continue;
      if (Math.hypot(auto.x - c.x, auto.z - c.z) < c.r) s.controles.push({ id, t: s.t });
    }

    s.trazaT += dt;
    if (s.trazaT >= TRAZA_DT || !s.traza.length) {
      s.trazaT = 0;
      s.traza.push([+s.t.toFixed(3), +auto.x.toFixed(2), +auto.z.toFixed(2), +auto.h.toFixed(3)]);
    }

    if (p.x < META.x && auto.x >= META.x && auto.z > META.z0 && auto.z < META.z1) {
      const v = validar(s.controles, s.salto);
      if (v.ok) {
        // Instante exacto del cruce, interpolado dentro del paso.
        const f = (META.x - p.x) / ((auto.x - p.x) || 1);
        const tiempo = s.t - dt * (1 - f);
        s.t = tiempo;
        s.fase = 'meta';
        s.resultado = { tiempo, ruta: v.ruta, nombre: v.nombre, controles: s.controles.slice() };
        s.traza.push([+tiempo.toFixed(3), META.x, +auto.z.toFixed(2), +auto.h.toFixed(3)]);
        ev.push({ tipo: 'meta', ...s.resultado });
      } else {
        s.intentosMeta++;
        ev.push({ tipo: 'invalida', motivo: v.motivo });
      }
    }
    s.prev = { x: auto.x, z: auto.z };
    return ev;
  }
}

// Validación pura de una lista de controles [{id, t}].
export function validar(controles, salto = false) {
  if (salto) return { ok: false, motivo: 'salto' };
  const t = Object.fromEntries(controles.map(c => [c.id, c.t]));
  if (t.FINAL === undefined) return { ok: false, motivo: 'sin-recorrido' };
  const cumplidas = RUTAS.filter(r => r.firma.every((id, i) =>
    t[id] !== undefined && t[id] < t.FINAL && (i === 0 || t[id] > t[r.firma[i - 1]])));
  if (!cumplidas.length) return { ok: false, motivo: 'sin-recorrido' };
  const familias = new Set(controles.map(c => CONTROLES[c.id].familia).filter(Boolean));
  let ruta;
  if (familias.size === 1) ruta = cumplidas[0];
  else if (cumplidas.some(r => r.id === 'faro') && [...familias].every(f => f === 'F' || f === 'C')) ruta = RUTAS.find(r => r.id === 'faro');
  else ruta = { id: 'mixta', nombre: 'Mixta' };
  return { ok: true, ruta: ruta.id, nombre: ruta.nombre };
}
