# Agregar un juego

Todo sale de `data/juegos.json`. No hay que tocar la portada a mano.

1. Pon el juego en la raíz: `mi-juego.html` (su URL nunca debe cambiar después).
2. Al final de su `<body>`:
   `<script src="js/poxstar-core.js" data-juego="mi-juego" defer></script>`
3. Imágenes en `img/` (WebP): portada 16:10 o 16:9 y 2–4 capturas reales.
   Opcional: `img/og/mi-juego.jpg` de 1200×630 para redes.
4. Agrega una entrada a `data/juegos.json` (copia una existente). Campos:
   - `id`, `titulo`, `url`, `externo`, `arcade`, `alta` y `actualizado`
     (fechas reales, por ejemplo la del commit), `resumen`, `descripcion`.
   - `generos`, `modos` (`online`, `local`, `un-jugador`), `etiquetas`
     (`nuevo`, `estreno`, `actualizado`, `multijugador`, `arcade`, `destacado`,
     `en-desarrollo`), `palabras` (sinónimos para el buscador).
   - `acento` (3 colores), `portada`, `hero` (si va al carrusel), `capturas`.
   - `compat`: `tactil`, `teclado`, `mando`, `horizontal` y `comprobado`, que dice
     **cómo** se comprobó. Si no se ha probado, usa `null`: nunca inventes
     compatibilidad.
   - `guardado`: tipo (`progreso`, `record`, `preferencias`, `servidor`) y las
     claves de `localStorage` que usa.
   - `controles`, `comoJugar`.
5. Para el carrusel, añade el `id` a `destacados`.
6. Si tiene novedades, agrégalas a `data/novedades.json` con su fecha real.
7. Ejecuta `node tools/construir.mjs`. Regenera la portada, `juegos/mi-juego/`,
   Mi PoxStar, la 404, el catálogo del core y `sitemap.xml`.
8. Si el juego guarda progreso, añade su lector en `lectores` de
   `js/poxstar-core.js` (solo lectura) para que «Continuar» y los logros lo vean.
9. Prueba según `docs/PRUEBAS.md`.
