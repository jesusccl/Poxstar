// Física del kart. Parte del modelo de Furious Cars 2 (updatePlayer): la
// velocidad se separa en componente frontal y lateral, el agarre amortigua la
// lateral y el freno de mano la suelta para derrapar. Cambios para la ciudad:
// - límite de aceleración lateral: pasado cierto giro a alta velocidad el auto
//   subvira, así que las curvas cerradas hay que frenarlas;
// - colisión con fachadas, puestos, cajones y baranda (3 círculos por auto).
// Sin three.js: corre igual en el navegador y en Node.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const KART = {
  vmax: 34,        // m/s (≈122 km/h)
  acel: 13,        // m/s² en primera
  freno: 24,       // m/s²
  reversa: 9,      // m/s
  agarre: 7.5,     // amortiguación lateral (1/s)
  latMax: 16,      // aceleración lateral máxima (m/s²): define la velocidad de paso por curva
  giro: 1.0,
  batalla: 2.6,    // distancia entre ejes (m)
  radio: 1.0,      // radio de cada círculo de colisión
};

export class Auto {
  constructor(param = KART) {
    this.T = param;
    // Multiplicador reservado para el futuro truco de modo libre privado.
    // Hoy no hay forma de cambiarlo desde el juego.
    this.mult = 1;
    this.colocar(0, 0, 0);
  }

  colocar(x, z, h) {
    Object.assign(this, {
      x, z, h, vx: 0, vz: 0, vF: 0, vR: 0, giroR: 0, yaw: 0, deriva: false,
      golpe: 0, rueda: 0, acelera: 0, frena: 0,
    });
  }

  get velocidad() { return Math.hypot(this.vx, this.vz); }

  paso(dt, e, rej) {
    const T = this.T, vmax = T.vmax * this.mult, acel = T.acel * this.mult;
    let fx = Math.sin(this.h), fz = Math.cos(this.h);
    let vF = this.vx * fx + this.vz * fz;

    // Dirección: menos ángulo cuanto más rápido, y tope de aceleración lateral.
    const obj = e.giro * 0.55 / (1 + Math.abs(vF) / 14) * T.giro;
    this.giroR += (obj - this.giroR) * Math.min(1, dt * 10);
    let yaw = vF * Math.tan(this.giroR) / T.batalla * (e.mano ? 1.5 : 1);
    const lat = T.latMax * (e.mano ? 1.35 : 1);
    if (Math.abs(vF) > 1) { const ym = lat / Math.abs(vF); yaw = clamp(yaw, -ym, ym); }
    this.h -= yaw * dt; this.yaw = yaw;

    fx = Math.sin(this.h); fz = Math.cos(this.h);
    const rx = -fz, rz = fx;
    vF = this.vx * fx + this.vz * fz;
    let vR = this.vx * rx + this.vz * rz;

    if (e.acel > 0 && vF < vmax && vF > -0.5) vF += acel * e.acel * dt * Math.max(0.15, 1 - Math.pow(Math.max(0, vF) / vmax, 2));
    else if (e.acel > 0 && vF <= -0.5) vF += T.freno * e.acel * dt; // acelerar en reversa = frenar
    if (vF > vmax) vF -= (vF - vmax) * 0.8 * dt;
    if (e.freno > 0) {
      if (vF > 0.5) vF -= T.freno * e.freno * dt;
      else vF = Math.max(-T.reversa, vF - 8 * e.freno * dt);
    }
    if (!e.acel && !e.freno) vF -= Math.sign(vF) * Math.min(Math.abs(vF), (1.6 + Math.abs(vF) * 0.02) * dt);
    if (e.mano) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 5 * dt);

    vR *= Math.exp(-(e.mano ? 1.6 : T.agarre) * dt);
    this.deriva = Math.abs(vR) > 3 && Math.abs(vF) > 9;
    if (this.deriva) vF -= Math.abs(vR) * 0.1 * dt;

    this.vx = fx * vF + rx * vR; this.vz = fz * vF + rz * vR;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.golpe = rej ? this._chocar(rej) : 0;
    this.vF = this.vx * fx + this.vz * fz; this.vR = this.vx * rx + this.vz * rz;
    this.rueda += this.vF * dt / 0.34;
    this.acelera = e.acel; this.frena = e.freno;
    return this.golpe;
  }

  circulos() {
    const fx = Math.sin(this.h), fz = Math.cos(this.h);
    return [[this.x + fx * 1.2, this.z + fz * 1.2], [this.x, this.z], [this.x - fx * 1.2, this.z - fz * 1.2]];
  }

  // Devuelve la velocidad de impacto más fuerte de este paso (m/s, 0 si nada).
  _chocar(rej) {
    let peor = 0;
    for (let k = 0; k < 3; k++) {
      const c = this.circulos()[k];
      const p = rej.empujar(c[0], c[1], this.T.radio);
      if (!p) continue;
      this.x += p.x; this.z += p.z;
      const l = Math.hypot(p.x, p.z), nx = p.x / l, nz = p.z / l;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        // Rebote suave y pérdida de velocidad tangencial según la fuerza del golpe.
        this.vx -= nx * vn * 1.3; this.vz -= nz * vn * 1.3;
        const perd = vn < -8 ? 0.82 : 0.96; this.vx *= perd; this.vz *= perd;
        peor = Math.max(peor, -vn);
      }
    }
    return peor;
  }
}
