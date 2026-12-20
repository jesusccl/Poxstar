// Mundo físico del barrio: todo lo que choca. Sin three.js.
import { Rejilla } from './colision.js';
import { generarLotes, generarPuestos, generarFarolas, generarArboles, generarEstacionados, MUROS, CAJONES, TIERRA, COSTA, PILARES_META, FARO, SENALES } from './mapa.js';

export function crearMundo() {
  const rej = new Rejilla(16);
  const lotes = generarLotes();
  const puestos = generarPuestos();
  const farolas = generarFarolas();
  const arboles = generarArboles();
  for (const a of arboles) rej.circulo(a.x, a.z, a.r, 4);
  // Autos estacionados: dos círculos a lo largo (como el kart).
  const estacionados = generarEstacionados();
  for (const e of estacionados) for (const s of [-1.1, 1.1]) rej.circulo(e.x + Math.sin(e.h) * s, e.z + Math.cos(e.h) * s, 0.95, 1.4);
  for (const l of lotes) rej.caja((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, (l.x1 - l.x0) / 2, (l.z1 - l.z0) / 2, 0, l.alto);
  for (const m of MUROS) rej.caja(m.x, m.z, m.hx, m.hz, 0, m.alto);
  for (const p of puestos) rej.caja(p.x, p.z, p.hx, p.hz, 0, p.alto);
  for (const c of CAJONES) rej.circulo(c.x, c.z, c.r, 1.4);
  for (const f of farolas) rej.circulo(f.x, f.z, 0.3, 6);
  for (const p of PILARES_META) rej.circulo(p.x, p.z, p.r, 8);
  rej.circulo(FARO.x, FARO.z, FARO.r, 20);
  for (const s of SENALES) rej.circulo(s.x, s.z, 0.25, 2);
  // Baranda de la costa: postes cada 1,2 m (un auto no cabe entre ellos).
  const baranda = [];
  for (const [a, b] of COSTA) {
    const [x0, z0] = TIERRA[a], [x1, z1] = TIERRA[b], L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 1.2);
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
      rej.circulo(x, z, 0.45, 1.1); baranda.push([x, z]);
    }
  }
  // Bordes del mundo (por si acaso: las manzanas ya lo cierran).
  rej.caja(220, -186, 400, 6, 0, 1); rej.caja(220, 282, 400, 6, 0, 1);
  rej.caja(-146, 50, 6, 260, 0, 1); rej.caja(586, 50, 6, 260, 0, 1);
  return { rej, lotes, puestos, farolas, arboles, estacionados, baranda };
}
