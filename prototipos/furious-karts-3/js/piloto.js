// Piloto automático para pruebas (#debug y Node). Sigue un trazado con
// persecución pura y frena según la curvatura que viene. No lo usa el juego.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const envolver = a => Math.atan2(Math.sin(a), Math.cos(a));

export function crearPiloto(pts, T, { latFrac = 0.82, frenoFrac = 0.7, linea = 0 } = {}) {
  const n = pts.length, s = new Float64Array(n), vc = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 3)], b = pts[i], c = pts[Math.min(n - 1, i + 3)];
    const l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z);
    const a1 = Math.atan2(b.x - a.x, b.z - a.z), a2 = Math.atan2(c.x - b.x, c.z - b.z);
    // En los extremos del trazado no hay curva que medir.
    const k = l1 < 0.5 || l2 < 0.5 ? 0 : Math.abs(envolver(a2 - a1)) / Math.max(1, (l1 + l2) / 2);
    vc[i] = k > 1e-4 ? Math.sqrt(T.latMax * latFrac / k) : 1e9;
  }
  let i = 0, atasco = 0, reversa = 0;
  return function conducir(auto, dt = 1 / 120) {
    // Avanza el índice al punto más cercano dentro de una ventana hacia delante.
    let best = i, bd = 1e9;
    for (let j = i; j < Math.min(n, i + 40); j++) {
      const d = Math.hypot(pts[j].x - auto.x, pts[j].z - auto.z);
      if (d < bd) { bd = d; best = j; }
    }
    i = best;
    const v = auto.velocidad;
    const L = 4 + v * 0.3;
    let j = i; while (j < n - 1 && s[j] - s[i] < L) j++;
    const des = Math.atan2(pts[j].x - auto.x, pts[j].z - auto.z);
    const err = envolver(des - auto.h);
    let objetivo = 1e9;
    for (let k = i; k < n && s[k] - s[i] < 90; k++) objetivo = Math.min(objetivo, Math.sqrt(vc[k] ** 2 + 2 * T.freno * frenoFrac * (s[k] - s[i])));
    if (v < 1 && i < n - 5) atasco += dt; else atasco = Math.max(0, atasco - dt);
    if (atasco > 1.5) { reversa = 1.0; atasco = 0; }
    if (reversa > 0) { reversa -= dt; return { acel: 0, freno: 1, giro: clamp(err * 3, -1, 1), mano: false }; }
    return {
      acel: auto.vF < objetivo ? 1 : 0,
      freno: auto.vF > objetivo + 1.5 ? 1 : 0,
      giro: clamp(-err * 3, -1, 1),
      mano: false,
    };
  };
}
