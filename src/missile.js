// Drift Missile: cupé de derrape de competición (inspirado en el Silvia S15, sin logos) con kit ancho. Metros: z delante positivo.
import * as THREE from 'three';
import { marco as bisel, rejilla, lupa, cordon } from './relieve.js';
import { curva, perfil, tubo, espejo, viva, proyector, caja, circulo, aletas, materiales } from './molde.js';

const ancho = curva([[-2.2, 0.74], [-1.95, 0.87], [-1.25, 0.93], [-0.3, 0.86], [0.7, 0.87], [1.38, 0.91], [1.95, 0.84], [2.25, 0.62]]);
const hombro = curva([[-2.2, 0.86], [-1.8, 0.93], [-1.25, 0.95], [-0.3, 0.88], [0.7, 0.87], [1.38, 0.81], [1.9, 0.66], [2.25, 0.47]]);
const centro = curva([[-2.2, 0.91], [-1.85, 0.97], [-1.35, 0.95], [-0.3, 0.92], [0.8, 0.91], [1.4, 0.83], [1.95, 0.67], [2.25, 0.48]]);
const bajo = curva([[-2.2, 0.4], [-1.95, 0.25], [1.95, 0.2], [2.25, 0.24]]);
const RUEDAS = [{ z: 1.38, y: 0.38, r: 0.43 }, { z: -1.25, y: 0.39, r: 0.44 }];
const Z0 = 0.86, Z1 = -1.68;
const techo = curva([[-1.68, 0.94], [-1.3, 1.11], [-0.8, 1.28], [-0.3, 1.34], [0.1, 1.31], [0.46, 1.16], [0.86, 0.9]]);
const anchoBase = curva([[-1.68, 0.68], [-0.6, 0.79], [0.86, 0.73]]);
const anchoTecho = curva([[-1.68, 0.62], [-0.8, 0.56], [0.1, 0.57], [0.86, 0.69]]);

function seccion(z) {
  const w = ancho(z), ys = hombro(z), yc = centro(z), base = bajo(z);
  let yb = base, paso = 0, labio = 0;
  for (const r of RUEDAS) {
    const dx = Math.abs(z - r.z);
    if (dx < r.r) { const a = r.y + Math.sqrt(r.r * r.r - dx * dx); if (a > yb) { yb = a; paso = 1; } }
    if (dx < r.r + 0.15) labio = Math.max(labio, 0.02 * (1 - Math.max(0, dx - r.r * 0.6) / (r.r * 0.4 + 0.15)));
  }
  yb = Math.min(yb, ys - 0.045);
  const h = ys - yb, dentro = paso ? Math.min(w - 0.3, 0.52) : w * 0.82;
  return [
    [0, base], [dentro * 0.7, base], [dentro, paso ? yb - 0.02 : base],
    [w * 0.93 + labio, yb], [w * 0.985 + labio, yb + h * 0.16], [w + labio * 0.6, yb + h * 0.46], [w * 0.99 + labio * 0.4, yb + h * 0.72],
    [w * 0.95, ys - Math.min(0.04, h * 0.12)], [w * 0.88, ys + 0.012], [w * 0.72, ys + (yc - ys) * 0.55 + 0.016], [w * 0.48, yc + 0.012], [w * 0.24, yc + 0.002], [0, yc]
  ];
}
function cabina(z) {
  const yr = techo(z), yb = centro(z) - 0.05, wb = anchoBase(z), wt = anchoTecho(z), h = Math.max(0.02, yr - yb);
  const k = Math.min(1, h / 0.34), mez = (a, b) => a + (b - a) * k;
  return [
    [0, yb], [wb + 0.014, yb], [mez(wb, wb - (wb - wt) * 0.24), yb + h * 0.33], [mez(wb * 0.95, wt + 0.05), yb + h * 0.74],
    [mez(wb * 0.88, wt + 0.018), yr - h * 0.09], [mez(wb * 0.78, wt - 0.045), yr - h * 0.025], [wt * 0.5, yr - h * 0.004], [0, yr]
  ];
}

let CACHE = null;
function construir() {
  const zs = []; for (let z = 2.25; z > -2.2; z -= 0.045) zs.push(z);
  for (const r of RUEDAS) for (const e of [-1, 1]) for (const d of [-0.008, 0.003, 0.018, 0.048]) zs.push(r.z + e * (r.r - d));
  zs.push(-2.2); zs.sort((a, b) => b - a);
  const chapa = tubo(zs.map((z) => espejo(perfil(seccion(z), 3), z)));
  const zc = []; for (let z = Z0; z > Z1; z -= 0.05) zc.push(z); zc.push(Z1);
  const cab = tubo(zc.map((z) => espejo(perfil(cabina(z), 3), z)));
  const { VISTAS, VENT, LUNAS, pieza } = proyector(chapa, cab);
  const piezas = { cristal: [], negro: [], junta: [], lente: [], rojo: [], rojoOsc: [], ambar: [], carbono: [], magenta: [], blanco: [], optica: [] };
  const P = (mat, ...g) => piezas[mat].push(...g);
  const sim = (pts, s) => pts.map(([x, y]) => [s * x, y]);
  const raya = (v, pts, g = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g / 2, ny = dx / l * g / 2; P('junta', pieza(v, [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], 0.0075, 0.06)); } };

  // ---- ventanillas en una sola pieza que termina en punta, como el S15 ----
  const marcoL = [[0.7, 0.97], [0.42, 1.15], [0.02, 1.27], [-0.45, 1.28], [-0.9, 1.19], [-1.3, 1.02], [-1.12, 0.97]];
  const ventD = [[0.59, 0.99], [0.38, 1.13], [0.02, 1.24], [-0.4, 1.25], [-0.4, 0.99]];
  const ventT = [[-0.48, 0.99], [-0.48, 1.25], [-0.87, 1.17], [-1.18, 1.03], [-1.04, 0.99]];
  for (const s of [1, -1]) {
    const v = VENT[s]; P('junta', pieza(v, marcoL, 0.017, 0.028)); P('cristal', pieza(v, ventD, 0.024, 0.028), pieza(v, ventT, 0.024, 0.028));
    const l = VISTAS.lado(s);
    raya(l, [[0.68, 0.9], [0.74, 0.6], [0.72, 0.3], [-0.46, 0.3], [-0.55, 0.6], [-0.5, 0.9]]);
    P('junta', pieza(l, caja(-0.4, 0.68, -0.2, 0.72, 0.008), 0.012));
    // vinilo: cuchillas que salen de abajo y suben hacia la aleta trasera
    P('carbono', pieza(l, [[0.98, 0.24], [0.98, 0.36], [0.1, 0.38], [-0.75, 0.86], [-1.0, 0.9], [-0.7, 0.24]], 0.006, 0.05));
    P('magenta', pieza(l, [[0.6, 0.38], [0.36, 0.38], [-0.62, 0.93], [-0.36, 0.93]], 0.009, 0.05));
    P('blanco', pieza(l, [[0.84, 0.38], [0.72, 0.38], [-0.16, 0.87], [-0.04, 0.87]], 0.009, 0.05));
    P('magenta', pieza(l, [[-1.66, 0.62], [-1.86, 0.62], [-2.08, 0.9], [-1.88, 0.9]], 0.009, 0.04));
    P('blanco', pieza(l, [[-1.9, 0.56], [-1.98, 0.56], [-2.14, 0.76], [-2.06, 0.76]], 0.009, 0.04));
    for (let i = 0; i < 3; i++) P('junta', pieza(l, [[0.86 - i * 0.075, 0.82], [0.9 - i * 0.075, 0.82], [0.83 - i * 0.075, 0.56], [0.79 - i * 0.075, 0.56]], 0.013));
  }
  const lunaD = [[-0.63, 0.77], [0, 0.82], [0.63, 0.77], [0.5, 0.24], [0, 0.29], [-0.5, 0.24]];
  const lunaT = [[-0.48, -0.95], [0, -0.92], [0.48, -0.95], [0.57, -1.48], [0, -1.53], [-0.57, -1.48]];
  for (const l of [lunaD, lunaT]) { const cz = l.reduce((a, p) => a + p[1], 0) / l.length; P('junta', pieza(LUNAS, l.map(([x, z]) => [x * 1.05, cz + (z - cz) * 1.08]), 0.02, 0.026)); P('cristal', pieza(LUNAS, l, 0.027, 0.026)); }
  P('blanco', pieza(LUNAS, [[-0.45, 0.33], [0, 0.37], [0.45, 0.33], [0.46, 0.43], [0, 0.47], [-0.46, 0.43]], 0.034, 0.03));   // banda del parabrisas
  // capó de carbono con dos salidas de calor
  P('carbono', pieza(VISTAS.arriba, [[-0.56, 0.92], [0, 0.95], [0.56, 0.92], [0.52, 1.9], [0.28, 2.02], [-0.28, 2.02], [-0.52, 1.9]], 0.007, 0.05));
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) P('junta', pieza(VISTAS.arriba, [[s * 0.24, 1.2 + i * 0.09], [s * 0.45, 1.16 + i * 0.09], [s * 0.45, 1.195 + i * 0.09], [s * 0.24, 1.235 + i * 0.09]], 0.012, 0.03));

  // ---- morro: faros grandes afilados, ranura central, boca ancha y tomas de freno ----
  for (const s of [1, -1]) {
    const faro = sim([[0.24, 0.5], [0.42, 0.575], [0.66, 0.625], [0.8, 0.6], [0.72, 0.5], [0.5, 0.455], [0.3, 0.45]], s);
    P('junta', pieza(VISTAS.morro, faro, 0.01, 0.03));
    P('optica', pieza(VISTAS.morro, sim([[0.29, 0.497], [0.43, 0.558], [0.65, 0.604], [0.76, 0.585], [0.7, 0.51], [0.5, 0.472], [0.32, 0.467]], s), 0.016, 0.03));
    P('negro', bisel(VISTAS.morro, faro, 0.028, 0.013));
    for (const [x, y, r] of [[0.45, 0.515, 0.042], [0.6, 0.545, 0.048]]) { const o = lupa(VISTAS.morro, s * x, y, r, 0.028); if (o) { P('lente', o.lente); P('negro', o.aro); } }
    P('ambar', pieza(VISTAS.morro, sim([[0.67, 0.585], [0.755, 0.578], [0.71, 0.53]], s), 0.024, 0.02));
    P('blanco', cordon(VISTAS.morro, sim([[0.31, 0.482], [0.5, 0.492], [0.66, 0.515]], s), 0.03, 0.007));   // tira de luz de dia
    // toma de freno de cada lado con dos lamas
    const toma = sim([[0.62, 0.4], [0.8, 0.42], [0.76, 0.24], [0.66, 0.24]], s);
    P('junta', pieza(VISTAS.morro, toma, 0.009, 0.04)); P('carbono', bisel(VISTAS.morro, toma, 0.026, 0.017));
    for (const y of [0.3, 0.355]) P('carbono', cordon(VISTAS.morro, sim([[0.65, y], [0.77, y + 0.008]], s), 0.022, 0.008));
    // pliegue del paragolpes
    P('junta', cordon(VISTAS.morro, sim([[0.22, 0.455], [0.54, 0.43], [0.82, 0.465]], s), 0.008, 0.006));
  }
  P('junta', pieza(VISTAS.morro, [[-0.17, 0.525], [0.17, 0.525], [0.14, 0.478], [-0.14, 0.478]], 0.009, 0.03));
  P('negro', bisel(VISTAS.morro, [[-0.17, 0.525], [0.17, 0.525], [0.14, 0.478], [-0.14, 0.478]], 0.022, 0.01));
  const boca = [[-0.42, 0.41], [0.42, 0.41], [0.55, 0.33], [0.5, 0.22], [-0.5, 0.22], [-0.55, 0.33]];
  P('junta', pieza(VISTAS.morro, boca, 0.008, 0.05)); P('carbono', bisel(VISTAS.morro, boca, 0.03, 0.022));
  P('optica', pieza(VISTAS.morro, caja(-0.33, 0.25, 0.33, 0.34, 0.01), 0.013, 0.05));   // intercooler, al fondo de la boca
  P('negro', rejilla(VISTAS.morro, 0.235, 0.4, 0.46, 0.4, { filas: 5, columnas: 9, sobre: 0.024, radio: 0.006 }));

  // ---- zaga: pilotos grandes con dos redondos cada uno ----
  for (const s of [1, -1]) {
    const piloto = sim([[0.3, 0.84], [0.68, 0.84], [0.7, 0.72], [0.62, 0.66], [0.34, 0.68]], s);
    P('junta', pieza(VISTAS.zaga, piloto, 0.008, 0.04)); P('negro', bisel(VISTAS.zaga, piloto, 0.026, 0.018));
    for (const [x, r] of [[0.42, 0.052], [0.58, 0.066]]) { P('rojo', pieza(VISTAS.zaga, circulo(s * x, 0.755, r), 0.018, 0.025)); const o = lupa(VISTAS.zaga, s * x, 0.755, r, 0.02); if (o) { P('rojo', o.lente); P('negro', o.aro); } }
  }
  P('lente', pieza(VISTAS.zaga, caja(-0.2, 0.56, 0.2, 0.68, 0.008), 0.012, 0.05));
  P('carbono', pieza(VISTAS.zaga, [[-0.74, 0.48], [0.74, 0.48], [0.66, 0.28], [-0.66, 0.28]], 0.009, 0.06));
  return { chapa: viva(chapa), cab: viva(cab), piezas };
}

export function montarMissile(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const { chapa, cab, piezas } = CACHE;
  for (const g of [chapa, cab]) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  mats.carbono = mats.liso({ color: 0x16171c, roughness: 0.32, metalness: 0.45, envMap: env, envMapIntensity: 0.6 });
  mats.magenta = mats.liso({ color: 0xff2d8a, roughness: 0.4 }); mats.optica = mats.liso({ color: 0x8f9bb0, metalness: 0.85, roughness: 0.2, envMap: env, envMapIntensity: 1.1 }); mats.blanco = mats.liso({ color: 0xf2f3f6, roughness: 0.45 });
  for (const [nombre, lista] of Object.entries(piezas)) for (const g of lista) cuerpo.add(new THREE.Mesh(g, mats[nombre]));
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const barra = (a, b, r, mat) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = pon(new THREE.CylinderGeometry(r, r, d.length(), 8), mat, 0, 0, 0); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  // aletas sobrepuestas, anchísimas y atornilladas
  const forro = mats.liso({ color: 0x07080b, roughness: 1 }), mAleta = mPint.clone(); mAleta.side = THREE.DoubleSide;
  const perno = mats.liso({ color: 0xc9ced8, metalness: 1, roughness: 0.25, envMap: env });
  for (const r of RUEDAS) {
    for (const g of aletas(r.r + 0.015, 0.86, 1.035)) pon(g, mAleta, 0, r.y, r.z);
    for (const g of aletas(r.r + 0.006, 1.005, 1.047)) pon(g, mats.carbono, 0, r.y, r.z);   // labio de carbono
    for (const s of [1, -1]) {
      pon(new THREE.CircleGeometry(r.r + 0.008, 28, 0, Math.PI), forro, s * 0.53, r.y, r.z, 0, Math.PI / 2);
      for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6, R = r.r + 0.105; pon(new THREE.SphereGeometry(0.014, 8, 6), perno, s * 0.92, r.y + Math.sin(a) * R, r.z + Math.cos(a) * R); }
    }
  }
  for (const s of [1, -1]) {
    // faldón lateral en dos pisos
    caj(0.12, 0.045, 1.7, mats.carbono, s * 0.9, 0.19, 0.06);
    caj(0.06, 0.09, 1.7, mPint, s * 0.9, 0.25, 0.06);
    caj(0.03, 0.07, 0.3, mats.magenta, s * 0.955, 0.21, -0.68);
    // aletines del paragolpes delantero (dos por lado)
    for (const [y, x] of [[0.3, 0.86]]) caj(0.2, 0.016, 0.17, mats.carbono, s * x, y, 2.0, -0.12, s * 0.5, s * -0.22);
    // tirantes del difusor delantero
    // retrovisores aerodinámicos
    barra([s * 0.76, 0.96, 0.62], [s * 0.96, 1.05, 0.6], 0.016, mats.carbono);
    pon(new THREE.SphereGeometry(1, 16, 12), mats.carbono, s * 1.0, 1.06, 0.6, 0, s * 0.25).scale.set(0.085, 0.045, 0.065);
  }
  // difusor delantero que sobresale y difusor trasero con aletas largas
  const contorno = [[-0.88, 1.93], [-0.78, 2.14], [-0.45, 2.3], [0, 2.33], [0.45, 2.3], [0.78, 2.14], [0.88, 1.93]];
  const forma = new THREE.Shape(contorno.map(([x, z]) => new THREE.Vector2(x, -z))), tabla = new THREE.ExtrudeGeometry(forma, { depth: 0.028, bevelEnabled: false }); tabla.rotateX(-Math.PI / 2);
  pon(tabla, mats.carbono, 0, 0.15, 0);
  for (let i = 0; i < contorno.length - 1; i++) barra([contorno[i][0], 0.164, contorno[i][1]], [contorno[i + 1][0], 0.164, contorno[i + 1][1]], 0.011, mats.magenta);
  caj(1.44, 0.025, 0.34, mats.carbono, 0, 0.25, -2.08, 0.12);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) caj(0.02, 0.12, 0.3, mats.carbono, x, 0.26, -2.11, 0.12);
  // ganchos de remolque
  for (const [x, y, z] of [[-0.5, 0.45, -2.23]]) pon(new THREE.TorusGeometry(0.05, 0.016, 8, 20), mats.rojo, x, y, z);
}
// alerón de cuello de cisne, anclado a la zaga
export function aleronMissile(grupo, mPint, mNegro) {
  const carbono = new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.3, metalness: 0.45 }), rosa = new THREE.MeshStandardMaterial({ color: 0xff2d8a, roughness: 0.4 });
  const pon = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; grupo.add(m); return m; };
  pon(new THREE.BoxGeometry(1.64, 0.035, 0.32), carbono, 0, 1.32, -2.08, 0.12);
  for (const s of [1, -1]) {
    const camino = new THREE.CatmullRomCurve3([[s * 0.44, 0.92, -1.84], [s * 0.44, 1.2, -1.85], [s * 0.44, 1.4, -1.94], [s * 0.44, 1.35, -2.06]].map((p) => new THREE.Vector3(...p)));
    pon(new THREE.TubeGeometry(camino, 24, 0.024, 8, false), mNegro, 0, 0, 0);
    const f = new THREE.Shape([[-2.3, 1.41], [-1.9, 1.37], [-1.92, 1.24], [-2.18, 1.2], [-2.3, 1.27]].map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.028, bevelEnabled: false }); g.translate(0, 0, -0.014); g.rotateY(-Math.PI / 2);
    pon(g, carbono, s * 0.83, 0, 0);
    pon(new THREE.BoxGeometry(0.034, 0.035, 0.3), rosa, s * 0.83, 1.3, -2.09);
  }
}
