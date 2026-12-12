# Logros PoxStar

20 logros locales, definidos en el arreglo `LOGROS` de `js/poxstar-core.js`. Se
guardan con su fecha en `poxstar_v1.logros` y se ven en Mi PoxStar y en la ficha
de cada juego. Las insignias son estrellas en pixel art generadas como SVG (sin
imágenes), con el color de su categoría.

## Cómo se desbloquean

Cada logro tiene **una** de estas dos formas:

- `cumple: function () { … }` — una condición que se revisa al cargar y tras cada
  evento. Puede mirar el perfil (sesiones, días, favoritos) o leer, sin
  modificar, la partida de un juego (`datosDeJuego('polemon').capturas >= 30`).
- `evento: 'nombre'` — se desbloquea cuando un juego emite ese evento.

Solo se desbloquea lo que de verdad pasó: nada se regala ni se inventa. Los
logros de tiempo y sesiones cuentan desde que existe Mi PoxStar (diciembre de
2026), no antes.

## Lista actual

| id | Cómo |
| --- | --- |
| primera-partida, explorador, coleccionista | Probar 1, 5 y todos los juegos. |
| favorito | Guardar un favorito. |
| jugador-frecuente | Jugar en 5 días distintos. |
| una-hora | 1 hora de juego sumada. |
| arcade-lover | Probar los 5 arcades. |
| primer-record | Un récord guardado en algún arcade. |
| pichanga-saque | Entrar a Pichanga. |
| bu-primer-planeta | Evento `planet_conquered` de Battle Universe. |
| bu-primer-sector, bu-tres-estrellas, bu-campana, bu-desafio | Leen `bu_progreso_v1` / `bu_desafio_v1`. |
| polemon-captura, polemon-coleccion, polemon-medalla | Leen `polemon_save_v1` (1 captura, 30 especies, 1 medalla). |
| putup-video | Lee `putup-v1` (un vídeo publicado). |
| fc2-meta | Hay un mejor tiempo `fc2_best_*` (terminar una carrera). |
| lemuy-viaje | Abrir República de Lemuy desde PoxStar. |

## Agregar un logro

1. Añade un objeto a `LOGROS` con `id`, `cat`, `titulo`, `texto`, `juego` (si es
   de un juego) y `cumple` o `evento`.
2. Si usa un evento, emítelo desde el juego con la guarda `if (window.PoxStar)`.
3. Ejecuta `node tools/construir.mjs` para refrescar las fichas.

## Avisos y tarjeta para compartir

Al desbloquear un logro aparece un aviso breve abajo (se puede apagar en Mi
PoxStar → Preferencias). En Mi PoxStar, «Crear tarjeta de mis logros» dibuja una
imagen 1080×1080 en un `<canvas>` para compartir o descargar.
