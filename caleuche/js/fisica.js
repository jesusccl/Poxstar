// Colisiones con cajas alineadas (AABB) en una rejilla espacial.
// Paredes, muebles y suelos elevados son cajas. Permite subir escalones,
// caminar sobre pasarelas y la cubierta del barco, y lanzar rayos.

const CELDA = 4;
const rejilla = new Map();
const todas = [];
let sig = 1;

const clave = (i, k) => i * 73856093 ^ k * 19349663;
function celdas(b, fn) {
  const i0 = Math.floor(b.x0 / CELDA), i1 = Math.floor(b.x1 / CELDA), k0 = Math.floor(b.z0 / CELDA), k1 = Math.floor(b.z1 / CELDA);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) fn(clave(i, k));
}

// caja: {x0,x1,y0,y1,z0,z1, activa, suelo:'madera'|'barro'|..., grupo}
export function caja(x0, x1, y0, y1, z0, z1, o = {}) {
  const b = { id: sig++, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), activa: true, ...o };
  celdas(b, k => { let a = rejilla.get(k); if (!a) rejilla.set(k, a = []); a.push(b); });
  todas.push(b);
  return b;
}
// caja centrada
export function cajaC(cx, cy, cz, sx, sy, sz, o) { return caja(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, o); }
export function quitar(b) { celdas(b, k => { const a = rejilla.get(k); if (a) { const i = a.indexOf(b); if (i >= 0) a.splice(i, 1); } }); const i = todas.indexOf(b); if (i >= 0) todas.splice(i, 1); }
export function quitarGrupo(g) { todas.filter(b => b.grupo === g).forEach(quitar); }

function cerca(x, z, r) {
  const res = new Set();
  const i0 = Math.floor((x - r) / CELDA), i1 = Math.floor((x + r) / CELDA), k0 = Math.floor((z - r) / CELDA), k1 = Math.floor((z + r) / CELDA);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const a = rejilla.get(clave(i, k)); if (a) for (const b of a) if (b.activa) res.add(b); }
  return res;
}

// altura del suelo bajo un círculo (los pies pueden subir hasta `paso`)
export function suelo(x, z, pies, r = 0.25, paso = 0.45) {
  let h = -Infinity, tipo = null;
  for (const b of cerca(x, z, r)) {
    if (b.sinSuelo) continue;
    if (x + r * 0.6 < b.x0 || x - r * 0.6 > b.x1 || z + r * 0.6 < b.z0 || z - r * 0.6 > b.z1) continue;
    if (b.y1 <= pies + paso && b.y1 > h) { h = b.y1; tipo = b.suelo || null; }
  }
  return { h, tipo };
}

// mueve un círculo vertical (pies..cabeza) evitando cajas; devuelve la posición corregida
export function mover(p, dx, dz, r, pies, cabeza, paso = 0.45) {
  let x = p.x + dx, z = p.z + dz;
  for (let it = 0; it < 3; it++) {
    for (const b of cerca(x, z, r + 0.5)) {
      if (b.y1 <= pies + paso || b.y0 >= cabeza) continue;   // escalón o por encima
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
      const ex = x - cx, ez = z - cz, d2 = ex * ex + ez * ez;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; x += ex * k; z += ez * k; }
      else { // centro dentro de la caja: sacar por el lado más cercano
        const opts = [[b.x0 - r - x, 0], [b.x1 + r - x, 0], [0, b.z0 - r - z], [0, b.z1 + r - z]];
        opts.sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
        x += opts[0][0]; z += opts[0][1];
      }
    }
  }
  return { x, z };
}

// ¿hay techo sobre la cabeza? (para levantarse tras agacharse)
export function techo(x, z, r, desde, hasta) {
  for (const b of cerca(x, z, r)) {
    if (x + r < b.x0 || x - r > b.x1 || z + r < b.z0 || z - r > b.z1) continue;
    if (b.y0 < hasta && b.y1 > desde) return true;
  }
  return false;
}

// rayo contra cajas: devuelve la distancia al primer choque (o Infinity)
export function rayo(o, d, max, filtro) {
  let mejor = Infinity;
  const pasos = Math.ceil(max / (CELDA * 0.5));
  const vistos = new Set();
  for (let s = 0; s <= pasos; s++) {
    const t = Math.min(max, s * CELDA * 0.5);
    const px = o.x + d.x * t, pz = o.z + d.z * t;
    for (const b of cerca(px, pz, CELDA * 0.5)) {
      if (vistos.has(b)) continue; vistos.add(b);
      if (b.transparente || (filtro && !filtro(b))) continue;
      let t0 = 0, t1 = max;
      for (const [oo, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
        if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { t0 = Infinity; break; } continue; }
        let a = (lo - oo) / dd, c = (hi - oo) / dd; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < mejor) mejor = t0;
    }
    if (mejor <= t) break;
  }
  return mejor;
}

// línea de visión entre dos puntos
export function visible(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
  if (L < 0.01) return true;
  return rayo(a, { x: dx / L, y: dy / L, z: dz / L }, L) >= L - 0.05;
}
export const total = () => todas.length;
