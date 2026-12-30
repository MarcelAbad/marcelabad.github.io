// Berlina de rally (referencia: Impreza WRC 2005): medidas de un plano de cuatro vistas.
// Píxeles del plano: z = (638 - x) / 272 (delante positivo), altura = (1018 - y) / 272.
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa } from './relieve.js';
import { curva, perfil, tubo, espejo, viva, proyector, caja, circulo, aletas, materiales } from './molde.js';

const S = 272, Z = (px) => (638 - px) / S, Y = (py) => (1018 - py) / S + 0.03, W = (px) => px / S;

const ancho = curva([[40, 190], [70, 226], [120, 240], [250, 242], [450, 236], [900, 236], [1100, 240], [1200, 232], [1237, 208]]);
const hombro = curva([[40, 838], [100, 784], [250, 752], [452, 726], [700, 718], [930, 714], [1100, 710], [1200, 718], [1237, 765]]);
const centro = curva([[40, 832], [60, 800], [126, 766], [214, 742], [352, 725], [440, 714], [700, 712], [930, 708], [1087, 695], [1193, 702], [1237, 755]]);
const bajo = curva([[40, 940], [60, 962], [160, 958], [330, 945], [900, 942], [1100, 945], [1219, 930], [1237, 890]]);
const RUEDAS = [{ x: 268, y: 907, r: 118 }, { x: 984, y: 907, r: 118 }];
const techo = curva([[427, 712], [490, 655], [565, 600], [610, 588], [660, 583], [780, 584], [880, 598], [955, 632], [1030, 678], [1090, 696]]);
const anchoBase = curva([[427, 212], [600, 220], [900, 216], [1090, 192]]);
const anchoTecho = curva([[427, 205], [565, 165], [660, 158], [880, 158], [1000, 166], [1090, 184]]);

function seccion(x) {
  const w = W(ancho(x)), ys = Y(hombro(x)), yc = Y(centro(x)), base = Y(bajo(x));
  let yb = base, paso = 0, labio = 0;
  for (const r of RUEDAS) {
    const dx = Math.abs(x - r.x);
    if (dx < r.r) { const a = Y(r.y) + Math.sqrt(r.r * r.r - dx * dx) / S; if (a > yb) { yb = a; paso = 1; } }
    if (dx < r.r + 40) labio = Math.max(labio, 0.035 * (1 - Math.max(0, dx - r.r * 0.6) / (r.r * 0.4 + 40)));
  }
  const h = ys - yb, dentro = paso ? Math.min(w - 0.32, 0.54) : w * 0.82;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.97 + labio, yb], [w * 0.995 + labio, yb + h * 0.14], [w * 0.97 + labio * 0.6, yb + h * 0.5], [w + labio * 0.4, yb + h * 0.76],
    [w * 0.985 + labio * 0.1, ys - Math.min(0.04, h * 0.14)], [w * 0.94, ys + 0.006], [w * 0.78, ys + (yc - ys) * 0.45 + 0.012], [w * 0.5, yc + 0.006], [w * 0.25, yc], [0, yc]
  ];
}
function cabina(x) {
  const yr = Y(techo(x)), yb = Y(centro(x)) - 0.05, wb = W(anchoBase(x)), wt = W(anchoTecho(x)), h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.34), mez = (a, b) => a + (b - a) * k;
  return [
    [0, yb], [wb + 0.014, yb], [mez(wb, wb - (wb - wt) * 0.28), yb + h * 0.33], [mez(wb * 0.95, wt + 0.045), yb + h * 0.76],
    [mez(wb * 0.88, wt + 0.022), yr - h * 0.08], [mez(wb * 0.78, wt - 0.035), yr - h * 0.02], [wt * 0.5, yr - h * 0.004], [0, yr]
  ];
}
const comba = (x, px) => {
  const u = Math.min(1, Math.abs(x) / 0.8), f = Math.max(0, (565 - px) / 138), t = Math.max(0, (px - 880) / 210);
  return 0.12 * (0.55 - u * u) * Math.min(1, f) - 0.07 * (0.55 - u * u) * Math.min(1, t);
};

let CACHE = null;
function construir() {
  const xs = []; for (let x = 40; x < 1237; x += 11) xs.push(x);
  for (const r of RUEDAS) for (const e of [-1, 1]) for (const d of [-2, 0.6, 5, 13]) xs.push(r.x + e * (r.r - d));
  xs.push(46, 54, 1228, 1237); xs.sort((a, b) => a - b);
  const chapa = tubo(xs.map((x) => espejo(perfil(seccion(x), 2), Z(x))));
  const xc = []; for (let x = 427; x < 1090; x += 14) xc.push(x); xc.push(1090);
  const cab = tubo(xc.map((x) => espejo(perfil(cabina(x), 3), Z(x), (w) => comba(w, x))));
  const { VISTAS, VENT, LUNAS, pieza } = proyector(chapa, cab);
  const piezas = { cristal: [], negro: [], junta: [], lente: [], cromo: [], rojo: [], rojoOsc: [], ambar: [], pintura: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);
  const lin = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  const raya = (v, pts, g = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };

  // costados: dos lunas, cuatro puertas, tiradores, talonera
  const marco = lin([[434, 716], [500, 650], [568, 604], [655, 590], [790, 592], [890, 608], [952, 648], [958, 718], [700, 726]]);
  const ventD = lin([[462, 710], [515, 654], [575, 613], [655, 601], [710, 601], [702, 712]]);
  const ventT = lin([[724, 602], [828, 603], [890, 620], [935, 662], [944, 710], [716, 712]]);
  for (const s of [1, -1]) {
    const v = VENT[s]; P('junta', pieza(v, marco, 0.017, 0.028)); P('cristal', pieza(v, ventD, 0.024, 0.028), pieza(v, ventT, 0.024, 0.028));
    const l = VISTAS.lado(s);
    raya(l, lin([[436, 724], [424, 790], [424, 880], [438, 925], [700, 925], [705, 718]]));
    raya(l, lin([[705, 925], [840, 925], [870, 860], [920, 800], [950, 718]]));
    for (const x of [618, 870]) P('junta', pieza(l, lin([[x, 742], [x + 62, 740], [x + 62, 758], [x, 760]]), 0.009));
    P('negro', pieza(l, lin([[390, 928], [866, 928], [866, 950], [390, 950]]), 0.008));
    P('ambar', pieza(l, lin([[352, 782], [378, 782], [378, 794], [352, 794]]), 0.009));
  }
  // parabrisas, luneta, capó con toma y salidas de aire
  const lunaD = [[-0.66, Z(450)], [-0.5, Z(436)], [0, Z(428)], [0.5, Z(436)], [0.66, Z(450)], [0.52, Z(558)], [0, Z(553)], [-0.52, Z(558)]];
  const lunaT = [[-0.54, Z(904)], [0, Z(896)], [0.54, Z(904)], [0.68, Z(1042)], [0.4, Z(1056)], [0, Z(1060)], [-0.4, Z(1056)], [-0.68, Z(1042)]];
  for (const l of [lunaD, lunaT]) { const cz = l.reduce((a, p) => a + p[1], 0) / l.length; P('junta', pieza(LUNAS, l.map(([x, z]) => [x * 1.06, cz + (z - cz) * 1.09]), 0.02, 0.026)); P('cristal', pieza(LUNAS, l, 0.027, 0.026)); }
  for (const s of [1, -1]) {
    raya(VISTAS.arriba, [[s * 0.6, Z(70)], [s * 0.66, Z(200)], [s * 0.72, Z(420)]], 0.008);
    for (let i = 0; i < 4; i++) P('junta', pieza(VISTAS.arriba, [[s * 0.35, Z(316 + i * 20)], [s * 0.58, Z(322 + i * 20)], [s * 0.58, Z(330 + i * 20)], [s * 0.35, Z(324 + i * 20)]], 0.009, 0.04));
  }
  raya(VISTAS.arriba, [[-0.6, Z(70)], [0, Z(52)], [0.6, Z(70)]], 0.008);
  raya(VISTAS.arriba, [[-0.6, Z(1095)], [-0.62, Z(1215)], [0.62, Z(1215)], [0.6, Z(1095)]], 0.008);

  // ---- morro ----
  for (const s of [1, -1]) {
    const faro = sim([[0.46, 0.8], [0.6, 0.845], [0.82, 0.81], [0.84, 0.66], [0.72, 0.6], [0.52, 0.625]], s);
    P('junta', pieza(VISTAS.morro, faro.map(([x, y]) => [s * 0.65 + (x - s * 0.65) * 1.09, 0.72 + (y - 0.72) * 1.13]), 0.007, 0.04));
    P('negro', pieza(VISTAS.morro, faro, 0.011, 0.04));
    P('lente', pieza(VISTAS.morro, circulo(s * 0.56, 0.715, 0.07), 0.017, 0.025), pieza(VISTAS.morro, circulo(s * 0.71, 0.73, 0.062), 0.017, 0.025));
    P('negro', bisel(VISTAS.morro, faro, 0.024, 0.016));
    for (const [x, y, r] of [[0.56, 0.715, 0.07], [0.71, 0.73, 0.062], [0.715, 0.385, 0.066]]) { const o = lupa(VISTAS.morro, s * x, y, r); if (o) { P('lente', o.lente); P('negro', o.aro); } }
    P('negro', bisel(VISTAS.morro, sim([[0.58, 0.5], [0.86, 0.51], [0.84, 0.26], [0.6, 0.27]], s), 0.026, 0.018));
    P('junta', pieza(VISTAS.morro, sim([[0.58, 0.5], [0.86, 0.51], [0.84, 0.26], [0.6, 0.27]], s), 0.009, 0.04));
    P('negro', pieza(VISTAS.morro, circulo(s * 0.715, 0.385, 0.082), 0.013, 0.025));
    P('lente', pieza(VISTAS.morro, circulo(s * 0.715, 0.385, 0.064), 0.018, 0.025));
  }
  P('junta', pieza(VISTAS.morro, [[-0.34, 0.73], [0.34, 0.73], [0.3, 0.6], [-0.3, 0.6]], 0.008, 0.04));
  P('negro', pieza(VISTAS.morro, circulo(0, 0.665, 0.05, 24).map(([x, y]) => [x * 1.6, y]), 0.013, 0.02));
  P('junta', pieza(VISTAS.morro, caja(-0.54, 0.25, 0.54, 0.5, 0.05), 0.008, 0.05));
  for (let i = 0; i < 5; i++) P('negro', pieza(VISTAS.morro, caja(-0.5, 0.285 + i * 0.042, 0.5, 0.3 + i * 0.042, 0.002), 0.014, 0.06));
  P('negro', pieza(VISTAS.morro, caja(-0.86, 0.14, 0.86, 0.21, 0.008), 0.008, 0.06));
  P('negro', bisel(VISTAS.morro, [[-0.34, 0.73], [0.34, 0.73], [0.3, 0.6], [-0.3, 0.6]], 0.026, 0.016), rejilla(VISTAS.morro, 0.6, 0.73, 0.29, 0.33, { filas: 3, columnas: 9 }));
  P('negro', bisel(VISTAS.morro, caja(-0.54, 0.25, 0.54, 0.5, 0.05), 0.03, 0.022));
  P('negro', rejilla(VISTAS.morro, 0.26, 0.49, 0.51, 0.51, { filas: 4, columnas: 13, sobre: 0.022, radio: 0.006 }));

  // ---- zaga ----
  for (const s of [1, -1]) {
    const piloto = sim([[0.46, 0.99], [0.72, 1.03], [0.82, 0.96], [0.8, 0.8], [0.52, 0.8]], s);
    P('junta', pieza(VISTAS.zaga, piloto, 0.007, 0.04));
    P('rojo', pieza(VISTAS.zaga, sim([[0.5, 0.965], [0.72, 0.995], [0.79, 0.945], [0.775, 0.83], [0.54, 0.83]], s), 0.011, 0.04));
    P('negro', bisel(VISTAS.zaga, piloto, 0.022, 0.015));
    { const o = lupa(VISTAS.zaga, s * 0.6, 0.895, 0.062, 0.02); if (o) { P('rojo', o.lente); P('negro', o.aro); } }
    P('lente', pieza(VISTAS.zaga, circulo(s * 0.6, 0.895, 0.05), 0.016, 0.025)); P('rojoOsc', pieza(VISTAS.zaga, circulo(s * 0.6, 0.895, 0.034), 0.02, 0.02));
  }
  P('lente', pieza(VISTAS.zaga, caja(-0.22, 0.55, 0.22, 0.68, 0.008), 0.012, 0.05));
  P('negro', pieza(VISTAS.zaga, [[-0.84, 0.46], [0.84, 0.46], [0.74, 0.24], [-0.74, 0.24]], 0.009, 0.06));
  return { chapa: viva(chapa), cab: viva(cab), piezas };
}

export function montarSubaru(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  // cuña extruida a lo ancho, con perfil [z, y]
  const cuna = (pts, ancho, mat, y = 0, z = 0) => { const f = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(f, { depth: ancho, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); g.translate(0, 0, -ancho / 2); g.rotateY(-Math.PI / 2); return pon(g, mat, 0, y, z); };
  // montantes delanteros: tapan la unión entre el parabrisas y las ventanillas
  for (const s of [1, -1]) {
    const pts = [442, 480, 520, 565, 612, 660].map((px) => { const p = cabina(px)[4]; return new THREE.Vector3(s * (p[0] + 0.004), p[1] + comba(p[0], px), Z(px)); });
    pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 8, false), mPint, 0, 0, 0);
  }
  // aletas anchas
  const mAleta = mPint.clone(); mAleta.side = THREE.DoubleSide;
  const [der, izq] = aletas(0.45, 0.89, 1.005);
  for (const g of [der, izq]) for (const r of RUEDAS) pon(g, mAleta, 0, 0.44, Z(r.x));
  const forro = mats.liso({ color: 0x07080b, roughness: 1 });
  for (const s of [1, -1]) for (const r of RUEDAS) pon(new THREE.CircleGeometry(r.r / S + 0.005, 28, 0, Math.PI), forro, s * 0.545, Y(r.y), Z(r.x), 0, Math.PI / 2);
  // toma del capó y del techo
  cuna([[Z(200), Y(748)], [Z(214), Y(712)], [Z(330), Y(712)], [Z(372), Y(728)], [Z(372), Y(748)]], 0.62, mPint);
  caj(0.52, 0.07, 0.02, mats.junta, 0, Y(728), Z(206), -0.35);
  cuna([[Z(560), Y(600)], [Z(578), Y(568)], [Z(650), Y(568)], [Z(700), Y(583)], [Z(700), Y(592)]], 0.34, mPint);
  caj(0.28, 0.05, 0.02, mats.junta, 0, Y(582), Z(568), -0.4);
  pon(new THREE.CylinderGeometry(0.006, 0.01, 0.42, 6), mNegro, 0.18, Y(540), Z(760), -0.6);
  // retrovisores, faldillas, escape, labio y difusor
  for (const s of [1, -1]) {
    caj(0.14, 0.03, 0.05, mNegro, s * 0.86, Y(722), Z(462));
    pon(new THREE.SphereGeometry(1, 20, 14), mPint, s * 0.99, Y(700), Z(466), 0, s * 0.2).scale.set(0.11, 0.065, 0.085);
    pon(new THREE.SphereGeometry(1, 16, 10), mats.junta, s * 0.99, Y(700), Z(466) - 0.05, 0, s * 0.2).scale.set(0.09, 0.048, 0.045);
    for (const r of RUEDAS) caj(0.28, 0.17, 0.02, mats.rojoOsc, s * 0.82, 0.285, Z(r.x) - 0.47);
    caj(0.07, 0.07, 1.6, mNegro, s * 0.9, 0.3, 0.03);
  }
  caj(1.45, 0.04, 0.2, mNegro, 0, 0.23, Z(66));
  for (const x of [-0.42, -0.14, 0.14]) caj(0.022, 0.13, 0.24, mNegro, x, 0.3, Z(1205));
}
// gran alerón de rally: ala alta con derivas grandes sobre el maletero
export function aleronSubaru(grupo, mPint, mNegro) {
  const pon = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; grupo.add(m); };
  pon(new THREE.BoxGeometry(1.4, 0.045, 0.34), mPint, 0, Y(634), Z(1180), 0.16);
  pon(new THREE.BoxGeometry(1.36, 0.03, 0.14), mNegro, 0, Y(668), Z(1150), 0.3);
  const f = new THREE.Shape([[0.2, -0.19], [0.14, -0.04], [-0.02, 0.09], [-0.19, 0.09], [-0.2, -0.05], [-0.12, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(f, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); g.translate(0, 0, -0.02); g.rotateY(-Math.PI / 2);
  for (const s of [1, -1]) pon(g, mPint, s * 0.72, Y(645), Z(1175));
  pon(new THREE.BoxGeometry(0.05, 0.16, 0.14), mNegro, 0, Y(670), Z(1165));
}
