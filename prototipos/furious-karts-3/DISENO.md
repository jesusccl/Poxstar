# Furious Karts 3: diseño y alcance del prototipo

> Idea central: quien explora la ciudad y aprende sus rutas corre mejor.

Este documento separa lo que **ya funciona** en el prototipo de lo que es
**visión**. Nada de la sección «Visión» está implementado, aunque algunas
piezas del prototipo se diseñaron para no impedirlo.

## Lo que hay (entrega 1)

- Un barrio portuario de unos 720 × 450 m, el Barrio Muelle Viejo (nombre
  provisional). Tiene avenida, costanera, mercado, Calle del Faro, Calle Alta
  con mirador, plaza de salida y un muelle con faro y grúas.
- Un kart con el modelo de conducción de Furious Cars 2. Se le añadieron un
  límite de agarre lateral para que las curvas cerradas obliguen a frenar,
  colisión con todo el entorno y una cámara que no atraviesa fachadas.
- Una carrera cronometrada con tres rutas a la misma meta y una variante. Se
  valida el recorrido, se puede reiniciar en cualquier momento y hay un modo
  libre para explorar.
- Récords por ruta, el fantasma de la mejor carrera y un minimapa que se
  revela al recorrerlo. Todo es local y no oficial.
- Controles de teclado, táctiles y de mando.

### Decisiones técnicas

- **Motor:** no cambia. Es three.js r160, la misma versión que FC2. FC2 la toma
  de jsDelivr; aquí se usa una copia local que ya existía en `caleuche/vendor/`,
  para no depender de la red. El postproceso usa los módulos oficiales de
  `examples/jsm` de la misma versión (r160), copiados en `vendor/addons/` con
  su licencia MIT. Son complementos del mismo motor, no otro motor.
- **Sin build ni npm**, como el resto del sitio. Son módulos ES servidos tal
  cual.
- **Separación datos/lógica/dibujo:** el mapa, las colisiones, la física, la
  carrera y el piloto de pruebas no dependen de three.js. Por eso las rutas se
  verifican en Node y, el día que haya servidor, esa misma lógica puede validar
  tiempos.
- **Física con paso fijo de 1/120 s**, para que el comportamiento no dependa de
  los fps del dispositivo, salvo por debajo de 10 fps, donde el juego se
  ralentiza.
- **Las manzanas ocupan su celda entera**, para que no queden rendijas entre
  edificios. Una prueba de conectividad comprueba que no hay atajos
  accidentales: ya encontró dos en el patio del mercado, que se cerraron.

## Visión que el prototipo preserva (no implementada)

### Historia
Una crew que progresa carrera a carrera, con finales secretos y la opción de
seguir jugando tras los créditos.
*Hoy:* no hay historia. `RUTAS` y `CONTROLES` en `mapa.js` son datos, así que
cada carrera de la historia podrá ser otra configuración de salida, meta y
firmas, sin tocar la lógica.

### Modo libre online
Explorar con amigos, crear recorridos y compartir desafíos de tiempo. No hay
robos en ningún modo. También habrá interacciones cotidianas, como comprar y
comerse una manzana.
*Hoy:* el modo libre existe, pero es para un solo jugador y sin conexión; no
hay interacciones. Cada carrera guarda una traza cada 50 ms (la que usa el
fantasma) y la validación es una función pura; ambas cosas son la base para
validar recorridos y desafíos en un servidor. Los puestos del mercado son el
sitio natural para la primera compra.

### Accidentes
Tras un choque grave o una caída al agua: fundido lento y reaparición en el
hospital. El auto se repara con dinero del juego y, si no alcanza, una carrera
corta con un vehículo prestado permite recuperarse.
*Hoy:* nada de eso. `Auto.paso()` devuelve la velocidad de cada impacto, que es
el dato para decidir qué es un «choque grave». La baranda del malecón impide
caer al agua, así que el prototipo no necesita reaparecer al jugador. Cuando
exista el hospital habrá que abrir tramos sin baranda.

### Cabaña secreta
Un club de corredores deja pistas en el entorno, sin marcador ni aviso.
Encontrar la cabaña desbloquea «Envidia para los envidiosos», el superdeportivo
más rápido del juego, y un desafío de tiro opcional: pistolas realistas que
disparan munición dentro del videojuego, blancos, barra de vida y regreso al
hospital al agotarla, sin violencia gráfica.
*Hoy:* no hay pistas, cabaña, superdeportivo ni desafío de tiro. El kart lee sus
parámetros de un objeto (`KART` en `auto.js`), así que un segundo vehículo es
otro objeto de parámetros y otro modelo. El rumor del tablero de resultados y
el minimapa que se revela al recorrerlo prueban, a pequeña escala, el tono de
pistas sin marcador.
*A tener en cuenta:* que las armas sean realistas, aunque no haya violencia
gráfica, puede influir en la clasificación por edad del juego y en el público
de PoxStar. Conviene decidirlo antes de construir ese desafío.

### Truco oficial `WW +velocidad 100000000`
Un turbo absurdo y reversible en el modo libre privado, exagerado con cámara y
sonido sin romper la física. En el futuro online, el servidor debe impedirlo
en carreras públicas y tablas de tiempos.
*Hoy:* no está implementado y no se puede escribir en ningún sitio.
`Auto.mult` (siempre 1) es el punto donde se aplicará. Una forma de hacerlo
sin romper la física es mantener el paso fijo y limitar el desplazamiento por
paso, quizá con subpasos. Cualquier carrera con `mult ≠ 1` tendrá que marcarse
como no oficial, y el servidor deberá rechazarla. Los récords actuales son
locales y fáciles de editar en `localStorage`: no son oficiales en ningún caso.

## Pendiente y conocido

- **No probado en teléfonos reales.** Todo lo táctil se probó con la emulación
  de Chromium (Pixel 7: pantalla, toques y dos dedos a la vez). Falta jugar en
  un teléfono real, sobre todo para medir el rendimiento y comprobar que los
  botones no tapan la calle.
- **Rendimiento sin medir en hardware real.** En el contenedor de pruebas
  Chromium dibuja por software, a pocos fps. Con los gráficos nuevos (sombras
  del sol, reflejos del cielo, fachadas en shader) ese render por software bajó
  de unos 9 a unos 2 fps: el dibujo cuesta varias veces más que antes. En una
  GPU real debería ir sobrado, pero no está medido. En pantallas táctiles se
  usa calidad baja (sombras de 1024 px, sin suavizado de sombras ni
  antialiasing); si un teléfono va lento, lo siguiente sería quitar las
  sombras.
- **Autos estacionados con colisión.** Están sobre la acera de las calles del
  Faro y Alta, con el borde a 0,3 m del bordillo: no tocan la calzada, así que
  no cambian las rutas (las pruebas de despeje, conectividad y tiempos dan lo
  mismo que antes). Balcones, toldos, letreros y cables son solo adorno, por
  encima del kart; los vendedores están dentro de la caja de los mostradores.
- **Kart hecho en código, no en Blender.** La carrocería es una piel generada
  a partir de perfiles de ancho y alto (secciones redondeadas), con cabina de
  vidrio tintado, piloto, arcos de rueda, alerón, retrovisores y llantas de
  cinco radios con pinza de freno. Las medidas de choque y las ruedas siguen
  donde estaban, así que la conducción no cambia. En el render por software
  bajó un poco el ritmo (de 1,3 a 1,1 fps en calidad alta).
- **Ruido procedural en una textura, no por píxel.** Se calcula una vez al
  cargar (256×256, sin costuras) y cada material la lee en coordenadas del
  mundo. Dibujar un cuadro por software cuesta un 9 % más en calidad alta y un
  18 % más en baja. Con filtrado anisótropo era un 27 % y un 55 %, por eso no lo
  lleva.
- **Mapas de normales hechos en código.** Se dibuja la altura de cada superficie
  con la misma cuadrícula que su color y de la pendiente sale la normal. Las
  fachadas calculan el relieve en el shader (marcos, vidrios hundidos, cornisas
  y ladrillo) porque no llevan textura; eso solo en calidad alta. Por software
  no se notó diferencia por cuadro; la carga subió unos 0,4 s.
- **Rugosidad desde la misma altura que las normales.** Lo que sobresale se pule
  y las juntas quedan mates. La calzada lleva un mapa propio, alineado con sus
  líneas: huellas de rodadura pulidas, pintura lisa y manchas de aceite. Es solo
  visual: el aceite no cambia el agarre. Por software no se notó diferencia
  clara por cuadro.
- **Oclusión ambiental en las texturas, además de la de pantalla.** Sale de las
  mismas alturas y viaja en el canal rojo del mapa de rugosidad; el asfalto lleva
  una aparte porque su gravilla se repite a otra escala. En las fachadas se
  calcula en el shader, también en calidad baja, que no tiene oclusión de
  pantalla. Por software cuesta entre un 1 % y un 3 % más por cuadro.
- **Cielo HDRI como base más mapa de ganancia.** El `.hdr` de 4K pesa 20 MB; así
  son 180 KB en escritorio y 76 KB en táctil, con rango de hasta 64 veces el
  blanco. La luz del sol usa la altura medida en la foto (47,9°; antes 38°) para
  que las sombras cuadren. En los reflejos se recorta el disco del sol, que ya es
  una luz aparte. Las nubes ya no se mueven. El cielo de ruido queda de respaldo
  mientras carga la foto o si falla. Por cuadro cuesta algo menos que el anterior.
- **Sombras suaves (PCSS) y dispersión con el mismo mapa de sombras.** En
  escritorio la penumbra crece con la distancia al objeto que tapa el sol; en
  táctil es un radio fijo con 9 lecturas en vez de 17. La dispersión mide en ese
  mapa cuánta hoja o lona atravesó la luz. Es una aproximación: no simula la luz
  rebotando por dentro. Por software, un 8 % más por cuadro en escritorio y un
  2 % en táctil (esta vez con la escena táctil de verdad; las cifras de calidad
  baja de los puntos anteriores usaban la escena de escritorio).
- **Coste del postproceso, medido solo por software.** Calidad alta: sombreado
  de contacto (GTAO), brillo, color de tarde y SMAA. Calidad baja (táctil):
  brillo a media resolución, color y FXAA, sin sombreado de contacto. En el
  contenedor (render por software, 1280×720) dio unos 2,7 fps sin postproceso,
  2,6 en calidad baja y 1,3 en alta. La calidad alta cuesta casi el doble; la
  baja casi nada. En hardware real no está medido.
- No probado en Safari ni Firefox. El mando solo está programado, nunca se
  probó con uno real. El sonido solo se comprobó en que no da errores; nadie lo
  ha escuchado.
- **Equilibrio de rutas medido solo con el piloto automático.** Hace falta
  probarlo con personas: si la Avenida resulta demasiado difícil o el
  callejón demasiado fácil de encontrar, se ajusta en `mapa.js` (radios,
  cajones, toldos).
- No hay modelos de Blender: toda la geometría es simple y está hecha en
  código.
- El minimapa puede revelar un trocito de calle si pasas por la acera justo en
  un cruce.
