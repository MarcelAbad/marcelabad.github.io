// Pickup de montaña (referencia: Ranger Raptor) con preparación: barra antivuelco, focos, snorkel, defensa y rueda de repuesto.
// Píxeles del plano (lado espejado para que el morro quede a la izquierda): z = (799 - x) / 280, altura = (1696 - y) / 280.
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa } from './relieve.js';
import { curva, perfil, tubo, espejo, viva, proyector, caja, aletas, materiales } from './molde.js';

const S = 280, Z = (px) => (799 - px) / S, Y = (py) => (1696 - py) / S + 0.2, W = (px) => px / S;

const ancho = curva([[141, 200], [165, 236], [210, 254], [300, 258], [1430, 254], [1457, 232]]);
const hombro = curva([[141, 1412], [165, 1394], [300, 1383], [536, 1376], [1035, 1374], [1430, 1372], [1457, 1380]]);
// en la caja (detrás de la cabina) el centro baja: queda un hueco abierto
const centro = curva([[141, 1398], [170, 1380], [338, 1364], [536, 1360], [1035, 1366], [1056, 1488], [1400, 1488], [1424, 1374], [1457, 1382]]);
const bajo = curva([[141, 1545], [170, 1578], [300, 1580], [1200, 1578], [1420, 1570], [1457, 1545]]);
const RUEDAS = [{ x: 367, y: 1597, r: 142 }, { x: 1151, y: 1597, r: 142 }];
const techo = curva([[536, 1362], [590, 1312], [642, 1276], [700, 1264], [760, 1260], [940, 1258], [1008, 1264], [1024, 1276], [1036, 1368]]);
const anchoBase = curva([[536, 236], [640, 242], [1036, 242]]);
const anchoTecho = curva([[536, 232], [642, 196], [760, 190], [1036, 194]]);

function seccion(x) {
  const w = W(ancho(x)), ys = Y(hombro(x)), yc = Y(centro(x)), base = Y(bajo(x));
  let yb = base, paso = 0;
  for (const r of RUEDAS) { const dx = Math.abs(x - r.x); if (dx < r.r) { const a = Y(r.y) + Math.sqrt(r.r * r.r - dx * dx) / S; if (a > yb) { yb = a; paso = 1; } } }
  const h = ys - yb, dentro = paso ? Math.min(w - 0.34, 0.52) : w * 0.82, hueco = yc < ys - 0.1;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.955, yb], [w * 0.985, yb + h * 0.16], [w * 0.95, yb + h * 0.42], [w, yb + h * 0.6], [w * 0.98, ys - Math.min(0.05, h * 0.16)],
    [w * 0.93, ys + 0.008],
    ...(hueco ? [[w * 0.84, ys], [w * 0.82, yc], [w * 0.5, yc], [w * 0.25, yc], [0, yc]] : [[w * 0.8, ys + (yc - ys) * 0.5 + 0.012], [w * 0.56, yc + 0.012], [w * 0.5, yc], [w * 0.25, yc], [0, yc]])
  ];
}
function cabina(x) {
  const yr = Y(techo(x)), yb = Y(centro(Math.min(x, 1035))) - 0.06, wb = W(anchoBase(x)), wt = W(anchoTecho(x)), h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.36), mez = (a, b) => a + (b - a) * k;
  return [
    [0, yb], [wb + 0.012, yb], [mez(wb, wb - (wb - wt) * 0.26), yb + h * 0.34], [mez(wb * 0.96, wt + 0.045), yb + h * 0.8],
    [mez(wb * 0.9, wt + 0.022), yr - h * 0.07], [mez(wb * 0.8, wt - 0.035), yr - h * 0.015], [wt * 0.5, yr], [0, yr]
  ];
}
const comba = (x, px) => 0.1 * (0.55 - Math.min(1, Math.abs(x) / 0.85) ** 2) * Math.min(1, Math.max(0, (650 - px) / 114));

let CACHE = null;
function construir() {
  const xs = []; for (let x = 141; x < 1457; x += 12) xs.push(x);
  for (const r of RUEDAS) for (const e of [-1, 1]) for (const d of [-2, 0.6, 6, 16]) xs.push(r.x + e * (r.r - d));
  xs.push(146, 154, 1035, 1056, 1400, 1424, 1450, 1457); xs.sort((a, b) => a - b);
  const chapa = tubo(xs.map((x) => espejo(perfil(seccion(x), 2), Z(x))));
  const xc = []; for (let x = 536; x < 1024; x += 14) xc.push(x); xc.push(1024, 1030, 1036);
  const cab = tubo(xc.map((x) => espejo(perfil(cabina(x), 3), Z(x), (w) => comba(w, x))));
  const { VISTAS, VENT, LUNAS, pieza } = proyector(chapa, cab);
  const piezas = { cristal: [], negro: [], junta: [], lente: [], cromo: [], rojo: [], rojoOsc: [], ambar: [], pintura: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);
  const lin = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  const raya = (v, pts, g = 0.009) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };

  const marco = lin([[556, 1366], [640, 1274], [720, 1266], [960, 1266], [1004, 1278], [1006, 1368]]);
  const ventD = lin([[582, 1356], [650, 1286], [765, 1280], [765, 1356]]);
  const ventT = lin([[802, 1280], [976, 1282], [986, 1356], [802, 1356]]);
  for (const s of [1, -1]) {
    const v = VENT[s]; P('junta', pieza(v, marco, 0.011, 0.04)); P('cristal', pieza(v, ventD, 0.017, 0.04), pieza(v, ventT, 0.017, 0.04));
    const l = VISTAS.lado(s);
    raya(l, lin([[548, 1372], [536, 1440], [540, 1560], [780, 1562], [786, 1372]]));
    raya(l, lin([[786, 1562], [950, 1562], [975, 1500], [1005, 1455], [1012, 1372]]));
    raya(l, lin([[1036, 1380], [1036, 1470]]));
    for (const x of [712, 930]) P('junta', pieza(l, lin([[x, 1400], [x + 60, 1400], [x + 60, 1422], [x, 1422]]), 0.009));
    P('junta', pieza(l, lin([[450, 1418], [505, 1418], [488, 1452], [442, 1452]]), 0.009));   // rejilla de la aleta
    P('negro', pieza(l, lin([[545, 1536], [975, 1536], [975, 1562], [545, 1562]]), 0.008));
  }
  const lunaD = [[-0.74, Z(558)], [0, Z(545)], [0.74, Z(558)], [0.61, Z(632)], [0, Z(628)], [-0.61, Z(632)]];
  P('junta', pieza(LUNAS, lunaD.map(([x, z]) => [x * 1.06, Z(592) + (z - Z(592)) * 1.12]), 0.012, 0.035)); P('cristal', pieza(LUNAS, lunaD, 0.018, 0.035));
  for (const s of [1, -1]) {
    raya(VISTAS.arriba, [[s * 0.66, Z(165)], [s * 0.7, Z(350)], [s * 0.74, Z(525)]]);
    P('junta', pieza(VISTAS.arriba, [[s * 0.37, Z(392)], [s * 0.55, Z(400)], [s * 0.53, Z(462)], [s * 0.39, Z(456)]], 0.01, 0.04));
  }
  // ---- morro: parrilla grande, faros en C, paragolpes con protector ----
  P('junta', pieza(VISTAS.morro, [[-0.6, 1.23], [0.6, 1.23], [0.56, 0.95], [-0.56, 0.95]], 0.008, 0.05));
  for (let i = 0; i < 4; i++) P('negro', pieza(VISTAS.morro, caja(-0.55, 0.975 + i * 0.064, 0.55, 1.0 + i * 0.064, 0.003), 0.013, 0.06));
  P('negro', bisel(VISTAS.morro, [[-0.6, 1.23], [0.6, 1.23], [0.56, 0.95], [-0.56, 0.95]], 0.03, 0.022));
  P('negro', rejilla(VISTAS.morro, 0.955, 1.225, 0.55, 0.59, { filas: 4, columnas: 11, sobre: 0.028, radio: 0.009 }));
  P('negro', pieza(VISTAS.morro, caja(-0.36, 1.06, 0.36, 1.13, 0.02), 0.039, 0.05));
  P('junta', pieza(VISTAS.morro, caja(-0.29, 1.078, 0.29, 1.112, 0.008), 0.043, 0.05));
  for (const s of [1, -1]) {
    P('junta', pieza(VISTAS.morro, sim([[0.6, 1.23], [0.86, 1.21], [0.86, 0.97], [0.6, 0.95]], s), 0.009, 0.04));
    P('lente', pieza(VISTAS.morro, sim([[0.63, 1.2], [0.83, 1.185], [0.83, 1.145], [0.69, 1.15], [0.69, 1.03], [0.83, 1.025], [0.83, 0.99], [0.63, 0.975]], s), 0.015, 0.03));
    P('negro', bisel(VISTAS.morro, sim([[0.6, 1.23], [0.86, 1.21], [0.86, 0.97], [0.6, 0.95]], s), 0.028, 0.018));
    for (const y of [1.12, 1.055]) { const o = lupa(VISTAS.morro, s * 0.77, y, 0.031, 0.022); if (o) { P('lente', o.lente); P('negro', o.aro); } }
    P('junta', pieza(VISTAS.morro, sim([[0.62, 0.9], [0.86, 0.93], [0.82, 0.76], [0.64, 0.76]], s), 0.009, 0.04));
  }
  P('junta', pieza(VISTAS.morro, caja(-0.52, 0.76, 0.52, 0.9, 0.02), 0.008, 0.05));
  P('cromo', pieza(VISTAS.morro, [[-0.5, 0.73], [0.5, 0.73], [0.4, 0.6], [-0.4, 0.6]], 0.012, 0.05));
  // ---- zaga ----
  for (const s of [1, -1]) {
    P('junta', pieza(VISTAS.zaga, sim([[0.66, 1.34], [0.87, 1.33], [0.87, 1.0], [0.66, 1.02]], s), 0.008, 0.04));
    P('rojo', pieza(VISTAS.zaga, sim([[0.69, 1.31], [0.84, 1.3], [0.84, 1.24], [0.74, 1.24], [0.74, 1.1], [0.84, 1.09], [0.84, 1.03], [0.69, 1.05]], s), 0.014, 0.03));
  }
  for (const s of [1, -1]) P('negro', bisel(VISTAS.zaga, [[s * 0.66, 1.34], [s * 0.87, 1.33], [s * 0.87, 1.0], [s * 0.66, 1.02]], 0.026, 0.017));
  P('junta', pieza(VISTAS.zaga, caja(-0.42, 0.98, 0.42, 1.06, 0.01), 0.009, 0.05));
  P('negro', bisel(VISTAS.zaga, caja(-0.42, 0.98, 0.42, 1.06, 0.01), 0.022, 0.012));
  P('cromo', pieza(VISTAS.zaga, caja(-0.1, 1.22, 0.1, 1.27, 0.008), 0.012, 0.03));
  P('lente', pieza(VISTAS.zaga, caja(-0.2, 0.76, 0.2, 0.89, 0.008), 0.014, 0.05));
  P('negro', pieza(VISTAS.zaga, caja(-0.86, 0.68, 0.86, 0.92, 0.04), 0.009, 0.06));
  return { chapa: viva(chapa), cab: viva(cab), piezas };
}

export function montarRaptor(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const barra = (pts, r, mat) => { const camino = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) camino.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1]))); pon(new THREE.TubeGeometry(camino, 60, r, 10, false), mat, 0, 0, 0); for (const p of pts) pon(new THREE.SphereGeometry(r, 10, 8), mat, ...p); };
  const foco = (x, y, z, r) => { const c = new THREE.CylinderGeometry(r, r * 0.8, 0.09, 24); c.rotateX(Math.PI / 2); pon(c, mNegro, x, y, z); pon(new THREE.TorusGeometry(r * 0.88, r * 0.11, 8, 28), mNegro, x, y, z + 0.047); const c2 = new THREE.SphereGeometry(r * 0.76, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); c2.scale(1, 0.45, 1); c2.rotateX(Math.PI / 2); pon(c2, mats.lente, x, y, z + 0.047); for (const d of [-0.34, 0.34]) pon(new THREE.BoxGeometry(r * 1.55, r * 0.08, 0.012), mNegro, x, y + d * r, z + 0.047 + r * 0.37); pon(new THREE.CircleGeometry(r * 0.8, 24), mats.lente, x, y, z + 0.047); };
  // montantes delanteros: tapan la unión entre el parabrisas y las ventanillas
  for (const s of [1, -1]) {
    const pts = [545, 575, 605, 642, 690].map((px) => { const p = cabina(px)[4]; return new THREE.Vector3(s * (p[0] + 0.004), p[1] + comba(p[0], px), Z(px)); });
    pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 8, false), mPint, 0, 0, 0);
  }
  // aletas negras muy anchas
  const [der, izq] = aletas(0.512, 0.9, 1.06), mAleta = mats.liso({ color: 0x14151a, roughness: 0.7 });
  for (const g of [der, izq]) for (const r of RUEDAS) pon(g, mAleta, 0, 0.55, Z(r.x));
  const forro = mats.liso({ color: 0x07080b, roughness: 1 });
  for (const s of [1, -1]) for (const r of RUEDAS) pon(new THREE.CircleGeometry(r.r / S + 0.005, 28, 0, Math.PI), forro, s * 0.525, Y(r.y), Z(r.x), 0, Math.PI / 2);
  // retrovisores, estribos, faldillas
  for (const s of [1, -1]) {
    caj(0.14, 0.035, 0.06, mNegro, s * 0.93, 1.4, Z(590));
    caj(0.15, 0.2, 0.11, mNegro, s * 1.06, 1.43, Z(594), 0, s * 0.18);
    barra([[s * 0.8, 0.66, Z(540)], [s * 0.99, 0.58, Z(570)], [s * 0.99, 0.58, Z(950)], [s * 0.8, 0.66, Z(980)]], 0.045, mNegro);
    for (const r of RUEDAS) caj(0.34, 0.3, 0.025, mNegro, s * 0.84, 0.47, Z(r.x) - 0.55);
  }
  // defensa delantera con dos focos y ganchos rojos
  barra([[-0.78, 0.7, Z(165)], [-0.62, 0.78, Z(130)], [-0.36, 0.99, Z(118)], [0.36, 0.99, Z(118)], [0.62, 0.78, Z(130)], [0.78, 0.7, Z(165)]], 0.038, mNegro);
  barra([[-0.62, 0.76, Z(128)], [0.62, 0.76, Z(128)]], 0.038, mNegro);
  for (const s of [1, -1]) { foco(s * 0.2, 0.89, Z(112), 0.095); barra([[s * 0.36, 0.99, Z(118)], [s * 0.36, 0.62, Z(150)]], 0.028, mNegro); pon(new THREE.TorusGeometry(0.05, 0.017, 8, 20), mats.rojo, s * 0.3, 0.63, Z(132)); }
  // barra de luces sobre el techo y snorkel
  const yTecho = Y(1258);
  caj(1.2, 0.09, 0.1, mNegro, 0, yTecho + 0.09, Z(690));
  for (let i = 0; i < 6; i++) caj(0.15, 0.055, 0.02, mats.lente, -0.45 + i * 0.18, yTecho + 0.09, Z(690) + 0.058);
  for (const s of [1, -1]) caj(0.05, 0.11, 0.08, mNegro, s * 0.55, yTecho + 0.02, Z(690));
  barra([[-0.93, 1.3, Z(430)], [-0.95, 1.4, Z(540)], [-0.78, 1.72, Z(650)]], 0.052, mNegro);
  caj(0.13, 0.13, 0.17, mNegro, -0.77, 1.77, Z(655), -0.15);
  // barra antivuelco en la caja, con cuatro focos
  const za = Z(1085);
  for (const s of [1, -1]) { barra([[s * 0.8, 1.34, za - 0.05], [s * 0.66, 1.86, za + 0.06], [0, 1.86, za + 0.06]], 0.048, mNegro); barra([[s * 0.66, 1.86, za + 0.06], [s * 0.8, 1.34, za - 0.55]], 0.036, mNegro); }
  for (const x of [-0.45, -0.15, 0.15, 0.45]) foco(x, 1.95, za + 0.08, 0.085);
  // rueda de repuesto tumbada en la caja
  const zr = Z(1255);
  const goma = new THREE.TorusGeometry(0.3, 0.13, 14, 40); goma.rotateX(Math.PI / 2); pon(goma, mats.liso({ color: 0x101012, roughness: 0.95 }), 0, 1.36, zr);
  pon(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 28), mCromo, 0, 1.36, zr);
  pon(new THREE.CylinderGeometry(0.07, 0.07, 0.17, 16), mNegro, 0, 1.36, zr);
  caj(0.07, 0.03, 0.9, mats.rojo, 0, 1.51, zr);
  for (const s of [1, -1]) caj(0.1, 0.36, 0.1, mNegro, s * 0.28, 1.1, zr);
  // protector de bajos y escapes
  caj(0.95, 0.035, 0.55, mCromo, 0, 0.6, Z(200), 0.3);
}
// alerón deportivo sobre el portón (el de serie de esta preparación es un labio discreto)
export function aleronRaptor(grupo, mPint) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.18), mPint); m.position.set(0, Y(1362), Z(1438)); m.rotation.x = 0.25; m.castShadow = true; grupo.add(m);
}
