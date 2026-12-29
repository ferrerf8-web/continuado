// Junta la programación desde las fuentes oficiales y escribe datos/cartelera.json
// Uso: node scripts/actualizar.mjs      (sin dependencias, Node 18+)
import { readFile, writeFile, readdir, mkdtemp, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = f => path.join(RAIZ, 'datos', f);
const leer = async (f, def) => { try { return JSON.parse(await readFile(D(f), 'utf8')); } catch (e) { if (def !== undefined && e.code === 'ENOENT') return def; throw e; } };
const DIAS = 31;
const hoy = process.env.HOY || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const masDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const hasta = masDias(hoy, DIAS);
const diaSem = f => new Date(f + 'T12:00:00Z').getUTCDay();

// El colector se presenta con su nombre y respeta el robots.txt de cada sitio.
const BOT = `BrandyBot/1.0 (cartelera de cines de Buenos Aires${process.env.SITIO ? '; +' + process.env.SITIO : ''})`;
const PEDIDO = () => ({ signal: AbortSignal.timeout(15000), headers: { 'user-agent': BOT, 'accept-language': 'es-AR' } });
const robots = {};
function reglas(txt) {
  const g = []; let act = null, enAgentes = false;
  for (const l of txt.split(/\r?\n/)) {
    const m = l.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (!enAgentes) g.push(act = { ag: [], r: [] }); act.ag.push(v.toLowerCase()); enAgentes = true; }
    else { enAgentes = false; if (act && v && (k === 'disallow' || k === 'allow')) act.r.push([k === 'allow', v]); }
  }
  const mio = g.filter(x => x.ag.includes('brandybot'));
  return (mio.length ? mio : g.filter(x => x.ag.includes('*'))).flatMap(x => x.r);
}
async function permitido(url) {
  const u = new URL(url), ruta = u.pathname + u.search;
  const rs = await (robots[u.origin] ??= fetch(u.origin + '/robots.txt', PEDIDO()).then(async r => r.ok && !/html/.test(r.headers.get('content-type') || '') ? reglas(await r.text()) : []).catch(() => []));
  const va = rs.filter(([, p]) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).test(ruta)).sort((x, y) => y[1].length - x[1].length || y[0] - x[0])[0];
  return !va || va[0];
}
async function bajar(url, tipo = 'text') {
  if (!await permitido(url)) throw new Error(`${new URL(url).host}: su robots.txt no permite leer esta página`);
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, PEDIDO());
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r[tipo]();
    } catch (e) { if (i) throw new Error(`${new URL(url).host}: ${e.message}`); await new Promise(s => setTimeout(s, 800)); }
  }
}
async function enTandas(xs, fn, n = 5) { const out = []; for (let i = 0; i < xs.length; i += n) out.push(...await Promise.all(xs.slice(i, i + n).map(fn))); return out; }

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', iexcl: '¡', iquest: '¿', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', deg: '°', middot: '·', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü' };
const TILDE = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327', caron: '\u030c', ring: '\u030a' };
const deco = s => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([A-Za-z])(acute|grave|circ|tilde|uml|cedil|caron|ring);/g, (_, l, t) => (l + TILDE[t]).normalize('NFC')).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
const texto = h => deco(String(h ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const clave = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hora = s => { const m = String(s).match(/(\d{1,2})[:.](\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : null; };
// 8600 o "$8.600,00" → "$8.600"
const pesos = n => { n = typeof n === 'number' ? n : parseFloat(String(n ?? '').replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.')); return n > 0 ? '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') : null; };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = (d, m, a) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
// "22/1" sin año: el más cercano a hoy
const fechaCerca = (d, m) => { const a = +hoy.slice(0, 4); return [a - 1, a, a + 1].map(y => fecha(d, m, y)).sort((x, y) => Math.abs(new Date(x) - new Date(hoy)) - Math.abs(new Date(y) - new Date(hoy)))[0]; };
const url = (u, base) => { try { const x = new URL(deco(u), base); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };

/* ---------- Fuentes. Cada una devuelve [{ peli, f, h, ... }] ---------- */
const FUENTES = {
  async gaumont() {
    const flight = h => [...h.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)<\/script>/g)].map(m => JSON.parse(`"${m[1]}"`)).join('');
    const json = (t, k) => { const i = t.indexOf(`"${k}":`); if (i < 0) return null; let j = i + k.length + 3, n = 0, q = false; const a = j; for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if ('[{'.includes(c)) n++; else if (']}'.includes(c) && !--n) return JSON.parse(t.slice(a, j + 1)); } return null; };
    const base = 'https://www.cinegaumont.ar/es-AR';
    const t = flight(await bajar(base));
    const prog = json(t, 'program'), paises = json(t, 'countries') || {};
    if (!prog?.films?.length) throw new Error('la portada no trajo películas');
    let fallas = 0;
    const r = await enTandas(prog.films, async p => {
      const compra = `${base}/programacion/${p.peliculas_codigo}`;
      const sched = await bajar(compra).then(h => json(flight(h), 'schedule')).catch(() => null);
      if (!sched) { fallas++; return []; }
      const peli = { titulo: p.peliculas_nombre, dur: +p.peliculas_duracion, genero: p.peliculas_genero, dir: p.director, pais: paises[p.peliculas_codigo], sinopsis: p.peliculas_sinopsis, clasif: p.peliculas_clasificacion, poster: /NoDisponible/.test(p.imagen || 'NoDisponible') ? null : p.imagen };
      return sched.flatMap(d => (d.funciones || []).map(f => ({ peli, f: d.fecha, h: hora(f.hora), formato: f.formato, idioma: f.subtitulada === '1' ? 'Subtitulada' : null, compra, agotada: !!(f.agotada || d.agotada), venta: `${base}/compra?cid=${f.idUltracine}&fid=${f._id}&pid=${p.peliculas_codigo}` })));
    });
    if (fallas > prog.films.length / 2) throw new Error(`${fallas} de ${prog.films.length} películas sin horarios`);
    // El precio es el mismo para todas las películas y cambia por día (2x1): alcanza con abrir una función de cada fecha.
    const fs = r.flat(), precios = {};
    await enTandas([...new Set(fs.map(x => x.f))].filter(f => f >= hoy && f <= hasta), async f => {
      for (const x of fs.filter(x => x.f === f && !x.agotada).sort((a, b) => b.h.localeCompare(a.h)).slice(0, 2)) {
        const ts = await bajar(x.venta).then(h => json(flight(h), 'tarifas')).catch(() => null); if (!Array.isArray(ts)) continue;
        const de = n => pesos(ts.find(t => t.descripcion?.trim().toUpperCase() === n)?.precio), g = de('GENERAL'), dos = de('2X1');
        if (g) { precios[f] = `${g} general` + (dos ? ` · ${dos} cada una con 2x1` : ''); break; }
      }
    });
    return fs.map(({ venta, ...x }) => ({ ...x, precio: precios[x.f] }));
  },
  async cacodelphia() {
    const api = 'https://apiv2.gaf.adro.studio';
    const { data } = await bajar(api + '/nowPlaying/86', 'json');
    if (!data?.length) throw new Error('sin películas en cartel');
    return (await enTandas(data, async p => {
      const { data: d } = await bajar(`${api}/movie/86/${p.pref}`, 'json');
      const m = d.movie, yt = String(m.urlTrailer || '').match(/(?:embed\/|v=|youtu\.be\/)([\w-]{11})/);
      const peli = { titulo: m.nombre, dur: +m.Duracion, sinopsis: m.descripcion, clasif: m.Condicion, poster: m.poster, trailer: yt ? 'https://www.youtube.com/watch?v=' + yt[1] : null };
      // El precio cambia según el día y la función.
      return enTandas((d.showtimes || []).filter(s => s.mostrar === '1'), async s => ({ peli, f: s.fechaHora.date.slice(0, 10), h: s.fechaHora.date.slice(11, 16), formato: s.formato, idioma: { Subt: 'Subtitulada', Cast: 'En castellano' }[s.lenguaje] || null, compra: `https://cineartecacodelphia.com.ar/pelicula/86/${p.pref}`, agotada: s.disponibles <= 0, quedan: s.disponibles > 0 && s.disponibles <= 15 ? s.disponibles : undefined, precio: await bajar(`${api}/tickets/86/${s.fref}`, 'json').then(t => t.tickets.map(x => [pesos(x.precio), x.detalle?.trim().toLowerCase()]).filter(x => x[0]).map(x => x.filter(Boolean).join(' ')).join(' · ')).catch(() => null) || undefined }), 2);
    })).flat();
  },
  async cosmos() {
    // La semana de cine va de jueves a miércoles; la web publica solo los días.
    const base = 'https://cosmos.uba.ar/', h = await bajar(base);
    const jueves = masDias(hoy, -((diaSem(hoy) + 3) % 7)), OF = { Ju: 0, Vi: 1, 'Sá': 2, Sa: 2, Do: 3, Lu: 4, Ma: 5, Mi: 6 };
    const cards = h.split('<div class="card">').slice(1);
    if (!cards.length) throw new Error('no se encontró la cartelera');
    return (await enTandas(cards, async c => {
      const id = c.match(/idPelicula=(\d+)/)?.[1], pie = texto(c.match(/textoPeliFooter">([\s\S]*?)<\/p>/)?.[1]);
      const [pais, dur] = texto(c.match(/lightText">([\s\S]*?)<\/p>/)?.[1]).split('/').map(s => s.trim());
      const ficha = await bajar(base + 'pelicula?idPelicula=' + id).then(texto).catch(() => '');
      const peli = { titulo: texto(c.match(/card-title">([\s\S]*?)<\/h4>/)?.[1]), dir: texto(c.match(/direccion">([\s\S]*?)<\/p>/)?.[1]).replace(/^Dirección:\s*/, ''), pais, dur: parseInt(dur) || +(ficha.match(/Duración: (\d+)/)?.[1] || 0), anio: +(ficha.match(/Año: (\d{4})/)?.[1] || 0), sinopsis: ficha.match(/\d+m\n([^\n]{60,})/)?.[1], poster: url(c.match(/card-img-top" src="([^"]+)/)?.[1], base) };
      const general = pesos(ficha.match(/Entrada general: *(\$[\d.]+)/)?.[1]), menor = pesos(ficha.match(/Estudiantes[^\n]*jubilad[^\n:]*: *(\$[\d.]+)/i)?.[1]), uba = pesos(ficha.match(/Comunidad UBA: *(\$[\d.]+)/)?.[1]);
      const precio = general && `${general} general` + (menor ? ` · ${menor} estudiantes, jubilados${uba === menor ? ' y comunidad UBA' : ''}` : '');
      const out = []; let dias = [];
      for (const t of pie.match(/Ju|Vi|S[áa]|Do|Lu|Ma|Mi|\d{1,2}:\d{2}/g) || []) {
        if (t.includes(':')) { for (const d of dias) out.push({ peli, f: masDias(jueves, OF[d]), h: hora(t), info: base + 'pelicula?idPelicula=' + id, precio }); dias.usada = 1; }
        else { if (dias.usada) dias = []; dias.push(t); }
      }
      return out;
    })).flat();
  },
  async malba() {
    const h = await bajar('https://malba.org.ar/cine/');
    if (!/malba\.org\.ar\/evento/.test(h)) throw new Error('cambió la página de cine');
    // Los precios del cine están en la página de visitas; las funciones con música en vivo cuestan distinto.
    const v = await bajar('https://malba.org.ar/visitar/').then(texto).catch(() => ''), tarifa = re => { const m = v.match(re); return m ? `${pesos(m[1])} general · ${pesos(m[2])} estudiantes y jubilados` : null; };
    const comun = tarifa(/\nCine\nGeneral\n(\$[\d.]+)\nEstudiantes y jubilados\n(\$[\d.]+)/), musica = tarifa(/\nFunciones con música en vivo\n(\$[\d.]+)\nFunciones con música en vivo estudiantes y jubilados\n(\$[\d.]+)/);
    const out = [];
    for (const l of new Set([...h.matchAll(/href="(https:\/\/malba\.org\.ar\/evento\/[^"]+)"/g)].map(m => m[1]))) {
      const i = h.indexOf(l), tr = h.slice(i, i + 3500), t = texto(tr.slice(tr.indexOf('>') + 1));
      const poster = null, dir = t.match(/(?:^|\n)De ([^\n]+)/)?.[1];
      for (const m of t.slice(0, 900).matchAll(/(\d{1,2}) de (\w+)(?: de (\d{4}))? a las (\d{1,2}[:.]\d{2})/g)) {
        const mes = MESES.indexOf(m[2].toLowerCase()) + 1; if (!mes) continue;
        out.push({ peli: { titulo: t.split('\n')[0], dir, poster }, f: m[3] ? fecha(m[1], mes, m[3]) : fechaCerca(m[1], mes), h: hora(m[4]), compra: l, precio: /música en vivo/i.test(t.slice(0, 900)) ? musica : comun });
      }
    }
    return out;
  },
  async lugones() {
    const t = texto(await bajar('https://complejoteatral.gob.ar/sala/sala-leopoldo-lugones/'));
    const aviso = t.match(/Nos reencontramos[^\n]+/)?.[0];
    return Object.assign([], { aviso: aviso || null });
  },
  async arthaus() {
    const h = await bajar('https://arthaus.ar/cine/'), out = [];
    for (const b of h.split(/<h2 class="elementor-heading-title[^>]*>/).slice(1)) {
      const cab = texto(b.slice(0, b.indexOf('</h2>'))), m = cab.match(/(\d{1,2})\/(\d{1,2})\s*[-–—]\s*(\d{1,2})(?:[:.](\d{2}))?\s*H/i); if (!m) continue;
      const tit = b.match(/<strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/p>/); if (!tit) continue;
      const res = texto(tit[2]);
      out.push({ peli: { titulo: texto(tit[1]), dir: res.match(/dir\.\s*([^\n]+)/i)?.[1], sinopsis: res.replace(/^dir\.[^\n]+\n?/i, ''), dur: +(res.match(/(\d+) minutos/)?.[1] || 0), poster: url(b.match(/<img[^>]+src="([^"]+)/)?.[1], 'https://arthaus.ar') }, f: fechaCerca(m[1], m[2]), h: m[3].padStart(2, '0') + ':' + (m[4] || '00'), compra: url(b.match(/href="(https:\/\/[^"]*alternativateatral[^"]+)"/)?.[1], 'https://arthaus.ar') });
    }
    const aviso = texto(await bajar('https://arthaus.ar/')).match(/TE ESPERAMOS A PARTIR DEL ([^\n]+)/i);
    return Object.assign(out, { aviso: aviso ? 'Reabre el ' + aviso[1].toLowerCase() : null });
  },
  async trilce() {
    const compra = 'https://publico.alternativateatral.com/entradas75124-pena-sin-cadenas?o=14';
    const t = texto(await bajar('https://www.alternativateatral.com/obra75124-pena-sin-cadenas')), out = [];
    const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    for (const m of t.matchAll(/Entrada: ([^\n]*?)\s*-\s*(\p{L}+)\s*-\s*([\d:hs y]+?)\s*-\s*(?:Del (\d\d)\/(\d\d)\/(\d{4}) al |Hasta el )?(\d\d)\/(\d\d)\/(\d{4})/gu)) {
      const ds = DS.indexOf(m[2].toLowerCase()); if (ds < 0) continue;
      const fin = `${m[9]}-${m[8]}-${m[7]}`; let f = m[4] ? `${m[6]}-${m[5]}-${m[4]}` : hoy;
      for (; f <= fin; f = masDias(f, 1)) if (diaSem(f) === ds) for (const x of m[3].match(/\d{1,2}:\d{2}/g) || []) out.push({ peli: { titulo: 'Peña sin cadenas: película sorpresa', dir: 'Presenta Fernando Martín Peña', dur: 120, sinopsis: 'Una película sorpresa proyectada en fílmico. Nadie sabe cuál es hasta que empieza la función.' }, f, h: hora(x), formato: 'Fílmico', compra, precio: m[1].replace(/,00$/, '').replace(/\$\s*/, '$') });
    }
    return out;
  },
  async lucida() {
    const base = 'https://portal.salalucida.org', h = await bajar(base + '/'), out = [];
    const links = [...new Set([...h.matchAll(/href="((?:https:\/\/portal\.salalucida\.org)?\/eventos\/[^"]+)"/g)].map(m => url(m[1], base)))];
    for (const l of links) {
      const p = await bajar(l), t = texto(p), m = t.match(/Fecha\s*(\d{1,2})\.(\p{L}{3})\.(\d{4})\s*(\d{1,2}:\d{2})/u); if (!m) continue;
      const mes = MESES.findIndex(x => x.startsWith(m[2].toLowerCase().replace('set', 'sep'))) + 1;
      const desc = t.split('Descripción\n')[1] || ''; if (!/cine|película|film|documental|dir[.:]/i.test(desc + t.slice(0, 200))) continue;
      out.push({ peli: { titulo: (p.match(/og:title" content="([^"]+)/)?.[1] ? deco(p.match(/og:title" content="([^"]+)/)[1]) : t.split('\n')[0]).replace(/ - Sala Lúcida.*$/, ''), sinopsis: desc.split('\n').slice(0, 2).join(' ').slice(0, 500), dir: desc.match(/Dir[.:]+\s*([^\n(]+)/i)?.[1], poster: url(p.match(/og:image" content="([^"]+)/)?.[1], base) }, f: fecha(m[1], mes, m[3]), h: hora(m[4]), compra: l, precio: t.match(/ARS(\$[\d.]+)/)?.[1] && 'desde ' + t.match(/ARS(\$[\d.]+)/)[1] });
    }
    return out;
  },
  async amorina() {
    const base = 'https://www.amorina.club', ev = await bajar(base + '/upcoming-events.json', 'json');
    return ev.flatMap(e => e.films.map(p => ({ peli: { titulo: p.title, anio: p.year, poster: url(p.poster, base) }, f: e.date, h: hora(p.time), compra: base + '/#cartelera', gratis: e.freeAdmission === true, precio: pesos(e.priceArs), ciclo: e.films.length > 1 ? 'Doble programa' : null })));
  },
  async palacio() {
    // Cada ciclo trae una "Agenda" (día, hora y película) y después la "Programación" con las fichas.
    const ev = await bajar('https://palaciolibertad.gob.ar/wp-json/wp/v2/mec-events?per_page=40&mec_category=153&_fields=title,link,date,excerpt,content', 'json');
    if (!Array.isArray(ev) || !ev.length) throw new Error('no se encontró la programación de cine');
    const out = [], DS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], n = x => clave(x || ''), HS = /(\d{1,2})(?:[:.](\d{2}))?(?= ?(?:h|y \d))/g;
    const horas = x => [...x.matchAll(HS)].map(m => m[1].padStart(2, '0') + ':' + (m[2] || '00'));
    // "Domingos 6 y 13 de diciembre": devuelve [día, mes] de cada número.
    const dias = x => [...x.matchAll(/((?:\d{1,2}(?:, | y | e )?)+) de (\p{L}+)/gu)].flatMap(m => { const mes = MESES.indexOf(m[2].toLowerCase()) + 1; return mes ? (m[1].match(/\d+/g) || []).map(d => [+d, mes]) : []; });
    for (const e of ev) {
      // La fecha se cuenta desde que se publicó la nota, así un ciclo viejo no aparece como nuevo.
      const pub = e.date.slice(0, 10), armar = (d, mes) => { const a = +pub.slice(0, 4), f = fecha(d, mes, a); return f < masDias(pub, -20) ? fecha(d, mes, a + 1) : f; };
      const tit = texto(e.title.rendered), res = texto(e.excerpt.rendered), t = texto(e.content.rendered), [antes, prog = ''] = t.split(/\nProgramación\n/), agenda = (antes.split(/(?:^|\n)Agenda ?\n/)[1] || '').split('\n');
      const deRes = dias(res), info = e.link, fichas = {}, ls = prog.split('\n');
      ls.forEach((l, i) => { const m = l.match(/^(.{3,80}?)\. (\d{4})[’']?\. (\d+) ?(?:[’']|min)[^.]*\.(?: ([^.]+)\.)?/); if (!i || !m) return; const [, orig, dir] = m[1].match(/^(.+)\. (.+)$/) || [, null, m[1]]; fichas[n(ls[i - 1])] = { titulo: ls[i - 1].trim(), orig, dir, anio: +m[2], dur: +m[3], genero: m[4], sinopsis: ls[i + 1] }; });
      const poner = (titulo, f, h) => { titulo = titulo.replace(/^Largometraje: /i, '').replace(/(?: \+ charlas?\b|, con música en vivo).*$/i, '').trim(); if (titulo && !/^cortometrajes?\b/i.test(titulo)) out.push({ peli: fichas[n(titulo)] || (([, a, b]) => ({ titulo: a, dir: b }))(titulo.match(/^(.+), de (\p{Lu}.+)$/u) || [, titulo]), f, h, info, ciclo: tit.length < 60 && n(tit) !== n(titulo) ? tit : null, gratis: true }); };
      let dia = deRes.length === 1 ? armar(...deRes[0]) : null, hubo = false;
      for (const l of agenda) {
        const c = l.match(/^(\p{L}+?)s? (\d{1,2})(?: de (\p{L}+))?\s*$/u), k = c && DS.indexOf(n(c[1]).replace(/^(sabado|domingo)s$/, '$1'));
        if (c && k >= 0) { const mes = c[3] ? MESES.indexOf(c[3].toLowerCase()) + 1 : deRes.find(x => x[0] === +c[2])?.[1]; dia = mes ? armar(+c[2], mes) : null; if (dia && diaSem(dia) !== k) dia = null; continue; }
        const p = l.match(/^(\d{1,2}(?:[:.]\d{2})?) ?h(?:s|oras)?\b[^:]*: *(.+)$/); if (p) { hubo = true; if (dia) poner(p[2], dia, horas(p[1] + ' h')[0]); }
      }
      // Ciclos de una sola película: "Sábados 5 y 12 de diciembre, 19 h".
      const una = Object.values(fichas), solo = tit.match(/^(.+), de (.+)$/);
      if (!hubo && (una.length === 1 || solo)) for (const l of [agenda.find(x => dias(x).length) || res]) for (const [d, mes] of dias(l)) for (const h of horas(l.replace(/^.* de \p{L}+/u, ''))) out.push({ peli: una[0] || { titulo: solo[1], dir: solo[2] }, f: armar(d, mes), h, info, gratis: true });
    }
    const aviso = texto(await bajar('https://palaciolibertad.gob.ar/').catch(() => '')).match(/a partir del (\d{1,2} de \p{L}+)/iu);
    return Object.assign(out, { aviso: aviso && !out.some(x => x.f >= hoy) ? 'Reabre el ' + aviso[1].toLowerCase() : null });
  },
  async recoleta(desde) {
    // Su sitio solo responde por http. La agenda filtrada por cine (categoría 9) lista películas sueltas y ciclos.
    const base = 'http://www.centroculturalrecoleta.org', links = h => [...new Set([...h.matchAll(/href="(?:https?:\/\/(?:www\.)?centroculturalrecoleta\.org)?(\/agenda\/[^"#?]+)"/g)].map(m => m[1]))], out = [];
    const DS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'], ag = desde ? '' : await bajar(base + '/agenda?categoria=9');
    if (!desde && !/filter-category-select/.test(ag)) throw new Error('cambió la agenda');
    const vistos = new Set(), leer = async (l, ciclo) => {
      if (vistos.has(l)) return; vistos.add(l);
      const h = await bajar(base + l), i = h.indexOf('<h2>Actividades</h2>');
      const t = texto(h).split(/\n#Cine\n/)[1]?.split('\n#elrecoleta')[0]; if (!t) return;
      const [titulo, cuando = '', ...resto] = t.split('\n');
      if (l.startsWith('/agenda/ciclos/')) { for (const x of links(i < 0 ? '' : h.slice(i, h.indexOf('</ul>', i)))) await leer(x, titulo); return; }
      const f = resto.join('\n').match(/dirigida por ([^\n]+?)\. ([^\n]*?),? (\d{4})[.,] *Duraci[óo]n: *(\d+)/), hs = [...cuando.matchAll(/(\d{1,2})(?:[:.](\d{2}))? ?h/g)].map(m => m[1].padStart(2, '0') + ':' + (m[2] || '00'));
      const peli = { titulo, dir: f?.[1], pais: f?.[2].replace(/^EE\.? ?UU\.?$/, 'Estados Unidos'), anio: +f?.[3] || 0, dur: +f?.[4] || 0, sinopsis: resto[0] };
      // "Vie. 11.12" viene sin año: vale el año más cercano en que esa fecha cae en ese día de la semana.
      let ds = null;
      for (const m of cuando.split('|')[0].matchAll(/(?:(\p{L}{3})\p{L}*\.? )?(\d{1,2})\.(\d{1,2})/gu)) {
        const d = m[1] ? DS.indexOf(clave(m[1])) : -1; if (d >= 0) ds = d;
        const a = +hoy.slice(0, 4), dia = [a, a + 1, a - 1].map(y => fecha(m[2], m[3], y)).filter(x => ds === null || diaSem(x) === ds).sort((x, y) => Math.abs(new Date(x) - new Date(hoy)) - Math.abs(new Date(y) - new Date(hoy)))[0];
        if (dia) for (const h of hs) out.push({ peli, f: dia, h, ciclo: ciclo || null, info: base + l, gratis: true });
      }
    };
    for (const l of desde || links(ag.slice(ag.indexOf('filter-category-select')))) await leer(l);
    return out;
  },
  async cc25() {
    const h = await bajar('https://cc25.org/cine/'), out = [];
    // Los títulos vienen como "07-02 – Blondi"; la hora está en la ficha.
    const ev = [...h.matchAll(/mec-event-title"><a[^>]*href="(https:\/\/cc25\.org\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [m[1], texto(m[2]).match(/^(\d\d)-(\d\d)\s*[–-]\s*(.+)$/)]).filter(x => x[1]);
    for (const [l, m] of ev) {
      const f = fechaCerca(m[1], m[2]); if (f < hoy || f > hasta) continue;
      const hs = hora(texto(await bajar(l)).match(/(\d{1,2}[:.]\d{2})\s*(?:h|pm|am)/i)?.[1]); if (hs) out.push({ peli: { titulo: m[3] }, f, h: hs, compra: l });
    }
    return out;
  }
};

/* ---------- Ciclo que el Gaumont todavía no cargó: la grilla la publica Caligari, que lo organiza ---------- */
// Fichas de Letterboxd de las películas nuevas, según Wikidata: tienen que coincidir director, título y año.
async function buscarFichas(pelis) {
  const faltan = Object.values(pelis).filter(p => !p.lb && p.dir && !/varios|presenta/i.test(p.dir)); if (!faltan.length) return;
  const n = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const dires = p => p.dir.split(/ y |, /).map(d => d.trim()).filter(Boolean);
  const vals = [...new Set(faltan.flatMap(dires))].flatMap(d => ['es', 'en', 'mul'].map(l => `${JSON.stringify(d)}@${l}`)).join(' ');
  const q = `SELECT DISTINCT ?n ?lb ?t ?y WHERE { VALUES ?n { ${vals} } ?d rdfs:label ?n. ?f wdt:P57 ?d; wdt:P6127 ?lb. { ?f wdt:P1476 ?t } UNION { ?f rdfs:label ?t FILTER(LANG(?t) IN ("es","en","fr","pt","mul")) } OPTIONAL { ?f wdt:P577 ?x BIND(YEAR(?x) AS ?y) } }`;
  const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'User-Agent': 'BrandyBot/1.0 (cartelera de cines)', Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: q }), signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error('HTTP ' + r.status); const filas = (await r.json()).results.bindings; let c = 0;
  for (const p of faltan) {
    const ds = dires(p), ts = [n(p.titulo), n(p.orig)].filter(Boolean);
    const lb = new Set(filas.filter(f => ds.includes(f.n.value) && ts.includes(n(f.t.value)) && (!f.y || !p.anio || Math.abs(f.y.value - p.anio) <= 1)).map(f => f.lb.value));
    if (lb.size === 1) { p.lb = [...lb][0]; c++; }
  }
  console.log(`Letterboxd: ${c} fichas nuevas, ${faltan.length - c} sin ficha`);
}
async function hitchcock() {
  const h = await bajar('https://caligari.com.ar/autores/'), i = h.search(/class="hv-lista"/), out = [];
  if (i < 0) throw new Error('caligari.com.ar ya no publica la grilla');
  const lista = h.slice(i, h.indexOf('</ol>', i)), hs = hora(texto(h.slice(i)).match(/Todas las funciones son a las (\d{1,2})(?:[:.]\d\d)?/)?.[1] + ':00') || '19:00';
  for (const m of lista.matchAll(/hv-dia">([^<]+)<\/span><span class="hv-peli">([^<]+)<small>(\d{4})<\/small>([\s\S]*?)<\/span><span class="hv-min">(\d+)/g)) {
    const [, d, mes] = texto(m[1]).match(/(\d{1,2}) (\p{L}{3})/u) || []; if (!d) continue;
    out.push({ cine: 'gaumont', peli: { titulo: texto(m[2]), dir: 'Alfred Hitchcock', pais: 'Estados Unidos', anio: +m[3], dur: +m[5] }, f: fechaCerca(d, MESES.findIndex(x => x.startsWith(mes.toLowerCase())) + 1), h: hs, ciclo: 'Hitchcock de verano', info: 'https://caligari.com.ar/autores/', pronto: true });
  }
  if (!out.length) throw new Error('no se pudo leer la grilla');
  return out;
}

/* ---------- Festivales con grilla publicada en una nota ---------- */
const FESTIVALES = [{
  id: 'mado', ciclo: 'MADO 2027', hasta: '2027-01-24', anio: 2027,
  url: 'https://otroscines.com/post/toda-la-programacion-de-mado-2027-tercera-semana-del-cine-recuperado',
  sedes: { malba: 'malba', 'museo del cine': 'museodelcine', arthaus: 'arthaus', 'cine york': 'york', 'museo de arte moderno': 'moderno', 'universidad del cine': 'fuc', 'hasta trilce': 'trilce', 'cine helios': 'helios', helios: 'helios' },
  gratis: ['museodelcine', 'moderno', 'fuc', 'york']
}];
async function festival(F) {
  const t = texto(await bajar(F.url)).replace(/–\n/g, '– '), out = []; let dia = null, ult = [];
  const ficha = s => {
    s = s.trim(); const musica = /Con música en vivo/i.test(s); s = s.replace(/\.?\s*Con música en vivo\.?/i, '');
    const c = s.match(/^((?:.*?\)|[^.]*(?:Ga\.[^.]*)?!?))\.\s+(.+)$/) || [, s, ''];
    let titulo = c[1], orig = null; const o = titulo.match(/^(.*?)\s*\(([^)]+)\)$/); if (o) [, titulo, orig] = o;
    const x = c[2].split(',').map(v => v.trim()), dur = c[2].match(/(\d+)\s*(?:min|')/), anio = c[2].match(/\b((?:18|19|20)\d\d)(?:\/\d\d)?\b/);
    const formato = x.length > 1 && !/min|'/.test(x.at(-1)) ? x.at(-1) : null;
    const ia = x.findIndex(v => /^(\d{4}|\d+ min|\d+')/.test(v)), pre = ia < 0 ? [] : x.slice(0, ia);
    return { peli: { titulo, orig, dir: pre.length > 1 ? pre.slice(0, -1).join(', ') : null, pais: pre.at(-1), anio: anio ? +anio[1] : 0, dur: dur ? +dur[1] : 0 }, formato, musica };
  };
  for (const l of t.split('\n')) {
    let m = l.match(/^(?:Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) (\d{1,2}) de (\p{L}+)$/u);
    if (m) { dia = fecha(m[1], MESES.indexOf(m[2]) + 1, F.anio); ult = []; continue; }
    if (/^TAGS/.test(l)) break; if (!dia) continue;
    m = l.match(/^(\d\d:\d\d) hs \/ (.+?) –\s*(.+)$/);
    if (m) {
      const F1 = ficha(m[3]); ult = [];
      for (const s of m[2].split(/ y \d\d:\d\d hs \/ /)) { const c = F.sedes[s.trim().toLowerCase()]; if (!c) { console.warn('Sede desconocida:', s); continue; } const e = { cine: c, ...F1, f: dia, h: m[1], ciclo: F.ciclo, info: F.url, gratis: F.gratis.includes(c) || undefined }; ult.push(e); out.push(e); }
    } else if (ult.length && /min/.test(l)) { const x = ficha(l); if (x.peli.dur > 3 * ult[0].peli.dur) for (const e of ult) { const c = { ...e.peli }; Object.assign(e, { formato: x.formato, peli: x.peli }); x.peli = c; }
      for (const e of ult) e.junto = [...(e.junto || []), [x.peli.titulo, x.peli.dir, x.peli.anio, x.peli.dur].filter(Boolean).join(' · ').replace(/(\d+)$/, '$1 min')]; if (x.musica) for (const e of ult) e.musica = true; }
  }
  if (!out.length) throw new Error('no se pudo leer la grilla');
  return out;
}

/* ---------- Limpieza ---------- */
const arreglos = await leer('arreglos.json', {}), previo = await leer('cartelera.json', { funciones: [], pelis: {}, fuentes: {} });
const MENOR = new Set('a al ante con contra de del desde e el en entre la las lo los mi para por que se sin su un una y o u tu'.split(' '));
const oracion = s => s && s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(s) ? s.toLowerCase().replace(/(^|[.:¿¡]\s*|\s-\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s;
const nombres = s => s && s === s.toUpperCase() ? s.toLowerCase().replace(/\p{L}+/gu, (w, i) => i && MENOR.has(w) ? w : w[0].toUpperCase() + w.slice(1)) : s;
const limpio = s => { s = s && String(s).trim(); return s && !/^[.\-\s]*$/.test(s) ? s : null; };
function normal(p) {
  const a0 = arreglos[clave(p.titulo)] || {};
  const q = { titulo: oracion(limpio(p.titulo)), orig: limpio(p.orig), dir: nombres(limpio(p.dir)), pais: nombres(limpio(p.pais))?.replace('Argenina', 'Argentina').replace(/ - /g, ', ').replace(/^argentina$/, 'Argentina').replace(/\//g, ' y ').replace(/ +/g, ' '), anio: p.anio || null, dur: p.dur || null, genero: limpio(p.genero), clasif: limpio(p.clasif), poster: p.poster, trailer: p.trailer, ...a0 };
  return Object.fromEntries(Object.entries(q).filter(([, v]) => v));
}

const geo = await leer('geo.json', {}), mapa = await leer('mapa.json', null);
const cines = await leer('cines.json'), pelis = {}, funciones = [], fuentes = {}, vistas = new Set();
// Un mes para adelante. El ciclo de Hitchcock entra completo aunque sus últimas funciones pasen ese límite.
const enVentana = e => e.f >= hoy && (e.f <= hasta || e.ciclo === 'Hitchcock de verano') && e.h;
function sumar(e, cine) {
  const p = normal(e.peli), id = arreglos[clave(e.peli.titulo)]?.id || clave(p.titulo), k = [cine, id, e.f, e.h].join('|');
  pelis[id] = { ...p, ...Object.fromEntries(Object.entries(pelis[id] || {}).filter(([, v]) => v)) };
  if (vistas.has(k)) return; vistas.add(k);
  const { peli, cine: _, ...r } = e;
  funciones.push(Object.fromEntries(Object.entries({ c: cine, p: id, ...r }).filter(([, v]) => v !== undefined && v !== null && v !== false)));
}
const tareas = [...Object.entries(FUENTES).map(([id, fn]) => [id, fn, id]), ...FESTIVALES.filter(F => F.hasta >= hoy).map(F => [F.id, () => festival(F), null]), ...(hoy <= '2027-02-03' ? [['caligari', hitchcock, null]] : [])];
const CICLO = { mado: 'MADO 2027', caligari: 'Hitchcock de verano' };
await Promise.all(tareas.map(async ([id, fn, cine]) => {
  try {
    const r = await fn(), v = r.filter(enVentana); v.forEach(e => { sumar(e, cine || e.cine); });
    funciones.forEach(x => { if (!x.src && (cine ? x.c === cine : x.ciclo === CICLO[id])) x.src = id; });
    const ult = r.map(e => e.f).sort().at(-1);
    fuentes[id] = { ok: true, funciones: v.length, hasta: v.length ? v.map(e => e.f).sort().at(-1) : null, ultimaPublicada: ult || null, revisado: new Date().toISOString(), ...(r.aviso ? { aviso: r.aviso } : {}) };
  } catch (e) {
    // Si una fuente falla se conserva lo último que se había leído, y la página lo avisa.
    const v = previo.funciones.filter(x => x.src === id && x.f >= hoy);
    for (const x of v) { pelis[x.p] ??= previo.pelis[x.p]; funciones.push(x); }
    fuentes[id] = { ...previo.fuentes[id], ok: false, error: e.message, funciones: v.length };
  }
}));
// Cuando el Gaumont ponga el ciclo a la venta, queda su función, que trae el link de compra.
for (let i = funciones.length; i--;) if (funciones[i].pronto && funciones.some(x => !x.pronto && x.c === funciones[i].c && x.p === funciones[i].p && x.f === funciones[i].f)) funciones.splice(i, 1);
funciones.sort((a, b) => (a.f + a.h).localeCompare(b.f + b.h) || a.c.localeCompare(b.c));
if (!funciones.length) { console.error('No se obtuvo ninguna función: se conserva la cartelera anterior.', fuentes); process.exit(1); }
const usadas = new Set(funciones.map(x => x.p));
for (const k in pelis) if (!usadas.has(k)) delete pelis[k];
const fichas = await leer('letterboxd.json', {});
for (const k in pelis) if (fichas[k]) pelis[k].lb = fichas[k];
await buscarFichas(pelis).catch(e => console.log('Letterboxd: no se pudieron buscar fichas nuevas (' + e.message + ')'));
// posters.tar trae los pósters en un solo paquete; un archivo suelto en posters/ le gana.
if (existsSync(path.join(RAIZ, 'posters.tar'))) { const t = await mkdtemp(path.join(tmpdir(), 'posters-')); execFileSync('tar', ['-xf', path.join(RAIZ, 'posters.tar'), '-C', t]); await cp(path.join(t, 'posters'), path.join(RAIZ, 'posters'), { recursive: true, force: false }); }
// Los pósters originales guardados en posters/ tienen prioridad sobre el que manda la sala.
for (const f of await readdir(path.join(RAIZ, 'posters')).catch(() => [])) { const k = f.replace(/\.jpg$/, ''); if (pelis[k]) pelis[k].poster = 'posters/' + f; }
await writeFile(D('cartelera.json'), JSON.stringify({ generado: new Date().toISOString(), desde: hoy, hasta, fuentes, pelis, funciones }, null, 1));
const web = { generado: new Date().toISOString(), desde: hoy, hasta, fuentes: Object.fromEntries(Object.entries(fuentes).map(([k, v]) => [k, { ok: v.ok, n: v.funciones, hasta: v.hasta, aviso: v.aviso, revisado: v.revisado }])), pelis, funciones, cines: cines.map(c => ({ ...c, ...(geo[c.id] || {}) })), mapa };
await writeFile(D('cartelera.js'), 'window.DATOS=' + JSON.stringify(web).replace(/</g, '\\u003c') + ';\n');
const nuevas = [...usadas].filter(k => !pelis[k].frase); if (nuevas.length) console.log('Sin frase propia (se puede sumar en datos/arreglos.json):', nuevas.join(', '));
console.table(Object.fromEntries(Object.entries(fuentes).map(([k, v]) => [k, { ok: v.ok, funciones: v.funciones, hasta: v.hasta, nota: v.error || v.aviso || '' }])));
console.log(`${funciones.length} funciones, ${usadas.size} películas, del ${hoy} al ${hasta}`);
