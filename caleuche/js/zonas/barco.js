// 09 · El Caleuche. Casco iluminado (reutilizable a lo lejos y en el menú),
// cubierta, salón de baile, camarotes, comedor, bodega, sala del Capitán y el
// pasillo imposible ("sin mirar atrás").
import * as THREE from 'three';
import { J, emit, on, r, rng } from '../estado.js';
import { Constructor, M, mueble, exterior, figura, animarFigura, dibujarCara } from '../modelos.js';
import { mat, matBrillo, letrero, lienzoTex, tex } from '../texturas.js';
import { caja, quitarGrupo } from '../fisica.js';
import { BARCO, MUELLE, INICIO } from '../mapa.js';
import { puertaL, itL, rectL, vela, mundoL } from './util.js';
import { completar, hecho, decidir } from '../narrativa.js';
import { interactuable, puerta_, fijarPuerta } from '../interacciones.js';
import { DIALOGOS } from '../textos.js';

const F = () => (J.partida ? J.partida.flags : {});
export const CUBIERTA = 3.05;
const LARGO = 36, MANGA = 9;
export const PASILLO = { x: -150, y: -40, z0: 24, z1: -58 }; // el sector imposible, bajo tierra

// silueta del casco (planta), proa hacia −z
function formaCasco(escala = 1) {
  const s = new THREE.Shape(), L = LARGO / 2 * escala, B = MANGA / 2 * escala;
  s.moveTo(0, -L - 2 * escala); s.quadraticCurveTo(B, -L + 2 * escala, B, -L + 7 * escala); s.lineTo(B, L - 1 * escala); s.lineTo(B * 0.8, L); s.lineTo(-B * 0.8, L); s.lineTo(-B, L - 1 * escala); s.lineTo(-B, -L + 7 * escala); s.quadraticCurveTo(-B, -L + 2 * escala, 0, -L - 2 * escala);
  return s;
}
function velaTex() {
  return lienzoTex(32, 48, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = '#b8ad8a'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(80,60,40,.35)'; for (let i = 0; i < 6; i++) x.fillRect(0, i * 8, w, 1);
    const rnd = rng(9); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 7); x.fill(); }
    for (let i = 0; i < w; i += 3) x.fillRect(i, h - 2 - rnd() * 6, 2, 8);
    x.globalCompositeOperation = 'source-over';
  });
}

// casco + mástiles + velas + ventanas encendidas (sin colisiones). Sirve para
// el barco atracado, el que se ve navegando contra el viento y el del menú.
export function cascoCaleuche(o = {}) {
  const g = new THREE.Group(); const b = new Constructor(g, 'casco-visual'); b.colisionar = false;
  const casco = new THREE.ExtrudeGeometry(formaCasco(), { depth: CUBIERTA + 1.05, bevelEnabled: false }); casco.rotateX(Math.PI / 2); casco.translate(0, CUBIERTA - 0.15, 0);
  const uv = casco.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  b.geo(casco, M.tablasOscuras, 0, 0, 0);
  // franja amarilla y ventanas encendidas (dos corridas por banda)
  const win = M.luzBarco;
  for (const s of [-1, 1]) {
    b.caja(M.tejAmarilla, s * (MANGA / 2 + 0.02), CUBIERTA - 0.5, 0, 0.04, 0.3, LARGO - 8, { col: false });
    for (let z = -LARGO / 2 + 7; z < LARGO / 2 - 1; z += 1.7) for (const y of [1.3, 2.3]) b.caja(win, s * (MANGA / 2 + 0.03), y, z, 0.02, 0.36, 0.5, { col: false });
  }
  for (let x = -3; x <= 3; x += 1.5) b.caja(win, x, 4.3, LARGO / 2 + 0.03, 0.6, 0.5, 0.02, { col: false });
  // castillo de popa (sala del Capitán)
  if (!o.sinCastillo) b.caja(M.tablasOscuras, 0, CUBIERTA + 1.5, LARGO / 2 - 3, MANGA - 0.2, 3, 6, { col: false });
  b.caja(M.tejAmarilla, 0, CUBIERTA + 3.05, LARGO / 2 - 3, MANGA, 0.12, 6.2, { col: false });
  for (const s of [-1, 1]) for (const z of [-1.5, 0, 1.5]) b.caja(win, s * (MANGA / 2 - 0.05), CUBIERTA + 1.8, LARGO / 2 - 3 + z, 0.04, 0.6, 0.6, { col: false });
  // mástiles, vergas y velas rotas
  const vm = mat(velaTex(), { doble: true, alphaTest: 0.4 });
  for (const [z, h] of [[-10, 17], [-1, 20], [8, 15]]) {
    b.cil(M.tablasOscuras, 0, CUBIERTA + h / 2, z, 0.16, 0.24, h, 7);
    for (const k of [0.45, 0.72, 0.92]) {
      const w = (1.15 - k) * 9 + 1.5; b.cil(M.tablasOscuras, 0, CUBIERTA + h * k, z, 0.07, 0.07, w, 5, { rz: Math.PI / 2 });
      b.plano(vm, 0, CUBIERTA + h * k - 1.6, z + 0.15, w * 0.92, 3.0, { ajustar: true });
    }
  }
  // bauprés y mascarón
  b.cil(M.tablasOscuras, 0, CUBIERTA + 1.4, -LARGO / 2 - 4.5, 0.12, 0.18, 7, 6, { rx: Math.PI / 2 - 0.35 });
  b.caja(M.tejCrema, 0, CUBIERTA - 0.4, -LARGO / 2 - 1.8, 0.35, 1.2, 0.5, { col: false, rx: -0.4 });
  // faroles en la borda
  for (const z of [-12, -4, 4, 12]) for (const s of [-1, 1]) b.caja(M.luzBarco, s * (MANGA / 2 - 0.2), CUBIERTA + 1.3, z, 0.18, 0.28, 0.18, { col: false });
  b.terminar();
  // jarcia (líneas)
  const pts = [];
  for (const [z, h] of [[-10, 17], [-1, 20], [8, 15]]) for (const s of [-1, 1]) { pts.push(0, CUBIERTA + h, z, s * MANGA / 2, CUBIERTA + 0.8, z + 2.5); pts.push(0, CUBIERTA + h * 0.8, z, s * MANGA / 2, CUBIERTA + 0.8, z - 2); }
  const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(jg, new THREE.LineBasicMaterial({ color: 0x12100c })));
  if (o.luz !== false) { const l = new THREE.PointLight(0xffb060, 0, 30, 1.4); l.position.set(0, CUBIERTA + 2, 0); g.add(l); g.userData.luz = l; }
  return g;
}

export function construirBarco(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'barco';
  const el = mundo.barco = { invitados: [], musicos: [] };
  const X = BARCO.x, Z = BARCO.z;

  // casco visual (aparece con la llegada)
  const casco = cascoCaleuche({ luz: false, sinCastillo: true }); casco.position.set(X, 0, Z); grupo.add(casco); el.casco = casco;
  const interior = new THREE.Group(); grupo.add(interior);
  const b = new Constructor(interior, 'barco');
  const y = 0.35, yd = CUBIERTA, HB = 2.5;

  b.local(X, Z, 0, () => {
    /* ── cubierta ─────────────────────────────────────────────── */
    b.caja(M.tablas, 0, yd - 0.1, 0, MANGA - 0.4, 0.2, LARGO - 2, { fis: { suelo: 'madera' }, uv: 1.5 });
    b.caja(M.tablas, 0, yd - 0.1, -LARGO / 2 + 1, MANGA * 0.6, 0.2, 3, { fis: { suelo: 'madera' } });
    // borda (colisión) con hueco para la pasarela a estribor (x+, z −1..1)
    b.colision(-MANGA / 2 + 0.1, yd + 0.6, 0, 0.3, 1.2, LARGO - 4);
    b.colision(MANGA / 2 - 0.1, yd + 0.6, -LARGO / 4 - 0.5, 0.3, 1.2, LARGO / 2 - 3);
    b.colision(MANGA / 2 - 0.1, yd + 0.6, LARGO / 4 + 0.5, 0.3, 1.2, LARGO / 2 - 3);
    b.colision(0, yd + 0.6, -LARGO / 2 + 1.9, MANGA, 1.2, 0.3);
    for (const s of [-1, 1]) b.caja(M.tablasOscuras, s * (MANGA / 2 - 0.1), yd + 0.55, 0, 0.12, 1.1, LARGO - 4, { col: false });
    // mástiles (colisión)
    for (const z of [-10, -1, 8]) b.colision(0, yd + 1.5, z, 0.5, 3, 0.5);
    // escotilla al salón
    b.caja(M.tablasOscuras, 2.2, yd + 0.15, -2.5, 1.4, 0.3, 1.4);
    // castillo de popa: sala del Capitán (z 12..18), puerta en z 12
    b.caja(M.tablas, 0, yd + 0.02, LARGO / 2 - 3, MANGA - 0.6, 0.04, 5.6, { col: false });
    for (const [cx, cz, sx, sz] of [[-MANGA / 2 + 0.3, LARGO / 2 - 3.5, 0.2, 5], [MANGA / 2 - 0.3, LARGO / 2 - 3.5, 0.2, 5], [0, LARGO / 2 - 1.0, MANGA - 0.4, 0.2]]) b.caja(M.tablasOscuras, cx, yd + 1.5, cz, sx, 3, sz);
    b.caja(M.tejAmarilla, 0, yd + 3.05, LARGO / 2 - 3.5, MANGA, 0.12, 5.4, { col: false });
    b.plano(M.papelRosa, 0, yd + 1.5, LARGO / 2 - 1.15, MANGA - 0.6, 3, { ry: Math.PI });
    for (const s of [-1, 1]) b.plano(M.papelRosa, s * (MANGA / 2 - 0.45), yd + 1.5, LARGO / 2 - 3.5, 5, 3, { ry: -s * Math.PI / 2 });
    for (const s of [-1, 1]) { b.caja(M.tablasOscuras, s * 2.6, yd + 1.5, LARGO / 2 - 6, 3.4, 3, 0.2); }
    b.caja(M.tablasOscuras, 0, yd + 2.6, LARGO / 2 - 6, 1.8, 0.8, 0.2, { col: false });
    b.plano(mat(letrero(['CAPITÁN'], { w: 96, h: 24, fondo: '#2a1a10', color: '#d8b860', tam: 13 })), 0, yd + 2.6, LARGO / 2 - 6.12, 1.0, 0.25, { ajustar: true, ry: Math.PI });
    // mesa de cartas náuticas, silla alta, farol
    mueble.mesa(b, 0, yd, LARGO / 2 - 3.6, 2.6, 1.0, M.tablasOscuras);
    b.caja(M.papel, 0, yd + 0.8, LARGO / 2 - 3.6, 2.2, 0.01, 0.8, { col: false });
    b.caja(M.telaRoja, -0.6, yd + 0.84, LARGO / 2 - 3.5, 0.5, 0.08, 0.36, { col: false }); // el libro (otra copia, la verdadera)
    mundo.zona({ id: 'capitan', nombre: 'Sala del Capitán', ...rectL(b, -MANGA / 2, MANGA / 2, LARGO / 2 - 6, LARGO / 2 - 1), interior: true, techo: 'madera', suelo: 'madera', y0: yd - 0.5, y1: yd + 3.5, prioridad: 4, eco: 0.6 });

    /* ── bajo cubierta ────────────────────────────────────────── */
    b.caja(M.pisoClaro, 0, y - 0.1, 0, MANGA - 0.6, 0.2, LARGO - 6, { fis: { suelo: 'madera' } });
    b.caja(M.tablasOscuras, 0, yd - 0.25, 0, MANGA - 0.6, 0.06, LARGO - 6, { col: false }); // cielo
    for (const s of [-1, 1]) { b.caja(M.tablasOscuras, s * (MANGA / 2 - 0.35), y + HB / 2, 0, 0.2, HB + 0.4, LARGO - 6); }
    b.caja(M.tablasOscuras, 0, y + HB / 2, -LARGO / 2 + 3, MANGA, HB + 0.4, 0.2);
    b.caja(M.tablasOscuras, 0, y + HB / 2, LARGO / 2 - 3, MANGA, HB + 0.4, 0.2);
    // ojos de buey encendidos desde dentro
    for (const s of [-1, 1]) for (let z = -LARGO / 2 + 4; z < LARGO / 2 - 3; z += 1.7) b.caja(M.luzBarco, s * (MANGA / 2 - 0.46), y + 1.3, z, 0.02, 0.3, 0.3, { col: false });
    // tabiques: bodega (−15..−12), camarotes (−12..−4), salón (−4..8), comedor (8..15)
    const tab = (z, huecos) => { let x = -MANGA / 2 + 0.45; for (const [a, c] of huecos.concat([[MANGA / 2 - 0.45, 99]])) { if (a - x > 0.01) b.caja(M.papelRosa, (x + a) / 2, y + HB / 2, z, a - x, HB, 0.12); x = c; } };
    tab(-12, [[-0.6, 0.6]]); tab(-4, [[-0.8, 0.8]]); tab(8, [[-0.8, 0.8]]);
    // pasillo de camarotes (x −0.8..0.8) con 4 puertas
    for (const s of [-1, 1]) for (const [za, zb] of [[-12, -10.9], [-9.9, -7.9], [-6.9, -4]]) b.caja(M.papelRosa, s * 0.86, y + HB / 2, (za + zb) / 2, 0.12, HB, zb - za);
    for (const s of [-1, 1]) b.caja(M.papelRosa, s * 2.6, y + HB / 2, -8, 3.4, HB, 0.12);
    const camarote = (id, s, z0, simbolo, o = {}) => {
      puertaL(b, interior, 'camarote-' + id, s * 0.86, z0, 'z', { y, alto: 2.0, ancho: 1.0, color: '#4a2a1a', ...o });
      const [px, pz] = [s * 0.95, z0 + 0.5];
      b.plano(mat(letrero([simbolo], { w: 64, h: 20, fondo: '#d8c8a0', tam: 10, borde: false })), s * 0.79, y + 1.75, pz, 0.5, 0.16, { ry: -s * Math.PI / 2, ajustar: true });
      // litera
      b.caja(M.tablasOscuras, s * 3.6, y + 0.4, z0 + 0.6, 1.0, 0.8, 1.9);
      b.caja(M.telaCrema, s * 3.6, y + 0.82, z0 + 0.6, 0.9, 0.06, 1.8, { col: false });
      return { px, pz };
    };
    camarote('pez', -1, -10.9, 'PEZ'); camarote('estrella', -1, -7.9, 'ESTRELLA');
    camarote('campana', 1, -10.9, 'CAMPANA', { bloqueada: !hecho('libro'), textoBloqueada: 'No abre', mensajeBloqueada: 'Una campana pintada en la puerta. Está trabada. Del otro lado alguien tararea la música de la fiesta.' });
    camarote('mama', 1, -7.9, 'ANCLA');
    // carta de la mamá
    b.caja(M.papel, 3.2, y + 0.86, -5.6, 0.22, 0.01, 0.3, { col: false });
    itL(b, 3.2, y + 0.9, -5.6, { id: 'carta-mama', texto: 'Leer la carta', usar: () => J.inv.doc('carta-mama', true) });
    vela(b, interior, 2.4, y + 0.0, -4.6);
    // Rosa y Pedro (los pasajeros anteriores)
    const rosa = figura('mujer', { color: '#5a3a4a', colorPiel: 0xa8a8a0 }); const [rx, rz] = mundoL(b, -3.2, -9.6); rosa.position.set(rx, y, rz); rosa.rotation.y = Math.PI / 2; interior.add(rosa); el.rosa = rosa;
    const pedro = figura('invitado', { color: '#2a3a4a', colorPiel: 0xa0a8a8 }); const [pdx, pdz] = mundoL(b, -3.9, -5.2); pedro.position.set(pdx, y, pdz); pedro.rotation.y = -Math.PI / 2; interior.add(pedro); el.pedro = pedro;
    itL(b, -3.2, y + 1.4, -9.6, { id: 'rosa', texto: 'Hablarle', usar: () => emit('dialogo', { lineas: ['(Una mujer joven se peina frente a un espejo sin vidrio. No te mira.)', 'ROSA: ¿Ya es la hora del baile? Llevo un ratito esperando.', 'ROSA: Dile a la Elena que me guarde un pedazo de torta.'], voz: 'mujer' }) });
    itL(b, -3.9, y + 1.4, -5.2, { id: 'pedro', texto: 'Hablarle', usar: () => emit('dialogo', { lineas: ['(Un hombre mira por el ojo de buey. Afuera no hay mar: hay un cielo lleno de estrellas que no son de aquí.)', 'PEDRO: Las redes estaban llenas ese año. Llenitas.', 'PEDRO: Nadie preguntó por qué.'], voz: 'hombre' }) });
    // Tomás
    const tomas = figura('hermano', { color: '#3a4a3a', alto: 1.74 }); const [tx, tz] = mundoL(b, 3.6, -9.8); tomas.position.set(tx, y + 0.45, tz); tomas.rotation.y = Math.PI / 2 + 0.3; interior.add(tomas); el.tomas = tomas;
    itL(b, 3.5, y + 1.3, -9.8, { id: 'tomas', texto: 'Tomás', distancia: 2.6, cond: () => !J.partida.flags.encontroTomas, usar: () => emit('dialogo', { lineas: DIALOGOS.tomas, voz: 'tomas', alTerminar: () => { J.partida.flags.encontroTomas = true; completar('tomas'); const p = puerta_('proa'); if (p) p.bloqueada = false; emit('tomasEncontrado'); } }) });
    // bodega de proa (−15..−12): cajones de pescado, redes, el marinero de guardia
    for (let i = 0; i < 8; i++) mueble.caja(b, -3 + (i % 4) * 0.9, y + (i > 3 ? 0.6 : 0), -14.6 + (i % 2) * 0.2, 0.6, M.tablas);
    exterior.red(b, 3.6, y + 1.2, -13.5, -Math.PI / 2, 2, 1.2);
    mueble.barril(b, 3.2, y, -14.4); mueble.barril(b, 2.4, y, -14.6);
    puertaL(b, interior, 'proa', -0.6, -LARGO / 2 + 3.1, 'x', { y, ancho: 1.2, alto: 2.1, bloqueada: true, textoBloqueada: 'No abre', mensajeBloqueada: 'Una puerta en la proa. Detrás se escucha un pasillo muy largo, aunque el barco se acaba aquí.', material: mat(tex('tablas', '#2a1a10', 31)) });
    itL(b, 0, y + 1.1, -LARGO / 2 + 3.3, { id: 'cruzar-proa', texto: 'Cruzar la puerta', cond: () => J.partida.flags.encontroTomas, usar: () => entrarPasillo() });
    // salón de baile (−4..8)
    b.caja(M.pisoGris, 0, y + 0.015, 2, 6, 0.01, 8, { col: false, uv: 1 });
    for (const s of [-1, 1]) { mueble.mesa(b, s * 3.3, y, 2, 1.0, 5.0, M.tablasOscuras); b.caja(M.telaCrema, s * 3.3, y + 0.8, 2, 1.05, 0.02, 5.05, { col: false }); for (let z = 0; z < 5; z += 1) { b.cil(M.blanco, s * 3.3, y + 0.82, z, 0.12, 0.12, 0.02, 8); b.cil(M.botellaVerde, s * 3.4, y + 0.9, z + 0.4, 0.04, 0.04, 0.2, 6); } }
    // tarima de los músicos
    b.caja(M.tablasOscuras, 0, y + 0.15, 7.1, 4, 0.3, 1.6, { fis: { suelo: 'madera' } });
    // guirnaldas de ampolletas de colores
    for (let z = -3.5; z < 8; z += 1.1) for (const s of [-1, 1]) b.caja(z % 2 > 1 ? M.luzBarco : M.luzRoja, s * (1.2 + ((z * 7) % 3) * 0.3), y + 2.2, z, 0.08, 0.1, 0.08, { col: false });
    // comedor (8..15): mesa larga, atril con el libro de pasajeros
    mueble.mesa(b, 0, y, 11.5, 1.2, 4.4, M.maderaRoja);
    for (let z = 10; z < 13.5; z += 0.9) for (const s of [-1, 1]) mueble.silla(b, s * 0.95, y, z, -s * Math.PI / 2);
    b.caja(M.papel, 0.2, y + 0.79, 9.8, 0.2, 0.01, 0.28, { col: false });
    itL(b, 0.2, y + 0.82, 9.8, { id: 'menu-fiesta', texto: 'Leer el menú', usar: () => J.inv.doc('menu-fiesta', true) });
    b.caja(M.tablasOscuras, -3.3, y + 0.55, 13.8, 0.6, 1.1, 0.5);
    b.caja(M.telaRoja, -3.3, y + 1.16, 13.8, 0.55, 0.1, 0.4, { col: false, rx: -0.3 });
    itL(b, -3.3, y + 1.2, 13.8, { id: 'libro-pasajeros', texto: 'Abrir el libro de pasajeros', usar: () => J.puzles.abrir('libro') });
    // escalera/escotilla (sube a cubierta)
    b.caja(M.madera, 2.2, y + 1.2, -2.5, 0.8, 0.08, 2.4, { col: false, rx: 0.9 });
  });
  // escotilla: bajar / subir
  const [hx, hz] = [X + 2.2, Z - 2.5];
  interactuable({ id: 'escotilla-bajar', x: hx, y: yd + 0.4, z: hz, r: 0.7, texto: 'Bajar al salón', usar: () => emit('teleport', { x: hx - 1.2, y, z: hz + 1.4, yaw: Math.PI, texto: 'Bajas. El ruido de la fiesta te envuelve de golpe.' }) });
  interactuable({ id: 'escotilla-subir', x: hx, y: y + 1.3, z: hz - 0.3, r: 0.6, texto: 'Subir a cubierta', usar: () => emit('teleport', { x: hx - 1.4, y: yd, z: hz, yaw: Math.PI, texto: 'Subes a cubierta. La lluvia ya no moja.' }) });

  /* ── invitados, músicos y la mamá ───────────────────────────── */
  const nombres = [['Don Luis', '#4a3a2a', true], ['Sra. Mansilla', '#6a2a3a', false, true], ['Cárcamo', '#2a3a4a', true], ['Sra. Cárcamo', '#5a5a3a', false, true], ['Oyarzún', '#3a2a2a'], ['Vera', '#3a4a5a', false, true], ['Andrade', '#2a4a3a', true], ['Niña Vera', '#7a5a6a', false, true]];
  nombres.forEach(([n, c, sombrero, falda], i) => {
    const f = figura('invitado', { color: c, sombrero, falda, alto: n === 'Niña Vera' ? 1.3 : 1.62 + (i % 3) * 0.06, sem: 40 + i });
    const a = i / nombres.length * Math.PI * 2;
    f.userData.centro = { x: X + Math.cos(a) * 1.6, z: Z + 2 + Math.sin(a) * 2.2 }; f.userData.a = a; f.userData.nombre = n;
    f.position.set(f.userData.centro.x, y, f.userData.centro.z); interior.add(f); el.invitados.push(f);
  });
  for (const [i, inst] of [['acordeón', 0], ['guitarra', 1], ['bombo', 2]].entries()) {
    const f = figura('invitado', { color: '#1a1a20', sombrero: true, sem: 70 + i }); f.position.set(X - 1.3 + i * 1.3, y + 0.3, Z + 7.3); f.rotation.y = Math.PI; interior.add(f); el.musicos.push(f);
    const ins = new THREE.Mesh(i === 2 ? new THREE.CylinderGeometry(0.28, 0.28, 0.3, 10) : new THREE.BoxGeometry(i ? 0.25 : 0.4, i ? 0.7 : 0.35, 0.12), i === 1 ? M.madera : i === 2 ? M.telaRoja : M.metalRojo);
    ins.position.set(0, 1.0, -0.22); if (i === 1) ins.rotation.z = 0.9; if (i === 2) ins.rotation.x = Math.PI / 2; f.add(ins);
  }
  const mama = figura('mujer', { color: '#2a3040', colorPiel: 0xb4aca0 }); mama.position.set(X + 3.0, y, Z + 4.6); mama.rotation.y = -Math.PI / 2 + Math.PI; interior.add(mama); el.mama = mama;
  interactuable({ id: 'mama', x: X + 3.0, y: y + 1.2, z: Z + 4.6, r: 0.6, distancia: 2.6, texto: 'Mamá', usar: () => emit('dialogo', { lineas: DIALOGOS.mama, voz: 'mama', alTerminar: () => completar('salon') }) });
  el.itDonLuis = interactuable({ id: 'don-luis', x: 0, y: y + 1.4, z: 0, r: 0.5, distancia: 2.4, cond: () => !J.partida.decisiones.brindis, texto: 'Don Luis', usar: () => {
    emit('dialogo', { lineas: DIALOGOS.invitadosSaludo.concat(DIALOGOS.brindis), voz: 'hombre', alTerminar: () => emit('eleccion', { titulo: '¿Brindas con Don Luis?', opciones: [
      { texto: 'Brindar con una chichita', fn: () => { decidir('brindis', 'si'); emit('brindis', true); emit('mensaje', 'La chicha es dulce y tibia. Por un momento te acuerdas de todos los bailes. De todos.'); } },
      { texto: '«No tomo, gracias»', fn: () => { decidir('brindis', 'no'); emit('brindis', false); emit('mensaje', 'Don Luis deja de sonreír un segundo. Después sigue bailando, como si no te hubiera visto.'); } },
    ] }) });
  } });
  el.donLuis = el.invitados[0];

  // animación de la fiesta
  mundo.actualizable((dt, t) => {
    if (!interior.visible) return;
    for (const f of el.invitados) {
      const a = f.userData.a + t * 0.25; f.position.x = f.userData.centro.x + Math.sin(a * 2) * 0.4; f.position.z = f.userData.centro.z + Math.cos(a) * 0.4;
      f.rotation.y = a * 2 + (f.userData.mira ? Math.atan2(J.jugador.pos.x - f.position.x, J.jugador.pos.z - f.position.z) - a * 2 : 0);
      animarFigura(f, 'bailar', t, F().musicaLenta ? 0.4 : 1);
    }
    for (const [i, f] of el.musicos.entries()) { animarFigura(f, 'quieto', t); f.userData.p.bi.rotation.x = -0.8 + Math.sin(t * (6 + i)) * 0.25; f.userData.p.bd.rotation.x = -0.9 + Math.cos(t * (6 + i)) * 0.3; }
    const dl = el.donLuis, it = el.itDonLuis; if (dl && it) { it.x = dl.position.x; it.z = dl.position.z; }
    animarFigura(el.tomas, 'quieto', t); animarFigura(el.rosa, 'mirar', t); animarFigura(el.pedro, 'mirar', t, 0.3);
  });

  /* ── pasarela al muelle (aparece con el barco) ──────────────── */
  const pasarela = new THREE.Group(); grupo.add(pasarela);
  const bp = new Constructor(pasarela, 'pasarela'); bp.colisionar = false;
  const xa = MUELLE.x1, xb = X + MANGA / 2 - 0.2, n = 6;
  for (let i = 0; i < n; i++) { const t0 = (i + 0.5) / n; bp.caja(M.tablasOscuras, xa + (xb - xa) * t0, MUELLE.y + (yd - MUELLE.y) * ((i + 1) / n) - 0.1, MUELLE.z, Math.abs(xb - xa) / n + 0.05, 0.2, 1.6); }
  for (const s of [-1, 1]) bp.caja(M.cuerda || M.madera, (xa + xb) / 2, (MUELLE.y + yd) / 2 + 0.9, MUELLE.z + s * 0.8, Math.abs(xb - xa), 0.05, 0.05, { col: false, rz: Math.atan2(yd - MUELLE.y, xa - xb) });
  bp.terminar();
  const ponerPasarela = (on) => {
    quitarGrupo('pasarela'); quitarGrupo('barrera-muelle');
    if (on) { for (let i = 0; i < n; i++) { const x0 = xa + (xb - xa) * i / n, x1 = xa + (xb - xa) * (i + 1) / n; caja(x0, x1, -1, MUELLE.y + (yd - MUELLE.y) * ((i + 1) / n), MUELLE.z - 0.8, MUELLE.z + 0.8, { grupo: 'pasarela', suelo: 'madera' }); caja(x0, x1, 0, 6, MUELLE.z - 1.0, MUELLE.z - 0.8, { grupo: 'pasarela' }); caja(x0, x1, 0, 6, MUELLE.z + 0.8, MUELLE.z + 1.0, { grupo: 'pasarela' }); } }
    else caja(MUELLE.x1 - 0.3, MUELLE.x1, 0, 4, MUELLE.z - 2, MUELLE.z + 2, { grupo: 'barrera-muelle' });
  };
  el.ponerPasarela = ponerPasarela;
  mundo.disparador({ id: 'abordar', x0: X + 1, x1: X + MANGA / 2, z0: Z - 1.5, z1: Z + 1.5, y0: yd - 0.5, y1: yd + 2, una: true, entrar: () => completar('abordar') });
  mundo.disparador({ id: 'entrar-salon', x0: X - 4, x1: X + 4, z0: Z - 4, z1: Z + 8, y0: -0.5, y1: 2.5, una: true, entrar: () => emit('entrarSalon') });
  mundo.zona({ id: 'salon', nombre: 'Salón de baile', x0: X - 4.5, x1: X + 4.5, z0: Z - 15, z1: Z + 15, y0: -0.5, y1: 2.8, interior: true, techo: 'madera', suelo: 'madera', prioridad: 3 });
  mundo.zona({ id: 'cubierta', nombre: 'Cubierta', x0: X - 4.5, x1: X + 4.5, z0: Z - 18, z1: Z + 18, y0: 2.8, y1: 9, suelo: 'madera', prioridad: 2 });

  /* ── el pasillo imposible ──────────────────────────────────── */
  const pas = new THREE.Group(); grupo.add(pas); el.pasillo = pas;
  const bpz = new Constructor(pas, 'pasillo');
  const P = PASILLO, Lp = P.z0 - P.z1, cz = (P.z0 + P.z1) / 2;
  bpz.local(P.x, 0, 0, () => {
    bpz.caja(M.tablasOscuras, 0, P.y - 0.1, cz, 2.6, 0.2, Lp + 2, { fis: { suelo: 'madera' } });
    bpz.caja(M.tablasOscuras, 0, P.y + 2.7, cz, 2.6, 0.2, Lp + 2);
    for (const s of [-1, 1]) { bpz.caja(M.papelRosa, s * 1.3, P.y + 1.3, cz, 0.2, 2.8, Lp + 2); }
    bpz.caja(M.tablasOscuras, 0, P.y + 1.3, P.z0 + 1.1, 2.6, 2.8, 0.2); bpz.caja(M.tablasOscuras, 0, P.y + 1.3, P.z1 - 1.1, 2.6, 2.8, 0.2);
    bpz.caja(M.telaRoja, 0, P.y + 0.012, cz, 1.2, 0.01, Lp, { col: false, uv: 1 });
    let k = 0;
    for (let z = P.z0 - 4; z > P.z1 + 2; z -= 5.5) {
      const s = k % 2 ? 1 : -1; k++;
      bpz.caja(M.tablasOscuras, s * 1.18, P.y + 1.05, z, 0.05, 2.1, 0.95, { col: false }); // puertas falsas
      bpz.plano(mat(letrero([String(1970 + (k % 5) * 7)], { w: 48, h: 24, fondo: '#d8c8a0', tam: 12, borde: false })), s * 1.15, P.y + 1.9, z, 0.3, 0.15, { ry: -s * Math.PI / 2, ajustar: true });
      bpz.caja(M.luzBarco, -s * 1.17, P.y + 1.9, z - 2.5, 0.06, 0.2, 0.14, { col: false });
      if (k % 3 === 0) bpz.plano(mat(lienzoTex(16, 20, (x) => { x.fillStyle = '#3a2a1a'; x.fillRect(0, 0, 16, 20); x.fillStyle = '#9b8a70'; x.fillRect(5, 4, 6, 7); x.fillStyle = '#000'; x.fillRect(6, 6, 1, 1); x.fillRect(9, 6, 1, 1); })), -s * 1.17, P.y + 1.4, z - 1, 0.4, 0.5, { ry: s * Math.PI / 2, ajustar: true });
    }
  });
  bpz.terminar();
  for (let z = P.z0 - 6.5; z > P.z1; z -= 11) mundo.fuente({ x: P.x, y: P.y + 2.2, z, color: 0xff7040, intensidad: 1.0, dist: 8, parpadeo: 0.08 });
  mundo.zona({ id: 'pasillo', nombre: 'Pasillo', x0: P.x - 2, x1: P.x + 2, z0: P.z1 - 2, z1: P.z0 + 2, y0: P.y - 2, y1: P.y + 4, interior: true, techo: 'madera', suelo: 'madera', prioridad: 6, eco: 1, niebla: 0.06 });
  mundo.disparador({ id: 'fin-pasillo', x0: P.x - 2, x1: P.x + 2, z0: P.z1 - 2, z1: P.z1 + 2.5, y0: P.y - 2, y1: P.y + 4, entrar: () => salirPasillo() });

  function entrarPasillo() {
    F().enPasillo = true; F().pasilloFallos = F().pasilloFallos || 0;
    emit('teleport', { x: P.x, y: P.y, z: P.z0 - 0.5, yaw: 0, fundido: true, texto: 'El pasillo sigue y sigue. Detrás, alguien dice tu nombre.' });
    emit('pasilloInicio');
  }
  el.reiniciarPasillo = () => { F().pasilloFallos = (F().pasilloFallos || 0) + 1; emit('pasilloMirasteAtras', F().pasilloFallos); emit('teleport', { x: P.x, y: P.y, z: P.z0 - 0.5, yaw: 0, fundido: true, texto: 'Miraste. El pasillo vuelve a empezar.' }); };
  function salirPasillo() {
    if (!F().enPasillo) return;
    F().enPasillo = false;
    completar('pasillo');
    emit('teleport', { ...INICIO[6], fundido: true, texto: 'La última puerta da a cubierta. Detrás de ti ya no hay pasillo: solo la puerta de la sala del Capitán.' });
  }
  // vigilar que no mire atrás dentro del pasillo
  mundo.actualizable((dt) => {
    if (!F().enPasillo || !J.jugador || J.modo !== 'juego') return;
    const jg = J.jugador; if (jg.pos.y > P.y + 3 || jg.pos.y < P.y - 3) return;
    let a = jg.yaw % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2;
    if (Math.abs(a) > Math.PI * 0.62) { el.mirando = (el.mirando || 0) + dt; if (el.mirando > 0.35) { el.mirando = 0; el.reiniciarPasillo(); } }
    else el.mirando = 0;
  });

  /* ── el Capitán ─────────────────────────────────────────────── */
  const cap = figura('capitan', {}); cap.position.set(X, yd, Z + LARGO / 2 - 2.1); cap.rotation.y = Math.PI; interior.add(cap); el.capitan = cap;
  mundo.fuente({ x: X, y: yd + 2, z: Z + LARGO / 2 - 1.6, color: 0xffb060, intensidad: 1.4, dist: 7, parpadeo: 0.1 });
  interactuable({ id: 'capitan', x: X, y: yd + 2.0, z: Z + LARGO / 2 - 2.1, r: 0.8, distancia: 3.4, cond: () => J.partida.capitulo === 6 && !J.partida.flags.finalElegido, texto: 'El Capitán', usar: () => emit('dialogo', { lineas: DIALOGOS.capitan, voz: 'capitan', alTerminar: () => emit('eleccionFinal') }) });
  mundo.actualizable((dt, t) => { if (!interior.visible) return; animarFigura(cap, 'mirar', t, 0.3); if (cap.userData.farol) cap.userData.farol.material.color.setHSL(0.08, 1, 0.5 + Math.sin(t * 9) * 0.1); });

  // luces del barco
  for (const [x, z, c] of [[0, 2, 0xffb060], [0, -8, 0xffa050], [0, 11.5, 0xffb060], [0, -14, 0xd08040], [0, -2, 0xffc070]]) mundo.fuente({ x: X + x, y: (z === -2 ? yd + 2.5 : 2.4), z: Z + z, color: c, intensidad: 1.5, dist: 9, parpadeo: 0.03, encendida: () => grupo.visible });

  b.terminar();
  mundo.sector(grupo, X, Z, 40); mundo.sectores[mundo.sectores.length - 1].siempre = true;

  // visibilidad según la historia
  const actualizar = () => {
    const ver = !!F().barco || (J.partida && J.partida.capitulo >= 6);
    casco.visible = interior.visible = ver; pasarela.visible = ver;
    ponerPasarela(ver);
    const p = puerta_('camarote-campana'); if (p) p.bloqueada = !hecho('libro');
    const q = puerta_('proa'); if (q) q.bloqueada = !F().encontroTomas;
  };
  el.actualizar = actualizar;
  on('cargarPartida', actualizar); on('capitulo', actualizar);
  on('objetivo', id => { if (id === 'libro') { const p = puerta_('camarote-campana'); if (p) { p.bloqueada = false; } } });
  on('llegaBarco', () => { F().barco = true; actualizar(); emit('barcoAtraca'); });
  actualizar();
  for (let z = -10; z <= 12; z += 4) mundo.nodo(X, Z + z, 'barco', y);
  return grupo;
}
