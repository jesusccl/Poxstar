// 07–08 · Palafitos (pasarela a 1,8 m, casas Andrade y Ruiz), muelle largo
// con caseta y botes, y faro con su luz giratoria.
import * as THREE from 'three';
import { J, emit, on, r } from '../estado.js';
import { Constructor, M, casa, mueble, exterior } from '../modelos.js';
import { mat, matBrillo, letrero, matVentana, lienzoTex } from '../texturas.js';
import { caja, quitarGrupo } from '../fisica.js';
import { COSTA, MUELLE, FARO, PALAFITOS } from '../mapa.js';
import { puertaL, itL, rectL, vela, ampolleta, leerDoc, mundoL } from './util.js';
import { completar, hecho } from '../narrativa.js';
import { puerta_ } from '../interacciones.js';

const F = () => (J.partida ? J.partida.flags : {});
const cap = () => (J.partida ? J.partida.capitulo : 1);

// escalones simples (de x0 a x1 a lo largo de x, subiendo de y0 a y1)
function escalera(b, x0, x1, z, ancho, y0, y1, m = M.tablasGris) {
  const n = Math.max(2, Math.ceil((y1 - y0) / 0.32)), paso = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const h = y0 + (y1 - y0) * (i + 1) / n; b.caja(m, x0 + paso * (i + 0.5), h / 2 + y0 / 2, z, Math.abs(paso), h - y0, ancho, { fis: { suelo: 'madera' } }); }
}

export function construirCosta(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'costa';
  const b = new Constructor(grupo, 'costa');
  const yP = PALAFITOS.y, yM = MUELLE.y;
  const el = mundo.costa = {};

  /* ── palafitos ───────────────────────────────────────────────── */
  const pz = PALAFITOS.z;
  escalera(b, COSTA - 2.6, COSTA - 5.4, pz, 3, 0, yP);
  b.caja(M.tablasGris, -52, yP - 0.1, pz, 28, 0.2, 2.6, { fis: { suelo: 'madera' } }); // pasarela x -38..-66
  for (let x = -39; x > -66; x -= 2.5) for (const s of [-1, 1]) { b.cil(M.madera, x, yP / 2 - 1.2, pz + s * 1.2, 0.1, 0.12, yP + 2.4, 5); }
  // barandas (con huecos frente a las casas)
  const huecos = [[-47, -45, -1], [-57, -55, 1], [-65, -63, -1]];
  for (const s of [-1, 1]) {
    let x = -38;
    const hs = huecos.filter(h => h[2] === s).sort((a, c) => c[1] - a[1]);
    const tramos = []; for (const h of hs) { tramos.push([x, h[1]]); x = h[0]; } tramos.push([x, -66]);
    for (const [xa, xb] of tramos) { b.caja(M.madera, (xa + xb) / 2, yP + 0.95, pz + s * 1.25, Math.abs(xb - xa), 0.06, 0.06, { col: false }); b.colision((xa + xb) / 2, yP + 0.5, pz + s * 1.3, Math.abs(xb - xa), 1.0, 0.12); for (let k = xa; k > xb; k -= 1.5) b.caja(M.madera, k, yP + 0.5, pz + s * 1.25, 0.06, 1.0, 0.06, { col: false }); }
  }
  b.colision(-66.1, yP + 0.5, pz, 0.2, 1.0, 2.6);
  b.plano(mat(letrero(['PASAJE LOS PALAFITOS'], { w: 160, h: 24, fondo: '#3a5a6a', color: '#e8e0c8', tam: 12 })), -38.2, yP + 1.8, pz + 1.3, 1.6, 0.25, { ajustar: true, ry: Math.PI / 2 });
  // casas sobre pilotes
  const casasP = [
    { id: 'andrade', x: -46, z: pz - 6.5, rot: 0, tej: M.tejAzul, luz: true },
    { id: 'ruiz', x: -56, z: pz + 6.5, rot: 180, tej: M.tejAmarilla, luz: false },
    { id: 'cerrada', x: -64, z: pz - 6.5, rot: 0, tej: M.tejRoja, luz: false },
  ];
  for (const c of casasP) {
    b.local(c.x, c.z, c.rot, () => {
      const v = matVentana(c.luz, c.id.length + 3);
      casa(b, { ancho: 6, fondo: 5, alto: 2.5, tej: c.tej, altoTecho: 1.6, puertaX: 0, luz: v, pared: c.id === 'andrade' ? M.papelVerde : M.papel, ventanasFrente: [], ventanasFrente2: [], ventanasIzq: [0], ventanasDer: [0], ventanasAtras: [0], chimenea: c.id !== 'cerrada' });
      for (const [a, z] of [[-2.8, -2.3], [2.8, -2.3], [-2.8, 2.3], [2.8, 2.3], [0, 0]]) b.cil(M.madera, a, -1.3, z, 0.13, 0.15, 2.9, 5);
      b.caja(M.tablasGris, 0, 0.25, 3.4, 1.6, 0.2, 2.0, { fis: { suelo: 'madera' } }); // puentecito a la pasarela
      if (c.id === 'cerrada') { b.caja(M.tablasOscuras, 0, 0.35 + 1.05, 2.5 - 0.09, 1.0, 2.1, 0.06); itL(b, 0, 1.4, 2.6, { id: 'golpear-palafito', texto: 'Golpear la puerta', usar: () => { emit('sonido', { tipo: 'golpe', x: c.x, y: yP + 1.4, z: c.z }); emit('golpearPuerta', { i: 'palafito', x: c.x, z: c.z }); } }); return; }
      puertaL(b, grupo, 'palafito-' + c.id, -0.5, 2.5 - 0.09, 'x', { color: c.id === 'andrade' ? '#3a4a5a' : '#6a5a2a' });
      mundo.zona({ id: 'palafito-' + c.id, nombre: 'Palafito ' + c.id, ...rectL(b, -3, 3, -2.5, 2.5), interior: true, techo: 'zinc', suelo: 'madera', y0: yP - 1, y1: yP + 3, prioridad: 2 });
      const y = 0.35;
      if (c.id === 'andrade') {
        mueble.mesa(b, -1.2, y, -1.0, 1.1, 0.7); mueble.silla(b, -1.2, y, -0.3, Math.PI);
        mueble.cama(b, 1.9, y, -1.2, -Math.PI / 2, M.telaAzul);
        mueble.estufaLena(b, -2.4, y, 1.4);
        exterior.red(b, 2.85, y + 1.4, 1.0, -Math.PI / 2, 1.6, 1.2);
        b.caja(M.papel, -1.4, y + 0.8, -1.1, 0.22, 0.01, 0.3, { col: false });
        b.caja(M.telaCrema, -0.9, y + 0.8, -0.9, 0.24, 0.01, 0.16, { col: false });
        vela(b, grupo, -1.6, y + 0.78, -1.25);
        itL(b, -1.4, y + 0.85, -1.1, { id: 'carta-andrade', texto: 'Leer la carta', usar: () => { J.inv.doc('carta-andrade', true); completar('palafitos'); } });
        itL(b, -0.9, y + 0.85, -0.9, { id: 'invitacion', texto: 'Tomar el sobre', cond: () => !J.inv.tiene('invitacion'), usar: () => { J.inv.dar('invitacion', 1); J.inv.doc('invitacion', true); completar('palafitos'); emit('invitacion'); } });
      } else {
        mueble.cama(b, -1.8, y, 0.4, Math.PI / 2, M.telaRoja);
        mueble.mesa(b, 1.6, y, 1.2, 1.0, 0.7);
        mueble.radio(b, 1.6, y + 0.79, 1.3, Math.PI);
        mueble.armario(b, 2.4, y, -1.6, -Math.PI / 2);
        mueble.lavamanos(b, -2.5, y, -1.8, Math.PI / 2);
        itL(b, 1.6, y + 0.95, 1.3, { id: 'radio-ruiz', texto: 'Apagar la radio', cond: () => !F().radioRuiz, usar: () => { F().radioRuiz = true; emit('radioRuiz'); emit('mensaje', 'La perilla no gira. La música sigue igual, aunque la radio no tiene pilas.'); } });
        itL(b, 2.2, y + 1.1, -1.6, { id: 'pila-ruiz', texto: 'Revisar el armario', cond: () => !F().pilaRuiz, usar: () => { F().pilaRuiz = true; J.inv.dar('pila', 1); emit('mensaje', 'Ropa de niño, doblada. Una pila y un dibujo: un barco amarillo con muchas ventanas.'); } });
        itL(b, -2.5, y + 1.45, -1.8, { id: 'espejo-ruiz', texto: 'Mirarse al espejo', usar: () => emit('espejo', { donde: 'ruiz' }) });
      }
    }, yP - 0.35);
  }
  mundo.zona({ id: 'palafitos', nombre: 'Palafitos', x0: -68, x1: -36, z0: pz - 10, z1: pz + 10, suelo: 'madera', y0: 0.5, y1: 6 });
  mundo.disparador({ id: 'pasarela', x0: -50, x1: -40, z0: pz - 1.3, z1: pz + 1.3, cond: () => cap() >= 5, una: true, entrar: () => emit('pasarela') });

  /* ── muelle ──────────────────────────────────────────────────── */
  const mz = MUELLE.z, x0 = COSTA - 2.6, x1 = MUELLE.x1;
  escalera(b, x0, x0 - 3.2, mz, 4, 0, yM);
  const largo = Math.abs(x1 - (x0 - 3.2));
  b.caja(M.tablasGris, (x0 - 3.2 + x1) / 2, yM - 0.1, mz, largo, 0.2, 4, { fis: { suelo: 'madera' } });
  for (let x = x0 - 4; x > x1; x -= 3) for (const s of [-1, 1]) b.cil(M.madera, x, yM / 2 - 1.4, mz + s * 1.9, 0.14, 0.16, yM + 2.8, 5);
  // barandas bajas y bitas
  for (const s of [-1, 1]) {
    b.caja(M.madera, (x0 - 3.2 + x1) / 2, yM + 0.85, mz + s * 2.0, largo, 0.08, 0.08, { col: false });
    for (let x = x0 - 4; x > x1; x -= 2) b.caja(M.madera, x, yM + 0.45, mz + s * 2.0, 0.08, 0.9, 0.08, { col: false });
  }
  b.colision((x0 - 3.2 + x1) / 2, yM + 0.5, mz - 2.05, largo, 1.0, 0.14);
  // la baranda sur tiene un hueco hacia el faro (x -88..-86) y el lado norte hacia el barco al final
  b.colision((x0 - 3.2 - 86) / 2, yM + 0.5, mz + 2.05, Math.abs(-86 - (x0 - 3.2)), 1.0, 0.14);
  b.colision((-88 + x1) / 2, yM + 0.5, mz + 2.05, Math.abs(x1 + 88), 1.0, 0.14);
  b.colision(x1 - 0.1, yM + 0.5, mz - 1.2, 0.2, 1.0, 1.6); // extremo (con hueco para la pasarela del barco en z -18.5..-16.5)
  for (let x = x0 - 6; x > x1; x -= 9) b.cil(M.metal, x, yM + 0.25, mz - 1.7, 0.12, 0.14, 0.5, 6, { col: true });
  // cajones, redes, boyas
  for (const [x, s] of [[-44, -1], [-45, -1], [-58, 1], [-72, -1], [-80, 1]]) mueble.caja(b, x, yM, mz + s * 1.3, 0.6, M.tablas);
  exterior.red(b, -70, yM + 0.9, mz - 1.95, 0, 2.4, 0.9);
  // caseta del cuidador
  b.local(-62, mz - 3.6, 0, () => {
    b.caja(M.tablasGris, 0, yM - 0.1, 0, 3.2, 0.2, 3, { fis: { suelo: 'madera' } });
    b.caja(M.tejGris, 0, yM + 1.2, -1.45, 3.2, 2.4, 0.1); b.caja(M.tejGris, -1.55, yM + 1.2, 0, 0.1, 2.4, 3); b.caja(M.tejGris, 1.55, yM + 1.2, 0, 0.1, 2.4, 3);
    b.caja(M.tejGris, -1.0, yM + 1.2, 1.45, 1.2, 2.4, 0.1); b.caja(M.tejGris, 1.0, yM + 1.2, 1.45, 1.2, 2.4, 0.1);
    b.caja(M.zinc, 0, yM + 2.5, 0, 3.6, 0.06, 3.4, { col: false, rx: 0.1 });
    for (const a of [-1.3, 1.3]) b.cil(M.madera, a, -0.6, 0, 0.1, 0.1, 3.6, 5);
    mueble.mesa(b, 0.6, yM, -0.9, 1.0, 0.6);
    mueble.silla(b, -0.2, yM, -0.9, Math.PI / 2);
    b.caja(M.papel, 0.5, yM + 0.79, -0.9, 0.3, 0.02, 0.22, { col: false });
  });
  b.caja(M.tablasGris, -62, yM - 0.1, mz - 2.05, 1.2, 0.2, 0.3, { fis: { suelo: 'madera' } });
  itL(b, -61.5, yM + 0.85, mz - 4.5, { id: 'caseta-bitacora', texto: 'Leer el cuaderno de turnos', usar: () => emit('mensaje', 'Turnos del muelle. La última anotación: «23:50 — Llegan los botes de los Cárcamo y los Mansilla vacíos. Las redes, llenas.»') });
  mundo.zona({ id: 'caseta', nombre: 'Caseta del muelle', x0: -63.5, x1: -60.5, z0: mz - 5.1, z1: mz - 2.1, interior: true, techo: 'zinc', suelo: 'madera', y0: 0.5, y1: 4, prioridad: 2 });
  // faroles del muelle (se apagan con el apagón; en el cap. 5 los prende el barco)
  for (const x of [-46, -64, -82]) {
    b.cil(M.madera, x, yM + 1.6, mz + 1.9, 0.07, 0.09, 3.2, 5, { col: true });
    ampolleta(b, grupo, x, yM + 3.0, mz + 1.6, () => !F().apagon || cap() >= 5, { color: 0xffb070, intensidad: 1.8, dist: 10, parpadeo: 0.1 });
  }
  // botes amarrados
  exterior.bote(b, -52, -0.6, mz + 4.5, Math.PI / 2 + 0.1, M.tablasVerdes, 'ELENA');
  exterior.bote(b, -74, -0.6, mz - 4.6, Math.PI / 2 - 0.1, M.tejRoja, 'SANTA ROSA');
  exterior.bote(b, -40, -0.7, mz + 4.2, Math.PI / 2, M.tejAzul, null);
  mundo.zona({ id: 'muelle', nombre: 'Muelle', x0: x1 - 1, x1: x0, z0: mz - 2.2, z1: mz + 2.2, suelo: 'madera', y0: 0.6, y1: 6 });
  mundo.disparador({ id: 'muelle-medio', x0: -70, x1: -58, z0: mz - 2.2, z1: mz + 2.2, cond: () => cap() >= 5, una: true, entrar: () => { completar('muelle'); emit('llegaBarco'); } });

  /* ── faro ────────────────────────────────────────────────────── */
  b.caja(M.tablasGris, -87, yM - 0.1, mz + 3.0, 2.2, 0.2, 2.2, { fis: { suelo: 'madera' } }); // pasarela al faro
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; b.caja(M.piedraOsc, FARO.x + Math.cos(a) * 3.6, 0.2, FARO.z + Math.sin(a) * 3.6, 2.4, 2.4, 2.0, { ry: a, col: false }); }
  b.cil(M.piedraOsc, FARO.x, 0.1, FARO.z, 3.4, 3.8, 2.2, 9, { col: false });
  b.caja(M.piedraOsc, FARO.x, yM / 2, FARO.z, 4.6, yM, 4.6, { fis: { suelo: 'piedra' } });
  b.cil(M.enlucidoBlanco, FARO.x, yM + 5.5, FARO.z, 1.6, 2.2, 11, 10);
  for (let i = 0; i < 3; i++) b.cil(M.metalRojo, FARO.x, yM + 2.5 + i * 3.4, FARO.z, 2.21 - i * 0.18, 2.24 - i * 0.18, 0.7, 10);
  b.cil(M.metal, FARO.x, yM + 11.1, FARO.z, 2.0, 2.0, 0.2, 10);
  b.cil(M.vidrio, FARO.x, yM + 11.9, FARO.z, 1.1, 1.1, 1.4, 10);
  b.cono(M.metalRojo, FARO.x, yM + 13.1, FARO.z, 1.4, 1.2, 10);
  b.caja(M.tablasOscuras, FARO.x, yM + 1.05, FARO.z + 2.12, 1.0, 2.1, 0.12, { col: false }); // puerta
  // linterna giratoria
  const haz = new THREE.Group(); haz.position.set(FARO.x, yM + 11.9, FARO.z); grupo.add(haz);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), matBrillo(null, { color: 0xfff4d0, niebla: false })); haz.add(lamp);
  const conoG = new THREE.ConeGeometry(4, 60, 10, 1, true).rotateZ(Math.PI / 2).translate(30, 0, 0);
  const gradTex = lienzoTex(4, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.75, 'rgba(110,104,80,1)'); g.addColorStop(1, 'rgba(255,240,200,1)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, true);
  const conoM = matBrillo(gradTex, { transparente: true, opacidad: 0.22, aditivo: true, depthWrite: false, niebla: false });
  for (const a of [0, Math.PI]) { const c = new THREE.Mesh(conoG, conoM); c.rotation.y = a; haz.add(c); }
  el.faro = haz;
  mundo.fuente({ x: FARO.x, y: yM + 11.5, z: FARO.z, color: 0xfff0c0, intensidad: 2, dist: 18 });
  mundo.actualizable((dt) => { haz.rotation.y += dt * 0.6; });
  itL(b, FARO.x, yM + 1.2, FARO.z + 2.3, { id: 'faro-puerta', texto: 'Entrar al faro', usar: () => { J.inv.doc('bitacora-faro', true); emit('mensaje', 'La puerta está sin llave, como dice la bitácora que cuelga de un clavo. Adentro solo hay una escalera que sube a la luz y un olor a parafina.'); } });

  b.terminar();
  mundo.sector(grupo, -62, 10, 50);
  mundo.sectores[mundo.sectores.length - 1].siempre = true;
  for (let x = -40; x >= -88; x -= 8) mundo.nodo(x, mz, 'muelle');
  for (let x = -40; x >= -64; x -= 8) mundo.nodo(x, pz, 'palafitos');

  // los portones se abren con el capítulo 5
  const abrirPortones = () => { if (cap() >= 5) { for (const id of ['porton-palafitos', 'porton-muelle']) { const p = puerta_(id); if (p) p.bloqueada = false; } } };
  on('capitulo', abrirPortones); on('cargarPartida', abrirPortones);
  return grupo;
}
