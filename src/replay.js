// Grabación y verificación de partidas (anti-trampas). Puro y determinista: sirve en el navegador y en el servidor.
// El cliente graba, en cada paso de física, qué teclas estaban pulsadas (una máscara de 6 bits) comprimida por rachas.
// El servidor vuelve a simular esa partida con el mismo circuito y se queda con SU tiempo, no con el que diga el cliente.
import { crearCircuitoDelDia } from './config.js';
import { nuevoCoche, pasoCoche, cruzaMeta, DT, TUNE, TUNE_DEF } from './car.js';

export const MASCARA = { GAS: 1, FRENO: 2, IZQ: 4, DER: 8, MANO: 16, BOOST: 32 };
export const MAX_PASOS = 120 * 400;          // 400 s: más allá no es una partida válida

export function entradaAMascara(e) {
  return (e.gas ? 1 : 0) | (e.freno ? 2 : 0) | (e.giro > 0 ? 4 : 0) | (e.giro < 0 ? 8 : 0) | (e.mano ? 16 : 0) | (e.boost ? 32 : 0);
}
export function mascaraAEntrada(m) {
  return { gas: m & 1 ? 1 : 0, freno: m & 2 ? 1 : 0, giro: (m & 4 ? 1 : 0) - (m & 8 ? 1 : 0), mano: !!(m & 16), boost: !!(m & 32) };
}

export class Grabador {
  constructor() { this.rachas = []; this.pasos = 0; this.rec = []; }
  paso(mascara) {
    const r = this.rachas, u = r[r.length - 1];
    if (u && u[0] === mascara) u[1]++; else r.push([mascara, 1]);
    this.pasos++;
  }
  recuperar() { this.rec.push(this.pasos); }     // pulsó "recuperar" justo antes del paso número `pasos`
}

// bytes: [máscara, varint(cuenta)]...  →  base64
export function codificar(rachas) {
  let s = '';
  for (const [m, n] of rachas) {
    s += String.fromCharCode(m);
    let k = n; while (k >= 128) { s += String.fromCharCode((k & 127) | 128); k >>= 7; } s += String.fromCharCode(k);
  }
  return btoa(s);
}
export function decodificar(b64) {
  const s = atob(b64), rachas = []; let i = 0;
  while (i < s.length) {
    const m = s.charCodeAt(i++); let n = 0, sh = 0, b;
    do { if (i >= s.length) throw new Error('replay corrupto'); b = s.charCodeAt(i++); n |= (b & 127) << sh; sh += 7; } while (b & 128);
    if (m > 63 || n < 1) throw new Error('replay corrupto');
    rachas.push([m, n]);
  }
  return rachas;
}

// misma acción que el botón RECUPERAR del juego: vuelve a la carretera, parado, con 3 s de penalización
export function recuperarCoche(coche, circuito) {
  const p = circuito.todos[Math.max(1, Math.min(circuito.todos.length - 2, coche.pista))];
  coche.x = p.x; coche.z = p.z; coche.rumbo = p.rumbo; coche.vx = coche.vz = coche.omega = 0; coche.volante = 0; coche.tiempo += 3; coche.aire = false; coche.vy = 0; coche.gPrev = null;
}

export function tuneEsOficial() { return Object.keys(TUNE_DEF).every(k => TUNE[k] === TUNE_DEF[k]); }

// Re-simula una partida. Devuelve { ok, tiempo, pasos } o { ok:false, motivo }.
export function simularPartida(semilla, rachas, rec = []) {
  const circuito = crearCircuitoDelDia(semilla), coche = nuevoCoche(circuito);
  coche.bloqueado = false;
  let paso = 0, ri = 0;
  for (const [m, n] of rachas) {
    const e = mascaraAEntrada(m);
    for (let i = 0; i < n; i++) {
      while (rec[ri] === paso) { recuperarCoche(coche, circuito); ri++; }
      pasoCoche(coche, e, circuito);
      paso++;
      if (cruzaMeta(coche, circuito)) return { ok: true, tiempo: coche.tiempo, pasos: paso, regalos: circuito.regalos ? coche.nRegalos : null, huella: [paso, coche.x.toFixed(4), coche.z.toFixed(4), coche.tiempo.toFixed(4)].join(':') };
      if (paso > MAX_PASOS) return { ok: false, motivo: 'demasiado largo' };
    }
  }
  return { ok: false, motivo: 'no llega a meta' };
}

// Paquete que viaja al servidor
export function empaquetar(semilla, grab, tiempo) {
  return { v: 1, semilla, tiempo, pasos: grab.pasos, rec: grab.rec.slice(), datos: codificar(grab.rachas), dt: DT };
}
export function verificarPaquete(p, { toleranciaTiempo = 0.003 } = {}) {
  try {
    if (!p || p.v !== 1 || typeof p.datos !== 'string' || p.datos.length > 60000) return { ok: false, motivo: 'formato' };
    if (!Number.isInteger(p.semilla)) return { ok: false, motivo: 'semilla' };
    if (!Array.isArray(p.rec) || p.rec.length > 40 || p.rec.some(x => !Number.isInteger(x) || x < 0)) return { ok: false, motivo: 'recuperaciones' };
    const r = simularPartida(p.semilla, decodificar(p.datos), p.rec);
    if (!r.ok) return r;
    if (Math.abs(r.tiempo - p.tiempo) > toleranciaTiempo) return { ok: false, motivo: 'el tiempo no coincide (' + r.tiempo.toFixed(3) + ' frente a ' + Number(p.tiempo).toFixed(3) + ')' };
    return { ok: true, tiempo: r.tiempo, pasos: r.pasos, regalos: r.regalos, huella: r.huella };
  } catch (e) { return { ok: false, motivo: String(e.message || e) }; }
}
