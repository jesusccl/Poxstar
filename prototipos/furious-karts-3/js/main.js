// Furious Karts 3 — prototipo de carrera en el Barrio Muelle Viejo.
import * as THREE from 'three';
import { crearMundo } from './mundo.js';
import { crearEscena, crearKart, poseKart } from './escena.js';
import { crearPostproceso } from './postproceso.js';
import { Auto, KART } from './auto.js';
import { Carrera } from './carrera.js';
import { Camara } from './camara.js';
import { Entrada } from './entrada.js';
import { Sonido } from './sonido.js';
import { Hud } from './hud.js';
import { Registros, Fantasma } from './registros.js';
import { crearPiloto } from './piloto.js';
import { SALIDA, CALLES, sobreQue, trazado } from './mapa.js';

const PASO = 1 / 120;
const DEBUG = location.hash.includes('debug');
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- montaje
const tactil = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const renderer = new THREE.WebGLRenderer({ antialias: !tactil, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = tactil ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // en táctil, sombras más baratas
$('juego').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 900);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post.setSize(innerWidth, innerHeight); });

const mundo = crearMundo();
const esc = crearEscena(renderer, mundo, { calidad: tactil ? 'baja' : 'alta' });
const { scene } = esc;
// Calidad del postproceso: automática (alta en escritorio, baja en táctil) o
// forzada con #post=alta|baja|no en la dirección, para comparar o si algo va lento.
const postHash = (location.hash.match(/post=(alta|baja|no)/) || [])[1];
const post = crearPostproceso(renderer, scene, camera, { calidad: postHash || (tactil ? 'baja' : 'alta'), ocultarEnAO: () => esc.sinAO });
const auto = new Auto(KART);
const kart = crearKart(0xff5a1f); scene.add(kart);
const kartF = crearKart(0x8cc8ff, true); kartF.visible = false; scene.add(kartF);
const carrera = new Carrera();
const camara = new Camara(camera, mundo.rej);
const sonido = new Sonido();
const reg = new Registros();
const hud = new Hud(reg);

// ---------------------------------------------------------------- estado
let app = 'menu';        // menu | juego | pausa
let fantasma = null, verFantasma = true, finT = 0, resultadoVisto = false;
let piloto = null;       // solo en #debug

function colocarEnSalida() {
  auto.colocar(SALIDA.x, SALIDA.z, SALIDA.h);
  camara.saltar(auto);
}

// Empieza una carrera nueva desde la parrilla. Todo el estado de carrera se
// crea de cero (Carrera.correr) y lo visual se limpia aquí.
function correr() {
  sonido.iniciar();
  app = 'juego';
  carrera.correr();
  colocarEnSalida();
  esc.limpiar();
  fantasma = reg.fantasma ? new Fantasma(reg.fantasma) : null;
  finT = 0; resultadoVisto = false; piloto = null;
  hud.ocultarResultado(); hud.limpiarMensaje(); hud.aviso(null);
  hud.mensaje('3', 0.9, 'cuenta'); sonido.pitido(440);
  mostrar('menu', false); mostrar('pausa', false);
  hud.modo('CARRERA');
}
function explorar(enSitio = false) {
  sonido.iniciar();
  app = 'juego';
  carrera.explorar();
  if (!enSitio) colocarEnSalida();
  esc.limpiar();
  fantasma = null; finT = 0; resultadoVisto = false; piloto = null;
  hud.ocultarResultado(); hud.limpiarMensaje();
  mostrar('menu', false); mostrar('pausa', false);
  hud.modo('EXPLORAR');
  hud.mensaje('Modo libre: recorre el barrio', 1.8, 'chico');
}
function reiniciar() {
  if (app === 'menu') return;
  if (carrera.s.modo === 'carrera') correr(); else explorar();
}
function pausa() {
  if (app === 'juego') { app = 'pausa'; mostrar('pausa', true); entrada.soltar(); }
  else if (app === 'pausa') { app = 'juego'; mostrar('pausa', false); }
}
function mostrar(id, v) { $(id).classList.toggle('oculto', !v); }

const entrada = new Entrada({
  reiniciar,
  pausa,
  correr: () => { if (app === 'menu' || app === 'pausa' || carrera.fase === 'libre' || carrera.fase === 'meta') correr(); },
  explorar: () => { if (app === 'menu' || app === 'pausa' || carrera.fase === 'meta') explorar(carrera.fase === 'meta'); },
  camara: () => camara.cambiar(),
  sonido: () => { sonido.iniciar(); sonido.setMudo(!sonido.mudo); hud.mensaje(sonido.mudo ? 'Sonido apagado' : 'Sonido encendido', 0.9, 'chico'); },
  fantasma: () => { verFantasma = !verFantasma; hud.mensaje(verFantasma ? 'Fantasma visible' : 'Fantasma oculto', 0.9, 'chico'); },
});
entrada.conectarTactil($('tactil'));
if (tactil) document.body.classList.add('es-tactil');
addEventListener('touchstart', () => document.body.classList.add('es-tactil'), { once: true, passive: true });

document.querySelectorAll('[data-accion]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.accion;
  if (a === 'correr') correr();
  else if (a === 'explorar') explorar(app === 'juego' && carrera.fase === 'meta');
  else if (a === 'reanudar') pausa();
  else if (a === 'reiniciar') { mostrar('pausa', false); app = 'juego'; reiniciar(); }
  else if (a === 'borrar') { if (confirm('¿Borrar récords, fantasma y mapa descubierto de este navegador?')) { reg.borrar(); hud.mensaje('Récords borrados', 1, 'chico'); } }
}));

// ---------------------------------------------------------------- mapa descubierto
// Se marcan los tramos de la calle por la que vas (no las vecinas), así el
// minimapa nunca enseña una calle que no hayas pisado.
let mapaT = 0;
function descubrir() {
  const q = sobreQue(auto.x, auto.z);
  if (!q || q.borde > 1.5) return;
  const c = CALLES.find(k => k.id === q.calle); if (!c) return;
  for (let i = Math.max(0, q.i - 10); i < Math.min(c.m.length, q.i + 10); i++)
    if (Math.hypot(c.m[i].x - auto.x, c.m[i].z - auto.z) < 14) reg.marcarMapa(c.id, i);
}

// ---------------------------------------------------------------- paso del mundo
function pasoMundo(h, inp) {
  const s = carrera.s;
  let e = inp;
  if (s.fase === 'meta' && finT > 0.6) e = { acel: 0, freno: 0.6, giro: e.giro * 0.5, mano: false };
  // Durante la cuenta atrás el auto queda retenido en la parrilla.
  const golpe = carrera.conduce ? auto.paso(h, e, mundo.rej) : 0;
  if (golpe > 4) { camara.sacudida = Math.min(1, camara.sacudida + golpe / 22); sonido.golpe(golpe / 25); }
  for (const ev of carrera.paso(h, auto)) {
    if (ev.tipo === 'cuenta') { hud.mensaje(String(ev.n), 0.9, 'cuenta'); sonido.pitido(440); }
    else if (ev.tipo === 'ya') { hud.mensaje('¡YA!', 0.8, 'cuenta'); sonido.pitido(880, 0.3); }
    else if (ev.tipo === 'meta') { hud.mensaje('¡META!', 1.4, 'cuenta'); sonido.pitido(660, 0.2); sonido.pitido(990, 0.4); }
    else if (ev.tipo === 'invalida') {
      hud.mensaje(ev.motivo === 'salto' ? 'Recorrido no válido: el cronómetro sigue' : 'Esto no es la meta de un recorrido completo: el cronómetro sigue', 2.2, 'chico aviso');
    }
  }
  if (s.fase === 'meta') finT += h;
}

function actualizarHud(dt) {
  const s = carrera.s;
  hud.tick(dt);
  hud.crono(carrera.tiempo, s.modo === 'carrera');
  hud.velocidad(auto.velocidad);
  if (s.fase === 'meta' && finT > 1.2 && !resultadoVisto) {
    resultadoVisto = true;
    const cmp = reg.registrar(s.resultado, s.traza);
    hud.resultado(s.resultado, cmp);
  }
  const enSalida = s.fase === 'libre' && auto.x > -18 && auto.x < 2 && Math.abs(auto.z) < 8 && auto.velocidad < 6;
  hud.aviso(app === 'juego' && enSalida ? (document.body.classList.contains('es-tactil') ? 'Toca CORRER para empezar la carrera' : 'Pulsa Enter para empezar la carrera') : null);
  hud.fantasmaInfo(s.modo === 'carrera' && fantasma && verFantasma ? fantasma.datos : null);
  $('tCorrer').classList.toggle('oculto', !(s.fase === 'libre' || (s.fase === 'meta' && !resultadoVisto)) || app !== 'juego');
}

// ---------------------------------------------------------------- bucle
let ultimo = performance.now(), acum = 0;
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora;
  if (app === 'juego') {
    acum += dt;
    const inp = piloto ? piloto(auto) : entrada.leer();
    while (acum >= PASO) { pasoMundo(PASO, inp); acum -= PASO; }
    mapaT += dt; if (mapaT > 0.25) { mapaT = 0; descubrir(); }
  } else { acum = 0; entrada.leer(); }
  sincronizar(dt);
}
function sincronizar(dt) {
  poseKart(kart, auto, dt);
  const s = carrera.s;
  let fp = null;
  if (fantasma && verFantasma && s.modo === 'carrera' && s.fase !== 'cuenta') {
    fp = fantasma.en(carrera.tiempo);
    if (fp) { kartF.position.set(fp.x, 0, fp.z); kartF.rotation.y = fp.h; }
  }
  kartF.visible = !!fp && !fp.fin;
  camara.actualizar(dt, auto);
  sonido.motor(auto.velocidad, auto.acelera, auto.deriva, app === 'juego');
  actualizarHud(dt);
  hud.minimapa(auto, fp);
  esc.actualizar(dt, auto, camera);
  post.render(dt);
}
setInterval(() => reg.guardarMapa(), 3000);
addEventListener('pagehide', () => reg.guardarMapa());

colocarEnSalida();
mostrar('cargando', false);
mostrar('menu', true);
requestAnimationFrame(cuadro);

// ---------------------------------------------------------------- ganchos de prueba (#debug)
if (DEBUG) {
  window.__fk3 = {
    auto, carrera, reg, camara, mundo, renderer, post, cieloListo: esc.cieloListo,
    get app() { return app; },
    correr, explorar, reiniciar, pausa,
    // Avanza la simulación sin esperar al reloj (con o sin piloto automático).
    sim(seg, ruta = null) {
      const p = ruta ? crearPiloto(trazado(ruta), KART) : null;
      for (let k = 0; k < seg * 120; k++) {
        const inp = p ? p(auto) : entrada.leer();
        pasoMundo(PASO, inp);
        if (k % 30 === 0) descubrir();
        if (p && carrera.fase === 'meta' && finT > 1.3) break;
      }
      sincronizar(0.016);
      return this.estado();
    },
    pilotoEnVivo(ruta) { piloto = ruta ? crearPiloto(trazado(ruta), KART) : null; },
    teleport(x, z, h = Math.PI / 2) { auto.x = x; auto.z = z; auto.h = h; },
    // Coloca el auto (sin velocidad) y la cámara detrás, para capturas.
    vista(x, z, h) { auto.colocar(x, z, h); camara.saltar(auto); sincronizar(0.016); },
    estado() {
      const s = carrera.s;
      return { app, modo: s.modo, fase: s.fase, t: s.t, controles: s.controles.map(c => c.id), salto: s.salto,
        resultado: s.resultado && { tiempo: s.resultado.tiempo, ruta: s.resultado.ruta }, traza: s.traza.length,
        intentosMeta: s.intentosMeta, x: auto.x, z: auto.z, v: auto.velocidad,
        resultadoVisible: !$('resultado').classList.contains('oculto'), msg: $('msg').classList.contains('oculto') ? '' : $('msg').textContent,
        crono: $('crono').classList.contains('oculto') ? null : $('crono').textContent, fantasma: kartF.visible };
    },
  };
}
