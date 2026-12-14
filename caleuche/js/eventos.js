// Director de tensión, reloj del juego y eventos guionizados.
// Los sustos se reparten con enfriamiento y sin repetirse seguidos; el modo
// terror reducido baja su frecuencia e intensidad.
import * as THREE from 'three';
import { J, emit, on, r, ri, clamp, lerp } from './estado.js';
import { completar, hecho, comenzarCapitulo } from './narrativa.js';
import { puertas, alternarPuerta, puerta_ } from './interacciones.js';
import { visible } from './fisica.js';
import { CASA, MUELLE, FARO, CABINA, IGLESIA, BARCO } from './mapa.js';
import { DIALOGOS } from './textos.js';
import { dibujarEstatica } from './zonas/util.js';
import { dibujarFotoFamilia } from './zonas/casa.js';
import { cascoCaleuche } from './zonas/barco.js';
import { figura, animarFigura, dibujarCara } from './modelos.js';
import { fundir } from './motor.js';

const P = () => J.partida, F = () => J.partida.flags;
const S = () => J.sonido;
const jpos = () => J.jugador.pos;
const dist = (x, z) => Math.hypot(jpos().x - x, jpos().z - z);
const zonaId = () => (J.mundo.zonaActual && J.mundo.zonaActual.id) || '';
const reducido = () => J.ajustes.terrorReducido;
const tocar = (tipo, pos, o) => S() && S().uno(tipo, pos, o);

/* ── director de tensión ──────────────────────────────────────────── */
export const director = {
  tension: 0, objetivo: 0, enfriamiento: 40, ultimo: null, sustos: 0,
  subir(k) { this.tension = clamp(this.tension + k * (reducido() ? 0.6 : 1), 0, 1); },
  cordura(k) { const p = P(); if (p) p.cordura = clamp(p.cordura + k * (reducido() ? 0.6 : 1), 0, 1); },
};
J.director = director;

// relojes por capítulo: el tiempo avanza pero no adelanta a la historia
const RELOJ_MAX = { 1: 51, 2: 56, 3: 73, 4: 85, 5: 90, 6: 91 };
let campanadas = false;
function actualizarReloj(dt) {
  const p = P(); const antes = p.reloj;
  const vel = p.capitulo === 3 ? 1 / 55 : 1 / 40;
  p.reloj = Math.min(RELOJ_MAX[p.capitulo] || 91, p.reloj + dt * vel);
  if (antes < 60 && p.reloj >= 60 && !campanadas) medianoche();
}
function medianoche() {
  campanadas = true;
  const pos = { x: IGLESIA.x, y: 12, z: IGLESIA.z + 8 };
  for (let i = 0; i < 12; i++) tocar('campana', pos, { id: 'grande', retraso: i * 2.2, ref: 10, rolloff: 0.5 });
  emit('subSonido', 'Doce campanadas');
  if (zonaId() === 'cementerio' || zonaId() === 'mausoleo') { emit('logro', 'mala-hora'); emit('mensaje', 'Medianoche. Doce campanadas, y nadie en el campanario.'); director.subir(0.4); }
  else emit('mensaje', 'Es medianoche. La iglesia da las doce.');
}

// sustos ambientales (pequeños, variados, con enfriamiento)
const SUSTOS = [
  { id: 'pasosDetras', ok: () => !J.mundo.interior || true, f: () => { const jg = J.jugador; const fx = Math.sin(jg.yaw), fz = Math.cos(jg.yaw); for (let i = 0; i < 4; i++) tocar('paso', { x: jg.pos.x + fx * (3 - i * 0.3), y: jg.pos.y, z: jg.pos.z + fz * (3 - i * 0.3) }, { suelo: 'madera', fuerza: 0.5, retraso: i * 0.55 }); emit('subSonido', 'Pasos detrás de ti'); } },
  { id: 'golpePared', ok: () => !!J.mundo.interior, f: () => { const jg = J.jugador; tocar('golpe', { x: jg.pos.x + (r() - 0.5) * 6, y: jg.pos.y + 1.5, z: jg.pos.z + (r() - 0.5) * 6 }); emit('subSonido', 'Un golpe en la pared'); } },
  { id: 'susurro', ok: () => true, f: () => { const jg = J.jugador; const a = r() * 6.28; tocar('susurro', { x: jg.pos.x + Math.cos(a) * 1.5, y: jg.pos.y + 1.6, z: jg.pos.z + Math.sin(a) * 1.5 }, { bus: 'voces' }); emit('subSonido', 'Alguien susurra tu nombre'); } },
  { id: 'puertaSola', ok: () => puertaCercana() != null, f: () => { const p = puertaCercana(); tocar('rafaga', { x: p.x, y: 1.5, z: p.z }); setTimeout(() => { if (p.abierta) alternarPuerta(p, true); }, 500); emit('subSonido', 'Una puerta se cierra de golpe'); } },
  { id: 'vidrio', ok: () => !J.mundo.interior && P().capitulo <= 3, f: () => { const jg = J.jugador; const a = r() * 6.28; tocar('vidrio', { x: jg.pos.x + Math.cos(a) * 25, y: 2, z: jg.pos.z + Math.sin(a) * 25 }, { ref: 8 }); emit('subSonido', 'Vidrios rotos a lo lejos'); } },
  { id: 'linterna', ok: () => J.jugador.encendida, f: () => { J.jugador.parpadeo = 1.4; tocar('estatica', null, { vol: 0.4 }); } },
  { id: 'piedras', ok: () => !J.mundo.interior, f: () => { const jg = J.jugador; tocar('piedra', { x: jg.pos.x + (r() - 0.5) * 10, y: 0.2, z: jg.pos.z + (r() - 0.5) * 10 }); emit('subSonido', 'Algo rueda por el ripio'); } },
  { id: 'tictac', ok: () => !!J.mundo.interior, f: () => { tocar('tictac', { x: jpos().x + 1, y: 1.5, z: jpos().z }); } },
  { id: 'musicaLejana', ok: () => P().capitulo >= 2 && P().capitulo <= 4 && !J.mundo.interior, f: () => { if (J.musica) { J.musica.tocar('lejos', { pos: { x: BARCO.x - 60, y: 4, z: BARCO.z - 20 }, vol: 0.6 }); setTimeout(() => J.musica.modo === 'lejos' && !F().barco && J.musica.detener(4), 14000); } emit('subSonido', 'Música de acordeón, muy lejos, desde el mar'); } },
  { id: 'aparicion', ok: () => !J.mundo.interior && P().capitulo >= 2 && P().capitulo <= 4 && J.ia, f: () => J.ia.aparicion() },
  { id: 'respiracion', ok: () => J.jugador.escondido || J.mundo.interior, f: () => { tocar('respiracion', { x: jpos().x + 0.6, y: jpos().y + 1.5, z: jpos().z + 0.6 }, { bus: 'voces' }); emit('subSonido', 'Una respiración, muy cerca'); } },
];
function puertaCercana() {
  const jg = J.jugador; let mejor = null, md = 9;
  for (const p of puertas) {
    if (!p.abierta || p.noSola) continue; const d = Math.hypot(p.x - jg.pos.x, p.z - jg.pos.z); if (d > 8 || d < 1.6) continue;
    if (Math.abs(p.y - jg.pos.y) > 2) continue;
    if (d < md) { md = d; mejor = p; }
  }
  return mejor;
}
function actualizarDirector(dt) {
  const d = director, p = P();
  d.tension = Math.max(0, d.tension - dt * (J.jugador.encendida || !J.mundo.interior ? 0.012 : 0.008));
  // la cordura baja (recuperas el aliento) en lugares con luz
  if (p.cordura > 0) p.cordura = Math.max(0, p.cordura - dt * 0.0012);
  d.enfriamiento -= dt;
  if (J.enDialogo || J.modo !== 'juego') return;
  const ritmo = reducido() ? 1.8 : 1;
  if (d.enfriamiento <= 0) {
    const pool = SUSTOS.filter(s => s.id !== d.ultimo && s.ok());
    if (pool.length && p.capitulo < 6) {
      const s = pool[Math.floor(r() * pool.length)];
      d.ultimo = s.id; d.sustos++; s.f(); d.subir(0.12); d.cordura(0.02);
    }
    d.enfriamiento = (45 + r() * 50) * ritmo - d.tension * 15;
  }
  // efectos de imagen por cordura y tensión
  const e = J.motor.efecto; const c = p.cordura;
  const objRojo = J.ajustes.distorsion ? c * 0.35 + d.tension * 0.15 : 0;
  e.rojo = lerp(e.rojo || 0, objRojo, Math.min(1, dt * 2));
  e.onda = lerp(e.onda || 0, J.ajustes.distorsion ? Math.max(0, c - 0.5) * 0.6 : 0, Math.min(1, dt * 2));
}

/* ── escenas con cámara guionizada ────────────────────────────────── */
export function escena(o) {
  J.modo = 'escena'; J.jugador.bloqueado = true;
  J.escenaCam = o;
  o.t = 0;
  return new Promise(res => { o.fin = () => { J.escenaCam = null; if (J.modo === 'escena') J.modo = 'juego'; J.jugador.bloqueado = false; res(); }; });
}
const _m = new THREE.Vector3();
export function actualizarEscena(dt) {
  const o = J.escenaCam; if (!o) return;
  o.t += dt;
  const k = clamp(o.t / o.seg, 0, 1), s = k * k * (3 - 2 * k);
  const cam = J.camara;
  const a = o.desde, b = o.hasta || o.desde;
  cam.position.set(lerp(a.x, b.x, s), lerp(a.y, b.y, s), lerp(a.z, b.z, s));
  const m1 = o.mirar, m2 = o.mirarHasta || o.mirar;
  _m.set(lerp(m1.x, m2.x, s), lerp(m1.y, m2.y, s), lerp(m1.z, m2.z, s));
  cam.up.set(0, 1, 0); cam.lookAt(_m);
  o.cada && o.cada(dt, k);
  if (o.t >= o.seg && !o.mantener) o.fin();
}

/* ── objetos de escena ────────────────────────────────────────────── */
let barcoLejano = null, mamaEscena = null;
function crearBarcoLejano() {
  // luces del Caleuche a lo lejos, en el mar (sin niebla para que se vean)
  barcoLejano = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffb466, fog: false, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 14; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), m); q.position.set(-6 + i * 0.95, 1.4 + (i % 3 === 0 ? 1.1 : 0), 0); barcoLejano.add(q); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.5), new THREE.MeshBasicMaterial({ color: 0x05080a, fog: false, transparent: true, opacity: 0.85 })); s.position.set(0, 1.3, -0.1); barcoLejano.add(s);
  for (const x of [-3.5, 0.5, 4]) { const mst = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 9), s.material); mst.position.set(x, 6, -0.1); barcoLejano.add(mst); }
  barcoLejano.position.set(-150, 0, 6); barcoLejano.rotation.y = Math.PI / 2; barcoLejano.visible = false;
  barcoLejano.renderOrder = 5;
  J.escena.add(barcoLejano);
  J.mundo.actualizable((dt, t) => { if (barcoLejano.visible) { barcoLejano.position.y = Math.sin(t * 0.6) * 0.3; barcoLejano.children.forEach((q, i) => { if (i < 14) q.material.opacity = 0.65 + Math.sin(t * 3 + i) * 0.2; }); } });
}
function verBarcoLejano(si) { if (barcoLejano) barcoLejano.visible = si; }

/* ── capítulo 1: la casa ──────────────────────────────────────────── */
let telefono = null, tvCasa = 0;
const posTel = () => { const t = J.mundo.casa.telefono; return { x: t[0], y: 1.75, z: t[1] }; };
on('objetivo', id => {
  const p = P();
  if (id === 'leer-carta') { J.mundo.rayo(1.2); emit('logro', 'la-carta'); director.cordura(0.05); }
  if (id === 'linterna' && !F().telLlamo) setTimeout(() => sonarTelefonoCasa(), 9000);
  if (id === 'pieza-tomas') setTimeout(() => { if (P() === p) { tocar('paso', { x: CASA.x - 1, y: 3.2, z: CASA.z + 1 }, { suelo: 'madera', fuerza: 0.6 }); emit('subSonido', 'Pasos en el ático'); } }, 6000);
  if (id === 'luz') { tvCasa = 1; setTimeout(() => { if (S()) J.mundo.casa._tvSon = S().bucle('tele', tvPos(), { vol: 1.4 }); emit('subSonido', 'El televisor del living se enciende solo'); }, 2500); }
  if (id === 'casas') { F().cabinaSuena = true; sonarCabina(); }
  if (id === 'cabina') { F().marinero = true; }
  if (id === 'iglesia') { tocar('puertaCierra', { x: IGLESIA.x, y: 1.5, z: IGLESIA.z + 10 }, { k: 1.4 }); emit('subSonido', 'La puerta de la iglesia se cierra detrás de ti'); }
  if (id === 'campanas') { director.subir(0.2); emit('mensaje', 'Las velas del altar se apagan, una por una. Algo raspa bajo el piso, cerca del altar.'); F().velasAltarApagadas = true; }
  if (id === 'pasadizo') { F().marineroCementerio = true; }
  if (id === 'mausoleo') { director.cordura(0.12); }
  if (id === 'salir-bosque') { verBarcoLejano(false); }
  if (id === 'pasillo') { if (!F().pasilloFallos) emit('logro', 'sin-mirar-atras'); }
});
const tvPos = () => { const m = J.mundo.casa.tvCasa; return { x: m.position.x, y: m.position.y, z: m.position.z }; };
function sonarTelefonoCasa() {
  if (F().telLlamo || F().apagon) return;
  F().telLlamo = true;
  telefono = S() ? S().bucle('telefono', posTel(), { vol: 1.2 }) : null;
  F().telSuena = true; emit('subSonido', 'Suena el teléfono del pasillo');
  setTimeout(() => { if (F().telSuena) { F().telSuena = false; telefono && telefono.parar(); emit('mensaje', 'El teléfono dejó de sonar.'); } }, 45000);
}
on('telefonoCasa', () => {
  if (F().telSuena) {
    F().telSuena = false; telefono && telefono.parar(); director.subir(0.2); director.cordura(0.05);
    emit('dialogo', { lineas: ['(Estática. Lluvia del otro lado de la línea, como si llamaran desde afuera.)', 'VOZ: ...Mati. Soy yo.', 'VOZ: Si golpean la puerta, no abras. Aunque sea la mamá. Aunque sea yo.', '(Cuelgan.)'], voz: 'tomas', pos: posTel() });
  } else emit('mensaje', F().apagon ? 'El teléfono está muerto. Ni tono.' : 'Tono de marcar. Nadie a quien llamar a esta hora.');
});
on('apagon', () => {
  if (F().apagon) return;
  F().apagon = true; director.subir(0.35);
  J.mundo.rayo(1.3);
  emit('mensaje', 'Un estallido en el living. Se cortó la luz en toda la casa.');
  setTimeout(() => emit('mensaje', 'El tablero eléctrico está en la bodega, al fondo del patio.'), 3500);
  // golpes en la puerta de entrada
  setTimeout(() => {
    if (!P() || F().luz) return;
    const p = puerta_('casa-frente'); const pos = p ? { x: p.x, y: 1.4, z: p.z } : null;
    for (let i = 0; i < 3; i++) tocar('golpe', pos, { retraso: i * 0.6, ref: 4 });
    setTimeout(() => emit('dialogo', { lineas: ['VOZ (detrás de la puerta): Mati... ábreme. Hace frío.'], voz: 'tomas', pos }), 2200);
    director.subir(0.3);
  }, 22000);
});
on('luzVuelve', () => { director.tension *= 0.5; });

// escena de la ventana: la mamá sale bajo la lluvia siguiendo la música
on('escenaVentana', async () => {
  if (hecho('ventana')) return;
  const [vx, vz] = [CASA.x - 5, CASA.z - 3.6];
  if (!mamaEscena) { mamaEscena = figura('mujer', { color: '#2a3040', colorPiel: 0xb4aca0 }); J.escena.add(mamaEscena); }
  const m = mamaEscena; m.visible = true; m.position.set(9.2, 0, 28.5); m.rotation.y = -Math.PI / 2;
  verBarcoLejano(true);
  if (J.musica) J.musica.tocar('lejos', { pos: { x: -150, y: 4, z: 6 }, vol: 1.3 });
  if (J.mundo.casa._tvSon) { J.mundo.casa._tvSon.parar(); J.mundo.casa._tvSon = null; }
  tvCasa = 0;
  const jy = J.jugador.pos.y + 1.6;
  emit('dialogo', { lineas: ['(Una figura cruza la calle, sin paraguas, en camisa de dormir.)', 'MATÍAS: ¿Mamá...?', '(No se da vuelta. Camina hacia el mar, hacia una música que no debería oírse con esta lluvia.)'] });
  await escena({ desde: { x: vx - 0.45, y: jy, z: vz }, mirar: { x: 4, y: 1.2, z: 27 }, mirarHasta: { x: -40, y: 1.8, z: 12 }, seg: 13,
    cada: (dt, k) => { m.position.x -= dt * 1.25; m.position.z -= dt * 0.42; animarFigura(m, 'caminar', J.tiempo, 0.8); if (k > 0.45 && !F()._rayoV) { F()._rayoV = true; J.mundo.rayo(1.4); } } });
  delete F()._rayoV;
  m.visible = false;
  F().apagonFinal = true;
  completar('ventana');
  emit('mensaje', 'La puerta de entrada quedó abierta. Hay que ir tras ella.');
  if (J.musica) setTimeout(() => J.musica.detener(6), 4000);
  setTimeout(() => verBarcoLejano(false), 20000);
});
// tele del living con estática
function actualizarTv(dt, t) {
  const m = J.mundo.casa && J.mundo.casa.tvCasa; if (!m) return;
  if (tvCasa && !F().apagonFinal) { if ((t * 12 | 0) % 2 === 0) dibujarEstatica(m.userData.tex, 0.9); }
  else if (m.userData.encendida !== false && !tvCasa) { const x = m.userData.tex.userData.ctx; x.fillStyle = '#000'; x.fillRect(0, 0, 48, 36); m.userData.tex.needsUpdate = true; m.userData.encendida = false; }
  if (tvCasa) m.userData.encendida = true;
}

/* ── capítulo 2: el pueblo ────────────────────────────────────────── */
let cabinaSon = null;
function sonarCabina() {
  if (cabinaSon || hecho('cabina')) return;
  emit('mensaje', 'A lo lejos, en la esquina del almacén, suena el teléfono público.');
  cabinaSon = S() ? S().bucle('telefono', { x: CABINA.x, y: 1.6, z: CABINA.z }, { vol: 1.6, ref: 4 }) : { parar() {} };
}
on('contestarCabina', () => { cabinaSon && cabinaSon.parar(); cabinaSon = null; director.subir(0.15); });
const RESPUESTAS = [
  () => { emit('mensaje', 'Silencio. Después, desde adentro, alguien golpea tres veces. Igual que tú.'); },
  () => { emit('dialogo', { lineas: ['VOZ (adentro): No abras, Matías. Nosotros no abrimos.'], voz: 'hombre' }); },
  () => { emit('mensaje', 'Una cortina se mueve en la ventana del segundo piso. Nadie se asoma.'); director.subir(0.08); },
  () => { tocar('susurro', null, { bus: 'voces' }); emit('dialogo', { lineas: ['NIÑA (adentro, riéndose): ¡Ya empezó la fiesta! ¿No escuchas?'], voz: 'nino' }); },
  () => { emit('mensaje', 'Nada. La lluvia escurre por la puerta. En el barro, huellas de pies descalzos que bajan hacia el mar.'); },
];
on('golpearPuerta', o => {
  const p = P(); p.golpes = (p.golpes || 0) + 1;
  setTimeout(() => RESPUESTAS[(p.golpes + p.semilla) % RESPUESTAS.length](), 900);
});
on('casaRevisada', () => { const n = Object.keys(P().casas).length; if (n >= 4) emit('logro', 'pueblo-fantasma'); director.cordura(0.03); });
on('televisorOyarzun', () => {
  if (F().tvOyarzun) return; F().tvOyarzun = true; director.subir(0.15);
  emit('dialogo', { lineas: ['(Entre la estática, el noticiero de una noche de 1991.)', 'LOCUTORA: ...la familia Barría pide a quien haya visto a su hijo...', 'LOCUTORA: ...Matías. Matías Barría. Matías. Matías...', '(La imagen se congela en una foto tuya. Tienes veinte años.)'], voz: 'mama' });
});

/* ── capítulo 3 ───────────────────────────────────────────────────── */
on('entrarCementerio', () => { tocar('campana', { x: IGLESIA.x, y: 12, z: IGLESIA.z + 8 }, { id: 'chica', ref: 10 }); emit('subSonido', 'Una campana suena una sola vez'); director.subir(0.15); });
// santos que giran la cabeza cuando no los miras
function actualizarSantos(dt) {
  const s = J.mundo.iglesia && J.mundo.iglesia.santos; if (!s || P().capitulo < 3 || zonaId() !== 'iglesia') return;
  const jg = J.jugador; const fx = -Math.sin(jg.yaw), fz = -Math.cos(jg.yaw);
  for (const santo of s) {
    const dx = santo.position.x - jg.pos.x, dz = santo.position.z - jg.pos.z, d = Math.hypot(dx, dz) || 1;
    const mirando = (dx * fx + dz * fz) / d > 0.6;
    const P_ = santo.userData.p; if (!P_) continue;
    if (!mirando) { const obj = Math.atan2(-dx, -dz) - santo.rotation.y; P_.cuello.rotation.y = clamp(obj, -1.2, 1.2); if (!santo.userData.giro) { santo.userData.giro = true; tocar('piedra', { x: santo.position.x, y: 1.6, z: santo.position.z }, { vol: 0.3 }); director.cordura(0.02); } }
  }
}

/* ── capítulo 4: el bosque ────────────────────────────────────────── */
on('mujerCollar', () => { director.cordura(-0.15); emit('mensaje', 'La mujer sonríe. Por un segundo el bosque deja de crujir.'); });
on('bosqueEtapa', n => { director.subir(0.1); if (n >= 1) tocar('rafaga', null, { bus: 'ambiente' }); });
on('ofrenda', () => { director.cordura(-0.1); emit('mensaje', 'La vela prende sola. Alguien, muy cerca, suspira aliviado.'); });

/* ── capítulo 5 ───────────────────────────────────────────────────── */
on('pasarela', () => {
  tocar('golpeSeco', { x: jpos().x, y: jpos().y, z: jpos().z }, { vol: 1.2 }); tocar('rafaga', null, {});
  J.motor.efecto.flash = 0.05; J.jugador.vel.y = -1.5;
  emit('mensaje', 'Una tabla se quiebra bajo tu pie. Abajo, el mar negro golpea los pilotes.');
  director.subir(0.25);
});
on('radioRuiz', () => emit('dialogo', { lineas: ['(Antes de apagarse, la radio dice con tu voz:)', 'MATÍAS: Me llamo Matías Barría. Vine a la fiesta.'], voz: 'matias', radio: true }));
on('espejo', o => {
  director.cordura(0.06);
  if (J.ajustes.terrorReducido) { emit('mensaje', 'En el espejo, detrás de ti, por un instante, la puerta está abierta.'); return; }
  J.motor.efecto.flash = J.ajustes.reducirDestellos ? 0.05 : 0.3; tocar('golpeSeco', null, { vol: 0.9 });
  emit('mensaje', o && o.donde === 'ruiz' ? 'Tu reflejo tarda un segundo en moverse. Lleva la chaqueta de Tomás.' : 'Detrás de tu reflejo, alguien mojado. Te das vuelta: nadie.');
});
on('barcoAtraca', () => {
  J.mundo.rayo(1.5); director.subir(0.5);
  if (J.musica) J.musica.tocar('lejos', { pos: { x: BARCO.x, y: 5, z: BARCO.z }, vol: 1.6, deg: J.musica.deg });
  emit('dialogo', { lineas: ['(La niebla se abre. Un velero enorme, iluminado de proa a popa, sin una sola persona en cubierta.)', '(Del casco sale música. La misma del casete. La misma del cumpleaños.)'] });
  F().gaviotas = true;
});
on('entrarSalon', () => {
  F().musicaLenta = true; director.subir(0.3);
  emit('mensaje', 'Todos los invitados se dan vuelta a mirarte. Después siguen bailando, más lento.');
  if (J.musica) J.musica.tocar('cerca', { vol: 1 });
  setTimeout(() => { if (F()) F().musicaLenta = false; }, 6000);
  const b = J.mundo.barco; if (b) b.invitados.forEach(f => { const P_ = f.userData.p; if (P_) P_.cuello.rotation.y = Math.atan2(jpos().x - f.position.x, jpos().z - f.position.z) - f.rotation.y; });
});
on('brindis', si => {
  if (si) { director.cordura(0.3); J.motor.efecto.onda = 0.6; F().musicaLenta = true; }
});
let vozPasillo = 0;
on('pasilloInicio', () => { vozPasillo = 6; if (J.musica) J.musica.tocar('cerca', { vol: 0.5 }); });
const LLAMADOS = ['MAMÁ: Mati... date vuelta, mijo.', 'TOMÁS: ¡Mati! ¡Estoy aquí atrás!', 'MAMÁ: No me dejes sola otra vez.', 'TOMÁS: Mírame aunque sea una vez.', 'PAPÁ: Hijo. Perdóname. Mírame.'];
function actualizarPasillo(dt) {
  if (zonaId() !== 'pasillo') return;
  vozPasillo -= dt;
  if (vozPasillo <= 0 && !J.enDialogo) {
    vozPasillo = 7 + r() * 5;
    const l = LLAMADOS[ri(0, LLAMADOS.length - 1)];
    const jg = J.jugador; const pos = { x: jg.pos.x + Math.sin(jg.yaw) * 4, y: jg.pos.y + 1.6, z: jg.pos.z + Math.cos(jg.yaw) * 4 };
    emit('dialogo', { lineas: [l], pos });
  }
}
on('pasilloMirasteAtras', () => { tocar('golpeSeco', null, {}); director.subir(0.2); });
on('tomasEncontrado', () => { if (J.musica) J.musica.detener(2); });
on('capitulo', n => {
  if (n === 2) { director.tension = 0.2; F().salioCasa = true; emit('mensaje', 'Afuera llueve de lado. El pueblo está completamente a oscuras.'); }
  if (n === 4) { if (J.musica) J.musica.tocar('lejos', { pos: { x: 140, y: 4, z: -110 }, vol: 0.5 }); }
  if (n === 6) { if (J.musica) J.musica.detener(3); }
});

/* ── atrapado ─────────────────────────────────────────────────────── */
let atrapando = false;
export async function atrapado(quien) {
  if (atrapando) return; atrapando = true;
  const p = P(); p.muertes = (p.muertes || 0) + 1; F().fueAtrapado = true;
  J.modo = 'escena'; J.jugador.bloqueado = true;
  tocar('grito', null, { bus: 'voces', vol: J.ajustes.terrorReducido ? 0.4 : 1 });
  J.motor.efecto.flash = J.ajustes.reducirDestellos ? 0.1 : 0.5;
  emit('atrapado', quien);
  await fundir(1, 0.5);
  import('./guardado.js').then(g => g.sumar('muertes'));
  J.jugador.colocar(p.punto);
  J.jugador.bloqueado = false; J.modo = 'juego';
  director.tension = 0.2;
  emit('reaparecer', quien);
  setTimeout(() => emit('mensaje', quien === 'invitados' ? 'Te sacaron a bailar. Cuando abres los ojos estás otra vez en la cubierta.' : 'Despiertas empapado, como si te hubieran sacado del mar.'), 600);
  await fundir(0, 1.2);
  atrapando = false;
}

/* ── foto de la pared que cambia ──────────────────────────────────── */
let nivelFoto = 0;
function actualizarFotoPared() {
  const t = J.mundo.casa && J.mundo.casa.fotoPared; if (!t) return;
  const n = P().cordura > 0.5 ? 2 : P().capitulo >= 2 ? 1 : 0;
  if (n !== nivelFoto) { nivelFoto = n; dibujarFotoFamilia(t.userData.ctx, 32, 24, n); t.needsUpdate = true; }
}

/* ── disparadores propios ─────────────────────────────────────────── */
export function iniciarEventos() {
  crearBarcoLejano();
  const m = J.mundo;
  // salir de la casa tras la mamá
  m.disparador({ id: 'salir-casa', x0: -60, x1: 10.6, z0: -140, z1: 80, y0: -1, y1: 2.5, cond: () => P().capitulo === 1 && hecho('ventana') && !hecho('salir') && !J.mundo.interior, entrar: () => completar('salir') });
  // focos del auto
  m.disparador({ id: 'focos-auto', x0: -1, x1: 6, z0: 12, z1: 20, cond: () => P().capitulo >= 2 && !F().focosVistos, entrar: () => {
    F().focosVistos = true; F().focosAuto = true;
    const b = S() && S().bucle('motor', { x: 3, y: 0.7, z: 16 }, { vol: 0.8 });
    emit('subSonido', 'Un motor arranca solo'); director.subir(0.25);
    setTimeout(() => { F().focosAuto = false; b && b.parar(); emit('mensaje', 'Los focos se apagan. Nadie al volante. La llave no está puesta.'); }, 4500);
  } });
  // la animita se apaga cuando pasas
  m.disparador({ id: 'animita', x0: -9, x1: 1, z0: -44, z1: -36, cond: () => P().capitulo >= 2 && !F().animitaApagada, entrar: () => { setTimeout(() => { F().animitaApagada = true; tocar('susurro', { x: -4.8, y: 1.3, z: -40 }, { bus: 'voces' }); emit('subSonido', 'Las velas de la animita se apagan juntas'); director.subir(0.15); }, 1200); } });
  // farol que revive un segundo
  m.disparador({ id: 'farol-vive', x0: -4, x1: 4, z0: 4, z1: 8, cond: () => P().capitulo === 2 && !F().farolVivo, entrar: () => { F().farolVivo = true; J.mundo.rayo(0.6); emit('mensaje', 'Un farol se enciende un instante sobre tu cabeza. Debajo, en el charco, tu reflejo no tiene linterna.'); director.cordura(0.05); } });
  // en el muelle, la bitácora del faro y gaviotas que no deberían volar de noche
  m.disparador({ id: 'faro-cerca', x0: FARO.x - 6, x1: FARO.x + 6, z0: FARO.z - 6, z1: FARO.z + 6, una: true, cond: () => P().capitulo >= 5, entrar: () => { tocar('gaviota', { x: FARO.x, y: 8, z: FARO.z }); emit('subSonido', 'Gaviotas en la oscuridad'); } });
  void MUELLE;
  J.mundo.actualizable((dt, t) => { if (P()) actualizarTv(dt, t); });
}

export function actualizarEventos(dt) {
  const p = P(); if (!p || !J.jugador) return;
  if (J.modo === 'juego' || J.modo === 'escena') actualizarEscena(dt);
  if (J.modo !== 'juego') return;
  p.segundos += dt;
  actualizarReloj(dt);
  actualizarDirector(dt);
  actualizarSantos(dt);
  actualizarPasillo(dt);
  actualizarFotoPared();
}
on('cargarPartida', () => { campanadas = P().reloj >= 60; nivelFoto = -1; tvCasa = hecho('luz') && !hecho('ventana') ? 1 : 0; if (hecho('casas') && !hecho('cabina')) { F().cabinaSuena = true; sonarCabina(); } if (cabinaSon && hecho('cabina')) { cabinaSon.parar(); cabinaSon = null; } });
on('salirPartida', () => { if (cabinaSon) { cabinaSon.parar(); cabinaSon = null; } if (telefono) { telefono.parar(); telefono = null; } if (J.mundo.casa && J.mundo.casa._tvSon) { J.mundo.casa._tvSon.parar(); J.mundo.casa._tvSon = null; } verBarcoLejano(false); J.escenaCam = null; });
void comenzarCapitulo; void visible; void cascoCaleuche; void dibujarCara; void DIALOGOS;
