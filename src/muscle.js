// Muscle V8 (diseño propio, al estilo de los cupés americanos de finales de los 60). Medidas en metros: z delante positivo.
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa, cordon } from './relieve.js';
import { curva, perfil, tubo, espejo, viva, proyector, caja, circulo, aletas, materiales } from './molde.js';

const ancho = curva([[-2.25, 0.82], [-2.05, 0.93], [-1.25, 0.99], [-0.4, 0.92], [0.6, 0.91], [1.45, 0.96], [2.1, 0.93], [2.3, 0.86]]);
const hombro = curva([[-2.25, 0.93], [-1.9, 1.02], [-1.25, 1.06], [-0.6, 0.99], [0.5, 0.97], [1.45, 0.95], [2.1, 0.88], [2.3, 0.82]]);
const centro = curva([[-2.25, 0.96], [-1.9, 1.04], [-1.45, 1.05], [-0.4, 1.01], [0.5, 1.02], [1.45, 0.99], [2.1, 0.91], [2.3, 0.84]]);
const bajo = curva([[-2.25, 0.46], [-2.0, 0.3], [2.0, 0.27], [2.3, 0.36]]);
export const RUEDAS_M = [{ z: 1.45, y: 0.4, r: 0.45 }, { z: -1.3, y: 0.42, r: 0.455 }];
const Z0 = 0.55, Z1 = -1.72;   // habitáculo: base del parabrisas y base de la luneta
const techo = curva([[-1.72, 1.04], [-1.45, 1.2], [-1.05, 1.38], [-0.55, 1.45], [-0.15, 1.43], [0.2, 1.27], [0.55, 1.01]]);
const anchoBase = curva([[-1.72, 0.74], [-0.6, 0.83], [0.55, 0.8]]);
const anchoTecho = curva([[-1.72, 0.7], [-1.05, 0.62], [-0.15, 0.63], [0.55, 0.77]]);

function seccion(z) {
  const w = ancho(z), ys = hombro(z), yc = centro(z), base = bajo(z);
  let yb = base, paso = 0, labio = 0;
  for (const r of RUEDAS_M) {
    const dx = Math.abs(z - r.z);
    if (dx < r.r) { const a = r.y + Math.sqrt(r.r * r.r - dx * dx); if (a > yb) { yb = a; paso = 1; } }
    if (dx < r.r + 0.15) labio = Math.max(labio, 0.025 * (1 - Math.max(0, dx - r.r * 0.6) / (r.r * 0.4 + 0.15)));
  }
  yb = Math.min(yb, ys - 0.06);
  const h = ys - yb, dentro = paso ? Math.min(w - 0.34, 0.54) : w * 0.84;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.96 + labio, yb], [w * 0.995 + labio, yb + h * 0.16], [w * 0.975 + labio * 0.6, yb + h * 0.5], [w + labio * 0.4, yb + h * 0.78],
    [w * 0.99 + labio * 0.1, ys - Math.min(0.035, h * 0.14)], [w * 0.95, ys + 0.008], [w * 0.8, ys + (yc - ys) * 0.5 + 0.01], [w * 0.52, yc + 0.004], [w * 0.25, yc], [0, yc]
  ];
}
function cabina(z) {
  const yr = techo(z), yb = centro(z) - 0.05, wb = anchoBase(z), wt = anchoTecho(z), h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.34), mez = (a, b) => a + (b - a) * k;
  return [
    [0, yb], [wb + 0.014, yb], [mez(wb, wb - (wb - wt) * 0.28), yb + h * 0.33], [mez(wb * 0.95, wt + 0.045), yb + h * 0.76],
    [mez(wb * 0.88, wt + 0.022), yr - h * 0.08], [mez(wb * 0.78, wt - 0.035), yr - h * 0.02], [wt * 0.5, yr - h * 0.004], [0, yr]
  ];
}

let CACHE = null;
function construir() {
  const zs = []; for (let z = 2.3; z > -2.25; z -= 0.045) zs.push(z);
  for (const r of RUEDAS_M) for (const e of [-1, 1]) for (const d of [-0.008, 0.003, 0.018, 0.048]) zs.push(r.z + e * (r.r - d));
  zs.push(-2.25); zs.sort((a, b) => b - a);
  const chapa = tubo(zs.map((z) => espejo(perfil(seccion(z), 2), z)));
  const zc = []; for (let z = Z0; z > Z1; z -= 0.055) zc.push(z); zc.push(Z1);
  const cab = tubo(zc.map((z) => espejo(perfil(cabina(z), 3), z)));
  const { VISTAS, VENT, LUNAS, pieza } = proyector(chapa, cab);
  const piezas = { cristal: [], negro: [], junta: [], lente: [], cromo: [], rojo: [], rojoOsc: [], ambar: [], pintura: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  const raya = (v, pts, g = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };

  // ---- costados (contornos [z, altura]) ----
  const marcoL = [[0.34, 1.07], [0.14, 1.23], [-0.2, 1.365], [-0.6, 1.385], [-1.02, 1.32], [-1.22, 1.17], [-1.2, 1.07]];
  const ventD = [[0.26, 1.095], [0.1, 1.22], [-0.2, 1.33], [-0.48, 1.34], [-0.48, 1.095]];
  const ventT = [[-0.56, 1.095], [-0.56, 1.34], [-0.98, 1.29], [-1.14, 1.17], [-1.1, 1.095]];
  for (const s of [1, -1]) {
    const v = VENT[s]; P('junta', pieza(v, marcoL, 0.017, 0.028)); P('cristal', pieza(v, ventD, 0.024, 0.028), pieza(v, ventT, 0.024, 0.028));
    const l = VISTAS.lado(s);
    raya(l, [[0.44, 0.98], [0.52, 0.72], [0.48, 0.42], [-0.66, 0.42], [-0.72, 0.72], [-0.64, 0.98]]);
    P('junta', pieza(l, caja(-0.55, 0.8, -0.34, 0.845, 0.008), 0.01));
    P('negro', pieza(l, caja(-0.75, 0.31, 0.95, 0.38, 0.008), 0.009));
    for (let i = 0; i < 3; i++) P('junta', pieza(l, [[-0.84 - i * 0.1, 0.92], [-0.8 - i * 0.1, 0.92], [-0.86 - i * 0.1, 0.62], [-0.9 - i * 0.1, 0.62]], 0.01));   // branquias delante de la rueda trasera
    P('ambar', pieza(l, caja(2.04, 0.66, 2.16, 0.72, 0.008), 0.01));
  }
  // parabrisas, luneta, juntas del capó y del maletero (contornos [x, z])
  const lunaD = [[-0.7, 0.44], [0, 0.49], [0.7, 0.44], [0.58, 0.03], [0, 0.07], [-0.58, 0.03]];
  const lunaT = [[-0.56, -1.14], [0, -1.11], [0.56, -1.14], [0.64, -1.58], [0, -1.62], [-0.64, -1.58]];
  for (const l of [lunaD, lunaT]) { const cz = l.reduce((a, p) => a + p[1], 0) / l.length; P('junta', pieza(LUNAS, l.map(([x, z]) => [x * 1.05, cz + (z - cz) * 1.08]), 0.02, 0.026)); P('cristal', pieza(LUNAS, l, 0.027, 0.026)); }
  for (const s of [1, -1]) raya(VISTAS.arriba, [[s * 0.66, 2.16], [s * 0.7, 1.4], [s * 0.72, 0.62]]);
  raya(VISTAS.arriba, [[-0.66, 2.16], [0, 2.18], [0.66, 2.16]]);
  raya(VISTAS.arriba, [[-0.62, -1.8], [-0.64, -2.14], [0.64, -2.14], [0.62, -1.8]]);

  // ---- capó: nervios, branquias y cierres ----
  for (const s of [1, -1]) {
    P('pintura', cordon(VISTAS.arriba, [[s * 0.49, 0.66], [s * 0.49, 1.35], [s * 0.43, 2.1]], 0.012, 0.022));
    P('junta', cordon(VISTAS.arriba, [[s * 0.53, 0.66], [s * 0.53, 1.35], [s * 0.47, 2.1]], 0.008, 0.006));
    for (let i = 0; i < 5; i++) { const z = 0.82 + i * 0.1; const g = [[s * 0.57, z], [s * 0.71, z - 0.015], [s * 0.71, z + 0.03], [s * 0.57, z + 0.045]]; P('junta', pieza(VISTAS.arriba, g, 0.01, 0.03)); P('pintura', cordon(VISTAS.arriba, [g[3], g[2]], 0.022, 0.012)); }
  }

  // ---- morro: calandra a todo lo ancho con cuatro faros redondos ----
  const calandra = [[-0.8, 0.8], [0.8, 0.8], [0.76, 0.56], [-0.76, 0.56]];
  P('junta', pieza(VISTAS.morro, calandra, 0.009, 0.05));
  P('negro', bisel(VISTAS.morro, calandra, 0.028, 0.022), rejilla(VISTAS.morro, 0.57, 0.79, 0.36, 0.38, { filas: 4, columnas: 11, sobre: 0.024, radio: 0.007 }));
  for (const x of [-0.66, -0.49, 0.49, 0.66]) { P('lente', pieza(VISTAS.morro, circulo(x, 0.68, 0.062), 0.018, 0.025)); const o = lupa(VISTAS.morro, x, 0.68, 0.072, 0.026); if (o) { P('lente', o.lente); P('negro', o.aro); } }
  P('negro', pieza(VISTAS.morro, caja(-0.84, 0.43, 0.84, 0.52, 0.02), 0.03, 0.05));   // paragolpes
  P('junta', pieza(VISTAS.morro, [[-0.46, 0.41], [0.46, 0.41], [0.4, 0.31], [-0.4, 0.31]], 0.009, 0.05));
  for (const s of [1, -1]) P('ambar', pieza(VISTAS.morro, caja(s * 0.68 - 0.07, 0.345, s * 0.68 + 0.07, 0.395, 0.01), 0.012, 0.03));

  // ---- zaga: tres pilotos verticales por lado sobre un panel negro ----
  const panel = [[-0.78, 0.9], [0.78, 0.9], [0.76, 0.64], [-0.76, 0.64]];
  P('junta', pieza(VISTAS.zaga, panel, 0.008, 0.05)); P('negro', bisel(VISTAS.zaga, panel, 0.026, 0.02));
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const x = s * (0.36 + i * 0.14), c = caja(x - 0.045, 0.68, x + 0.045, 0.86, 0.015); P('rojo', pieza(VISTAS.zaga, c, 0.018, 0.03)); P('negro', bisel(VISTAS.zaga, c, 0.028, 0.012)); }
  P('lente', pieza(VISTAS.zaga, caja(-0.2, 0.69, 0.2, 0.84, 0.008), 0.014, 0.05));
  P('negro', pieza(VISTAS.zaga, caja(-0.82, 0.48, 0.82, 0.58, 0.02), 0.03, 0.05));
  return { chapa: viva(chapa), cab: viva(cab), piezas };
}

export function montarMuscle(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cil = (r, h, mat, x, y, z, rx, ry, rz, n = 20) => pon(new THREE.CylinderGeometry(r, r, h, n), mat, x, y, z, rx, ry, rz);
  const metal2 = () => mats.cromo;
  // aletas y forro de los pasos de rueda
  const mAleta = mPint.clone(); mAleta.side = THREE.DoubleSide;
  const forro = mats.liso({ color: 0x07080b, roughness: 1 });
  for (const r of RUEDAS_M) {
    for (const g of aletas(r.r + 0.01, 0.9, 1.01)) pon(g, mAleta, 0, r.y, r.z);
    for (const s of [1, -1]) pon(new THREE.CircleGeometry(r.r + 0.005, 28, 0, Math.PI), forro, s * 0.545, r.y, r.z, 0, Math.PI / 2);
  }
  // lomo central del capó, con la toma abierta hacia el parabrisas
  const lomoW = curva([[0.6, 0.43], [1.2, 0.42], [1.7, 0.4], [2.12, 0.36]]), lomoH = curva([[0.6, 0.085], [1.0, 0.075], [1.6, 0.055], [2.12, 0.004]]);
  const zl = []; for (let z = 2.12; z > 0.62; z -= 0.06) zl.push(z); zl.push(0.62);
  const lomo = viva(tubo(zl.map((z) => { const w = lomoW(z), b = centro(z) - 0.03, t = centro(z) + lomoH(z); return espejo(perfil([[0, b], [w * 0.96, b], [w, b + 0.025], [w * 0.86, t - 0.014], [w * 0.72, t], [w * 0.36, t + 0.004], [0, t + 0.005]], 3), z); })));
  const mLomo = pon(lomo, mPint, 0, 0, 0); mLomo.userData.loft = true;
    caj(0.46, 0.05, 0.02, mats.junta, 0, centro(0.62) + 0.045, 0.612);
  for (const x of [-0.14, 0, 0.14]) caj(0.018, 0.05, 0.03, metal2(), x, centro(0.62) + 0.045, 0.61);
  // cierres de capó: arandela y pasador cromados
  for (const s of [1, -1]) { cil(0.042, 0.012, metal2(), s * 0.6, centro(1.98) + 0.012, 1.98, 0, 0, 0); cil(0.012, 0.035, mats.negro, s * 0.6, centro(1.98) + 0.03, 1.98, 0, 0, 0); caj(0.09, 0.01, 0.016, metal2(), s * 0.6, centro(1.98) + 0.046, 1.98, 0, s * 0.7); }
  // compresor asomando del capó: base, carcasa estriada, toma con dos bocas y polea
  const metal = mats.cromo;
  caj(0.46, 0.06, 0.62, mats.junta, 0, 1.02, 1.2);
  caj(0.34, 0.14, 0.44, metal, 0, 1.11, 1.2);
  for (let i = -2; i <= 2; i++) caj(0.025, 0.03, 0.46, mats.negro, i * 0.064, 1.19, 1.2);
  caj(0.42, 0.11, 0.24, mats.negro, 0, 1.25, 1.22);
  for (const s of [1, -1]) { cil(0.07, 0.05, metal, s * 0.1, 1.25, 1.355, Math.PI / 2); cil(0.052, 0.052, forro, s * 0.1, 1.25, 1.36, Math.PI / 2); }
  cil(0.07, 0.05, mats.negro, 0, 1.11, 1.46, Math.PI / 2); cil(0.03, 0.06, metal, 0, 1.11, 1.465, Math.PI / 2);
  // retrovisores, spoiler de morro y labio de la zaga
  for (const s of [1, -1]) {
    caj(0.14, 0.03, 0.05, mNegro, s * 0.9, 1.06, 0.3);
    pon(new THREE.SphereGeometry(1, 20, 14), mPint, s * 1.0, 1.11, 0.3, 0, s * 0.2).scale.set(0.09, 0.06, 0.08);
  }
  caj(1.5, 0.035, 0.24, mNegro, 0, 0.27, 2.2);
  caj(1.2, 0.03, 0.3, mNegro, 0, 0.29, -2.08);
}
// alerón de serie: cola de pato pintada
export function aleronMuscle(grupo, mPint, mNegro) {
  const f = new THREE.Shape([[-2.28, 1.11], [-2.2, 1.14], [-1.9, 1.045], [-2.22, 1.0]].map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(f, { depth: 1.56, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }); g.translate(0, 0, -0.78); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mPint); m.castShadow = true; grupo.add(m);
}
