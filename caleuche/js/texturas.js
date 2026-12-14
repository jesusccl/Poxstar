// Texturas pixeladas procedurales (canvas) y materiales retro.
// Todo se dibuja aquí: no hay imágenes externas. Filtro "nearest" y
// "temblor" de vértices al estilo de las consolas de 32 bits (desactivable).
import * as THREE from 'three';
import { rng } from './estado.js';

export const U = {
  uRes: { value: new THREE.Vector2(320, 180) },
  uSnap: { value: 1 },
  uTiempo: { value: 0 },
  uViento: { value: 1 },
};

const cache = new Map();
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function textura(c, repetir = true) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const hex = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
function rgbDe(col) { const n = parseInt(col.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function var_(col, a, rnd) { const [r, g, b] = rgbDe(col); const k = 1 + (rnd() - 0.5) * a; return hex(r * k, g * k, b * k); }
function ruido(x, w, h, col, cant, a, rnd, tam = 1) {
  for (let i = 0; i < cant; i++) { x.fillStyle = var_(col, a, rnd); x.fillRect((rnd() * w) | 0, (rnd() * h) | 0, tam, tam); }
}
function oscurecer(col, k) { const [r, g, b] = rgbDe(col); return hex(r * k, g * k, b * k); }

const G = {
  // tejuelas de alerce: escamas redondeadas en filas desplazadas
  tejuela(col = '#6f7f7a', sem = 1) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem * 977 + 3);
    x.fillStyle = oscurecer(col, 0.45); x.fillRect(0, 0, 64, 64);
    for (let fila = -1; fila < 9; fila++) {
      const y = fila * 8, off = (fila & 1) * 4;
      for (let k = -1; k < 9; k++) {
        const cx = k * 8 + off;
        const base = var_(col, 0.28, rnd);
        x.fillStyle = base;
        x.beginPath(); x.moveTo(cx, y); x.lineTo(cx + 8, y); x.lineTo(cx + 8, y + 7); x.arc(cx + 4, y + 7, 4, 0, Math.PI); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx + 1, y, 2, 8);
        x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(cx + 7, y, 1, 9);
        if (rnd() < 0.12) { x.fillStyle = 'rgba(70,95,45,.55)'; x.fillRect(cx + 2, y + 6, 4, 3); } // musgo
      }
    }
    ruido(x, 64, 64, oscurecer(col, 0.7), 140, 0.4, rnd);
    return c;
  },
  tablas(col = '#6b4a32', sem = 2, vertical = true) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem * 131 + 7);
    for (let i = 0; i < 8; i++) {
      const base = var_(col, 0.3, rnd);
      x.fillStyle = base; vertical ? x.fillRect(i * 8, 0, 8, 64) : x.fillRect(0, i * 8, 64, 8);
      for (let v = 0; v < 10; v++) { x.fillStyle = 'rgba(0,0,0,.12)'; const p = rnd() * 64; vertical ? x.fillRect(i * 8 + 1 + ((rnd() * 6) | 0), p, 1, 4 + rnd() * 10) : x.fillRect(p, i * 8 + 1 + ((rnd() * 6) | 0), 4 + rnd() * 10, 1); }
      x.fillStyle = 'rgba(0,0,0,.45)'; vertical ? x.fillRect(i * 8 + 7, 0, 1, 64) : x.fillRect(0, i * 8 + 7, 64, 1);
      if (rnd() < 0.3) { x.fillStyle = 'rgba(30,18,10,.6)'; const kx = vertical ? i * 8 + 3 : rnd() * 60, ky = vertical ? rnd() * 60 : i * 8 + 3; x.fillRect(kx, ky, 2, 2); }
    }
    ruido(x, 64, 64, col, 120, 0.5, rnd);
    return c;
  },
  piso(col = '#5a3e2a', sem = 3) { return G.tablas(col, sem, false); },
  zinc(sem = 4) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    for (let i = 0; i < 64; i++) { const k = 0.55 + 0.35 * Math.sin(i / 64 * Math.PI * 8); x.fillStyle = hex(120 * k, 128 * k, 132 * k); x.fillRect(i, 0, 1, 64); }
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${110 + rnd() * 40},${50 + rnd() * 20},20,${0.25 + rnd() * 0.35})`; x.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 4, 2 + rnd() * 9); }
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 31, 64, 1); x.fillRect(0, 63, 64, 1);
    return c;
  },
  barro(sem = 5) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = '#3b3125'; x.fillRect(0, 0, 64, 64);
    ruido(x, 64, 64, '#4a3d2c', 500, 0.5, rnd, 2);
    ruido(x, 64, 64, '#2a231b', 300, 0.4, rnd, 1);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,55,70,.55)'; x.beginPath(); x.ellipse(rnd() * 64, rnd() * 64, 4 + rnd() * 6, 2 + rnd() * 3, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(140,160,175,.18)'; x.fillRect(rnd() * 64, rnd() * 64, 3, 1); }
    for (let i = 0; i < 20; i++) { x.fillStyle = 'rgba(25,20,15,.5)'; x.fillRect(rnd() * 64, rnd() * 64, 1, 3); } // huellas
    return c;
  },
  pasto(sem = 6) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = '#26331f'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { x.fillStyle = var_(rnd() < 0.5 ? '#3a4d2a' : '#2f4226', 0.5, rnd); x.fillRect(rnd() * 64, rnd() * 64, 1, 2 + rnd() * 3); }
    ruido(x, 64, 64, '#4c5a32', 60, 0.6, rnd);
    return c;
  },
  ripio(sem = 7) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = '#45443f'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) { x.fillStyle = var_('#6a6862', 0.6, rnd); x.fillRect(rnd() * 64, rnd() * 64, 1 + (rnd() * 2 | 0), 1 + (rnd() * 2 | 0)); }
    return c;
  },
  piedra(col = '#6d716f', sem = 8) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = col; x.fillRect(0, 0, 64, 64);
    ruido(x, 64, 64, col, 900, 0.35, rnd, 2);
    for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.beginPath(); let px = rnd() * 64, py = rnd() * 64; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (rnd() - 0.5) * 16; py += rnd() * 10; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 10; i++) { x.fillStyle = 'rgba(80,105,60,.45)'; x.fillRect(rnd() * 64, 50 + rnd() * 14, 3 + rnd() * 6, 2); }
    return c;
  },
  papel(col = '#8a7d62', sem = 9) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = col; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(i * 8, 0, 4, 64); }
    for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 4; fx++) {
      const cx = fx * 16 + 8 + (fy & 1) * 8, cy = fy * 16 + 8;
      x.fillStyle = 'rgba(110,40,40,.35)'; x.fillRect(cx - 1, cy - 3, 2, 6); x.fillRect(cx - 3, cy - 1, 6, 2);
      x.fillStyle = 'rgba(50,80,50,.35)'; x.fillRect(cx + 2, cy + 2, 2, 2);
    }
    ruido(x, 64, 64, oscurecer(col, 0.9), 40, 0.12, rnd);
    for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(60,45,25,.18)'; x.fillRect(rnd() * 64, 0, 3 + rnd() * 8, 64); } // humedad
    return c;
  },
  baldosa(sem = 10) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { x.fillStyle = var_((i + k) & 1 ? '#c8c0aa' : '#3d4a4c', 0.15, rnd); x.fillRect(i * 8, k * 8, 8, 8); }
    x.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) { x.fillRect(i * 8, 0, 1, 64); x.fillRect(0, i * 8, 64, 1); }
    ruido(x, 64, 64, '#666', 150, 0.6, rnd);
    return c;
  },
  enlucido(col = '#7c8781', sem = 11) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = col; x.fillRect(0, 0, 64, 64);
    ruido(x, 64, 64, col, 800, 0.18, rnd, 2);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,50,40,.12)'; x.fillRect(rnd() * 64, rnd() * 64, 6 + rnd() * 14, 4 + rnd() * 20); }
    return c;
  },
  corteza(sem = 12) {
    const [c, x] = lienzo(32, 64); const rnd = rng(sem);
    x.fillStyle = '#3a2c22'; x.fillRect(0, 0, 32, 64);
    for (let i = 0; i < 12; i++) { x.fillStyle = var_('#4d3b2c', 0.5, rnd); x.fillRect(i * 3 + (rnd() * 2 | 0), 0, 2, 64); }
    for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(90,110,70,.5)'; x.fillRect(rnd() * 32, rnd() * 64, 2, 3); }
    return c;
  },
  hojas(col = '#24361f', sem = 13) {
    const [c, x] = lienzo(64, 64); const rnd = rng(sem);
    x.fillStyle = oscurecer(col, 0.7); x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 520; i++) { x.fillStyle = var_(col, 0.7, rnd); x.fillRect(rnd() * 64, rnd() * 64, 2, 2); }
    for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(160,180,120,.22)'; x.fillRect(rnd() * 64, rnd() * 64, 1, 1); }
    return c;
  },
  tela(col = '#6b2f2a', sem = 14) {
    const [c, x] = lienzo(32, 32); const rnd = rng(sem);
    x.fillStyle = col; x.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 32; i += 4) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i, 0, 2, 32); }
    for (let i = 0; i < 32; i += 8) { x.fillStyle = 'rgba(255,230,180,.14)'; x.fillRect(0, i, 32, 2); }
    ruido(x, 32, 32, col, 60, 0.4, rnd);
    return c;
  },
  metal(col = '#555b5f', sem = 15) {
    const [c, x] = lienzo(32, 32); const rnd = rng(sem);
    x.fillStyle = col; x.fillRect(0, 0, 32, 32); ruido(x, 32, 32, col, 200, 0.3, rnd);
    for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(120,60,20,.4)'; x.fillRect(rnd() * 32, rnd() * 32, 2 + rnd() * 4, 1 + rnd() * 3); }
    return c;
  },
  cielo() {
    const [c, x] = lienzo(8, 128);
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#05080c'); g.addColorStop(0.45, '#0d161d'); g.addColorStop(0.62, '#18242b'); g.addColorStop(1, '#0a1014');
    x.fillStyle = g; x.fillRect(0, 0, 8, 128);
    return c;
  },
};

// textura generada y cacheada
export function tex(nombre, ...args) {
  const k = nombre + ':' + args.join(',');
  if (!cache.has(k)) cache.set(k, textura(G[nombre](...args)));
  return cache.get(k);
}

// letreros y papeles con texto (español, a mano o impreso)
export function letrero(lineas, o = {}) {
  const w = o.w || 128, h = o.h || 64;
  const [c, x] = lienzo(w, h); const rnd = rng((o.sem || 1) * 31);
  x.fillStyle = o.fondo || '#d9cfb4'; x.fillRect(0, 0, w, h);
  if (o.borde !== false) { x.strokeStyle = o.bordeCol || 'rgba(0,0,0,.5)'; x.lineWidth = 2; x.strokeRect(2, 2, w - 4, h - 4); }
  ruido(x, w, h, o.fondo || '#d9cfb4', w * h / 12, 0.2, rnd);
  x.fillStyle = o.color || '#2b2018'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const tam = o.tam || 14;
  lineas.forEach((l, i) => { x.font = `${o.peso || 'bold'} ${i === 0 && o.titulo ? tam * 1.25 : tam}px ${o.fuente || 'Georgia, serif'}`; x.fillText(l, w / 2, h / 2 + (i - (lineas.length - 1) / 2) * tam * 1.25); });
  if (o.manchas) for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(70,50,20,.15)'; x.beginPath(); x.arc(rnd() * w, rnd() * h, 3 + rnd() * 10, 0, 7); x.fill(); }
  const t = textura(c, false); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

// ventana: marco blanco, cuatro vidrios; encendida (ámbar) u oscura con reflejo
export function ventana(encendida, sem = 1, cortina = false) {
  const k = 'ventana:' + encendida + sem + cortina;
  if (cache.has(k)) return cache.get(k);
  const [c, x] = lienzo(32, 48); const rnd = rng(sem * 7 + 1);
  x.fillStyle = '#d8d2c0'; x.fillRect(0, 0, 32, 48);
  for (let i = 0; i < 4; i++) {
    const px = 3 + (i & 1) * 14, py = 3 + (i >> 1) * 22;
    if (encendida) { const g = x.createRadialGradient(px + 6, py + 10, 1, px + 6, py + 10, 16); g.addColorStop(0, '#ffd88a'); g.addColorStop(1, '#b8742e'); x.fillStyle = g; }
    else x.fillStyle = var_('#1c2c38', 0.3, rnd);
    x.fillRect(px, py, 12, 19);
    if (!encendida) { x.fillStyle = 'rgba(160,190,200,.18)'; x.fillRect(px + 2, py + 2, 2, 8); }
    if (cortina) { x.fillStyle = encendida ? 'rgba(160,60,40,.6)' : 'rgba(80,30,30,.7)'; x.fillRect(px, py, 4, 19); }
  }
  const t = textura(c, false); cache.set(k, t); return t;
}

/* ── materiales ─────────────────────────────────────────────────────── */
function snap(shader, viento) {
  shader.uniforms.uRes = U.uRes; shader.uniforms.uSnap = U.uSnap; shader.uniforms.uTiempo = U.uTiempo; shader.uniforms.uViento = U.uViento;
  shader.vertexShader = 'uniform vec2 uRes; uniform float uSnap; uniform float uTiempo; uniform float uViento;\n' + shader.vertexShader;
  if (viento) {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 bp = vec3(0.0);
      #ifdef USE_INSTANCING
        bp = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
      #endif
      float h = max(transformed.y, 0.0);
      float s = sin(uTiempo * 1.3 + bp.x * 0.13 + bp.z * 0.11) * 0.5 + sin(uTiempo * 2.7 + bp.x * 0.4) * 0.18;
      transformed.x += s * h * h * 0.012 * uViento;
      transformed.z += s * h * h * 0.006 * uViento;`);
  }
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    if (uSnap > 0.5) { vec2 g = uRes * 0.5; gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w; }`);
}

const mats = new Map();
// material con luz (Lambert) y textura pixelada
export function mat(t, o = {}) {
  const k = (t ? t.uuid : 'sin') + JSON.stringify(o);
  if (mats.has(k)) return mats.get(k);
  const m = new THREE.MeshLambertMaterial({ map: t || null, color: o.color != null ? o.color : 0xffffff, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.transparente, opacity: o.opacidad != null ? o.opacidad : 1, emissive: o.emisivo || 0x000000, alphaTest: o.alphaTest || 0 });
  if (o.emisivoMapa) m.emissiveMap = t;
  m.onBeforeCompile = s => snap(s, o.viento);
  m.customProgramCacheKey = () => 'px' + (o.viento ? 'v' : '');
  if (o.repetir && t) { /* las texturas compartidas usan UV escalados en la geometría */ }
  mats.set(k, m); return m;
}
// material sin luz (ventanas encendidas, carteles luminosos, el barco)
export function matBrillo(t, o = {}) {
  const k = 'b' + (t ? t.uuid : '') + JSON.stringify(o);
  if (!o.unico && mats.has(k)) return mats.get(k);
  const m = new THREE.MeshBasicMaterial({ map: t || null, color: o.color != null ? o.color : 0xffffff, transparent: !!o.transparente, opacity: o.opacidad != null ? o.opacidad : 1, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, fog: o.niebla !== false, depthWrite: o.depthWrite !== false, blending: o.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
  m.onBeforeCompile = s => snap(s, false);
  m.customProgramCacheKey = () => 'pxb';
  if (!o.unico) mats.set(k, m); return m;
}

// lienzo libre para fotos, pantallas de TV, rostros, etc.
export function lienzoTex(w, h, dibujar, lineal = false) {
  const [c, x] = lienzo(w, h); dibujar(x, w, h);
  const t = textura(c, false);
  if (lineal) { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; } else { t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  t.userData.canvas = c; t.userData.ctx = x;
  return t;
}
export function todasLasTexturas() { return [...cache.values()]; }

// material de ventana propio (se puede encender y apagar)
export function matVentana(encendida, sem = 1) {
  const m = new THREE.MeshBasicMaterial({ map: ventana(!!encendida, sem, true), color: encendida ? 0xffffff : 0x6a7378 });
  m.onBeforeCompile = s => snap(s, false); m.customProgramCacheKey = () => 'pxb';
  m.userData.sem = sem;
  m.userData.encender = on => { m.map = ventana(!!on, sem, true); m.color.setHex(on ? 0xffffff : 0x6a7378); m.needsUpdate = true; m.userData.on = !!on; };
  m.userData.on = !!encendida;
  return m;
}
