// Los cuatro finales, como escenas dentro del motor, con créditos y una escena
// posterior a los créditos para el final secreto.
import * as THREE from 'three';
import { J, emit, on, lerp } from './estado.js';
import { finalesDisponibles, porcentaje } from './narrativa.js';
import { escena } from './eventos.js';
import { figura, animarFigura } from './modelos.js';
import { fundir } from './motor.js';
import { registrarFinal, sumar, global, guardarPartida } from './guardado.js';
import { BARCO, MUELLE, CASA } from './mapa.js';
import { CUBIERTA } from './zonas/barco.js';
import { DOCS } from './textos.js';

const F = () => J.partida.flags;
const S = () => J.sonido;
const tocar = (t, p, o) => S() && S().uno(t, p, o);
const esperar = s => new Promise(r => setTimeout(r, s * 1000));
const decir = (lineas, o = {}) => new Promise(res => emit('dialogo', { lineas, ...o, alTerminar: res }));

// elección ante el Capitán
on('eleccionFinal', () => {
  const d = finalesDisponibles();
  const falta = [];
  if (d.faltan.docs.length) falta.push(d.faltan.docs.length === 1 ? 'te falta un documento esencial' : 'te faltan ' + d.faltan.docs.length + ' documentos esenciales');
  if (d.faltan.descifrado) falta.push('no descifraste el diario');
  if (d.faltan.collar) falta.push('algo no volvió a su dueña');
  if (d.faltan.ofrenda) falta.push('el santuario quedó sin ofrenda');
  if (d.faltan.brindis) falta.push('brindaste');
  const opciones = [
    { texto: 'Irte. Volver a casa antes del amanecer.', sub: 'Tomás se queda.', fn: () => final('regreso') },
    { texto: 'Darle tu nombre. Tomar el lugar de Tomás.', sub: d.intercambio ? 'Él vuelve. Tú te quedas.' : 'Primero tienes que encontrarlo.', desactivada: !d.intercambio, fn: () => final('intercambio') },
    { texto: 'Quedarte. Es una fiesta, después de todo.', sub: 'La música no termina nunca.', fn: () => final('celebracion') },
  ];
  if (d.amanecer) opciones.push({ texto: 'Romper el libro.', sub: 'Con todos los pasajes, o con ninguno.', principal: true, fn: () => final('amanecer') });
  else opciones.push({ texto: '…', sub: 'Sientes que hay otra salida, pero no la entiendes todavía' + (falta.length ? ' (' + falta.join('; ') + ').' : '.'), desactivada: true });
  emit('eleccion', { titulo: 'El Capitán espera.', opciones });
});

/* ── ambiente de amanecer ─────────────────────────────────────────── */
const AMB = { k: 0, objetivo: 0 };
function amanecer(k) {
  AMB.objetivo = k;
}
function actualizarAmanecer(dt) {
  if (AMB.k === AMB.objetivo) return;
  AMB.k += Math.sign(AMB.objetivo - AMB.k) * Math.min(Math.abs(AMB.objetivo - AMB.k), dt * 0.12);
  const k = AMB.k, e = J.escena, m = J.mundo;
  e.background.setRGB(lerp(0.063, 0.3, k), lerp(0.094, 0.32, k), lerp(0.118, 0.4, k));
  e.fog.color.setRGB(lerp(0.067, 0.26, k), lerp(0.1, 0.27, k), lerp(0.125, 0.32, k));
  J.ambienteMult = 1 + k * 3.2; J.efLluvia = 1 - k * 0.92;
  m.cielo.material.color.setRGB(1 + k * 2.6, 1 + k * 2.1, 1 + k * 1.8);
  J.nieblaMult = 1 - k * 0.35;
}
function restaurarAmbiente() { AMB.k = AMB.objetivo = 0; const e = J.escena; e.background.setHex(0x10181e); e.fog.color.setHex(0x111a20); J.ambienteMult = 1; J.efLluvia = 1; J.nieblaMult = 1; J.mundo.cielo.material.color.setRGB(1, 1, 1); }
on('salirPartida', () => { restaurarAmbiente(); limpiar(); });

const extras = [];
function fig(tipo, o, x, y, z, ry) { const f = figura(tipo, o); f.position.set(x, y, z); f.rotation.y = ry || 0; J.escena.add(f); extras.push(f); return f; }
function limpiar() { extras.forEach(f => f.parent && f.parent.remove(f)); extras.length = 0; const b = J.mundo.barco; if (b && b.casco) { const g = b.casco.parent; g.position.set(0, 0, 0); ocultarBarco(g, false); } }

function ocultarBarco(g, si) { const s = J.mundo.sectores.find(x => x.grupo === g); if (s) s.forzarOculto = si; g.visible = !si; }

/* ── créditos ─────────────────────────────────────────────────────── */
function creditos(lineas, seg = 22) {
  const el = document.createElement('div'); el.className = 'creditos-roll';
  el.innerHTML = '<div>' + lineas.map(l => (l.startsWith('#') ? `<h3>${l.slice(1)}</h3>` : `<p>${l}</p>`)).join('') + '</div>';
  document.getElementById('raiz').appendChild(el);
  const inner = el.firstChild; inner.style.transition = `transform ${seg}s linear`;
  requestAnimationFrame(() => requestAnimationFrame(() => (inner.style.transform = 'translateY(-100%)')));
  return new Promise(res => {
    const fin = () => { el.remove(); removeEventListener('keydown', saltar); el.removeEventListener('pointerdown', saltar); res(); };
    const t = setTimeout(fin, seg * 1000);
    const saltar = e => { if (e.type === 'pointerdown' || e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') { clearTimeout(t); fin(); } };
    setTimeout(() => { addEventListener('keydown', saltar); el.addEventListener('pointerdown', saltar); }, 1500);
  });
}
const CREDITOS = ['#EL CALEUCHE', 'La música de los desaparecidos', '', '#Un juego de', 'PoxStar · AugustoCLive', '', '#Historia, diseño y programación', 'PoxStar', '', '#Música', 'Vals del Caleuche (original)', 'acordeón, guitarra y bombo sintetizados en tiempo real', '', '#Motor', 'three.js (MIT)', '', '#Tipografía', 'IM Fell · Igino Marini (OFL)', '', '#Gracias', 'A la gente de Chiloé, que cuenta estas historias', 'mejor que nadie.', '', 'Puerto Escondido no existe.', 'El Caleuche, quién sabe.', '', '(Pulsa para saltar)'];

/* ── secuencia común ──────────────────────────────────────────────── */
async function final(id) {
  const p = J.partida; F().finalElegido = true; p.final = id;
  J.ui.mostrarHud(false); J.ui.cerrarTodo();
  J.modo = 'escena'; J.jugador.bloqueado = true;
  emit('finalInicio', id);
  try {
    if (id === 'regreso') await finalRegreso();
    else if (id === 'intercambio') await finalIntercambio();
    else if (id === 'celebracion') await finalCelebracion();
    else await finalAmanecer();
  } catch (e) { console.error(e); }
  // registro
  registrarFinal(id); sumar('completadas'); sumar('segundos', Math.round(p.segundos)); guardarPartida('final');
  emit('finalVisto', id);
  await fundir(1, 0.8);
  if (J.musica) J.musica.detener(2);
  J.ui.mostrarFinal({ final: id, segundos: p.segundos, docs: Object.keys(p.docs).filter(k => DOCS[k]).length, porcentaje: porcentaje() });
}

async function finalRegreso() {
  const b = J.mundo.barco, g = b.casco.parent;
  await fundir(1, 0.8);
  amanecer(0.15);
  await fundir(0, 1.2);
  decir(['(Bajas por la pasarela. Nadie te detiene.)', 'TOMÁS (desde la borda): Anda, Mati. La mamá va a necesitar a alguien.', '(La pasarela se suelta sola. El barco se aparta del muelle sin motor y sin viento.)'], { voz: 'tomas' });
  if (J.musica) J.musica.tocar('lejos', { pos: { x: BARCO.x, y: 4, z: BARCO.z }, vol: 1.2 });
  await escena({ desde: { x: -66, y: MUELLE.y + 1.6, z: -17.5 }, hasta: { x: -78, y: MUELLE.y + 1.6, z: -18 }, mirar: { x: BARCO.x, y: 4, z: BARCO.z }, mirarHasta: { x: BARCO.x - 40, y: 4, z: BARCO.z - 10 }, seg: 16,
    cada: (dt, k) => { g.position.x = -k * k * 60; g.position.z = -k * k * 14; } });
  amanecer(0.85);
  await decir(['(El Caleuche se hunde en la niebla como en el agua. La música es lo último que se va.)']);
  await fundir(1, 1);
  ocultarBarco(g, true);
  // epílogo: siete años después
  const titulo = document.getElementById('cap-titulo');
  titulo.querySelector('small').textContent = 'EPÍLOGO'; titulo.querySelector('b').textContent = 'Siete años después'; titulo.querySelector('span').textContent = 'Puerto Escondido · 13 de julio de 2005 · 23:31';
  J.ui.mostrarHud(true); document.getElementById('hud').classList.add('solo-titulo');
  titulo.classList.add('visible'); await esperar(4); titulo.classList.remove('visible');
  amanecer(0); AMB.k = 0; actualizarAmanecer(0.001); restaurarAmbiente();
  await fundir(0, 1.5);
  const fx = CASA.x - 5.6, fz = CASA.z;
  const pos = { x: CASA.x - 6, y: 1.4, z: CASA.z + 1.1 };
  await escena({ desde: { x: fx + 3.5, y: 2.0, z: fz + 1.0 }, hasta: { x: fx + 2.6, y: 1.95, z: fz + 1.0 }, mirar: { x: fx - 1, y: 1.6, z: fz + 1.1 }, seg: 8,
    cada: (dt, k) => { if (k > 0.35 && !AMB.g1) { AMB.g1 = 1; for (let i = 0; i < 3; i++) tocar('golpe', pos, { retraso: i * 0.6, ref: 4 }); } } });
  AMB.g1 = 0;
  await decir(['VOZ (detrás de la puerta): Mati... ábreme. Hace frío.', '(Desde la pieza, la mamá pregunta quién es.)', 'MATÍAS: Nadie, mamá. Duérmete.'], { voz: 'tomas' });
  document.getElementById('hud').classList.remove('solo-titulo'); J.ui.mostrarHud(false);
  await creditos(CREDITOS);
}

async function finalIntercambio() {
  const b = J.mundo.barco, g = b.casco.parent;
  await decir(['MATÍAS: Llévame a mí. Yo soy Matías Barría. El nombre es mío.', 'CAPITÁN: El nombre manda.', '(El Capitán escribe con una pluma de gaviota. Bajo cubierta, alguien grita de alegría.)'], { voz: 'capitan' });
  await fundir(1, 1);
  amanecer(0.3);
  const tomas = fig('hermano', { color: '#3a4a3a', alto: 1.74 }, -72, MUELLE.y, -18.2, -Math.PI / 2);
  const mama = fig('mujer', { color: '#2a3040', colorPiel: 0xb4aca0 }, -71, MUELLE.y, -17.2, -Math.PI / 2);
  await fundir(0, 1.4);
  if (J.musica) J.musica.tocar('cerca', { vol: 0.9, deg: 0 });
  decir(['(Desde la borda ves el muelle. Tomás está ahí, empapado, con la mamá abrazándolo.)', 'TOMÁS: ¡Mati! ¡MATI!', '(Levanta la mano. Por un segundo tiene tu cara. Después, la suya.)', '(La fiesta sigue detrás de ti. Alguien te pasa un vaso. Esta vez no lo rechazas.)'], { voz: 'tomas' });
  await escena({ desde: { x: BARCO.x + 4, y: CUBIERTA + 1.7, z: BARCO.z - 2 }, mirar: { x: -72, y: MUELLE.y + 1.4, z: -18 }, seg: 22,
    cada: (dt, k) => { g.position.x = -k * 40; J.escenaCam.desde.x = BARCO.x + 4 - k * 40; animarFigura(tomas, 'mirar', J.tiempo); tomas.userData.p.bd.rotation.x = -2.6; } });
  amanecer(0.7);
  await fundir(1, 1.5);
  mama.visible = tomas.visible = false;
  await creditos(CREDITOS);
}

async function finalCelebracion() {
  const b = J.mundo.barco;
  await decir(['MATÍAS: ...¿Y si me quedo?', 'CAPITÁN: Entonces llegaste a tiempo.', '(La música vuelve, de golpe, como si nunca se hubiera detenido.)'], { voz: 'capitan' });
  await fundir(1, 0.8);
  if (J.musica) { J.musica.degradar(0); J.musica.tocar('cerca', { vol: 1.2, deg: 0 }); }
  const X = BARCO.x, Z = BARCO.z, y = 0.35;
  await fundir(0, 1);
  decir(['DON LUIS: ¡Matías! ¡Bienvenido, hombre! Siéntate, que ya va a empezar el baile.', '(Alguien te pone una chichita en la mano. Está tibia.)', '(Bailas. Bailas. No te acuerdas de haber empezado.)', 'MAMÁ (desde muy lejos): ...Mati...', '(La música la tapa.)'], { voz: 'hombre' });
  await escena({ desde: { x: X, y: y + 1.6, z: Z + 2 }, mirar: { x: X + 3, y: y + 1.4, z: Z }, seg: 20,
    cada: (dt, k) => { const a = k * Math.PI * 1.6; J.escenaCam.mirar = { x: X + Math.sin(a) * 3, y: y + 1.4, z: Z + 2 + Math.cos(a) * 3 }; J.escenaCam.desde = { x: X + Math.sin(a + 3) * 0.6, y: y + 1.6, z: Z + 2 + Math.cos(a + 3) * 0.6 }; F().musicaLenta = k > 0.6; } });
  await fundir(1, 2);
  const titulo = document.getElementById('cap-titulo');
  titulo.querySelector('small').textContent = 'PUERTO ESCONDIDO'; titulo.querySelector('b').textContent = '13 de julio de 2005'; titulo.querySelector('span').textContent = 'En una casa del pueblo, un muchacho lee una carta: «Mati, esta noche voy a volver.»';
  J.ui.mostrarHud(true); document.getElementById('hud').classList.add('solo-titulo');
  titulo.classList.add('visible'); await esperar(6); titulo.classList.remove('visible');
  document.getElementById('hud').classList.remove('solo-titulo'); J.ui.mostrarHud(false);
  void b;
  await creditos(CREDITOS);
}

async function finalAmanecer() {
  const b = J.mundo.barco, g = b.casco.parent;
  await decir(['(Tomas el libro de la mesa del Capitán. Pesa como una piedra mojada.)', 'CAPITÁN: Ese libro lo firmó tu abuelo.', 'MATÍAS: Por eso lo rompo yo.'], { voz: 'capitan' });
  // el libro se rompe
  tocar('golpeSeco', null, { vol: 1.4 }); tocar('trueno', null, { fuerza: 1.5, bus: 'ambiente' });
  J.motor.efecto.flash = J.ajustes.reducirDestellos ? 0.15 : 0.9;
  if (J.musica) { J.musica.degradar(1); setTimeout(() => J.musica.detener(0.6), 900); }
  await decir(['(Las hojas se deshacen en agua. Cada nombre suena al caer, como una campana chica.)', '(El barco cruje entero. Las luces se apagan, ojo de buey por ojo de buey.)']);
  await fundir(1, 1.5);
  ocultarBarco(g, true);
  amanecer(1); AMB.k = 0.6; actualizarAmanecer(0.016);
  // en el muelle, todos los que volvieron
  const y = MUELLE.y;
  const gente = [
    fig('mujer', { color: '#2a3040', colorPiel: 0xb4aca0 }, -80, y, -17.2, -Math.PI / 2),
    fig('hermano', { color: '#3a4a3a', alto: 1.74 }, -79, y, -18.6, -Math.PI / 2),
    fig('mujer', { color: '#5a3a4a', colorPiel: 0xc0a890 }, -82.5, y, -18.4, -Math.PI / 2),
    fig('invitado', { color: '#2a3a4a', colorPiel: 0xb09880 }, -83.2, y, -17.0, -Math.PI / 2),
  ];
  await fundir(0, 2.5);
  tocar('gaviota', { x: -90, y: 8, z: -20 }); setTimeout(() => tocar('gaviota', { x: -70, y: 9, z: -26 }), 2500);
  decir(['(Amanece. Por primera vez en siete años, el agua del canal está quieta.)', 'TOMÁS: Mati. Está saliendo el sol.', 'MAMÁ: Vamos a la casa. Hace frío, y ustedes están empapados.', 'ROSA: ¿Qué año es, mijo?', '(Nadie le contesta. Nadie sabe bien cómo decírselo.)'], { voz: 'tomas' });
  await escena({ desde: { x: -66, y: y + 1.65, z: -17.9 }, hasta: { x: -73, y: y + 1.65, z: -18 }, mirar: { x: -82, y: y + 1.4, z: -18 }, mirarHasta: { x: -120, y: 3, z: -22 }, seg: 24,
    cada: () => { gente.forEach(f => animarFigura(f, 'mirar', J.tiempo)); } });
  await fundir(1, 2);
  await creditos(CREDITOS);
  // escena después de los créditos
  restaurarAmbiente(); amanecer(0.5); AMB.k = 0.5; actualizarAmanecer(0.016);
  gente.forEach(f => (f.visible = false));
  const lx = CASA.x - 3.6 + 2, lz = CASA.z + 3.6;
  await fundir(0, 1.5);
  const radio = { x: CASA.x - 4.6, y: 1.2, z: CASA.z + 5.6 };
  decir(['(La casa, de día. Huele a pan amasado. Alguien canta en la cocina.)', '(La radio del living se enciende sola. 104.7.)', 'VOZ (en la radio): ...aquí Aurelio. Gracias, mijo.', 'VOZ (en la radio): Pero el mar es grande. Y hay otros barcos.', '(Muy lejos, un acordeón afina una sola nota.)'], { voz: 'abuelo', pos: radio, radio: true });
  await escena({ desde: { x: lx + 2.8, y: 1.95, z: lz - 2 }, mirar: radio, seg: 26 });
  await fundir(1, 1.5);
  emit('logro', 'amanece-en-chiloe');
}

export function actualizarFinales(dt) { actualizarAmanecer(dt); }
void THREE; void global;
