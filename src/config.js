// Configuración compartida por el juego (navegador) y el servidor (verificación de partidas).
import { crearCircuito, mulberry32, ANCHO } from './track.js';
import { reglaDelDia } from './reglas.js';

export const NOMBRE_JUEGO = 'SIDEWAYS';          // nombre provisional (Marcel debe mirar dominio y cuentas)
export const LARGO_DEF = 950;
const LARGO_EXTRA = { 20261221: { largo: 1150, base: 700, rectaCola: 150, saltoDesde: 720 } };   // día -> mapa alargado: primeros 'base' m iguales, recta larga (para un salto) y cola nueva
const PUERTOS = { 20261227: { largo: 1200, estilo: { rmin: 14, rr: 30, rectar: 18, horquillas: 0.15, rectaLarga: 0, atajos: 1, vado: 520, lava: true, metaRecta: 100, zona: 'Volcano Ridge', nombre: 'Lava Run' } }, 20261226: { largo: 1250, estilo: { rmin: 14, rr: 26, rectar: 14, horquillas: 0.15, rectaLarga: 0, atajos: 1, vado: 520, orilla: { a: 640, b: 790 }, puente: { a: 880, b: 1000 }, metaRecta: 100, zona: 'Coastal Hills', nombre: 'Palm Coast' } }, 20261222: { largo: 1000, estilo: { salida: 160, rmin: 12, rr: 20, recta0: 8, rectar: 20, sep: 24, horquillas: 0, rectaLarga: 0, saltos: 0, puerto: true, bajada: 0.1, barreras: true, atajos: 1, ancho: [[110, 230, 3], [520, 650, 4], [800, 900, 3]], zona: 'Swiss Alps', nombre: 'Switchback Pass' } } };
const ASPECTO = { 20261223: { estilo: 'atardecer', nieve: true }, 20261224: { nieve: true, navidad: true }, 20261225: { nieve: true, navidad: true, dia: true }, 20261226: { playa: true, dia: true }, 20261227: { volcan: true, dia: true, superficie: 'asphalt' } };   // aspecto fijo de un día (no cambia el trazado)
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
  const libre = (v) => v > 60 && v < circuito.largo - 70 && !circuito.ramas.some(r => v > r.sA - 16 && v < r.sB + 16);
  for (let k = 1; k <= 3; k++) {
    const ideal = circuito.largo * k / 4, previo = circuito.checks.length ? circuito.checks[circuito.checks.length - 1] : 0;
    let mejor = null;
    for (let d = 0; d <= 260 && mejor === null; d += 4) for (const v of [ideal + d, ideal - d]) if (mejor === null && libre(v) && v - previo > 110) mejor = v;
    if (mejor !== null) circuito.checks.push(mejor);
  }
  if (circuito.regla.regalos) circuito.regalos = ponerRegalos(circuito);
  return circuito;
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
    lista.push({ x: p.x + Math.cos(p.rumbo) * lat, y: p.y, z: p.z - Math.sin(p.rumbo) * lat, s: p.s, lat });
  }
  return lista;
}
