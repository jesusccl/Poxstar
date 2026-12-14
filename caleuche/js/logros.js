// Logros del juego. Se guardan en caleuche_v1 y se avisan a PoxStar Core
// (evento «caleuche:<id>») para que aparezcan en Mi PoxStar.
import { J, emit, on } from './estado.js';
import { registrarLogro, global } from './guardado.js';
import { DOCS, ESENCIALES } from './textos.js';

export const LOGROS = [
  { id: 'la-carta', titulo: 'La carta', texto: 'Lee la carta de Tomás.' },
  { id: 'pueblo-fantasma', titulo: 'Pueblo fantasma', texto: 'Revisa las cuatro casas abiertas del pueblo.' },
  { id: 'frecuencia-perdida', titulo: 'Frecuencia perdida', texto: 'Sintoniza la transmisión secreta.', secreto: true },
  { id: 'mala-hora', titulo: 'Mala hora', texto: 'Quédate en el cementerio cuando den las doce.', secreto: true },
  { id: 'invitado-especial', titulo: 'Invitado especial', texto: 'Acepta la invitación y quédate en la fiesta.' },
  { id: 'coleccionista', titulo: 'Coleccionista', texto: 'Reúne todos los documentos esenciales en una sola partida.' },
  { id: 'sin-mirar-atras', titulo: 'Sin mirar atrás', texto: 'Cruza el pasillo del Caleuche sin mirar atrás ni una vez.' },
  { id: 'el-ultimo-pasajero', titulo: 'El último pasajero', texto: 'Toma el lugar de tu hermano.' },
  { id: 'amanece-en-chiloe', titulo: 'Amanece en Chiloé', texto: 'Rompe el ciclo.', secreto: true },
  { id: 'siete-anos-despues', titulo: 'Siete años después', texto: 'Vuelve a casa sin Tomás.' },
  { id: 'todas-las-historias', titulo: 'Todas las historias', texto: 'Descubre los cuatro finales.' },
  { id: 'hijo-de-la-isla', titulo: 'Hijo de la isla', texto: 'Termina el juego sin que nadie te atrape.' },
];

export function desbloquear(id) {
  const l = LOGROS.find(x => x.id === id); if (!l) return;
  if (!registrarLogro(id)) return;
  emit('logroObtenido', l);
  try { window.PoxStar && window.PoxStar.events && window.PoxStar.events.emit('caleuche:' + id, { gameId: 'el-caleuche', logro: id }); } catch (e) {}
}
on('logro', desbloquear);
on('radioSecreta', () => desbloquear('frecuencia-perdida'));
on('documento', () => { const p = J.partida; if (p && ESENCIALES.every(k => p.docs[k])) desbloquear('coleccionista'); });
on('finalVisto', f => {
  const ids = { regreso: 'siete-anos-despues', intercambio: 'el-ultimo-pasajero', celebracion: 'invitado-especial', amanecer: 'amanece-en-chiloe' };
  desbloquear(ids[f]);
  if (Object.keys(global().finales).length >= 4) desbloquear('todas-las-historias');
  if (J.partida && !J.partida.flags.fueAtrapado && !J.partida.saltoCapitulo) desbloquear('hijo-de-la-isla');
});
void DOCS;
