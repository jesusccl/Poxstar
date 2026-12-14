// Textos del juego: documentos, objetos, objetivos, diálogos y radio.
// Personajes y hechos ficticios, inspirados en la mitología chilota.

export const DOCS = {
  'carta-tomas': { titulo: 'Carta de Tomás', tipo: 'carta', esencial: true, fecha: '13 de julio de 1998',
    texto: ['Matías, esta noche voy a volver.', 'No dejes que mamá abra la puerta.', 'Y pase lo que pase, no sigas la música.', '— T.'],
    nota: 'El matasellos dice Achao, 12 de julio. La carta está fechada mañana.' },
  'recorte-1991': { titulo: 'Recorte de diario, julio de 1991', tipo: 'recorte', esencial: true,
    texto: ['LA ESTRELLA DE CHILOÉ — 15 de julio de 1991', 'SE PIERDE JOVEN DE PUERTO ESCONDIDO', 'Matías Barría (20) no regresó tras el temporal del domingo. Vecinos aseguran que esa noche el pueblo entero estuvo «de fiesta» y que nadie recuerda dónde. La Armada suspendió la búsqueda.', 'Alguien escribió a lápiz sobre el nombre: «NO. FUE TOMÁS.»'] },
  'casete-cumple': { titulo: 'Casete: «Cumpleaños de la mamá, 1990»', tipo: 'grabacion', esencial: true,
    texto: ['(Risas. Un acordeón desafinado. Vasos.)', 'MAMÁ: ¡Ya, apaguen esa cuestión, que se gasta la pila!', 'TOMÁS: Espérate, quiero que quede grabado. Matías, di algo.', 'MATÍAS: Feliz cumpleaños, vieja.', 'PAPÁ: (lejos) Raúl Barría, presente.', 'TOMÁS: (en voz baja, muy cerca del micrófono) Si algún día lo escuchas solo, Matías: siete letras para atrás. Siempre siete.', '(La cinta se corta. Debajo, muy bajo, sigue sonando una música que no estaba en la pieza.)'] },
  'nota-tablero': { titulo: 'Nota del papá en el tablero', tipo: 'nota',
    texto: ['Si se corta la luz:', '1. Bajar el GENERAL.', '2. El calefón y la bomba chupan mucho: esos APAGADOS o salta todo.', '3. Subir cocina, living y piezas.', '4. Subir el GENERAL.', '— R.B. (no toquen el de la bodega, que tiene la lata suelta)'] },
  'calendario': { titulo: 'Calendario del almacén Don Luis, 1998', tipo: 'nota',
    texto: ['ALMACÉN DON LUIS — Abarrotes, gas, parafina, cartas de Achao', 'Julio 1998. El 13 está encerrado en un círculo con lápiz rojo.', 'Al margen, con letra de la mamá: «Siete años. No le abras a nadie.»'] },
  'libro-deudas': { titulo: 'Libro de deudas de Don Luis', tipo: 'libro', esencial: true,
    texto: ['CUENTAS — 1984 a 1998', 'Rosa Barría ... 2 kg harina, 1 parafina ... (TACHADO, 1977: «se fue en la fiesta»)', 'Pedro Barría ... anzuelos, pilas ... (TACHADO, 1984: «se fue en la fiesta»)', 'Matías Barría ... cigarros, pilas 9V x4 ... (TACHADO, 1991) — al lado, otra letra: «fue el chico, no el grande»', 'Elena Barría ... velas x12, fósforos ... (sin tachar, 12 de julio 1998)', 'Al final de la página: «La llave de la iglesia la dejé en la caja, como cada siete años. Que Dios nos perdone.»'] },
  'carta-mansilla': { titulo: 'Carta de la señora Mansilla', tipo: 'carta',
    texto: ['Hijo: si llegas y no estamos, no te asustes. Es la noche.', 'Tu papá dice que es como dormirse en misa: uno va, uno vuelve, uno no se acuerda.', 'Deja la olla en el fuego chico. Volvemos al tiro.', '— Mamá'] },
  'nota-carcamo': { titulo: 'Lista de la casa Cárcamo', tipo: 'nota',
    texto: ['Pan, té, azúcar, parafina.', 'Pagarle a Don Luis.', 'NO SALIR DESPUÉS DE LAS ONCE.', '(La lista sigue, cada vez con peor letra:) no salir no salir no seguir la música'] },
  'registro-parroquial': { titulo: 'Registro parroquial (sacristía)', tipo: 'libro', esencial: true,
    texto: ['Parroquia de Puerto Escondido. Misas de difuntos sin cuerpo:', '1970 — Los del Aurora (naufragio). Catorce hombres. Volvió uno: Aurelio Barría.', '1977 — Rosa Barría. «Subió a la fiesta.»', '1984 — Pedro Barría. «Subió a la fiesta.»', '1991 — Matías Barría. «Subió a la fiesta.»', 'Cada siete años. Siempre un Barría. Nota del padre Antonio: «El pueblo entero sube y baja. Ellos no.»'] },
  'partitura': { titulo: 'Partitura de las campanas', tipo: 'nota',
    texto: ['Toque de difuntos de Puerto Escondido', '▼   ●   ●   ▲   ●', 'Leyenda pintada bajo las campanas: ▼ la grande (grave), ● la mediana, ▲ la chica (aguda).', '«Tocar solo cuando el barco esté cerca, para que los que suben encuentren el camino de vuelta.»'] },
  'contrato': { titulo: 'El pacto de Aurelio Barría', tipo: 'carta', esencial: true,
    texto: ['Yo, Aurelio Barría, el único que volvió del Aurora, prometo:', 'Que a Puerto Escondido no le falte nunca el pescado ni el trabajo.', 'Que cada siete años el pueblo irá una noche a la fiesta del barco y volverá sin recordarla.', 'Que la familia Barría pagará el pasaje: uno de los nuestros se queda a bordo.', 'Firma con sangre, y debajo, otra tinta: «Mientras el nombre esté en el libro, la deuda sigue. Si el libro se rompe, se rompe todo.»'] },
  'diario-tomas': { titulo: 'Diario de Tomás (cifrado)', tipo: 'libro', esencial: true, cifrado: true,
    texto: ['La luz verde siempre vuelve. Sigue el verde donde nace el agua.', 'Después el blanco, donde cayó el árbol grande.', 'Nunca el rojo. El rojo es de ellos.', 'Al final, la luz que se mueve: esa te saca del bosque.', 'Matías no se acuerda. Mejor. Yo subo con su nombre. El papá me ayuda.', 'Si algún día lees esto: el libro de pasajeros. Mi nombre no está. Está el tuyo.'] },
  'lapida-matias': { titulo: 'Lápida', tipo: 'nota',
    texto: ['MATÍAS BARRÍA SOTO', '1971 — 1991', '«Subió a la fiesta»', 'Las flores son frescas. Alguien las cambió esta semana.'] },
  'casete-papa': { titulo: 'Casete del papá (cabaña)', tipo: 'grabacion', esencial: true,
    texto: ['PAPÁ: (tos) Hoy es... no sé qué día es.', 'Matías, si escuchas esto: no te fuiste tú. Te encerramos en la bodega con la Elena. Gritabas. Tomás te puso la chaqueta de él y se fue con tu nombre.', 'Yo lo dejé. Era él o eras tú. El barco no distingue, solo lee el nombre.', 'Desde ese día el bosque no me deja salir. Cada noche camino hasta el santuario y vuelvo aquí.', 'Perdóname. Perdónalo a él.'] },
  'dibujo': { titulo: 'Dibujo infantil (santuario)', tipo: 'foto',
    texto: ['Un dibujo con lápices de cera: dos niños en un muelle, un barco amarillo con muchas ventanas.', 'Firmado: «Tomás, 8 años». Uno de los niños está tachado y vuelto a dibujar, una y otra vez.'] },
  'bitacora-faro': { titulo: 'Bitácora del cuidador del faro', tipo: 'libro',
    texto: ['13-7-1984: Barco sin bandera, a vela, contra el viento. Luces en todas las ventanas. Música.', '13-7-1991: Lo mismo. Esta vez anoté la hora: 00:31. El reloj se detuvo.', '12-7-1998: Mañana. Dejé la puerta del faro sin llave. Si alguien lee esto, la luz que gira es la única que ellos no apagan.'] },
  'carta-andrade': { titulo: 'Carta del pescador Andrade', tipo: 'carta',
    texto: ['Querida Ana: la pesca nunca había sido tan buena. Cuarenta cajas de róbalo en un día.', 'Los viejos dicen que no hay que preguntar de dónde sale. Que es la cuenta de los Barría.', 'Yo no pregunto. Pero esta noche voy a dejar las redes en el agua y la puerta abierta. Por si acaso.'] },
  'invitacion': { titulo: 'Invitación', tipo: 'nota', esencial: false,
    texto: ['GRAN BAILE A BORDO', 'Puerto Escondido, noche del 13 de julio', 'Pasajero: MATÍAS BARRÍA', 'Traje: el que tenía puesto. Se ruega puntualidad: 00:31.', 'El papel está húmedo y huele a mar.'] },
  'menu-fiesta': { titulo: 'Menú de la fiesta', tipo: 'nota',
    texto: ['Curanto en hoyo · Milcaos · Chapaleles · Licor de oro', 'Para los que suben: chicha de manzana.', 'Para los que se quedan: nada. (Escrito a mano: «no tomes nada, Mati»)'] },
  'carta-mama': { titulo: 'Carta de la mamá (camarote)', tipo: 'carta', esencial: true,
    texto: ['Matías: abrí la puerta. Perdóname.', 'Siete años esperando y escuché la música y era tan bonita. Era la de mi cumpleaños.', 'Tomás está aquí. No me reconoce. Dice que se llama Matías.', 'El Capitán dice que puede devolverlo si alguien de la familia toma su lugar. Yo quise. No me dejó: dice que yo no estoy en el libro.', 'Tú sí.'] },
  'libro-pasajeros': { titulo: 'Libro de pasajeros del Caleuche', tipo: 'libro', esencial: true,
    texto: ['1970 — Los catorce del Aurora (tachados uno a uno)', '1977 — Rosa Barría · camarote del pez', '1984 — Pedro Barría · camarote de la estrella', '1991 — M. Barría · bajo la campana', '1998 — Matías Barría · (la tinta todavía está fresca)', 'Al pie: «El nombre manda. Quien rompa el libro paga con todos los pasajes o con ninguno.»'] },
  'foto-familia': { titulo: 'Fotografía de la familia (restaurada)', tipo: 'foto',
    texto: ['Los cuatro en el muelle, julio de 1991, frente al bote ELENA.', 'Detrás, a lápiz: «Para el que se queda: la luz verde siempre vuelve.»'] },
  'grabacion-abuelo': { titulo: 'Transmisión secreta (77.7)', tipo: 'grabacion',
    texto: ['(Estática. Una voz muy vieja.)', 'ABUELO: Aquí Aurelio. Si me escuchan, es porque llegaron hasta el número del Aurora.', 'Yo firmé por miedo. El libro es el pacto. El nombre es la deuda. Pero el barco necesita que alguien quiera subir.', 'Si nadie quiere, si nadie toma, si nadie brinda... el barco se queda sin fiesta. Y sin fiesta no hay viaje.', '(La voz se repite, cada vez más lejos.)'] },
};
// los esenciales para el final secreto
export const ESENCIALES = Object.keys(DOCS).filter(k => DOCS[k].esencial);

export const OBJETOS = {
  linterna: { nombre: 'Linterna', desc: 'Una linterna de goma, del papá. Usa dos pilas grandes.', icono: '🔦' },
  pila: { nombre: 'Pila', desc: 'Pila grande, marca chilena. Recarga la linterna.', icono: '🔋', apilable: true },
  radio: { nombre: 'Radiocasete de Tomás', desc: 'Radio portátil con casetera. Tiene un autoadhesivo: «FM 10_._». Los otros números se borraron.', icono: '📻' },
  'casete-cumple': { nombre: 'Casete «Cumpleaños 1990»', desc: 'Escrito con la letra de Tomás.', icono: '📼' },
  'casete-papa': { nombre: 'Casete sin nombre', desc: 'Lleno de barro. Estaba en la cabaña.', icono: '📼' },
  'trozo-1': { nombre: 'Trozo de foto (1)', desc: 'Una esquina: agua y un pedazo de muelle.', icono: '🧩' },
  'trozo-2': { nombre: 'Trozo de foto (2)', desc: 'Una esquina: la proa de un bote.', icono: '🧩' },
  'trozo-3': { nombre: 'Trozo de foto (3)', desc: 'Dos caras sonrientes.', icono: '🧩' },
  'trozo-4': { nombre: 'Trozo de foto (4)', desc: 'Un hombre y una mujer.', icono: '🧩' },
  'foto-familia': { nombre: 'Fotografía de la familia', desc: 'Restaurada con cinta adhesiva.', icono: '🖼️' },
  'llave-iglesia': { nombre: 'Llave de la iglesia', desc: 'Grande, de fierro, con una cinta morada.', icono: '🗝️' },
  'llave-mausoleo': { nombre: 'Llave del mausoleo', desc: 'Pequeña, verde de óxido. Dice «Barría».', icono: '🗝️' },
  'diario-tomas': { nombre: 'Diario de Tomás', desc: 'Las letras no tienen sentido. Está cifrado.', icono: '📓' },
  collar: { nombre: 'Collar de conchas', desc: 'Conchas de choro y una piedra con un hoyo. No es de nadie de aquí.', icono: '🐚' },
  invitacion: { nombre: 'Invitación al baile', desc: 'A tu nombre.', icono: '✉️' },
  vela: { nombre: 'Vela', desc: 'Una vela de iglesia, a medio usar.', icono: '🕯️', apilable: true },
};

// objetivos por capítulo: id -> texto (el orden es el sugerido)
export const CAPITULOS = [
  null,
  { titulo: 'La carta', hora: '23:31', objetivos: [
    ['leer-carta', 'Lee la carta de Tomás'],
    ['linterna', 'Busca la linterna en la cocina'],
    ['pieza-tomas', 'Revisa la pieza de Tomás'],
    ['escuchar-casete', 'Escucha el casete en la radio del living'],
    ['luz', 'Restablece la luz en la bodega del patio'],
    ['ventana', 'Mira por la ventana del living'],
    ['salir', 'Sal a buscar a la mamá'],
  ], opcionales: [['foto', 'Reconstruye la fotografía rota (4 trozos)']] },
  { titulo: 'El pueblo vacío', hora: '23:52', objetivos: [
    ['casas', 'Revisa las casas de los vecinos'],
    ['cabina', 'Contesta la cabina telefónica'],
    ['frecuencia', 'Encuentra la frecuencia de Tomás en su radio'],
    ['almacen', 'Ve al almacén Don Luis'],
    ['llave-iglesia', 'Busca la llave de la iglesia'],
  ] },
  { titulo: 'Los que volvieron', hora: '23:57', objetivos: [
    ['iglesia', 'Entra a la iglesia'],
    ['sacristia', 'Revisa la sacristía'],
    ['campanas', 'Toca las campanas en el orden de la partitura'],
    ['pasadizo', 'Baja por el pasadizo del altar'],
    ['velas', 'Enciende las velas de las tumbas Barría en orden'],
    ['mausoleo', 'Entra al mausoleo de la familia'],
    ['bosque', 'Sigue el sendero hacia el bosque'],
  ], opcionales: [['descifrar', 'Descifra el diario de Tomás']] },
  { titulo: 'El bosque que recuerda', hora: '00:14', objetivos: [
    ['luces', 'Sigue las luces correctas'],
    ['cabana', 'Revisa la cabaña abandonada'],
    ['santuario', 'Llega al santuario'],
    ['salir-bosque', 'Encuentra la salida hacia el mar'],
  ] },
  { titulo: 'La fiesta', hora: '00:26', objetivos: [
    ['palafitos', 'Revisa los palafitos'],
    ['muelle', 'Ve al muelle'],
    ['abordar', 'Sube al Caleuche'],
    ['salon', 'Encuentra a la mamá entre los invitados'],
    ['libro', 'Busca el libro de pasajeros'],
    ['tomas', 'Encuentra el camarote de Tomás'],
    ['pasillo', 'Cruza el pasillo sin mirar atrás'],
  ] },
  { titulo: 'El precio', hora: '00:31', objetivos: [
    ['capitan', 'Habla con el Capitán'],
  ] },
];

// emisoras de la radio (FM, MHz)
export const EMISORAS = [
  { f: 88.5, nombre: 'Radio Estrella del Mar', texto: ['(Música ranchera, muy suave.)', 'LOCUTOR: ...y para los que están despiertos en Quemchi, en Achao, en Puerto Escondido: abríguense, que el temporal sigue toda la noche.'] },
  { f: 92.3, nombre: 'Noticias', texto: ['LOCUTORA: Radio Chiloé informa: la Armada mantiene cerrados los puertos de Quinchao por mal tiempo.', 'Se recuerda a la comunidad de Puerto Escondido que el corte de luz afecta a todo el sector costero.'] },
  { f: 96.1, nombre: 'Noticias viejas', texto: ['(Una voz con eco, como de otra época.)', 'LOCUTOR: ...julio de 1984. Continúa la búsqueda de Pedro Barría, desaparecido la noche del temporal...', 'LOCUTOR: ...julio de 1977... Rosa Barría...'], inquietante: true },
  { f: 99.7, nombre: 'Voces', texto: ['(Muchas voces superpuestas. Risas.)', 'VOZ: ¿Y el Matías? ¿No viene el Matías?', 'VOZ: Ya viene. Siempre viene.'], inquietante: true },
  { f: 101.9, nombre: 'La fiesta', texto: ['(La música del barco. Acordeón, guitarra, bombo. Se acerca y se aleja.)'], musica: true, inquietante: true },
  { f: 104.7, nombre: 'Frecuencia de Tomás', texto: ['(Estática. Un muchacho, muy cerca del micrófono.)', 'TOMÁS: Mati. Si me escuchas, ya empezó.', 'TOMÁS: Don Luis sabe. El libro de las deudas. La llave está donde guarda la plata.', 'TOMÁS: No vayas a la fiesta. Si vas igual... no tomes nada.'], clave: 'frecuencia' },
  { f: 77.7, nombre: 'Transmisión secreta', texto: DOCS['grabacion-abuelo'].texto, clave: 'secreta', inquietante: true },
];

export const DIALOGOS = {
  cabina: ['(Estática. Respiración.)', 'TOMÁS: ...Mati? Mati, no cuelgues.', 'TOMÁS: Prende mi radio. Te dejé la voz ahí. Los números que faltan están rayados aquí mismo, en la puerta.', '(Se corta. Del otro lado, alguien sigue escuchando.)'],
  mujerSin: ['MUJER: Andas buscando a alguien que no quiere que lo encuentren.', 'MUJER: El bosque te va a mentir. Sigue el rojo. El rojo es tibio.', '(No la mires a los ojos. Algo en su voz no termina de ser voz.)'],
  mujerCon: ['MUJER: Eso es mío. Me lo quitaron hace mucho, el día que se hundió el Aurora.', 'MUJER: Te voy a decir la verdad, entonces: el barco necesita que alguien quiera. Si nadie quiere, no zarpa.', 'MUJER: Y si llegas hasta el Capitán con el libro en la mano, no le preguntes nada. Rómpelo.'],
  mujerDespues: ['MUJER: Ya te dije lo que sé. Anda.'],
  invitadosSaludo: ['DON LUIS: ¡Matías! ¡Llegaste, pues, hombre!', 'SEÑORA MANSILLA: Siempre llegas a esta hora. Siéntate, que ya va a empezar el baile.', 'CÁRCAMO: ¿Te acuerdas del año pasado? ¿Del otro? ¿Del otro?'],
  brindis: ['DON LUIS: Un brindis por el pasajero. ¿Una chichita, Mati?'],
  mama: ['MAMÁ: (sin girarse) Mati. No me mires. Ya no tengo cara.', 'MAMÁ: Tu hermano está abajo, bajo la campana. Yo no puedo bajar. No estoy en el libro.'],
  tomas: ['(Un muchacho sentado en la litera, de espaldas. Tiene la chaqueta de Matías.)', 'TOMÁS: Me llamo Matías Barría. Vine a la fiesta.', 'TOMÁS: ...¿Mati? (se da vuelta; tiene tu cara, y después la suya)', 'TOMÁS: El Capitán está al fondo. Por el pasillo largo. No mires atrás, aunque te llame la mamá. Aunque te llame yo.'],
  capitan: ['(La música se detiene de golpe. Solo queda la lluvia.)', 'CAPITÁN: Barría.', 'CAPITÁN: Tu abuelo pidió pescado. Tu tía pagó. Tu tío pagó. Tu hermano pagó con tu nombre.', 'CAPITÁN: Esta noche el libro dice Matías. El libro no se equivoca: se equivocan los que escriben en él.', 'CAPITÁN: Elige.'],
};

export const FINALES = {
  regreso: { n: 1, titulo: 'El regreso', resumen: 'Volviste a casa al amanecer. Tomás se quedó en el barco.' },
  intercambio: { n: 2, titulo: 'El intercambio', resumen: 'Tomaste el lugar de tu hermano. Él te mira desde el muelle.' },
  celebracion: { n: 3, titulo: 'La celebración', resumen: 'Aceptaste la invitación. Llevas décadas en la misma fiesta.' },
  amanecer: { n: 4, titulo: 'El amanecer', resumen: 'Rompiste el ciclo. Los desaparecidos volvieron a casa.' },
};
