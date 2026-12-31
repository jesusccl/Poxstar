// Mapas de normales generados en código. Cada superficie se dibuja primero como
// un mapa de alturas en grises (claro = alto), se suaviza para dar chaflán a los
// bordes y de su pendiente sale la normal que lee la luz. Los dibujos repiten la
// misma cuadrícula que las texturas de color de escena.js: si cambia una, la otra.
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

function mapa(w, h, dibujar, { suave = 1, fuerza = 4, grano = 0, aniso = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  dibujar(g, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4] / 255;
  a = suavizar(suavizar(a, w, h, suave), w, h, suave);
  if (grano) { const f = capaRuido(256, 32, 3, 71); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] += (f[(y % 256) * 256 + x % 256] - 0.5) * grano; }
  g.putImageData(new ImageData(normalesDeAlturas(a, w, h, fuerza), w, h), 0, 0);
  const t = new THREE.CanvasTexture(c); // datos, no color: sin espacio sRGB
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}
const gris = v => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };

// Adoquines: misma trama que texturaCalle('adoquin') a media resolución. Cada
// piedra queda a su altura y algo inclinada, como asentada a mano.
export function normalAdoquin(aniso) {
  return mapa(256, 512, (g, w, h) => {
    const r = azar(4); g.scale(0.5, 0.5);
    for (let y = 0; y < h * 2; y += 42) for (let x = ((y / 42) % 2) * -28; x < w * 2; x += 56) {
      const v = 0.62 + r() * 0.2, dx = (r() - 0.5) * 0.3, gr = g.createLinearGradient(x, y, x + 56, y + 42);
      gr.addColorStop(0, gris(v - dx)); gr.addColorStop(1, gris(v + dx));
      g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, 50, 36, 8); g.fill();
    }
  }, { suave: 1, fuerza: 3.2, grano: 0.12, aniso });
}

// Baldosas de cw×ch píxeles con la junta hundida.
export function normalBaldosas(cw, ch, aniso) {
  return mapa(512, 512, (g, w, h) => {
    const r = azar(17);
    for (let y = 0; y < h; y += ch) for (let x = 0; x < w; x += cw) { g.fillStyle = gris(0.7 + r() * 0.18); g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3); }
  }, { suave: 1, fuerza: 2.2, grano: 0.1, aniso });
}

// Asfalto: gravilla fina y alguna grieta. Se repite con su propia escala.
export function normalAsfalto(aniso) {
  const piedra = capaRuido(256, 42, 2, 91), onda = capaRuido(256, 6, 3, 92), grieta = capaRuido(256, 3, 4, 93, true);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const a = new Float32Array(256 * 256);
  for (let i = 0; i < a.length; i++) a[i] = piedra[i] * 0.55 + onda[i] * 0.5 - Math.max(0, grieta[i] - 0.84) * 3;
  c.getContext('2d').putImageData(new ImageData(normalesDeAlturas(a, 256, 256, 2.4), 256, 256), 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}

// Tablas horizontales con veta, para cajones (4) y mostradores (5).
export function normalTablas(n) {
  return mapa(128, 128, (g, w, h) => {
    const r = azar(29), p = h / n;
    for (let i = 0; i < n; i++) { g.fillStyle = gris(0.7 + r() * 0.2); g.fillRect(0, i * p, w, p - 4); }
    for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 20 + r() * 60, 1); }
  }, { suave: 1, fuerza: 3 });
}

// Corteza: surcos verticales irregulares.
export function normalCorteza() {
  return mapa(128, 128, (g, w, h) => {
    const r = azar(53); g.fillStyle = gris(0.8); g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 14 + r() * 40); }
  }, { suave: 1, fuerza: 4 });
}

// Dibujo del neumático: tacos en la banda de rodadura (v centrada en 0,5).
export function normalNeumatico() {
  const t = mapa(64, 128, (g, w, h) => {
    g.fillStyle = gris(0.8); g.fillRect(0, 0, w, h);
    g.fillStyle = gris(0.1); g.fillRect(0, 62, w, 4); g.fillRect(0, 46, w, 3); g.fillRect(0, 79, w, 3);
    for (let y = 40; y < 88; y++) g.fillRect(((y < 64 ? y : 128 - y) - 40) * 0.8 + 6, y, 9, 1);
  }, { suave: 1, fuerza: 4 });
  t.repeat.set(22, 1);
  return t;
}
