// Arma la versión pública en _site/. Uso: SITIO=https://midominio.com.ar node scripts/armar.mjs
// Opcional: AVISOS=https://... (adónde se reportan errores de la cartelera)
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import path from 'node:path';

const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), S = path.join(R, '_site');
const base = (process.env.SITIO || 'http://127.0.0.1:8765').replace(/\/+$/, '') + '/';
const avisos = process.env.AVISOS || '';
const txt = f => readFile(path.join(R, f), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

const D = JSON.parse(await txt('datos/cartelera.json')), cines = Object.fromEntries(JSON.parse(await txt('datos/cines.json')).map(c => [c.id, c]));
const ahora = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const fs = D.funciones.filter(x => x.f >= ahora && cines[x.c]);
const dia = f => { const s = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(f + 'T12:00:00Z')).replace(',', ''); return s[0].toUpperCase() + s.slice(1); };
const iso = (f, h, mas = 0) => { const [a, b] = h.split(':').map(Number), d = new Date(Date.parse(f + 'T00:00:00Z') + (a * 60 + b + mas) * 6e4); return d.toISOString().slice(0, 16) + ':00-03:00'; };
const titulo = 'Brandy: cartelera de cines alternativos de Buenos Aires';
const desc = `${fs.length} funciones en salas alternativas de Buenos Aires: horarios de hoy y del próximo mes, entradas y cómo llegar en transporte público.`;

const cabeza = (t, d, ruta) => `<title>${esc(t)}</title>
<meta name="description" content="${esc(d)}">
<link rel="canonical" href="${esc(base + ruta)}">
<link rel="icon" href="${esc(base)}icono.svg" type="image/svg+xml">
<meta name="theme-color" content="#17110e">
<meta property="og:type" content="website"><meta property="og:locale" content="es_AR"><meta property="og:site_name" content="Brandy">
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(d)}"><meta property="og:url" content="${esc(base + ruta)}">
<meta property="og:image" content="${esc(base)}compartir.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;

await rm(S, { recursive: true, force: true }); await mkdir(path.join(S, 'datos'), { recursive: true });
await cp(path.join(R, 'publico'), S, { recursive: true });
await cp(path.join(R, 'posters'), path.join(S, 'posters'), { recursive: true });
const ver = {};
for (const f of ['estilo.css', 'app.js', 'datos/cartelera.js']) { const c = await txt(f); ver[f] = createHash('sha1').update(c).digest('hex').slice(0, 8); await writeFile(path.join(S, f), c); }

/* portada */
let h = await txt('index.html');
const cambiar = (a, b) => { const n = h.replace(a, () => b); if (n === h) throw new Error('No se encontró en index.html: ' + a); h = n; };
cambiar(/<title>[\s\S]*?<\/title>/, cabeza(titulo, desc, ''));
cambiar(/<meta name="claude:search"[^>]*>\n?/, '');
cambiar(/<meta name="description" content="Todas las funciones[^>]*>\n?/, '');
for (const f in ver) cambiar(`"${f}"`, `"${f}?v=${ver[f]}"`);
cambiar('<main>', '<noscript><p style="padding:90px 20px 0">Tu navegador no tiene JavaScript. <a href="funciones.html">Ver todas las funciones en una lista simple</a>.</p></noscript>\n<main>');
cambiar('<details><summary>De dónde', `<p><a href="funciones.html">Todas las funciones en una lista simple</a>${avisos ? `<br><a href="${esc(avisos)}" target="_blank" rel="noopener">¿Falta una función o hay un error? Avisá acá</a>` : ''}</p><details><summary>De dónde`);
await writeFile(path.join(S, 'index.html'), h);

/* lista simple: sin JavaScript, para buscadores, lectores de pantalla y conexiones lentas */
const evento = x => { const p = D.pelis[x.p], c = cines[x.c], u = x.compra || c.compra || c.web, gratis = !!x.gratis || c.entradas === 'gratis'; return { '@type': 'ScreeningEvent', name: p.orig || p.titulo, startDate: iso(x.f, x.h), ...(p.dur ? { endDate: iso(x.f, x.h, p.dur) } : {}), eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'MovieTheater', name: c.nombre, address: { '@type': 'PostalAddress', streetAddress: c.dir, addressLocality: c.fuera || 'Buenos Aires', addressCountry: 'AR' } }, workPresented: { '@type': 'Movie', name: p.orig || p.titulo, ...(p.dir ? { director: { '@type': 'Person', name: p.dir } } : {}), ...(p.anio ? { dateCreated: String(p.anio) } : {}) }, ...(gratis ? { isAccessibleForFree: true } : {}), ...(u ? { url: u } : {}) }; };
const dias = [...new Set(fs.map(x => x.f))];
const lista = dias.map(f => `<section><h2>${esc(dia(f))}</h2><ul>${fs.filter(x => x.f === f).map(x => { const p = D.pelis[x.p], c = cines[x.c], u = x.compra || c.compra || c.web; return `<li><b>${esc(x.h)}</b><span><a href="./#peli-${esc(x.p)}">${esc(p.orig ? `${p.orig} (${p.titulo})` : p.titulo)}</a>${p.dir ? `, de ${esc(p.dir)}` : ''}<br><small>${esc([c.nombre, c.dir, p.dur && p.dur + ' min', x.gratis || c.entradas === 'gratis' ? 'Entrada gratuita' : x.precio].filter(Boolean).join(' · '))}</small></span>${/^https?:/.test(u || '') ? `<a href="${esc(u)}" rel="noopener">${x.compra ? 'Entradas' : 'Sitio de la sala'}</a>` : ''}</li>`; }).join('')}</ul></section>`).join('\n');
await writeFile(path.join(S, 'funciones.html'), `<!DOCTYPE html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${cabeza('Todas las funciones de cine alternativo en Buenos Aires', desc, 'funciones.html')}
<style>body{margin:0;background:#17110e;color:#f8efe2;font:16px/1.5 system-ui,sans-serif}main{max-width:820px;margin:auto;padding:28px 18px 80px}a{color:#f2a544}h1{font-size:32px;line-height:1.15}h2{font-size:22px;margin:40px 0 6px}ul{list-style:none;margin:0;padding:0}li{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:12px;padding:12px 0;border-top:1px solid #ffffff24}small{color:#cdb3ab;font-size:14px}@media(max-width:520px){li{grid-template-columns:52px minmax(0,1fr)}li>a{grid-column:2}}</style>
<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': fs.map(evento) })}</script></head>
<body><main><p><a href="./">Volver a Brandy</a></p><h1>Todas las funciones de los cines alternativos de Buenos Aires</h1><p>${esc(desc)} Los horarios pueden cambiar: confirmá en cada sala.</p>
${lista}</main></body></html>`);

await writeFile(path.join(S, '404.html'), `<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Página no encontrada</title></head><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:20px;background:#8f1220;color:#f8efe2;font:18px/1.5 system-ui"><h1>Esta función no existe</h1><p><a style="color:inherit" href="${esc(base)}">Ir a la cartelera</a></p></body></html>`);
await writeFile(path.join(S, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
await writeFile(path.join(S, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'funciones.html'].map(u => `<url><loc>${esc(base + u)}</loc><lastmod>${D.generado}</lastmod></url>`).join('')}</urlset>\n`);
await writeFile(path.join(S, '.nojekyll'), '');
console.log(`_site listo para ${base}: ${fs.length} funciones en ${dias.length} días`);
