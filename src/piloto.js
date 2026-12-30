// Piloto automático para los vídeos (no se usa en el juego): sigue su carril, y en las curvas fuertes tira del freno de mano para derrapar
// y gasta el turbo en las rectas. estilo: 'limpio' (sin derrapar) o 'derrape'.
import { nuevoCoche, pasoCoche, cruzaMeta, TUNE } from './car.js';
export function piloto(circuito, c, agresividad, off, estilo = 'derrape') {
  if (estilo === 'natural') return pilotoNatural(circuito, c, agresividad, off);
  const gastar = estilo === 'regalos';
  if (gastar) { const g = circuito.regalos && circuito.regalos.find((g, i) => !c.cogidos[i] && g.s > c.s + 4 && g.s < c.s + 60); if (g) off = g.lat; estilo = 'derrape'; }   // va a por el siguiente regalo
  const pts = circuito.pts, base = Math.max(1, Math.min(pts.length - 2, Math.round(c.s / circuito.paso) + 1));
  const vis = Math.min(pts.length - 1, base + Math.round((8 + c.kmh * 0.2) / circuito.paso)), tp = pts[vis];
  const tx = tp.x + Math.cos(tp.rumbo) * off, tz = tp.z - Math.sin(tp.rumbo) * off;
  let dif = Math.atan2(tx - c.x, tz - c.z) - c.rumbo; while (dif > Math.PI) dif -= 2 * Math.PI; while (dif < -Math.PI) dif += 2 * Math.PI;
  const giro = Math.max(-1, Math.min(1, dif * 2.4 * (0.6 + c.kmh / 120)));
  let kmax = 0, kcerca = 0;
  for (let j = base; j < Math.min(pts.length, base + Math.round(120 / circuito.paso)); j += 2) { const k = Math.abs(pts[j].k); kmax = Math.max(kmax, k); if (j < base + Math.round(40 / circuito.paso)) kcerca = Math.max(kcerca, k); }
  const vObj = Math.min(TUNE.vmax * 1.3, Math.sqrt(18 * agresividad / Math.max(kmax, 0.0008)));
  const e = { gas: c.vf < vObj ? 1 : 0, freno: c.vf > vObj + 3 ? Math.min(1, (c.vf - vObj) / 8) : 0, giro, mano: false, boost: false };
  if (estilo === 'turbo') {   // turbo infinito: a fondo en las rectas, y al llegar al río de lava no se levanta el pie
    if (kmax < 1 / 70) { e.boost = true; e.gas = 1; e.freno = 0; }
    if (circuito.lava && c.s > circuito.lava.a - 90 && c.s < circuito.lava.b) { e.boost = true; e.gas = 1; e.freno = 0; e.mano = false; }
    if (kcerca > 1 / 75 && c.vf > 16 && Math.abs(dif) > 0.06 && !e.boost) { e.mano = true; e.gas = 1; e.freno = 0; }
  }
  if (estilo === 'derrape') {
    // freno de mano en las curvas cerradas: la cola se va de lado y la barra de turbo se llena
    if (kcerca > 1 / 75 && c.vf > 16 && Math.abs(dif) > 0.06) { e.mano = true; e.gas = 1; e.freno = 0; }
    // turbo en cuanto hay barra y la carretera está despejada
    if (c.nitro > 0.25 && kmax < 1 / 90) e.boost = true;
    if (c.nitro > 0.9) e.boost = true;
    if (gastar) e.boost = c.nitro > 0;   // en los vídeos, el turbo se gasta entero en cuanto se coge: que se vea
  }
  return e;
}
// simula una vuelta completa y devuelve la trayectoria (20 muestras por segundo) con: derrape, turbo, km/h
export function simularBot(circuito, agr, lateral, estilo = 'derrape') {
  const c = nuevoCoche(circuito); c.bloqueado = false;
  const rx = Math.cos(c.rumbo), rz = -Math.sin(c.rumbo); c.x += rx * lateral; c.z += rz * lateral;
  const pts = [], golpes = [], regalos = {}; let n = 0, fin = null, fuera = 0, tder = 0, tturbo = 0, ultG = -9;
  for (let paso = 0; paso < 120 * 200; paso++) {
    pasoCoche(c, piloto(circuito, c, agr, lateral, estilo), circuito);
    for (const i in c.cogidos) if (regalos[i] === undefined) regalos[i] = c.tiempo;
    if (c.golpe > 0.3 && c.tiempo - ultG > 0.6) { ultG = c.tiempo; golpes.push(c.tiempo); }   // instantes de golpe (mismo criterio que el contador HITS del juego)
    if (c.fuera) fuera++; if (c.derrapando) tder++; if (c.turbo > 0) tturbo++;
    if (n++ % 6 === 0) pts.push([c.x, c.y, c.z, c.rumbo, c.derrapando || c.soltura > 0.3 ? 1 : 0, c.turbo > 0 ? 1 : 0, c.kmh, c.aire ? 1 : 0]);
    if (cruzaMeta(c, circuito)) { fin = c.tiempo; break; }
  }
  return { pts, tiempo: fin, fuera: fuera / 120, derrape: tder / 120, turbo: tturbo / 120, golpes, regalos };
}

// Piloto "natural" (vídeos promo): volante suave con límite de velocidad de giro, freno de mano solo en curvas cerradas
// (entra antes de la curva, aguanta medio segundo y suelta) y contravolante hacia donde va el coche. Misma física.
function pilotoNatural(circuito, c, agr, off) {
  const st = c._pn || (c._pn = { g: 0, mano: 0, enfria: 0, ...(c._pnOpt || {}) }); const dt = 1 / 120;
  const pts = circuito.pts, base = Math.max(1, Math.min(pts.length - 2, Math.round(c.s / circuito.paso) + 1));
  const vis = Math.min(pts.length - 1, base + Math.round((9 + c.kmh * 0.24) / circuito.paso)), tp = pts[vis];
  const tx = tp.x + Math.cos(tp.rumbo) * off, tz = tp.z - Math.sin(tp.rumbo) * off;
  const vel = Math.hypot(c.vx, c.vz), rumboV = vel > 3 ? Math.atan2(c.vx, c.vz) : c.rumbo;
  const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const ang = Math.atan2(tx - c.x, tz - c.z), dObj = norm(ang - c.rumbo), dVel = norm(ang - rumboV);
  const dif = st.mano > 0 || c.soltura > 0.2 ? dVel * 0.55 + dObj * 0.45 : dObj;
  const giroDes = Math.max(-1, Math.min(1, dif * 2.1 * (0.6 + c.kmh / 130)));
  const tasa = 3.4 * dt; st.g += Math.max(-tasa, Math.min(tasa, (giroDes - st.g) * 0.16)); const giro = st.g;
  let kmax = 0, kmed = 0;
  for (let j = base; j < Math.min(pts.length, base + Math.round(130 / circuito.paso)); j += 2) { const k = Math.abs(pts[j].k); kmax = Math.max(kmax, k); const dj = (j - base) * circuito.paso; if (dj > 12 && dj < 60) kmed = Math.max(kmed, k); }
  const vObj = Math.min(TUNE.vmax * 1.3, Math.sqrt(20 * agr / Math.max(kmax, 0.0008)));
  const e = { gas: c.vf < vObj ? 1 : 0, freno: c.vf > vObj + 6 ? Math.min(0.8, (c.vf - vObj) / 12) : 0, giro, mano: false, boost: false };
  if (st.enfria > 0) st.enfria -= dt;
  if (st.mano > 0) { e.mano = true; e.gas = 1; e.freno = 0; st.mano -= dt; if (st.mano <= 0) st.enfria = 0.9; }
  else if (st.enfria <= 0 && kmed > (st.umbral ?? 1 / 52) && c.vf > 22 && Math.abs(dObj) > 0.05) { st.mano = (st.hold ?? 0.35) + Math.min(0.35, kmed * 14); e.mano = true; e.gas = 1; e.freno = 0; }
  if (c.nitro > 0.25 && kmax < 1 / 80) e.boost = true; if (c.nitro > 0.9) e.boost = true;
  return e;
}
