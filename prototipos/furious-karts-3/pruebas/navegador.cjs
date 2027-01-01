// Prueba de punta a punta en Chromium (Playwright): carga, las rutas, meta
// inválida, reinicios, teclado en tiempo real y táctil EMULADO (no es un
// teléfono real). Levanta su propio servidor estático.
// Uso: node prototipos/furious-karts-3/pruebas/navegador.cjs [carpeta-capturas]
// Con PARTE=escritorio o PARTE=tactil corre solo esa mitad (se pueden lanzar a la vez).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');

const RAIZ = path.resolve(__dirname, '..');
const CAPT = process.argv[2] || null, PARTE = process.env.PARTE || 'todo';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0].split('#')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

let fallos = 0;
const ok = (c, msg) => { console.log((c ? '  ✔ ' : '  ✘ ') + msg); if (!c) fallos++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

(async () => {
  await new Promise(r => srv.listen(0, r));
  const URL = `http://localhost:${srv.address().port}/index.html#debug`;
  const b = await chromium.launch({ args: ARGS });

  // ------------------------------------------------------------ escritorio
  if (PARTE !== 'tactil') {
  console.log('Escritorio (1280×720, teclado)');
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', e => errores.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await p.goto(URL);
  await p.waitForFunction(() => window.__fk3, null, { timeout: 20000 });
  ok(await p.isVisible('#menu'), 'carga y muestra el menú');
  ok(await p.evaluate(() => __fk3.cieloListo), 'carga el cielo HDRI');
  const est = () => p.evaluate(() => __fk3.estado());

  for (const ruta of ['avenida', 'costanera', 'mercado', 'faro']) {
    await p.evaluate(() => __fk3.correr());
    const e0 = await est();
    ok(e0.fase === 'cuenta' && e0.t === 0 && e0.crono === '0:00.00', `${ruta}: arranca en cuenta atrás con el cronómetro en 0:00.00`);
    const e = await p.evaluate(r => __fk3.sim(70, r), ruta);
    await p.waitForTimeout(50);
    const e2 = await est();
    ok(e.fase === 'meta' && e.resultado?.ruta === ruta, `${ruta}: terminada en ${e.resultado?.tiempo.toFixed(2)} s, ruta «${e.resultado?.ruta}»`);
    ok(e2.resultadoVisible, `${ruta}: aparece la pantalla de resultados`);
    // El cronómetro queda quieto después de la meta aunque el mundo siga.
    await p.evaluate(() => __fk3.sim(2));
    const e3 = await est();
    ok(e3.t === e.t && e3.crono === e2.crono, `${ruta}: tras la meta el cronómetro no se mueve (${e3.crono})`);
    if (CAPT && ruta === 'mercado') await p.screenshot({ path: path.join(CAPT, 'resultado.png') });
  }
  const tabla = await p.textContent('#r-tabla');
  ok(/Avenida/.test(tabla) && /Costanera/.test(tabla) && /Mercado/.test(tabla), 'el tablero muestra las rutas ya descubiertas');

  console.log('Meta sin recorrido válido');
  await p.evaluate(() => __fk3.correr());
  await p.evaluate(() => __fk3.sim(3.2));
  await p.evaluate(() => { __fk3.teleport(405, 171); __fk3.auto.vx = 20; });
  const ei = await p.evaluate(() => __fk3.sim(1));
  ok(ei.fase === 'carrera' && ei.intentosMeta === 1 && ei.salto, 'teletransportado y cruzando la meta: sigue en carrera, cruce rechazado');
  ok(/no válido|cronómetro sigue/.test(ei.msg), `se avisa al jugador: «${ei.msg}»`);
  const tA = ei.t; const eb = await p.evaluate(() => __fk3.sim(1));
  ok(eb.t > tA, 'el cronómetro sigue corriendo');

  console.log('Reiniciar a mitad de carrera (tecla R)');
  await p.evaluate(() => __fk3.correr());
  await p.evaluate(() => __fk3.sim(12, 'avenida'));
  const em = await est();
  ok(em.fase === 'carrera' && em.controles.length > 0 && em.traza > 0, `a mitad: ${em.t.toFixed(1)} s, controles ${em.controles.join(',')}`);
  await p.keyboard.press('KeyR');
  const er = await est();
  ok(er.fase === 'cuenta' && er.t === 0 && er.controles.length === 0 && er.traza === 0 && !er.salto && er.intentosMeta === 0 && er.resultado === null,
    'tras R: cuenta atrás, tiempo 0, sin controles, sin traza, sin salto, sin resultado');
  ok(Math.abs(er.x - -8) < 0.01 && Math.abs(er.z) < 0.01 && er.v === 0, 'el auto vuelve a la parrilla, parado');
  ok(!er.resultadoVisible && er.crono === '0:00.00', 'sin pantalla de resultados y cronómetro en 0:00.00');

  console.log('Reiniciar después de terminar (Enter)');
  await p.evaluate(() => __fk3.sim(70, 'costanera'));
  const ef = await est();
  ok(ef.fase === 'meta' && ef.resultadoVisible, 'terminada la carrera por la Costanera');
  await p.keyboard.press('Enter');
  const en = await est();
  ok(en.fase === 'cuenta' && en.t === 0 && en.controles.length === 0 && en.traza === 0 && !en.resultadoVisible && en.resultado === null, 'tras Enter: carrera nueva, nada del recorrido anterior');
  await p.evaluate(() => __fk3.sim(5));
  ok((await est()).fantasma === true, 'el fantasma de la mejor carrera corre en la nueva');

  console.log('Teclado en tiempo real');
  await p.evaluate(() => __fk3.correr());
  // Se cuentan cuadros de pantalla (requestAnimationFrame): con postproceso cada cuadro hace varias pasadas de dibujo.
  await p.evaluate(() => { window.__cuadros = 0; const f = () => { window.__cuadros++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0 = Date.now();
  await p.waitForFunction(() => __fk3.estado().fase === 'carrera', null, { timeout: 90000 });
  const seg = (Date.now() - t0) / 1000, fps = (await p.evaluate(() => window.__cuadros)) / seg;
  ok(true, `la cuenta atrás termina (${seg.toFixed(1)} s reales a ${fps.toFixed(1)} fps con render por software; por debajo de 10 fps el juego va más lento que el reloj)`);
  await p.keyboard.down('KeyW');
  // Se espera a la velocidad, no un tiempo fijo: con render por software el juego va más lento que el reloj.
  await p.waitForFunction(() => __fk3.estado().v > 8, null, { timeout: 60000 }).catch(() => {});
  const ek = await est();
  ok(ek.v > 8 && ek.x > -8, `W acelera (${(ek.v * 3.6).toFixed(0)} km/h)`);
  await p.keyboard.down('KeyA'); await p.waitForFunction(() => __fk3.auto.h > Math.PI / 2 + 0.05, null, { timeout: 30000 }).catch(() => {}); await p.keyboard.up('KeyA');
  const h1 = await p.evaluate(() => __fk3.auto.h);
  ok(h1 > Math.PI / 2 + 0.05, 'A gira a la izquierda');
  // Se compara con la velocidad justo antes de frenar y se exige perder la mitad (soltar el acelerador no basta).
  await p.keyboard.up('KeyW'); const vAntes = (await est()).v; await p.keyboard.down('KeyS');
  const t1 = await p.evaluate(() => __fk3.carrera.tiempo);
  await p.waitForFunction(v => __fk3.estado().v < v / 2, vAntes, { timeout: 30000 }).catch(() => {});
  const vDesp = (await est()).v, tFreno = await p.evaluate(() => __fk3.carrera.tiempo) - t1; await p.keyboard.up('KeyS');
  ok(vDesp < vAntes / 2 && tFreno < 1.5, `S frena (de ${(vAntes * 3.6).toFixed(0)} a ${(vDesp * 3.6).toFixed(0)} km/h en ${tFreno.toFixed(1)} s de juego)`);
  await p.keyboard.press('Escape');
  ok((await est()).app === 'pausa' && await p.isVisible('#pausa'), 'Esc pausa');
  const tp = (await est()).t; await p.waitForTimeout(400);
  ok((await est()).t === tp, 'en pausa el cronómetro no avanza');
  await p.keyboard.press('Escape');
  ok((await est()).app === 'juego', 'Esc reanuda');
  await p.keyboard.press('KeyE');
  ok((await est()).modo === 'carrera', 'E no abandona una carrera en marcha (solo desde menú, pausa o meta)');
  if (CAPT) await p.screenshot({ path: path.join(CAPT, 'teclado.png') });
  ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await ctx.close();
  }

  // ------------------------------------------------------------ táctil emulado
  if (PARTE !== 'escritorio') {
  console.log('Táctil EMULADO (Pixel 7 de Playwright, no un teléfono real)');
  const tc = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  const t = await tc.newPage();
  const errT = []; t.on('pageerror', e => errT.push(e.message));
  await t.goto(URL);
  await t.waitForFunction(() => window.__fk3, null, { timeout: 20000 });
  ok(await t.isVisible('#tIzq') && await t.isVisible('#tAcel'), 'se muestran los botones táctiles');
  await t.tap('#menu [data-accion="correr"]');
  ok((await t.evaluate(() => __fk3.estado())).fase === 'cuenta', 'tocar «Correr» empieza la carrera');
  await t.waitForFunction(() => __fk3.estado().fase === 'carrera', null, { timeout: 60000 });
  const cdp = await tc.newCDPSession(t);
  const centro = async sel => { const r = await t.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const a = await centro('#tAcel'), d = await centro('#tDer');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 1 }] });
  await t.waitForFunction(() => __fk3.estado().v > 8, null, { timeout: 60000 }).catch(() => {});
  const v1 = (await t.evaluate(() => __fk3.estado())).v;
  ok(v1 > 8, `mantener ▲ acelera (${(v1 * 3.6).toFixed(0)} km/h)`);
  const hA = await t.evaluate(() => __fk3.auto.h);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 1 }, { x: d.x, y: d.y, id: 2 }] });
  await t.waitForTimeout(500);
  const hB = await t.evaluate(() => __fk3.auto.h);
  ok(hB < hA - 0.05, 'con dos dedos (▲ y ▶) acelera y gira a la derecha');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForTimeout(300);
  ok(await t.evaluate(() => !document.querySelector('#tactil button.on')), 'al levantar los dedos no queda ningún botón pegado');
  if (CAPT) await t.screenshot({ path: path.join(CAPT, 'tactil.png') });
  await t.tap('#tReiniciar');
  const et = await t.evaluate(() => __fk3.estado());
  ok(et.fase === 'cuenta' && et.t === 0 && et.v === 0, 'tocar ↺ reinicia la carrera');
  await t.tap('#tPausa');
  ok((await t.evaluate(() => __fk3.estado())).app === 'pausa', 'tocar II pausa');
  await t.tap('#pausa [data-accion="explorar"]');
  const ex = await t.evaluate(() => __fk3.estado());
  ok(ex.modo === 'libre' && ex.crono === null, 'desde la pausa se pasa a explorar (sin cronómetro)');
  ok(await t.isVisible('#tCorrer'), 'en modo libre aparece el botón CORRER');
  await t.tap('#tCorrer');
  ok((await t.evaluate(() => __fk3.estado())).fase === 'cuenta', 'CORRER empieza una carrera desde el modo libre');
  ok(errT.length === 0, 'sin errores en consola (táctil)' + (errT.length ? ': ' + errT.join(' | ') : ''));
  await tc.close();

  console.log('Sin la foto del cielo (archivo bloqueado)');
  const sc = await b.newContext({ viewport: { width: 480, height: 270 } }), q = await sc.newPage(), errQ = [];
  q.on('pageerror', e => errQ.push(e.message));
  await q.route('**/*.webp', r => r.abort());
  await q.goto(URL); await q.waitForFunction(() => window.__fk3, null, { timeout: 60000 });
  ok(await q.evaluate(() => __fk3.cieloListo) === false, 'avisa y sigue con el cielo procedural');
  await q.evaluate(() => __fk3.correr());
  ok((await q.evaluate(() => __fk3.estado().modo)) === 'carrera' && errQ.length === 0, 'la carrera empieza igual');
  await sc.close();
  }

  await b.close(); srv.close();
  console.log(fallos ? `\n${fallos} prueba(s) fallaron` : '\nTodo bien');
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
