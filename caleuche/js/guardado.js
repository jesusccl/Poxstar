// Guardado: 3 ranuras con punto de control + registro global (finales, documentos,
// logros, estadísticas). Clave propia: caleuche_v1. Nunca toca otras claves.
import { J, emit } from './estado.js';

const CLAVE = 'caleuche_v1';
const VERSION = 1;

function vacio() {
  return {
    version: VERSION, ultima: null, ranuras: [null, null, null],
    global: { finales: {}, documentos: {}, logros: {}, capitulos: 1, partidas: 0, completadas: 0, segundos: 0, muertes: 0 },
  };
}
function migrar(d) {
  const v = vacio();
  if (!d || typeof d !== 'object') return v;
  v.ultima = Number.isInteger(d.ultima) ? d.ultima : null;
  if (Array.isArray(d.ranuras)) for (let i = 0; i < 3; i++) v.ranuras[i] = d.ranuras[i] && typeof d.ranuras[i] === 'object' ? d.ranuras[i] : null;
  Object.assign(v.global, d.global || {});
  for (const k of ['finales', 'documentos', 'logros']) if (typeof v.global[k] !== 'object' || !v.global[k]) v.global[k] = {};
  return v;
}

let datos = vacio();
let memoria = false;
export function cargar() {
  try { datos = migrar(JSON.parse(localStorage.getItem(CLAVE))); } catch (e) { datos = vacio(); memoria = true; }
  return datos;
}
function escribir() {
  if (memoria) return;
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { memoria = true; }
}
export const global = () => datos.global;
export const ranuras = () => datos.ranuras;
export const ultima = () => datos.ultima;
export const sinAlmacenamiento = () => memoria;

// Guarda la partida en curso en su ranura (punto de control)
export function guardarPartida(motivo) {
  const p = J.partida; if (!p) return;
  const jg = J.jugador;
  if (jg && !p.punto) p.punto = { x: jg.pos.x, y: jg.pos.y, z: jg.pos.z, yaw: jg.yaw };
  p.guardado = new Date().toISOString();
  p.motivo = motivo || '';
  datos.ranuras[p.ranura] = JSON.parse(JSON.stringify(p));
  datos.ultima = p.ranura;
  escribir();
  emit('guardado', motivo);
}
export function cargarRanura(i) { return datos.ranuras[i] ? JSON.parse(JSON.stringify(datos.ranuras[i])) : null; }
export function borrarRanura(i) { datos.ranuras[i] = null; if (datos.ultima === i) datos.ultima = null; escribir(); }

export function registrarDocumento(id) { if (!datos.global.documentos[id]) { datos.global.documentos[id] = Date.now(); escribir(); } }
export function registrarFinal(id) { datos.global.finales[id] = (datos.global.finales[id] || 0) + 1; escribir(); }
export function registrarLogro(id) { if (datos.global.logros[id]) return false; datos.global.logros[id] = new Date().toISOString(); escribir(); return true; }
export function capituloAlcanzado(n) { if (n > datos.global.capitulos) { datos.global.capitulos = n; escribir(); } }
export function sumar(k, n = 1) { datos.global[k] = (datos.global[k] || 0) + n; escribir(); }
export function guardarGlobal() { escribir(); }

// para PoxStar Core: ¿hay algo guardado?
export function resumen() {
  const r = datos.ranuras.filter(Boolean);
  return { guardado: r.length > 0, finales: Object.keys(datos.global.finales).length };
}
