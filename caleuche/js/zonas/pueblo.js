// 02 · Calle principal de Puerto Escondido: casas vecinas (con interiores),
// casas cerradas, almacén Don Luis, cabina telefónica, paradero, postes,
// autos, animita y la orilla (portones hacia el muelle y los palafitos).
import * as THREE from 'three';
import { J, emit, ri, elegir, r } from '../estado.js';
import { Constructor, M, casa, mueble, exterior } from '../modelos.js';
import { mat, matBrillo, letrero, lienzoTex, matVentana, tex } from '../texturas.js';
import { VECINAS, DECORADO, ALMACEN, CABINA, PARADERO, COSTA, MUELLE, PALAFITOS, IGLESIA } from '../mapa.js';
import { puertaL, itL, rectL, ampolleta, vela, pantalla, dibujarEstatica, leerDoc, vapor, mundoL } from './util.js';
import { completar, hecho } from '../narrativa.js';
import { interactuable } from '../interacciones.js';
import { DIALOGOS } from '../textos.js';

const F = () => (J.partida ? J.partida.flags : {});
const cap = () => (J.partida ? J.partida.capitulo : 1);

// árbol low poly (tronco + copas cónicas que se mecen)
export function arbol(b, x, z, s = 1, tipo = 0) {
  b.cil(M.corteza, x, 1.6 * s, z, 0.14 * s, 0.22 * s, 3.2 * s, 6, { col: true });
  if (tipo === 0) for (let i = 0; i < 3; i++) b.cono(M.hojas, x, (2.6 + i * 1.1) * s, z, (1.9 - i * 0.5) * s, 2.0 * s, 7, { ry: i });
  else { b.caja(M.hojasClaras, x, 3.6 * s, z, 2.6 * s, 1.6 * s, 2.4 * s, { col: false, ry: 0.4 }); b.caja(M.hojas, x + 0.4 * s, 4.4 * s, z - 0.2 * s, 1.8 * s, 1.2 * s, 1.8 * s, { col: false, ry: 1.1 }); }
}

// farol de la calle con ampolleta que se puede apagar
function farolCalle(b, grupo, x, z, encendida, o = {}) {
  b.cil(M.madera, x, 3.5, z, 0.1, 0.14, 7, 6, { col: true });
  b.caja(M.metal, x - 0.45, 6.2, z, 0.9, 0.05, 0.05, { col: false });
  b.caja(M.metal, x - 0.9, 6.1, z, 0.36, 0.1, 0.24, { col: false });
  const bulbo = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.16), matBrillo(null, { color: 0xffd88a, unico: true }));
  bulbo.position.set(x - 0.9, 6.03, z); grupo.add(bulbo);
  return J.mundo.fuente({ x: x - 0.9, y: 5.8, z, color: 0xffb860, intensidad: 2.6, dist: 16, parpadeo: o.parpadeo || 0.02, encendida: () => { const on = encendida(); bulbo.material.color.setHex(on ? 0xffd88a : 0x24231f); return on; } });
}

// cables entre postes
function cable(grupo, a, b2, y = 6.7) {
  const n = 8, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(a[0] + (b2[0] - a[0]) * t, y - Math.sin(t * Math.PI) * 0.55, a[1] + (b2[1] - a[1]) * t)); }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x0a0c0d })); grupo.add(l);
}

export function construirPueblo(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'pueblo';
  const b = new Constructor(grupo, 'pueblo');
  const apagado = () => !F().apagon;

  /* ── calle de ripio, charcos y bordes ─────────────────────────── */
  b.caja(M.ripio, 0, 0.01, -3, 8, 0.02, 126, { col: false });
  for (const z of [-50, -31, -12, 4, 21, 38, 52]) b.caja(M.agua, ri(-2, 2), 0.025, z, 1.4 + r() * 1.6, 0.01, 0.9 + r() * 1.4, { col: false });
  // cunetas con piedras
  for (let z = -66; z < 60; z += 3.1) for (const sx of [-4.4, 4.4]) b.caja(M.piedraOsc, sx + (r() - 0.5) * 0.3, 0.08, z, 0.4, 0.16, 0.5, { col: false, ry: r() });
  // calle transversal hacia el almacén y la costa
  b.caja(M.ripio, -20, 0.012, -2, 28, 0.02, 5, { col: false });
  b.caja(M.ripio, -20, 0.012, 42, 28, 0.02, 4, { col: false });
  b.caja(M.ripio, -21, 0.012, MUELLE.z, 26, 0.02, 4.5, { col: false });

  /* ── letrero de entrada ──────────────────────────────────────── */
  b.local(3.2, 56, 0, () => {
    for (const a of [-0.9, 0.9]) b.cil(M.madera, a, 1, 0, 0.06, 0.06, 2, 5, { col: true });
    b.plano(mat(letrero(['PUERTO ESCONDIDO', 'Comuna de Quinchao · 412 hab.'], { w: 192, h: 64, fondo: '#2f4a3a', color: '#e8e0c8', tam: 15, titulo: true, manchas: true })), 0, 1.7, 0.05, 2.2, 0.75, { ajustar: true });
    b.plano(mat(letrero(['PUERTO ESCONDIDO', 'Comuna de Quinchao · 412 hab.'], { w: 192, h: 64, fondo: '#2f4a3a', color: '#e8e0c8', tam: 15, titulo: true, manchas: true })), 0, 1.7, -0.05, 2.2, 0.75, { ajustar: true, ry: Math.PI });
  });

  /* ── postes, cables y faroles ────────────────────────────────── */
  const postes = [];
  for (let z = -62; z <= 56; z += 14) { exterior.poste(b, 6.2, z); postes.push([6.2, z]); }
  for (let i = 1; i < postes.length; i++) cable(grupo, postes[i - 1], postes[i]);
  [[-48], [-20], [8], [36]].forEach(([z], i) => farolCalle(b, grupo, 6.2, z + 7, apagado, { parpadeo: i === 2 ? 0.12 : 0.02 }));

  /* ── casas vecinas con interior ──────────────────────────────── */
  const revisar = (id, texto) => () => {
    const p = J.partida; if (!p) return;
    if (!p.casas[id]) { p.casas[id] = 1; emit('casaRevisada', id); if (texto) emit('mensaje', texto); }
    const n = Object.keys(p.casas).length;
    if (n >= 3) completar('casas'); else emit('objetivoProgreso', { id: 'casas', n });
  };
  const vecinas = {};
  for (const v of VECINAS) {
    const ventana = matVentana(v.id === 'carcamo' || v.id === 'mansilla', v.id.length);
    b.local(v.x, v.z, v.rot, () => {
      const c = casa(b, { ancho: 9, fondo: 8, alto: 2.7, tej: M[v.tej], techo: v.id === 'vera' ? M.zinc : M.zinc, altoTecho: 2.1, puertaX: -1.2, luz: ventana, pared: v.id === 'oyarzun' ? M.papelAzul : v.id === 'mansilla' ? M.papelRosa : M.papel, ventanasFrente: [], ventanasFrente2: [0.9], ventanasIzq: [0], ventanasDer: [-1.5, 1.5], ventanasAtras: [-2, 2], porche: v.id === 'carcamo' });
      const y = c.piso;
      const zonaR = rectL(b, -4.5, 4.5, -4, 4);
      mundo.zona({ id: 'casa-' + v.id, nombre: v.nombre, ...zonaR, interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 3.2 });
      vecinas[v.id] = { x: v.x, z: v.z };
      puertaL(b, grupo, 'puerta-' + v.id, -1.2 - 0.5, 4 - 0.09, 'x', { abierta: v.id === 'vera', color: v.id === 'vera' ? '#6a4030' : '#4b3a2c', sem: v.x | 0 });
      mueble.alfombra(b, 0.5, y, 0, 3.2, 2.2, v.id === 'oyarzun' ? M.telaAzul : M.telaRoja);
      ampolleta(b, grupo, 0, y + 2.35, 0, () => false);
      if (v.id === 'carcamo') {
        // la once servida y caliente: cuatro tazas, pan amasado, vapor. Nadie.
        mueble.mesa(b, 0.8, y, -0.6, 1.6, 0.9, M.madera);
        for (const [a, c2, ry] of [[-0.4, -1.4, 0], [0.4, -1.4, 0.4], [-0.4, 0.3, Math.PI + 0.6], [1.9, -0.6, -Math.PI / 2 + 0.3]]) mueble.silla(b, a + 0.8, y, c2 + 0.2, ry);
        for (const [a, c2] of [[0.4, -0.85], [1.2, -0.85], [0.4, -0.35], [1.2, -0.35]]) { b.cil(M.blanco, a, y + 0.8, c2, 0.06, 0.05, 0.08, 6); b.cil(M.blanco, a, y + 0.785, c2, 0.1, 0.1, 0.01, 8); }
        b.caja(M.telaCrema, 0.8, y + 0.82, -0.6, 0.3, 0.08, 0.2, { col: false });
        vapor(grupo, ...(() => { const [x, z] = mundoL(b, 0.4, -0.85); return [x, y + 0.86, z]; })());
        vapor(grupo, ...(() => { const [x, z] = mundoL(b, 1.2, -0.35); return [x, y + 0.86, z]; })());
        vela(b, grupo, 0.8, y + 0.79, -0.95);
        mueble.estufaLena(b, -3.4, y, -3.0);
        mueble.aparador(b, 3.6, y, -3.4);
        mueble.sillon(b, -2.6, y, 1.8, Math.PI / 2);
        mueble.radio(b, 3.7, y + 0.9, -3.2);
        itL(b, 0.8, y + 0.85, -0.6, { id: 'once-carcamo', texto: 'Mirar la mesa', usar: revisar('carcamo', 'El té está caliente. Hay cuatro tazas servidas y el pan recién cortado. Las sillas están corridas, como si se hubieran parado todos al mismo tiempo.') });
        itL(b, 1.6, y + 0.82, -0.3, { id: 'nota-carcamo', texto: 'Leer la lista', usar: () => { J.inv.doc('nota-carcamo', true); revisar('carcamo')(); } });
        b.plano(mat(letrero(['Pan, té...', 'no salir', 'no salir'], { w: 48, h: 64, fondo: '#d8d0b8', tam: 7 })), 1.6, y + 0.795, -0.3, 0.16, 0.22, { rx: -Math.PI / 2, ajustar: true });
      } else if (v.id === 'oyarzun') {
        // televisor con estática encendido con la luz cortada; una mecedora que se mueve sola
        mueble.tele(b, 3.6, y + 0.5, 1.2, -Math.PI / 2);
        const pant = pantalla(b, grupo, 3.29, y + 0.78, 1.2, -Math.PI / 2, 0.42, 0.32);
        mueble.sillon(b, 0, y, 1.0, Math.PI / 2, M.telaAzul);
        mueble.cama(b, -2.8, y, -2.6, Math.PI / 2, M.telaRoja);
        mueble.armario(b, 3.6, y, -3.2, -Math.PI / 2);
        mueble.mesa(b, -1.4, y, 2.6, 1.0, 0.7);
        for (const [a, c2] of [[-3.8, 0.5], [-3.8, 1.3]]) mueble.cuadro(b, a, y + 1.6, c2, Math.PI / 2, 0.4, 0.3, M.tablasOscuras); // vueltos contra la pared
        const mec = new THREE.Group(); const [mx, mz] = mundoL(b, -1.6, -0.6); mec.position.set(mx, y, mz); mec.rotation.y = b.rotY() + 0.6;
        const mm = M.madera;
        const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), mm); asiento.position.y = 0.45; mec.add(asiento);
        const resp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.05), mm); resp.position.set(0, 0.8, -0.25); resp.rotation.x = -0.15; mec.add(resp);
        for (const sx of [-0.24, 0.24]) { const arco = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), mm); arco.position.set(sx, 0.05, 0); mec.add(arco); }
        grupo.add(mec);
        mundo.actualizable((dt, t) => { if (!grupo.visible) return; mec.rotation.x = Math.sin(t * 1.7) * 0.09 * (F().mecedoraQuieta ? 0 : 1); if ((t * 10 | 0) % 2 === 0) dibujarEstatica(pant.userData.tex, 0.7 + Math.random() * 0.3); });
        mundo.fuente({ ...(() => { const [x, z] = mundoL(b, 2.8, 1.2); return { x, z }; })(), y: y + 0.9, color: 0x9ab0c8, intensidad: 0.9, dist: 6, parpadeo: 0.3 });
        itL(b, 3.29, y + 0.78, 1.2, { id: 'tele-oyarzun', texto: 'Mirar el televisor', usar: () => { revisar('oyarzun')(); emit('televisorOyarzun'); } });
        itL(b, -1.6, y + 0.6, -0.6, { id: 'mecedora', texto: 'Detener la mecedora', usar: () => { F().mecedoraQuieta = true; revisar('oyarzun', 'La detienes con la mano. Está tibia, como si alguien se acabara de parar.')(); } });
        itL(b, -3.8, y + 1.6, 0.9, { id: 'cuadros-oyarzun', texto: 'Dar vuelta los cuadros', usar: () => emit('mensaje', 'Todos los cuadros de la casa están vueltos contra la pared. Detrás de uno, a lápiz: «para que no nos vean irnos».') });
        b.caja(M.tablas, 3.5, y + 0.92, -3.2, 0.2, 0.1, 0.1, { col: false });
        itL(b, 3.3, y + 1.0, -3.2, { id: 'pila-oyarzun', texto: 'Revisar el cajón', cond: () => !F().pilaOyarzun, usar: () => { F().pilaOyarzun = true; J.inv.dar('pila', 1); revisar('oyarzun')(); } });
      } else if (v.id === 'mansilla') {
        mueble.cocina(b, -3.5, y, -3.3);
        b.cil(M.metal, -3.5, y + 1.02, -3.3, 0.18, 0.16, 0.22, 8);
        vapor(grupo, ...(() => { const [x, z] = mundoL(b, -3.5, -3.3); return [x, y + 1.15, z]; })());
        mueble.mesa(b, -1.2, y, -1.6, 1.2, 0.8);
        mueble.silla(b, -1.2, y, -0.9, Math.PI);
        mueble.cama(b, 3.2, y, -2.6, -Math.PI / 2, M.telaVerde);
        mueble.estante(b, 3.9, y, 1.4, -Math.PI / 2, 1.4, false);
        mueble.estufaLena(b, -3.6, y, 1.8);
        vela(b, grupo, -1.0, y + 0.79, -1.8);
        b.plano(mat(letrero(['Hijo:'], { w: 48, h: 64, fondo: '#d8d0b8', tam: 8 })), -1.4, y + 0.795, -1.5, 0.18, 0.24, { rx: -Math.PI / 2, ajustar: true });
        itL(b, -1.4, y + 0.82, -1.5, { id: 'carta-mansilla', texto: 'Leer la carta', usar: () => { J.inv.doc('carta-mansilla', true); revisar('mansilla')(); } });
        itL(b, -3.5, y + 1.1, -3.3, { id: 'olla', texto: 'Mirar la olla', usar: revisar('mansilla', 'Cazuela de cordero. Hierve hace rato: casi no le queda caldo. Apagas el gas.') });
        itL(b, 3.2, y + 0.6, -2.6, { id: 'cama-mansilla', texto: 'Revisar la cama', usar: () => emit('mensaje', 'Las sábanas están húmedas y huelen a sal.') });
      } else if (v.id === 'vera') {
        // puerta abierta golpeando, piso mojado, huellas de pies descalzos hacia el mar
        b.caja(M.agua, -1.2, y + 0.022, 2.4, 1.6, 0.01, 3, { col: false });
        for (let i = 0; i < 7; i++) b.caja(M.barro, -1.4 + (i % 2) * 0.35, y + 0.026, 3.4 - i * 0.7, 0.12, 0.005, 0.26, { col: false });
        mueble.cama(b, 3.2, y, -2.6, -Math.PI / 2);
        mueble.cama(b, 3.2, y, 0.2, -Math.PI / 2, M.telaRoja);
        mueble.mesa(b, -2.4, y, -2.2, 1.2, 0.8);
        mueble.armario(b, -3.9, y, 1.6, Math.PI / 2);
        mueble.lena(b, -3.6, y, -3.3);
        vela(b, grupo, -2.2, y + 0.79, -2.4, () => !F().velaVeraTomada);
        itL(b, -2.2, y + 0.9, -2.4, { id: 'vela-vera', texto: 'Tomar la vela', cond: () => !F().velaVeraTomada, usar: () => { F().velaVeraTomada = true; J.inv.dar('vela', 1); revisar('vera')(); } });
        itL(b, -1.2, y + 0.2, 2.2, { id: 'huellas-vera', texto: 'Mirar las huellas', usar: revisar('vera', 'Huellas de pies descalzos, mojadas, salen de las piezas hacia la puerta. Ninguna vuelve.') });
        itL(b, 3.2, y + 0.6, 0.2, { id: 'pila-vera', texto: 'Revisar bajo la almohada', cond: () => !F().pilaVera, usar: () => { F().pilaVera = true; J.inv.dar('pila', 1); emit('mensaje', 'Una pila y una estampita de la Virgen del Rosario de Achao.'); } });
      }
    });
  }
  mundo.vecinas = vecinas;

  /* ── casas cerradas ──────────────────────────────────────────── */
  DECORADO.forEach((d, i) => {
    b.local(d.x, d.z, d.rot, () => {
      casa(b, { ancho: 8, fondo: 7, alto: 2.6, tej: M[d.tej], altoTecho: 1.9, puertaX: 1.4, luz: false, ventanasFrente: [0], ventanasFrente2: [], ventanasAtras: [0], chimenea: i % 2 === 0 });
      b.caja(M.tablasOscuras, 1.4, 0.35 + 1.05, 3.5 - 0.09, 1.0, 2.1, 0.06); // puerta cerrada
      itL(b, 1.4, 1.4, 3.6, { id: 'golpear-' + i, texto: 'Golpear la puerta', usar: () => { emit('sonido', { tipo: 'golpe', x: d.x, y: 1.4, z: d.z }); emit('golpearPuerta', { i, x: d.x, z: d.z }); } });
      // leñera y cerco
      mueble.lena(b, -3.2, 0, 4.4);
    });
  });

  /* ── almacén Don Luis ────────────────────────────────────────── */
  const ventAlm = matVentana(false, 9);
  b.local(ALMACEN.x, ALMACEN.z, ALMACEN.rot, () => {
    const c = casa(b, { ancho: 11, fondo: 8, alto: 3.0, tej: M.tejCrema, techo: M.zinc, altoTecho: 2.0, puertaX: 0, puertaAtrasX: 3.5, luz: ventAlm, pared: M.tablasBlancas, piso: M.pisoGris, ventanasFrente: [0], ventanasFrente2: [0], ventanasIzq: [], ventanasDer: [0], porche: true });
    const y = c.piso;
    b.plano(mat(letrero(['ALMACÉN DON LUIS', 'Abarrotes · Gas · Parafina'], { w: 256, h: 64, fondo: '#7a2a22', color: '#f0e6c8', tam: 20, titulo: true, manchas: true })), 0, y + 3.35, 4.03, 3.6, 0.9, { ajustar: true });
    b.plano(mat(letrero(['COCA-COLA'], { w: 96, h: 32, fondo: '#a8201a', color: '#fff', tam: 15 })), 3.4, y + 1.9, 4.02, 1.0, 0.34, { ajustar: true });
    b.plano(mat(letrero(['CERRADO', 'Volvemos al tiro'], { w: 96, h: 48, fondo: '#e0d8c0', tam: 10 })), 0.2, y + 1.6, 4.06, 0.4, 0.2, { ajustar: true });
    puertaL(b, grupo, 'almacen-frente', -0.5, 4 - 0.09, 'x', { bloqueada: true, textoBloqueada: 'Cerrado', mensajeBloqueada: 'Cerrado con candado. Por la rendija se ve una vela encendida en la trastienda. Atrás debe estar la puerta del patio.', color: '#6a5a40' });
    puertaL(b, grupo, 'almacen-atras', 3.0, -4 + 0.09, 'x', { abierta: false, color: '#4a3a2a', chirrido: 1.6 });
    // mostrador
    b.caja(M.tablasOscuras, -0.5, y + 0.5, 0.6, 7, 1.0, 0.7);
    b.caja(M.madera, -0.5, y + 1.02, 0.6, 7.1, 0.05, 0.8, { col: false });
    // estantes detrás
    for (const a of [-3.4, -1.6, 0.2, 2.0]) mueble.estante(b, a, y, -1.5, 0, 1.7);
    for (const a of [-4.8]) mueble.estante(b, a, y, 1.8, Math.PI / 2, 1.5);
    // sacos de harina y balón de gas
    for (let i = 0; i < 4; i++) b.caja(M.telaCrema, 3.6 + (i % 2) * 0.6, y + 0.3 + (i >> 1) * 0.5, 2.6, 0.55, 0.5, 0.4, { col: i < 2, ry: 0.1 * i });
    b.cil(M.metalAmarillo, 4.6, y + 0.45, 1.4, 0.18, 0.18, 0.9, 8, { col: true });
    b.cil(M.metalAmarillo, 4.9, y + 0.45, 1.0, 0.18, 0.18, 0.9, 8, { col: true });
    // balanza y caja registradora
    b.caja(M.metalRojo, -2.6, y + 1.15, 0.6, 0.4, 0.2, 0.3, { col: false });
    b.caja(M.metal, 1.6, y + 1.18, 0.6, 0.45, 0.28, 0.4, { col: false });
    b.caja(M.metalBlanco, 1.6, y + 1.36, 0.5, 0.3, 0.1, 0.06, { col: false });
    // calendario y libro
    b.plano(mat(letrero(['JULIO 1998', '13'], { w: 64, h: 80, fondo: '#e8e0c8', tam: 12 })), -4.3, y + 1.8, -1.68, 0.5, 0.62, { ajustar: true });
    itL(b, -4.3, y + 1.8, -1.6, { id: 'calendario', texto: 'Mirar el calendario', usar: leerDoc('calendario') });
    b.caja(M.telaVerde, -0.8, y + 1.07, 0.6, 0.45, 0.06, 0.32, { col: false });
    itL(b, -0.8, y + 1.1, 0.6, { id: 'libro-deudas', texto: 'Leer el libro de deudas', usar: () => { J.inv.doc('libro-deudas', true); F().libroDeudas = true; } });
    itL(b, 1.6, y + 1.25, 0.6, { id: 'caja-registradora', texto: () => (J.inv.tiene('llave-iglesia') ? 'Caja registradora (vacía)' : 'Abrir la caja registradora'), usar: () => {
      if (J.inv.tiene('llave-iglesia') || hecho('llave-iglesia')) { emit('mensaje', 'Solo quedan monedas de cien y una estampita.'); return; }
      if (!F().libroDeudas) { emit('sonido', { tipo: 'trabada', x: ALMACEN.x, y: 1.2, z: ALMACEN.z }); emit('mensaje', 'La caja registradora tiene una llavecita puesta, pero el cajón está trabado. Don Luis siempre anotaba todo en su libro antes de abrirla.'); return; }
      emit('sonido', { tipo: 'campanilla', x: ALMACEN.x, y: 1.2, z: ALMACEN.z });
      J.inv.dar('llave-iglesia', 1); emit('mensaje', 'Aprietas «NO VENTA». El cajón salta. Entre los billetes de mil hay una llave grande, de fierro, con una cinta morada.');
      completar('llave-iglesia');
    } });
    vela(b, grupo, 2.8, y + 1.05, 0.6);
    mueble.radio(b, -3.2, y + 1.05, 0.7);
    mundo.zona({ id: 'almacen', nombre: 'Almacén Don Luis', ...rectL(b, -5.5, 5.5, -4, 4), interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 3.5 });
    // patio trasero del almacén: cajones de cerveza, bidones
    for (let i = 0; i < 5; i++) mueble.caja(b, -3 + i * 0.7, 0, -5.4, 0.5, M.metalRojo);
    mueble.barril(b, 1.2, 0, -5.6);
  });
  mundo.disparador({ id: 'entrar-almacen', ...(() => { const [x, z] = [ALMACEN.x, ALMACEN.z]; return { x0: x - 3.8, x1: x + 3.8, z0: z - 5.3, z1: z + 5.3 }; })(), una: true, cond: () => cap() >= 2, entrar: () => completar('almacen') });

  /* ── cabina telefónica ───────────────────────────────────────── */
  b.local(CABINA.x, CABINA.z, CABINA.rot, () => {
    exterior.cabina(b, 0, 0, 0);
    // rayado en la puerta (pista de la frecuencia)
    b.plano(mat(lienzoTex(32, 32, (x) => { x.clearRect(0, 0, 32, 32); x.strokeStyle = 'rgba(230,230,220,.85)'; x.lineWidth = 1; x.beginPath(); x.moveTo(6, 6); x.lineTo(6, 14); x.lineTo(11, 14); x.moveTo(10, 8); x.lineTo(10, 20); x.moveTo(15, 13); x.lineTo(16, 13); x.moveTo(19, 6); x.lineTo(26, 6); x.lineTo(21, 20); x.stroke(); }), { transparente: true, alphaTest: 0.3 }), 0.49, 1.2, 0.1, 0.4, 0.4, { ry: Math.PI / 2, ajustar: true });
  });
  const [cbx, cbz] = [CABINA.x, CABINA.z];
  interactuable({ id: 'cabina', x: cbx, y: 1.45, z: cbz, r: 0.5, texto: () => (F().cabinaSuena ? 'Contestar' : 'Levantar el fono'), usar: () => {
    if (F().cabinaSuena && !hecho('cabina')) { F().cabinaSuena = false; emit('dialogo', { lineas: DIALOGOS.cabina, voz: 'tomas', alTerminar: () => completar('cabina') }); emit('contestarCabina'); }
    else emit('mensaje', hecho('cabina') ? 'Solo hay tono. Y, muy al fondo, un acordeón.' : 'No hay tono. La línea está muerta.');
  } });
  interactuable({ id: 'rayado-cabina', x: cbx + 0.1, y: 1.2, z: cbz - 0.5, r: 0.35, texto: 'Mirar el rayado', usar: () => emit('mensaje', 'Alguien rayó la puerta con una llave: «4 · 7». Debajo, más chico: «T.»') });

  /* ── paradero ────────────────────────────────────────────────── */
  b.local(PARADERO.x, PARADERO.z, PARADERO.rot, () => exterior.paradero(b, 0, 0, 0));
  itL(b, PARADERO.x + 0.6, 1.7, PARADERO.z, { id: 'paradero', texto: 'Leer el horario', usar: () => emit('mensaje', 'Recorrido 10 · Achao. Último bus: 21:00. Alguien agregó con plumón: «13 de julio: no pasa».') });

  /* ── autos estacionados ──────────────────────────────────────── */
  b.local(0, 0, 0, () => {
    exterior.auto(b, 3.0, 18, 0, M.metalBlanco);
    exterior.auto(b, -3.0, -22, Math.PI, M.metalRojo);
    exterior.auto(b, -19, 6.5, Math.PI / 2, M.tejAzul);
  });
  // focos del auto blanco: se encienden solos (evento)
  const focos = mundo.fuente({ x: 3.0, y: 0.7, z: 16.2, color: 0xfff0c8, intensidad: 2.2, dist: 12, encendida: () => !!F().focosAuto, parpadeo: 0.2 });
  mundo.focosAuto = focos;

  /* ── animita / gruta de la Virgen (velas, flores plásticas) ─── */
  b.local(-5.2, -40, 90, () => {
    b.caja(M.enlucidoBlanco, 0, 0.6, 0, 1.2, 1.2, 0.8);
    b.caja(M.enlucidoBlanco, 0, 1.6, -0.1, 1.0, 0.9, 0.6);
    b.caja(M.telaAzul, 0, 1.55, 0.18, 0.5, 0.6, 0.02, { col: false });
    b.caja(M.zinc, 0, 2.15, 0, 1.4, 0.06, 1.0, { col: false, rx: 0.1 });
    for (let i = 0; i < 3; i++) vela(b, grupo, -0.3 + i * 0.3, 1.2, 0.3, () => !F().animitaApagada);
  });
  itL(b, -4.8, 1.4, -40, { id: 'animita', texto: 'Mirar la animita', usar: () => emit('mensaje', F().animitaApagada ? 'Las velas se apagaron todas juntas. No hay viento aquí.' : 'Una animita a la Virgen. Velas nuevas, recién prendidas. Un papel doblado: «Por los que suben. Que vuelvan.»') });

  /* ── árboles, cercos, nalcas, botes varados ──────────────────── */
  const arboles = [[22, 46], [26, 12], [30, -20], [-22, 12], [-28, -12], [-20, -40], [24, -46], [-26, 54], [30, 56], [8, -56], [-8, 60], [36, 20], [38, -2], [-30, 22]];
  arboles.forEach(([x, z], i) => arbol(b, x, z, 0.9 + (i % 3) * 0.2, i % 4 === 0 ? 1 : 0));
  for (const [x, z] of [[7.5, 44], [7.5, 2], [-8, 30], [-8, -10], [-7.5, -34], [7, -26], [20, 4], [-20, 16]]) exterior.nalca(b, x, z, 1 + r() * 0.4);
  exterior.cerco(b, 8.6, 38.5, 8.6, 46); exterior.cerco(b, 8.6, 14, 8.6, 21.5); exterior.cerco(b, -8.4, 18, -8.4, 28);
  exterior.cerco(b, -8.4, -24, -8.4, -32); exterior.cerco(b, 8.6, -10, 8.6, -18);
  for (const [x, z, ry, n] of [[-31, 30, 0.4, 'SAN PEDRO'], [-30.5, 8, -0.3, 'LA ROSA'], [-31.5, -36, 1.2, null]]) exterior.bote(b, x, -0.1, z, ry, M.tablasVerdes, n);
  exterior.red(b, -30, 1.1, 20, Math.PI / 2, 3, 1.4);

  /* ── portones hacia la costa (se abren en el capítulo 5) ─────── */
  // portón al muelle
  b.local(COSTA - 2, MUELLE.z, 90, () => { puertaL(b, grupo, 'porton-muelle', -1.6, 0, 'x', { ancho: 3.2, y: 0, bloqueada: true, textoBloqueada: 'Portón cerrado', mensajeBloqueada: 'Una cadena con candado y un letrero de la Armada: «Muelle cerrado por temporal». El agua revienta contra las tablas.', color: '#5a5a50', alto: 1.6 }); for (const a of [-1.75, 1.75]) b.cil(M.madera, a, 1.0, 0, 0.1, 0.1, 2, 5, { col: true }); b.plano(mat(letrero(['ARMADA DE CHILE', 'Muelle cerrado'], { w: 160, h: 48, fondo: '#d8d0b8', tam: 12, manchas: true })), 0, 1.95, 0.08, 1.3, 0.4, { ajustar: true }); });
  b.local(COSTA - 2, PALAFITOS.z, 90, () => { puertaL(b, grupo, 'porton-palafitos', -1.6, 0, 'x', { ancho: 3.2, y: 0, bloqueada: true, textoBloqueada: 'Portón trabado', mensajeBloqueada: 'El portón de la pasarela a los palafitos está amarrado con alambre. Con la marea así, nadie cruza.', color: '#5a5a50', alto: 1.6 }); for (const a of [-1.75, 1.75]) b.cil(M.madera, a, 1.0, 0, 0.1, 0.1, 2, 5, { col: true }); });

  /* ── colisiones de bordes de calle hacia el interior (cerros) ── */
  b.terminar();
  mundo.sector(grupo, 0, -4, 80);
  mundo.sectores[mundo.sectores.length - 1].siempre = true;

  /* ── nodos de navegación (calle) ─────────────────────────────── */
  for (let z = -64; z <= 56; z += 8) mundo.nodo(0, z, 'calle');
  for (let x = -6; x >= -30; x -= 8) mundo.nodo(x, -2, 'calle');
  for (let x = -6; x >= -30; x -= 8) mundo.nodo(x, 42, 'calle');
  for (let x = -6; x >= -30; x -= 8) mundo.nodo(x, MUELLE.z, 'calle');
  return grupo;
}
