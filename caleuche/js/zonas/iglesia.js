// 03 · Iglesia de madera (nave, altar, sacristía, campanario, pasadizo bajo
// el altar) y cementerio (tumbas Barría, velas, tumba de Matías, mausoleo,
// portón hacia el bosque).
import * as THREE from 'three';
import { J, emit, on, r } from '../estado.js';
import { Constructor, M, mueble, exterior, figura } from '../modelos.js';
import { mat, matBrillo, letrero, lienzoTex } from '../texturas.js';
import { IGLESIA, CEMENTERIO, MAUSOLEO } from '../mapa.js';
import { puertaL, itL, rectL, vela, leerDoc, mundoL } from './util.js';
import { completar, hecho } from '../narrativa.js';
import { interactuable, fijarPuerta, puerta_ } from '../interacciones.js';
import { arbol } from './pueblo.js';

const F = () => (J.partida ? J.partida.flags : {});
const Pz = () => (J.partida ? (J.partida.puzles = J.partida.puzles || {}) : {});

// secuencia de la partitura: ▼ ● ● ▲ ●
export const SECUENCIA_CAMPANAS = ['grande', 'mediana', 'mediana', 'chica', 'mediana'];
// orden de las velas: por año (registro parroquial)
export const ORDEN_VELAS = ['aurora', 'rosa', 'pedro', 'matias'];

export function construirIglesia(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'iglesia';
  const b = new Constructor(grupo, 'iglesia');
  const y = 0.3, H = 6, W = 10, D = 20, e = 0.2;
  const el = mundo.iglesia = { santos: [], campanas: {} };

  b.local(IGLESIA.x, IGLESIA.z, 0, () => {
    /* ── nave ─────────────────────────────────────────────────── */
    b.caja(M.piedraOsc, 0, y / 2, 0, W + 0.4, y, D + 0.4, { fis: { suelo: 'madera' } });
    b.caja(M.pisoClaro, 0, y + 0.01, 0, W - 0.3, 0.02, D - 0.3, { col: false });
    const tej = M.tejCrema, int = M.tablasBlancas;
    // muros laterales con ventanas altas de color
    for (const sx of [-1, 1]) {
      // el muro este tiene la puerta de la sacristía (z -6.2 .. -5.2)
      const tramos = sx < 0 ? [[-D / 2, D / 2]] : [[-D / 2, -6.2], [-5.2, D / 2]];
      for (const [z0, z1] of tramos) { b.caja(tej, sx * (W / 2 - e / 2), y + H / 2, (z0 + z1) / 2, e, H, z1 - z0); b.plano(int, sx * (W / 2 - e - 0.01), y + H / 2, (z0 + z1) / 2, z1 - z0, H, { ry: -sx * Math.PI / 2 }); }
      if (sx > 0) { b.caja(tej, W / 2 - e / 2, y + 2.1 + (H - 2.1) / 2, -5.7, e, H - 2.1, 1.0); b.plano(int, W / 2 - e - 0.01, y + 2.1 + (H - 2.1) / 2, -5.7, 1.0, H - 2.1, { ry: -Math.PI / 2 }); }
      for (const z of (sx > 0 ? [-1, 4] : [-6, -1, 4])) {
        const vid = matBrillo(lienzoTex(16, 32, (x) => { const cols = ['#5a2a6a', '#2a4a7a', '#7a5a20', '#2a6a4a']; for (let i = 0; i < 8; i++) { x.fillStyle = cols[(i + (z & 3)) % 4]; x.fillRect((i % 2) * 8, (i >> 1) * 8, 8, 8); } x.fillStyle = '#111'; x.fillRect(7, 0, 2, 32); x.fillRect(0, 15, 16, 2); }), { color: 0x6a6a7a });
        b.plano(vid, sx * (W / 2 - e - 0.02), y + 3.6, z, 0.9, 1.8, { ry: -sx * Math.PI / 2, ajustar: true });
        b.plano(vid, sx * (W / 2 + 0.01), y + 3.6, z, 0.9, 1.8, { ry: sx * Math.PI / 2, ajustar: true });
      }
    }
    // muro del fondo (altar) con hueco a la sacristía en el lado este
    b.caja(tej, 0, y + H / 2, -D / 2 + e / 2, W, H, e);
    b.plano(int, 0, y + H / 2, -D / 2 + e + 0.01, W, H);
    // fachada con puerta de 1.6 m
    const pw = 1.6, ph = 2.8;
    for (const sx of [-1, 1]) { const a = (W - pw) / 2; b.caja(tej, sx * (pw / 2 + a / 2), y + H / 2, D / 2 - e / 2, a, H, e); b.plano(int, sx * (pw / 2 + a / 2), y + H / 2, D / 2 - e - 0.01, a, H, { ry: Math.PI }); }
    b.caja(tej, 0, y + ph + (H - ph) / 2, D / 2 - e / 2, pw, H - ph, e);
    // techo a dos aguas y cielo abovedado de tablas
    const alt = 3.4, L = Math.hypot(W / 2 + 0.6, alt), ang = Math.atan2(alt, W / 2 + 0.6);
    b.caja(M.zinc, -W / 4 - 0.15, y + H + alt / 2, 0, L, 0.1, D + 1, { rz: ang, col: false });
    b.caja(M.zinc, W / 4 + 0.15, y + H + alt / 2, 0, L, 0.1, D + 1, { rz: -ang, col: false });
    b.fronton(tej, 0, y + H, -D / 2 + e / 2, W, alt, e);
    b.fronton(tej, 0, y + H, D / 2 - e / 2, W, alt, e);
    for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.2; b.caja(M.tablasBlancas, Math.sin(a) * 4.2, y + H + Math.cos(a) * 1.4 - 0.9, 0, 1.6, 0.05, D - 0.4, { rz: -a, col: false }); }
    // columnas interiores (pilares de ciprés)
    for (const sx of [-1, 1]) for (const z of [-6, -2, 2, 6]) b.cil(M.tablasBlancas, sx * 2.8, y + H / 2, z, 0.16, 0.16, H, 8, { col: true });
    // bancas
    for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {
      const z = 6.5 - i * 1.7, x = sx * 1.75;
      b.caja(M.madera, x, y + 0.45, z, 2.4, 0.06, 0.42, { col: false });
      b.caja(M.madera, x, y + 0.75, z + 0.22, 2.4, 0.5, 0.05, { col: false });
      for (const a of [-1.1, 1.1]) b.caja(M.madera, x + a, y + 0.22, z, 0.06, 0.45, 0.42, { col: false });
      b.colision(x, y + 0.5, z + 0.05, 2.4, 0.9, 0.55);
    }
    // altar elevado
    b.caja(M.tablasRojas || M.maderaRoja, 0, y + 0.15, -8.4, W - 0.4, 0.3, 3, { fis: { suelo: 'madera' } });
    b.caja(M.tablasBlancas, 0, y + 0.8, -8.6, 2.4, 1.0, 0.9);
    b.caja(M.telaCrema, 0, y + 1.31, -8.6, 2.5, 0.02, 1.0, { col: false });
    b.caja(M.maderaRoja, 0, y + 2.8, -9.75, 3.2, 3.6, 0.2, { col: false }); // retablo
    b.caja(M.metalAmarillo, 0, y + 3.7, -9.6, 0.12, 1.4, 0.06, { col: false }); b.caja(M.metalAmarillo, 0, y + 3.9, -9.6, 0.8, 0.12, 0.06, { col: false });
    for (const a of [-0.9, -0.3, 0.3, 0.9]) vela(b, grupo, a, y + 1.32, -8.75, () => !F().velasAltarApagadas);
    // losa con argolla frente al altar (pasadizo)
    const losa = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 1.2), M.piedra);
    const [lx, lz] = mundoL(b, 0, -6.4); losa.position.set(lx, y + 0.33, lz); grupo.add(losa); el.losa = losa;
    if (F().pasadizoAbierto) losa.position.x += 1.3;
    itL(b, 0, y + 0.4, -6.4, { id: 'losa', r: 0.6, texto: () => (F().pasadizoAbierto ? 'Bajar por el pasadizo' : 'Mirar la losa'), usar: () => {
      if (!F().pasadizoAbierto) { emit('mensaje', F().campanas ? 'La losa cedió un poco con las campanadas.' : 'Una losa con una argolla de fierro. No se mueve. En el borde, grabado: «Se abre cuando llaman los que suben».'); return; }
      emit('teleport', { x: IGLESIA.x + 0.8, y: -4, z: IGLESIA.z - 6, yaw: -Math.PI / 2, texto: 'Bajas por una escalera de piedra mojada.' });
    } });
    // santos de bulto a los lados del altar
    for (const [sx, tipo] of [[-3.6, 'mujer'], [3.6, 'invitado']]) {
      const s = figura(tipo, { color: sx < 0 ? '#3a4a6a' : '#6a4a3a', alto: 1.5, sem: sx > 0 ? 5 : 6 });
      const [x, z] = mundoL(b, sx, -8.9); s.position.set(x, y + 0.9, z); s.rotation.y = 0; grupo.add(s);
      b.caja(M.tablasBlancas, sx, y + 0.45, -8.9, 0.7, 0.9, 0.7);
      el.santos.push(s);
    }
    mundo.zona({ id: 'iglesia', nombre: 'Iglesia', ...rectL(b, -W / 2, W / 2, -D / 2, D / 2), interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 7, eco: 1 });
    // puerta principal (con la llave de la iglesia)
    puertaL(b, grupo, 'iglesia-frente', -pw / 2, D / 2 - 0.1, 'x', { ancho: pw, alto: ph, llave: 'llave-iglesia', mensajeLlave: 'Cerrada con llave. Las manillas de fierro están heladas. Don Luis guardaba las llaves de la iglesia.', color: '#5a3a2a', chirrido: 1.5 });
    // pórtico con arcos y escalinata
    b.caja(M.piedraOsc, 0, 0.15, D / 2 + 1.6, W, 0.3, 3.2, { fis: { suelo: 'piedra' } });
    for (const sx of [-4.4, -2.2, 2.2, 4.4]) b.cil(M.tablasBlancas, sx, y + 1.6, D / 2 + 2.9, 0.14, 0.14, 3.2, 8, { col: true });
    b.caja(tej, 0, y + 3.4, D / 2 + 1.6, W, 0.4, 3.2, { col: false });
    b.caja(M.zinc, 0, y + 3.7, D / 2 + 1.6, W + 0.4, 0.08, 3.6, { col: false });
    for (let i = 0; i < 5; i++) { const x = -4 + i * 2; const arco = new THREE.TorusGeometry(0.95, 0.07, 4, 10, Math.PI); b.geo(arco, M.tablasBlancas, x + 1, y + 2.4, D / 2 + 2.9); }
    /* ── torre-campanario sobre la fachada ─────────────────────── */
    const ty = y + H + 0.5;
    b.caja(tej, 0, ty + 1.4, D / 2 - 1.6, 3.6, 3.4, 3.4, { col: false });
    b.caja(tej, 0, ty + 4.2, D / 2 - 1.6, 2.8, 2.2, 2.8, { col: false });
    const cono = new THREE.ConeGeometry(1.9, 4.2, 4); b.geo(cono, M.zinc, 0, ty + 7.4, D / 2 - 1.6, Math.PI / 4);
    b.caja(M.metalAmarillo, 0, ty + 10.0, D / 2 - 1.6, 0.08, 1.1, 0.08, { col: false }); b.caja(M.metalAmarillo, 0, ty + 10.2, D / 2 - 1.6, 0.5, 0.08, 0.08, { col: false });
    // sala de campanas (interior de la torre, con aberturas)
    const by = ty + 3.15; // piso de la sala
    b.caja(M.tablas, 0, by - 0.05, D / 2 - 1.6, 2.6, 0.1, 2.6, { fis: { suelo: 'madera' } });
    for (const [cx, cz, sx2, sz2] of [[0, -1.25, 2.6, 0.1], [0, 1.25, 2.6, 0.1], [-1.25, 0, 0.1, 2.6], [1.25, 0, 0.1, 2.6]]) b.colision(cx, by + 0.8, D / 2 - 1.6 + cz, sx2, 1.6, sz2);
    el.salaCampanas = { y: by };
    const camp = (id, cx, cz, rad, alto) => {
      const g = new THREE.Group(); const [x, z] = mundoL(b, cx, D / 2 - 1.6 + cz); g.position.set(x, by + 1.9, z);
      const cm = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.45, rad, alto, 9, 1, true), mat(null, { color: 0x6a5a30, doble: true })); cm.position.y = -alto / 2; g.add(cm);
      const tapa = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.45, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(null, { color: 0x6a5a30 })); g.add(tapa);
      const bad = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.18, 6, 4), M.metal); bad.position.y = -alto * 0.9; g.add(bad);
      grupo.add(g); el.campanas[id] = { g, v: 0, a: 0 };
      itL(b, cx, by + 1.3, D / 2 - 1.6 + cz, { id: 'campana-' + id, r: 0.45, distancia: 2.4, texto: { grande: 'Tocar la campana grande ▼', mediana: 'Tocar la campana mediana ●', chica: 'Tocar la campana chica ▲' }[id], usar: () => tocarCampana(id) });
    };
    camp('grande', -0.6, -0.5, 0.45, 0.7); camp('mediana', 0.65, -0.4, 0.32, 0.5); camp('chica', 0.1, 0.65, 0.22, 0.36);
    b.plano(mat(letrero(['▼ grande · ● mediana · ▲ chica'], { w: 160, h: 24, fondo: '#b0a890', tam: 10 })), 0, by + 0.9, D / 2 - 1.6 - 1.19, 1.6, 0.24, { ajustar: true });
    mundo.zona({ id: 'campanario', nombre: 'Campanario', ...rectL(b, -1.3, 1.3, D / 2 - 2.9, D / 2 - 0.3), interior: false, suelo: 'madera', y0: by - 1, y1: by + 4, prioridad: 4 });
    // escalera (subir / bajar)
    b.caja(M.madera, -4.3, y + 2.5, D / 2 - 1.0, 0.6, 5, 0.08, { col: false, rx: 0.25 });
    itL(b, -4.3, y + 1.4, D / 2 - 1.2, { id: 'subir-campanario', r: 0.6, texto: 'Subir al campanario', usar: () => { const [x, z] = mundoL(b, -0.5, D / 2 - 1.2); emit('teleport', { x, y: by, z, yaw: Math.PI, texto: 'Subes por una escalera de mano que cruje con cada peldaño.' }); } });
    itL(b, -0.9, by + 0.4, D / 2 - 0.6, { id: 'bajar-campanario', r: 0.5, texto: 'Bajar a la iglesia', usar: () => { const [x, z] = mundoL(b, -3.8, D / 2 - 1.6); emit('teleport', { x, y, z, yaw: Math.PI, texto: 'Bajas a la nave.' }); } });
    /* ── sacristía (anexo al este del altar) ───────────────────── */
    b.local(W / 2 + 2, -7, 0, () => {
      b.caja(M.piedraOsc, 0, y / 2, 0, 4.2, y, 6.2, { fis: { suelo: 'madera' } });
      b.caja(M.piso, 0, y + 0.01, 0, 3.8, 0.02, 5.8, { col: false });
      b.caja(tej, 2 - e / 2, y + 1.6, 0, e, 3.2, 6); b.caja(tej, 0, y + 1.6, -3 + e / 2, 4, 3.2, e); b.caja(tej, 0, y + 1.6, 3 - e / 2, 4, 3.2, e);
      b.plano(M.papelAzul, 2 - e - 0.01, y + 1.6, 0, 6, 3.2, { ry: -Math.PI / 2 }); b.plano(M.papelAzul, 0, y + 1.6, -3 + e + 0.01, 4, 3.2); b.plano(M.papelAzul, 0, y + 1.6, 3 - e - 0.01, 4, 3.2, { ry: Math.PI });
      b.caja(M.zinc, 0, y + 3.25, 0, 4.4, 0.08, 6.4, { col: false, rz: 0.12 });
      mueble.armario(b, 1.5, y, -2.2, -Math.PI / 2); mueble.armario(b, 1.5, y, -1.1, -Math.PI / 2);
      mueble.mesa(b, 0.2, y, 1.4, 1.4, 0.8);
      mueble.silla(b, 0.2, y, 2.1, Math.PI);
      b.caja(M.telaRoja, 0, y + 0.82, 1.3, 0.5, 0.08, 0.35, { col: false }); // registro
      b.plano(mat(letrero(['▼ ● ● ▲ ●'], { w: 64, h: 48, fondo: '#d8d0b8', tam: 10 })), 0.7, y + 0.795, 1.5, 0.24, 0.18, { rx: -Math.PI / 2, ajustar: true });
      vela(b, grupo, -0.3, y + 0.79, 1.6);
      itL(b, 0, y + 0.86, 1.3, { id: 'registro-parroquial', texto: 'Leer el registro parroquial', usar: () => { J.inv.doc('registro-parroquial', true); completar('sacristia'); } });
      itL(b, 0.7, y + 0.82, 1.5, { id: 'partitura', texto: 'Mirar la partitura', usar: () => { J.inv.doc('partitura', true); completar('sacristia'); } });
      itL(b, 1.4, y + 1.2, -1.6, { id: 'armario-sacristia', texto: 'Revisar el armario', cond: () => !F().velasSacristia, usar: () => { F().velasSacristia = true; J.inv.dar('vela', 2); J.inv.dar('pila', 1); emit('mensaje', 'Casullas moradas, olor a naftalina. Hay velas nuevas y una pila en una caja de galletas.'); } });
      mundo.zona({ id: 'sacristia', nombre: 'Sacristía', ...rectL(b, -2, 2, -3, 3), interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 4, prioridad: 2 });
    });
    // abertura en el muro este de la nave hacia la sacristía (reemplaza un trozo de pared)
    puertaL(b, grupo, 'sacristia', W / 2 - 0.1, -6.2, 'z', { color: '#5a3a2a', y: y });
  });
  /* ── pasadizo bajo el altar (y = -4) hacia el cementerio ─────── */
  const ty = -4, pz = IGLESIA.z - 6;
  b.local(0, 0, 0, () => {
    const x0 = IGLESIA.x - 0.5, x1 = 21.5, cx = (x0 + x1) / 2, L = x1 - x0;
    b.caja(M.piedraOsc, cx, ty - 0.1, pz, L, 0.2, 2.6, { fis: { suelo: 'piedra' } });
    b.caja(M.piedra, cx, ty + 2.5, pz, L, 0.2, 2.6);
    for (const s of [-1, 1]) b.caja(M.piedra, cx, ty + 1.2, pz + s * 1.3, L, 2.6, 0.2);
    b.caja(M.piedra, x0 - 0.1, ty + 1.2, pz, 0.2, 2.6, 2.6); b.caja(M.piedra, x1 + 0.1, ty + 1.2, pz, 0.2, 2.6, 2.6);
    // nichos con cráneos y huesos
    for (let x = x0 + 2; x < x1 - 1; x += 2.2) for (const s of [-1, 1]) {
      b.caja(M.negro, x, ty + 1.0, pz + s * 1.19, 1.0, 0.5, 0.02, { col: false });
      if (r() < 0.7) b.caja(M.blanco, x + (r() - 0.5) * 0.4, ty + 0.85, pz + s * 1.1, 0.16, 0.14, 0.14, { col: false });
      b.caja(M.blanco, x, ty + 0.78, pz + s * 1.1, 0.5, 0.04, 0.05, { col: false, ry: r() });
    }
    // agua en el suelo, raíces que bajan del techo
    b.caja(M.agua, cx, ty + 0.015, pz, L - 1, 0.01, 1.2, { col: false });
    for (let x = x0 + 3; x < x1; x += 3.7) b.cil(M.corteza, x, ty + 2.0, pz + (r() - 0.5), 0.03, 0.06, 1.0, 4, { rz: r() - 0.5 });
    // altarcito con el diario de Tomás
    b.caja(M.piedra, 11, ty + 0.5, pz - 1.0, 1.2, 1.0, 0.5);
    b.caja(M.telaAzul, 11, ty + 1.04, pz - 1.0, 0.3, 0.06, 0.22, { col: false });
    vela(b, grupo, 10.6, ty + 1.0, pz - 1.0); vela(b, grupo, 11.4, ty + 1.0, pz - 1.0);
    // escalera de salida
    b.caja(M.madera, x1 - 0.3, ty + 1.3, pz, 0.08, 2.6, 0.6, { col: false, rz: -0.2 });
  });
  itL(b, 11, ty + 1.1, pz - 1.0, { id: 'diario-tomas', texto: 'Tomar el diario', cond: () => !J.inv.tiene('diario-tomas'), usar: () => { J.inv.dar('diario-tomas', 1); J.inv.doc('diario-tomas', true); emit('mensaje', 'Un cuaderno forrado en hule azul. Las letras no forman palabras. Puedes intentar descifrarlo desde el diario (J).'); } });
  itL(b, IGLESIA.x - 0.2, ty + 1.2, pz, { id: 'subir-iglesia', r: 0.6, texto: 'Subir a la iglesia', usar: () => emit('teleport', { x: IGLESIA.x + 1.4, y, z: IGLESIA.z - 5.6, yaw: 0, texto: 'Vuelves a la nave.' }) });
  itL(b, 21.2, ty + 1.3, pz, { id: 'salir-pasadizo', r: 0.6, texto: 'Subir por la escalera', usar: () => emit('teleport', { x: 21.5, y: 0, z: -88.6, yaw: -Math.PI / 2, texto: 'Empujas una tapa de madera y sales entre las tumbas.' }) });
  mundo.zona({ id: 'pasadizo', nombre: 'Pasadizo', x0: IGLESIA.x - 1, x1: 22, z0: pz - 1.4, z1: pz + 1.4, y0: -6, y1: -1, interior: true, techo: 'piedra', suelo: 'piedra', prioridad: 5, eco: 1 });
  mundo.disparador({ id: 'entrar-pasadizo', x0: IGLESIA.x - 1, x1: 22, z0: pz - 1.4, z1: pz + 1.4, y0: -6, y1: -1, una: true, entrar: () => completar('pasadizo') });
  mundo.disparador({ id: 'entrar-iglesia', x0: IGLESIA.x - 4.5, x1: IGLESIA.x + 4.5, z0: IGLESIA.z - 9, z1: IGLESIA.z + 9.5, y0: -1, y1: 3, una: true, entrar: () => completar('iglesia') });

  /* ── cementerio ──────────────────────────────────────────────── */
  const C = CEMENTERIO;
  b.local(0, 0, 0, () => {
    b.caja(M.barro, (C.x0 + C.x1) / 2, 0.005, (C.z0 + C.z1) / 2, C.x1 - C.x0, 0.01, C.z1 - C.z0, { col: false });
    // cerco de estacas (portón oeste abierto, portón este hacia el bosque)
    exterior.cerco(b, C.x0, C.z0, C.x1, C.z0); exterior.cerco(b, C.x0, C.z1, C.x1, C.z1);
    exterior.cerco(b, C.x0, C.z0, C.x0, -82); exterior.cerco(b, C.x0, -78, C.x0, C.z1);
    exterior.cerco(b, C.x1, C.z0, C.x1, -81.6); exterior.cerco(b, C.x1, -78.4, C.x1, C.z1);
    for (const z of [-78, -82]) b.cil(M.madera, C.x0, 1.3, z, 0.12, 0.12, 2.6, 6, { col: true });
    b.caja(M.madera, C.x0, 2.6, -80, 0.12, 0.2, 4.2, { col: false });
    b.plano(mat(letrero(['DESCANSEN EN PAZ'], { w: 128, h: 24, fondo: '#2a2a24', color: '#cfc8b0', tam: 12 })), C.x0 - 0.08, 2.35, -80, 2.4, 0.45, { ry: -Math.PI / 2, ajustar: true });
    // tumbas: cruces y "casitas" chilotas con techito
    const nombres = [['FAM. CÁRCAMO', '1952'], ['JUAN OYARZÚN', '1931 — 1979'], ['ROSALÍA VERA', '1940 — 1988'], ['ANGELITO', '1966'], ['L. MANSILLA', '1919 — 1970'], ['MARINEROS', 'DEL AURORA', '1970'], ['P. ANDRADE', '1928 — 1983'], ['TERESA', '1950 — 1996'], ['N.N.', '1970'], ['ARTURO SOTO', '1911 — 1974']];
    let k = 0;
    for (let x = C.x0 + 3; x < C.x1 - 2; x += 3.2) for (let z = C.z1 - 3; z > -86.5; z -= 3.6) {
      if (Math.abs(z + 80) < 1.8) continue; // sendero central
      const t = nombres[k++ % nombres.length];
      if (k % 4 === 0) {
        b.local(x, z, 0, () => { b.caja(M.tablasBlancas, 0, 0.6, 0, 1.1, 1.2, 1.6); b.fronton(M.tejCrema, 0, 1.2, 0, 1.3, 0.6, 1.8); b.caja(M.vidrio, 0, 0.7, 0.81, 0.4, 0.4, 0.02, { col: false }); });
      } else exterior.tumba(b, x, z, (r() - 0.5) * 0.12, t, k % 3 === 0 ? 'lapida' : 'cruz');
    }
    // sendero de tablas
    for (let x = C.x0; x < C.x1; x += 1.1) b.caja(M.tablasGris, x + 0.5, 0.03, -80 + (r() - 0.5) * 0.1, 1.0, 0.04, 1.4, { col: false, ry: (r() - 0.5) * 0.08 });
    // ciprés y árboles
    for (const [x, z] of [[18, -95], [44, -67], [18, -66], [30, -97]]) arbol(b, x, z, 1.3, 0);
    // tumbas Barría con candeleros (en desorden respecto del año)
    const barria = [['pedro', 24, ['PEDRO BARRÍA', '1959 — 1984', '«Subió a la fiesta»']], ['aurora', 28, ['A LOS DEL AURORA', '13·VII·1970']], ['matias', 32, ['MATÍAS BARRÍA SOTO', '1971 — 1991', '«Subió a la fiesta»']], ['rosa', 36, ['ROSA BARRÍA', '1952 — 1977', '«Subió a la fiesta»']]];
    el.velas = {};
    for (const [id, x, texto] of barria) {
      exterior.tumba(b, x, -88, 0, texto, id === 'aurora' ? 'cruz' : 'lapida');
      b.cil(M.metal, x + 0.55, 0.35, -88.5, 0.06, 0.08, 0.7, 6, { col: false });
      el.velas[id] = vela(b, grupo, x + 0.55, 0.7, -88.5, () => !!(Pz().velas || []).includes(id));
      if (id === 'matias') { for (let i = 0; i < 5; i++) b.caja(i % 2 ? M.telaRoja : M.blanco, x - 0.25 + i * 0.12, 0.27, -87.9, 0.08, 0.1, 0.25, { col: false }); }
      itL(b, x + 0.55, 0.8, -88.5, { id: 'vela-' + id, r: 0.35, texto: () => ((Pz().velas || []).includes(id) ? 'La vela está encendida' : 'Encender la vela'), usar: () => encenderVela(id) });
      itL(b, x, 0.7, -88.4, { id: 'lapida-' + id, r: 0.35, texto: 'Leer la lápida', usar: () => { if (id === 'matias') J.inv.doc('lapida-matias', true); else emit('mensaje', texto.join(' · ')); } });
    }
    // mausoleo de Aurelio Barría
    b.local(MAUSOLEO.x, MAUSOLEO.z, 0, () => {
      b.caja(M.piedraOsc, 0, 0.1, 0, 5.2, 0.2, 5.2, { fis: { suelo: 'piedra' } });
      for (const [cx, cz, sx, sz] of [[-2.4, 0, 0.4, 5], [2.4, 0, 0.4, 5], [0, -2.4, 5, 0.4], [-1.65, 2.4, 1.7, 0.4], [1.65, 2.4, 1.7, 0.4]]) b.caja(M.lapida, cx, 1.7, cz, sx, 3.4, sz);
      b.caja(M.lapida, 0, 3.0, 2.4, 1.6, 0.8, 0.4);
      b.caja(M.piedra, 0, 3.5, 0, 5.6, 0.3, 5.6, { col: false });
      b.fronton(M.lapida, 0, 3.65, 2.6, 5.6, 1.2, 0.3);
      b.plano(mat(letrero(['BARRÍA'], { w: 128, h: 32, fondo: '#8a8c86', tam: 18, borde: false })), 0, 3.0, 2.61, 1.4, 0.36, { ajustar: true });
      b.caja(M.piedraOsc, 0, 0.5, -1.0, 1.0, 0.8, 2.2); // sarcófago
      b.caja(M.lapida, 0, 0.95, -1.0, 1.1, 0.1, 2.3, { col: false });
      b.caja(M.madera, 1.6, 0.6, 0.6, 0.5, 1.0, 0.4); // atril
      b.caja(M.papel, 1.6, 1.12, 0.6, 0.4, 0.02, 0.3, { col: false, rx: -0.3 });
      b.caja(M.blanco, -0.2, 1.03, -0.4, 0.18, 0.04, 0.12, { col: false }); // collar
      vela(b, grupo, -1.8, 0.2, -1.8); vela(b, grupo, 1.8, 0.2, -1.8);
      itL(b, 1.6, 1.15, 0.6, { id: 'contrato', texto: 'Leer el documento del atril', usar: () => { J.inv.doc('contrato', true); completar('mausoleo'); } });
      itL(b, -0.2, 1.1, -0.4, { id: 'collar', texto: 'Tomar el collar de conchas', cond: () => !J.inv.tiene('collar') && !(J.partida && J.partida.decisiones.collar), usar: () => { J.inv.dar('collar', 1); emit('mensaje', 'Conchas de choro enhebradas en hilo de pescar, y una piedra con un hoyo. Está mojado, aunque aquí adentro no llueve.'); } });
      mundo.zona({ id: 'mausoleo', nombre: 'Mausoleo Barría', ...rectL(b, -2.2, 2.2, -2.2, 2.2), interior: true, techo: 'piedra', suelo: 'piedra', prioridad: 3, eco: 1 });
      puertaL(b, grupo, 'mausoleo', -0.8, 2.4, 'x', { ancho: 1.6, y: 0.2, alto: 2.4, bloqueada: !F().velas, textoBloqueada: 'Reja cerrada', mensajeBloqueada: 'La reja no tiene cerradura. Tiene cuatro candeleros soldados, apagados. Al pie: «Que se enciendan por orden, como se fueron».', material: mat(null, { color: 0x2a2e2c }), chirrido: 2 });
    });
    // portón del fondo hacia el bosque
    b.local(C.x1, -80, 90, () => {
      puertaL(b, grupo, 'porton-bosque', -1.6, 0, 'x', { ancho: 3.2, y: 0, alto: 1.8, bloqueada: !hecho('mausoleo'), textoBloqueada: 'Portón con cadena', mensajeBloqueada: 'Una cadena oxidada amarra el portón. En el candado hay una placa: «BARRÍA». Detrás empieza el bosque.', material: mat(null, { color: 0x3a3c36 }) });
    });
  });
  mundo.disparador({ id: 'hacia-bosque', x0: C.x1 + 1.5, x1: C.x1 + 8, z0: -84, z1: -76, cond: () => hecho('mausoleo'), una: true, entrar: () => completar('bosque') });
  mundo.disparador({ id: 'entrar-cementerio', x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1, una: true, entrar: () => emit('entrarCementerio') });
  mundo.zona({ id: 'cementerio', nombre: 'Cementerio', x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1, suelo: 'barro' });

  on('objetivo', id => {
    if (id === 'mausoleo') { const p = puerta_('porton-bosque'); if (p) p.bloqueada = false; }
    if (id === 'campanas') { F().pasadizoAbierto = true; if (el.losa) el.losa.position.x += 1.3; emit('sonido', { tipo: 'piedra', x: IGLESIA.x, y: 0.5, z: IGLESIA.z - 6.4 }); }
  });
  on('cargarPartida', () => {
    const pb = puerta_('porton-bosque'); if (pb) pb.bloqueada = !hecho('mausoleo');
    const pm = puerta_('mausoleo'); if (pm) pm.bloqueada = !F().velas;
  });

  // animación de las campanas
  mundo.actualizable((dt) => {
    for (const c of Object.values(el.campanas)) { c.v += (-c.a * 26 - c.v * 1.6) * dt; c.a += c.v * dt; c.g.rotation.z = c.a; }
  });

  b.terminar();
  mundo.sector(grupo, 20, -82, 40);
  for (let x = 0; x <= 44; x += 8) mundo.nodo(x, -80, 'cementerio');
  mundo.nodo(0, -68, 'calle');
  return grupo;
}

function tocarCampana(id) {
  const el = J.mundo.iglesia, c = el.campanas[id];
  c.v += id === 'grande' ? 1.2 : id === 'mediana' ? 1.6 : 2.0;
  emit('campana', { id, x: c.g.position.x, y: c.g.position.y, z: c.g.position.z });
  if (J.partida.flags.campanas) return;
  const P = Pz(); P.campanas = (P.campanas || []).concat(id);
  const n = P.campanas.length, ok = SECUENCIA_CAMPANAS.slice(0, n).every((v, i) => v === P.campanas[i]);
  if (!ok) { P.campanas = id === SECUENCIA_CAMPANAS[0] ? [id] : []; P.fallosCampanas = (P.fallosCampanas || 0) + 1; emit('puzleFallo', { id: 'campanas', n: P.fallosCampanas }); return; }
  if (n === SECUENCIA_CAMPANAS.length) { J.partida.flags.campanas = true; P.campanas = []; setTimeout(() => { emit('mensaje', 'Abajo, en la nave, algo de piedra se arrastra.'); completar('campanas'); }, 1600); }
}

function encenderVela(id) {
  const P = Pz(); P.velas = P.velas || [];
  if (P.velas.includes(id) || J.partida.flags.velas) return;
  const sig = ORDEN_VELAS[P.velas.length];
  if (id !== sig) {
    P.velas = []; P.fallosVelas = (P.fallosVelas || 0) + 1;
    emit('sonido', { tipo: 'rafaga', x: J.jugador.pos.x, y: 1, z: J.jugador.pos.z });
    emit('mensaje', 'Una ráfaga apaga todas las velas a la vez. Como si alguien soplara.');
    emit('puzleFallo', { id: 'velas', n: P.fallosVelas });
    return;
  }
  P.velas.push(id); emit('sonido', { tipo: 'fosforo', x: J.jugador.pos.x, y: 1, z: J.jugador.pos.z });
  if (P.velas.length === ORDEN_VELAS.length) {
    J.partida.flags.velas = true; completar('velas');
    const p = puerta_('mausoleo'); if (p) { p.bloqueada = false; setTimeout(() => { fijarPuerta('mausoleo', true); emit('sonido', { tipo: 'reja', x: p.x, y: 1, z: p.z }); emit('mensaje', 'La reja del mausoleo se abre sola, chirriando.'); }, 1200); }
  }
}
