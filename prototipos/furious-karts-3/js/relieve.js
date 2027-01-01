// Mapas de normales generados en código. Cada superficie se dibuja primero como
// un mapa de alturas en grises (claro = alto), se suaviza para dar chaflán a los
// bordes y de su pendiente sale la normal que lee la luz. Los dibujos repiten la
// misma cuadrícula que las texturas de color de escena.js: si cambia una, la otra.
// De la misma altura sale el mapa de rugosidad: lo que sobresale se pule con el
// uso y brilla más; las juntas guardan tierra y quedan mates. Y también la
// oclusión ambiental: a un punto hundido entre vecinos altos le llega menos cielo.
import * as THREE from 'three';
import { azar } from './mapa.js';
import { capaRuido } from './ruido.js';

// Desenfoque de caja en las dos direcciones, dando la vuelta en los bordes para
// que la textura siga repitiéndose sin costura.
function suavizar(a, w, h, radio) {
  if (!radio) return a;
  const n = radio * 2 + 1, b = new Float32Array(a.length), c = new Float32Array(a.length);
  for (let y = 0; y < h; y++) {
    let s = 0; for (let k = -radio; k <= radio; k++) s += a[y * w + (k + w) % w];
    for (let x = 0; x < w; x++) { b[y * w + x] = s / n; s += a[y * w + (x + radio + 1) % w] - a[y * w + (x - radio + w) % w]; }
  }
  for (let x = 0; x < w; x++) {
    let s = 0; for (let k = -radio; k <= radio; k++) s += b[((k + h) % h) * w + x];
    for (let y = 0; y < h; y++) { c[y * w + x] = s / n; s += b[((y + radio + 1) % h) * w + x] - b[((y - radio + h) % h) * w + x]; }
  }
  return c;
}

// Alturas (0..1, fila 0 arriba) → normales RGB. En un lienzo la fila crece hacia
// abajo y la coordenada v hacia arriba, por eso el verde lleva el signo cambiado.
export function normalesDeAlturas(a, w, h, fuerza) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (a[y * w + (x + 1) % w] - a[y * w + (x - 1 + w) % w]) * fuerza;
    const dy = (a[((y + 1) % h) * w + x] - a[((y - 1 + h) % h) * w + x]) * fuerza;
    const l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx * l * 0.5 + 0.5) * 255; d[i + 1] = (dy * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return d;
}

// Lienzo de datos (no de color: sin espacio sRGB) convertido en textura repetible.
function texturaDatos(px, w, h, aniso) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}
// Rugosidad absoluta (0 espejo, 1 mate) en el canal verde y oclusión (1 abierto,
// 0 tapado) en el rojo, que es donde las lee three.js: una textura para las dos.
function texturaRugosidad(f, w, h, oclu = null) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = (oclu ? oclu[i] : 1) * 255; d[i * 4 + 1] = f(i) * 255; d[i * 4 + 3] = 255; }
  return texturaDatos(d, w, h, 1);
}

// Oclusión a partir de las alturas: cuánto queda cada punto por debajo de la media
// de su entorno, cerca (juntas marcadas) y algo más lejos (sombra suave).
function oclusion(a, w, h, fuerza, radios) {
  const o = new Float32Array(a.length).fill(1);
  for (const r of radios) {
    const m = suavizar(suavizar(a, w, h, r), w, h, r);
    for (let i = 0; i < o.length; i++) o[i] -= Math.max(0, m[i] - a[i]) * fuerza / radios.length;
  }
  for (let i = 0; i < o.length; i++) o[i] = Math.max(0.15, o[i]);
  return o;
}

// Devuelve { normal, rugosidad } (la rugosidad lleva también la oclusión). `rugo` = [en lo hondo, en lo alto].
function mapa(w, h, dibujar, { suave = 1, fuerza = 4, grano = 0, aniso = 1, rugo = [1, 0.7], oclu = 2.2 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  dibujar(g, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4] / 255;
  a = suavizar(suavizar(a, w, h, suave), w, h, suave);
  if (grano) { const f = capaRuido(256, 32, 3, 71); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] += (f[(y % 256) * 256 + x % 256] - 0.5) * grano; }
  const gasto = capaRuido(256, 6, 3, 83); // zonas más y menos gastadas
  return {
    normal: texturaDatos(normalesDeAlturas(a, w, h, fuerza), w, h, aniso),
    rugosidad: texturaRugosidad(i => {
      const k = Math.min(1, Math.max(0, a[i] * 1.5 - 0.3)), m = gasto[((i / w | 0) % 256) * 256 + (i % w) % 256];
      return rugo[0] + (rugo[1] - rugo[0]) * k + (m - 0.5) * 0.3 * k;
    }, w, h, oclusion(a, w, h, oclu, [3, 8])),
  };
}
const gris = v => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };

// Adoquines: misma trama que texturaCalle('adoquin') a media resolución. Cada
// piedra queda a su altura y algo inclinada, como asentada a mano.
export function superficieAdoquin(aniso) {
  return mapa(256, 512, (g, w, h) => {
    const r = azar(4); g.scale(0.5, 0.5);
    for (let y = 0; y < h * 2; y += 42) for (let x = ((y / 42) % 2) * -28; x < w * 2; x += 56) {
      const v = 0.62 + r() * 0.2, dx = (r() - 0.5) * 0.3, gr = g.createLinearGradient(x, y, x + 56, y + 42);
      gr.addColorStop(0, gris(v - dx)); gr.addColorStop(1, gris(v + dx));
      g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, 50, 36, 8); g.fill();
    }
  }, { suave: 1, fuerza: 3.2, grano: 0.12, aniso, rugo: [1, 0.36] });
}

// Baldosas de cw×ch píxeles con la junta hundida.
export function superficieBaldosas(cw, ch, aniso) {
  return mapa(512, 512, (g, w, h) => {
    const r = azar(17);
    for (let y = 0; y < h; y += ch) for (let x = 0; x < w; x += cw) { g.fillStyle = gris(0.7 + r() * 0.18); g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3); }
  }, { suave: 1, fuerza: 2.2, grano: 0.1, aniso, rugo: [1, 0.54] });
}

// Asfalto: gravilla fina y alguna grieta. Se repite con su propia escala.
export function superficieAsfalto(aniso) {
  const piedra = capaRuido(256, 42, 2, 91), onda = capaRuido(256, 6, 3, 92), grieta = capaRuido(256, 3, 4, 93, true);
  const a = new Float32Array(256 * 256);
  for (let i = 0; i < a.length; i++) a[i] = piedra[i] * 0.55 + onda[i] * 0.5 - Math.max(0, grieta[i] - 0.84) * 3;
  return { normal: texturaDatos(normalesDeAlturas(a, 256, 256, 2.4), 256, 256, aniso), oclusion: texturaRugosidad(() => 1, 256, 256, oclusion(a, 256, 256, 1.3, [2, 6])) };
}

// Rugosidad de la calzada, con la cuadrícula de texturaCalle: huellas de rodadura
// pulidas, pintura más lisa que el asfalto y manchas de aceite en las huellas.
export function rugosidadAsfalto(doble) {
  const w = 256, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }), r = azar(61);
  g.fillStyle = gris(0.9); g.fillRect(0, 0, w, h);
  for (const u of [0.25, 0.75]) {
    const x0 = (u - 0.11) * w, x1 = (u + 0.11) * w, gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, gris(0.9)); gr.addColorStop(0.3, gris(0.46)); gr.addColorStop(0.7, gris(0.46)); gr.addColorStop(1, gris(0.9));
    g.fillStyle = gr; g.fillRect(x0, 0, x1 - x0, h);
    for (let k = 0; k < 7; k++) { // aceite: liso en el centro, difuminado en el borde
      const x = (u + (r() - 0.5) * 0.08) * w, y = 30 + r() * (h - 60), rad = 5 + r() * 13, go = g.createRadialGradient(x, y, 0, x, y, rad);
      go.addColorStop(0, 'rgba(50,50,50,.9)'); go.addColorStop(0.6, 'rgba(50,50,50,.6)'); go.addColorStop(1, 'rgba(50,50,50,0)');
      g.fillStyle = go; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  g.fillStyle = gris(0.42); g.fillRect(7, 0, 6, h); g.fillRect(w - 13, 0, 6, h);
  if (doble) { g.fillRect(w / 2 - 7, 0, 4.5, h); g.fillRect(w / 2 + 2.5, 0, 4.5, h); } else g.fillRect(w / 2 - 3, 0, 6, h / 2);
  const px = g.getImageData(0, 0, w, h).data, grano = capaRuido(256, 40, 2, 62);
  return texturaRugosidad(i => px[i * 4] / 255 + (grano[((i / w | 0) % 256) * 256 + i % w] - 0.5) * 0.22, w, h);
}

// Tablas horizontales con veta, para cajones (4) y mostradores (5).
export function superficieTablas(n) {
  return mapa(128, 128, (g, w, h) => {
    const r = azar(29), p = h / n;
    for (let i = 0; i < n; i++) { g.fillStyle = gris(0.7 + r() * 0.2); g.fillRect(0, i * p, w, p - 4); }
    for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 20 + r() * 60, 1); }
  }, { suave: 1, fuerza: 3, rugo: [1, 0.62] });
}

// Corteza: surcos verticales irregulares.
export function superficieCorteza() {
  return mapa(128, 128, (g, w, h) => {
    const r = azar(53); g.fillStyle = gris(0.8); g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 14 + r() * 40); }
  }, { suave: 1, fuerza: 4, rugo: [1, 0.82] });
}

// Dibujo del neumático: tacos en la banda de rodadura (v centrada en 0,5).
export function superficieNeumatico() {
  const m = mapa(64, 128, (g, w, h) => {
    g.fillStyle = gris(0.8); g.fillRect(0, 0, w, h);
    g.fillStyle = gris(0.1); g.fillRect(0, 62, w, 4); g.fillRect(0, 46, w, 3); g.fillRect(0, 79, w, 3);
    for (let y = 40; y < 88; y++) g.fillRect(((y < 64 ? y : 128 - y) - 40) * 0.8 + 6, y, 9, 1);
  }, { suave: 1, fuerza: 4, rugo: [1, 0.68] });
  m.normal.repeat.set(22, 1); m.rugosidad.repeat.set(22, 1);
  return m;
}
