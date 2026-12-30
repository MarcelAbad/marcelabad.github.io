// Coupé R34: carrocería generada a partir de un plano de cuatro vistas (lado, planta, morro y zaga).
// Las medidas están en píxeles del plano: z = (421 - x) / 179 (delante positivo), altura = (257 - y) / 179.
// La geometría se calcula una sola vez y se reutiliza (solo cambian los materiales).
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa } from './relieve.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 179, Z = (px) => (421 - px) / S, Y = (py) => (257 - py) / S + 0.055;

// interpolación suave sin rebotes (Hermite monótona) sobre puntos [x, y] con x creciente
function curva(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return pts[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + pts[i + 1][1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2);
  };
}
// ---- líneas del plano (en píxeles, x de delante hacia atrás) ----
const ancho = curva([[16, 118], [20, 136], [28, 149], [40, 155], [55, 158], [75, 160], [99, 162], [135, 165], [180, 166], [235, 160], [300, 159], [430, 159], [531, 160], [598, 167], [662, 167], [715, 164], [767, 163], [799, 161], [815, 159], [826, 154], [831, 142]]);   // media anchura (planta)
const hombro = curva([[16, 152], [24, 141], [45, 127], [80, 118], [130, 107], [180, 99], [240, 93], [290, 90], [420, 87], [530, 82], [610, 77], [722, 73], [790, 73], [815, 79], [831, 98]]);                       // arista superior del costado
const centro = curva([[16, 150], [22, 136], [35, 123], [55, 114], [80, 107], [125, 97], [170, 89], [215, 83], [262, 81], [290, 88], [420, 90], [610, 80], [700, 72], [722, 69], [800, 68], [815, 73], [826, 90], [831, 104]]); // capó, base del habitáculo y maletero
const bajo = curva([[16, 222], [30, 228], [100, 229], [260, 228], [300, 227], [560, 225], [760, 222], [790, 214], [815, 205], [831, 190]]);                                                                        // borde inferior
const RUEDAS = [{ x: 180, y: 195, r: 73 }, { x: 662, y: 195, r: 73 }];
// habitáculo
const techo = curva([[255, 84], [300, 60], [340, 37], [368, 21], [384, 14], [420, 10], [480, 9], [540, 11], [575, 16], [594, 23], [640, 40], [700, 62], [712, 70], [728, 72]]);
const anchoBase = curva([[255, 134], [290, 141], [340, 143], [470, 143], [600, 138], [680, 128], [728, 118]]);
const anchoTecho = curva([[255, 130], [300, 119], [375, 110], [430, 108], [520, 107], [590, 104], [660, 113], [728, 116]]);
const AW = 1 / 179;   // px de planta -> metros

// punto de una Catmull-Rom sobre una lista de puntos [x, y]
function perfil(P, sub, rectos = 0) {   // los primeros tramos (bajos y paso de rueda) van rectos: con curva se desbordaban hacia arriba
  const out = [];
  rectos = Math.min(rectos, P.length - 1);
  for (let i = 0; i < rectos; i++) for (let k = 0; k < sub; k++) out.push([0, 1].map((j) => P[i][j] + (P[i + 1][j] - P[i][j]) * k / sub));
  for (let i = rectos; i < P.length - 1; i++) {
    const a = P[Math.max(rectos, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3)));
    }
  }
  out.push(P[P.length - 1]); return out;
}
// une anillos (media sección reflejada) en una malla cerrada
function tubo(anillos) {
  const pos = [], idx = [], m = anillos[0].length;
  for (const a of anillos) for (const p of a) pos.push(...p);
  for (let k = 0; k < anillos.length - 1; k++) for (let e = 0; e < m; e++) { const e2 = (e + 1) % m, a = k * m + e, b = k * m + e2, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
  const tapa = (k, inv) => { let y = 0; for (let e = 0; e < m; e++) y += pos[(k * m + e) * 3 + 1]; const ci = pos.length / 3; pos.push(0, y / m, anillos[k][0][2]); for (let e = 0; e < m; e++) { const e2 = (e + 1) % m; inv ? idx.push(ci, k * m + e2, k * m + e) : idx.push(ci, k * m + e, k * m + e2); } };
  tapa(0, true); tapa(anillos.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }   // caras hacia fuera
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const espejo = (media, z, dz) => { const a = media.map(([x, y]) => [x, y, z + (dz ? dz(x) : 0)]); for (let i = media.length - 2; i > 0; i--) { const [x, y] = media[i]; a.push([-x, y, z + (dz ? dz(x) : 0)]); } return a; };

// media sección de la carrocería en la estación x (px)
function seccion(x) {
  const w = ancho(x) * AW, ys = Y(hombro(x)), yc = Y(centro(x)), base = Y(bajo(x));
  let yb = base, paso = 0;   // paso de rueda: el borde inferior sigue el arco
  for (const r of RUEDAS) { const dx = x - r.x; if (Math.abs(dx) < r.r) { const a = Y(r.y) + Math.sqrt(r.r * r.r - dx * dx) / S; if (a > yb) { yb = a; paso = 1; } } }
  let labio = 0; for (const r of RUEDAS) { const d = Math.abs(Math.hypot(x - r.x, 0) - 0); if (d < r.r + 16) labio = Math.max(labio, 0.05 * (1 - Math.max(0, d - r.r * 0.6) / (r.r * 0.4 + 16))); }   // aleta abombada sobre la rueda
  const h = ys - yb, y1 = yb + h * 0.1, y2 = yb + h * 0.5, y3 = yb + h * 0.74, dentro = paso ? Math.min(w - 0.3, 0.58) : w * 0.82;
  const lomo = ys + (yc - ys) * 0.5 + 0.014;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.975 + labio * 0.8, yb], [w * 0.995 + labio, y1], [w * 0.975 + labio * 0.7, y2], [w + labio * 0.45, y3],
    [w * 0.99 + labio * 0.15, ys - 0.035], [w * 0.95, ys + 0.008], [w * 0.8, ys + (yc - ys) * 0.3 + 0.008], [w * 0.56, lomo + 0.008], [w * 0.49, lomo - 0.006], [w * 0.28, yc - 0.006], [0, yc]
  ];
}
// media sección del habitáculo
function cabina(x) {
  const yr = Y(techo(x)), yb = Y(centro(x)) - 0.05, wb = anchoBase(x) * AW, wt = anchoTecho(x) * AW, h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.34), mez = (a, b) => a + (b - a) * k;   // donde casi no hay altura, el perfil se aplana
  return [
    [0, yb], [wb + 0.012, yb], [mez(wb, wb - (wb - wt) * 0.3), yb + h * 0.32], [mez(wb * 0.95, wt + 0.045), yb + h * 0.76],
    [mez(wb * 0.88, wt + 0.022), yr - h * 0.085], [mez(wb * 0.78, wt - 0.035), yr - h * 0.018], [wt * 0.5, yr - h * 0.003], [0, yr]
  ];
}
const comba = (x, px) => {   // el parabrisas y la luneta son curvos vistos desde arriba
  const u = Math.min(1, Math.abs(x) / 0.8), f = Math.max(0, (330 - px) / 75), t = Math.max(0, (px - 600) / 128);
  return 0.13 * (0.55 - u * u) * Math.min(1, f) - 0.07 * (0.55 - u * u) * Math.min(1, t);
};

let CACHE = null;
function construir() {
  const xs = []; for (let x = 16; x < 831; x += 7) xs.push(x);
  for (const r of RUEDAS) for (const e of [-1, 1]) for (const d of [-1.5, 0.4, 3, 8]) xs.push(r.x + e * (r.r - d));
  xs.push(19, 24, 828, 831); xs.sort((a, b) => a - b);
  const chapa = tubo(xs.map((x) => espejo(perfil(seccion(x), 2, 99), Z(x))));
  const xc = []; for (let x = 255; x < 728; x += 10) xc.push(x); xc.push(728);
  const cab = tubo(xc.map((x) => espejo(perfil(cabina(x), 3, 99), Z(x), (w) => comba(w, x))));

  // ---- piezas pegadas: contorno 2D proyectado sobre la chapa ----
  // rejilla 2D por vista: proyectar un punto es mirar solo los pocos triángulos de su casilla (mucho más rápido que un rayo contra todo)
  const tris = [];
  for (const g of [chapa, cab]) { const p = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) tris.push([0, 1, 2].map((k) => [p[ix[i + k] * 3], p[ix[i + k] * 3 + 1], p[ix[i + k] * 3 + 2]])); }
  const C = 0.1;
  const vistaDe = (ea, eb, ed, s, caras = tris) => {
    let cubos = null;
    const montar = () => { cubos = new Map(); for (const t of caras) { const as = t.map((v) => v[ea]), bs = t.map((v) => v[eb]); for (let i = Math.floor(Math.min(...as) / C); i <= Math.floor(Math.max(...as) / C); i++) for (let j = Math.floor(Math.min(...bs) / C); j <= Math.floor(Math.max(...bs) / C); j++) { const k = i * 1000 + j; (cubos.get(k) || cubos.set(k, []).get(k)).push(t); } } };
    const n = [0, 0, 0]; n[ed] = s;
    return { n, punto: (a, b) => {
      if (!cubos) montar();
      let mejor = -1e9;
      for (const [p, q, r] of cubos.get(Math.floor(a / C) * 1000 + Math.floor(b / C)) || []) {
        const det = (q[eb] - r[eb]) * (p[ea] - r[ea]) + (r[ea] - q[ea]) * (p[eb] - r[eb]); if (Math.abs(det) < 1e-12) continue;
        const u = ((q[eb] - r[eb]) * (a - r[ea]) + (r[ea] - q[ea]) * (b - r[eb])) / det, v = ((r[eb] - p[eb]) * (a - r[ea]) + (p[ea] - r[ea]) * (b - r[eb])) / det, w = 1 - u - v;
        if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
        const d = s * (u * p[ed] + v * q[ed] + w * r[ed]); if (d > mejor) mejor = d;
      }
      if (mejor === -1e9) return null;
      const o = [0, 0, 0]; o[ea] = a; o[eb] = b; o[ed] = s * mejor; return o;
    } };
  };
  const soloCab = tris.slice(tris.length - cab.index.array.length / 3);   // las ventanillas se apoyan solo en el habitáculo
  const VENT = { 1: vistaDe(2, 1, 0, 1, soloCab), "-1": vistaDe(2, 1, 0, -1, soloCab) };
  const LADOS = { 1: vistaDe(2, 1, 0, 1), "-1": vistaDe(2, 1, 0, -1) };
  const LUNAS = vistaDe(0, 2, 1, 1, soloCab);
  const VISTAS = { lado: (s) => LADOS[s], arriba: vistaDe(0, 2, 1, 1), morro: vistaDe(0, 1, 2, 1), zaga: vistaDe(0, 1, 2, -1) };
  const pieza = (vista, contorno, sobre = 0.006, lado = 0.05) => {
    let pts = contorno.map(([a, b]) => new THREE.Vector2(a, b)); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    let tris = THREE.ShapeUtils.triangulateShape(pts, []).map((t) => t.map((i) => pts[i]));
    for (let it = 0; it < 7; it++) {   // se subdivide hasta que los triángulos siguen la curva
      const nuevos = []; let hecho = false;
      for (const t of tris) {
        const l = [0, 1, 2].map((i) => t[i].distanceTo(t[(i + 1) % 3])), i = l.indexOf(Math.max(...l));
        if (l[i] <= lado) { nuevos.push(t); continue; }
        hecho = true; const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = a.clone().add(b).multiplyScalar(0.5); nuevos.push([a, m, c], [m, b, c]);
      }
      tris = nuevos; if (!hecho) break;
    }
    const pos = [], memo = new Map(), nx = vista.n;
    const punto = (p) => { const k = p.x.toFixed(4) + ',' + p.y.toFixed(4); if (!memo.has(k)) { const h = vista.punto(p.x, p.y); memo.set(k, h ? [h[0] + nx[0] * sobre, h[1] + nx[1] * sobre, h[2] + nx[2] * sobre] : null); } return memo.get(k); };
    const ed = nx.findIndex((q) => q !== 0);
    for (const t of tris) { const v = t.map(punto); if (!v.every(Boolean)) continue; const d = v.map((q) => q[ed]); if (Math.max(...d) - Math.min(...d) > (ed === 1 ? 0.12 : 0.08)) continue; for (const q of v) pos.push(...q); }   // nada de triángulos que salten de una superficie a otra
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  const suave = (pts, n = 6) => { const P = [...pts, pts[0], pts[1]], o = []; for (let i = 0; i < pts.length; i++) { const a = pts[(i - 1 + pts.length) % pts.length], b = P[i], c = P[i + 1], e = P[i + 2]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3))); } } return o; };
  const lin = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);                       // puntos del plano (vista lateral)
  const circulo = (cx, cy, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 6.2832), cy + r * Math.sin(i / n * 6.2832)]);
  const caja = (x0, y0, x1, y1, q = 0.015) => [[x0 + q, y0], [x1 - q, y0], [x1, y0 + q], [x1, y1 - q], [x1 - q, y1], [x0 + q, y1], [x0, y1 - q], [x0, y0 + q]];
  const ambos = (f) => [f(1), f(-1)];
  const piezas = { cristal: [], negro: [], junta: [], lente: [], cromo: [], rojo: [], rojoOsc: [], ambar: [], pintura: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);

  // lunas laterales, marcos y pilar B
  const ventD = lin([[300, 89], [330, 68], [362, 42], [385, 28], [420, 22], [466, 21], [497, 24], [512, 80], [420, 83], [340, 85]]);
  const ventT = lin([[524, 29], [545, 30], [565, 40], [592, 63], [594, 70], [585, 74], [532, 76]]);
  const marco = lin([[288, 92], [322, 64], [362, 35], [386, 22], [420, 16], [475, 14], [545, 20], [575, 36], [606, 68], [604, 74], [590, 77], [450, 85], [330, 89]]);
  for (const s of [1, -1]) { const v = VENT[s]; P('junta', pieza(v, marco, 0.006)); P('cristal', pieza(v, ventD, 0.012), pieza(v, ventT, 0.012)); }
  // parabrisas y luneta (vistos desde arriba: [x, z])
  const lunaD = [[-0.69, Z(297)], [-0.52, Z(271)], [0, Z(262)], [0.52, Z(271)], [0.69, Z(297)], [0.495, Z(372)], [0.3, Z(367)], [0, Z(365)], [-0.3, Z(367)], [-0.495, Z(372)]];
  const lunaT = [[-0.48, Z(592)], [0, Z(588)], [0.48, Z(592)], [0.54, Z(668)], [0.49, Z(706)], [0.3, Z(720)], [0, Z(723)], [-0.3, Z(720)], [-0.49, Z(706)], [-0.54, Z(668)]];
  for (const l of [lunaD, lunaT]) { P('junta', pieza(LUNAS, l.map(([x, z]) => { const cz = l.reduce((a, p) => a + p[1], 0) / l.length; return [x * 1.05, cz + (z - cz) * 1.07]; }), 0.008, 0.045)); P('cristal', pieza(LUNAS, l, 0.014, 0.045)); }
  // juntas: puertas, capó, maletero y línea de cintura
  const raya = (v, pts, g = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };
  const puerta = lin([[301, 90], [291, 104], [286, 130], [286, 170], [291, 196], [305, 207], [350, 209], [460, 208], [498, 206], [514, 196], [524, 172], [531, 130], [529, 104], [512, 83]]);
  for (const s of [1, -1]) {
    const v = VISTAS.lado(s); raya(v, puerta);
    raya(v, lin([[532, 124], [620, 114], [700, 106], [790, 100]]), 0.006);                                       // nervio de la aleta trasera
    raya(v, lin([[292, 160], [420, 158], [530, 156]]), 0.005);
    P('junta', pieza(v, lin([[478, 101], [508, 100], [508, 110], [480, 112]]), 0.008));                            // hueco del tirador
    P('pintura', pieza(v, lin([[480, 103], [506, 102], [505, 107], [482, 108]]), 0.016));
    P('ambar', pieza(v, lin([[260, 127], [273, 127], [273, 133], [260, 133]]), 0.008));
    P('negro', pieza(v, lin([[252, 217], [590, 214], [592, 227], [252, 229]]), 0.008));                            // bajo de la talonera
  }
  for (const s of [1, -1]) raya(VISTAS.arriba, [[s * 0.64, Z(36)], [s * 0.66, Z(90)], [s * 0.73, Z(180)], [s * 0.75, Z(258)]], 0.008);   // capó
  raya(VISTAS.arriba, [[-0.64, Z(36)], [-0.3, Z(28)], [0, Z(26)], [0.3, Z(28)], [0.64, Z(36)]], 0.008);
  raya(VISTAS.arriba, [[-0.62, Z(735)], [-0.66, Z(808)], [0.66, Z(808)], [0.62, Z(735)]], 0.008);                       // maletero
  for (const s of [1, -1]) P('negro', pieza(VISTAS.arriba, [[s * 0.34, Z(150)], [s * 0.45, Z(150)], [s * 0.48, Z(185)], [s * 0.32, Z(185)]], 0.008));   // tomas del capó

  // ---- morro ----  (x, altura)
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  for (const s of [1, -1]) {
    const faro = sim([[0.34, 0.665], [0.5, 0.715], [0.79, 0.745], [0.82, 0.7], [0.76, 0.6], [0.52, 0.565], [0.38, 0.59]], s);   // afilado, subiendo hacia fuera
    P('junta', pieza(VISTAS.morro, faro.map(([x, y]) => [s * 0.575 + (x - s * 0.575) * 1.08, 0.652 + (y - 0.652) * 1.16]), 0.006, 0.04));
    P('negro', pieza(VISTAS.morro, faro, 0.01, 0.04));
    P('negro', bisel(VISTAS.morro, faro, 0.028, 0.014));
    for (const [x, y, r] of [[0.5, 0.643, 0.047], [0.63, 0.652, 0.051]]) { const o = lupa(VISTAS.morro, s * x, y, r, 0.024); if (o) { P('lente', o.lente); P('negro', o.aro); } }
    P('junta', pieza(VISTAS.morro, sim([[0.4, 0.655], [0.52, 0.688], [0.74, 0.705], [0.72, 0.615], [0.53, 0.588], [0.42, 0.605]], s), 0.013, 0.03));
    P('lente', pieza(VISTAS.morro, circulo(s * 0.5, 0.643, 0.044), 0.018, 0.025), pieza(VISTAS.morro, circulo(s * 0.63, 0.652, 0.048), 0.018, 0.025));
    P('ambar', pieza(VISTAS.morro, sim([[0.745, 0.7], [0.8, 0.715], [0.765, 0.635], [0.73, 0.63]], s), 0.018, 0.02));
    P('junta', pieza(VISTAS.morro, sim([[0.5, 0.49], [0.75, 0.52], [0.78, 0.45], [0.53, 0.43]], s), 0.008, 0.04));      // antinieblas
    P('lente', pieza(VISTAS.morro, sim([[0.56, 0.48], [0.69, 0.495], [0.7, 0.463], [0.57, 0.45]], s), 0.013, 0.04));
    P('junta', pieza(VISTAS.morro, sim([[0.48, 0.395], [0.8, 0.42], [0.76, 0.255], [0.53, 0.25]], s), 0.008, 0.04));   // tomas laterales grandes
  }
  P('junta', pieza(VISTAS.morro, [[-0.31, 0.685], [0.31, 0.685], [0.33, 0.63], [0.27, 0.575], [-0.27, 0.575], [-0.33, 0.63]], 0.008, 0.04));   // parrilla
  P('cromo', pieza(VISTAS.morro, [[-0.05, 0.645], [0, 0.665], [0.05, 0.645], [0, 0.605]], 0.014, 0.02));
  P('negro', bisel(VISTAS.morro, [[-0.31, 0.685], [0.31, 0.685], [0.33, 0.63], [0.27, 0.575], [-0.27, 0.575], [-0.33, 0.63]], 0.024, 0.012), rejilla(VISTAS.morro, 0.58, 0.68, 0.27, 0.31, { filas: 2, columnas: 7 }));
  P('negro', bisel(VISTAS.morro, [[-0.4, 0.525], [0.4, 0.525], [0.45, 0.47], [0.4, 0.25], [-0.4, 0.25], [-0.45, 0.47]], 0.03, 0.022));
  P('negro', rejilla(VISTAS.morro, 0.29, 0.475, 0.34, 0.37, { filas: 0, columnas: 11, sobre: 0.024, radio: 0.005 }));
  P('junta', pieza(VISTAS.morro, [[-0.4, 0.525], [0.4, 0.525], [0.45, 0.47], [0.4, 0.25], [-0.4, 0.25], [-0.45, 0.47]], 0.008, 0.05));   // boca del intercooler
  P('junta', pieza(VISTAS.morro, [[-0.37, 0.475], [0.37, 0.475], [0.34, 0.29], [-0.34, 0.29]], 0.012, 0.06));
  for (let i = 0; i < 6; i++) P('negro', pieza(VISTAS.morro, caja(-0.35, 0.303 + i * 0.028, 0.35, 0.312 + i * 0.028, 0.002), 0.016, 0.06));
  P('negro', pieza(VISTAS.morro, caja(-0.82, 0.2, 0.82, 0.245, 0.008), 0.008, 0.06));

  // ---- zaga ----  cuatro pilotos redondos: se anota dónde cae cada uno sobre la chapa y se montan con volumen
  const pilotos = [];
  for (const s of [1, -1]) for (const [x, y, r] of [[0.64, 0.845, 0.108], [0.405, 0.83, 0.086]]) { const h = VISTAS.zaga.punto(s * x, y); if (h) pilotos.push([s * x, y, h[2], r]); }
  P('cromo', pieza(VISTAS.zaga, caja(-0.17, 0.685, 0.17, 0.715, 0.006), 0.009, 0.05));                                                   // rótulo
  P('junta', pieza(VISTAS.zaga, caja(-0.32, 0.55, 0.32, 0.63, 0.012), 0.007, 0.05));
  P('lente', pieza(VISTAS.zaga, caja(-0.18, 0.47, 0.18, 0.62, 0.01), 0.012, 0.05));                                                      // matrícula
  P('negro', pieza(VISTAS.zaga, caja(-0.7, 0.31, 0.7, 0.43, 0.03), 0.008, 0.06));                                                     // difusor
  const viva = (g) => { const n = toCreasedNormals(g, Math.PI / 6); n.setIndex([...Array(n.attributes.position.count).keys()]); return n; };
  return { chapa: viva(chapa), cab: viva(cab), piezas, pilotos };
}

const liso = (THREE_, o) => new THREE_.MeshStandardMaterial({ side: THREE_.DoubleSide, ...o });
// Monta el coupé en `cuerpo`. mPint: pintura; mCristal: cristal; env: entorno para reflejos
export function montarR34(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas, pilotos } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const lunas = mCristal.clone(); lunas.side = THREE.DoubleSide; lunas.userData.luna = true;
  const mats = {
    cristal: lunas, negro: liso(THREE, { color: 0x14151a, roughness: 0.6 }), junta: Object.assign(liso(THREE, { color: 0x090a0e, roughness: 0.45 }), { userData: { junta: true } }),
    lente: liso(THREE, { color: 0xeaf1ff, emissive: 0xbcc8dd, emissiveIntensity: 0.55, roughness: 0.08 }), cromo: liso(THREE, { color: 0xd4d9e2, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.5 }),
    rojo: liso(THREE, { color: 0xff2a1a, emissive: 0xd01008, emissiveIntensity: 0.9, roughness: 0.2 }), rojoOsc: liso(THREE, { color: 0x7a0c08, emissive: 0x4a0502, roughness: 0.2 }),
    ambar: liso(THREE, { color: 0xffa21a, emissive: 0xb96a00, roughness: 0.2 }), pintura: mPint
  };
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));

  // retrovisores, limpiaparabrisas, escape, faldón
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  for (const s of [1, -1]) {
    const cuerpoEsp = pon(new THREE.SphereGeometry(1, 20, 14), mPint, s * 0.95, Y(78), Z(305)); cuerpoEsp.scale.set(0.12, 0.068, 0.075);
    const cara = pon(new THREE.SphereGeometry(1, 16, 10), mNegro, s * 0.955, Y(78), Z(305) - 0.04); cara.scale.set(0.1, 0.052, 0.045);
    pon(new THREE.BoxGeometry(0.16, 0.035, 0.07), mNegro, s * 0.83, Y(89), Z(303));
  }
  for (const x of [-0.28, 0.22]) pon(new THREE.BoxGeometry(0.5, 0.012, 0.018), mNegro, x, Y(78), Z(272), 0.5, 0, 0.08);
  // aletas ensanchadas: un arco con volumen que sale de la chapa y tapa la parte alta de la rueda
  const aleta = (() => {
    const PERFIL = [[0.84, 0.004], [0.99, -0.004], [1.012, 0.012], [1.008, 0.042], [0.975, 0.075], [0.905, 0.118]];   // [anchura, separación desde el borde interior]
    const N = 40, a0 = -0.42, a1 = Math.PI + 0.42, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, punta = Math.min(1, Math.min(i, N - i) / 5);   // las puntas se funden con el costado
      for (const [x, d] of PERFIL) { const rad = 0.402 + d * (0.55 + 0.45 * punta); pos.push(0.9 + (x - 0.9) * (x > 0.9 ? 0.35 + 0.65 * punta : 1), Math.sin(a) * rad, Math.cos(a) * rad); } }
    const m = PERFIL.length;
    for (let i = 0; i < N; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return toCreasedNormals(g, Math.PI / 4);
  })();
  const mAleta = mPint.clone(); mAleta.side = THREE.DoubleSide;
  const izq = aleta.clone().scale(-1, 1, 1);   // la del otro lado, con las caras en el orden correcto
  for (const at of Object.values(izq.attributes)) { const v = at.array, n = at.itemSize; for (let i = 0; i < at.count; i += 3) for (let k = 0; k < n; k++) { const a = (i + 1) * n + k, b = (i + 2) * n + k, t = v[a]; v[a] = v[b]; v[b] = t; } }
  for (const s of [1, -1]) for (const r of RUEDAS) { const m = new THREE.Mesh(s > 0 ? aleta : izq, mAleta); m.position.set(0, 0.42, Z(r.x)); m.castShadow = true; cuerpo.add(m); }
  // pilotos: cazoleta oscura, aro cromado, lente roja abombada y anillo interior encendido
  for (const [x, y, z, r] of pilotos) {
    const cazo = new THREE.CylinderGeometry(r * 1.13, r * 1.2, 0.09, 36); cazo.rotateX(Math.PI / 2); pon(cazo, mats.junta, x, y, z + 0.022);
    pon(new THREE.TorusGeometry(r * 0.98, r * 0.09, 10, 36), mats.junta, x, y, z - 0.026);
    const lente = pon(new THREE.SphereGeometry(r * 0.92, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mats.rojoOsc, x, y, z - 0.018, -Math.PI / 2); lente.scale.y = 0.34;
    pon(new THREE.TorusGeometry(r * 0.6, r * 0.14, 10, 36), mats.rojo, x, y, z - 0.043);
    pon(new THREE.CircleGeometry(r * 0.2, 24), mats.rojo, x, y, z - 0.051, 0, Math.PI);
  }
  const forro = liso(THREE, { color: 0x07080b, roughness: 1 });
  for (const s of [1, -1]) for (const r of RUEDAS) pon(new THREE.CircleGeometry(r.r / S + 0.005, 28, 0, Math.PI), forro, s * 0.585, Y(r.y), Z(r.x), 0, Math.PI / 2);   // fondo del paso de rueda
  // aero: splitter saliente con derivas, canards, faldones y difusor con aletas
  const placa = (pts, y, alto, mat) => { const f = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g = new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: false }); g.rotateX(-Math.PI / 2); pon(g, mat, 0, y, 0); };
  const zm = Z(16);
  placa([[-0.9, zm - 0.3], [-0.89, zm - 0.04], [-0.66, zm + 0.11], [-0.3, zm + 0.14], [0.3, zm + 0.14], [0.66, zm + 0.11], [0.89, zm - 0.04], [0.9, zm - 0.3]], 0.19, 0.026, mNegro);
  for (const s of [1, -1]) {
    for (const y of [0.34, 0.45]) pon(new THREE.BoxGeometry(0.16, 0.014, 0.17), mNegro, s * 0.87, y, zm - 0.17, 0.2, s * 0.55, s * -0.18);   // canards
    pon(new THREE.BoxGeometry(0.02, 0.09, 0.22), mNegro, s * 0.89, 0.235, zm - 0.18);
    pon(new THREE.BoxGeometry(0.08, 0.09, 1.82), mPint, s * 0.915, 0.29, 0);                       // faldón
    pon(new THREE.BoxGeometry(0.1, 0.028, 1.9), mNegro, s * 0.93, 0.23, 0);
  }
  for (const x of [-0.5, -0.17, 0.17]) pon(new THREE.BoxGeometry(0.025, 0.11, 0.3), mNegro, x, 0.325, Z(815));
  pon(new THREE.BoxGeometry(1.36, 0.03, 0.34), mNegro, 0, 0.385, Z(810), -0.2);   // bandeja del difusor, unida al paragolpes
}
// alerón de serie: ala con perfil, derivas y dos soportes
export function aleronR34(grupo, mPint, mNegro) {
  const ala = new THREE.Shape(); ala.moveTo(0.14, 0); ala.quadraticCurveTo(0.08, 0.05, -0.04, 0.042); ala.lineTo(-0.15, 0.022); ala.quadraticCurveTo(-0.12, -0.004, 0, -0.008); ala.quadraticCurveTo(0.1, -0.012, 0.14, 0);
  const g = new THREE.ExtrudeGeometry(ala, { depth: 1.6, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -0.8); g.rotateY(-Math.PI / 2);
  const pon = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; grupo.add(m); };
  pon(g, mPint, 0, Y(35), Z(794), -0.1);
  const d = new THREE.Shape(); d.moveTo(0.15, -0.035); d.quadraticCurveTo(0.17, 0.07, 0.04, 0.07); d.lineTo(-0.13, 0.05); d.quadraticCurveTo(-0.18, -0.03, -0.1, -0.05); d.quadraticCurveTo(0.05, -0.06, 0.15, -0.035);
  const gd = new THREE.ExtrudeGeometry(d, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); gd.translate(0, 0, -0.015); gd.rotateY(-Math.PI / 2);
  for (const s of [1, -1]) {
    pon(gd, mPint, s * 0.82, Y(35), Z(794));
    const p = new THREE.Shape(); p.moveTo(0.1, 0); p.quadraticCurveTo(0.02, 0.07, 0.03, 0.17); p.lineTo(-0.06, 0.17); p.quadraticCurveTo(-0.05, 0.08, -0.07, 0); p.lineTo(0.1, 0);
    const gp = new THREE.ExtrudeGeometry(p, { depth: 0.045, bevelEnabled: false }); gp.translate(0, 0, -0.022); gp.rotateY(-Math.PI / 2);
    gp.scale(1, 1.3, 1); pon(gp, mNegro, s * 0.45, Y(75), Z(789));
  }
}
