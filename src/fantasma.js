// Fantasmas: la trayectoria de una carrera (20 muestras por segundo) para dibujar un coche transparente que la repite.
// - Tu propia mejor carrera se guarda como trayectoria (sirve aunque hayas tocado el panel TUNE).
// - Los de otros jugadores llegan como pulsaciones (paquete de replay) y el navegador las vuelve a simular.
// - Se pueden compartir como código de texto (GH2.…), así que funcionan también sin servidor.
import { crearCircuitoDelDia } from './config.js';
import { nuevoCoche, pasoCoche, cruzaMeta } from './car.js';
import { mascaraAEntrada, recuperarCoche, MAX_PASOS } from './replay.js';

export const PASO = 6;                      // pasos de física por muestra (120 / 6 = 20 por segundo)
export const HZ = 120 / PASO;
const ESC = [50, 20, 50, 500];              // resolución: 2 cm en x/z, 5 cm en y, 0,002 rad de rumbo

export class GrabadoraTray {
  constructor() { this.pts = []; this.n = 0; }
  paso(c) { if (this.n++ % PASO === 0) this.pts.push([c.x, c.y, c.z, c.rumbo]); }
}

// pts -> { p0, q } (q: diferencias en Int16, en base64). Una carrera de 45 s pesa unos 7 KB.
export function codificar(pts) {
  const n = pts.length; if (!n) return { p0: [0, 0, 0, 0], q: '', n: 0 };
  const buf = new Int16Array((n - 1) * 4), prev = pts[0].map((v, k) => Math.round(v * ESC[k]));
  for (let i = 1; i < n; i++) for (let k = 0; k < 4; k++) {
    const q = Math.round(pts[i][k] * ESC[k]); let d = q - prev[k]; d = Math.max(-32767, Math.min(32767, d)); prev[k] += d; buf[(i - 1) * 4 + k] = d;
  }
  let s = ''; const u8 = new Uint8Array(buf.buffer); for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode.apply(null, u8.subarray(i, i + 4096));
  return { p0: pts[0].map((v, k) => Math.round(v * ESC[k]) / ESC[k]), q: btoa(s), n };
}
export function decodificar({ p0, q, n }) {
  if (!n) return [];
  const s = atob(q), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  const d = new Int16Array(u8.buffer), pts = [p0.slice()], cur = p0.map((v, k) => Math.round(v * ESC[k]));
  for (let i = 0; i < d.length; i += 4) { for (let k = 0; k < 4; k++) cur[k] += d[i + k]; pts.push(cur.map((v, k) => v / ESC[k])); }
  return pts;
}

// posición del fantasma al cabo de t segundos de carrera (interpolada)
export function muestrear(pts, t, out = {}) {
  const f = t * HZ, i = Math.floor(f);
  if (i < 0 || i >= pts.length - 1) return null;
  const a = pts[i], b = pts[i + 1], u = f - i;
  out.x = a[0] + (b[0] - a[0]) * u; out.y = a[1] + (b[1] - a[1]) * u; out.z = a[2] + (b[2] - a[2]) * u; out.rumbo = a[3] + (b[3] - a[3]) * u;
  return out;
}

// Vuelve a simular un paquete de pulsaciones y devuelve su trayectoria
export function simularTrayectoria(semilla, rachas, rec = []) {
  const circuito = crearCircuitoDelDia(semilla), coche = nuevoCoche(circuito); coche.bloqueado = false;
  const g = new GrabadoraTray(); let paso = 0, ri = 0;
  for (const [m, n] of rachas) {
    const e = mascaraAEntrada(m);
    for (let i = 0; i < n; i++) {
      while (rec[ri] === paso) { recuperarCoche(coche, circuito); ri++; }
      pasoCoche(coche, e, circuito); g.paso(coche); paso++;
      if (cruzaMeta(coche, circuito)) return { ok: true, tiempo: coche.tiempo, pts: g.pts };
      if (paso > MAX_PASOS) return { ok: false };
    }
  }
  return { ok: false };
}

// ---------- guardado en el navegador ----------
const CLAVE = (semilla) => 'fantasmas-' + semilla;
export function cargarFantasmas(semilla) {
  try { const l = JSON.parse(localStorage.getItem(CLAVE(semilla)) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
export function guardarFantasmas(semilla, lista) { try { localStorage.setItem(CLAVE(semilla), JSON.stringify(lista.slice(0, 8))); } catch (e) {} }
// borra los de otros días
export function limpiarViejos(semilla) {   // conserva los fantasmas de los últimos 31 días (los mapas anteriores se pueden volver a jugar)
  try {
    const dia = (s) => Date.UTC(Math.floor(s / 10000), Math.floor(s / 100) % 100 - 1, s % 100) / 86400000, hoy = dia(semilla);
    for (const k of Object.keys(localStorage)) if (k.startsWith('fantasmas-') && k !== 'fantasmas-activos') { const s = Number(k.slice(10)); if (!(s > 20240101) || hoy - dia(s) > 31) localStorage.removeItem(k); }
    localStorage.removeItem('fantasma-' + semilla);
  } catch (e) {}
}
export function ponerFantasma(semilla, f) {   // f: { id, nombre, tiempo, p0, q, n } (sustituye al del mismo id)
  const l = cargarFantasmas(semilla).filter((x) => x.id !== f.id); l.unshift(f); guardarFantasmas(semilla, l);
}
export function quitarFantasma(semilla, id) { guardarFantasmas(semilla, cargarFantasmas(semilla).filter((x) => x.id !== id)); }
// tu fantasma ('yo') se ve siempre salvo que lo apagues tú: antes se caía de la lista al añadir 3 fantasmas de otros (la lista es la misma todos los días)
const conYo = (a) => [...a.filter((x) => x !== 'yo').slice(0, 2), 'yo'];
export function activos() {
  try {
    const a = JSON.parse(localStorage.getItem('fantasmas-activos') || 'null'); if (!Array.isArray(a)) return ['yo'];
    return localStorage.getItem('fantasma-yo-off') || a.slice(0, 3).includes('yo') ? a : conYo(a);
  } catch (e) { return ['yo']; }
}
export function apagarYo(si) { try { if (si) localStorage.setItem('fantasma-yo-off', '1'); else localStorage.removeItem('fantasma-yo-off'); } catch (e) {} }
export function ponerActivos(a) { try { localStorage.setItem('fantasmas-activos', JSON.stringify(a.indexOf('yo') > 2 ? conYo(a) : a.slice(0, 3))); } catch (e) {} }

// ---------- compartir como texto ----------
export function codigoDe(semilla, f) { return 'GH2.' + btoa(unescape(encodeURIComponent(JSON.stringify({ s: semilla, n: f.nombre, t: f.tiempo, p0: f.p0, q: f.q, c: f.n })))); }
export function leerCodigo(txt) {
  try {
    txt = String(txt).trim(); if (!txt.startsWith('GH2.')) return null;
    const o = JSON.parse(decodeURIComponent(escape(atob(txt.slice(4)))));
    if (!Number.isInteger(o.s) || typeof o.q !== 'string' || !Array.isArray(o.p0) || o.q.length > 60000) return null;
    return { semilla: o.s, f: { id: 'c' + o.q.length + '-' + Math.round(o.t * 1000), nombre: String(o.n || 'Ghost').slice(0, 14), tiempo: Number(o.t), p0: o.p0, q: o.q, n: o.c } };
  } catch (e) { return null; }
}
