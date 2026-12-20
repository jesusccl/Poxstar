// Interfaz sobre el juego: cronómetro, velocidad, mensajes, minimapa que se
// dibuja a medida que exploras y pantalla de resultados.
import { CALLES, SALIDA, META, RUTAS } from './mapa.js';

const $ = id => document.getElementById(id);
export function formato(t) {
  if (t === null || t === undefined) return '—';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
const CON_ARTICULO = { avenida: 'la Avenida', costanera: 'la Costanera', mercado: 'el Mercado', faro: 'la Calle del Faro', mixta: 'esta ruta mixta' };
const delta = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + ' s';

// Rumores: empujan a explorar sin señalar el lugar.
const RUMORES = {
  mercado: 'Los repartidores del mercado nunca llegan tarde. Nadie sabe por dónde pasan.',
  faro: 'Desde la Calle del Faro se ve todo el puerto.',
  costanera: 'La Costanera es más larga, pero ahí nadie se estrella.',
  avenida: 'La Avenida es la más directa… si sabes frenar antes de la Aduana.',
};

export class Hud {
  constructor(registros) {
    this.reg = registros; this.cache = {}; this.msgT = 0;
    this.mm = $('minimapa'); this.g = this.mm.getContext('2d');
    this._dimensionar(); addEventListener('resize', () => this._dimensionar());
  }
  _dimensionar() {
    const dpr = Math.min(devicePixelRatio || 1, 2), r = this.mm.getBoundingClientRect();
    this.mm.width = Math.round(r.width * dpr); this.mm.height = Math.round(r.height * dpr); this.dpr = dpr;
  }
  _txt(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).textContent = v; } }
  _ver(id, v) { const k = 'v_' + id; if (this.cache[k] !== v) { this.cache[k] = v; $(id).classList.toggle('oculto', !v); } }

  crono(t, visible) { this._ver('crono', visible); if (visible) this._txt('crono', formato(t)); }
  velocidad(v) { this._txt('vel', String(Math.round(Math.abs(v) * 3.6))); }
  modo(texto) { this._txt('modo', texto); }
  aviso(texto) { this._ver('aviso', !!texto); if (texto) this._txt('aviso', texto); }
  fantasmaInfo(f) { this._ver('fantasma-info', !!f); if (f) this._txt('fantasma-info', `Fantasma ${formato(f.tiempo)}`); }

  mensaje(texto, dur = 1.2, clase = '') {
    const m = $('msg'); m.textContent = texto; m.className = 'hud ' + clase; this.msgT = dur;
  }
  limpiarMensaje() { this.msgT = 0; $('msg').className = 'hud oculto'; }
  tick(dt) { if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('msg').className = 'hud oculto'; } }

  resultado(res, cmp) {
    $('r-tiempo').textContent = formato(res.tiempo);
    $('r-ruta').textContent = 'Ruta: ' + res.nombre;
    const notas = [];
    if (cmp.nuevoGeneral && cmp.previoGeneral !== null) notas.push(`¡Mejor tiempo del barrio! (${delta(res.tiempo - cmp.previoGeneral)})`);
    else if (cmp.nuevoRuta && cmp.previoRuta !== null) notas.push(`Récord por ${CON_ARTICULO[res.ruta]} (${delta(res.tiempo - cmp.previoRuta)})`);
    else if (cmp.previoRuta === null) notas.push(`Primera vez por ${CON_ARTICULO[res.ruta]}`);
    else notas.push(`Tu récord en esta ruta: ${formato(cmp.previoRuta)} (${delta(res.tiempo - cmp.previoRuta)})`);
    $('r-nota').textContent = notas.join(' · ');
    // Tablero de rutas: las que nunca has terminado aparecen como «???».
    const filas = [...RUTAS.map(r => r.id), 'mixta'].map(id => {
      const t = this.reg.mejor(id), r = RUTAS.find(x => x.id === id), nombre = r ? r.nombre : 'Mixta';
      if (t === null && id === 'mixta') return '';
      const esta = id === res.ruta ? ' class="actual"' : '';
      return `<tr${esta}><td>${t === null ? '???' : nombre}</td><td>${t === null ? 'sin descubrir' : formato(t)}</td></tr>`;
    }).join('');
    $('r-tabla').innerHTML = filas;
    const pend = ['mercado', 'avenida', 'costanera', 'faro'].filter(id => this.reg.mejor(id) === null && id !== res.ruta);
    $('r-rumor').textContent = pend.length ? RUMORES[pend[0]] : 'Ya conoces todas las rutas. Tu fantasma corre la más rápida: ¿le ganas?';
    this._ver('resultado', true);
  }
  ocultarResultado() { this._ver('resultado', false); }

  // Minimapa con norte arriba. Solo dibuja los tramos de calle ya recorridos.
  minimapa(auto, fantasma) {
    const g = this.g, W = this.mm.width, H = this.mm.height, esc = 0.55 * this.dpr;
    g.clearRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H / 2); g.scale(esc, esc); g.translate(-auto.x, -auto.z);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pasada of [0, 1]) for (const c of CALLES) {
      if ((c.id === 'callejon') !== (pasada === 0)) continue; // el callejón debajo
      g.strokeStyle = c.sup === 'adoquin' ? '#c08a5a' : c.id === 'costanera' ? '#9fd3e6' : '#e8e8e8';
      g.lineWidth = c.ancho;
      g.beginPath(); let dentro = false;
      for (let i = 0; i < c.m.length; i++) {
        const v = this.reg.visto(c.id, i);
        if (v && !dentro) { g.moveTo(c.m[i].x, c.m[i].z); dentro = true; }
        else if (v) g.lineTo(c.m[i].x, c.m[i].z);
        else dentro = false;
      }
      g.stroke();
    }
    g.fillStyle = '#3ddc84'; g.beginPath(); g.arc(SALIDA.x, 0, 7, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(META.x - 4, META.z0, 8, META.z1 - META.z0);
    g.fillStyle = '#111'; for (let k = 0; k < 6; k++) g.fillRect(META.x - 4 + (k % 2) * 4, META.z0 + k * (META.z1 - META.z0) / 6, 4, (META.z1 - META.z0) / 6);
    if (fantasma) { g.fillStyle = 'rgba(140,200,255,.9)'; g.beginPath(); g.arc(fantasma.x, fantasma.z, 5, 0, 7); g.fill(); }
    g.restore();
    // Flecha del auto (siempre al centro)
    g.save(); g.translate(W / 2, H / 2); g.rotate(-auto.h + Math.PI);
    g.fillStyle = '#ff5a1f'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * this.dpr; const s = 7 * this.dpr;
    g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s, s); g.lineTo(0, s * 0.5); g.lineTo(-s, s); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
