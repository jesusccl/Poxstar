// Ruido procedural: una sola textura de 256×256 calculada al cargar (ruido de
// gradiente en varias octavas, repetible sin costuras) que leen todos los
// materiales en coordenadas del mundo. Leer una textura cuesta mucho menos que
// calcular el ruido en cada píxel, lo que importa en el móvil.
//   R: manchas grandes   G: manchas medianas   B: vetas y grietas   A: grano fino
import * as THREE from 'three';
import { azar } from './mapa.js';

// Una capa de ruido de n×n valores entre 0 y 1. `base` celdas por lado (se
// duplican en cada octava); con `vetas` se quedan las crestas donde cruza cero.
export function capaRuido(n, base, octavas, semilla, vetas = false) {
  const out = new Float32Array(n * n), r = azar(semilla);
  let amp = 1, celdas = base;
  for (let o = 0; o < octavas; o++, amp *= 0.5, celdas *= 2) {
    const gx = new Float32Array(celdas * celdas), gy = new Float32Array(celdas * celdas);
    for (let i = 0; i < gx.length; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    const suave = t => t * t * t * (t * (t * 6 - 15) + 10);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x * celdas / n, v = y * celdas / n, x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const g = (cx, cy) => { const k = ((y0 + cy) % celdas) * celdas + (x0 + cx) % celdas; return gx[k] * (fx - cx) + gy[k] * (fy - cy); };
      const sx = suave(fx), sy = suave(fy);
      const a = g(0, 0) + (g(1, 0) - g(0, 0)) * sx, b = g(0, 1) + (g(1, 1) - g(0, 1)) * sx, val = a + (b - a) * sy;
      out[y * n + x] += amp * (vetas ? 1 - Math.min(1, Math.abs(val) * 2.4) : val);
    }
  }
  let mn = Infinity, mx = -Infinity;
  for (const v of out) { if (v < mn) mn = v; if (v > mx) mx = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn);
  return out;
}

// Sin filtrado anisótropo a propósito: en manchas difusas no se nota y multiplica
// las lecturas de textura. `barata` (táctil) usa además un filtrado más simple.
export function texturaRuido(barata = false) {
  const n = 256, capas = [capaRuido(n, 4, 5, 11), capaRuido(n, 8, 4, 23), capaRuido(n, 5, 4, 37, true), capaRuido(n, 64, 2, 41)];
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = capas[k][i] * 255;
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = barata ? THREE.LinearMipmapNearestFilter : THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// Qué hace el ruido en cada superficie: cambia el color (c) y la rugosidad (rugo).
const TIPOS = {
  // Asfalto: parches viejos y nuevos, grano y grietas solo en las zonas gastadas.
  asfalto: `float a = texture2D(uRuido, q / 41.0).r, b = texture2D(uRuido, q / 11.0 + 0.37).g, g = texture2D(uRuido, q / 2.3).a;
    float gr = smoothstep(0.80, 0.90, texture2D(uRuido, q / 17.0).b) * smoothstep(0.48, 0.62, a);
    c *= mix(0.74, 1.26, a) * mix(0.88, 1.12, b) * mix(0.90, 1.10, g) * (1.0 - 0.42 * gr);
    rugo = (0.5 - b) * 0.35;`,
  // Aceras y plazas: suciedad acumulada y desgaste.
  acera: `float a = texture2D(uRuido, q / 33.0).r, b = texture2D(uRuido, q / 7.0 + 0.21).g, g = texture2D(uRuido, q / 1.9).a;
    c *= mix(0.76, 1.16, a) * mix(0.88, 1.10, b) * mix(0.95, 1.05, g);
    c = mix(c, c * vec3(0.86, 0.90, 0.76), smoothstep(0.58, 0.78, b) * 0.6);
    rugo = (0.5 - a) * 0.2;`,
  adoquin: `float a = texture2D(uRuido, q / 23.0).r, b = texture2D(uRuido, q / 5.0 + 0.4).g;
    c *= mix(0.70, 1.26, a) * mix(0.84, 1.14, b);
    rugo = (0.5 - a) * 0.5;`,
  // Copas: hojas más claras y más oscuras.
  hoja: `float a = texture2D(uRuido, q / 6.0 + vRP.y / 9.0).g, g = texture2D(uRuido, q / 1.7 + vRP.y / 2.1).a;
    c *= mix(0.66, 1.34, a) * mix(0.78, 1.22, g);`,
  madera: `float a = texture2D(uRuido, vec2(vRP.x / 9.0, (vRP.y + vRP.z) * 1.1)).g;
    c *= mix(0.70, 1.28, a);`,
  // Mar: corrientes más claras y más oscuras, y zonas lisas.
  mar: `float a = texture2D(uRuido, q / 260.0).r, b = texture2D(uRuido, q / 70.0 + 0.3).g;
    c *= mix(0.62, 1.42, a) * mix(0.88, 1.12, b);
    rugo = (a - 0.5) * 0.22;`,
};

// Añade ruido a un material estándar de three.js. `relieve` > 0 inclina además
// la normal del suelo según el ruido (solo cerca de la cámara).
export function conRuido(mat, tipo, uRuido, relieve = 0) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRuido = uRuido;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 rp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          rp4 = instanceMatrix * rp4;
        #endif
        vRP = (modelMatrix * rp4).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRP; uniform sampler2D uRuido; float rugo = 0.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vRP.xz; vec3 c = diffuseColor.rgb; ${TIPOS[tipo]} diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + rugo, 0.05, 1.0);');
    if (relieve > 0) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float cerca = 1.0 - smoothstep(12.0, 45.0, length(vViewPosition));
          if (cerca > 0.0) {
            vec2 q = vRP.xz / 2.3; float e = 1.0 / 256.0, h0 = texture2D(uRuido, q).a;
            vec2 dh = vec2(texture2D(uRuido, q + vec2(e, 0.0)).a - h0, texture2D(uRuido, q + vec2(0.0, e)).a - h0) * ${relieve.toFixed(2)} * cerca;
            normal = normalize(normal - (viewMatrix * vec4(dh.x, 0.0, dh.y, 0.0)).xyz);
          } }`);
  };
  // three.js reutiliza programas según el texto de onBeforeCompile, que aquí es
  // siempre el mismo: hay que distinguirlos a mano.
  mat.customProgramCacheKey = () => `ruido-${tipo}-${relieve}`;
  return mat;
}
