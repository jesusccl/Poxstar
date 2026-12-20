// Teclado, controles táctiles y mando. Mismo patrón que Furious Cars 2: botones
// con captura de puntero para que un dedo que se desliza no deje una tecla pegada.

export class Entrada {
  constructor(acciones) {
    this.teclas = {}; this.toque = {}; this.acc = acciones; this.padPrev = {};
    addEventListener('keydown', e => {
      if (e.repeat) { if (this._esConduccion(e.code)) e.preventDefault(); return; }
      this.teclas[e.code] = true;
      const a = { KeyR: 'reiniciar', Escape: 'pausa', KeyP: 'pausa', Enter: 'correr', KeyE: 'explorar', KeyC: 'camara', KeyM: 'sonido', KeyG: 'fantasma' }[e.code];
      if (a && this.acc[a]) { e.preventDefault(); this.acc[a](); }
      if (this._esConduccion(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.teclas[e.code] = false; });
    addEventListener('blur', () => this.soltar());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.soltar(); });
  }
  _esConduccion(c) { return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c); }
  soltar() { for (const k in this.teclas) this.teclas[k] = false; for (const k in this.toque) this.toque[k] = false; document.querySelectorAll('#tactil button.on').forEach(b => b.classList.remove('on')); }

  conectarTactil(raiz) {
    raiz.querySelectorAll('button[data-k]').forEach(b => {
      const k = b.dataset.k;
      const on = e => {
        e.preventDefault(); b.setPointerCapture?.(e.pointerId);
        if (this.acc[k]) { this.acc[k](); return; }
        this.toque[k] = true; b.classList.add('on');
      };
      const off = e => { e.preventDefault(); this.toque[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }

  leer() {
    const k = this.teclas, t = this.toque;
    let acel = (k.KeyW || k.ArrowUp || t.acel) ? 1 : 0;
    let freno = (k.KeyS || k.ArrowDown || t.freno) ? 1 : 0;
    let giro = ((k.KeyD || k.ArrowRight || t.der) ? 1 : 0) - ((k.KeyA || k.ArrowLeft || t.izq) ? 1 : 0);
    let mano = !!(k.Space || t.mano);
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] || 0; if (Math.abs(ax) > 0.15) giro = ax;
      if (p.buttons[7]) acel = Math.max(acel, p.buttons[7].value);
      if (p.buttons[6]) freno = Math.max(freno, p.buttons[6].value);
      if (p.buttons[0]?.pressed) acel = 1;
      if (p.buttons[1]?.pressed || p.buttons[2]?.pressed) mano = true;
      const flanco = (i, a) => { const v = !!p.buttons[i]?.pressed; if (v && !this.padPrev[i] && this.acc[a]) this.acc[a](); this.padPrev[i] = v; };
      flanco(9, 'pausa'); flanco(8, 'reiniciar'); flanco(3, 'correr');
    }
    return { acel, freno, giro, mano };
  }
}
