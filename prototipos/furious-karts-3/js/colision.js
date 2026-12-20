// Colisiones estáticas en una rejilla espacial. Adaptado de Furious Cars 2
// (furious-cars-2.html: collAdd / pushOut): círculos y cajas orientadas.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Rejilla {
  constructor(celda = 16) { this.celda = celda; this.mapa = new Map(); this.sello = 0; this.n = 0; }

  _poner(o, R) {
    const C = this.celda;
    for (let i = Math.floor((o.x - R) / C); i <= Math.floor((o.x + R) / C); i++)
      for (let j = Math.floor((o.z - R) / C); j <= Math.floor((o.z + R) / C); j++) {
        const k = i + ',' + j; let a = this.mapa.get(k); if (!a) this.mapa.set(k, a = []); a.push(o);
      }
    this.n++;
  }
  circulo(x, z, r, alto = 1) { this._poner({ b: 0, x, z, r, alto, st: 0 }, r); }
  caja(x, z, hx, hz, h = 0, alto = 10) {
    this._poner({ b: 1, x, z, hx, hz, c: Math.cos(h), s: Math.sin(h), alto, st: 0 }, Math.hypot(hx, hz));
  }

  // Vector para sacar un círculo (x, z, r) de todo lo que toca, o null.
  empujar(x, z, r) {
    let px = 0, pz = 0; const st = ++this.sello, C = this.celda;
    const ci = Math.floor(x / C), cj = Math.floor(z / C);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const a = this.mapa.get(i + ',' + j); if (!a) continue;
      for (const o of a) {
        if (o.st === st) continue; o.st = st;
        if (o.b === 0) {
          const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
          if (d < m && d > 1e-4) { px += dx / d * (m - d); pz += dz / d * (m - d); }
        } else {
          const dx = x - o.x, dz = z - o.z;
          const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
          const ex = lx - clamp(lx, -o.hx, o.hx), ez = lz - clamp(lz, -o.hz, o.hz), d = Math.hypot(ex, ez);
          if (d >= r) continue;
          let plx = 0, plz = 0;
          if (d > 1e-4) { plx = ex / d * (r - d); plz = ez / d * (r - d); }
          else { const ox = o.hx - Math.abs(lx), oz = o.hz - Math.abs(lz); if (ox < oz) plx = Math.sign(lx || 1) * (ox + r); else plz = Math.sign(lz || 1) * (oz + r); }
          px += plx * o.c + plz * o.s; pz += -plx * o.s + plz * o.c;
        }
      }
    }
    return (px || pz) ? { x: px, z: pz } : null;
  }

  // ¿Hay una pared alta en este punto? (para que la cámara no atraviese fachadas)
  pared(x, z, altoMin = 3) {
    const C = this.celda, a = this.mapa.get(Math.floor(x / C) + ',' + Math.floor(z / C));
    if (!a) return false;
    for (const o of a) {
      if (o.b !== 1 || o.alto < altoMin) continue;
      const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      if (Math.abs(lx) <= o.hx && Math.abs(lz) <= o.hz) return true;
    }
    return false;
  }
}
