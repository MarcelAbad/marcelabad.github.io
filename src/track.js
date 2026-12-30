// Generador del circuito del día. Puro (sin three.js): se usa igual en el navegador y en las pruebas de Node.
// Misma semilla => mismo circuito para todo el mundo.

import { atan2, cos, hypot, pow, sin } from './det.js';
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ruido de valores 2D suave, determinista
function makeNoise(seed) {
  const r = mulberry32(seed ^ 0x9e3779b9);
  const N = 256, perm = new Uint8Array(N), val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  const h = (x, y) => val[perm[(perm[x & 255] + y) & 255]];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
}

export const NOMBRES = ['Snowmelt', 'Pine Hollow', 'Dusty Ridge', 'Red Canyon', 'Foxglove Pass', 'Low Tide Road', 'Ember Valley',
  'Cold Spring', 'Switchback', 'Hawk Hill', 'Mossy Mile', 'Thunder Gap', 'Copper Creek', 'Blue Ridge Run', 'Last Light'];
// nombres que encajan con el paisaje de cada zona
export const NOMBRES_ZONA = {
  'Alpine Forest': ['Frostline Pass', 'Snowpine Run', 'Glacier Hollow', 'Whitepine Ridge', 'Cold Spring', 'Avalanche Alley', 'Icicle Bend', 'Blue Ridge Run'],
  'Pine Valley': ['Pine Hollow', 'Mossy Mile', 'Foxglove Pass', 'Cedar Switchback', 'Green Hollow', 'Birchwood Run', 'Fernbank Road', 'Mistwood Mile'],
  'Highland Moor': ['Heather Ridge', 'Hawk Hill', 'Windswept Moor', 'Thunder Gap', 'Peat Hollow', 'Gorse Run', 'Grey Crag Road', 'Misty Tor'],
  'Red Desert Rim': ['Dusty Ridge', 'Red Canyon', 'Ember Valley', 'Copper Creek', 'Sunbaked Mesa', 'Scorpion Pass', 'Rust Gulch', 'Dry Wash Run'],
  'Coastal Hills': ['Low Tide Road', 'Seagull Switchback', 'Salt Marsh Mile', 'Cliffside Run', 'Driftwood Drive', 'Harbor Hill', 'Last Light', 'Breaker Point']
};
export const ZONAS = ['Alpine Forest', 'Pine Valley', 'Highland Moor', 'Red Desert Rim', 'Coastal Hills'];

export const SUPERFICIES = {
  asphalt: { nombre: 'Asphalt', agarre: 1.0, aLat: 19, gripLat: 9, accel: 1.0 },
  tierra:  { nombre: 'Dirt', agarre: 0.9, aLat: 17, gripLat: 7.5, accel: 0.96 },
  polvo:   { nombre: 'Moon dust', agarre: 0.9, aLat: 17, gripLat: 6.5, accel: 1.0 },
  gravel:  { nombre: 'Gravel',  agarre: 0.78, aLat: 15, gripLat: 5.5, accel: 0.92 }
};

// altura de la pared de un peralte en un punto lateral
export function alturaPeralte(p, lat) { if (!p.pk) return 0; const w = p.w || ANCHO, u = Math.min(1.2, Math.max(0, (lat * p.pl + w * 0.35) / (w * 1.35))); return p.pk * u * u; }
export const ANCHO = 5;      // semianchura de la carretera (10 m en total)
export const CELDA = 4;      // celda de la rejilla de terreno

// semilla de un día: AAAAMMDD. El día nuevo empieza a las 23:00 hora de Madrid (la hora a la que se publican los vídeos del mapa nuevo):
// la semilla es la fecha de Madrid una hora más tarde. Mismo código en navegador y servidor.
let _fmtMadrid = null;
export function semillaDeHoy(d = new Date()) {
  _fmtMadrid = _fmtMadrid || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [y, m, dd] = _fmtMadrid.format(new Date(d.getTime() + 3600000)).split('-').map(Number);
  return y * 10000 + m * 100 + dd;
}
// instante (ms) en que cambia la semilla de hoy (busca el primer cambio en las próximas 26 h)
export function finDelDia(d = new Date()) {
  const s0 = semillaDeHoy(d); let lo = d.getTime(), hi = lo + 26 * 3600000;
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (semillaDeHoy(new Date(mid)) === s0) lo = mid; else hi = mid; }
  return hi;
}

const DENSO_DESDE = 20261224;   // primer día con el bosque cerrado contra los atajos campo a través
export function crearCircuito(semilla, largo = 1600, estilo = {}) {
  estilo = { ...estilo, dia: semilla };   // el día real: al reintentar, generar() recibe otro número
  for (let intento = 0; intento < (estilo.baseLargo ? 600 : 40); intento++) {
    const t = estilo.baseLargo ? generar(semilla, largo, { ...estilo, cola: intento }) : generar(semilla + intento * 7919, largo, estilo);
    if (t) { t.semilla = semilla; t.intentos = intento; return t; }
  }
  throw new Error('no se pudo generar un circuito valido');
}

let t_diag = null;
export function diagAtajos() { return t_diag; }
function generar(semilla, largo, estilo) {
  const RMIN = estilo.rmin ?? 48, RR = estilo.rr ?? 150, RECTA0 = estilo.recta0 ?? 25, RECTAR = estilo.rectar ?? 90, SEP = estilo.sep ?? 38;
  const rnd = mulberry32(semilla);
  const paso = 2;
  const SAL = estilo.salida || 0;   // metros de carretera DESPUÉS de la meta (el coche sigue por asfalto al cruzar)
  const n = Math.floor((largo + SAL) / paso);
  const NM = n - Math.floor(SAL / paso);   // índice de la meta
  const noise = makeNoise(semilla);

  // 1) curvatura objetivo por tramos: rectas y curvas de distinta dureza
  const objetivo = new Float32Array(n);
  const rectaIni = 60 / paso;
  // mapa alargado (estilo.baseLargo): los primeros metros son idénticos al mapa corto (estilo.largoOrig); solo cambia la cola.
  // Una pasada en seco con 'rnd' gasta los mismos números aleatorios que el mapa corto, para que fase1/amp1... (relieve) no cambien.
  const llenar = (rA, nn, obj, nB, conCola) => {
    let i = 0, rndL = rA;
    while (i < nn) {
      let colaIni = false;
      if (conCola && i >= nB && rndL === rA) { rndL = mulberry32(semilla * 31 + (estilo.cola || 0) * 977 + 11); colaIni = !!estilo.rectaCola; }
      let lenRecta = colaIni ? estilo.rectaCola / paso : i === 0 ? rectaIni : ((estilo.rectaLarga && rndL() < estilo.rectaLarga) ? (85 + rndL() * 70) : (RECTA0 + rndL() * RECTAR)) / paso;
      i += Math.floor(lenRecta);
      const horquilla = estilo.horquillas && rndL() < estilo.horquillas;
      const radio = horquilla ? 9 + rndL() * 3 : RMIN + pow(rndL(), 1.4) * RR;            // 48..200 m
      const angulo = horquilla ? 2.3 + rndL() * 0.7 : (0.4 + rndL() * 1.6) * (rndL() < 0.18 ? 1.3 : 1); // rad
      const lenCurva = Math.floor((radio * angulo) / paso);
      const signo = rndL() < 0.5 ? -1 : 1;
      // a veces una "S": curva seguida de la contraria sin recta
      const S = rndL() < 0.3;
      for (let k = 0; k < lenCurva && i + k < nn; k++) obj[i + k] = signo / radio;
      i += lenCurva;
      if (S) {
        const r2 = RMIN + 7 + rndL() * (RR * 0.8), l2 = Math.floor((r2 * (0.3 + rndL() * 1.0)) / paso);
        for (let k = 0; k < l2 && i + k < nn; k++) obj[i + k] = -signo / r2;
        i += l2;
      }
    }
  };
  if (estilo.tramos) {   // circuito dibujado a mano: [metros] = recta, [radio, grados] = curva (grados > 0 gira a un lado, < 0 al otro)
    let i = 0;
    for (const [a, g] of estilo.tramos) { const len = Math.round((g ? a * Math.abs(g) * Math.PI / 180 : a) / paso); for (let q = 0; q < len && i + q < n; q++) objetivo[i + q] = g ? Math.sign(g) / a : 0; i += len; }
  } else if (estilo.baseLargo) { const nOrig = Math.floor(estilo.largoOrig / paso); llenar(rnd, nOrig, new Float32Array(nOrig), nOrig, false); llenar(mulberry32(semilla), n, objetivo, Math.floor(estilo.baseLargo / paso), true); }
  else llenar(rnd, n, objetivo, n, false);

  // 1a) puerto de montaña (estilo.puerto): horquillas cerradas alternas (izq/der) con rectas cortas; la bajada y las barreras se añaden más abajo
  if (estilo.puerto && !estilo.tramos) {
    objetivo.fill(0); const rp = mulberry32(semilla * 17 + 3); let i = Math.floor(70 / paso), sg = rp() < 0.5 ? -1 : 1;
    while (i < NM - (estilo.colaCorta ? 18 : 44)) {
      i += Math.floor((14 + rp() * 46) / paso);
      const q = rp(); let radio, ang;
      if (q < 0.74) { radio = 12 + rp() * 4; ang = 2.85 + rp() * 0.45; } else if (q < 0.92) { radio = 24 + rp() * 10; ang = 0.9 + rp() * 0.8; } else { radio = 40 + rp() * 20; ang = 0.5 + rp() * 0.5; }
      const len = Math.floor(radio * ang / paso); for (let k = 0; k < len && i + k < n; k++) objetivo[i + k] = sg / radio;
      i += len; sg = -sg;
    }
  }

  // 1b) cumbres para saltar: una rampa que sube y cae de golpe, siempre en tramos rectos (generador aparte: no altera el resto del mapa)
  const rs = mulberry32(semilla * 13 + 5), cumbres = [];
  if (estilo.saltos !== 0) {
    const nCum = 2 + Math.floor(rs() * 2);
    for (let intento = 0; intento < 600 && cumbres.length < nCum; intento++) {
      const desde = estilo.saltoDesde ?? 470, j = Math.floor((desde + rs() * (largo - 100 - desde)) / paso);
      let recto = true; for (let q = j - 16; q <= j + 6; q++) if (Math.abs(objetivo[q] || 0) > 0) { recto = false; break; }
      // NORMA: tras el salto (vuelo + aterrizaje, ~110 m) no puede haber curva marcada (radio < 110 m)
      if (recto) for (let q = j + 7; q <= j + 55; q++) if (Math.abs(objetivo[q] || 0) > 1 / 110) { recto = false; break; }
      const sj = j * paso, cercaCheck = [1, 2, 3].some((k) => Math.abs(sj - largo * k / 4) < 55);   // ni en los checkpoints ni justo después
      if (recto && !cercaCheck && cumbres.every((c) => Math.abs(c.j - j) * paso > 130)) cumbres.push({ j, h: 2.6 + rs() * 1.4 });
    }
  }
  if (estilo.vado) {   // salto fijo sobre el vado: tramo recto antes y después, y una sola rampa
    cumbres.length = 0; for (const v of [].concat(estilo.vado)) { const j = Math.floor(v / paso); for (let q = j - 20; q <= j + 40; q++) objetivo[q] = 0; cumbres.push({ j, h: estilo.vadoH || 3.2 }); }   // uno o varios
  }
  // recta de la orilla y recta de meta (para que vallas y gradas no pisen la carretera)
  for (const [a, b] of [estilo.puente && [estilo.puente.a - 15, estilo.puente.b + 15], estilo.orilla && [estilo.orilla.a - 15, estilo.orilla.b + 15], estilo.metaRecta && [largo - estilo.metaRecta, largo + 80]].filter(Boolean)) for (let q = Math.floor(a / paso); q <= Math.ceil(b / paso); q++) if (q < objetivo.length) objetivo[q] = 0;
  const altCumbre = (j) => { let y = 0; for (const c of cumbres) { const d = (j - c.j) * paso; y += d < -26 ? 0 : d < 0 ? c.h * pow((d + 26) / 26, 1.6) : c.h * (1 - pow(Math.min(1, d / 10), 0.75)); } return y; };

  // 2) integrar el rumbo con curvatura suavizada
  const pts = [];
  let x = 0, z = 0, rumbo = 0, k = 0;
  const fase1 = rnd() * 6.28, fase2 = rnd() * 6.28;
  const amp1 = 3 + rnd() * 3, amp2 = 1 + rnd() * 1.5;
  for (let j = 0; j < n; j++) {
    k += (objetivo[j] - k) * Math.min(1, paso / 14);
    rumbo += k * paso;
    x += sin(rumbo) * paso;
    z += cos(rumbo) * paso;
    const s = j * paso;
    const y = (amp1 * (sin(s / 190 + fase1) - sin(fase1)) + amp2 * (sin(s / 110 + fase2) - sin(fase2))) * smooth(0, 60, s) * (estilo.puerto ? 0.15 : estilo.cruce ? 0.12 : 1) + altCumbre(j) - (estilo.bajada || 0) * s;   // bajada: pendiente media (0.1 = 10 %)
    pts.push({ x, z, y, rumbo, k, s, ds: paso });
  }
  // el primer punto debe estar en el origen apuntando a +Z
  pts.unshift({ x: 0, z: 0, y: 0, rumbo: 0, k: 0, s: -paso, ds: paso });
  pts.forEach((p, idx) => { p.s = (idx - 1) * paso; });
  const N = pts.length;

  // paso elevado (estilo.cruce = altura): donde la carretera vuelve a cruzarse, la primera pasada va por arriba y la segunda por debajo
  let cruce = null;
  if (estilo.cruce) {
    let md = 9;
    for (let a = 2; a < N; a++) for (let b = a + 45; b < N; b++) { const d = (pts[a].x - pts[b].x) ** 2 + (pts[a].z - pts[b].z) ** 2; if (d < md) { md = d; cruce = { a: pts[a].s, b: pts[b].s }; } }
    if (!cruce) return null;
    for (const p of pts) { const h = estilo.cruce * smooth(cruce.a - 160, cruce.a - 24, p.s) * (1 - smooth(cruce.a + 24, cruce.b - 24, p.s)); p.y += h; if (h > 0.4) p.alto = h; if (h > 0) p.w = ANCHO - 1.4 * smooth(0, 1.2, h); }
  }

  // barco (estilo.barco): la carretera sube por una rampa a la cubierta y al final cae de golpe al muelle
  if (estilo.barco) { const f = estilo.barco; for (const p of pts) { const e = f.h * smooth(f.a - f.rampa, f.a, p.s) * (1 - smooth(f.b, f.b + 3, p.s)); if (e > 0.02) { p.y += e; if (e > 0.4) p.alto = e; if (p.s > f.a - f.rampa - 2 && p.s <= f.b + 3) p.barco = true; } } }

  // peraltes (estilo.peraltes = [[desde, hasta, altura]]): la curva es un cuenco, el coche sube por la pared de fuera
  if (estilo.peraltes) for (const [a, b, H] of estilo.peraltes) { let k = 0; for (const p of pts) if (p.s > a && p.s < b) k += p.k; const fuera = k > 0 ? -1 : 1;
    for (const p of pts) { const m = smooth(a - 12, a + 12, p.s) * (1 - smooth(b - 12, b + 12, p.s)); if (m > 0.02 && H * m > (p.pk || 0)) { p.pk = H * m; p.pl = fuera; p.w = ANCHO + 4.5 * m; } } }

  // pasarelas sobre barrancos (estilo.fosos, tipo 'pasarela'): la pista se estrecha y el piso cede un poco en el centro
  if (estilo.fosos) for (const f of estilo.fosos) { if (f.tipo !== 'pasarela') continue;
    for (const p of pts) { const m = smooth(f.a - 22, f.a - 2, p.s) * (1 - smooth(f.b + 2, f.b + 22, p.s)); if (m > 0) p.w = ANCHO + (f.w - ANCHO) * m;
      if (p.s > f.a && p.s < f.b) { p.pas = true; p.y -= (f.comba || 0) * sin(Math.PI * (p.s - f.a) / (f.b - f.a)); } } }

  // 3) descartar si se cruza consigo mismo o pasa demasiado cerca
  const minSep = SEP;
  for (let a = 0; a < N; a += 2) {
    for (let b = a + 45; b < N; b += 2) {
      const dx = pts[a].x - pts[b].x, dz = pts[a].z - pts[b].z;
      if (dx * dx + dz * dz < minSep * minSep && !(cruce && Math.abs(pts[a].s - cruce.a) < 40 && Math.abs(pts[b].s - cruce.b) < 40)) return null;
    }
  }

  // 3a) tramos más anchos (estilo.ancho = [[desde, hasta, extra]]): suavizados a la entrada y a la salida
  if (estilo.ancho) for (const p of pts) { let ex = 0; for (const [a, b, e] of estilo.ancho) ex = Math.max(ex, e * smooth(a, a + 30, p.s) * (1 - smooth(b - 30, b, p.s))); if (ex > 0.05) { if (!cruce) p.w = ANCHO + ex; else { const base = p.w || ANCHO; p.w = base + (ANCHO + ex - base) * Math.min(1, ex / 0.5); } } }   // en el paso elevado se parte de la anchura estrecha del puente

  // 3b) atajos: tramos de tierra, estrechos y más cortos que el camino principal
  const ramaPts = [], ramas = [];
  if (estilo.atajos) {
    const CLEAR = estilo.puerto || estilo.ciudad ? 10 : 11, W_ATAJO = estilo.puerto || estilo.ciudad ? 5.4 : 4.6, GMAX = estilo.puerto ? 0.5 : 0.6, KMAX = estilo.puerto ? 1 / 40 : 1 / 27, cand = [], diag = { par: 0, ahorro: 0, curva: 0, hueco: 0 };
    t_diag = diag;
    for (let a = estilo.puerto ? 55 : 12; a < NM - 60; a += 3) {
      for (let b = a + 45; b < Math.min(NM - 12, a + 190); b += 3) {
        const pa = pts[a], pb = pts[b], D = hypot(pb.x - pa.x, pb.z - pa.z), camino = (b - a) * paso;
        if (D < 28 || D > 120 || camino / D < 1.6) continue;
        if (cruce && pts[a].s < cruce.b + 120 && pts[b].s > cruce.a - 40) continue;   // ningún atajo se salta el caracol
        diag.par++;
        // tangentes giradas hacia la cuerda para separarse rápido del camino principal
        const ang = atan2(pb.x - pa.x, pb.z - pa.z);
        const giro = (r) => { let d = ang - r; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return r + Math.max(-GMAX, Math.min(GMAX, d * 0.9)); };
        const r0 = giro(pa.rumbo), r1 = giro(pb.rumbo), T = D * 1.1;
        const m0x = sin(r0) * T, m0z = cos(r0) * T, m1x = sin(r1) * T, m1z = cos(r1) * T;
        const muestras = [];
        let largoR = 0, px = pa.x, pz = pa.z, ok = true;
        const M = Math.max(12, Math.round(D / 2.5));
        for (let q = 0; q <= M; q++) {
          const u = q / M, h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
          const x = h00 * pa.x + h10 * m0x + h01 * pb.x + h11 * m1x, z = h00 * pa.z + h10 * m0z + h01 * pb.z + h11 * m1z;
          if (q) largoR += hypot(x - px, z - pz);
          px = x; pz = z; muestras.push({ x, z });
        }
        if (camino - largoR < 50 || camino - largoR > 160 || camino / largoR < 1.4) continue;
        diag.ahorro++;
        // curvatura máxima razonable (radio mínimo ~14 m) y separación del camino principal
        for (let q = 1; q < M && ok; q++) {
          const a1 = atan2(muestras[q].x - muestras[q - 1].x, muestras[q].z - muestras[q - 1].z), a2 = atan2(muestras[q + 1].x - muestras[q].x, muestras[q + 1].z - muestras[q].z);
          let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          const seg = hypot(muestras[q + 1].x - muestras[q].x, muestras[q + 1].z - muestras[q].z) || 1;
          if (Math.abs(d) / seg > KMAX) ok = false;
        }
        if (ok) diag.curva++;
        for (let q = 0; q <= M && ok; q++) {
          const enLosBordes = q * (largoR / M) < 30 || (M - q) * (largoR / M) < 30;
          if (enLosBordes) continue;
          for (let j = 0; j < N; j += 2) { if (Math.abs(j - a) < 16 || Math.abs(j - b) < 16) continue; const dx = muestras[q].x - pts[j].x, dz = muestras[q].z - pts[j].z; if (dx * dx + dz * dz < CLEAR * CLEAR) { ok = false; break; } }
        }
        if (ok) diag.hueco++;
        if (ok) cand.push({ a, b, largoR, ahorro: camino - largoR, muestras, M, pen: estilo.puerto ? (Math.abs(pts[a].k) + Math.abs(pts[b].k)) * 2400 : 0 });   // en el puerto se prefieren entradas y salidas en tramos casi rectos
      }
    }
    cand.sort((p, q) => Math.abs(p.ahorro - (estilo.puerto ? 70 : 100)) + p.pen - Math.abs(q.ahorro - (estilo.puerto ? 70 : 100)) - q.pen);
    const elegidos = [];
    for (const c of cand) {
      if (elegidos.length >= (estilo.atajos | 0)) break;
      if (elegidos.some(e => !(c.b + 20 < e.a || c.a - 20 > e.b))) continue;
      elegidos.push(c);
    }
    elegidos.sort((p, q) => p.a - q.a);
    elegidos.forEach((c, id) => {
      const pa = pts[c.a], pb = pts[c.b], lista = [];
      let acum = 0;
      for (let q = 0; q <= c.M; q++) {
        if (q) acum += hypot(c.muestras[q].x - c.muestras[q - 1].x, c.muestras[q].z - c.muestras[q - 1].z);
        const u = acum / c.largoR, qn = Math.min(c.M, q + 1), qp = Math.max(0, q - 1);
        const rumbo = atan2(c.muestras[qn].x - c.muestras[qp].x, c.muestras[qn].z - c.muestras[qp].z);
        const e = u * u * (3 - 2 * u);   // altura: suave entre la de A y la de B
        let yq = pa.y + (pb.y - pa.y) * e;
        if (estilo.puerto) {
          const ga = (pts[c.a + 1].y - pa.y) / paso, gb = (pb.y - pts[c.b - 1].y) / paso, L = c.largoR, u2 = u * u, u3 = u2 * u;
          const yH = (2 * u3 - 3 * u2 + 1) * pa.y + (u3 - 2 * u2 + u) * ga * L + (-2 * u3 + 3 * u2) * pb.y + (u3 - u2) * gb * L;
          const yR = (x, z, j0, j1) => { let bj = j0, bd = 1e18; for (let j = Math.max(0, j0); j <= Math.min(pts.length - 2, j1); j++) { const d = (x - pts[j].x) ** 2 + (z - pts[j].z) ** 2; if (d < bd) { bd = d; bj = j; } } const p = pts[bj], p1 = pts[bj + 1], al = (x - p.x) * sin(p.rumbo) + (z - p.z) * cos(p.rumbo); return p.y + (p1.y - p.y) * Math.max(-1, Math.min(1, al / paso)); };   // altura de la carretera principal justo al lado (la más cercana en planta)
          const m0 = 1 - smooth(0, 44, acum), m1 = 1 - smooth(0, 44, L - acum);
          yq = yH + (yR(c.muestras[q].x, c.muestras[q].z, c.a - 6, c.a + 45) - yH) * m0 + (yR(c.muestras[q].x, c.muestras[q].z, c.b - 45, c.b + 6) - yH) * m1;   // junto a la carretera principal la tierra va a su altura (sin escalones donde se solapan)
          // proximidad lateral: allí donde la cinta se acerca a la carretera (el atajo se funde con ella en diagonal y los bordes se solapan) su altura
          // se iguala a la del asfalto; si no, queda una cuña de tierra de hasta 1,3 m sobre la mitad del asfalto y el coche despega al cruzarla.
          // Solo cuenta el tramo de carretera a una altura parecida (el atajo cruza otras horquillas más arriba o más abajo).
          { const x0 = c.muestras[q].x, z0 = c.muestras[q].z; let bj = -1, bd = 1e18;
            for (let j = Math.max(0, c.a - 8); j <= Math.min(pts.length - 2, c.b + 8); j++) {
              if (Math.abs(pts[j].y - yq) > 2.2) continue;   // otra pata de la horquilla, a distinta altura
              const d = hypot(x0 - pts[j].x, z0 - pts[j].z); if (d < bd) { bd = d; bj = j; } }
            if (bj >= 0) { const p = pts[bj], p1 = pts[bj + 1], al = (x0 - p.x) * sin(p.rumbo) + (z0 - p.z) * cos(p.rumbo), yRoad = p.y + (p1.y - p.y) * Math.max(-1, Math.min(1, al / paso));
              const bm = (1 - smooth(ANCHO + 1, ANCHO + W_ATAJO + 5, bd)) * (1 - smooth(1.2, 2.2, Math.abs(yRoad - yq))); yq += (yRoad - yq) * bm; } }   // el peso baja suave con la distancia y con la diferencia de altura
        }   // puerto: sale y llega con la pendiente de la carretera (si no, la tierra queda por encima)
        lista.push({ x: c.muestras[q].x, z: c.muestras[q].z, y: yq, rumbo, k: 0, s: pa.s + u * (pb.s - pa.s), dist: acum, sk: (pb.s - pa.s) / c.largoR, w: W_ATAJO, sup: estilo.ciudad ? 'asphalt' : 'tierra', rama: id, iMain: Math.round(c.a + u * (c.b - c.a)), ds: 2.5 });
      }
      lista.forEach((p, q) => { p.ds = q < lista.length - 1 ? hypot(lista[q + 1].x - p.x, lista[q + 1].z - p.z) : 2.5; });
      ramas.push({ id, a: c.a, b: c.b, sA: pa.s, sB: pb.s, largo: c.largoR, ahorro: c.ahorro, pts: lista });
    });
  }

  // 4) caja y hash espacial
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const margen = 160;
  minX -= margen; maxX += margen; minZ -= margen; maxZ += margen;
  const HC = 20;
  const hash = new Map();
  const clave = (cx, cz) => cx * 73856093 ^ cz * 19349663;
  const todos = pts.slice();
  for (const r of ramas) { r.ini = todos.length; for (const p of r.pts) todos.push(p); for (const p of r.pts) { minX = Math.min(minX, p.x - margen); maxX = Math.max(maxX, p.x + margen); minZ = Math.min(minZ, p.z - margen); maxZ = Math.max(maxZ, p.z + margen); } }
  const nTodos = todos.length;
  todos.forEach((p, idx) => {
    const kk = clave(Math.floor(p.x / HC), Math.floor(p.z / HC));
    let l = hash.get(kk); if (!l) { l = []; hash.set(kk, l); } l.push(idx);
  });

  const t = { cumbres: cumbres.map((c) => ({ s: c.j * paso, h: c.h })), pts, todos, ramas, N, paso, largo: (N - 2) * paso - SAL, semilla, minX, maxX, minZ, maxZ, noise, hash, HC };

  // cercano: punto de la línea central más próximo (con proyección y distancia con signo)
  t.cercano = function (px, pz, pista = -1, ventana = 40) {
    let mejor = -1, md = 1e18;
    const probar = (idx) => {
      const p = todos[idx]; const dx = px - p.x, dz = pz - p.z; const d = dx * dx + dz * dz;
      if (d < md) { md = d; mejor = idx; }
    };
    if (pista >= 0) {
      const base = pista >= N ? todos[Math.min(nTodos - 1, pista)].iMain : pista;
      for (let q = Math.max(0, base - ventana); q <= Math.min(N - 1, base + ventana); q++) probar(q);
      for (let q = N; q < nTodos; q++) probar(q);
      if (mejor < 0 || md > 60 * 60) { mejor = -1; md = 1e18; }
    }
    if (mejor < 0) {
      const cx = Math.floor(px / HC), cz = Math.floor(pz / HC);
      for (let r = 1; r <= 4 && mejor < 0; r++)
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
          const l = hash.get(clave(cx + a, cz + b)); if (l) for (const idx of l) probar(idx);
        }
      if (mejor < 0) { for (let q = 0; q < nTodos; q++) probar(q); }
    }
    const p = todos[mejor];
    // signo: positivo a la derecha de la dirección de marcha
    const rx = cos(p.rumbo), rz = -sin(p.rumbo);
    const lat = (px - p.x) * rx + (pz - p.z) * rz;
    const along = (px - p.x) * sin(p.rumbo) + (pz - p.z) * cos(p.rumbo);
    return { i: mejor, d: Math.sqrt(md), lat, s: p.s + along * (p.sk || 1), p, along };
  };

  // 5) rejilla de alturas del terreno (se mezcla la altura de la carretera con colinas)
  const ancho = Math.ceil((maxX - minX) / CELDA) + 1, alto = Math.ceil((maxZ - minZ) / CELDA) + 1;
  const alt = new Float32Array(ancho * alto);
  const pI = pts[1], pF = pts[N - 1], yIni = pI.y, zIni = pI.z, pendPlano = (pF.y - pI.y) / ((pF.z - pI.z) || 1);
  const colinas = (wx, wz) => 16 * (noise(wx / 210, wz / 210) - 0.35) + 6 * (noise(wx / 60 + 40, wz / 60 + 40) - 0.5);
  const cañon = !!estilo.canon || ZONAS[Math.floor(mulberry32(semilla + 5)() * ZONAS.length)] === 'Red Desert Rim';   // zona de desierto: paredes de cañón escalonadas a los lados
  for (let gz = 0; gz < alto; gz++) {
    for (let gx = 0; gx < ancho; gx++) {
      const wx = minX + gx * CELDA, wz = minZ + gz * CELDA;
      const cx = Math.floor(wx / HC), cz = Math.floor(wz / HC);
      let dmin = 1e18;
      const cand = [];
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const l = hash.get(clave(cx + a, cz + b)); if (!l) continue;
        for (const idx of l) { const p = todos[idx]; const dx = wx - p.x, dz = wz - p.z; const d = dx * dx + dz * dz; if (d < dmin) dmin = d; cand.push([d, p.y - (p.alto || 0)]); }   // el puente no levanta el terreno (cuenta su altura sin elevar)
      }
      let h = colinas(wx, wz);
      if (cand.length) {
        const d0 = Math.sqrt(dmin);
        let sw = 0, sy = 0;
        for (const [d, y] of cand) { if (d < (d0 + 6) * (d0 + 6)) { const w = 1 / (1 + (Math.sqrt(d) - d0)); sw += w; sy += w * y; } }
        const yRoad = sy / sw;
        const w = smooth(ANCHO + 2, 46, d0);
        h = yRoad * (1 - w) + h * w;
        if (cañon) {   // tres terrazas de roca a 20-60 m de la carretera, con la distancia ondulada para que no sea un muro recto
          const de = d0 + 18 * (noise(wx / 80 + 21, wz / 80 + 9) - 0.5);
          h += 9 * smooth(22, 32, de) + 8 * smooth(38, 47, de) + 10 * smooth(54, 63, de);
        }
      }
      if (estilo.puerto) { const mej = new Map(); for (let q = 0; q < todos.length; q++) { const p = todos[q], dx = wx - p.x, dz = wz - p.z, d2 = dx * dx + dz * dz, k = p.rama ?? -1, m = mej.get(k); if (!m || d2 < m.d2) mej.set(k, { d2, q }); }
        let sw2 = 0, sy2 = 0, c0 = { d: 1e9 }; for (const { d2, q } of mej.values()) { const p = todos[q], p1 = todos[q + 1], d = Math.sqrt(d2), al = (wx - p.x) * sin(p.rumbo) + (wz - p.z) * cos(p.rumbo), yq = (p1 && p1.rama === p.rama) ? p.y + (p1.y - p.y) * Math.max(-1, Math.min(1, al / p.ds)) : p.y, ww = 1 / pow(Math.max(d - (p.w || ANCHO), 0) + 1, 4); sw2 += ww; sy2 += ww * yq; if (d < c0.d) c0 = { d }; }
        const yN = sy2 / sw2, w2 = smooth(ANCHO + 2, 60, c0.d), plano = yIni + (wz - zIni) * pendPlano; h = yN * (1 - w2) + (plano + colinas(wx, wz) * 0.9) * w2; }   // la ladera de la montaña: un plano inclinado cuesta abajo a lo largo de la marcha   // montaña: el terreno acompaña a la carretera cuesta abajo
      alt[gz * ancho + gx] = h;
    }
  }
  t.rej = { ancho, alto, alt };
  if (estilo.fosos) {   // el barranco bajo cada pasarela y la garganta del río: el terreno se hunde a lo ancho
    t.fosos = estilo.fosos;
    for (let gz = 0; gz < alto; gz++) for (let gx = 0; gx < ancho; gx++) {
      const c = t.cercano(minX + gx * CELDA, minZ + gz * CELDA);
      if (c.d > 85) continue;
      for (const f of estilo.fosos) { const k = smooth(f.a - 5, f.a + 3, c.s) * (1 - smooth(f.b - 3, f.b + 5, c.s)); if (k > 0) alt[gz * ancho + gx] -= f.prof * k * (1 - smooth(48, 85, c.d)); }
    }
  }
  { let mn = 1e9; for (let i = 0; i < alt.length; i++) if (alt[i] < mn) mn = alt[i]; for (const p of todos) if (p.y < mn) mn = p.y; t.nivelFondo = mn - 1.5; }   // el suelo lejano va SIEMPRE por debajo de todo (antes estaba fijo en -6 y tapaba la carretera en los valles)
  t.alturaTerreno = function (wx, wz) {
    const fx = (wx - minX) / CELDA, fz = (wz - minZ) / CELDA;
    if (fx < 0 || fz < 0 || fx >= ancho - 1 || fz >= alto - 1) return 0;
    const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
    const a = alt[iz * ancho + ix], b = alt[iz * ancho + ix + 1], c = alt[(iz + 1) * ancho + ix], d = alt[(iz + 1) * ancho + ix + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // altura del VÉRTICE de la malla visible del terreno: nunca por encima del perfil de la carretera cercana y hundido 30 cm bajo ella,
  // así el terreno no puede tapar el asfalto (en cumbres y cambios de rasante el promedio de alturas lo subía por encima).
  t.alturaMalla = function (gx, gz) {
    const wx = minX + gx * CELDA, wz = minZ + gz * CELDA, R = ANCHO + 5;
    let y = alt[gz * ancho + gx], dmin = 1e9;
    const cx = Math.floor(wx / HC), cz = Math.floor(wz / HC), mejores = new Map();   // el punto más cercano de CADA tramo (carretera y atajos): en las uniones hay varios
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = hash.get(clave(cx + a, cz + b)); if (!l) continue;
      for (const idx of l) { const p = todos[idx], d = hypot(wx - p.x, wz - p.z); if (d >= R) continue; const k = p.rama ?? -1, m = mejores.get(k); if (!m || d < m.d) mejores.set(k, { idx, d }); }
    }
    for (const { idx, d } of mejores.values()) {
      const p0 = todos[idx], p1 = todos[idx + 1];
      const along = (wx - p0.x) * sin(p0.rumbo) + (wz - p0.z) * cos(p0.rumbo);
      const yr = (p1 && p1.rama === p0.rama) ? p0.y + (p1.y - p0.y) * Math.max(0, Math.min(1, along / p0.ds)) : p0.y;
      y = Math.min(y, yr); if (d < dmin) dmin = d;
    }
    return y - 0.35 * (1 - smooth(ANCHO + 2.2, ANCHO + 5, dmin));
  };
  // altura del suelo para el coche: sobre la carretera sigue su perfil; fuera, el terreno
  // altura de la cinta de tierra de un atajo justo en ese punto (o null si no está sobre ella): la que se ve dibujada
  t.alturaRama = function (wx, wz) {
    let mejor = null;
    for (const r of ramas) {
      const P = r.pts; let bq = -1, bd = 1e18;
      for (let q = 0; q < P.length; q++) { const dx = wx - P[q].x, dz = wz - P[q].z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bq = q; } }
      if (bd > 14 * 14) continue;
      const p = P[bq], al = (wx - p.x) * sin(p.rumbo) + (wz - p.z) * cos(p.rumbo), lat = (wx - p.x) * cos(p.rumbo) - (wz - p.z) * sin(p.rumbo);
      if (Math.abs(lat) > p.w + 0.5) continue;
      if ((bq === P.length - 1 && al > 0) || (bq === 0 && al < 0)) continue;   // pasado el final (o antes del inicio) la cinta ya no existe: no alargar su última altura sobre la carretera (saltaba 1,5 m)
      let y = p.y;
      if (al > 0 && bq < P.length - 1) y = p.y + (P[bq + 1].y - p.y) * Math.min(1, al / p.ds);
      else if (al < 0 && bq > 0) y = p.y + (p.y - P[bq - 1].y) * Math.max(-1, al / P[bq - 1].ds);
      if (mejor === null || y > mejor) mejor = y;
    }
    return mejor === null ? null : mejor + 0.12;
  };
  t.alturaSuelo = function (wx, wz, pista = -1) {
    const yR = ramas.length ? t.alturaRama(wx, wz) : null, y0 = t.alturaSueloBase(wx, wz, pista);
    if (yR === null || yR <= y0) return y0;
    // el atajo corre en paralelo a la carretera (hasta 1,8 m más alto) y sus bordes se solapan: si lo más cercano es el centro de la
    // CARRETERA y se está sobre su asfalto, la tierra de al lado no cuenta (si no, el borde del asfalto "salta" hasta 1,8 m)
    const c = t.cercano(wx, wz, pista);
    if (c.p.rama === undefined && Math.abs(c.lat) <= (c.p.w || ANCHO)) return y0;
    return yR;   // si la tierra se ve por encima de la carretera cercana, el coche va sobre la tierra (no por debajo)
  };
  t.alturaSueloBase = function (wx, wz, pista = -1) {
    const c = t.cercano(wx, wz, pista);
    if (Math.abs(c.lat) < (c.p.w || ANCHO) + (estilo.borde ? estilo.borde + 0.5 : c.p.alto > 0.8 || c.p.pas || c.p.pk ? 3 : 0.5)) {   // en el puente el suelo sigue hasta el pretil (las sondas del coche no caen al vacío)
      const p0 = c.p, p1 = todos[c.i + 1];
      if (!p1 || p1.rama !== p0.rama) return c.along > p0.ds * 0.5 ? Math.max(p0.y + 0.12, t.alturaTerreno(wx, wz)) : p0.y + 0.12;
      const f = Math.max(0, Math.min(1, c.along / p0.ds));
      if (t.puerto && c.along < 0) { const pm = todos[c.i - 1]; if (pm && pm.rama === p0.rama) return pm.y + (p0.y - pm.y) * Math.max(0, 1 + c.along / pm.ds) + 0.12; }   // puerto: con pendiente fuerte, interpolar también hacia atrás (si no, el suelo hace escalones)
      return p0.y + (p1.y - p0.y) * f + 0.12 + (p0.pk ? alturaPeralte(p0, c.lat) + (alturaPeralte(p1, c.lat) - alturaPeralte(p0, c.lat)) * f : 0);
    }
    return t.alturaTerreno(wx, wz);
  };

  // 6) objetos del escenario: árboles, rocas, banderas
  const r2 = mulberry32(semilla * 31 + 7);
  const arboles = [], rocas = [], banderas = [];
  const celda = 9;
  for (let wz = minZ; wz < maxZ; wz += celda) {
    for (let wx = minX; wx < maxX; wx += celda) {
      const px = wx + r2() * celda, pz = wz + r2() * celda;
      const c = t.cercano(px, pz);
      if (c.d < Math.max(ANCHO, c.p.w || 0) + 4.5 || c.d > 230) continue;
      // bosque por zonas: ruido de densidad
      const dens = noise(px / 90 + 11, pz / 90 + 5);
      const cerca = smooth(ANCHO + 4, 60, c.d);
      const prob = (0.25 + 0.75 * dens) * (0.55 + 0.45 * (1 - cerca)) ;
      if (r2() < prob * 0.95) {
        arboles.push({ x: px, z: pz, y: t.alturaTerreno(px, pz), e: 0.8 + r2() * 1.1, r: r2() });
      } else if (r2() < 0.07) {
        rocas.push({ x: px, z: pz, y: t.alturaTerreno(px, pz), e: 0.8 + r2() * 2.2, r: r2() * 6.28 });
      }
    }
  }
  // banderas en el exterior de las curvas cerradas
  let ultima = -100;
  for (let j = 3; j < N - 3; j += 2) {
    const p = pts[j];
    if (Math.abs(p.k) > 1 / 140 && p.s - ultima > 16) {
      const lado = p.k > 0 ? -1 : 1; // exterior de la curva
      const rx = cos(p.rumbo) * lado, rz = -sin(p.rumbo) * lado;
      const bx = p.x + rx * (ANCHO + 2.4), bz = p.z + rz * (ANCHO + 2.4);
      banderas.push({ x: bx, z: bz, y: t.alturaTerreno(bx, bz), rumbo: p.rumbo, lado, color: banderas.length % 2 });
      ultima = p.s;
    }
  }
  // quitar árboles que chocan con banderas o con la carretera
  // la zona de llegada (gradas, podio, público) queda despejada: sin árboles, rocas ni banderas de curva
  const FM = pts[Math.min(pts.length - 1, Math.round(t.largo / paso) + 1)];
  { const rp = []; for (const r of ramas) for (let q = 0; q < r.pts.length; q += 2) rp.push(r.pts[q]); t.enRama = (x, z, r = 16) => { for (const q of rp) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < r * r) return true; } return false; }; }
  t.enMeta = (x, z, margen = 0) => { const dx = x - FM.x, dz = z - FM.z, a = dx * sin(FM.rumbo) + dz * cos(FM.rumbo), l = dx * cos(FM.rumbo) - dz * sin(FM.rumbo); return a > -28 - margen && a < 30 + margen && Math.abs(l) < 34 + margen; };
  // desde Nochebuena de 2026: segundo repaso con más árboles y rocas. Junto a la carretera hay más, y entre dos tramos (donde se podía
  // recortar campo a través) queda un bosque casi cerrado. Los días anteriores no cambian: sus tiempos y fantasmas siguen valiendo.
  if (estilo.dia >= DENSO_DESDE) {
    const r3 = mulberry32(semilla * 131 + 17), CEL = 6, HD = 8, hay = new Map(), k = (x, z) => Math.floor(x / HD) * 73856093 ^ Math.floor(z / HD) * 19349663;
    const apunta = (o) => { const kk = k(o.x, o.z); let l = hay.get(kk); if (!l) hay.set(kk, l = []); l.push(o); };
    const libre = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of hay.get(k(x + a * HD, z + b * HD)) || []) if ((o.x - x) ** 2 + (o.z - z) ** 2 < 17) return false; return true; };
    arboles.forEach(apunta); rocas.forEach(apunta);
    const guia = pts.filter((p, i) => i % 3 === 0);
    for (let wz = minZ; wz < maxZ; wz += CEL) for (let wx = minX; wx < maxX; wx += CEL) {
      const px = wx + r3() * CEL, pz = wz + r3() * CEL, azar = r3(), clase = r3(), tam = r3(), giro = r3();
      const c = t.cercano(px, pz);
      if (c.d < Math.max(ANCHO, c.p.w || 0) + 5 || c.d > 70) continue;
      let d2 = 1e9; for (const q of guia) if (Math.abs(q.s - c.p.s) > 90) { const d = (q.x - px) ** 2 + (q.z - pz) ** 2; if (d < d2) d2 = d; }
      const pasillo = d2 < 60 * 60;   // hueco entre dos partes del circuito
      if (azar > (pasillo ? 0.8 : c.d < 40 ? 0.3 : 0.1) || t.enRama(px, pz, 13) || !libre(px, pz)) continue;
      const o = clase < (pasillo ? 0.3 : 0.15) ? { x: px, z: pz, y: t.alturaTerreno(px, pz), e: 1.1 + tam * 1.7, r: giro * 6.28 } : { x: px, z: pz, y: t.alturaTerreno(px, pz), e: 0.8 + tam * 1.1, r: giro };
      (clase < (pasillo ? 0.3 : 0.15) ? rocas : arboles).push(o); apunta(o);
    }
  }
  if (estilo.orilla) {   // tramo de playa: el coche va por la arena con el mar a un lado (lado = el mismo por el que se ve el mar)
    const via = t.pts, hx = via[via.length - 1].x - via[0].x, hz = via[via.length - 1].z - via[0].z, p = via.find((q) => q.s >= (estilo.orilla.a + estilo.orilla.b) / 2);
    t.orilla = { a: estilo.orilla.a, b: estilo.orilla.b, lado: cos(p.rumbo) * hz - sin(p.rumbo) * -hx >= 0 ? 1 : -1, agua: ANCHO + 0.8 };
  }
  const enOrilla = (x, z) => !!t.orilla && via0.some((p) => { const dx = x - p.x, dz = z - p.z, lat = (dx * cos(p.rumbo) - dz * sin(p.rumbo)) * t.orilla.lado, lon = dx * sin(p.rumbo) + dz * cos(p.rumbo); return Math.abs(lon) < 4 && lat > 0 && lat < 50; });
  const via0 = t.orilla ? t.pts.filter((p) => p.s >= t.orilla.a - 12 && p.s <= t.orilla.b + 12) : [];
  t.puente = estilo.puente || null;
  t.aguaY = Math.min(...t.pts.map((p) => p.y || 0)) - 1.4;   // nivel del mar (el mismo que dibuja world.js)
  const viaR = estilo.vado && (estilo.puente || estilo.lava) ? t.pts.filter((p) => p.s >= estilo.vado - 4 && p.s <= estilo.vado + 28) : [];   // por el cauce del río no hay árboles ni rocas
  const enCauce = (x, z) => viaR.some((p) => { const dx = x - p.x, dz = z - p.z, lat = dx * cos(p.rumbo) - dz * sin(p.rumbo), lon = dx * sin(p.rumbo) + dz * cos(p.rumbo); return Math.abs(lon) < 9 && Math.abs(lat) < 95; });
  const viaP = t.puente ? t.pts.filter((p) => p.s >= t.puente.a - 8 && p.s <= t.puente.b + 8) : [];
  const enPuente = (x, z) => viaP.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 42 * 42);
  const enFoso = (o) => { if (!estilo.fosos) return false; const c = t.cercano(o.x, o.z); return c.d < 70 && estilo.fosos.some((f) => c.s > f.a - 5 && c.s < f.b + 5); };
  { const fuera = (o) => !enFoso(o) && !enCauce(o.x, o.z) && !enPuente(o.x, o.z) && !enOrilla(o.x, o.z) && !t.enMeta(o.x, o.z) && !(estilo.puerto && t.enRama(o.x, o.z, 18)); const A = arboles.filter(fuera), R = rocas.filter(fuera), B = banderas.filter(fuera); arboles.length = 0; arboles.push(...A); rocas.length = 0; rocas.push(...R); banderas.length = 0; banderas.push(...B); }
  if (estilo.sinArboles) arboles.length = banderas.length = 0;
  if (estilo.ciudad) arboles.length = rocas.length = banderas.length = 0;   // en la ciudad no hay bosque: los muros son el guardarraíl
  t.arboles = arboles; t.rocas = rocas; t.banderas = banderas;

  // hash de colisión de árboles y rocas
  const HC2 = 12, hc = new Map();
  const ck = (cx, cz) => cx * 92837111 ^ cz * 689287499;
  const addC = (o, rad, b) => {
    const kk = ck(Math.floor(o.x / HC2), Math.floor(o.z / HC2));
    let l = hc.get(kk); if (!l) { l = []; hc.set(kk, l); } l.push({ x: o.x, z: o.z, r: rad, b });
  };
  arboles.forEach(o => addC(o, 0.55 + 0.25 * o.e));
  rocas.forEach(o => addC(o, 0.9 * o.e));
  if (t.puente) for (const p of viaP) if (p.s >= t.puente.a && p.s <= t.puente.b) for (const l of [-(ANCHO + 1.6), ANCHO + 1.6]) addC({ x: p.x + cos(p.rumbo) * l, z: p.z - sin(p.rumbo) * l }, 0.5, 1);   // barandillas
  if (estilo.fosos) for (const f of estilo.fosos) { if (f.tipo !== 'pasarela') continue;
    for (const [s0, s1] of [[f.a - 24, f.a + 3], [f.b - 3, f.b + 24]]) for (let s = s0; s <= s1; s += 0.8) {
      const i = t.pts.findIndex((p) => p.s >= s), a = t.pts[i - 1], p = t.pts[i], u = (s - a.s) / (p.s - a.s || 1), of = (p.w || ANCHO) + 1.3;
      for (const l of [-of, of]) addC({ x: a.x + (p.x - a.x) * u + cos(p.rumbo) * l, z: a.z + (p.z - a.z) * u - sin(p.rumbo) * l }, 0.5, 1); } }
  // contenedores atravesados en la pista (estilo.bloques = [[s, lateral]]) y paredes del túnel (estilo.muros = [[desde, hasta]])
  t.bloques = [];
  if (estilo.bloques) for (const [s, l] of estilo.bloques) { const p = pts.find((q) => q.s >= s), fx = sin(p.rumbo), fz = cos(p.rumbo), x = p.x + cos(p.rumbo) * l, z = p.z - sin(p.rumbo) * l; t.bloques.push({ x, z, y: p.y, rumbo: p.rumbo });
    for (let d = -2.6; d <= 2.6; d += 1.3) addC({ x: x + fx * d, z: z + fz * d }, 1.1, 1); }
  if (estilo.muros) for (const [a, b] of estilo.muros) for (const p of pts) if (p.s >= a && p.s <= b) { const o = (p.w || ANCHO) + 2.6; for (const l of [-o, o]) for (const d of [0, 1]) addC({ x: p.x + cos(p.rumbo) * l + sin(p.rumbo) * d, z: p.z - sin(p.rumbo) * l + cos(p.rumbo) * d }, 0.6, 1); }
  t.pedruscos = [];
  if (estilo.peraltes && estilo.pedruscos) for (const [a, b] of estilo.peraltes) { let s = a + 22;
    for (; s < b - 14; s += 2.6) { const p = pts.find((q) => q.s >= s); if (!p.pl) continue;
      for (const d of [1.6, 4.4, 7.2]) { const l = -p.pl * d, o = { x: p.x + cos(p.rumbo) * l, z: p.z - sin(p.rumbo) * l, y: p.y, fila: d }; t.pedruscos.push(o); if (d < 2) addC({ x: o.x, z: o.z }, 1.3, 1); } } }
  // contenedor secreto (estilo.secreto = [s, lateral]): hueco, se atraviesa por dentro
  if (estilo.secreto) { const [s, l] = estilo.secreto, p = pts.find((q) => q.s >= s), fx = sin(p.rumbo), fz = cos(p.rumbo), rx = cos(p.rumbo), rz = -sin(p.rumbo), x = p.x + rx * l, z = p.z + rz * l;
    t.secreto = { x, z, y: p.y, rumbo: p.rumbo, s: p.s };
    for (const w of [-2.15, 2.15]) for (let d = -4; d <= 4; d += 0.8) addC({ x: x + rx * w + fx * d, z: z + rz * w + fz * d }, 0.35, 1); }
  t.colisiones = function (px, pz, rad) {
    const out = [];
    const cx = Math.floor(px / HC2), cz = Math.floor(pz / HC2);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = hc.get(ck(cx + a, cz + b)); if (!l) continue;
      for (const o of l) { const dx = px - o.x, dz = pz - o.z, rr = rad + o.r; if (dx * dx + dz * dz < rr * rr) out.push(o); }
    }
    return out;
  };

  t.anchoMeta = (pts.find((p) => p.s >= t.largo) || pts[N - 1]).w || ANCHO;   // la meta ocupa toda la carretera, también en las anchas
  t.cruce = cruce; t.zona = estilo.zona || ZONAS[Math.floor(mulberry32(semilla + 5)() * ZONAS.length)];
  t.bajada = estilo.bajada || 0; t.puerto = !!estilo.puerto;
  // barreras (estilo.barreras): guardarraíl continuo a ambos lados, hecho de círculos de colisión (como árboles y rocas) + polilíneas para dibujarlo
  t.barreraLineas = [];
  if (estilo.barreras || estilo.protecciones) {   // protecciones: solo por fuera de las curvas cerradas
    const OFF = ANCHO + 1.9, RAD = 0.9, sMax = t.largo + SAL;
    const rp = []; for (const r of ramas) for (let q = 0; q < r.pts.length; q += 2) rp.push(r.pts[q]);   // los atajos abren hueco en la barrera
    const boca = estilo.ciudad ? 42 : 144, enRama = (x, z) => { for (const q of rp) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < boca) return true; } return false; };
    const offP = (p) => Math.max(ANCHO, p.w || 0) + 1.9;
    if (estilo.barreras) { const p0 = pts[1], fx = sin(p0.rumbo), fz = cos(p0.rumbo), rx = cos(p0.rumbo), rz = -sin(p0.rumbo);   // por detrás de la salida: laterales y un fondo, para que nadie salga marcha atrás
      for (let d = 0.5; d <= 14; d += 0.9) for (const sg of [-1, 1]) addC({ x: p0.x - fx * d + rx * sg * OFF, z: p0.z - fz * d + rz * sg * OFF }, RAD, 1);
      for (let u = -OFF; u <= OFF; u += 0.9) addC({ x: p0.x - fx * 14 + rx * u, z: p0.z - fz * 14 + rz * u }, RAD, 1); }
    // ciudad con paso elevado: arriba ya hay pretil propio y abajo el muro no puede atravesar la otra calzada
    const otraCalzada = (x, z, s) => !!estilo.ciudad && pts.some((q) => Math.abs(q.s - s) > 40 && (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (Math.max(ANCHO, q.w || 0) + 1.2) ** 2);
    for (const sg of [-1, 1]) {
      let linea = []; let prev = null;
      for (let j = 1; j < N - 1; j++) {
        const p = pts[j], q = pts[j + 1]; if (p.s < 0 || p.s > sMax) { prev = null; continue; }
        const oA = offP(p), oB = offP(q), A = { x: p.x + cos(p.rumbo) * sg * oA, z: p.z - sin(p.rumbo) * sg * oA }, B = { x: q.x + cos(q.rumbo) * sg * oB, z: q.z - sin(q.rumbo) * sg * oB };
        if (enRama(A.x, A.z)) { prev = null; continue; }
        if (estilo.ciudad && ((estilo.fosos && estilo.fosos.some((f) => p.s > f.a - 2 && p.s < f.b)) || (p.alto || 0) > 0.8 || otraCalzada(A.x, A.z, p.s))) { prev = null; if (linea.length) { t.barreraLineas.push(linea); linea = []; } continue; }
        if (!estilo.barreras) { let dr = pts[Math.min(N - 1, j + 6)].rumbo - pts[Math.max(0, j - 6)].rumbo; dr = atan2(sin(dr), cos(dr)); if (Math.abs(dr) < 0.55 || Math.sign(dr) === sg) { prev = null; continue; } }
        const dd = hypot(B.x - A.x, B.z - A.z), nn = Math.max(1, Math.ceil(dd / 1.0));
        for (let u = 0; u < nn; u++) {
          const f = u / nn, x = A.x + (B.x - A.x) * f, z = A.z + (B.z - A.z) * f;
          if (!prev || hypot(x - prev.x, z - prev.z) >= 0.8) { if (!enRama(x, z)) addC({ x, z }, RAD, 1); prev = { x, z }; }
        }
        linea.push([A.x, p.y, A.z]);
      }
      t.barreraLineas.push(linea);
    }
    // ciudad: los callejones de atajo también van entre muros (abiertos donde se juntan con la calle)
    if (estilo.ciudad) for (const r of ramas) for (const sg of [-1, 1]) {
      let linea = [];
      for (let j = 0; j < r.pts.length - 1; j++) {
        const p = r.pts[j], q = r.pts[j + 1], o = p.w + 1.6, A = { x: p.x + cos(p.rumbo) * sg * o, z: p.z - sin(p.rumbo) * sg * o }, B = { x: q.x + cos(q.rumbo) * sg * o, z: q.z - sin(q.rumbo) * sg * o };
        if (pts.some((m) => (m.x - A.x) * (m.x - A.x) + (m.z - A.z) * (m.z - A.z) < (ANCHO + 1.4) * (ANCHO + 1.4))) { if (linea.length) { t.barreraLineas.push(linea); linea = []; } continue; }
        const nn = Math.max(1, Math.ceil(hypot(B.x - A.x, B.z - A.z)));
        for (let u = 0; u < nn; u++) addC({ x: A.x + (B.x - A.x) * u / nn, z: A.z + (B.z - A.z) * u / nn }, RAD, 1);
        linea.push([A.x, p.y, A.z]);
      }
      if (linea.length) t.barreraLineas.push(linea);
    }
  }
  const lista = NOMBRES_ZONA[t.zona] || NOMBRES;
  t.nombre = estilo.nombre || lista[Math.floor(mulberry32(semilla + 3)() * lista.length)];   // el nombre encaja con el paisaje
  t.superficie = mulberry32(semilla + 9)() < 0.35 ? 'gravel' : 'asphalt';
  return t;
}
