// Utilidades para construir zonas en coordenadas locales del Constructor.
import * as THREE from 'three';
import { J, emit } from '../estado.js';
import { interactuable, puerta } from '../interacciones.js';
import { matBrillo, lienzoTex, mat } from '../texturas.js';
import { M } from '../modelos.js';

// puerta en coordenadas locales: bisagra (lx,lz), hoja a lo largo de "eje" ('x' o 'z')
export function puertaL(b, grupo, id, lx, lz, eje, o = {}) {
  const [x, z] = b.aMundo(lx, lz);
  const yaw = (eje === 'x' ? 0 : -Math.PI / 2) + b.rotY();
  const guardada = J.partida && J.partida.puertas[id];
  return puerta(grupo, { id, x, z, yaw, ...o, y: b.t.y + (o.y ?? 0.35), abierta: guardada != null ? guardada : o.abierta });
}
export function itL(b, lx, ly, lz, o) { const [x, z] = b.aMundo(lx, lz); return interactuable({ x, y: b.t.y + ly, z, ...o }); }
export function mundoL(b, lx, lz) { return b.aMundo(lx, lz); }
// rectángulo local → zona en el mundo
export function rectL(b, x0, x1, z0, z1) {
  const [ax, az] = b.aMundo(x0, z0), [cx, cz] = b.aMundo(x1, z1);
  return { x0: Math.min(ax, cx), x1: Math.max(ax, cx), z0: Math.min(az, cz), z1: Math.max(az, cz) };
}
// ampolleta colgando + fuente de luz
export function ampolleta(b, grupo, lx, ly, lz, encendida, o = {}) {
  const [x, z] = b.aMundo(lx, lz); const y = b.t.y + ly;
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.5, 0.015), M.negro); cable.position.set(x, y + 0.3, z); grupo.add(cable);
  const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), matBrillo(null, { color: 0xffd88a, unico: true })); bulbo.position.set(x, y, z); grupo.add(bulbo);
  const f = J.mundo.fuente({ x, y: y - 0.1, z, color: o.color || 0xffc070, intensidad: o.intensidad || 1.5, dist: o.dist || 8, encendida: () => { const on = encendida(); bulbo.material.color.setHex(on ? 0xffd88a : 0x2a2822); return on; }, parpadeo: o.parpadeo || 0 });
  f.bulbo = bulbo; f.cable = cable;
  return f;
}
// vela con llama (fuente de luz pequeña)
export function vela(b, grupo, lx, ly, lz, encendida = () => true) {
  const [x, z] = b.aMundo(lx, lz); const y = b.t.y + ly;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), M.blanco); c.position.set(x, y + 0.08, z); grupo.add(c);
  const ll = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 5), matBrillo(null, { color: 0xffb040, unico: true })); ll.position.set(x, y + 0.19, z); grupo.add(ll);
  const f = J.mundo.fuente({ x, y: y + 0.3, z, color: 0xff9a40, intensidad: 0.7, dist: 4.5, parpadeo: 0.1, encendida: () => { const on = encendida(); ll.visible = on; return on; } });
  return f;
}
// pantalla de televisor (textura animada de estática o imagen)
export function pantalla(b, grupo, lx, ly, lz, ry, w = 0.46, h = 0.36) {
  const t = lienzoTex(48, 36, (x, W, H) => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matBrillo(t)); const [x, z] = b.aMundo(lx, lz);
  m.position.set(x, b.t.y + ly, z); m.rotation.y = ry + b.rotY(); grupo.add(m);
  m.userData.tex = t; m.userData.modo = 'apagada';
  return m;
}
export function dibujarEstatica(t, k = 1) {
  const x = t.userData.ctx, c = t.userData.canvas, img = x.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 200 * k; img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v * 1.05; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0); t.needsUpdate = true;
}
export function leerDoc(id) { return () => J.inv.doc(id); }
export function mensaje(t) { emit('mensaje', t); }
// plato humeante: un poco de vapor que sube
export function vapor(grupo, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const m = matBrillo(null, { color: 0xbfc8c8, transparente: true, opacidad: 0.25, depthWrite: false });
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.12), m); p.userData.f = i / 4; g.add(p); }
  grupo.add(g);
  J.mundo.actualizable((dt, t) => { if (!g.visible || !grupo.visible) return; g.children.forEach(p => { const f = (t * 0.4 + p.userData.f) % 1; p.position.set(Math.sin(t + p.userData.f * 7) * 0.04, f * 0.5, 0); p.scale.setScalar(0.6 + f); p.lookAt(J.camara.position); }); });
  return g;
}
