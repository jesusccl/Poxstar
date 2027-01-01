# Furious Karts 3: prototipo de carrera

Primera entrega jugable: el **Barrio Muelle Viejo**, un barrio portuario pequeño,
y una carrera cronometrada desde la plaza de salida hasta el arco del muelle.

Es un prototipo interno. No está enlazado desde la portada, no figura en
`data/juegos.json` y no carga `js/poxstar-core.js` (no registra sesiones ni
logros). La página lleva `noindex`. Está publicada para
probarla en `poxstar.com/prototipos/furious-karts-3/`, sin enlace desde la portada.

## Arrancar

```bash
cd prototipos/furious-karts-3
python3 -m http.server 8000
# abrir http://localhost:8000
```

Hay que servirlo: con doble clic (`file://`) los módulos ES no cargan. No hace
falta conexión, porque three.js r160 está en `vendor/`, copiado de
`caleuche/vendor/`. Las piezas de postproceso (`vendor/addons/`) son las
oficiales de la misma versión, copiadas del paquete `three@0.160.0`.

Calidad del postproceso: es automática (alta en escritorio, baja en pantallas
táctiles). Para forzarla, añade `#post=alta`, `#post=baja` o `#post=no` a la
dirección y recarga.

## Controles

| | Teclado | Táctil | Mando |
|---|---|---|---|
| Acelerar / frenar y reversa | W / S o ↑ / ↓ | ▲ / ▼ | RT / LT |
| Girar | A / D o ← / → | ◀ / ▶ | stick izquierdo |
| Freno de mano | Espacio | MANO | B / X |
| Reiniciar | R | ↺ | Select |
| Correr (desde explorar o en la meta) | Enter | CORRER | Y |
| Explorar (menú, pausa o meta) | E | botón en pausa | — |
| Pausa | Esc o P | II | Start |
| Cámara cercana / alta | C | CÁM | — |
| Fantasma, sonido | G, M | — | — |

## Las rutas

Todas salen de la misma plaza y llegan al mismo arco. Ningún marcador las
señala.

- **Avenida del Puerto**: es la más directa. Termina en la curva de la Aduana,
  un giro de 90° muy cerrado con cheurones y tableros a 150, 100 y 50 m. Para
  pasarla hay que bajar a unos 45 km/h; si entras pasado, chocas contra la
  fachada.
- **Costanera**: sale a la derecha justo después de la línea. Es ancha, sus
  curvas son abiertas y tiene baranda y farolas fuera de la calzada. Es más
  larga, pero se recorre a fondo sin chocar.
- **Mercado**: un callejón de adoquines detrás de los puestos que dan a la
  avenida. Su boca queda bajo los toldos y, a velocidad, la fila de puestos
  parece entera; solo asoman las guirnaldas de luces. Tiene cajones a los lados
  y se ahorra la curva de la Aduana.
- Hay además una variante por la **Calle del Faro** (de la avenida a la
  costanera) y una calle sin salida que sube a un mirador, por ahora sin uso.

Tiempos del piloto automático de pruebas, que conduce con prudencia: Mercado
19,1 s, Avenida 21,4 s, Costanera 24,1 s y Calle del Faro 29,1 s.

## Qué ayuda a querer otra vuelta

- Al cruzar la meta, la pantalla muestra el tiempo, la ruta usada, la
  comparación con tu récord y un tablero con las rutas. Las que nunca has
  terminado aparecen como «???».
- Bajo el tablero aparece un rumor sobre una ruta pendiente que da una pista
  sin decir dónde está.
- En la carrera siguiente corre el **fantasma** de tu mejor tiempo. Puede ir
  por otra ruta, y así ves por dónde te ganas a ti mismo.
- El **minimapa** solo dibuja las calles que ya pisaste.

## Reglas del cronómetro

Están en `js/carrera.js` y no dependen de three.js, para que un servidor futuro
pueda aplicarlas igual.

1. El cronómetro arranca al terminar la cuenta atrás. Durante la cuenta el auto
   queda retenido.
2. Unos puntos de control invisibles registran la primera vez que pasas por
   cada uno.
3. El cronómetro se detiene solo si cruzas el arco hacia el este, entre sus
   pilares, después de haber completado en orden la firma de alguna ruta y el
   control de la recta final.
4. Un salto de más de 3 m en un paso de física, es decir, un teletransporte,
   invalida la carrera.
5. Si cruzas la meta sin un recorrido válido, el juego te avisa y el
   cronómetro sigue corriendo.
6. Reiniciar crea el estado de carrera desde cero. Los récords, el fantasma y
   el mapa descubierto se guardan en `localStorage` (`fk3proto_v1`) y no se
   borran al reiniciar; el botón de pausa «Borrar récords y mapa» los elimina.

## Archivos

| Archivo | Qué hace | three.js |
|---|---|---|
| `js/mapa.js` | Calles, plazas, costa, manzanas, puestos, árboles, autos estacionados, controles y rutas | no |
| `js/mundo.js` | Construye las colisiones del barrio | no |
| `js/colision.js` | Rejilla espacial de círculos y cajas (de FC2) | no |
| `js/auto.js` | Física del kart (modelo de FC2 más subviraje y colisiones) | no |
| `js/carrera.js` | Cuenta atrás, cronómetro y validación | no |
| `js/piloto.js` | Piloto automático, solo para pruebas | no |
| `js/escena.js` | Dibujo del barrio y del kart: cielo, sol con sombras, fachadas con balcones, toldos y letreros, cables, árboles, autos estacionados, vendedores, mar, marcas de frenada y humo; el kart (carrocería curva generada en código, piloto con casco, llantas de cinco radios) | sí |
| `js/ruido.js` | Ruido procedural: genera la textura al cargar y la aplica a suelos, fachadas, árboles y mar (también da las nubes) | sí |
| `js/relieve.js` | Mapas de normales, rugosidad y oclusión ambiental generados al cargar: adoquines, baldosas, asfalto, madera, corteza y neumáticos | sí |
| `js/cielo.js`, `cielo/` | Cielo HDRI de Poly Haven (CC0, ver `cielo/LICENCIA.txt`): fondo, reflejos y color de la niebla | sí |
| `js/luz.js` | Sombras suaves (penumbra según la distancia en escritorio) y dispersión subsuperficial en copas, palmas, toldos y piel | sí |
| `js/postproceso.js` | Filtros sobre la imagen: sombreado de contacto, brillo, color de tarde y antialiasing | sí |
| `js/camara.js` | Cámara de persecución que no atraviesa fachadas | sí |
| `js/entrada.js` | Teclado, táctil y mando | no |
| `js/hud.js` | Cronómetro, minimapa y resultados | no |
| `js/sonido.js` | Motor, derrape y golpes con Web Audio | no |
| `js/registros.js` | Récords, fantasma y mapa descubierto | no |
| `js/main.js` | Bucle de juego y ganchos `#debug` | sí |

## Pruebas

```bash
node prototipos/furious-karts-3/pruebas/simular.mjs      # sin navegador: calles, atajos, rutas, reglas
node prototipos/furious-karts-3/pruebas/navegador.cjs    # Chromium con Playwright: escritorio + táctil emulado
```

Con `#debug` en la URL queda disponible `window.__fk3`, con `sim(segundos,
ruta)`, `correr()`, `explorar()`, `estado()`, `teleport(x, z)` y
`vista(x, z, h)`.

Ver `DISENO.md` para la visión del juego completo y lo que queda pendiente.
