// Pruebas sin navegador: geometría, colisiones, rutas y reglas de carrera.
// Uso: node prototipos/furious-karts-3/pruebas/simular.mjs
import { crearMundo } from '../js/mundo.js';
import { Auto, KART } from '../js/auto.js';
import { Carrera, validar } from '../js/carrera.js';
import { crearPiloto } from '../js/piloto.js';
import { CALLES, PLAZAS, SALIDA, META, trazado } from '../js/mapa.js';

const PASO = 1 / 120;
let fallos = 0;
const ok = (c, msg) => { console.log((c ? '  ✔ ' : '  ✘ ') + msg); if (!c) fallos++; };

const mundo = crearMundo();
console.log(`Mundo: ${mundo.lotes.length} manzanas, ${mundo.puestos.length} puestos, ${mundo.rej.n} colisionadores`);

// 1. Ninguna calle tiene obstáculos en su eje (el auto cabe por el centro).
console.log('\nCalles despejadas');
for (const c of CALLES) {
  let tapados = 0;
  for (const m of c.m) if (mundo.rej.empujar(m.x, m.z, KART.radio + 0.2)) tapados++;
  // El callejón tiene cajones a propósito, pero nunca en el eje.
  ok(tapados === 0, `${c.nombre}: ${c.m.length} muestras, ${tapados} con obstáculo en el eje`);
}

// 2. Conectividad: no hay pasadizos accidentales entre manzanas. Relleno por
// inundación en una rejilla de 1 m sobre las celdas donde cabe el auto.
console.log('\nSin atajos accidentales');
const X0 = -140, Z0 = -180, NX = 720, NZ = 456;
const libre = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) libre[j * NX + i] = mundo.rej.empujar(X0 + i + 0.5, Z0 + j + 0.5, KART.radio) ? 0 : 1;
function alcanza(desde, hasta, cortes) {
  const bloq = (x, z) => cortes.some(c => {
    if (c.calle) return CALLES.find(k => k.id === c.calle).m.some((m, idx, arr) => idx >= (c.desde || 0) * arr.length && idx <= (c.hasta ?? 1) * arr.length && Math.hypot(m.x - x, m.z - z) < c.r);
    return x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1;
  });
  const vis = new Uint8Array(NX * NZ), cola = [];
  const meter = (i, j) => { const k = j * NX + i; if (i < 0 || j < 0 || i >= NX || j >= NZ || vis[k] || !libre[k]) return; vis[k] = 1; cola.push(k); };
  const bloqueadas = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (libre[j * NX + i] && bloq(X0 + i + 0.5, Z0 + j + 0.5)) bloqueadas[j * NX + i] = 1;
  for (let k = 0; k < bloqueadas.length; k++) if (bloqueadas[k]) vis[k] = 1;
  meter(Math.floor(desde[0] - X0), Math.floor(desde[1] - Z0));
  while (cola.length) { const k = cola.pop(), i = k % NX, j = (k / NX) | 0; meter(i + 1, j); meter(i - 1, j); meter(i, j + 1); meter(i, j - 1); }
  return !!vis[Math.floor(hasta[1] - Z0) * NX + Math.floor(hasta[0] - X0)] && !bloqueadas[Math.floor(hasta[1] - Z0) * NX + Math.floor(hasta[0] - X0)];
}
const corteAduana = { x0: 280, x1: 320, z0: 25, z1: 95 };   // calle de la Aduana, tras la curva
const corteCallejon = { calle: 'callejon', r: 6, desde: 0.25, hasta: 0.75 };
const corteCostanera = { x0: 140, x1: 220, z0: 230, z1: 280 };
ok(alcanza([SALIDA.x, 0], [440, 171], []), 'de la salida a la meta hay camino');
ok(!alcanza([SALIDA.x, 0], [440, 171], [corteAduana, corteCallejon, corteCostanera]), 'cortando Avenida, Callejón y Costanera no queda otro camino a la meta');
ok(!alcanza([250, 18], [300, 40], [corteCallejon, { calle: 'callejon', r: 6, desde: 0, hasta: 0.25 }]), 'el patio de los puestos solo comunica con el callejón');
ok(!alcanza([SALIDA.x, 0], [230, 55], [corteCallejon, { x0: 130, x1: 175, z0: -7, z1: 7 }]), 'sin la boca del callejón no se llega a M1');
ok(!alcanza([SALIDA.x, 0], [300, 60], [{ x0: 285, x1: 315, z0: -15, z1: 20 }, corteCallejon, { x0: 250, x1: 320, z0: 110, z1: 130 }]), 'a la calle de la Aduana solo se llega por la curva, el callejón o desde la meta en contramano');

function correr(ruta, opciones = {}) {
  const auto = new Auto();
  auto.colocar(SALIDA.x, SALIDA.z, SALIDA.h);
  const car = new Carrera();
  car.correr();
  const piloto = crearPiloto(trazado(ruta), KART, opciones);
  const eventos = [];
  let golpes = 0, maxGolpe = 0;
  for (let k = 0; k < 120 * 120; k++) {
    const g = car.conduce ? auto.paso(PASO, piloto(auto, PASO), mundo.rej) : 0;
    if (g > 4) golpes++;
    maxGolpe = Math.max(maxGolpe, g);
    for (const ev of car.paso(PASO, auto)) eventos.push(ev);
    if (car.fase === 'meta') break;
  }
  return { car, eventos, golpes, maxGolpe, auto };
}

console.log('\nRutas con piloto automático');
const tiempos = {};
for (const ruta of ['avenida', 'costanera', 'mercado', 'faro']) {
  const r = correr(ruta);
  const res = r.car.s.resultado;
  tiempos[ruta] = res?.tiempo;
  ok(res && (res.ruta === ruta), `${ruta}: ${res ? res.tiempo.toFixed(2) + ' s, detectada como «' + res.nombre + '»' : 'NO TERMINÓ (fase ' + r.car.fase + ', en ' + r.auto.x.toFixed(0) + ',' + r.auto.z.toFixed(0) + ')'}; golpes fuertes ${r.golpes}, máx ${r.maxGolpe.toFixed(1)} m/s; controles ${r.car.s.controles.map(c => c.id).join(' ')}`);
}
ok(tiempos.mercado < tiempos.avenida && tiempos.avenida < tiempos.costanera, 'orden esperado: Mercado < Avenida < Costanera');

// Avenida sin frenar: la curva de la Aduana castiga.
console.log('\nAvenida sin respetar la curva');
{
  const r = correr('avenida', { latFrac: 2.2, frenoFrac: 1.4 });
  ok(r.maxGolpe > 8, `entrando pasado a la curva hay choque fuerte (máx ${r.maxGolpe.toFixed(1)} m/s), tiempo ${r.car.s.resultado?.tiempo.toFixed(2) ?? '—'}`);
}

console.log('\nReglas de carrera');
{
  // Meta cruzada sin recorrido: teletransporte cerca del arco.
  const auto = new Auto(); auto.colocar(SALIDA.x, SALIDA.z, SALIDA.h);
  const car = new Carrera(); car.correr();
  for (let k = 0; k < 400; k++) car.paso(PASO, auto); // termina la cuenta
  ok(car.fase === 'carrera', 'tras 3 s de cuenta atrás la carrera está en marcha');
  auto.colocar(META.x - 20, 171, Math.PI / 2);
  let ev = [];
  const piloto = crearPiloto([{ x: META.x - 20, z: 171 }, { x: 480, z: 171 }], KART);
  for (let k = 0; k < 600; k++) { auto.paso(PASO, piloto(auto), mundo.rej); ev.push(...car.paso(PASO, auto)); }
  ok(car.fase === 'carrera' && ev.some(e => e.tipo === 'invalida' && e.motivo === 'salto'), 'teletransportarse y cruzar la meta: no vale, el cronómetro sigue');
  const t1 = car.tiempo; car.paso(PASO, auto);
  ok(car.tiempo > t1, 'el cronómetro sigue corriendo después del cruce inválido');

  // Reiniciar a mitad de carrera.
  car.correr();
  ok(car.fase === 'cuenta' && car.tiempo === 0 && car.s.controles.length === 0 && car.s.traza.length === 0 && !car.s.salto && car.s.resultado === null && car.s.intentosMeta === 0,
    'reiniciar a mitad: fase cuenta, tiempo 0, sin controles, sin traza, sin salto, sin resultado');

  // Validador puro.
  ok(!validar([{ id: 'A1', t: 1 }, { id: 'A2', t: 2 }]).ok, 'sin pasar por la recta final no vale');
  ok(!validar([{ id: 'A2', t: 1 }, { id: 'A1', t: 2 }, { id: 'FINAL', t: 3 }]).ok, 'controles en orden inverso no valen');
  ok(validar([{ id: 'A1', t: 1 }, { id: 'A2', t: 2 }, { id: 'FINAL', t: 3 }]).ruta === 'avenida', 'avenida en orden vale');
  ok(!validar([{ id: 'A1', t: 1 }, { id: 'A2', t: 2 }, { id: 'FINAL', t: 3 }], true).ok, 'con salto no vale');
  ok(validar([{ id: 'C1', t: 1 }, { id: 'F1', t: 2 }, { id: 'A1', t: 3 }, { id: 'A2', t: 4 }, { id: 'FINAL', t: 5 }]).ruta === 'mixta', 'costanera → faro → avenida cuenta como Mixta');

  // Cruzar la meta hacia el oeste no cuenta.
  const a2 = new Auto(); a2.colocar(SALIDA.x, SALIDA.z, SALIDA.h);
  const c2 = new Carrera(); c2.correr(); for (let k = 0; k < 400; k++) c2.paso(PASO, a2);
  c2.s.controles.push({ id: 'A1', t: 1 }, { id: 'A2', t: 2 }, { id: 'FINAL', t: 3 });
  c2.s.prev = { x: META.x + 1, z: 171 }; a2.x = META.x + 0.5; a2.z = 171;
  const e2 = c2.paso(PASO, a2);
  ok(c2.fase === 'carrera' && !e2.length, 'cruzar el arco hacia el oeste no detiene el cronómetro');
}

console.log('\nReiniciar después de terminar');
{
  const r = correr('avenida');
  const car = r.car;
  ok(car.fase === 'meta', 'terminó');
  const tFinal = car.tiempo;
  for (let k = 0; k < 240; k++) { r.auto.paso(PASO, { acel: 1, freno: 0, giro: 0, mano: false }, mundo.rej); car.paso(PASO, r.auto); }
  ok(car.tiempo === tFinal, 'tras la meta el cronómetro queda detenido aunque se siga conduciendo');
  car.correr();
  ok(car.fase === 'cuenta' && car.tiempo === 0 && !car.s.resultado && !car.s.controles.length && !car.s.traza.length, 'reiniciar tras la meta deja todo en cero');
}

console.log(fallos ? `\n${fallos} prueba(s) fallaron` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
