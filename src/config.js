// Configuración compartida por el juego (navegador) y el servidor (verificación de partidas).
import { crearCircuito, mulberry32, ANCHO } from './track.js';
import { sin, cos } from './det.js';
import { reglaDelDia } from './reglas.js';

export const NOMBRE_JUEGO = 'SIDEWAYS';          // nombre provisional (Marcel debe mirar dominio y cuentas)
export const LARGO_DEF = 950;
const LARGO_EXTRA = { 20261221: { largo: 1150, base: 700, rectaCola: 150, saltoDesde: 720 } };   // día -> mapa alargado: primeros 'base' m iguales, recta larga (para un salto) y cola nueva
const PUERTOS = { 20261231: { largo: 1690, estilo: { rectaLarga: 0, saltos: 0, salida: 70, atajos: 2, ciudad: true, barreras: true, cruce: 8, ancho: [[216,660,4.5]], campanas: true, zona: 'Midnight Peak', nombre: 'Fireworks Summit', vadoH: 4, vado: [1020,1483], fosos: [{ tipo: 'rio', a: 1024, b: 1048, prof: 30, vuelve: 944 },{ tipo: 'rio', a: 1487, b: 1511, prof: 30, vuelve: 1337 }], tramos: [[90],[40,-80],[20],[34,80],[12],[34,-60],[20],[40],[44,30],[84],[36,300],[84],[44,30],[40],[38,-120],[30],[30,90],[20],[80],[110],[30,-70],[10],[30,150],[10],[36,70],[20],[44,-70],[20],[80],[110],[45,80],[35]] } }, 20270101: { largo: 1334, estilo: { rectaLarga: 0, saltos: 0, salida: 70, puerto: true, bajada: 0.12, barreras: true, colaCorta: true, metaRecta: 90, sinArboles: true, atajos: 0, rmin: 13, rr: 30, recta0: 8, rectar: 20, sep: 24, ancho: [[-60,9999,2.5]], zona: 'Sakura Pass', nombre: 'Blossom Run', tramos: [[90],[48,60],[12],[24,100],[34],[48,-100],[12],[28,100],[22],[48,80],[34],[40,-60],[48],[24,130],[34],[24,-80],[12],[60,60],[12],[26,-60],[48],[48,-60],[48],[28,80],[34],[34,-80],[12],[26,100],[18],[28,-90],[16],[110]] } }, 20270102: { largo: 1860, estilo: { rectaLarga: 0, saltos: 0, salida: 70, atajos: 0, ciudad: true, borde: 4.5, ancho: [[-60,9999,2.5]], zona: 'Cargo Docks', nombre: 'Harbor Run', vadoH: 3, vado: [878,1368], fosos: [{ tipo: 'rio', a: 882, b: 906, prof: 30, vuelve: 732 },{ tipo: 'rio', a: 1377, b: 1399, prof: 30, vuelve: 1166 }], barco: { a: 1226, b: 1376, h: 6, rampa: 45 }, muros: [[346,420]], bloques: [[186,4.8],[466,-4.8],[553,-4.8],[588,4.8],[672,4.8],[1030,-4.8],[1122,4.8],[1522,-4.8],[1592,4.8],[1673,4.8],[1713,-4.8],[1748,4.8]], secreto: [628,-4.8], tramos: [[90],[34,60],[35],[34,-90],[20],[52,60],[20],[30],[90],[40,-100],[25],[130],[34,80],[20],[34,-80],[20],[90],[120],[36,110],[20],[36,-110],[20],[50],[141.5447773398505],[128],[34,90],[20],[34,-90],[20],[110],[44,80],[45]] } }, 20270103: { largo: 1950, estilo: { rectaLarga: 0, saltos: 0, salida: 70, atajos: 0, sinArboles: true, sep: 32, zona: 'Moon Base', nombre: 'Low Gravity', vadoH: 2.2, vado: [654,1481], fosos: [{ tipo: 'rio', a: 658, b: 692, prof: 30, vuelve: 578 },{ tipo: 'rio', a: 1485, b: 1519, prof: 30, vuelve: 1405 }], peraltes: [[90,234,6],[261,317,6],[347,389,6],[419,564,6],[844,910,6],[936,1026,6],[1052,1146,6],[1176,1269,6],[1296,1366,6],[1661,1777,6],[1803,1850,6],[1876,1931,6]], tramos: [[90],[46,180],[25],[55,-60],[30],[40,60],[30],[46,-180],[90],[190],[40,100],[20],[55,-100],[20],[46,120],[30],[60,-90],[25],[45,90],[25],[90],[180],[62,-120],[40,90],[20],[55,60],[20]] } }, 20261230: { largo: 1372, estilo: { vado: 1278, vadoH: 4.4, ancho: [[140, 450, 3.5]], fosos: [{ tipo: 'rio', a: 1282, b: 1306, prof: 30, vuelve: 1212 }], rectaLarga: 0, saltos: 0, atajos: 3, ciudad: true, salida: 100, barreras: true, cruce: 8, zona: 'Neon City', nombre: 'Neon Overdrive', tramos: [[90], [44, -30], [84], [36, -300], [84], [44, -30], [70], [32, 180], [70], [28, -150], [70], [32, 180], [45], [24, -180], [20], [320]] } }, 20261229: { largo: 1150, estilo: { rectaLarga: 0, saltos: 0, atajos: 0, vado: 600, zona: 'Deep Jungle', nombre: 'Jaguar Gorge', tramos: [[80], [35, 75], [24], [30, -100], [20], [45, 50], [110], [28, 95], [18], [32, -80], [22], [40, -45], [150], [30, 105], [16], [26, -120], [30], [62, 72], [28], [30, -90], [20], [35, 80], [80]],
  fosos: [{ tipo: 'pasarela', a: 280, b: 366, w: 4.1, comba: 0.9, prof: 18, vuelve: 248 }, { tipo: 'rio', a: 604, b: 619, prof: 14, vuelve: 540 }, { tipo: 'pasarela', a: 862, b: 954, w: 4.6, comba: 0.4, prof: 18, vuelve: 830 }] } }, 20261228: { largo: 1174, estilo: { rectaLarga: 0, saltos: 0, atajos: 1, canon: true, cruce: 7.5, ancho: [[196, 418, 0.9], [384, 548, 3.2]], zona: 'Red Desert Rim', nombre: 'Sidewinder Canyon', tramos: [[70], [30, 80], [16], [28, -130], [14], [34, 95], [22], [26, -45], [95], [31, 270], [125], [28, 90], [34], [28, -180], [34], [28, 90], [30], [45, 60], [24], [34, -85], [18], [32, 75], [45]] } }, 20261227: { largo: 1200, estilo: { rmin: 14, rr: 30, rectar: 18, horquillas: 0.15, rectaLarga: 0, atajos: 1, vado: 520, lava: true, metaRecta: 100, zona: 'Volcano Ridge', nombre: 'Lava Run' } }, 20261226: { largo: 1250, estilo: { rmin: 14, rr: 26, rectar: 14, horquillas: 0.15, rectaLarga: 0, atajos: 1, vado: 520, orilla: { a: 640, b: 790 }, puente: { a: 880, b: 1000 }, metaRecta: 100, zona: 'Coastal Hills', nombre: 'Palm Coast' } }, 20261222: { largo: 1000, estilo: { salida: 160, rmin: 12, rr: 20, recta0: 8, rectar: 20, sep: 24, horquillas: 0, rectaLarga: 0, saltos: 0, puerto: true, bajada: 0.1, barreras: true, atajos: 1, ancho: [[110, 230, 3], [520, 650, 4], [800, 900, 3]], zona: 'Swiss Alps', nombre: 'Switchback Pass' } } };
const ASPECTO = { 20261231: { ciudad: true, tema: 'fiesta', superficie: 'asphalt' }, 20270101: { tema: 'japon', dia: true, superficie: 'asphalt' }, 20270102: { ciudad: true, tema: 'muelle', dia: true, superficie: 'asphalt', borde: 4.5, tunel: [346,420], barco: { a: 1226, b: 1376, h: 6, rampa: 45 } }, 20270103: { tema: 'luna', dia: true, gravedad: 0.3, superficie: 'polvo' }, 20261230: { ciudad: true, superficie: 'asphalt' }, 20261229: { selva: true, dia: true, superficie: 'asphalt' }, 20261228: { estilo: 'atardecer', superficie: 'asphalt', canon: true }, 20261223: { estilo: 'atardecer', nieve: true }, 20261224: { nieve: true, navidad: true }, 20261225: { nieve: true, navidad: true, dia: true }, 20261226: { playa: true, dia: true }, 20261227: { volcan: true, dia: true, superficie: 'asphalt' } };   // aspecto fijo de un día (no cambia el trazado)
// URL del servidor de ranking (Cloudflare Worker, ver servidor/LEEME.md). Vacío = modo sin conexión.
export const API_URL = 'https://mofhfnvxfxqqvbkhlnez.supabase.co/functions/v1/ranking';
export const URL_JUEGO = 'https://sideways-drift.pages.dev';                      // URL pública del juego, para el texto de "compartir"

// Circuito del día: MISMO código en el navegador y en el servidor, así el servidor puede re-simular una partida.
export function crearCircuitoDelDia(semilla, largo = LARGO_DEF, reglaForzada = null) {
  // días con el mapa alargado: mismo trazado que el corto (LARGO_DEF) y una cola nueva al final
  const estilo = { rmin: 13, rr: 42, recta0: 8, rectar: 32, sep: 26, horquillas: 0.2, rectaLarga: 0.3, atajos: 2 };
  const pto = PUERTOS[semilla];   // días de puerto de montaña: horquillas, bajada y barreras (no cambia ningún otro día)
  if (pto && largo === LARGO_DEF) { largo = pto.largo; Object.assign(estilo, pto.estilo); }
  const ext = LARGO_EXTRA[semilla];
  if (largo === LARGO_DEF && ext) { estilo.baseLargo = ext.base; estilo.largoOrig = LARGO_DEF; estilo.rectaCola = ext.rectaCola; estilo.saltoDesde = ext.saltoDesde; largo = ext.largo; }
  if ((semilla === 20261225 && largo === LARGO_DEF) || semilla === 20261226) estilo.protecciones = true;
  const circuito = crearCircuito(semilla, largo, estilo);
  circuito.regla = reglaDelDia(semilla, reglaForzada);
  Object.assign(circuito, ASPECTO[semilla]);
  // checkpoints: 3 puertas repartidas, nunca dentro de un atajo
  // vado de la playa: justo después de un salto; si vas lento caes en el agua y te frena
  if (semilla === 20261226) { const c = circuito.cumbres[0]; if (c) circuito.agua = { a: c.s + 4, b: c.s + 20 }; }
  // río de lava bajo el salto: si no llegas al otro lado, te derrites (+3 s y sales por el otro lado)
  if (estilo.lava) { const c = circuito.cumbres[0]; if (c) circuito.lava = { a: c.s + 4, b: c.s + 19 }; }
  circuito.checks = [];
  const limpio = (v) => !circuito.pts.some((p) => Math.abs(p.s - v) < (p.pk ? 4 : 14) && (p.pk > 1.5 || p.barco)) && !(circuito.tunel && v > circuito.tunel[0] - 15 && v < circuito.tunel[1] + 15) && !(estilo.campanas && sitiosCampanas(circuito).some((s) => Math.abs(s - v) < 22));
  const libre = (v) => v > 60 && v < circuito.largo - 70 && limpio(v) && !(circuito.fosos && circuito.fosos.some(f => v > f.vuelve - 12 && v < f.b + 25)) && !(circuito.cruce && Math.abs(v - circuito.cruce.b) < 34) && !circuito.ramas.some(r => v > r.sA - 16 && v < r.sB + 16);
  for (let k = 1; k <= 3; k++) {
    const ideal = circuito.largo * k / 4, previo = circuito.checks.length ? circuito.checks[circuito.checks.length - 1] : 0;
    let mejor = null;
    for (let d = 0; d <= 260 && mejor === null; d += 4) for (const v of [ideal + d, ideal - d]) if (mejor === null && libre(v) && v - previo > 110) mejor = v;
    if (mejor !== null) circuito.checks.push(mejor);
  }
  if (circuito.regla.regalos) circuito.regalos = ponerRegalos(circuito);
  if (estilo.turbos) circuito.turbos = ponerTurbos(circuito);
  if (estilo.campanas) circuito.turbos = ponerCampanas(circuito);
  if (circuito.secreto) circuito.turbos = [{ ...circuito.secreto, semi: 1.5, secreto: true }];
  return circuito;
}

// dónde van las 12 campanadas (ninguna bajo el puente ni encima de él)
function sitiosCampanas(c) {
  const vale = (s) => !c.ramas.some((r) => s > r.sA - 18 && s < r.sB + 18) && !(c.fosos || []).some((f) => s > f.a - 12 && s < f.b + 15) && !(c.cruce && (Math.abs(s - c.cruce.b) < 34 || Math.abs(s - c.cruce.a) < 20));
  const sitios = []; for (let s = 110; s <= c.largo - 30; s += 2) if (vale(s)) sitios.push(s);
  return Array.from({ length: 12 }, (_, k) => sitios[Math.round(k * (sitios.length - 1) / 11)]);
}
// Las 12 campanadas: arcos que cruzan toda la calle; cada uno da un empujón
function ponerCampanas(c) {
  return sitiosCampanas(c).map((s, k) => { const p = c.pts.find((q) => q.s >= s); return { x: p.x, y: p.y, z: p.z, s: p.s, rumbo: p.rumbo, semi: (p.w || ANCHO) + 0.6, n: k + 1 }; });
}
// Turbos del suelo: uno en el centro antes de cada salto, otros cada ~150 m pegados a un borde (hay que ir a por ellos) y uno en cada atajo
function ponerTurbos(c) {
  const lista = [], fosos = c.fosos || [];
  const pon = (p, lat) => lista.push({ x: p.x + cos(p.rumbo) * lat, y: p.y, z: p.z - sin(p.rumbo) * lat, s: p.s, rumbo: p.rumbo, lat });
  const en = (s) => c.pts.find((p) => p.s >= s);
  for (const f of fosos) pon(en(f.a - 52), 0);
  for (let s = 140, n = 0; s < c.largo - 90; s += 155, n++) {
    if (fosos.some((f) => s > f.a - 110 && s < f.b + 45) || c.checks.some((k) => Math.abs(k - s) < 18)) continue;
    const p = en(s); pon(p, (n % 2 ? 1 : -1) * ((p.w || ANCHO) - 1.9));
  }
  for (const r of c.ramas) pon(r.pts[Math.floor(r.pts.length * 0.62)], 0);
  return lista;
}
// Regalos del día de Nochebuena: mismos sitios para todos (salen de la semilla). Unos en la trazada, otros al borde y otros por fuera de la curva.
function ponerRegalos(c) {
  const azar = mulberry32(c.semilla * 31 + 7), lista = [], P = c.pts;
  for (let s = 45, n = 0; s < c.largo - 50; s += 40 + azar() * 16, n++) {
    const i = P.findIndex((p) => p.s >= s); if (i < 6 || i > P.length - 7) continue;
    const p = P[i], w = p.w || ANCHO;
    let dr = P[i + 6].rumbo - P[i - 6].rumbo; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
    const tipo = n % 3, lado = Math.abs(dr) > 0.12 ? -Math.sign(dr) : (azar() < 0.5 ? -1 : 1);
    const lat = tipo === 0 ? (azar() - 0.5) * 2 : tipo === 1 ? lado * (w - 1) : lado * (w + 1.2);
    lista.push({ x: p.x + cos(p.rumbo) * lat, y: p.y, z: p.z - sin(p.rumbo) * lat, s: p.s, lat });
  }
  return lista;
}
