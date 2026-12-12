# PoxStar Core

`js/poxstar-core.js` es la librería compartida del sitio: perfil local, sesiones
de juego, favoritos, recientes, logros y avisos. No tiene dependencias, no envía
nada a ningún servidor y **los juegos funcionan igual si no carga** (todas las
llamadas desde un juego van protegidas con `if (window.PoxStar)`).

## Cómo se carga

- En la portada, Mi PoxStar y las fichas: `<script src="js/poxstar-core.js">`.
- En cada juego interno, al final del `<body>`:

  ```html
  <script src="js/poxstar-core.js" data-juego="battle-universe" defer></script>
  ```

  Con `data-juego` el core abre una sesión de ese juego al cargar (cuenta
  sesiones, días y segundos con la pestaña visible) y la cierra al salir.

## Almacenamiento

- Una sola clave: `localStorage['poxstar_v1']`, con campo `version` y una función
  `migrar()` que completa y sanea cualquier dato viejo o dañado.
- Si `localStorage` no está disponible (modo privado estricto), todo sigue
  funcionando en memoria durante la visita.
- El core **solo lee** las partidas de los juegos (nunca las escribe ni borra):
  `polemon_save_v1`, `putup-v1`, `fc2_best_*`, `bu_progreso_v1`, `bu_desafio_v1`
  y los récords de los arcades (`carreraLocaBest`, `pox-breach-best`,
  `pox-runner-best`, `pox-daemon-best`, `furiousCarsBest`).

## API (`window.PoxStar`)

| Llamada | Qué hace |
| --- | --- |
| `version`, `disponible`, `catalogo` | Versión, si el almacenamiento funciona, lista de juegos (la escribe `tools/construir.mjs`). |
| `events.on(nombre, fn)` / `off` / `emit(nombre, datos)` | Bus de eventos. `on('*', fn)` escucha todos. `emit` también evalúa los logros. |
| `perfil.get()` / `perfil.set({alias, avatar})` | Perfil local (alias de 24 caracteres como máximo, avatar 0–11). |
| `prefs.get()` / `prefs.set({avisos, sonido})` | Preferencias de avisos de logros. |
| `juego.iniciar(id)` | Abre una sesión (lo hace solo con `data-juego`). |
| `juego.lanzado(id)` | Registra que se abrió un juego externo (Lemuy) desde PoxStar. |
| `juego.datos(id)` | Lee (solo lectura) lo que el juego guardó: récord, capturas, estrellas… |
| `juego.registro(id)` | Sesiones, segundos, primera y última vez de ese juego. |
| `favoritos.es(id)` / `alternar(id)` / `lista()` | Favoritos. |
| `recientes(n)` | Últimos juegos abiertos. |
| `tiempoTotal()` | Segundos jugados desde que existe Mi PoxStar. |
| `logros.lista()` / `evaluar()` / `insignia(id, tam, apagada)` | Logros y su insignia SVG en pixel art. |
| `avisar(texto, logro?)` | Aviso discreto abajo de la pantalla (respeta la preferencia). |
| `exportar()` / `importar(json)` / `borrar()` | Copia de seguridad del perfil; borrar no toca partidas de juegos. |

## Eventos que existen hoy

Del portal: `game_launch`, `featured_click`, `gallery_opened`, `filter_used`,
`search`, `surprise`, `preview_shown`, `score_shared`, `video_play`.
Del core: `game_started`, `favorite_changed`, `profile_changed`.
De los juegos: `planet_conquered` (Battle Universe, piloto).

Para emitir uno desde un juego:

```js
if (window.PoxStar) try { PoxStar.events.emit('planet_conquered', { gameId: 'battle-universe' }); } catch (e) {}
```

## Analítica

No hay ninguna analítica instalada. Si algún día se quiere medir, el punto de
enganche es uno solo y respeta la privacidad:

```js
PoxStar.events.on('*', function (datos, nombre) { /* enviar nombre + datos a un servicio propio y sin cookies */ });
```

No hay que tocar los juegos ni el portal para eso.
