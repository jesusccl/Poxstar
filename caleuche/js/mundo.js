// El mundo: cielo, mar, lluvia, relámpagos, terreno, luces, zonas, disparadores,
// sectores (se muestran según distancia) y red de puntos para la IA.
import * as THREE from 'three';
import { J, emit, on, r, clamp } from './estado.js';
import { calidad } from './config.js';
import { U, tex, mat, matBrillo } from './texturas.js';
import { caja, visible } from './fisica.js';
import { COSTA, LIMITES, MUELLE, PALAFITOS } from './mapa.js';

export class Mundo {
  constructor(escena) {
    this.escena = escena;
    this.zonas = []; this.disparadores = []; this.sectores = []; this.fuentes = []; this.nodos = [];
    this.actualizables = []; this.relampago = 0; this.proxRelampago = 6;
    this.lluviaK = 1; this.interior = null; this.zonaActual = null;
    this.crearAmbiente();
  }
  crearAmbiente() {
    const e = this.escena;
    e.background = new THREE.Color(0x10181e);
    e.fog = new THREE.FogExp2(0x111a20, 0.036);
    this.hemi = new THREE.HemisphereLight(0x4a6274, 0x1c2018, 0.3 * Math.PI); e.add(this.hemi);
    this.amb = new THREE.AmbientLight(0x2c3a46, 0.25 * Math.PI); e.add(this.amb);
    this.luna = new THREE.DirectionalLight(0x6a8498, 0.22 * Math.PI); this.luna.position.set(-40, 60, 20); e.add(this.luna);
    // cielo
    const cielo = new THREE.Mesh(new THREE.SphereGeometry(400, 16, 10), new THREE.MeshBasicMaterial({ map: tex('cielo'), side: THREE.BackSide, fog: false, depthWrite: false }));
    cielo.renderOrder = -10; e.add(cielo); this.cielo = cielo;
    // nubes bajas (planos con niebla dibujada)
    // pool de luces puntuales (las más cercanas al jugador se encienden)
    this.pool = [];
    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffc880, 0, 12, 1.6); l.visible = false; e.add(l); this.pool.push(l); }
    this.crearMar(); this.crearLluvia(); this.crearTerreno();
  }
  crearMar() {
    const g = new THREE.PlaneGeometry(420, 420, 90, 90); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshPhongMaterial({ color: 0x0f2229, specular: 0x6a8a90, shininess: 40, flatShading: true });
    m.onBeforeCompile = s => {
      s.uniforms.uTiempo = U.uTiempo; s.uniforms.uRes = U.uRes; s.uniforms.uSnap = U.uSnap;
      s.vertexShader = 'uniform float uTiempo; uniform vec2 uRes; uniform float uSnap;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(wp.x * 0.11 + uTiempo * 0.9) * 0.35 + sin(wp.z * 0.17 + uTiempo * 1.3) * 0.22 + sin((wp.x + wp.z) * 0.4 + uTiempo * 2.1) * 0.06;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        if (uSnap > 0.5) { vec2 gg = uRes * 0.5; gl_Position.xy = floor(gl_Position.xy / gl_Position.w * gg + 0.5) / gg * gl_Position.w; }`);
    };
    const mar = new THREE.Mesh(g, m); mar.position.set(COSTA - 210 + 4, -0.7, -20); mar.receiveShadow = true;
    this.escena.add(mar); this.mar = mar;
  }
  crearLluvia() {
    const N = 2600, B = 36;
    const pos = new Float32Array(N * 2 * 3), sem = new Float32Array(N * 2 * 3), fin = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = Math.random() * B, b = Math.random() * B, c = Math.random() * B; for (let k = 0; k < 2; k++) { sem.set([a, b, c], (i * 2 + k) * 3); fin[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('semilla', new THREE.BufferAttribute(sem, 3)); g.setAttribute('fin', new THREE.BufferAttribute(fin, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.lluviaU = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uB: { value: B }, uAlfa: { value: 0.5 }, uViento: { value: new THREE.Vector2(1.6, 0.6) }, uFlash: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.lluviaU, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 semilla; attribute float fin; uniform float uT; uniform vec3 uCam; uniform float uB; uniform vec2 uViento; varying float vF;
        void main(){ vec3 p = semilla; p.y -= uT * 13.0; p.x += uT * uViento.x; p.z += uT * uViento.y;
          p = mod(p - uCam + uB * 0.5, uB) + uCam - uB * 0.5;
          p += fin * vec3(-uViento.x * 0.06, 0.55, -uViento.y * 0.06);
          vF = fin; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uAlfa; uniform float uFlash; varying float vF; void main(){ gl_FragColor = vec4(vec3(0.62, 0.7, 0.78) + uFlash, uAlfa * (0.35 + vF * 0.65)); }`,
    });
    this.lluvia = new THREE.LineSegments(g, m); this.lluvia.frustumCulled = false; this.lluvia.renderOrder = 5;
    this.escena.add(this.lluvia); this.lluviaN = N;
  }
  ajustarLluvia() { const n = Math.round(calidad().lluvia * J.ajustes.particulas); this.lluvia.geometry.setDrawRange(0, Math.min(this.lluviaN, n) * 2); }
  crearTerreno() {
    const e = this.escena;
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(240, 220).rotateX(-Math.PI / 2), mat(tex('pasto', 6)));
    const uv = piso.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 120, uv.getY(i) * 110);
    piso.position.set(COSTA + 120, 0, -25); piso.receiveShadow = true; e.add(piso);
    // playa en pendiente hacia el mar
    const playa = new THREE.Mesh(new THREE.PlaneGeometry(10, 220), mat(tex('ripio', 17)));
    const uv2 = playa.geometry.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getX(i) * 5, uv2.getY(i) * 110);
    playa.geometry.rotateX(-Math.PI / 2); playa.rotation.z = 0.16; playa.position.set(COSTA - 3, -0.76, -25); e.add(playa);
    // límites del mundo y orilla (con pasos al muelle y a los palafitos)
    const L = LIMITES;
    caja(L.x1, L.x1 + 2, -5, 10, L.z0, L.z1); caja(L.x0 - 40, L.x1, -5, 10, L.z0 - 2, L.z0); caja(L.x0 - 40, L.x1, -5, 10, L.z1, L.z1 + 2);
    const huecos = [[MUELLE.z - 1.6, MUELLE.z + 1.6], [PALAFITOS.z - 1.6, PALAFITOS.z + 1.6]];
    let z = L.z0;
    for (const [a, b] of huecos) { caja(COSTA - 2.5, COSTA - 1.5, -5, 10, z, a, { transparente: true }); z = b; }
    caja(COSTA - 2.5, COSTA - 1.5, -5, 10, z, L.z1, { transparente: true });
    // colinas lejanas al este e islas al oeste (siluetas)
    const sil = mat(null, { color: 0x0b1210 });
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(30 + i * 4, 18 + (i % 3) * 8, 6), sil); c.position.set(170 + (i % 3) * 25, 4, -120 + i * 26); e.add(c); }
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(40, 10 + i * 3, 7), sil); c.position.set(-260, -2, -160 + i * 90); e.add(c); }
    // luces de otra isla (lejos, al oeste)
    this.lucesIsla = new THREE.Group();
    for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), matBrillo(null, { color: 0xffcf80, niebla: false })); l.position.set(-250 + i * 2, 1 + (i % 2), -90 + i * 9); this.lucesIsla.add(l); }
    this.lucesIsla.visible = false; e.add(this.lucesIsla);
  }

  /* registros */
  zona(o) { this.zonas.push(o); return o; }                // {id, nombre, x0,x1,z0,z1, y0,y1, interior, techo, eco}
  disparador(o) { this.disparadores.push(o); return o; }    // {id, x0,x1,z0,z1, y0,y1, entrar(), salir(), una}
  sector(grupo, x, z, radio) { this.sectores.push({ grupo, x, z, radio }); this.escena.add(grupo); return grupo; }
  fuente(o) { const f = Object.assign({ color: 0xffc880, intensidad: 1.2, dist: 9, encendida: () => true, parpadeo: 0 }, o); this.fuentes.push(f); return f; }
  nodo(x, z, zona, y = 0) { const n = { id: this.nodos.length, x, y, z, zona, vec: [] }; this.nodos.push(n); return n; }
  conectarNodos() {
    for (const a of this.nodos) for (const b of this.nodos) {
      if (a.id >= b.id || a.zona !== b.zona) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 14) continue;
      if (visible({ x: a.x, y: a.y + 1, z: a.z }, { x: b.x, y: b.y + 1, z: b.z })) { a.vec.push(b.id); b.vec.push(a.id); }
    }
  }
  actualizable(fn) { this.actualizables.push(fn); }

  zonaEn(x, y, z) {
    let mejor = null;
    for (const zz of this.zonas) {
      if (x < zz.x0 || x > zz.x1 || z < zz.z0 || z > zz.z1) continue;
      if (zz.y0 != null && (y < zz.y0 || y > zz.y1)) continue;
      if (zz.cond && !zz.cond()) continue;
      if (!mejor || (zz.interior && !mejor.interior) || (zz.prioridad || 0) > (mejor.prioridad || 0)) mejor = zz;
    }
    return mejor;
  }

  actualizar(dt, pos) {
    const t = J.tiempo; const PI = Math.PI;
    // zona actual
    const z = this.zonaEn(pos.x, pos.y, pos.z);
    if (z !== this.zonaActual) { const prev = this.zonaActual; this.zonaActual = z; emit('zona', { z, prev }); }
    this.interior = z && z.interior ? z : null;
    // niebla según la zona (el bosque es más espeso)
    const nd = (z && z.niebla) || this.nieblaBase || 0.036; this.escena.fog.density += (nd * (J.nieblaMult ?? 1) - this.escena.fog.density) * Math.min(1, dt * 0.8);
    // dentro de casas: la luna no entra y el ambiente baja
    const ki = this.interior ? 0.45 : 1; this.kInt = (this.kInt ?? ki) + (ki - (this.kInt ?? ki)) * Math.min(1, dt * 3);
    this.amb.intensity = 0.25 * PI * this.kInt * (J.ambienteMult ?? 1); this.luna.intensity = 0.22 * PI * this.kInt * this.kInt * (J.ambienteMult ?? 1);
    // disparadores
    for (const d of this.disparadores) {
      if (d.activo === false || (d.cond && !d.cond())) { d.dentro = false; continue; }
      const dentro = pos.x >= d.x0 && pos.x <= d.x1 && pos.z >= d.z0 && pos.z <= d.z1 && (d.y0 == null || (pos.y >= d.y0 && pos.y <= d.y1));
      if (dentro && !d.dentro) { d.dentro = true; d.entrar && d.entrar(d); if (d.una) d.activo = false; }
      else if (!dentro && d.dentro) { d.dentro = false; d.salir && d.salir(d); }
    }
    // lluvia: se apaga bajo techo, sigue a la cámara
    const objetivo = this.interior ? 0 : (J.efLluvia ?? 1);
    this.lluviaK += (objetivo - this.lluviaK) * Math.min(1, dt * 3);
    this.lluviaU.uT.value = t; this.lluviaU.uCam.value.set(pos.x, pos.y + 1, pos.z);
    this.lluviaU.uAlfa.value = 0.45 * this.lluviaK; this.lluvia.visible = this.lluviaK > 0.02;
    this.cielo.position.set(pos.x, 0, pos.z);
    // relámpagos
    this.proxRelampago -= dt;
    if (this.proxRelampago <= 0 && J.modo !== 'menu-sin-rayos') { this.rayo(); this.proxRelampago = 9 + r() * 22; }
    if (this.relampago > 0) {
      this.relampago = Math.max(0, this.relampago - dt * 2.6);
      const f = this.relampago > 0.6 ? (Math.random() < 0.5 ? 1 : 0.3) : this.relampago;
      const k = this.interior ? 0.35 : 1;
      this.hemi.intensity = (0.3 * this.kInt + f * 2.6 * k) * PI; J.motor.efecto.flash = f * 0.22 * k; this.lluviaU.uFlash.value = f * 0.5;
    } else { this.hemi.intensity += (0.3 * PI * this.kInt * (J.ambienteMult ?? 1) - this.hemi.intensity) * Math.min(1, dt * 4); J.motor.efecto.flash *= 0.8; }
    // luces cercanas
    this._tl = (this._tl || 0) - dt;
    if (this._tl <= 0) { this._tl = 0.25; this.asignarLuces(pos); }
    for (const l of this.pool) if (l.visible && l.userData.f) { const f = l.userData.f; l.intensity = PI * 0.8 * f.intensidad * (f.parpadeo ? (0.75 + Math.random() * 0.25 * (Math.random() < f.parpadeo ? 0 : 1)) : 1) * (f.mult ?? 1); }
    // sectores (cada medio segundo)
    this._ts = (this._ts || 0) - dt;
    if (this._ts <= 0) { this._ts = 0.5; const D = calidad().distancia; for (const s of this.sectores) s.grupo.visible = !s.forzarOculto && (s.siempre || Math.hypot(s.x - pos.x, s.z - pos.z) < D + s.radio); }
    for (const fn of this.actualizables) fn(dt, t, pos);
  }
  rayo(fuerza = 1) {
    this.relampago = 1 * fuerza;
    const d = 300 + r() * 1800;
    emit('trueno', { retraso: d / 1000, fuerza });
  }
  asignarLuces(pos) {
    const n = Math.min(this.pool.length, calidad().luces);
    const cand = this.fuentes.filter(f => f.encendida()).map(f => ({ f, d: Math.hypot(f.x - pos.x, f.z - pos.z) })).filter(o => o.d < 26).sort((a, b) => a.d - b.d).slice(0, n);
    this.pool.forEach((l, i) => {
      const c = cand[i];
      if (!c) { l.visible = false; l.userData.f = null; return; }
      l.visible = true; l.userData.f = c.f; l.position.set(c.f.x, c.f.y, c.f.z); l.color.setHex(c.f.color); l.distance = c.f.dist; l.intensity = Math.PI * 0.8 * c.f.intensidad;
    });
  }
}
