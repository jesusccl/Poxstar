// Estado compartido del juego y bus de eventos interno.
// Los módulos se registran aquí para no depender unos de otros en círculo.

export const J = {
  modo: 'carga',          // carga | menu | juego | pausa | puzle | panel | escena | final
  escena: null, camara: null, renderer: null,
  mundo: null, jugador: null, sonido: null, musica: null, ui: null, ia: null,
  director: null, narrativa: null, puzles: null, inter: null, inv: null, motor: null,
  ajustes: null,
  partida: null,          // estado de la partida en curso (se guarda)
  tiempo: 0,              // segundos desde el arranque
  dt: 0,
  prueba: /[?&]prueba=1/.test(location.search),
};

const oyentes = {};
export function on(n, fn) { (oyentes[n] = oyentes[n] || []).push(fn); }
export function emit(n, d) { (oyentes[n] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); }

// números aleatorios con semilla (variaciones controladas entre partidas)
export function rng(semilla) {
  let s = semilla >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
let azar = Math.random;
export function sembrar(semilla) { azar = rng(semilla); }
export const r = () => azar();
export const ri = (a, b) => a + Math.floor(azar() * (b - a + 1));
export const elegir = arr => arr[Math.floor(azar() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
