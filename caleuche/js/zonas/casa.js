// 01 · Casa familiar Barría: dormitorios, cocina, living-comedor, baño, pasillo,
// ático, patio trasero y bodega.
import * as THREE from 'three';
import { J, emit, on } from '../estado.js';
import { Constructor, M, casa, mueble, exterior } from '../modelos.js';
import { mat, matBrillo, letrero, lienzoTex, matVentana, tex } from '../texturas.js';
import { CASA } from '../mapa.js';
import { puertaL, itL, rectL, ampolleta, pantalla, leerDoc, vapor, mundoL } from './util.js';
import { completar, hecho } from '../narrativa.js';
import { interactuable, fijarPuerta, puerta_ } from '../interacciones.js';

export function construirCasa(mundo) {
  const grupo = new THREE.Group(); grupo.name = 'casa';
  const b = new Constructor(grupo, 'casa');
  const P = () => J.partida ? J.partida.flags : {};
  // luz de la casa: encendida al principio, se corta a las 23:47, vuelve con el tablero y muere en la ventana
  const luzCasa = () => { const f = P(); return !f.apagon || (f.luz && !f.apagonFinal); };
  const ventanaCasa = matVentana(true, 3);
  mundo.ventanasCasa = ventanaCasa;
  const elementos = {};

  b.local(CASA.x, CASA.z, CASA.rot, () => {
    const c = casa(b, { ancho: 12, fondo: 10, alto: 2.8, tej: M.tejPetroleo, techo: M.zinc, altoTecho: 2.6, puertaX: 0, puertaAtrasX: 0, luz: ventanaCasa, pared: M.papelVerde, porche: true, ventanasIzq: [-2.5, 2.5], ventanasDer: [-2.5, 2.5], ventanasFrente: [0], ventanasFrente2: [0] });
    const y = c.piso, H = 2.8, e = 0.12;
    // tabiques (con huecos para puertas)
    const tabiqueZ = (x, segs, m) => segs.forEach(([z0, z1]) => b.caja(m || M.papel, x, y + H / 2, (z0 + z1) / 2, e, H, z1 - z0));
    const tabiqueX = (z, segs, m) => segs.forEach(([x0, x1]) => b.caja(m || M.papel, (x0 + x1) / 2, y + H / 2, z, x1 - x0, H, e));
    tabiqueZ(-1, [[-4.9, -2], [-1, 1.5], [2.5, 4.9]], M.papelVerde);
    tabiqueZ(1, [[-4.9, -3.5], [-2.5, -0.5], [0.5, 2], [3, 4.9]], M.papelVerde);
    tabiqueX(0, [[-5.9, -1]], M.papelRosa); tabiqueX(1, [[1, 5.9]], M.baldosa); tabiqueX(-1, [[1, 5.9]], M.papelAzul);
    for (const [x, z] of [[-1, -1.5], [-1, 2], [1, -3], [1, 0], [1, 2.5]]) b.caja(M.papelVerde, x, y + 2.45, z, e, 0.7, 1.0, { col: false }); // dinteles
    // pisos por pieza
    b.caja(M.baldosa, 3.5, y + 0.02, 3, 4.9, 0.02, 3.9, { col: false });
    b.caja(M.baldosa, 3.5, y + 0.02, 0, 4.9, 0.02, 1.9, { col: false });

    // ── pasillo ──
    mueble.cuadro(b, -0.93, y + 1.6, 3.6, Math.PI / 2, 0.5, 0.4, mat(letrero(['Dios bendiga', 'este hogar'], { w: 96, h: 64, fondo: '#e6dcc0', tam: 11, fuente: 'Georgia', peso: 'italic' })));
    b.caja(M.madera, 0.75, y + 1.6, 4.2, 0.1, 0.06, 0.8, { col: false }); // perchero
    b.caja(M.telaAzul, 0.72, y + 1.2, 4.0, 0.12, 0.8, 0.45, { col: false }); // chaqueta de Tomás
    itL(b, 0.7, y + 1.3, 4.0, { id: 'chaqueta', texto: 'Revisar la chaqueta', usar: () => emit('mensaje', 'La chaqueta azul de Tomás. En el bolsillo, un boleto de lancha Achao–Puerto Escondido de julio de 1991. Sin usar.') });
    // escotilla del ático
    b.caja(M.tablasOscuras, 0, y + H - 0.02, -3.6, 0.9, 0.04, 0.9, { col: false });
    itL(b, 0, y + 2.2, -3.6, { id: 'atico-subir', texto: 'Subir al ático', r: 0.6, distancia: 2.6, usar: () => { const [x, z] = mundoL(b, 0, -2.4); emit('teleport', { x, y: y + H, z, yaw: CASA.rot * Math.PI / 180, texto: 'Subes por la escalera plegable.' }); } });

    // ── living-comedor (x −6..−1, z 0..5) ──
    mueble.alfombra(b, -3.6, y, 2.6, 3.2, 2.4, M.telaRoja);
    mueble.sillon(b, -3.6, y, 4.3, Math.PI);
    mueble.mesa(b, -4.6, y, 1.4, 1.4, 0.9, M.maderaRoja);
    for (const [sx, sz, r] of [[-5.5, 1.4, Math.PI / 2], [-3.7, 1.4, -Math.PI / 2], [-4.6, 0.7, 0]]) mueble.silla(b, sx, y, sz, r, M.maderaRoja);
    mueble.estufaLena(b, -2, y, 0.7);
    mueble.aparador(b, -5.6, y, 3.3, Math.PI / 2);
    mueble.tele(b, -1.6, y + 0.5, 3.9, -Math.PI / 2);
    elementos.tvCasa = pantalla(b, grupo, -1.88, y + 0.78, 3.9, -Math.PI / 2);
    // equipo de música (radiocasete del living)
    b.caja(M.maderaRoja, -5.6, y + 0.35, 4.6, 0.9, 0.7, 0.5);
    mueble.radio(b, -5.6, y + 0.7, 4.6, 0);
    itL(b, -5.6, y + 0.85, 4.6, { id: 'equipo', r: 0.5,
      texto: () => (hecho('escuchar-casete') ? 'Radio del living' : J.inv.tiene('casete-cumple') ? 'Poner el casete' : 'Radio del living'),
      usar: () => {
        if (!hecho('escuchar-casete') && J.inv.tiene('casete-cumple')) { emit('reproducir', { doc: 'casete-cumple', x: elementos.equipo[0], z: elementos.equipo[1], y: y + 0.8, alTerminar: () => { completar('escuchar-casete'); emit('apagon'); } }); }
        else emit('mensaje', hecho('escuchar-casete') ? 'La radio está muda. Huele a quemado.' : 'Una radio con casetera. Necesitas algo que escuchar.');
      } });
    elementos.equipo = mundoL(b, -5.6, 4.6);
    // fotos familiares en la pared (cambian con la cordura)
    elementos.fotoPared = lienzoTex(32, 24, (x, w, h) => dibujarFotoFamilia(x, w, h, 0));
    mueble.cuadro(b, -5.92, y + 1.7, 1.4, Math.PI / 2, 0.55, 0.42, mat(elementos.fotoPared));
    itL(b, -5.85, y + 1.7, 1.4, { id: 'foto-pared', texto: 'Mirar la foto', usar: () => emit('mensaje', J.partida.cordura > 0.5 ? 'La foto del cumpleaños. Tomás está... no. Tomás no aparece. Nunca apareció en esta foto.' : 'El cumpleaños de la mamá, 1990. Los cuatro sonriendo. Tomás hace orejas de conejo detrás tuyo.') });
    // aparador: trozo 2
    itL(b, -5.4, y + 0.6, 3.3, { id: 'aparador', texto: () => (J.inv.tiene('trozo-2') || J.partida.flags.foto ? 'Aparador' : 'Abrir el cajón del aparador'), usar: () => { if (!J.inv.tiene('trozo-2') && !J.partida.flags.foto && !J.partida.flags.t2) { J.partida.flags.t2 = 1; J.inv.dar('trozo-2'); } else emit('mensaje', 'Servilletas bordadas, una caja de fósforos, un rosario.'); } });
    // ventana del living (objetivo)
    itL(b, -3.6, y + 1.4, 5.0, { id: 'ventana-living', r: 0.6, distancia: 2.6, cond: () => hecho('luz') && !hecho('ventana'), texto: 'Mirar por la ventana', usar: () => emit('escenaVentana') });
    ampolleta(b, grupo, -3.6, y + 2.4, 2.6, luzCasa);

    // ── cocina (x 1..6, z 1..5) ──
    mueble.cocina(b, 5.5, y, 3.2, -Math.PI / 2);
    mueble.refrigerador(b, 5.5, y, 4.3, -Math.PI / 2);
    b.caja(M.madera, 5.55, y + 0.45, 1.9, 0.75, 0.9, 1.3); // mueble con cajones
    b.caja(M.metalBlanco, 5.55, y + 0.92, 1.9, 0.8, 0.04, 1.4, { col: false });
    mueble.mesa(b, 2.8, y, 3.2, 1.2, 0.8);
    mueble.silla(b, 2.0, y, 3.2, Math.PI / 2); mueble.silla(b, 3.6, y, 3.2, -Math.PI / 2);
    for (const dx of [-0.25, 0.25]) b.cil(M.blanco, 2.8 + dx, y + 0.83, 3.2, 0.05, 0.04, 0.09, 6); // tazas
    b.cil(M.metal, 5.5, y + 1.0, 3.05, 0.12, 0.1, 0.18, 7); // tetera
    vapor(grupo, ...(() => { const [x, z] = mundoL(b, 5.5, 3.05); return [x, y + 1.12, z]; })());
    itL(b, 5.3, y + 0.7, 1.9, { id: 'cajon-linterna', texto: () => (J.inv.tiene('linterna') ? 'Cajón' : 'Abrir el cajón'), usar: () => {
      if (!J.inv.tiene('linterna')) { J.inv.dar('linterna'); J.inv.dar('pila', 1); completar('linterna'); emit('mensaje', 'La linterna del papá y una pila de repuesto. F para encenderla.'); }
      else emit('mensaje', 'Cuchillos, una huincha de medir, boletas del almacén.');
    } });
    const tCal = letrero(['ALMACÉN', 'DON LUIS', '— JULIO 1998 —', '13 ○'], { w: 64, h: 96, fondo: '#e2d8bc', tam: 10, titulo: true });
    b.plano(mat(tCal), 1.08, y + 1.6, 4.0, 0.4, 0.6, { ry: Math.PI / 2, ajustar: true });
    itL(b, 1.1, y + 1.6, 4.0, { id: 'calendario', texto: 'Leer el calendario', usar: leerDoc('calendario') });
    ampolleta(b, grupo, 3.5, y + 2.4, 3, luzCasa);
    // teléfono fijo (en el pasillo)
    b.caja(M.negro, 0.93, y + 1.4, 0.2, 0.08, 0.22, 0.16, { col: false });
    elementos.telefono = mundoL(b, 0.9, 0.2);
    itL(b, 0.9, y + 1.4, 0.2, { id: 'telefono-casa', texto: 'Teléfono', usar: () => emit('telefonoCasa') });

    // ── baño (x 1..6, z −1..1) ──
    mueble.tina(b, 4.9, y, 0, Math.PI / 2);
    mueble.inodoro(b, 2.4, y, -0.6, 0);
    mueble.lavamanos(b, 2.2, y, 0.65, Math.PI);
    itL(b, 2.2, y + 1.45, 0.75, { id: 'botiquin', texto: () => (J.inv.tiene('trozo-3') || J.partida.flags.foto ? 'Espejo' : 'Abrir el botiquín'), usar: () => { if (!J.partida.flags.t3 && !J.partida.flags.foto) { J.partida.flags.t3 = 1; J.inv.dar('trozo-3'); emit('mensaje', 'Detrás del espejo, entre los remedios, un trozo de fotografía.'); } else emit('mensaje', 'Tu cara en el espejo. Cansada. Mojada.'); } });
    elementos.espejo = { x: mundoL(b, 2.2, 0.8), y: y + 1.45 };
    ampolleta(b, grupo, 3.5, y + 2.4, 0, luzCasa, { intensidad: 1 });

    // ── pieza de Matías (x −6..−1, z −5..0) ──
    mueble.cama(b, -4.8, y, -2.6, 0, M.telaAzul);
    mueble.mesaLuz(b, -3.9, y, -4.4);
    b.caja(M.telaCrema, -2.2, y + 0.25, -4.3, 0.7, 0.5, 0.35); // bolso de viaje
    mueble.armario(b, -1.6, y, -3.8, -Math.PI / 2);
    b.caja(M.tablasBlancas, -4.8, y + 0.62, -2.2, 0.22, 0.01, 0.3, { col: false }); // la carta sobre la cama
    itL(b, -4.8, y + 0.65, -2.2, { id: 'carta-cama', texto: 'Leer la carta de Tomás', usar: () => { J.inv.doc('carta-tomas'); completar('leer-carta'); } });
    itL(b, -3.9, y + 0.65, -4.4, { id: 'velador', texto: () => (J.partida.flags.t1 || J.partida.flags.foto ? 'Velador' : 'Abrir el velador'), usar: () => { if (!J.partida.flags.t1 && !J.partida.flags.foto) { J.partida.flags.t1 = 1; J.inv.dar('trozo-1'); emit('mensaje', 'Un trozo de foto rota. ¿Quién la rompió?'); } else emit('mensaje', 'Un reloj despertador detenido a las 00:31.'); } });
    ampolleta(b, grupo, -3.5, y + 2.4, -2.5, luzCasa);
    escondite(b, 'armario-matias', -1.6, y, -3.8, -Math.PI / 2);

    // ── pieza de Tomás (x 1..6, z −5..−1) ──
    mueble.cama(b, 5.0, y, -3.2, 0, M.telaRoja);
    b.caja(M.madera, 2.2, y + 0.38, -4.5, 1.6, 0.05, 0.6); // escritorio
    for (const a of [-0.7, 0.7]) b.caja(M.madera, 2.2 + a, y + 0.19, -4.5, 0.05, 0.38, 0.55, { col: false });
    b.colision(2.2, y + 0.4, -4.5, 1.6, 0.8, 0.6);
    // radiocasete portátil + casete
    elementos.radioTomas = b.caja(M.negro, 2.0, y + 0.52, -4.5, 0.45, 0.24, 0.14, { col: false });
    itL(b, 2.0, y + 0.55, -4.5, { id: 'radio-tomas', cond: () => !J.inv.tiene('radio'), texto: 'Tomar el radiocasete de Tomás', usar: () => {
      J.inv.dar('radio'); J.inv.dar('casete-cumple', 1, true); J.inv.doc('recorte-1991', false); completar('pieza-tomas');
      emit('mensaje', 'El radiocasete de Tomás, con un casete adentro: «Cumpleaños 1990». R para usar la radio.');
      emit('ocultar', 'radio-tomas');
    } });
    // escritorio: armar la foto
    itL(b, 2.6, y + 0.5, -4.4, { id: 'armar-foto', r: 0.4, cond: () => !J.partida.flags.foto, texto: () => (['trozo-1', 'trozo-2', 'trozo-3', 'trozo-4'].some(t => J.inv.tiene(t)) ? 'Armar la fotografía' : 'Escritorio'), usar: () => {
      if (['trozo-1', 'trozo-2', 'trozo-3', 'trozo-4'].every(t => J.inv.tiene(t))) J.puzles.abrir('foto');
      else if (['trozo-1', 'trozo-2', 'trozo-3', 'trozo-4'].some(t => J.inv.tiene(t))) emit('mensaje', 'Te faltan trozos de la foto. Hay más en la casa: busca en los muebles.');
      else emit('mensaje', 'Lápices, un mapa de Chiloé con una X en el mar, cinta adhesiva.');
    } });
    // recorte en la pared, póster
    b.plano(mat(letrero(['SE PIERDE JOVEN', 'DE PUERTO ESCONDIDO', '— 1991 —'], { w: 96, h: 64, fondo: '#d8d0b8', tam: 9, manchas: true })), 2.2, y + 1.5, -4.92, 0.45, 0.3, { ajustar: true });
    itL(b, 2.2, y + 1.5, -4.85, { id: 'recorte', texto: 'Leer el recorte', usar: leerDoc('recorte-1991') });
    b.plano(mat(lienzoTex(32, 48, dibujarPoster)), 5.92, y + 1.6, -2.4, 0.7, 1.0, { ry: -Math.PI / 2, ajustar: true });
    mueble.armario(b, 5.5, y, -1.6, -Math.PI / 2);
    escondite(b, 'armario-tomas', 5.5, y, -1.6, -Math.PI / 2);
    ampolleta(b, grupo, 3.5, y + 2.4, -3, luzCasa, { parpadeo: 0.08 });
    mundo.zona({ id: 'pieza-tomas', nombre: 'Pieza de Tomás', ...rectL(b, 1, 6, -5, -1), interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 3 });

    // puertas
    elementos.puertaFrente = puertaL(b, grupo, 'casa-frente', -0.5, 5 - 0.09, 'x', { bloqueada: true, mensajeBloqueada: 'La puerta tiene puesta la cadena y el pestillo de abajo está trabado. La mamá siempre la cierra así.', color: '#3b5a52' });
    puertaL(b, grupo, 'casa-atras', -0.5, -5 + 0.09, 'x', { color: '#5a3a28' });
    puertaL(b, grupo, 'casa-matias', -1, -2, 'z', { abierta: true });
    puertaL(b, grupo, 'casa-tomas', 1, -3.5, 'z', { abierta: false });
    puertaL(b, grupo, 'casa-bano', 1, -0.5, 'z', { abierta: false });

    // zonas interiores
    mundo.zona({ id: 'casa', nombre: 'Casa Barría', ...rectL(b, -6, 6, -5, 5), interior: true, techo: 'zinc', suelo: 'madera', y0: -1, y1: 3 });
    mundo.zona({ id: 'bano', nombre: 'Baño', ...rectL(b, 1, 6, -1, 1), interior: true, techo: 'zinc', suelo: 'baldosa', y0: -1, y1: 3, prioridad: 2 });

    // ── ático (piso a y+2.8) ──
    const ya = y + H;
    b.caja(M.tablasOscuras, 0, ya - 0.04, 0, 9, 0.08, 9, { fis: { suelo: 'madera' } });
    for (const sx of [-1, 1]) b.caja(M.tablasOscuras, sx * 1.6, ya + 0.4, 0, 0.1, 0.8, 9); // muretes bajos
    b.colision(0, ya + 1, 4.6, 3.4, 2, 0.2); b.colision(0, ya + 1, -4.6, 3.4, 2, 0.2);
    mueble.caja(b, -0.9, ya, -3.4, 0.6); mueble.caja(b, 0.9, ya, -3.0, 0.5, M.tablasGris); mueble.caja(b, -1, ya, 2.8, 0.7);
    b.caja(M.maderaRoja, 0.9, ya + 0.3, 3.4, 0.9, 0.6, 0.5); // baúl
    b.caja(M.tablasBlancas, 0.9, ya + 0.15, -1.2, 0.3, 0.2, 0.9); b.caja(M.telaCrema, 0.9, ya + 0.6, -1.2, 0.02, 0.6, 0.4, { col: false }); // maqueta de bote
    itL(b, 0.9, ya + 0.65, 3.4, { id: 'baul', texto: () => (J.partida.flags.t4 || J.partida.flags.foto ? 'Baúl' : 'Abrir el baúl'), usar: () => { if (!J.partida.flags.t4 && !J.partida.flags.foto) { J.partida.flags.t4 = 1; J.inv.dar('trozo-4'); J.inv.dar('pila'); emit('mensaje', 'Ropa de guagua, un trozo de foto y una pila.'); } else emit('mensaje', 'Ropa de guagua doblada. Dos gorros de lana iguales.'); } });
    itL(b, -0.9, ya + 0.7, -3.4, { id: 'dibujos', texto: 'Mirar los dibujos', usar: () => emit('mensaje', 'Dibujos de Tomás niño. Siempre el mismo barco con muchas ventanas. En uno, alguien escribió encima: «NO LO DIBUJES MÁS».') });
    itL(b, 0, ya + 0.2, -3.6, { id: 'atico-bajar', texto: 'Bajar al pasillo', r: 0.6, distancia: 2.6, usar: () => { const [x, z] = mundoL(b, 0, -2.4); emit('teleport', { x, y, z, yaw: CASA.rot * Math.PI / 180, texto: 'Bajas por la escalera.' }); } });
    // ventana redonda del frontón (se ve desde la calle)
    b.plano(matBrillo(null, { color: 0x101416 }), 0, ya + 1.3, 4.92, 0.6, 0.6, { ajustar: true });
    ampolleta(b, grupo, 0, ya + 1.9, 0, () => luzCasa() && !J.partida.flags.aticoOscuro, { intensidad: 0.9, dist: 6, parpadeo: 0.15 });
    mundo.zona({ id: 'atico', nombre: 'Ático', ...rectL(b, -6, 6, -5, 5), y0: ya - 0.5, y1: ya + 3, interior: true, techo: 'zinc', suelo: 'madera', prioridad: 3 });

    // ── patio trasero ──
    const zp0 = -5, zp1 = -17;
    exterior.cerco(b, -7, zp0 - 0.2, -7, zp1); exterior.cerco(b, 7, zp0 - 0.2, 7, zp1); exterior.cerco(b, -7, zp1, 7, zp1);
    b.caja(M.barro, 0, 0.01, (zp0 + zp1) / 2, 14, 0.02, 12, { col: false });
    // cordel con ropa
    b.cil(M.madera, -4, 1.1, -7.5, 0.05, 0.05, 2.2, 5, { col: true }); b.cil(M.madera, 4, 1.1, -7.5, 0.05, 0.05, 2.2, 5, { col: true });
    const ropa = new THREE.Group(); grupo.add(ropa);
    const [rx, rz] = mundoL(b, 0, -7.5); ropa.position.set(rx, 1.9, rz); ropa.rotation.y = b.rotY();
    [M.telaCrema, M.telaAzul, M.telaRoja, M.telaVerde].forEach((m, i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.8), new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide })); p.position.set(-2.6 + i * 1.6, -0.4, 0); ropa.add(p); });
    mundo.actualizable((dt, t) => { ropa.children.forEach((p, i) => { p.rotation.x = Math.sin(t * 2.2 + i) * 0.45 + 0.3; }); });
    mueble.lena(b, -5.5, 0, -12);
    mueble.barril(b, 5.6, 0, -6.4);
    exterior.bote(b, 4.4, 0.05, -13, Math.PI / 2, M.tablasVerdes, 'ELENA');
    // manzano
    b.cil(M.corteza, -4.5, 1.3, -14.5, 0.18, 0.25, 2.6, 6, { col: true });
    for (const [dx, dy, dz] of [[0, 3, 0], [0.8, 2.6, 0.4], [-0.7, 2.7, -0.3]]) b.geo(new THREE.IcosahedronGeometry(1.1, 0), M.hojas, -4.5 + dx, dy, -14.5 + dz);
    mundo.zona({ id: 'patio', nombre: 'Patio', ...rectL(b, -7, 7, -17, -5), suelo: 'barro' });

    // ── bodega (al fondo del patio) ──
    b.local(0, -14.6, 0, () => {
      const W = 4.2, D = 3.2, Hb = 2.4;
      b.caja(M.tablasGris, 0, 0.08, 0, W, 0.16, D, { fis: { suelo: 'madera' } });
      b.caja(M.tablas, 0, Hb / 2, -D / 2, W, Hb, 0.1);
      b.caja(M.tablas, -W / 2, Hb / 2, 0, 0.1, Hb, D); b.caja(M.tablas, W / 2, Hb / 2, 0, 0.1, Hb, D);
      b.caja(M.tablas, -1.3, Hb / 2, D / 2, 1.6, Hb, 0.1); b.caja(M.tablas, 1.3, Hb / 2, D / 2, 1.6, Hb, 0.1); b.caja(M.tablas, 0, Hb - 0.2, D / 2, 1, 0.4, 0.1);
      b.caja(M.zinc, 0, Hb + 0.15, 0, W + 0.5, 0.06, D + 0.5, { rx: 0.12, col: false });
      // tablero eléctrico
      b.caja(M.metal, 1.6, 1.45, -1.52, 0.6, 0.8, 0.1, { col: false });
      b.plano(mat(letrero(['LUZ'], { w: 32, h: 16, fondo: '#c9b44a', tam: 10, borde: false })), 1.6, 1.95, -1.46, 0.2, 0.1, { ajustar: true });
      itL(b, 1.6, 1.45, -1.4, { id: 'tablero', r: 0.5, cond: () => !J.partida.flags.luz || J.partida.flags.apagonFinal, texto: () => (P().apagon && !P().luz ? 'Revisar el tablero eléctrico' : 'Tablero eléctrico'), usar: () => {
        if (P().apagonFinal) { emit('mensaje', 'Los automáticos suben y bajan solos. No hay nada que hacer: la luz no va a volver.'); return; }
        if (!P().apagon) { emit('mensaje', 'El tablero de la casa. Hay una nota pegada del papá.'); J.inv.doc('nota-tablero'); return; }
        J.inv.doc('nota-tablero', false); J.puzles.abrir('electricidad');
      } });
      b.caja(M.metal, -1.4, 0.5, -1.2, 0.8, 0.6, 0.5); // motor fuera de borda
      b.cil(M.negro, -1.4, 0.95, -1.2, 0.08, 0.08, 0.5, 6);
      itL(b, -1.4, 0.8, -1.2, { id: 'motor', texto: 'Motor fuera de borda', usar: () => emit('mensaje', 'Un Johnson de 25 caballos. Lo arreglaste tú, hace años. No recuerdas cuándo.') });
      mueble.estante(b, -1.9, 0, 0.2, Math.PI / 2, 1.4, true);
      itL(b, -1.85, 1.2, 0.2, { id: 'pila-bodega', cond: () => !P().pilaBodega, texto: 'Tomar una pila', usar: () => { P().pilaBodega = 1; J.inv.dar('pila'); } });
      b.cil(M.metalRojo, 0.6, 0.45, -1.1, 0.1, 0.1, 0.9, 6, { rz: 0.25 }); // bicicleta (cuadro)
      b.cil(M.negro, 0.2, 0.32, -1.1, 0.3, 0.3, 0.04, 10, { rx: Math.PI / 2 }); b.cil(M.negro, 1.0, 0.32, -1.1, 0.3, 0.3, 0.04, 10, { rx: Math.PI / 2 });
      ampolleta(b, grupo, 0, Hb - 0.2, 0, () => P().luz && !P().apagonFinal, { intensidad: 1, dist: 6 });
      mundo.zona({ id: 'bodega', nombre: 'Bodega', ...rectL(b, -W / 2, W / 2, -D / 2, D / 2), interior: true, techo: 'zinc', suelo: 'madera', prioridad: 2 });
      puertaL(b, grupo, 'bodega', -0.5, D / 2, 'x', { y: 0.16, alto: 2.0, color: '#6a5a40' });
    });
  });

  // la puerta de entrada aparece abierta cuando la mamá sale (tras la escena de la ventana)
  on('objetivo', id => {
    if (id === 'ventana') { const p = puerta_('casa-frente'); if (p) { p.bloqueada = false; fijarPuerta('casa-frente', true); } }
  });
  on('cargarPartida', () => { const p = puerta_('casa-frente'); if (p && hecho('ventana')) { p.bloqueada = false; } });

  b.terminar();
  mundo.sector(grupo, CASA.x + 4, CASA.z, 22);
  mundo.casa = elementos;
  mundo.nodo(9, 30, 'calle'); mundo.nodo(9, 22, 'calle'); mundo.nodo(9, 38, 'calle');
  return grupo;
}

// lugar para esconderse dentro de un armario
function escondite(b, id, lx, y, lz, ry) {
  const [x, z] = mundoL(b, lx, lz);
  const yaw = ry + b.rotY();
  const fx = Math.sin(yaw), fz = Math.cos(yaw); // frente del armario
  interactuable({ id, x: x + fx * 0.3, y: y + 1.1, z: z + fz * 0.3, r: 0.5, texto: () => (J.jugador.escondido ? 'Salir del armario' : 'Esconderse en el armario'), usar: () => J.jugador.esconder({ x, y: y + 1.45, z, yaw: yaw + Math.PI, salida: { x: x + fx * 0.85, z: z + fz * 0.85 } }) });
}

export function dibujarFotoFamilia(x, w, h, nivel) {
  x.fillStyle = '#6f6650'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#4b5a5c'; x.fillRect(0, 0, w, h * 0.5);
  x.fillStyle = '#5a4a36'; x.fillRect(0, h * 0.7, w, h * 0.3);
  const caras = [[5, '#9b7d66'], [11, '#9b7d66'], [18, '#a88a70'], [24, '#a88a70']];
  caras.forEach(([cx, col], i) => {
    if (nivel > 0 && i === 2) return; // Tomás desaparece de la foto
    x.fillStyle = i < 2 ? '#2a2a30' : '#5a2a22'; x.fillRect(cx - 2, 11, 5, 9);
    x.fillStyle = col; x.fillRect(cx - 1, 7, 3, 4);
    if (nivel > 1 && i === 0) { x.fillStyle = '#000'; x.fillRect(cx - 1, 7, 3, 4); }
  });
  x.fillStyle = 'rgba(255,240,200,.15)'; x.fillRect(0, 0, w, 2);
}
function dibujarPoster(x, w, h) {
  x.fillStyle = '#1d2a3a'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d0b048'; x.fillRect(4, 6, 24, 3); x.fillRect(4, 38, 24, 2);
  x.fillStyle = '#c8c0a8'; for (let i = 0; i < 4; i++) x.fillRect(6 + i * 6, 14, 3, 18);
  x.fillStyle = '#7a2a22'; x.fillRect(8, 33, 16, 2);
}
