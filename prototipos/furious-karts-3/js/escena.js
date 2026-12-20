// Dibujo del barrio con three.js. Solo geometría simple y texturas hechas en
// canvas: nada se descarga aparte de three.js (copia local en vendor/).
import * as THREE from 'three';
import { CALLES, PLAZAS, TIERRA, COSTA, META, SALIDA, PILARES_META, FARO, SENALES, MUROS, CAJONES, azar } from './mapa.js';

const COLOR_ZONA = {
  avenida: [0x7d8aa6, 0xc9b79c, 0x9aa7b5, 0xe0d5c1, 0x6f7d8f],
  costanera: [0xf2c14e, 0x5fb3b3, 0xe76f51, 0xf4f1de, 0x81b29a, 0xef8fa0],
  mercado: [0xc7643f, 0xd99a5b, 0xb85c38, 0xe0b483],
  callejon: [0xc7643f, 0xd99a5b, 0xb85c38],
  faro: [0xbfc7c9, 0xd6cdb8, 0x9fb1ad],
  alta: [0xbfc7c9, 0xd6cdb8, 0xa9a39a],
  ciudad: [0xb5aea3, 0xc8c2b6, 0x9d9a94],
  fondo: [0x8c939c, 0x9fa6ae, 0x7c838c],
  aduana: [0x9c8f7d],
};

function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function ruido(g, w, h, base, var_, n = 4000, seed = 5) {
  const r = azar(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (r() - 0.5) * var_; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v)})`; g.fillRect(r() * w, r() * h, 2, 2); }
}

// Texturas de calzada: u cruza la calle (0–1), v la recorre (se repite cada LARGO m).
const LARGO = 12;
function texturaCalle(sup, central) {
  return lienzo(256, 512, (g, w, h) => {
    if (sup === 'adoquin') {
      ruido(g, w, h, '#8a6a52', 0.18, 2000, 9);
      g.strokeStyle = 'rgba(40,25,15,.45)'; g.lineWidth = 3;
      for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 21; x < w; x += 42) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
      return;
    }
    ruido(g, w, h, sup === 'costanera' ? '#5f6870' : '#4a4d52', 0.12, 5000, 3);
    g.fillStyle = '#e8e8e8';
    g.fillRect(8, 0, 7, h); g.fillRect(w - 15, 0, 7, h);
    g.fillStyle = central;
    g.fillRect(w / 2 - 4, 0, 8, h * 0.55);
  });
}

function cinta(m, ancho, y, i0 = 0, i1 = m.length - 1, desplaz = 0) {
  const pos = [], uv = [], idx = [];
  for (let i = i0; i <= i1; i++) {
    const p = m[i], rx = -p.fz, rz = p.fx;
    for (const lado of [-1, 1]) {
      const o = desplaz + lado * ancho / 2;
      pos.push(p.x + rx * o, y, p.z + rz * o);
      uv.push(lado < 0 ? 0 : 1, p.s / LARGO);
    }
    if (i > i0) { const k = (i - i0) * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// Ventanas procedurales sobre cajas instanciadas (sin texturas que se estiren).
function materialEdificio() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vON;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWP = (modelMatrix * wp4).xyz; vON = objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vON;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lado = step(abs(vON.y), 0.5);
        float u = abs(vON.x) > 0.5 ? vWP.z : vWP.x;
        float fu = fract(u / 3.0), fv = fract(vWP.y / 3.3);
        float ven = lado * step(0.22, fu) * step(fu, 0.78) * step(0.32, fv) * step(fv, 0.86) * step(2.6, vWP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.25, 0.33), ven * 0.8);
        diffuseColor.rgb *= mix(1.0, 0.72, step(0.5, vON.y));
        diffuseColor.rgb *= mix(0.82, 1.0, smoothstep(0.0, 3.0, vWP.y));`);
  };
  return m;
}

export function crearEscena(renderer, mundo) {
  const scene = new THREE.Scene();
  const cielo = new THREE.Color(0xa8d4ee);
  scene.background = cielo;
  scene.fog = new THREE.Fog(cielo, 140, 560);
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x77705f, 1.25));
  const sol = new THREE.DirectionalLight(0xfff0d8, 1.7); sol.position.set(-120, 200, -80); scene.add(sol);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Mar y tierra
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: 0x2f74a3 }));
  mar.rotation.x = -Math.PI / 2; mar.position.set(220, -1.2, 50); scene.add(mar);
  const forma = new THREE.Shape(TIERRA.map(([x, z]) => new THREE.Vector2(x, -z)));
  const tAcera = lienzo(256, 256, (g, w, h) => { ruido(g, w, h, '#b9b3a6', 0.1, 1500, 11); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  tAcera.repeat.set(1 / 4, 1 / 4); tAcera.anisotropy = aniso;
  const tierra = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshLambertMaterial({ map: tAcera }));
  tierra.rotation.x = -Math.PI / 2; scene.add(tierra);
  // Muro del malecón (cara hacia el mar)
  const malecon = new THREE.MeshLambertMaterial({ color: 0x8d8579 });
  for (const [a, b] of COSTA) {
    const [x0, z0] = TIERRA[a], [x1, z1] = TIERRA[b], L = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 1.4, 0.6), malecon);
    m.position.set((x0 + x1) / 2, -0.55, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); scene.add(m);
    const riel = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 0.08), new THREE.MeshLambertMaterial({ color: 0x2b6cb0 }));
    riel.position.set((x0 + x1) / 2, 1.05, (z0 + z1) / 2); riel.rotation.y = m.rotation.y; scene.add(riel);
  }
  const postes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), new THREE.MeshLambertMaterial({ color: 0x2b6cb0 }), mundo.baranda.length);
  const M = new THREE.Matrix4();
  mundo.baranda.forEach(([x, z], i) => postes.setMatrixAt(i, M.makeTranslation(x, 0.55, z)));
  scene.add(postes);

  // Plazas
  const tPlaza = lienzo(256, 256, (g, w, h) => { ruido(g, w, h, '#cfc6b4', 0.1, 1500, 21); g.strokeStyle = 'rgba(90,70,50,.25)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  tPlaza.anisotropy = aniso;
  const tAdoq = texturaCalle('adoquin'); tAdoq.anisotropy = aniso;
  for (const p of PLAZAS) {
    const t = (p.sup === 'adoquin' ? tAdoq : tPlaza).clone(); t.needsUpdate = true; t.repeat.set((p.x1 - p.x0) / 8, (p.z1 - p.z0) / 8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set((p.x0 + p.x1) / 2, 0.012, (p.z0 + p.z1) / 2); scene.add(m);
  }

  // Calles: cada una a una altura un poco distinta para que los cruces no parpadeen.
  const alturas = { callejon: 0.02, faro: 0.03, alta: 0.03, costanera: 0.04, avenida: 0.05 };
  const centrales = { avenida: '#f2c230', costanera: '#ffffff', faro: '#f2f2f2', alta: '#f2f2f2' };
  for (const c of CALLES) {
    const t = texturaCalle(c.sup, centrales[c.id] || '#fff'); t.anisotropy = aniso;
    scene.add(new THREE.Mesh(cinta(c.m, c.ancho, alturas[c.id]), new THREE.MeshLambertMaterial({ map: t })));
  }
  // Bordillos rojos y blancos en las curvas cerradas: dicen cuánto frenar sin decir por dónde ir.
  const tBord = lienzo(64, 128, (g, w, h) => { g.fillStyle = '#d62828'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, w, h / 2); });
  const mBord = new THREE.MeshLambertMaterial({ map: tBord });
  for (const c of CALLES) {
    if (c.id === 'callejon') continue;
    let i0 = -1;
    for (let i = 0; i <= c.m.length; i++) {
      const curva = i < c.m.length && c.m[i].k > 1 / 32;
      if (curva && i0 < 0) i0 = i;
      if (!curva && i0 >= 0) {
        for (const lado of [-1, 1]) scene.add(new THREE.Mesh(cinta(c.m, 0.9, 0.07, i0, i - 1, lado * (c.ancho / 2 - 0.45)), mBord));
        i0 = -1;
      }
    }
  }
  // Línea de salida y de meta (a cuadros)
  const tCuadros = lienzo(128, 128, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5'; g.fillRect(i * 16, j * 16, 16, 16); } });
  const linea = (x, z0, z1) => {
    const t = tCuadros.clone(); t.needsUpdate = true; t.repeat.set(1, (z1 - z0) / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, z1 - z0), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, (z0 + z1) / 2); scene.add(m);
  };
  linea(0, -6.5, 6.5); linea(META.x, META.z0, META.z1);
  // Casillas de salida
  const mCas = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const dz of [-1.5, 1.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.2), mCas); m.rotation.x = -Math.PI / 2; m.position.set(SALIDA.x - 0.2, 0.08, dz); scene.add(m); }

  // Edificios (una sola malla instanciada)
  const geoCaja = new THREE.BoxGeometry(1, 1, 1); geoCaja.translate(0, 0.5, 0);
  const edif = new THREE.InstancedMesh(geoCaja, materialEdificio(), mundo.lotes.length + MUROS.length);
  const col = new THREE.Color();
  mundo.lotes.forEach((l, i) => {
    const pal = COLOR_ZONA[l.zona] || COLOR_ZONA.ciudad;
    M.makeScale(l.x1 - l.x0 - 0.7, l.alto, l.z1 - l.z0 - 0.7).setPosition((l.x0 + l.x1) / 2, 0, (l.z0 + l.z1) / 2);
    edif.setMatrixAt(i, M); edif.setColorAt(i, col.setHex(pal[Math.floor(l.tono * pal.length)]));
  });
  MUROS.forEach((m, k) => {
    const i = mundo.lotes.length + k;
    M.makeScale(m.hx * 2, m.alto, m.hz * 2).setPosition(m.x, 0, m.z);
    edif.setMatrixAt(i, M); edif.setColorAt(i, col.setHex(0x9b5a3c));
  });
  scene.add(edif);

  // Puestos del mercado: mostrador, postes y toldo a rayas
  const tToldo = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a'].map(c => lienzo(64, 64, (g, w, h) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = c; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 8, h); }));
  const mostr = new THREE.InstancedMesh(geoCaja, new THREE.MeshLambertMaterial({ color: 0x8a5a3b }), mundo.puestos.length);
  mundo.puestos.forEach((p, i) => mostr.setMatrixAt(i, M.makeScale(p.hx * 2, 1.1, p.hz * 2).setPosition(p.x, 0, p.z)));
  scene.add(mostr);
  const geoToldo = new THREE.BoxGeometry(1, 0.12, 1);
  const toldo = (x, z, ancho, fondo, y, k) => {
    const m = new THREE.Mesh(geoToldo, new THREE.MeshLambertMaterial({ map: tToldo[k % tToldo.length] }));
    m.scale.set(ancho, 1, fondo); m.position.set(x, y, z); m.rotation.x = -0.18; scene.add(m);
  };
  mundo.puestos.forEach((p, i) => toldo(p.x, p.z - 0.6, p.hx * 2 + 0.4, p.hz * 2 + 1.6, 2.7, i));
  // Toldos continuos sobre la boca del callejón (por encima del auto y la cámara)
  for (let x = 150.3; x < 180; x += 5.8) toldo(x + 2.9, 10, 5.8, 5.6, 4.3, Math.floor(x));
  const mPoste = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
  const postesP = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 2.7, 0.12), mPoste, mundo.puestos.length * 2 + 12);
  let np = 0;
  mundo.puestos.forEach(p => { for (const s of [-1, 1]) postesP.setMatrixAt(np++, M.makeTranslation(p.x + s * p.hx, 1.35, p.z - p.hz - 1.2)); });
  postesP.count = np; scene.add(postesP);

  // Cajones del callejón (pilas de cajas de fruta)
  const mCaja = new THREE.MeshLambertMaterial({ color: 0xb07d43 });
  const r = azar(3);
  for (const c of CAJONES) for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), mCaja);
    m.position.set(c.x + (r() - 0.5) * 0.8, 0.3 + (k === 2 ? 0.6 : 0), c.z + (r() - 0.5) * 0.8); m.rotation.y = r() * 3; scene.add(m);
  }
  // Guirnaldas de luces sobre el callejón: se ven desde la avenida si uno mira.
  const mFoco = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const cal = CALLES.find(c => c.id === 'callejon').m;
  const focos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 4), mFoco, cal.length);
  let nf = 0;
  for (let i = 4; i < cal.length - 4; i += 2) focos.setMatrixAt(nf++, M.makeTranslation(cal[i].x, 4.6 + Math.sin(i * 0.7) * 0.25, cal[i].z));
  focos.count = nf; scene.add(focos);

  // Farolas de la costanera
  const far = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 6, 6), new THREE.MeshLambertMaterial({ color: 0x33414d }), mundo.farolas.length);
  const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.3, 0.9), new THREE.MeshBasicMaterial({ color: 0xfff4cc }), mundo.farolas.length);
  mundo.farolas.forEach((f, i) => { far.setMatrixAt(i, M.makeTranslation(f.x, 3, f.z)); cab.setMatrixAt(i, M.makeTranslation(f.x, 6.1, f.z)); });
  scene.add(far, cab);

  // Señales de la curva de la Aduana
  const tChev = lienzo(128, 128, (g, w, h) => { g.fillStyle = '#d62828'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(30, 18); g.lineTo(78, 64); g.lineTo(30, 110); g.lineTo(52, 110); g.lineTo(100, 64); g.lineTo(52, 18); g.fill(); });
  const tDist = t => lienzo(128, 128, (g, w, h) => { g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d62828'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#111'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 2); });
  for (const s of SENALES) {
    const g = new THREE.Group();
    const tab = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshLambertMaterial({ map: s.tipo === 'cheuron' ? tChev : tDist(s.texto), side: THREE.DoubleSide }));
    tab.position.y = 1.7; g.add(tab);
    const poste = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), mPoste); poste.position.y = 0.55; g.add(poste);
    g.position.set(s.x, 0, s.z); g.rotation.y = s.h; scene.add(g);
  }

  // Arco de meta
  const mPilar = new THREE.MeshLambertMaterial({ color: 0xe8e8e8 });
  for (const p of PILARES_META) { const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 8, 12), mPilar); m.position.set(p.x, 4, p.z); scene.add(m); }
  const tMeta = lienzo(1024, 128, (g, w, h) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5'; g.fillRect(i * 16, j * 16, 16, 16); } g.fillStyle = '#ff5a1f'; g.fillRect(352, 16, 320, 96); g.fillStyle = '#fff'; g.font = 'bold 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('META', 512, 66); });
  // Caras ±x de la caja con la textura: la del oeste es la que ve quien llega.
  const mBanda = new THREE.MeshLambertMaterial({ map: tMeta });
  const banda = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, PILARES_META[1].z - PILARES_META[0].z), [mBanda, mBanda, mPilar, mPilar, mPilar, mPilar]);
  banda.position.set(META.x, 8, (PILARES_META[0].z + PILARES_META[1].z) / 2);
  scene.add(banda);

  // Faro del muelle (rayas rojas y blancas) y grúa portuaria
  const tFaro = lienzo(64, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c1121f' : '#fdf0d5'; g.fillRect(0, i * 32, w, 32); } });
  const faro = new THREE.Mesh(new THREE.CylinderGeometry(FARO.r * 0.7, FARO.r, 20, 16), new THREE.MeshLambertMaterial({ map: tFaro }));
  faro.position.set(FARO.x, 10, FARO.z); scene.add(faro);
  const linterna = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 12), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  linterna.position.set(FARO.x, 21, FARO.z); scene.add(linterna);
  const mGrua = new THREE.MeshLambertMaterial({ color: 0xe76f51 });
  for (const gx of [520, 548]) {
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 26, 0.8), mGrua); p.position.set(gx + dx, 13, 150 + dz); scene.add(p); }
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 70), mGrua); brazo.position.set(gx, 27, 170); scene.add(brazo);
  }

  return { scene, sol };
}

// --------------------------------------------------------------- el kart
export function crearKart(color = 0xff5a1f, fantasma = false) {
  const g = new THREE.Group();
  const op = fantasma ? { transparent: true, opacity: 0.38, depthWrite: false } : {};
  const pint = new THREE.MeshLambertMaterial({ color, ...op });
  const negro = new THREE.MeshLambertMaterial({ color: 0x1b1b1f, ...op });
  const vidrio = new THREE.MeshLambertMaterial({ color: 0x223344, ...op });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(1.9, 0.42, 3.8), pint, 0, 0.48, 0);
  add(new THREE.BoxGeometry(1.55, 0.5, 1.7), vidrio, 0, 0.93, -0.25);
  add(new THREE.BoxGeometry(1.6, 0.08, 1.5), pint, 0, 1.2, -0.3);
  add(new THREE.BoxGeometry(2.0, 0.2, 0.5), negro, 0, 0.4, 1.95);
  add(new THREE.BoxGeometry(1.8, 0.08, 0.45), negro, 0, 1.12, -1.75);
  add(new THREE.BoxGeometry(0.08, 0.4, 0.3), negro, -0.7, 0.9, -1.75); add(new THREE.BoxGeometry(0.08, 0.4, 0.3), negro, 0.7, 0.9, -1.75);
  if (!fantasma) {
    const luz = new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), roja = new THREE.MeshBasicMaterial({ color: 0xff2030 });
    add(new THREE.BoxGeometry(0.4, 0.14, 0.05), luz, -0.6, 0.55, 1.91); add(new THREE.BoxGeometry(0.4, 0.14, 0.05), luz, 0.6, 0.55, 1.91);
    g.userData.freno = [add(new THREE.BoxGeometry(0.4, 0.12, 0.05), roja.clone(), -0.6, 0.6, -1.91), add(new THREE.BoxGeometry(0.4, 0.12, 0.05), roja.clone(), 0.6, 0.6, -1.91)];
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.09; g.add(sombra);
  }
  const ruedas = [];
  const geoR = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 14); geoR.rotateZ(Math.PI / 2);
  const llanta = new THREE.MeshLambertMaterial({ color: 0xcfd3d8, ...op });
  for (const [x, z, del] of [[-0.98, 1.25, 1], [0.98, 1.25, 1], [-0.98, -1.25, 0], [0.98, -1.25, 0]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.36, z); g.add(piv);
    const w = new THREE.Mesh(geoR, negro); piv.add(w);
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.08), llanta); w.add(tapa);
    ruedas.push({ piv, w, del });
  }
  g.userData.ruedas = ruedas;
  return g;
}

export function poseKart(g, auto) {
  g.position.set(auto.x, 0, auto.z);
  g.rotation.y = auto.h;
  for (const r of g.userData.ruedas) { r.w.rotation.x = auto.rueda; if (r.del) r.piv.rotation.y = -auto.giroR * 1.4; }
  if (g.userData.freno) for (const f of g.userData.freno) f.material.color.setHex(auto.frena > 0 ? 0xff6070 : 0x8a1018);
}
