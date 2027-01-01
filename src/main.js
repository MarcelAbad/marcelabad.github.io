import { DEMO, prepararDemo } from './demo.js';
import { crearEstudio } from './estudio.js';
import { crearGuia } from './guia.js';
import { htmlMini } from './miniaturas.js';
import { crearEscenario } from './escenario.js';
import * as THREE from 'three';
import { semillaDeHoy, finDelDia, SUPERFICIES } from './track.js';
import { nuevoCoche, pasoCoche, cruzaMeta, pilotoAuto, DT, TUNE, TUNE_DEF } from './car.js';
import { construirMundo } from './world.js';
import { crearCoche, ponerEntorno } from './carmodel.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crearCircuitoDelDia, LARGO_DEF } from './config.js';
import { Perfil } from './perfil.js';
import { POR_ID, clave } from './catalogo.js';
import { t, idiomaActual, detectar, ponerIdioma, aplicar, regla as reglaTxt } from './i18n.js';
import { crearUI, fmtTiempo, fechaDe } from './ui.js';
import { crearCuenta, avisoPantallaCompleta, avisoNavegadorInterno } from './cuenta.js';
import { Suspension } from './suspension.js';
import { Grabador, entradaAMascara, mascaraAEntrada, recuperarCoche, empaquetar, tuneEsOficial } from './replay.js';
import { apuntarTraza, enviarTrazas } from './trazas.js';
import * as online from './online.js';
import * as sonido from './sonido.js';
import { GrabadoraTray, codificar as codificarTray, decodificar as decodificarTrayRaw, muestrear, cargarFantasmas, ponerFantasma, activos as activosFant, limpiarViejos } from './fantasma.js';
const decodificarTray = (d) => decodificarTrayRaw(d);
limpiarViejos(semillaDeHoy());

const Q = new URLSearchParams(location.search);
const _sx = new THREE.Vector3(), _sy = new THREE.Vector3();
const MAPA = (() => { const v = Number(Q.get('mapa')); return Number.isInteger(v) && v >= 20240101 && v < semillaDeHoy() ? v : 0; })();   // mapa de un día anterior: récord personal, sin monedas ni ranking
const semilla = MAPA || Number(Q.get('seed')) || semillaDeHoy();
const BOT = Q.has('bot');
const $ = (id) => document.getElementById(id);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: !Q.has('noaa'), powerPreference: 'high-performance' });
// controles de móvil (gas automático, botones nuevos, más nitidez y cámara más alta). Solo si el dedo es el puntero principal:
// un portátil con pantalla táctil sigue como antes. ?clasico vuelve a los controles anteriores.
const M2 = !Q.has('clasico') && (matchMedia('(pointer: coarse)').matches || Q.has('touch'));
const PR_MAX = Math.min(window.devicePixelRatio || 1, Q.has('lowres') ? 1 : M2 ? 2 : 1.5), PR_MIN = Math.min(PR_MAX, 1);   // nunca por debajo de 1 píxel de pantalla = nítido
let prAct = PR_MAX;
renderer.setPixelRatio(prAct);
// Gobernador de calidad: mide los fps reales de ESTE equipo y, si van por debajo de ~40 de forma sostenida, baja la calidad
// por escalones (de menos a más visible) hasta que fluya. Nunca vuelve a subir (los cambios repetidos dan tirones).
let anguloRuedas = 0;   // giro que se ve en las ruedas delanteras
let radioVis = 560, radioCerca = 100, radioMedio = 260, radioDet = 1, fantasmasOff = false, nivelCal = 0, msLento = 0, msMedia = 16, tCarga = performance.now();
const NIVELES = [
  () => { fxOn = false; },   // 0: sin brillo de neón (en mapas nocturnos casi duplica el coste de cada fotograma)
  () => { radioVis = 330; radioCerca = 70; radioMedio = 170; radioDet = 0.62; },                                                // 1: no dibujar árboles lejanos y menos detalle cerca
  () => { sol.shadow.mapSize.set(1024, 1024); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } },   // 2: sombras más baratas
  () => { prAct = Math.max(PR_MIN, Math.min(prAct, 1.15)); aplicarPR(); },                                   // 3: algo menos de resolución
  () => { sol.castShadow = false; },                                                                         // 4: sin sombras
  () => { radioVis = 200; radioCerca = 0; radioDet = 0; prAct = PR_MIN; aplicarPR(); }   // 5: lo mínimo (el fantasma propio se queda: es un solo coche y es lo que más se echa en falta)
];
// Móvil en vertical: primero sale el aviso de girar el teléfono; si se toca (rotación bloqueada), se gira el juego 90°
// (iPhone no deja bloquear la orientación)
const quiereGiro = () => document.body.classList.contains('tactil') && document.body.classList.contains('sin-girar') && window.innerHeight > window.innerWidth && !Q.has('norot');
const girado = () => document.documentElement.classList.contains('rot');
// sonda 100vw x 100vh: en el iPhone instalado, 100vh es la pantalla entera y innerHeight puede quedarse corto
const sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;visibility:hidden;pointer-events:none'; document.body.appendChild(sonda);
// al abrir la app instalada (iPhone) 100vh/innerHeight pueden quedarse cortos y sobra una franja: se usa también el tamaño real de la pantalla
const instalada = () => (navigator.standalone === true) || (matchMedia && matchMedia('(display-mode: standalone)').matches);
const pantallaL = () => instalada() ? Math.max(screen.width, screen.height) : 0, pantallaA = () => instalada() ? Math.min(screen.width, screen.height) : 0;
function LW() { return girado() ? Math.max(sonda.offsetHeight, window.innerHeight, pantallaL()) : window.innerWidth; }
function LH() { return girado() ? Math.max(sonda.offsetWidth, window.innerWidth, pantallaA()) : window.innerHeight; }
function aplicarGiro() {
  const h = document.documentElement, on = quiereGiro();
  h.classList.toggle('rot', on);
  const b = document.body.style;
  if (on) { const W = LW(), H = LH(); b.width = W + 'px'; b.height = H + 'px'; b.transform = 'translateX(' + H + 'px) rotate(90deg)'; } else { b.width = b.height = b.transform = ''; }
}
function aplicarPR() { renderer.setPixelRatio(prAct); renderer.setSize(LW(), LH()); if (composer) { composer.setPixelRatio(prAct); composer.setSize(LW(), LH()); } }
function adaptarResolucion(dtMs) {
  if (performance.now() - tCarga < 5000 || Q.has('fijo')) return;      // los primeros segundos son de carga
  msMedia += (Math.min(dtMs, 100) - msMedia) * 0.06;
  if (msMedia > 24) msLento++; else msLento = 0;
  if (msLento > 120 && nivelCal < NIVELES.length) { NIVELES[nivelCal++](); msLento = 0; msMedia = 16; }
}
renderer.debug.checkShaderErrors = false;   // comprobarlos obliga al móvil a parar en cada sombreador nuevo
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
ponerEntorno(renderer);
renderer.shadowMap.enabled = !Q.has('nosombras');
renderer.shadowMap.type = THREE.PCFShadowMap;
$('juego').appendChild(renderer.domElement);

const LARGO = Number(Q.get('len')) || LARGO_DEF;
const circuito = crearCircuitoDelDia(semilla, LARGO, Q.get('rule'));
circuito.dia = circuito.dia || Q.has('day') || (circuito.puerto && !Q.get('estilo'));
circuito.estilo = (circuito.dia || (circuito.ciudad && !Q.get('estilo')) || ((circuito.regla.id === 'noche' || circuito.navidad) && !Q.get('estilo'))) ? '' : (['atardecer', 'lluvia', 'comic'].includes(Q.get('estilo')) ? Q.get('estilo') : (Q.get('estilo') === 'neon' ? '' : 'atardecer'));
// perfil del jugador (monedas, tienda, garaje) e idioma
const suspension = new Suspension();
// la misma cámara para todos los coches (ninguno ve más que otro), alta para que la pickup no tape la carretera
const CAMARA = { arriba: 0.6, atras: -0.5 };
const perfil = (DEMO || new URLSearchParams(location.search).has('todo')) ? Perfil.pruebaTodo() : new Perfil();
const datosDemo = DEMO ? prepararDemo(perfil, semilla, circuito) : null;
ponerIdioma(detectar(perfil.d.idioma));
// solo puntúa (monedas, ranking) el tramo de HOY, sin trucos de URL
const puntua = !DEMO && !Q.has('todo') && !Q.has('seed') && !MAPA && !Q.has('len') && !Q.has('rule') && !Q.has('day') && !BOT;
// Mapas de Navidad jugados más tarde: los regalos siguen sumando para los premios (solo en este perfil; el recuento online ya está cerrado)
const mapaNav = (MAPA === 20261224 || MAPA === 20261225) && !DEMO && !Q.has('todo') && !Q.has('len') && !Q.has('rule') && !Q.has('day') && !BOT;
// Nochebuena: todos estrenan el gorro de Papá Noel puesto (una sola vez; luego cada uno puede quitárselo en el garaje)
if (circuito.navidad && !MAPA && !DEMO && !perfil.d.gorroNav) { perfil.d.gorroNav = true; perfil.d.poseidos['gorro:papanoel'] = true; perfil.d.equipo.gorro = 'papanoel'; perfil.guardar(); }
let ui = null;
const mundo = construirMundo(circuito, renderer);
const { scene, sol, dirSol, AC, NOCHE, NEON, EST, trozos } = mundo;
let nFrame = 0;
// los árboles/rocas a más de 560 m ya casi no se ven entre la niebla: no se dibujan (se revisa cada 8 fotogramas)
function recortarLejos() { if ((nFrame++ & 7) !== 0) return; const cx = camera.position.x, cz = camera.position.z, R2 = radioVis * radioVis; const Rc2 = radioCerca * radioCerca, Rm2 = radioMedio * radioMedio; for (const t of trozos) { const u = t.userData, dx = u.cx - cx, dz = u.cz - cz, d2 = dx * dx + dz * dz; t.visible = u.lod === 'cerca' ? d2 < Rc2 : u.lod === 'lejos' ? (d2 >= Rc2 && d2 < Rm2 && d2 < R2) : u.lod === 'lejano' ? (d2 >= Rm2 && d2 < R2) : u.lod === 'det' ? d2 < (u.rDet * radioDet) ** 2 : d2 < R2; } }
{ const h = (n) => '#' + n.toString(16).padStart(6, '0'); document.documentElement.style.setProperty('--ac', h(AC.a)); document.documentElement.style.setProperty('--ac2', h(AC.b)); if (NOCHE) document.body.classList.add('noche'); }

const camera = new THREE.PerspectiveCamera(62, 1, 1, 3200);
// brillo (bloom): activado por defecto en ordenador; se cambia en el panel TUNE
const esTactil = ('ontouchstart' in window) || Q.has('touch');
let fxOn = Q.has('nofx') ? false : (Q.has('fx') ? true : (() => { try { const v = localStorage.getItem('fx-v1'); return v === null ? !esTactil : v === '1'; } catch (e) { return !esTactil; } })());
let composer = null, bloom = null;
let glow = (() => { try { const v = parseFloat(localStorage.getItem('glow-v2')); return isNaN(v) ? 0.2 : v; } catch (e) { return 0.2; } })();
function crearComposer() {
  const rt = new THREE.WebGLRenderTarget(LW(), LH(), { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(LW(), LH());
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(LW(), LH()), NOCHE ? glow : 0.15, 0.4, NOCHE ? 0.82 : 0.95);
  composer.addPass(bloom); composer.addPass(new OutputPass());
}
// faros: ilumina la carretera de noche
const faro = new THREE.SpotLight(0xdfe8ff, NOCHE ? (circuito.regla.id === 'noche' ? 3200 : circuito.ciudad ? 420 : 800) : 0, circuito.regla.id === 'noche' ? 150 : 110, 0.55, 0.7, 1.4);
scene.add(faro, faro.target); faro.visible = !!NOCHE;   // de día las luces apagadas no cuentan: cada luz extra encarece cada píxel de toda la escena
// luz de relleno sobre el coche para que se vea bien de noche
const luzCoche = new THREE.PointLight(0xfff4e8, NOCHE ? (circuito.regla.id === 'noche' ? 40 : circuito.ciudad ? 9 : 28) : 0, 16, 1.5);
scene.add(luzCoche); luzCoche.visible = !!NOCHE;
const quietoScroll = () => { for (const e of [document.body, document.documentElement, document.scrollingElement]) if (e && (e.scrollTop || e.scrollLeft)) { e.scrollTop = 0; e.scrollLeft = 0; } if (scrollX || scrollY) scrollTo(0, 0); };
addEventListener('scroll', quietoScroll, true);
function ajustar() { aplicarGiro(); quietoScroll(); renderer.setSize(LW(), LH()); camera.aspect = LW() / LH(); camera.updateProjectionMatrix(); if (composer) { composer.setSize(LW(), LH()); } }
addEventListener('resize', ajustar); ajustar();
const dbgGuardado = (() => { try { return localStorage.getItem('dbg') === '1'; } catch (e) { return false; } })();
// 5 toques seguidos en el logo SIDEWAYS activan/desactivan el cuadro de diagnóstico (la app instalada no admite ?dbg)
{ let toques = 0, tUlt = 0; const lg = document.getElementById('logo'); if (lg) lg.addEventListener('click', () => { const ahora = Date.now(); toques = ahora - tUlt < 1500 ? toques + 1 : 1; tUlt = ahora; if (toques >= 5) { toques = 0; try { localStorage.setItem('dbg', dbgGuardado ? '0' : '1'); } catch (e) {} location.reload(); } }); }
if (Q.has('dbg') || dbgGuardado) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:40px;top:40px;z-index:99999;background:#000c;color:#0f0;font:11px monospace;padding:6px;white-space:pre;pointer-events:none'; document.body.appendChild(d);
  setInterval(() => { const r = (id) => { const e = document.getElementById(id); if (!e) return '-'; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(','); };
    d.textContent = ['inner ' + innerWidth + 'x' + innerHeight, 'screen ' + screen.width + 'x' + screen.height, 'vv ' + (window.visualViewport ? Math.round(visualViewport.width) + 'x' + Math.round(visualViewport.height) : '-'), 'sonda ' + sonda.offsetWidth + 'x' + sonda.offsetHeight, 'LW/LH ' + LW() + 'x' + LH(), 'rot ' + girado() + ' standalone ' + instalada(), 'scroll ' + document.body.scrollTop + ',' + document.documentElement.scrollTop + ',' + scrollY, 'body ' + r('juego'), 'cuenta ' + r('cuenta') + ' fs ' + (document.getElementById('cuenta') ? getComputedStyle(document.getElementById('cuenta')).fontSize : '-'), 'aviso ' + r('aviso'), 'hud ' + r('hud'), 'dpr ' + devicePixelRatio, 'ua ' + navigator.userAgent.slice(-40)].join('\n'); }, 500); }
addEventListener('pageshow', () => [0, 200, 800].forEach((ms) => setTimeout(ajustar, ms)));
[150, 600, 1500, 3000].forEach((ms) => setTimeout(ajustar, ms));
// iPhone (pantalla de inicio): al girar el móvil el tamaño tarda en actualizarse; se vuelve a medir hasta que coincida
addEventListener('orientationchange', () => [60, 300, 800, 1600].forEach((ms) => setTimeout(ajustar, ms)));
if (window.visualViewport) visualViewport.addEventListener('resize', ajustar);
setInterval(() => { quietoScroll(); const s = renderer.getSize(new THREE.Vector2()); if (s.x !== LW() || s.y !== LH() || girado() !== quiereGiro()) ajustar(); }, 600);

// ---------- coche ----------
let modelo = null;
let estado;   // menu | cuenta | carrera | fin (se asigna más abajo)
function opcionesCoche() {
  const eq = perfil.d.equipo, pv = (ui && ui.previas) || {};
  const v = (cat) => POR_ID[clave(cat, pv[cat] || eq[cat])].valor;
  const o = { gorro: v('gorro'), luces: v('luces'), color: v('pintura'), franja: v('franja'), estiloFranja: v('estiloFranja'), acabado: v('acabado'), llantas: v('llantas'), rines: v('rines'), aleron: v('aleron'), llama: v('llama'), llamaEstilo: POR_ID[clave('llama', pv.llama || eq.llama)].estilo || null, modelo: v('coche'), numero: pv.__numero || perfil.d.numero };
  { const nid = pv.neon || eq.neon; if (nid && nid !== 'ninguno') o.neon = POR_ID[clave('neon', nid)].valor; }
  if (EST === 'lluvia' || EST === 'comic') return o;
  if (o.neon === undefined && NOCHE && EST !== 'atardecer' && !circuito.ciudad) o.neon = AC.a;
  o.ligero = estado !== 'menu';
  o.interior = true;   // tu coche enseña el interior también en carrera (los fantasmas no)
  return o;
}
function valorVista(cat) { const pv = (ui && ui.previas) || {}; return POR_ID[clave(cat, pv[cat] || perfil.d.equipo[cat])].valor; }
const humoPropio = () => perfil.d.equipo.humo !== 'blanco';
const estudio = crearEstudio();
const guia = crearGuia();
// coches ya montados: montar uno cuesta mucho en un móvil, así que abrir el garaje, probar algo ya visto o salir a correr no lo repite
const montados = new Map();
function construirModelo() {
  const op = opcionesCoche(), firma = JSON.stringify(op);
  if (modelo) { if (modelo.raiz.parent) modelo.raiz.parent.remove(modelo.raiz); }
  const hecho = montados.get(firma);
  if (hecho) { montados.delete(firma); montados.set(firma, hecho); modelo = hecho; scene.add(modelo.raiz); modelo.raiz.scale.setScalar(1); window.__tm = 'guardado'; return; }
  const t0 = performance.now(); modelo = crearCoche(op); const t1 = performance.now();
  montados.set(firma, modelo);
  if (montados.size > 8) { const [vieja, m] = montados.entries().next().value; montados.delete(vieja); m.raiz.traverse((x) => { if (x.isMesh) { x.geometry?.dispose?.(); x.material.dispose?.(); } }); }
  if (EST === 'comic') {   // contorno negro: copia por dentro un poco más grande
    const hull = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide }), lista = [];
    modelo.raiz.traverse((o) => { if (o.isMesh) lista.push(o); });
    for (const o of lista) { const h = new THREE.Mesh(o.geometry, hull); h.scale.setScalar(1.07); o.add(h); }
  }
  scene.add(modelo.raiz); modelo.raiz.scale.setScalar(1);
  // compila ya los shaders (también el de las llamas del boost): así no hay tirón la primera vez que salen
  try { for (const l of modelo.llamas) l.visible = true; renderer.compile(scene, camera); for (const l of modelo.llamas) l.visible = false; } catch (e) {}
  window.__tm = Math.round(t1 - t0) + '+' + Math.round(performance.now() - t1);   // ms en crear el coche + compilar
}
// lluvia: rayas que caen alrededor de la cámara
let lluvia = null;
if (EST === 'lluvia') {
  const n = 900, p = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 25, z = Math.random() * 70 - 10; p.set([x, y, z, x - 0.15, y + 1.1, z + 0.1], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  lluvia = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaab8d8, transparent: true, opacity: 0.35, fog: false }));
  lluvia.frustumCulled = false; camera.add(lluvia); scene.add(camera);
  lluvia.position.set(0, -6, -10);
}
construirModelo();
const coche = nuevoCoche(circuito);
let nRegalosVisto = 0;
let atasco = 0, yaRodo = false;   // si el coche se queda clavado más de 2 s, vuelve solo a la carretera (+3 s, igual que la tecla F)
let hits = 0, ultHit = -9;   // golpes contra barreras/árboles (cada impacto una vez, con pausa de 0,6 s; cuenta también los roces)
let grab = new Grabador(), recuperarPend = false, stDerrape = 0, stBoost = 0, stGolpes = 0, stSaltos = 0, yaAire = false;

// ---------- polvo ----------
const polvoTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
})();
// marcas de derrape en el suelo
const MARCAS = 3600;
const marcasMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1.25), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), MARCAS);
marcasMesh.frustumCulled = false; marcasMesh.count = 0; marcasMesh.setColorAt(0, new THREE.Color(0x0c0c0e)); scene.add(marcasMesh);
const _cMarca = new THREE.Color(), _qp = new THREE.Quaternion(), _ex = new THREE.Vector3(1, 0, 0);
const COL_MARCA = { asphalt: 0x0a0a0c, tierra: 0x2b1b0e, gravel: 0x4d3f2b, fuera: 0x1c2512 };
let marcaIdx = 0, marcaN = 0; const ultRueda = {};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), _p = new THREE.Vector3(), _e1 = new THREE.Vector3(1, 1, 1), _ey = new THREE.Vector3(0, 1, 0);
// Las marcas salen de la posición REAL de cada rueda trasera (según el modelo de ese coche) y siguen su trayectoria
function dejarMarcas() {
  const esc = circuito.regla.escala, sr = Math.sin(coche.rumbo), cr = Math.cos(coche.rumbo);
  modelo.ruedas.forEach((r, i) => {
    if (r.delantera && coche.derrape < 3.5) { delete ultRueda[i]; return; }   // las delanteras solo marcan en derrapes fuertes
    const lx = r.pivote.position.x * esc, lz = r.pivote.position.z * esc;
    const px = coche.x + cr * lx + sr * lz, pz = coche.z - sr * lx + cr * lz;      // x del modelo = derecha del coche, z = delante
    const ult = ultRueda[i], dist = ult ? Math.hypot(px - ult.x, pz - ult.z) : 0;
    if (ult && dist < 0.5) return;
    const seguido = ult && dist < 8, ang = seguido ? Math.atan2(px - ult.x, pz - ult.z) : Math.atan2(coche.vx, coche.vz);
    const n = seguido ? Math.ceil(dist / 0.5) : 1;                                    // si el fotograma avanzó mucho, se rellenan las marcas intermedias: nunca quedan huecos
    const sa = Math.sin(ang), ca = Math.cos(ang);
    _cMarca.setHex(circuito.nieve ? 0x56627a : coche.fuera ? COL_MARCA.fuera : (COL_MARCA[circuito.superficie] || COL_MARCA.asphalt));
    for (let k = 1; k <= n; k++) {
      const qx = (seguido ? ult.x + (px - ult.x) * k / n : px) - sa * 0.56, qz = (seguido ? ult.z + (pz - ult.z) * k / n : pz) - ca * 0.56;   // el borde delantero de la marca queda justo en la rueda, nunca por delante
      // la marca se apoya en el terreno: sigue su altura y su pendiente (así no se hunde ni flota en cuestas, tierra, grava o hierba)
      const hF = circuito.alturaSuelo(qx + sa * 0.6, qz + ca * 0.6, coche.pista), hB = circuito.alturaSuelo(qx - sa * 0.6, qz - ca * 0.6, coche.pista);
      _qy.setFromAxisAngle(_ey, ang); _qp.setFromAxisAngle(_ex, -Math.atan2(hF - hB, 1.2)); _q.copy(_qy).multiply(_qp).multiply(_qf);
      _p.set(qx, (hF + hB) / 2 + (coche.fuera ? 0.16 : 0.09), qz);
      marcasMesh.setColorAt(marcaIdx, _cMarca);
      _e1.set(Math.max(0.6, r.w / 0.3), 1, 1);
      _m.compose(_p, _q, _e1); marcasMesh.setMatrixAt(marcaIdx, _m);
      marcaIdx = (marcaIdx + 1) % MARCAS; marcaN = Math.min(MARCAS, marcaN + 1);
    }
    ultRueda[i] = { x: px, z: pz };
  });
  marcasMesh.instanceColor.needsUpdate = true;
  marcasMesh.count = marcaN; marcasMesh.instanceMatrix.needsUpdate = true;
}
const polvo = [];
for (let i = 0; i < 70; i++) {
  const m = new THREE.SpriteMaterial({ map: polvoTex, transparent: true, depthWrite: false, opacity: 0 });
  const s = new THREE.Sprite(m); s.visible = false; scene.add(s);
  polvo.push({ s, vida: 0, vx: 0, vy: 0, vz: 0, max: 1 });
}
let polvoIdx = 0;
function emitirPolvo(x, y, z, vx, vz, tam, color, vida = 0.9) {
  const p = polvo[polvoIdx++ % polvo.length];
  p.s.position.set(x, y + 0.2, z); p.vx = vx; p.vz = vz; p.vy = 1.2 + Math.random() * 0.8; p.vida = p.max = vida * (0.7 + Math.random() * 0.6);
  p.tam = tam; p.s.material.color.setHex(color); p.s.visible = true;
}
function actualizarPolvo(dt) {
  for (const p of polvo) {
    if (p.vida <= 0) { p.s.visible = false; continue; }
    p.vida -= dt; const t = 1 - Math.max(0, p.vida) / p.max;
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt * (1 - t); p.s.position.z += p.vz * dt;
    p.s.scale.setScalar(p.tam * (1 + t * 2.4)); p.s.material.opacity = 0.55 * (1 - t) * (1 - t);
  }
}

// ---------- entrada ----------
// (el antiguo panel TUNE se quitó: nadie puede cambiar las físicas) borra lo que alguien hubiera tocado
try { localStorage.removeItem('tune-v2'); } catch (e) {}
// ---------- minimapa ----------
const cvMapa = $('mapa'), gm = cvMapa.getContext('2d'), baseMapa = document.createElement('canvas');
baseMapa.width = cvMapa.width; baseMapa.height = cvMapa.height;
const mm = (() => {
  const P = circuito.todos; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const p of P) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); }
  const W = cvMapa.width, m = 26, esc = Math.min((W - 2 * m) / (b - a || 1), (W - 2 * m) / (d - c || 1));
  const ox = (W - (b - a) * esc) / 2 - a * esc, oy = (W - (d - c) * esc) / 2 - c * esc;
  return { esc, X: (x) => x * esc + ox, Y: (z) => z * esc + oy };   // girado 180°: la salida queda abajo y la meta arriba
})();
{
  const g = baseMapa.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
  const traza = (pts, col, w) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(mm.X(p.x), mm.Y(p.z)) : g.moveTo(mm.X(p.x), mm.Y(p.z))); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const main = circuito.pts.slice(1);
  traza(main, 'rgba(255,255,255,.22)', 11); traza(main, '#e9eefc', 5);
  for (const r of circuito.ramas) { traza(r.pts, 'rgba(255,170,0,.25)', 9); traza(r.pts, '#ffae1a', 4); }
  const f = main[main.length - 1], s0 = main[0];
  for (const s of circuito.checks) { const p = main[Math.min(main.length - 1, Math.round(s / circuito.paso))]; g.fillStyle = '#ffb020'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.beginPath(); g.arc(mm.X(p.x), mm.Y(p.z), 6, 0, 6.3); g.fill(); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(mm.X(f.x), mm.Y(f.z), 7, 0, 6.3); g.fill();
  g.fillStyle = '#19e6ff'; g.beginPath(); g.arc(mm.X(s0.x), mm.Y(s0.z), 6, 0, 6.3); g.fill();
}
function dibujarMapa() {
  gm.clearRect(0, 0, cvMapa.width, cvMapa.height); gm.drawImage(baseMapa, 0, 0);
  const x = mm.X(coche.x), y = mm.Y(coche.z);
  gm.fillStyle = '#ff2bd6'; gm.strokeStyle = '#fff'; gm.lineWidth = 3;
  gm.beginPath(); gm.arc(x, y, 10, 0, 6.3); gm.fill(); gm.stroke();
}
const teclas = {};
const TECLAS_BOOST = ['ShiftLeft', 'ShiftRight', 'KeyE', 'KeyQ', 'KeyB', 'ControlRight', 'Enter', 'Slash', 'Period', 'KeyC'];
let boostFijo = false;   // un toque activa el boost hasta vaciar la barra (otro toque lo corta)
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  teclas[e.code] = true;
  if (TECLAS_BOOST.includes(e.code) && !e.repeat && estado === 'carrera') boostFijo = !boostFijo;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR') reiniciar();
  if ((e.code === 'Escape' || e.code === 'KeyP') && estado !== 'menu') alternarPausa();
  if (e.code === 'KeyF') recuperar();
  if (e.code === 'KeyG' && !e.repeat && estado !== 'menu') alternarFantasmas();
  if ((e.code === 'Enter' || e.code === 'Space') && estado === 'menu' && !(ui && ui.panelAbierto())) empezar();
});
addEventListener('keyup', (e) => { teclas[e.code] = false; });
const tactil = { boost: false, izq: false, der: false, gas: false, freno: false, mano: false };
function botonTactil(id, clave) {
  const el = $(id); if (!el) return;
  const on = (e) => { if (clave === 'boost' && estado === 'carrera') boostFijo = !boostFijo; tactil[clave] = clave !== 'boost';  el.classList.add('on'); e.preventDefault(); };
  const off = (e) => { tactil[clave] = false; el.classList.remove('on'); e.preventDefault(); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
// pausa: congela la física, el cronómetro y el sonido; ofrece continuar, reiniciar, sonido, garaje o menú principal
let pausado = false;
function pintarSonidoPausa() { $('p-sonido').textContent = t(sonido.estaSilenciado() ? 'snd_off' : 'snd_on'); }
function ponerPausa(si) {
  if (si && (estado === 'menu' || estado === 'fin')) return;
  pausado = si; if (si) acc = 0; $('pausa').classList.toggle('oculto', !si); if (si) { pintarSonidoPausa(); pintarBotonFant(); sonido.actualizar({ activo: false, dt: 0.016 }); }
}
function alternarPausa() { if (estado === 'fin') { volverAlMenu(); return; } ponerPausa(!pausado); }
$('b-menu').addEventListener('click', () => { if (estado !== 'menu') alternarPausa(); });
$('b-reiniciar').addEventListener('click', () => { if (estado !== 'menu') reiniciar(); });
$('p-seguir').onclick = () => ponerPausa(false);
$('p-reiniciar').onclick = () => { ponerPausa(false); reiniciar(); };
$('p-sonido').onclick = () => { sonido.silenciar(!sonido.estaSilenciado()); pintarSonidoPausa(); const m = document.getElementById('mute'); if (m) m.textContent = sonido.estaSilenciado() ? '🔇' : '🔊'; };
$('p-fant').onclick = () => alternarFantasmas();
$('p-garaje').onclick = () => { ponerPausa(false); volverAlMenu(); ui.mostrar('garaje'); };
$('p-menu').onclick = () => { ponerPausa(false); volverAlMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && (estado === 'carrera' || estado === 'cuenta')) ponerPausa(true); });
// iPhone y iPad (Safari ignora user-scalable=no): sin lupa al mantener un mando y sin zoom con el doble toque en plena carrera
{ const corta = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const ev of ['touchstart', 'touchmove', 'touchend']) $('tactil').addEventListener(ev, corta, { passive: false });   // los mandos van con eventos pointer: siguen igual
  document.addEventListener('touchend', (e) => { if (e.target.closest && e.target.closest('button,a,input,select,textarea,label')) return; if (estado === 'carrera' || estado === 'cuenta' || e.target.tagName === 'CANVAS') corta(e); }, { passive: false });
  for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, (e) => { if (!(e.target.closest && e.target.closest('input,textarea'))) corta(e); }, { passive: false }); }
botonTactil('b-izq', 'izq'); botonTactil('b-der', 'der'); botonTactil('b-gas', 'gas'); botonTactil('b-freno', 'freno'); botonTactil('b-mano', 'mano'); botonTactil('b-boost', 'boost');
if ('ontouchstart' in window || Q.has('touch')) { document.body.classList.add('tactil'); ajustar(); }
if (M2) {
  document.body.classList.add('m2');
  // deslizar el pulgar de DRIFT a BOOST lo activa sin soltar el derrape (el dedo sigue "cogido" en DRIFT)
  let encima = false;
  $('b-mano').addEventListener('pointermove', (e) => {
    const ya = document.elementFromPoint(e.clientX, e.clientY) === $('b-boost');
    if (ya && !encima && estado === 'carrera') boostFijo = !boostFijo;
    encima = ya;
  });
}
// móvil: al primer toque se intenta pantalla completa y bloquear en horizontal (Android). En iPhone solo vale girar el móvil.
if (document.body.classList.contains('tactil') && !Q.has('touch')) {
  const bloquear = () => { removeEventListener('pointerdown', bloquear, true);
    try { const el = document.documentElement; const p = !document.fullscreenElement && el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : Promise.resolve();
      Promise.resolve(p).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) {} };
  addEventListener('pointerdown', bloquear, true);
}

function leerEntrada() {
  const k = teclas;
  const izq = k.KeyA || k.ArrowLeft || tactil.izq, der = k.KeyD || k.ArrowRight || tactil.der;
  return {
    gas: (k.KeyW || k.ArrowUp || tactil.gas || (M2 && estado === 'carrera' && !(tactil.freno || k.KeyS || k.ArrowDown))) ? 1 : 0,
    freno: (k.KeyS || k.ArrowDown || tactil.freno) ? 1 : 0,
    // el eje +x del mundo queda a la izquierda de la cámara: derecha = rumbo decreciente
    giro: (izq ? 1 : 0) - (der ? 1 : 0),
    mano: !!(k.Space || tactil.mano),
    boost: boostFijo || TECLAS_BOOST.some(c => k[c]) || tactil.boost
  };
}

// ---------- estado de la partida ----------
estado = 'menu';      // menu | cuenta | carrera | fin
let cuenta = 0, tCuenta = 0, mejor = Number((() => { try { return localStorage.getItem('mejor-' + semilla); } catch (e) { return 0; } })()) || 0, tFin = 0;
const fmt = fmtTiempo;

function textosMenu() {
  aplicar();
  $('m-nombre').textContent = circuito.nombre;
  $('m-fecha').textContent = (MAPA ? t('maps_old') : t('daily')) + ' / ' + fechaDe(semilla);
  $('m-datos').textContent = circuito.zona + '  ·  ' + (circuito.largo / 1000).toFixed(2) + ' km  ·  ' + SUPERFICIES[circuito.superficie].nombre;
  const rg = reglaTxt(circuito.regla);
  $('m-regla').textContent = rg.nombre; $('m-regla-desc').textContent = rg.desc; $('regla-hud').textContent = rg.nombre;
  if (circuito.nieve) $('hits').style.display = 'none';   // en la nieve el contador de golpes no pinta nada
  if (circuito.regla.sinNitro) for (const id of ['tbar', 'tlabel', 'b-boost', 'm-tip', 'm-tip2']) $(id).style.display = 'none';   // NO BOOST: fuera la barra, el botón y los consejos del boost
  if (circuito.regla.regalos) for (const id of ['m-tip', 'm-tip2']) $(id).textContent = t('gift_tip');
  if (ui) ui.refrescar();
}
// Cuenta atrás hasta el cambio de tramo (23:00 hora de Madrid). Solo en el tramo diario.
(function relojTramo() {
  const caja = $('m-reloj'), tx = $('m-reloj-t');
  if (!caja || !tx) return;
  if (MAPA || Q.has('seed') || DEMO) { caja.style.display = 'none'; return; }
  const dos = (n) => String(n).padStart(2, '0');
  const tic = () => {
    const ahora = new Date(), fin = finDelDia(ahora);
    const s = Math.max(0, Math.floor((fin - ahora.getTime()) / 1000));
    tx.textContent = dos(Math.floor(s / 3600)) + ':' + dos(Math.floor(s % 3600 / 60)) + ':' + dos(s % 60);
    if (s === 0 && estado === 'menu') setTimeout(() => location.reload(), 1500);   // nuevo día: carga el mapa nuevo
  };
  tic(); setInterval(tic, 1000);
})();
function textoMejor() { if (ui) ui.pintarMejor(); }
$('m-correr').addEventListener('click', () => empezar());
$('f-otra').addEventListener('click', () => reiniciar());

let avisoPuerta = false, cpIdx = 0, splits = [], splitsMejor = (() => { try { return JSON.parse(localStorage.getItem('splits-' + semilla) || 'null'); } catch (e) { return null; } })();
let cpT = 0;
function pasarCheckpoint() {
  sonido.pip('check');
  const tc = coche.tiempo, i = cpIdx++, n = circuito.checks.length;
  splits.push(tc);
  const el = $('cp'); el.className = 'it on';
  el.querySelector('.cp1').textContent = t('checkpoint') + ' ' + (i + 1) + ' / ' + n;
  if (splitsMejor && splitsMejor[i] != null) {
    const d = tc - splitsMejor[i];
    el.querySelector('.cp2').textContent = (d <= 0 ? '-' : '+') + Math.abs(d).toFixed(2);
    el.querySelector('.cp3').textContent = t('vs_best');
    el.classList.add(d <= 0 ? 'mejor' : 'peor');
  } else { el.querySelector('.cp2').textContent = fmt(tc); el.querySelector('.cp3').textContent = t('first_split'); el.classList.add('nuevo'); }
  clearTimeout(cpT); cpT = setTimeout(() => el.classList.remove('on'), 1900);
}
// ---------- fantasmas: tu mejor carrera, la de tus amigos y la de la gente del top (hasta 3 a la vez) ----------
let fantasmas = [], tCarrera = 0, trayecto = new GrabadoraTray();
const GRIS_FANT = 0x9aa0a8;
const COLORES_FANT = [null, 0x35d0ff, 0xb8ff4a, 0xff7ad9];
function opcionesFantasma(i) { const o = opcionesCoche(); o.numero = i === 0 ? perfil.d.numero : String(10 + i * 11); if (i > 0) { o.color = COLORES_FANT[i % 4] || 0x35d0ff; } return o; }
// cartel con el nombre sobre cada fantasma
function etiquetaNombre(texto, color) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
  g.font = 'italic 900 64px Rajdhani, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(texto).width + 44); g.fillStyle = 'rgba(8,10,18,.72)'; g.beginPath(); g.roundRect(256 - w / 2, 16, w, 96, 30); g.fill();
  g.lineWidth = 4; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.fillText(texto, 256, 66, 470);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, depthWrite: false }));
  s.scale.set(2.3, 0.575, 1); s.position.y = 2.3; s.material.opacity = 0.85; s.renderOrder = 999; return s;
}
function reiniciarFantasmas() {
  for (const f of fantasmas) scene.remove(f.malla);
  fantasmas = [];
  if (Q.has('noghost') || BOT) return;
  const lista = cargarFantasmas(semilla), act = activosFant();
  act.forEach((id, i) => {
    const d = lista.find((x) => x.id === id); if (!d) return;
    try {
      const pts = decodificarTray(d), m = crearCoche(opcionesFantasma(i)); m.raiz.scale.setScalar(circuito.regla.escala);
      m.raiz.traverse((x) => { if (x.isMesh) { if (x.material.blending === THREE.AdditiveBlending || x.renderOrder === 2) { x.visible = false; return; } x.castShadow = false; const o = x.material; x.material = new THREE.MeshLambertMaterial({ color: GRIS_FANT, transparent: true, opacity: 0.45, depthWrite: false }); } });
      m.raiz.visible = false; scene.add(m.raiz);
      { const nom = (d.id === 'yo' ? (perfil.d.nombre || t('gh_you')) : (d.nombre || 'Ghost')); const col = '#' + (i === 0 ? 'ffffff' : (COLORES_FANT[i % 4] || 0x35d0ff).toString(16).padStart(6, '0')); m.raiz.add(etiquetaNombre('👻 ' + nom, col)); }
      fantasmas.push({ pts, nombre: d.nombre, tiempo: d.tiempo, malla: m.raiz, m, pos: {}, ult: null });
    } catch (e) {}
  });
}
// ver / ocultar los fantasmas en plena carrera (tecla G o botón de la pausa); se recuerda
let verFant = (() => { try { return !localStorage.getItem('fantasmas-ocultos'); } catch (e) { return true; } })();
function pintarBotonFant() { $('p-fant').textContent = t(verFant ? 'gh_on' : 'gh_off'); }
function alternarFantasmas() {
  verFant = !verFant; try { if (verFant) localStorage.removeItem('fantasmas-ocultos'); else localStorage.setItem('fantasmas-ocultos', '1'); } catch (e) {}
  pintarBotonFant(); if (!pausado && estado !== 'menu') avisar(t(verFant ? 'gh_on' : 'gh_off'), 900);
}
function pintarFantasmas() {
  for (const f of fantasmas) {
    const ok = verFant && !fantasmasOff && (estado === 'carrera' || estado === 'fin') && muestrear(f.pts, estado === 'fin' ? tFin : tCarrera, f.pos);
    f.malla.visible = !!ok; if (!ok) continue;
    f.malla.position.set(f.pos.x, f.pos.y, f.pos.z); f.malla.rotation.set(0, f.pos.rumbo, 0, 'YXZ');
    const dd = f.ult ? Math.hypot(f.pos.x - f.ult.x, f.pos.z - f.ult.z) : 0; f.ult = { x: f.pos.x, z: f.pos.z };
    for (const r of f.m.ruedas) r.giro.rotation.x += dd / r.r;
  }
}
function resetCoche() {
  cpIdx = 0; avisoPuerta = false; splits = []; $('cp').classList.remove('on');
  guardarIntento();
  grab = new Grabador(); recuperarPend = false; atasco = 0; yaRodo = false; stDerrape = stBoost = stGolpes = stSaltos = 0; yaAire = false; hits = 0; ultHit = -9; $('hits').textContent = '💥 HITS 0';
  marcaN = 0; marcaIdx = 0; marcasMesh.count = 0; for (const k in ultRueda) delete ultRueda[k];   // cada carrera empieza sin marcas (si no se pone a 0 el índice, reaparecen las de la anterior)
  Object.assign(coche, nuevoCoche(circuito)); suspension.reiniciar(); trayecto = new GrabadoraTray(); tCarrera = 0; reiniciarFantasmas();
  camPos.set(0, 0, 0); camInit = false;
}
// reto del día: el coche cambia de tamaño poco a poco durante la cuenta atrás (solo visual; la física ya usa el tamaño final)
// aviso grande al salir: de dónde sale el turbo hoy
function explicarRegalos() {
  let el = $('como-regalos');
  if (!el) { el = document.createElement('div'); el.id = 'como-regalos'; el.className = 'it'; el.style.cssText = 'position:fixed;left:50%;top:13%;transform:translateX(-50%);width:max-content;max-width:92vw;text-align:center;font-size:clamp(20px,3.6vw,38px);line-height:1.15;color:#fff;background:linear-gradient(90deg,#d4141c,#14803a);padding:.35em .9em;border-radius:12px;box-shadow:0 8px 30px #000a;pointer-events:none;z-index:4;white-space:pre-line;transition:opacity .4s'; document.body.appendChild(el); }
  // en móvil tapa la carretera: pequeño, 2,5 s (se va antes de la salida) y solo la primera vez que se corre
  const enMovil = document.body.classList.contains('tactil');
  if (enMovil) { if (el.visto) return; el.visto = true; el.style.fontSize = '15px'; el.style.top = '9%'; }
  el.textContent = t('gift_how'); el.style.opacity = 1; clearTimeout(el.h); el.h = setTimeout(() => { el.style.opacity = 0; }, enMovil ? 2500 : 7000);
}
function retoDelDia() { const r = circuito.regla; if (r.regalos) { explicarRegalos(); return; } if (r && r.id !== 'pura') { const x = reglaTxt(r); avisar(t('today_challenge') + ': ' + x.nombre, 3200); } }
function escalaVisual() {
  const e = circuito.regla.escala; if (!modelo || e === 1) return;
  const p = estado === 'menu' ? 0 : estado === 'cuenta' ? Math.max(0, Math.min(1, (3.99 - cuenta) / 3.6)) : 1, k = p * p * (3 - 2 * p);
  modelo.raiz.scale.setScalar(1 + (e - 1) * k);
}
function empezar() {
  if (estado !== 'menu') return;
  $('menu').classList.add('oculto'); $('pantalla').classList.add('oculto'); document.body.classList.remove('menu-activo', 'con-panel', 'fin-activo', 'vitrina'); escenario.poner(null); modelo.raiz.visible = true; $('hud').classList.remove('oculto');
  estado = 'cuenta'; cuenta = 3.99; construirModelo(); resetCoche(); retoDelDia();
}
function reiniciar() {
  pausado = false; $('pausa').classList.add('oculto');
  boostFijo = false;
  if (estado === 'menu') return;
  $('fin').classList.add('oculto'); $('hud').classList.remove('oculto'); document.body.classList.remove('fin-activo');
  estado = 'cuenta'; cuenta = 3.99; resetCoche(); retoDelDia();
}
function recuperar() {
  if (estado !== 'carrera') return;
  // vuelve a la carretera en el punto actual, parado, con 3 s de penalización (se aplica en el siguiente paso de física, así queda grabado)
  recuperarPend = true;
  avisar('+3 s', 900);
}
function volverAlMenu() {
  pausado = false; $('pausa').classList.add('oculto');
  boostFijo = false; estado = 'menu'; $('fin').classList.add('oculto'); $('hud').classList.add('oculto'); document.body.classList.remove('fin-activo');
  document.body.classList.add('menu-activo'); construirModelo(); resetCoche(); tMenu = 0; menuAng = 0.75; menuAlt = 0; menuZoom = 1; ui.refrescar();
}
let avisoT = 0;
function avisar(txt, ms = 900) { const el = $('aviso'); el.textContent = txt; el.classList.add('on'); clearTimeout(avisoT); avisoT = setTimeout(() => el.classList.remove('on'), ms); }

// ---------- cámara ----------
let secretoVisto = 0; setInterval(() => { if (coche.secreto && !secretoVisto) { avisar('SECRET CONTAINER!  FULL BOOST', 1800); sonido.pip('meta'); } secretoVisto = coche.secreto; }, 80);
let campVistas = 0; setInterval(() => { const n = coche.camp || 0; if (n > campVistas) { avisar(n === 12 ? '12 / 12  HAPPY NEW YEAR!' : n + ' / 12', n === 12 ? 2200 : 700); sonido.pip('check'); } campVistas = n; }, 60);
let hundidosVistos = 0; setInterval(() => { const n = coche.hundidos || 0; if (n > hundidosVistos) avisar(circuito.lava ? 'MELTED!  +3 s' : circuito.fosos ? 'YOU FELL!  +3 s' : 'SPLASH!  +3 s', 1500); hundidosVistos = n; }, 100);
const escenario = crearEscenario({ scene, circuito, renderer, tam: () => [LW(), LH()] });   // podio, duelo y tu coche en los menús
const camPos = new THREE.Vector3(), camMira = new THREE.Vector3(); let camInit = false, camRumbo = 0, tMenu = 0, menuAng = 0.75, menuAlt = 0, menuZoom = 1, arrastrando = false, ultArrastre = 0;
// arrastrar para girar el coche (y rueda / pellizco para acercar) en el menú
{ const cv = renderer.domElement; let ult = null; const punt = new Map(); let dist0 = 0;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', (e) => { if (estado !== 'menu') return; cv.setPointerCapture(e.pointerId); punt.set(e.pointerId, e); ult = { x: e.clientX, y: e.clientY }; arrastrando = true; ultArrastre = performance.now(); if (punt.size === 2) { const [a, b] = [...punt.values()]; dist0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } });
  cv.addEventListener('pointermove', (e) => { if (!arrastrando || estado !== 'menu') return; punt.set(e.pointerId, e); ultArrastre = performance.now();
    if (punt.size === 2) { const [a, b] = [...punt.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (dist0) menuZoom = Math.max(0.55, Math.min(1.5, menuZoom * dist0 / d)); dist0 = d; return; }
    { const g = girado(), dx = g ? e.clientY - ult.y : e.clientX - ult.x, dy = g ? -(e.clientX - ult.x) : e.clientY - ult.y; menuAng -= dx * 0.012; menuAlt = Math.max(-0.6, Math.min(2.2, menuAlt + dy * 0.015)); } ult = { x: e.clientX, y: e.clientY }; });
  const fin = (e) => { punt.delete(e.pointerId); if (!punt.size) arrastrando = false; ultArrastre = performance.now(); };
  cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
  cv.addEventListener('wheel', (e) => { if (estado !== 'menu') return; menuZoom = Math.max(0.55, Math.min(1.5, menuZoom * (1 + Math.sign(e.deltaY) * 0.08))); e.preventDefault(); }, { passive: false }); }
let vistaClave = '';
function desplazarVista() {
  const W = LW(), H = LH(), con = document.body.classList.contains('con-panel');
  const vc = document.body.classList.contains('vista-coche'), k = con ? (W <= 760 ? 'b' + W + 'x' + H : 'l' + W + 'x' + H) + (vc ? 'c' : '') : 'p' + W + 'x' + H;
  if (k === vistaClave) return; vistaClave = k;
  if (!con) { if (W <= 760) camera.clearViewOffset(); else camera.setViewOffset(W, H, -Math.round(W * 0.2), -Math.round(H * 0.04), W, H); return; }   // portada: el coche a la derecha del texto
  if (W <= 760) camera.setViewOffset(W, H, 0, Math.round(H * 0.27), W, H);
  else camera.setViewOffset(W, H, -Math.round((vc ? Math.min(300, W * 0.4) : Math.min(480, W * 0.48)) * 0.5), 0, W, H);
}
function quitarVista() { if (vistaClave) { vistaClave = ''; camera.clearViewOffset(); } }
// Sensación de velocidad en los días nevados (sin nitro): copos estirados que pasan junto a la cámara y líneas en los bordes
let ventisca = null;
function crearVentisca() {
  const N = 700, base = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) base[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  const rayas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false })); rayas.frustumCulled = false; scene.add(rayas);
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; $('boostfx').after(cv);
  return { N, base, geo, rayas, cv, g: cv.getContext('2d') };
}
function actualizarVentisca() {
  if (!circuito.nieve) return;
  if (!ventisca) ventisca = crearVentisca();
  const { N, base, geo, rayas, cv, g } = ventisca, activo = estado === 'carrera';
  const k = activo ? Math.max(0, Math.min(1, (coche.kmh - 30) / 120)) : 0;
  const a = geo.attributes.position, c = camera.position, L = 36, H = 14;
  const envolver = (v, centro, lado) => centro + ((((v - centro) % lado) + lado * 1.5) % lado) - lado / 2;
  for (let i = 0; i < N; i++) {
    const x = envolver(base[i * 3] * L, c.x, L), y = envolver(base[i * 3 + 1] * H, c.y + 2, H), z = envolver(base[i * 3 + 2] * L, c.z, L);
    a.setXYZ(i * 2, x, y, z); a.setXYZ(i * 2 + 1, x + coche.vx * 0.07 * k, y + 0.07, z + coche.vz * 0.07 * k);   // más largo cuanto más rápido
  }
  a.needsUpdate = true; rayas.visible = estado !== 'menu';
  const W = Math.round(innerWidth / 2), Hc = Math.round(innerHeight / 2); if (cv.width !== W || cv.height !== Hc) { cv.width = W; cv.height = Hc; }
  g.clearRect(0, 0, W, Hc);
  if (k < 0.15) return;
  const cx = W / 2, cy = Hc * 0.5, R = Math.hypot(W, Hc) / 2;
  for (let i = 0; i < 34; i++) {
    const an = Math.random() * Math.PI * 2, r0 = R * (0.55 + Math.random() * 0.3), r1 = r0 + R * (0.12 + Math.random() * 0.3) * k, w = 0.6 + Math.random() * 2.2, nx = -Math.sin(an), ny = Math.cos(an);
    g.fillStyle = 'rgba(255,255,255,' + (0.15 + Math.random() * 0.3) * k + ')'; g.beginPath(); g.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); g.lineTo(cx + Math.cos(an) * r1 + nx * w, cy + Math.sin(an) * r1 + ny * w); g.lineTo(cx + Math.cos(an) * r1 - nx * w, cy + Math.sin(an) * r1 - ny * w); g.closePath(); g.fill();
  }
}
function actualizarCamara(dt) {
  if (Q.has('top')) { const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2, ext = Math.max(circuito.maxX - circuito.minX, circuito.maxZ - circuito.minZ); camera.position.set(cx, ext * 0.95, cz + 1); camera.up.set(0, 0, -1); camera.lookAt(cx, 0, cz); camera.fov = 45; camera.updateProjectionMatrix(); return; }
  if (estado === 'menu') {
    tMenu += dt;
    if (escenario.activo) { escenario.camara(camera); vistaClave = 'escenario'; return; }
    if (!arrastrando && performance.now() - ultArrastre > 2500 && ui && ui.tab() === 'garaje') menuAng += dt * 0.16;   // gira sola si no la tocas
    const a = window.__angMenu != null ? window.__angMenu : coche.rumbo + menuAng + (document.body.classList.contains('con-panel') ? 0 : Math.sin(tMenu * 0.25) * 0.3 - 0.3);
    const cx = coche.x, cz = coche.z, cy = coche.y;
    const rad = (document.body.classList.contains('con-panel') ? (LW() <= 760 ? 11 : document.body.classList.contains('vista-coche') ? (LH() < 520 ? 8 : 12.5) : 10) : 7.2) * menuZoom * (window.__zoomMenu || 1);
    camera.position.set(cx + Math.sin(a) * rad, cy + 1.9 + menuAlt + Math.sin(tMenu * 0.4) * 0.15, cz + Math.cos(a) * rad);
    const g = circuito.alturaSuelo(camera.position.x, camera.position.z, 1); if (camera.position.y < g + 0.9) camera.position.y = g + 0.9;
    camera.lookAt(cx, cy + 0.85, cz); camera.fov = 42; camera.updateProjectionMatrix(); desplazarVista(); return;
  }
  quitarVista();
  // el rumbo de la cámara sigue al coche con retraso; en derrape se queda algo atrás
  const objetivo = coche.rumbo;
  let dif = objetivo - camRumbo; while (dif > Math.PI) dif -= 2 * Math.PI; while (dif < -Math.PI) dif += 2 * Math.PI;
  camRumbo = camInit ? camRumbo + dif * Math.min(1, dt * 5.5) : objetivo;
  const v = Math.min(1, coche.kmh / 220);
  const esc = 0.55 + 0.45 * circuito.regla.escala;
  const veloz = circuito.nieve || circuito.canon || circuito.selva || circuito.ciudad || circuito.tema, rap = veloz ? Math.min(1, coche.kmh / 150) : 0;   // días sin nitro: cámara más baja y pegada, y más gran angular al correr
  const dist = (veloz ? 6.5 + rap * 0.6 : 7.6 + v * 2.2) * esc, alto = (veloz ? 2.4 : 2.9 + v * 0.5) * esc;   // la cámara no baja al correr
  const dx = -Math.sin(camRumbo) * (dist + CAMARA.atras), dz = -Math.cos(camRumbo) * (dist + CAMARA.atras);
  const tx = coche.x + dx, tz = coche.z + dz;
  let ty = coche.y + (alto + CAMARA.arriba) * (M2 ? 0.9 : 1); const gy = circuito.alturaSuelo(tx, tz, coche.pista) + 1.4; if (ty < gy) ty = gy;
  if (!camInit) { camPos.set(tx, ty, tz); camInit = true; }
  else { camPos.x += (tx - camPos.x) * Math.min(1, dt * 14); camPos.z += (tz - camPos.z) * Math.min(1, dt * 14); camPos.y += (ty - camPos.y) * Math.min(1, dt * 8); }
  camera.position.copy(camPos);
  {   // tope de lejanía: hasta aquí la cámara es la de siempre; a toda velocidad deja de alejarse (cuenta también lo que abre el objetivo)
    const t = (g) => Math.tan(g * Math.PI / 360), deSiempre = camera.aspect < 1 ? 60 + (1 - camera.aspect) * 38 : (M2 ? 46 : 60);
    const d = Math.hypot(camera.position.x - coche.x, camera.position.z - coche.z), tope = 10 * esc * t(deSiempre) / t(camera.userData.fovV || deSiempre), codo = tope * 0.86;
    if (d > codo) { const f = (codo + (tope - codo) * (1 - Math.exp(-(d - codo) / (tope - codo)))) / d; camera.position.x = coche.x + (camera.position.x - coche.x) * f; camera.position.z = coche.z + (camera.position.z - coche.z) * f; }
  }
  const sacudida = (coche.fuera ? 0.05 : 0.012) * v + rap * rap * 0.045 + Math.min(0.5, coche.golpe * 0.04);
  camera.position.x += (Math.random() - 0.5) * sacudida; camera.position.y += (Math.random() - 0.5) * sacudida;
  if (circuito.tema === 'luna') camera.position.y = Math.max(camera.position.y, circuito.alturaSuelo(camera.position.x, camera.position.z, coche.pista) + 2.2);   // en los peraltes la cámara no se mete bajo la pared
  const lejos = M2 ? 12 : 9;
  camMira.set(coche.x + Math.sin(camRumbo) * lejos, coche.y + 1.15, coche.z + Math.cos(camRumbo) * lejos);
  camera.lookAt(camMira);
  // en vertical hace falta más campo de visión vertical para ver igual de ancho
  const base = camera.aspect < 1 ? 60 + (1 - camera.aspect) * 38 : (M2 ? 46 : 60);   // en el móvil la pantalla es pequeña: menos gran angular
  // el objetivo se abre con la velocidad (sensación de correr) y, aparte, un poco más con el boost (el coche se ve algo más pequeño)
  const u = camera.userData, k = Math.min(1, dt * 4);
  u.fovV = (u.fovV || base) + (base + (veloz ? rap * 30 : v * 14) - (u.fovV || base)) * k;
  u.fovB = (u.fovB || 0) + ((coche.turbo > 0 ? 9 : 0) - (u.fovB || 0)) * k;
  if (Math.abs(camera.fov - u.fovV - u.fovB) > 0.05) { camera.fov = u.fovV + u.fovB; camera.updateProjectionMatrix(); }
}

// ---------- sonido: se activa con el primer gesto ----------
for (const ev of ['keydown', 'pointerdown', 'touchstart']) addEventListener(ev, () => sonido.iniciar(), { passive: true });
addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) sonido.pip('clic'); });
{ const b = document.createElement('button'); b.id = 'mute'; b.type = 'button'; const p = () => { b.textContent = sonido.estaSilenciado() ? '🔇' : '🔊'; }; p(); b.onclick = (e) => { e.stopPropagation(); sonido.silenciar(!sonido.estaSilenciado()); p(); }; document.body.appendChild(b);
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { sonido.silenciar(!sonido.estaSilenciado()); p(); } }); }

// ---------- bucle ----------
let ultFreno = false, polvoCoche = 0, ultGas = 0, ultCuenta = 0, tDemo = 0, acc = 0, ultimo = performance.now(), tSuma = 0, fps = 60, tPolvo = 0, golpeMostrado = 0;
function demoLlama() { return estado === 'menu' && ui && ui.panelAbierto() && ui.categoria() === 'llama'; }
// líneas de velocidad en los bordes de la pantalla (mapas con escenario propio)
const lineasV = circuito.tema ? document.createElement('canvas') : null;
if (lineasV) { lineasV.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'; renderer.domElement.after(lineasV); }
function lineasVelocidad() {
  if (!lineasV) return;
  const w = Math.round(lineasV.clientWidth / 2), h = Math.round(lineasV.clientHeight / 2); if (lineasV.width !== w || lineasV.height !== h) { lineasV.width = w; lineasV.height = h; }
  const g = lineasV.getContext('2d'); g.clearRect(0, 0, w, h);
  const k = estado === 'carrera' && !pausado ? Math.max(0, Math.min(1, (coche.kmh - 70) / 90)) : 0; if (!k) return;
  const cx = w / 2, cy = h * 0.46, R = Math.hypot(w, h) / 2; g.lineCap = 'round';
  for (let i = 0; i < 46 * k; i++) { const a = Math.random() * 6.2832, r0 = R * (0.55 + Math.random() * 0.35), r1 = r0 + R * (0.08 + 0.22 * k * Math.random());
    g.strokeStyle = 'rgba(255,255,255,' + (0.16 + 0.34 * k * Math.random()) + ')'; g.lineWidth = 0.6 + Math.random() * 1.6; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
}
function frame(ahora) {
  requestAnimationFrame(frame);
  lineasVelocidad();
  let dt = (ahora - ultimo) / 1000; ultimo = ahora; if (dt > 1) dt = 1;
  if (dt < 0.5 && !document.hidden) adaptarResolucion(dt * 1000);
  recortarLejos();
  fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
  const tope = BOT ? 1 : 0.1;
  if (pausado) dt = 0;
  acc += Math.min(dt, tope);

  escalaVisual();
  // cuenta atrás
  if (estado === 'cuenta') {
    cuenta -= dt;
    const n = Math.ceil(cuenta);
    if (n !== ultCuenta && n >= 1 && n <= 3) { ultCuenta = n; sonido.pip('cuenta'); }
    const el = $('cuenta');
    if (cuenta > 0) { el.textContent = n; el.classList.add('on'); el.style.opacity = String(0.4 + (cuenta - Math.floor(cuenta)) * 0.6); }
    else { estado = 'carrera'; Object.assign(coche, nuevoCoche(circuito)); coche.bloqueado = false; contarIntento();   // se arranca desde el mismo estado exacto que usa el servidor al repetir la carrera
      sonido.pip('ya'); ultCuenta = 0; el.textContent = t('go'); el.style.opacity = '1'; setTimeout(() => { el.classList.remove('on'); el.style.opacity = '0'; }, 700); }
  }

  while (acc >= DT) {
    acc -= DT;
    let e = { gas: 0, freno: 0, giro: 0, mano: false };
    if (estado === 'carrera') {
      if (BOT) e = pilotoAuto(coche, circuito, 1);
      else {
        if (recuperarPend) { recuperarPend = false; grab.recuperar(); recuperarCoche(coche, circuito); }
        const m = entradaAMascara(leerEntrada()); e = mascaraAEntrada(m); grab.paso(m);   // lo que se graba es exactamente lo que se simula
      }
    } else if (estado === 'fin') { e = { gas: 0, freno: 1, giro: 0, mano: false }; coche.vx *= 0.985; coche.vz *= 0.985; }
    ultGas = e.gas || 0; ultFreno = !!(e.freno || e.mano);
    pasoCoche(coche, e, circuito); suspension.paso(coche, DT);
    if (estado === 'carrera') { tCarrera += DT; trayecto.paso(coche); }
    if (estado === 'carrera') { if (coche.derrapando) stDerrape += DT; if (coche.turbo > 0) stBoost += DT; if (coche.golpe > 3) stGolpes++; if (coche.golpe > 0.3 && tCarrera - ultHit > 0.6) { ultHit = tCarrera; hits++; const h = $('hits'); h.textContent = '💥 HITS ' + hits; h.classList.add('pop'); setTimeout(() => h.classList.remove('pop'), 140); } if (coche.aire && !yaAire) stSaltos++; yaAire = !!coche.aire; }
    if (coche.nitro <= 0 && !circuito.regla.turboInf) boostFijo = false;
    if (estado === 'carrera' && cpIdx < coche.cp) pasarCheckpoint();
    if (estado === 'carrera' && coche.cp < circuito.checks.length && coche.s >= circuito.largo && Math.abs(coche.lat) <= 5 && !avisoPuerta) { avisoPuerta = true; avisar(t('cp_missed'), 2200); }   // llegó a meta sin pasar por todas las puertas
    if (estado === 'carrera' && cruzaMeta(coche, circuito)) terminar();
  }

  // atasco: tras haberse movido, 2 s casi parado (contra un árbol, de lado...) = recuperación automática
  if (estado === 'carrera' && !BOT && !pausado) {
    const v = Math.hypot(coche.vx, coche.vz);
    if (v > 6) yaRodo = true;
    atasco = (yaRodo && v < 1.2 && !recuperarPend) ? atasco + dt : 0;
    if (atasco > 2) { atasco = 0; recuperar(); }
  } else atasco = 0;

  // eventos de golpe
  if (coche.golpe > 3 && golpeMostrado <= 0) { sonido.pip('golpe'); avisar(t('hit'), 600); golpeMostrado = 0.7; }
  golpeMostrado -= dt;

  // modelo 3D
  modelo.raiz.position.set(coche.x, coche.y, coche.z);
  modelo.raiz.rotation.set(-coche.cabeceo, coche.rumbo, coche.alabeo, 'YXZ');
  suspension.elegir(modelo.modelo); suspension.aplicar(modelo.cuerpo);   // carrocería sobre muelles (solo visual)
  // contravolante (solo visual, la física no cambia): al derrapar las ruedas delanteras apuntan hacia donde va el coche
  { const k = coche.vf > 4 ? Math.min(1, Math.max(0, (Math.abs(coche.vl) - 1) / 3)) : 0;
    const desliz = Math.max(-0.62, Math.min(0.62, Math.atan2(coche.vl, Math.max(4, coche.vf)) * 1.5));
    anguloRuedas += (coche.volante * (1 - k) + desliz * k - anguloRuedas) * Math.min(1, dt * 14); }
  for (const r of modelo.ruedas) {
    r.giro.rotation.x += coche.vf * dt / r.r;
    if (r.delantera) r.pivote.rotation.y = anguloRuedas;
  }

  // polvo
  tPolvo += dt;
  if (tPolvo > 0.03 && estado !== 'menu') {
    tPolvo = 0;
    const slide = coche.derrape;
    if ((coche.fuera || slide > 2.2) && coche.kmh > 12) {
      const col = humoPropio() || !(circuito.superficie === 'gravel' || coche.fuera) ? valorVista('humo') : 0xcdb48a;   // el humo comprado se ve en cualquier suelo; con el blanco de serie, en tierra sale polvo
      const fx = Math.sin(coche.rumbo), fz = Math.cos(coche.rumbo);
      for (const lado of [-0.8, 0.8]) emitirPolvo(coche.x - fx * 1.7 + Math.cos(coche.rumbo) * lado, coche.y, coche.z - fz * 1.7 - Math.sin(coche.rumbo) * lado, -coche.vx * 0.12 + (Math.random() - 0.5) * 1.5, -coche.vz * 0.12 + (Math.random() - 0.5) * 1.5, 1.6 + Math.min(2.5, slide * 0.3), col);
    }
  }
  // demostración en el garaje/tienda: humo y llama se ven en marcha antes de comprar
  const demo = estado === 'menu' && ui && ui.panelAbierto() && (ui.categoria() === 'humo' || ui.categoria() === 'llama') ? ui.categoria() : null;
  if (demo) {
    tDemo += dt;
    const fx = Math.sin(coche.rumbo), fz = Math.cos(coche.rumbo);
    if (demo === 'humo' && tDemo > 0.035) {
      tDemo = 0; const col = valorVista('humo');
      for (const lado of [-0.8, 0.8]) emitirPolvo(coche.x - fx * 1.7 + Math.cos(coche.rumbo) * lado, coche.y, coche.z - fz * 1.7 - Math.sin(coche.rumbo) * lado, -fx * 3.5 + (Math.random() - 0.5) * 2.2, -fz * 3.5 + (Math.random() - 0.5) * 2.2, 1.8, col, 1.1);
    }
  }
  if (estado !== 'menu' && (coche.derrape > 1.7 || coche.soltura > 0.25) && coche.kmh > 14 && !coche.aire) dejarMarcas(); else for (const k in ultRueda) delete ultRueda[k];
  actualizarPolvo(dt); pintarFantasmas();
  sonido.actualizar({ kmh: coche.kmh, gas: ultGas, derrape: coche.aire ? 0 : coche.derrape, turbo: coche.turbo > 0, activo: estado === 'carrera' && !pausado, ralenti: estado === 'cuenta' && !pausado, fuera: coche.fuera, dt });

  // luz de sombra sigue al coche
  // (prueba skills three.js, 21-12-2026) el objetivo se ajusta a la rejilla de texels del mapa de sombras: sin ello, al moverse el coche
  // las sombras "nadan" y centellean. ?nosnap lo desactiva para comparar.
  let tx = coche.x, ty = coche.y, tz = coche.z;
  if (!Q.has('nosnap') && renderer.shadowMap.enabled && sol.castShadow) {
    const ex = _sx.set(dirSol.z, 0, -dirSol.x).normalize(), ey = _sy.crossVectors(dirSol, ex);   // ejes de la luz: x y (z = dirSol)
    const texel = (sol.shadow.camera.right - sol.shadow.camera.left) / sol.shadow.mapSize.x;
    const pa = coche.x * ex.x + coche.y * ex.y + coche.z * ex.z, pb = coche.x * ey.x + coche.y * ey.y + coche.z * ey.z, pc = coche.x * dirSol.x + coche.y * dirSol.y + coche.z * dirSol.z;
    const sa = Math.round(pa / texel) * texel, sb = Math.round(pb / texel) * texel;
    tx = ex.x * sa + ey.x * sb + dirSol.x * pc; ty = ex.y * sa + ey.y * sb + dirSol.y * pc; tz = ex.z * sa + ey.z * sb + dirSol.z * pc;
  }
  sol.position.set(tx + dirSol.x * 90, ty + dirSol.y * 90, tz + dirSol.z * 90);
  sol.target.position.set(tx, ty, tz); sol.target.updateMatrixWorld();
  mundo.cielo.position.copy(camera.position);

  actualizarCamara(dt);
  actualizarVentisca();
  // faros y llamas
  { const fx = Math.sin(coche.rumbo), fz = Math.cos(coche.rumbo);
    faro.position.set(coche.x + fx * 1.5, coche.y + 1.6, coche.z + fz * 1.5); faro.target.position.set(coche.x + fx * 28, coche.y, coche.z + fz * 28); faro.target.updateMatrixWorld();
    if (lluvia) { const a = lluvia.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - 0.9; if (y < 0) y += 25; a.setY(i, y); a.setY(i + 1, y + 1.1); } a.needsUpdate = true; }
    if (estado === 'menu' && escenario.activo) luzCoche.position.set(escenario.posicion.x, escenario.posicion.y + 5, escenario.posicion.z);
    else luzCoche.position.set(coche.x - fx * 2.5, coche.y + 4.2, coche.z - fz * 2.5);
    const t = performance.now() / 1000;
    for (const h of modelo.haces) h.visible = estado !== 'menu';
    modelo.animar(t, (estado !== 'menu' && coche.turbo > 0) || demoLlama(), dt, estado === 'carrera' && ultFreno, coche.vf);
    // polvo: el coche se va ensuciando durante la carrera (más al derrapar o salirse)
    if (estado === 'menu' || estado === 'cuenta') polvoCoche = 0; else if (estado === 'carrera' && !pausado && coche.kmh > 15) polvoCoche = Math.min(1, polvoCoche + dt * (coche.derrape > 2.2 || coche.fuera ? 0.11 : 0.018));
    modelo.ensuciar(polvoCoche, circuito.nieve ? 0xe6edf5 : circuito.canon || circuito.superficie === 'gravel' || circuito.superficie === 'tierra' ? 0x9a5a34 : 0x6f665c);
    modelo.sombra.visible = !coche.aire; // neón: de cerca (menú y garaje) más suave y recogido bajo el coche; la altura evita que el asfalto lo corte en línea recta
    modelo.luzSuelo.forEach((h, n) => { const cerca = estado === 'menu'; h.visible = !coche.aire; h.position.y = 0.035 + n * 0.007; h.material.opacity = cerca ? (n ? 0.4 : 0.5) : (n ? 0.8 : 0.65); h.scale.set(cerca ? 0.86 : 1, cerca ? 0.86 : 1, 1); });
    $('boostfx').classList.toggle('on', coche.turbo > 0); dibujarMapa(); }
  if (mundo.animarAgua) mundo.animarAgua(estado === 'carrera' ? coche.tiempo : performance.now() / 1000);
  if (mundo.animarRegalos) mundo.animarRegalos(performance.now() / 1000, coche.cogidos);
  guia.actualizar(pausado ? 'pausa' : estado, coche, circuito.regla, document.body.classList.contains('tactil'), idiomaActual(), dt);
  const enExpositor = estado === 'menu' && ui && ui.panelAbierto() && ui.tab() === 'garaje' && ui.categoria() !== 'humo' && ui.categoria() !== 'llama';   // humo y llama se prueban en el mapa
  if (enExpositor) {
    estudio.meter(modelo.raiz);
    const a = menuAng, rad = (LW() <= 760 ? 11.5 : 9.2) * menuZoom;
    camera.position.set(Math.sin(a) * rad, 2.3 + menuAlt, Math.cos(a) * rad); camera.lookAt(0, 0.6, 0); camera.fov = 38; camera.updateProjectionMatrix();
    renderer.render(estudio.scene, camera);
  } else {
    if (modelo.raiz.parent !== scene) scene.add(modelo.raiz);
    const tapado = estado === 'menu' && escenario.activo; modelo.raiz.visible = !tapado;
    if (fxOn && NOCHE) { if (!composer) crearComposer(); if (NOCHE) bloom.strength = glow; composer.render(); } else renderer.render(scene, camera);
  }

  // HUD
  if ((estado === 'carrera' || estado === 'fin' || estado === 'cuenta') && (nFrame % 3 === 0 || estado !== 'carrera')) {   // el HUD se refresca 20 veces/s: tocar el DOM cada fotograma cuesta
    $('tiempo').textContent = fmt(estado === 'fin' ? tFin : coche.tiempo);
    $('dist').textContent = Math.max(0, Math.round(circuito.largo - coche.s)) + ' ' + t('to_finish');
    $('vel').textContent = Math.round(coche.kmh);
    $('barra').style.width = Math.min(100, coche.kmh / 1.6) + '%';
    const tb = $('turbo');
    tb.style.width = Math.min(100, coche.nitro * 100) + '%';
    const usando = coche.turbo > 0;
    tb.className = usando ? 'on' : (coche.nitro > 0.66 ? 'lv3' : coche.nitro > 0.33 ? 'lv2' : coche.nitro > 0.03 ? 'lv1' : '');
    const tactilOn = document.body.classList.contains('tactil');
    $('tlabel').textContent = usando ? t('boosting') : (coche.nitro > 0.12 ? (tactilOn ? t('tap_boost') : t('tap_boost_kb')) : (circuito.regla.regalos ? t('grab_gifts') : t('drift_charge')));
    if (coche.nRegalos !== nRegalosVisto) { if (coche.nRegalos > nRegalosVisto) { sonido.pip('check'); avisar('🎁 +' + t('boost_gift'), 700); } nRegalosVisto = coche.nRegalos; }
    const bb = $('b-boost'); bb.classList.toggle('activo', usando); bb.classList.toggle('lista', !usando && coche.nitro > 0.03);
    $('tlabel').classList.toggle('listo', usando || coche.nitro > 0.12);
  }
  if (Q.has('fps')) $('fps').textContent = fps.toFixed(0) + ' fps · cal ' + (NIVELES.length - nivelCal) + '/' + NIVELES.length;
}

// Intentos: cada carrera que sale del semáforo suma uno (aunque no llegue a meta). Los pendientes se guardan por si no hay red y se avisan al servidor en cuanto se puede.
function guardarIntento(fin = null) { if (puntua && !BOT) apuntarTraza(semilla, grab, fin, perfil); }
addEventListener('pagehide', () => guardarIntento());
if (puntua && online.hayServidor()) setTimeout(() => enviarTrazas(perfil), 4000);
function contarIntento() {
  if (!puntua) return;   // ni mapas antiguos ni pruebas (?todo, bot, demo) cuentan intentos
  try { const k = 'intpend-' + semilla; localStorage.setItem(k, String((Number(localStorage.getItem(k)) || 0) + 1)); } catch (e) {}
  volcarIntentos();
}
let volcandoInt = false;
async function volcarIntentos() {
  if (volcandoInt || !puntua) return; volcandoInt = true;
  try {
    const k = 'intpend-' + semilla, n = Number(localStorage.getItem(k)) || 0;
    if (n > 0) { const r = await online.intento(perfil, semilla, Math.min(n, 50)); if (r.ok || r.estado === 400 || r.estado === 403) localStorage.setItem(k, String(Math.max(0, (Number(localStorage.getItem(k)) || 0) - Math.min(n, 50)))); }
  } catch (e) {} finally { volcandoInt = false; }
}

// Reenvía al ranking la mejor partida guardada de hoy y de ayer que el servidor aún no haya confirmado (móvil sin cobertura, cierre de la página, etc.)
let enviando = null;
function enviarPendientes() {
  if (enviando) return enviando;
  enviando = (async () => {
    let ultimo = null;
    for (const sm of [semilla, semillaDeHoy(new Date(Date.now() - 86400000))]) {
      let paq = null; try { paq = JSON.parse(localStorage.getItem('paq-' + sm) || 'null'); } catch (e) {}
      if (!paq || localStorage.getItem('paqok2-' + sm) === String(paq.tiempo)) continue;
      let r = await online.enviar(perfil, sm, paq);
      if (!r.ok && !r.motivo) r = await online.enviar(perfil, sm, paq);   // segundo intento si fue un fallo de red
      if (r.ok || r.estado === 400 || r.estado === 403) { try { localStorage.setItem('paqok2-' + sm, String(paq.tiempo)); } catch (e) {} }
      if (sm === semilla) ultimo = r;
    }
    return ultimo;
  })().finally(() => { enviando = null; });
  return enviando;
}
if (puntua && online.hayServidor()) { setTimeout(enviarPendientes, 3000); setTimeout(volcarIntentos, 3500); window.addEventListener('online', () => { enviarPendientes(); volcarIntentos(); }); }

// evento de regalos: cada carrera terminada se guarda en una cola y se manda al servidor (que la comprueba y suma sus regalos)
const COLA = 'regalos-cola';
const leerCola = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch (e) { return []; } };
const guardarCola = (c) => { try { localStorage.setItem(COLA, JSON.stringify(c.slice(-40))); } catch (e) {} };
let enviandoRegalos = false, reintentoRegalos = 0;
async function enviarRegalos() {
  if (enviandoRegalos || !online.hayServidor()) return; enviandoRegalos = true; clearTimeout(reintentoRegalos);
  try {
    for (;;) {
      const p = leerCola()[0]; if (!p) break;
      const r = await online.enviar(perfil, p.semilla, p);
      if ((!r.ok && !r.motivo) || (r.ok && r.regalos && r.regalos.pronto)) { reintentoRegalos = setTimeout(enviarRegalos, 21000); break; }   // sin red o demasiado seguidas: luego
      guardarCola(leerCola().slice(1));
    }
  } finally { enviandoRegalos = false; }
}
function contarRegalos(paq) {
  const antes = perfil.d.regalosNav || 0, total = antes + coche.nRegalos; perfil.d.regalosNav = total;
  const premios = [[1, 'pintura:baston', t('gf_p1')], [100, 'luces:navidad', t('gf_p2')], [500, 'llama:navidad', t('gf_p3')]];
  for (const [min, clave, txt] of premios) if (total >= min && !perfil.d.poseidos[clave]) { perfil.d.poseidos[clave] = true; setTimeout(() => ui.toast('🎁 ' + t('gf_won') + ' ' + txt.split(': ')[1], 5000), 1500); }
  perfil.guardar();
  if (paq && coche.nRegalos > 0) { guardarCola(leerCola().concat(paq)); enviarRegalos(); }
}
if (puntua && circuito.regalos) { setTimeout(enviarRegalos, 6000); window.addEventListener('online', enviarRegalos); }

function terminar() {
  estado = 'fin'; sonido.pip('meta'); tFin = coche.tiempo; guardarIntento(tFin);
  const primeraVezMapa = !mejor;   // nunca había terminado este mapa en este navegador
  const nuevo = !mejor || tFin < mejor;
  if (nuevo) { mejor = tFin; splitsMejor = splits.slice(); try { localStorage.setItem('mejor-' + semilla, String(mejor)); localStorage.setItem('splits-' + semilla, JSON.stringify(splitsMejor)); } catch (e) {} }
  $('f-splits').textContent = splits.map((x, i) => 'CP' + (i + 1) + '  ' + fmt(x)).join('   ·   ');
  $('f-tiempo').textContent = fmt(tFin);
  $('f-nota').textContent = (nuevo ? t('new_pb') : t('best') + '  ' + fmt(mejor)) + (hits && !circuito.nieve ? '  ·  💥 ' + hits + ' HITS' : '');
  $('f-nota').classList.toggle('oro', nuevo);
  $('hud').classList.add('oculto'); document.body.classList.add('fin-activo');
  // recompensas y perfil
  const rec = puntua ? perfil.terminarCarrera(semilla, tFin, { metros: circuito.largo, derrapeSeg: stDerrape, boostSeg: stBoost, golpes: stGolpes, saltos: stSaltos }) : (MAPA && !BOT && !DEMO && primeraVezMapa ? perfil.recompensaMapaAntiguo(semilla) : { lineas: [], monedas: 0, xp: 0, logros: [], subeNivel: false, esMejor: false });
  let rankTxt = '';
  if (MAPA) rankTxt = t('rk_oldmap');
  else if (!puntua) rankTxt = t('rk_practice');
  else if (!tuneEsOficial()) rankTxt = t('rk_tuned');
  else if (online.hayServidor()) {   // se envía siempre: el servidor se queda con tu mejor tiempo del día
    rankTxt = t('rk_loading');
    const paq = empaquetar(semilla, grab, tFin);
    try { let previo = null; try { previo = JSON.parse(localStorage.getItem('paq-' + semilla) || 'null'); } catch (e) {} if (!previo || tFin < previo.tiempo) { localStorage.setItem('paq-' + semilla, JSON.stringify(paq)); localStorage.removeItem('paqok2-' + semilla); } } catch (e) {}   // se guarda para reenviarla si falla la conexión
    enviarPendientes().then((r) => ui.textoRank(!r ? t('rk_same') : r.ok ? t('rk_sent') + ' · ' + t('rk_rank') + ' ' + r.rango + ' / ' + r.total : t('rk_invalid') + (r && r.motivo ? ' (' + r.motivo + ')' : r && r.error ? ' (' + r.error + ')' : '')));
  }
  if (circuito.regalos && puntua && !BOT) contarRegalos(online.hayServidor() ? empaquetar(semilla, grab, tFin) : null);
  else if (circuito.regalos && mapaNav) { perfil.d.poseidos['gorro:papanoel'] = true; contarRegalos(null); rankTxt = t('gf_late_total') + ' ' + perfil.d.regalosNav; }
  { const yo = cargarFantasmas(semilla).find((x) => x.id === 'yo'); if (!BOT && (!yo || tFin < yo.tiempo)) { const c = codificarTray(trayecto.pts); ponerFantasma(semilla, { id: 'yo', nombre: perfil.d.nombre || 'Tú', tiempo: tFin, p0: c.p0, q: c.q, n: c.n }); } }
  ui.mostrarFin({ tiempo: tFin, recomp: rec, rankTxt });
  setTimeout(sincronizarVictorias, 4000);
  setTimeout(() => $('fin').classList.remove('oculto'), 600);
  if (puntua && !BOT && cuentaUI.debeBienvenida()) setTimeout(() => { if (estado === 'fin') cuentaUI.abrirBienvenida(); }, 1800);   // primera carrera: ahora sí, nombre y país
  textoMejor();
}

let cuentaUI;
ui = crearUI({
  miniatura: (cat, id) => htmlMini(cat, id, valorVista('coche')),
  perfil, semilla, circuito, escenario, demo: DEMO, demoAmigos: datosDemo && datosDemo.amigos, demoRanking: datosDemo && datosDemo.ranking, estado: () => estado, reconstruir: () => construirModelo(), recargarFantasmas: () => reiniciarFantasmas(), volverAlMenu,
  idiomaCambiado: () => textosMenu(), mejor: () => mejor, htmlCuenta: () => (cuentaUI ? cuentaUI.htmlCuentaPerfil() : ''), htmlPais: () => (cuentaUI ? cuentaUI.htmlPaisPerfil() : '')
});
cuentaUI = crearCuenta(perfil, { alCambiarIdioma: () => { textosMenu(); ui.refrescar(); }, toast: (t, ms) => ui.toast(t, ms) });
// victorias: días YA TERMINADOS en los que has sido el 1º. El ranking global del servidor cuenta también el día en curso, así que si vas primero hoy se descuenta.
async function sincronizarVictorias() {
  if (BOT || DEMO || !online.hayServidor() || !perfil.d.id) return;
  try {
    const [r, hoy] = await Promise.all([online.historico(50), online.top(semillaDeHoy(), 10)]); if (!r || !r.ok || !Array.isArray(r.top) || !hoy || !hoy.ok) return;
    const f = r.top.find((x) => x.id === perfil.d.id); if (!f && r.top.length >= 50) return;
    const mio = hoy.top.find((x) => x.id === perfil.d.id), liderHoy = hoy.total >= 2 && mio && mio.tiempo <= hoy.top[0].tiempo ? 1 : 0;
    const n = Math.max(0, (f ? Number(f.victorias) || 0 : 0) - liderHoy), v = perfil.ponerVictorias(n);
    if (v.quitado && estado === 'menu') construirModelo();
    if (v.ahora > v.antes) {
      const primera = !(v.antes > 0), skyline = v.ahora >= 5 && v.antes < 5;
      ui.toast(primera ? (idiomaActual() === 'es' ? '🏆 ¡Has ganado un día! Pintura <b>Oro de campeón</b> desbloqueada' : '🏆 You won a day! <b>Champion gold</b> paint unlocked') : '🏆 ' + v.ahora + (idiomaActual() === 'es' ? ' victorias' : ' wins'), 5000);
      if (skyline) setTimeout(() => ui.toast(idiomaActual() === 'es' ? '🏆 ¡5 días ganados! <b>Ronin GT</b> desbloqueado en el garaje' : '🏆 5 days won! <b>Ronin GT</b> unlocked in your garage', 6000), primera ? 5200 : 0);
    }
  } catch (e) {}
}
setTimeout(sincronizarVictorias, 4000);
window.__sincronizarVictorias = sincronizarVictorias;
avisoPantallaCompleta();
avisoNavegadorInterno();
// el nombre y el país se piden DESPUÉS de la primera carrera (ver terminar()), no antes de poder jugar
document.body.classList.add('menu-activo');
textosMenu();
window.__juego = { get nivelCal() { return nivelCal; }, get msMedia() { return msMedia; }, get msLento() { return msLento; }, get composer() { return composer; }, get modelo() { return modelo; }, get fantasmas() { return fantasmas; }, coche, circuito, camera, scene, renderer, empezar, perfil, ui, estado: () => estado, reconstruir: () => construirModelo() };
if (Q.has('auto')) setTimeout(empezar, 300);
if ('serviceWorker' in navigator && !Q.has('nosw') && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});
requestAnimationFrame(frame);
