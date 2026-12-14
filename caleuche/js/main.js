// Arranque y bucle principal de EL CALEUCHE.
// Estados: carga → aviso → menú (escena 3D del muelle) → juego ⇄ panel/pausa/escena → final.
import * as THREE from 'three';
import { J, emit, on, sembrar } from './estado.js';
import { cargarAjustes } from './config.js';
import { Motor, fundir } from './motor.js';
import { Mundo } from './mundo.js';
import { prepararMateriales, figura } from './modelos.js';
import { Jugador } from './jugador.js';
import { iniciarEntrada, iniciarTactil, leer, limpiar, estadoEntrada, soltarPuntero } from './entrada.js';
import { actualizarFoco, usarEnfocado, actualizarPuertas, fijarPuerta, foco } from './interacciones.js';
import { cargar, cargarRanura, guardarPartida } from './guardado.js';
import './inventario.js';
import { construirCasa } from './zonas/casa.js';
import { construirPueblo } from './zonas/pueblo.js';
import { construirIglesia } from './zonas/iglesia.js';
import { construirBosque } from './zonas/bosque.js';
import { construirCosta } from './zonas/costa.js';
import { construirBarco, cascoCaleuche } from './zonas/barco.js';
import { partidaNueva, actualizarPunto } from './narrativa.js';
import * as UI from './interfaz.js';
import './logros.js';
import './puzles.js';
import { iniciarEventos, actualizarEventos } from './eventos.js';
import { iniciarIA } from './ia.js';
import { actualizarFinales } from './finales.js';
import { iniciarAudio, actualizarSonido, pausarAudio, audioListo } from './sonido.js';
import { musica } from './musica.js';
import { matBrillo } from './texturas.js';

const espera = () => new Promise(r => setTimeout(r, 0));
const VOLVER_MENU = 'caleuche_menu_directo';

// partida «de decorado» para el menú (no se guarda)
function partidaMenu() {
  return { version: 1, ranura: -1, capitulo: 1, semilla: 7, flags: {}, objetivos: {}, inv: {}, docs: {}, decisiones: {}, puertas: {}, punto: null, bateria: 1, reloj: 31, segundos: 0, tension: 0, cordura: 0, muertes: 0, casas: {}, puzles: {}, menu: true };
}

/* ── escena del menú: muelle en tormenta, ampolleta, el Caleuche ──── */
const MENU = { cam: new THREE.Vector3(-77, 2.9, -16.9), mirar: new THREE.Vector3(-106, 4.2, 12), t: 0 };
function crearMenu(escena) {
  const g = new THREE.Group(); escena.add(g); MENU.g = g;
  const barco = cascoCaleuche({ luz: true }); barco.position.set(-110, 0, -2); barco.rotation.y = 0.55; g.add(barco); MENU.barco = barco;
  if (barco.userData.luz) barco.userData.luz.intensity = Math.PI * 2.5;
  // ampolleta colgando de un poste del muelle, balanceándose
  const piv = new THREE.Group(); piv.position.set(-80.4, 4.5, -15.3); g.add(piv);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 4), new THREE.MeshLambertMaterial({ color: 0x111111 })); cable.position.y = -0.55; piv.add(cable);
  const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), matBrillo(null, { color: 0xffd090, unico: true })); bulbo.position.y = -1.15; piv.add(bulbo);
  const luz = new THREE.PointLight(0xffb070, Math.PI * 2.2, 11, 1.6); luz.position.y = -1.2; piv.add(luz);
  const poste = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.8, 0.16), new THREE.MeshLambertMaterial({ color: 0x2a2018 })); poste.position.set(-80.4, 2.1, -16.1); g.add(poste);
  const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.9), poste.material); brazo.position.set(-80.4, 4.5, -15.7); g.add(brazo);
  MENU.piv = piv; MENU.luz = luz;
  // resplandor cálido en la niebla, detrás del barco (recorta su silueta)
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,170,90,0.9)'); gr.addColorStop(0.45, 'rgba(180,110,60,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tg = new THREE.CanvasTexture(cv); tg.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(46, 22), new THREE.MeshBasicMaterial({ map: tg, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.set(-128, 6, 10); halo.lookAt(MENU.cam); g.add(halo); MENU.halo = halo;
  // una silueta al final del muelle, de espaldas (la mamá)
  const m = figura('mujer', { color: '#2a3040', colorPiel: 0xb4aca0 }); m.position.set(-90.5, 1.2, -18.4); m.rotation.y = -Math.PI / 2 - 0.2; g.add(m); MENU.figura = m;
}
function actualizarMenu(dt) {
  MENU.t += dt; const t = MENU.t;
  J.nieblaMult = 0.5;
  const red = J.ajustes.reducirMovimiento ? 0.25 : 1;
  MENU.piv.rotation.z = Math.sin(t * 1.3) * 0.32 * red; MENU.piv.rotation.x = Math.sin(t * 0.9 + 1) * 0.12 * red;
  MENU.luz.intensity = Math.PI * (2.0 + (J.ajustes.reducirDestellos ? 0 : (Math.random() < 0.03 ? -1.6 : 0)));
  MENU.barco.position.y = Math.sin(t * 0.5) * 0.35; MENU.barco.rotation.z = Math.sin(t * 0.4) * 0.03;
  MENU.figura.visible = (t % 40) < 26;
  const cam = J.camara;
  cam.position.set(MENU.cam.x + Math.sin(t * 0.07) * 1.2 * red, MENU.cam.y + Math.sin(t * 0.5) * 0.05 * red, MENU.cam.z + Math.cos(t * 0.05) * 0.5 * red);
  cam.up.set(0, 1, 0); cam.lookAt(MENU.mirar.x, MENU.mirar.y + Math.sin(t * 0.2) * 0.4 * red, MENU.mirar.z);
}

/* ── partida ──────────────────────────────────────────────────────── */
async function entrarJuego(p) {
  J.modo = 'escena';
  await fundir(1, 0.4);
  UI.mostrarMenu(false); UI.cerrarTodo();
  J.partida = p; sembrar(p.semilla);
  MENU.g.visible = false; J.nieblaMult = 1;
  // aplicar estado guardado del mundo
  for (const [id, ab] of Object.entries(p.puertas || {})) fijarPuerta(id, ab);
  J.jugador.colocar(p.punto); J.jugador.encendida = false; J.jugador.bloqueado = false;
  emit('cargarPartida', p);
  musica.degradar([0, 0, 0.12, 0.3, 0.5, 0.65, 0.9][p.capitulo] || 0);
  if (musica.activa) musica.detener(1);
  guardarPartida('inicio');
  UI.mostrarHud(true);
  limpiar();
  J.modo = 'juego';
  await fundir(0, 1.2);
  if (p.mostroTitulo !== p.capitulo) { p.mostroTitulo = p.capitulo; UI.tituloCapitulo(p.capitulo); } else UI.actualizarObjetivo();
  if (p.capitulo === 1 && !p.objetivos['leer-carta']) setTimeout(() => emit('mensaje', estadoEntrada.tactil ? 'Desliza a la derecha para mirar. Joystick para caminar. «Usar» para interactuar.' : 'WASD para caminar, ratón para mirar, E para interactuar. Haz clic para capturar el ratón.'), 4800);
  pedirPuntero();
}
function pedirPuntero() { if (estadoEntrada.tactil || J.prueba) return; const l = document.getElementById('lienzo'); try { const r = l.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (e) {} }
function salirAlMenu() {
  if (J.partida && !J.partida.menu && !J.partida.final) { actualizarPunto(); guardarPartida('salida'); }
  emit('salirPartida');
  try { sessionStorage.setItem(VOLVER_MENU, '1'); } catch (e) {}
  // el mundo se reconstruye limpio: la forma más segura de no arrastrar estado
  location.reload();
}
on('capitulo', n => { const p = J.partida; if (p) p.mostroTitulo = n; });

/* ── acciones de juego ────────────────────────────────────────────── */
function acciones(e) {
  const a = e.acciones;
  if (J.modo === 'juego') {
    if (a.has('interactuar')) { if (!usarEnfocado()) UI.saltarSubtitulo(); }
    if (a.has('linterna')) J.jugador.alternarLinterna();
    if (a.has('ahorro')) J.jugador.alternarAhorro();
    if (a.has('inventario')) UI.abrirInventario();
    if (a.has('diario')) UI.abrirDiario();
    if (a.has('radio')) UI.abrirRadio();
    if (a.has('pausa')) UI.abrirPausa();
  } else if (J.modo === 'escena') {
    if (a.has('interactuar') || a.has('aceptar')) UI.saltarSubtitulo();
  } else if (J.modo === 'panel') {
    const top = UI.capaAbierta();
    const alternar = { inventario: 'inv', diario: 'diario', radio: 'radio' };
    for (const [k, c] of Object.entries(alternar)) if (a.has(k) && top === c) UI.cerrarCapa(c);
    if ((a.has('pausa') || a.has('atras')) && top && top !== 'eleccion' && top !== 'final') UI.cerrarCapa(top);
  } else if (J.modo === 'menu') {
    if ((a.has('pausa') || a.has('atras')) && UI.capaAbierta()) UI.cerrarCapa();
  }
  if (J.modo !== 'juego') navegacionMando(a);
}
// navegación de menús con mando
function navegacionMando(a) {
  if (!estadoEntrada.mando) return;
  const raiz = UI.capaAbierta() ? document.getElementById(UI.capaAbierta()) : document.querySelector('#menu.visible, #aviso.visible, #final.visible');
  if (!raiz) return;
  const foc = [...raiz.querySelectorAll('button:not([disabled]), a, input, select')].filter(x => x.offsetParent);
  if (!foc.length) return;
  const i = foc.indexOf(document.activeElement);
  if (a.has('abajo')) foc[(i + 1) % foc.length].focus();
  if (a.has('arriba')) foc[(i - 1 + foc.length) % foc.length].focus();
  if (a.has('interactuar') && i >= 0) document.activeElement.click();
}

/* ── arranque ─────────────────────────────────────────────────────── */
async function iniciar() {
  cargarAjustes(); cargar();
  const lienzo = document.getElementById('lienzo');
  UI.progresoCarga(0.05, 'Preparando la isla…');
  try { J.motor = new Motor(lienzo); }
  catch (e) { UI.progresoCarga(1, 'Tu navegador no pudo iniciar WebGL. El Caleuche necesita un navegador con aceleración 3D.'); throw e; }
  J.motor.aplicarAjustes();
  const escena = J.escena = new THREE.Scene();
  const camara = J.camara = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 420);
  prepararMateriales();
  J.mundo = new Mundo(escena); J.mundo.ajustarLluvia();
  new Jugador(camara, escena);
  iniciarEntrada(lienzo); iniciarTactil(document.getElementById('tactil'));
  J.partida = partidaMenu();
  const pasos = [['La casa de los Barría', construirCasa], ['Puerto Escondido', construirPueblo], ['La iglesia y el cementerio', construirIglesia], ['El bosque', construirBosque], ['La costa', construirCosta], ['El Caleuche', construirBarco]];
  for (let i = 0; i < pasos.length; i++) { UI.progresoCarga(0.1 + i * 0.13, pasos[i][0] + '…'); await espera(); pasos[i][1](J.mundo); }
  UI.progresoCarga(0.9, 'Afinando el acordeón…'); await espera();
  J.mundo.conectarNodos();
  iniciarEventos(); iniciarIA(); crearMenu(escena);
  J.jugador.colocar({ x: MENU.cam.x, y: 1.2, z: MENU.cam.z, yaw: Math.PI / 2 });
  UI.progresoCarga(1, 'Listo.');
  window.__J = J; J.emit = emit; J.on = on;

  on('ajustes', () => { J.motor.aplicarAjustes(); J.mundo.ajustarLluvia(); });
  on('teleport', async t => {
    const texto = Array.isArray(t.texto) ? t.texto[0] : t.texto;
    if (t.fundido) {
      J.modo = 'escena'; J.jugador.bloqueado = true;
      await fundir(1, 0.45); J.jugador.colocar(t); emit('sonido', { tipo: 'rafaga' });
      J.jugador.bloqueado = false; if (J.modo === 'escena' && !J.escenaCam) J.modo = 'juego';
      if (texto) emit('mensaje', texto);
      await fundir(0, 0.8);
    } else { J.jugador.colocar(t); if (texto) emit('mensaje', texto); }
  });
  on('menuNueva', o => { const p = partidaNueva(o.ranura, o.capitulo || 1); entrarJuego(p); });
  on('menuCargar', o => { const p = cargarRanura(o.ranura); if (p) entrarJuego(p); });
  on('salirMenu', salirAlMenu);
  on('volverPunto', async () => { await fundir(1, 0.3); J.jugador.colocar(J.partida.punto); limpiar(); await fundir(0, 0.6); pedirPuntero(); });
  on('guardarAhora', () => { actualizarPunto(); guardarPartida('manual'); });
  on('perdioPuntero', () => { if (J.modo === 'juego' && !J.prueba) UI.abrirPausa(); });
  on('tactil', () => { if (J.modo === 'juego') UI.mostrarHud(true); });
  on('contexto', ok => emit('mensaje', ok ? 'Imagen recuperada.' : 'Se perdió el contexto gráfico. Recuperando…'));
  on('capaAbierta', () => { if (J.modo !== 'menu') soltarPuntero(); });
  on('finCapitulo', () => emit('sonido', { tipo: 'campanilla' }));
  on('iniciarAudio', arrancarAudio);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (J.modo === 'juego') UI.abrirPausa(); pausarAudio(true); J.oculto = true; }
    else { pausarAudio(false); J.oculto = false; ultimo = performance.now(); }
  });
  // audio: arranca con el primer gesto del usuario (política de los navegadores)
  addEventListener('pointerdown', arrancarAudio, { passive: true }); addEventListener('keydown', arrancarAudio);

  UI.ocultarCarga();
  J.modo = 'menu';
  let directo = false; try { directo = sessionStorage.getItem(VOLVER_MENU) === '1'; sessionStorage.removeItem(VOLVER_MENU); } catch (e) {}
  requestAnimationFrame(cuadro);
  if (!J.ajustes.avisoVisto && !directo) { J.modo = 'aviso'; await UI.mostrarAviso(); J.modo = 'menu'; arrancarAudio(); }
  UI.mostrarMenu(true);
}

function arrancarAudio() {
  if (audioListo()) return;
  const ctx = iniciarAudio(); if (!ctx) return;
  setTimeout(() => { if (J.modo === 'menu') musica.tocar('menu', { vol: 0.9 }); }, 300);
}

let ultimo = performance.now();
const _ref = new THREE.Vector3();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  if (J.oculto) return;
  const dt = Math.min(0.05, Math.max(0, (ahora - ultimo) / 1000)); ultimo = ahora;
  J.tiempo += dt; J.dt = dt;
  const e = leer(dt);
  acciones(e);
  if (J.modo === 'menu' || J.modo === 'aviso') {
    actualizarMenu(dt);
    _ref.copy(J.camara.position);
  } else {
    if (J.modo === 'juego') {
      J.jugador.actualizar(dt, e);
      actualizarFoco();
      J.puzles.actualizarPistas(dt);
    } else if (!J.escenaCam) J.jugador.actualizarCamara(dt);
    if (J.modo !== 'juego' && foco() && !J._focoOculto) { J._focoOculto = true; emit('foco', null); }
    else if (J.modo === 'juego' && J._focoOculto) { J._focoOculto = false; emit('foco', foco()); }
    actualizarEventos(dt);
    J.ia && J.ia.actualizar(dt);
    actualizarFinales(dt);
    UI.actualizarHud();
    if (J.escenaCam) _ref.copy(J.camara.position); else _ref.copy(J.jugador.pos);
  }
  actualizarPuertas(dt);
  J.mundo.actualizar(dt, _ref);
  if (audioListo()) actualizarSonido(dt);
  J.motor.render(J.escena, J.camara, dt);
  J.motor.medir(dt);
}

iniciar().catch(e => {
  console.error(e);
  const t = document.getElementById('carga-texto'); if (t) t.textContent = 'No se pudo iniciar el juego: ' + (e && e.message ? e.message : e);
});
