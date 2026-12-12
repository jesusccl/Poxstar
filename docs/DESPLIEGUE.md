# Despliegue

- `main` es producción: GitHub Pages publica la raíz en poxstar.com (archivo
  `CNAME`). No hay compilación en el servidor.
- Antes de publicar: `node tools/construir.mjs` y las pruebas de
  `docs/PRUEBAS.md`. Los archivos generados (`index.html`, `juegos/`,
  `mi-poxstar.html`, `404.html`, `sitemap.xml`, el catálogo dentro de
  `js/poxstar-core.js`) se suben al repo ya generados.
- El trabajo de PoxStar 2.0 está en la rama `claude/zealous-albattani-ubjkk7`.
  Para publicarlo: fusionar esa rama en `main`.
- Copia de seguridad: el estado anterior es el commit `7c1e17c` de `main`
  (también la etiqueta local `respaldo-pre-2.0`). Volver atrás = revertir el merge.
- El bot del canal (`.github/workflows/canal.yml`, cada 6 h) solo reescribe el
  bloque entre `<!-- canal:inicio -->` y `<!-- canal:fin -->` de `index.html`:
  sigue funcionando con la portada nueva.

## Lo que no existe (y qué haría falta)

- **Rankings globales**: no hay servidor, así que solo hay récords locales. Para
  tenerlos haría falta un backend propio (por ejemplo una función serverless con
  base de datos) con validación de puntuaciones en el servidor, límite de envíos
  por IP, moderación de nombres y sin datos personales. La interfaz pensada es
  `POST /api/records {juego, puntos, alias}` y `GET /api/records?juego=…`. No se
  creó ningún servicio ni cuenta.
- **Vistas previas en vídeo**: hoy las tarjetas pasan capturas reales. Para
  vídeo: clips MP4/WebM de 4–6 s, sin sonido, menos de 1 MB, en `img/` y un
  campo `video` en `data/juegos.json`; el portal tendría que cargarlos solo al
  pasar el ratón.
- **Analítica**: ninguna. Ver «Analítica» en `docs/POXSTAR-CORE.md`.
