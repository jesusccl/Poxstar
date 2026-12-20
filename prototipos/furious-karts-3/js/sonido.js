// Sonido sintetizado con Web Audio (sin archivos). Motor, derrape, golpes y
// pitidos de la cuenta atrás. Arranca con el primer gesto del jugador.

export class Sonido {
  constructor() {
    this.ctx = null;
    try { this.mudo = localStorage.getItem('fk3proto_mudo') === '1'; } catch (e) { this.mudo = false; }
  }
  iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.mudo ? 0 : 0.5; this.master.connect(c.destination);
    const filtro = c.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; filtro.connect(this.master);
    this.motorG = c.createGain(); this.motorG.gain.value = 0; this.motorG.connect(filtro);
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o1.connect(this.motorG); this.o1.start();
    this.o2 = c.createOscillator(); this.o2.type = 'square'; const g2 = c.createGain(); g2.gain.value = 0.35; this.o2.connect(g2); g2.connect(this.motorG); this.o2.start();
    this.filtro = filtro;
    // Ruido para derrape y golpes
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.ruido = buf;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2;
    this.derrG = c.createGain(); this.derrG.gain.value = 0;
    n.connect(bp); bp.connect(this.derrG); this.derrG.connect(this.master); n.start();
  }
  setMudo(m) {
    this.mudo = m; try { localStorage.setItem('fk3proto_mudo', m ? '1' : '0'); } catch (e) {}
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  motor(v, acel, deriva, activo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, marcha = Math.min(4, Math.floor(v / 9)), rpm = (v - marcha * 9) / 9;
    const f = 55 + marcha * 12 + rpm * 70 + acel * 10;
    this.o1.frequency.setTargetAtTime(f, t, 0.05); this.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.filtro.frequency.setTargetAtTime(500 + acel * 900 + v * 15, t, 0.08);
    this.motorG.gain.setTargetAtTime(activo ? 0.12 + acel * 0.1 : 0, t, 0.1);
    this.derrG.gain.setTargetAtTime(activo && deriva ? 0.12 : 0, t, 0.06);
  }
  golpe(fuerza) {
    if (!this.ctx || fuerza < 0.05) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
    s.buffer = this.ruido; lp.type = 'lowpass'; lp.frequency.value = 400 + fuerza * 900;
    g.gain.setValueAtTime(Math.min(0.9, fuerza), c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.35);
    s.connect(lp); lp.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + 0.4);
  }
  pitido(f, dur = 0.15, vol = 0.25) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur + 0.02);
  }
}
