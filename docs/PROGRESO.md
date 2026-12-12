# PoxStar 2.0 — progreso

Archivo vivo para retomar el trabajo si la sesión se corta. Rama de trabajo:
`claude/zealous-albattani-ubjkk7`. **Nada se publica en `main` (producción)
sin autorización explícita.** Respaldo: `main` en `7c1e17c` (estado previo) y
la etiqueta local `respaldo-pre-2.0` (el push de etiquetas está bloqueado en
este entorno; `main` sirve de respaldo).

## Auditoría (fase 1) — hecha

- Stack: HTML/CSS/JS plano, sin build, GitHub Pages desde `main`, CNAME poxstar.com.
- 11 juegos; 10 en el repo y República de Lemuy en un servidor externo
  (https://dell.taila1b256.ts.net/, depende de que esté encendido).
- Almacenamiento (solo localStorage, ningún IndexedDB):
  - Battle Universe: `bu_progreso_v1`, `bu_rapida_v1`, `bu_ajustes_v1`, `bu_desafio_v1`
  - Polemon: `polemon_save_v1` (partida completa)
  - Putup: `putup-v1` (partida completa)
  - Furious Cars 2: `fc2_best_<vueltas>`, `fc2_car`, `fc2_laps`, `fc2_map`, `fc2_mode`, `fc2_mute`, `fc2_quality`, `fc2_rel`
  - Pichanga: `pichanga-name`, `pichanga-prefs`, `pichanga-mute` (sin partidas guardadas)
  - Furious Cars 1: `furiousCarsBest`, `furiousCarsColor`, `furiousCarsHouses`, `furiousCarsMode`, `furiousCarsMoney`, `furiousCarsMuted`, `furiousCarsRadio`
  - Carrera Loca: `carreraLocaBest`, `carreraLocaColor`, `carreraLocaMuted`
  - BREACH: `pox-breach-best` · NEON RUNNER: `pox-runner-best` · DAEMON: `pox-daemon-best`
  - Portada: `pox-theme`
- Multijugador: solo Pichanga (PeerJS, navegador a navegador; ya tiene sala
  privada, código, enlace #sala=, partida rápida y compartir nativo).
- Mando: Pichanga y Furious Cars 2 (getGamepads). Pantalla completa: ninguno.
- Medición inicial de la portada (Lighthouse 12, local): móvil y escritorio
  100/100/100/100 (rendimiento, accesibilidad, buenas prácticas, SEO);
  LCP 1,3 s móvil / 0,3 s escritorio; CLS 0,007; TBT 0 ms.
- Capturas del estado original en 8 tamaños (scratchpad `cap/antes-*`), sin
  desbordes ni errores de consola.

## Plan

1. Datos centralizados `data/juegos.json` + `data/novedades.json` y un
   generador `tools/construir.mjs` que escribe los bloques de la portada, las
   fichas `juegos/<slug>/`, el sitemap y los contadores.
2. PoxStar Core (`js/poxstar-core.js`): almacenamiento propio versionado
   (`poxstar_v1`), eventos, sesiones, favoritos, recientes, logros, avisos.
3. Portal (`js/portal.js`, `css/poxstar.css`): hero de destacados, buscador,
   filtros, orden, favoritos, continuar jugando, sorpresa, vistas previas,
   arcade con récords reales, novedades, Lemuy + isladelemuy.cl, barra inferior móvil.
4. Mi PoxStar (`mi-poxstar.html`): perfil local, logros, estadísticas,
   exportar/importar/borrar.
5. Integración en los juegos: script del core con `data-juego` (registro de
   sesiones); piloto con eventos en Battle Universe.
6. Pichanga: copiar código, WhatsApp, QR local (agente «pichanga»).
7. Imágenes: capturas reales nuevas y Open Graph 1200×630 (agente «imagenes»).
8. SEO, 404, accesibilidad, rendimiento, pruebas en 8 tamaños, documentación.

## Estado (12-12-2026)

- [x] Fase 1 auditoría
- [x] Datos + generador
- [x] Core
- [x] Portal
- [x] Mi PoxStar y logros
- [x] Integración en juegos (10 internos; evento piloto en Battle Universe)
- [x] Pichanga: copiar código, WhatsApp, QR local
- [x] Imágenes: capturas nuevas y Open Graph 1200×630
- [x] Fichas por juego, SEO, 404, anclajes antiguos
- [x] Pruebas y medición (ver docs/PRUEBAS.md)
- [x] Documentación
- [ ] Publicar en producción (`main`): **pendiente de autorización**

## Pendiente / ideas

- Más eventos desde los juegos (sector ganado en BU, gol en Pichanga…) para
  logros en el momento, no al volver a la portada.
- Probar en teléfonos reales, Safari y Firefox.
- BREACH // 2044: en móvil la cabecera del juego se sale por la derecha (ya
  pasaba antes; no se tocó el juego).
- Rankings globales: requieren backend (ver docs/DESPLIEGUE.md).
