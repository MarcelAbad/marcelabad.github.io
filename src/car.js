// Física arcade del coche. Pura y determinista (paso fijo), sin three.js.
import { atan2, cos, exp, hypot, pow, sin, tan } from './det.js';
import { ANCHO, SUPERFICIES, alturaPeralte } from './track.js';

export const DT = 1 / 120;
// Parámetros ajustables en directo (panel TUNE del juego)
export const TUNE_DEF = { vmax: 46, accel: 13, freno: 36, volante: 0.5, agarre: 1, manoGiro: 1.85, manoTope: 2.25, manoFreno: 1.6, perdida: 0.02, carga: 0.9, nitroDur: 2.6, turboAccel: 16, minDerrape: 2.5 };
export const TUNE = { ...TUNE_DEF };
export const VMAX = 46;
const L = 2.6;                   // distancia entre ejes
const RAD_COCHE = 1.0;

export function nuevoCoche(circuito) {
  const p = circuito.pts[1];
  return {
    x: p.x, z: p.z, y: p.y, rumbo: p.rumbo, vx: 0, vz: 0, omega: 0, volante: 0,
    pista: 1, s: 0, lat: 0, cp: 0, fuera: false, derrape: 0, cabeceo: 0, alabeo: 0, soltura: 0, manoPrev: false,
    kmh: 0, vy: 0, aire: false, tAire: 0, aterrizaje: 0, gPrev: null, golpe: 0, vf: 0, vl: 0, tiempo: 0, bloqueado: true, cogidos: {}, nRegalos: 0, nitro: 0, turbo: 0, derrapando: false, pad: 0, camp: 0, campM: 0, secreto: 0, enPeralte: false, radio: RAD_COCHE * (circuito.regla?.escala ?? 1),
    cayendo: 0, vuelve: null, castigo: 0, fondo: null, hundidos: 0, mojado: false   // sin esto, reiniciar a media caída arrastraba la caída a la salida
  };
}

// oleaje: cuánto sube o baja la línea del agua en la orilla (la misma fórmula dibuja el mar en world.js)
export const olaEn = (t, s) => 1.4 * sin(t * 1.6 + s * 0.07) + 0.35 * sin(t * 2.9 + s * 0.19);
// entrada: { gas:0..1, freno:0..1, giro:-1..1 (izq -, der +), mano:bool }
export function pasoCoche(c, e, circuito, dt = DT) {
  let sup = SUPERFICIES[circuito.superficie];
  const R = circuito.regla || { grip: 1, aLat: 1, accel: 1, vmax: 1, escala: 1 };
  if (R.turboInf && !c.bloqueado) c.nitro = 1;
  const boosting = !R.sinNitro && (!!e.boost || !!R.turboInf) && c.nitro > 0 && !c.bloqueado;   // ENDLESS BOOST: el boost va activado desde que sales
  const enPad = c.pad > 0 && !c.bloqueado;   // turbo del suelo (circuito.turbos): empujón corto que no gasta la barra
  const vmax = TUNE.vmax * R.vmax * (enPad ? 1.45 : boosting ? (R.turboV || 1.3) : 1);
  const fx = sin(c.rumbo), fz = cos(c.rumbo), rx = cos(c.rumbo), rz = -sin(c.rumbo);
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * rx + c.vz * rz;

  const info = circuito.cercano(c.x, c.z, c.pista);
  c.pista = info.i; c.s = info.s; c.lat = info.lat;
  sup = SUPERFICIES[info.p.sup || circuito.superficie];
  const fueraCarretera = Math.abs(info.lat) > (info.p.w || ANCHO) + 1.2;
  c.fuera = fueraCarretera;
  // puertas (checkpoints) obligatorias y en orden: cuentan solo cruzadas por la carretera (no vale rodear el mapa por fuera y reaparecer cerca de meta)
  { const ck = circuito.checks; if (!c.bloqueado && ck && c.cp < ck.length && Math.abs(info.lat) <= (info.p.w || ANCHO) + 14 && c.s >= ck[c.cp] && c.s < ck[c.cp] + 120) c.cp++; }

  if (c.bloqueado) { c.vx = c.vz = 0; c.omega = 0; ajustarAltura(c, circuito, fx, fz, rx, rz); return; }
  c.tiempo += dt;
  if (c.cayendo) {   // se ha salido por fuera del puente: cae al mar y vuelve a la pista con 2 s de castigo
    c.cayendo += dt; c.pad = 0; c.vy -= G * (circuito.gravedad || 1) * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.vx *= 0.99; c.vz *= 0.99; c.cabeceo -= dt * 0.9; c.derrape = 0; c.derrapando = false; c.turbo = 0;
    if (c.y < (c.fondo ?? circuito.aguaY - 0.8) || c.cayendo > 1.6) {
      const p = c.vuelve; c.lat = 0; c.x = p.x; c.z = p.z; c.y = p.y; c.rumbo = p.rumbo; c.vx = c.vz = c.vf = c.vl = c.vy = 0; c.omega = 0; c.cabeceo = 0; c.cayendo = 0; c.tiempo += c.castigo || 2; c.hundidos = (c.hundidos || 0) + 1; c.gPrev = null;
      ajustarAltura(c, circuito, sin(c.rumbo), cos(c.rumbo), cos(c.rumbo), -sin(c.rumbo));
    }
    return;
  }

  // superficie efectiva
  let aLat = sup.aLat * R.aLat * TUNE.agarre, gripLat = sup.gripLat * R.grip, accel = TUNE.accel * sup.accel * R.accel + (boosting ? TUNE.turboAccel : 0) + (enPad ? TUNE.turboAccel * 1.3 : 0), arrastreExtra = 0;
  if (c.aire) { aLat *= 0.1; gripLat *= 0.05; accel *= 0.15; }   // en el aire no hay agarre ni tracción
  if (fueraCarretera) { aLat *= 0.88; gripLat *= 0.88; accel *= 0.93; arrastreExtra = 1.2 + Math.abs(vf) * 0.03; }   // fuera de la carretera se pierde solo un poco (antes se frenaba casi en seco)

  c.enPeralte = !!info.p.pk;
  if (info.p.pk && !c.aire) aLat *= 1 + 0.12 * info.p.pk;   // peralte: la pared sujeta el coche en la curva
  const ag = circuito.agua;
  c.mojado = !!ag && !c.aire && info.s > ag.a && info.s < ag.b && Math.abs(info.lat) < 30;
  if (c.mojado) arrastreExtra += 3 + Math.abs(vf) * 0.2;   // vadear el agua frena un poco

  const pu = circuito.puente;   // fuera del puente no hay suelo: debajo está el mar
  if (pu && !c.aire && info.p.rama === undefined && info.s > pu.a + 3 && info.s < pu.b - 3 && Math.abs(info.lat) > (info.p.w || ANCHO) + 1.7) { c.cayendo = dt; c.vy = 1.5; c.vuelve = { x: info.p.x, y: info.p.y, z: info.p.z, rumbo: info.p.rumbo }; return; }

  // muelle sin vallas (circuito.borde): si te sales del embarcadero, al agua
  if (circuito.borde && !c.aire && info.p.rama === undefined && Math.abs(info.lat) > (info.p.w || ANCHO) + circuito.borde && Math.abs(info.lat) < 60) { c.cayendo = dt; c.vy = 2; c.vuelve = { x: info.p.x, y: info.p.y, z: info.p.z, rumbo: info.p.rumbo }; c.castigo = 2; c.fondo = info.p.y - 5; return; }

  // barrancos: en una pasarela caes si te sales por el borde; en la garganta del río, si tocas suelo antes de la otra orilla.
  // Cuesta 3 s y reapareces antes del obstáculo, parado.
  if (circuito.fosos && !c.aire && info.p.rama === undefined && Math.abs(info.lat) < 95) for (const f of circuito.fosos) {
    if (info.s <= f.a || info.s >= f.b || (f.tipo === 'pasarela' && Math.abs(info.lat) <= (info.p.w || ANCHO) + 0.4)) continue;
    const p = circuito.pts.find((q) => q.s >= f.vuelve);
    c.cayendo = dt; c.vy = 1; c.vuelve = { x: p.x, y: p.y, z: p.z, rumbo: p.rumbo }; c.castigo = 3; c.fondo = info.p.y - f.prof * 0.75; return;
  }

  const lv = circuito.lava;   // río de lava: tocarlo cuesta 3 s y reapareces al otro lado, parado
  if (lv && !c.aire && info.p.rama === undefined && info.s > lv.a && info.s < lv.b && Math.abs(info.lat) < 95) {
    const p = circuito.pts.find((q) => q.s >= lv.b + 3);
    c.x = p.x; c.z = p.z; c.y = p.y; c.rumbo = p.rumbo; c.vx = c.vz = c.vf = c.vl = c.vy = 0; c.omega = 0; c.derrape = 0; c.derrapando = false; c.tiempo += 3; c.hundidos = (c.hundidos || 0) + 1; c.gPrev = null;
    ajustarAltura(c, circuito, sin(c.rumbo), cos(c.rumbo), cos(c.rumbo), -sin(c.rumbo)); return;
  }

  const or = circuito.orilla;   // tramo de playa: arena, orilla que frena y, si el coche entero entra en el agua, vuelta a la pista con 3 s
  if (or && info.s > or.a && info.s < or.b) {
    const dentro = info.lat * or.lado, g = SUPERFICIES.gravel;
    aLat = g.aLat * R.aLat * TUNE.agarre; gripLat = g.gripLat * R.grip;
    const linea = or.agua + olaEn(c.tiempo, info.s);
    if (!c.aire && dentro > linea + 2) {
      c.x = info.p.x; c.z = info.p.z; c.rumbo = info.p.rumbo; c.vx = c.vz = 0; c.omega = 0; c.derrape = 0; c.tiempo += 3; c.hundidos = (c.hundidos || 0) + 1; c.gPrev = null;
      ajustarAltura(c, circuito, sin(c.rumbo), cos(c.rumbo), cos(c.rumbo), -sin(c.rumbo)); return;
    }
    if (!c.aire && dentro > linea - 0.9) { c.mojado = true; arrastreExtra += 4 + Math.abs(vf) * 0.22; }
  }

  // gas / freno / marcha atrás
  let ax = 0;
  if (e.gas > 0) ax += e.gas * accel * Math.max(0, 1 - Math.max(0, vf) / vmax) * (vf < -1 ? 2 : 1);
  if (e.freno > 0 && !R.sinFreno) { if (vf > 0.8) ax -= e.freno * TUNE.freno; else ax -= e.freno * 7 * Math.max(0, 1 + vf / 14); }
  // resistencias
  ax -= Math.sign(vf) * (0.5 + 0.0016 * vf * vf);
  ax -= Math.sign(vf) * arrastreExtra;
  if (e.mano) ax -= Math.sign(vf) * (R.sinFreno ? 11 : TUNE.manoFreno);
  if (Math.abs(vf) < 0.15 && e.gas === 0 && e.freno === 0) vf = 0;

  // volante: menos recorrido a más velocidad, con suavizado
  const vabs = Math.abs(vf);
  const maxVolante = TUNE.volante / (1 + pow(vabs / 18, 2));
  const objetivoV = e.giro * maxVolante;
  c.volante += (objetivoV - c.volante) * Math.min(1, dt * (e.giro === 0 ? 10 : 11));

  // giro del coche: limitado por el agarre lateral (subvirador); con freno de mano, el eje trasero suelta
  let omegaDes = (vf * tan(c.volante)) / L;
  let tope = aLat / Math.max(vabs, 4);
  // "culeo": al tirar del freno de mano la trasera se lanza hacia el lado del giro, y al soltarlo el agarre vuelve poco a poco (el coche sigue deslizando)
  if (e.mano && vabs > 6) {
    if (!c.manoPrev && vabs > 12 && Math.abs(c.volante) > 0.03) c.omega += Math.sign(c.volante) * Math.min(1.1, 0.5 + vabs * 0.02);
    c.soltura = 1;
  } else c.soltura = Math.max(0, c.soltura - dt * 1.8);
  c.manoPrev = !!e.mano;
  if (c.soltura > 0) { gripLat = gripLat + (Math.min(gripLat, 1.5) - gripLat) * c.soltura; if (!e.mano) { omegaDes *= 1 + 0.25 * c.soltura; tope *= 1 + 0.5 * c.soltura; } }
  if (e.mano && vabs > 6) { omegaDes *= TUNE.manoGiro; tope *= TUNE.manoTope; }
  omegaDes = Math.max(-tope, Math.min(tope, omegaDes));
  if (vf < 0) omegaDes = -omegaDes * 0.8;
  // a baja velocidad el coche no gira sobre sí mismo
  omegaDes *= Math.min(1, vabs / 2.2);
  c.omega += (omegaDes - c.omega) * Math.min(1, dt * (e.mano ? 8 : 11 - 5 * c.soltura));
  c.rumbo += c.omega * dt;

  // recomponer velocidad en el nuevo sistema de ejes
  const fx2 = sin(c.rumbo), fz2 = cos(c.rumbo), rx2 = cos(c.rumbo), rz2 = -sin(c.rumbo);
  vf = c.vx * fx2 + c.vz * fz2 + ax * dt;
  vl = c.vx * rx2 + c.vz * rz2;
  // el agarre lateral gira la dirección hacia donde apunta el coche; parte de lo "quitado" se pierde en forma de roce
  const vl0 = vl;
  const quitar = vl * (1 - exp(-gripLat * dt));
  vl -= quitar;
  // el roce lateral gira la velocidad (no la aumenta): se conserva el módulo menos una pérdida por derrapar
  { const sg = vf >= 0 ? 1 : -1, norma2 = (vf * vf + vl0 * vl0), keep = Math.max(0, 1 - TUNE.perdida * Math.abs(vl0) * dt); vf = sg * Math.sqrt(Math.max(0, norma2 * keep * keep - vl * vl)); }
  c.vx = fx2 * vf + rx2 * vl;
  c.vz = fz2 * vf + rz2 * vl;
  c.vf = vf; c.vl = vl;
  c.derrape = Math.abs(vl);
  // derrapar llena la barra de nitro; se gasta cuando tú quieras con el botón BOOST
  const derrapa = c.derrape > TUNE.minDerrape && vf > 11 && !fueraCarretera && !c.aire;
  if (derrapa && !R.regalos) c.nitro = Math.min(1, c.nitro + dt * TUNE.carga * (R.carga || 1) * 0.45 * Math.min(1.4, c.derrape / 5));
  if (R.sinNitro) c.nitro = 0;   // NO BOOST: derrapar no carga nada
  if (boosting) { if (!R.turboInf) c.nitro = Math.max(0, c.nitro - dt / TUNE.nitroDur); c.turbo = 0.2; }
  c.derrapando = derrapa;
  // turbos en el suelo: al pisar las flechas, empujón al instante
  if (circuito.turbos) {
    if (c.pad > 0) { c.pad = Math.max(0, c.pad - dt); c.turbo = Math.max(c.turbo, 0.2); }
    for (const g of circuito.turbos) {
      if (c.aire && !g.semi) continue;
      const dx = c.x - g.x, dz = c.z - g.z; if (dx * dx + dz * dz > (g.semi ? (g.semi + 3) * (g.semi + 3) : 30)) continue;
      const largo = dx * sin(g.rumbo) + dz * cos(g.rumbo), lado = dx * cos(g.rumbo) - dz * sin(g.rumbo);
      if (Math.abs(largo) < 3 && Math.abs(lado) < (g.semi || 1.8 + c.radio * 0.6) && Math.abs(c.y - g.y) < (g.semi ? 9 : 2.5)) {
        if (g.n && !(c.campM & (1 << g.n))) { c.campM |= 1 << g.n; c.camp++; }
        if (c.pad <= 0.9) { const fx3 = sin(c.rumbo), fz3 = cos(c.rumbo); c.vx += fx3 * 7; c.vz += fz3 * 7; c.nPads = (c.nPads || 0) + 1; }
        c.pad = 1.3;
        if (g.secreto) { c.nitro = 1; c.secreto = 1; }
      }
    }
  }
  // regalos: al tocar uno se llena parte del turbo (cada uno solo una vez por carrera)
  if (circuito.regalos) { const alc = 1.6 + c.radio; for (let i = 0; i < circuito.regalos.length; i++) { const g = circuito.regalos[i]; if (c.cogidos[i]) continue; const dx = c.x - g.x, dz = c.z - g.z; if (dx * dx + dz * dz < alc * alc) { c.cogidos[i] = true; c.nRegalos++; c.nitro = Math.min(1, c.nitro + 0.4); } } }
  if (c.turbo > 0 && !boosting) c.turbo = Math.max(0, c.turbo - dt);

  if (circuito.bajada && !c.aire) { const pn = circuito.todos[info.i + 1], p0 = info.p; if (pn && pn.rama === p0.rama) { const a = -((pn.y - p0.y) / p0.ds) * 14; c.vx += sin(p0.rumbo) * a * dt; c.vz += cos(p0.rumbo) * a * dt; } }   // puerto: la pendiente empuja cuesta abajo
  c.x += c.vx * dt;
  c.z += c.vz * dt;

  // colisiones con árboles y rocas
  c.golpe = 0;
  const cols = circuito.colisiones(c.x, c.z, c.radio);
  for (const o of cols) {
    const dx = c.x - o.x, dz = c.z - o.z; const d = Math.sqrt(dx * dx + dz * dz) || 0.001;
    const nx = dx / d, nz = dz / d;
    const pen = c.radio + o.r - d;
    c.x += nx * pen; c.z += nz * pen;
    const vn = c.vx * nx + c.vz * nz;
    if (vn < 0 && o.b) {   // barrera: roza y sigue (casi no frena)
      c.vx -= (1 + 0.05) * vn * nx; c.vz -= (1 + 0.05) * vn * nz;
      c.vx *= 0.992; c.vz *= 0.992;
      c.golpe = Math.max(c.golpe, -vn * 0.4);
    } else if (vn < 0) {
      c.vx -= (1 + 0.15) * vn * nx; c.vz -= (1 + 0.15) * vn * nz;
      c.vx *= 0.72; c.vz *= 0.72;
      const azar = (sin(c.x * 12.9898 + c.z * 78.233) * 43758.5453) % 1; // determinista (sin Math.random)
      c.omega += (azar - 0.5) * Math.min(3, -vn * 0.25);
      c.golpe = Math.max(c.golpe, -vn);
    }
  }
  // puente y rampas: pretiles a los lados (solo en el piso de arriba; por debajo se pasa libre)
  if (info.p.alto > 0.8 && !circuito.borde) { const q = circuito.cercano(c.x, c.z, c.pista), lim = (q.p.w || ANCHO) - 0.6;
    if (q.p.alto && Math.abs(q.lat) > lim) { const sg = Math.sign(q.lat), nx = cos(q.p.rumbo) * sg, nz = -sin(q.p.rumbo) * sg, pen = Math.abs(q.lat) - lim, vn = c.vx * nx + c.vz * nz;
      c.x -= nx * pen; c.z -= nz * pen; if (vn > 0) { c.vx = (c.vx - 1.05 * vn * nx) * 0.992; c.vz = (c.vz - 1.05 * vn * nz) * 0.992; c.golpe = Math.max(c.golpe, vn * 0.4); } } }

  // peralte: la pared empuja hacia dentro (como la gravedad) y en el borde de arriba no se sale
  if (info.p.pk && !c.aire) { const q = circuito.cercano(c.x, c.z, c.pista); if (q.p.pk) { const sg = q.p.pl, nx = cos(q.p.rumbo) * sg, nz = -sin(q.p.rumbo) * sg, w = q.p.w || ANCHO, pend = (alturaPeralte(q.p, q.lat + 0.5 * sg) - alturaPeralte(q.p, q.lat - 0.5 * sg));
    c.vx -= nx * pend * 7 * dt; c.vz -= nz * pend * 7 * dt;
    const pasa = q.lat * sg - (w - 0.4); if (pasa > 0 && pasa < 2.5) {   /* solo el borde: quien viene campo a través por fuera no salta de sitio */ const vn = c.vx * nx + c.vz * nz; c.x -= nx * pasa; c.z -= nz * pasa; if (vn > 0) { c.vx -= 1.05 * vn * nx; c.vz -= 1.05 * vn * nz; } } } }

  // muro invisible: solo en el borde del terreno (el mapa entero se puede recorrer: cada uno puede buscar sus atajos)
  { const m = MARGEN_MURO, k = 0.5;
    if (c.x < circuito.minX + m) { c.x = circuito.minX + m; if (c.vx < 0) c.vx *= -k; }
    else if (c.x > circuito.maxX - m) { c.x = circuito.maxX - m; if (c.vx > 0) c.vx *= -k; }
    if (c.z < circuito.minZ + m) { c.z = circuito.minZ + m; if (c.vz < 0) c.vz *= -k; }
    else if (c.z > circuito.maxZ - m) { c.z = circuito.maxZ - m; if (c.vz > 0) c.vz *= -k; } }
  c.kmh = hypot(c.vx, c.vz) * 3.6;
  ajustarAltura(c, circuito, sin(c.rumbo), cos(c.rumbo), cos(c.rumbo), -sin(c.rumbo));
}

// ¿ha cruzado la línea de meta POR DENTRO del arco? (no vale cortar por el lateral)
export function cruzaMeta(c, circuito) { return c.s >= circuito.largo && Math.abs(c.lat) <= Math.max(ANCHO, circuito.anchoMeta || 0) + 1.4 && c.cp >= (circuito.checks ? circuito.checks.length : 0); }   // hay que haber pasado todas las puertas

const MARGEN_MURO = 6;    // el muro invisible está a 6 m del borde del terreno (el terreno se extiende 160 m más allá de la carretera)
const G = 24;            // gravedad del juego (m/s²): algo más fuerte que la real para saltos cortos y vistosos

function ajustarAltura(c, circuito, fx, fz, rx, rz) {
  const h = (dx, dz) => circuito.alturaSuelo(c.x + fx * dz + rx * dx, c.z + fz * dz + rz * dx, c.pista);
  const hf = h(0, 1.4), hb = h(0, -1.4), hl = h(-0.9, 0), hr = h(0.9, 0);
  const g = (hf + hb + hl + hr) / 4;
  c.aterrizaje = 0;
  const grav = G * (circuito.gravedad || 1);   // la Luna: menos gravedad, saltos enormes
  if (c.gPrev === null || c.bloqueado) { c.gPrev = g; c.vy = 0; c.aire = false; }
  const vSuelo = (g - c.gPrev) / DT; c.gPrev = g;
  let cab, ala;
  if (c.aire) {
    c.vy -= grav * DT; c.y += c.vy * DT; c.tAire += DT;
    if (c.y <= g) {                                  // aterriza
      const imp = -c.vy; c.y = g; c.aire = false; c.vy = 0; c.aterrizaje = imp;
      if (imp > 6) { const k = Math.max(0.82, 1 - (imp - 6) * 0.012); c.vx *= k; c.vz *= k; }
    }
    // en el aire el morro sigue la trayectoria; el alabeo se queda como estaba
    cab = atan2(c.vy, Math.max(6, c.vf || 0)); ala = c.alabeo;
  } else {
    // despegue físico: si el suelo se aleja más rápido de lo que cae el coche con su impulso vertical, el coche vuela
    // (depende de la velocidad y de cuánto cambia el terreno, no del turbo). Se usa el impulso ANTERIOR al borde.
    const vyAntes = c.vy, ybal = c.y + vyAntes * DT - 0.5 * grav * DT * DT;
    if (vyAntes > 1.2 && ybal > g + 0.04 && (c.vf || 0) > 8 && !c.enPeralte) { c.aire = true; c.tAire = 0; c.y = ybal; c.vy = vyAntes - grav * DT; }
    else {
      c.vy += (vSuelo - c.vy) * 0.35; c.vy = Math.max(-20, Math.min(20, c.vy));
      c.y += (g - c.y) * (c.vy > 1 ? 1 : Math.min(1, DT * 30));
    }
    cab = atan2(hf - hb, 2.8); ala = atan2(hr - hl, 1.8);
  }
  c.cabeceo += (cab - c.cabeceo) * Math.min(1, DT * (c.aire ? 6 : 14));
  c.alabeo += (ala - c.alabeo) * Math.min(1, DT * 14);
}

// Piloto automático para pruebas: sigue la línea central mirando adelante
export function pilotoAuto(c, circuito, agresividad = 1) {
  const pts = circuito.pts;
  const base = Math.max(1, Math.min(pts.length - 2, Math.round(c.s / circuito.paso) + 1));
  const vis = Math.min(pts.length - 1, base + Math.round((8 + c.kmh * 0.22) / circuito.paso));
  const t = pts[vis];
  const ang = atan2(t.x - c.x, t.z - c.z);
  let dif = ang - c.rumbo; while (dif > Math.PI) dif -= 2 * Math.PI; while (dif < -Math.PI) dif += 2 * Math.PI;
  const giro = Math.max(-1, Math.min(1, dif * 2.4 * (0.6 + c.kmh / 120)));
  // velocidad objetivo según la curvatura más dura en los próximos metros
  let kmax = 0;
  for (let j = base; j < Math.min(pts.length, base + Math.round(120 / circuito.paso)); j += 2) kmax = Math.max(kmax, Math.abs(pts[j].k));
  const vObj = Math.min(TUNE.vmax, Math.sqrt(18 * agresividad / Math.max(kmax, 0.0008)));
  const gas = c.vf < vObj ? 1 : 0;
  const freno = c.vf > vObj + 3 ? Math.min(1, (c.vf - vObj) / 8) : 0;
  return { gas, freno, giro, mano: false };
}
