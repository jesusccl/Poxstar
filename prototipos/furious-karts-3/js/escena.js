// Dibujo del barrio con three.js r160. Todo es geometría simple hecha en
// código y texturas pintadas en canvas: nada se descarga aparte de three.js.
// Iluminación de tarde: sol bajo con sombras que siguen al auto, cielo con
// degradado y reflejos del cielo (PMREM) en vidrios, pintura y mar.
import * as THREE from 'three';
import { CALLES, PLAZAS, TIERRA, COSTA, META, SALIDA, PILARES_META, FARO, SENALES, MUROS, CAJONES, azar } from './mapa.js';

const COLOR_ZONA = {
  avenida: [0x8792ad, 0xd8c7a8, 0xa5b1bf, 0xe9dfcc, 0x7c8a9c, 0xc9a98a],
  costanera: [0xf2c14e, 0x5fb3b3, 0xe76f51, 0xf4f1de, 0x81b29a, 0xef8fa0, 0x6d9dc5],
  mercado: [0xc7643f, 0xd99a5b, 0xb85c38, 0xe0b483, 0xa65a3a],
  callejon: [0xc7643f, 0xd99a5b, 0xb85c38],
  faro: [0xbfc7c9, 0xd6cdb8, 0x9fb1ad, 0xe6d2b5],
  alta: [0xbfc7c9, 0xd6cdb8, 0xa9a39a],
  ciudad: [0xbdb5a8, 0xd0c8bb, 0xa29e97, 0xc4b49c],
  fondo: [0x949ba4, 0xa7aeb6, 0x858c95, 0xb2a998],
  aduana: [0xa8977f],
};
const SOL_DIR = new THREE.Vector3(-0.55, 0.62, -0.56).normalize();
const HORIZONTE = new THREE.Color(0xc3d8e6), CENIT = new THREE.Color(0x1748a6);

// ---------------------------------------------------------------- utilidades
function lienzo(w, h, dibujar, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function ruido(g, w, h, base, fuerza, n, seed, tam = 2) {
  const r = azar(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (r() - 0.5) * fuerza, c = v > 0 ? 255 : 0;
    g.fillStyle = `rgba(${c},${c},${c},${Math.abs(v)})`; g.fillRect(r() * w, r() * h, tam, tam);
  }
}
// Une geometrías (con sus matrices) en una sola, sin índices.
function unir(partes) {
  const pos = [], nor = [];
  for (const [geo, mat] of partes) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(mat);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// ---------------------------------------------------------------- cielo
const GLSL_CIELO = {
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vDir; uniform vec3 uH; uniform vec3 uC; uniform vec3 uSol;
    void main(){ vec3 d = normalize(vDir); float h = d.y;
      vec3 c = mix(uH, uC, pow(clamp(h,0.0,1.0), 0.42));
      c = mix(c, uH * vec3(0.78,0.8,0.82), smoothstep(0.0,-0.25,h));
      float s = max(dot(d, uSol), 0.0);
      c += vec3(1.0,0.86,0.62) * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.28);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
function materialCielo() {
  return new THREE.ShaderMaterial({ ...GLSL_CIELO, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uH: { value: HORIZONTE }, uC: { value: CENIT }, uSol: { value: SOL_DIR } } });
}

// ---------------------------------------------------------------- calzadas
const LARGO = 12;
function texturaCalle(sup, central, aniso) {
  const t = lienzo(512, 1024, (g, w, h) => {
    if (sup === 'adoquin') {
      ruido(g, w, h, '#5e4838', 0.15, 4000, 9);
      const r = azar(4);
      for (let y = 0; y < h; y += 42) for (let x = ((y / 42) % 2) * -28; x < w; x += 56) {
        const v = 0.8 + r() * 0.35; g.fillStyle = `rgb(${150 * v | 0},${116 * v | 0},${92 * v | 0})`;
        g.beginPath(); g.roundRect(x + 3, y + 3, 50, 36, 8); g.fill();
      }
      return;
    }
    ruido(g, w, h, sup === 'costanera' ? '#5e666c' : '#45484d', 0.16, 16000, 3);
    ruido(g, w, h, 'rgba(0,0,0,0)', 0.25, 600, 13, 6);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(w * 0.18, 0, w * 0.14, h); g.fillRect(w * 0.68, 0, w * 0.14, h); // huellas de rodadura
    g.fillStyle = '#ececec'; g.fillRect(14, 0, 12, h); g.fillRect(w - 26, 0, 12, h);
    g.fillStyle = central;
    if (central === '#f2c230') { g.fillRect(w / 2 - 14, 0, 9, h); g.fillRect(w / 2 + 5, 0, 9, h); } // doble línea amarilla
    else g.fillRect(w / 2 - 6, 0, 12, h * 0.5);
  });
  t.anisotropy = aniso;
  return t;
}
function cinta(m, ancho, y, i0 = 0, i1 = m.length - 1, desplaz = 0) {
  const pos = [], uv = [], idx = [];
  for (let i = i0; i <= i1; i++) {
    const p = m[i], rx = -p.fz, rz = p.fx;
    for (const lado of [-1, 1]) {
      const o = desplaz + lado * ancho / 2;
      pos.push(p.x + rx * o, y, p.z + rz * o); uv.push(lado < 0 ? 0 : 1, p.s / LARGO);
    }
    if (i > i0) { const k = (i - i0) * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
// Bordillo: cara superior y cara vertical hacia la calzada, solo donde el borde
// no cae sobre otra calle o una plaza (en los cruces no hay bordillo).
function bordillos(c) {
  const pos = [];
  const enOtra = (x, z) => CALLES.some(k => k !== c && k.m.some(m => Math.hypot(m.x - x, m.z - z) < k.ancho / 2 + 0.6))
    || PLAZAS.some(p => x > p.x0 - 0.5 && x < p.x1 + 0.5 && z > p.z0 - 0.5 && z < p.z1 + 0.5);
  const H = 0.16;
  for (const lado of [-1, 1]) {
    let prev = null;
    for (let i = 0; i < c.m.length; i++) {
      const p = c.m[i], rx = -p.fz * lado, rz = p.fx * lado, a = c.ancho / 2;
      const x0 = p.x + rx * a, z0 = p.z + rz * a, x1 = p.x + rx * (a + 0.35), z1 = p.z + rz * (a + 0.35);
      const ok = !enOtra(x0, z0);
      if (ok && prev) {
        const [px0, pz0, px1, pz1] = prev;
        pos.push(px0, H, pz0, px1, H, pz1, x0, H, z0, px1, H, pz1, x1, H, z1, x0, H, z0);
        pos.push(px0, 0, pz0, px0, H, pz0, x0, 0, z0, px0, H, pz0, x0, H, z0, x0, 0, z0);
      }
      prev = ok ? [x0, z0, x1, z1] : null;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g; // orientación variable según el lado: se dibuja por ambas caras
}

// ---------------------------------------------------------------- fachadas
// Ventanas, planta baja con escaparates, cornisas y vidrios que reflejan el cielo,
// todo calculado en el shader a partir de la posición en el mundo.
function materialEdificio() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vON; varying float vAlto; varying float vSem;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        vAlto = 10.0; vSem = 0.5;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
          vAlto = instanceMatrix[3].y + length(instanceMatrix[1].xyz);
          vSem = floor(fract(dot(instanceMatrix[3].xz, vec2(0.1311, 0.0717))) * 64.0) / 64.0;
        #endif
        vWP = (modelMatrix * wp4).xyz; vON = objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vON; varying float vAlto; varying float vSem;
        float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float caja(float a, float lo, float hi){ return step(lo, a) * step(a, hi); }
        float gVid = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lado = step(abs(vON.y), 0.5);
        float u = abs(vON.x) > 0.5 ? vWP.z : vWP.x;
        float y = vWP.y;
        float fu = fract(u / 3.1), fv = fract(y / 3.4);
        float col = floor(u / 3.1), piso = floor(y / 3.4), sem = floor(vSem * 64.0 + 0.5);
        float bajo = step(y, 3.9);
        float techo = step(y, vAlto - 1.0);
        vec3 base = diffuseColor.rgb * (0.95 + 0.06 * h21(vec2(floor(u * 1.2), floor(y * 1.2)) + sem));
        float esc = lado * bajo * caja(y, 0.45, 2.9) * caja(fu, 0.05, 0.95);
        float franja = lado * bajo * caja(y, 3.0, 3.7);
        float ven = lado * (1.0 - bajo) * techo * caja(fu, 0.22, 0.78) * caja(fv, 0.28, 0.84);
        float marco = lado * (1.0 - bajo) * techo * caja(fu, 0.17, 0.83) * caja(fv, 0.22, 0.9) - ven;
        float cornisa = lado * (1.0 - bajo) * step(fv, 0.05);
        float r = h21(vec2(col, piso + sem * 7.0));
        vec3 vid = mix(vec3(0.08, 0.11, 0.16), vec3(0.28, 0.33, 0.38), r);
        vid = mix(vid, vec3(0.62, 0.5, 0.34), step(0.9, r));
        vec3 cf = mix(vec3(0.7, 0.22, 0.16), vec3(0.14, 0.42, 0.48), step(0.5, vSem));
        cf = mix(cf, vec3(0.86, 0.66, 0.2), step(0.8, vSem));
        vec3 c = base;
        c = mix(c, base * 1.18 + 0.05, marco);
        c = mix(c, base * 0.78, cornisa);
        c = mix(c, cf, franja);
        c = mix(c, vid, max(ven, esc));
        c = mix(c, base * 0.55 + vec3(0.05), step(0.5, vON.y));
        c *= mix(0.72, 1.0, smoothstep(0.0, 2.5, y));
        diffuseColor.rgb = c;
        gVid = max(ven, esc);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.08, gVid);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.35, gVid);');
  };
  return m;
}

// ---------------------------------------------------------------- escena
export function crearEscena(renderer, mundo, { calidad = 'alta' } = {}) {
  const alta = calidad === 'alta';
  const scene = new THREE.Scene();
  scene.background = HORIZONTE.clone();
  scene.fog = new THREE.Fog(HORIZONTE.clone(), 170, 720);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Cielo y reflejos del entorno
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(820, 32, 16), materialCielo());
  cielo.renderOrder = -1; scene.add(cielo);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), materialCielo()));
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: 0x8a8378 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -2; env.add(suelo);
  scene.environment = pm.fromScene(env, 0.02).texture;
  pm.dispose();

  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x8a7a66, 0.9));
  const sol = new THREE.DirectionalLight(0xffe0b5, 2.8);
  sol.castShadow = true;
  const R = alta ? 70 : 50;
  Object.assign(sol.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 400 });
  sol.shadow.mapSize.set(alta ? 2048 : 1024, alta ? 2048 : 1024);
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04;
  scene.add(sol, sol.target);

  // Mar con oleaje (mapa de normales que se desplaza)
  const tOlas = lienzo(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h), alt = (x, y) => {
      let s = 0; for (let k = 1; k <= 5; k++) { const f = k * 2 * Math.PI / w * (k % 2 ? 1 : 2); s += Math.sin(x * f + k * 1.7 + Math.sin(y * f * 0.7 + k)) / k + Math.sin(y * f * 1.3 + k * 0.5) / (k * 1.5); }
      return s;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = alt(x + 1, y) - alt(x - 1, y), dy = alt(x, y + 1) - alt(x, y - 1), n = new THREE.Vector3(-dx, -dy, 2).normalize();
      const i = (y * w + x) * 4; img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  tOlas.repeat.set(90, 90);
  const marMat = new THREE.MeshStandardMaterial({ color: 0x1b5d86, roughness: 0.12, metalness: 0.15, normalMap: tOlas, normalScale: new THREE.Vector2(0.55, 0.55) });
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), marMat);
  mar.rotation.x = -Math.PI / 2; mar.position.set(220, -1.2, 50); scene.add(mar);

  // Tierra (aceras): baldosas con juntas y manchas
  const tAcera = lienzo(512, 512, (g, w, h) => {
    ruido(g, w, h, '#bdb6a8', 0.12, 6000, 11);
    const r = azar(8);
    for (let i = 0; i < w; i += 64) for (let j = 0; j < h; j += 64) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '60,50,40'},${r() * 0.07})`; g.fillRect(i, j, 64, 64); }
    g.strokeStyle = 'rgba(70,60,50,.28)'; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  });
  tAcera.repeat.set(1 / 8, 1 / 8); tAcera.anisotropy = aniso;
  const forma = new THREE.Shape(TIERRA.map(([x, z]) => new THREE.Vector2(x, -z)));
  const tierra = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshStandardMaterial({ map: tAcera, roughness: 0.95 }));
  tierra.rotation.x = -Math.PI / 2; tierra.receiveShadow = true; scene.add(tierra);

  // Malecón y baranda
  const piedra = new THREE.MeshStandardMaterial({ color: 0x938a7c, roughness: 0.95 });
  const azul = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.4, metalness: 0.5 });
  for (const [a, b] of COSTA) {
    const [x0, z0] = TIERRA[a], [x1, z1] = TIERRA[b], L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 1.5, 0.8), piedra); m.position.set((x0 + x1) / 2, -0.6, (z0 + z1) / 2); m.rotation.y = ry; scene.add(m);
    for (const y of [1.05, 0.55]) { const riel = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.07), azul); riel.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); riel.rotation.y = ry; scene.add(riel); }
  }
  const M = new THREE.Matrix4();
  const postes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), azul, mundo.baranda.length);
  mundo.baranda.forEach(([x, z], i) => postes.setMatrixAt(i, M.makeTranslation(x, 0.55, z)));
  scene.add(postes);

  // Plazas
  const tPlaza = lienzo(512, 512, (g, w, h) => {
    ruido(g, w, h, '#d6ccb8', 0.1, 4000, 21);
    g.strokeStyle = 'rgba(90,70,50,.3)'; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    for (let j = 0; j <= h; j += 32) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
  });
  const tAdoq = texturaCalle('adoquin', null, aniso);
  for (const p of PLAZAS) {
    const t = (p.sup === 'adoquin' ? tAdoq : tPlaza).clone(); t.needsUpdate = true; t.anisotropy = aniso;
    t.repeat.set((p.x1 - p.x0) / 8, (p.z1 - p.z0) / 8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.set((p.x0 + p.x1) / 2, 0.012, (p.z0 + p.z1) / 2); m.receiveShadow = true; scene.add(m);
  }

  // Calles, bordillos y piano en las curvas cerradas
  const alturas = { callejon: 0.02, faro: 0.03, alta: 0.03, costanera: 0.04, avenida: 0.05 };
  const centrales = { avenida: '#f2c230', costanera: '#ffffff', faro: '#f2f2f2', alta: '#f2f2f2' };
  const mBordillo = new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.85, side: THREE.DoubleSide });
  for (const c of CALLES) {
    const m = new THREE.Mesh(cinta(c.m, c.ancho, alturas[c.id]), new THREE.MeshStandardMaterial({ map: texturaCalle(c.sup, centrales[c.id] || '#fff', aniso), roughness: 0.82 }));
    m.receiveShadow = true; scene.add(m);
    const b = new THREE.Mesh(bordillos(c), mBordillo); b.receiveShadow = true; scene.add(b);
  }
  const tPiano = lienzo(64, 128, (g, w, h) => { g.fillStyle = '#d62828'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, w, h / 2); });
  const mPiano = new THREE.MeshStandardMaterial({ map: tPiano, roughness: 0.6 });
  for (const c of CALLES) {
    if (c.id === 'callejon') continue;
    let i0 = -1;
    for (let i = 0; i <= c.m.length; i++) {
      const curva = i < c.m.length && c.m[i].k > 1 / 32;
      if (curva && i0 < 0) i0 = i;
      if (!curva && i0 >= 0) { for (const lado of [-1, 1]) { const k = new THREE.Mesh(cinta(c.m, 0.9, 0.07, i0, i - 1, lado * (c.ancho / 2 - 0.45)), mPiano); k.receiveShadow = true; scene.add(k); } i0 = -1; }
    }
  }
  // Líneas de salida y meta, casillas
  const tCuadros = lienzo(128, 128, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5'; g.fillRect(i * 16, j * 16, 16, 16); } });
  const linea = (x, z0, z1) => {
    const t = tCuadros.clone(); t.needsUpdate = true; t.repeat.set(1, (z1 - z0) / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, z1 - z0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
  };
  linea(0, -6.5, 6.5); linea(META.x, META.z0, META.z1);
  const mPint = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 });
  for (const dz of [-1.5, 1.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.2), mPint); m.rotation.x = -Math.PI / 2; m.position.set(SALIDA.x - 0.2, 0.08, dz); scene.add(m); }

  // Edificios: cuerpo, torre retranqueada en algunos, pretil y cosas en la azotea
  const geoCaja = new THREE.BoxGeometry(1, 1, 1); geoCaja.translate(0, 0.5, 0);
  const rr = azar(42);
  const cuerpos = [];
  for (const l of mundo.lotes) {
    const pal = COLOR_ZONA[l.zona] || COLOR_ZONA.ciudad, color = pal[Math.floor(l.tono * pal.length)];
    const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, w = l.x1 - l.x0 - 0.6, d = l.z1 - l.z0 - 0.6;
    const torre = l.alto > 16 && l.zona !== 'aduana' && rr() < 0.4;
    const h1 = torre ? Math.round(l.alto * (0.55 + rr() * 0.15) / 3.4) * 3.4 + 0.6 : l.alto;
    cuerpos.push({ x: cx, z: cz, w, d, h: h1, y: 0, color });
    if (torre) cuerpos.push({ x: cx + (rr() - 0.5) * 2, z: cz + (rr() - 0.5) * 2, w: w * 0.66, d: d * 0.66, h: l.alto - h1 + 4, y: h1, color: new THREE.Color(color).multiplyScalar(0.92).getHex() });
  }
  for (const m of MUROS) cuerpos.push({ x: m.x, z: m.z, w: m.hx * 2, d: m.hz * 2, h: m.alto, y: 0, color: 0x9b5a3c });
  const edif = new THREE.InstancedMesh(geoCaja, materialEdificio(), cuerpos.length);
  const pretil = new THREE.InstancedMesh(geoCaja, new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 0.9 }), cuerpos.length);
  const col = new THREE.Color();
  cuerpos.forEach((b, i) => {
    edif.setMatrixAt(i, M.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z));
    edif.setColorAt(i, col.setHex(b.color));
    pretil.setMatrixAt(i, M.makeScale(b.w + 0.35, 0.7, b.d + 0.35).setPosition(b.x, b.y + b.h - 0.35, b.z));
  });
  edif.castShadow = edif.receiveShadow = true; pretil.castShadow = true;
  scene.add(edif, pretil);
  const azoteas = cuerpos.filter(b => b.h > 8 && rr() < 0.55);
  const aires = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.6, metalness: 0.3 }), azoteas.length * 2);
  const tanques = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0x6e5a48, roughness: 0.8 }), azoteas.length);
  let na = 0, nt = 0;
  for (const b of azoteas) {
    for (let k = 0; k < 2; k++) aires.setMatrixAt(na++, M.makeTranslation(b.x + (rr() - 0.5) * b.w * 0.6, b.y + b.h + 0.55, b.z + (rr() - 0.5) * b.d * 0.6));
    if (rr() < 0.5) tanques.setMatrixAt(nt++, M.makeTranslation(b.x + (rr() - 0.5) * b.w * 0.5, b.y + b.h + 1.1, b.z + (rr() - 0.5) * b.d * 0.5));
  }
  aires.count = na; tanques.count = nt; aires.castShadow = tanques.castShadow = true;
  scene.add(aires, tanques);

  // Puestos del mercado: mostrador, fruta, postes y toldo a rayas
  const tToldo = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a'].map(c => lienzo(64, 64, (g, w, h) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = c; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 8, h); }));
  const mMadera = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.85 });
  const mostr = new THREE.InstancedMesh(geoCaja, mMadera, mundo.puestos.length);
  mundo.puestos.forEach((p, i) => mostr.setMatrixAt(i, M.makeScale(p.hx * 2, 1.0, p.hz * 2).setPosition(p.x, 0, p.z)));
  mostr.castShadow = mostr.receiveShadow = true; scene.add(mostr);
  const frutaCol = [0xd62828, 0xf77f00, 0x8ac926, 0xffd60a, 0x6a4c93];
  const fruta = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.5 }), mundo.puestos.length * 24);
  let nfr = 0;
  mundo.puestos.forEach((p, k) => {
    for (let a = 0; a < 3; a++) {
      const fc = frutaCol[(k + a) % frutaCol.length];
      for (let j = 0; j < 8; j++) {
        fruta.setMatrixAt(nfr, M.makeTranslation(p.x - p.hx + 0.5 + a * (p.hx * 2 - 1) / 3 + (j % 4) * 0.33, 1.12 + (j > 3 ? 0.14 : 0), p.z + p.hz - 0.5 - (j > 3 ? 0.3 : 0)));
        fruta.setColorAt(nfr++, col.setHex(fc));
      }
    }
  });
  fruta.count = nfr; scene.add(fruta);
  const geoToldo = new THREE.BoxGeometry(1, 0.08, 1);
  const toldo = (x, z, ancho, fondo, y, k) => {
    const m = new THREE.Mesh(geoToldo, new THREE.MeshStandardMaterial({ map: tToldo[k % tToldo.length], roughness: 0.8 }));
    m.scale.set(ancho, 1, fondo); m.position.set(x, y, z); m.rotation.x = -0.2; m.castShadow = true; scene.add(m);
  };
  mundo.puestos.forEach((p, i) => toldo(p.x, p.z - 0.6, p.hx * 2 + 0.4, p.hz * 2 + 1.6, 2.7, i));
  for (let x = 150.3; x < 180; x += 5.8) toldo(x + 2.9, 10, 5.8, 5.6, 4.3, Math.floor(x)); // sobre la boca del callejón
  const mPoste = new THREE.MeshStandardMaterial({ color: 0x4f3d2c, roughness: 0.8 });
  const postesP = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 2.7, 0.12), mPoste, mundo.puestos.length * 2);
  let np = 0;
  mundo.puestos.forEach(p => { for (const s of [-1, 1]) postesP.setMatrixAt(np++, M.makeTranslation(p.x + s * p.hx, 1.35, p.z - p.hz - 1.2)); });
  scene.add(postesP);

  // Cajones del callejón
  const tCaja = lienzo(64, 64, (g, w, h) => { g.fillStyle = '#b8864e'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a5530'; for (let y = 0; y < h; y += 16) g.fillRect(0, y + 12, w, 4); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h); });
  const mCaja = new THREE.MeshStandardMaterial({ map: tCaja, roughness: 0.85 });
  const r = azar(3);
  for (const c of CAJONES) for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), mCaja);
    m.position.set(c.x + (k % 2 - 0.5) * 0.9 + (r() - 0.5) * 0.2, 0.3 + (k > 1 ? 0.6 : 0), c.z + (r() - 0.5) * 0.5); m.rotation.y = r() * 0.6;
    m.castShadow = true; scene.add(m);
  }
  const cal = CALLES.find(c => c.id === 'callejon').m;
  const focos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(3.5) }), cal.length);
  let nf = 0;
  for (let i = 4; i < cal.length - 4; i += 2) focos.setMatrixAt(nf++, M.makeTranslation(cal[i].x, 4.6 + Math.sin(i * 0.7) * 0.25, cal[i].z));
  focos.count = nf; scene.add(focos);
  const cable = [];
  for (let i = 4; i < cal.length - 4; i++) cable.push(new THREE.Vector3(cal[i].x, 4.72 + Math.sin(i * 0.7) * 0.25, cal[i].z));
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cable), new THREE.LineBasicMaterial({ color: 0x2b2b2b })));

  // Árboles y palmeras
  const arb = mundo.arboles.filter(a => a.tipo === 'arbol'), pal = mundo.arboles.filter(a => a.tipo === 'palmera');
  const mTronco = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.9 });
  const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 7), mTronco, Math.max(1, arb.length));
  const copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 1), new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), Math.max(1, arb.length * 2));
  const verdes = [0x4f7f3a, 0x5d8f40, 0x3f6e35, 0x6b9a48];
  troncos.count = arb.length; copas.count = arb.length * 2;
  arb.forEach((a, i) => {
    troncos.setMatrixAt(i, M.makeTranslation(a.x, 1.6, a.z));
    for (let k = 0; k < 2; k++) {
      const s = 0.8 + rr() * 0.45;
      copas.setMatrixAt(i * 2 + k, new THREE.Matrix4().compose(new THREE.Vector3(a.x + (rr() - 0.5) * 0.8, 3.6 + k * 0.9, a.z + (rr() - 0.5) * 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(), rr() * 3, rr())), new THREE.Vector3(s, s * 0.85, s)));
      copas.setColorAt(i * 2 + k, col.setHex(verdes[(i + k) % verdes.length]));
    }
  });
  troncos.castShadow = copas.castShadow = true; scene.add(troncos, copas);
  const geoPalmTronco = unir([...Array(6)].map((_, k) => [new THREE.CylinderGeometry(0.17 - k * 0.012, 0.2 - k * 0.012, 1.25, 7), M4(k * k * 0.025, 0.62 + k * 1.2, 0, 0, 0, -k * 0.035)]));
  const geoPalmHojas = unir([...Array(7)].map((_, k) => [new THREE.BoxGeometry(0.5, 0.05, 3.2), M4(Math.sin(k / 7 * Math.PI * 2) * 1.5 + 0.9, 7.05, Math.cos(k / 7 * Math.PI * 2) * 1.5, 0.35, k / 7 * Math.PI * 2, 0)]));
  const ptr = new THREE.InstancedMesh(geoPalmTronco, new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.9 }), Math.max(1, pal.length));
  const pho = new THREE.InstancedMesh(geoPalmHojas, new THREE.MeshStandardMaterial({ color: 0x4e8a3a, roughness: 0.8, side: THREE.DoubleSide }), Math.max(1, pal.length));
  ptr.count = pho.count = pal.length;
  pal.forEach((a, i) => { const m = M4(a.x, 0, a.z, 0, rr() * 6.28, 0); ptr.setMatrixAt(i, m); pho.setMatrixAt(i, m); });
  ptr.castShadow = pho.castShadow = true; scene.add(ptr, pho);

  // Farolas de la costanera (poste, brazo hacia la calzada y luminaria)
  const mFarola = new THREE.MeshStandardMaterial({ color: 0x2e3a44, roughness: 0.5, metalness: 0.6 });
  const geoFar = unir([[new THREE.CylinderGeometry(0.1, 0.15, 6, 8), M4(0, 3, 0)], [new THREE.BoxGeometry(0.08, 0.08, 1.4), M4(0, 5.95, -0.65)], [new THREE.BoxGeometry(0.4, 0.18, 0.7), M4(0, 5.9, -1.3)]]);
  const far = new THREE.InstancedMesh(geoFar, mFarola, mundo.farolas.length);
  const cl = CALLES.find(c => c.id === 'costanera').m;
  mundo.farolas.forEach((f, i) => {
    let b = cl[0]; for (const m of cl) if (Math.hypot(m.x - f.x, m.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z)) b = m;
    far.setMatrixAt(i, M4(f.x, 0, f.z, 0, Math.atan2(f.x - b.x, f.z - b.z), 0));
  });
  far.castShadow = true; scene.add(far);

  // Señales de la curva de la Aduana
  const tChev = lienzo(128, 128, (g, w, h) => { g.fillStyle = '#d62828'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(30, 18); g.lineTo(78, 64); g.lineTo(30, 110); g.lineTo(52, 110); g.lineTo(100, 64); g.lineTo(52, 18); g.fill(); });
  const tDist = t => lienzo(128, 128, (g, w, h) => { g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d62828'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#111'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 2); });
  const mMetal = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.7 });
  for (const s of SENALES) {
    const g = new THREE.Group();
    const tab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.05), [mMetal, mMetal, mMetal, mMetal, new THREE.MeshStandardMaterial({ map: s.tipo === 'cheuron' ? tChev : tDist(s.texto), roughness: 0.5 }), mMetal]);
    tab.position.y = 1.75; tab.castShadow = true; g.add(tab);
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), mMetal); poste.position.y = 0.55; g.add(poste);
    g.position.set(s.x, 0, s.z); g.rotation.y = s.h; scene.add(g);
  }

  // Arco de meta
  const mPilar = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4, metalness: 0.2 });
  for (const p of PILARES_META) { const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.1, 8, 16), mPilar); m.position.set(p.x, 4, p.z); m.castShadow = true; scene.add(m); }
  const tMeta = lienzo(1024, 128, (g) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5'; g.fillRect(i * 16, j * 16, 16, 16); } g.fillStyle = '#ff5a1f'; g.fillRect(352, 16, 320, 96); g.fillStyle = '#fff'; g.font = 'bold 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('META', 512, 66); });
  const mBanda = new THREE.MeshStandardMaterial({ map: tMeta, roughness: 0.6 });
  const banda = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, PILARES_META[1].z - PILARES_META[0].z), [mBanda, mBanda, mPilar, mPilar, mPilar, mPilar]);
  banda.position.set(META.x, 8, (PILARES_META[0].z + PILARES_META[1].z) / 2); banda.castShadow = true; scene.add(banda);

  // Faro del muelle y grúas portuarias
  const tFaro = lienzo(64, 256, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c1121f' : '#fdf0d5'; g.fillRect(0, i * 32, w, 32); } });
  const faro = new THREE.Mesh(new THREE.CylinderGeometry(FARO.r * 0.7, FARO.r, 20, 20), new THREE.MeshStandardMaterial({ map: tFaro, roughness: 0.6 }));
  faro.position.set(FARO.x, 10, FARO.z); faro.castShadow = true; scene.add(faro);
  const linterna = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe08a, emissiveIntensity: 3.0, roughness: 0.2 }));
  linterna.position.set(FARO.x, 21.1, FARO.z); scene.add(linterna);
  const cupula = new THREE.Mesh(new THREE.ConeGeometry(2, 1.6, 16), new THREE.MeshStandardMaterial({ color: 0x8a1c1c, roughness: 0.5 })); cupula.position.set(FARO.x, 23, FARO.z); scene.add(cupula);
  const mGrua = new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.6, metalness: 0.3 });
  for (const gx of [520, 548]) {
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 26, 0.8), mGrua); p.position.set(gx + dx, 13, 150 + dz); p.castShadow = true; scene.add(p); }
    const cab = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 9), mGrua); cab.position.set(gx, 28, 150); scene.add(cab);
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 72), mGrua); brazo.position.set(gx, 31, 168); brazo.castShadow = true; scene.add(brazo);
  }

  // ------------------------------------------------ efectos: marcas de neumático y humo
  const MAX_M = 1600;
  const marcas = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.55).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAX_M);
  marcas.count = 0; marcas.frustumCulled = false; scene.add(marcas);
  let nM = 0, ultimaMarca = [null, null];
  const tHumo = lienzo(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(235,235,235,.85)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const humo = [...Array(48)].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tHumo, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, vida: 0 }; });
  let iH = 0, tH = 0;

  function marcar(auto) {
    const fx = Math.sin(auto.h), fz = Math.cos(auto.h), rx = -fz, rz = fx;
    for (let k = 0; k < 2; k++) {
      const lat = k ? 0.96 : -0.96, x = auto.x - fx * 1.24 + rx * lat, z = auto.z - fz * 1.24 + rz * lat;
      const u = ultimaMarca[k];
      if (u && Math.hypot(u[0] - x, u[1] - z) < 0.45) continue;
      ultimaMarca[k] = [x, z];
      marcas.setMatrixAt(nM % MAX_M, M4(x, 0.09, z, 0, auto.h, 0)); nM++;
      marcas.count = Math.min(MAX_M, nM); marcas.instanceMatrix.needsUpdate = true;
    }
  }

  const _o = new THREE.Vector3();
  function actualizar(dt, auto, camera) {
    cielo.position.copy(camera.position);
    // El sol (y su caja de sombras) sigue al auto, ajustado a la rejilla de texeles.
    const paso = (2 * R) / sol.shadow.mapSize.x;
    _o.set(Math.round(auto.x / paso) * paso, 0, Math.round(auto.z / paso) * paso);
    sol.target.position.copy(_o); sol.position.copy(_o).addScaledVector(SOL_DIR, 180);
    tOlas.offset.x += dt * 0.004; tOlas.offset.y += dt * 0.0025;
    const v = auto.velocidad, frenazo = auto.frena > 0 && auto.vF > 9;
    if (auto.deriva || frenazo) marcar(auto); else ultimaMarca = [null, null];
    tH -= dt;
    if (auto.deriva && v > 8 && tH <= 0) {
      tH = 0.035;
      const fx = Math.sin(auto.h), fz = Math.cos(auto.h), h = humo[iH++ % humo.length], lado = iH % 2 ? 1 : -1;
      h.s.position.set(auto.x - fx * 1.4 - fz * lado, 0.4, auto.z - fz * 1.4 + fx * lado);
      h.vida = 1; h.s.visible = true;
    }
    for (const h of humo) {
      if (h.vida <= 0) continue;
      h.vida -= dt * 0.9; const e = 1 - h.vida;
      h.s.scale.setScalar(1 + e * 4); h.s.position.y += dt * 0.8; h.s.material.opacity = Math.max(0, h.vida) * 0.45;
      if (h.vida <= 0) h.s.visible = false;
    }
  }
  function limpiar() {
    nM = 0; marcas.count = 0; ultimaMarca = [null, null];
    for (const h of humo) { h.vida = 0; h.s.visible = false; }
  }

  // Lo que el sombreado de contacto (postproceso) debe ignorar.
  const sinAO = [cielo, marcas, ...humo.map(h => h.s)];
  return { scene, sol, actualizar, limpiar, sinAO };
}

// --------------------------------------------------------------- el kart
// Carrocería extruida desde un perfil lateral (morro en cuña, techo bajo),
// pintura con barniz y vidrios que reflejan el cielo.
function perfil(puntos) { const s = new THREE.Shape(); puntos.forEach(([u, v], i) => i ? s.lineTo(u, v) : s.moveTo(u, v)); s.closePath(); return s; }
function extruirLateral(puntos, ancho, bisel) {
  const g = new THREE.ExtrudeGeometry(perfil(puntos), { depth: ancho, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 3, curveSegments: 4 });
  g.rotateY(-Math.PI / 2); g.translate(ancho / 2, 0, 0); g.computeVertexNormals();
  return g;
}

export function crearKart(color = 0xff5a1f, fantasma = false) {
  const g = new THREE.Group(), carro = new THREE.Group(); g.add(carro);
  const op = fantasma ? { transparent: true, opacity: 0.36, depthWrite: false } : {};
  const pint = fantasma ? new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...op })
    : new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.55 });
  const negro = new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.7, ...op });
  const vidrio = new THREE.MeshStandardMaterial({ color: 0x0d1620, roughness: 0.04, metalness: 0.9, ...op });
  const cromo = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.18, metalness: 1, ...op });
  const add = (geo, mat, x = 0, y = 0, z = 0, padre = carro) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !fantasma; padre.add(m); return m; };

  add(extruirLateral([[-1.92, 0.3], [1.86, 0.3], [1.98, 0.44], [1.72, 0.66], [0.75, 0.8], [-1.35, 0.86], [-1.92, 0.8]], 1.72, 0.09), pint);
  add(extruirLateral([[-1.2, 0.84], [0.55, 0.8], [0.02, 1.24], [-0.95, 1.27], [-1.42, 0.9]], 1.42, 0.06), vidrio);
  add(extruirLateral([[-0.92, 1.25], [0.0, 1.22], [-0.1, 1.33], [-0.86, 1.34]], 1.36, 0.04), pint);
  add(new THREE.BoxGeometry(1.86, 0.16, 3.6), negro, 0, 0.3, 0);
  add(new THREE.BoxGeometry(2.0, 0.1, 0.5), negro, 0, 0.3, 1.86);
  add(new THREE.BoxGeometry(1.5, 0.12, 0.2), negro, 0, 0.36, -1.98);
  add(new THREE.BoxGeometry(1.86, 0.06, 0.42), negro, 0, 1.18, -1.72);
  for (const s of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.06, 0.34, 0.24), negro, s, 1.0, -1.72);
  for (const s of [-0.35, 0.35]) { const t = add(new THREE.CylinderGeometry(0.07, 0.07, 0.25, 10), cromo, s, 0.38, -2.03); t.rotation.x = Math.PI / 2; }
  if (!fantasma) {
    const faro = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d0, emissiveIntensity: 3.0, roughness: 0.1 });
    for (const s of [-0.62, 0.62]) { const f = add(new THREE.BoxGeometry(0.42, 0.1, 0.12), faro, s, 0.56, 1.88); f.rotation.x = -0.4; }
    for (const s of [-0.6, 0.6]) add(new THREE.BoxGeometry(0.62, 0.22, 0.04), negro, s, 0.66, -2.02); // carcasa negra: el piloto rojo resalta sobre la pintura
    g.userData.freno = [-0.6, 0.6].map(s => add(new THREE.BoxGeometry(0.5, 0.13, 0.05), new THREE.MeshStandardMaterial({ color: 0x300004, emissive: 0xff0a28, emissiveIntensity: 0.2 }), s, 0.66, -2.045));
    add(new THREE.BoxGeometry(0.5, 0.1, 0.04), negro, 0, 0.66, -2.025);
    const tNum = lienzo(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, 56, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', w / 2, h / 2 + 4); });
    const num = add(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: tNum, transparent: true, roughness: 0.4 }), 0, 1.385, -0.45);
    num.rotation.x = -Math.PI / 2; num.castShadow = false;
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.4), new THREE.MeshBasicMaterial({ map: lienzo(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, h / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.1; g.add(sombra);
  }
  const ruedas = [];
  const geoNeu = new THREE.CylinderGeometry(0.37, 0.37, 0.34, 20); geoNeu.rotateZ(Math.PI / 2);
  const geoLlanta = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 14); geoLlanta.rotateZ(Math.PI / 2);
  const geoRadio = new THREE.BoxGeometry(0.37, 0.05, 0.42);
  for (const [x, z, del] of [[-0.96, 1.24, 1], [0.96, 1.24, 1], [-0.96, -1.24, 0], [0.96, -1.24, 0]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.37, z); g.add(piv);
    const w = add(geoNeu, negro, 0, 0, 0, piv);
    add(geoLlanta, cromo, 0, 0, 0, w);
    for (let k = 0; k < 3; k++) { const rd = add(geoRadio, cromo, 0, 0, 0, w); rd.rotation.x = k * Math.PI / 3; }
    ruedas.push({ piv, w, del });
  }
  g.userData.ruedas = ruedas; g.userData.carro = carro;
  return g;
}

export function poseKart(g, auto, dt = 0.016) {
  g.position.set(auto.x, 0, auto.z);
  g.rotation.y = auto.h;
  for (const r of g.userData.ruedas) { r.w.rotation.x = auto.rueda; if (r.del) r.piv.rotation.y = -auto.giroR * 1.4; }
  // La carrocería se inclina en las curvas y cabecea al frenar o acelerar.
  const c = g.userData.carro, u = g.userData;
  const rollObj = Math.max(-0.07, Math.min(0.07, auto.yaw * auto.vF * 0.0035));
  const pitchObj = (auto.frena && auto.vF > 1 ? 0.035 : 0) - (auto.acelera && auto.vF < 20 ? 0.02 : 0);
  u.roll = (u.roll || 0) + (rollObj - (u.roll || 0)) * Math.min(1, dt * 8);
  u.pitch = (u.pitch || 0) + (pitchObj - (u.pitch || 0)) * Math.min(1, dt * 6);
  c.rotation.z = u.roll; c.rotation.x = u.pitch;
  if (u.freno) for (const f of u.freno) f.material.emissiveIntensity = auto.frena > 0 ? 1.1 : 0.2; // más fuerte, el tone mapping lo vuelve naranja
}
