// Puzles con interfaz propia (foto, tablero eléctrico, libro de pasajeros) y
// sistema de pistas progresivas para todos los puzles del juego.
import { J, emit, on, r } from './estado.js';
import { completar, hecho, objetivoActual } from './narrativa.js';
import { abrirCapa, cerrarCapa, anotar } from './interfaz.js';
import { dibujarFotoFamilia } from './zonas/casa.js';
import { DOCS } from './textos.js';

const $ = s => document.querySelector(s);
let actual = null;

const PUZLES = {
  foto: { titulo: 'La fotografía rota', pistas: ['Las esquinas tienen bordes blancos: van afuera.', 'El muelle y el agua van abajo; las caras, arriba.', 'Toca una pieza para elegirla y otra para cambiarlas de lugar. Tócala dos veces para girarla.'] },
  electricidad: { titulo: 'Tablero eléctrico', pistas: ['La nota del papá está pegada al lado: síguela en orden.', 'Lo que «chupa mucho» tiene que quedar abajo antes de subir el general.', 'General abajo → calefón y bomba abajo → cocina, living y piezas arriba → general arriba.'] },
  libro: { titulo: 'Libro de pasajeros', pistas: ['Cada página es un camarote. Tomás desapareció en 1991.', 'Busca la página donde la tinta del 91 dice «M. Barría».', 'Es la página de la campana: marca esa línea.'] },
};

// pistas para los puzles del mundo (se anotan en el diario tras fallar)
const PISTAS_MUNDO = {
  campanas: ['La partitura de la sacristía no tiene notas: tiene campanas dibujadas, grandes y chicas.', 'Orden de la partitura: grande, mediana, mediana, chica, mediana.'],
  velas: ['El registro parroquial dice en qué orden se fue cada Barría. Enciende las velas como se fueron.', 'Orden: Aurora (1970), Rosa (1977), Pedro (1984) y al final... Matías.'],
  luces: ['El diario de Tomás (o la foto) habla de una luz que «siempre vuelve».', 'Verde, después blanco, nunca rojo. Al final, la luz que se mueve.'],
  frecuencia: ['El autoadhesivo dice «FM 10_._». La cabina tiene números rayados.', 'Prueba 104.7.'],
  descifrar: ['Tomás corrió cada letra del alfabeto. ¿Cuántos años lleva fuera?', 'Siete.'],
  pasillo: ['En el pasillo, mirar hacia atrás te devuelve al comienzo.', 'Camina hacia adelante sin girar la cámara más de un cuarto de vuelta, aunque te llamen.'],
};
const fallos = {};
on('puzleFallo', o => {
  const n = fallos[o.id] = (fallos[o.id] || 0) + 1;
  const p = PISTAS_MUNDO[o.id]; if (!p) return;
  const lvl = n >= 4 ? 1 : n >= 2 ? 0 : -1;
  if (lvl >= 0) anotar(p[lvl]);
});
on('pasilloMirasteAtras', n => { if (n >= 2) anotar(PISTAS_MUNDO.pasillo[n >= 4 ? 1 : 0]); });
on('puzleIntento', id => { if (id === 'diario') { fallos.diario = (fallos.diario || 0) + 1; if (fallos.diario === 12) anotar(PISTAS_MUNDO.descifrar[0]); if (fallos.diario === 30) anotar(PISTAS_MUNDO.descifrar[1]); } });

// pista contextual cuando el jugador lleva mucho rato sin avanzar
const PISTA_OBJ = {
  'leer-carta': 'La carta estaba sobre tu cama.', linterna: 'La linterna siempre estuvo en el cajón de la cocina.', 'pieza-tomas': 'La pieza de Tomás está al fondo del pasillo, a la derecha.',
  'escuchar-casete': 'El equipo de música del living tiene casetera.', luz: 'El tablero está en la bodega, al fondo del patio. Sal por la puerta de la cocina.',
  ventana: 'La ventana grande del living da a la calle.', salir: 'La puerta de entrada quedó abierta. La mamá salió a la calle.',
  casas: 'Algunas casas del pueblo tienen la puerta sin llave. Busca luz o puertas entreabiertas.', cabina: 'El teléfono público está en la esquina, frente al almacén.',
  frecuencia: 'La radio de Tomás (R). Los números que faltan están en la cabina.', almacen: 'El almacén Don Luis tiene una puerta por detrás.',
  'llave-iglesia': 'Don Luis guarda la plata en la caja registradora. Pero primero, el libro de deudas.', iglesia: 'La iglesia está al norte, al final de la calle.',
  sacristia: 'La sacristía es la puerta lateral, a la derecha del altar.', campanas: 'La escalera al campanario está a la izquierda de la entrada.',
  pasadizo: 'Algo se movió bajo el altar cuando sonaron las campanas.', velas: 'Las tumbas Barría están al fondo del cementerio, en fila.',
  mausoleo: 'El mausoleo de piedra, en la esquina del cementerio.', bosque: 'Detrás del mausoleo, un portón da al sendero del bosque.',
  luces: 'Las luces del claro marcan salidas. No todas mienten.', cabana: 'La cabaña está en el claro. Revisa adentro.', santuario: 'El santuario pide algo de la iglesia: una vela.',
  'salir-bosque': 'Busca la luz que se mueve.', palafitos: 'Los palafitos están al sur, sobre el agua. Sube por la escalera de madera.', muelle: 'El muelle sale de la costa, frente al faro.',
  abordar: 'La pasarela del barco toca el muelle.', salon: 'La mamá está en el salón, de espaldas a los que bailan.', libro: 'El libro de pasajeros está en el comedor, junto al salón.',
  tomas: 'Los camarotes están bajo cubierta. La puerta de la campana.', pasillo: 'La puerta de proa, al fondo del pasillo de camarotes.', capitan: 'El Capitán te espera al fondo de su sala.',
};
let sinAvance = 0, ultObj = null, avisos = 0;
export function actualizarPistas(dt) {
  if (J.modo !== 'juego' || !J.partida) return;
  const o = objetivoActual(); const id = o && o.id;
  if (id !== ultObj) { ultObj = id; sinAvance = 0; avisos = 0; return; }
  sinAvance += dt;
  const umbral = avisos === 0 ? 300 : 240;
  if (sinAvance > umbral && PISTA_OBJ[id] && avisos < 3) { sinAvance = 0; avisos++; emit('mensaje', 'Matías piensa: ' + PISTA_OBJ[id]); anotar(PISTA_OBJ[id]); }
}

/* ── interfaz común ───────────────────────────────────────────────── */
function abrir(id) {
  const def = PUZLES[id]; if (!def) return;
  actual = { id, nivel: 0 };
  $('#puzle-t').textContent = def.titulo;
  $('#puzle-msj').textContent = '';
  const c = $('#puzle-c'); c.innerHTML = '';
  ({ foto, electricidad, libro })[id](c);
  abrirCapa('puzle');
}
$('#puzle-pista').addEventListener('click', () => {
  if (!actual) return; const p = PUZLES[actual.id].pistas;
  const t = p[Math.min(actual.nivel, p.length - 1)]; actual.nivel++;
  $('#puzle-msj').textContent = t; anotar(t);
});
function exito(texto) { $('#puzle-msj').textContent = texto; emit('sonido', { tipo: 'campanilla' }); setTimeout(() => cerrarCapa('puzle'), 1400); }
function fallo(texto) { $('#puzle-msj').textContent = texto; emit('puzleFallo', { id: actual.id }); }

/* ── foto 2×2 ─────────────────────────────────────────────────────── */
function foto(c) {
  const lienzo = document.createElement('canvas'); lienzo.width = 32; lienzo.height = 24; dibujarFotoFamilia(lienzo.getContext('2d'), 32, 24, 0);
  // recortes ampliados
  const urls = [0, 1, 2, 3].map(k => { const t = document.createElement('canvas'); t.width = 140; t.height = 105; const x = t.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(lienzo, (k % 2) * 16, (k >> 1) * 12, 16, 12, 0, 0, 140, 105); x.strokeStyle = '#f4ecd8'; x.lineWidth = 6; x.strokeRect(0, 0, 140, 105); return t.toDataURL(); });
  // estado: pos[i] = pieza en la casilla i; rot[i] en cuartos de vuelta
  let pos = [0, 1, 2, 3]; while (pos.every((v, i) => v === i)) pos = pos.sort(() => r() - 0.5);
  const rot = pos.map(() => (r() < 0.5 ? 2 : 0));
  const g = document.createElement('div'); g.className = 'foto-rejilla'; c.appendChild(g);
  const ayuda = document.createElement('p'); ayuda.className = 'ayuda'; ayuda.textContent = 'Elige una pieza y luego otra para intercambiarlas. Toca dos veces la misma para girarla.'; c.appendChild(ayuda);
  let sel = -1;
  const pintar = () => {
    g.innerHTML = '';
    pos.forEach((p, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.style.backgroundImage = `url(${urls[p]})`; b.style.transform = `rotate(${rot[i] * 90}deg)`;
      b.setAttribute('aria-label', 'Trozo ' + (p + 1)); if (i === sel) b.classList.add('sel');
      b.onclick = () => {
        emit('sonido', { tipo: 'papel' });
        if (sel === -1) sel = i;
        else if (sel === i) { rot[i] = (rot[i] + 2) % 4; sel = -1; }
        else { [pos[sel], pos[i]] = [pos[i], pos[sel]]; [rot[sel], rot[i]] = [rot[i], rot[sel]]; sel = -1; }
        pintar(); revisar();
      };
      g.appendChild(b);
    });
  };
  const revisar = () => {
    if (pos.every((v, i) => v === i) && rot.every(v => v === 0)) {
      g.querySelectorAll('button').forEach(b => (b.disabled = true));
      ['trozo-1', 'trozo-2', 'trozo-3', 'trozo-4'].forEach(t => J.inv.quitar(t));
      J.partida.flags.foto = true; J.inv.dar('foto-familia', 1, true); J.inv.doc('foto-familia', false);
      completar('foto'); emit('fotoArmada');
      exito('La cinta adhesiva aguanta. Detrás, a lápiz: «la luz verde siempre vuelve».');
    }
  };
  pintar();
}

/* ── tablero eléctrico ────────────────────────────────────────────── */
function electricidad(c) {
  const S = J.partida.puzles.tablero || (J.partida.puzles.tablero = { general: false, cocina: false, living: false, piezas: false, bano: false, calefon: true, bomba: true });
  const NOM = { general: 'GENERAL', cocina: 'COCINA', living: 'LIVING', piezas: 'PIEZAS', bano: 'BAÑO', calefon: 'CALEFÓN', bomba: 'BOMBA' };
  const t = document.createElement('div'); t.className = 'tablero'; c.appendChild(t);
  const nota = document.createElement('p'); nota.className = 'ayuda';
  nota.innerHTML = 'Nota del papá: <i>' + DOCS['nota-tablero'].texto.join(' ') + '</i>'; c.appendChild(nota);
  const pintar = () => {
    t.innerHTML = '';
    for (const k of Object.keys(NOM)) {
      const d = document.createElement('div'); d.className = 'interruptor' + (k === 'general' ? ' general' : '');
      const b = document.createElement('button'); b.type = 'button'; b.className = S[k] ? 'arriba' : ''; b.setAttribute('aria-pressed', S[k]); b.setAttribute('aria-label', NOM[k] + (S[k] ? ' arriba' : ' abajo'));
      b.onclick = () => accionar(k);
      const s = document.createElement('small'); s.textContent = NOM[k];
      d.append(b, s); t.appendChild(d);
    }
  };
  const accionar = k => {
    emit('sonido', { tipo: 'clic' });
    if (k !== 'general' && S.general) { fallo('Saltan chispas. Con el general arriba no conviene tocar nada.'); emit('sonido', { tipo: 'golpeSeco' }); J.motor.efecto.flash = 0.15; return; }
    S[k] = !S[k];
    if (k === 'general' && S.general) {
      if (S.calefon || S.bomba) { S.general = false; fallo('¡TAC! El general vuelve a saltar. Algo chupa demasiado.'); emit('sonido', { tipo: 'golpeSeco' }); J.motor.efecto.flash = 0.25; }
      else if (!(S.cocina && S.living && S.piezas)) { $('#puzle-msj').textContent = 'El general sube, pero la casa sigue a oscuras: faltan circuitos.'; }
      else { pintar(); J.partida.flags.luz = true; completar('luz'); emit('luzVuelve'); exito('Un zumbido. Las ampolletas de la casa se encienden una por una.'); return; }
    }
    pintar();
  };
  pintar();
}

/* ── libro de pasajeros ───────────────────────────────────────────── */
function libro(c) {
  const PAG = [
    { s: 'del pez', l: ['1956 — Juan Andrade', '1963 — Luisa Cárcamo', '1977 — Rosa Barría'] },
    { s: 'de la estrella', l: ['1959 — los Mansilla (tres)', '1970 — Aurelio Barría (tachado, vuelto a escribir)', '1984 — Pedro Barría'] },
    { s: 'del ancla', l: ['1970 — Los catorce del Aurora', '(tachados uno a uno, con tinta vieja)'] },
    { s: 'de la campana', l: ['1966 — Niña Vera', '1991 — M. Barría', '1998 — Matías Barría (la tinta todavía está fresca)'], clave: 1 },
    { s: 'de la luna', l: ['(Página en blanco. Huele a chicha.)'] },
  ];
  let i = 0;
  const L = document.createElement('div'); L.className = 'libro'; c.appendChild(L);
  const nav = document.createElement('div'); nav.className = 'libro-nav'; c.appendChild(nav);
  const ant = document.createElement('button'); ant.type = 'button'; ant.className = 'btn'; ant.textContent = '‹ Página anterior';
  const sig = document.createElement('button'); sig.type = 'button'; sig.className = 'btn'; sig.textContent = 'Página siguiente ›';
  nav.append(ant, sig);
  const pintar = () => {
    const izq = PAG[i], der = PAG[i + 1];
    const lado = (p, k) => {
      const d = document.createElement('div'); if (!p) return d;
      const h = document.createElement('p'); h.innerHTML = '<i>Camarote ' + p.s + '</i>'; d.appendChild(h);
      p.l.forEach((t, j) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'entrada'; b.textContent = t; b.onclick = () => marcar(k, j); d.appendChild(b); });
      return d;
    };
    L.innerHTML = ''; L.append(lado(izq, i), lado(der, i + 1));
    ant.disabled = i === 0; sig.disabled = i + 2 >= PAG.length;
  };
  const marcar = (k, j) => {
    emit('sonido', { tipo: 'papel' });
    const p = PAG[k];
    if (p.clave === j) {
      J.inv.doc('libro-pasajeros', false); completar('libro'); emit('libroLeido');
      exito('«M. Barría — bajo la campana». La letra es de Tomás. Firmó con tu inicial.');
    } else fallo(j === 2 && p.clave ? 'Tu nombre. Todavía no. Busca a Tomás: él se fue en 1991.' : 'Pasas el dedo por la línea. No es lo que buscas.');
  };
  ant.onclick = () => { i = Math.max(0, i - 2); pintar(); emit('sonido', { tipo: 'papel' }); };
  sig.onclick = () => { i = Math.min(PAG.length - 1, i + 2); pintar(); emit('sonido', { tipo: 'papel' }); };
  pintar();
}

on('capaCerrada', id => { if (id === 'puzle') actual = null; });
J.puzles = { abrir, actualizarPistas };
void hecho;
