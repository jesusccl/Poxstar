// Renderizado: resolución interna baja (configurable y dinámica) y postproceso
// retro (grano, aberración discreta, viñeta, tramado, tinte sobrenatural,
// destellos de relámpago, fundidos). Recupera la pérdida del contexto WebGL.
import * as THREE from 'three';
import { J, emit, clamp } from './estado.js';
import { calidad } from './config.js';
import { U, todasLasTexturas } from './texturas.js';

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FS = `
precision highp float;
uniform sampler2D tCol; uniform vec2 uRes; uniform float uT, uGrano, uAberr, uBrillo, uContraste, uRojo, uFlash, uFundido, uOnda, uVineta;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv;
  if (uOnda > 0.001) { uv.x += sin(uv.y * 18.0 + uT * 2.3) * 0.004 * uOnda; uv.y += sin(uv.x * 14.0 + uT * 1.7) * 0.003 * uOnda; }
  vec2 d = (uv - 0.5);
  float ab = uAberr * (0.0012 + dot(d, d) * 0.006);
  vec3 c;
  c.r = texture2D(tCol, uv + d * ab * 4.0).r;
  c.g = texture2D(tCol, uv).g;
  c.b = texture2D(tCol, uv - d * ab * 4.0).b;
  // hombro suave (linterna de cerca) y paso de lineal a sRGB
  vec3 e = max(c - 0.7, 0.0); c = min(c, 0.7) + e / (1.0 + e * 3.3);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c *= uBrillo;
  c = (c - 0.5) * uContraste + 0.5;
  // tinte rojo sobrenatural
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(l * 1.25, l * 0.32, l * 0.28), uRojo);
  c += vec3(0.75, 0.82, 0.95) * uFlash;
  // viñeta y grano
  c *= 1.0 - dot(d, d) * uVineta;
  float g = h(floor(uv * uRes) + fract(uT * 7.13) * 91.7) - 0.5;
  c += g * 0.09 * uGrano;
  // tramado ordenado suave (bandas de 32 bits)
  vec2 pp = floor(uv * uRes);
  float bayer = mod(pp.x + pp.y * 2.0, 4.0) / 4.0 - 0.375;
  c += bayer / 48.0;
  c = floor(c * 48.0 + 0.5) / 48.0;
  c *= 1.0 - uFundido;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class Motor {
  constructor(lienzo) {
    this.lienzo = lienzo;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: J.prueba });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.type = THREE.BasicShadowMap;
    J.renderer = r;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, type: THREE.HalfFloatType });
    this.post = new THREE.ShaderMaterial({
      vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false,
      uniforms: { tCol: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(4, 4) }, uT: { value: 0 }, uGrano: { value: 0.6 }, uAberr: { value: 1 }, uBrillo: { value: 1 }, uContraste: { value: 1 }, uRojo: { value: 0 }, uFlash: { value: 0 }, uFundido: { value: 0 }, uOnda: { value: 0 }, uVineta: { value: 1.1 } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.escenaPost = new THREE.Scene(); this.escenaPost.add(this.quad);
    this.camPost = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.escala = 1; this.fps = 60; this.muestras = []; this.perdido = false;
    this.efecto = { rojo: 0, flash: 0, fundido: 0, onda: 0 };
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdido = true; emit('contexto', false); });
    lienzo.addEventListener('webglcontextrestored', () => {
      this.perdido = false;
      todasLasTexturas().forEach(t => (t.needsUpdate = true));
      J.escena && J.escena.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; if (m.map) m.map.needsUpdate = true; }); });
      this.redimensionar(); emit('contexto', true);
    });
    addEventListener('resize', () => this.redimensionar());
    this.redimensionar();
  }
  redimensionar() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    const q = calidad();
    const alto = Math.round(clamp(q.alto * (J.ajustes ? J.ajustes.escala : 1) * this.escala, 160, 1080));
    const ancho = Math.round(alto * w / h);
    this.rt.setSize(ancho, alto);
    this.post.uniforms.uRes.value.set(ancho, alto);
    U.uRes.value.set(ancho, alto);
    if (J.camara) { J.camara.aspect = w / h; J.camara.updateProjectionMatrix(); }
    this.ancho = ancho; this.alto = alto;
  }
  aplicarAjustes() {
    const A = J.ajustes, u = this.post.uniforms;
    u.uGrano.value = A.grano; u.uAberr.value = A.aberracion ? 1 : 0;
    u.uBrillo.value = A.brillo; u.uContraste.value = A.contraste;
    U.uSnap.value = A.temblor ? 1 : 0;
    U.uViento.value = A.reducirMovimiento ? 0.3 : 1;
    this.renderer.shadowMap.enabled = A.sombras && calidad().sombras;
    this.escala = 1;
    this.redimensionar();
  }
  // resolución dinámica: baja la escala si cae el rendimiento
  medir(dt) {
    this.muestras.push(dt); if (this.muestras.length < 45) return;
    const m = this.muestras.reduce((a, b) => a + b, 0) / this.muestras.length; this.muestras.length = 0;
    this.fps = 1 / m;
    if (!J.ajustes.resDinamica) return;
    const objetivo = matchMedia('(pointer: coarse)').matches ? 30 : 55;
    if (this.fps < objetivo - 4 && this.escala > 0.55) { this.escala = Math.max(0.55, this.escala - 0.1); this.redimensionar(); }
    else if (this.fps > objetivo + 12 && this.escala < 1) { this.escala = Math.min(1, this.escala + 0.05); this.redimensionar(); }
  }
  render(escena, camara, dt) {
    if (this.perdido) return;
    const u = this.post.uniforms, A = J.ajustes, e = this.efecto;
    u.uT.value += dt;
    U.uTiempo.value += dt;
    u.uRojo.value = A.distorsion ? e.rojo : e.rojo * 0.4;
    u.uFlash.value = A.reducirDestellos ? Math.min(e.flash, 0.12) : e.flash;
    u.uFundido.value = e.fundido;
    u.uOnda.value = A.distorsion && !A.reducirMovimiento ? e.onda : 0;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(escena, camara);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.escenaPost, this.camPost);
  }
}

// fundido a negro con promesa
export function fundir(a, seg = 0.8) {
  const m = J.motor; const desde = m.efecto.fundido; const t0 = performance.now();
  return new Promise(res => {
    const paso = () => {
      const k = Math.min(1, (performance.now() - t0) / (seg * 1000));
      m.efecto.fundido = desde + (a - desde) * k;
      if (k < 1) requestAnimationFrame(paso); else res();
    };
    paso();
  });
}
