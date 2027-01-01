// Dibujo del barrio con three.js r160. Todo es geometría simple hecha en
// código y texturas pintadas en canvas: nada se descarga aparte de three.js.
// Iluminación de tarde: sol bajo con sombras que siguen al auto, cielo con
// degradado y reflejos del cielo (PMREM) en vidrios, pintura y mar.
import * as THREE from 'three';
import { CALLES, PLAZAS, TIERRA, COSTA, META, SALIDA, PILARES_META, FARO, SENALES, MUROS, CAJONES, azar } from './mapa.js';
import { texturaRuido, conRuido } from './ruido.js';
import { superficieAdoquin, superficieBaldosas, superficieAsfalto, rugosidadAsfalto, superficieTablas, superficieCorteza, superficieNeumatico } from './relieve.js';
import { instalarSombras, conDispersion } from './luz.js';
import { cargarCielo, ALTURA_SOL, BRUMA } from './cielo.js';

// Mapas de una superficie listos para un material. Con `repeat` se clonan para que
// cada malla lleve su escala. La rugosidad del mapa es absoluta: el factor va en 1.
function mapasDe({ normal, rugosidad }, repeat = null) {
  const copia = t => { if (!repeat) return t; const c = t.clone(); c.needsUpdate = true; c.repeat.copy(repeat); return c; };
  const r = copia(rugosidad); // verde: rugosidad; rojo: oclusión
  return { normalMap: copia(normal), roughnessMap: r, aoMap: r, roughness: 1 };
}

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
// Mismo ángulo que el sol de la foto del cielo, para que las sombras cuadren con ella.
const SOL_DIR = new THREE.Vector3(-0.55, 0.785 * Math.tan(ALTURA_SOL * Math.PI / 180), -0.56).normalize();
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
  fragmentShader: `varying vec3 vDir; uniform vec3 uH; uniform vec3 uC; uniform vec3 uSol; uniform sampler2D uRuido; uniform float uT;
    float nube(vec2 p){ return texture2D(uRuido, p).r * 0.68 + texture2D(uRuido, p * 2.7 + 0.31).g * 0.32; }
    void main(){ vec3 d = normalize(vDir); float h = d.y;
      vec3 c = mix(uH, uC, pow(clamp(h,0.0,1.0), 0.42));
      c = mix(c, uH * vec3(0.78,0.8,0.82), smoothstep(0.0,-0.25,h));
      float s = max(dot(d, uSol), 0.0);
      c += vec3(1.0,0.86,0.62) * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.28);
      if (h > 0.01) { // nubes de ruido, proyectadas en un techo plano que se mueve despacio
        vec2 p = d.xz / (h + 0.16) * 0.13 + vec2(uT * 0.0012, uT * 0.0005);
        float n = nube(p), luz = clamp((n - nube(p + uSol.xz * 0.03)) * 3.0 + 0.62, 0.0, 1.0);
        float m = smoothstep(0.50, 0.70, n) * smoothstep(0.01, 0.16, h);
        c = mix(c, mix(uH * vec3(0.66, 0.70, 0.78), vec3(1.05, 1.0, 0.93), luz), m * 0.85);
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
function materialCielo(uRuido, uT) {
  return new THREE.ShaderMaterial({ ...GLSL_CIELO, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uH: { value: HORIZONTE }, uC: { value: CENIT }, uSol: { value: SOL_DIR }, uRuido, uT } });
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
// Con `relieve`, además, los marcos sobresalen, los vidrios quedan hundidos y
// parte de los edificios es de ladrillo: la pendiente de una función de altura
// inclina la normal, como un mapa de normales pero sin textura y a cualquier escala.
function materialEdificio(uRuido, relieve) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uRuido = uRuido;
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
        varying vec3 vWP; varying vec3 vON; varying float vAlto; varying float vSem; uniform sampler2D uRuido;
        float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float caja(float a, float lo, float hi){ return step(lo, a) * step(a, hi); }
        float gVid = 0.0;
        float sua(float a, float lo, float hi, float e){ return smoothstep(lo - e, lo + e, a) - smoothstep(hi - e, hi + e, a); }
        // Altura de la fachada en metros en el punto (u, y).
        float altura(float u, float y, float techo, float lad){
          float fu = fract(u / 3.1), fv = fract(y / 3.4);
          if (y < 3.9) return sua(y, 3.0, 3.7, 0.04) * 0.08 - sua(fu, 0.05, 0.95, 0.012) * sua(y, 0.45, 2.9, 0.04) * 0.12;
          float mk = sua(fu, 0.17, 0.83, 0.010) * sua(fv, 0.22, 0.90, 0.010) * techo;
          float h = mk * 0.06 - sua(fu, 0.22, 0.78, 0.012) * sua(fv, 0.28, 0.84, 0.011) * techo * 0.13 + (1.0 - smoothstep(0.04, 0.06, fv)) * 0.07;
          float fila = floor(y / 0.25), bu = fract(u / 0.62 + 0.5 * mod(fila, 2.0));
          return h + lad * (1.0 - mk) * sua(bu, 0.05, 0.95, 0.04) * sua(fract(y / 0.25), 0.11, 0.89, 0.09) * 0.022;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lado = step(abs(vON.y), 0.5);
        float u = abs(vON.x) > 0.5 ? vWP.z : vWP.x;
        float y = vWP.y;
        float fu = fract(u / 3.1), fv = fract(y / 3.4);
        float col = floor(u / 3.1), piso = floor(y / 3.4), sem = floor(vSem * 64.0 + 0.5);
        float bajo = step(y, 3.9);
        float techo = step(y, vAlto - 1.0);
        // Pintura gastada: manchas, chorretones verticales y humedad al pie, con ruido.
        vec2 pf = vec2(u, y) + sem * 7.3;
        float man = texture2D(uRuido, pf / 19.0).r, cho = texture2D(uRuido, vec2(pf.x / 5.0, pf.y / 70.0)).g, gra = texture2D(uRuido, pf / 2.6).a;
        vec3 base = diffuseColor.rgb * mix(0.80, 1.16, man) * mix(0.96, 1.04, gra);
        base *= 1.0 - 0.30 * smoothstep(0.52, 0.80, cho) * lado;
        float hum = lado * (1.0 - smoothstep(0.0, 2.6, y + (man - 0.5) * 3.0));
        base = mix(base, base * vec3(0.62, 0.62, 0.54), hum * 0.7);
        float cercaF = ${relieve ? '1.0 - smoothstep(35.0, 80.0, length(vViewPosition))' : '0.0'};
        float lad = lado * step(0.6, h21(vec2(sem, 3.0))) * step(3.9, y);
        if (lad * cercaF > 0.0) { // ladrillo: cada pieza de un tono, y la junta clara
          float fila = floor(y / 0.25), ub = u / 0.62 + 0.5 * mod(fila, 2.0);
          float pieza = sua(fract(ub), 0.05, 0.95, 0.03) * sua(fract(y / 0.25), 0.11, 0.89, 0.06);
          base *= mix(1.0, mix(1.10, 0.86 + 0.2 * h21(vec2(floor(ub), fila)), pieza), cercaF);
        }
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
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // Pintura: más lisa donde queda entera, mate donde se descascaró o hay humedad.
        roughnessFactor = clamp(mix(0.66, 0.96, smoothstep(0.35, 0.7, 1.0 - man)) + hum * 0.15, 0.0, 1.0);
        // Vidrio: casi espejo, con polvo en vetas y sucio hacia el borde de abajo.
        float polvo = smoothstep(0.45, 0.85, cho) * 0.16 + smoothstep(0.5, 0.8, gra) * 0.05 + (1.0 - smoothstep(0.28, 0.45, fv)) * (1.0 - bajo) * 0.12;
        roughnessFactor = mix(roughnessFactor, 0.05 + polvo, gVid);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.35, gVid);');
    // Oclusión: rincones de vidrios hundidos, contorno de marcos, bajo cornisas y
    // franjas, y pie de la pared. Solo apaga la luz del cielo, no la del sol.
    sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if (lado > 0.5) {
          float oc = 1.0 - 0.45 * exp(-y / 0.5);
          if (bajo > 0.5) {
            float dl = min(fu - 0.05, 0.95 - fu) * 3.1;
            oc *= 1.0 - esc * 0.6 * exp(-min(dl, (2.9 - y) * 0.6) / 0.16);
            oc *= 1.0 - (1.0 - esc) * step(y, 3.0) * 0.45 * exp(-(3.0 - y) / 0.2);
          } else {
            oc *= 1.0 - 0.5 * exp(-(1.0 - fv) * 3.4 / 0.22);
            vec2 dv = vec2(min(fu - 0.22, 0.78 - fu) * 3.1, (0.84 - fv) * 3.4 * 0.6);
            oc *= 1.0 - ven * 0.6 * exp(-min(dv.x, dv.y) / 0.14);
            vec2 df = max(vec2(abs(fu - 0.5) - 0.33, abs(fv - 0.56) - 0.34) * vec2(3.1, 3.4), 0.0);
            oc *= 1.0 - (1.0 - max(ven, marco)) * techo * 0.4 * exp(-length(df) / 0.13);
          }
          reflectedLight.indirectDiffuse *= oc;
          reflectedLight.indirectSpecular *= mix(1.0, oc, 0.8);
        }`);
    if (relieve) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // El paso crece con el tamaño del píxel: un bisel más fino que él parpadearía.
        float e = max(0.02, length(fwidth(vec2(u, y))));
        if (lado * cercaF > 0.0) {
          float h0 = altura(u, y, techo, lad);
          vec2 dh = clamp(vec2(altura(u + e, y, techo, lad) - h0, altura(u, y + e, techo, lad) - h0) / e, -1.6, 1.6) * (1.0 - gVid); // el vidrio es plano: el bisel es de la pared
          // Cada vidrio queda apenas torcido: así no reflejan todos lo mismo.
          dh += gVid * (vec2(h21(vec2(col, piso + sem)), h21(vec2(piso, col + sem))) - 0.5) * 0.05;
          dh *= cercaF;
          vec3 g3 = abs(vON.x) > 0.5 ? vec3(0.0, dh.y, dh.x) : vec3(dh.x, dh.y, 0.0);
          normal = normalize(normal - (viewMatrix * vec4(g3, 0.0)).xyz);
        }`);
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

  const uRuido = { value: texturaRuido(!alta) }, uT = { value: 0 };
  const fuerzaN = f => new THREE.Vector2(f, f);

  // Cielo y reflejos del entorno
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(820, 32, 16), materialCielo(uRuido, uT));
  cielo.renderOrder = -1; scene.add(cielo);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene(), cieloEnv = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), materialCielo(uRuido, uT)); env.add(cieloEnv);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: 0x8a8378 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -2; env.add(suelo);
  let entorno = pm.fromScene(env, 0.02);
  scene.environment = entorno.texture;
  // El cielo de ruido se ve mientras llega la foto, y se queda si no llega.
  const cieloListo = cargarCielo(alta, SOL_DIR).then(material => {
    for (const [m, tope] of [[cielo, 64], [cieloEnv, 5]]) { m.material.dispose(); m.material = material(tope); }
    const nuevo = pm.fromScene(env, 0.02);
    scene.environment = nuevo.texture; entorno.dispose(); entorno = nuevo;
    scene.fog.color.copy(BRUMA); scene.background.copy(BRUMA);
    return true;
  }).catch(e => { console.warn('Cielo HDRI no disponible; sigue el procedural.', e); return false; }).finally(() => pm.dispose());

  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x8a7a66, 0.9));
  const sol = new THREE.DirectionalLight(0xffe0b5, 2.8);
  sol.castShadow = true;
  const R = alta ? 70 : 50;
  Object.assign(sol.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 400 });
  sol.shadow.mapSize.set(alta ? 2048 : 1024, alta ? 2048 : 1024);
  sol.shadow.bias = -0.00015; // 6 cm: el filtro ya compensa la pendiente
  instalarSombras(alta, 2 * R);
  sol.shadow.normalBias = 0.04;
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
  conRuido(marMat, 'mar', uRuido);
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
  const tierra = new THREE.Mesh(new THREE.ShapeGeometry(forma), conRuido(new THREE.MeshStandardMaterial({ map: tAcera, ...mapasDe(superficieBaldosas(64, 64, aniso), tAcera.repeat), normalScale: fuerzaN(0.9) }), 'acera', uRuido));
  tierra.rotation.x = -Math.PI / 2; tierra.receiveShadow = true; scene.add(tierra);

  // Malecón y baranda
  const piedra = conRuido(new THREE.MeshStandardMaterial({ color: 0x938a7c, roughness: 0.95 }), 'acera', uRuido);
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
  const tAdoq = texturaCalle('adoquin', null, aniso), sAdoq = superficieAdoquin(aniso), sPlaza = superficieBaldosas(64, 32, aniso), sAsf = superficieAsfalto(aniso);
  const rAsf = { doble: rugosidadAsfalto(true), simple: rugosidadAsfalto(false) };
  for (const p of PLAZAS) {
    const t = (p.sup === 'adoquin' ? tAdoq : tPlaza).clone(); t.needsUpdate = true; t.anisotropy = aniso;
    t.repeat.set((p.x1 - p.x0) / 8, (p.z1 - p.z0) / 8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), conRuido(new THREE.MeshStandardMaterial({ map: t, ...mapasDe(p.sup === 'adoquin' ? sAdoq : sPlaza, t.repeat) }), p.sup === 'adoquin' ? 'adoquin' : 'acera', uRuido));
    m.rotation.x = -Math.PI / 2; m.position.set((p.x0 + p.x1) / 2, 0.012, (p.z0 + p.z1) / 2); m.receiveShadow = true; scene.add(m);
  }

  // Calles, bordillos y piano en las curvas cerradas
  const alturas = { callejon: 0.02, faro: 0.03, alta: 0.03, costanera: 0.04, avenida: 0.05 };
  const centrales = { avenida: '#f2c230', costanera: '#ffffff', faro: '#f2f2f2', alta: '#f2f2f2' };
  const mBordillo = conRuido(new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.85, side: THREE.DoubleSide }), 'acera', uRuido);
  for (const c of CALLES) {
    // El adoquín comparte cuadrícula con su textura; la gravilla se repite cada 3 m.
    const adoq = c.sup === 'adoquin', central = centrales[c.id] || '#fff', rep = new THREE.Vector2(c.ancho / 3, LARGO / 3);
    const copia = t => { const k = t.clone(); k.needsUpdate = true; k.repeat.copy(rep); return k; };
    const rel = adoq ? mapasDe(sAdoq) : { normalMap: copia(sAsf.normal), aoMap: copia(sAsf.oclusion), roughness: 1, roughnessMap: central === '#f2c230' ? rAsf.doble : rAsf.simple };
    const m = new THREE.Mesh(cinta(c.m, c.ancho, alturas[c.id]), conRuido(new THREE.MeshStandardMaterial({ map: texturaCalle(c.sup, central, aniso), ...rel, normalScale: fuerzaN(adoq ? 1 : 0.7) }), adoq ? 'adoquin' : 'asfalto', uRuido));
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
    cuerpos.push({ x: cx, z: cz, w, d, h: h1, y: 0, color, zona: l.zona });
    if (torre) cuerpos.push({ x: cx + (rr() - 0.5) * 2, z: cz + (rr() - 0.5) * 2, w: w * 0.66, d: d * 0.66, h: l.alto - h1 + 4, y: h1, color: new THREE.Color(color).multiplyScalar(0.92).getHex() });
  }
  for (const m of MUROS) cuerpos.push({ x: m.x, z: m.z, w: m.hx * 2, d: m.hz * 2, h: m.alto, y: 0, color: 0x9b5a3c });
  const edif = new THREE.InstancedMesh(geoCaja, materialEdificio(uRuido, alta), cuerpos.length);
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
  detalleFachadas(scene, cuerpos.filter(b => b.y === 0 && b.zona && b.zona !== 'aduana' && b.zona !== 'fondo'));
  autosEstacionados(scene, mundo.estacionados);
  vendedores(scene, mundo.puestos);

  // Puestos del mercado: mostrador, fruta, postes y toldo a rayas
  const tToldo = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a'].map(c => lienzo(64, 64, (g, w, h) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = c; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 8, h); }));
  const mMadera = conRuido(new THREE.MeshStandardMaterial({ color: 0x8a5a3b, ...mapasDe(superficieTablas(5)) }), 'madera', uRuido);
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
        fruta.setMatrixAt(nfr, M.makeTranslation(p.x - p.hx + 0.5 + a * (p.hx * 2 - 1) / 3 + (j % 4) * 0.33, 1.12 + (j > 3 ? 0.14 : 0), p.z - p.hz + 0.5 + (j > 3 ? 0.3 : 0))); // fruta al frente, hacia la avenida
        fruta.setColorAt(nfr++, col.setHex(fc));
      }
    }
  });
  fruta.count = nfr; scene.add(fruta);
  const geoToldo = new THREE.BoxGeometry(1, 0.08, 1);
  const toldo = (x, z, ancho, fondo, y, k) => {
    const m = new THREE.Mesh(geoToldo, conDispersion(new THREE.MeshStandardMaterial({ map: tToldo[k % tToldo.length], roughness: 0.8 }), 'lona'));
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
  const mCaja = new THREE.MeshStandardMaterial({ map: tCaja, ...mapasDe(superficieTablas(4)) });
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
  const mTronco = new THREE.MeshStandardMaterial({ color: 0x5b4636, ...mapasDe(superficieCorteza()) });
  const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 7), mTronco, Math.max(1, arb.length));
  const copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 1), conDispersion(conRuido(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true, shadowSide: THREE.FrontSide }), 'hoja', uRuido), 'copa'), Math.max(1, arb.length * 2));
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
  const pho = new THREE.InstancedMesh(geoPalmHojas, conDispersion(conRuido(new THREE.MeshStandardMaterial({ color: 0x4e8a3a, roughness: 0.8, side: THREE.DoubleSide }), 'hoja', uRuido), 'hoja'), Math.max(1, pal.length));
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
    uT.value += dt;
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
  // Todo lo que proyecta sombra también la recibe.
  scene.traverse(o => { if (o.castShadow && o.isMesh) o.receiveShadow = true; });

  return { scene, cieloListo, sol, actualizar, limpiar, sinAO };
}

// --------------------------------------------------------------- detalle del barrio
// Distancia desde un punto a la calzada más cercana (0 si está encima).
function aCalzada(x, z) {
  let d = 1e9;
  for (const c of CALLES) for (let i = 0; i < c.m.length; i += 2) d = Math.min(d, Math.hypot(c.m[i].x - x, c.m[i].z - z) - c.ancho / 2);
  return d;
}
const NOMBRES = ['PANADERÍA', 'FERRETERÍA', 'BAR', 'PESCADERÍA', 'FARMACIA', 'HOTEL'];

// Balcones, toldos de comercio y letreros de bandera en las fachadas que dan a
// una calle. Solo adorno: quedan sobre la acera, por encima del kart, y no chocan.
function detalleFachadas(scene, cuerpos) {
  const r = azar(99);
  const balc = [], tol = [], letr = NOMBRES.map(() => []);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const pose = (x, y, z, ang, sx = 1, sy = 1, sz = 1, rx = 0) => M.compose(v.set(x, y, z), q.setFromEuler(new THREE.Euler(rx, ang, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)).clone();
  for (const b of cuerpos) {
    const caras = [
      { nx: 1, nz: 0, fx: b.x + b.w / 2, fz: b.z, largo: b.d },
      { nx: -1, nz: 0, fx: b.x - b.w / 2, fz: b.z, largo: b.d },
      { nx: 0, nz: 1, fx: b.x, fz: b.z + b.d / 2, largo: b.w },
      { nx: 0, nz: -1, fx: b.x, fz: b.z - b.d / 2, largo: b.w },
    ];
    const conBalcon = b.h >= 7.5 && r() < 0.55, conToldo = r() < 0.6, colorToldo = Math.floor(r() * 5), letrero = r() < 0.4 ? Math.floor(r() * NOMBRES.length) : -1;
    for (const c of caras) {
      if (aCalzada(c.fx + c.nx * 6, c.fz + c.nz * 6) > 4) continue; // la cara no da a una calle
      const ang = Math.atan2(c.nx, c.nz); // eje local z = normal hacia la calle
      const tx = -c.nz, tz = c.nx;        // tangente a la fachada
      // La coordenada u del shader de fachadas: z en caras ±x, x en caras ±z.
      const u0 = (c.nx !== 0 ? c.fz : c.fx) - c.largo / 2, u1 = u0 + c.largo;
      const signo = c.nx !== 0 ? tz : tx; // cómo avanza u a lo largo de la tangente
      const enU = (u, sal, y) => [c.fx + c.nx * sal + tx * (u - (u0 + u1) / 2) * signo, y, c.fz + c.nz * sal + tz * (u - (u0 + u1) / 2) * signo];
      for (let col = Math.ceil(u0 / 3.1); (col + 1) * 3.1 <= u1; col++) {
        const u = (col + 0.5) * 3.1;
        if (u < u0 + 1.3 || u > u1 - 1.3) continue;
        if (conToldo) { const [x, y, z] = enU(u, 0.65, 3.15); tol.push({ m: pose(x, y, z, ang, 2.9, 1, 1.3, 0.32), c: colorToldo }); }
        if (conBalcon) for (let piso = 1; (piso + 1) * 3.4 < b.h - 0.8; piso++) {
          if (r() > 0.4) continue;
          const [x, y, z] = enU(u, 0.45, piso * 3.4 + 0.88);
          balc.push(pose(x, y, z, ang));
        }
      }
      if (letrero >= 0 && c.largo > 7) {
        const [x, y, z] = enU(u0 + 1.0, 0.75, 4.6);
        letr[letrero].push(pose(x, y, z, ang));
      }
    }
  }
  // Balcón: losa, baranda frontal y laterales, todo en una geometría.
  const geoBalc = unir([
    [new THREE.BoxGeometry(2.3, 0.14, 0.9), M4(0, 0, 0)],
    [new THREE.BoxGeometry(2.3, 0.06, 0.06), M4(0, 0.95, 0.42)],
    [new THREE.BoxGeometry(0.06, 0.95, 0.85), M4(-1.12, 0.48, 0)],
    [new THREE.BoxGeometry(0.06, 0.95, 0.85), M4(1.12, 0.48, 0)],
    ...[-0.8, -0.4, 0, 0.4, 0.8].map(x => [new THREE.BoxGeometry(0.03, 0.9, 0.03), M4(x, 0.48, 0.42)]),
  ]);
  const mb = new THREE.InstancedMesh(geoBalc, new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.6, metalness: 0.3 }), Math.max(1, balc.length));
  mb.count = balc.length; balc.forEach((m, i) => mb.setMatrixAt(i, m));
  mb.castShadow = true; scene.add(mb);
  // Toldos de comercio: rayas blancas por textura, color por instancia.
  const tRayas = lienzo(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4efe4'; for (let i = 0; i < 4; i++) g.fillRect(i * 16 + 8, 0, 8, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 6, w, 6); });
  const COL_TOLDO = [0x2a9d8f, 0xc1272d, 0x1d4e89, 0x2d6a4f, 0xe76f51];
  const mt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), conDispersion(new THREE.MeshStandardMaterial({ map: tRayas, roughness: 0.85 }), 'lona'), Math.max(1, tol.length));
  mt.count = tol.length; const col = new THREE.Color();
  tol.forEach((t, i) => { mt.setMatrixAt(i, t.m); mt.setColorAt(i, col.setHex(COL_TOLDO[t.c])); });
  mt.castShadow = true; scene.add(mt);
  // Letreros de bandera: una malla por nombre, con el texto en ambas caras.
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.5, metalness: 0.6 });
  const geoLet = new THREE.BoxGeometry(0.08, 0.7, 1.3); geoLet.translate(0, 0, 0.15);
  const geoBrazo = new THREE.BoxGeometry(0.05, 0.05, 1.5); geoBrazo.translate(0, 0.42, 0);
  NOMBRES.forEach((n, k) => {
    if (!letr[k].length) return;
    const fondo = ['#f4e3c1', '#1d3557', '#c1272d', '#2a9d8f', '#2d6a4f', '#3d2b1f'][k], tinta = k === 0 ? '#5a2e0e' : '#ffffff';
    const tx = lienzo(256, 128, (g, w, h) => { g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.strokeStyle = tinta; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${n.length > 6 ? 34 : 52}px sans-serif`; g.fillText(n, w / 2, h / 2 + 2); });
    tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
    const cara = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 });
    const ml = new THREE.InstancedMesh(geoLet, [cara, cara, metal, metal, metal, metal], letr[k].length);
    const mbz = new THREE.InstancedMesh(geoBrazo, metal, letr[k].length);
    letr[k].forEach((m, i) => { ml.setMatrixAt(i, m); mbz.setMatrixAt(i, m); });
    ml.castShadow = true; scene.add(ml, mbz);
  });
  // Cables de un lado a otro de las calles angostas, con su comba.
  const caja = b => [b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, b.h];
  const cajas = cuerpos.map(caja);
  const rayo = (x, z, dx, dz) => {
    let mejor = null;
    for (const [x0, z0, x1, z1, h] of cajas) for (let t = 0.5; t < 16; t += 0.5) {
      const px = x + dx * t, pz = z + dz * t;
      if (px > x0 && px < x1 && pz > z0 && pz < z1) { if (!mejor || t < mejor.t) mejor = { t, x: px, z: pz, h }; break; }
    }
    return mejor;
  };
  const pts = [];
  for (const id of ['callejon', 'alta', 'faro']) {
    const c = CALLES.find(k => k.id === id);
    for (let i = 6; i < c.m.length - 6; i += 9) {
      const m = c.m[i], a = rayo(m.x, m.z, -m.fz, m.fx), b = rayo(m.x, m.z, m.fz, -m.fx);
      if (!a || !b) continue;
      const y = Math.min(a.h, b.h, 9) - 1.2 - r() * 1.5;
      if (y < 5.2) continue;
      const N = 10;
      for (let k = 0; k < N; k++) for (const t of [k / N, (k + 1) / N]) pts.push(a.x + (b.x - a.x) * t, y - Math.sin(Math.PI * t) * 0.7, a.z + (b.z - a.z) * t);
    }
  }
  const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(gc, new THREE.LineBasicMaterial({ color: 0x222222 })));
}

// Autos estacionados: carrocería con color por instancia, vidrios y ruedas.
function autosEstacionados(scene, lista) {
  if (!lista.length) return;
  const COL = [0xd8d8d8, 0x1d3557, 0xa4161a, 0x2b2d42, 0xf1c453, 0x52796f, 0x8d99ae, 0xe9ecef];
  const geoCuerpo = unir([
    [new THREE.BoxGeometry(1.8, 0.62, 4.2), M4(0, 0.62, 0)],
    [new THREE.BoxGeometry(1.5, 0.08, 2.0), M4(0, 1.47, -0.15)],
  ]);
  const geoVidrio = new THREE.BoxGeometry(1.62, 0.52, 2.2); geoVidrio.translate(0, 1.18, -0.15);
  const geoRuedas = unir([[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]].map(([x, z]) => [new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14), M4(x, 0.34, z, 0, 0, Math.PI / 2)]));
  const geoFaros = unir([-0.6, 0.6].flatMap(x => [[new THREE.BoxGeometry(0.4, 0.14, 0.04), M4(x, 0.72, 2.11)], [new THREE.BoxGeometry(0.36, 0.12, 0.04), M4(x, 0.74, -2.11)]]));
  const n = lista.length;
  const cuerpo = new THREE.InstancedMesh(geoCuerpo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 }), n);
  const vidrio = new THREE.InstancedMesh(geoVidrio, new THREE.MeshStandardMaterial({ color: 0x2a3a48, roughness: 0.08, metalness: 0.6 }), n);
  const ruedas = new THREE.InstancedMesh(geoRuedas, new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }), n);
  const faros = new THREE.InstancedMesh(geoFaros, new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.3 }), n);
  const c = new THREE.Color();
  lista.forEach((e, i) => {
    const m = M4(e.x, 0, e.z, 0, e.h, 0);
    for (const im of [cuerpo, vidrio, ruedas, faros]) im.setMatrixAt(i, m);
    cuerpo.setColorAt(i, c.setHex(COL[e.color % COL.length]));
  });
  for (const im of [cuerpo, vidrio, ruedas]) im.castShadow = true;
  scene.add(cuerpo, vidrio, ruedas, faros);
}

// Vendedores detrás de los mostradores del mercado. Están dentro de la caja de
// choque del mostrador, así que no hace falta otra colisión.
function vendedores(scene, puestos) {
  const r = azar(31), gente = puestos.filter(() => r() < 0.6);
  if (!gente.length) return;
  const ROPA = [0x264653, 0xe76f51, 0x2a9d8f, 0xf4a261, 0x6d597a, 0xb56576, 0x355070];
  const PIEL = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const torso = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.27, 0.95, 10), new THREE.MeshStandardMaterial({ roughness: 0.85 }), gente.length);
  const cabeza = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 8), conDispersion(new THREE.MeshStandardMaterial({ roughness: 0.7 }), 'piel'), gente.length);
  const piernas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.18, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.9 }), gente.length);
  const c = new THREE.Color();
  gente.forEach((p, i) => {
    const x = p.x + (r() - 0.5) * p.hx, z = p.z + p.hz - 0.55;
    piernas.setMatrixAt(i, M4(x, 0.4, z)); torso.setMatrixAt(i, M4(x, 1.27, z)); cabeza.setMatrixAt(i, M4(x, 1.95, z));
    torso.setColorAt(i, c.setHex(ROPA[i % ROPA.length])); cabeza.setColorAt(i, c.setHex(PIEL[Math.floor(r() * PIEL.length)]));
  });
  torso.castShadow = cabeza.castShadow = true;
  scene.add(piernas, torso, cabeza);
}

// --------------------------------------------------------------- el kart
// Carrocería suave hecha en código: una "piel" que recorre el auto de atrás
// hacia adelante, con secciones redondeadas (superelipses) cuyo ancho y alto
// salen de perfiles de control. Así hay curvas reales sin un modelo externo.
function curva(puntos) {
  return z => {
    if (z <= puntos[0][0]) return puntos[0][1];
    for (let i = 1; i < puntos.length; i++) {
      const [z0, v0] = puntos[i - 1], [z1, v1] = puntos[i];
      if (z <= z1) { const t = (z - z0) / (z1 - z0), s = t * t * (3 - 2 * t); return v0 + (v1 - v0) * s; }
    }
    return puntos[puntos.length - 1][1];
  };
}
const se = (c, n) => Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
// anillo(t, a) → [x, y, z] para t∈[0,1] a lo largo y a∈[0,2π) alrededor.
function piel(N, M, anillo) {
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) pos.push(...anillo(i / N, j / M * Math.PI * 2));
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M;
    idx.push(a, b, c, b, d, c); // caras hacia fuera
  }
  for (const [i, sentido] of [[0, 1], [N, -1]]) { // tapas
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < M; j++) { cx += pos[(i * M + j) * 3]; cy += pos[(i * M + j) * 3 + 1]; cz += pos[(i * M + j) * 3 + 2]; }
    const k = pos.length / 3; pos.push(cx / M, cy / M, cz / M);
    for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; if (sentido > 0) idx.push(k, b, a); else idx.push(k, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Parte los triángulos de una geometría en dos grupos de material según su normal.
function agrupar(g, esA) {
  const idx = g.index.array, p = g.attributes.position, A = [], B = [];
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), n = new THREE.Vector3();
  for (let k = 0; k < idx.length; k += 3) {
    v0.fromBufferAttribute(p, idx[k]); v1.fromBufferAttribute(p, idx[k + 1]); v2.fromBufferAttribute(p, idx[k + 2]);
    n.subVectors(v2, v1).cross(v0.clone().sub(v1)).normalize();
    (esA(n, v0) ? A : B).push(idx[k], idx[k + 1], idx[k + 2]);
  }
  g.setIndex([...A, ...B]); g.clearGroups(); g.addGroup(0, A.length, 0); g.addGroup(A.length, B.length, 1);
  return g;
}

const Z0 = -2.02, Z1 = 2.04;
const TECHO_CAB = curva([[-1.32, 0.8], [-1.02, 1.26], [-0.25, 1.33], [0.05, 1.29], [0.62, 0.8]]);
function geoCarroceria() {
  const alto = curva([[Z0, 0.8], [-1.6, 0.84], [-1.2, 0.86], [0.6, 0.8], [1.3, 0.7], [Z1, 0.52]]);
  const bajo = curva([[Z0, 0.36], [-1.75, 0.29], [1.7, 0.29], [Z1, 0.36]]);
  const ancho = curva([[Z0, 0.8], [-1.35, 0.87], [0, 0.83], [1.3, 0.87], [Z1, 0.76]]);
  return piel(60, 32, (t, a) => {
    const z = Z0 + (Z1 - Z0) * t;
    // Cola casi recta (tipo Kamm) y morro redondeado.
    const dA = Math.max(0, 0.12 - (z - Z0)) / 0.12, dD = Math.max(0, 0.45 - (Z1 - z)) / 0.45;
    const f = Math.sqrt(Math.max(0.0, 1 - Math.max(dA, dD) ** 2));
    const yc = (alto(z) + bajo(z)) / 2, hh = (alto(z) - bajo(z)) / 2;
    return [ancho(z) * f * se(Math.cos(a), 3.0), yc + hh * Math.max(f, 0.15) * se(Math.sin(a), Math.sin(a) > 0 ? 2.6 : 4), z];
  });
}
function geoCabina() {
  const YB = 0.74;
  return agrupar(piel(40, 28, (t, a) => {
    const z = -1.32 + (0.62 + 1.32) * t, top = TECHO_CAB(z);
    const s = 0.5 + 0.5 * se(Math.sin(a), 4), y = YB + (top - YB) * s;
    return [(0.74 + (0.57 - 0.74) * s) * se(Math.cos(a), 4), y, z];
  }), n => Math.abs(n.y) > 0.82); // grupo 0: techo pintado; grupo 1: vidrio
}
function geoNeumatico() {
  const p = [[0.25, -0.17], [0.33, -0.17], [0.362, -0.145], [0.375, -0.09], [0.375, 0.09], [0.362, 0.145], [0.33, 0.17], [0.25, 0.17]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(p, 28); g.rotateZ(Math.PI / 2);
  return g;
}

export function crearKart(color = 0xff5a1f, fantasma = false) {
  const g = new THREE.Group(), carro = new THREE.Group(); g.add(carro);
  const op = fantasma ? { transparent: true, opacity: 0.36, depthWrite: false } : {};
  const pint = fantasma ? new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...op })
    : new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 0.6 });
  const negro = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.6, ...op });
  const goma = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, ...mapasDe(superficieNeumatico()), ...op });
  const vidrio = new THREE.MeshStandardMaterial({ color: 0x0f1a24, roughness: 0.03, metalness: 0.7, transparent: true, opacity: fantasma ? 0.3 : 0.78, depthWrite: false });
  const llanta = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.25, metalness: 0.95, ...op });
  const cromo = new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 0.15, metalness: 1, ...op });
  const add = (geo, mat, x = 0, y = 0, z = 0, padre = carro) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !fantasma; padre.add(m); return m; };

  add(geoCarroceria(), pint);
  const cab = add(geoCabina(), [pint, vidrio]); cab.renderOrder = 1;
  // Arcos de rueda (pintados) y bajos negros
  const geoArco = new THREE.TorusGeometry(0.45, 0.065, 8, 24, Math.PI); geoArco.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) for (const z of [-1.24, 1.24]) add(geoArco, pint, sx * 0.93, 0.37, z);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.13, 1.6), negro, sx * 0.86, 0.33, 0);
  add(new THREE.BoxGeometry(1.45, 0.04, 0.2), negro, 0, 0.3, 1.93);          // labio delantero
  add(new THREE.BoxGeometry(0.86, 0.13, 0.1), negro, 0, 0.42, 1.98);          // toma de aire
  add(new THREE.BoxGeometry(1.5, 0.12, 0.22), negro, 0, 0.38, -1.97);         // difusor
  // Alerón trasero sobre dos soportes
  add(new THREE.BoxGeometry(1.8, 0.05, 0.4), pint, 0, 1.17, -1.74).rotation.x = 0.08;
  for (const s of [-0.9, 0.9]) add(new THREE.BoxGeometry(0.04, 0.22, 0.46), negro, s, 1.13, -1.74);
  for (const s of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.05, 0.32, 0.18), negro, s, 1.0, -1.76);
  // Escapes
  for (const s of [-0.38, 0.38]) { const t = add(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 14, 1, true), cromo, s, 0.39, -2.0); t.rotation.x = Math.PI / 2; }
  // Retrovisores
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.3, 0.03, 0.04), negro, s * 0.72, 0.94, 0.4);
    add(new THREE.BoxGeometry(0.15, 0.1, 0.1), pint, s * 0.88, 0.96, 0.4);
  }
  // Piloto con casco (se ve a través del vidrio tintado)
  const casco = new THREE.MeshStandardMaterial({ color: 0xf3f3f3, roughness: 0.3, ...op });
  add(new THREE.SphereGeometry(0.17, 16, 12), casco, -0.28, 1.06, -0.42);
  add(new THREE.BoxGeometry(0.22, 0.07, 0.06), negro, -0.28, 1.07, -0.29);
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.8, ...op }), -0.28, 0.8, -0.5);
  const volante = add(new THREE.TorusGeometry(0.14, 0.02, 6, 16), negro, -0.28, 0.92, -0.08); volante.rotation.x = -0.5;

  if (!fantasma) {
    const faro = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d0, emissiveIntensity: 3.0, roughness: 0.1 });
    for (const s of [-0.56, 0.56]) { const f = add(new THREE.SphereGeometry(1, 16, 8), faro, s, 0.6, 1.74); f.scale.set(0.2, 0.06, 0.12); f.rotation.x = -0.35; }
    for (const s of [-0.58, 0.58]) add(new THREE.BoxGeometry(0.6, 0.17, 0.05), negro, s, 0.66, -1.99); // carcasa negra: el piloto rojo resalta sobre la pintura
    g.userData.freno = [-0.58, 0.58].map(s => add(new THREE.BoxGeometry(0.5, 0.09, 0.05), new THREE.MeshStandardMaterial({ color: 0x300004, emissive: 0xff0a28, emissiveIntensity: 0.2 }), s, 0.66, -2.01));
    const tNum = lienzo(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, 56, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', w / 2, h / 2 + 4); });
    const num = add(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: tNum, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), 0, TECHO_CAB(-0.55) + 0.004, -0.55);
    num.rotation.x = -Math.PI / 2; num.castShadow = false;
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.4), new THREE.MeshBasicMaterial({ map: lienzo(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, h / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.1; g.add(sombra);
  }
  // Ruedas: neumático torneado, llanta de cinco radios y pinza de freno roja (no gira).
  const ruedas = [];
  const geoNeu = geoNeumatico();
  const geoTambor = new THREE.CylinderGeometry(0.25, 0.25, 0.3, 20); geoTambor.rotateZ(Math.PI / 2);
  const geoRadio = new THREE.BoxGeometry(0.035, 0.05, 0.2); geoRadio.translate(0, 0, 0.135); // un brazo desde el cubo
  const geoCubo = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10); geoCubo.rotateZ(Math.PI / 2);
  const pinza = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.4, ...op });
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.5, metalness: 0.6, ...op });
  for (const [x, z, del] of [[-0.96, 1.24, 1], [0.96, 1.24, 1], [-0.96, -1.24, 0], [0.96, -1.24, 0]]) {
    const lado = Math.sign(x);
    const piv = new THREE.Group(); piv.position.set(x, 0.37, z); g.add(piv);
    add(new THREE.BoxGeometry(0.06, 0.14, 0.18), pinza, lado * 0.05, 0.13, -0.1, piv);
    const w = add(geoNeu, goma, 0, 0, 0, piv);
    add(geoTambor, oscuro, 0, 0, 0, w);
    add(geoCubo, cromo, lado * 0.16, 0, 0, w);
    for (let k = 0; k < 5; k++) { const rd = add(geoRadio, llanta, lado * 0.155, 0, 0, w); rd.rotation.x = k * Math.PI * 2 / 5; }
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
