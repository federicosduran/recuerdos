const API = 'https://vzbkwsmwbzdwsfvhyyrn.supabase.co/functions/v1/album';
const SUBIR = { princesas: 'https://asociacionbeatrizpastor.com/cp26/', visir: 'https://visir.asociacionbeatrizpastor.com/' };
const LIBROS = {
  princesas: { nombre: 'Las Princesas', titulo: 'Cabalgata de las Princesas', fecha: '5 de diciembre de 2026', portada: 'portada-princesas', adorno: 'adorno-princesas', video: 'XJa9YlRHMao' },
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

// ------------------------------------------------------------ vistas
function ver(v) { document.body.dataset.v = v; document.querySelectorAll('.vista').forEach(s => s.inert = s.id !== v); }
let yo = {}, FOTOS = [], libro, clave, pag = 0, fotos = [], fi = 0, cargadas = 0;

// ------------------------------------------------------------ entrada
let credencial = null;
function paso(n, texto) { $('paso1').hidden = n !== 1; $('paso2').hidden = n !== 2; $('paso0').hidden = n !== 0; if (n === 0) $('paso0').textContent = texto; }
function error(x) { $('error').textContent = x || ''; $('error').hidden = !x; }
async function prepararGoogle() {
  paso(0, 'Un momento…');
  try {
    const { cliente } = await pedir('info');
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
$('reintentar').onclick = () => { $('reintentar').hidden = true; prepararGoogle(); };

async function cargar() {
  const r = await pedir('fotos'); yo = r; FOTOS = r.fotos; cargadas = Date.now();
  $('yo').textContent = (r.nombre || '?').trim()[0].toUpperCase(); $('ynombre').textContent = r.nombre; $('bgestion').hidden = !r.admin;
  for (const k in LIBROS) { const n = FOTOS.filter(f => f.album === k).length; $('n-' + k).textContent = n ? `${n} ${n === 1 ? 'foto' : 'fotos'}` : 'Esperando vuestras fotos'; }
}
function fuera() { guarda.s = null; document.querySelectorAll('dialog[open]').forEach(d => d.close()); FOTOS = []; $('cuaderno').replaceChildren(); ver('entrada'); prepararGoogle(); }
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
    for (const p of pgs) hojas.push(['', (p.cap ? F2 : '') + (p.cap ? '<h3 class="letra gr" style="left:9%;right:30%;top:5%"></h3>' : '') + p.fotos.map(x => `<button class="foto" type="button" data-foto="${n}" style="left:${x.x.toFixed(2)}%;top:${x.y.toFixed(2)}%;width:${x.w.toFixed(2)}%;--g:${x.g}deg" aria-label="Ver la foto ${n + 1}"><img alt="" draggable="false" width="${x.f.w}" height="${x.f.h}" data-n="${n++}"></button>`).join(''), p.cap]);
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
}
/** Los enlaces de las fotos caducan: si una falla, se piden otros (como mucho una vez por minuto). */
const renovar = conSesion(async () => { if (Date.now() - cargadas < 6e4) return; cargadas = Date.now(); await cargar(); if (document.body.dataset.v === 'album') { montar(); if ($('visor').open && fotos.length) grande(fi); } });
function pasar(d) { const n = pag + d; if (n < 0 || n >= $('cuaderno').children.length) return; pag = n; pintar(); }

// ------------------------------------------------------------ foto grande
function grande(i) {
  fi = (i + fotos.length) % fotos.length; const f = fotos[fi]; confirma(false);
  $('grande').src = f.mini; const g = new Image(); g.onload = () => { if (fotos[fi] === f) $('grande').src = f.grande; }; g.onerror = renovar; g.src = f.grande;
  $('vnum').textContent = `${fi + 1} de ${fotos.length}`; if (!$('visor').open) $('visor').showModal();
}
function confirma(si) { $('acc1').hidden = si; $('acc2').hidden = !si; }
$('bajar').onclick = async () => {
  const b = $('bajar'); b.disabled = true;
  try {
    const r = await fetch(fotos[fi].grande); if (!r.ok) throw 0; const ar = new File([await r.blob()], `recuerdo-${clave}-${fi + 1}.jpg`, { type: 'image/jpeg' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [ar] })) { try { await navigator.share({ files: [ar] }); } catch (e) { if (e.name !== 'AbortError') throw e; } }
    else { const u = URL.createObjectURL(ar); el('a', { href: u, download: ar.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); }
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
const dia = x => new Date(x).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const gestion = conSesion(async () => {
  const g = await pedir('gestion'); $('cuenta').close();
  $('gavisos').replaceChildren(...(g.avisos.length ? g.avisos.map(a => {
    const li = el('li', {}, el('img', { src: a.mini || '', alt: '' }), el('span', { textContent: `${a.quien} la quitó el ${dia(a.fecha)}` }));
    const bt = (x, volver) => el('button', { type: 'button', textContent: x, onclick: conSesion(async () => { await pedir('resolver', { aviso: a.id, volver }); await cargar(); gestion(); }) });
    li.append(bt('Dejarla fuera', false), bt('Devolverla', true)); return li;
  }) : [el('li', { textContent: 'Ninguna.' })]));
  $('gmiembros').replaceChildren(...g.miembros.map(m => {
    const li = el('li', {}, el('span', {}, el('b', { textContent: m.nombre }), el('small', { textContent: `${m.email} · última vez ${dia(m.ultima_entrada)}${m.bloqueado ? ' · sin acceso' : ''}` })));
    if (m.id !== g.yo) li.append(el('button', { type: 'button', textContent: m.bloqueado ? 'Dejar entrar' : 'Quitar acceso', onclick: conSesion(async () => { await pedir('bloquear', { miembro: m.id, si: !m.bloqueado }); gestion(); }) }));
    return li;
  }));
  $('gtotal').textContent = g.miembros.length;
  if (!$('gestion').open) $('gestion').showModal();
});
$('fnueva').onsubmit = e => { e.preventDefault(); conSesion(async () => { await pedir('clave', { nueva: $('nueva').value }); $('nueva').value = ''; avisar('Contraseña cambiada. Quien ya entró no tiene que ponerla.'); })(); };

// ------------------------------------------------------------ botones y gestos
document.querySelectorAll('[data-album]').forEach(b => b.onclick = () => abrir(b.dataset.album));
$('yo').onclick = () => $('cuenta').showModal(); $('bgestion').onclick = gestion;
$('salir').onclick = async () => { try { await pedir('salir'); } catch {} window.google?.accounts?.id?.disableAutoSelect(); fuera(); };
document.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('cerrar').onclick = () => history.back();
addEventListener('popstate', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (document.body.dataset.v === 'album') { $('cuaderno').querySelector('iframe')?.remove(); ver('estante'); } });
$('mas').onclick = () => open(SUBIR[clave], '_blank', 'noopener');
$('ant').onclick = () => pasar(-1); $('sig').onclick = () => pasar(1);
let x0 = null, movido = false;
function arrastre(e, fn) { e.addEventListener('pointerdown', v => { x0 = [v.clientX, v.clientY]; movido = false; }); e.addEventListener('pointerup', v => { if (!x0) return; const dx = v.clientX - x0[0], dy = v.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) { movido = true; fn(dx < 0 ? 1 : -1); } }); e.style.touchAction = 'pan-y pinch-zoom'; }
arrastre($('mesa'), pasar); arrastre($('grande'), d => grande(fi + d)); $('grande').draggable = false;
$('cuaderno').addEventListener('click', e => {
  if (movido) { movido = false; e.preventDefault(); return; }
  const f = e.target.closest('[data-foto]'); if (f) return grande(+f.dataset.foto);
  const v = e.target.closest('[data-video]'); if (v) v.parentNode.append(el('iframe', { src: `https://www.youtube-nocookie.com/embed/${libro.video}?autoplay=1&rel=0&playsinline=1`, allow: 'autoplay; fullscreen; encrypted-media', allowFullscreen: true, title: 'Vídeo de la cabalgata', referrerPolicy: 'strict-origin-when-cross-origin' }));
});
addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || e.target.matches('input')) return; if ($('visor').open) grande(fi + d); else if (!document.querySelector('dialog[open]') && document.body.dataset.v === 'album') pasar(d); });

ver('entrada');
if (guarda.s) { paso(0, 'Abriendo el álbum…'); cargar().then(() => ver('estante')).catch(e => { if (e.codigo === 'sesion') fuera(); else { paso(0, e.message); $('reintentar').hidden = false; $('reintentar').onclick = () => location.reload(); } }); }
else prepararGoogle();
