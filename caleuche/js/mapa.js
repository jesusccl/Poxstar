// Coordenadas del mapa (metros). X este, Z sur, mar al oeste. Yaw 0 mira al norte (−z).
export const CASA = { x: 16, z: 30, rot: 270 };          // casa Barría, frente hacia la calle (oeste)
export const BODEGA = { x: 28, z: 30, rot: 270 };
export const VECINAS = [
  { id: 'carcamo', nombre: 'Casa Cárcamo', x: 12.5, z: 10, rot: 270, tej: 'tejAmarilla' },
  { id: 'oyarzun', nombre: 'Casa Oyarzún', x: 12.5, z: -14, rot: 270, tej: 'tejRoja' },
  { id: 'mansilla', nombre: 'Casa Mansilla', x: -12.5, z: 24, rot: 90, tej: 'tejVerde' },
  { id: 'vera', nombre: 'Casa Vera', x: -12.5, z: -28, rot: 90, tej: 'tejCrema' },
];
export const DECORADO = [ // casas cerradas
  { x: 12.5, z: -36, rot: 270, tej: 'tejGris' }, { x: -12.5, z: 44, rot: 90, tej: 'tejPetroleo' },
  { x: 12.5, z: 50, rot: 270, tej: 'tejMusgo' }, { x: -13, z: -48, rot: 90, tej: 'tejAzul' },
  { x: 24, z: -8, rot: 270, tej: 'tejCrema' }, { x: -24, z: 30, rot: 90, tej: 'tejRoja' },
];
export const ALMACEN = { x: -14, z: 2, rot: 90 };
export const CABINA = { x: 5.2, z: -3, rot: 270 };
export const PARADERO = { x: -5, z: 12, rot: 90 };
export const IGLESIA = { x: 0, z: -80, rot: 0 };         // frente al sur
export const CEMENTERIO = { x0: 16, x1: 46, z0: -98, z1: -64 };
export const MAUSOLEO = { x: 40, z: -92 };
export const BOSQUE = { x: 92, z: -70 };
export const COSTA = -34;                                  // línea de costa (x)
export const MUELLE = { z: -18, x0: -34, x1: -92, y: 1.2 };
export const FARO = { x: -90, z: -24 };
export const PALAFITOS = { x: -50, z: 42, y: 1.8 };
export const BARCO = { x: -104, z: -18 };                  // centro del Caleuche atracado
export const LIMITES = { x0: -36, x1: 140, z0: -116, z1: 66 };

// puntos de control al empezar cada capítulo
export const INICIO = {
  1: { x: 18.5, y: 0.36, z: 27.4, yaw: 0.12 },
  2: { x: 8.6, y: 0, z: 30, yaw: Math.PI * 0.5 },
  3: { x: 0, y: 0, z: -62, yaw: 0 },
  4: { x: 52, y: 0, z: -80, yaw: -Math.PI / 2 },
  5: { x: -28, y: 0, z: 44, yaw: Math.PI / 2 },
  6: { x: -104, y: 3.05, z: -9, yaw: Math.PI },
};
