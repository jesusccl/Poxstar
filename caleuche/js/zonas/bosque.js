// 04 · El bosque que recuerda. Un sendero desde el cementerio llega a un claro
// con tres salidas marcadas por luces. Las salidas equivocadas devuelven al
// mismo claro (los senderos "cambian"); el claro cambia de aspecto en cada
// etapa: manantial, árbol caído, cabaña del papá, santuario.
import * as THREE from 'three';
import { J, emit, on, r, rng } from '../estado.js';
import { Constructor, M, mueble, figura, animarFigura } from '../modelos.js';
import { mat, matBrillo, letrero, lienzoTex } from '../texturas.js';
import { caja, quitarGrupo } from '../fisica.js';
import { interactuable, porId } from '../interacciones.js';
import { completar, hecho, decidir } from '../narrativa.js';
import { DIALOGOS } from '../textos.js';
import { INICIO } from '../mapa.js';
import { vela } from './util.js';

export const CLARO = { x: 92, z: -80, r: 13 };
const F = () => (J.partida ? J.partida.flags : {});
const P = () => (J.partida ? (J.partida.puzles = J.partida.puzles || {}) : {});
const SALIDAS = { N: { x: CLARO.x, z: CLARO.z - CLARO.r - 1, dx: 0, dz: -1 }, E: { x: CLARO.x + CLARO.r + 1, z: CLARO.z, dx: 1, dz: 0 }, S: { x: CLARO.x, z: CLARO.z + CLARO.r + 1, dx: 0, dz: 1 } };
const COLORES = { verde: 0x5cff8a, blanco: 0xf4f0e0, rojo: 0xff3a2a, movil: 0xffd890 };

// qué luz está en cada salida, por etapa (variación con la semilla de la partida)
export function luces(etapa) {
  const s = J.partida ? J.partida.semilla : 1, rnd = rng(s + etapa * 97);
  const ord = ['N', 'E', 'S'].sort(() => rnd() - 0.5);
  if (etapa === 0) return { verde: ord[0], rojo: ord[1], blanco: ord[2], correcta: 'verde' };
  if (etapa === 1) return { blanco: ord[0], rojo: ord[1], verde: ord[2], correcta: 'blanco' };
  if (etapa === 2) return { rojo: ord[0], verde: ord[1], movil: ord[2], correcta: 'movil' };
  return { movil: ord[0], correcta: 'movil' }; // santuario: una sola salida, hacia el mar
}

export function construirBosque(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'bosque';
  const b = new Constructor(grupo, 'bosque');
  const el = mundo.bosque = { etapas: [], luces: {}, etapa: 0 };
  const T = (x0, x1, z0, z1, o) => caja(x0, x1, -2, 6, z0, z1, { grupo: 'bosque', transparente: true, ...o });

  /* ── suelo con hojarasca y sendero ────────────────────────────── */
  b.caja(M.barro, 64, 0.006, -80, 34, 0.01, 4.4, { col: false });
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(CLARO.r + 1, 18).rotateX(-Math.PI / 2), M.barro); suelo.position.set(CLARO.x, 0.008, CLARO.z); grupo.add(suelo);
  for (const k of Object.keys(SALIDAS)) { const s = SALIDAS[k]; b.caja(M.barro, s.x + s.dx * 6, 0.007, s.z + s.dz * 6, s.dx ? 12 : 4, 0.01, s.dz ? 12 : 4, { col: false }); }

  /* ── paredes invisibles: sendero, claro y salidas ─────────────── */
  T(47, 79, -84, -82.2); T(47, 79, -77.8, -76);
  // anillo del claro con huecos en O, N, E, S
  const R = CLARO.r;
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2, x = CLARO.x + Math.cos(a) * (R + 0.6), z = CLARO.z + Math.sin(a) * (R + 0.6);
    const dirs = [[Math.PI, 'O'], [-Math.PI / 2, 'N'], [0, 'E'], [Math.PI / 2, 'S']];
    if (dirs.some(([d]) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.19)) continue;
    T(x - 1.4, x + 1.4, z - 1.4, z + 1.4);
  }
  for (const k of Object.keys(SALIDAS)) {
    const s = SALIDAS[k];
    if (s.dx) { T(s.x, s.x + 14, s.z - 4, s.z - 2.2); T(s.x, s.x + 14, s.z + 2.2, s.z + 4); T(s.x + 13, s.x + 15, s.z - 4, s.z + 4); }
    else { T(s.x - 4, s.x - 2.2, Math.min(s.z, s.z + s.dz * 14), Math.max(s.z, s.z + s.dz * 14)); T(s.x + 2.2, s.x + 4, Math.min(s.z, s.z + s.dz * 14), Math.max(s.z, s.z + s.dz * 14)); T(s.x - 4, s.x + 4, s.z + s.dz * 13 - 1, s.z + s.dz * 13 + 1); }
  }

  /* ── árboles (instanciados): coigües, arrayanes y canelos ─────── */
  const pos = [];
  const libre = (x, z) => {
    if (z > -84.5 && z < -75.5 && x < 80) return false;
    if (Math.hypot(x - CLARO.x, z - CLARO.z) < R + 1.2) return false;
    for (const k of Object.keys(SALIDAS)) { const s = SALIDAS[k]; if (s.dx ? (x > s.x - 1 && x < s.x + 14 && Math.abs(z - s.z) < 3) : (Math.abs(x - s.x) < 3 && (z - s.z) * s.dz > -1 && (z - s.z) * s.dz < 14)) return false; }
    return true;
  };
  const rnd = rng(4242);
  for (let i = 0; i < 1400 && pos.length < 520; i++) {
    const x = 48 + rnd() * 90, z = -112 + rnd() * 80;
    if (!libre(x, z) || pos.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.2)) continue;
    pos.push([x, z, 0.8 + rnd() * 0.8, rnd() * 6]);
  }
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 7, 6).translate(0, 3.5, 0), M.corteza, pos.length);
  const copa = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 5.5, 7).translate(0, 7.2, 0), M.hojas, pos.length);
  const copa2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 4.0, 6).translate(0, 9.6, 0), M.hojasClaras, pos.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  pos.forEach(([x, z, s, a], i) => {
    e.set((rnd() - 0.5) * 0.08, a, (rnd() - 0.5) * 0.08); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.4), s));
    tronco.setMatrixAt(i, m4); copa.setMatrixAt(i, m4); copa2.setMatrixAt(i, m4);
  });
  for (const im of [tronco, copa, copa2]) { im.frustumCulled = false; grupo.add(im); }
  // helechos y nalcas en el borde del claro
  for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, d = R - 1 + rnd() * 2; b.caja(M.hojasClaras, CLARO.x + Math.cos(a) * d, 0.3, CLARO.z + Math.sin(a) * d, 0.9, 0.04, 0.5, { col: false, ry: a, rx: 0.5 }); }

  /* ── mujer de la orilla (al inicio del sendero, junto al estero) ─ */
  b.caja(M.agua, 62, 0.02, -86, 3, 0.01, 6, { col: false, ry: 0.3 });
  const mujer = figura('mujer', { color: '#b8b4a6', alto: 1.72, colorPiel: 0xb0b8b0 });
  mujer.position.set(64.5, 0, -83.4); mujer.rotation.y = 0.6; grupo.add(mujer); el.mujer = mujer;
  interactuable({ id: 'mujer', x: 64.5, y: 1.5, z: -83.4, r: 0.6, distancia: 3, cond: () => mujer.visible, texto: () => (J.inv.tiene('collar') ? 'Devolverle el collar' : 'Hablar con la mujer'), usar: () => {
    const d = J.partida.decisiones;
    if (J.inv.tiene('collar') && d.collar !== 'devuelto') {
      J.inv.quitar('collar'); decidir('collar', 'devuelto');
      emit('dialogo', { lineas: DIALOGOS.mujerCon, voz: 'mujer' }); emit('mujerCollar');
    } else if (d.collar === 'devuelto' || F().hablóMujer) emit('dialogo', { lineas: DIALOGOS.mujerDespues, voz: 'mujer' });
    else { F().hablóMujer = true; emit('dialogo', { lineas: DIALOGOS.mujerSin, voz: 'mujer' }); }
  } });
  mundo.actualizable((dt, t) => { if (!grupo.visible || !mujer.visible) return; animarFigura(mujer, 'mirar', t, 0.6); const p = J.jugador.pos; const ang = Math.atan2(p.x - mujer.position.x, p.z - mujer.position.z); mujer.rotation.y += (ang - mujer.rotation.y) * Math.min(1, dt * 0.8); });

  /* ── utilería de cada etapa ───────────────────────────────────── */
  const etapa = (fn) => { const g = new THREE.Group(); const bb = new Constructor(g, 'bosque-etapa'); bb.colisionar = false; const cols = []; fn(bb, g, cols); bb.terminar(); g.visible = false; grupo.add(g); el.etapas.push({ g, cols }); return g; };
  // 0: manantial (junto a la luz verde)
  etapa((bb, g, cols) => {
    const L = luces(0), s = SALIDAS[L.verde], px = CLARO.x + s.dx * 9 + (s.dz ? 3.5 : 0), pz = CLARO.z + s.dz * 9 + (s.dx ? 3.5 : 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; bb.caja(M.piedra, px + Math.cos(a) * 1.1, 0.15, pz + Math.sin(a) * 1.1, 0.5, 0.3, 0.4, { ry: a }); }
    bb.caja(M.agua, px, 0.03, pz, 1.8, 0.02, 1.8);
    cols.push([px - 1.4, px + 1.4, 0, 0.3, pz - 1.4, pz + 1.4]);
    el.manantial = { x: px, z: pz };
  });
  // 1: árbol grande caído (junto a la luz blanca)
  etapa((bb, g, cols) => {
    const L = luces(1), s = SALIDAS[L.blanco], px = CLARO.x + s.dx * 8 + (s.dz ? -4 : 0), pz = CLARO.z + s.dz * 8 + (s.dx ? -4 : 0);
    bb.cil(M.corteza, px, 0.6, pz, 0.6, 0.75, 12, 8, { rz: Math.PI / 2, ry: s.dx ? Math.PI / 2 : 0 });
    for (let i = 0; i < 6; i++) bb.cil(M.corteza, px + (s.dz ? 5.5 : (r() - 0.5)), 0.8 + r(), pz + (s.dx ? 5.5 : (r() - 0.5)), 0.08, 0.12, 2.2, 5, { rz: r() * 2, rx: r() });
    cols.push(s.dx ? [px - 0.7, px + 0.7, 0, 1.2, pz - 6, pz + 6] : [px - 6, px + 6, 0, 1.2, pz - 0.7, pz + 0.7]);
  });
  // 2: cabaña del papá
  etapa((bb, g, cols) => {
    const cx = CLARO.x - 3, cz = CLARO.z - 5;
    bb.local(cx, cz, 0, () => {
      bb.caja(M.tablasOscuras, 0, 0.1, 0, 4.4, 0.2, 4.4);
      for (const [x, z, sx, sz] of [[-2.1, 0, 0.2, 4.4], [2.1, 0, 0.2, 4.4], [0, -2.1, 4.4, 0.2], [-1.4, 2.1, 1.6, 0.2], [1.4, 2.1, 1.6, 0.2]]) { bb.caja(M.tablasOscuras, x, 1.3, z, sx, 2.6, sz); cols.push([cx + x - sx / 2, cx + x + sx / 2, 0, 2.6, cz + z - sz / 2, cz + z + sz / 2]); }
      bb.caja(M.tablasOscuras, 0, 2.4, 2.1, 1.2, 0.4, 0.2);
      bb.caja(M.zinc, -1.2, 3.0, 0, 2.8, 0.06, 5.0, { rz: 0.45 }); bb.caja(M.zinc, 1.2, 3.0, 0, 2.8, 0.06, 5.0, { rz: -0.45 });
      bb.caja(M.madera, -1.2, 0.5, -1.2, 1.2, 0.4, 1.8); cols.push([cx - 1.8, cx - 0.6, 0, 0.7, cz - 2.1, cz - 0.3]);
      bb.caja(M.telaCrema, -1.2, 0.73, -1.2, 1.1, 0.08, 1.7);
      bb.caja(M.madera, 1.1, 0.78, -1.3, 1.0, 0.05, 0.7); for (const [a, c] of [[0.7, -1.55], [1.5, -1.55], [0.7, -1.05], [1.5, -1.05]]) bb.caja(M.madera, a, 0.4, c, 0.05, 0.76, 0.05);
      cols.push([cx + 0.6, cx + 1.6, 0, 0.8, cz - 1.65, cz - 0.95]);
      bb.caja(M.negro, 1.1, 0.87, -1.3, 0.12, 0.08, 0.08); // casete
      bb.caja(M.metal, 1.6, 0.9, -1.4, 0.1, 0.2, 0.1); // tarro
      for (let i = 0; i < 9; i++) bb.caja(M.papel, -1.9, 0.6 + (i % 3) * 0.5, -1.6 + (i / 3 | 0) * 0.6, 0.02, 0.3, 0.22); // marcas en la pared
    });
    el.cabana = { x: cx, z: cz };
    el.velaCabana = vela(bb, g, cx + 1.4, 0.8, cz - 1.2, () => el.etapa === 2);
  });
  // 3: santuario (piedras, cruces, juguetes, cintas)
  etapa((bb, g, cols) => {
    const cx = CLARO.x, cz = CLARO.z;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; bb.caja(M.piedra, cx + Math.cos(a) * 3, 0.6, cz + Math.sin(a) * 3, 0.6, 1.2 + (i % 3) * 0.3, 0.5, { ry: a }); cols.push([cx + Math.cos(a) * 3 - 0.35, cx + Math.cos(a) * 3 + 0.35, 0, 1.3, cz + Math.sin(a) * 3 - 0.35, cz + Math.sin(a) * 3 + 0.35]); }
    bb.caja(M.piedraOsc, cx, 0.35, cz, 1.4, 0.7, 0.9); cols.push([cx - 0.7, cx + 0.7, 0, 0.7, cz - 0.45, cz + 0.45]);
    for (let i = 0; i < 5; i++) { bb.caja(M.tablasBlancas, cx - 2 + i, 0.6, cz - 1.8 - (i % 2) * 0.4, 0.06, 1.2, 0.06); bb.caja(M.tablasBlancas, cx - 2 + i, 0.95, cz - 1.8 - (i % 2) * 0.4, 0.4, 0.06, 0.06); }
    bb.caja(M.metalRojo, cx - 0.4, 0.78, cz + 0.1, 0.2, 0.15, 0.3); bb.caja(M.tejAmarilla, cx + 0.3, 0.76, cz, 0.35, 0.12, 0.15); // juguetes: un autito, un barquito amarillo
    bb.caja(M.papel, cx + 0.1, 0.71, cz + 0.25, 0.3, 0.01, 0.22);
    for (let i = 0; i < 12; i++) bb.caja(i % 2 ? M.telaRoja : M.telaCrema, cx + (r() - 0.5) * 7, 2 + r() * 1.5, cz + (r() - 0.5) * 7, 0.05, 0.9, 0.12, { rz: r() - 0.5 });
    el.santuario = { x: cx, z: cz };
  });
  // luces de las salidas (esferas que flotan) + la que se mueve
  for (const k of ['verde', 'blanco', 'rojo', 'movil']) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), matBrillo(null, { color: COLORES[k], niebla: false }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), matBrillo(null, { color: COLORES[k], transparente: true, opacidad: 0.18, depthWrite: false, aditivo: true, niebla: false }));
    m.add(halo); m.visible = false; grupo.add(m);
    const f = mundo.fuente({ x: 0, y: 1.6, z: 0, color: COLORES[k], intensidad: 1.3, dist: 9, parpadeo: k === 'rojo' ? 0.05 : 0, encendida: () => m.visible && grupo.visible });
    el.luces[k] = { m, f, salida: null };
  }

  /* ── interactuables por etapa ─────────────────────────────────── */
  interactuable({ id: 'manantial', x: 0, y: 0.3, z: 0, r: 0.8, cond: () => el.etapa === 0 && el.manantial, texto: 'Mirar el agua', usar: () => emit('mensaje', 'El agua nace entre las piedras, tibia. Al lado, la luz verde late despacio, como si respirara.') });
  interactuable({ id: 'casete-papa', x: 0, y: 0.9, z: 0, r: 0.45, cond: () => el.etapa === 2 && !J.inv.tiene('casete-papa'), texto: 'Tomar el casete', usar: () => { J.inv.dar('casete-papa', 1); J.inv.doc('casete-papa', false); emit('reproducir', { doc: 'casete-papa', fuente: 'radio', alTerminar: () => completar('cabana') }); } });
  interactuable({ id: 'marcas-cabana', x: 0, y: 1.0, z: 0, r: 0.6, cond: () => el.etapa === 2, texto: 'Mirar la pared', usar: () => emit('mensaje', 'Rayas de a cinco, hechas con un clavo. Cientos. Al lado, con la letra del papá: «13 de julio» repetido hasta el techo.') });
  interactuable({ id: 'dibujo', x: 0, y: 0.75, z: 0, r: 0.4, cond: () => el.etapa === 3, texto: 'Mirar el dibujo', usar: () => J.inv.doc('dibujo', true) });
  interactuable({ id: 'ofrenda', x: 0, y: 0.8, z: 0, r: 0.6, cond: () => el.etapa === 3 && J.partida.decisiones.ofrenda !== 'dejada', texto: () => (J.inv.tiene('vela') ? 'Dejar una vela como ofrenda' : 'Dejar una ofrenda'), usar: () => {
    if (!J.inv.tiene('vela')) { emit('mensaje', 'Todos dejaron algo: juguetes, velas, cintas. No tienes nada que dejar. (Una vela serviría.)'); return; }
    J.inv.quitar('vela'); decidir('ofrenda', 'dejada'); F().velaSantuario = true; emit('ofrenda');
    emit('mensaje', 'Prendes la vela y la dejas entre las otras. El viento se detiene un momento. Muy lejos, alguien deja de tocar el acordeón.');
    completar('santuario');
  } });
  const ofr = vela(b, grupo, CLARO.x + 0.5, 0.7, CLARO.z - 0.1, () => el.etapa === 3 && !!F().velaSantuario);
  void ofr;

  // ubicar luces/utilería/interactuables según etapa
  function aplicarEtapa(n) {
    el.etapa = n; P().bosque = n;
    el.etapas.forEach((e2, i) => { e2.g.visible = i === n; });
    quitarGrupo('bosque-etapa');
    el.etapas[n].cols.forEach(c => caja(c[0], c[1], c[2], c[3], c[4], c[5], { grupo: 'bosque-etapa' }));
    const L = luces(n);
    for (const k of Object.keys(el.luces)) {
      const lz = el.luces[k], sal = L[k];
      lz.salida = sal || null; lz.m.visible = !!sal;
      if (sal) { const s = SALIDAS[sal]; lz.base = { x: s.x + s.dx * 1.5 + (s.dz ? 1.6 : 0), z: s.z + s.dz * 1.5 + (s.dx ? 1.6 : 0) }; lz.m.position.set(lz.base.x, 1.7, lz.base.z); }
    }
    if (n === 2) { const lz = el.luces.movil; lz.vagando = 9; }
    // reubicar interactuables
    const set = (id, x, y, z) => { const i = porId(id); if (i) { i.x = x; i.y = y; i.z = z; } };
    if (el.manantial) set('manantial', el.manantial.x, 0.3, el.manantial.z);
    set('casete-papa', el.cabana.x + 1.1, 0.9, el.cabana.z - 1.3); set('marcas-cabana', el.cabana.x - 1.85, 1.0, el.cabana.z - 1.0);
    set('dibujo', el.santuario.x + 0.1, 0.75, el.santuario.z + 0.25); set('ofrenda', el.santuario.x, 0.8, el.santuario.z);
    emit('bosqueEtapa', n);
  }
  el.aplicarEtapa = aplicarEtapa;

  // salidas: al final de cada sendero
  for (const k of Object.keys(SALIDAS)) {
    const s = SALIDAS[k], fx = s.x + s.dx * 11, fz = s.z + s.dz * 11;
    mundo.disparador({ id: 'salida-' + k, x0: fx - 2.5, x1: fx + 2.5, z0: fz - 2.5, z1: fz + 2.5, entrar: () => elegirSalida(k) });
  }
  function elegirSalida(k) {
    const n = el.etapa, L = luces(n);
    const elegida = Object.keys(L).find(c => L[c] === k);
    const movilAqui = n >= 2 && el.luces.movil.salida === k && !el.luces.movil.vagando;
    const correcta = n >= 2 ? movilAqui : elegida === L.correcta;
    if (n === 3) {
      if (!hecho('santuario')) { emit('teleport', { x: CLARO.x - 4, y: 0, z: CLARO.z, yaw: -Math.PI / 2, fundido: true, texto: 'El sendero vuelve a abrirse al mismo claro. El santuario espera algo de ti.' }); return; }
      emit('teleport', { ...INICIO[5], fundido: true, texto: 'Sigues la luz entre los árboles. El bosque se abre de golpe: el mar, el faro girando, y la música, muy cerca.' });
      completar('salir-bosque'); return;
    }
    if (correcta) {
      if (n === 0) completar('luces');
      aplicarEtapa(n + 1);
      emit('teleport', { x: CLARO.x - R + 1.5, y: 0, z: CLARO.z, yaw: -Math.PI / 2, fundido: true, texto: ['El sendero baja, sube, y otra vez el claro. Pero no es el mismo: ahora hay un árbol enorme caído.', 'El claro de nuevo. En el medio hay una cabaña que antes no estaba.', 'La luz te guía hasta un claro lleno de cruces y cintas.'][n] });
    } else {
      P().fallosBosque = (P().fallosBosque || 0) + 1;
      emit('puzleFallo', { id: 'luces', n: P().fallosBosque, rojo: elegida === 'rojo' });
      aplicarEtapa(0);
      emit('teleport', { x: CLARO.x - R + 1.5, y: 0, z: CLARO.z, yaw: -Math.PI / 2, fundido: true, texto: elegida === 'rojo' ? 'La luz roja se apaga cuando llegas. Detrás tuyo, algo respira. Vuelves corriendo al principio del claro.' : 'Caminas mucho rato. El sendero te devuelve al primer claro, junto al manantial.' });
    }
  }

  // animación de las luces y de la que se mueve
  mundo.actualizable((dt, t) => {
    if (!grupo.visible) return;
    for (const k of Object.keys(el.luces)) {
      const lz = el.luces[k]; if (!lz.m.visible) continue;
      if (k === 'movil' && lz.vagando > 0) {
        lz.vagando -= dt;
        const a = t * 0.7; lz.m.position.set(CLARO.x + Math.cos(a) * 6, 1.8 + Math.sin(t * 2) * 0.3, CLARO.z + Math.sin(a * 1.3) * 6);
        if (lz.vagando <= 0) lz.vagando = 0;
      } else if (k === 'movil' && lz.base) {
        lz.m.position.x += (lz.base.x - lz.m.position.x) * Math.min(1, dt * 0.8); lz.m.position.z += (lz.base.z - lz.m.position.z) * Math.min(1, dt * 0.8);
        lz.m.position.y = 1.7 + Math.sin(t * 2.4) * 0.2;
      } else lz.m.position.y = 1.7 + Math.sin(t * 1.5 + k.length) * 0.12;
      lz.f.x = lz.m.position.x; lz.f.y = lz.m.position.y; lz.f.z = lz.m.position.z;
      lz.m.scale.setScalar(k === 'verde' ? 1 + Math.sin(t * 1.6) * 0.15 : 1);
    }
  });

  mundo.zona({ id: 'bosque', nombre: 'Bosque', x0: 47, x1: 140, z0: -116, z1: -30, suelo: 'barro', niebla: 0.052, prioridad: -1 });
  mundo.zona({ id: 'cabana', nombre: 'Cabaña', x0: CLARO.x - 5, x1: CLARO.x - 1, z0: CLARO.z - 7, z1: CLARO.z - 3, interior: true, techo: 'zinc', suelo: 'madera', prioridad: 2, cond: () => el.etapa === 2 });

  on('cargarPartida', () => aplicarEtapa(Math.min(3, (J.partida.puzles && J.partida.puzles.bosque) || (hecho('santuario') ? 3 : hecho('cabana') ? 2 : hecho('luces') ? 1 : 0))));
  b.terminar();
  mundo.sector(grupo, 92, -78, 60);
  aplicarEtapa(0);
  for (let x = 50; x <= 78; x += 7) mundo.nodo(x, -80, 'bosque');
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; mundo.nodo(CLARO.x + Math.cos(a) * 8, CLARO.z + Math.sin(a) * 8, 'bosque'); }
  return grupo;
}
