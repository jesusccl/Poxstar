# Pruebas

## Servidor local

```bash
node tools/construir.mjs            # regenera portada, fichas, core y sitemap
python3 -m http.server 8000         # y abrir http://localhost:8000
```

`python3 -m http.server` no comprime. Para medir rendimiento como en GitHub
Pages (que sirve con gzip) usa un servidor con compresión; si no, Lighthouse
penaliza el HTML de 135 KB, que comprimido pesa unos 26 KB.

## Lista de comprobación

- **Portada**: carrusel (flechas, puntos, pausa, teclado ← → con el foco dentro,
  deslizar en móvil, se para al pasar el ratón o al cambiar de pestaña, empieza
  pausado con «reducir movimiento»); buscador (acentos, errores: «polemn» →
  Polemon; sinónimos: «futbol» → Pichanga; sin resultados muestra sugerencias);
  los 12 filtros; los 4 órdenes; contador; restablecer; favoritos; «Dame una
  sorpresa»; vistas previas (500 ms al pasar el ratón, botón en móvil); fichas
  con capturas; arcade con récords y tarjeta para compartir.
- **Anclajes antiguos**: `/#jugar`, `/#pichanga`, `/#polemon`, `/#furious`,
  `/#lemuy`, `/#putup`, `/#battle-universe`, `/#canal`, `/#juegos`.
- **Mi PoxStar**: alias, avatar, cifras, continuar, favoritos, logros, historial,
  preferencias, exportar → borrar (pide escribir BORRAR) → importar. Comprobar
  que borrar el perfil **no** toca `polemon_save_v1`, `putup-v1`, `bu_*`, etc.
- **Juegos**: abrir los 11 desde el catálogo; los 10 internos cargan el core sin
  errores y registran la sesión.
- **Fichas** `juegos/<id>/` y `404.html`.
- **Tamaños**: 360×800, 390×844, 412×915, 768×1024, 1024×768, 1366×768,
  1440×900, 1920×1080, en tema claro y oscuro: sin scroll horizontal, sin
  imágenes rotas, sin errores en consola.

## Resultados medidos (12-12-2026, Chromium headless, servidor local con gzip)

Lighthouse 12, rendimiento / accesibilidad / buenas prácticas / SEO:

| Página | Móvil | Escritorio |
| --- | --- | --- |
| Portada antes (main) | 100 / 100 / 100 / 100 · LCP 0,9–1,0 s | 100 / 100 / 100 / 100 · LCP 0,2 s |
| Portada 2.0 | 99 / 100 / 100 / 100 · LCP 2,0 s · CLS 0 · TBT 10–50 ms (5 de 5 mediciones) | 100 / 100 / 100 / 100 · LCP 0,7 s · CLS 0,004 |
| Ficha `juegos/battle-universe/` | 100 / 100 / 100 / 100 · LCP 1,7 s | 100 / 100 / 100 / 100 · LCP 0,4 s |
| Mi PoxStar | 100 / 100 / 100 / 100 · LCP 0,9 s · CLS 0,043 | 100 / 100 / 100 / 100 · LCP 0,2–0,3 s |

La portada 2.0 hace mucho más que la anterior y en móvil simulado tarda más en
pintar la imagen principal (2,0 s frente a 0,9 s), aunque sigue por debajo de
2,5 s. Medido sin limitar la CPU ni la red, el LCP observado es de unos 130 ms.
INP no se puede medir en laboratorio: TBT (su aproximación) queda en 10–50 ms.

QA automático en los 8 tamaños × 2 temas × 4 páginas (portada, ficha, Mi
PoxStar, 404): sin scroll horizontal, sin imágenes rotas, sin errores de consola.

## No probado

- Dispositivos físicos: todo lo táctil se probó con emulación de Chromium
  (Pixel 7, 390×844), no en teléfonos reales.
- Safari y Firefox.
- Partidas online de Pichanga con otras personas (no se entró a salas públicas).
- República de Lemuy por dentro (es un servidor externo; solo se comprobó que
  responde).
