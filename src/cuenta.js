// Bienvenida (nombre + país), cuenta con correo y sincronización entre dispositivos.
import { idiomaActual, ponerIdioma, aplicar } from './i18n.js';
import * as online from './online.js';

export const RECOMPENSA_CUENTA = 250;
const PAISES = 'ES MX AR CO CL PE VE EC UY PY BO CR PA DO GT HN SV NI CU PR US CA GB IE FR DE IT PT NL BE CH AT SE NO DK FI PL CZ RO GR TR RU UA HU BG HR RS IL SA AE EG MA DZ NG ZA KE IN PK BD CN JP KR TH VN ID PH MY SG AU NZ BR'.split(' ');
export const bandera = (c) => (/^[A-Z]{2}$/.test(c || '') ? String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65)) : '');
// En Windows las banderas emoji se ven como letras ("ES"): en el ranking se usa una imagen
export const banderaImg = (c) => (/^[A-Z]{2}$/.test(c || '') ? `<img class="flag" alt="${c}" src="https://flagcdn.com/w40/${c.toLowerCase()}.png" onerror="this.replaceWith(document.createTextNode('${c}'))">` : '<span class="flag sin" title="?">?</span>');
const nombrePais = (c) => { try { return new Intl.DisplayNames([idiomaActual()], { type: 'region' }).of(c) || c; } catch (e) { return c; } };
const paisDelNavegador = () => { const m = String(navigator.language || '').match(/-([A-Za-z]{2})$/); const c = m ? m[1].toUpperCase() : ''; return PAISES.includes(c) ? c : ''; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);

const TX = {
  es: { hola: '¡BUENA CARRERA!', sub: 'Elige tu nombre y tu país para guardar tu tiempo en el ranking.', nombre: 'Tu nombre', pais: 'País', elige: '— elige —', empezar: 'EMPEZAR', ya: 'Ya tengo cuenta', correo: 'Correo', clave: 'Contraseña (mín. 6)', entrar: 'ENTRAR', atras: '← Volver', crear: 'CREAR CUENTA', premio: '🎁 Regístrate con tu correo y llévate', premio2: 'monedas', opcional: 'Guardar mi cuenta con correo (opcional)', entrarTit: 'ENTRA EN TU CUENTA', entrarSub: 'Con tu correo recuperas tu perfil, tus monedas y tus coches en este dispositivo.',
    cuenta: 'CUENTA', cuentaTxt: 'Crea una cuenta con tu correo para jugar con el mismo perfil desde el móvil y el ordenador.', vinculada: 'Cuenta vinculada', sincro: 'Tu progreso se guarda solo en tu cuenta.', sincAhora: 'SINCRONIZAR AHORA', sincOk: 'Progreso guardado', ganas: '¡Cuenta creada! +', err_email: 'Ese correo no es válido', err_clave: 'La contraseña necesita al menos 6 caracteres', azar: 'Nombre al azar', err_nombre: 'Escribe tu nombre', err_existe: 'Ese correo ya tiene cuenta. Usa «Ya tengo cuenta».', err_cred: 'Correo o contraseña incorrectos', err_bloq: 'Demasiados intentos. Espera 15 minutos.', err_red: 'No hay conexión con el servidor. Inténtalo de nuevo.', err_vinc: 'Este perfil ya tiene otra cuenta', reemplaza: 'Este dispositivo tiene progreso sin cuenta. Si entras, se sustituirá por el de tu cuenta. ¿Seguir?', pais_t: 'País' },
  en: { hola: 'NICE RUN!', sub: 'Pick your name and country to save your time on the leaderboard.', nombre: 'Your name', pais: 'Country', elige: '— choose —', empezar: 'START', ya: 'I already have an account', correo: 'Email', clave: 'Password (min. 6)', entrar: 'LOG IN', atras: '← Back', crear: 'CREATE ACCOUNT', premio: '🎁 Sign up with your email and get', premio2: 'coins', opcional: 'Save my account with email (optional)', entrarTit: 'LOG IN TO YOUR ACCOUNT', entrarSub: 'With your email you get your profile, coins and cars back on this device.',
    cuenta: 'ACCOUNT', cuentaTxt: 'Create an account with your email to play with the same profile on phone and PC.', vinculada: 'Account linked', sincro: 'Your progress is saved to your account automatically.', sincAhora: 'SYNC NOW', sincOk: 'Progress saved', ganas: 'Account created! +', err_email: 'That email is not valid', err_clave: 'Password needs at least 6 characters', azar: 'Random name', err_nombre: 'Enter your name', err_existe: 'That email already has an account. Use “I already have an account”.', err_cred: 'Wrong email or password', err_bloq: 'Too many attempts. Wait 15 minutes.', err_red: 'Cannot reach the server. Try again.', err_vinc: 'This profile already has another account', reemplaza: 'This device has progress without an account. Logging in will replace it with your account’s. Continue?', pais_t: 'Country' }
};
const tr = (k) => TX[idiomaActual()][k] || TX.en[k] || k;

function selectorPais(valor) {
  const lista = PAISES.map((c) => [c, nombrePais(c)]).sort((a, b) => a[1].localeCompare(b[1], idiomaActual()));
  return `<select id="cu-pais"><option value="">${tr('elige')}</option>${lista.map(([c, n]) => `<option value="${c}" ${c === valor ? 'selected' : ''}>${bandera(c)} ${esc(n)}</option>`).join('')}</select>`;
}
const tieneProgreso = (perfil) => perfil.d.stats.carreras > 0 || Object.keys(perfil.d.poseidos).length > 0;

// Navegador interno de Instagram / Facebook / TikTok: no comparte datos con Safari o Chrome (el perfil se pierde) y no deja jugar bien.
// No se puede forzar a que abra el navegador normal; se avisa en el menú y en Android se ofrece un botón que abre Chrome.
export function avisoNavegadorInterno() {
  const ua = navigator.userAgent || '';
  const interno = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Snapchat/i.test(ua);
  if (!interno) return;
  try { if (sessionStorage.getItem('iab-cerrado')) return; } catch (e) {}
  const es = idiomaActual() === 'es', android = /Android/i.test(ua);
  const st = document.createElement('style');
  st.textContent = '#aviso-iab{position:fixed;left:8px;right:8px;bottom:8px;z-index:9998;background:rgba(18,12,40,.96);border:2px solid #ffd23f;border-radius:12px;padding:10px 12px;color:#fff;font:600 13px/1.35 system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 4px 24px #000a}' +
    'body:not(.menu-activo) #aviso-iab{display:none}#aviso-iab b{color:#ffd23f}#aviso-iab .iab-t{flex:1}#aviso-iab a,#aviso-iab button{font:800 12px system-ui,sans-serif;border:0;border-radius:8px;padding:8px 10px;white-space:nowrap}' +
    '#aviso-iab a{background:#ffd23f;color:#111;text-decoration:none}#aviso-iab button{background:#ffffff22;color:#fff}';
  document.head.appendChild(st);
  const caja = document.createElement('div'); caja.id = 'aviso-iab';
  const txt = es
    ? (android ? '📲 Estás en el navegador de la app. <b>Ábrelo en Chrome</b> para jugar mejor y no perder tu progreso.' : '📲 Estás en el navegador de la app. Toca <b>⋯</b> (arriba a la derecha) y elige <b>«Abrir en el navegador»</b> para jugar mejor y no perder tu progreso.')
    : (android ? '📲 You are inside the app’s browser. <b>Open it in Chrome</b> for a better game and to keep your progress.' : '📲 You are inside the app’s browser. Tap <b>⋯</b> (top right) and choose <b>“Open in browser”</b> for a better game and to keep your progress.');
  const url = location.host + location.pathname + location.search;
  const abrir = android ? `<a href="intent://${url}#Intent;scheme=https;package=com.android.chrome;end">${es ? 'ABRIR' : 'OPEN'}</a>` : '';
  caja.innerHTML = `<div class="iab-t">${txt}</div>${abrir}<button type="button" aria-label="close">✕</button>`;
  caja.querySelector('button').onclick = () => { caja.remove(); try { sessionStorage.setItem('iab-cerrado', '1'); } catch (e) {} };
  document.body.appendChild(caja);
}

// Icono de ayuda para pantalla completa (solo móvil). En iPhone hay que instalar el juego en la pantalla de inicio; en Android se intenta solo.
export function avisoPantallaCompleta() {
  if (!document.body.classList.contains('tactil')) return;
  const standalone = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches; if (standalone) return;
  const btn = document.createElement('button'); btn.id = 'b-pc'; btn.type = 'button'; btn.textContent = '⛶'; btn.setAttribute('aria-label', 'Fullscreen'); document.body.appendChild(btn);
  const caja = document.createElement('div'); caja.id = 'ayuda-pc'; caja.className = 'oculto'; document.body.appendChild(caja);
  const pintar = () => { const es = idiomaActual() === 'es';
    caja.innerHTML = '<div class="cu-caja"><h2 class="it">' + (es ? '⛶ PANTALLA COMPLETA' : '⛶ FULL SCREEN') + '</h2>' +
      '<p><b>iPhone / iPad (Safari)</b><br>' + (es ? '1. Toca el icono de la izquierda de la barra de direcciones (o los tres puntos ⋯ si los ves)<br>2. Elige «Compartir» ⬆ (baja en la lista si no lo ves)<br>3. Pulsa «Añadir a pantalla de inicio» y luego «Añadir»<br>4. Abre SIDEWAYS desde ese icono nuevo: sale sin barras.' : '1. Tap the icon at the left of the address bar (or the ⋯ dots if you see them)<br>2. Choose “Share” ⬆ (scroll down the list if needed)<br>3. Tap “Add to Home Screen”, then “Add”<br>4. Open SIDEWAYS from the new icon: no browser bars.') + '</p>' +
      '<p><b>Android</b><br>' + (es ? 'Se pone sola al tocar la pantalla. Si no, menú ⋮ de Chrome → «Instalar app».' : 'It switches by itself on your first tap. If not, Chrome menu ⋮ → “Install app”.') + '</p>' +
      '<button class="cu-grande" data-pc="cerrar">OK</button></div>'; };
  btn.onclick = () => { pintar(); caja.classList.remove('oculto'); };
  caja.addEventListener('click', (e) => { if (e.target.closest('[data-pc]') || e.target === caja) caja.classList.add('oculto'); });
}

export function crearCuenta(perfil, { alCambiarIdioma = () => {}, toast = () => {} } = {}) {
  let modo = 'nuevo', extra = false, bloqueado = false;
  const raiz = document.createElement('div'); raiz.id = 'bienvenida'; raiz.className = 'oculto'; document.body.appendChild(raiz);
  const msg = (t) => { const e = $('cu-msg'); if (e) e.textContent = t || ''; };

  function pintarBienvenida() {
    const idio = `<div class="cu-idioma"><button data-cu="idioma-es" class="${idiomaActual() === 'es' ? 'on' : ''}">ES</button><button data-cu="idioma-en" class="${idiomaActual() === 'en' ? 'on' : ''}">EN</button></div>`;
    if (modo === 'entrar') {
      raiz.innerHTML = `<div class="cu-caja">${idio}<div class="cu-logo it">SIDE<b>WAYS</b></div><h2 class="it">${tr('entrarTit')}</h2><p>${tr('entrarSub')}</p>
        <input id="cu-email" type="email" autocomplete="email" inputmode="email" placeholder="${tr('correo')}">
        <input id="cu-clave" type="password" autocomplete="current-password" placeholder="${tr('clave')}">
        <div id="cu-msg" class="cu-msg"></div>
        <button class="cu-grande" data-cu="entrar">${tr('entrar')}</button><button class="cu-link" data-cu="a-nuevo">${tr('atras')}</button></div>`;
    } else {
      raiz.innerHTML = `<div class="cu-caja">${idio}<div class="cu-logo it">SIDE<b>WAYS</b></div><h2 class="it">${tr('hola')}</h2><p>${tr('sub')}</p>
        <input id="cu-nombre" maxlength="14" autocomplete="nickname" placeholder="${tr('nombre')}" value="${esc(perfil.d.nombre)}">
        <button class="cu-link" data-cu="azar">🎲 ${tr('azar')}</button>
        ${selectorPais(perfil.d.pais || paisDelNavegador())}
        <button class="cu-link" data-cu="extra">${extra ? '▾' : '▸'} ${tr('premio')} <b>${RECOMPENSA_CUENTA}</b> ${tr('premio2')}</button>
        ${extra ? `<input id="cu-email" type="email" autocomplete="email" inputmode="email" placeholder="${tr('correo')}"><input id="cu-clave" type="password" autocomplete="new-password" placeholder="${tr('clave')}">` : ''}
        <div id="cu-msg" class="cu-msg"></div>
        <button class="cu-grande" data-cu="empezar">${extra ? tr('crear') : tr('empezar')}</button><button class="cu-link" data-cu="a-entrar">${tr('ya')}</button></div>`;
    }
  }
  const guardarTemp = () => { const n = $('cu-nombre'), p = $('cu-pais'); if (n) perfil.d.nombre = n.value.slice(0, 14); if (p) perfil.d.pais = p.value; };

  function abrirBienvenida() { modo = 'nuevo'; extra = false; pintarBienvenida(); raiz.classList.remove('oculto'); }
  function cerrarBienvenida() { perfil.d.bienvenida = true; perfil.guardar(); raiz.classList.add('oculto'); }

  async function registrar(nombre, pais) {
    const email = ($('cu-email')?.value || '').trim(), clave = $('cu-clave')?.value || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg(tr('err_email')); return false; }
    if (clave.length < 6) { msg(tr('err_clave')); return false; }
    const r = await online.registrarCuenta(perfil, email, clave);
    if (!r.ok) { msg(r.estado === 409 ? (r.motivo === 'vinculada' ? tr('err_vinc') : tr('err_existe')) : tr('err_red')); return false; }
    perfil.d.email = email.toLowerCase();
    if (r.recompensa && !perfil.d.recompensaCuenta) { perfil.d.recompensaCuenta = true; perfil.d.monedas += RECOMPENSA_CUENTA; toast('🎁 ' + tr('ganas') + RECOMPENSA_CUENTA + ' <i class="mon"></i>', 4200); }
    perfil.guardar(); return true;
  }
  async function entrar() {
    const email = ($('cu-email')?.value || '').trim(), clave = $('cu-clave')?.value || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg(tr('err_email')); return; }
    if (!clave) { msg(tr('err_clave')); return; }
    if (tieneProgreso(perfil) && !confirm(tr('reemplaza'))) return;
    const r = await online.entrarCuenta(email, clave);
    if (!r.ok) { msg(r.estado === 401 ? tr('err_cred') : r.estado === 429 ? tr('err_bloq') : tr('err_red')); return; }
    const d = perfil.completar({ ...(r.perfil || {}) }); d.id = r.id; d.secreto = r.secreto; d.email = email.toLowerCase(); d.bienvenida = true; d.recompensaCuenta = true;
    if (!d.v) d.v = 1;
    perfil.d = d; perfil.guardar(); location.reload();
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-cu]'); if (!b || bloqueado) return;
    const a = b.dataset.cu;
    if (a === 'idioma-es' || a === 'idioma-en') { guardarTemp(); const l = a.slice(-2); perfil.ponerIdioma(l); ponerIdioma(l); alCambiarIdioma(); pintarBienvenida(); return; }
    if (a === 'azar') { $('cu-nombre').value = perfil.nombreAzar(); return; }
    if (a === 'extra') { guardarTemp(); extra = !extra; pintarBienvenida(); return; }
    if (a === 'a-entrar') { guardarTemp(); modo = 'entrar'; pintarBienvenida(); return; }
    if (a === 'a-nuevo') { modo = 'nuevo'; pintarBienvenida(); return; }
    if (a === 'empezar') {
      const nombre = ($('cu-nombre').value || '').trim();
      if (!nombre) { msg(tr('err_nombre')); return; }
      guardarTemp(); perfil.ponerNombre(nombre); perfil.d.pais = $('cu-pais').value;
      bloqueado = true; b.disabled = true;
      const ok = extra ? await registrar() : true; bloqueado = false; b.disabled = false;
      if (ok) cerrarBienvenida(); return;
    }
    if (a === 'entrar') { bloqueado = true; b.disabled = true; await entrar(); bloqueado = false; b.disabled = false; return; }
    // pestaña PERFIL
    if (a === 'p-crear') { const n = perfil.d.nombre; if (!n) { msg(tr('err_nombre')); return; } bloqueado = true; b.disabled = true; const ok = await registrar(); bloqueado = false; b.disabled = false; if (ok) pintarPerfilCuenta(); return; }
    if (a === 'p-entrar') { bloqueado = true; b.disabled = true; await entrar(); bloqueado = false; b.disabled = false; return; }
    if (a === 'p-sync') { const r = await online.guardarCuenta(perfil); toast(r.ok ? '✓ ' + tr('sincOk') : tr('err_red')); return; }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'cu-pais-perfil') { perfil.d.pais = e.target.value; perfil.guardar(); } });

  // selector de país (arriba en la pestaña PERFIL; la pinta ui.js)
  function htmlPaisPerfil() {
    const d = perfil.d;
    return `<select id="cu-pais-perfil" class="cu-sel"><option value="">${tr('pais')}: ${tr('elige')}</option>${PAISES.map((c) => [c, nombrePais(c)]).sort((a, b) => a[1].localeCompare(b[1], idiomaActual())).map(([c, n]) => `<option value="${c}" ${c === d.pais ? 'selected' : ''}>${bandera(c)} ${esc(n)}</option>`).join('')}</select>`;
  }

  // sección CUENTA dentro de la pestaña PERFIL (la pinta ui.js)
  function htmlCuentaPerfil() {
    const d = perfil.d;
    if (d.email) return `<h3 class="it">${tr('cuenta')}</h3><div class="cu-ok">✅ ${tr('vinculada')}<br><b>${esc(d.email)}</b><br><small>${tr('sincro')}</small></div><div class="fila-bk"><button data-cu="p-sync">☁ ${tr('sincAhora')}</button></div>`;
    return `<h3 class="it">${tr('cuenta')}</h3><p class="hint">${tr('cuentaTxt')} <b>🎁 +${RECOMPENSA_CUENTA} <i class="mon"></i></b></p>
      <input id="cu-email" class="cu-sel" type="email" autocomplete="email" inputmode="email" placeholder="${tr('correo')}"><input id="cu-clave" class="cu-sel" type="password" autocomplete="new-password" placeholder="${tr('clave')}">
      <div id="cu-msg" class="cu-msg"></div><div class="fila-bk"><button data-cu="p-crear">${tr('crear')}</button><button data-cu="p-entrar">${tr('ya')}</button></div>`;
  }
  function pintarPerfilCuenta() { const c = $('cuenta-perfil'); if (c) c.innerHTML = htmlCuentaPerfil(); }

  // guardado automático en la cuenta (con retraso para no mandar cada cambio)
  let h = 0;
  perfil.alCambiar(() => { if (!perfil.d.email) return; clearTimeout(h); h = setTimeout(() => { online.guardarCuenta(perfil); }, 4000); });

  return { abrirBienvenida, htmlCuentaPerfil, htmlPaisPerfil, debeBienvenida: () => !perfil.d.bienvenida && !perfil.d.email && (perfil.d.nombreAuto || !perfil.d.nombre) };   // el juego ya pone un nombre al azar al empezar; se pregunta tras la primera carrera
}
