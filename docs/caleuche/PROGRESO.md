# El Caleuche — progreso y pruebas

Estado al 13 de diciembre de 2026. Todo lo de abajo se probó en Chromium
(Playwright) con WebGL por software (SwiftShader), no en una GPU real.
«Sin errores» significa que la consola no registró ningún `pageerror`.

## Hecho

- **Motor**: Three.js 0.160 local, render retro (resolución interna, vértices
  temblorosos, grano, tramado), calidades baja/media/alta, resolución
  dinámica, pausa con la pestaña oculta, recuperación del contexto WebGL.
- **Mundo**: casa familiar, pueblo, iglesia con campanario y pasadizo,
  cementerio y mausoleo, bosque, palafitos, muelle con faro y el Caleuche
  (cubierta, salón, camarotes, pasillo de proa, sala del capitán). Lluvia,
  relámpagos, niebla y mar.
- **Jugador**: caminar, correr con estamina, agacharse, inclinarse, puertas,
  examinar, esconderse, linterna con pilas y modo ahorro.
- **Narrativa**: 6 capítulos con objetivos, 23 documentos (10 esenciales),
  diario con pistas, inventario con objetos 3D que se giran, radio con dial.
- **Puzles**: foto, electricidad, frecuencia, campanas, descifrado, velas,
  luces del bosque, libro de pasajeros y pasillo. Cada uno tiene pistas
  progresivas, y hay una pista automática si llevas mucho rato atascado.
- **Entidades**: Marinero (patrulla, vista, oído, persecución, búsqueda),
  Invitados (solo se mueven cuando no los miras), Mujer de la orilla,
  apariciones del Hermano y el Capitán.
- **Eventos**: director de tensión con 11 sustos ambientales, unos 24 eventos
  de historia, disparadores por lugar, reloj con campanadas de medianoche y
  cordura oculta que altera la imagen y la foto de la pared.
- **Sonido**: Web Audio con espacialización, ambiente, efectos, murmullos de
  voz y el vals del Caleuche, que se degrada capítulo a capítulo. Volúmenes
  independientes y subtítulos de sonidos.
- **Finales**: 4 finales jugados en el motor, créditos, epílogo, escena
  posterior a los créditos y tarjeta para compartir (PNG 1200×630, con opción
  sin spoilers).
- **Guardado**: 3 ranuras, puntos de control, selección de capítulo (solo
  los capítulos alcanzados) y registro global de finales, documentos, logros
  y estadísticas. Claves: `caleuche_v1` y `caleuche_ajustes_v1`.
- **Controles**: teclado y ratón, táctil (joystick, deslizar para mirar,
  botones según el contexto) y mando.
- **Accesibilidad**: brillo, contraste, grano, lluvia, tamaño de subtítulos,
  sensibilidad, invertir eje Y, menos movimiento de cámara, sin balanceo,
  menos destellos, sin distorsión y modo de terror reducido. El aviso inicial
  permite activar estas opciones antes de empezar.
- **PoxStar**: entrada en `data/juegos.json` (gran estreno y destacado,
  «Terror · Misterio · Aventura · 3D · Un jugador», insignias Celular,
  Teclado, Mando, Horizontal y Guarda), ficha en `juegos/el-caleuche/`,
  portada, miniatura, 9 capturas reales, imagen OG, novedad, filtro
  «Terror», 12 logros en Mi PoxStar y lector del guardado para «Continuar
  jugando».

## Pruebas realizadas (resultados reales)

| Prueba | Resultado |
| --- | --- |
| Aviso → menú → nueva partida, HUD con el primer objetivo | pasa, sin errores |
| Capítulo 1 completo (carta, linterna, radio, casete, apagón, tablero por clics, ventana, salida) | pasa |
| Capítulo 2 (3 casas, cabina, 104,7, almacén, llave) | pasa |
| Capítulo 3 (sacristía, campanas, pasadizo, cifrado k = 7, velas, mausoleo) | pasa |
| Capítulo 4 (Mujer y collar, luces en 3 etapas, casete, ofrenda) | pasa |
| Capítulos 5 y 6 (invitación, llegada del barco, mamá, brindis, libro, Tomás, pasillo, Capitán) | pasa |
| Los 4 finales hasta la tarjeta, con el final y el logro registrados | pasa (amanecer y regreso, repetidos tras los últimos ajustes) |
| Guardar → recargar → Continuar | pasa |
| WebGL perdido y restaurado | pasa |
| Marinero: detecta con la linterna, persigue, atrapa y devuelve al punto de control | pasa |
| Invitados: se acercan de espaldas y se congelan al mirarlos | pasa, tras corregir que se trababan en la cubierta |
| Pasillo: mirar atrás reinicia y lo anota | pasa |
| Táctil emulado 844×390: joystick mueve, deslizar gira | pasa |
| Mando simulado: el stick mueve y gira, Start pausa | pasa |
| Portal: portada, filtro Terror, ficha, Mi PoxStar (logros 1/32 con una partida falsa, «continuar») | pasa, sin errores |
| Los otros 10 juegos y Mi PoxStar abren sin errores con el core modificado | pasa |

## Limitaciones conocidas

- **Rendimiento sin medir en hardware real**: en SwiftShader da unos 42 fps a
  960×540. No hay mediciones en un PC medio ni en un celular reales.
- **Voces**: son murmullos sintetizados, no habla. Todo el diálogo está
  escrito en los subtítulos, que no se pueden desactivar para los diálogos.
- **Mala hora**: si terminas el capítulo 3 antes de las 00:00 del juego, el
  logro se pierde en esa partida.
- **Sin verificar a fondo**: la calidad del sonido (solo se comprobó que el
  audio arranca y suena), todos los sustos ambientales uno por uno, y los
  logros Coleccionista e Hijo de la isla jugando de principio a fin.
- **Capturas** tomadas con WebGL por software: en una GPU real la imagen
  puede verse algo distinta.
- **Peso**: el juego entero (Three.js, módulos, CSS y fuentes) ocupa 1,3 MB
  en disco y unos 430 KB comprimido con gzip, muy por debajo de los 15 MB.
  Todo el contenido es procedural, así que no hay más descargas. Las
  imágenes del portal pesan entre 30 y 85 KB cada una.
