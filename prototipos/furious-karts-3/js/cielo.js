// Cielo HDRI: una foto real del cielo en alto rango dinámico (Poly Haven, CC0; ver
// cielo/LICENCIA.txt). Un .hdr de 4K pesa 20 MB; aquí va como imagen base más un
// mapa de ganancia pequeño que le devuelve el rango: lineal = base · 2^(6·ganancia).
import * as THREE from 'three';

const U_SOL = 0.59504;   // columna del sol en la foto (0..1)
export const ALTURA_SOL = 47.93; // grados sobre el horizonte; la luz del juego usa la misma
const EXPOSICION = 1.45;
// Color medio de la foto junto al horizonte, para que la niebla se funda con ella.
export const BRUMA = new THREE.Color().setRGB(0.43, 0.47, 0.57).multiplyScalar(EXPOSICION);

// Devuelve una función que crea el material. `tope` recorta el brillo: los reflejos
// del entorno no deben llevar el disco del sol, que ya es una luz aparte.
export async function cargarCielo(alta, solDir) {
  const c = new THREE.TextureLoader(), ruta = n => new URL(`../cielo/${n}`, import.meta.url).href;
  const [base, gan] = await Promise.all([c.loadAsync(ruta(alta ? 'base-4k.webp' : 'base-2k.webp')), c.loadAsync(ruta('ganancia.png'))]);
  base.colorSpace = THREE.SRGBColorSpace;
  for (const t of [base, gan]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  const giro = U_SOL - (Math.atan2(solDir.z, solDir.x) / (2 * Math.PI) + 0.5);
  return tope => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uBase: { value: base }, uGan: { value: gan }, uGiro: { value: giro }, uExp: { value: EXPOSICION }, uTope: { value: tope }, uBruma: { value: BRUMA } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform sampler2D uBase; uniform sampler2D uGan; uniform float uGiro; uniform float uExp; uniform float uTope; uniform vec3 uBruma;
      void main(){ vec3 d = normalize(vDir);
        vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5 + uGiro, clamp(asin(clamp(d.y, -1.0, 1.0)) / 1.5707963, 0.001, 0.999));
        vec3 c = texture2D(uBase, uv).rgb * exp2(6.0 * texture2D(uGan, uv).r) * uExp;
        c = mix(uBruma, c, smoothstep(-0.005, 0.06, d.y));
        gl_FragColor = vec4(min(c, vec3(uTope)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
