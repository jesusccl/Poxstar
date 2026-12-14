// Narrativa y progresión: partida, capítulos, objetivos, reloj, decisiones.
import { J, emit, on, sembrar } from './estado.js';
import { CAPITULOS, DOCS, ESENCIALES } from './textos.js';
import { INICIO } from './mapa.js';
import { guardarPartida, capituloAlcanzado, sumar, global } from './guardado.js';
import { inv } from './inventario.js';

export function partidaNueva(ranura, capitulo = 1) {
  const semilla = (Math.random() * 1e9) | 0;
  const p = {
    version: 1, ranura, capitulo: 1, semilla, flags: {}, objetivos: {}, inv: {}, docs: {}, decisiones: {},
    puertas: {}, punto: null, bateria: 1, reloj: 31, segundos: 0, tension: 0, cordura: 0, muertes: 0,
    casas: {}, puzles: {}, iniciada: new Date().toISOString(), hecho: {},
  };
  J.partida = p;
  sembrar(semilla);
  sumar('partidas');
  if (capitulo > 1) prepararCapitulo(capitulo);
  else p.punto = { ...INICIO[1] };
  return p;
}

// estado razonable al saltar a un capítulo (selección de capítulos)
export function prepararCapitulo(n) {
  const p = J.partida;
  for (let c = 1; c < n; c++) {
    CAPITULOS[c].objetivos.forEach(([id]) => (p.objetivos[id] = true));
  }
  const dar = (...ids) => ids.forEach(i => (p.inv[i] = p.inv[i] || 1));
  const docs = (...ids) => ids.forEach(i => (p.docs[i] = true));
  if (n >= 2) { dar('linterna', 'radio', 'casete-cumple'); p.inv.pila = 2; docs('carta-tomas', 'recorte-1991', 'casete-cumple', 'nota-tablero'); Object.assign(p.flags, { apagon: true, luz: true, apagonFinal: true, linterna: true, salioCasa: true }); }
  if (n >= 3) { dar('llave-iglesia'); docs('libro-deudas'); Object.assign(p.flags, { frecuencia: true }); p.casas = { carcamo: 1, oyarzun: 1, mansilla: 1 }; }
  if (n >= 4) { dar('diario-tomas'); docs('registro-parroquial', 'partitura', 'contrato', 'diario-tomas', 'lapida-matias'); Object.assign(p.flags, { campanas: true, pasadizo: true, velas: true, mausoleo: true, descifrado: true }); }
  if (n >= 5) { dar('casete-papa'); docs('casete-papa', 'dibujo'); Object.assign(p.flags, { cabana: true, santuario: true }); }
  if (n >= 6) { dar('invitacion'); docs('invitacion', 'libro-pasajeros', 'carta-mama'); Object.assign(p.flags, { abordo: true, libro: true, encontroTomas: true }); }
  p.capitulo = n; p.reloj = relojDe(n); p.punto = { ...INICIO[n] }; p.saltoCapitulo = true;
}
const relojDe = n => ({ 1: 31, 2: 52, 3: 57, 4: 74, 5: 86, 6: 91 }[n]);

export function comenzarCapitulo(n, opciones = {}) {
  const p = J.partida;
  p.capitulo = n;
  p.reloj = Math.max(p.reloj, relojDe(n));
  if (opciones.punto !== false && J.jugador) p.punto = [5, 6].includes(n) ? { ...INICIO[n] } : { x: J.jugador.pos.x, y: J.jugador.pos.y, z: J.jugador.pos.z, yaw: J.jugador.yaw };
  capituloAlcanzado(n);
  emit('capitulo', n);
  guardarPartida('Capítulo ' + n);
}

export function completar(id) {
  const p = J.partida; if (!p || p.objetivos[id]) return false;
  p.objetivos[id] = true;
  emit('objetivo', id);
  emit('diario', { tipo: 'objetivo', id });
  // avance de capítulo
  const cap = CAPITULOS[p.capitulo];
  const fin = { 1: 'salir', 2: 'llave-iglesia', 3: 'bosque', 4: 'salir-bosque', 5: 'pasillo' }[p.capitulo];
  if (id === fin && p.capitulo < 6) { emit('finCapitulo', p.capitulo); setTimeout(() => comenzarCapitulo(p.capitulo + 1), 50); }
  else if (cap && cap.objetivos.some(o => o[0] === id)) { actualizarPunto(); guardarPartida(id); }
  return true;
}
// el punto de control avanza con cada objetivo, si el jugador está a salvo
export function actualizarPunto() {
  const jg = J.jugador, p = J.partida; if (!jg || !p || jg.escondido || (J.ia && J.ia.persiguiendo && J.ia.persiguiendo())) return;
  p.punto = { x: jg.pos.x, y: jg.pos.y, z: jg.pos.z, yaw: jg.yaw };
}
export const hecho = id => !!(J.partida && J.partida.objetivos[id]);
export function objetivoActual() {
  const p = J.partida; if (!p) return null;
  const cap = CAPITULOS[p.capitulo]; if (!cap) return null;
  const o = cap.objetivos.find(([id]) => !p.objetivos[id]);
  if (!o) return null;
  let texto = o[1];
  if (o[0] === 'casas') texto += ` (${Math.min(3, Object.keys(p.casas).length)}/3)`;
  return { id: o[0], texto };
}
export function opcionales() {
  const p = J.partida; const cap = CAPITULOS[p.capitulo];
  return (cap && cap.opcionales || []).filter(([id]) => !p.objetivos[id]).map(([id, t]) => ({ id, texto: t }));
}

// reloj del juego (minutos desde las 23:00)
export function textoReloj(m = J.partida ? J.partida.reloj : 31) {
  const tot = (23 * 60 + Math.floor(m)) % 1440;
  return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
}

export function decidir(k, v) { J.partida.decisiones[k] = v; emit('decision', { k, v }); guardarPartida('decision'); }

// ¿qué finales están disponibles ante el Capitán?
export function finalesDisponibles() {
  const p = J.partida, d = p.decisiones;
  const docsOk = ESENCIALES.every(k => p.docs[k]);
  const secreto = docsOk && p.flags.descifrado && p.docs.contrato && d.collar === 'devuelto' && d.ofrenda === 'dejada' && d.brindis !== 'si';
  return {
    regreso: true,
    intercambio: !!p.flags.encontroTomas,
    celebracion: true,
    amanecer: secreto,
    faltan: { docs: ESENCIALES.filter(k => !p.docs[k]).map(k => DOCS[k].titulo), descifrado: !p.flags.descifrado, collar: d.collar !== 'devuelto', ofrenda: d.ofrenda !== 'dejada', brindis: d.brindis === 'si' },
  };
}

// porcentaje completado (para la tarjeta)
export function porcentaje() {
  const g = global();
  const docs = Object.keys(DOCS).length, finales = 4;
  const d = Object.keys(g.documentos).filter(k => DOCS[k]).length, f = Object.keys(g.finales).length, l = Object.keys(g.logros).length;
  return Math.round(((d / docs) * 0.45 + (f / finales) * 0.35 + (l / 12) * 0.2) * 100);
}

on('inventario', () => {
  const p = J.partida; if (!p) return;
  if (['trozo-1', 'trozo-2', 'trozo-3', 'trozo-4'].every(t => inv.tiene(t)) && !p.flags.trozosAviso) { p.flags.trozosAviso = true; emit('mensaje', 'Tienes los cuatro trozos. En el escritorio de Tomás podrías armar la foto.'); }
});
