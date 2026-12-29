'use strict';
{
const D = window.DATOS || { funciones: [], pelis: {}, cines: [], fuentes: {}, mapa: null, generado: new Date().toISOString() };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const seguro = u => /^https?:\/\//.test(u || '') ? esc(u) : '';
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- fechas, siempre en hora de Buenos Aires ---------- */
const reloj = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { f: `${p.year}-${p.month}-${p.day}`, h: `${p.hour}:${p.minute}` }; };
const dd = f => new Date(f + 'T12:00:00Z');
const sumaDias = (f, n) => { const d = dd(f); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmt = (f, o) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...o }).format(dd(f));
const mins = (f, h) => dd(f) / 6e4 + +h.slice(0, 2) * 60 + +h.slice(3);
const HOY = reloj().f, ahora = () => { const r = reloj(); return mins(r.f, r.h); };
const rel = f => f === HOY ? 'Hoy' : null;
const diaCorto = f => { const s = rel(f) || fmt(f, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return s[0].toUpperCase() + s.slice(1); };

/* ---------- datos ---------- */
const ACENTO = { 'San Nicolas': 'San Nicolás', 'Saenz Peña': 'Sáenz Peña', Peru: 'Perú', Bolivar: 'Bolívar', 'Callao - Maestro Alfredo Bravo': 'Callao', 'Juan Manuel De Rosas - Villa Urquiza': 'Juan Manuel de Rosas', 'Pasteur - Amia': 'Pasteur-AMIA', 'Facultad De Medicina': 'Facultad de Medicina', 'Independencia - Beata Mama Antula': 'Independencia', 'Plaza De Mayo': 'Plaza de Mayo', 'Av. De Mayo': 'Avenida de Mayo', 'Tribunales - Teatro Colón': 'Tribunales', 'Echeverría - Mártires Palotinos': 'Echeverría', 'Congreso De Tucuman': 'Congreso de Tucumán', 'C. Pellegrini': 'Carlos Pellegrini', '9 De Julio': '9 de Julio', 'Once - 30 De Diciembre': 'Once', 'Santa Fe - Carlos Jauregui': 'Santa Fe' };
const ac = s => ACENTO[s] || s;
const cine = Object.fromEntries(D.cines.map(c => [c.id, { ...c, zona: c.fuera || ac(c.barrio) || '' }]));
const FUN = D.funciones.filter(x => cine[x.c] && D.pelis[x.p]).map((x, i) => ({ ...x, i, t: mins(x.f, x.h), cine: cine[x.c], peli: D.pelis[x.p] }));
const vigentes = () => { const n = ahora(); return FUN.filter(x => x.t > n - 10); };
const llegar = c => 'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=' + encodeURIComponent(`${c.nombre}, ${c.dir.replace(/, piso \d+/, '')}${c.fuera ? '' : ', Buenos Aires'}, Argentina`);

function compra(x) {
  const c = x.cine;
  if (x.agotada) return { corto: 'Agotada', largo: 'Entradas agotadas' };
  if (x.pronto) return { url: x.info, corto: 'Próximamente', largo: 'Entradas a la venta próximamente' };
  if (x.gratis && x.compra) return { url: x.compra, corto: 'Gratis', largo: 'Entrada gratuita, reservar' };
  if (x.compra) return { url: x.compra, corto: 'Comprar', largo: 'Comprar entrada' };
  if (x.gratis || c.entradas === 'gratis') return { corto: 'Gratis', largo: 'Entrada gratuita', nota: 'Entrada gratuita. Conviene llegar con tiempo.', url2: c.web };
  if (c.entradas === 'boleteria') return { corto: 'En boletería', largo: 'Se compra en boletería', nota: 'Se compra en la boletería' };
  return { url: c.compra || c.web, corto: 'Entradas', largo: 'Entradas en la web de la sala' };
}
const dura = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const nombre = p => p.orig || p.titulo;
const castellano = p => p.orig && p.orig.toLowerCase() !== p.titulo.toLowerCase() ? `<p class="cast">${esc(p.titulo)}</p>` : '';
const origen = p => [p.pais, p.anio].filter(Boolean).join(', ');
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
function dibujo(id) {
  const p = D.pelis[id], r = semilla(id), pal = PALETAS[Math.floor(r() * PALETAS.length)], m = MOT_DE(p.genero);
  return `<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-100 -20H320V320H-100Z" fill="${pal[0]}"/>${MOTIVOS[m](r, ...pal)}</svg>`;
}
const afi = u => /^posters\/[\w-]+\.jpg$/.test(u || '') ? u : seguro(u);
const afiche = id => { const p = D.pelis[id]; return `<span class="afiche ${nombre(p).length > 22 ? 'largo' : ''}">${dibujo(id)}<em>${esc(nombre(p))}</em>${afi(p.poster) ? `<img src="${afi(p.poster)}" alt="" draggable="false" referrerpolicy="no-referrer">` : ''}</span>`; };
document.addEventListener('load', e => { if (e.target.matches?.('.afiche img')) e.target.classList.add('ok'); }, true);
document.addEventListener('error', e => { if (e.target.matches?.('.afiche img')) e.target.remove(); }, true);


/* ---------- estado ---------- */
const FILTROS = { todo: ['Todas', () => true], arg: ['Argentinas', x => /argentina/i.test(x.peli.pais || '')], inter: ['Internacionales', x => x.peli.pais && !/argentina/i.test(x.peli.pais)] };
let dia = HOY, filtro = 'todo', sede = '', rollo = [], pos = 0, meta = 0, actual = -1, G = {};
const disponibles = () => vigentes().filter(x => (!sede || x.c === sede) && FILTROS[filtro][1](x));
const mesa = $('mesa'), cv = $('film'), cx = cv.getContext('2d');

/* ---------- el carrete ---------- */
// Los cuadros van sobre el borde de una rueda enorme: arrastrar la hace girar.
// Es una sola cinta con todos los días seguidos; entre un día y otro queda un poco más de película.
// rollo: los cuadros, cada uno con su lugar en la cinta (u). pos: el lugar que está al centro. meta: el cuadro elegido.
function medir() {
  const W = mesa.clientWidth, arriba = mesa.getBoundingClientRect().top + scrollY, libre = innerHeight - arriba, chico = W < 640;
  const h = Math.round(Math.max(210, Math.min(560, libre - (chico ? 372 : 396)))), w = Math.round(h * 2 / 3), banda = h + 96, R = Math.max(1000, W * 1.15);
  G = { W, h, w, banda, R, cy: 8 + banda / 2 + R, paso: (w + 20) / R, x: W / 2, y: 8 + banda / 2 };
  marcar($('dias')); marcar($('filtro'));
  mesa.style.setProperty('--h', h + 'px'); mesa.style.setProperty('--w', w + 'px');
  $('detalle').style.marginTop = 8 + banda + (chico ? 34 : 40) + 'px';
  for (const b of [$('ant'), $('sig')]) b.style.top = G.y + (chico ? 12 : 60) + 'px';
  const q = Math.min(2, devicePixelRatio || 1), H = mesa.clientHeight; cv.width = W * q; cv.height = H * q; cx.setTransform(q, 0, 0, q, 0, 0); G.H = H;
  dibujar();
}
function dibujar() {
  const { W, H, R, banda, cy, paso, x, w, h } = G; if (!W) return;
  cx.clearRect(0, 0, W, H);
  const arco = (r, g, c) => { cx.beginPath(); cx.arc(x, cy, r, -Math.PI, 0); cx.lineWidth = g; cx.strokeStyle = c; cx.stroke(); };
  // vueltas de película enrolladas debajo
  for (let i = 1; i < 5; i++) arco(R - banda / 2 - i * 6, 2.5, `rgba(214,190,158,${.3 - i * .06})`);
  arco(R, banda, '#090605'); arco(R + banda / 2 - 1, 1.5, '#5a4535'); arco(R - banda / 2 + 1, 1.5, '#5a4535');
  // fotogramas sin exponer antes de la primera película y después de la última
  cx.fillStyle = '#17100c'; const m0 = Math.asin(Math.min(1, (W / 2 + 60) / R)) / paso + 1, fin = rollo.at(-1)?.u ?? -1, blancos = [];
  for (let k = -1; k >= pos - m0; k--) blancos.push(k); for (let k = fin + 1; k <= pos + m0; k++) blancos.push(k);
  for (const k of blancos) if (Math.abs(k - pos) <= m0 && vale(k)) { cx.save(); cx.translate(x, cy); cx.rotate((k - pos) * paso); cx.beginPath(); cx.roundRect(-w / 2, -R - h / 2, w, h, 3); cx.fill(); cx.restore(); }
  // perforaciones
  const n = Math.max(5, Math.round((w + 20) / 34)), pa = paso / n, medio = Math.asin(Math.min(1, (W / 2 + 60) / R));
  cx.fillStyle = '#d8c7ac'; cx.beginPath();
  const va = pos - corrida;
  for (let k = Math.floor((va * paso - medio) / pa); k * pa <= va * paso + medio; k++) {
    const a = (k + .5) * pa - va * paso, s = Math.sin(a), c = Math.cos(a);
    for (const r of [R + banda / 2 - 14, R - banda / 2 + 14]) { const px = x + r * s, py = cy - r * c; cx.save(); cx.translate(px, py); cx.rotate(a); cx.roundRect(-8, -6.5, 16, 13, 3.5); cx.restore(); }
  }
  cx.fill();
  const poner = (el, u) => { const a = (u - pos) * paso, ve = Math.abs(a) < medio + paso; el.style.visibility = ve ? '' : 'hidden'; if (ve) el.style.transform = `translate(${(x + R * Math.sin(a)).toFixed(2)}px,${(cy - R * Math.cos(a)).toFixed(2)}px) rotate(${a.toFixed(5)}rad)`; return ve; };
  surtir(); for (const [i, el] of nodos) poner(el, rollo[i].u);
  for (const v of [...$('viejos').children]) if (!poner(v, +v.dataset.u) && corte.s * (pos - v.dataset.u) > 0) v.remove();
  if (corte && !$('viejos').firstChild) corte = null;
  if (!quieto) $('logo-rollo').style.transform = `rotate(${(-va * 72).toFixed(1)}deg)`;
  sonar(va, n, rollo.length ? rollo[cerca(pos)].f : null);
  if (rebobina || !rollo.length) return;
  const c = cerca(pos), suelta = drag || rueda; if (suelta) ponerDia(rollo[c].f);
  if (c !== actual && (suelta || c === meta)) elegir(c);
}
// Solo existen los cuadros que se ven, los que están por entrar y los del lugar adonde va la cinta: así llegan con el póster cargado.
const nodos = new Map(), alcance = () => Math.asin(Math.min(1, (G.W / 2 + 60) / G.R)) / G.paso + 1;
const vale = u => !corte || corte.s * (u - corte.u) > -.01;
function surtir() {
  const l = rebobina ? 40 : alcance() + 2, um = rollo[meta]?.u ?? 0, sirve = r => r && vale(r.u) && (Math.abs(r.u - pos) <= l || Math.abs(r.u - um) <= l);
  for (const [i, el] of nodos) if (!sirve(rollo[i])) { el.remove(); nodos.delete(i); }
  const nuevos = []; rollo.forEach((r, i) => { if (!nodos.has(i) && sirve(r)) nuevos.push(i); }); if (!nuevos.length) return;
  const t = document.createElement('template'); t.innerHTML = nuevos.map(i => cuadro(rollo[i], i)).join('');
  [...t.content.children].forEach((el, k) => { const i = nuevos[k]; el.tabIndex = i === actual ? 0 : -1; el.classList.toggle('on', i === actual); nodos.set(i, el); }); $('cuadros').append(t.content);
}
const cerca = u => { let a = 0, b = rollo.length - 1; while (a < b) { const m = a + b >> 1; if ((rollo[m].u + rollo[m + 1].u) / 2 < u) a = m + 1; else b = m; } return a; };
// corte: en un salto largo, dónde termina la película que se estaba viendo y empieza la nueva. corrida: cuánto se renumeró la cinta, para que las perforaciones no salten.
let corte = null, corrida = 0, rebobina = false, corre = 0, antes = 0, ultimo = 0, drag = null, rueda = false;
// La cinta sigue a una guía que va hacia la meta y frena sola: arranca y llega suave, y si cambia el destino en el camino conserva el envión.
// mano: hasta dónde llevan la cinta el dedo, la rueda o la guía. Entre un día y otro la cinta se traba apenas y después cede, como un diente.
let guia = 0, vel = 0, fuerza = 12, mano = 0, roce = true; const TIRO = 34, DIENTE = .7;
function tope(m) {
  if (!roce || rollo.length < 2) return m; let j = cerca(m); if (m < rollo[j].u) j--; const a = rollo[j], b = rollo[j + 1];
  if (!a || !b || a.f === b.f) return m;
  const l = (b.u - a.u) / 2, y = Math.PI * (m - a.u - l) / l; return m - DIENTE * l * Math.sin(y) * (1 + Math.cos(y)) / (2 * Math.PI);
}
// Pone o saca el diente sin que la cinta se mueva de donde está.
function trabar(si) { if (roce === si) return; roce = si; let m = pos; if (si) { let a = pos - 1, b = pos + 1; for (let k = 0; k < 24; k++) { m = (a + b) / 2; if (tope(m) < pos) a = m; else b = m; } } guia += m - mano; mano = m; }
function frenar() { cancelAnimationFrame(corre); corre = 0; }
function quedar() { frenar(); vel = 0; pos = mano = guia = rollo[meta]?.u ?? 0; roce = true; $('viejos').replaceChildren(); corte = null; dibujar(); }
function mover(t) {
  const dt = Math.min(.034, Math.max(0, (t - antes) / 1000)); antes = ultimo = t;
  const u = rollo[meta]?.u ?? 0, d = guia - u, c = vel + fuerza * d, e = Math.exp(-fuerza * dt);
  guia = u + (d + c * dt) * e; vel = (vel - fuerza * c * dt) * e; mano += (guia - mano) * (1 - Math.exp(-TIRO * dt)); pos = tope(mano);
  if (Math.abs(mano - u) < .001 && Math.abs(vel) < .01) return quedar();
  dibujar(); corre = requestAnimationFrame(mover);
}
const girar = () => { if (quieto) return quedar(); if (!corre) { antes = performance.now(); corre = requestAnimationFrame(mover); } const d = meta; setTimeout(() => { if (corre && !drag && !rebobina && meta === d && performance.now() - ultimo > 900) quedar(); }, 1400); };
const ponerDia = f => { if (f !== dia) { dia = f; pestanas(); } };
const primera = f => Math.max(0, rollo.findIndex(r => r.f === f));
function ir(i) {
  if (rebobina || !rollo.length) return; i = Math.max(0, Math.min(rollo.length - 1, i)); rueda = false;
  const r = rollo[i], lejos = Math.abs(r.u - pos), otro = r.f !== rollo[cerca(pos)].f; meta = i; ponerDia(r.f); trabar(lejos <= 3);
  if (!quieto && (lejos > 3 * alcance() || !vale(r.u))) empalmar(Math.sign(r.u - pos) || 1);
  fuerza = lejos > 3 ? 6 : otro ? 9 : 12; girar();
}
// Un salto largo no recorre todo: a lo que está a la vista se le pega la película que rodea al destino, y la cinta gira de corrido.
function empalmar(s, largo = alcance() + 1, viejos = [...nodos].map(([i, el]) => [el, rollo[i].u])) {
  trabar(false);
  const L = alcance(), todos = [...viejos, ...[...$('viejos').children].map(el => [el, +el.dataset.u])].filter(([, u]) => Math.abs(u - pos) <= L);
  const borde = todos.length ? s * Math.max(...todos.map(([, u]) => s * u)) : pos, desde = rollo[meta].u - s * largo;
  const us = rollo.map(r => r.u).filter(u => s * (u - desde) >= 0 && s * (rollo[meta].u - u) >= 0), ancla = us.length ? s * Math.min(...us.map(u => s * u)) : desde, u0 = Math.abs(ancla - desde) < 1.5 ? ancla : desde;
  const salto = u0 - s - borde; pos += salto; mano += salto; guia += salto; corrida += salto; corte = { s, u: u0 };
  for (const el of nodos.values()) el.remove(); nodos.clear();
  $('viejos').replaceChildren(...todos.map(([el, u]) => { el.dataset.u = u + salto; el.removeAttribute('data-i'); el.classList.remove('on'); el.tabIndex = -1; return el; }));
  actual = -1;
}
const saltar = f => ir(primera(f));

// Brandy rebobina: la cinta corre hacia atrás, hasta 30 cuadros, y frena en la primera de hoy.
function rebobinar() {
  if (rebobina) return; frenar(); drag = null; rueda = false; vel = 0;
  const viejos = [...nodos].map(([i, el]) => [el, rollo[i].u]), limpio = filtro === 'todo' && !sede; todo(); juntar(); if (!rollo.length) return armar();
  meta = 0; dia = rollo[0].f; pestanas(); if (quieto) { limpiar(); actual = -1; return quedar(); }
  if (!limpio || pos > 32) empalmar(-1, Math.min(28, rollo.at(-1).u), viejos);
  roce = false; const de = pos, dura = 550 + Math.min(1150, Math.abs(de) * 45), t0 = performance.now(); if (Math.abs(de) < .01) return quedar();
  rebobina = true; $('cuadros').classList.add('rapido'); $('detalle').classList.add('pasa');
  const listo = () => { if (!rebobina) return; rebobina = false; $('detalle').classList.remove('pasa'); $('cuadros').classList.remove('rapido'); actual = -1; quedar(); };
  const cuadroAtras = t => { const u = Math.min(1, Math.max(0, (t - t0) / dura)); pos = mano = guia = de * (1 - curva(u)); dibujar(); if (u < 1) corre = requestAnimationFrame(cuadroAtras); else listo(); };
  dibujar(); corre = requestAnimationFrame(cuadroAtras); setTimeout(listo, dura + 500);
}

/* ---------- sonido ---------- */
// Un carrete de verdad: cada perforación que pasa por los dientes hace un clic, y a más velocidad se suma el roce de la película.
// Todo se genera acá, sin archivos. Los navegadores solo dejan sonar después del primer toque.
let son = null, callado = false, vaAntes = null, tAntes = 0, diaAntes = null;
try { callado = localStorage.getItem('brandy-sonido') === 'no'; } catch {}
const VOLUMEN = .08; // bien bajo: es un detalle
function crearSonido(c) {
  const sr = c.sampleRate, sal = c.createGain(), tapa = c.createBiquadFilter(); sal.gain.value = VOLUMEN; tapa.type = 'lowpass'; tapa.frequency.value = 3200; sal.connect(tapa).connect(c.destination);
  const clics = Array.from({ length: 6 }, () => {
    const b = c.createBuffer(1, Math.round(sr * .06), sr), d = b.getChannelData(0), f = .92 + Math.random() * .16; let r = 0;
    for (let i = 0; i < d.length; i++) { const t = i / sr; r += (Math.random() * 2 - 1 - r) * .55; d[i] = Math.min(1, t / .0004) * (r * .8 * Math.exp(-t / .0022) + .2 * Math.sin(6.283 * 1850 * f * t) * Math.exp(-t / .005) + .1 * Math.sin(6.283 * 3100 * f * t) * Math.exp(-t / .003) + .42 * Math.sin(6.283 * 210 * f * t) * Math.exp(-t / .013)); }
    return b;
  });
  const b = c.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(), bp = c.createBiquadFilter(), roza = c.createGain(); n.buffer = b; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = .6; roza.gain.value = 0; n.connect(bp).connect(roza).connect(sal); n.start();
  const clic = (t, g, tono = 1) => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = clics[Math.random() * clics.length | 0]; s.playbackRate.value = tono * (.96 + Math.random() * .08); v.gain.value = g * (.85 + Math.random() * .3); s.connect(v).connect(sal); s.start(t); };
  return { c, clic, roza };
}
function despertar() {
  if (callado) return;
  try {
    if (!son) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; son = crearSonido(new (window.AudioContext || window.webkitAudioContext)()); }
    if (son.c.state !== 'running') son.c.resume();
  } catch {}
}
for (const t of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(t, despertar, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) son?.c.suspend(); });
function sonar(va, n, f) {
  const t = performance.now(), dt = Math.min(.05, Math.max(.008, (t - tAntes) / 1000)), a = vaAntes, fa = diaAntes; vaAntes = va; tAntes = t; diaAntes = f;
  if (callado || a == null || son?.c.state !== 'running') return;
  const d = Math.abs(va - a); if (!d || d > 3) return;
  const v = d / dt, ya = son.c.currentTime, dientes = n * 2, pasan = Math.abs(Math.floor(va * dientes + .5) - Math.floor(a * dientes + .5)), k = Math.min(4, pasan);
  for (let i = 0; i < k; i++) son.clic(ya + i * dt / k, (.24 + .42 * Math.min(1, v / 5)) * (k > 1 ? .75 : 1));
  // El paso de un día a otro suena más grave, como un diente grande.
  if (roce && f && fa && f !== fa) son.clic(ya, .9, .55);
  const g = son.roza.gain; g.cancelScheduledValues(ya); g.setTargetAtTime(.16 * Math.min(1, v / 14), ya, .03); g.setTargetAtTime(0, ya + .07, .05);
}
const botonSonido = () => { $('sonido').setAttribute('aria-pressed', !callado); $('sonido').title = callado ? 'Activar el sonido' : 'Silenciar'; };
$('sonido').onclick = () => { callado = !callado; try { localStorage.setItem('brandy-sonido', callado ? 'no' : 'si'); } catch {} if (callado) son?.c.suspend(); else despertar(); botonSonido(); };
botonSonido();

/* ---------- contenido ---------- */
const cuadro = (r, i) => `<button type="button" class="cuadro" data-i="${i}" aria-label="${esc(nombre(D.pelis[r.p]))}, ${esc(r.xs[0].h)}"><span class="hora"><span>${esc(r.xs[0].h)}</span><span>${esc(r.xs[0].cine.corto)}</span></span>${afiche(r.p)}</button>`;
$('filtro').innerHTML = '<i class="marca"></i>' + Object.entries(FILTROS).map(([k, [t]]) => `<button type="button" id="f-${k}" data-filtro="${k}">${t}</button>`).join('');
// La marca de lo elegido se desliza de un botón a otro.
function marcar(caja) {
  const b = caja.querySelector('[aria-pressed=true]'), m = caja.querySelector('.marca'); if (!b || !m) return;
  const w = b.offsetWidth, x = b.offsetLeft;
  if (caja.id === 'dias') { rodar(m, { c: x + w / 2, h: w / 2 - R, g: 0, a: 0 }, m.dataset.dia && !quieto && m.dataset.dia !== b.dataset.dia); m.dataset.dia = b.dataset.dia; return b; }
  const primera = !m.style.width; if (primera) m.style.transition = 'none';
  m.style.width = w + 'px'; m.style.transform = `translateX(${x}px)`; if (primera) { m.offsetWidth; m.style.transition = ''; }
  return b;
}
// La cápsula del día elegido se cierra en un carrete, rueda hasta el día nuevo y se vuelve a abrir, todo en un solo movimiento.
// Son dos puntas redondas, un relleno y la rueda: solo se mueven, giran o se estiran, así no se traba aunque la página esté ocupada.
// c: centro; h: distancia del centro a cada punta; g: cuánto se ve la rueda; a: giro.
const R = 16, CARRETE = '<i></i><i></i><i></i><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22.0" cy="9.5" r="5.2"/><circle cx="33.9" cy="18.1" r="5.2"/><circle cx="29.3" cy="32.1" r="5.2"/><circle cx="14.7" cy="32.1" r="5.2"/><circle cx="10.1" cy="18.1" r="5.2"/><circle cx="22" cy="22" r="2.6"/></svg>';
const curva = t => (t = Math.max(0, Math.min(1, t)), t * t * t * (t * (6 * t - 15) + 10));
const piezas = ({ c, h, g, a }) => [{ transform: `translateX(${c - h - R}px)` }, { transform: `translateX(${c + h - R}px)` }, { transform: `translateX(${c - h}px) scaleX(${h / 50})` }, { transform: `translateX(${c - R}px) rotate(${a}rad)`, opacity: g }];
function rodar(m, fin, anima) {
  const p = [...m.children], v = m.viaje, t0 = v && v.k.playState !== 'finished' ? v.k.currentTime / v.dura : 1;
  if (!anima && t0 < 1 && Math.abs(v.fin.c - fin.c) < 1) return;
  // Si lo interrumpen a mitad de camino, sigue desde donde está y con el envión que traía.
  const ini = v && t0 < 1 ? v.en(t0) : m.fin, dura = anima ? 760 + Math.min(440, Math.abs(fin.c - ini.c) * .6) : 0;
  const envion = v && t0 < .99 ? (v.en(t0 + .01).c - ini.c) / .01 * dura / v.dura : 0;
  for (const x of p) x.getAnimations().forEach(k => k.cancel());
  piezas(fin).forEach((e, n) => Object.assign(p[n].style, e)); m.fin = fin; m.viaje = null;
  if (!anima) return;
  const en = t => {
    const c = ini.c + (fin.c - ini.c) * curva(t) + envion * t * (1 - t) ** 3;
    return { c, h: ini.h * (1 - curva(t / .46)) + fin.h * curva((t - .54) / .46), g: (ini.g + (1 - ini.g) * curva(t / .36)) * (1 - curva((t - .64) / .36)), a: ini.a + (c - ini.c) / R };
  };
  const cuadros = Array.from({ length: 61 }, (_, n) => piezas(en(n / 60)));
  const ks = p.map((x, n) => x.animate(cuadros.map(q => q[n]), { duration: dura }));
  m.viaje = { k: ks[0], dura, en, fin }; m.parentNode.style.setProperty('--llega', dura * .5 + 'ms');
}
let diasPuestos = '';
function pestanas(dias = [...new Set(rollo.map(r => r.f))]) {
  const q = $('dias'), nuevos = dias.join() !== diasPuestos, antes = new Map();
  if (nuevos) {
    for (const b of q.querySelectorAll('button')) antes.set(b.dataset.dia, b.offsetLeft - q.scrollLeft);
    const m = q.querySelector('.marca') || Object.assign(document.createElement('i'), { className: 'marca', innerHTML: CARRETE });
    // Cada mes lleva su nombre arriba; mientras se recorre, queda a la vista hasta que lo empuja el siguiente.
    const boton = f => `<button type="button" data-dia="${f}">${rel(f) ? `<b>${rel(f)}</b>` : `${esc(fmt(f, { weekday: 'short' }).replace('.', ''))} <b>${dd(f).getUTCDate()}</b>`}</button>`;
    q.innerHTML = [...new Set(dias.map(f => f.slice(0, 7)))].map(m => { const n = esc(fmt(m + '-01', { month: 'long' })); return `<div class="mes" role="group" aria-label="${n}"><span aria-hidden="true">${n[0].toUpperCase() + n.slice(1)}</span><div>${dias.filter(f => f.startsWith(m)).map(boton).join('')}</div></div>`; }).join(''); q.prepend(m); diasPuestos = dias.join();
  }
  for (const b of q.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.dia === dia);
  for (const b of $('filtro').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.filtro === filtro);
  marcar($('filtro')); const b = marcar(q); if (b) q.scrollTo({ left: b.offsetLeft - (q.clientWidth - b.offsetWidth) / 2, behavior: nuevos || quieto ? 'instant' : 'smooth' });
  // Los días que siguen se corren a su lugar nuevo; los que aparecen, entran.
  if (nuevos && antes.size && !quieto) for (const b of q.querySelectorAll('button')) { const x = b.offsetLeft - q.scrollLeft, v = antes.get(b.dataset.dia); if (x > q.clientWidth) break; b.animate(v == null ? [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }] : [{ transform: `translateX(${v - x}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
}
function juntar() {
  const m = new Map(); for (const x of disponibles()) { const k = x.f + x.p; (m.get(k) || m.set(k, { f: x.f, p: x.p, xs: [] }).get(k)).xs.push(x); }
  rollo = [...m.values()].sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : 0); let u = 0; rollo.forEach((r, i) => { if (i) u += r.f === rollo[i - 1].f ? 1 : 1.4; r.u = u; });
}
function limpiar() { for (const el of nodos.values()) el.remove(); nodos.clear(); $('viejos').replaceChildren(); corte = null; }
function armar(anima) {
  frenar(); rueda = false; const viejos = [...nodos].map(([i, el]) => [el, rollo[i].u]); juntar(); actual = -1; vel = 0;
  if (!rollo.length) { limpiar(); pestanas(); pos = mano = guia = meta = 0; dibujar(); pintar('<div class="vacio"><h2>No hay funciones para mostrar</h2><button type="button" class="boton" data-todo>Ver todas las películas</button></div>'); $('ant').disabled = $('sig').disabled = true; return; }
  if (!rollo.some(r => r.f === dia)) dia = rollo.find(r => r.f >= dia)?.f || rollo.at(-1).f;
  meta = primera(dia); pestanas(); roce = false; mano = guia = pos;
  if (anima && !quieto) empalmar(1, undefined, viejos); else { limpiar(); pos = mano = guia = rollo[Math.min(meta + 3, rollo.length - 1)].u; }
  fuerza = 6; dibujar(); girar();
}
// Siempre se dice algo del precio: el que publica la sala, que es gratis o que todavía no se sabe.
const precio = x => x.gratis || x.cine.entradas === 'gratis' ? 'Entrada gratuita' : x.precio ? x.precio[0].toUpperCase() + x.precio.slice(1) : 'Precio a confirmar';
const horario = x => { const k = compra(x), t = `<strong>${esc(x.h)}</strong>${esc(k.corto)}`; return k.url ? `<a class="hora-b" href="${seguro(k.url)}" target="_blank" rel="noopener" aria-label="${esc(`${k.largo}, ${x.h}, ${x.cine.nombre}`)}">${t}</a>` : `<span class="hora-b">${t}</span>`; };
function porCine(xs, conDia) {
  const m = new Map(); xs.forEach(x => { const k = [conDia && x.f, x.c, x.idioma, FILMICO.test(x.formato || '') && x.formato, precio(x)].join(); (m.get(k) || m.set(k, []).get(k)).push(x); });
  return `<ul class="cines">${[...m.values()].map(v => { const c = v[0].cine, linea = [...new Set(v.flatMap(x => [x.idioma, FILMICO.test(x.formato || '') && x.formato, x.musica && 'Música en vivo', x.ciclo && x.ciclo.startsWith('Hitchcock') && 'Ciclo ' + x.ciclo]).filter(Boolean))].join(', '); return `<li><div>${conDia ? `<span class="fecha">${esc(diaCorto(v[0].f))}</span>` : ''}<b class="sala">${esc(c.nombre)}</b>${linea ? `<span class="idioma">${esc(linea)}</span>` : ''}<p>${esc(c.dir)}, ${esc(c.zona)}. <a href="${esc(llegar(c))}" target="_blank" rel="noopener">Cómo llegar</a></p><p class="precio">${esc(precio(v[0]))}</p></div><div class="horas">${v.map(horario).join('')}</div></li>`; }).join('')}</ul>`;
}
// El texto viejo sale hacia un lado y el nuevo entra del otro, renglón por renglón.
let tp = 0, sale = false;
function pintar(html, s = 1) {
  const d = $('detalle'), poner = () => { sale = false; d.innerHTML = html; entrar([...d.children].flatMap(x => x.matches('.ficha,.cines') ? [...x.children] : x), s); };
  clearTimeout(tp); if (quieto || !d.children.length) return poner();
  if (!sale) { sale = true; for (const c of d.children) c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-s * 26}px)` }], { duration: 130, easing: 'ease-in', fill: 'forwards' }); }
  tp = setTimeout(poner, 130);
}
function entrar(xs, s = 0) { if (!quieto) xs.forEach((x, k) => x.animate([{ opacity: 0, transform: s ? `translateX(${s * 34}px)` : 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: Math.min(k, 9) * 38, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })); }
function elegir(i) {
  const s = vel < 0 || (!vel && i < actual) ? -1 : 1;
  actual = i; const r = rollo[i]; if (!r) return;
  nodos.forEach((c, k) => { c.classList.toggle('on', k === i); c.tabIndex = k === i ? 0 : -1; });
  $('ant').disabled = i === 0; $('sig').disabled = i === rollo.length - 1;
  const p = D.pelis[r.p], otras = new Set(vigentes().filter(x => x.p === r.p && x.f !== r.f).map(x => x.f)).size;
  const f = [['Dirección', p.dir], ['Duración', dura(p.dur)], ['Origen', origen(p)]].filter(x => x[1]);
  pintar(`<h2 class="${nombre(p).length > 26 ? 'largo' : ''}">${esc(nombre(p))}</h2>${castellano(p)}<dl class="ficha">${f.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>${porCine(r.xs)}<div class="otras">${p.frase || seguro(p.trailer) ? `<button type="button" data-mas="${esc(r.p)}">${p.frase ? 'De qué trata' : 'Ver tráiler'}</button>` : ''}${otras ? `<button type="button" data-otros="${esc(r.p)}">Otros días <span>${otras}</span></button>` : ''}${letterboxd(p)}</div>`, s);
}
const ANDROID = /Android/i.test(navigator.userAgent), IOS = !ANDROID && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Ficha exacta si la conocemos; si no, la búsqueda por título. Los programas de cortos no llevan link.
function letterboxd(p) {
  if (!p.lb && (!p.dir || /varios|presenta/i.test(p.dir) || /^(programa|cien años)/i.test(p.titulo))) return '';
  // En el celular van a la app: las fichas con su link común (la app lo reclama) y las búsquedas con el link propio de la app, porque las de la web abren el navegador.
  const q = encodeURIComponent(nombre(p).replace(/, parte \d+$/i, '').replace(/[/·].*/, '').trim()), web = `letterboxd.com/search/films/${q}/`;
  const u = p.lb ? `https://letterboxd.com/film/${encodeURIComponent(p.lb)}/` : IOS ? `letterboxd://x-callback-url/search?query=${q}&type=film` : ANDROID ? `intent://${web}#Intent;scheme=https;package=com.letterboxd.letterboxd;S.browser_fallback_url=${encodeURIComponent('https://' + web)};end` : 'https://' + web;
  return `<a class="lb" href="${esc(u)}"${IOS || ANDROID ? '' : ' target="_blank"'} rel="noopener"${IOS && !p.lb ? ` data-web="https://${esc(web)}"` : ''} aria-label="${esc(nombre(p))} en Letterboxd"><img src="letterboxd.svg" alt="Letterboxd" width="146" height="17"></a>`;
}
function abrir(d) { d.classList.remove('sale'); d.showModal(); d.scrollTop = 0; entrar([...d.children].flatMap(x => x.matches('ul') ? [...x.children].slice(0, 12) : x.matches('.cerrar') ? [] : x)); }
function cerrar(d) { if (quieto) return d.close(); if (d.classList.contains('sale')) return; d.classList.add('sale'); setTimeout(() => { d.close(); d.classList.remove('sale'); }, 230); }
// Dos ventanas aparte: de qué trata la película y qué otros días se puede ver.
const ventana = (p, resto) => { $('mas').innerHTML = `<button type="button" class="cerrar" data-cerrar aria-label="Cerrar">✕</button><h2 id="mas-t">${esc(nombre(p))}</h2>${castellano(p)}${resto}`; abrir($('mas')); };
function verMas(id) {
  const p = D.pelis[id]; if (!p) return; if (!p.frase && !seguro(p.trailer)) return verOtros(id);
  ventana(p, `${p.frase ? `<p class="frase">${esc(p.frase)}</p>` : ''}<p class="enlaces">${seguro(p.trailer) ? `<a href="${seguro(p.trailer)}" target="_blank" rel="noopener">Ver tráiler</a>` : ''}${letterboxd(p)}</p>`);
}
function verOtros(id) {
  const xs = vigentes().filter(x => x.p === id && x.f !== rollo[actual]?.f); if (xs.length) ventana(D.pelis[id], `<h3>Otros días</h3>${porCine(xs, true)}`);
}
{
  const n = {}; vigentes().forEach(x => n[x.c] = (n[x.c] || 0) + 1);
  $('lista-salas').innerHTML = [...D.cines].sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)).map(c => `<li><b>${esc(c.nombre)}</b><p>${esc(c.dir)}, ${esc(cine[c.id].zona)}${n[c.id] ? '' : `. ${esc(D.fuentes[c.id]?.aviso || 'Sin funciones publicadas por ahora')}`}</p><a href="${esc(llegar(cine[c.id]))}" target="_blank" rel="noopener">Cómo llegar</a><a href="${seguro(c.web)}" target="_blank" rel="noopener">Sitio de la sala</a></li>`).join('');
  $('fecha-datos').textContent = `Actualizado el ${new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(D.generado))}. Los horarios pueden cambiar: confirmá en el link de la función.`;
  $('fuentes').innerHTML = Object.entries(D.fuentes).map(([k, f]) => `<li>${esc(cine[k]?.nombre || (k === 'caligari' ? 'Hitchcock de verano, en el Gaumont (grilla de Caligari)' : 'MADO 2027 (grilla de Otros Cines)'))}: ${f.ok ? f.n ? `publicó hasta el ${esc(fmt(f.hasta, { day: 'numeric', month: 'numeric' }))}` : esc(f.aviso || 'sin funciones publicadas') : 'no respondió, se muestra lo anterior'}</li>`).join('');
}

const todo = () => { filtro = 'todo'; ponerSede(''); };
const SEDES = [['', 'Todas las sedes'], ...[...new Set(vigentes().map(x => x.c))].map(c => [c, cine[c].nombre]).sort((a, b) => a[1].localeCompare(b[1], 'es'))];
$('sedes').innerHTML = SEDES.map(([k, t]) => `<button type="button" data-sede="${esc(k)}" aria-pressed="${!k}">${esc(t)}</button>`).join('');
function ponerSede(k) {
  const t = $('sede').firstElementChild, n = !k && innerWidth < 640 ? 'Sedes' : SEDES.find(x => x[0] === k)?.[1]; sede = k;
  for (const b of $('sedes').children) b.setAttribute('aria-pressed', b.dataset.sede === k);
  if (t.textContent !== n) { t.textContent = n; entrar([t]); }
}
ponerSede('');
function menu(v) { const a = $('sede').getAttribute('aria-expanded') === 'true'; if (a === v) return; $('sede').setAttribute('aria-expanded', v); $('sede-caja').classList.toggle('abre', v); if (v) { entrar([...$('sedes').children]); $('sedes').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } }
$('sede').onclick = () => menu($('sede').getAttribute('aria-expanded') !== 'true');
document.addEventListener('pointerdown', e => { if (!e.target.closest('#sede-caja')) menu(false); });
$('sede-caja').addEventListener('keydown', e => { if (e.key === 'Escape') { menu(false); $('sede').focus(); } const p = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!p) return; e.preventDefault(); menu(true); const b = [...$('sedes').children]; b[(b.indexOf(document.activeElement) + p + b.length) % b.length].focus(); });
$('sede-caja').addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('#sede-caja')) menu(false); });

/* ---------- gestos ---------- */
mesa.addEventListener('pointerdown', e => { if (rebobina || corte || e.button || e.target.closest('#detalle,.flecha')) return; frenar(); trabar(true); drag = { x: e.clientX, y: e.clientY, p: mano, v: 0, ux: e.clientX, ut: e.timeStamp, lejos: false, id: e.pointerId }; });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x;
  if (!drag.lejos) { if (Math.abs(dx) < 6) return; drag.lejos = true; mesa.classList.add('arrastra'); }
  const largo = G.w + 20, dt = Math.max(1, e.timeStamp - drag.ut); drag.v = .7 * (e.clientX - drag.ux) / dt + .3 * drag.v; drag.ux = e.clientX; drag.ut = e.timeStamp;
  let p = drag.p - dx / largo; const max = rollo.at(-1)?.u ?? 0; if (p < 0) p *= .3; if (p > max) p = max + (p - max) * .3; mano = guia = p; pos = tope(p); dibujar();
});
let arrastro = false;
const soltar = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; mesa.classList.remove('arrastra'); arrastro = d.lejos; setTimeout(() => arrastro = false, 0); if (e.timeStamp - d.ut > 90) d.v = 0; 
  // Al soltar sigue con el envión que traía el dedo.
  if (!d.lejos) return ir(meta); vel = Math.max(-14, Math.min(14, -d.v * 1000 / (G.w + 20))); guia = mano + vel / TIRO;
  ir(cerca(mano + Math.max(-3, Math.min(3, vel * .2))));
};
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
let tr; mesa.addEventListener('wheel', e => { const alto = document.documentElement.scrollHeight > innerHeight + 4, d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : alto || e.target.closest('#detalle') ? 0 : e.deltaY; if (!d) return; e.preventDefault(); if (rebobina || corte || !rollo.length) return; frenar(); trabar(true); vel = 0; rueda = true; mano = guia = Math.max(-.4, Math.min(rollo.at(-1).u + .4, mano + d / (G.w + 20))); pos = tope(mano); dibujar(); clearTimeout(tr); tr = setTimeout(() => { if (rueda) ir(cerca(pos)); }, 130); }, { passive: false });
addEventListener('keydown', e => { if (document.querySelector('dialog[open]') || e.target.closest('#dias,#filtro,#sede-caja')) return; if (e.key === 'ArrowRight') ir(meta + 1); else if (e.key === 'ArrowLeft') ir(meta - 1); else return; e.preventDefault(); });
$('ant').onclick = () => ir(meta - 1); $('sig').onclick = () => ir(meta + 1);
$('inicio').onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.replaceState(null, '', location.pathname); rebobinar(); scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' }); };
$('ver-salas').onclick = () => abrir($('salas'));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-i],[data-dia],[data-todo],[data-sede],[data-filtro],[data-mas],[data-otros],[data-cerrar]'); if (!b || rebobina) return; const d = b.dataset;
  if (d.i) { if (arrastro) return; const r = rollo[+d.i]; if (+d.i !== meta) ir(+d.i); else verMas(r.p); }
  else if ('todo' in d) { todo(); armar(true); }
  else if ('sede' in d) { menu(false); $('sede').focus(); if (d.sede !== sede) { ponerSede(d.sede); armar(true); } }
  else if (d.dia) saltar(d.dia); else if (d.filtro) { if (d.filtro !== filtro) { filtro = d.filtro; armar(true); } } else if (d.mas) verMas(d.mas); else if (d.otros) verOtros(d.otros); else cerrar(b.closest('dialog'));
});
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d) cerrar(d); }); d.addEventListener('cancel', e => { e.preventDefault(); cerrar(d); }); });

// Si no está instalada la app de Letterboxd, a los dos segundos aparece la salida por la web.
document.addEventListener('click', e => {
  const a = e.target.closest('.lb[data-web]'); if (!a) return; let salio = false; const v = () => { if (document.hidden) salio = true; }; document.addEventListener('visibilitychange', v);
  setTimeout(() => { document.removeEventListener('visibilitychange', v); if (salio || !a.isConnected || a.nextElementSibling?.matches('.lb-web')) return; a.insertAdjacentHTML('afterend', `<a class="lb-web" href="${a.dataset.web}">Abrir en la web</a>`); entrar([a.nextElementSibling]); }, 2000);
});

/* ---------- arranque ---------- */
function ruta() { const id = decodeURIComponent(location.hash.slice(1)).replace(/^peli-/, ''), x = id && vigentes().find(x => x.p === id); if (!x) return false; todo(); dia = x.f; armar(); meta = rollo.findIndex(r => r.p === id); ponerDia(rollo[meta].f); quedar(); return true; }
addEventListener('hashchange', ruta);
medir(); if (!ruta()) armar(); document.fonts?.ready.then(medir);
const ro = new ResizeObserver(() => { const w = mesa.clientWidth, h = mesa.clientHeight; if (w !== G.W || h !== G.H) medir(); }); ro.observe(mesa); addEventListener('resize', medir);
}
