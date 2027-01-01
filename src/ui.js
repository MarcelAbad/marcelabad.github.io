// Interfaz de los menús: barra superior, garaje, tienda, ranking, perfil y pantalla final.
import { t, idiomaActual, nombreDe, ponerIdioma, aplicar, regla as reglaTxt } from './i18n.js';
import { CATEGORIAS, EQUIPO_DEF, POR_ID, clave, delCat, ofertaDelDia, tituloDe } from './catalogo.js';
import { LOGROS, progresoNivel, diaDe } from './perfil.js';
import * as online from './online.js';
import * as sonido from './sonido.js';
import { banderaImg as bandera } from './cuenta.js';
import { URL_JUEGO, crearCircuitoDelDia } from './config.js';
import { reglaDelDia } from './reglas.js';
import { semillaDeHoy } from './track.js';
import { cargarFantasmas, ponerFantasma, quitarFantasma, activos, ponerActivos, apagarYo, codigoDe, leerCodigo, simularTrayectoria, codificar } from './fantasma.js';
import { decodificar as decodRep } from './replay.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
export const fmtTiempo = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return (m ? m + ':' + (r < 10 ? '0' : '') : '') + r.toFixed(3); };
export const fechaDe = (semilla) => { const d = String(semilla); return d.slice(6, 8) + '/' + d.slice(4, 6) + '/' + d.slice(0, 4); };
const ICONO_TAB = { carrera: '🏁', garaje: '🔧', tienda: '🛒', ranking: '🏆', amigos: '👥', perfil: '👤', mapas: '🗺️' };
const TABS = [['carrera', 'race'], ['garaje', 'garage'], ['ranking', 'ranking'], ['mapas', 'maps'], ['amigos', 'friends'], ['perfil', 'profile']];
const GLIFO = { brillante: '✦', mate: '▬', metalico: '◈', doble: '▌▐', ninguna: '∅', lateral: '▬▬', completa: '█', clasico: '⌐', ninguno: '∅', ducktail: '⎺', gt: '⎴', perla: '◉', cromado: '⬤', llamas: '🔥', rayo: '⚡', velocidad: '≋', damero: '🏁', tribal: '☬', garras: '𝍖', estrellas: '★', rally: '🚗', cupe: '🏎️', pickup: '🛻', buggy: '🚙', muscle: '🚘', missile: '🚀', f1: '🏎️', skyline: '🚘', clasica: '✱', deportiva: '✺', turbina: '✷', malla: '⌗', tuerca: '⬢', disco: '◍' };

const avatarDe = (a, def = '🏎️') => POR_ID[clave('avatar', a)]?.valor || (a && String(a).length <= 4 ? esc(a) : def);

const fondoMuestra = (x) => x.id === 'baston' ? 'repeating-linear-gradient(135deg,#d4141c 0 7px,#fff 7px 14px)' : x.estilo === 'arcoiris' ? 'conic-gradient(#ff3b3b,#ffd23f,#3bff8a,#35d0ff,#a855ff,#ff4fd8,#ff3b3b)' : hex(x.valor);
export function crearUI(ctx) {
  const { perfil, semilla } = ctx;
  let amigosDatos = ctx.demoAmigos || {}, tab = 'carrera', cat = 'pintura', sel = null, confirmando = null, rankDatos = ctx.demoRanking ? ctx.demoRanking.hoy : null, histDatos = ctx.demoRanking ? ctx.demoRanking.hist : null, rkVista = 'hoy', rankCargando = false, backupTxt = '', ui = {};
  ui.previa = null; ui.previas = {};   // previas: todo lo que estás probando sin tenerlo (varias piezas a la vez)

  // ---------- amistades (con solicitud) y perfil público ----------
  let social = { recibidas: [], enviadas: [], amigos: [] }, socialOk = false, subido = '';
  async function cargarSocial() {
    if (ctx.demo || !online.hayServidor()) return;
    const r = await online.amistades(perfil); if (!r.ok) return;
    const antes = social.recibidas.length;
    social = { recibidas: r.recibidas || [], enviadas: r.enviadas || [], amigos: r.amigos || [] }; socialOk = true;
    let cambio = false; for (const id of social.amigos) if (!perfil.d.amigos.some((a) => a.id === id)) { perfil.d.amigos.push({ id, nombre: '' }); cambio = true; }
    if (cambio) { perfil.guardar(); cargarAmigos(); }
    if (social.recibidas.length > antes && antes !== -1 && socialPrimera) toast(t('fr_req_toast'), 3500);
    socialPrimera = true; pintarNav(); if (tab === 'amigos' || tab === 'jugador') pintar();
  }
  let socialPrimera = false;
  const resumenPropio = () => { const s = perfil.d.stats, p = progresoNivel(perfil.d.xp); return { nivel: p.nivel, carreras: s.carreras, dias: s.diasJugados, racha: perfil.racha(semilla), mejorRacha: s.mejorRacha, km: s.km, derrapeSeg: s.derrapeSeg }; };
  function subirPerfil() {
    if (ctx.demo || !online.hayServidor()) return;
    const r = resumenPropio(), clv = JSON.stringify([r, perfil.d.equipo, perfil.d.numero, perfil.d.nombre, perfil.d.pais]); if (clv === subido) return; subido = clv;
    online.subirPerfil(perfil, r).then((x) => { if (!x || !x.ok) subido = ''; });
  }
  let hSubir = 0; perfil.alCambiar(() => { clearTimeout(hSubir); hSubir = setTimeout(subirPerfil, 5000); });
  setTimeout(() => { subirPerfil(); cargarSocial(); }, 2500);
  setInterval(() => { if (!document.hidden && ctx.estado() === 'menu') cargarSocial(); }, 45000);

  // ---------- helpers ----------
  const equipado = (c) => perfil.d.equipo[c];
  const muestra = (x, vista) => {
    const mini = ctx.miniatura && ctx.miniatura(x.cat, x.id);
    if (mini) return mini;
    if (vista === 'color') return `<i class="sw" style="background:${fondoMuestra(x)}"></i>`;
    if (vista === 'emoji') return `<span class="em">${x.valor}</span>`;
    if (x.valor === 'papanoel') return '<span class="em">🎅</span>';
    if (x.valor === 'navidad') return '<span class="em">🎄</span>';
    return `<span class="gl">${GLIFO[x.valor] || '•'}</span>`;
  };
  function toast(msg, ms = 2400) {
    const el = $('toast'); el.innerHTML = msg; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), ms);
  }
  const MON = '<i class="mon"></i>';
  const monedaTxt = (n) => MON + ' ' + Math.floor(n).toLocaleString(idiomaActual() === 'es' ? 'es-ES' : 'en-US');

  // ---------- puntos rojos (avisos) ----------
  const recordLocal = (s) => { try { return Number(localStorage.getItem('mejor-' + s)) || 0; } catch (e) { return 0; } };
  const mapaJugado = (s) => recordLocal(s) > 0 || (perfil.d.dias[s]?.n || 0) > 0;
  const PUNTO = '<i class="pto pt-d"></i>';
  function puntoDe(id) {
    if (ctx.demo) return '';
    try {
      if (id === 'mapas') return diasMapas().some((s) => !mapaJugado(s)) ? PUNTO : '';                    // algún mapa sin jugar
      if (id === 'garaje') { const of = ofertaDelDia(semilla); return !perfil.tiene(of.objeto.cat, of.objeto.id) && perfil.d.ofertaVista !== semilla ? PUNTO : ''; }   // oferta del día sin mirar
    } catch (e) {}
    return '';
  }

  // ---------- barra superior ----------
  function pintarNav() {
    const p = progresoNivel(perfil.d.xp);
    $('tabs').innerHTML = TABS.map(([id, k]) => `<button data-tab="${id}" class="${tab === id || (tab === 'micoche' && id === 'perfil') || (tab === 'jugador' && id === jugadorVuelta) ? 'on' : ''}"><span class="ic">${ICONO_TAB[id]}</span><span class="tx">${t(k)}</span>${id === 'amigos' && social.recibidas.length ? `<i class="pto">${social.recibidas.length}</i>` : ''}${puntoDe(id)}</button>`).join('');
    $('cartera').innerHTML = `<span class="coin">${monedaTxt(perfil.d.monedas)}</span><span class="niv" title="${p.dentro} / ${p.total} XP"><b>${t('level')} ${p.nivel}</b><i><u style="width:${Math.round(p.frac * 100)}%"></u></i></span>`;
  }

  // ---------- pantalla RACE (menú principal) ----------
  function pintarCarrera() {
    const racha = perfil.racha(semilla), hecho = perfil.hechoHoy(semilla);
    $('m-racha').innerHTML = racha > 0
      ? `<span class="fuego">🔥 ${racha}</span> ${t('streak')} · ${hecho ? '✅ ' + t('daily_done') : '🎁 ' + t('daily_ready')}`
      : `<span class="fuego">🔥</span> ${t('streak_none')} · 🎁 ${t('daily_ready')}`;
  }

  // ---------- GARAJE (garaje y tienda en una sola pantalla) ----------
  // todos los apartados a la vista, con dibujo y nombre corto: en una fila que se desliza la gente no sabía qué había
  const APARTADOS = { coche: ['🚗', 'Coche', 'Car'], pintura: ['🎨', 'Pintura', 'Paint'], acabado: ['✨', 'Acabado', 'Finish'], estiloFranja: ['🏁', 'Pegatinas', 'Decals'], franja: ['🖌️', 'Color peg.', 'Decal col.'], rines: ['🛞', 'Llantas', 'Rims'], llantas: ['🔘', 'Color llanta', 'Rim color'],
    aleron: ['🪽', 'Alerón', 'Spoiler'], humo: ['💨', 'Humo', 'Smoke'], llama: ['🔥', 'Llama', 'Flame'], neon: ['💡', 'Neón', 'Neon'], gorro: ['🎅', 'Gorro', 'Hat'], luces: ['🎄', 'Luces', 'Lights'], avatar: ['😎', 'Avatar', 'Avatar'] };
  function chipsCategoria() {
    return `<div class="cats apartados">${CATEGORIAS.map(c => { const a = APARTADOS[c.id]; return `<button data-cat="${c.id}" class="${cat === c.id ? 'on' : ''}"><i>${a ? a[0] : '•'}</i><span>${esc(a ? a[idiomaActual() === 'es' ? 1 : 2] : nombreDe(c.n))}</span></button>`; }).join('')}</div>`;
  }
  function pintarGaraje() {
    const c = CATEGORIAS.find(x => x.id === cat), items = delCat(cat);
    const of = ofertaDelDia(semilla), ox = of.objeto, oMio = perfil.tiene(ox.cat, ox.id);
    if (!ctx.demo && perfil.d.ofertaVista !== semilla) { perfil.d.ofertaVista = semilla; perfil.guardar(); pintarNav(); }   // ya vio la oferta de hoy: se quita el punto rojo
    const tarjetas = items.map(x => {
      const mio = perfil.tiene(x.cat, x.id), eq = equipado(x.cat) === x.id, bloq = perfil.nivel < x.nivel;
      const reqEx = x.exclusivo ? (() => { const pr = x.exclusivo.prog(perfil.d); return `🔒 ${esc(nombreDe(x.exclusivo.req))} (${Math.min(pr[0], pr[1])}/${pr[1]})`; })() : '';
      const estado = eq ? `<em class="ok">✓ ${t('equipped')}</em>` : mio ? `<em class="ok2">${t('owned')}</em>` : x.exclusivo ? `<em class="cand">${reqEx}</em>` : bloq ? `<em class="cand">🔒 ${t('locked_lv')} ${x.nivel}</em>` : `<em class="${perfil.d.monedas >= precioDe(x) ? '' : 'cand'}">${MON} ${precioDe(x)}</em>`;
      const puesto = sel && sel.cat === x.cat && sel.id === x.id;
      return `<button class="card ${puesto ? 'sel' : ''} ${eq ? 'eq' : ''} ${mio ? '' : 'lock'}" data-garaje="${x.id}">${muestra(x, c.vista)}<b>${esc(nombreDe(x.n))}</b>${estado}</button>`;
    }).join('');
    const oferta = oMio ? '' : `<button class="oferta" data-oferta="1"><span class="etq">${t('offer')} · ${t('off')}</span>${muestra(ox, CATEGORIAS.find(q => q.id === ox.cat).vista)}<b>${esc(nombreDe(ox.n))}</b><em><s>${MON} ${ox.precio}</s> ${MON} ${of.precio}</em></button>`;
    $('pantalla').innerHTML = `<h2 class="it tit-garaje">${t('garage')}</h2>${chipsCategoria()}<h3 class="it apartado">${esc(nombreDe(c.n))}</h3>${cat === 'franja' && (ui.previas.estiloFranja || equipado('estiloFranja')) === 'ninguna' ? `<p class="aviso-franja">⚠️ ${t('decal_none')} <button data-cat="estiloFranja">${t('decal_pick')}</button></p>` : ''}
      <div class="grid">${tarjetas}</div>${oferta}
      <div class="fila-num"><label>${t('number')}</label><input id="in-numero" inputmode="numeric" maxlength="2" value="${esc(perfil.d.numero)}"></div><div id="compra"></div>`;
    pintarCompra();
  }
  function precioDe(x) { const of = ofertaDelDia(semilla); return of.objeto.cat === x.cat && of.objeto.id === x.id ? of.precio : x.precio; }
  function pintarCompra() {
    const el = $('compra'); if (!el) return;
    if (!sel) { el.classList.remove('on'); el.innerHTML = ''; return; }
    const x = POR_ID[clave(sel.cat, sel.id)], pr = precioDe(x), mio = perfil.tiene(x.cat, x.id);
    let btn;
    if (mio) btn = `<button class="comprar" data-accion="equipar">${equipado(x.cat) === x.id ? '✓ ' + t('equipped') : t('equip')}</button>`;
    else if (x.exclusivo) { const p2 = x.exclusivo.prog(perfil.d); btn = `<button class="comprar off" disabled>🔒 ${esc(nombreDe(x.exclusivo.req))} · ${Math.min(p2[0], p2[1])}/${p2[1]}</button>`; }
    else if (perfil.nivel < x.nivel) btn = `<button class="comprar off" disabled>🔒 ${t('locked_lv')} ${x.nivel}</button>`;
    else if (perfil.d.monedas < pr) btn = `<button class="comprar off" disabled>${t('not_enough')}</button>`;
    else btn = `<button class="comprar ${confirmando === sel.cat + sel.id ? 'conf' : ''}" data-accion="comprar">${confirmando === sel.cat + sel.id ? t('tap_again') : t('buy') + ' · ' + MON + ' ' + pr}</button>`;
    el.classList.add('on'); el.innerHTML = `<div class="nom">${esc(nombreDe(x.n))}</div>${btn}`;
  }

  // ---------- RANKING ----------
  async function cargarHistorico() {
    if (ctx.demo || !online.hayServidor() || histDatos) return;
    histDatos = await online.historico(50); if (tab === 'ranking') pintar();
  }
  // evento de regalos: el botón está el día del evento y el siguiente (para ver cómo quedó)
  const EVENTO = 20261224, hayEvento = () => semilla === EVENTO || semilla === EVENTO + 1;
  let regDatos = null;
  async function cargarRegalos() { regDatos = null; if (tab === 'ranking') pintar(); regDatos = await online.regalos(EVENTO, perfil.d.id); if (tab === 'ranking') pintar(); }
  function pintarRegalos() {
    const mios = perfil.d.regalosNav || 0;
    const pct = mios >= 500 ? 100 : mios >= 100 ? 50 + (mios - 100) / 400 * 50 : mios / 100 * 50;   // la barra reparte: 0-100 la primera mitad, 100-500 la segunda
    const tarjeta = (min, img, nombre) => { const ok = mios >= min; return `<div class="gf-premio ${ok ? 'ok' : ''} ${min === 500 ? 'gordo' : ''}"><img src="./icons/premio-${img}.jpg" alt=""><b>${nombre}</b><span>🎁 ${min}</span><em>${ok ? '✓ ' + t('gf_got') : (min - mios) + ' ' + t('gf_left')}</em></div>`; };
    const premios = `<div class="gf-yo"><b>🎁 ${mios}</b><small>${t('gf_have')}</small></div><div class="gf-barra"><i style="width:${pct}%"></i><u style="left:50%"></u></div><div class="gf-escala"><span>0</span><span>100</span><span>500</span></div>
      <div class="gf-premios">${tarjeta(1, 'caramelo', t('gf_n1'))}${tarjeta(100, 'luces', t('gf_n2'))}${tarjeta(500, 'turbo', t('gf_n3'))}</div><p class="hint">${t('gf_hint')}<br>${t('gf_until')}</p>`;
    if (!regDatos) return premios + `<p class="hint">${t('rk_loading')}</p>`;
    if (!regDatos.ok) return premios + `<p class="hint">${t('rk_error')}</p>`;
    const fila = (f, yo) => `<div class="fila rk ${yo ? 'yo' : ''} ${f.rango <= 3 ? 'p' + f.rango : ''}"><button class="rk-ver" ${yo ? '' : `data-jugador="${f.id}"`}><span class="pos">${MEDALLA[f.rango - 1] || f.rango}</span><span class="av">${f.avatar ? avatarDe(f.avatar) : ''}</span><span class="nm">${bandera(f.pais)}<i>${esc(f.nombre)}</i></span><b>🎁 ${f.total}</b></button><span class="gh-vacio"></span></div>`;
    const filas = regDatos.top.map((f) => fila(f, f.id === perfil.d.id)).join('');
    const yo = regDatos.yo && !regDatos.top.some((f) => f.id === perfil.d.id) ? fila({ ...regDatos.yo, nombre: t('rk_you') }, true) : '';
    return premios + `<p class="hint">${regDatos.jugadores} ${t('players')} · 🎁 ${regDatos.regalos}</p><div class="lista">${filas || '<p class="hint">—</p>'}${yo}</div>`;
  }
  async function cargarRanking() {
    if (ctx.demo) return;
    if (!online.hayServidor() || rankCargando) return;
    rankCargando = true; rankDatos = null; if (tab === 'ranking') pintar();
    rankDatos = await online.top(semilla, 50, perfil.d.id); rankCargando = false; if (tab === 'ranking') pintar();
  }
  const MEDALLA = ['🥇', '🥈', '🥉'];
  function pintarHistorico() {
    const yoId = perfil.d.id;
    if (!ctx.demo && !online.hayServidor()) return `<p class="hint">${t('rk_offline')}</p>`;
    if (!histDatos) return `<p class="hint">${t('rk_loading')}</p>`;
    if (!histDatos.ok) return `<p class="hint">${t('rk_error')}</p>`;
    const filas = histDatos.top.map((f) => `<div class="fila hist ${f.id === yoId ? 'yo' : ''}"><span class="pos">${MEDALLA[f.rango - 1] || f.rango}</span><span class="av">${avatarDe(f.avatar)}</span><span class="nm">${esc(f.nombre)}</span><span class="cifra"><b>${f.victorias}</b><small>${t('rk_wins')}</small></span><span class="cifra"><b>${f.podios}</b><small>${t('rk_podiums')}</small></span><span class="cifra"><b>${f.dias}</b><small>${t('rk_days')}</small></span></div>`).join('');
    return `<p class="hint">${t('rk_hist_hint')}</p><div class="lista">${filas || '<p class="hint">—</p>'}</div>`;
  }
  // ---------- menús visuales: escenario 3D, fotos de coches y repintado sin perder lo escrito ----------
  const es = () => idiomaActual() === 'es';
  const VITRINA = ['ranking', 'mapas', 'amigos', 'perfil', 'jugador'];
  const equipos = {}, fichas = {}, fotos = {};   // coche de cada jugador (se pide al servidor una vez), su ficha y la foto exacta
  let hojaAmigos = '', ajustesAbierto = false, logroSel = null, colaFotos = Promise.resolve(), ultimaPantalla = '';
  const miEquipo = () => ({ ...perfil.d.equipo, numero: perfil.d.numero });
  const escenario3D = (spec) => { if (ctx.escenario) ctx.escenario.poner(ctx.estado() === 'menu' ? spec : null); };
  const pedidos = {};
  // solo en el ordenador (localhost) y con ?amigofalso: un amigo inventado para ver cómo queda la pantalla. No se guarda ni se envía.
  const FALSO = location.hostname === 'localhost' && new URLSearchParams(location.search).has('amigofalso') ? { id: 'falso', nombre: 'Amigo de prueba', pais: 'ES', tiempo: 29.874, rango: null } : null;
  if (FALSO) { equipos.falso = { coche: 'muscle', pintura: 'rojo', numero: '7' }; fichas.falso = { ok: true, nombre: FALSO.nombre, pais: 'ES', equipo: equipos.falso, resumen: { nivel: 6, carreras: 84, dias: 11, racha: 4, mejorRacha: 9, km: 112, derrapeSeg: 1500 } }; }
  function pedirFicha(id) {
    if (id === perfil.d.id || (FALSO && id === 'falso')) return Promise.resolve();
    if (ctx.demo || !online.hayServidor()) { equipos[id] = null; return Promise.resolve(); }
    return pedidos[id] || (pedidos[id] = online.jugador(id).then((r) => { fichas[id] = r.ok ? r : null; equipos[id] = r.ok ? r.equipo || null : null; if (!r.ok) delete pedidos[id]; }));
  }
  const equipoDe = (id) => id === perfil.d.id ? miEquipo() : equipos[id];   // undefined = aún no ha llegado
  const miniCoche = (e) => {
    const c = POR_ID[clave('coche', e?.coche)] ? e.coche : EQUIPO_DEF.coche, pt = POR_ID[clave('pintura', e?.pintura)] ? e.pintura : EQUIPO_DEF.pintura, base = `miniaturas/pintura-${pt}.jpg`;
    return c === 'rally' ? base : `miniaturas/${c}/pintura-${pt}.jpg`;
  };
  const fotoMini = (id, clase = 'vt-foto') => `<img class="${clase}" data-coche="${esc(id)}" alt="" src="${miniCoche(equipoDe(id))}">`;
  function completarFotos(ids) {   // cambia la foto genérica por la del coche de cada uno según llegan, sin repintar la pantalla
    ids.forEach((id) => pedirFicha(id).then(() => document.querySelectorAll(`#pantalla img[data-coche="${id}"]`).forEach((im) => { im.src = miniCoche(equipoDe(id)); })));
  }
  function fotoExacta(id) {   // una foto cada vez, dejando respirar al navegador
    const e = equipoDe(id); if (e === undefined || !ctx.escenario) return; const k = JSON.stringify(e);
    const poner = () => document.querySelectorAll(`#pantalla img[data-exacta="${id}"]`).forEach((im) => { im.src = fotos[k]; });
    if (fotos[k]) { poner(); return; }
    colaFotos = colaFotos.then(() => new Promise((ok) => setTimeout(() => { try { if (!fotos[k] && ctx.estado() === 'menu') fotos[k] = ctx.escenario.foto(e); if (fotos[k]) poner(); } catch (x) {} ok(); }, 60)));
  }
  function html(h) {   // repinta conservando lo escrito y el desplazamiento
    const el = $('pantalla'), marca = tab + '|' + (mapaSel || '') + '|' + rkVista;
    const igual = marca === ultimaPantalla; ultimaPantalla = marca;
    const txt = {}, sc = [];
    if (igual) { el.querySelectorAll('#in-amigo,#in-gh,#in-codigo').forEach((i) => { txt[i.id] = i.value; }); el.querySelectorAll('.vt-scroll').forEach((s) => sc.push([s.scrollLeft, s.scrollTop])); }
    const foco = igual && document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
    el.innerHTML = `<div class="vt">${h}</div>`; el.scrollTop = 0;
    for (const id in txt) if ($(id) && txt[id]) $(id).value = txt[id];
    el.querySelectorAll('.vt-scroll').forEach((s, i) => { if (sc[i]) { s.scrollLeft = sc[i][0]; s.scrollTop = sc[i][1]; } });
    if (foco && $(foco)) $(foco).focus();
  }
  document.addEventListener('wheel', (e) => { const s = e.target.closest && e.target.closest('.vt-ruta,.vt-carnets,.vt-logros'); if (s) s.scrollLeft += e.deltaY; }, { passive: true });
  function clicVitrina(b) {
    if (FALSO && (b.dataset.otro === 'falso' || b.dataset.ghonline === 'falso')) { toast(es() ? 'Es un amigo de prueba' : 'This is a test friend'); return true; }
    if (b.dataset.vt === 'anadir') { const c = $('pantalla').querySelector('.vt-carnets'); if (c) c.scrollTo({ left: 1e5, behavior: 'smooth' }); return true; }
    if (b.dataset.vt === 'peticiones') { const c = $('pantalla').querySelector('.vt-carnets'); if (!social.recibidas.length) toast(es() ? 'No tienes solicitudes' : 'No requests right now'); else if (c) c.scrollTo({ left: 0, behavior: 'smooth' }); return true; }
    if (b.dataset.vt === 'fantasmas') { hojaAmigos = hojaAmigos ? '' : 'fantasmas'; pintar(); return true; }
    if (b.dataset.vt === 'ajustes') { ajustesAbierto = !ajustesAbierto; pintar(); return true; }
    if (b.dataset.vt === 'logro') { logroSel = logroSel === b.dataset.id ? null : b.dataset.id; pintar(); return true; }
    return false;
  }
  function filaRanking(f, sinTiempo) {
    const yo = f.id === perfil.d.id, ver = yo ? '' : `data-jugador="${f.id}"`;
    return `<div class="vt-fila ${yo ? 'yo' : ''}"><button class="ver" ${ver}><span class="vt-pos">${sinTiempo ? '–' : f.rango}</span>${fotoMini(f.id)}<span class="vt-quien"><span>${bandera(f.pais)}${esc(f.nombre)}</span>${f.dif ? `<small>+${f.dif}</small>` : ''}</span>${sinTiempo ? `<small>${t('rk_nofin')}</small>` : `<span class="vt-t">${fmtTiempo(f.tiempo)}</span>`}</button>${yo || sinTiempo ? '<span class="vt-hueco"></span>' : `<button class="vt-fant" data-ghonline="${f.id}" title="${t('gh_title')}">👻</button>`}</div>`;
  }
  function pintarRanking() {
    const sub = `<div class="cats"><button data-rk="hoy" class="${rkVista === 'hoy' ? 'on' : ''}">${t('rk_daily')}</button><button data-rk="hist" class="${rkVista === 'hist' ? 'on' : ''}">${t('rk_hist')}</button>${hayEvento() ? `<button data-rk="regalos" class="${rkVista === 'regalos' ? 'on' : ''}">🎁 ${t('rk_gifts')}</button>` : ''}</div>`;
    const panel = (titulo, cuerpo, ancha) => `<div class="vt-izq ${ancha ? 'ancha' : ''}"><h2 class="it">${titulo}</h2>${sub}<div class="vt-scroll">${cuerpo}</div></div>`;
    if (rkVista === 'regalos' && hayEvento()) { html(panel(t('gf_title'), pintarRegalos(), true)); escenario3D({ tipo: 'fondo' }); return; }
    if (rkVista === 'hist') { html(panel(t('rk_hist_title'), pintarHistorico(), true)); escenario3D({ tipo: 'fondo' }); return; }
    let cuerpo = '', podio = [];
    if (!ctx.demo && !online.hayServidor()) {
      const dias = Object.entries(perfil.d.dias).sort((a, b) => b[0] - a[0]).slice(0, 14);
      cuerpo = `<p class="hint">${t('rk_offline')}</p>` + (dias.length ? `<div class="lista">${dias.map(([s, v]) => `<div class="fila"><span>${fechaDe(s)}</span><b>${fmtTiempo(v.mejor)}</b><em>${v.n}×</em></div>`).join('')}</div>` : `<p class="hint">${t('no_time')}</p>`);
    } else if (rankCargando || !rankDatos) cuerpo = `<p class="hint">${t('rk_loading')}</p>`;
    else if (!rankDatos.ok) cuerpo = `<p class="hint">${t('rk_error')}</p>`;
    else {
      const top = rankDatos.top, lider = top[0] ? top[0].tiempo : 0; podio = top.slice(0, 3);
      const filas = top.slice(3).map((f) => filaRanking({ ...f, dif: (f.tiempo - lider).toFixed(3) })).join('');
      const sin = (rankDatos.sinTiempo || []).map((f) => filaRanking(f, true)).join('');
      const yo = rankDatos.yo && !top.some((f) => f.id === perfil.d.id) ? filaRanking({ id: perfil.d.id, nombre: t('rk_you'), pais: perfil.d.pais, rango: rankDatos.yo.rango, tiempo: rankDatos.yo.tiempo }) : '';
      cuerpo = `<p class="hint cuenta">${rankDatos.jugadores || rankDatos.total} ${t('players')} · ${rankDatos.intentos ? rankDatos.intentos + ' ' + t('tries') + ' · ' : ''}${fechaDe(semilla)}</p>${filas}${yo}${sin}`;
    }
    const carteles = podio.map((f, i) => { const yo = f.id === perfil.d.id; return `<div class="vt-cartel p${i + 1} ${yo ? 'yo' : ''}"><button class="ver" ${yo ? '' : `data-jugador="${f.id}"`}><span class="n">${MEDALLA[i]} ${bandera(f.pais)}${esc(f.nombre)}</span><span class="vt-t">${fmtTiempo(f.tiempo)}</span></button>${yo ? '' : `<button class="vt-fant" data-ghonline="${f.id}" title="${t('gh_title')}">👻</button>`}</div>`; }).join('');
    html(panel(t('rk_today'), cuerpo, false) + carteles);
    const ponerPodio = () => { if (tab !== 'ranking' || rkVista !== 'hoy') return; escenario3D(podio.length ? { tipo: 'podio', equipos: podio.map((f) => equipoDe(f.id)), carteles: [...$('pantalla').querySelectorAll('.vt-cartel')] } : { tipo: 'fondo' }); };
    ponerPodio();
    podio.forEach((f) => { if (equipoDe(f.id) === undefined) pedirFicha(f.id).then(ponerPodio); });
    if (rankDatos && rankDatos.ok) completarFotos([...rankDatos.top.slice(3, 20), ...(rankDatos.sinTiempo || []).slice(0, 5)].map((f) => f.id));
  }

  // ---------- PERFIL DE OTRO JUGADOR ----------
  let jugador = null, jugadorVuelta = 'ranking', jugadorExtra = null;
  function datosJugador(id) {
    const f = rankDatos && rankDatos.ok && rankDatos.top.find((x) => x.id === id), d = amigosDatos[id], a = (perfil.d.amigos || []).find((x) => x.id === id), s = social.recibidas.find((x) => x.id === id);
    const base = f || d || s || {}; return { id, nombre: base.nombre || (a && a.nombre) || '…', avatar: base.avatar, pais: base.pais || '', tiempo: base.tiempo || null, rango: f ? f.rango : null };
  }
  async function abrirJugador(id) {
    jugadorVuelta = tab === 'amigos' ? 'amigos' : 'ranking'; jugador = datosJugador(id); jugadorExtra = null; mostrar('jugador');
    const r = FALSO && id === 'falso' ? fichas.falso : await online.jugador(id); if (!jugador || jugador.id !== id) return;
    if (FALSO && id === 'falso') jugador = { ...FALSO };
    jugadorExtra = r.ok ? r : { vacio: true }; equipos[id] = r.ok ? r.equipo || null : null;
    if (r.ok) { jugador.nombre = r.nombre || jugador.nombre; jugador.avatar = r.avatar || jugador.avatar; jugador.pais = r.pais || jugador.pais; }
    if (tab === 'jugador') pintar();
  }
  function estadoAmistad(id) { if (id === 'falso') return 'amigo'; return social.amigos.includes(id) || (socialOk === false && (perfil.d.amigos || []).some((a) => a.id === id)) ? 'amigo' : social.enviadas.includes(id) ? 'enviada' : social.recibidas.some((r) => r.id === id) ? 'recibida' : (perfil.d.amigos || []).some((a) => a.id === id) ? 'amigo' : 'ninguna'; }
  function pintarJugador() {
    const j = jugador; if (!j) { mostrar(jugadorVuelta); return; }
    const yo = ctx.mejor(), ex = jugadorExtra && jugadorExtra.ok ? jugadorExtra : null, rs = ex && ex.resumen, e = estadoAmistad(j.id), mio = resumenPropio();
    const km = (x) => (x < 10 ? Number(x).toFixed(1) : Math.round(x)), mins = (x) => Math.floor(x / 60) + ' min';
    const acciones = e === 'amigo' ? `<button data-amistad="quitar" data-otro="${j.id}">✕ ${t('fr_remove')}</button>`
      : e === 'enviada' ? `<button data-amistad="quitar" data-otro="${j.id}">⏳ ${t('fr_sent')} · ${t('fr_cancel')}</button>`
      : e === 'recibida' ? `<button class="jg-add" data-amistad="aceptar" data-otro="${j.id}">✓ ${t('fr_accept')}</button><button data-amistad="rechazar" data-otro="${j.id}">✕ ${t('fr_reject')}</button>`
      : `<button class="jg-add" data-amistad="pedir" data-otro="${j.id}">➕ ${t('jg_add')}</button>`;
    const fila = (nombre, a, b, f = (x) => x, menor) => { const va = a || 0, vb = b || 0, ga = menor ? va && (!vb || va < vb) : va > vb, gb = menor ? vb && (!va || vb < va) : vb > va; return `<div class="vt-r"><b class="${ga ? 'g' : ''}">${menor && !va ? '—' : f(va)}</b><span>${nombre}</span><b class="${gb ? 'g' : ''}">${b === undefined || (menor && !vb) ? '—' : f(vb)}</b></div>`; };
    const filas = fila(t('fr_today'), yo, j.tiempo || (jugadorExtra ? 0 : undefined), fmtTiempo, true)
      + (rs ? fila(t('level'), mio.nivel, rs.nivel) + fila(t('races'), mio.carreras, rs.carreras) + fila(t('days'), mio.dias, rs.dias) + fila(t('streak'), mio.racha, rs.racha) + fila(t('best_streak'), mio.mejorRacha, rs.mejorRacha) + fila(t('km'), mio.km, rs.km, (x) => km(x) + ' km') + fila(t('drift_time'), mio.derrapeSeg, rs.derrapeSeg, mins) : '');
    html(`<button class="vt-atras" data-tab="${jugadorVuelta}" style="position:absolute;left:12px;bottom:10px">← ${t(jugadorVuelta === 'amigos' ? 'friends' : 'ranking')}</button>
      <div class="vt-lado izq">${perfil.d.pais ? bandera(perfil.d.pais) : ''}${esc(t('rk_you'))}</div><div class="vt-vs">VS</div><div class="vt-lado der">${bandera(j.pais)}${esc(j.nombre)}${j.rango ? ' · #' + j.rango : ''}</div>
      <div class="vt-tabla">${filas}${!jugadorExtra ? `<p class="hint">${t('jg_loading')}</p>` : ''}</div>
      <div class="vt-acc">${j.tiempo ? `<button class="fant" data-ghonline="${j.id}">👻 ${t('fr_race')}</button>` : ''}${acciones}</div>`);
    escenario3D({ tipo: 'duelo', equipos: [miEquipo(), equipoDe(j.id)] });
  }

  // ---------- MAPAS ANTERIORES ----------
  // los últimos 30 mapas diarios: nombre del circuito, mejores tiempos (online si hay servidor) y tu récord con su fantasma
  const recordDe = (s) => { try { return Number(localStorage.getItem('mejor-' + s)) || 0; } catch (e) { return 0; } };
  const mapasInfo = {}, topMapa = {}; let mapaSel = null, colaInfo = null, colaTop = null;
  const PRIMER_DIA = 20261218;   // el juego salió el 18-12-2026: no hay mapas anteriores
  const diasMapas = () => { const l = []; for (let k = 0; k < 31; k++) { const s = semillaDeHoy(new Date(Date.now() - k * 86400000)); if (s >= PRIMER_DIA || k === 0) l.push(s); } return l; };
  function trazado(c) {   // plano del circuito al estilo de las retransmisiones: girado para llenar el hueco, tres sectores, salida y bandera
    const W = 220, H = 100, M = 11, pts = c.pts.filter((_, i) => i % 2 === 0 || i === c.pts.length - 1);
    let mejor = null;
    for (let g = 0; g < 360; g += 6) {
      const co = Math.cos(g * Math.PI / 180), si = Math.sin(g * Math.PI / 180), p = pts.map((q) => [q.x * co - q.z * si, q.x * si + q.z * co]);
      const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), an = Math.max(...xs) - x0, al = Math.max(...ys) - y0, k = Math.min((W - 2 * M) / an, (H - 2 * M) / al);
      const nota = k * (p[0][0] < p[p.length - 1][0] ? 1 : 0.999);   // a igualdad, la salida a la izquierda
      if (!mejor || nota > mejor.nota) mejor = { nota, p: p.map((q) => [(W - an * k) / 2 + (q[0] - x0) * k, (H - al * k) / 2 + (q[1] - y0) * k]) };
    }
    const p = mejor.p, n = p.length, linea = (a, b) => p.slice(a, b).map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
    const trazo = (puntos, color, ancho, extra = '') => `<polyline points="${puntos}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
    const t1 = Math.round(n / 3), t2 = Math.round(2 * n / 3), todo = linea(0, n);
    const giro = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, ini = p[0], fin = p[n - 1];
    const meta = [0, 1, 2, 3, 4, 5].map((k) => `<rect x="${-3 + (k % 2) * 3}" y="${-4.5 + Math.floor(k / 2) * 3}" width="3" height="3" fill="${(k % 2 + Math.floor(k / 2)) % 2 ? '#111' : '#fff'}"/>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${trazo(todo, '#000', 10, 'opacity=".45" transform="translate(0 2.5)"')}${trazo(todo, '#f4f6ff', 7.6)}${trazo(todo, '#242038', 5.4)}${trazo(linea(0, t1 + 1), '#22d3ee', 2.4)}${trazo(linea(t1, t2 + 1), '#ff37c8', 2.4)}${trazo(linea(t2, n), '#ffd23a', 2.4)}
      <g transform="translate(${ini[0].toFixed(1)} ${ini[1].toFixed(1)}) rotate(${giro(ini, p[5] || fin).toFixed(0)})"><circle r="6" fill="#3dff8a" stroke="#0b0b14" stroke-width="1.5"/><path d="M-2 -3.2 L3.4 0 L-2 3.2 Z" fill="#0b0b14"/></g>
      <g transform="translate(${fin[0].toFixed(1)} ${fin[1].toFixed(1)}) rotate(${giro(p[n - 6] || ini, fin).toFixed(0)})"><rect x="-4" y="-5.5" width="8" height="11" rx="1" fill="#0b0b14"/>${meta}</g></svg>`;
  }
  function cargarInfosMapas() {   // genera el circuito de cada día (unos 100 ms) poco a poco, sin congelar el menú
    if (colaInfo) return; const pend = diasMapas().filter((s) => !mapasInfo[s]); if (!pend.length) return;
    colaInfo = true; let n = 0;
    const paso = () => { const s = pend.shift(); if (!s) { colaInfo = null; return; }
      try { const c = crearCircuitoDelDia(s); mapasInfo[s] = { svg: trazado(c), nombre: c.nombre, zona: c.zona, largo: Math.round(c.largo), atajos: (c.ramas || []).length }; } catch (e) { mapasInfo[s] = { nombre: fechaDe(s), zona: '', largo: 0, atajos: 0 }; }
      if (++n % 3 === 0 || !pend.length) { if (tab === 'mapas') pintar(); }
      setTimeout(paso, 16); };
    setTimeout(paso, 30);
  }
  function cargarTopsMapas(lista) {   // mejores tiempos online de cada mapa, de uno en uno
    if (ctx.demo || !online.hayServidor() || colaTop) return; const pend = lista.filter((s) => !topMapa[s]); if (!pend.length) return; colaTop = true;
    const paso = async () => { const s = pend.shift(); if (!s) { colaTop = null; return; }
      topMapa[s] = { cargando: true }; const r = await online.top(s, 10, perfil.d.id); topMapa[s] = { r }; if (tab === 'mapas') pintar(); paso(); };
    paso();
  }
  function cabMapa(s, k) {
    const i = mapasInfo[s], rg = reglaTxt(reglaDelDia(s));
    return { nombre: i ? i.nombre : '…', zona: i ? i.zona : '', rg, hoy: k === 0 };
  }
  function dibujoMapa(s) { return (mapasInfo[s] && mapasInfo[s].svg) || ''; }
  function fotoMapa(s, grande) { return `<img alt="" loading="lazy" src="miniaturas/mapa-${s}.jpg" onerror="this.remove()">${grande ? `<img alt="" src="miniaturas/mapa-${s}-g.jpg" onerror="this.remove()">` : ''}`; }
  function pintarMapas() {
    const dias = diasMapas(), hoy = dias[0];
    cargarInfosMapas();
    const regalos = perfil.tiene('llama', 'navidad') ? '' : `${t('gf_late')} <b>${t('gf_late_total')} ${perfil.d.regalosNav || 0}</b> · ${t('gf_late_goals')}`;
    escenario3D({ tipo: 'fondo' });
    if (mapaSel) {
      const s = mapaSel, k = dias.indexOf(s), c = cabMapa(s, k), rec = recordDe(s), i = mapasInfo[s], tp = topMapa[s], gh = cargarFantasmas(s).filter((g) => g.id !== 'yo');
      cargarTopsMapas([s, ...dias]);
      let tabla, ids = [];
      if (ctx.demo || !online.hayServidor()) tabla = `<p class="hint">${t('maps_offline')}</p>`;
      else if (!tp || tp.cargando) tabla = `<p class="hint">${t('rk_loading')}</p>`;
      else if (!tp.r.ok) tabla = `<p class="hint">${t('rk_error')}</p>`;
      else {
        const fila = (f, pos) => `<div class="vt-fila ${f.id === perfil.d.id ? 'yo' : ''}" style="height:42px"><span class="vt-pos">${pos}</span>${fotoMini(f.id)}<span class="vt-quien"><span>${bandera(f.pais)}${esc(f.nombre)}</span></span><span class="vt-t">${fmtTiempo(f.tiempo)}</span></div>`;
        const filas = tp.r.top.map((f) => fila(f, MEDALLA[f.rango - 1] || f.rango)).join('');
        const yo = tp.r.yo && !tp.r.top.some((f) => f.id === perfil.d.id) ? fila({ id: perfil.d.id, nombre: perfil.d.nombre || t('gh_you'), pais: perfil.d.pais, tiempo: tp.r.yo.tiempo }, tp.r.yo.rango) : '';
        ids = tp.r.top.map((f) => f.id);
        tabla = `<p class="hint">${tp.r.total} ${t('races').toLowerCase()}</p>${filas || '<p class="hint">—</p>'}${yo}`;
      }
      const ghs = gh.length ? `<h3 class="it">👻 ${t('gh_title')}</h3>${gh.map((g) => `<div class="vt-fila" style="height:34px"><span class="vt-quien" style="padding-left:8px">${esc(g.nombre)}</span><span class="vt-t">${fmtTiempo(g.tiempo)}</span></div>`).join('')}` : '';
      html(`<div class="vt-det">${fotoMapa(s, true)}${dibujoMapa(s)}<div class="info">
        <button class="vt-atras" data-mapa-atras="1">← ${t('maps_title')}</button>
        <h3 class="tit">${esc(c.nombre)}</h3><div>${fechaDe(s)}${k === 0 ? ' · ' + t('maps_today') : ''} · ${esc(c.zona)}${i && i.largo ? ' · ' + i.largo + ' m' : ''}${i && i.atajos ? ' · ' + i.atajos + ' ' + t('maps_shortcuts') : ''} · ${esc(c.rg.nombre)}</div>
        <div>${t('maps_best')}: <span class="vt-t">${rec ? fmtTiempo(rec) : '—'}</span></div>
        <button class="vt-grande" data-mapa="${s === hoy ? 0 : s}">▶ ${t('maps_play')}</button>
        <div class="vt-scroll" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:5px">${s === hoy ? '' : `<p class="hint">${t('maps_nocoins')}</p>`}${(s === 20261224 || s === 20261225) && s !== hoy && regalos ? `<p class="hint">${regalos}</p>` : ''}${tabla}${ghs}</div></div></div>`);
      completarFotos(ids);
      return;
    }
    cargarTopsMapas(dias);
    const ids = [];
    const paradas = dias.map((s, k) => {
      const c = cabMapa(s, k), rec = recordDe(s), tp = topMapa[s], g = tp && tp.r && tp.r.ok && tp.r.top[0] ? tp.r.top[0] : null, nuevo = !mapaJugado(s);
      if (g) ids.push(g.id);
      return `<div class="vt-parada ${k === 0 ? 'hoy' : ''}"><button class="vt-postal" data-mapa-ver="${s}"><div class="vt-vista">${fotoMapa(s)}<span class="vt-fecha">${k === 0 ? t('maps_today') : fechaDe(s).slice(0, 5)}</span></div>
        <div class="vt-nom"><b>${esc(c.nombre)}</b><small>${esc(c.zona)} · ${esc(c.rg.nombre)}</small></div>
        <div class="vt-trazo">${dibujoMapa(s)}${mapasInfo[s] && mapasInfo[s].largo ? `<em>${(mapasInfo[s].largo / 1000).toFixed(2)} km</em>` : ''}</div>
        <div class="vt-datos"><div><small>${t('maps_you')}</small><b>${rec ? fmtTiempo(rec) : '—'}</b></div>${g ? `<div class="gana">${fotoMini(g.id, '')}<span><small>🥇 ${bandera(g.pais)}${esc(g.nombre)}</small><b>${fmtTiempo(g.tiempo)}</b></span></div>` : '<div></div>'}</div></button>${!ctx.demo && nuevo ? PUNTO : ''}<span class="vt-nodo ${nuevo ? 'nuevo' : ''}">${nuevo ? '▶' : '✔'}</span></div>`;
    }).join('');
    html(`<h2 class="it">${t('maps_title')}</h2>${regalos ? `<div class="vt-aviso">${regalos}</div>` : ''}<div class="vt-ruta vt-scroll"><div class="vt-pista">${paradas}</div></div>`);
    completarFotos(ids);
  }

  // ---------- FANTASMAS Y AMIGOS ----------
  const grupos = (id) => id.match(/.{1,4}/g).join(' ');
  function pintarAmigos() {
    const am = [...(perfil.d.amigos || []), ...(FALSO ? [FALSO] : [])], yo = ctx.mejor();
    const tabla = [{ yo: true, id: perfil.d.id, nombre: perfil.d.nombre || t('gh_you'), pais: perfil.d.pais, tiempo: yo || null }, ...am.map((a) => { const d = a === FALSO ? FALSO : amigosDatos[a.id], f = fichas[a.id]; return { id: a.id, nombre: (d && d.nombre) || a.nombre || (f && f.nombre) || '…', pais: (d && d.pais) || (f && f.pais) || '', tiempo: d ? d.tiempo : null }; })]
      .sort((x, y) => (x.tiempo ?? 1e9) - (y.tiempo ?? 1e9));
    const carnets = tabla.map((f, i) => {
      const dif = !f.yo && f.tiempo && yo ? yo - f.tiempo : null, e = equipoDe(f.id), k = e !== undefined && JSON.stringify(e);
      const nivel = f.yo ? progresoNivel(perfil.d.xp).nivel : fichas[f.id] && fichas[f.id].resumen && fichas[f.id].resumen.nivel;
      const pill = f.yo ? `<span class="vt-pill tu">${t('rk_you')}</span>` : dif === null ? '' : dif < 0 ? `<span class="vt-pill gano">${(-dif).toFixed(2)} s ${es() ? 'MÁS LENTO' : 'SLOWER'}</span>` : `<span class="vt-pill pierdo">${dif.toFixed(2)} s ${es() ? 'MÁS RÁPIDO' : 'FASTER'}</span>`;
      return `<div class="vt-carnet ${f.yo ? 'yo' : ''}"><button class="ver" ${f.yo ? 'data-tab="micoche"' : `data-jugador="${f.id}"`}><img class="foto" alt="" data-exacta="${f.id}" src="${(k && fotos[k]) || miniCoche(e)}">${f.tiempo ? `<span class="puesto">${['🥇', '🥈', '🥉'][i] || ''}</span>` : ''}<span class="nom">${f.pais ? bandera(f.pais) : ''}${esc(f.nombre)}</span><span class="niv">${nivel ? t('level') + ' ' + nivel : '&nbsp;'}</span><span class="hora">${f.tiempo ? fmtTiempo(f.tiempo) : '—'}</span>${pill}</button>${f.yo || f.id === 'falso' ? '' : `<button class="vt-quitar" data-delamigo="${f.id}" title="${t('fr_remove')}">✕</button>`}</div>`;
    }).join('');
    const solicitudes = social.recibidas.map((r) => `<div class="vt-carnet caja"><small>🔔 ${t('fr_req_title')}</small><button data-jugador="${r.id}">${esc(r.nombre)}</button><small>${t('fr_wants')}</small><button class="mas" data-amistad="aceptar" data-otro="${r.id}">✓ ${t('fr_accept')}</button><button data-amistad="rechazar" data-otro="${r.id}">✕ ${t('fr_reject')}</button></div>`).join('');
    const codigo = `<div class="vt-carnet caja"><small>${t('fr_my')}</small><div class="cod">${grupos(perfil.d.id)}</div><div class="bts"><button data-accion="fr-copiar">📋 ${t('fr_copy')}</button><button data-accion="fr-compartir">📤 ${t('fr_share')}</button></div><input id="in-amigo" placeholder="${t('fr_ph')}" autocomplete="off" spellcheck="false"><button class="mas" data-accion="fr-anadir">＋ ${t('fr_add')}</button></div>`;
    const lista = cargarFantasmas(semilla), act = activos();
    const ghosts = lista.map((g) => `<div class="am-fila"><button class="am-btn ${act.includes(g.id) ? 'on' : ''}" data-gh="${esc(g.id)}">👻</button><span class="am-nm">${esc(g.id === 'yo' ? t('gh_you') : g.nombre)}</span><b>${fmtTiempo(g.tiempo)}</b>${g.id === 'yo' ? '' : `<button class="am-x" data-ghdel="${esc(g.id)}">✕</button>`}</div>`).join('');
    const hoja = hojaAmigos ? `<div class="vt-hoja"><button class="vt-atras cerrar" data-vt="fantasmas">✕</button><div class="vt-scroll"><h3 class="it">👻 ${t('gh_title')}</h3><p class="hint">${t('gh_hint')}</p><div class="am-lista">${ghosts || `<p class="hint">${t('gh_none')}</p>`}</div>
      <div class="fila-bk"><button data-accion="gh-copiar">📋 ${t('gh_share')}</button></div><textarea id="in-gh" rows="2" placeholder="${t('gh_paste')}" spellcheck="false"></textarea><div class="fila-bk"><button data-accion="gh-anadir">${t('gh_add')}</button></div></div></div>` : '';
    html(`<h2 class="it">${t('fr_title')}</h2>${am.length ? '' : `<div class="vt-aviso">${t('fr_none')}</div>`}${ctx.demo || online.hayServidor() ? '' : `<div class="vt-aviso">${t('fr_offline')}</div>`}
      <div class="vt-carnets vt-scroll">${solicitudes}${carnets}${codigo}</div>
      <div class="vt-abajo"><button data-vt="anadir">＋ ${t('fr_add')}</button><button data-vt="peticiones">🔔 ${es() ? 'Solicitudes' : 'Requests'}${social.recibidas.length ? ' (' + social.recibidas.length + ')' : ''}</button><button data-vt="fantasmas" class="${hojaAmigos ? 'on' : ''}">👻 ${t('gh_title')}</button></div>${hoja}`);
    escenario3D({ tipo: 'fondo' });
    tabla.forEach((f) => { fotoExacta(f.id); if (!f.yo && equipoDe(f.id) === undefined) pedirFicha(f.id).then(() => { if (tab === 'amigos' && equipos[f.id] !== undefined) pintar(); }); });
  }
  async function cargarAmigos() {
    if (ctx.demo) return;
    const ids = (perfil.d.amigos || []).map((a) => a.id); if (!ids.length || !online.hayServidor()) return;
    const r = await online.amigos(semilla, ids); if (!r.ok) return;
    amigosDatos = {}; for (const a of r.amigos) { amigosDatos[a.id] = a; const p = perfil.d.amigos.find((x) => x.id === a.id); if (p) p.nombre = a.nombre; }
    perfil.guardar(); if (tab === 'amigos') pintar();
  }
  async function fantasmaOnline(id) {
    if (ctx.demo) { const f = cargarFantasmas(semilla).find((g) => g.id === 'o' + id.slice(0, 10)); if (f) { activar(f.id); toast('👻 ' + f.nombre + ' · ' + fmtTiempo(f.tiempo)); } return; }
    toast(t('gh_loading'));
    try {
      const r = await online.fantasma(semilla, id); if (!r.ok || !r.paquete) { toast(t('gh_fail')); return; }
      const sim = simularTrayectoria(semilla, decodRep(r.paquete.datos), r.paquete.rec || []); if (!sim.ok) { toast(t('gh_fail')); return; }
      const c = codificar(sim.pts), gid = 'o' + id.slice(0, 10); ponerFantasma(semilla, { id: gid, nombre: r.nombre || 'Ghost', tiempo: r.tiempo, ...c });
      activar(gid); toast('👻 ' + t('gh_added', r.nombre || 'Ghost', fmtTiempo(r.tiempo)), 3600);
    } catch (e) { toast(t('gh_fail')); }
  }
  const vivos = () => { const l = cargarFantasmas(semilla); return activos().filter((x) => l.some((g) => g.id === x)); };   // sin los de otros días
  function activar(id) { let a = vivos().filter((x) => x !== id); a.unshift(id); ponerActivos(a); ctx.recargarFantasmas(); if (tab === 'ranking' || tab === 'amigos') pintar(); }

  // ---------- PERFIL ----------
  function pintarPerfil() {
    const d = perfil.d, p = progresoNivel(d.xp), s = d.stats, av = POR_ID[clave('avatar', d.equipo.avatar)]?.valor || '🏎️';
    const km = s.km < 10 ? s.km.toFixed(1) : Math.round(s.km), i = es() ? 0 : 1;
    const logros = LOGROS.map((l) => { const [a, b] = l.prog(d), hecho = !!d.logros[l.id]; return { l, hecho, a: Math.min(a, b), b, pct: hecho ? 100 : Math.round(Math.min(1, a / b) * 100) }; }).sort((x, y) => y.hecho - x.hecho || y.pct - x.pct);
    const medallas = logros.map((x) => `<button class="vt-l ${x.hecho ? 'ok' : ''}" data-vt="logro" data-id="${x.l.id}" style="--p:${x.pct}"><span class="vt-aro"><i>${x.hecho ? '🏅' : '🔒'}</i></span><small>${x.l.n[i]}</small></button>`).join('');
    const sel = logros.find((x) => x.l.id === logroSel);
    const globo = sel ? `<div class="vt-globo"><b>${sel.l.n[i]}</b> · ${sel.l.d[i]} · ${sel.hecho ? '✓' : Math.floor(sel.a) + ' / ' + sel.b} · ${MON} ${sel.l.monedas}</div>` : '';
    const ajustes = ajustesAbierto ? `<div class="vt-hoja"><button class="vt-atras cerrar" data-vt="ajustes">✕</button><div class="vt-scroll">
      <div id="cuenta-perfil">${ctx.htmlCuenta ? ctx.htmlCuenta() : ''}</div>
      <h3 class="it">${t('language')}</h3><div class="cats"><button data-idioma="es" class="${es() ? 'on' : ''}">Español</button><button data-idioma="en" class="${es() ? '' : 'on'}">English</button></div>
      <h3 class="it">${t('backup')}</h3><p class="hint">${t('backup_txt')}</p>
      <div class="fila-bk"><button data-accion="copiar">${t('copy_code')}</button></div>
      <textarea id="in-codigo" rows="2" placeholder="${t('paste_code')}">${esc(backupTxt)}</textarea>
      <div class="fila-bk"><button data-accion="restaurar">${t('restore')}</button><button class="peligro" data-accion="borrar">${t('reset')}</button></div></div></div>` : '';
    html(`<div class="vt-carne"><div class="vt-av">${av}</div><input id="in-nombre" maxlength="14" placeholder="${t('name_ph')}" value="${esc(d.nombre)}">${ctx.htmlPais ? ctx.htmlPais() : ''}
        <div class="vt-titulo">${esc(nombreDe(tituloDe(p.nivel)))} · ${t('level')} ${p.nivel}</div><div class="barra-xp"><u style="width:${Math.round(p.frac * 100)}%"></u></div><small>${p.dentro} / ${p.total} XP</small></div>
      <button class="vt-ajustes" data-vt="ajustes">⚙ ${es() ? 'Cuenta · Idioma · Copia' : 'Account · Language · Backup'}</button>
      <div class="vt-cifras">${[['🏁', s.carreras, t('races')], ['📅', s.diasJugados, t('days')], ['🔥', perfil.racha(semilla), t('streak')], ['⭐', s.mejorRacha, t('best_streak')], ['🛣️', km + ' km', t('km')], ['💨', Math.floor(s.derrapeSeg / 60) + ' min', t('drift_time')]].map(([ic, v, n]) => `<div class="vt-d"><i>${ic}</i><b>${v}</b><span>${n}</span></div>`).join('')}</div>
      <button class="vt-micoche" data-tab="micoche">🚗 ${t('my_car')} ›</button>${globo}<div class="vt-logros vt-scroll">${medallas}</div>${ajustes}`);
    escenario3D({ tipo: 'perfil', equipos: [miEquipo()] });
  }

  function pintarMiCoche() {
    const d = perfil.d, e = d.equipo, p = progresoNivel(d.xp), mod = POR_ID[clave('coche', e.coche)];
    const filas = CATEGORIAS.filter((c) => c.id !== 'coche' && c.id !== 'avatar').map((c) => {
      const x = POR_ID[clave(c.id, e[c.id])]; if (!x) return '';
      return `<div class="mc-fila"><span>${esc(nombreDe(c.n))}</span><b>${c.vista === 'color' ? `<i class="sw" style="background:${fondoMuestra(x)}"></i>` : ''}${esc(nombreDe(x.n))}</b></div>`;
    }).join('');
    $('pantalla').innerHTML = `
      <button class="mc-atras" data-tab="perfil">← ${t('profile')}</button>
      <h2 class="it">${t('my_car')}</h2>
      <div class="mc-modelo">${esc(nombreDe(mod.n))}</div>
      <div class="mc-sub">${t('level')} ${p.nivel} · Nº ${esc(d.numero)}${d.nombre ? ' · ' + esc(d.nombre) : ''}</div>
      <div class="mc-filas">${filas}</div>
      <p class="hint">${t('my_car_hint')}</p>
      <div class="fila-bk"><button data-tab="garaje">🔧 ${t('my_car_change')}</button></div>`;
  }

  // ---------- control de pantallas ----------
  function pintar() {
    pintarNav(); pintarCarrera();
    const panel = tab !== 'carrera', vitrina = panel && VITRINA.includes(tab) && ctx.estado() === 'menu';
    $('pantalla').classList.toggle('oculto', !panel); $('menu').classList.toggle('oculto', panel || ctx.estado() !== 'menu');
    document.body.classList.toggle('con-panel', panel && ctx.estado() === 'menu');
    document.body.classList.toggle('vitrina', vitrina);
    document.body.classList.toggle('vista-coche', tab === 'micoche');
    if (!vitrina) { escenario3D(null); ultimaPantalla = ''; }
    if (tab === 'garaje') pintarGaraje(); else if (tab === 'ranking') pintarRanking(); else if (tab === 'mapas') pintarMapas(); else if (tab === 'amigos') pintarAmigos(); else if (tab === 'perfil') pintarPerfil(); else if (tab === 'micoche') pintarMiCoche(); else if (tab === 'jugador') pintarJugador();
    pintarMejor();
  }
  function pintarMejor() { const m = ctx.mejor(); if ($('m-mejor')) $('m-mejor').textContent = m ? t('best_you') + '  ' + fmtTiempo(m) : t('no_time'); }
  function mostrar(nuevo) {
    if (nuevo === tab) return;
    tab = nuevo; sel = null; confirmando = null; ui.previa = null; ui.previas = {};
        ctx.reconstruir(); pintar();
    if (nuevo === 'ranking') cargarRanking();
    if (nuevo === 'amigos') { cargarAmigos(); cargarSocial(); }
  }
  function refrescar() { pintar(); }

  // ---------- eventos ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (clicVitrina(b)) return;
    if (b.dataset.jugador) { abrirJugador(b.dataset.jugador); return; }
    if (b.dataset.amistad) { const ac = b.dataset.amistad, id = b.dataset.otro; online.amistad(perfil, id, ac).then((r) => { if (r.ok && ac === 'pedir') toast(r.estado === 'aceptada' ? t('fr_now') : t('fr_sent_toast')); else if (r.ok && ac === 'aceptar') toast(t('fr_now')); if (ac === 'quitar') { perfil.d.amigos = perfil.d.amigos.filter((a) => a.id !== id); perfil.guardar(); } cargarSocial(); }); return; }
    if (b.dataset.tab) { mapaSel = null; mostrar(b.dataset.tab); return; }
    if (b.dataset.mapaVer) { mapaSel = Number(b.dataset.mapaVer); pintar(); $('pantalla').scrollTop = 0; return; }
    if (b.dataset.mapaAtras) { mapaSel = null; pintar(); return; }
    if (b.dataset.mapa !== undefined) { const s = Number(b.dataset.mapa); const q = new URLSearchParams(location.search); q.delete('seed'); q.delete('mapa'); if (s) q.set('mapa', s); const qs = q.toString(); location.href = location.pathname + (qs ? '?' + qs : ''); return; }
    if (b.dataset.rk) { rkVista = b.dataset.rk; if (rkVista === 'hist') cargarHistorico(); if (rkVista === 'regalos') cargarRegalos(); pintar(); return; }
    if (b.dataset.cat) { cat = b.dataset.cat; sel = null; confirmando = null; ctx.reconstruir(); pintar(); return; }
    if (b.dataset.idioma) { perfil.ponerIdioma(b.dataset.idioma); ponerIdioma(b.dataset.idioma); ctx.idiomaCambiado(); return; }
    if (b.dataset.garaje) {
      const x = POR_ID[clave(cat, b.dataset.garaje)]; sel = { cat, id: x.id }; confirmando = null;
      if (perfil.tiene(cat, x.id)) { perfil.equipar(cat, x.id); delete ui.previas[cat]; } else { ui.previas[cat] = x.id; ui.previa = { cat, id: x.id }; }
      ctx.reconstruir(); pintar(); return;
    }
    if (b.dataset.oferta) { const of = ofertaDelDia(semilla); cat = of.objeto.cat; sel = { cat, id: of.objeto.id }; confirmando = null; ui.previas[cat] = sel.id; ui.previa = { cat, id: sel.id }; ctx.reconstruir(); pintar(); return; }
    if (b.dataset.accion === 'equipar' && sel) { perfil.equipar(sel.cat, sel.id); delete ui.previas[sel.cat]; ctx.reconstruir(); pintar(); return; }
    if (b.dataset.accion === 'comprar' && sel) {
      const k = sel.cat + sel.id;
      if (confirmando !== k) { confirmando = k; pintarCompra(); setTimeout(() => { if (confirmando === k) { confirmando = null; pintarCompra(); } }, 3500); return; }
      const x = POR_ID[clave(sel.cat, sel.id)], r = perfil.comprar(sel.cat, sel.id, precioDe(x));
      confirmando = null;
      if (r.ok) { sonido.pip('compra'); perfil.equipar(sel.cat, sel.id); delete ui.previas[sel.cat]; ctx.reconstruir(); toast('✓ ' + nombreDe(x.n)); (r.logros || []).forEach((l, i) => setTimeout(() => toast('🏅 ' + l.n[idiomaActual() === 'es' ? 0 : 1] + '  +' + l.monedas + ' ' + MON, 3200), 900 + i * 1200)); }
      pintar(); return;
    }
    if (b.dataset.gh) { const id = b.dataset.gh; let a = vivos(); if (id === 'yo') apagarYo(a.includes(id)); if (a.includes(id)) a = a.filter((x) => x !== id); else { if (a.length >= 3) { toast(t('gh_max')); return; } a.unshift(id); } ponerActivos(a); ctx.recargarFantasmas(); pintar(); return; }
    if (b.dataset.ghdel) { quitarFantasma(semilla, b.dataset.ghdel); ponerActivos(activos().filter((x) => x !== b.dataset.ghdel)); ctx.recargarFantasmas(); pintar(); return; }
    if (b.dataset.ghonline) { fantasmaOnline(b.dataset.ghonline); return; }
    if (b.dataset.delamigo) { perfil.d.amigos = perfil.d.amigos.filter((a) => a.id !== b.dataset.delamigo); perfil.guardar(); online.amistad(perfil, b.dataset.delamigo, 'quitar').then(cargarSocial); pintar(); return; }
    if (b.dataset.accion === 'gh-copiar') { const g = cargarFantasmas(semilla).find((x) => x.id === 'yo'); if (!g) { toast(t('gh_none')); return; } const txt = codigoDe(semilla, { ...g, nombre: perfil.d.nombre || 'Driver' }); navigator.clipboard?.writeText(txt).then(() => toast(t('copied')), () => prompt('', txt)); return; }
    if (b.dataset.accion === 'gh-anadir') { const r = leerCodigo($('in-gh').value); if (!r) { toast(t('gh_bad')); return; } if (r.semilla !== semilla) { toast(t('gh_old')); return; } ponerFantasma(semilla, r.f); activar(r.f.id); toast(t('gh_ok')); return; }
    if (b.dataset.accion === 'fr-compartir') { const txt = t('fr_msg') + ' ' + perfil.d.id + ' · ' + URL_JUEGO; if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else navigator.clipboard?.writeText(txt).then(() => toast(t('copied')), () => prompt('', txt)); return; }
    if (b.dataset.accion === 'fr-copiar') { navigator.clipboard?.writeText(perfil.d.id).then(() => toast(t('copied')), () => prompt('', perfil.d.id)); return; }
    if (b.dataset.accion === 'fr-anadir') { const id = ($('in-amigo').value || '').toLowerCase().replace(/[^0-9a-f]/g, ''); if (!/^[0-9a-f]{24}$/.test(id) || id === perfil.d.id) { toast(t('fr_bad')); return; } online.amistad(perfil, id, 'pedir').then((r) => { toast(r.ok ? (r.estado === 'aceptada' ? t('fr_now') : t('fr_sent_toast')) : t('fr_bad')); cargarSocial(); }); return; }
    if (b.dataset.accion === 'copiar') { const txt = perfil.exportar(); backupTxt = txt; navigator.clipboard?.writeText(txt).then(() => toast(t('copied')), () => {}); $('in-codigo').value = txt; return; }
    if (b.dataset.accion === 'restaurar') { const ok = perfil.importar($('in-codigo').value); if (ok) { ponerIdioma(perfil.d.idioma || idiomaActual()); ctx.reconstruir(); ctx.idiomaCambiado(); toast(t('restored')); } else toast(t('bad_code')); return; }
    if (b.dataset.accion === 'borrar') {
      if (b.dataset.sure) { perfil.borrar(); ctx.reconstruir(); pintar(); return; }
      b.dataset.sure = '1'; b.textContent = t('reset_sure'); setTimeout(() => { delete b.dataset.sure; b.textContent = t('reset'); }, 3500); return;
    }
    if (b.id === 'f-garaje') { ctx.volverAlMenu(); mostrar('garaje'); return; }
    if (b.id === 'f-compartir') { compartir(); return; }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'in-nombre' && !perfil.d.nombre) e.target.value = perfil.nombreSeguro(); });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'in-numero') { perfil.ponerNumero(e.target.value); ctx.reconstruir(); }
    if (e.target.id === 'in-nombre') perfil.ponerNombre(e.target.value);
  });
  perfil.alCambiar(() => { pintarNav(); });

  // ---------- pantalla final ----------
  function mostrarFin(d) {
    // d: { tiempo, nuevo, mejor, splits, recomp }
    const r = d.recomp, i18 = { stage: 'r_stage', streak: 'r_streak', pb: 'r_pb', extra: 'r_extra', oldmap: 'r_oldmap' };
    const lineas = r.lineas.filter(l => l[1] || l[2]).map(([k, m, x]) => `<div class="rl"><span>${t(i18[k])}</span><b>${m ? '+' + m + ' ' + MON : ''} ${x ? '+' + x + ' XP' : ''}</b></div>`).join('');
    const logros = r.logros.map(l => `<div class="rl logro-n"><span>🏅 ${l.n[idiomaActual() === 'es' ? 0 : 1]}</span><b>+${l.monedas} ${MON}</b></div>`).join('');
    const p = progresoNivel(perfil.d.xp);
    $('f-recomp').innerHTML = `<div class="rt">${t('reward')}</div>${lineas}${logros}${r.subeNivel ? `<div class="subes it">⬆ ${t('level_up')} ${t('level')} ${r.nivel}</div>` : ''}<div class="barra-xp"><u style="width:${Math.round(p.frac * 100)}%"></u></div><small>${t('level')} ${p.nivel} · ${p.dentro} / ${p.total} XP</small>`;
    $('f-rank').textContent = d.rankTxt || '';
    pintarNav();
  }
  function textoRank(txt) { $('f-rank').textContent = txt; }
  async function compartir() {
    const m = ctx.mejor(), txt = t('share_txt', fechaDe(semilla), fmtTiempo(m), URL_JUEGO || location.origin + location.pathname);
    try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(txt); toast(t('copied')); } catch (e) { prompt('', txt); }
  }

  ui = Object.assign(ui, { mostrar, refrescar, toast, mostrarFin, textoRank, pintarMejor, pintarNav, panelAbierto: () => tab !== 'carrera', tab: () => tab, categoria: () => cat });
  return ui;
}
