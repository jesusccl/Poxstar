# EL CALEUCHE — La música de los desaparecidos

Documento de diseño interno. Juego de terror psicológico en primera persona,
3D retro (estética de 32 bits), para PoxStar. Un jugador, 30–45 minutos,
4 finales. Chiloé, invierno de 1998.

> Inspirado en la mitología chilota. Puerto Escondido, la familia Barría y
> todos los hechos y personajes concretos son ficticios.

## 1. La verdad (lo que el jugador va reconstruyendo, nunca dicho de una vez)

- **1970.** Un temporal hunde la flota de Puerto Escondido (el naufragio del
  *Aurora*). Aurelio Barría, el abuelo, es el único que vuelve. Vuelve en un
  barco iluminado que navega contra el viento. Firma un pacto con su Capitán:
  al pueblo nunca le faltará pesca; a cambio, cada siete años el pueblo entero
  irá una noche a la fiesta del barco, y la familia Barría entregará a uno de
  los suyos como *pasajero*.
- **1977** se va Rosa Barría (tía). **1984**, Pedro Barría (tío).
- **1991** le toca a **Matías**, de 20 años. Su nombre se escribe en el libro
  de pasajeros y el pueblo le hace una tumba. Pero esa noche **Tomás**, el
  hermano menor, encierra a Matías en la bodega y sube en su lugar con su
  nombre. El papá, Raúl, lo sabía y lo permitió. A Matías le borran el
  recuerdo (el barco «arregla» la memoria de los que se quedan).
- Raúl se va de la casa poco después y muere solo en una cabaña del bosque,
  grabando casetes que nadie escucha.
- **1998, esta noche.** Se cumplen siete años. El barco viene a cobrar a un
  Barría. Elena, la mamá, piensa entregarse para que vuelva Tomás. Tomás,
  desde el barco (donde el tiempo corre distinto), escribe la carta fechada
  «mañana»: *no dejes que mamá abra la puerta*.
- **Ambigüedad deliberada:** el «Tomás» que aparece en ventanas y radios
  puede ser el barco usando su voz. El final 3 sugiere que Matías lleva
  décadas en la misma fiesta y que todo lo vivido es un recuerdo arreglado.

## 2. Mapa (metros; X este, Z sur; el mar al oeste)

```
             N (z −)
   cementerio ──── bosque (claros y senderos, cabaña, santuario)
       │  iglesia
       │    │
 mar   │  calle principal ── casas vecinas, cabina, paradero, almacén
  ~    │    │
  ~ muelle ─┤   casa familiar (este de la calle, patio y bodega atrás)
  ~  faro   │
  ~ palafitos (al suroeste, sobre el agua)
  ~ EL CALEUCHE (llega al final del muelle)
             S (z +)
```

| Zona | Centro aprox. | Contenido |
| --- | --- | --- |
| 01 Casa familiar | (16, 30) | dormitorio de Matías, de Tomás, cocina, comedor/living, baño, pasillo, ático (escalera), patio, bodega |
| 02 Calle principal | x=0, z −62…48 | 4 casas accesibles (Cárcamo, Oyarzún, Mansilla, Vera), postes, 2 autos, paradero, cabina |
| 03 Almacén Don Luis | (−15, 2) | estanterías, caja, radio, refrigeradores, trastienda, libro de deudas |
| 04 Iglesia | (0, −74) | bancas, altar, sacristía, campanario (escalera), pasadizo |
| 05 Cementerio | (32, −80) | tumbas, mausoleos, tumba de Matías, sendero al bosque |
| 06 Bosque | (90, −60) | claros unidos por senderos, linternas de colores, cabaña, santuario |
| 07 Palafitos | (−52, 40) | pasarelas a 1,8 m, casas Andrade y Ruiz |
| 08 Muelle | (−60, −18) | botes, caseta del cuidador, embarcadero, faro |
| 09 El Caleuche | atraca en (−96, −18) | cubierta, salón, comedor, camarotes, bodega, sala del capitán, sector imposible |

Referencias para orientarse: el faro (luz giratoria), el campanario, las
ventanas encendidas de la casa familiar y el barco iluminado. Atajos: el
pasadizo de la iglesia sale al cementerio; el bosque sale a los palafitos;
desde los palafitos una pasarela vuelve a la calle.

## 3. Capítulos y objetivos (tal como están implementados)

**1 · La carta** (casa). Leer la carta de Tomás → linterna → radio y casete
del cumpleaños → apagón (relámpago, golpes en la puerta) → restablecer la luz
en el tablero (puzle) → la televisión con estática → por la ventana, la figura
de la mamá camina hacia el mar → salir de la casa. Opcional: fotografía rota.

**2 · El pueblo vacío** (calle). Revisar 3 de las 4 casas abiertas (mesa
servida, televisor con el noticiario) → la cabina suena → en la radio, 104,7
(puzle) → almacén: libro de deudas y caja con la llave de la iglesia. Desde la
cabina patrulla el Marinero.

**3 · Los que volvieron** (iglesia, cementerio). Sacristía (registro
parroquial, partitura) → campanas en orden (puzle) → se abre el pasadizo:
diario cifrado de Tomás (puzle de descifrado) → velas de las tumbas en orden
(puzle) → mausoleo Barría: contrato y collar de conchas → hacia el bosque. A
las 00:00 suenan doce campanadas.

**4 · El bosque que recuerda**. La Mujer de la orilla (devolverle el collar)
→ luces del bosque en tres etapas (puzle: verde, blanco, la que se mueve) →
cabaña del papá: casete (Tomás fue en tu lugar) → santuario: dejar una vela
como ofrenda y el dibujo.

**5 · La fiesta**. Palafitos: invitación y carta de Andrade → el Caleuche
atraca en el muelle → subir. Salón: la mamá, el brindis de Don Luis
(decisión), carta de la mamá, libro de pasajeros (puzle) → Tomás → pasillo
de proa: no mirar atrás (si miras, vuelves al principio).

**6 · El precio**. El Capitán. Elección final.

## 4. Puzles (9)

| # | Puzle | Dónde | Solución | Ayuda |
| --- | --- | --- | --- | --- |
| 1 | Fotografía rota 2×2 (opcional) | casa | girar y ordenar los trozos | 3 pistas en el panel |
| 2 | Electricidad (7 interruptores) | casa | bajar Calefón y Bomba antes de subir el General | 3 pistas en el panel |
| 3 | Frecuencia de Tomás | radio, cap. 2+ | 104,7 | pistas en el diario y de Matías |
| 4 | Campanas | campanario | el orden de la partitura | anotadas tras 2 y 4 fallos |
| 5 | Diario cifrado | pasadizo | César con Ñ, desplazamiento 7 («tantos como los años que me fui») | anotadas tras fallos |
| 6 | Velas de las tumbas | cementerio | por año, según el registro parroquial | anotadas tras fallos |
| 7 | Luces del bosque | bosque | verde → blanco → la luz que se mueve | anotadas tras fallos |
| 8 | Libro de pasajeros | salón del barco | 1991, «M. Barría» en la página de la campana | 3 pistas en el panel |
| 9 | Pasillo sin mirar atrás | proa | caminar hasta el final sin girar | reinicio al mirar |

Fallar nunca bloquea. Además, si llevas varios minutos atascado en un
objetivo, Matías piensa en voz alta una pista (hasta 3 por objetivo).

## 5. Finales

| Final | Requisito | Opción ante el Capitán |
| --- | --- | --- |
| 1 El regreso | siempre | «Irte. Volver a casa antes del amanecer.» → epílogo «Siete años después» |
| 2 El intercambio | haber encontrado a Tomás | «Darle tu nombre. Tomar el lugar de Tomás.» |
| 3 La celebración | siempre | «Quedarte. Es una fiesta, después de todo.» |
| 4 El amanecer (secreto) | los 10 documentos esenciales, diario descifrado, collar devuelto, ofrenda dejada y no haber brindado | «Romper el libro.» |

Si el final secreto no está disponible, aparece una opción desactivada «…»
que dice qué falta sin nombrar la solución. Escena tras los créditos (final
4): la radio de la casa vuelve a captar la música.

## Logros (12)

La carta · Pueblo fantasma · Frecuencia perdida (secreto) · Mala hora
(secreto) · Invitado especial · Coleccionista · Sin mirar atrás · El último
pasajero · Amanece en Chiloé (secreto) · Siete años después · Todas las
historias · Hijo de la isla. Se guardan en `caleuche_v1` y se avisan a
PoxStar (`caleuche:<id>`); Mi PoxStar los lee de esa misma clave.

## 6. Arquitectura técnica

Página `caleuche.html` (raíz, como los demás juegos) + módulos ES en
`caleuche/js/`, Three.js 0.160 guardado en `caleuche/vendor/`. Todo estático.

| Módulo | Responsabilidad |
| --- | --- |
| `main.js` | arranque, bucle, estados (menú, juego, pausa, final) |
| `motor.js` | renderizador, resolución interna, postproceso retro, calidad, contexto WebGL |
| `texturas.js` | texturas pixeladas procedurales (canvas), materiales con «temblor» de vértices |
| `modelos.js` | piezas low poly: casas de tejuelas, palafitos, iglesia, muebles, botes, personas |
| `mundo.js` | construcción de las 9 zonas, luces, mar, lluvia, relámpagos, sectores |
| `fisica.js` | colisiones AABB en rejilla, suelo y escalones, rayos (vista, interacción) |
| `entrada.js` | teclado, ratón, táctil, mando |
| `jugador.js` | caminar, correr, agacharse, inclinarse, linterna, esconderse |
| `interacciones.js` | objetos interactuables, puertas |
| `inventario.js` | objetos, documentos, diario |
| `narrativa.js` | capítulos, objetivos, textos, diálogos, estado inicial por capítulo |
| `puzles.js` | puzles con panel (foto, electricidad, libro), pistas progresivas |
| `ia.js` | Marinero, Mujer de la orilla, Invitados, Hermano, Capitán |
| `eventos.js` | director de tensión, cordura oculta, 36 eventos |
| `sonido.js` | Web Audio: ambiente, efectos, voces, espacialización HRTF, reverberación |
| `musica.js` | el motivo del Caleuche y su degradación |
| `interfaz.js` | HUD, menús, inventario, diario, radio, subtítulos, ajustes, tarjeta |
| `finales.js` | escenas de los finales y créditos |
| `guardado.js` | 3 ranuras, puntos de control, registro global, estadísticas |
| `config.js` | ajustes y accesibilidad |
| `logros.js` | 12 logros propios + envío al sistema de PoxStar |

Claves de guardado: `caleuche_v1` (partidas y registro) y
`caleuche_ajustes_v1` (ajustes). No toca las claves de otros juegos.
