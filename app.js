const API = 'https://vzbkwsmwbzdwsfvhyyrn.supabase.co/functions/v1/album';
const SUBIR = { princesas: 'https://asociacionbeatrizpastor.com/cp26/', visir: 'https://visir.asociacionbeatrizpastor.com/' };
const LIBROS = {
  princesas: { nombre: 'Las Princesas', titulo: 'Cabalgata de las Princesas', fecha: '5 de diciembre de 2026', portada: 'portada-princesas', adorno: 'adorno-princesas' },
  visir: { nombre: 'El Gran Visir', titulo: 'Cabalgata del Gran Visir', fecha: '11 de diciembre de 2026', portada: 'portada-visir', adorno: 'adorno-visir', noche: true },
};
const $ = id => document.getElementById(id);
const el = (e, props = {}, ...hijos) => { const x = Object.assign(document.createElement(e), props); x.append(...hijos); return x; };
const guarda = { get s() { try { return localStorage.getItem('album-sesion'); } catch { return this.m; } }, set s(v) { this.m = v; try { v ? localStorage.setItem('album-sesion', v) : localStorage.removeItem('album-sesion'); } catch {} } };

async function pedir(accion, datos = {}) {
  let r, j;
  try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion, sesion: guarda.s, ...datos }) }); j = await r.json(); }
  catch { throw Object.assign(new Error('No hay conexión. Prueba otra vez.'), { codigo: 'red' }); }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Algo ha fallado.'), { codigo: j.codigo });
  return j;
}
let t; function avisar(x) { const a = $('aviso'); (document.querySelector('dialog[open]') || document.body).append(a); a.textContent = x; a.classList.add('si'); clearTimeout(t); t = setTimeout(() => a.classList.remove('si'), 3200); }

// ------------------------------------------------------------ registro de actividad (se avisa en la entrada)
const reg = { visita: null, seg: 0, cola: [], toque: Date.now(), enviando: false };
const apuntar = (t, f) => { if (guarda.s && f) reg.cola.push({ t, f: f.id }); };
async function latido() {
  if (!guarda.s || reg.enviando || (reg.visita && !reg.seg && !reg.cola.length)) return;
  const segundos = reg.seg, eventos = reg.cola.splice(0, 100); reg.seg = 0; reg.enviando = true;
  try { const r = await fetch(API, { method: 'POST', keepalive: true, body: JSON.stringify({ accion: 'actividad', sesion: guarda.s, visita: reg.visita, segundos, eventos, movil: matchMedia('(pointer:coarse)').matches }) }); if (!r.ok) throw 0; reg.visita = (await r.json()).visita; }
  catch { reg.seg += segundos; reg.cola.unshift(...eventos); }
  reg.enviando = false;
}
for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { reg.toque = Date.now(); }, { capture: true, passive: true });
setInterval(() => { if (!document.hidden && document.body.dataset.v !== 'entrada' && Date.now() - reg.toque < 12e4) reg.seg++; }, 1000);
setInterval(latido, 30000);
addEventListener('visibilitychange', () => { if (document.hidden) latido(); });

// ------------------------------------------------------------ vistas
function ver(v) { document.body.dataset.v = v; document.querySelectorAll('.vista').forEach(s => s.inert = s.id !== v); }
let yo = {}, FOTOS = [], libro, clave, pag = 0, fotos = [], fi = 0, cargadas = 0;

// ------------------------------------------------------------ entrada
let credencial = null;
function paso(n, texto) { for (let i = 0; i < 5; i++) $('paso' + i).hidden = n !== i; if (n === 0) $('paso0').textContent = texto; }
function error(x) { $('error').textContent = x || ''; $('error').hidden = !x; }
async function prepararGoogle() {
  paso(0, 'Un momento…');
  try {
    const { cliente, correo } = await pedir('info'); $('sincorreo').hidden = !correo;
    if (!cliente) return paso(0, 'Muy pronto, aquí estarán vuestras fotos.');
    await new Promise((ok, mal) => { if (window.google?.accounts) return ok(); const s = el('script', { src: 'https://accounts.google.com/gsi/client', onload: ok, onerror: () => mal(new Error('No se ha podido cargar Google. Prueba otra vez.')) }); document.head.append(s); });
    google.accounts.id.initialize({ client_id: cliente, callback: r => { credencial = r.credential; entrar(); }, auto_select: false });
    paso(1); $('bgoogle').replaceChildren();
    google.accounts.id.renderButton($('bgoogle'), { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es', width: Math.min(320, $('bgoogle').clientWidth || 300) });
  } catch (e) { paso(0, e.message); $('reintentar').hidden = false; }
}
async function entrar(contrasena) {
  error(); $('bentrar').disabled = true;
  try {
    const r = await pedir('entrar', { credencial, clave: contrasena });
    if (r.falta === 'clave') { paso(2); $('clave').focus(); return; }
    guarda.s = r.sesion; credencial = null; $('clave').value = '';
    await cargar(); ver('estante');
  } catch (e) { if (e.codigo === 'google') paso(1); error(e.message); }
  finally { $('bentrar').disabled = false; }
}
$('fclave').onsubmit = e => { e.preventDefault(); const c = $('clave').value.trim(); if (c) entrar(c); else error('Escribe la contraseña del grupo.'); };
// sin cuenta de Google: correo + contraseña del grupo, y un código que llega al correo
let idCodigo = null;
const conBoton = (b, fn) => async e => { e.preventDefault(); error(); $(b).disabled = true; try { await fn(); } catch (x) { if (x.codigo === 'caducado') paso(3); error(x.message); } finally { $(b).disabled = false; } };
$('sincorreo').onclick = () => { error(); paso(3); $('cnombre').focus(); };
document.querySelector('.volver').onclick = () => { error(); paso(1); };
$('otrocodigo').onclick = () => { error(); paso(3); $('ccorreo').focus(); };
$('fcorreo').onsubmit = conBoton('bcodigo', async () => {
  const email = $('ccorreo').value.trim(), t = $('bcodigo').textContent; $('bcodigo').textContent = 'Enviando…';
  try { idCodigo = (await pedir('codigo', { nombre: $('cnombre').value, email, clave: $('cclave').value })).id; } finally { $('bcodigo').textContent = t; }
  $('codigopara').textContent = `Te hemos mandado un código a ${email}.`; $('codigo').value = ''; paso(4); $('codigo').focus();
});
$('fcodigo').onsubmit = conBoton('bcodigo2', async () => {
  guarda.s = (await pedir('entrarcodigo', { id: idCodigo, codigo: $('codigo').value })).sesion; idCodigo = null; $('codigo').value = $('cclave').value = '';
  await cargar(); ver('estante');
});
$('reintentar').onclick = () => { $('reintentar').hidden = true; prepararGoogle(); };

async function cargar() {
  const r = await pedir('fotos'); yo = r; FOTOS = r.fotos; cargadas = Date.now(); if (!reg.visita) { reg.toque = Date.now(); latido(); }
  $('yo').textContent = (r.nombre || '?').trim()[0].toUpperCase(); $('ynombre').textContent = r.nombre; $('bgestion').hidden = !r.admin;
  pintarRevision();
  for (const k in LIBROS) { const n = FOTOS.filter(f => f.album === k).length; $('n-' + k).textContent = n ? `${n} ${n === 1 ? 'foto' : 'fotos'}` : 'Esperando vuestras fotos'; }
}
function fuera() { guarda.s = null; Object.assign(reg, { visita: null, seg: 0, cola: [] }); document.querySelectorAll('dialog[open]').forEach(d => d.close()); FOTOS = []; $('cuaderno').replaceChildren(); ver('entrada'); prepararGoogle(); }
const conSesion = fn => async (...a) => { try { return await fn(...a); } catch (e) { if (e.codigo === 'sesion') fuera(); else avisar(e.message); } };

// ------------------------------------------------------------ composición de páginas
/** Reparte las fotos en páginas de una a tres, sin recortar ninguna. Devuelve [{cap, fotos:[{f,x,y,w,g}]}] en % */
export function componer(lista) {
  const sal = [], caps = []; lista.forEach(f => { const c = caps.at(-1)?.cap === f.cap ? caps.at(-1) : (caps.push({ cap: f.cap, q: [] }), caps.at(-1)); c.q.push(f); });
  const r = f => f.h / f.w, V = f => r(f) > 1.05, alto = (f, w) => ((w - 3.8) * r(f) + 3.8) * .64;
  let nf = 0;
  for (const { cap, q } of caps) {
    let primera = true;
    while (q.length) {
      const toma = (cond) => { const i = q.slice(0, 6).findIndex(cond); return i < 0 ? null : q.splice(i, 1)[0]; };
      const a = q.shift(); let filas;
      if (r(a) > 1.75) filas = [[a]];
      else if (V(a)) { const b = toma(f => V(f) && r(f) <= 1.75), h = b && toma(f => !V(f)); filas = b ? (h ? [[a, b], [h]] : [[a], [b]]) : [[a], ...(q.length ? [[toma(f => !V(f)) || q.shift()]] : [])]; }
      else { const b = toma(f => !V(f)) || (q.length && r(q[0]) <= 1.75 ? q.shift() : null); filas = b ? [[a], [b]] : [[a]]; }
      const techo = primera && cap ? 16 : 5, hueco = 3.2, sitio = 95 - techo;
      const unica = filas.length === 1;
      const ws = filas.map(fl => { if (fl.length === 1) return [V(fl[0]) ? (unica ? 84 : 56) : 84]; const p = fl.map(f => 1 / r(f)), s = p[0] + p[1]; return p.map(x => 82 * x / s); });
      const al = filas.map((fl, i) => Math.max(...fl.map((f, j) => alto(f, ws[i][j]))));
      const e = Math.min(1, (sitio - hueco * (filas.length - 1)) / al.reduce((x, y) => x + y, 0));
      const total = al.reduce((x, y) => x + y * e, 0) + hueco * (filas.length - 1);
      let y = techo + (sitio - total) / 2; const pg = { cap: primera ? cap : '', fotos: [] };
      filas.forEach((fl, i) => {
        const w = ws[i].map(x => x * e), suma = w.reduce((x, z) => x + z, 0) + (fl.length - 1) * 4;
        let x = fl.length > 1 || unica || suma > 70 ? (100 - suma) / 2 : ((sal.length + i) % 2 ? 93 - suma : 7);
        fl.forEach((f, j) => { const g = [-1.6, 1.3, 1.8, -1, .8, -2][nf++ % 6]; pg.fotos.push({ f, x, y, w: w[j], g: alto(f, w[j]) > 60 ? g / 2 : g }); x += w[j] + 4; });
        y += al[i] * e + hueco;
      });
      sal.push(pg); primera = false;
    }
  }
  return sal;
}

const adorno = (f, est) => `<img class="adorno" src="img/${f}.webp" alt="" style="${est}">`;
const F1 = adorno('flor-abajo', 'right:-5%;bottom:-3%;width:44%'), F2 = adorno('flor-arriba', 'right:-4%;top:-3%;width:34%');
const CAMARA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const hueco = (x, y, w, h, g) => `<span class="hueco" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;--g:${g}deg">${CAMARA}</span>`;

function montar() {
  const L = libro, hojas = []; fotos = FOTOS.filter(f => f.album === clave);
  hojas.push([`portada${L.noche ? ' noche' : ''}`, `<img class="fondo" src="img/${L.portada}.webp" alt=""><div class="titulo" style="top:${L.noche ? 34 : 6}%">${L.noche ? `<h3>${L.titulo}</h3><p>${L.fecha}</p>` : `<div class="placa"><h3>${L.titulo}</h3><p>${L.fecha}</p></div>`}</div>`]);
  if (fotos.length) {
    const pgs = componer(fotos); fotos = pgs.flatMap(p => p.fotos.map(x => x.f));
    let n = 0;
    for (const p of pgs) hojas.push(['', (p.cap ? F2 : '') + (p.cap ? '<h3 class="letra gr" style="left:9%;right:30%;top:5%"></h3>' : '') + p.fotos.map(x => `<button class="foto" type="button" data-foto="${n}" style="left:${x.x.toFixed(2)}%;top:${x.y.toFixed(2)}%;width:${x.w.toFixed(2)}%;--g:${x.g}deg" aria-label="Ver la foto ${n + 1}">${x.f.pub === false ? `<span class="sello">${x.f.rev ? 'Con visto bueno' : 'Por revisar'}</span>` : ''}<img alt="" draggable="false" width="${x.f.w}" height="${x.f.h}" data-n="${n++}"></button>`).join(''), p.cap]);
    if (L.video) hojas.push(['', `<h3 class="letra gr" style="left:9%;right:9%;top:12%;text-align:center">Nuestro vídeo</h3><div class="foto video" style="left:6%;top:30%;width:88%"><button type="button" class="tele" data-video aria-label="Ver el vídeo"><img src="img/${L.portada}.webp" alt=""><span class="play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4v16l14-8z"/></svg></span></button></div><p class="letra" style="left:10%;right:10%;top:72%;text-align:center">Dadle al play y volved a aquella tarde</p>`]);
    hojas.push(['', F1 + adorno(L.adorno, 'left:29%;top:9%;width:42%') + `<div class="centro" style="top:42%"><h3 class="letra gr" style="position:static">Gracias, familias</h3><p>Este álbum existe por vosotros.<br>¿Tenéis más fotos de aquel día?</p><a class="boton" href="${SUBIR[clave]}" target="_blank" rel="noopener">Añadir las mías</a></div>`]);
  } else hojas.push(['', `<h3 class="letra gr" style="left:9%;right:9%;top:6%;text-align:center">Aquí van las vuestras</h3>` + hueco(8, 21, 52, 24, -2.5) + hueco(54, 42, 38, 30, 2.5) + hueco(10, 51, 37, 22, -1.5) + adorno(L.adorno, 'left:72%;top:18%;width:17%') + `<div class="centro" style="top:79%"><a class="boton" href="${SUBIR[clave]}" target="_blank" rel="noopener">Añadir las mías</a></div>`]);
  $('cuaderno').innerHTML = hojas.map(([c, h], i) => `<div class="hoja ${c}" style="z-index:${hojas.length - i}">${h}</div>`).join('');
  hojas.forEach(([, , cap], i) => { if (cap) $('cuaderno').children[i].querySelector('h3').textContent = cap; });
  pag = Math.min(pag, hojas.length - 1); pintar();
}
const abrir = conSesion(async k => { if (Date.now() - cargadas > 9e6) await cargar(); clave = k; libro = LIBROS[k]; pag = 0; $('nombrealbum').textContent = libro.nombre; montar(); ver('album'); history.pushState({ v: 'album' }, ''); });
function pintar() {
  const hs = [...$('cuaderno').children], n = hs.length;
  hs.forEach((h, i) => {
    h.classList.toggle('pasada', i < pag); h.classList.toggle('lejos', i > pag + 1 || i < pag - 1); h.inert = i !== pag;
    if (Math.abs(i - pag) <= 2) h.querySelectorAll('img[data-n]:not([src])').forEach(m => { m.src = fotos[m.dataset.n].mini; m.onerror = renovar; });
    if (i !== pag) h.querySelector('iframe')?.remove();
  });
  $('num').textContent = pag ? `${pag} de ${n - 1}` : 'Portada'; $('ant').disabled = !pag; $('sig').disabled = pag === n - 1;
  $('pista').hidden = tocada.s || !hs[pag].querySelector('[data-foto]');
}
/** Los enlaces de las fotos caducan: si una falla, se piden otros (como mucho una vez por minuto). */
const renovar = conSesion(async () => { if (Date.now() - cargadas < 6e4) return; cargadas = Date.now(); await cargar(); if (document.body.dataset.v === 'album') { montar(); if ($('visor').open && fotos.length) grande(fi); } else if (revisando) $('visor').close(); });
/** El aviso de «toca una foto» sale hasta que la persona abre la primera. */
const tocada = { get s() { try { return this.m || !!localStorage.getItem('album-tocada'); } catch { return this.m; } }, pon() { this.m = true; $('pista').hidden = true; try { localStorage.setItem('album-tocada', '1'); } catch {} } };
function pasar(d) { const n = pag + d; if (n < 0 || n >= $('cuaderno').children.length) return; pag = n; pintar(); }

// ------------------------------------------------------------ foto grande
let revisando = false;
function grande(i) {
  if (!fotos.length) return;
  fi = (i + fotos.length) % fotos.length; const f = fotos[fi]; tapando = false; circulos = []; modo();
  $('grande').src = f.mini; const g = new Image(); g.onload = () => { if (fotos[fi] === f && !tapando) $('grande').src = f.grande; }; g.onerror = renovar; g.src = f.grande;
  $('vnum').textContent = `${fi + 1} de ${fotos.length}`; if (!$('visor').open) $('visor').showModal();
  pintarCirculos(); if (f.pub !== false) apuntar('ver', f); tocada.pon();
}
/** Qué botones tocan: familia, confirmación, revisión (gestión) o tapando caras. */
function modo(confirmar) {
  const f = fotos[fi], borrador = yo.admin && f.pub === false;
  $('acc1').hidden = confirmar || tapando || borrador; $('acc2').hidden = !confirmar; $('acc3').hidden = confirmar || tapando || !borrador; $('acc4').hidden = !tapando;
  $('tapar1').hidden = !yo.admin; const nc = f.marcas?.length || 0; $('tapatodas').hidden = nc < 2; $('tapatodas').textContent = `Tapar los ${nc} círculos`; $('vale').textContent = f.rev ? 'Siguiente' : 'Está bien';
  $('ayuda3').textContent = f.rev ? 'Esta ya tiene el visto bueno.' : f.marcas?.length ? (f.marcas.length > 1 ? 'Comprueba los círculos amarillos: pueden ser niñas sin permiso.' : 'Comprueba el círculo amarillo: puede ser una niña sin permiso.') : '¿Sale alguna niña sin permiso?';
}
const confirma = si => modo(si);

// ---- tapar caras (solo gestión): se hace aquí y se sube la foto ya tapada
let tapando = false, circulos = [], tam = .07;
function caja() { const g = $('grande'), f = fotos[fi], r = g.getBoundingClientRect(), e = Math.min(r.width / f.w, r.height / f.h), w = f.w * e, h = f.h * e; return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h }; }
const elipse = ([x, y, w, h]) => ({ cx: x + w / 2, cy: y + h * .45, rx: w * .9, ry: h * .98 });
function pintarCirculos() {
  const L = $('capa'); L.replaceChildren(); const f = fotos[fi]; if (!yo.admin || !f) return;
  const c = caja(), b = $('visor').getBoundingClientRect();
  const pon = (m, si) => { const e = elipse(m), d = el('button', { type: 'button', className: 'cir' + (si ? ' si' : '') }); d.setAttribute('aria-label', si ? 'Destapar esta cara' : 'Tapar esta cara');
    d.style.cssText = `left:${c.x - b.left + (e.cx - e.rx) * c.w}px;top:${c.y - b.top + (e.cy - e.ry) * c.w}px;width:${e.rx * 2 * c.w}px;height:${e.ry * 2 * c.w}px`;
    d.onclick = () => { if (si) circulos = circulos.filter(x => x !== m); else circulos.push(m); if (!tapando) { tapando = true; modo(); } pintarCirculos(); }; L.append(d); };
  (f.marcas || []).filter(m => !circulos.includes(m)).forEach(m => pon(m, false)); circulos.forEach(m => pon(m, true));
  $('guardatapa').disabled = !circulos.length;
}
addEventListener('resize', () => { if ($('visor').open) pintarCirculos(); });
$('grande').addEventListener('click', e => {
  if (movido) { movido = false; return; } if (!tapando) return;
  const c = caja(), x = (e.clientX - c.x) / c.w, y = (e.clientY - c.y) / c.w; if (x < 0 || x > 1 || y < 0 || y > c.h / c.w) return;
  const w = tam, h = tam * 1.3; circulos.push([x - w / 2, y - h * .45, w, h]); pintarCirculos();
});
$('tapar1').onclick = $('tapar3').onclick = () => { tapando = true; const m = fotos[fi].marcas?.[0]; tam = m ? Math.min(.2, Math.max(.025, m[2])) : .07; modo(); requestAnimationFrame(pintarCirculos); };
$('tapatodas').onclick = () => { circulos = [...fotos[fi].marcas]; tapando = true; modo(); requestAnimationFrame(pintarCirculos); };
const talla = k => () => { const u = circulos.at(-1); tam = Math.min(.5, Math.max(.015, (u ? u[2] : tam) * k)); if (u) { const cx = u[0] + u[2] / 2, cy = u[1] + u[3] * .45; circulos[circulos.length - 1] = [cx - tam / 2, cy - tam * 1.3 * .45, tam, tam * 1.3]; pintarCirculos(); } };
$('mayor').onclick = talla(1.25); $('menor').onclick = talla(.8);
$('dejatapa').onclick = () => { tapando = false; circulos = []; modo(); requestAnimationFrame(pintarCirculos); };
const lienzo = (w, h) => { const c = el('canvas', { width: w, height: h }); return [c, c.getContext('2d')]; };
const base64 = c => c.toDataURL('image/jpeg', .88).split(',')[1];
$('guardatapa').onclick = conSesion(async () => {
  const f = fotos[fi], cs = circulos; $('guardatapa').disabled = true; $('guardatapa').textContent = 'Guardando…';
  try {
    const r = await fetch(f.grande); if (!r.ok) throw new Error('No se ha podido abrir la foto. Prueba otra vez.');
    const im = await createImageBitmap(await r.blob()), [c, x] = lienzo(im.width, im.height); x.drawImage(im, 0, 0);
    for (const m of cs) {
      const e = elipse(m), W = im.width, x0 = (e.cx - e.rx) * W, y0 = (e.cy - e.ry) * W, w = e.rx * 2 * W, h = e.ry * 2 * W, [p, q] = lienzo(5, 6);
      q.drawImage(c, x0, y0, w, h, 0, 0, 5, 6); const d = q.getImageData(0, 0, 5, 6); for (let k = 3; k < d.data.length; k += 4) d.data[k] = 255; q.putImageData(d, 0, 0);
      x.save(); x.beginPath(); x.ellipse(e.cx * W, e.cy * W, e.rx * W, e.ry * W, 0, 0, 7); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(p, x0, y0, w, h); x.restore();
    }
    const k = Math.min(1, 800 / Math.max(c.width, c.height)), [m2, y] = lienzo(Math.round(c.width * k), Math.round(c.height * k)); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, m2.width, m2.height);
    Object.assign(f, await pedir('tapar', { foto: f.id, grande: base64(c), mini: base64(m2) }), { marcas: [] });
    grande(fi); avisar('Cara tapada');
  } finally { $('guardatapa').textContent = 'Guardar'; $('guardatapa').disabled = !circulos.length; }
});

// ---- revisión de borradores
function pintarRevision() {
  for (const k in LIBROS) {
    const z = $('r-' + k), b = FOTOS.filter(f => f.album === k && f.pub === false), falta = b.filter(f => !f.rev).length, listas = b.length - falta; z.replaceChildren(); z.hidden = !yo.admin || !b.length; if (z.hidden) continue;
    z.append(el('p', { textContent: `${LIBROS[k].nombre}: ${b.length} ${b.length === 1 ? 'foto' : 'fotos'} que solo ve la gestión` }));
    if (falta) z.append(el('button', { type: 'button', className: 'boton', textContent: `Revisar (${falta})`, onclick: () => { revisando = true; clave = k; fotos = b.filter(f => !f.rev); grande(0); } }));
    if (listas) { const bt = el('button', { type: 'button', className: 'liso', textContent: `Enseñar ${listas} a las familias` }); let seguro = false;
      bt.onclick = conSesion(async () => { if (!seguro) { seguro = true; bt.textContent = `¿Seguro? Pulsa otra vez para enseñar ${listas}`; return; } bt.disabled = true; const r = await pedir('publicar', { album: k }); await cargar(); avisar(`Las familias ya ven ${r.publicadas} más`); }); z.append(bt); }
  }
}
function trasRevisar(quitada) {   // pasa a la siguiente; en revisión, la foto resuelta sale de la lista
  if (revisando) { fotos.splice(fi, 1); if (!fotos.length) { $('visor').close(); return avisar('Todas revisadas'); } return grande(Math.min(fi, fotos.length - 1)); }
  if (quitada) { montar(); if (!fotos.length) return $('visor').close(); return grande(Math.min(fi, fotos.length - 1)); }
  if (fi === fotos.length - 1) $('visor').close(); else grande(fi + 1);
}
const ocupado = fn => conSesion(async () => { const bs = $('acc3').querySelectorAll('button'); bs.forEach(b => b.disabled = true); try { await fn(); } finally { bs.forEach(b => b.disabled = false); } });
$('vale').onclick = ocupado(async () => { const f = fotos[fi]; if (!f.rev) { await pedir('revisar', { foto: f.id }); f.rev = true; } trasRevisar(false); });
$('quitar3').onclick = ocupado(async () => { const f = fotos[fi]; await pedir('quitar', { foto: f.id }); FOTOS = FOTOS.filter(x => x !== f); trasRevisar(true); avisar('Quitada. Puedes devolverla en Gestionar el álbum.'); });
$('visor').addEventListener('close', () => { if (yo.admin) { pintarRevision(); if (!revisando && document.body.dataset.v === 'album') montar(); } revisando = false; });

$('bajar').onclick = async () => {
  const b = $('bajar'), f = fotos[fi]; b.disabled = true;
  try {
    const r = await fetch(f.grande); if (!r.ok) throw 0; const ar = new File([await r.blob()], `recuerdo-${clave}-${fi + 1}.jpg`, { type: 'image/jpeg' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [ar] })) { try { await navigator.share({ files: [ar] }); apuntar('guardar', f); } catch (e) { if (e.name !== 'AbortError') throw e; } }
    else { const u = URL.createObjectURL(ar); el('a', { href: u, download: ar.name }).click(); apuntar('guardar', f); setTimeout(() => URL.revokeObjectURL(u), 1e4); }
  } catch { avisar('No se ha podido guardar. Prueba otra vez.'); }
  b.disabled = false;
};
$('quitar').onclick = () => { confirma(true); $('nodejar').focus(); };
$('nodejar').onclick = () => confirma(false);
$('siquitar').onclick = conSesion(async () => {
  const f = fotos[fi]; $('siquitar').disabled = true;
  try { await pedir('quitar', { foto: f.id }); } finally { $('siquitar').disabled = false; }
  FOTOS = FOTOS.filter(x => x !== f); montar(); $('visor').close(); avisar('Quitada. Ya no la ve nadie.');
});

// ------------------------------------------------------------ gestión (solo la asociación)
const hora = x => new Date(x).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const tiempo = s => s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
const cuantas = (n, x) => `${n} ${x}${n === 1 ? '' : 's'}`;
const dia = x => new Date(x).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const gestion = conSesion(async () => {
  const g = await pedir('gestion'); $('cuenta').close();
  $('gavisos').replaceChildren(...(g.avisos.length ? g.avisos.map(a => {
    const li = el('li', {}, el('img', { src: a.mini || '', alt: '' }), el('span', { textContent: `${a.quien} la quitó el ${dia(a.fecha)}` }));
    const bt = (x, volver) => el('button', { type: 'button', textContent: x, onclick: conSesion(async () => { await pedir('resolver', { aviso: a.id, volver }); await cargar(); gestion(); }) });
    li.append(bt('Dejarla fuera', false), bt('Devolverla', true)); return li;
  }) : [el('li', { textContent: 'Ninguna.' })]));
  const abierta = new Set([...$('gmiembros').querySelectorAll('details[open]')].map(d => d.dataset.id));
  $('gmiembros').replaceChildren(...g.miembros.map(m => {
    const d = el('details', {}, el('summary', {}, el('b', { textContent: m.nombre }), el('small', { textContent: m.email }),
      el('small', { className: m.ficha || m.gestiona ? 'bien' : 'ojo', textContent: m.bloqueado ? 'Sin acceso' : m.ficha ? `En las fichas: ${m.ficha}` : m.gestiona ? 'Gestiona el álbum' : 'Este correo no está en las fichas' }),
      el('small', { textContent: `${cuantas(m.visitas, 'visita')} · ${tiempo(m.segundos)} · abre ${cuantas(m.vistas, 'foto')} · guarda ${m.guardadas}` })));
    const caja = el('div', { className: 'det', textContent: 'Un momento…' }); d.dataset.id = m.id; d.append(caja);
    d.addEventListener('toggle', conSesion(async () => {
      if (!d.open || d.lista) return; d.lista = true; const x = await pedir('detalle', { miembro: m.id }); caja.replaceChildren();
      caja.append(el('p', { textContent: x.guardadas.length ? 'Fotos que ha guardado' : 'No ha guardado ninguna foto.' }));
      if (x.guardadas.length) caja.append(el('div', { className: 'minis' }, ...x.guardadas.map(f => el('img', { src: f.mini || '', alt: `Guardada el ${dia(f.fecha)}`, title: `Guardada el ${hora(f.fecha)}`, loading: 'lazy' }))));
      caja.append(el('p', { textContent: 'Visitas' }), el('ul', {}, ...(x.visitas.length ? x.visitas.map(v => el('li', { textContent: `${hora(v.inicio)} · ${tiempo(v.segundos)} · ${v.movil ? 'móvil' : 'ordenador'}` })) : [el('li', { textContent: 'Ninguna todavía.' })])));
      if (m.id !== g.yo) caja.append(el('button', { type: 'button', textContent: m.bloqueado ? 'Dejar entrar' : 'Quitar acceso', onclick: conSesion(async () => { await pedir('bloquear', { miembro: m.id, si: !m.bloqueado }); gestion(); }) }));
    }));
    if (abierta.has(m.id)) d.open = true;
    return el('li', {}, d);
  }));
  $('gtotal').textContent = g.miembros.length;
  if (!$('gestion').open) $('gestion').showModal();
});
$('fnueva').onsubmit = e => { e.preventDefault(); conSesion(async () => { await pedir('clave', { nueva: $('nueva').value }); $('nueva').value = ''; avisar('Contraseña cambiada. Quien ya entró no tiene que ponerla.'); })(); };

// ------------------------------------------------------------ botones y gestos
document.querySelectorAll('[data-album]').forEach(b => b.onclick = () => abrir(b.dataset.album));
$('yo').onclick = () => $('cuenta').showModal(); $('bgestion').onclick = gestion;
$('salir').onclick = async () => { try { await latido(); await pedir('salir'); } catch {} window.google?.accounts?.id?.disableAutoSelect(); fuera(); };
document.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('cerrar').onclick = () => history.back();
addEventListener('popstate', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (document.body.dataset.v === 'album') { $('cuaderno').querySelector('iframe')?.remove(); ver('estante'); } });
$('mas').onclick = () => open(SUBIR[clave], '_blank', 'noopener');
$('ant').onclick = () => pasar(-1); $('sig').onclick = () => pasar(1);
let x0 = null, movido = false;
function arrastre(e, fn) { e.addEventListener('pointerdown', v => { x0 = [v.clientX, v.clientY]; movido = false; }); e.addEventListener('pointerup', v => { if (!x0) return; const dx = v.clientX - x0[0], dy = v.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) { movido = true; fn(dx < 0 ? 1 : -1); } }); e.style.touchAction = 'pan-y pinch-zoom'; }
arrastre($('mesa'), pasar); arrastre($('grande'), d => { if (!tapando) grande(fi + d); }); $('grande').draggable = false;
$('cuaderno').addEventListener('click', e => {
  if (movido) { movido = false; e.preventDefault(); return; }
  const f = e.target.closest('[data-foto]'); if (f) return grande(+f.dataset.foto);
  const v = e.target.closest('[data-video]'); if (v) v.parentNode.append(el('iframe', { src: `https://www.youtube-nocookie.com/embed/${libro.video}?autoplay=1&rel=0&playsinline=1`, allow: 'autoplay; fullscreen; encrypted-media', allowFullscreen: true, title: 'Vídeo de la cabalgata', referrerPolicy: 'strict-origin-when-cross-origin' }));
});
addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || e.target.matches('input')) return; if ($('visor').open) { if (!tapando) grande(fi + d); } else if (!document.querySelector('dialog[open]') && document.body.dataset.v === 'album') pasar(d); });

ver('entrada');
if (guarda.s) { paso(0, 'Abriendo el álbum…'); cargar().then(() => ver('estante')).catch(e => { if (e.codigo === 'sesion') fuera(); else { paso(0, e.message); $('reintentar').hidden = false; $('reintentar').onclick = () => location.reload(); } }); }
else prepararGoogle();
