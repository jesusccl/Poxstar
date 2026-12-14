// Sonido procedural con Web Audio: audio espacial (HRTF), reverberación por
// zona, ambiente (lluvia, zinc, viento, olas, gaviotas, motores), pasos por
// superficie, puertas, campanas, truenos, respiración, susurros y voces
// "murmuradas" (no hay síntesis de voz: el texto va en subtítulos).
import { J, on, emit, clamp } from './estado.js';
import { COSTA } from './mapa.js';

let ctx = null;
const B = {}; // buses
let ruidoBlanco, ruidoCafe, impulso;
const bucles = new Set();

export function audioListo() { return !!ctx && ctx.state === 'running'; }
export function contexto() { return ctx; }
export function bus(n) { return B[n]; }

export function iniciarAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  B.general = ctx.createGain(); B.general.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(B.general);
  B.mezcla = comp;
  for (const n of ['musica', 'ambiente', 'efectos', 'voces']) { B[n] = ctx.createGain(); B[n].connect(comp); }
  // reverberación (respuesta al impulso generada)
  impulso = crearImpulso(2.6, 2.2);
  B.reverb = ctx.createConvolver(); B.reverb.buffer = impulso;
  B.envioRev = ctx.createGain(); B.envioRev.gain.value = 0.15; B.envioRev.connect(B.reverb); B.reverb.connect(comp);
  ruidoBlanco = crearRuido('blanco'); ruidoCafe = crearRuido('cafe');
  aplicarVolumenes();
  crearAmbiente();
  J.sonido = API;
  emit('audioListo');
  return ctx;
}
export function aplicarVolumenes() {
  if (!ctx) return; const A = J.ajustes, t = ctx.currentTime;
  B.general.gain.setTargetAtTime(A.volGeneral, t, 0.05);
  B.musica.gain.setTargetAtTime(A.volMusica, t, 0.05); B.ambiente.gain.setTargetAtTime(A.volAmbiente, t, 0.05);
  B.efectos.gain.setTargetAtTime(A.volEfectos, t, 0.05); B.voces.gain.setTargetAtTime(A.volVoces, t, 0.05);
}
export function pausarAudio(p) { if (!ctx) return; if (p) ctx.suspend(); else ctx.resume(); }

function crearRuido(tipo) {
  const n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  let ult = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (tipo === 'cafe') { ult = (ult + 0.02 * w) / 1.02; d[i] = ult * 3.5; } else d[i] = w; }
  return buf;
}
function crearImpulso(seg, caida) {
  const n = ctx.sampleRate * seg, buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, caida); }
  return buf;
}
function fuenteRuido(tipo = 'blanco', bucle = true) { const s = ctx.createBufferSource(); s.buffer = tipo === 'cafe' ? ruidoCafe : ruidoBlanco; s.loop = bucle; s.loopStart = Math.random(); return s; }
function filtro(tipo, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; }
function ganancia(v = 1) { const g = ctx.createGain(); g.gain.value = v; return g; }

// salida espacial: panner HRTF + envío a reverberación
function espacial(pos, o = {}) {
  const p = ctx.createPanner();
  p.panningModel = J.ajustes && J.ajustes.calidad === 'baja' ? 'equalpower' : 'HRTF';
  p.distanceModel = 'inverse'; p.refDistance = o.ref || 1.5; p.maxDistance = 200; p.rolloffFactor = o.rolloff || 1.2;
  p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.5; p.positionZ.value = pos.z;
  p.connect(B[o.bus || 'efectos']);
  if (o.rev !== false) { const e = ganancia(o.rev ?? 0.6); p.connect(e); e.connect(B.envioRev); }
  return p;
}
function destino(pos, o) { if (pos && pos.x != null) return espacial(pos, o); const g = ganancia(1); g.connect(B[(o && o.bus) || 'efectos']); if (!o || o.rev !== false) { const e = ganancia(0.3); g.connect(e); e.connect(B.envioRev); } return g; }

// envolvente simple
function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tono(tipo, f, t, dur, vol, sal, o = {}) {
  const os = ctx.createOscillator(); os.type = tipo; os.frequency.setValueAtTime(f, t);
  if (o.a) os.frequency.exponentialRampToValueAtTime(o.a, t + dur);
  if (o.detune) os.detune.value = o.detune;
  const g = ganancia(0); env(g, t, o.ataque || 0.005, vol, dur); os.connect(g); g.connect(sal); os.start(t); os.stop(t + dur + 0.1);
  return os;
}
function rafagaRuido(t, dur, vol, sal, ft = 'lowpass', f = 800, q = 1, tipo = 'blanco', o = {}) {
  const s = fuenteRuido(tipo, false); const fl = filtro(ft, f, q); const g = ganancia(0);
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  env(g, t, o.ataque || 0.004, vol, dur); s.connect(fl); fl.connect(g); g.connect(sal); s.start(t, Math.random() * 2); s.stop(t + dur + 0.2);
}

/* ── efectos puntuales ────────────────────────────────────────────── */
const EF = {
  paso(t, s, o) {
    const k = o.fuerza || 0.6;
    switch (o.suelo) {
      case 'madera': rafagaRuido(t, 0.07, 0.5 * k, s, 'lowpass', 500, 1); tono('sine', 95 + Math.random() * 20, t, 0.08, 0.35 * k, s); if (Math.random() < 0.15) tono('sawtooth', 300 + Math.random() * 200, t + 0.02, 0.18, 0.03, s, { a: 240 }); break;
      case 'barro': rafagaRuido(t, 0.16, 0.5 * k, s, 'bandpass', 380, 2); rafagaRuido(t + 0.06, 0.1, 0.25 * k, s, 'lowpass', 900, 1); break;
      case 'ripio': for (let i = 0; i < 5; i++) rafagaRuido(t + i * 0.012, 0.03, 0.22 * k, s, 'highpass', 2200 + Math.random() * 2000, 1); break;
      case 'piedra': case 'baldosa': rafagaRuido(t, 0.04, 0.5 * k, s, 'bandpass', 2400, 3); tono('triangle', 180, t, 0.05, 0.12 * k, s); break;
      case 'agua': rafagaRuido(t, 0.2, 0.4 * k, s, 'bandpass', 1200, 1, 'blanco', { f2: 400 }); break;
      default: rafagaRuido(t, 0.09, 0.3 * k, s, 'bandpass', 1500, 0.8);
    }
  },
  puertaAbre(t, s, o) { const os = ctx.createOscillator(); os.type = 'sawtooth'; const f0 = 180 + Math.random() * 80; os.frequency.setValueAtTime(f0, t); os.frequency.linearRampToValueAtTime(f0 * 1.9, t + 0.5 * (o.k || 1)); os.frequency.linearRampToValueAtTime(f0 * 1.3, t + 0.9 * (o.k || 1));
    const lfo = ctx.createOscillator(); lfo.frequency.value = 28; const lg = ganancia(30); lfo.connect(lg); lg.connect(os.frequency);
    const bp = filtro('bandpass', 900, 6); const g = ganancia(0); env(g, t, 0.08, 0.09 * Math.min(2, o.k || 1), 0.9 * (o.k || 1)); os.connect(bp); bp.connect(g); g.connect(s); os.start(t); lfo.start(t); os.stop(t + 1.4 * (o.k || 1)); lfo.stop(t + 1.4 * (o.k || 1)); },
  puertaCierra(t, s) { tono('sine', 70, t, 0.25, 0.7, s, { a: 45 }); rafagaRuido(t, 0.12, 0.5, s, 'lowpass', 600); rafagaRuido(t + 0.03, 0.05, 0.25, s, 'highpass', 3000); },
  trabada(t, s) { for (let i = 0; i < 4; i++) { rafagaRuido(t + i * 0.07, 0.04, 0.4, s, 'bandpass', 1800 + i * 200, 4); tono('square', 140, t + i * 0.07, 0.03, 0.06, s); } },
  llave(t, s) { tono('sine', 3200, t, 0.2, 0.08, s); tono('sine', 4100, t + 0.12, 0.25, 0.06, s); rafagaRuido(t + 0.35, 0.05, 0.4, s, 'bandpass', 2000, 3); tono('sine', 220, t + 0.36, 0.08, 0.3, s); },
  golpe(t, s) { for (let i = 0; i < 3; i++) { tono('sine', 85, t + i * 0.28, 0.15, 0.8, s, { a: 55 }); rafagaRuido(t + i * 0.28, 0.06, 0.4, s, 'lowpass', 900); } },
  campanilla(t, s) { tono('sine', 2350, t, 1.2, 0.18, s); tono('sine', 4700, t, 0.6, 0.06, s); },
  piedra(t, s) { rafagaRuido(t, 2.2, 0.6, s, 'lowpass', 180, 1, 'cafe', { ataque: 0.3 }); for (let i = 0; i < 9; i++) rafagaRuido(t + Math.random() * 2, 0.05, 0.15, s, 'bandpass', 900, 2); },
  rafaga(t, s) { rafagaRuido(t, 1.4, 0.5, s, 'bandpass', 500, 0.7, 'blanco', { ataque: 0.25, f2: 1400 }); },
  fosforo(t, s) { rafagaRuido(t, 0.08, 0.4, s, 'highpass', 2500); rafagaRuido(t + 0.06, 0.6, 0.12, s, 'bandpass', 1600, 0.6, 'blanco', { ataque: 0.05 }); },
  reja(t, s) { const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.setValueAtTime(90, t); os.frequency.linearRampToValueAtTime(160, t + 1.6); const bp = filtro('bandpass', 700, 8); const g = ganancia(0); env(g, t, 0.2, 0.15, 1.6); os.connect(bp); bp.connect(g); g.connect(s); os.start(t); os.stop(t + 2); },
  linterna(t, s) { rafagaRuido(t, 0.015, 0.3, s, 'highpass', 4000); tono('square', 1800, t, 0.012, 0.05, s); },
  pila(t, s) { rafagaRuido(t, 0.03, 0.3, s, 'bandpass', 3000, 2); rafagaRuido(t + 0.15, 0.03, 0.3, s, 'bandpass', 2500, 2); },
  papel(t, s) { for (let i = 0; i < 4; i++) rafagaRuido(t + i * 0.05, 0.06, 0.12, s, 'highpass', 3500 + Math.random() * 2000); },
  recoger(t, s) { rafagaRuido(t, 0.06, 0.25, s, 'bandpass', 1400, 1.5); tono('triangle', 660, t + 0.02, 0.08, 0.05, s); },
  vidrio(t, s) { for (let i = 0; i < 8; i++) tono('sine', 3000 + Math.random() * 4000, t + Math.random() * 0.3, 0.2, 0.05, s); rafagaRuido(t, 0.3, 0.3, s, 'highpass', 3000); },
  latido(t, s, o) { const k = o.k || 1; tono('sine', 55, t, 0.12, 0.6 * k, s, { a: 38 }); tono('sine', 50, t + 0.22, 0.12, 0.45 * k, s, { a: 35 }); },
  susurro(t, s, o) { const n = 6 + (Math.random() * 6 | 0); for (let i = 0; i < n; i++) rafagaRuido(t + i * 0.11 + Math.random() * 0.05, 0.09, (o.k || 0.3) * (0.5 + Math.random() * 0.5), s, 'bandpass', 1800 + Math.random() * 2500, 4, 'blanco', { ataque: 0.03 }); },
  grito(t, s) { const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.setValueAtTime(700, t); os.frequency.exponentialRampToValueAtTime(240, t + 1.4); const bp = filtro('bandpass', 1300, 2); const g = ganancia(0); env(g, t, 0.05, 0.25, 1.4); os.connect(bp); bp.connect(g); g.connect(s); os.start(t); os.stop(t + 1.6); rafagaRuido(t, 1.4, 0.2, s, 'bandpass', 2400, 1); },
  golpeSeco(t, s) { tono('sine', 48, t, 0.5, 1.0, s, { a: 30 }); rafagaRuido(t, 0.25, 0.6, s, 'lowpass', 400, 1, 'cafe'); },
  respiracion(t, s, o) { const k = o.k || 0.3; rafagaRuido(t, 0.9, k, s, 'bandpass', 900, 1.2, 'blanco', { ataque: 0.5 }); rafagaRuido(t + 1.1, 1.0, k * 0.8, s, 'bandpass', 600, 1.2, 'blanco', { ataque: 0.2 }); },
  jadeo(t, s) { for (let i = 0; i < 4; i++) rafagaRuido(t + i * 0.45, 0.35, 0.25, s, 'bandpass', 1000 - i * 60, 1.3, 'blanco', { ataque: 0.12 }); },
  gaviota(t, s) { const os = ctx.createOscillator(); os.type = 'triangle'; os.frequency.setValueAtTime(1700, t); os.frequency.exponentialRampToValueAtTime(1050, t + 0.35); const v = ctx.createOscillator(); v.frequency.value = 22; const vg = ganancia(60); v.connect(vg); vg.connect(os.frequency); const g = ganancia(0); env(g, t, 0.02, 0.07, 0.35); os.connect(g); g.connect(s); os.start(t); v.start(t); os.stop(t + 0.5); v.stop(t + 0.5); },
  tictac(t, s) { tono('square', 2400, t, 0.01, 0.04, s); },
  estatica(t, s, o) { rafagaRuido(t, o.dur || 0.6, o.k || 0.2, s, 'highpass', 1500); },
  campana(t, s, o) {
    const base = { grande: 165, mediana: 247, chica: 370, iglesia: 165 }[o.id] || 220;
    for (const [r, a, d] of [[0.5, 0.35, 5], [1, 0.5, 4], [1.183, 0.32, 3], [1.506, 0.22, 2.4], [2, 0.18, 2], [2.514, 0.12, 1.4], [2.662, 0.1, 1.2], [3.011, 0.06, 0.9]]) tono('sine', base * r, t, d * (o.largo || 1), a * 0.5 * (o.k || 1), s, { detune: (Math.random() - 0.5) * 8 });
    rafagaRuido(t, 0.03, 0.3, s, 'bandpass', base * 4, 3);
  },
  trueno(t, s, o) { const k = o.fuerza || 1; rafagaRuido(t, 0.25, 0.6 * k, s, 'highpass', 900); rafagaRuido(t + 0.05, 3.5 + Math.random() * 2, 1.1 * k, s, 'lowpass', 140, 0.8, 'cafe', { ataque: 0.06, f2: 60 }); rafagaRuido(t + 0.3, 2.4, 0.5 * k, s, 'lowpass', 300, 1, 'cafe', { ataque: 0.4 }); },
};

export function uno(tipo, pos, o = {}) {
  if (!ctx || !EF[tipo]) return;
  const s = destino(pos, { bus: o.bus || 'efectos', rev: o.rev, ref: o.ref, rolloff: o.rolloff });
  EF[tipo](ctx.currentTime + (o.retraso || 0), s, o);
}

/* ── bucles posicionales (teléfono, tele, motor, radio) ───────────── */
export function bucle(tipo, pos, o = {}) {
  if (!ctx) return { parar() {} };
  const s = destino(pos, { bus: o.bus || 'efectos', ref: o.ref || 2 });
  const nodos = []; let vivo = true;
  const g = ganancia(o.vol ?? 1); g.connect(s);
  if (tipo === 'telefono') {
    const t0 = ctx.currentTime;
    for (const f of [440, 480]) { const os = ctx.createOscillator(); os.frequency.value = f; os.connect(g); os.start(); nodos.push(os); }
    const mod = ctx.createOscillator(); mod.type = 'square'; mod.frequency.value = 20; const mg = ganancia(0.5); mod.connect(mg);
    g.gain.value = 0; const vca = ganancia(0); mg.connect(vca.gain); mod.start(); nodos.push(mod);
    // cadencia chilena: 1 s sonando, 3 s en silencio
    const ciclo = () => { if (!vivo) return; const t = ctx.currentTime; g.gain.setValueAtTime(0.12 * (o.vol ?? 1), t); g.gain.setValueAtTime(0, t + 1); setTimeout(ciclo, 4000); };
    ciclo(); void t0;
  } else if (tipo === 'estatica' || tipo === 'tele') {
    const n = fuenteRuido('blanco'); const f = filtro('highpass', tipo === 'tele' ? 2500 : 1200); n.connect(f); f.connect(g); n.start(); nodos.push(n); g.gain.value = (o.vol ?? 1) * 0.06;
  } else if (tipo === 'motor') {
    const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.value = 52; const lp = filtro('lowpass', 300); const am = ctx.createOscillator(); am.frequency.value = 11; const ag = ganancia(0.4); am.connect(ag); ag.connect(g.gain); os.connect(lp); lp.connect(g); os.start(); am.start(); nodos.push(os, am); g.gain.value = 0.12 * (o.vol ?? 1);
  } else if (tipo === 'zumbido') {
    const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.value = 50; const lp = filtro('lowpass', 220); os.connect(lp); lp.connect(g); os.start(); nodos.push(os); g.gain.value = 0.04 * (o.vol ?? 1);
  }
  const obj = { g, parar() { vivo = false; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => nodos.forEach(n => { try { n.stop(); } catch (e) { /* ya detenido */ } }), 300); bucles.delete(obj); }, mover(p) { if (s.positionX) { s.positionX.value = p.x; s.positionY.value = p.y ?? 1.5; s.positionZ.value = p.z; } } };
  bucles.add(obj); return obj;
}
export function pararBucles() { [...bucles].forEach(b => b.parar()); }

/* ── voces murmuradas (para diálogos con subtítulos) ──────────────── */
const VOCES = { tomas: [175, 1.0], mama: [210, 0.9], mujer: [240, 0.8], hombre: [120, 1.0], capitan: [70, 1.4], nino: [300, 0.8], abuelo: [95, 1.2], matias: [140, 1.0], locutor: [130, 0.9] };
export function voz(quien, texto, pos, o = {}) {
  if (!ctx) return 0;
  const [f0, k] = VOCES[quien] || [150, 1];
  const s = destino(pos, { bus: 'voces', ref: 2.5, rev: o.rev ?? 0.4 });
  const salida = o.radio ? (() => { const bp = filtro('bandpass', 1400, 0.8); bp.connect(s); return bp; })() : s;
  const silabas = Math.max(2, Math.round(texto.replace(/\(.*?\)/g, '').length / 3.2));
  let t = ctx.currentTime + 0.05;
  for (let i = 0; i < silabas; i++) {
    const d = (0.09 + Math.random() * 0.07) * k;
    const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.25), t);
    os.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.2), t + d);
    const f1 = filtro('bandpass', 500 + Math.random() * 500, 5), f2 = filtro('bandpass', 1200 + Math.random() * 1200, 6);
    const g = ganancia(0); env(g, t, 0.02, (o.vol ?? 0.09) * (quien === 'capitan' ? 1.6 : 1), d);
    os.connect(f1); os.connect(f2); f1.connect(g); f2.connect(g); g.connect(salida); os.start(t); os.stop(t + d + 0.05);
    t += d + (i % 4 === 3 ? 0.14 : 0.02);
  }
  return t - ctx.currentTime;
}

/* ── ambiente continuo ────────────────────────────────────────────── */
const AMB = {};
function crearAmbiente() {
  const capa = (tipo, ft, f, q, vol, bus = 'ambiente') => { const n = fuenteRuido(tipo); const fl = filtro(ft, f, q); const g = ganancia(0); n.connect(fl); fl.connect(g); g.connect(B[bus]); n.start(0, Math.random() * 2); return { n, fl, g, vol }; };
  AMB.lluvia = capa('blanco', 'highpass', 900, 0.5, 0.16);
  AMB.lluviaGrave = capa('cafe', 'lowpass', 500, 0.7, 0.3);
  AMB.zinc = capa('blanco', 'bandpass', 3200, 1.4, 0.12);
  AMB.viento = capa('cafe', 'bandpass', 380, 0.9, 0.35);
  AMB.olas = capa('cafe', 'lowpass', 420, 0.6, 0.6);
  AMB.interior = capa('cafe', 'lowpass', 120, 0.7, 0.2); // zumbido grave de casa
  // panner de las olas (viene del mar)
  AMB.olasPan = ctx.createStereoPanner(); AMB.olas.g.disconnect(); AMB.olas.g.connect(AMB.olasPan); AMB.olasPan.connect(B.ambiente);
  // goteo del zinc: golpecitos aleatorios
  AMB.gotas = 0; AMB.proxGaviota = 8; AMB.proxSusurro = 20; AMB.proxCrujido = 6; AMB.latido = 0;
}

let tLento = 0;
export function actualizarSonido(dt) {
  if (!ctx || ctx.state !== 'running') return;
  const cam = J.camara, t = ctx.currentTime, L = ctx.listener;
  if (cam) {
    const e = cam.matrixWorld.elements, p = cam.position;
    const fx = -e[8], fy = -e[9], fz = -e[10], ux = e[4], uy = e[5], uz = e[6];
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz; }
    else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
  }
  if (!J.jugador || !J.mundo) return;
  const pos = J.jugador.pos, z = J.mundo.zonaActual, interior = !!J.mundo.interior;
  const menu = J.modo === 'menu';
  const k = (n, v, tau = 0.4) => AMB[n].g.gain.setTargetAtTime(v * AMB[n].vol, t, tau);
  const lluvia = (J.efLluvia ?? 1) * (menu ? 1 : 1);
  const bajoTierra = pos.y < -1.5;
  const dCosta = Math.max(0, pos.x - COSTA);
  const mar = bajoTierra ? 0 : clamp(1 - dCosta / 70, 0.05, 1);
  k('lluvia', bajoTierra ? 0 : lluvia * (interior ? 0.25 : 1));
  k('lluviaGrave', bajoTierra ? 0.05 : lluvia * (interior ? 0.5 : 0.8));
  k('zinc', !bajoTierra && interior && z && z.techo === 'zinc' ? lluvia : 0);
  k('viento', bajoTierra ? 0.1 : (interior ? 0.3 : 1) * (0.7 + 0.3 * Math.sin(t * 0.23) * Math.sin(t * 0.07)) * (J.vientoMult ?? 1));
  AMB.viento.fl.frequency.setTargetAtTime(300 + 220 * (0.5 + 0.5 * Math.sin(t * 0.31)), t, 0.5);
  k('olas', mar * (interior ? 0.35 : 1) * (0.75 + 0.25 * Math.sin(t * 0.6)));
  k('interior', interior ? 1 : 0);
  if (cam) { const yaw = J.jugador.yaw; AMB.olasPan.pan.setTargetAtTime(clamp(Math.cos(yaw) * -1 * 0.7, -1, 1), t, 0.3); }
  // reverberación según la zona
  const eco = bajoTierra ? 0.9 : (z && z.eco) != null ? z.eco : interior ? 0.25 : 0.12;
  B.envioRev.gain.setTargetAtTime(eco, t, 0.3);
  if (menu) return;
  // gotas sobre zinc, crujidos de madera, gaviotas cerca del mar, susurros con cordura baja
  tLento -= dt; if (tLento > 0) return; tLento = 0.1;
  if (interior && z && z.techo === 'zinc' && Math.random() < 0.25) uno('tictac', { x: pos.x + (Math.random() - 0.5) * 6, y: pos.y + 2.6, z: pos.z + (Math.random() - 0.5) * 6 }, { rev: false });
  AMB.proxCrujido -= 0.1;
  if (interior && AMB.proxCrujido <= 0) { AMB.proxCrujido = 5 + Math.random() * 12; EF.puertaAbre(ctx.currentTime, destino({ x: pos.x + (Math.random() - 0.5) * 10, y: pos.y + 2, z: pos.z + (Math.random() - 0.5) * 10 }, { rev: 0.8 }), { k: 0.35 }); }
  AMB.proxGaviota -= 0.1;
  if (mar > 0.6 && AMB.proxGaviota <= 0 && J.partida && J.partida.capitulo >= 5) { AMB.proxGaviota = 10 + Math.random() * 20; uno('gaviota', { x: COSTA - 30, y: 12, z: pos.z + (Math.random() - 0.5) * 40 }); }
  const cordura = J.partida ? J.partida.cordura : 0;
  AMB.proxSusurro -= 0.1;
  if (AMB.proxSusurro <= 0) { AMB.proxSusurro = 14 + Math.random() * 30 - cordura * 12; if (cordura > 0.3 || (J.director && J.director.tension > 0.5)) { const a = Math.random() * 6.28; uno('susurro', { x: pos.x + Math.cos(a) * 2, y: pos.y + 1.6, z: pos.z + Math.sin(a) * 2 }, { k: 0.15 + cordura * 0.2, bus: 'voces' }); } }
  // latido con tensión alta
  const ten = J.director ? J.director.tension : 0;
  AMB.latido -= 0.1;
  if (ten > 0.65 && AMB.latido <= 0 && !J.ajustes.terrorReducido) { AMB.latido = 1.25 - ten * 0.5; uno('latido', null, { k: (ten - 0.5) * 1.5, rev: false }); }
}

/* ── enlaces con el resto del juego ───────────────────────────────── */
on('paso', o => { if (J.jugador) uno('paso', { x: J.jugador.pos.x, y: J.jugador.pos.y + 0.05, z: J.jugador.pos.z }, { ...o, rev: 0.3, ref: 3 }); });
on('jadeo', () => uno('jadeo', null, { bus: 'voces', rev: false }));
on('sonido', o => uno(o.tipo, o.x != null ? o : null, o));
on('trueno', o => uno('trueno', null, { retraso: o.retraso, fuerza: (o.fuerza || 1) * (J.mundo && J.mundo.interior ? 0.6 : 1), rev: 0.5, bus: 'ambiente' }));
on('campana', o => uno('campana', o, { id: o.id, ref: 8, rolloff: 0.6 }));
on('linterna', () => uno('linterna', null, { rev: false }));
on('documento', () => uno('papel', null, { rev: false }));
on('recoger', () => uno('recoger', null, { rev: false }));
on('ajustes', aplicarVolumenes);

export const API = { uno, bucle, voz, iniciarAudio, aplicarVolumenes, pausarAudio, pararBucles, bus, contexto };
