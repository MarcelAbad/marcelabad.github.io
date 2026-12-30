// Superdeportivo en cuña (referencia: Huracán): medidas de un plano de cuatro vistas.
// Planta y lado en píxeles del plano: z = (810 - x) / 281 (delante positivo), altura = (562 - y) / 281.
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa } from './relieve.js';
import { curva, perfil, tubo, espejo, viva, proyector, caja, aletas, materiales } from './molde.js';

const S = 281, Z = (px) => (810 - px) / S, Y = (py) => (562 - py) / S + 0.05, W = (px) => px / S;

const ancho = curva([[170, 150], [185, 185], [215, 215], [260, 240], [320, 260], [380, 270], [470, 274], [560, 266], [700, 260], [900, 258], [1000, 262], [1100, 274], [1200, 277], [1320, 272], [1400, 258], [1437, 238]]);
const hombro = curva([[170, 452], [200, 438], [260, 404], [330, 370], [420, 343], [500, 337], [600, 345], [700, 340], [800, 328], [900, 318], [1000, 298], [1100, 290], [1200, 290], [1300, 296], [1400, 303], [1437, 350]]);
const centro = curva([[170, 450], [182, 437], [233, 402], [289, 371], [373, 335], [452, 325], [540, 323], [700, 322], [900, 308], [1000, 288], [1100, 270], [1200, 278], [1300, 290], [1400, 302], [1437, 348]]);
const bajo = curva([[170, 498], [185, 515], [400, 519], [1090, 520], [1180, 512], [1300, 500], [1400, 478], [1437, 445]]);
const RUEDAS = [{ x: 464, y: 461, r: 112 }, { x: 1203, y: 459, r: 115 }];
const techo = curva([[452, 325], [514, 294], [598, 265], [680, 236], [715, 227], [770, 222], [830, 221], [890, 225], [990, 236], [1100, 253], [1180, 270], [1240, 284]]);
const anchoBase = curva([[452, 195], [530, 232], [660, 234], [800, 224], [900, 212], [1000, 196], [1100, 176], [1240, 150]]);
const anchoTecho = curva([[452, 188], [560, 192], [660, 178], [800, 168], [900, 160], [1000, 148], [1100, 134], [1240, 122]]);

// media sección: costado con el pliegue bajo y el hombro afilado del Huracán
function seccion(x) {
  const w = W(ancho(x)), ys = Y(hombro(x)), yc = Y(centro(x)), base = Y(bajo(x));
  let yb = base, paso = 0, labio = 0;
  for (const r of RUEDAS) {
    const dx = Math.abs(x - r.x);
    if (dx < r.r) { const a = Y(r.y) + Math.sqrt(r.r * r.r - dx * dx) / S; if (a > yb) { yb = a; paso = 1; } }
    if (dx < r.r + 30) labio = Math.max(labio, 0.03 * (1 - Math.max(0, dx - r.r * 0.6) / (r.r * 0.4 + 30)));
  }
  const h = ys - yb, dentro = paso ? Math.min(w - 0.34, 0.55) : w * 0.8;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.955 + labio, yb], [w * 0.99 + labio, yb + h * 0.16], [w * 0.945 + labio * 0.7, yb + h * 0.46], [w * 0.985 + labio * 0.5, yb + h * 0.7],
    [w + labio * 0.2, ys - Math.min(0.05, h * 0.15)], [w * 0.945, ys + 0.004], [w * 0.76, ys + (yc - ys) * 0.35 + 0.006], [w * 0.5, ys + (yc - ys) * 0.8 + 0.01], [w * 0.24, yc - 0.004], [0, yc]
  ];
}
function cabina(x) {
  const yr = Y(techo(x)), yb = Y(centro(x)) - 0.06, wb = W(anchoBase(x)), wt = W(anchoTecho(x)), h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.32), mez = (a, b) => a + (b - a) * k;
  return [
    [0, yb], [wb + 0.014, yb], [mez(wb, wb - (wb - wt) * 0.32), yb + h * 0.34], [mez(wb * 0.95, wt + 0.05), yb + h * 0.76],
    [mez(wb * 0.88, wt + 0.022), yr - h * 0.085], [mez(wb * 0.78, wt - 0.04), yr - h * 0.02], [wt * 0.5, yr - h * 0.004], [0, yr]
  ];
}
const comba = (x, px) => {
  const u = Math.min(1, Math.abs(x) / 0.85), f = Math.max(0, (600 - px) / 148), t = Math.max(0, (px - 1050) / 190);
  return 0.16 * (0.55 - u * u) * Math.min(1, f) - 0.06 * (0.55 - u * u) * Math.min(1, t);
};

let CACHE = null;
function construir() {
  const xs = []; for (let x = 170; x < 1437; x += 11) xs.push(x);
  for (const r of RUEDAS) for (const e of [-1, 1]) for (const d of [-2, 0.6, 5, 13]) xs.push(r.x + e * (r.r - d));
  xs.push(176, 184, 1430, 1437); xs.sort((a, b) => a - b);
  const chapa = tubo(xs.map((x) => espejo(perfil(seccion(x), 2), Z(x))));
  const xc = []; for (let x = 452; x < 1240; x += 16) xc.push(x); xc.push(1240);
  const cab = tubo(xc.map((x) => espejo(perfil(cabina(x), 3), Z(x), (w) => comba(w, x))));
  const { VISTAS, VENT, LUNAS, pieza } = proyector(chapa, cab);
  const piezas = { cristal: [], negro: [], junta: [], lente: [], cromo: [], rojo: [], rojoOsc: [], ambar: [], pintura: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);
  const lin = (pts) => pts.map(([x, y]) => [Z(x), Y(y)]);                 // puntos de la vista lateral
  const plan = (pts) => pts.map(([h, x]) => [W(h), Z(x)]);                // puntos de la planta [media anchura, x]
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  const raya = (v, pts, g = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };

  // costados: lunas, puerta, tomas de aire
  const marco = lin([[505, 327], [598, 272], [700, 240], [830, 233], [985, 248], [1035, 274], [1095, 297], [900, 320], [700, 336]]);
  const ventD = lin([[532, 322], [610, 280], [690, 254], [760, 246], [830, 244], [877, 249], [898, 311], [700, 327]]);
  const ventT = lin([[897, 256], [974, 261], [1000, 292], [915, 308]]);
  for (const s of [1, -1]) {
    const v = VENT[s]; P('junta', pieza(v, marco, 0.006)); P('cristal', pieza(v, ventD, 0.012), pieza(v, ventT, 0.012));
    const l = VISTAS.lado(s);
    raya(l, lin([[592, 344], [580, 420], [582, 470], [592, 495], [800, 491], [890, 478], [930, 435], [962, 372], [967, 340]]));
    P('junta', pieza(l, lin([[878, 362], [950, 350], [953, 362], [881, 375]]), 0.009));
    P('junta', pieza(l, lin([[905, 450], [960, 444], [1090, 468], [1085, 478], [1000, 492], [950, 500]]), 0.009));   // toma baja delante de la rueda trasera
    P('junta', pieza(l, lin([[955, 318], [1040, 300], [1096, 297], [1030, 325], [968, 342]]), 0.009));                // toma tras la ventanilla
    P('negro', pieza(l, lin([[585, 502], [1088, 503], [1088, 522], [585, 522]]), 0.008));
    raya(l, lin([[600, 492], [760, 478], [905, 452]]), 0.007);
  }
  // planta: parabrisas, tapa del motor con lamas, pliegues del capó
  const luna = [[-212, 512], [-155, 482], [0, 470], [155, 482], [212, 512], [178, 660], [0, 668], [-178, 660]];
  P('junta', pieza(LUNAS, plan(luna.map(([h, x]) => [h * 1.07, 570 + (x - 570) * 1.1])), 0.008, 0.045)); P('cristal', pieza(LUNAS, plan(luna), 0.014, 0.045));
  P('junta', pieza(VISTAS.arriba, plan([[-95, 1000], [95, 1000], [132, 1060], [112, 1290], [-112, 1290], [-132, 1060]]), 0.012, 0.05));
  for (const x of [1075, 1145, 1215]) P('pintura', pieza(VISTAS.arriba, plan([[-134, x], [134, x], [130, x + 22], [-130, x + 22]]), 0.022, 0.05));
  for (const s of [1, -1]) {
    raya(VISTAS.arriba, plan([[s * 92, 345], [s * 108, 400], [s * 118, 440]]), 0.014);
    raya(VISTAS.arriba, plan([[s * 70, 200], [s * 150, 320], [s * 215, 440], [s * 225, 500]]), 0.008);
    raya(VISTAS.arriba, plan([[s * 115, 700], [s * 105, 850], [s * 95, 995]]), 0.008);
  }
  raya(VISTAS.arriba, plan([[-70, 200], [0, 190], [70, 200]]), 0.008);

  // ---- morro ---- (x, altura)
  for (const s of [1, -1]) {
    const faro = sim([[0.47, 0.575], [0.6, 0.655], [0.8, 0.715], [0.84, 0.695], [0.74, 0.595], [0.54, 0.55]], s);
    P('junta', pieza(VISTAS.morro, faro, 0.009, 0.035));
    P('negro', bisel(VISTAS.morro, faro, 0.022, 0.011)); { const o = lupa(VISTAS.morro, s * 0.7, 0.648, 0.04, 0.02); if (o) { P('lente', o.lente); P('negro', o.aro); } }
    P('pintura', bisel(VISTAS.morro, sim([[0.36, 0.415], [0.82, 0.5], [0.86, 0.45], [0.8, 0.235], [0.53, 0.235]], s), 0.024, 0.02));
    for (const [y, x0, x1] of [[0.285, 0.55, 0.78], [0.345, 0.5, 0.8], [0.405, 0.5, 0.81]]) P('negro', bisel(VISTAS.morro, sim([[x0, y], [x1, y + 0.03]], s), 0.028, 0.008));
    P('lente', pieza(VISTAS.morro, sim([[0.52, 0.583], [0.61, 0.64], [0.635, 0.63], [0.565, 0.58], [0.66, 0.585], [0.655, 0.575], [0.545, 0.567]], s), 0.015, 0.025));
    P('lente', pieza(VISTAS.morro, sim([[0.655, 0.655], [0.775, 0.695], [0.8, 0.688], [0.715, 0.637], [0.74, 0.665], [0.665, 0.643]], s), 0.015, 0.025));
    P('junta', pieza(VISTAS.morro, sim([[0.36, 0.415], [0.82, 0.5], [0.86, 0.45], [0.8, 0.235], [0.53, 0.235]], s), 0.009, 0.04));   // tomas laterales
    P('pintura', pieza(VISTAS.morro, sim([[0.47, 0.31], [0.83, 0.36], [0.82, 0.38], [0.45, 0.335]], s), 0.02, 0.04));                // lama que las cruza
  }
  P('junta', pieza(VISTAS.morro, [[-0.34, 0.37], [0.34, 0.37], [0.44, 0.235], [-0.44, 0.235]], 0.009, 0.05));
  P('negro', pieza(VISTAS.morro, caja(-0.86, 0.19, 0.86, 0.228, 0.006), 0.009, 0.06));
  P('negro', bisel(VISTAS.morro, [[-0.34, 0.37], [0.34, 0.37], [0.44, 0.235], [-0.44, 0.235]], 0.028, 0.018));
  P('negro', rejilla(VISTAS.morro, 0.24, 0.365, 0.42, 0.33, { filas: 3, columnas: 9, sobre: 0.022, radio: 0.005 }));
  P('cromo', pieza(VISTAS.morro, [[-0.045, 0.53], [0, 0.545], [0.045, 0.53], [0.03, 0.48], [0, 0.465], [-0.03, 0.48]], 0.012, 0.02));

  // ---- zaga ----
  P('junta', pieza(VISTAS.zaga, [[-0.86, 0.79], [-0.7, 0.86], [0.7, 0.86], [0.86, 0.79], [0.78, 0.72], [-0.78, 0.72]], 0.008, 0.05));
  P('negro', bisel(VISTAS.zaga, [[-0.86, 0.79], [-0.7, 0.86], [0.7, 0.86], [0.86, 0.79], [0.78, 0.72], [-0.78, 0.72]], 0.026, 0.014));
  P('negro', rejilla(VISTAS.zaga, 0.72, 0.86, 0.44, 0.44, { filas: 4, columnas: 7, sobre: 0.022, radio: 0.007 }));
  P('negro', bisel(VISTAS.zaga, [[-0.84, 0.52], [-0.4, 0.47], [0.4, 0.47], [0.84, 0.52], [0.76, 0.28], [-0.76, 0.28]], 0.03, 0.022));   // rejilla de lado a lado
  for (const s of [1, -1]) {   // pilotos en Y
    P('rojo', pieza(VISTAS.zaga, sim([[0.48, 0.833], [0.72, 0.845], [0.83, 0.793], [0.81, 0.778], [0.71, 0.818], [0.48, 0.812]], s), 0.016, 0.03));
    P('rojo', pieza(VISTAS.zaga, sim([[0.6, 0.785], [0.71, 0.818], [0.72, 0.8], [0.62, 0.765]], s), 0.016, 0.03));
    P('rojo', pieza(VISTAS.zaga, sim([[0.62, 0.755], [0.76, 0.748], [0.76, 0.735], [0.62, 0.738]], s), 0.016, 0.03));
  }
  P('lente', pieza(VISTAS.zaga, caja(-0.19, 0.53, 0.19, 0.66, 0.008), 0.012, 0.05));
  P('negro', pieza(VISTAS.zaga, [[-0.84, 0.52], [-0.4, 0.47], [0.4, 0.47], [0.84, 0.52], [0.76, 0.28], [-0.76, 0.28]], 0.009, 0.06));
  return { chapa: viva(chapa), cab: viva(cab), piezas };
}

export function montarHuracan(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));

  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  // aletas
  const mAleta = mPint.clone(); mAleta.side = THREE.DoubleSide;
  const [der, izq] = aletas(0.4, 0.935, 1.008);
  for (const [s, g] of [[1, der], [-1, izq]]) for (const r of RUEDAS) pon(g, mAleta, 0, 0.415, Z(r.x));
  const forro = mats.liso({ color: 0x07080b, roughness: 1 });
  for (const s of [1, -1]) for (const r of RUEDAS) pon(new THREE.CircleGeometry(r.r / S + 0.005, 28, 0, Math.PI), forro, s * 0.555, Y(r.y), Z(r.x), 0, Math.PI / 2);
  // retrovisores sobre su pie
  for (const s of [1, -1]) {
    caj(0.26, 0.025, 0.06, mNegro, s * 0.9, Y(318), Z(645), 0, 0, s * 0.3);
    pon(new THREE.SphereGeometry(1, 20, 14), mPint, s * 1.04, Y(300), Z(652), 0, s * 0.25, s * 0.08).scale.set(0.105, 0.048, 0.085);
    pon(new THREE.SphereGeometry(1, 16, 10), mNegro, s * 1.04, Y(300), Z(652) - 0.05, 0, s * 0.25, s * 0.08).scale.set(0.085, 0.036, 0.045);
  }
  // splitter, faldones, difusor y cuatro salidas de escape
  const zm = Z(170);
  const placa = (pts, y, alto, mat) => { const f = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g = new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: false }); g.rotateX(-Math.PI / 2); pon(g, mat, 0, y, 0); };
  placa([[-0.88, zm - 0.34], [-0.78, zm - 0.06], [-0.55, zm + 0.04], [0.55, zm + 0.04], [0.78, zm - 0.06], [0.88, zm - 0.34]], 0.185, 0.024, mNegro);
  for (const s of [1, -1]) {
    caj(0.07, 0.07, 1.62, mNegro, s * 0.9, 0.23, -0.1);
  }
  for (const x of [-0.45, -0.15, 0.15, 0.45]) caj(0.022, 0.13, 0.32, mNegro, x, 0.29, Z(1400));
  caj(1.4, 0.026, 0.34, mNegro, 0, 0.35, Z(1392), -0.22);
}
// alerón de serie: labio alto sobre la zaga con dos soportes y derivas
export function aleronHuracan(grupo, mPint, mNegro) {
  const pon = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; grupo.add(m); };
  pon(new THREE.BoxGeometry(1.56, 0.035, 0.3), mPint, 0, Y(270), Z(1395), 0.1);
  for (const s of [1, -1]) { pon(new THREE.BoxGeometry(0.035, 0.12, 0.34), mNegro, s * 0.79, Y(276), Z(1392), 0.1); pon(new THREE.BoxGeometry(0.05, 0.14, 0.11), mNegro, s * 0.42, Y(291), Z(1385)); }
}
