// Configuración compartida por el juego (navegador) y el servidor (verificación de partidas).
import { crearCircuito } from './track.js';
import { reglaDelDia } from './reglas.js';

export const NOMBRE_JUEGO = 'SIDEWAYS';          // nombre provisional (Marcel debe mirar dominio y cuentas)
export const LARGO_DEF = 950;
const LARGO_EXTRA = { 20261221: { largo: 1150, base: 700, rectaCola: 150, saltoDesde: 720 } };   // día -> mapa alargado: primeros 'base' m iguales, recta larga (para un salto) y cola nueva
const PUERTOS = { 20261222: { largo: 1000, estilo: { salida: 160, rmin: 12, rr: 20, recta0: 8, rectar: 20, sep: 24, horquillas: 0, rectaLarga: 0, saltos: 0, puerto: true, bajada: 0.1, barreras: true, atajos: 1, ancho: [[110, 230, 3], [520, 650, 4], [800, 900, 3]], zona: 'Swiss Alps', nombre: 'Switchback Pass' } } };
const ASPECTO = { 20261223: { estilo: 'atardecer', nieve: true } };   // aspecto fijo de un día (no cambia el trazado)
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
  const circuito = crearCircuito(semilla, largo, estilo);
  circuito.regla = reglaDelDia(semilla, reglaForzada);
  Object.assign(circuito, ASPECTO[semilla]);
  // checkpoints: 3 puertas repartidas, nunca dentro de un atajo
  circuito.checks = [];
  const libre = (v) => v > 60 && v < circuito.largo - 70 && !circuito.ramas.some(r => v > r.sA - 16 && v < r.sB + 16);
  for (let k = 1; k <= 3; k++) {
    const ideal = circuito.largo * k / 4, previo = circuito.checks.length ? circuito.checks[circuito.checks.length - 1] : 0;
    let mejor = null;
    for (let d = 0; d <= 260 && mejor === null; d += 4) for (const v of [ideal + d, ideal - d]) if (mejor === null && libre(v) && v - previo > 110) mejor = v;
    if (mejor !== null) circuito.checks.push(mejor);
  }
  return circuito;
}
