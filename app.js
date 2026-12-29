'use strict';
{
const D = window.DATOS || { funciones: [], pelis: {}, cines: [], fuentes: {}, mapa: null, generado: new Date().toISOString() };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const seguro = u => /^https?:\/\//.test(u || '') ? esc(u) : '';
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const guardado = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('continuado-' + k)); localStorage.setItem('continuado-' + k, JSON.stringify(v)); } catch { return null; } };
const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- fechas, siempre en hora de Buenos Aires ---------- */
const reloj = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { f: `${p.year}-${p.month}-${p.day}`, h: `${p.hour}:${p.minute}` }; };
const dd = f => new Date(f + 'T12:00:00Z');
const sumaDias = (f, n) => { const d = dd(f); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmt = (f, o) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...o }).format(dd(f));
const mins = (f, h) => dd(f) / 6e4 + +h.slice(0, 2) * 60 + +h.slice(3);
const HOY = reloj().f, ahora = () => { const r = reloj(); return mins(r.f, r.h); };
const rel = f => f === HOY ? 'Hoy' : f === sumaDias(HOY, 1) ? 'Mañana' : null;
const diaLargo = f => { const s = fmt(f, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return s[0].toUpperCase() + s.slice(1); };
const diaCorto = f => rel(f) || fmt(f, { weekday: 'short', day: 'numeric', month: 'numeric' }).replace(',', '');

/* ---------- datos ---------- */
const ACENTO = { 'San Nicolas': 'San Nicolás', 'Saenz Peña': 'Sáenz Peña', Peru: 'Perú', Bolivar: 'Bolívar', 'Callao - Maestro Alfredo Bravo': 'Callao', 'Juan Manuel De Rosas - Villa Urquiza': 'Juan Manuel de Rosas', 'Pasteur - Amia': 'Pasteur-AMIA', 'Facultad De Medicina': 'Facultad de Medicina', 'Independencia - Beata Mama Antula': 'Independencia', 'Plaza De Mayo': 'Plaza de Mayo', 'Av. De Mayo': 'Avenida de Mayo', 'Tribunales - Teatro Colón': 'Tribunales', 'Echeverría - Mártires Palotinos': 'Echeverría', 'Congreso De Tucuman': 'Congreso de Tucumán', 'C. Pellegrini': 'Carlos Pellegrini', '9 De Julio': '9 de Julio', 'Once - 30 De Diciembre': 'Once', 'Santa Fe - Carlos Jauregui': 'Santa Fe' };
const ac = s => ACENTO[s] || s;
const SUBTE = { A: '#1295a8', B: '#d8232a', C: '#2b52a8', D: '#00805e', E: '#7b2d8b', H: '#b38600' };
const cine = Object.fromEntries(D.cines.map(c => [c.id, { ...c, zona: c.fuera || ac(c.barrio) || '' }]));
const FUN = D.funciones.filter(x => cine[x.c] && D.pelis[x.p]).map((x, i) => ({ ...x, i, t: mins(x.f, x.h), cine: cine[x.c], peli: D.pelis[x.p] }));
const vigentes = () => { const n = ahora(); return FUN.filter(x => x.t > n - 10); };
const minutos = d => Math.max(1, Math.round(d * 1.3 / 80));
const llegar = c => 'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=' + encodeURIComponent(`${c.nombre}, ${c.dir.replace(/, piso \d+/, '')}${c.fuera ? '' : ', Buenos Aires'}, Argentina`);
const finDe = x => x.peli.dur ? x.t + x.peli.dur : null;
const enHora = t => { const m = ((t % 1440) + 1440 - 720) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

function compra(x) {
  const c = x.cine;
  if (x.agotada) return { corto: 'Agotada', largo: 'Entradas agotadas' };
  if (x.compra) return { url: x.compra, corto: 'Comprar', largo: 'Comprar entrada' };
  if (x.gratis || c.entradas === 'gratis') return { corto: 'Gratis', largo: 'Entrada gratuita', nota: 'Entrada gratuita. Conviene llegar con tiempo.', url2: c.web };
  if (c.entradas === 'boleteria') return { corto: 'En boletería', largo: 'Se compra en boletería', nota: 'Se compra en la boletería' + (c.precio ? `: ${c.precio}` : '') };
  return { url: c.compra || c.web, corto: 'Entradas', largo: 'Entradas en la web de la sala' };
}
const dura = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const origen = p => [p.pais, p.anio].filter(Boolean).join(', ');
// ficha técnica: cada dato con su rótulo, siempre en el mismo orden
const ficha = p => { const f = [['Dirección', p.dir], ['Duración', dura(p.dur)], ['Origen', origen(p)], ['Género', p.genero]].filter(x => x[1]); return f.length ? `<dl class="ficha">${f.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''; };
const breve = p => (p.dir ? `<span class="dire"><i>De</i> ${esc(p.dir)}</span>` : '') + (p.dur || origen(p) ? `<span class="tec">${p.dur ? `<b>${dura(p.dur)}</b>` : ''}${origen(p) ? `<span>${esc(origen(p))}</span>` : ''}</span>` : '');
const FILMICO = /mm\b|fílmico/i;
const sellos = x => [x.ciclo, FILMICO.test(x.formato || '') && (x.formato.replace(/(\d)mm/, '$1 mm')), x.musica && 'Música en vivo', x.idioma, x.quedan && `Quedaban ${x.quedan} lugares`].filter(Boolean);

/* ---------- afiches dibujados según género ---------- */
const PALETAS = [['#12324a', '#e8503a', '#f3e3c3'], ['#b3202c', '#1c0b10', '#f1c9a5'], ['#0f5257', '#f2b84b', '#f6ead7'], ['#e36a3d', '#2a1130', '#ffe1b8'], ['#2d2a6e', '#f08ca0', '#ffe9d6'], ['#d9a441', '#5a1220', '#fff3da'], ['#7a1f4b', '#8fd3ee', '#fbe4dd'], ['#1d4d3a', '#e9785f', '#f5e6c8'], ['#3b1c14', '#d94f2a', '#f0d9b0']];
const semilla = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const circ = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const MOTIVOS = {
  ojo: (r, a, b, c) => `<path d="M-20 130Q100 ${10 + r() * 30} 220 130Q100 ${230 + r() * 20} -20 130Z" fill="${c}"/>${circ(100, 128, 52, b)}${circ(100, 128, 24, a)}${circ(116, 112, 9, c)}` + [...Array(9)].map((_, i) => `<path d="M${-10 + i * 27} ${70 - Math.sin(i / 8 * 3.1) * 42}l${(i - 4) * 5} -34" stroke="${c}" stroke-width="5"/>`).join(''),
  persiana: (r, a, b, c) => `<path d="M0 0H200V300H0Z" fill="${b}"/>` + [...Array(13)].map((_, i) => `<path d="M0 ${i * 24}L200 ${i * 24 - 40}V${i * 24 - 28}L0 ${i * 24 + 12}Z" fill="${c}" opacity=".9"/>`).join('') + `<path d="M${50 + r() * 30} 300V190Q${60 + r() * 20} 150 100 148Q75 140 78 104H64L80 98Q84 66 108 68Q134 70 134 98L152 104H138Q140 140 116 148Q160 156 160 210V300Z" fill="${a}"/>`,
  duna: (r, a, b, c) => circ(60 + r() * 90, 80, 46, c) + `<path d="M0 170Q70 110 130 160T260 140V300H0Z" fill="${b}"/><path d="M0 220Q90 150 200 215V300H0Z" fill="${b}"/><path d="M0 220Q90 150 200 215L110 235Z" fill="#0003"/>`,
  dos: (r, a, b, c) => circ(70, 130, 62, b) + circ(130, 130, 62, c) + `<path d="M100 76a62 62 0 0 1 0 108a62 62 0 0 1 0-108Z" fill="${a}"/>` + circ(100, 130, 8 + r() * 8, c),
  iris: (r, a, b, c) => `<path d="M0 0H200V300H0Z" fill="${b}"/>` + [120, 98, 76, 54].map((q, i) => circ(100, 125, q, i % 2 ? b : c)).join('') + `<path d="M100 84l12 27 29 3-22 20 6 29-25-15-25 15 6-29-22-20 29-3Z" fill="${a}"/>`,
  mundo: (r, a, b, c) => circ(100, 125, 78, b) + [20, 48, 78].map(q => `<ellipse cx="100" cy="125" rx="${q}" ry="78" fill="none" stroke="${c}" stroke-width="4"/>`).join('') + `<path d="M22 125H178M34 85H166M34 165H166" stroke="${c}" stroke-width="4"/>`,
  tiras: (r, a, b, c) => [...Array(11)].map((_, i) => `<rect x="${i * 19 - 4}" y="${r() * 110 - 20}" width="${5 + r() * 13}" height="${90 + r() * 170}" fill="${[b, c, b][i % 3]}" transform="rotate(${r() * 16 - 8} ${i * 19} 120)"/>`).join('') + circ(40 + r() * 120, 60 + r() * 120, 26, c),
  casa: (r, a, b, c) => circ(150 - r() * 100, 74, 34, c) + `<path d="M0 230V160L52 118L104 160V300H0Z" fill="${b}"/><path d="M84 300V130L142 82L200 130V300Z" fill="${b}"/><path d="M84 130L142 82V300H84Z" fill="#0002"/><path d="M126 150h30v40h-30Z" fill="${c}"/><path d="M36 178h26v30H36Z" fill="${c}"/>`,
  globos: (r, a, b, c) => [...Array(6)].map((_, i) => { const x = 24 + (i % 3) * 76, y = 52 + Math.floor(i / 3) * 92 + r() * 16; return `<path d="M${x - 34} ${y}a34 34 0 0 1 68 0Z" fill="${i % 2 ? b : c}" transform="rotate(${Math.floor(r() * 4) * 90} ${x} ${y})"/>`; }).join('') + circ(100, 118, 15, c),
  haz: (r, a, b, c) => `<path d="M-10 250L210 ${10 + r() * 40}V190Z" fill="${c}" opacity=".9"/><path d="M-10 250L210 ${60 + r() * 30}V150Z" fill="${b}"/>` + circ(20, 236, 30, c) + circ(20, 236, 13, a)
};
const MOT_DE = g => { g = plano(g); return /terror|misterio|culto/.test(g) ? 'ojo' : /noir|policial|suspenso/.test(g) ? 'persiana' : /ficcion|epica|aventura/.test(g) ? 'duna' : /romance|melodrama/.test(g) ? 'dos' : /mudo|clasico|musical|queer/.test(g) ? 'iris' : /documental/.test(g) ? 'mundo' : /experimental|animacion|cortos|marginal/.test(g) ? 'tiras' : /comedia/.test(g) ? 'globos' : /drama/.test(g) ? 'casa' : 'haz'; };
const tono = id => PALETAS[Math.floor(semilla(id)() * PALETAS.length)][0];
function dibujo(id) {
  const p = D.pelis[id], r = semilla(id), pal = PALETAS[Math.floor(r() * PALETAS.length)], m = MOT_DE(p.genero);
  return `<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-100 -20H320V320H-100Z" fill="${pal[0]}"/>${MOTIVOS[m](r, ...pal)}</svg>`;
}
const afiche = id => { const p = D.pelis[id]; return `<span class="afiche ${p.titulo.length > 22 ? 'largo' : ''}">${dibujo(id)}<em>${esc(p.titulo)}</em>${seguro(p.poster) ? `<img src="${seguro(p.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`; };
document.addEventListener('load', e => { if (e.target.matches?.('.afiche img')) e.target.classList.add('ok'); }, true);
document.addEventListener('error', e => { if (e.target.matches?.('.afiche img')) e.target.remove(); }, true);

/* ---------- estado ---------- */
const E = { dia: HOY, vista: 'hora', sala: '', barrio: '', chips: [], q: '', ...(guardado('vista') || {}), dia: HOY, q: '' };
let lista = guardado('lista') || [];
const CHIPS = { gratis: ['Gratis', x => x.gratis || compra(x).corto === 'Gratis'], arg: ['Cine argentino', x => /argentina/i.test(x.peli.pais || '')], inter: ['Cine internacional', x => x.peli.pais && !/argentina/i.test(x.peli.pais)], clasico: ['Antes de 1990', x => x.peli.anio && x.peli.anio < 1990], corta: ['Menos de 100 min', x => x.peli.dur && x.peli.dur < 100] };
E.chips = E.chips.filter(c => CHIPS[c]);
const OPUESTO = { arg: 'inter', inter: 'arg' }; // elegir uno suelta el otro
const pasa = x => (!E.sala || x.c === E.sala) && (!E.barrio || x.cine.zona === E.barrio) && E.chips.every(c => CHIPS[c][1](x)) && (!E.q || plano([x.peli.titulo, x.peli.orig, x.peli.dir, x.peli.pais, x.peli.genero, x.cine.nombre, x.ciclo, ...(x.junto || [])].join(' ')).includes(plano(E.q)));

/* ---------- vistas ---------- */
function entrada(x) {
  const k = compra(x), paso = x.t < ahora() - 10;
  const talon = `<b>${esc(x.h)}</b><span>${paso ? 'Ya empezó' : esc(k.corto)}</span>`;
  return `<article class="entrada ${paso ? 'paso' : ''}"><button class="mini" type="button" data-peli="${esc(x.p)}" tabindex="-1" aria-hidden="true">${afiche(x.p)}</button>
  <div class="cuerpo"><h4><button type="button" data-peli="${esc(x.p)}">${esc(x.peli.titulo)}</button></h4><p class="meta">${breve(x.peli)}</p>${sellos(x).length ? `<p class="sellos">${sellos(x).map(s => `<span>${esc(s)}</span>`).join('')}</p>` : ''}
  <p class="lugar"><a href="#sala-${esc(x.c)}">${esc(x.cine.corto)}</a>, ${esc(x.cine.zona)}</p></div>
  ${k.url && !paso ? `<a class="talon" href="${seguro(k.url)}" target="_blank" rel="noopener" aria-label="${esc(`${k.largo}: ${x.peli.titulo}, ${x.h}, ${x.cine.nombre}`)}">${talon}</a>` : `<span class="talon">${talon}</span>`}</article>`;
}
const boton = x => { const k = compra(x), txt = `${esc(x.h)}`; return k.url ? `<a href="${seguro(k.url)}" target="_blank" rel="noopener" aria-label="${esc(`${k.largo}, ${x.h}, ${x.cine.corto}`)}">${txt}</a>` : `<button type="button" data-peli="${esc(x.p)}">${txt}</button>`; };
const grupo = (xs, k) => xs.reduce((m, x) => (m.get(x[k]) || m.set(x[k], []).get(x[k])).push(x) && m, new Map());

function pintarLista(anima = true) {
  const n = ahora(), base = FUN.filter(pasa), todo = !!E.q, delDia = todo ? base.filter(x => x.t > n - 10) : base.filter(x => x.f === E.dia);
  const L = $('lista'), vivas = delDia.filter(x => x.t > n - 10);
  $('titulo-dia').textContent = todo ? `“${E.q}” en todo el mes` : (rel(E.dia) ? rel(E.dia) + ', ' + diaLargo(E.dia).toLowerCase() : diaLargo(E.dia));
  $('limpiar').hidden = !(E.sala || E.barrio || E.chips.length || E.q);
  document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === E.vista));
  document.querySelectorAll('[data-chip]').forEach(b => b.setAttribute('aria-pressed', E.chips.includes(b.dataset.chip)));
  if (!delDia.length || (E.dia === HOY && !vivas.length)) {
    const sig = base.find(x => x.f > (todo ? HOY : E.dia));
    const filtrado = E.sala || E.barrio || E.chips.length;
    L.innerHTML = `<div class="nada"><h3>${todo ? 'No encontramos esa película' : filtrado ? 'Nada con esos filtros este día' : 'Todavía no hay funciones publicadas'}</h3><p>${todo ? 'Probá con parte del título, el director o el país.' : filtrado ? 'Podés sacar algún filtro o saltar a la próxima fecha que coincide.' : 'La mayoría de las salas anuncia su semana los miércoles o jueves. Esta página se actualiza todos los días.'}</p>${sig && !todo ? `<button class="boton" type="button" data-dia="${sig.f}">Ir al ${esc(diaLargo(sig.f).toLowerCase())}</button>` : ''}</div>`;
  } else if (E.vista === 'hora' && !todo) {
    const fr = [['Mañana', '00:00', '12:59'], ['Tarde', '13:00', '18:59'], ['Noche', '19:00', '22:59'], ['Trasnoche', '23:00', '29:59']];
    L.innerHTML = fr.map(([t, a, b]) => { const xs = delDia.filter(x => x.h >= a && x.h <= b).sort((x, y) => (x.t < n - 10) - (y.t < n - 10) || x.t - y.t); return xs.length ? `<section class="franja"><h3>${t}</h3><div class="entradas">${xs.map(entrada).join('')}</div></section>` : ''; }).join('');
  } else if (E.vista === 'sala' && !todo) {
    L.innerHTML = [...grupo(vivas, 'c')].map(([c, xs]) => `<section class="porsala"><div><h3>${esc(cine[c].corto)}</h3><p class="dir">${esc(cine[c].dir)}, ${esc(cine[c].zona)}</p><a class="link" href="${esc(llegar(cine[c]))}" target="_blank" rel="noopener">Cómo llegar</a></div><ul>${[...grupo(xs, 'p')].map(([p, f]) => `<li><button type="button" data-peli="${esc(p)}">${esc(D.pelis[p].titulo)}<small>${breve(D.pelis[p])}</small></button><div class="horas">${f.map(boton).join('')}</div></li>`).join('')}</ul></section>`).join('');
  } else {
    L.innerHTML = `<div class="muro">${[...grupo(vivas, 'p')].map(([p, xs]) => `<article class="tarjeta"><button class="marco" type="button" data-peli="${esc(p)}" aria-label="${esc(D.pelis[p].titulo)}">${afiche(p)}</button><h3>${esc(D.pelis[p].titulo)}</h3><p>${breve(D.pelis[p]) || esc(D.pelis[p].genero || '')}</p>${todo ? `<p>${esc(`${diaCorto(xs[0].f)}, ${xs[0].h}, ${xs[0].cine.corto}`)}${xs.length > 1 ? ` y ${xs.length - 1} más` : ''}</p>` : [...grupo(xs, 'c')].map(([c, f]) => `<p>${esc(cine[c].corto)}</p><div class="horas">${f.map(boton).join('')}</div>`).join('')}</article>`).join('')}</div>`;
  }
  if (anima && !quieto) L.querySelectorAll('.entrada,.tarjeta,.porsala').forEach((el, i) => i < 24 && el.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: el.classList.contains('paso') ? .45 : 1, transform: 'none' }], { duration: 480, delay: i * 28, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}
function pintarTira() {
  const n = ahora(), ok = FUN.filter(x => pasa(x) && x.t > n - 10), cu = {}; ok.forEach(x => cu[x.f] = (cu[x.f] || 0) + 1);
  const T = $('tira'), pos = T.scrollLeft;
  T.innerHTML = [...Array(32)].map((_, i) => { const f = sumaDias(HOY, i), s = dd(f).getUTCDay(), c = cu[f] || 0; return `<button type="button" class="dia ${c ? '' : 'vacio'} ${s % 6 ? '' : 'finde'}" data-dia="${f}" aria-pressed="${f === E.dia && !E.q}" aria-label="${esc(`${diaLargo(f)}, ${c} funciones`)}"><span>${esc(i ? fmt(f, { weekday: 'short' }).replace('.', '') : 'hoy')}</span><b>${dd(f).getUTCDate()}</b><span>${c || '–'}</span></button>`; }).join('');
  T.scrollLeft = pos;
}
function centrarDia() { const T = $('tira'), b = T.querySelector('[aria-pressed=true]'); if (b) T.scrollTo({ left: b.offsetLeft - T.offsetLeft - (T.clientWidth - b.offsetWidth) / 2, behavior: quieto ? 'auto' : 'smooth' }); }
function pintar(anima) { guardado('vista', { vista: E.vista, sala: E.sala, barrio: E.barrio, chips: E.chips }); $('f-sala').value = E.sala; $('f-barrio').value = E.barrio; pintarTira(); pintarLista(anima); }
function irADia(f) { E.dia = f; if (E.q) { E.q = ''; $('buscar').value = ''; } pintar(); centrarDia(); const y = $('cartelera').getBoundingClientRect().top; if (y < -40) scrollTo({ top: scrollY + y - 56, behavior: quieto ? 'auto' : 'smooth' }); }

/* ---------- ficha de película ---------- */
const fechaCal = t => { const f = new Date((t + 180) * 6e4 - 432e5); return f.toISOString().replace(/[-:]|\.\d+/g, ''); };
const calendario = x => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `${x.peli.titulo} en ${x.cine.nombre}`, dates: fechaCal(x.t) + '/' + fechaCal(x.t + (x.peli.dur || 120)), location: `${x.cine.nombre}, ${x.cine.dir}`, details: x.compra || x.info || x.cine.web });
const invitar = x => 'https://wa.me/?text=' + encodeURIComponent(`¿Vamos a ver ${x.peli.titulo}? ${diaLargo(x.f)} a las ${x.h} en ${x.cine.nombre} (${x.cine.dir}).${compra(x).url ? ' Entradas: ' + compra(x).url : ''}`);
function viaje(a, b) { if (a.id === b.id) return [0, 'en la misma sala']; if (!a.lat || !b.lat) return null; const m = Math.hypot((a.lat - b.lat) * 111e3, (a.lon - b.lon) * 91.5e3), w = minutos(m); return w <= 25 ? [w, `a ${w} min a pie`] : [Math.round(15 + m / 1000 * 4), `a unos ${Math.round(15 + m / 1000 * 4)} min de viaje`]; }
function combos(xs) {
  const out = [];
  for (const x of xs.slice(0, 6)) { const fin = finDe(x); if (!fin) continue; for (const y of FUN) { if (y.f !== x.f || y.p === x.p || y.t < fin + 10) continue; const v = viaje(x.cine, y.cine); if (!v || y.t < fin + 10 + v[0] || y.t > fin + 90) continue; out.push([x, y, v[1], y.t - fin]); } }
  const vis = new Set(); return out.sort((a, b) => a[0].t - b[0].t || a[3] - b[3]).filter(o => !vis.has(o[1].p) && vis.add(o[1].p)).slice(0, 3);
}
function funcion(x) {
  const k = compra(x), v = finDe(x);
  return `<li class="fun"><div><b>${esc(diaCorto(x.f))}, ${esc(x.h)}</b> en <a class="link" href="#sala-${esc(x.c)}">${esc(x.cine.nombre)}</a><p>${esc([x.cine.zona, v && `termina ${enHora(v)}`, ...sellos(x)].filter(Boolean).join(' · '))}</p>${x.junto ? `<p>Junto con: ${esc(x.junto.join('; '))}</p>` : ''}${k.nota || x.precio ? `<p>${esc([k.nota, x.precio && 'Entrada ' + x.precio].filter(Boolean).join(' '))}</p>` : ''}</div>
  ${k.url ? `<a class="boton" href="${seguro(k.url)}" target="_blank" rel="noopener">${esc(k.largo)}</a>` : `<b>${esc(k.corto)}</b>`}
  <div class="extra"><a class="link" href="${esc(llegar(x.cine))}" target="_blank" rel="noopener">Cómo llegar</a><a class="link" href="${esc(calendario(x))}" target="_blank" rel="noopener">Agendar</a><a class="link" href="${esc(invitar(x))}" target="_blank" rel="noopener">Invitar por WhatsApp</a></div></li>`;
}
function abrirPeli(id) {
  const p = D.pelis[id], d = $('peli'); if (!p) return;
  const xs = vigentes().filter(x => x.p === id), c = combos(xs), en = lista.includes(id);
  d.innerHTML = `<button class="cerrar" type="button" data-cerrar aria-label="Cerrar">✕</button><div class="hoja">${afiche(id)}<div>
  <h2 id="peli-t">${esc(p.titulo)}</h2>${p.orig ? `<p class="ori">${esc(p.orig)}</p>` : ''}${p.frase ? `<p class="frase">${esc(p.frase)}</p>` : ''}${ficha(p)}
  <div class="acc"><button class="boton claro" type="button" id="guardar" data-guardar="${esc(id)}" aria-pressed="${en}">${en ? 'En mi lista ✓' : 'Guardar en mi lista'}</button>${seguro(p.trailer) ? `<a class="boton linea" href="${seguro(p.trailer)}" target="_blank" rel="noopener">Ver tráiler</a>` : ''}</div>
  <h3>${xs.length ? xs.length === 1 ? 'Única función' : `Próximas ${xs.length} funciones` : 'Ya no quedan funciones'}</h3><ul>${xs.map(funcion).join('')}</ul>
  ${c.length ? `<div class="combo"><h3>Armá doble programa</h3><ul>${c.map(([x, y, v]) => `<li>${esc(diaCorto(x.f))}: después de la función de las ${esc(x.h)}, <button type="button" data-peli="${esc(y.p)}">${esc(y.peli.titulo)}</button> a las ${esc(y.h)} en ${esc(y.cine.corto)}, ${esc(v)}.</li>`).join('')}</ul></div>` : ''}
  </div></div>`;
  abrir(d); d.scrollTop = 0;
  try { if (location.hash !== '#peli-' + id) history.replaceState(null, '', '#peli-' + id); } catch {}
}
function abrir(d) { if (!d.open) { document.querySelectorAll('dialog[open]').forEach(o => o !== d && o.close()); d.showModal(); document.documentElement.style.overflow = 'hidden'; } }
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.documentElement.style.overflow = ''; if (d.id === 'peli' && location.hash.startsWith('#peli-')) try { history.replaceState(null, '', '#cartelera'); } catch {} });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
});

/* ---------- mi lista ---------- */
let tAviso; const avisar = t => { const a = $('aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 2400); };
function contar() { lista = lista.filter(id => D.pelis[id]); $('n-lista').textContent = lista.length; $('ver-lista').setAttribute('aria-label', `Mi lista, ${lista.length} películas`); }
function guardar(id) { const en = lista.includes(id); lista = en ? lista.filter(x => x !== id) : [...lista, id]; guardado('lista', lista); contar(); const b = $('ver-lista'); b.classList.remove('late'); void b.offsetWidth; b.classList.add('late'); avisar(en ? 'La sacamos de tu lista' : 'Guardada en tu lista'); }
function verLista() {
  const xs = vigentes();
  $('guardadas').innerHTML = `<button class="cerrar" type="button" data-cerrar aria-label="Cerrar">✕</button><div class="hoja"><h2 id="lista-t">Mi lista</h2>${lista.length ? `<p class="frase">Ordenada por la función que se viene primero. Queda guardada en este navegador.</p><br><ul>${lista.map(id => [id, xs.filter(x => x.p === id)]).sort((a, b) => (a[1][0]?.t ?? 1e12) - (b[1][0]?.t ?? 1e12)).map(([id, f]) => `<li>${afiche(id)}<div><h3>${esc(D.pelis[id].titulo)}</h3><p>${f.length ? esc(`${diaCorto(f[0].f)}, ${f[0].h}, ${f[0].cine.corto}`) + (f.length === 1 ? ' · última función' : ` · quedan ${f.length}`) : 'Ya no quedan funciones'}</p></div><button class="boton" type="button" data-peli="${esc(id)}">Ver funciones</button></li>`).join('')}</ul>` : '<p class="frase">Todavía está vacía. Abrí una película y tocá “Guardar en mi lista” para no perderte su última función.</p>'}</div>`;
  abrir($('guardadas'));
}

/* ---------- elegí por mí ---------- */
function sortear() {
  const ids = [...new Set(vigentes().filter(x => x.t < ahora() + 4 * 1440 && !x.agotada).map(x => x.p))], d = $('ruleta'); if (!ids.length) return avisar('No hay funciones en los próximos días');
  const fila = [...Array(26)].map(() => ids[Math.floor(Math.random() * ids.length)]), gana = 22, id = fila[gana];
  d.innerHTML = `<button class="cerrar" type="button" data-cerrar aria-label="Cerrar">✕</button><div class="caja"><h2 id="ruleta-t">Buscando tu película…</h2><div class="cinta"><div class="pista">${fila.map(afiche).join('')}</div></div><div class="acciones" style="justify-content:center"><button class="boton" type="button" id="ver-ganadora" data-peli="${esc(id)}" hidden>Ver funciones</button><button class="boton claro" type="button" id="otra" hidden>Otra</button></div></div>`;
  abrir(d);
  const fin = () => { const x = vigentes().find(x => x.p === id); $('ruleta-t').textContent = `${D.pelis[id].titulo}. ${diaCorto(x.f)}, ${x.h}, ${x.cine.corto}`; $('ver-ganadora').hidden = $('otra').hidden = false; $('ver-ganadora').focus(); };
  const pos = i => `translateX(${-(i * 196 + 92)}px)`, pista = d.querySelector('.pista');
  if (quieto) { pista.style.transform = pos(gana); return fin(); }
  pista.animate([{ transform: pos(1) }, { transform: pos(gana) }], { duration: 3600, easing: 'cubic-bezier(.12,.7,.08,1)', fill: 'forwards' }).onfinish = () => { if (d.open && $('ver-ganadora')) fin(); };
}

/* ---------- ciclos ---------- */
{
  const g = [...grupo(vigentes().filter(x => x.ciclo), 'ciclo')].sort((a, b) => b[1].length - a[1].length)[0];
  if (g && g[1].length > 5) {
    const [n, xs] = g, sal = new Set(xs.map(x => x.c)), gr = xs.filter(x => x.gratis).length, unic = [...grupo(xs, 'p').values()].map(v => v[0]);
    const dia = f => fmt(f, { day: 'numeric' }), mado = /MADO/.test(n);
    $('ciclos').innerHTML = `<div class="ancho"><h2>${esc(n)}</h2><div><p>${mado ? 'La Semana del Cine Recuperado trae películas que se creían perdidas, copias en fílmico y cine mudo con música en vivo. ' : ''}Del ${dia(xs[0].f)} al ${esc(fmt(xs.at(-1).f, { day: 'numeric', month: 'long' }))}: ${xs.length} funciones en ${sal.size} salas${gr ? `, ${gr} con entrada gratuita` : ''}.</p></div></div>
    <div class="rollo" tabindex="0" role="group" aria-label="Películas del ciclo">${unic.map(x => `<article class="tarjeta"><p class="cuando">${esc(diaCorto(x.f))}, ${esc(x.h)}</p><button class="marco" type="button" data-peli="${esc(x.p)}" aria-label="${esc(x.peli.titulo)}">${afiche(x.p)}</button><p>${esc([x.cine.corto, ...sellos(x).filter(s => s !== n)].join(' · '))}</p></article>`).join('')}</div>`;
  } else { $('ciclos').hidden = true; document.querySelector('nav a[href="#ciclos"]').remove(); }
}

/* ---------- mapa y salas ---------- */
const M = D.mapa, xy = c => [(c.lon - M.x0) * M.kx * M.S, (M.y1 - c.lat) * M.S], TODO = M ? [-30, -20, 1060, M.alto + 40] : null;
let vb = TODO && [...TODO], salaOn = null, animMapa;
function escalaPines() { const k = vb[2] / Math.max(1, $('mapa').clientWidth) * Math.max(1, (vb[3] / vb[2]) / ($('mapa').clientHeight / Math.max(1, $('mapa').clientWidth))); document.querySelectorAll('.pin').forEach(p => p.setAttribute('transform', `translate(${p.dataset.x} ${p.dataset.y}) scale(${k})`)); $('mapa').classList.toggle('cerca', vb[2] < 330); }
function volar(a) { if (!M) return; cancelAnimationFrame(animMapa); const de = [...vb], t0 = performance.now(), dur = quieto ? 1 : 1100; const paso = t => { const p = Math.min(1, Math.max(0, (t - t0) / dur)), e = p < .5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2; vb = de.map((v, i) => v + (a[i] - v) * e); $('mapa').setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' ')); escalaPines(); if (p < 1) animMapa = requestAnimationFrame(paso); }; animMapa = requestAnimationFrame(paso); }
function pintarMapa() {
  if (!M) return; const con = new Set(D.cines.map(c => c.barrio));
  const orden = D.cines.filter(c => c.lat).sort((a, b) => b.lat - a.lat), proy = new Set(vigentes().map(x => x.c));
  // las etiquetas del centro se reparten a los costados para no pisarse
  const lado = { lorca: [12, -8, 'start'], lugones: [0, -14, 'middle'], ccc: [-12, 14, 'end'], cacodelphia: [12, 5, 'start'], gaumont: [-12, 5, 'end'], arthaus: [12, 14, 'start'], borges: [12, 0, 'start'], cosmos: [-12, 5, 'end'], cc25: [12, 14, 'start'] };
  $('mapa').innerHTML = M.barrios.map(([n, d]) => `<path class="barrio ${con.has(n) ? 'con' : ''}" data-b="${esc(n)}" d="${esc(d)}"><title>${esc(ac(n))}</title></path>`).join('') + M.subte.map(([l, d]) => `<path class="sub" d="${esc(d)}" stroke="${SUBTE[l] || '#fff'}"/>`).join('') + orden.map(c => { const [x, y] = xy(c), [tx, ty, an] = lado[c.id] || [12, 5, 'start']; return `<g class="pin" tabindex="0" role="button" aria-label="${esc(c.nombre)}" data-sala="${esc(c.id)}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}"><circle r="20" fill="transparent"/>${proy.has(c.id) ? '<circle class="aro" r="9"/>' : ''}<circle class="pt" r="7" stroke-width="2"/><text x="${tx}" y="${ty}" text-anchor="${an}" font-size="14" stroke-width="4">${esc(c.corto)}</text></g>`; }).join('');
  $('mapa').setAttribute('viewBox', vb.join(' ')); escalaPines();
}
const AVISOS = Object.fromEntries(Object.entries(D.fuentes).filter(([, f]) => f.aviso).map(([k, f]) => [k, f.aviso]));
function verSala(id, vuela = true) {
  const c = cine[id]; if (!c) return; salaOn = id;
  const xs = vigentes().filter(x => x.c === id), col = c.colectivos || [];
  $('ficha-sala').innerHTML = `<h3>${esc(c.nombre)}</h3><p class="dir">${esc(c.dir)}<br>${esc(c.fuera ? 'Fuera de CABA, ' + c.fuera : c.zona)}</p><p>${esc(c.nota)}</p>
  <div class="acc"><a class="boton" href="${esc(llegar(c))}" target="_blank" rel="noopener">Cómo llegar en transporte</a>${c.entradas === 'online' ? `<a class="boton linea" href="${seguro(c.compra || c.web)}" target="_blank" rel="noopener">Entradas</a>` : ''}<a class="boton linea" href="${seguro(c.web)}" target="_blank" rel="noopener">Sitio</a>${c.ig ? `<a class="boton linea" href="https://www.instagram.com/${esc(c.ig)}/" target="_blank" rel="noopener">Instagram</a>` : ''}</div>
  ${c.entradas === 'boleteria' ? `<p><b>Entradas en boletería.</b> ${esc(c.precio || '')}</p>` : c.entradas === 'gratis' ? '<p><b>Funciones con entrada gratuita.</b></p>' : ''}
  ${c.lat ? `<div><h4>Transporte cerca</h4><ul class="viaje">${(c.subte || []).map(([l, e, d]) => `<li><span class="bala" style="background:${SUBTE[l]}">${esc(l)}</span><span>${esc(ac(e))}, ${minutos(d)} min a pie</span></li>`).join('')}${(c.tren || []).map(([l, e, d]) => `<li><span class="bala" style="background:#1d0a0d">T</span><span>Tren ${esc(l)}, estación ${esc(e.replace(/^Estación /, ''))}, ${minutos(d)} min a pie</span></li>`).join('')}</ul>${col.length ? `<p class="bondis">Colectivos con parada a menos de 300 metros: ${esc(col.filter(x => /^\d+$/.test(x)).join(', '))}.</p>` : ''}</div>` : ''}
  <div><h4>${xs.length ? `Próximas funciones (${xs.length})` : 'Sin funciones publicadas por ahora'}</h4>${xs.length ? `<ul class="prox">${xs.slice(0, 5).map(x => `<li><button type="button" data-peli="${esc(x.p)}">${esc(x.peli.titulo)}</button><span>${esc(diaCorto(x.f))}, ${esc(x.h)}</span></li>`).join('')}</ul>${xs.length > 5 ? `<p><a href="#cartelera" data-solo="${esc(id)}">Ver toda su cartelera</a></p>` : ''}` : `<p>${esc(AVISOS[id] || 'Cuando la sala anuncie su programación va a aparecer acá.')}</p>`}</div>`;
  if (!quieto) $('ficha-sala').animate([{ opacity: .2, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  document.querySelectorAll('.pin').forEach(p => p.classList.toggle('on', p.dataset.sala === id));
  document.querySelectorAll('.barrio').forEach(b => b.classList.toggle('on', b.dataset.b === c.barrio && !!c.barrio));
  document.querySelectorAll('#indice button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sala === id));
  if (vuela && M) { if (c.lat) { const [x, y] = xy(c); volar([x - 105, y - 105, 210, 210]); } else volar(TODO); }
}
function pintarIndice() { const n = {}; vigentes().forEach(x => n[x.c] = (n[x.c] || 0) + 1); $('indice').innerHTML = [...D.cines].sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)).map(c => `<button type="button" data-sala="${esc(c.id)}"><b>${esc(c.nombre)}</b><i>${n[c.id] ? n[c.id] + ' func.' : ''}</i><small>${esc(c.dir)}, ${esc(cine[c.id].zona)}</small></button>`).join(''); }

/* ---------- pantalla del inicio ---------- */
{
  const vis = new Set(), prox = vigentes().filter(x => x.t > ahora() && !x.agotada && !vis.has(x.p) && vis.add(x.p)).slice(0, 7);
  const F = $('fotogramas');
  const cuando = x => x.f === HOY ? (x.t - ahora() < 120 ? `Empieza en ${Math.max(1, x.t - ahora())} minutos` : `Hoy a las ${x.h}`) : `${diaCorto(x.f)}, ${x.h}`;
  F.innerHTML = prox.map((x, i) => { const k = compra(x); return `<article class="fotograma ${i ? '' : 'on'}" style="--c1:${tono(x.p)}"><button type="button" class="poster" data-peli="${esc(x.p)}" aria-label="Ver ficha de ${esc(x.peli.titulo)}">${afiche(x.p).replace('loading="lazy" ', '')}</button>
  <div class="txt"><p class="cuando">${esc(cuando(x))}</p><h2 class="${x.peli.titulo.length > 24 ? 'largo' : ''}">${esc(x.peli.titulo)}</h2><p class="donde">${esc(x.cine.nombre)}, ${esc(x.cine.zona)}</p>${ficha(x.peli)}
  <div class="acc">${k.url ? `<a class="boton" href="${seguro(k.url)}" target="_blank" rel="noopener">${esc(k.corto === 'Comprar' ? k.largo : k.corto)}</a>` : ''}<button type="button" class="boton linea" data-peli="${esc(x.p)}">Ver ficha</button></div></div></article>`; }).join('') || '<div class="fotograma on"><div class="txt"><h2>Pronto, más funciones</h2></div></div>';
  const listos = () => F.querySelectorAll('img').forEach(m => m.complete && m.naturalWidth && m.classList.add('ok')); listos(); setTimeout(listos, 1500);
  let i = 0, pausa = false; const fs = F.children;
  if (!quieto && fs.length > 1) setInterval(() => { if (pausa || document.hidden) return; fs[i].classList.remove('on'); i = (i + 1) % fs.length; fs[i].classList.add('on'); }, 5200);
  for (const [a, b] of [['pointerenter', 1], ['pointerleave', 0], ['focusin', 1], ['focusout', 0]]) $('pantalla').addEventListener(a, () => pausa = !!b);
  const v = vigentes(), ns = new Set(v.map(x => x.c)).size;
  $('resumen').textContent = `${v.length} funciones de ${new Set(v.map(x => x.p)).size} películas en ${ns} salas, desde hoy hasta el ${fmt(D.hasta || sumaDias(HOY, 31), { day: 'numeric', month: 'long' })}.`;
  const tr = v.filter(x => x.f === v[0]?.f).slice(0, 14).map(x => `<span><b>${esc(x.h)}</b> ${esc(x.peli.titulo)}, ${esc(x.cine.corto)}</span>`).join(''); $('letrero').innerHTML = tr + tr;
  // cuenta regresiva, una vez por visita
  let vista; try { vista = sessionStorage.getItem('continuado-lider'); sessionStorage.setItem('continuado-lider', 1); } catch {}
  document.querySelector('.escena').classList.add('abre'); setTimeout(() => document.querySelector('.escena').classList.remove('abre'), 3200); // seguro: el telón nunca queda cerrado
  if (!quieto && !vista) { const l = $('lider'), b = l.querySelector('b'); l.classList.add('corre'); [2, 1].forEach((n, k) => setTimeout(() => b.textContent = n, 620 * (k + 1) + 500)); setTimeout(() => l.classList.add('fin'), 2350); setTimeout(() => l.remove(), 2900); }
}
{ // bambalina con ondas y platea con butacas y cabezas
  let b = 'M0 0H1200V46', f = ''; for (let i = 8; i--;) { b += `Q${i * 150 + 75} 104 ${i * 150} 46`; f += `<path d="M${i * 150} 46Q${i * 150 + 75} 104 ${i * 150 + 150} 46" fill="none" stroke="#d8a35a" stroke-width="5"/>`; for (let k = 1; k < 5; k++) f = `<path d="M${i * 150 + k * 30} 0Q${i * 150 + 75 + (k - 2.5) * 16} 40 ${i * 150 + 75 + (k - 2.5) * 12} 74" stroke="#4d0812" stroke-width="7" fill="none" opacity=".55"/>` + f; }
  $('bambalina').innerHTML = `<path d="${b}Z" fill="#9c1626"/>${f}`;
  const r = semilla('platea'); let s = '<defs><linearGradient id="gp" x2="0" y2="1"><stop stop-color="#17070a" stop-opacity="0"/><stop offset=".55" stop-color="#17070a"/></linearGradient></defs>';
  [[64, .8, '#3a0d15'], [104, 1, '#280a10'], [152, 1.3, '#17070a']].forEach(([y, k, col], n) => { const w = 78 * k; let g = ''; for (let x = -w * (n % 2 ? .5 : 0); x < 1440; x += w) { if (r() > .42) { const cx = x + w / 2, h = 15 * k, alto = y - 12 * k - r() * 8; g += `<ellipse cx="${cx}" cy="${alto}" rx="${h}" ry="${h * 1.2}"/><path d="M${cx - h * 2} ${y + 34}Q${cx - h * 1.7} ${alto + h * 1.3} ${cx} ${alto + h}T${cx + h * 2} ${y + 34}Z"/>`; } g += `<path d="M${x + 5} 300V${y + 20}Q${x + 5} ${y + 4} ${x + 20} ${y + 4}H${x + w - 20}Q${x + w - 5} ${y + 4} ${x + w - 5} ${y + 20}V300Z"/>`; } s += `<g fill="${col}">${g}</g>`; });
  $('platea').innerHTML = s + '<path d="M0 90H1400V300H0Z" fill="url(#gp)"/>';
}
{ // haz del proyector con polvo
  const cv = $('haz'), cx = cv.getContext('2d'), polvo = [...Array(innerWidth < 700 ? 34 : 80)].map(() => [Math.random(), Math.random(), Math.random() * 1.5 + .4, Math.random() * 6.28]);
  let W, H, vis = true; const medir = () => { const q = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * q; cv.height = H * q; cx.setTransform(q, 0, 0, q, 0, 0); };
  const cuadro = t => {
    const p = $('pantalla').getBoundingClientRect(), e = cv.getBoundingClientRect(), x0 = W * .5, y0 = H * 1.12, l = p.left - e.left, r = p.right - e.left, a = p.top - e.top, b = p.bottom - e.top, titila = .13 + Math.sin(t / 90) * .008 + Math.sin(t / 37) * .006;
    cx.clearRect(0, 0, W, H); const g = cx.createLinearGradient(0, y0, 0, b); g.addColorStop(0, `rgba(248,239,226,${titila * 2.4})`); g.addColorStop(1, `rgba(248,239,226,${titila * .35})`);
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(x0 - 8, y0); cx.lineTo(l, b); cx.lineTo(r, b); cx.lineTo(x0 + 8, y0); cx.fill();
    for (const o of polvo) { o[1] -= .00035 * o[2]; o[0] += Math.sin(t / 2400 + o[3]) * .0003; if (o[1] < 0) { o[1] = 1; o[0] = Math.random(); } const y = b + (y0 - b) * o[1], k = 1 - o[1], x = (x0 + (l - x0) * k) + ((r - l) * k) * o[0]; cx.fillStyle = `rgba(255,248,235,${.25 + .45 * Math.abs(Math.sin(t / 900 + o[3]))})`; cx.beginPath(); cx.arc(x, y, o[2], 0, 6.3); cx.fill(); }
  };
  const bucle = t => { if (vis && !document.hidden) cuadro(t); requestAnimationFrame(bucle); };
  medir(); const roHaz = new ResizeObserver(() => { medir(); if (quieto) cuadro(0); }); roHaz.observe(cv);
  const ioHaz = new IntersectionObserver(e => vis = e[0].isIntersecting); ioHaz.observe(cv);
  quieto ? cuadro(0) : requestAnimationFrame(bucle);
  const T = $('inicio'); let pend; const alMover = () => { pend = 0; const q = T.offsetHeight - innerHeight; T.style.setProperty('--p', quieto || q < 10 ? 0 : Math.min(1, Math.max(0, scrollY / q)).toFixed(4)); $('barra').classList.toggle('solida', scrollY > T.offsetHeight - 120); };
  addEventListener('scroll', () => pend ||= requestAnimationFrame(alMover), { passive: true }); alMover();
}

/* ---------- pie ---------- */
{
  const g = new Date(D.generado), h = (Date.now() - g) / 36e5;
  $('fecha-datos').textContent = `Cartelera actualizada el ${new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(g)}.${h > 48 ? ' Hace más de dos días que no se renueva: confirmá los horarios en cada sala.' : ''}`;
  $('fuentes').innerHTML = Object.entries(D.fuentes).map(([k, f]) => { const c = cine[k]; return `<li>${esc(c?.nombre || 'MADO 2027 (grilla publicada por Otros Cines)')}: ${f.ok ? f.n ? `${f.n} ${f.n === 1 ? 'función' : 'funciones'}, hasta el ${esc(fmt(f.hasta, { day: 'numeric', month: 'numeric' }))}` : esc(f.aviso || 'sin funciones publicadas') : 'no respondió en la última actualización, se muestra lo anterior'}</li>`; }).join('');
}

/* ---------- eventos ---------- */
$('f-sala').innerHTML = '<option value="">Todas las salas</option>' + [...D.cines].filter(c => FUN.some(x => x.c === c.id)).sort((a, b) => a.corto.localeCompare(b.corto)).map(c => `<option value="${esc(c.id)}">${esc(c.corto)}</option>`).join('');
$('f-barrio').innerHTML = '<option value="">Todos los barrios</option>' + [...new Set(FUN.map(x => x.cine.zona))].filter(Boolean).sort().map(b => `<option>${esc(b)}</option>`).join('');
if (E.sala && !FUN.some(x => x.c === E.sala)) E.sala = ''; if (E.barrio && !FUN.some(x => x.cine.zona === E.barrio)) E.barrio = '';
$('chips').innerHTML = Object.entries(CHIPS).map(([k, [t]]) => `<button type="button" data-chip="${k}" id="chip-${k}">${t}</button>`).join('');
$('f-sala').onchange = e => { E.sala = e.target.value; pintar(); }; $('f-barrio').onchange = e => { E.barrio = e.target.value; pintar(); };
let tq; $('buscar').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { E.q = e.target.value.trim(); pintar(false); }, 160); };
$('limpiar').onclick = () => { Object.assign(E, { sala: '', barrio: '', chips: [], q: '' }); $('buscar').value = ''; pintar(); };
$('ver-lista').onclick = verLista; $('sorteo').onclick = sortear;
const correr = s => $('tira').scrollBy({ left: s * $('tira').clientWidth * .8, behavior: quieto ? 'auto' : 'smooth' }); $('dia-ant').onclick = () => correr(-1); $('dia-sig').onclick = () => correr(1);
$('z-todo').onclick = () => volar(TODO); $('z-centro').onclick = () => { const [x, y] = xy(cine.lorca); volar([x - 120, y - 105, 240, 240]); };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-peli],[data-dia],[data-vista],[data-chip],[data-cerrar],[data-guardar],[data-sala],[data-solo],#otra'); if (!b) return; const d = b.dataset;
  if (b.id === 'otra') sortear();
  else if (d.guardar) { guardar(d.guardar); const en = lista.includes(d.guardar); b.textContent = en ? 'En mi lista ✓' : 'Guardar en mi lista'; b.setAttribute('aria-pressed', en); }
  else if (d.peli) abrirPeli(d.peli); else if (d.dia) irADia(d.dia); else if (d.vista) { E.vista = d.vista; pintar(); }
  else if (d.chip) { E.chips = E.chips.includes(d.chip) ? E.chips.filter(c => c !== d.chip) : [...E.chips.filter(c => c !== OPUESTO[d.chip]), d.chip]; pintar(); }
  else if (d.solo) { Object.assign(E, { sala: d.solo, barrio: '', chips: [], q: '', vista: 'hora' }); E.dia = vigentes().find(x => x.c === d.solo)?.f || HOY; pintar(); centrarDia(); }
  else if (d.sala) { verSala(d.sala); if (b.closest('#indice')) document.querySelector('.plano').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); }
  else if ('cerrar' in d) b.closest('dialog').close();
});
$('mapa').addEventListener('keydown', e => { const p = e.target.closest('.pin'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); verSala(p.dataset.sala); } });
function ruta() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('peli-')) abrirPeli(h.slice(5));
  else if (h.startsWith('sala-') && cine[h.slice(5)]) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); verSala(h.slice(5)); $('salas').scrollIntoView(); }
}
addEventListener('hashchange', ruta);
pintarMapa(); pintarIndice(); contar();
if (!FUN.some(x => x.f === HOY && x.t > ahora() - 10)) E.dia = vigentes()[0]?.f || HOY;
pintar(false); verSala('gaumont', false); if (M) { const roMapa = new ResizeObserver(escalaPines); roMapa.observe($('mapa')); }
ruta();
}
