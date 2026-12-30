// Reglas del día: una "regla loca" distinta cada día, igual para todos. Una de cada seis es un día PURO (sin regla).
export const REGLAS = [
  { id: 'pura',     nombre: 'PURE DAY',   desc: 'No twist today. Pure driving.',                      grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1 },
  { id: 'hielo',    nombre: 'ICE ROAD',   desc: 'Everything slides. Drift is your friend.',           grip: 0.72, aLat: 0.85, accel: 1, vmax: 1, escala: 1 },
  { id: 'nitro',    nombre: 'NITRO DAY',  desc: 'More power, more speed, less time to think.',        grip: 1, aLat: 1.15, accel: 1.55, vmax: 1.3, escala: 1 },
  { id: 'pequeno',  nombre: 'TINY CAR', desc: 'Your car is tiny. Slip through where nobody fits.',  grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 0.35 },
  { id: 'sinfreno', nombre: 'NO BRAKES',  desc: 'The brakes are gone. Use the handbrake.',            grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1, sinFreno: true },
  { id: 'derrape',  nombre: 'DRIFT OR NOTHING', desc: 'Slow on the straights. Drift to charge the boost: it is your only speed.', grip: 1, aLat: 1, accel: 1, vmax: 0.66, escala: 1, carga: 2.4, turboV: 1.95 },
  { id: 'turbo',    nombre: 'ENDLESS BOOST', desc: 'The boost never runs out. Hold it and fly.', grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1, turboInf: true },
  { id: 'noche',    nombre: 'NIGHT RACE', desc: 'Lights out. Only your headlights show the way.', grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1 },
  { id: 'gigante',  nombre: 'GIANT CAR',  desc: 'Your car is huge. Squeeze through the corners.',     grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1.8 }
];

// Calendario fijo (las primeras reglas nuevas) y, desde ROT_NUEVA, rotación con todas las reglas.
// Antes de esa fecha la rotación de 6 reglas no cambia, para que los días ya jugados sigan igual.
// reglas de un solo día (fuera de REGLAS para no mover la rotación)
export const ESPECIALES = [
  { id: 'turbos', nombre: 'TURBO PADS', desc: 'No boost button. The arrows on the road are your boost.', grip: 1, aLat: 1, accel: 1.1, vmax: 1, escala: 1, sinNitro: true },
  { id: 'luna', nombre: 'LOW GRAVITY', desc: 'You are on the Moon. No walls, moon dust and huge jumps.', grip: 0.9, aLat: 1.05, accel: 1.4, vmax: 1.38, escala: 1 },
  { id: 'touge', nombre: 'DRIFT OR NOTHING', desc: 'Downhill mountain pass. Drift to charge the boost.', grip: 1.1, aLat: 1.4, accel: 1.4, vmax: 1.24, escala: 1, carga: 1.8, turboV: 1.25 },
  { id: 'campanas', nombre: '12 CHIMES', desc: 'No boost button. Drive through the 12 firework arches: each one launches you.', grip: 1, aLat: 1.3, accel: 1.4, vmax: 1.28, escala: 1, sinNitro: true },
  { id: 'sinnitro', nombre: 'NO BOOST', desc: 'Snow and no boost. Just you and the drift.', grip: 0.55, aLat: 0.74, accel: 1.15, vmax: 1.15, escala: 1, sinNitro: true },
  { id: 'regalos', nombre: 'GIFT HUNT', desc: 'Christmas. Every present you grab gives you boost. Drifting gives none.', grip: 0.8, aLat: 0.9, accel: 1.05, vmax: 1.05, escala: 1, regalos: true }
];
const PROGRAMA = { 20261219: 'derrape', 20261220: 'turbo', 20261221: 'noche', 20261222: 'sinfreno', 20261223: 'sinnitro', 20261224: 'regalos', 20261225: 'regalos', 20261226: 'nitro', 20261228: 'derrape', 20261229: 'derrape', 20261230: 'turbo', 20261231: 'campanas', 20270101: 'touge', 20270102: 'nitro', 20270103: 'luna' };
const ROT_NUEVA = 20261222, ROT_VIEJA = ['pura', 'hielo', 'nitro', 'pequeno', 'sinfreno', 'gigante'];
export function reglaDelDia(semilla, forzada) {
  const TODAS = REGLAS.concat(ESPECIALES);
  if (forzada) { const r = TODAS.find(x => x.id === forzada); if (r) return r; }
  const s = String(semilla), y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8);
  const dias = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  // desde el 28-12 DRIFT OR NOTHING corre más sin turbo (se notaba lentísimo); con turbo llega casi igual. Los días de antes no cambian.
  const ajustar = (r) => (r && r.id === 'derrape' && +s >= 20261228 ? { ...r, vmax: 1.12, turboV: 1.3, accel: 1.25, aLat: 1.12 } : r);
  if (PROGRAMA[s]) return ajustar(TODAS.find(x => x.id === PROGRAMA[s]));
  if (+s < ROT_NUEVA) { const id = ROT_VIEJA[((dias % 6) + 6) % 6]; return REGLAS.find(x => x.id === id); }
  return ajustar(REGLAS[((dias % REGLAS.length) + REGLAS.length) % REGLAS.length]);
}
