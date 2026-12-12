# Cambios

## 2.0 — diciembre de 2026 (rama `claude/zealous-albattani-ubjkk7`, sin publicar)

### Nuevo
- Datos centralizados: `data/juegos.json` y `data/novedades.json` (fechas
  sacadas del historial de git). `tools/construir.mjs` genera todo lo demás.
- Portada rediseñada: cabecera de marca un 42 % más baja en escritorio (con la
  animación del logo), carrusel de 6 destacados, accesos rápidos, «Continuar
  jugando», catálogo completo (4/3/2/1 columnas), POXSTAR ARCADE, novedades,
  sección de Lemuy con enlace a isladelemuy.cl, canal, estudio y pie.
- Buscador con acentos, errores de tipeo, sinónimos y búsqueda parcial; 12
  filtros; 4 órdenes (sin popularidad inventada); contador; restablecer;
  sugerencias sin resultados; «Dame una sorpresa» (compatible con el
  dispositivo y, si se puede, algo que no hayas jugado).
- Vistas previas con capturas reales al pasar el ratón (500 ms) o con botón en móvil.
- Favoritos, recientes y «Continuar»/«Volver a jugar» según haya partida guardada.
- Mi PoxStar (`mi-poxstar.html`): perfil local sin cuenta, 12 avatares en pixel
  art, cifras, historial, logros, preferencias, exportar/importar y borrar con
  confirmación (no toca las partidas de los juegos).
- 20 Logros PoxStar con insignias en pixel art, avisos discretos y tarjeta para compartir.
- PoxStar Core (`js/poxstar-core.js`) cargado en los 10 juegos internos; piloto
  de evento en Battle Universe (planeta conquistado).
- Arcade: récords reales de cada arcade y tarjeta para compartir el récord.
- Una ficha por juego en `juegos/<id>/` con migas, capturas, cómo jugar,
  controles, compatibilidad comprobada, guardado, logros y relacionados.
- Pichanga: copiar código, compartir por WhatsApp, QR generado en el navegador
  y ayuda de controles según el dispositivo.
- SEO: títulos y descripciones por página, canonical, Open Graph y Twitter,
  imágenes OG 1200×630 por juego, Schema.org (WebSite, Organization,
  VideoGame, BreadcrumbList), sitemap con las fichas, 404 propia.
- Barra inferior en móvil: Inicio, Juegos, Arcade, Favoritos, Perfil.

### Se mantiene
- Las URLs de los 11 juegos y los anclajes antiguos de la portada (`#jugar`,
  `#pichanga`, `#polemon`, `#furious`, `#lemuy`, `#putup`, `#battle-universe`).
- Mecánicas, gráficos, sonidos y partidas guardadas de todos los juegos: a cada
  juego solo se le añadió una línea (el script del core) y a Battle Universe un
  evento protegido.
- Sin anuncios, compras, cuentas ni rastreadores.

### Rendimiento
- Fichas emergentes en `<template>`, imágenes ocultas del carrusel diferidas,
  script de tema en línea, fuente de respaldo con métricas de Archivo.
  Resultados en `docs/PRUEBAS.md`.
