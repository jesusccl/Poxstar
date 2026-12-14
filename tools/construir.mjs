#!/usr/bin/env node
// Arma las partes de PoxStar que salen de los datos. Ejecuta tras tocar data/:
//
//   node tools/construir.mjs
//
// Lee data/juegos.json y data/novedades.json y escribe:
//   - en index.html, los bloques entre <!-- gen:NOMBRE --> y <!-- /gen:NOMBRE -->
//     (destacados, catálogo, arcade, novedades, fichas, datos, JSON-LD) y los
//     números marcados con data-gen="total" / data-gen="total-texto";
//   - una ficha por juego en juegos/<id>/index.html;
//   - la lista de juegos de js/poxstar-core.js (entre catalogo:inicio y catalogo:fin);
//   - sitemap.xml.
// Así, añadir un juego es añadirlo a data/juegos.json y ejecutar esto.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITIO = 'https://poxstar.com/';
const leer = f => readFileSync(join(RAIZ, f), 'utf8');
// js/tema.js va en línea en el <head>: evita una petición que bloquea el primer pintado
const temaEnLinea = () => '<script>' + leer('js/tema.js').replace(/^\/\*[\s\S]*?\*\/\n/, '').trim() + '</script>';
const { juegos, destacados } = JSON.parse(leer('data/juegos.json'));
const { novedades } = JSON.parse(leer('data/novedades.json'));
const porId = Object.fromEntries(juegos.map(j => [j.id, j]));

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NUMEROS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = iso => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };

export const GENEROS = { deportes: 'Deportes', futbol: 'Fútbol', estrategia: 'Estrategia', espacio: 'Espacio', rpg: 'RPG', aventura: 'Aventura', carreras: 'Carreras', '3d': '3D', mmo: 'MMO', accion: 'Acción', simulacion: 'Simulación', arcade: 'Arcade', cartas: 'Cartas', puzzle: 'Puzzle', runner: 'Runner', shooter: 'Shooter', terror: 'Terror', misterio: 'Misterio' };
export const MODOS = { online: 'Online', local: 'Local', 'un-jugador': 'Un jugador' };
export const ETIQUETAS = { estreno: 'Gran estreno', nuevo: 'Nuevo', actualizado: 'Actualizado', multijugador: 'Multijugador', arcade: 'Arcade', destacado: 'Destacado', 'en-desarrollo': 'En desarrollo' };
const generos = j => j.generos.map(g => GENEROS[g] || g).join(' · ');
const modos = j => j.modos.map(m => MODOS[m] || m).join(' · ');

// tamaño de una imagen WebP/PNG/JPG leyendo su cabecera (para width/height y no mover la página al cargar)
function tam(ruta) {
  try {
    const b = readFileSync(join(RAIZ, ruta));
    if (b.toString('ascii', 0, 4) === 'RIFF') {
      const t = b.toString('ascii', 12, 16);
      if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      if (t === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
      if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    }
    if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b[0] === 0xff) { let i = 2; while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; } }
  } catch (e) {}
  return [1440, 810];
}
const img = (ruta, base, alt, extra = '') => { const [w, h] = tam(ruta); return `<img src="${base}${ruta}" width="${w}" height="${h}" alt="${esc(alt)}" ${extra}>`; };
const url = (j, base) => (j.externo ? j.url : base + j.url);
const ext = j => (j.externo ? ' target="_blank" rel="noopener"' : '');
const ficha = (j, base) => `${base}juegos/${j.id}/`;
// anclajes de la portada anterior (poxstar.com/#jugar, #furious, #lemuy…) que siguen llevando al juego
const ANCLAS = { 'furious-cars-2': 'furious', 'republica-de-lemuy': 'lemuy', 'furious-cars': 'jugar' };
const heroImg = j => j.hero || (j.capturas[0] && j.capturas[0].img) || j.portada;
const ogImg = j => (existsSync(join(RAIZ, `img/og/${j.id}.jpg`)) ? `img/og/${j.id}.jpg` : heroImg(j));

const SVG = {
  estrella: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14.6 8.6 L21.5 9.2 L16.2 13.7 L17.9 20.5 L12 16.9 L6.1 20.5 L7.8 13.7 L2.5 9.2 L9.4 8.6 Z"/></svg>',
  tactil: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
  teclado: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
  mando: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4Z"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/></svg>',
  ojo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  girar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M17 3l2 2-2 2"/></svg>',
  disco: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/></svg>',
};
function compat(j) {
  const c = j.compat, li = [];
  if (c.tactil) li.push(`<li title="Se puede jugar con pantalla táctil">${SVG.tactil}<span>Celular</span></li>`);
  if (c.teclado) li.push(`<li title="Se juega con teclado">${SVG.teclado}<span>Teclado</span></li>`);
  if (c.mando) li.push(`<li title="Compatible con mando">${SVG.mando}<span>Mando</span></li>`);
  if (c.horizontal) li.push(`<li title="Recomendado en horizontal en el celular">${SVG.girar}<span>Horizontal</span></li>`);
  if (j.guardado.tipo === 'progreso') li.push(`<li title="Guarda tu progreso en este navegador">${SVG.disco}<span>Guarda</span></li>`);
  return `<ul class="compat" aria-label="Compatibilidad">${li.join('')}</ul>`;
}
const insignias = (j, todas) => j.etiquetas.filter(t => todas || t !== 'destacado').map(t => `<span class="insignia insignia-${t}">${ETIQUETAS[t] || t}</span>`).join('');

/* ── bloques de la portada ─────────────────────────────────────── */
function bloqueDestacados() {
  const lista = destacados.map(id => porId[id]);
  const slides = lista.map((j, i) => `
      <div class="destacado${i ? '' : ' activo'}" id="destacado-${j.id}" data-id="${j.id}" role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${lista.length}: ${esc(j.titulo)}"${i ? ' aria-hidden="true"' : ''} style="--a1:${j.acento.a};--a2:${j.acento.b};--a3:${j.acento.c}">
        <div class="destacado-media">${i ? img(heroImg(j), '', j.capturas[0] ? j.capturas[0].alt : j.titulo, 'decoding="async"').replace(' src=', ' data-src=') : img(heroImg(j), '', j.capturas[0] ? j.capturas[0].alt : j.titulo, 'fetchpriority="high" decoding="async"')}</div>
        <div class="destacado-texto">
          <div class="destacado-tags">${insignias(j)}</div>
          <h2>${esc(j.titulo)}</h2>
          <p>${esc(j.resumen)}</p>
          <p class="destacado-meta">${generos(j)} · ${modos(j)}</p>
          <div class="destacado-acciones">
            <a class="btn btn-primario" href="${url(j, '')}"${ext(j)}${i ? ' tabindex="-1"' : ''}>Jugar ahora <span aria-hidden="true">${j.externo ? '↗' : '→'}</span></a>
            <button class="btn btn-claro" type="button" data-ficha="ficha-${j.id}"${i ? ' tabindex="-1"' : ''}>Ver capturas</button>
          </div>
        </div>
      </div>`).join('');
  const puntos = lista.map((j, i) => `<button type="button" class="punto" data-ir="${i}" aria-label="Ver ${esc(j.titulo)}"${i ? '' : ' aria-current="true"'}></button>`).join('');
  return `
    <div class="carrusel" data-carrusel aria-roledescription="carrusel" aria-label="Juegos destacados">
      <div class="carrusel-pista">${slides}
      </div>
      <div class="carrusel-controles">
        <button type="button" class="carrusel-flecha" data-paso="-1" aria-label="Destacado anterior">←</button>
        <div class="carrusel-puntos">${puntos}</div>
        <button type="button" class="carrusel-flecha" data-paso="1" aria-label="Destacado siguiente">→</button>
        <button type="button" class="carrusel-pausa" data-pausa aria-label="Pausar el carrusel" aria-pressed="false"><span aria-hidden="true">❚❚</span></button>
      </div>
    </div>
`;
}

function tarjeta(j, base, grande) {
  const buscar = norm([j.titulo, j.subtitulo, j.resumen, j.descripcion, generos(j), modos(j), ...(j.palabras || []), ...j.etiquetas].join(' '));
  return `
      <article class="tarjeta${grande ? ' tarjeta-grande' : ''}" id="${ANCLAS[j.id] || j.id}" data-juego="${j.id}" data-alta="${j.alta}" data-generos="${j.generos.join(' ')}" data-modos="${j.modos.join(' ')}" data-tags="${j.etiquetas.join(' ')}" data-tactil="${j.compat.tactil ? 1 : 0}" data-arcade="${j.arcade ? 1 : 0}" data-buscar="${esc(buscar)}" style="--a1:${j.acento.a};--a2:${j.acento.b};--a3:${j.acento.c}">
        <a class="tarjeta-img" href="${url(j, base)}"${ext(j)} tabindex="-1" aria-hidden="true">${img(j.portada, base, '', 'loading="lazy" decoding="async"')}</a>
        <div class="tarjeta-tags">${insignias(j)}</div>
        <button class="fav" type="button" data-fav="${j.id}" aria-pressed="false" aria-label="Guardar ${esc(j.titulo)} en favoritos">${SVG.estrella}</button>
        <div class="tarjeta-cuerpo">
          <h3><a href="${url(j, base)}"${ext(j)}>${esc(j.titulo)}</a></h3>
          <p>${esc(j.resumen)}</p>
          <p class="tarjeta-meta">${generos(j)} · ${modos(j)}</p>
          ${compat(j)}
          <div class="tarjeta-acciones">
            <a class="btn btn-primario btn-chico" href="${url(j, base)}"${ext(j)} data-jugar="${j.id}">Jugar${j.externo ? ' <span aria-hidden="true">↗</span>' : ''}</a>
            <a class="btn btn-borde btn-chico" href="${ficha(j, base)}">Ficha<span class="oculto"> de ${esc(j.titulo)}</span></a>
            <button class="btn btn-icono btn-chico" type="button" data-vista="${j.id}" aria-label="Vista previa de ${esc(j.titulo)}" aria-pressed="false">${SVG.ojo}</button>
          </div>
        </div>
      </article>`;
}
function bloqueCatalogo() {
  // primero los destacados (más grandes), luego el resto por fecha
  const orden = [...destacados.map(id => porId[id]), ...juegos.filter(j => !destacados.includes(j.id)).sort((a, b) => b.alta.localeCompare(a.alta))];
  return orden.map((j, i) => tarjeta(j, '', i < 1)).join('') + '\n    ';
}
function bloqueArcade() {
  return juegos.filter(j => j.arcade).map(j => `
      <article class="maquina" data-arcade-id="${j.id}" style="--a2:${j.acento.b};--a3:${j.acento.c}">
        <a class="maquina-pantalla" href="${j.url}" tabindex="-1" aria-hidden="true">${img(j.portada, '', '', 'loading="lazy" decoding="async"')}</a>
        <div class="maquina-cuerpo">
          <h3><a href="${j.url}" data-jugar="${j.id}">${esc(j.titulo)}</a></h3>
          <p>${esc(j.resumen)}</p>
          <dl class="maquina-datos">
            <div><dt>Tu récord</dt><dd data-record="${j.id}">—</dd></div>
            <div><dt>Partidas</dt><dd data-partidas="${j.id}">—</dd></div>
          </dl>
          <div class="maquina-acciones">
            <a class="btn btn-arcade btn-chico" href="${j.url}" data-jugar="${j.id}">Insertar ficha <span aria-hidden="true">▶</span></a>
            <button class="btn btn-icono btn-chico" type="button" data-compartir-record="${j.id}" aria-label="Compartir tu récord de ${esc(j.titulo)}" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg></button>
          </div>
        </div>
      </article>`).join('') + '\n    ';
}
const CATEGORIAS = { estreno: 'Estreno', actualizacion: 'Actualización', estudio: 'Estudio', evento: 'Evento', video: 'Vídeo' };
function bloqueNovedades() {
  return novedades.slice(0, 6).map(n => `
      <article class="novedad">
        ${n.imagen ? `<div class="novedad-img">${img(n.imagen, '', '', 'loading="lazy" decoding="async"')}</div>` : ''}
        <div class="novedad-cuerpo">
          <p class="novedad-meta"><span class="insignia insignia-suave">${CATEGORIAS[n.categoria] || n.categoria}</span> <time datetime="${n.fecha}">${fecha(n.fecha)}</time></p>
          <h3>${n.enlace ? `<a href="${esc(n.enlace)}"${/^https?:/.test(n.enlace) ? ' target="_blank" rel="noopener"' : ''}>${esc(n.titulo)}</a>` : esc(n.titulo)}</h3>
          <p>${esc(n.texto)}</p>
        </div>
      </article>`).join('') + '\n    ';
}
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function dialogoFicha(j, base) {
  const caps = j.capturas.length ? j.capturas : [{ img: j.portada, alt: j.titulo, titulo: j.titulo, texto: j.resumen }];
  return `<dialog class="ficha" id="ficha-${j.id}" aria-labelledby="ficha-${j.id}-t">
  <div class="ficha-cab">
    <h2 id="ficha-${j.id}-t">${esc(j.titulo)}</h2>
    <form method="dialog"><button class="icono" aria-label="Cerrar">${X}</button></form>
  </div>
  <div class="ficha-cuerpo">
    <div class="galeria" tabindex="0" role="region" aria-label="Capturas de ${esc(j.titulo)}">
${caps.map(c => `      <figure>
        ${img(c.img, base, c.alt, 'loading="lazy" decoding="async"')}
        <figcaption><b>${esc(c.titulo)}.</b> ${esc(c.texto)}</figcaption>
      </figure>`).join('\n')}
    </div>
    <div class="galeria-nav">
      <span class="num" aria-hidden="true">1 / ${caps.length}</span>
      <button class="icono ant" type="button" aria-label="Captura anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="icono sig" type="button" aria-label="Captura siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
    <p class="ficha-lead">${esc(j.descripcion)}</p>
    <div class="ficha-acciones">
      <a class="btn btn-primario" href="${url(j, base)}"${ext(j)} data-jugar="${j.id}">Jugar a ${esc(j.titulo)} <span aria-hidden="true">${j.externo ? '↗' : '→'}</span></a>
      <a class="btn btn-borde" href="${ficha(j, base)}">Ficha completa</a>
    </div>
  </div>
</dialog>`;
}
// lo que el JavaScript del portal necesita (búsqueda, vistas previas, guardados, sorpresa)
function bloqueDatos() {
  const d = juegos.map(j => ({ id: j.id, titulo: j.titulo, url: j.url, externo: !!j.externo, arcade: !!j.arcade, alta: j.alta, generos: j.generos, modos: j.modos, etiquetas: j.etiquetas, tactil: j.compat.tactil, guardado: j.guardado.tipo, portada: j.portada, capturas: (j.capturas.length ? j.capturas : [{ img: j.portada }]).map(c => c.img).slice(0, 6), resumen: j.resumen, acento: j.acento }));
  return `<script type="application/json" id="datos-juegos">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`;
}
const ofertaLD = { '@type': 'Offer', price: '0', priceCurrency: 'USD' };
const juegoLD = j => ({
  '@type': 'VideoGame', name: j.titulo + (j.subtitulo ? ': ' + j.subtitulo : ''), url: j.externo ? j.url : SITIO + j.url,
  mainEntityOfPage: `${SITIO}juegos/${j.id}/`, image: SITIO + ogImg(j), description: j.descripcion,
  genre: j.generos.map(g => GENEROS[g] || g), gamePlatform: 'Navegador web', applicationCategory: 'Game', operatingSystem: 'Web',
  playMode: j.modos.includes('online') || j.modos.includes('local') ? (j.modos.includes('un-jugador') ? ['MultiPlayer', 'SinglePlayer'] : 'MultiPlayer') : 'SinglePlayer',
  inLanguage: 'es', datePublished: j.alta, dateModified: j.actualizado,
  author: { '@id': SITIO + '#studio' }, publisher: { '@id': SITIO + '#studio' }, isAccessibleForFree: true, offers: ofertaLD,
});
const ESTUDIO_LD = {
  '@type': 'Organization', '@id': SITIO + '#studio', name: 'PoxStar', alternateName: 'PoxStar Studio', url: SITIO, email: 'hola@poxstar.studio',
  foundingDate: '2026', description: 'Estudio independiente de videojuegos de AugustoCLive.', logo: SITIO + 'img/og/poxstar.jpg',
  founder: { '@type': 'Person', name: 'AugustoCLive', url: 'https://www.youtube.com/@AugustoCLive' },
  sameAs: ['https://www.youtube.com/@AugustoCLive', 'https://discord.gg/ANgzAWCRS'],
};
function bloqueJsonLD() {
  const g = [{ '@type': 'WebSite', '@id': SITIO + '#website', url: SITIO, name: 'PoxStar', inLanguage: 'es', publisher: { '@id': SITIO + '#studio' } }, ESTUDIO_LD, ...juegos.map(juegoLD)];
  return `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': g }, null, 1)}\n</script>`;
}

/* ── fichas individuales: juegos/<id>/index.html ───────────────── */
function paginaJuego(j) {
  const base = '../../';
  const rel = juegos.filter(o => o.id !== j.id).map(o => ({ o, p: o.generos.filter(g => j.generos.includes(g)).length * 2 + (o.arcade === j.arcade ? 1 : 0) + (o.modos.some(m => j.modos.includes(m)) ? 0.5 : 0) })).sort((a, b) => b.p - a.p).slice(0, 3).map(x => x.o);
  const nov = novedades.filter(n => n.juego === j.id);
  const titulo = `${j.titulo}${j.subtitulo ? ' ' + j.subtitulo : ''} — ${j.resumen.replace(/\.$/, '')}`;
  const desc = `${j.titulo}: ${j.resumen} Gratis en el navegador, sin descargas. Un juego de PoxStar, el estudio de AugustoCLive.`;
  const ld = { '@context': 'https://schema.org', '@graph': [ESTUDIO_LD, juegoLD(j), { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PoxStar', item: SITIO },
    { '@type': 'ListItem', position: 2, name: 'Juegos', item: SITIO + '#juegos' },
    { '@type': 'ListItem', position: 3, name: j.titulo, item: `${SITIO}juegos/${j.id}/` }] }] };
  const caps = j.capturas.length ? j.capturas : [{ img: j.portada, alt: j.titulo, titulo: j.titulo, texto: j.resumen }];
  const GUARDA = { progreso: 'Guarda tu progreso en este navegador', record: 'Guarda tu récord en este navegador', preferencias: 'Guarda tus preferencias', servidor: 'Tu progreso vive en el servidor del juego', ninguno: 'No guarda partidas' };
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(titulo)} | PoxStar</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITIO}juegos/${j.id}/">
<meta name="theme-color" content="#FAFAF7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E0E10" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PoxStar">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="${SITIO}juegos/${j.id}/">
<meta property="og:title" content="${esc(j.titulo)} — juega gratis en PoxStar">
<meta property="og:description" content="${esc(j.resumen)}">
<meta property="og:image" content="${SITIO}${ogImg(j)}">
<meta property="og:image:alt" content="${esc(j.titulo)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(j.titulo)} — juega gratis en PoxStar">
<meta name="twitter:description" content="${esc(j.resumen)}">
<meta name="twitter:image" content="${SITIO}${ogImg(j)}">
<link rel="icon" type="image/svg+xml" href="${base}img/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&display=swap" media="print" onload="this.media='all';this.onload=null">
<link rel="stylesheet" href="${base}css/poxstar.css">
${temaEnLinea()}
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body class="pagina-juego">
<a class="saltar" href="#contenido">Saltar al contenido</a>
${cabecera(base)}
<main id="contenido" class="wrap" style="--a1:${j.acento.a};--a2:${j.acento.b};--a3:${j.acento.c}">
  <nav class="migas" aria-label="Estás en"><ol><li><a href="${base}">PoxStar</a></li><li><a href="${base}#juegos">Juegos</a></li><li><span aria-current="page">${esc(j.titulo)}</span></li></ol></nav>

  <section class="juego-hero">
    <div class="juego-hero-img">${img(heroImg(j), base, caps[0].alt, 'fetchpriority="high" decoding="async"')}</div>
    <div class="juego-hero-texto">
      <div class="destacado-tags">${insignias(j, true)}</div>
      <h1>${esc(j.titulo)}${j.subtitulo ? `<small>${esc(j.subtitulo)}</small>` : ''}</h1>
      <p class="juego-resumen">${esc(j.resumen)}</p>
      <p class="tarjeta-meta">${generos(j)} · ${modos(j)}</p>
      ${compat(j)}
      <div class="destacado-acciones">
        <a class="btn btn-primario" href="${url(j, base)}"${ext(j)} data-jugar="${j.id}">Jugar ahora <span aria-hidden="true">${j.externo ? '↗' : '→'}</span></a>
        <button class="btn btn-borde" type="button" data-fav="${j.id}" aria-pressed="false">${SVG.estrella}<span data-fav-texto>Favorito</span></button>
        <button class="btn btn-borde" type="button" data-compartir>Compartir</button>
      </div>
      ${j.externo ? '<p class="nota">Corre en el servidor de casa del estudio: si está apagado, la puerta no abre.</p>' : ''}
    </div>
  </section>

  <div class="juego-columnas">
    <div class="juego-principal">
      <section aria-labelledby="t-sobre"><h2 id="t-sobre">Sobre el juego</h2><p>${esc(j.descripcion)}</p></section>
      <section aria-labelledby="t-como"><h2 id="t-como">Cómo se juega</h2><p>${esc(j.comoJugar)}</p></section>
      <section aria-labelledby="t-capturas"><h2 id="t-capturas">Capturas</h2>
        <div class="galeria-pagina">
${caps.map(c => `          <figure>${img(c.img, base, c.alt, 'loading="lazy" decoding="async"')}<figcaption><b>${esc(c.titulo)}.</b> ${esc(c.texto)}</figcaption></figure>`).join('\n')}
        </div>
      </section>
      ${nov.length ? `<section aria-labelledby="t-nov"><h2 id="t-nov">Novedades</h2><ul class="lista-nov">${nov.map(n => `<li><time datetime="${n.fecha}">${fecha(n.fecha)}</time> — <b>${esc(n.titulo)}.</b> ${esc(n.texto)}</li>`).join('')}</ul></section>` : ''}
      <section aria-labelledby="t-logros" data-logros-juego="${j.id}" hidden><h2 id="t-logros">Logros</h2><ul class="logros-lista"></ul></section>
    </div>
    <aside class="juego-lado">
      <section class="panel" aria-labelledby="t-controles"><h2 id="t-controles">Controles</h2>
        <dl class="controles">${j.controles.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>
      <section class="panel" aria-labelledby="t-datos"><h2 id="t-datos">Ficha técnica</h2>
        <dl class="controles">
          <div><dt>Género</dt><dd>${generos(j)}</dd></div>
          <div><dt>Modalidad</dt><dd>${modos(j)}</dd></div>
          <div><dt>Guardado</dt><dd>${GUARDA[j.guardado.tipo] || ''}. ${esc(j.guardado.nota)}</dd></div>
          <div><dt>Compatibilidad</dt><dd>${esc(j.compat.comprobado)}</dd></div>
          <div><dt>En PoxStar desde</dt><dd><time datetime="${j.alta}">${fecha(j.alta)}</time></dd></div>
          <div><dt>Última actualización</dt><dd><time datetime="${j.actualizado}">${fecha(j.actualizado)}</time></dd></div>
          <div><dt>Precio</dt><dd>Gratis, sin compras</dd></div>
        </dl></section>
    </aside>
  </div>

  <section class="seccion-chica" aria-labelledby="t-rel"><h2 id="t-rel">Si te gusta ${esc(j.titulo)}</h2>
    <div class="rejilla">${rel.map(o => tarjeta(o, base, false)).join('')}
    </div>
  </section>
</main>
${pie(base)}
<script src="${base}js/poxstar-core.js" defer></script>
<script src="${base}js/pagina-juego.js" defer></script>
</body>
</html>
`;
}

// cabecera y pie de las páginas secundarias (la portada tiene los suyos)
export function cabecera(base) {
  return `<header class="cabecera">
  <div class="wrap cab-fila">
    <a class="marca" href="${base}" aria-label="PoxStar, inicio"><span class="sello" aria-hidden="true">${SVG.estrella.replace('<svg', '<svg class="estrella"')}</span><span aria-hidden="true">poxstar</span></a>
    <nav class="nav" aria-label="Secciones">
      <a href="${base}#juegos">Juegos</a><a href="${base}#arcade">Arcade</a><a href="${base}#novedades">Novedades</a><a href="${base}#estudio">Estudio</a>
    </nav>
    <div class="cab-acciones">
      <a class="icono" href="${base}mi-poxstar.html" aria-label="Mi PoxStar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></a>
      <button class="icono" id="tema" type="button" aria-label="Cambiar a tema oscuro"><svg class="i-luna" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"/></svg><svg class="i-sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M1.5 12H4M20 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></svg></button>
    </div>
  </div>
</header>`;
}
export function pie(base) {
  return `<footer class="pie">
  <div class="wrap pie-fila">
    <div><a class="marca" href="${base}" aria-label="PoxStar, inicio"><span class="sello" aria-hidden="true">${SVG.estrella.replace('<svg', '<svg class="estrella"')}</span><span aria-hidden="true">poxstar</span></a>
      <p>Juegos pequeños con ideas grandes, hechos en Chile por AugustoCLive.</p></div>
    <nav class="pie-juegos" aria-label="Juegos"><h2>Juegos</h2><ul>${juegos.map(j => `<li><a href="${base}juegos/${j.id}/">${esc(j.titulo)}</a></li>`).join('')}</ul></nav>
    <nav aria-label="Síguenos"><h2>Síguenos</h2><ul><li><a href="https://www.youtube.com/@AugustoCLive" target="_blank" rel="noopener">YouTube</a></li><li><a href="https://discord.gg/ANgzAWCRS" target="_blank" rel="noopener">Discord</a></li><li><a href="${base}mi-poxstar.html">Mi PoxStar</a></li></ul></nav>
  </div>
  <div class="wrap"><p class="pie-legal">© 2026 PoxStar Studio · by AugustoCLive · Sin anuncios, sin compras, sin cuentas.</p></div>
</footer>`;
}

/* ── Mi PoxStar y 404 ──────────────────────────────────────────── */
function cabezaHTML(titulo, desc, canon, base, extra = '') {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
${canon ? `<link rel="canonical" href="${canon}">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="#FAFAF7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E0E10" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<meta property="og:site_name" content="PoxStar">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITIO}img/og/poxstar.jpg">
<link rel="icon" type="image/svg+xml" href="${base}img/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&display=swap" media="print" onload="this.media='all';this.onload=null">
<link rel="stylesheet" href="${base}css/poxstar.css">
${temaEnLinea()}${extra}
</head>`;
}
function paginaPerfil() {
  return `${cabezaHTML('Mi PoxStar — tu perfil, favoritos y logros', 'Tu perfil de PoxStar: juegos favoritos, recientes, logros y estadísticas. Se guarda solo en este navegador, sin cuentas.', SITIO + 'mi-poxstar.html', '')}
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
${cabecera('')}
<main id="contenido" class="wrap perfil">
  <p class="aviso-local" id="sin-core" hidden>No se pudo cargar el perfil. Los juegos funcionan igual.</p>
  <p class="aviso-local" id="sin-almacenamiento" hidden>Este navegador no deja guardar datos (modo privado o almacenamiento bloqueado): tu perfil durará solo mientras tengas abierta la página.</p>
  <section class="perfil-cab" aria-labelledby="nombre">
    <div class="avatar" id="avatar"></div>
    <div style="flex:1;min-width:220px">
      <p class="antetitulo">★ Mi PoxStar</p>
      <h1 id="nombre" style="font-size:clamp(30px,4vw,46px)">Jugador</h1>
      <p style="color:var(--ink-2)">Nivel de exploración: <b id="exploracion">0 juegos</b></p>
      <div class="progreso" role="progressbar" aria-label="Juegos probados" aria-valuemin="0" aria-valuenow="0" aria-valuemax="${juegos.length}" style="margin-top:8px;max-width:420px"><i id="barra-exploracion" style="width:0"></i></div>
    </div>
  </section>
  <dl class="cifras-perfil">
    <div><dt>Juegos probados</dt><dd id="c-juegos">0</dd></div>
    <div><dt>Sesiones</dt><dd id="c-sesiones">0</dd></div>
    <div><dt>Tiempo jugado</dt><dd id="c-tiempo">0 min</dd></div>
    <div><dt>Logros</dt><dd id="c-logros">0</dd></div>
  </dl>
  <p class="nota" style="margin-top:10px">El tiempo y las sesiones cuentan desde que existe Mi PoxStar (diciembre de 2026), no antes.</p>

  <section class="bloque-perfil" aria-labelledby="t-cont"><h2 id="t-cont">Continuar jugando</h2>
    <div class="fila-h" id="continuar"></div><p class="nota" id="vacio-continuar">Todavía no has jugado desde este navegador. <a href="./#juegos">Elige un juego</a>.</p></section>
  <section class="bloque-perfil" aria-labelledby="t-fav"><h2 id="t-fav">Mis favoritos</h2>
    <div class="fila-h" id="favoritos"></div><p class="nota" id="vacio-favoritos">Marca juegos con la estrella del catálogo para tenerlos aquí.</p></section>
  <section class="bloque-perfil" aria-labelledby="t-logros"><h2 id="t-logros">Mis logros</h2>
    <ul class="logros-lista" id="logros"></ul>
    <div class="ficha-acciones"><button class="btn btn-borde" type="button" id="compartir-logros" hidden>Crear tarjeta de mis logros</button><a class="btn btn-borde" id="bajar-logros" download="mis-logros-poxstar.png" hidden>Descargar tarjeta</a></div>
    <canvas class="lienzo-compartir" id="lienzo-logros" width="1080" height="1080" style="max-width:360px" hidden role="img" aria-label="Tarjeta con tus logros"></canvas></section>
  <section class="bloque-perfil" aria-labelledby="t-hist"><h2 id="t-hist">Historial por juego</h2>
    <p class="nota" id="vacio-historial">Aún no hay partidas registradas.</p>
    <div style="overflow-x:auto"><table class="tabla" id="tabla-historial" hidden><thead><tr><th scope="col">Juego</th><th scope="col">Sesiones</th><th scope="col">Tiempo</th><th scope="col">Última vez</th></tr></thead><tbody id="historial"></tbody></table></div></section>

  <section class="bloque-perfil" aria-labelledby="t-perfil"><h2 id="t-perfil">Perfil</h2>
    <form id="form-alias" class="campo" style="max-width:420px">
      <label for="alias">Nombre o alias (opcional)</label>
      <div style="display:flex;gap:8px"><input class="entrada" id="alias" maxlength="24" autocomplete="nickname"><button class="btn btn-primario" type="submit">Guardar</button></div>
    </form>
    <div class="campo"><span style="font-weight:700;font-size:14px">Avatar</span><div class="avatares" id="avatares"></div></div>
  </section>
  <section class="bloque-perfil" aria-labelledby="t-pref"><h2 id="t-pref">Preferencias</h2>
    <label><input type="checkbox" id="p-avisos"> Mostrar avisos al desbloquear logros</label>
    <label><input type="checkbox" id="p-sonido"> Sonido corto al desbloquear un logro</label>
  </section>
  <section class="bloque-perfil" aria-labelledby="t-datos"><h2 id="t-datos">Tus datos</h2>
    <p class="aviso-local">Todo esto se guarda <b>solo en este navegador</b> (clave <code>poxstar_v1</code>). No hay cuentas ni se envía nada a ningún servidor. Para llevarlo a otro dispositivo, expórtalo e impórtalo allí.</p>
    <div class="ficha-acciones">
      <button class="btn btn-borde" type="button" id="exportar">Exportar perfil</button>
      <label class="btn btn-borde" for="importar">Importar perfil<input id="importar" type="file" accept="application/json,.json" class="oculto"></label>
      <button class="btn btn-borde peligro" type="button" id="borrar">Borrar perfil</button>
    </div>
    <p class="nota" id="estado-datos" role="status"></p>
    <p class="nota">Borrar el perfil no toca las partidas guardadas de cada juego (Polemon, Putup, récords de los arcades…): esas se quedan como están.</p>
  </section>
</main>
<dialog class="ficha dialogo" id="dlg-borrar" aria-labelledby="borrar-t">
  <div class="ficha-cab"><h2 id="borrar-t">¿Borrar tu perfil de PoxStar?</h2><form method="dialog"><button class="icono" aria-label="Cancelar">${X}</button></form></div>
  <div class="ficha-cuerpo">
    <p>Se borrarán tu nombre, avatar, favoritos, historial y logros de este navegador. Tus partidas de cada juego no se tocan.</p>
    <div class="campo"><label for="confirmar-texto">Escribe BORRAR para confirmar</label><input class="entrada" id="confirmar-texto" autocomplete="off"></div>
    <div class="ficha-acciones"><button class="btn btn-borde peligro" type="button" id="confirmar-borrar" disabled>Borrar perfil</button></div>
  </div>
</dialog>
${pie('')}
${bloqueDatos()}
<script src="js/poxstar-core.js"></script>
<script src="js/mi-poxstar.js"></script>
</body>
</html>
`;
}
function pagina404() {
  return `${cabezaHTML('Página no encontrada — PoxStar', 'Esta página no existe. Vuelve a PoxStar y elige un juego.', null, '/')}
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
${cabecera('/')}
<main id="contenido" class="wrap p404">
  <div>
    <h1>404</h1>
    <p>Esta página se fue a jugar y no volvió. Prueba con uno de estos:</p>
    <div class="sugerencias">${juegos.filter(j => j.etiquetas.includes('destacado')).map(j => `<a class="chip" href="${j.externo ? j.url : '/' + j.url}"${ext(j)}>${esc(j.titulo)}</a>`).join('')}</div>
    <p><a class="btn btn-primario" href="/" style="margin-top:22px">Volver a PoxStar</a></p>
  </div>
</main>
${pie('/')}
</body>
</html>
`;
}

/* ── escribir ──────────────────────────────────────────────────── */
function reemplazar(html, nombre, contenido) {
  const re = new RegExp(`(<!-- gen:${nombre} -->)[\\s\\S]*?(<!-- /gen:${nombre} -->)`);
  if (!re.test(html)) throw new Error(`index.html no tiene el bloque gen:${nombre}`);
  return html.replace(re, (m, a, b) => `${a}${contenido}${b}`);
}
let index = leer('index.html');
index = reemplazar(index, 'tema', temaEnLinea());
index = reemplazar(index, 'destacados', bloqueDestacados());
index = reemplazar(index, 'catalogo', bloqueCatalogo());
index = reemplazar(index, 'arcade', bloqueArcade());
index = reemplazar(index, 'novedades', bloqueNovedades());
// las fichas van en <template>: no se pintan ni se maquetan hasta que alguien abre una (menos trabajo al cargar)
index = reemplazar(index, 'fichas', '\n<template id="plantilla-fichas">\n' + juegos.map(j => dialogoFicha(j, '')).join('\n\n') + '\n</template>\n');
index = reemplazar(index, 'datos', bloqueDatos());
index = reemplazar(index, 'jsonld', bloqueJsonLD());
const n = juegos.length;
index = index.replace(/(data-gen="total"[^>]*>)[^<]*/g, `$1${n}`).replace(/(data-gen="total-texto"[^>]*>)[^<]*/g, `$1${NUMEROS[n] ? NUMEROS[n][0].toUpperCase() + NUMEROS[n].slice(1) : n}`).replace(/(data-gen="total-minus"[^>]*>)[^<]*/g, `$1${NUMEROS[n] || n}`);
writeFileSync(join(RAIZ, 'index.html'), index);

for (const d of existsSync(join(RAIZ, 'juegos')) ? readdirSync(join(RAIZ, 'juegos')) : []) if (!porId[d]) rmSync(join(RAIZ, 'juegos', d), { recursive: true });
for (const j of juegos) { mkdirSync(join(RAIZ, 'juegos', j.id), { recursive: true }); writeFileSync(join(RAIZ, 'juegos', j.id, 'index.html'), paginaJuego(j)); }

// en Mi PoxStar la fuente es opcional: el contenido se rellena al cargar y un cambio de tipografía lo haría saltar
writeFileSync(join(RAIZ, 'mi-poxstar.html'), paginaPerfil().replace('display=swap', 'display=optional'));
writeFileSync(join(RAIZ, '404.html'), pagina404());

const core = leer('js/poxstar-core.js');
const cat = JSON.stringify(juegos.map(j => ({ id: j.id, titulo: j.titulo, arcade: !!j.arcade, externo: !!j.externo, url: j.url })));
writeFileSync(join(RAIZ, 'js/poxstar-core.js'), core.replace(/(\/\* catalogo:inicio[^\n]*\n)[\s\S]*?(\n\s*\/\* catalogo:fin \*\/)/, `$1  var CATALOGO = ${cat};$2`));

const hoy = new Date().toISOString().slice(0, 10);
const urls = [[SITIO, '1.0', 'weekly'], [SITIO + 'mi-poxstar.html', '0.4', 'monthly'],
  ...juegos.map(j => [`${SITIO}juegos/${j.id}/`, '0.9', 'monthly']),
  ...juegos.filter(j => !j.externo).map(j => [SITIO + j.url, j.arcade ? '0.6' : '0.8', 'monthly'])];
writeFileSync(join(RAIZ, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p, f]) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${hoy}</lastmod>\n    <changefreq>${f}</changefreq>\n    <priority>${p}</priority>\n  </url>`).join('\n')}\n</urlset>\n`);
console.log(`${n} juegos · portada, ${n} fichas, core y sitemap al día`);
