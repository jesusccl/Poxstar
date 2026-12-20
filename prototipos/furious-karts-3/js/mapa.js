// Barrio Muelle Viejo: el barrio portuario del prototipo de Furious Karts 3.
// Datos puros, sin three.js: así la misma geometría sirve para dibujar, para
// las colisiones, para el piloto automático de pruebas y para validar
// recorridos (también en Node y, en el futuro, en un servidor).
//
// Coordenadas en metros. x crece hacia el este y z hacia el sur (el mar).
// Rumbo h: el auto mira hacia (sin h, cos h); h = π/2 es el este.

export const PASO_MUESTRA = 1.5;

// ---------------------------------------------------------------- utilidades
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Polilínea con esquinas redondeadas por arcos de radio dado (uno por vértice
// interior). Devuelve muestras {x, z, fx, fz, s, k}: posición, dirección,
// distancia acumulada y curvatura (1/radio, 0 en recta).
export function camino(pts, radios, paso = PASO_MUESTRA) {
  const tramos = []; // {tipo:'recta', a, b} | {tipo:'arco', c, r, a0, barrido}
  let cur = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i < pts.length - 1) {
      const n = pts[i + 1];
      const l1 = Math.hypot(p[0] - cur[0], p[1] - cur[1]), l2 = Math.hypot(n[0] - p[0], n[1] - p[1]);
      const d1 = [(p[0] - cur[0]) / l1, (p[1] - cur[1]) / l1], d2 = [(n[0] - p[0]) / l2, (n[1] - p[1]) / l2];
      const th = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1));
      if (th > 1e-3) {
        const r = radios[i - 1], t = r * Math.tan(th / 2);
        if (t > l1 + 1e-6 || t > l2 + 1e-6) throw new Error(`Radio ${r} demasiado grande en el vértice ${i}`);
        const a = [p[0] - d1[0] * t, p[1] - d1[1] * t];
        const sg = Math.sign(d1[0] * d2[1] - d1[1] * d2[0]);
        const c = [a[0] - d1[1] * r * sg, a[1] + d1[0] * r * sg];
        tramos.push({ tipo: 'recta', a: cur, b: a });
        tramos.push({ tipo: 'arco', c, r, a0: Math.atan2(a[1] - c[1], a[0] - c[0]), barrido: th * sg });
        cur = [p[0] + d2[0] * t, p[1] + d2[1] * t];
        continue;
      }
    }
    tramos.push({ tipo: 'recta', a: cur, b: p });
    cur = p;
  }
  const m = [];
  const meter = (x, z, k) => {
    const u = m[m.length - 1];
    if (u && Math.hypot(x - u.x, z - u.z) < 1e-6) return;
    m.push({ x, z, k });
  };
  for (const t of tramos) {
    if (t.tipo === 'recta') {
      const L = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), n = Math.max(1, Math.ceil(L / paso));
      for (let j = 0; j <= n; j++) meter(t.a[0] + (t.b[0] - t.a[0]) * j / n, t.a[1] + (t.b[1] - t.a[1]) * j / n, 0);
    } else {
      const L = Math.abs(t.barrido) * t.r, n = Math.max(2, Math.ceil(L / paso));
      for (let j = 0; j <= n; j++) {
        const a = t.a0 + t.barrido * j / n;
        meter(t.c[0] + Math.cos(a) * t.r, t.c[1] + Math.sin(a) * t.r, 1 / t.r);
      }
    }
  }
  let s = 0;
  for (let i = 0; i < m.length; i++) {
    const a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    m[i].fx = (b.x - a.x) / l; m[i].fz = (b.z - a.z) / l;
    if (i) s += Math.hypot(m[i].x - m[i - 1].x, m[i].z - m[i - 1].z);
    m[i].s = s;
  }
  return m;
}

// ---------------------------------------------------------------- calles
// sup: superficie (cambia color y marcas; el agarre es el mismo en todas).
// margen: acera entre el borde de la calzada y las fachadas.
export const CALLES = [
  { id: 'avenida', nombre: 'Avenida del Puerto', ancho: 13, sup: 'asfalto', margen: 3.5,
    pts: [[-58, 0], [300, 0], [300, 170], [470, 170]], radios: [11, 45] },
  { id: 'costanera', nombre: 'Costanera', ancho: 15, sup: 'costanera', margen: 3.5,
    pts: [[-10, 0], [40, 0], [40, 200], [115, 262], [250, 262], [338, 172], [400, 172]], radios: [30, 50, 80, 60, 50] },
  { id: 'callejon', nombre: 'Callejón del Mercado', ancho: 8, sup: 'adoquin', margen: 2,
    pts: [[138, 0], [166, 11], [226, 52], [268, 108], [309, 152]], radios: [30, 30, 30] },
  { id: 'faro', nombre: 'Calle del Faro', ancho: 10, sup: 'asfalto', margen: 3,
    pts: [[95, 0], [95, 246]], radios: [] },
  { id: 'alta', nombre: 'Calle Alta', ancho: 9, sup: 'asfalto', margen: 3,
    pts: [[120, 0], [120, -90], [165, -90]], radios: [10] },
];
for (const c of CALLES) c.m = camino(c.pts, c.radios);
export const CALLE = Object.fromEntries(CALLES.map(c => [c.id, c]));

// Plazas: rectángulos transitables {x0, z0, x1, z1}.
export const PLAZAS = [
  { id: 'salida', x0: -60, z0: -18, x1: -4, z1: 18, sup: 'plaza' },
  { id: 'muelle', x0: 400, z0: 150, x1: 480, z1: 200, sup: 'plaza' },
  { id: 'mirador', x0: 150, z0: -104, x1: 178, z1: -76, sup: 'plaza' },
  // Patio trasero de los puestos del mercado (no se ve desde la avenida).
  { id: 'patio', x0: 124, z0: 13, x1: 288, z1: 24, sup: 'adoquin' },
];

// Tierra firme: polígono (sentido horario visto desde arriba). Todo lo demás es mar.
export const TIERRA = [
  [-140, -180], [580, -180], [580, 185.5], [480, 185.5], [480, 200], [400, 200],
  [400, 185.5], [343.5, 185.5], [255.5, 275.5], [-140, 275.5],
];
// Tramos de costa (índices de vértice a vértice+1) con baranda.
export const COSTA = [[2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]];

export function dentroPoligono(x, z, poly = TIERRA) {
  let dentro = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) dentro = !dentro;
  }
  return dentro;
}

// ---------------------------------------------------------------- carrera
export const SALIDA = { x: -8, z: 0, h: Math.PI / 2 };
export const LINEA_SALIDA_X = 0;
// Meta: arco sobre la recta final; se cruza hacia el este entre sus pilares.
export const META = { x: 410, z0: 158.5, z1: 185.5 };
export const PILARES_META = [{ x: 410, z: 157, r: 1.2 }, { x: 410, z: 187, r: 1.2 }];
export const FARO = { x: 472, z: 194, r: 2.6 };

// Señales para leer la curva de la Aduana: tableros de distancia antes de la
// frenada y cheurones en el exterior de la curva. Postes con colisión.
export const SENALES = [
  ...[150, 100, 50].map(d => ({ tipo: 'distancia', texto: String(d), x: 289 - d, z: -8.6, h: -Math.PI / 2 })),
  ...[-78, -58, -38, -18].map(g => {
    const a = g * Math.PI / 180, c = [289, 11], R = 19;
    return { tipo: 'cheuron', x: c[0] + Math.cos(a) * R, z: c[1] + Math.sin(a) * R, h: Math.atan2(-Math.cos(a), -Math.sin(a)) };
  }),
];

// Puntos de control invisibles. Ninguno se dibuja ni aparece en el HUD.
export const CONTROLES = {
  A1: { x: 230, z: 0, r: 9, familia: 'A' },   // Avenida, pasado el desvío del mercado
  A2: { x: 300, z: 60, r: 9, familia: 'A' },  // Avenida, salida de la curva de la Aduana
  C1: { x: 40, z: 110, r: 10, familia: 'C' },
  C2: { x: 180, z: 262, r: 10, familia: 'C' },
  C3: { x: 295, z: 217, r: 10, familia: 'C' },
  M1: { x: 230, z: 55, r: 6, familia: 'M' },
  M2: { x: 262, z: 100, r: 6, familia: 'M' },
  F1: { x: 95, z: 130, r: 8, familia: 'F' },
  FINAL: { x: 375, z: 171, r: 11, familia: null }, // recta final común
};
// Firmas de recorrido válidas: secuencias que deben aparecer en orden.
export const RUTAS = [
  { id: 'avenida', nombre: 'Avenida', firma: ['A1', 'A2'] },
  { id: 'costanera', nombre: 'Costanera', firma: ['C1', 'C2', 'C3'] },
  { id: 'mercado', nombre: 'Mercado', firma: ['M1'] }, // M1 solo se alcanza por el callejón
  { id: 'faro', nombre: 'Calle del Faro', firma: ['F1', 'C2', 'C3'] },
];

// ---------------------------------------------------------------- edificios
// Manzanas en una rejilla de 12 m: cada lote ocupa su celda entera para que no
// queden rendijas por donde colarse. Se descartan los que pisan una calle (con
// su acera), una plaza, el mar o la franja de los puestos del mercado.
export const LOTE = 12;
const ZONA_PUESTOS = { x0: 124, z0: 6, x1: 288, z1: 24 };

function distRect(x, z, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}
function solapa(a, b, m = 0) { return a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m; }

export function generarLotes() {
  const r = azar(1979);
  const lotes = [];
  for (let gx = -140; gx < 580; gx += LOTE) for (let gz = -180; gz < 276; gz += LOTE) {
    const L = { x0: gx, z0: gz, x1: gx + LOTE, z1: gz + LOTE };
    if (![[L.x0, L.z0], [L.x1, L.z0], [L.x0, L.z1], [L.x1, L.z1]].every(([x, z]) => dentroPoligono(x, z))) continue;
    if (PLAZAS.some(p => solapa(L, p, 1.5)) || solapa(L, ZONA_PUESTOS)) continue;
    let pisa = false, cerca = 1e9, zona = 'ciudad';
    for (const c of CALLES) {
      const lim = c.ancho / 2 + c.margen;
      for (let i = 0; i < c.m.length; i += 2) {
        const d = distRect(c.m[i].x, c.m[i].z, L);
        if (d < lim) { pisa = true; break; }
        if (d < cerca) { cerca = d; zona = c.id; }
      }
      if (pisa) break;
    }
    if (pisa) continue;
    const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
    if (cx > 130 && cx < 300 && cz > 20 && cz < 165) zona = 'mercado';
    else if (cerca > 40) zona = 'fondo';
    let alto;
    if (zona === 'mercado' || zona === 'callejon') alto = 6 + r() * 5;
    else if (zona === 'costanera') alto = 7 + r() * 9;
    else if (zona === 'avenida') alto = 12 + r() * 22;
    else if (zona === 'fondo') alto = 10 + r() * 26;
    else alto = 8 + r() * 14;
    lotes.push({ ...L, alto, zona, tono: r() });
  }
  // La Aduana: el edificio de piedra que cierra el exterior de la curva difícil.
  for (const l of lotes) if (l.x0 >= 300 && l.x1 <= 336 && l.z1 <= 0 && l.z0 >= -36) { l.zona = 'aduana'; l.alto = 18; }
  return lotes;
}

// Muros extra hechos a mano (cajas {x, z, hx, hz, alto}).
export const MUROS = [
  // Bodega del mercado: cierra el patio de los puestos por el lado de la calle
  // de la Aduana (si no, el patio sería otro atajo).
  { x: 286, z: 28.5, hx: 6, hz: 21.5, alto: 7, tipo: 'bodega' },
];

// Puestos del mercado frente a la avenida: fila continua salvo donde el
// callejón la cruza en diagonal (x 150–180). Por encima siguen los toldos, así
// que desde la avenida, a velocidad, la fila parece entera.
export function generarPuestos() {
  const r = azar(77);
  const p = [];
  for (let x = 120; x < 286; x += 6) {
    const cx = x + 3;
    if (cx > 150 && cx < 180) continue;
    p.push({ x: cx, z: 10.5, hx: 2.7, hz: 2.2, alto: 2.6, tono: r() });
  }
  return p;
}

// Cajones y pilas a los lados del callejón, alternando: obligan a elegir
// línea, no a frenar en seco. Nunca tapan el eje.
export const CAJONES = [[0.30, 1], [0.45, -1], [0.58, 1], [0.74, -1], [0.88, 1]].map(([f, lado]) => {
  const m = CALLE.callejon.m, p = m[Math.floor(f * (m.length - 1))], lat = 2.9 * lado;
  return { x: p.x - p.fz * lat, z: p.z + p.fx * lat, r: 1.0 };
});

// Farolas de la costanera, por fuera de la calzada (no estorban).
export function generarFarolas() {
  const c = CALLE.costanera, out = [];
  for (let i = 40; i < c.m.length - 10; i += 14) {
    const m = c.m[i], lado = c.ancho / 2 + 2.6;
    out.push({ x: m.x - m.fz * lado, z: m.z + m.fx * lado });
  }
  return out;
}

// Árboles en las aceras de la avenida y palmeras en el paseo de la costanera.
// Lejos de los cruces, de las señales y de la curva de la Aduana (para leerla).
const libreDeCruces = (x, z, propia) => CALLES.every(c => c.id === propia || c.m.every(m => Math.hypot(m.x - x, m.z - z) > c.ancho / 2 + 6))
  && PLAZAS.every(p => x < p.x0 - 4 || x > p.x1 + 4 || z < p.z0 - 4 || z > p.z1 + 4)
  && SENALES.every(s => Math.hypot(s.x - x, s.z - z) > 4);

export function generarArboles() {
  const out = [];
  const fila = (id, paso, lat, tipo, desde = 0) => {
    const c = CALLE[id];
    for (let i = desde; i < c.m.length; i += paso) {
      const m = c.m[i];
      if (c.m.slice(Math.max(0, i - 12), i + 12).some(k => k.k > 1 / 30)) continue; // curvas cerradas despejadas
      const x = m.x - m.fz * lat, z = m.z + m.fx * lat;
      if (libreDeCruces(x, z, id)) out.push({ x, z, tipo, r: 0.4 });
    }
  };
  fila('avenida', 9, CALLE.avenida.ancho / 2 + 2.1, 'arbol', 4);
  fila('avenida', 9, -(CALLE.avenida.ancho / 2 + 2.1), 'arbol', 8);
  fila('costanera', 14, CALLE.costanera.ancho / 2 + 4.2, 'palmera', 47);
  fila('faro', 10, CALLE.faro.ancho / 2 + 1.8, 'arbol', 6);
  return out;
}

// Autos estacionados sobre la acera de las calles del Faro y Alta, fuera de la
// calzada (el borde del auto queda a 0,3 m del bordillo): adornan y estorban
// solo a quien se sube a la acera. En la del Faro, del lado sin árboles.
export function generarEstacionados() {
  const r = azar(505), out = [];
  const fila = (id, lado, desde, paso) => {
    const c = CALLE[id], lat = lado * (c.ancho / 2 + 1.3);
    for (let i = desde; i < c.m.length - 6; i += paso) {
      if (r() < 0.35) continue;
      const m = c.m[i];
      if (m.k > 1 / 40) continue;
      const x = m.x - m.fz * lat, z = m.z + m.fx * lat;
      if (!libreDeCruces(x, z, id)) continue;
      out.push({ x, z, h: Math.atan2(m.fx, m.fz) + (r() < 0.5 ? Math.PI : 0), color: Math.floor(r() * 8) });
    }
  };
  fila('faro', -1, 8, 4);
  fila('alta', 1, 8, 4);
  fila('alta', -1, 10, 5);
  return out;
}

// ---------------------------------------------------------------- consultas
// Calle o plaza más cercana: devuelve {calle, i, d, lat, borde} donde borde es
// la distancia (negativa dentro) al borde de la calzada.
export function sobreQue(x, z) {
  let mejor = null;
  for (const c of CALLES) {
    for (let i = 0; i < c.m.length; i++) {
      const m = c.m[i], d = Math.hypot(x - m.x, z - m.z);
      if (!mejor || d - c.ancho / 2 < mejor.borde) mejor = { calle: c.id, i, d, borde: d - c.ancho / 2, sup: c.sup };
    }
  }
  for (const p of PLAZAS) {
    const d = distRect(x, z, p);
    if (d === 0 && (!mejor || mejor.borde > -1)) return { calle: p.id, i: 0, d: 0, borde: -1, sup: p.sup };
  }
  return mejor;
}

// Trazado completo de una ruta (para el piloto automático de pruebas).
function tramo(calle, desde, hasta) {
  const m = CALLE[calle].m;
  const idx = ([x, z]) => { let b = 0, bd = 1e9; m.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = i; } }); return b; };
  const a = idx(desde), b = idx(hasta);
  const out = [];
  if (a <= b) for (let i = a; i <= b; i++) out.push(m[i]); else for (let i = a; i >= b; i--) out.push(m[i]);
  return out.map(p => ({ x: p.x, z: p.z }));
}
export function trazado(ruta) {
  const fin = [480, 170];
  switch (ruta) {
    case 'avenida': return tramo('avenida', [SALIDA.x, 0], fin);
    case 'costanera': return [...tramo('costanera', [SALIDA.x, 0], [400, 172]), ...tramo('avenida', [405, 170], fin)];
    case 'mercado': return [...tramo('avenida', [SALIDA.x, 0], [136, 0]), ...tramo('callejon', [138, 0], [309, 152]), ...tramo('avenida', [311, 154], fin)];
    case 'faro': return [...tramo('avenida', [SALIDA.x, 0], [95, 0]), ...tramo('faro', [95, 0], [95, 246]), ...tramo('costanera', [92, 244], [400, 172]), ...tramo('avenida', [405, 170], fin)];
  }
  throw new Error('Ruta desconocida: ' + ruta);
}
