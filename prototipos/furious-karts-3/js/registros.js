// Récords por ruta, fantasma de la mejor vuelta y mapa descubierto, en
// localStorage. Son datos del jugador: reiniciar una carrera no los toca.
// (Los tiempos son locales y no oficiales: no hay servidor que los valide.)

const CLAVE = 'fk3proto_v1';

export class Registros {
  constructor() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) {}
    this.d = d && d.v === 1 ? d : { v: 1, mejores: {}, fantasma: null, mapa: {} };
  }
  _guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(this.d)); } catch (e) {} }
  mejor(ruta) { return this.d.mejores[ruta] ?? null; }
  mejorGeneral() { const v = Object.values(this.d.mejores); return v.length ? Math.min(...v) : null; }

  // Registra un resultado válido. Devuelve con qué compararlo en la pantalla final.
  registrar(res, traza) {
    const previoRuta = this.mejor(res.ruta), previoGeneral = this.mejorGeneral();
    const nuevoRuta = previoRuta === null || res.tiempo < previoRuta;
    const nuevoGeneral = previoGeneral === null || res.tiempo < previoGeneral;
    if (nuevoRuta) this.d.mejores[res.ruta] = res.tiempo;
    if (nuevoGeneral) this.d.fantasma = { tiempo: res.tiempo, ruta: res.ruta, nombre: res.nombre, traza };
    this._guardar();
    return { previoRuta, previoGeneral, nuevoRuta, nuevoGeneral };
  }
  get fantasma() { return this.d.fantasma; }

  marcarMapa(calle, i) {
    const a = this.d.mapa[calle] || (this.d.mapa[calle] = []);
    if (a[i]) return false; a[i] = 1; this._sucio = true; return true;
  }
  visto(calle, i) { return !!this.d.mapa[calle]?.[i]; }
  guardarMapa() { if (this._sucio) { this._sucio = false; this._guardar(); } }

  borrar() { this.d = { v: 1, mejores: {}, fantasma: null, mapa: {} }; this._guardar(); }
}

// Reproduce una traza [[t, x, z, h], ...] interpolando.
export class Fantasma {
  constructor(datos) { this.datos = datos; this.i = 0; }
  en(t) {
    const tr = this.datos?.traza; if (!tr || tr.length < 2) return null;
    if (t <= tr[0][0]) this.i = 0;
    while (this.i < tr.length - 2 && tr[this.i + 1][0] < t) this.i++;
    while (this.i > 0 && tr[this.i][0] > t) this.i--;
    const a = tr[this.i], b = tr[this.i + 1];
    if (t >= tr[tr.length - 1][0]) { const u = tr[tr.length - 1]; return { x: u[1], z: u[2], h: u[3], fin: true }; }
    const f = Math.max(0, Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1)));
    const dh = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3]));
    return { x: a[1] + (b[1] - a[1]) * f, z: a[2] + (b[2] - a[2]) * f, h: a[3] + dh * f, fin: false };
  }
}
