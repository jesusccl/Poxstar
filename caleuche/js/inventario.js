// Inventario y documentos de la partida en curso.
import { J, emit } from './estado.js';
import { OBJETOS, DOCS } from './textos.js';
import { registrarDocumento } from './guardado.js';

export const inv = {
  tiene(id) { return !!(J.partida && J.partida.inv[id]); },
  cuantos(id) { return (J.partida && J.partida.inv[id]) || 0; },
  dar(id, n = 1, silencioso) {
    const p = J.partida; if (!p) return;
    p.inv[id] = (p.inv[id] || 0) + n;
    if (!silencioso) { emit('mensaje', 'Obtienes: ' + (OBJETOS[id] ? OBJETOS[id].nombre : id) + (n > 1 ? ' ×' + n : '')); emit('sonido', { tipo: 'recoger' }); }
    emit('inventario', id);
  },
  quitar(id, n = 1) { const p = J.partida; if (!p || !p.inv[id]) return false; p.inv[id] -= n; if (p.inv[id] <= 0) delete p.inv[id]; emit('inventario', id); return true; },
  lista() { const p = J.partida; return p ? Object.keys(p.inv).filter(k => p.inv[k] > 0).map(k => ({ id: k, n: p.inv[k], ...OBJETOS[k] })) : []; },
  // documentos
  doc(id, abrir = true) {
    const p = J.partida; if (!p || !DOCS[id]) return;
    const nuevo = !p.docs[id];
    p.docs[id] = true; registrarDocumento(id);
    if (nuevo) { emit('documento', id); emit('diario', { tipo: 'doc', id }); }
    if (abrir) emit('leer', id);
  },
  tieneDoc(id) { return !!(J.partida && J.partida.docs[id]); },
  docs() { const p = J.partida; return p ? Object.keys(p.docs) : []; },
};
J.inv = inv;
