// Objetos interactuables y puertas.
// Un interactuable tiene posición, radio, texto y una acción. El jugador lo
// enfoca con el centro de la pantalla (rayo) y lo usa con E / toque / A.
import * as THREE from 'three';
import { J, emit } from './estado.js';
import { caja, quitar, rayo } from './fisica.js';
import { mat, tex } from './texturas.js';

export const lista = [];
let enfocado = null;

// o: {id, x,y,z, r, texto | fn, cond(), usar(), malla, distancia}
export function interactuable(o) {
  const it = Object.assign({ r: 0.45, distancia: 2.3, activo: true }, o);
  lista.push(it);
  return it;
}
export function quitarInteractuable(it) { const i = lista.indexOf(it); if (i >= 0) lista.splice(i, 1); }
export const porId = id => lista.find(i => i.id === id);

// busca el interactuable bajo la mira
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
export function actualizarFoco() {
  const cam = J.camara; if (!cam) return null;
  cam.getWorldPosition(_o); cam.getWorldDirection(_d);
  let mejor = null, md = Infinity;
  for (const it of lista) {
    if (!it.activo || (it.cond && !it.cond())) continue;
    const ox = it.x - _o.x, oy = it.y - _o.y, oz = it.z - _o.z;
    const t = ox * _d.x + oy * _d.y + oz * _d.z;
    if (t < 0 || t > it.distancia) continue;
    const px = ox - _d.x * t, py = oy - _d.y * t, pz = oz - _d.z * t;
    const d2 = px * px + py * py + pz * pz;
    const r = it.r + t * 0.04;
    if (d2 > r * r) continue;
    if (t < md) { md = t; mejor = it; }
  }
  // que no haya una pared entre medio
  if (mejor) { const tp = rayo(_o, _d, md, b => !b.puerta || b.puerta !== mejor.puerta); if (tp < md - 0.35) mejor = null; }
  if (mejor !== enfocado) { enfocado = mejor; emit('foco', mejor); }
  return mejor;
}
export function usarEnfocado() {
  const it = enfocado; if (!it) return false;
  emit('interactuo', it);
  it.usar && it.usar(it);
  return true;
}
export const foco = () => enfocado;
export function textoDe(it) { return typeof it.texto === 'function' ? it.texto(it) : it.texto; }

/* ── puertas ───────────────────────────────────────────────────────── */
export const puertas = [];
const geoPuerta = new THREE.BoxGeometry(1, 1, 1);
geoPuerta.translate(0.5, 0.5, 0);
// bisagra en (x,y,z) mundo; yaw = orientación de la hoja cerrada (a lo largo de +x local)
export function puerta(padre, o) {
  const p = Object.assign({ ancho: 1, alto: 2.1, grosor: 0.06, abierta: false, angulo: 0, objetivo: 0, sentido: 1, llave: null, bloqueada: false, chirrido: 1 }, o);
  const piv = new THREE.Group(); piv.position.set(p.x, p.y, p.z); piv.rotation.y = p.yaw;
  const hoja = new THREE.Mesh(geoPuerta, o.material || mat(tex('tablas', o.color || '#5a3a28', o.sem || 21)));
  hoja.scale.set(p.ancho, p.alto, p.grosor); hoja.castShadow = true;
  piv.add(hoja);
  // manilla
  const man = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.14), mat(null, { color: 0x8a7a50 }));
  man.position.set(p.ancho - 0.12, 1.0, 0); piv.add(man);
  padre.add(piv);
  p.piv = piv;
  // colisión cuando está cerrada
  const cx = p.x + Math.cos(p.yaw) * p.ancho / 2, cz = p.z - Math.sin(p.yaw) * p.ancho / 2;
  const alongX = Math.abs(Math.cos(p.yaw)) > 0.5;
  p.caja = () => caja(cx - (alongX ? p.ancho / 2 : 0.08), cx + (alongX ? p.ancho / 2 : 0.08), p.y, p.y + p.alto, cz - (alongX ? 0.08 : p.ancho / 2), cz + (alongX ? 0.08 : p.ancho / 2), { puerta: p });
  p.col = p.abierta ? null : p.caja();
  if (p.abierta) { p.angulo = p.objetivo = p.sentido * 1.7; piv.rotation.y = p.yaw + p.angulo; }
  p.it = interactuable({
    id: 'puerta:' + p.id, x: cx, y: p.y + 1.0, z: cz, r: 0.6, distancia: 2.4, puerta: p,
    texto: () => (p.abierta ? 'Cerrar' : (p.bloqueada ? (p.textoBloqueada || 'Está trabada') : (p.llave && !J.inv.tiene(p.llave) ? 'Cerrada con llave' : 'Abrir'))),
    usar: () => alternarPuerta(p),
  });
  puertas.push(p);
  return p;
}
export function alternarPuerta(p, forzar) {
  if (!p.abierta && !forzar) {
    if (p.bloqueada) { emit('sonido', { tipo: 'trabada', x: p.x, y: p.y + 1, z: p.z }); emit('mensaje', p.mensajeBloqueada || 'No se abre.'); return; }
    if (p.llave && !J.inv.tiene(p.llave)) { emit('sonido', { tipo: 'trabada', x: p.x, y: p.y + 1, z: p.z }); emit('mensaje', p.mensajeLlave || 'Está cerrada con llave.'); return; }
    if (p.llave && !p.yaUsoLlave) { p.yaUsoLlave = true; emit('sonido', { tipo: 'llave', x: p.x, y: p.y + 1, z: p.z }); }
  }
  p.abierta = !p.abierta;
  // abre hacia el lado contrario al jugador
  if (p.abierta) {
    const jg = J.jugador; let s = p.sentido;
    if (jg && p.autoSentido !== false) { const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw); const lado = (jg.pos.x - p.x) * nx + (jg.pos.z - p.z) * nz; s = lado > 0 ? -1 : 1; }
    p.objetivo = s * 1.7;
    if (p.col) { quitar(p.col); p.col = null; }
  } else { p.objetivo = 0; }
  emit('sonido', { tipo: p.abierta ? 'puertaAbre' : 'puertaCierra', x: p.x, y: p.y + 1, z: p.z, k: p.chirrido });
  if (J.partida) J.partida.puertas[p.id] = p.abierta;
  emit('puerta', p);
}
export function actualizarPuertas(dt) {
  for (const p of puertas) {
    if (Math.abs(p.angulo - p.objetivo) > 0.001) {
      p.angulo += (p.objetivo - p.angulo) * Math.min(1, dt * 5);
      p.piv.rotation.y = p.yaw + p.angulo;
      if (!p.abierta && Math.abs(p.angulo) < 0.05 && !p.col) { p.angulo = 0; p.piv.rotation.y = p.yaw; p.col = p.caja(); }
    }
  }
}
export function fijarPuerta(id, abierta) {
  const p = puertas.find(q => q.id === id); if (!p) return;
  if (!!abierta === p.abierta) return;
  p.abierta = !!abierta; p.objetivo = p.angulo = abierta ? p.sentido * 1.7 : 0; p.piv.rotation.y = p.yaw + p.angulo;
  if (abierta && p.col) { quitar(p.col); p.col = null; } else if (!abierta && !p.col) p.col = p.caja();
}
export const puerta_ = id => puertas.find(q => q.id === id);
J.inter = { lista, porId, puertas, puerta_ };
