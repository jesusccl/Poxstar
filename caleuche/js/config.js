// Ajustes y accesibilidad. Clave propia: caleuche_ajustes_v1.
import { J, emit } from './estado.js';

const CLAVE = 'caleuche_ajustes_v1';
const movil = matchMedia('(pointer: coarse)').matches;

export const POR_DEFECTO = {
  calidad: movil ? 'baja' : 'media',      // baja | media | alta
  escala: 1,                              // multiplicador de la resolución interna (0.6–1.4)
  resDinamica: true,
  sombras: !movil,
  particulas: 1,                          // 0.3–1
  volGeneral: 0.9, volMusica: 0.8, volAmbiente: 0.9, volEfectos: 0.9, volVoces: 1,
  subtitulos: true, tamSubtitulos: 1,     // 0.8–1.6
  brillo: 1, contraste: 1,
  grano: 0.6, temblor: true, aberracion: true, distorsion: true,
  reducirMovimiento: matchMedia('(prefers-reduced-motion: reduce)').matches,
  balanceo: true, reducirDestellos: false, terrorReducido: false,
  sensibilidad: 1, invertirY: false, sensMando: 1,
};

export const CALIDADES = {
  baja:  { alto: 300, distancia: 70,  lluvia: 700,  arboles: 0.55, luces: 3, sombras: false },
  media: { alto: 420, distancia: 95,  lluvia: 1400, arboles: 0.8,  luces: 4, sombras: true },
  alta:  { alto: 560, distancia: 125, lluvia: 2400, arboles: 1,    luces: 6, sombras: true },
};

export function cargarAjustes() {
  let a = {};
  try { a = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) {}
  J.ajustes = Object.assign({}, POR_DEFECTO, a);
  return J.ajustes;
}
export function guardarAjustes() {
  try { localStorage.setItem(CLAVE, JSON.stringify(J.ajustes)); } catch (e) {}
  emit('ajustes', J.ajustes);
}
export function ajustar(k, v) { J.ajustes[k] = v; guardarAjustes(); }
export const calidad = () => CALIDADES[J.ajustes.calidad] || CALIDADES.media;
