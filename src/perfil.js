// Perfil del jugador: datos, economía (monedas y XP), rachas, logros y copia de seguridad.
// Todo se guarda en el navegador (localStorage); el servidor solo guarda el ranking.
import { POR_ID, clave, EQUIPO_DEF, OBJETOS } from './catalogo.js';

const KEY = 'sideways-perfil-v1';
export const MONEDAS_INICIO = 100;

// ---------- día y nivel ----------
export function diaDe(semilla) { const s = String(semilla); return Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 86400000); }
export const xpParaNivel = (n) => 75 * (n - 1) * n;                // XP total necesaria para ALCANZAR el nivel n
export function nivelDe(xp) { let n = 1; while (xp >= xpParaNivel(n + 1)) n++; return n; }
export function progresoNivel(xp) { const n = nivelDe(xp), a = xpParaNivel(n), b = xpParaNivel(n + 1); return { nivel: n, dentro: xp - a, falta: b - xp, total: b - a, frac: (xp - a) / (b - a) }; }

// ---------- logros ----------
export const LOGROS = [
  { id: 'primera',  n: ['Primera meta', 'First finish'],           d: ['Termina una carrera', 'Finish a race'],             monedas: 25,  ok: (p) => p.stats.carreras >= 1,  prog: (p) => [p.stats.carreras, 1] },
  { id: 'diez',     n: ['Diez carreras', 'Ten races'],              d: ['Termina 10 carreras', 'Finish 10 races'],           monedas: 50, ok: (p) => p.stats.carreras >= 10, prog: (p) => [p.stats.carreras, 10] },
  { id: 'cincuenta',n: ['Medio centenar', 'Fifty races'],           d: ['Termina 50 carreras', 'Finish 50 races'],           monedas: 150, ok: (p) => p.stats.carreras >= 50, prog: (p) => [p.stats.carreras, 50] },
  { id: 'racha3',   n: ['Constante', 'Consistent'],                 d: ['3 días seguidos corriendo', 'Race 3 days in a row'], monedas: 40,  ok: (p) => p.stats.mejorRacha >= 3, prog: (p) => [p.stats.mejorRacha, 3] },
  { id: 'racha7',   n: ['Semana perfecta', 'Perfect week'],         d: ['7 días seguidos corriendo', 'Race 7 days in a row'], monedas: 125, ok: (p) => p.stats.mejorRacha >= 7, prog: (p) => [p.stats.mejorRacha, 7] },
  { id: 'racha30',  n: ['Mes de leyenda', 'Legendary month'],       d: ['30 días seguidos corriendo', 'Race 30 days in a row'], monedas: 500, ok: (p) => p.stats.mejorRacha >= 30, prog: (p) => [p.stats.mejorRacha, 30] },
  { id: 'mejora',   n: ['Más rápido', 'Faster'],                    d: ['Mejora tu marca de un día', 'Beat your own best on a stage'], monedas: 30, ok: (p) => p.stats.mejoras >= 1, prog: (p) => [p.stats.mejoras, 1] },
  { id: 'derrape',  n: ['Rey del derrape', 'Drift king'],           d: ['Acumula 5 minutos derrapando', 'Drift for 5 minutes in total'], monedas: 75, ok: (p) => p.stats.derrapeSeg >= 300, prog: (p) => [Math.floor(p.stats.derrapeSeg), 300] },
  { id: 'boost',    n: ['A fondo', 'Full send'],                    d: ['Acumula 3 minutos de boost', 'Use 3 minutes of boost in total'], monedas: 75, ok: (p) => p.stats.boostSeg >= 180, prog: (p) => [Math.floor(p.stats.boostSeg), 180] },
  { id: 'km',       n: ['Maratón', 'Marathon'],                     d: ['Recorre 42 km en total', 'Drive 42 km in total'],   monedas: 100, ok: (p) => p.stats.km >= 42, prog: (p) => [Math.floor(p.stats.km), 42] },
  { id: 'tienda',   n: ['Primer capricho', 'First treat'],          d: ['Compra tu primer objeto', 'Buy your first item'],   monedas: 20,  ok: (p) => Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).length > 0, prog: (p) => [Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).length, 1] },
  { id: 'garaje',   n: ['Coche único', 'One of a kind'],            d: ['Cambia 5 piezas de tu coche', 'Change 5 parts of your car'], monedas: 50, ok: (p) => Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).length >= 5, prog: (p) => [Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).length, 5] },
  { id: 'despegue', n: ['Despegue', 'Liftoff'],                      d: ['Haz tu primer salto', 'Make your first jump'],        monedas: 20,  ok: (p) => p.stats.saltos >= 1,   prog: (p) => [p.stats.saltos, 1] },
  { id: 'acrobata', n: ['Acróbata', 'Stuntman'],                      d: ['Haz 25 saltos en total', 'Make 25 jumps in total'],    monedas: 100, ok: (p) => p.stats.saltos >= 25,  prog: (p) => [p.stats.saltos, 25] },
  { id: 'limpia',   n: ['Carrera limpia', 'Clean run'],              d: ['Termina sin ningún golpe', 'Finish without a single hit'], monedas: 40, ok: (p) => p.stats.limpias >= 1,  prog: (p) => [p.stats.limpias, 1] },
  { id: 'limpia10', n: ['Manos de seda', 'Smooth hands'],            d: ['10 carreras limpias', '10 clean runs'],               monedas: 150, ok: (p) => p.stats.limpias >= 10, prog: (p) => [p.stats.limpias, 10] },
  { id: 'nivel5',   n: ['Veterano', 'Veteran'],                      d: ['Llega al nivel 5', 'Reach level 5'],                  monedas: 60,  ok: (p) => nivelDe(p.xp) >= 5,    prog: (p) => [nivelDe(p.xp), 5] },
  { id: 'nivel10',  n: ['Leyenda', 'Legend'],                        d: ['Llega al nivel 10', 'Reach level 10'],                monedas: 250, ok: (p) => nivelDe(p.xp) >= 10,   prog: (p) => [nivelDe(p.xp), 10] },
  { id: 'colec',    n: ['Coleccionista', 'Collector'],               d: ['Ten 3 coches comprados', 'Own 3 purchased cars'],     monedas: 120, ok: (p) => Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).filter(k => k.startsWith('coche:')).length >= 3, prog: (p) => [Object.keys(p.poseidos).filter((k) => !k.startsWith('gorro:')).filter(k => k.startsWith('coche:')).length, 3] }
];

// ---------- creación y guardado ----------
function nuevo() {
  return {
    v: 1, id: ([...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('')), secreto: ([...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')),
    nombre: '', creado: Date.now(), monedas: MONEDAS_INICIO, xp: 0,
    poseidos: {},                    // 'cat:id' -> true (los gratuitos no se guardan)
    equipo: { ...EQUIPO_DEF }, numero: '12',
    dias: {},                        // semilla -> { mejor, n } (carreras terminadas ese día y mejor tiempo)
    stats: { carreras: 0, mejoras: 0, racha: 0, mejorRacha: 0, ultimoDia: -1, diasJugados: 0, km: 0, derrapeSeg: 0, boostSeg: 0, golpes: 0, saltos: 0, limpias: 0, victorias: 0 },
    amigos: [],                      // [{ id, nombre }] códigos de amigo (para ver sus tiempos y fantasmas)
    logros: {},                      // id -> fecha
    idioma: '', vistoIntro: false,
    pais: '', email: '', bienvenida: false, recompensaCuenta: false,
    mapasHechos: {},                 // semilla -> true: mapas anteriores en los que ya cobró el bonus de primera vez
    ofertaVista: 0,                  // semilla del último día en que abrió la tienda y vio la oferta (punto rojo)
    nombreAuto: false              // true = el nombre lo puso el juego al azar (el jugador aún no ha elegido el suyo)
  };
}

export class Perfil {
  constructor(almacen) {
    this.almacen = almacen || (typeof localStorage !== 'undefined' ? localStorage : memoria());
    this.d = this.cargar();
    this.oyentes = [];
  }
  cargar() {
    try { const t = this.almacen.getItem(KEY); if (t) { const d = JSON.parse(t); if (d && d.v === 1) return this.completar(d); } } catch (e) {}
    const d = nuevo(); this.d = d; try { this.almacen.setItem(KEY, JSON.stringify(d)); } catch (e) {} return d;
  }
  completar(d) { const b = nuevo(); for (const k of Object.keys(b)) if (!(k in d)) d[k] = b[k]; d.stats = { ...b.stats, ...d.stats }; d.equipo = { ...EQUIPO_DEF, ...d.equipo };
    const MIG = { furgo: 'buggy', hiper: 'f1' };   // coches renombrados: se conservan las compras y el equipo
    for (const [v, n] of Object.entries(MIG)) { if (d.poseidos && d.poseidos['coche:' + v]) { d.poseidos['coche:' + n] = d.poseidos['coche:' + v]; delete d.poseidos['coche:' + v]; } if (d.equipo.coche === v) d.equipo.coche = n; }
    return d; }
  guardar() { try { this.almacen.setItem(KEY, JSON.stringify(this.d)); } catch (e) {} this.oyentes.forEach(f => f()); }
  alCambiar(f) { this.oyentes.push(f); }

  get nivel() { return nivelDe(this.d.xp); }
  tiene(cat, id) { const x = POR_ID[clave(cat, id)]; if (x && x.exclusivo) return !!x.exclusivo.ok(this.d) || !!this.d.poseidos[clave(cat, id)]; return !!x && (x.precio === 0 || !!this.d.poseidos[clave(cat, id)]); }
  puedeComprar(x, precio) { const p = precio ?? x.precio; return !this.tiene(x.cat, x.id) && this.nivel >= x.nivel && this.d.monedas >= p; }
  comprar(cat, id, precio) {
    const x = POR_ID[clave(cat, id)]; if (!x) return { ok: false, motivo: 'no existe' };
    const p = precio ?? x.precio;
    if (x.exclusivo) return { ok: false, motivo: 'exclusivo' };
    if (this.tiene(cat, id)) return { ok: false, motivo: 'ya lo tienes' };
    if (this.nivel < x.nivel) return { ok: false, motivo: 'nivel' };
    if (this.d.monedas < p) return { ok: false, motivo: 'monedas' };
    this.d.monedas -= p; this.d.poseidos[clave(cat, id)] = true;
    const nuevos = this.revisarLogros(); this.guardar(); return { ok: true, logros: nuevos };
  }
  equipar(cat, id) { if (!this.tiene(cat, id)) return false; this.d.equipo[cat] = id; this.guardar(); return true; }
  // días ganados ya TERMINADOS, según el servidor. Una vez conseguidos no se pierden; la primera vez con vicOk se corrige
  // lo que se regaló cuando el ranking contaba el día en curso (y se quita lo equipado que ya no toque).
  ponerVictorias(n) {
    const s = this.d.stats, antes = s.victorias || 0, nuevo = s.vicOk ? Math.max(antes, n) : n;
    if (s.vicOk && nuevo === antes) return { antes, ahora: antes, quitado: false };
    s.victorias = nuevo; s.vicOk = 1; let quitado = false;
    for (const cat of ['coche', 'pintura']) if (!this.tiene(cat, this.d.equipo[cat])) { this.d.equipo[cat] = EQUIPO_DEF[cat]; quitado = true; }
    this.guardar(); return { antes, ahora: nuevo, quitado };
  }
  ponerNumero(n) { n = String(n).replace(/\D/g, '').slice(0, 2); if (!n) n = '12'; this.d.numero = n; this.guardar(); }
  // nombre al azar en inglés, con formatos distintos para que parezca puesto por una persona
  nombreAzar() {
    const de = (s) => { const a = s.split(' '); return a[Math.floor(Math.random() * a.length)]; }, num = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const adj = 'Silent Rusty Lucky Wild Sneaky Frosty Salty Dusty Mighty Lazy Crazy Smoky Neon Iron Velvet Atomic Cosmic Shady Swift Loose Greasy Midnight Sunny Grumpy Turbo Nitro Drifty Slidey Rowdy Sleepy Jolly Hasty Gritty Electric Feral Mellow Tiny Big Cheeky Hungry';
    const sust = 'Fox Otter Wolf Badger Hawk Moose Panda Gecko Raven Shark Bandit Pilot Rider Racer Piston Gasket Clutch Apex Pickle Waffle Noodle Biscuit Comet Rocket Ghost Ninja Wizard Goose Walrus Yeti Coyote Falcon Mango Toast Cactus Beaver Lynx Turtle Donut Skid';
    const nick = 'Alex Sam Max Jake Leo Nate Finn Cody Ryan Tyler Mason Owen Luke Kai Zoe Mia Lily Ava Nora Ruby Jess Theo Milo Jonah Dylan Eli Noah Liam Aria Maya';
    const cola = 'drives drifts slides racing gg rl sideways onwheels';
    const f = [
      () => de(adj) + de(sust),
      () => de(adj) + de(sust) + num(2, 99),
      () => de(sust) + num(7, 999),
      () => de(nick) + '_' + de(cola),
      () => de(nick) + num(3, 2012),
      () => (de(adj) + '_' + de(sust)).toLowerCase(),
      () => de(nick).toLowerCase() + '.' + de(sust).toLowerCase(),
      () => 'x' + de(sust) + 'x',
      () => 'Its' + de(nick),
      () => de(sust) + de('Boy Girl King Queen Guy Lord Boss')
    ];
    for (let i = 0; i < 20; i++) { const n = f[Math.floor(Math.random() * f.length)](); if (n.length <= 14) return n; }
    return de(sust) + num(10, 99);
  }
  nombreSeguro() { if (!this.d.nombre) { this.ponerNombre(this.nombreAzar()); this.d.nombreAuto = true; this.guardar(); } return this.d.nombre; }
  ponerNombre(s) { this.d.nombre = String(s).replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14); this.d.nombreAuto = false; this.guardar(); }
  ponerIdioma(l) { this.d.idioma = l; this.guardar(); }

  mejorDe(semilla) { return this.d.dias[semilla]?.mejor || 0; }
  racha(semilla) { const hoy = diaDe(semilla), u = this.d.stats.ultimoDia; return (u === hoy || u === hoy - 1) ? this.d.stats.racha : 0; }
  hechoHoy(semilla) { return (this.d.dias[semilla]?.n || 0) > 0; }

  // Se llama al cruzar la meta. Devuelve el desglose para enseñarlo en pantalla.
  terminarCarrera(semilla, tiempo, extra = {}) {
    const d = this.d, s = d.stats, dia = diaDe(semilla);
    const previo = d.dias[semilla] || { mejor: 0, n: 0 };
    const primeraDelDia = previo.n === 0, mejora = !primeraDelDia && tiempo < previo.mejor, esMejor = primeraDelDia || mejora;
    const nivelAntes = this.nivel;
    if (semilla === 20261224 || semilla === 20261225) d.poseidos['gorro:papanoel'] = true;   // regalo de Nochebuena
    const r = { primeraDelDia, mejora, esMejor, lineas: [], monedas: 0, xp: 0, logros: [], subeNivel: false, racha: 0 };
    if (primeraDelDia) {
      if (s.ultimoDia === dia - 1) s.racha++; else if (s.ultimoDia !== dia) s.racha = 1;
      s.ultimoDia = dia; s.mejorRacha = Math.max(s.mejorRacha, s.racha); s.diasJugados++;
      r.lineas.push(['stage', 150, 100]);
      const bonoRacha = Math.min(s.racha, 7) * 20; if (bonoRacha > 20) r.lineas.push(['streak', bonoRacha, 0]);
    } else if (mejora) { r.lineas.push(['pb', 60, 30]); s.mejoras++; }
    else if (previo.n < 5) r.lineas.push(['extra', 40, 10]);   // cada carrera terminada da monedas (para farmear): 40 las 5 primeras del día...
    else r.lineas.push(['extra', 25, 5]);                       // ...y 25 todas las siguientes, sin tope
    for (const [, m, x] of r.lineas) { r.monedas += m; r.xp += x; }
    r.racha = s.racha;
    d.monedas += r.monedas; d.xp += r.xp;
    d.dias[semilla] = { mejor: esMejor ? tiempo : previo.mejor, n: previo.n + 1 };
    s.carreras++; s.km += (extra.metros || 0) / 1000; s.derrapeSeg += extra.derrapeSeg || 0; s.boostSeg += extra.boostSeg || 0; s.golpes += extra.golpes || 0; s.saltos += extra.saltos || 0; if (!extra.golpes) s.limpias++;
    // guardar solo los últimos 60 días
    const claves = Object.keys(d.dias).map(Number).sort((a, b) => a - b); while (claves.length > 60) delete d.dias[claves.shift()];
    const ganados = this.revisarLogros(); r.logros = ganados;
    for (const l of ganados) r.monedas += l.monedas;
    r.subeNivel = this.nivel > nivelAntes; r.nivel = this.nivel;
    this.guardar(); return r;
  }
  // Bonus de un solo cobro al terminar por primera vez un mapa anterior (menor que el del tramo del día, que es el que interesa).
  recompensaMapaAntiguo(semilla) {
    const d = this.d; if (!d.mapasHechos) d.mapasHechos = {};
    const r = { primeraDelDia: false, mejora: false, esMejor: false, lineas: [], monedas: 0, xp: 0, logros: [], subeNivel: false, racha: d.stats.racha };
    if (d.mapasHechos[semilla] || (d.dias[semilla]?.n || 0) > 0) return r;
    const nivelAntes = this.nivel;
    d.mapasHechos[semilla] = true;
    const ks = Object.keys(d.mapasHechos).map(Number).sort((a, b) => a - b); while (ks.length > 90) delete d.mapasHechos[ks.shift()];
    r.lineas.push(['oldmap', 75, 50]); r.monedas = 75; r.xp = 50; d.monedas += 75; d.xp += 50;
    r.subeNivel = this.nivel > nivelAntes; r.nivel = this.nivel;
    this.guardar(); return r;
  }
  revisarLogros() {
    const nuevos = [];
    for (const l of LOGROS) if (!this.d.logros[l.id] && l.ok(this.d)) { this.d.logros[l.id] = Date.now(); this.d.monedas += l.monedas; nuevos.push(l); }
    return nuevos;
  }

  // copia de seguridad: texto que el jugador guarda y pega en otro dispositivo
  exportar() { const j = JSON.stringify(this.d); return 'SW1.' + btoa(unescape(encodeURIComponent(j))); }
  importar(texto) {
    try {
      const t = String(texto).trim(); if (!t.startsWith('SW1.')) return false;
      const d = JSON.parse(decodeURIComponent(escape(atob(t.slice(4)))));
      if (!d || d.v !== 1 || typeof d.monedas !== 'number' || !d.equipo || !d.stats) return false;
      this.d = this.completar(d); this.guardar(); return true;
    } catch (e) { return false; }
  }
  // Modo prueba (?todo): perfil temporal en memoria con todo desbloqueado; no toca el perfil real ni puntúa
  static pruebaTodo() { const pf = new Perfil(memoria()); pf.d.monedas = 999999; pf.d.xp = xpParaNivel(40); for (const x of OBJETOS) pf.d.poseidos[clave(x.cat, x.id)] = true; pf.guardar = function () { this.oyentes.forEach(f => f()); }; return pf; }
  borrar() { try { this.almacen.removeItem(KEY); } catch (e) {} this.d = nuevo(); this.guardar(); }
  objetosPoseidos() { return OBJETOS.filter(x => this.tiene(x.cat, x.id)); }
}

function memoria() { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; }
