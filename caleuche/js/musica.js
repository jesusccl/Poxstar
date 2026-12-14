// La música del Caleuche: un vals chilote original en re menor (acordeón,
// guitarra y bombo) sintetizado en tiempo real. Se "degrada" capítulo a
// capítulo (desafina, se arrastra, pierde notas) y puede sonar lejos (desde el
// mar), por radio (filtrada y con estática) o cerca (en el salón del barco).
import { J, on, emit, clamp } from './estado.js';
import { contexto, bus } from './sonido.js';

// notas MIDI. Compás de 3/4; cada entrada: [nota | null, duración en tiempos]
const MELODIA = [
  [62, 1], [65, 1], [69, 1], [67, 1], [65, 1], [64, 1], [65, 1], [62, 1], [57, 1], [62, 3],
  [60, 1], [64, 1], [67, 1], [65, 1], [64, 1], [62, 1], [64, 1], [61, 1], [57, 1], [62, 3],
  [58, 1], [62, 1], [65, 1], [69, 2], [67, 1], [65, 1], [67, 1], [64, 1], [61, 2], [57, 1],
  [62, 1], [65, 1], [69, 1], [70, 1], [69, 1], [67, 1], [65, 1.5], [64, 0.5], [61, 1], [62, 3],
];
// acordes por compás (raíz MIDI, tipo)
const ACORDES = ['Dm', 'Dm', 'Dm', 'Dm', 'C', 'Dm', 'A7', 'Dm', 'Bb', 'F', 'A7', 'A7', 'Dm', 'Bb', 'A7', 'Dm'];
const ACO = { Dm: [50, 53, 57], C: [48, 52, 55], A7: [45, 49, 52, 55], Bb: [46, 50, 53], F: [41, 45, 48] };
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export class Musica {
  constructor() {
    this.activa = false; this.modo = 'lejos'; this.deg = 0; this.vol = 0; this.pos = { x: -150, y: 4, z: -18 };
    this.tempo = 104; this.siguiente = 0; this.iMel = 0; this.compas = 0; this.tiempoMel = 0;
  }
  preparar() {
    const ctx = contexto(); if (!ctx || this.salida) return !!ctx;
    this.ctx = ctx;
    this.salida = ctx.createGain(); this.salida.gain.value = 0;
    // cadena: mezcla → (crush) → filtro de modo → panner/destino
    this.mezcla = ctx.createGain();
    this.shaper = ctx.createWaveShaper(); this.ajustarDistorsion(0);
    this.filtro = ctx.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 18000;
    this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 20;
    this.mezcla.connect(this.shaper); this.shaper.connect(this.filtro); this.filtro.connect(this.hp); this.hp.connect(this.salida);
    this.panner = ctx.createPanner(); this.panner.panningModel = 'HRTF'; this.panner.distanceModel = 'inverse'; this.panner.refDistance = 12; this.panner.rolloffFactor = 0.9; this.panner.maxDistance = 400;
    this.directo = ctx.createGain();
    this.salida.connect(this.panner); this.salida.connect(this.directo);
    this.panner.connect(bus('musica')); this.directo.connect(bus('musica'));
    const rev = ctx.createGain(); rev.gain.value = 0.35; this.salida.connect(rev); rev.connect(bus('reverb') || bus('musica'));
    // estática para la radio
    const n = ctx.createBufferSource(); const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf; n.loop = true; this.estatica = ctx.createGain(); this.estatica.gain.value = 0; const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 1800;
    n.connect(hpf); hpf.connect(this.estatica); this.estatica.connect(this.directo); n.start();
    this.timer = setInterval(() => this.programar(), 30);
    return true;
  }
  ajustarDistorsion(k) {
    const n = 512, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; const pasos = 64 - k * 52; c[i] = Math.round(Math.tanh(x * (1 + k * 3)) * pasos) / pasos; }
    this.shaper.curve = c;
  }
  // modo: 'lejos' (desde una posición), 'radio', 'cerca', 'menu'
  tocar(modo = 'lejos', o = {}) {
    if (!this.preparar()) return;
    this.modo = modo; this.activa = true; if (o.pos) this.pos = o.pos;
    if (o.deg != null) this.deg = o.deg;
    const t = this.ctx.currentTime, A = J.ajustes;
    const objetivo = (o.vol ?? 1) * (modo === 'lejos' ? 1.4 : modo === 'radio' ? 0.55 : modo === 'menu' ? 0.45 : 0.75);
    this.salida.gain.setTargetAtTime(objetivo, t, o.fundido ?? 1.2);
    this.panner.connect && (modo === 'lejos' ? (this.directo.gain.setTargetAtTime(0, t, 0.2)) : this.directo.gain.setTargetAtTime(1, t, 0.2));
    this.estatica.gain.setTargetAtTime(modo === 'radio' ? 0.05 : 0, t, 0.3);
    const lp = modo === 'lejos' ? 900 : modo === 'radio' ? 3200 : modo === 'menu' ? 1800 : 14000;
    this.filtro.frequency.setTargetAtTime(lp, t, 0.4);
    this.hp.frequency.setTargetAtTime(modo === 'radio' ? 380 : 20, t, 0.4);
    this.panner.positionX.value = this.pos.x; this.panner.positionY.value = this.pos.y; this.panner.positionZ.value = this.pos.z;
    if (modo !== 'lejos') { this.panner.positionX.value = 0; }
    if (!this.siguiente || this.siguiente < t) this.siguiente = t + 0.1;
    void A;
  }
  detener(seg = 1.5) { if (!this.salida) return; this.activa = false; this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, seg / 3); }
  degradar(d) { this.deg = clamp(d, 0, 1); if (this.shaper) this.ajustarDistorsion(this.deg * 0.6); }
  // programador con anticipación
  programar() {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
    if (!this.activa && this.salida.gain.value < 0.001) return;
    if (this.modo === 'lejos' && this.panner && this.posFn) { const p = this.posFn(); this.panner.positionX.value = p.x; this.panner.positionY.value = p.y; this.panner.positionZ.value = p.z; }
    const tempo = this.tempo * (1 - this.deg * 0.22) * (J.partida && J.partida.flags.musicaLenta ? 0.6 : 1);
    const tb = 60 / tempo;
    while (this.siguiente < ctx.currentTime + 0.25) {
      const t = this.siguiente;
      // melodía (cada nota)
      if (this.tiempoMel <= 0.0001) {
        const [n, d] = MELODIA[this.iMel];
        if (n != null && !(this.deg > 0.4 && Math.random() < this.deg * 0.25)) this.acordeon(hz(n + (this.deg > 0.75 && Math.random() < 0.15 ? -1 : 0)), t, d * tb * 0.95, (Math.random() - 0.5) * this.deg * 60);
        this.tiempoMel = d; this.iMel = (this.iMel + 1) % MELODIA.length;
      }
      // acompañamiento por tiempo: bombo en 1, rasgueo en 2 y 3
      const beat = Math.round(this.compas * 3) % 3, ac = ACO[ACORDES[Math.floor(this.compas) % ACORDES.length]];
      if (beat === 0) { this.bombo(t, 1); this.guitarra(hz(ac[0] - 12), t, tb * 0.9, 0.5); }
      else { for (let i = 1; i < ac.length; i++) this.guitarra(hz(ac[i]), t + i * 0.012, tb * 0.7, 0.18); if (beat === 2 && this.deg < 0.8) this.bombo(t, 0.35); }
      this.tiempoMel -= 1; this.compas = (this.compas + 1 / 3) % ACORDES.length;
      this.siguiente += tb * (1 + (Math.random() - 0.5) * this.deg * 0.12);
    }
  }
  acordeon(f, t, d, desaf = 0) {
    const ctx = this.ctx, g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2.2; bp.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.04); g.gain.setValueAtTime(0.06, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d);
    const trem = ctx.createOscillator(); trem.frequency.value = 5.5; const tg = ctx.createGain(); tg.gain.value = 0.015; trem.connect(tg); tg.connect(g.gain);
    for (const [tipo, det, v] of [['sawtooth', -7 + desaf, 0.6], ['sawtooth', 7 + desaf, 0.6], ['square', desaf, 0.3]]) { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = det; const og = ctx.createGain(); og.gain.value = v; o.connect(og); og.connect(bp); o.start(t); o.stop(t + d + 0.05); }
    bp.connect(g); g.connect(this.mezcla); trem.start(t); trem.stop(t + d + 0.05);
  }
  guitarra(f, t, d, v) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f * (1 + (Math.random() - 0.5) * this.deg * 0.02); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + d);
    g.gain.setValueAtTime(v * 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(lp); lp.connect(g); g.connect(this.mezcla); o.start(t); o.stop(t + d + 0.05);
  }
  bombo(t, v) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(this.mezcla); o.start(t); o.stop(t + 0.4);
  }
}

export const musica = new Musica();
J.musica = musica;
// degradación por capítulo
on('capitulo', n => musica.degradar([0, 0, 0.12, 0.3, 0.5, 0.65, 0.9][n] || 0));
void emit;
