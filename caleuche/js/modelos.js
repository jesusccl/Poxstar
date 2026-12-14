// Modelos low poly: un "constructor" que acumula piezas por material y las
// fusiona en pocas mallas por sector (menos llamadas de dibujo), con
// transformaciones locales (giros de 90°) que también giran las colisiones.
import * as THREE from 'three';
import { caja as cajaFis } from './fisica.js';
import { tex, mat, matBrillo, ventana, letrero, lienzoTex } from './texturas.js';

const TAM_TEX = 2; // metros que cubre una repetición de textura

export class Constructor {
  constructor(grupo, nombre) {
    this.grupo = grupo; this.nombre = nombre;
    this.lotes = new Map(); // material -> geometrías
    this.pila = [{ x: 0, z: 0, y: 0, rot: 0 }];
    this.colisionar = true;
  }
  get t() { return this.pila[this.pila.length - 1]; }
  // ejecuta fn con un origen local (x,z) y giro en múltiplos de 90°
  local(x, z, rot, fn, y = 0) {
    const p = this.t; const [wx, wz] = this.aMundo(x, z);
    this.pila.push({ x: wx, z: wz, y: p.y + y, rot: (p.rot + rot) % 360 });
    fn(this); this.pila.pop();
  }
  aMundo(lx, lz) {
    const { x, z, rot } = this.t; const a = rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    return [x + lx * c + lz * s, z - lx * s + lz * c];
  }
  rotY() { return this.t.rot * Math.PI / 180; }
  // añade una geometría ya posicionada en coordenadas locales
  geo(g, m, lx = 0, ly = 0, lz = 0, ry = 0, rx = 0, rz = 0) {
    const [wx, wz] = this.aMundo(lx, lz);
    const M = new THREE.Matrix4().compose(new THREE.Vector3(wx, ly + this.t.y, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry + this.rotY(), rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    const gg = (g.index ? g.toNonIndexed() : g.clone()); gg.applyMatrix4(M);
    if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
    let l = this.lotes.get(m); if (!l) this.lotes.set(m, l = []); l.push(gg);
    return gg;
  }
  // caja texturizada con UV a escala real; opcionalmente con colisión
  caja(m, cx, cy, cz, sx, sy, sz, o = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const uv = g.attributes.uv, k = o.uv || TAM_TEX;
    const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / k, uv.getY(i) * dims[f][1] / k); }
    this.geo(g, m, cx, cy, cz, o.ry || 0, o.rx || 0, o.rz || 0);
    const giro = o.ry ? Math.round(o.ry / (Math.PI / 2)) : 0;
    const recto = !o.ry || Math.abs(o.ry - giro * Math.PI / 2) < 1e-6, cruza = Math.abs(giro) % 2 === 1;
    if (o.col !== false && this.colisionar && !o.rx && !o.rz && recto) this.colision(cx, cy, cz, cruza ? sz : sx, sy, cruza ? sx : sz, o.fis);
    return g;
  }
  colision(cx, cy, cz, sx, sy, sz, o = {}) {
    const [wx, wz] = this.aMundo(cx, cz);
    const r = this.t.rot % 180 !== 0;
    const ax = r ? sz : sx, az = r ? sx : sz, y = cy + this.t.y;
    return cajaFis(wx - ax / 2, wx + ax / 2, y - sy / 2, y + sy / 2, wz - az / 2, wz + az / 2, { grupo: this.nombre, ...o });
  }
  cil(m, cx, cy, cz, r1, r2, h, seg = 7, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1, !!o.abierto);
    if (o.uvx) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uvx, uv.getY(i) * (o.uvy || 1)); }
    this.geo(g, m, cx, cy, cz, o.ry || 0, o.rx || 0, o.rz || 0);
    if (o.col) this.colision(cx, cy, cz, Math.max(r1, r2) * 1.6, h, Math.max(r1, r2) * 1.6, o.fis);
  }
  cono(m, cx, cy, cz, r, h, seg = 6, o = {}) { const g = new THREE.ConeGeometry(r, h, seg); this.geo(g, m, cx, cy, cz, o.ry || 0, o.rx || 0, o.rz || 0); }
  plano(m, cx, cy, cz, sx, sy, o = {}) {
    const g = new THREE.PlaneGeometry(sx, sy);
    if (o.uv !== false && !o.ajustar) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / TAM_TEX, uv.getY(i) * sy / TAM_TEX); }
    this.geo(g, m, cx, cy, cz, o.ry || 0, o.rx || 0, o.rz || 0);
  }
  // prisma triangular (frontón de techo a dos aguas)
  fronton(m, cx, cy, cz, ancho, alto, grosor, ry = 0) {
    const s = new THREE.Shape(); s.moveTo(-ancho / 2, 0); s.lineTo(ancho / 2, 0); s.lineTo(0, alto); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: false }); g.translate(0, 0, -grosor / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TAM_TEX, uv.getY(i) / TAM_TEX);
    this.geo(g, m, cx, cy, cz, ry);
  }
  // fusiona todo en mallas (una por material)
  terminar(o = {}) {
    const mallas = [];
    for (const [m, gs] of this.lotes) {
      const g = fusionar(gs); if (!g) continue;
      const malla = new THREE.Mesh(g, m);
      malla.matrixAutoUpdate = false; malla.updateMatrix();
      malla.castShadow = !!o.sombras; malla.receiveShadow = true;
      this.grupo.add(malla); mallas.push(malla);
    }
    this.lotes.clear();
    return mallas;
  }
}

export function fusionar(gs) {
  if (!gs.length) return null;
  let n = 0; gs.forEach(g => (n += g.attributes.position.count));
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2);
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) UV.set(g.attributes.uv.array.subarray(0, c * 2), o * 2);
    o += c;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  r.computeBoundingSphere(); r.computeBoundingBox();
  return r;
}

/* ── paleta de materiales ──────────────────────────────────────────── */
export const M = {};
export function prepararMateriales() {
  const T = (n, ...a) => tex(n, ...a);
  Object.assign(M, {
    tejAzul: mat(T('tejuela', '#4f6f78', 1)), tejVerde: mat(T('tejuela', '#5d6f4b', 2)), tejGris: mat(T('tejuela', '#7a7f80', 3)),
    tejRoja: mat(T('tejuela', '#7a3b32', 4)), tejAmarilla: mat(T('tejuela', '#a38a4a', 5)), tejCrema: mat(T('tejuela', '#9c9479', 6)),
    tejMusgo: mat(T('tejuela', '#4a5a3c', 7)), tejPetroleo: mat(T('tejuela', '#2f5559', 8)),
    tablas: mat(T('tablas', '#6b4a32', 2)), tablasGris: mat(T('tablas', '#5e5a52', 3)), tablasOscuras: mat(T('tablas', '#3e2c20', 4)),
    tablasBlancas: mat(T('tablas', '#b7b2a3', 5)), tablasVerdes: mat(T('tablas', '#3f5b4f', 6)),
    piso: mat(T('piso', '#5a3e2a', 3)), pisoClaro: mat(T('piso', '#7a5a3c', 9)), pisoGris: mat(T('piso', '#4e4b45', 10)),
    zinc: mat(T('zinc', 4), { doble: true }), barro: mat(T('barro', 5)), pasto: mat(T('pasto', 6)), ripio: mat(T('ripio', 7)),
    piedra: mat(T('piedra', '#6d716f', 8)), piedraOsc: mat(T('piedra', '#4a4f4e', 18)), lapida: mat(T('piedra', '#8a8c86', 28)),
    papel: mat(T('papel', '#8a7d62', 9)), papelVerde: mat(T('papel', '#6b7a62', 19)), papelRosa: mat(T('papel', '#94786e', 29)), papelAzul: mat(T('papel', '#61707a', 39)),
    baldosa: mat(T('baldosa', 10)), enlucido: mat(T('enlucido', '#7c8781', 11)), enlucidoBlanco: mat(T('enlucido', '#a9a796', 21)),
    corteza: mat(T('corteza', 12)), hojas: mat(T('hojas', '#24361f', 13), { viento: true }), hojasClaras: mat(T('hojas', '#33452a', 23), { viento: true }),
    telaRoja: mat(T('tela', '#6b2f2a', 14)), telaAzul: mat(T('tela', '#2f4a63', 24)), telaVerde: mat(T('tela', '#3d5a3a', 34)), telaCrema: mat(T('tela', '#a89a7c', 44)),
    metal: mat(T('metal', '#555b5f', 15)), metalRojo: mat(T('metal', '#7a2a22', 25)), metalBlanco: mat(T('metal', '#b9b8b0', 35)), metalAmarillo: mat(T('metal', '#a08a30', 45)),
    negro: mat(null, { color: 0x0d0f10 }), blanco: mat(null, { color: 0xcfcab8 }), vidrio: mat(null, { color: 0x1c2a30 }),
    botellaVerde: mat(null, { color: 0x1f4a2a }), botellaCafe: mat(null, { color: 0x4a2a12 }), botellaClara: mat(null, { color: 0x7a8f86 }),
    madera: mat(T('tablas', '#6b4a32', 12)), maderaRoja: mat(T('tablas', '#6a2f24', 13)),
    ventanaLuz: matBrillo(ventana(true, 1, true)), ventanaLuz2: matBrillo(ventana(true, 2, false)),
    ventanaOsc: mat(ventana(false, 1, true), { emisivo: 0x0a1216 }), ventanaOsc2: mat(ventana(false, 2, false), { emisivo: 0x0e1820 }),
    ampolleta: matBrillo(null, { color: 0xffd88a }), luzRoja: matBrillo(null, { color: 0xff3020 }), luzBarco: matBrillo(null, { color: 0xffc070 }),
    agua: mat(null, { color: 0x0e1a1e }),
  });
  return M;
}

/* ── casas chilotas ────────────────────────────────────────────────── */
// casa de un piso con techo a dos aguas, tejuelas, puerta frontal (z+) y ventanas.
// Coordenadas locales: el frente mira a +z, centro de la planta en (0,0).
// o: {ancho, fondo, alto, tej, techo, puertaX, ventanas:[...], luz, interior:true, porche}
export function casa(b, o) {
  const W = o.ancho || 8, D = o.fondo || 7, H = o.alto || 2.8, e = 0.18;
  const tej = o.tej || M.tejAzul, techo = o.techo || M.zinc, inter = o.pared || M.papel;
  const piso = 0.35; // la casa está sobre un zócalo
  const px = o.puertaX ?? 0, pw = 1.0, ph = 2.1;
  // zócalo y piso
  b.caja(M.piedraOsc, 0, piso / 2, 0, W + 0.1, piso, D + 0.1, { fis: { suelo: 'madera' } });
  b.caja(o.piso || M.piso, 0, piso + 0.01, 0, W - 2 * e, 0.02, D - 2 * e, { col: false });
  // escalón de la entrada
  b.caja(M.tablasGris, px, 0.12, D / 2 + 0.45, 1.6, 0.24, 0.9, { fis: { suelo: 'madera' } });
  const y0 = piso, yc = piso + H / 2;
  // pared frontal con hueco de puerta
  const izq = (px - pw / 2) - (-W / 2), der = W / 2 - (px + pw / 2);
  paredConVentanas(b, tej, inter, -W / 2 + izq / 2, yc, D / 2 - e / 2, izq, H, e, 0, o.ventanasFrente ?? (izq > 2.2 ? [0] : []), o.luz);
  paredConVentanas(b, tej, inter, W / 2 - der / 2, yc, D / 2 - e / 2, der, H, e, 0, o.ventanasFrente2 ?? (der > 2.2 ? [0] : []), o.luz);
  b.caja(tej, px, y0 + ph + (H - ph) / 2, D / 2 - e / 2, pw, H - ph, e); // dintel
  // trasera y lados
  if (o.puertaAtrasX != null) {
    const qx = o.puertaAtrasX, a1 = (qx - pw / 2) + W / 2, a2 = W / 2 - (qx + pw / 2);
    paredConVentanas(b, tej, inter, -W / 2 + a1 / 2, yc, -D / 2 + e / 2, a1, H, e, Math.PI, a1 > 2.2 ? [0] : [], o.luz);
    paredConVentanas(b, tej, inter, W / 2 - a2 / 2, yc, -D / 2 + e / 2, a2, H, e, Math.PI, a2 > 2.2 ? [0] : [], o.luz);
    b.caja(tej, qx, y0 + ph + (H - ph) / 2, -D / 2 + e / 2, pw, H - ph, e);
    b.caja(M.tablasGris, qx, 0.12, -D / 2 - 0.45, 1.6, 0.24, 0.9, { fis: { suelo: 'madera' } });
  } else paredConVentanas(b, tej, inter, 0, yc, -D / 2 + e / 2, W, H, e, Math.PI, o.ventanasAtras ?? [-W / 4, W / 4], o.luz);
  paredConVentanas(b, tej, inter, -W / 2 + e / 2, yc, 0, D - 2 * e, H, e, -Math.PI / 2, o.ventanasIzq ?? [0], o.luz, true);
  paredConVentanas(b, tej, inter, W / 2 - e / 2, yc, 0, D - 2 * e, H, e, Math.PI / 2, o.ventanasDer ?? [0], o.luz, true);
  // techo a dos aguas
  const alt = o.altoTecho || 1.8, yt = y0 + H;
  const L = Math.hypot(W / 2 + 0.5, alt), ang = Math.atan2(alt, W / 2 + 0.5);
  b.caja(techo, -W / 4 - 0.12, yt + alt / 2, 0, L, 0.08, D + 0.8, { rz: ang, col: false });
  b.caja(techo, W / 4 + 0.12, yt + alt / 2, 0, L, 0.08, D + 0.8, { rz: -ang, col: false });
  b.fronton(tej, 0, yt, D / 2 - e / 2, W, alt, e);
  b.fronton(tej, 0, yt, -D / 2 + e / 2, W, alt, e);
  // cielo interior
  b.caja(o.cielo || M.tablasBlancas, 0, yt - 0.03, 0, W - 2 * e, 0.06, D - 2 * e, { col: false });
  // marcos de esquina
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.caja(M.tablasBlancas, sx * (W / 2 - 0.04), yc, sz * (D / 2 - 0.04), 0.14, H, 0.14, { col: false });
  // marco de la puerta
  b.caja(M.tablasBlancas, px - pw / 2 - 0.06, y0 + ph / 2, D / 2 + 0.01, 0.1, ph, 0.22, { col: false });
  b.caja(M.tablasBlancas, px + pw / 2 + 0.06, y0 + ph / 2, D / 2 + 0.01, 0.1, ph, 0.22, { col: false });
  // chimenea de la estufa
  if (o.chimenea !== false) b.cil(M.metal, W / 2 - 1.2, yt + alt * 0.55, -D / 4, 0.11, 0.11, alt + 1.4, 6);
  // porche con pilares y alero
  if (o.porche) {
    b.caja(M.tablasGris, px, piso - 0.05, D / 2 + 1, 3, 0.1, 2, { fis: { suelo: 'madera' } });
    for (const sx of [-1.4, 1.4]) b.caja(M.tablasBlancas, px + sx, y0 + 1.15, D / 2 + 1.85, 0.12, 2.3, 0.12);
    b.caja(M.zinc, px, y0 + 2.4, D / 2 + 1, 3.4, 0.06, 2.2, { rx: -0.12, col: false });
  }
  return { piso, puerta: { x: px, z: D / 2 - e / 2, ancho: pw, alto: ph, y: piso }, W, D, H };
}

// pared con ventanas (en coordenadas locales de la pared: x a lo largo)
function paredConVentanas(b, ext, int, cx, cy, cz, largo, alto, e, ry, ventanas, luz, lado) {
  b.caja(ext, cx, cy, cz, lado ? e : largo, alto, lado ? largo : e, { uv: 2 });
  // revestimiento interior (papel mural)
  const off = 0.005 + e / 2;
  const nx = Math.round(Math.sin(ry)), nz = Math.round(Math.cos(ry));
  b.plano(int, cx - nx * off, cy, cz - nz * off, largo, alto, { ry: ry + Math.PI });
  for (const vx of ventanas || []) {
    const lx = cx + (lado ? 0 : vx * Math.cos(ry) * (nz < 0 ? -1 : 1)), lz = cz + (lado ? vx : 0);
    const vy = cy + 0.25;
    const mExt = luz && typeof luz === 'object' ? luz : luz ? (luz === 2 ? M.ventanaLuz2 : M.ventanaLuz) : M.ventanaOsc;
    b.plano(mExt, lx + nx * (off + 0.01), vy, lz + nz * (off + 0.01), 0.9, 1.3, { ry, ajustar: true });
    b.plano(M.ventanaOsc2, lx - nx * (off + 0.01), vy, lz - nz * (off + 0.01), 0.9, 1.3, { ry: ry + Math.PI, ajustar: true });
    // alféizar
    b.caja(M.tablasBlancas, lx + nx * (off + 0.06), vy - 0.7, lz + nz * (off + 0.06), lado ? 0.12 : 1.05, 0.06, lado ? 1.05 : 0.12, { col: false });
  }
}

/* ── muebles y objetos (coordenadas locales, y = piso) ─────────────── */
export const mueble = {
  cama(b, x, y, z, ry = 0, colcha = M.telaAzul) {
    b.local(x, z, ry, () => {
      b.caja(M.maderaRoja, 0, y + 0.25, 0, 1.1, 0.3, 2.0);
      b.caja(colcha, 0, y + 0.45, 0.15, 1.12, 0.12, 1.7, { col: false });
      b.caja(M.telaCrema, 0, y + 0.48, -0.75, 0.8, 0.1, 0.35, { col: false });
      b.caja(M.maderaRoja, 0, y + 0.55, -1.0, 1.15, 1.1, 0.08);
    });
  },
  mesa(b, x, y, z, sx = 1.2, sz = 0.8, m = M.madera) {
    b.caja(m, x, y + 0.76, z, sx, 0.05, sz, { fis: { suelo: 'madera' } });
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.caja(m, x + a * (sx / 2 - 0.06), y + 0.38, z + c * (sz / 2 - 0.06), 0.06, 0.76, 0.06, { col: false });
    b.colision(x, y + 0.4, z, sx, 0.75, sz);
  },
  silla(b, x, y, z, ry = 0, m = M.madera) {
    b.local(x, z, ry, () => {
      b.caja(m, 0, y + 0.45, 0, 0.42, 0.05, 0.42, { col: false });
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.caja(m, a * 0.18, y + 0.22, c * 0.18, 0.04, 0.45, 0.04, { col: false });
      b.caja(m, 0, y + 0.72, -0.19, 0.42, 0.5, 0.04, { col: false });
      b.colision(0, y + 0.3, 0, 0.42, 0.6, 0.42);
    });
  },
  estufaLena(b, x, y, z) {
    b.caja(M.negro, x, y + 0.42, z, 0.7, 0.8, 0.55);
    b.caja(M.metal, x, y + 0.84, z, 0.78, 0.05, 0.6, { col: false });
    b.caja(M.luzRoja, x, y + 0.35, z + 0.28, 0.3, 0.14, 0.01, { col: false });
    b.cil(M.metal, x, y + 1.9, z - 0.1, 0.07, 0.07, 2.1, 6);
    b.caja(M.madera, x + 0.6, y + 0.15, z, 0.4, 0.3, 0.3); // leña
  },
  cocina(b, x, y, z, ry = 0) {
    b.local(x, z, ry, () => {
      b.caja(M.metalBlanco, 0, y + 0.45, 0, 0.7, 0.9, 0.6);
      for (const a of [-0.17, 0.17]) for (const c of [-0.13, 0.13]) b.cil(M.negro, a, y + 0.91, c, 0.08, 0.08, 0.02, 8);
      b.caja(M.negro, 0, y + 0.45, 0.31, 0.5, 0.35, 0.01, { col: false });
    });
  },
  refrigerador(b, x, y, z, ry = 0) {
    b.local(x, z, ry, () => { b.caja(M.metalBlanco, 0, y + 0.8, 0, 0.7, 1.6, 0.65); b.caja(M.metal, 0.28, y + 1.1, 0.33, 0.04, 0.4, 0.03, { col: false }); });
  },
  estante(b, x, y, z, ry = 0, ancho = 1.6, botellas = true) {
    b.local(x, z, ry, () => {
      for (const h of [0.1, 0.6, 1.1, 1.6]) b.caja(M.madera, 0, y + h, 0, ancho, 0.04, 0.4, { col: false });
      for (const a of [-1, 1]) b.caja(M.madera, a * ancho / 2, y + 0.9, 0, 0.04, 1.8, 0.4, { col: false });
      b.colision(0, y + 0.9, 0, ancho, 1.8, 0.4);
      if (botellas) {
        const mats = [M.botellaVerde, M.botellaCafe, M.botellaClara, M.metalRojo, M.metalAmarillo, M.telaCrema];
        let k = 0;
        for (const h of [0.12, 0.62, 1.12]) for (let i = 0; i < Math.floor(ancho / 0.18); i++) {
          if ((i * 7 + k * 3) % 5 === 0) continue;
          const m = mats[(i + k) % mats.length];
          if (m === M.metalRojo || m === M.metalAmarillo) b.cil(m, -ancho / 2 + 0.12 + i * 0.18, y + h + 0.09, 0, 0.05, 0.05, 0.16, 6); // tarros
          else if (m === M.telaCrema) b.caja(m, -ancho / 2 + 0.12 + i * 0.18, y + h + 0.12, 0, 0.12, 0.22, 0.08, { col: false }); // paquetes
          else { b.cil(m, -ancho / 2 + 0.12 + i * 0.18, y + h + 0.13, 0, 0.04, 0.04, 0.22, 6); b.cil(m, -ancho / 2 + 0.12 + i * 0.18, y + h + 0.28, 0, 0.015, 0.035, 0.08, 5); }
          k++;
        }
      }
    });
  },
  aparador(b, x, y, z, ry = 0) {
    b.local(x, z, ry, () => {
      b.caja(M.maderaRoja, 0, y + 0.45, 0, 1.4, 0.9, 0.45);
      b.caja(M.maderaRoja, 0, y + 1.5, -0.12, 1.4, 1.2, 0.2);
      for (let i = 0; i < 5; i++) b.cil(M.blanco, -0.5 + i * 0.25, y + 1.2, -0.05, 0.1, 0.1, 0.02, 8, { rx: Math.PI / 2 }); // platos
    });
  },
  armario(b, x, y, z, ry = 0) {
    b.local(x, z, ry, () => {
      b.caja(M.maderaRoja, 0, y + 1.0, 0, 1.0, 2.0, 0.55);
      b.caja(M.madera, 0, y + 1.0, 0.28, 0.02, 1.8, 0.01, { col: false });
      b.caja(M.metal, -0.08, y + 1.0, 0.29, 0.03, 0.12, 0.02, { col: false }); b.caja(M.metal, 0.08, y + 1.0, 0.29, 0.03, 0.12, 0.02, { col: false });
    });
  },
  sillon(b, x, y, z, ry = 0, m = M.telaVerde) {
    b.local(x, z, ry, () => {
      b.caja(m, 0, y + 0.25, 0, 1.6, 0.45, 0.8);
      b.caja(m, 0, y + 0.7, -0.32, 1.6, 0.6, 0.18, { col: false });
      for (const a of [-1, 1]) b.caja(m, a * 0.74, y + 0.55, 0, 0.14, 0.35, 0.8, { col: false });
    });
  },
  radio(b, x, y, z, ry = 0) {
    b.local(x, z, ry, () => {
      b.caja(M.maderaRoja, 0, y + 0.13, 0, 0.42, 0.26, 0.18, { col: false });
      b.caja(M.telaCrema, -0.08, y + 0.13, 0.091, 0.2, 0.18, 0.01, { col: false });
      b.cil(M.metal, 0.13, y + 0.13, 0.1, 0.035, 0.035, 0.02, 8, { rx: Math.PI / 2 });
    });
  },
  tele(b, x, y, z, ry = 0) {
    // televisor CRT; la pantalla se crea aparte (se puede encender)
    b.local(x, z, ry, () => {
      b.caja(M.negro, 0, y + 0.28, -0.05, 0.62, 0.52, 0.5, { col: false });
      b.caja(M.metal, 0, y + 0.28, -0.32, 0.4, 0.34, 0.1, { col: false });
      b.caja(M.madera, 0, y - 0.25, 0, 0.8, 0.5, 0.5);
    });
  },
  mesaLuz(b, x, y, z) { b.caja(M.maderaRoja, x, y + 0.3, z, 0.45, 0.6, 0.4); },
  alfombra(b, x, y, z, sx, sz, m = M.telaRoja) { b.caja(m, x, y + 0.012, z, sx, 0.02, sz, { col: false }); },
  lavamanos(b, x, y, z, ry = 0) { b.local(x, z, ry, () => { b.caja(M.metalBlanco, 0, y + 0.8, 0, 0.55, 0.15, 0.4, { col: false }); b.cil(M.metalBlanco, 0, y + 0.4, -0.05, 0.08, 0.1, 0.8, 6, { col: true }); b.caja(M.vidrio, 0, y + 1.45, -0.2, 0.5, 0.6, 0.03, { col: false }); }); },
  inodoro(b, x, y, z, ry = 0) { b.local(x, z, ry, () => { b.cil(M.metalBlanco, 0, y + 0.22, 0.05, 0.2, 0.17, 0.44, 8, { col: true }); b.caja(M.metalBlanco, 0, y + 0.6, -0.2, 0.45, 0.4, 0.18, { col: false }); }); },
  tina(b, x, y, z, ry = 0) { b.local(x, z, ry, () => { b.caja(M.metalBlanco, 0, y + 0.28, 0, 0.75, 0.56, 1.6); b.caja(M.vidrio, 0, y + 0.5, 0, 0.6, 0.02, 1.45, { col: false }); }); },
  cuadro(b, x, y, z, ry, w = 0.5, h = 0.4, m) { b.local(x, z, ry, () => { b.caja(M.maderaRoja, 0, y, 0, w + 0.08, h + 0.08, 0.03, { col: false }); if (m) b.plano(m, 0, y, 0.02, w, h, { ajustar: true }); }); },
  caja(b, x, y, z, s = 0.5, m = M.tablas) { b.caja(m, x, y + s / 2, z, s, s, s); },
  barril(b, x, y, z) { b.cil(M.madera, x, y + 0.45, z, 0.32, 0.3, 0.9, 8, { col: true }); b.cil(M.metal, x, y + 0.7, z, 0.33, 0.33, 0.05, 8, { abierto: true }); },
  lena(b, x, y, z) { for (let i = 0; i < 4; i++) for (let k = 0; k < 3 - (i > 1 ? 1 : 0); k++) b.cil(M.corteza, x + k * 0.22 - 0.22, y + 0.11 + i * 0.2, z, 0.1, 0.1, 0.9, 6, { rx: Math.PI / 2 }); b.colision(x, y + 0.4, z, 0.8, 0.8, 0.9); },
};

/* ── exteriores ────────────────────────────────────────────────────── */
export const exterior = {
  poste(b, x, z) { b.cil(M.madera, x, 3.5, z, 0.1, 0.14, 7, 6, { col: true }); b.caja(M.madera, x, 6.6, z, 1.6, 0.1, 0.1, { col: false }); for (const a of [-0.6, 0, 0.6]) b.cil(M.blanco, x + a, 6.72, z, 0.04, 0.04, 0.12, 5); },
  auto(b, x, z, ry, color = M.metalRojo) {
    b.local(x, z, ry, () => {
      b.caja(color, 0, 0.55, 0, 1.6, 0.55, 3.6);
      b.caja(color, 0, 1.05, -0.2, 1.4, 0.5, 1.9, { col: false });
      b.caja(M.vidrio, 0, 1.06, 0.76, 1.3, 0.42, 0.02, { col: false, rx: -0.35 });
      b.caja(M.vidrio, 0, 1.06, -1.16, 1.3, 0.42, 0.02, { col: false, rx: 0.3 });
      for (const sx of [-1, 1]) b.caja(M.vidrio, sx * 0.71, 1.05, -0.2, 0.02, 0.36, 1.7, { col: false });
      for (const [a, c] of [[-0.8, 1.2], [0.8, 1.2], [-0.8, -1.2], [0.8, -1.2]]) b.cil(M.negro, a, 0.32, c, 0.32, 0.32, 0.2, 8, { rz: Math.PI / 2 });
      b.caja(M.metalBlanco, 0, 0.45, 1.82, 1.5, 0.12, 0.06, { col: false });
      for (const a of [-0.5, 0.5]) b.caja(M.blanco, a, 0.62, 1.81, 0.22, 0.14, 0.02, { col: false });
    });
  },
  cabina(b, x, z, ry) {
    b.local(x, z, ry, () => {
      b.caja(M.metalAmarillo, 0, 1.25, -0.45, 1.0, 2.5, 0.08);
      for (const a of [-0.48, 0.48]) b.caja(M.metalAmarillo, a, 1.25, 0, 0.06, 2.5, 0.9);
      b.caja(M.metalAmarillo, 0, 2.55, 0, 1.1, 0.12, 1.1, { col: false });
      b.caja(M.metal, 0, 1.4, -0.36, 0.3, 0.45, 0.12, { col: false });
      b.caja(M.negro, 0.1, 1.45, -0.29, 0.08, 0.22, 0.06, { col: false });
      b.plano(matBrillo(letrero(['TELÉFONO'], { w: 128, h: 32, fondo: '#d4b02a', tam: 16 })), 0, 2.38, 0.56, 0.9, 0.22, { ajustar: true });
    });
  },
  paradero(b, x, z, ry) {
    b.local(x, z, ry, () => {
      b.caja(M.tablasVerdes, 0, 1.2, -0.7, 3, 2.4, 0.1);
      for (const a of [-1.45, 1.45]) b.caja(M.tablasVerdes, a, 1.2, -0.1, 0.1, 2.4, 1.3);
      b.caja(M.zinc, 0, 2.5, -0.1, 3.3, 0.06, 1.6, { col: false, rx: 0.1 });
      b.caja(M.madera, 0, 0.45, -0.45, 2.6, 0.06, 0.35, { col: false });
      b.plano(mat(letrero(['PUERTO ESCONDIDO', 'Recorrido 10 · Achao'], { w: 192, h: 64, fondo: '#c9c2a8', tam: 14, titulo: true, manchas: true })), 0, 1.7, -0.64, 1.6, 0.53, { ajustar: true });
    });
  },
  cerco(b, x0, z0, x1, z1, m = M.madera) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)), a = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const t = i / n; b.caja(m, x0 + (x1 - x0) * t, 0.6, z0 + (z1 - z0) * t, 0.1, 1.2, 0.1, { col: false }); }
    for (const h of [0.45, 0.95]) b.caja(m, (x0 + x1) / 2, h, (z0 + z1) / 2, 0.04, 0.1, L, { ry: a, col: false });
    // colisión aproximada por tramos
    for (let i = 0; i < n; i++) { const cx = x0 + (x1 - x0) * (i + 0.5) / n, cz = z0 + (z1 - z0) * (i + 0.5) / n; b.colision(cx, 0.6, cz, Math.abs(x1 - x0) / n + 0.15, 1.2, Math.abs(z1 - z0) / n + 0.15); }
  },
  bote(b, x, y, z, ry, color = M.tablasVerdes, nombre) {
    b.local(x, z, ry, () => {
      const s = new THREE.Shape(); s.moveTo(0, 2.2); s.quadraticCurveTo(0.95, 1.2, 0.85, -1.6); s.lineTo(-0.85, -1.6); s.quadraticCurveTo(-0.95, 1.2, 0, 2.2);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, 0.55, 0);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
      b.geo(g, color, 0, y, 0);
      b.caja(M.tablasOscuras, 0, y + 0.3, 0, 1.4, 0.04, 3.2, { col: false });
      b.caja(M.madera, 0, y + 0.45, 0.4, 1.5, 0.06, 0.25, { col: false });
      b.colision(0, y + 0.3, 0.2, 1.8, 0.8, 3.8);
      if (nombre) b.plano(mat(letrero([nombre], { w: 128, h: 32, fondo: '#d8d2c0', tam: 18, borde: false })), 0.88, y + 0.38, -0.6, 0.9, 0.22, { ry: Math.PI / 2, ajustar: true });
    });
  },
  // red de pesca colgada (plano con transparencia)
  red(b, x, y, z, ry, w = 2, h = 1.4) {
    const t = lienzoTex(64, 48, (x2, W, H) => { x2.clearRect(0, 0, W, H); x2.strokeStyle = 'rgba(160,150,110,.9)'; x2.lineWidth = 1; for (let i = -H; i < W; i += 5) { x2.beginPath(); x2.moveTo(i, 0); x2.lineTo(i + H, H); x2.stroke(); x2.beginPath(); x2.moveTo(i + H, 0); x2.lineTo(i, H); x2.stroke(); } x2.fillStyle = '#b8562a'; for (let i = 4; i < W; i += 12) x2.fillRect(i, 2, 3, 3); });
    b.plano(mat(t, { doble: true, alphaTest: 0.4 }), x, y, z, w, h, { ry, ajustar: true });
  },
  tumba(b, x, z, ry, texto, tipo = 'cruz') {
    b.local(x, z, ry, () => {
      b.caja(M.piedra, 0, 0.1, 0.4, 0.9, 0.2, 1.8); // borde
      b.caja(M.barro, 0, 0.21, 0.4, 0.75, 0.02, 1.65, { col: false });
      if (tipo === 'cruz') { b.caja(M.tablasBlancas, 0, 0.7, -0.4, 0.1, 1.4, 0.08); b.caja(M.tablasBlancas, 0, 1.05, -0.4, 0.6, 0.1, 0.08, { col: false }); }
      else { b.caja(M.lapida, 0, 0.55, -0.42, 0.7, 1.0, 0.15); b.cil(M.lapida, 0, 1.05, -0.42, 0.35, 0.35, 0.15, 8, { rx: Math.PI / 2 }); }
      if (texto) b.plano(mat(letrero(texto, { w: 128, h: 96, fondo: tipo === 'cruz' ? '#cfc8b4' : '#9a9b95', tam: 12, borde: false, manchas: true })), 0, tipo === 'cruz' ? 0.6 : 0.6, -0.33, tipo === 'cruz' ? 0.38 : 0.62, tipo === 'cruz' ? 0.3 : 0.48, { ajustar: true });
    });
  },
  // nalca (Gunnera): hojas enormes, típica del sur de Chile
  nalca(b, x, z, s = 1) {
    b.cil(M.telaRoja, x, 0.5 * s, z, 0.05 * s, 0.07 * s, 1 * s, 5, { rz: 0.3 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.caja(M.hojasClaras, x + Math.cos(a) * 0.5 * s, 1.0 * s, z + Math.sin(a) * 0.5 * s, 1.1 * s, 0.03, 0.9 * s, { ry: a, rx: 0.35, col: false }); }
  },
  farol(b, x, y, z) { b.cil(M.metal, x, y + 1.6, z, 0.05, 0.07, 3.2, 6, { col: true }); b.caja(M.metal, x, y + 3.2, z + 0.3, 0.05, 0.05, 0.6, { col: false }); b.caja(M.ampolleta, x, y + 3.05, z + 0.55, 0.14, 0.18, 0.14, { col: false }); },
};

/* ── personas: figura low poly articulada y animable ───────────────── */
// tipo: 'marinero' | 'mujer' | 'invitado' | 'capitan' | 'hermano' | 'nino'
export function figura(tipo, o = {}) {
  const g = new THREE.Group(); g.userData.tipo = tipo;
  const ropa = o.ropa || mat(tex('tela', o.color || '#3a3f45', o.sem || 3));
  const piel = o.piel || mat(null, { color: o.colorPiel || 0x9b7d66 });
  const oscuro = mat(null, { color: 0x101214 });
  const alto = o.alto || (tipo === 'marinero' ? 2.15 : tipo === 'capitan' ? 2.5 : tipo === 'nino' ? 1.25 : 1.72);
  const k = alto / 1.75;
  const parte = (geo, m, x, y, z) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = true; return p; };
  const pivote = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
  // cadera, torso, cabeza
  const cadera = pivote(0, 0.95 * k, 0);
  const torso = parte(new THREE.BoxGeometry(0.46 * k, 0.62 * k, 0.26 * k), ropa, 0, 0.33 * k, 0); cadera.add(torso);
  const cuello = new THREE.Group(); cuello.position.set(0, 0.68 * k, 0); cadera.add(cuello);
  const cabeza = parte(new THREE.BoxGeometry(0.24 * k, 0.28 * k, 0.24 * k), piel, 0, 0.14 * k, 0); cuello.add(cabeza);
  // rostro: textura dibujada (cambia a "inquietante")
  const caraTex = lienzoTex(16, 16, (x, w, h) => dibujarCara(x, w, h, tipo, 0));
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(0.22 * k, 0.24 * k), matBrillo(caraTex, { transparente: true }));
  cara.position.set(0, 0.14 * k, 0.121 * k); cuello.add(cara);
  g.userData.caraTex = caraTex;
  // brazos y piernas (pivotes en hombro y cadera)
  const brazo = (lado) => { const p = new THREE.Group(); p.position.set(lado * 0.3 * k, 0.6 * k, 0); cadera.add(p); p.add(parte(new THREE.BoxGeometry(0.13 * k, 0.62 * k, 0.13 * k), ropa, 0, -0.29 * k, 0)); p.add(parte(new THREE.BoxGeometry(0.11 * k, 0.1 * k, 0.11 * k), piel, 0, -0.64 * k, 0)); return p; };
  const pierna = (lado) => { const p = pivote(lado * 0.12 * k, 0.95 * k, 0); p.add(parte(new THREE.BoxGeometry(0.16 * k, 0.9 * k, 0.17 * k), o.pantalon || oscuro, 0, -0.45 * k, 0)); p.add(parte(new THREE.BoxGeometry(0.17 * k, 0.08 * k, 0.26 * k), oscuro, 0, -0.91 * k, 0.04 * k)); return p; };
  const bi = brazo(-1), bd = brazo(1), pi = pierna(-1), pd = pierna(1);
  // detalles por tipo
  if (tipo === 'marinero') {
    // impermeable largo y sombrero de agua (sueste), rostro oculto
    const capa = parte(new THREE.CylinderGeometry(0.26 * k, 0.42 * k, 1.05 * k, 7, 1, true), ropa, 0, 0.1 * k, 0); capa.material = mat(tex('tela', '#38402c', 77), { doble: true }); cadera.add(capa);
    const ala = parte(new THREE.CylinderGeometry(0.2 * k, 0.32 * k, 0.1 * k, 8), mat(null, { color: 0x4a4a22 }), 0, 0.3 * k, -0.02 * k); cuello.add(ala);
    cara.material = matBrillo(caraTex, { transparente: true, color: 0x222222 });
  } else if (tipo === 'mujer') {
    const pelo = parte(new THREE.BoxGeometry(0.28 * k, 0.62 * k, 0.12 * k), mat(null, { color: 0x14100c }), 0, -0.05 * k, -0.12 * k); cuello.add(pelo);
    const falda = parte(new THREE.CylinderGeometry(0.22 * k, 0.4 * k, 0.95 * k, 8, 1, true), mat(tex('tela', '#b8b4a6', 88), { doble: true }), 0, -0.42 * k, 0); cadera.add(falda);
  } else if (tipo === 'capitan') {
    // abrigo largo de algas, corona de picorocos y un farol; sin rostro: dos puntos pálidos
    const abrigo = parte(new THREE.CylinderGeometry(0.3 * k, 0.55 * k, 1.5 * k, 9, 1, true), mat(tex('hojas', '#1d2a22', 66), { doble: true }), 0, -0.15 * k, 0); cadera.add(abrigo);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const pc = parte(new THREE.ConeGeometry(0.045 * k, 0.16 * k, 5), mat(null, { color: 0xb8b0a0 }), Math.cos(a) * 0.13 * k, 0.32 * k, Math.sin(a) * 0.13 * k); cuello.add(pc); }
    const farol = parte(new THREE.BoxGeometry(0.16, 0.24, 0.16), matBrillo(null, { color: 0xffb060 }), 0, -0.72 * k, 0.1); bd.add(farol); g.userData.farol = farol;
    cabeza.material = oscuro;
  } else if (tipo === 'invitado') {
    if (o.sombrero) cuello.add(parte(new THREE.CylinderGeometry(0.16 * k, 0.2 * k, 0.12 * k, 8), oscuro, 0, 0.32 * k, 0));
    if (o.falda) cadera.add(parte(new THREE.CylinderGeometry(0.22 * k, 0.36 * k, 0.8 * k, 8, 1, true), ropa, 0, -0.35 * k, 0));
  }
  g.userData.p = { cadera, cuello, bi, bd, pi, pd, cara };
  g.userData.fase = Math.random() * 6;
  return g;
}

export function dibujarCara(x, w, h, tipo, nivel) {
  x.clearRect(0, 0, w, h);
  if (tipo === 'marinero') { x.fillStyle = 'rgba(0,0,0,.92)'; x.fillRect(1, 2, 14, 13); if (nivel > 0) { x.fillStyle = '#cfd8c0'; x.fillRect(5, 7, 1, 1); x.fillRect(10, 7, 1, 1); } return; }
  if (tipo === 'capitan') { x.fillStyle = '#000'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#e8e4d0'; x.fillRect(5, 6, 1, 1); x.fillRect(10, 6, 1, 1); return; }
  x.fillStyle = '#1a1210';
  if (nivel === 0) { x.fillRect(4, 6, 2, 2); x.fillRect(10, 6, 2, 2); x.fillRect(6, 11, 4, 1); }
  else if (nivel === 1) { x.fillRect(4, 6, 2, 1); x.fillRect(10, 6, 2, 1); x.fillRect(4, 11, 8, 1); x.fillRect(4, 10, 1, 1); x.fillRect(11, 10, 1, 1); }
  else { x.fillStyle = '#000'; x.fillRect(4, 5, 3, 3); x.fillRect(9, 5, 3, 3); x.fillRect(3, 10, 10, 2); x.fillStyle = '#d8d0c0'; for (let i = 3; i < 13; i += 2) x.fillRect(i, 10, 1, 1); }
}

// animación de la figura: 'quieto' | 'caminar' | 'bailar' | 'mirar' | 'buscar'
export function animarFigura(g, modo, t, vel = 1) {
  const P = g.userData.p; if (!P) return;
  const f = t * vel + g.userData.fase;
  let a = 0, b2 = 0, br = 0;
  if (modo === 'caminar') { a = Math.sin(f * 5) * 0.5; br = -a * 0.8; P.cadera.position.y = P.cadera.userData.y0 ?? (P.cadera.userData.y0 = P.cadera.position.y); P.cadera.position.y = P.cadera.userData.y0 + Math.abs(Math.sin(f * 5)) * 0.03; }
  else if (modo === 'bailar') { a = Math.sin(f * 4) * 0.35; br = Math.sin(f * 4) * 1.1; b2 = Math.sin(f * 2) * 0.18; P.cadera.rotation.y = Math.sin(f * 2) * 0.4; }
  else if (modo === 'mirar') { P.cuello.rotation.y = Math.sin(f * 0.4) * 0.15; }
  else if (modo === 'buscar') { P.cuello.rotation.y = Math.sin(f * 1.2) * 0.7; a = Math.sin(f * 2.5) * 0.25; br = -a; }
  P.pi.rotation.x = a; P.pd.rotation.x = -a;
  P.bi.rotation.x = modo === 'bailar' ? -br * 0.5 - 0.6 : br; P.bd.rotation.x = modo === 'bailar' ? br * 0.5 - 0.6 : -br;
  P.bi.rotation.z = modo === 'bailar' ? -0.4 : 0.05; P.bd.rotation.z = modo === 'bailar' ? 0.4 : -0.05;
  P.cadera.rotation.z = b2;
}
