// Coches "low-poly" suavizados, construidos con formas procedurales. +Z es el frente.
// Todo es estético: la física es la misma para todos los modelos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Une todas las piezas fijas del cuerpo que comparten material en una sola malla: de ~140 llamadas de dibujo a ~40
function fusionar(grupo) {
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert(), porMat = new Map(), resto = [];
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position) { return; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const clave = o.material.uuid + (o.castShadow ? 's' : 'n') + (o.receiveShadow ? 'r' : '') + o.renderOrder;
    if (!porMat.has(clave)) porMat.set(clave, { mat: o.material, cs: o.castShadow, rs: o.receiveShadow, ro: o.renderOrder, gs: [] });
    porMat.get(clave).gs.push(g); resto.push(o);
  });
  for (const o of resto) { o.parent.remove(o); o.geometry.dispose(); }
  for (const { mat, cs, rs, ro, gs } of porMat.values()) {
    const m = new THREE.Mesh(mergeGeometries(gs, false), mat); m.castShadow = cs; m.receiveShadow = rs; m.renderOrder = ro; grupo.add(m);
    for (const g of gs) g.dispose();
  }
}

// ---------- entorno para reflejos (pintura brillante, metalizada, cromada) ----------
let ENTORNO = null;
export function ponerEntorno(renderer) {
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#3f6fcf'); gr.addColorStop(0.3, '#9bb8ea'); gr.addColorStop(0.46, '#ffd9a0'); gr.addColorStop(0.5, '#fff3dc'); gr.addColorStop(0.505, '#2b2420'); gr.addColorStop(1, '#0f0d0c');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#fff'; g.fillRect(60, 40, 120, 30); g.fillRect(300, 28, 160, 18); g.fillRect(200, 90, 60, 10);   // "luces" de estudio para los brillos
    g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(380, 120, 16, 0, 6.3); g.fill();
    const tx = new THREE.CanvasTexture(cv); tx.mapping = THREE.EquirectangularReflectionMapping; tx.colorSpace = THREE.SRGBColorSpace;
    ENTORNO = pm.fromEquirectangular(tx).texture; tx.dispose(); pm.dispose();
  } catch (e) { ENTORNO = null; }
}

function caja(w, h, d, color, { emissive = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: emissive ? 1.2 : 0 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.castShadow = true; return mesh;
}
function texturaNumero(num, fondo, color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = fondo; g.beginPath(); g.arc(64, 64, 60, 0, 6.2832); g.fill();
  g.fillStyle = color; g.font = 'italic 900 78px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(num, 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- carrocería: secciones suavizadas ----------
// sección: [z, ancho_base, y_base, ancho_hombro, y_hombro, ancho_techo, y_techo]
const ring6 = ([wb, yb, w, ys, wt, yt]) => [[-wb, yb], [wb, yb], [w, ys], [wt, yt], [-wt, yt], [-w, ys]];
function chaikin(p) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } return o; }
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function loft(sec, material, { sub = 6, iter = 2 } = {}) {
  const n = sec.length, rings = [];
  for (let k = 0; k < n - 1; k++) {
    const A = sec[Math.max(0, k - 1)], B = sec[k], C = sec[k + 1], D = sec[Math.min(n - 1, k + 2)];
    for (let s = 0; s < sub; s++) { const t = s / sub; rings.push(B.map((_, i) => cr(A[i], B[i], C[i], D[i], t))); }
  }
  rings.push(sec[n - 1].slice());
  const pos = [], idx = [], per = [];
  for (const r of rings) { let poly = ring6(r.slice(1)); for (let i = 0; i < iter; i++) poly = chaikin(poly); per.push(poly.length); for (const [x, y] of poly) pos.push(x, y, r[0]); }
  const m = per[0];
  for (let k = 0; k < rings.length - 1; k++) for (let e = 0; e < m; e++) { const e2 = (e + 1) % m, a = k * m + e, b = k * m + e2, c = (k + 1) * m + e, d = (k + 1) * m + e2; idx.push(a, c, d, a, d, b); }
  const cap = (k, inv) => { let cx = 0, cy = 0; for (let e = 0; e < m; e++) { cx += pos[(k * m + e) * 3]; cy += pos[(k * m + e) * 3 + 1]; } const ci = pos.length / 3; pos.push(cx / m, cy / m, rings[k][0]); for (let e = 0; e < m; e++) { const e2 = (e + 1) % m; inv ? idx.push(ci, k * m + e2, k * m + e) : idx.push(ci, k * m + e, k * m + e2); } };
  cap(0, false); cap(rings.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = true; return mesh;
}

// semianchura de la carrocería a una z y una altura dadas (para colocar las ruedas pegadas al costado, sin comerse la carrocería)
function anchoCuerpo(secs, z, y) {
  let k = 0; while (k < secs.length - 2 && secs[k + 1][0] > z) k++;
  const A = secs[k], B = secs[k + 1], t = Math.max(0, Math.min(1, (A[0] - z) / (A[0] - B[0] || 1)));
  const l = (i) => A[i] + (B[i] - A[i]) * t, wb = l(1), yb = l(2), w = l(3), ys = l(4);
  const cl = (v) => Math.max(0, Math.min(1, v));
  if (y <= ys) return wb + (w - wb) * cl((y - yb) / ((ys - yb) || 1));
  return w + (l(5) - w) * cl((y - ys) / ((l(6) - ys) || 1));       // por encima del hombro la carrocería se estrecha hacia el techo
}
function alturaTecho(secs, z) {
  let k = 0; while (k < secs.length - 2 && secs[k + 1][0] > z) k++;
  const A = secs[k], B = secs[k + 1], t = Math.max(0, Math.min(1, (A[0] - z) / (A[0] - B[0] || 1)));
  return A[6] + (B[6] - A[6]) * t;
}
function anchoMax(secs, z) {
  let k = 0; while (k < secs.length - 2 && secs[k + 1][0] > z) k++;
  const A = secs[k], B = secs[k + 1], t = Math.max(0, Math.min(1, (A[0] - z) / (A[0] - B[0] || 1)));
  return Math.max(A[1] + (B[1] - A[1]) * t, A[3] + (B[3] - A[3]) * t);
}

// llanta: 6 diseños. Todo queda HUNDIDO dentro del neumático (nada sobresale del flanco).
function construirRueda(giro, dis, r, w, sg, M) {
  const hw = w / 2, rr = r * 0.7, xf = sg * (hw - 0.05), R1 = rr * 0.97;
  const pts = [[rr, -hw * 0.9], [rr + (r - rr) * 0.3, -hw], [r - 0.05, -hw * 0.9], [r - 0.012, -hw * 0.55], [r, -hw * 0.28], [r, hw * 0.28], [r - 0.012, hw * 0.55], [r - 0.05, hw * 0.9], [rr + (r - rr) * 0.3, hw], [rr, hw * 0.9]].map(([a, b]) => new THREE.Vector2(a, b));
  const gn = new THREE.LatheGeometry(pts, 40); gn.rotateZ(Math.PI / 2);
  const n = new THREE.Mesh(gn, M.mNeum); n.castShadow = true; giro.add(n);
  const cil = (rad, h, mat, px) => { const g = new THREE.CylinderGeometry(rad, rad, h, 28); g.rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.x = px; giro.add(m); return m; };
  const aro = (rad, tubo, mat, px) => { const g = new THREE.TorusGeometry(rad, tubo, 8, 40); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.x = px; giro.add(m); };
  const barra = (y0, z0, y1, z1, th, wid, mat, px, giroLong = 0) => {
    const len = Math.hypot(y1 - y0, z1 - z0), g = new THREE.BoxGeometry(th, len, wid); if (giroLong) g.rotateY(giroLong);
    const m = new THREE.Mesh(g, mat); m.position.set(px, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.x = Math.atan2(z1 - z0, y1 - y0) - Math.PI / 2 + Math.PI / 2; giro.add(m);
  };
  const radio = (ang, r0, r1, th, wid, mat, px, tw = 0) => barra(Math.cos(ang) * r0, Math.sin(ang) * r0, Math.cos(ang) * r1, Math.sin(ang) * r1, th, wid, mat, px, tw);
  cil(rr * 0.98, 2 * (hw - 0.07), M.mDisco2, 0);                       // barril oscuro: su cara queda por detrás de los radios
  cil(rr * 0.8, 0.02, M.mDisco, sg * (hw - 0.075));                   // disco de freno, visible entre los radios
  const N = (k) => 2 * Math.PI / k;
  if (dis === 'deportiva') {                                           // 10 radios finos + aro cromado + pernos
    aro(R1, 0.016, M.mCromo, xf); for (let k = 0; k < 10; k++) radio(k * N(10), rr * 0.18, R1, 0.03, 0.048, M.mLlanta, xf);
    cil(rr * 0.2, 0.05, M.mLlanta, xf + sg * 0.004); for (let k = 0; k < 5; k++) cil(0.014, 0.06, M.mCromo, xf + sg * 0.012).position.set(xf + sg * 0.012, Math.cos(k * N(5)) * rr * 0.11, Math.sin(k * N(5)) * rr * 0.11);
  } else if (dis === 'turbina') {                                      // 14 aspas retorcidas, como una turbina
    aro(R1, 0.014, M.mLlanta, xf); for (let k = 0; k < 14; k++) radio(k * N(14), rr * 0.2, R1, 0.022, 0.1, M.mLlanta, xf, 0.75);
    cil(rr * 0.2, 0.05, M.mCromo, xf + sg * 0.004);
  } else if (dis === 'malla') {                                        // malla cruzada tipo BBS
    aro(R1, 0.02, M.mCromo, xf + sg * 0.004); for (let k = 0; k < 16; k++) for (const d of [-1, 1]) { const a = k * N(16), b = a + d * 0.5; barra(Math.cos(a) * rr * 0.2, Math.sin(a) * rr * 0.2, Math.cos(b) * R1, Math.sin(b) * R1, 0.018, 0.026, M.mLlanta, xf + sg * (d > 0 ? 0.006 : -0.004)); }
    cil(rr * 0.2, 0.05, M.mLlanta, xf + sg * 0.004);
  } else if (dis === 'tuerca') {                                       // 5 radios anchos y tuerca central, como en competición
    aro(R1, 0.018, M.mDisco2, xf); for (let k = 0; k < 5; k++) radio(k * N(5) + 0.3, rr * 0.12, R1, 0.04, 0.14, M.mLlanta, xf);
    cil(rr * 0.24, 0.06, M.mDisco2, xf + sg * 0.006); cil(rr * 0.12, 0.075, M.mCromo, xf + sg * 0.01);
  } else if (dis === 'disco') {                                        // tapa aerodinámica con ranuras
    cil(R1, 0.03, M.mLlanta, xf); for (let k = 0; k < 8; k++) radio(k * N(8) + 0.2, rr * 0.38, rr * 0.86, 0.012, 0.06, M.mDisco2, xf + sg * 0.02);
    cil(rr * 0.2, 0.04, M.mCromo, xf + sg * 0.025);
  } else {                                                             // clásica: 5 barras que cruzan la rueda
    aro(R1, 0.02, M.mCromo, xf); for (let k = 0; k < 5; k++) radio(k * Math.PI / 5, -R1, R1, 0.03, 0.075, M.mLlanta, xf);
    cil(rr * 0.2, 0.05, M.mCromo, xf + sg * 0.006);
  }
}

// ---------- modelos ----------
export const MODELOS = {
  rally: {
    vidrios: true, cabPint: true, pozos: true,
    cuerpo: [[2.14, 0.68, 0.36, 0.80, 0.64, 0.72, 0.86], [1.78, 0.82, 0.32, 0.92, 0.7, 0.8, 0.96], [0.95, 0.88, 0.30, 0.95, 0.74, 0.82, 1.02], [0.55, 0.88, 0.30, 0.95, 0.74, 0.84, 1.04], [-1.2, 0.88, 0.30, 0.95, 0.68, 0.82, 1.02], [-1.85, 0.84, 0.32, 0.92, 0.66, 0.76, 1.02], [-2.14, 0.70, 0.38, 0.80, 0.62, 0.66, 0.98]],
    cabina: [[0.9, 0.78, 0.98, 0.76, 1.04, 0.62, 1.06], [0.3, 0.78, 0.98, 0.76, 1.06, 0.58, 1.48], [-0.9, 0.78, 0.98, 0.76, 1.06, 0.58, 1.48], [-1.55, 0.8, 0.98, 0.78, 1.04, 0.66, 1.06]],
    capo: [1.0, 1.36, 0.95, 0.22], tejado: [1.5, -0.3, 1.2], maletero: [1.04, -1.55, 0.62], aletas: true, toma: true, piloto: 1.26, antena: 1.62, alDy: 0, alZ: 0, deckY: 1.0, alZa: -1.9, alW: 0.84, num: { z: 0.3, y: 0.7, s: 0.46, planos: [[1.52, -0.3, 0.4, 0]] },
    fy: 0.8, ty: 0.84, ey: 0.4, asiento: [-0.1, 0.98], decal: [0.58, 0.46]
  },
  cupe: {   // Hipercoche: bajo, ancho y en cuña, morro largo y alto, cabina adelantada y alerón fijo alto (estilo Huracán Performante)
    vidrios: true, cabPint: true, pozos: true, aletas: true, dN: 0.26,
    cuerpo: [[2.46, 0.7, 0.34, 0.78, 0.5, 0.52, 0.58], [1.9, 0.88, 0.26, 0.96, 0.54, 0.74, 0.66], [1.2, 0.97, 0.24, 1.03, 0.62, 0.82, 0.76], [0.5, 0.99, 0.24, 1.05, 0.66, 0.8, 0.82], [-0.5, 0.99, 0.24, 1.05, 0.7, 0.78, 0.88], [-1.2, 0.99, 0.26, 1.05, 0.72, 0.76, 0.92], [-1.85, 0.93, 0.28, 1.0, 0.72, 0.7, 0.9], [-2.2, 0.8, 0.32, 0.88, 0.66, 0.62, 0.82]],
    cabina: [[1.15, 0.8, 0.7, 0.76, 0.76, 0.66, 0.78], [0.45, 0.82, 0.7, 0.8, 0.8, 0.54, 1.2], [-0.5, 0.82, 0.7, 0.84, 0.84, 0.56, 1.18], [-1.5, 0.9, 0.7, 0.88, 0.86, 0.74, 0.9]],
    capo: [0.725, 1.65, 1.0, 0.14], tejado: [1.2, -0.1, 1.1], maletero: [0.92, -1.8, 0.5], aletas: true, toma: false, piloto: 0.98, antena: 0, alDy: 0, alZ: 0, deckY: 0.86, alZa: -1.85, alW: 0.8,
    fy: 0.6, ty: 0.8, ey: 0.4, espY: 0.9, espZ: 0.78, num: { z: 0.12, y: 0.62, s: 0.42, planos: [[0.73, 1.5, 0.38, 0.14]] }, asiento: [-0.05, 0.86], decal: [0.55, 0.42], suelo: 0.34
  },
  // Pickup 4x4 al estilo de una pick-up de rally del desierto: alta, ancha, parrilla enorme, faros en "C", pasos de rueda ensanchados
  pickup: {
    cuerpo: [[2.22, 0.66, 0.52, 0.82, 0.9, 0.7, 0.99], [1.96, 0.88, 0.5, 0.98, 0.92, 0.88, 1.05], [1.2, 0.95, 0.48, 1.01, 0.96, 0.93, 1.09], [0.4, 0.97, 0.48, 1.02, 0.96, 0.95, 1.07], [-0.6, 0.97, 0.48, 1.02, 0.96, 0.97, 1.03], [-1.3, 0.95, 0.5, 1.0, 0.96, 0.95, 1.01], [-2.2, 0.9, 0.52, 0.97, 0.95, 0.9, 0.99]],
    cabina: [[1.3, 0.95, 1.0, 0.94, 1.1, 0.82, 1.22], [0.72, 0.96, 1.0, 0.96, 1.2, 0.86, 1.62], [-0.55, 0.96, 1.0, 0.96, 1.2, 0.86, 1.62], [-1.0, 0.95, 1.0, 0.94, 1.14, 0.84, 1.46]],
    vidrios: true,
    capo: [1.1, 1.55, 1.0, 0.04], tejado: [1.66, 0.02, 1.2], maletero: [1.02, -1.5, 0.9], aletas: true, toma: true, raptor: true, cabPint: true, piloto: 1.5, antena: 1.62, num: { z: 0.3, y: 0.82, s: 0.44, planos: [[1.685, 0, 0.5, 0], [1.1, 1.5, 0.5, 0.04]] }, alDy: 0.0, alZ: 0, caja: true,
    fy: 0.78, ty: 0.92, ey: 0.46, asiento: [0.12, 1.1], decal: [0.7, 0.5], suelo: 0.46,
    rueda: { r: 0.46, w: 0.38, zF: 1.46, zT: -1.42 }
  },
  // Buggy de dunas: tubo de seguridad, ruedas enormes, sin puertas ni techo
  buggy: {
    cuerpo: [[2.0, 0.5, 0.46, 0.62, 0.74, 0.48, 0.8], [1.5, 0.74, 0.44, 0.82, 0.78, 0.7, 0.84], [0.7, 0.8, 0.42, 0.86, 0.78, 0.8, 0.82], [-0.4, 0.8, 0.42, 0.86, 0.8, 0.76, 0.78], [-1.2, 0.78, 0.44, 0.84, 0.8, 0.7, 0.92], [-1.9, 0.6, 0.5, 0.66, 0.84, 0.5, 1.0]],
    sinCabina: true, abierto: true, jaula: true,
    capo: [0.945, 1.3, 0.85, 0.14], tejado: [0, 0, 0], maletero: [1.175, -1.55, 0.5, 0], anchoD: { capo: 0.7, cola: 0.5 }, aletas: false, toma: false, piloto: 1.18, antena: 0, alDy: 0, alZ: 0,
    fy: 0.66, ty: 0.86, ey: 0.62, escZ: -1.98, sinLuces: true, num: { x: 0.65, z: 0.15, y: 0.74, s: 0.4, planos: [[0.97, 1.3, 0.4, 0.14]] }, asiento: [-0.15, 0.86], decal: [0.6, 0.4], decalL: 2.2, decalZ: 0, suelo: 0.44, sinPuertas: true,
    rueda: { r: 0.5, w: 0.42, zF: 1.35, zT: -1.25, sal: 0.2 }
  },
  // Monoplaza de F1: ruedas descubiertas, alerones, cockpit con halo
  f1: {
    cuerpo: [[2.4, 0.05, 0.1, 0.07, 0.16, 0.04, 0.2], [1.9, 0.1, 0.1, 0.14, 0.17, 0.08, 0.22], [1.3, 0.18, 0.08, 0.22, 0.2, 0.12, 0.25], [0.8, 0.4, 0.08, 0.52, 0.3, 0.4, 0.42], [0.3, 0.62, 0.08, 0.66, 0.3, 0.46, 0.44], [-0.5, 0.64, 0.08, 0.66, 0.3, 0.34, 0.4], [-1.1, 0.5, 0.08, 0.5, 0.26, 0.2, 0.32], [-1.7, 0.3, 0.1, 0.3, 0.2, 0.16, 0.26], [-2.1, 0.22, 0.12, 0.22, 0.2, 0.12, 0.22]],
    extra: [[[1.45, 0.1, 0.2, 0.14, 0.28, 0.08, 0.3], [0.8, 0.26, 0.2, 0.3, 0.46, 0.22, 0.54], [0.1, 0.3, 0.2, 0.32, 0.52, 0.26, 0.56], [-0.3, 0.26, 0.22, 0.28, 0.54, 0.16, 0.7], [-1.0, 0.2, 0.22, 0.24, 0.5, 0.1, 0.62], [-1.8, 0.12, 0.22, 0.14, 0.36, 0.06, 0.42], [-2.12, 0.1, 0.22, 0.12, 0.3, 0.05, 0.34]]],
    num: { lado: false, planos: [[0.285, 1.65, 0.3, 0.08], [0.6, -0.9, 0.22, 0.2]] },
    cabina: [[0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]],
    abierto: true, f1: true, sinCabina: true, sinInterior: true, sinLuces: true,
    capo: [0.275, 1.4, 0.8, 0.05], tejado: [0, 0, 0], maletero: [0.6, -1.2, 0.8, 0.1], anchoD: { capo: 0.22, cola: 0.26 }, aletas: false, toma: false, piloto: 0.74, antena: 0, alDy: 0, alZ: 0,
    fy: 0.4, ty: 0.58, ey: 0.5, asiento: [0.15, 0.5], decal: [0.38, 0.3], decalL: 1.9, decalZ: -0.35, suelo: 0.2, escX: [0], escZ: -2.1,
    rueda: { rF: 0.34, wF: 0.32, xF: 0.9, zF: 1.5, rT: 0.4, wT: 0.46, xT: 0.9, zT: -1.35 }
  }
};
MODELOS.rally.rueda = { r: 0.36, w: 0.3, zF: 1.3, zT: -1.28 };
MODELOS.cupe.rueda = { rF: 0.31, wF: 0.3, zF: 1.5, rT: 0.34, wT: 0.36, zT: -1.38 };
for (const sec of [...MODELOS.cupe.cuerpo, ...MODELOS.cupe.cabina]) { sec[1] *= 1.06; sec[3] *= 1.06; sec[5] *= 1.06; }   // más ancho

// ---------- versión 2 de los coches (documento de mejora visual) ----------
// Los modelos de arriba NO se tocan. Con ?v2 en la dirección (o VERSION.v2 = true) se usan los de MODELOS2 y se pueden comparar.
export const VERSION = { v2: !(typeof location !== 'undefined' && /[?&]v1\b/.test(location.search)) };   // v2 por defecto; ?v1 enseña los modelos antiguos
if (typeof window !== 'undefined') window.__verCoches = VERSION;
export const MODELOS2 = {};
const v2 = (id, cambios) => { MODELOS2[id] = { ...MODELOS[id], ...cambios }; };
//V2-INICIO
v2('rally', {
  extras2: 'rally', cubre: 0.07, aletas: false, pozos: false,   // Subaru Impreza WRC: morro bajo en cuña, aletas muy anchas, techo alto y corto, gran alerón
  cuerpo: [[2.2, 0.66, 0.34, 0.78, 0.58, 0.7, 0.74], [1.85, 0.84, 0.3, 0.96, 0.68, 0.82, 0.86], [1.3, 0.9, 0.3, 1.02, 0.74, 0.86, 0.94], [0.6, 0.88, 0.3, 0.95, 0.76, 0.84, 1.0], [-0.3, 0.88, 0.3, 0.95, 0.78, 0.84, 1.04], [-1.3, 0.9, 0.3, 1.02, 0.8, 0.86, 1.08], [-1.9, 0.86, 0.32, 0.96, 0.8, 0.8, 1.08], [-2.1, 0.72, 0.38, 0.82, 0.76, 0.7, 1.02]],
  cabina: [[0.85, 0.78, 1.0, 0.76, 1.05, 0.6, 1.06], [0.25, 0.78, 1.0, 0.76, 1.08, 0.56, 1.5], [-0.85, 0.78, 1.0, 0.76, 1.08, 0.56, 1.5], [-1.5, 0.8, 1.0, 0.78, 1.06, 0.64, 1.1]],
  capo: [1.0, 1.34, 0.95, 0.2], deckY: 1.08, alZa: -1.95, alW: 0.92, rueda: { r: 0.39, w: 0.34, zF: 1.3, zT: -1.28, sal: 0.3 }
});
v2('cupe', {
  extras2: 'cupe', sinDecal: [[-0.93, -0.17, 0.43, 0.66], [0.74, 1.16, 0.43, 0.58]], cubre: 0.07, aletas: false, pozos: false,   // Lamborghini Huracán Performante: cuña muy baja, morro afilado, cabina adelantada, parabrisas muy inclinado, zaga ancha
  dN: 0.3,
  cuerpo: [[2.55, 0.62, 0.3, 0.7, 0.42, 0.46, 0.5], [2.0, 0.86, 0.24, 0.98, 0.5, 0.72, 0.6], [1.3, 0.98, 0.22, 1.08, 0.58, 0.84, 0.7], [0.5, 1.02, 0.22, 1.12, 0.64, 0.82, 0.78], [-0.5, 1.04, 0.22, 1.14, 0.7, 0.8, 0.84], [-1.2, 1.06, 0.24, 1.16, 0.76, 0.78, 0.88], [-1.85, 1.0, 0.28, 1.1, 0.76, 0.72, 0.86], [-2.25, 0.84, 0.32, 0.94, 0.7, 0.62, 0.78]],
  cabina: [[1.0, 0.8, 0.68, 0.76, 0.72, 0.6, 0.76], [0.35, 0.84, 0.68, 0.82, 0.78, 0.52, 1.16], [-0.45, 0.84, 0.68, 0.86, 0.82, 0.54, 1.12], [-1.45, 0.9, 0.68, 0.9, 0.84, 0.72, 0.86]],
  capo: [0.62, 1.7, 1.0, 0.18], deckY: 0.88, alZa: -1.95, alW: 0.88, rueda: { rF: 0.4, wF: 0.34, zF: 1.55, rT: 0.44, wT: 0.42, zT: -1.42, sal: 0.3 }
});
v2('pickup', {   // Ford Ranger Raptor: frontal vertical y ancho, capó alto, cabina separada de la caja, ruedas enormes y suspensión alta
  cuerpo: [[2.26, 0.84, 0.58, 0.9, 0.96, 0.82, 1.08], [2.0, 0.92, 0.56, 1.0, 0.98, 0.9, 1.12], [1.3, 0.97, 0.54, 1.06, 1.0, 0.95, 1.14], [0.4, 0.98, 0.54, 1.04, 1.0, 0.96, 1.1], [-0.6, 0.98, 0.54, 1.04, 0.98, 0.97, 1.02], [-1.4, 0.97, 0.56, 1.06, 0.98, 0.95, 1.0], [-2.25, 0.92, 0.58, 1.0, 0.96, 0.9, 0.98]],
  rueda: { r: 0.52, w: 0.44, zF: 1.5, zT: -1.45 }, suelo: 0.52, alW: 1.08
});
v2('buggy', {   // Buggy de dunas: chasis tubular, sin carrocería, ruedas enormes (las delanteras algo más pequeñas) y suspensión a la vista
  tubular: true, cubre: 0.07, deckY: 1.02, alZa: -1.85, alW: 0.8,
  cuerpo: [[2.0, 0.34, 0.5, 0.4, 0.66, 0.34, 0.72], [1.5, 0.48, 0.46, 0.54, 0.7, 0.46, 0.74], [0.7, 0.54, 0.44, 0.58, 0.72, 0.52, 0.76], [-0.4, 0.54, 0.44, 0.58, 0.74, 0.5, 0.74], [-1.2, 0.5, 0.46, 0.54, 0.76, 0.46, 0.84], [-1.9, 0.4, 0.5, 0.44, 0.8, 0.36, 0.94]],
  rueda: { rF: 0.46, wF: 0.39, zF: 1.5, rT: 0.55, wT: 0.48, zT: -1.3, sal: 0.72 }
});
v2('f1', {
  cuerpo: MODELOS.f1.cuerpo.map((q) => q[0] <= -1.0 ? [q[0], q[1] * 1.3, q[2], q[3] * 1.3, q[4], q[5] * 1.45, q[6]] : q),   // zaga más ancha
  extra: MODELOS.f1.extra.map((sec) => sec.map((q) => q[0] <= -1.0 ? [q[0], q[1] * 1.3, q[2], q[3] * 1.3, q[4], q[5] * 1.45, q[6]] : q)),
  extras2: 'f1',   // Fórmula 1 moderno: morro largo y estrecho, ruedas anchas
  rueda: { rF: 0.35, wF: 0.34, xF: 0.95, zF: 1.55, rT: 0.42, wT: 0.5, xT: 0.95, zT: -1.38 }
});
// más ancho: pickup y buggy
const ensanchar = (sec, k) => sec.map((q) => [q[0], q[1] * k, q[2], q[3] * k, q[4], q[5] * k, q[6]]);
MODELOS2.pickup.cuerpo = ensanchar(MODELOS2.pickup.cuerpo, 1.12); MODELOS2.pickup.cabina = ensanchar(MODELOS2.pickup.cabina, 1.12);
MODELOS2.buggy.cuerpo = ensanchar(MODELOS2.buggy.cuerpo, 1.2).map((q) => (q[0] < 1.8 && q[0] > -1.5) ? [q[0], q[1], q[2] - 0.08, q[3], q[4] + 0.2, q[5], q[6] + 0.2] : q);   // más carrocería en el lateral
MODELOS2.buggy.num = { ...MODELOS2.buggy.num, y: 0.68, x: undefined };
// pickup más grande: más ancha y más alta (ruedas igual); la caja de la carrocería queda por encima de la rueda
const escalaY = (sec, ky, dy = 0) => sec.map((q) => [q[0], q[1], q[2] * ky + dy, q[3], q[4] * ky + dy, q[5], q[6] * ky + dy]);
MODELOS2.pickup.cuerpo = escalaY(ensanchar(MODELOS2.pickup.cuerpo, 1.1), 1.14);
MODELOS2.pickup.cabina = escalaY(ensanchar(MODELOS2.pickup.cabina, 1.1), 1.2, -0.05);
{ const P = MODELOS2.pickup, cb = P.cabina;
  P.vidrioDy = 0.09; P.vidrioAncho = 0.8; P.vidrioLado = [0.14, 0.8]; P.vidrioOff = 0.022; P.cajaAuto = true;
  P.rueda = { r: 0.48, w: 0.4, zF: 1.5, zT: -1.45 };   // ruedas algo más pequeñas
  P.pozos = true; P.pozoR = 0.06; P.aletaR = 0.075;   // paso de rueda recortado y cubreruedas más bajo
  cb[0] = [1.15, cb[0][1], 1.1, cb[0][3], 1.18, cb[0][5], 1.25]; cb[1] = [0.6, ...cb[1].slice(1)];   // parabrisas continuo desde el capó
  P.cabIter = 1;   // aristas más marcadas (menos redondeada)
  cb[1][6] -= 0.17; cb[2][6] -= 0.17; cb[1][4] = 1.3; cb[2][4] = 1.3; cb[1][5] *= 0.93; cb[2][5] *= 0.93;   // techo más bajo y algo más estrecho
  cb[2][0] = -0.6; cb[3] = [-0.92, cb[3][1], cb[3][2], cb[3][3], cb[3][4], cb[3][5] * 0.93, cb[2][6] - 0.2];   // luneta más inclinada y seca
  const L = Math.hypot(cb[0][0] - cb[1][0], cb[0][6] - cb[1][6]);   // parabrisas: mismo margen de carrocería por los cuatro lados
  P.vidrioMargen = 0.1; P.vidrioAbajo = 0.1 / L; P.vidrioArriba = 1 - 0.1 / L;
}
{ const P = MODELOS2.pickup, dy = 0.15;   // lo que va pegado a la carrocería sube con ella
  P.capo = [P.capo[0] + dy, ...P.capo.slice(1)]; P.tejado = [P.cabina[1][6] + 0.04, ...P.tejado.slice(1)]; P.maletero = [P.maletero[0] + dy, ...P.maletero.slice(1)];
  P.num = { ...P.num, y: P.num.y + dy, planos: [[1.685 + dy, 0, 0.5, 0], [1.1 + dy, 1.5, 0.5, 0.04]] };
  P.barraV2 = { w: 1.5, y: P.cabina[1][6] + 0.03, z: P.cabina[1][0] - 0.04, rx: 0 };
  P.piloto = P.cabina[1][6] - 0.3; P.antena += dy; P.asiento = [P.asiento[0], P.asiento[1] + dy]; P.fy += dy; P.ty += dy; P.decal = [P.decal[0] + dy, P.decal[1]]; }

//V2-FIN

// ---------- acabados de pintura ----------
const ACABADOS = {
  brillante: { metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 },
  mate:      { metalness: 0.0, roughness: 1, clearcoat: 0, envMapIntensity: 0.0, color: 0.82 },
  metalico:  { metalness: 0.95, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2.3 },
  perla:     { metalness: 0.4, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 760], envMapIntensity: 1.6 },
  cromado:   { metalness: 1.0, roughness: 0.04, clearcoat: 0, envMapIntensity: 2.6, blanco: 0.85 }
};

// ---------- pegatinas (se dibujan en un canvas y se pegan en los costados, capó, techo y maletero) ----------
function oscuro(hex, k = 0.45) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function claro(hex, k = 0.55) { const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), k); return '#' + c.getHexString(); }
function lienzo(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; }
function llamarada(g, x, y, largo, alto, col, col2, borde) {
  const gr = g.createLinearGradient(x, y, x + largo, y - alto); gr.addColorStop(0, col); gr.addColorStop(1, col2);
  g.fillStyle = gr; g.strokeStyle = borde; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + largo * 0.25, y - alto * 0.05, x + largo * 0.55, y - alto * 0.7, x + largo, y - alto);
  g.bezierCurveTo(x + largo * 0.78, y - alto * 0.55, x + largo * 0.58, y - alto * 0.38, x + largo * 0.5, y - alto * 0.12);
  g.bezierCurveTo(x + largo * 0.35, y - alto * 0.3, x + largo * 0.2, y - alto * 0.14, x, y); g.closePath(); g.fill(); g.stroke();
}
// Lienzo del costado: 1100 x 200 (misma proporción que el plano 3.3 x 0.6 m). Frente a la IZQUIERDA (lado derecho del coche); espejo = true para el izquierdo.
const LW = 1100, LH = 200;
function lengua(g, x, y, len, h, c, c2, borde, lw = 6) {      // una lengua de fuego: base en (x,y), punta que se curva hacia arriba
  const gr = g.createLinearGradient(x, y, x + len, y - h); gr.addColorStop(0, c); gr.addColorStop(0.5, c); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.strokeStyle = borde; g.lineWidth = lw; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y);
  g.bezierCurveTo(x + len * 0.3, y - h * 0.02, x + len * 0.55, y - h * 0.1, x + len * 0.78, y - h * 0.42);      // lomo
  g.bezierCurveTo(x + len * 0.88, y - h * 0.6, x + len * 0.86, y - h * 0.85, x + len, y - h);                  // curva hacia la punta
  g.bezierCurveTo(x + len * 0.78, y - h * 0.9, x + len * 0.66, y - h * 0.62, x + len * 0.52, y - h * 0.42);    // vuelve formando el pico
  g.bezierCurveTo(x + len * 0.42, y - h * 0.3, x + len * 0.2, y - h * 0.16, x, y); g.closePath(); g.fill(); g.stroke();
}
function estrella(g, x, y, r, c, borde) { g.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.closePath(); g.fillStyle = c; g.fill(); if (borde) { g.strokeStyle = borde; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke(); } }
function dibujoLado(tipo, hex, espejo, huecos = [], vent = [0, LW]) {   // vent = tramo de costado libre entre las ruedas (u0, u1) en el lienzo final
  const [cv, g] = lienzo(LW, LH), c = '#' + new THREE.Color(hex).getHexString(), d = oscuro(hex, 0.35), l = claro(hex, 0.6);
  if (espejo) { g.translate(LW, 0); g.scale(-1, 1); }
  g.lineCap = 'round'; g.lineJoin = 'round'; g.translate(0, -34);   // sube el dibujo: la parte baja queda tapada por el faldón
  const fundido = (x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); return gr; };
  const W0 = Math.max(60, vent[1] - vent[0]), W = Math.max(W0, ['rayo', 'garras', 'llamas'].includes(tipo) ? 680 : 470), X0 = (espejo ? LW - vent[1] : vent[0]) + W0 - W;   // si el hueco es corto (buggy) el dibujo se alarga hacia las ruedas, que lo recortan   // el dibujo se adapta al hueco entre las ruedas de cada coche
  if (['llamas', 'rayo', 'tribal'].includes(tipo)) { g.translate(X0, 0); g.scale(W / LW, 1); }
  switch (tipo) {
    case 'doble': {   // dos bandas anchas de rally con filete blanco y fino, de punta a punta
      g.fillStyle = c; g.fillRect(0, 64, LW, 30); g.fillRect(0, 118, LW, 30);
      g.fillStyle = '#ffffff'; g.fillRect(0, 100, LW, 6); g.fillStyle = d; g.fillRect(0, 154, LW, 5);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 64, LW, 4); g.fillRect(0, 118, LW, 4);
      break; }
    case 'lateral': {   // franja de falda: sube hacia la rueda trasera, con filete claro y fino
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 230); g.lineTo(0, 168); g.bezierCurveTo(300, 150, 620, 118, LW, 86); g.lineTo(LW, 230); g.closePath(); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 154); g.bezierCurveTo(300, 136, 620, 104, LW, 72); g.stroke();
      g.strokeStyle = d; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 168); g.bezierCurveTo(300, 150, 620, 118, LW, 86); g.stroke();
      break; }
    case 'completa': {   // librea de línea de cintura: banda ancha con bordes y filete
      g.fillStyle = c; g.fillRect(0, 56, LW, 84); g.fillStyle = d; g.fillRect(0, 140, LW, 9); g.fillStyle = '#ffffff'; g.fillRect(0, 47, LW, 5); g.fillStyle = l; g.fillRect(0, 56, LW, 6);
      break; }
    case 'llamas': {
      const c2 = '#ffd21a';
      [[20, 214, 900, 190], [150, 214, 820, 150], [300, 214, 700, 118], [450, 214, 560, 88]].forEach(([x, y, len, h], i) => lengua(g, x, y, len, h, i % 2 ? '#ff6a1a' : c, i % 2 ? '#ffe45a' : c2, d));
      [[60, 216, 660, 110], [220, 216, 560, 78], [380, 216, 430, 54]].forEach(([x, y, len, h]) => lengua(g, x, y, len, h, '#ffb01a', '#fff6c8', 'rgba(0,0,0,0)', 0));
      break; }
    case 'rayo': g.fillStyle = c; g.strokeStyle = d; g.lineWidth = 7; g.beginPath(); g.moveTo(230, 12); g.lineTo(640, 12); g.lineTo(520, 88); g.lineTo(780, 88); g.lineTo(330, 190); g.lineTo(450, 112); g.lineTo(190, 112); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = l; g.lineWidth = 3; g.beginPath(); g.moveTo(250, 28); g.lineTo(600, 28); g.stroke(); break;
    case 'damero': {   // cinta de meta a cuadros que se funde hacia delante
      const s = 24, nk = Math.max(6, Math.floor(W / s) - 1); for (let r = 0; r < 4; r++) for (let k = 0; k < nk; k++) { const x = X0 + W - 6 - (k + 1) * s; g.globalAlpha = Math.max(0, Math.min(1, 1.2 - k / nk)); g.fillStyle = (r + k) % 2 ? '#ffffff' : c; g.fillRect(x, 64 + r * s, s, s); }
      g.globalAlpha = 1; g.fillStyle = d; g.fillRect(X0 + W - 6 - nk * s, 64 + 4 * s + 4, nk * s, 4);
      break; }
    case 'tribal': g.fillStyle = c; g.strokeStyle = d; g.lineWidth = 5;
      for (const [y0, k, x1] of [[100, 1, 1000], [150, 0.75, 860]]) { g.beginPath(); g.moveTo(50, y0 + 10); g.bezierCurveTo(250, y0 - 100 * k, 520, y0 + 20, x1, y0 - 60 * k); g.bezierCurveTo(700, y0 + 10 * k, 420, y0 + 70 * k, 220, y0 + 40 * k); g.bezierCurveTo(160, y0 + 30, 100, y0 + 30, 50, y0 + 10); g.closePath(); g.fill(); g.stroke(); }
      break;
    case 'garras': {   // zarpazos reales: cuatro cortes curvados que nacen anchos y acaban en punta, con salpicaduras
      const zarpa = (x, y, len, ang, ancho) => {
        g.save(); g.translate(x, y); g.rotate(ang); g.beginPath();
        g.moveTo(0, -ancho * 0.5); g.quadraticCurveTo(len * 0.45, -ancho * 0.95, len, 0);
        g.quadraticCurveTo(len * 0.55, ancho * 0.05, 0, ancho * 0.5); g.closePath();
        g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = d; g.stroke();
        g.beginPath(); g.moveTo(len * 0.1, -ancho * 0.1); g.quadraticCurveTo(len * 0.5, -ancho * 0.28, len * 0.9, 0); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke();   // brillo del corte
        g.restore();
      };
      [[0, 0, 170, 30], [0.14, 8, 180, 34], [0.28, 2, 176, 32], [0.42, 10, 150, 26]].forEach(([fxx, dy, len, an]) => zarpa(X0 + W * (0.3 + fxx * 0.9), 8 + dy, len, 1.0, an));
      
      g.fillStyle = c; for (const [x, y, r] of [[X0 + W * 0.45, 170, 7], [X0 + W * 0.6, 150, 5], [X0 + W * 0.9, 168, 6], [X0 + W * 0.97, 130, 5]]) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 1.6, y + r); g.lineTo(x - r * 0.6, y + r * 0.6); g.closePath(); g.fill(); }
      break; }
    case 'estrellas': {   // lluvia de estrellas que se hace pequeña hacia delante
      const pts = [[1040, 96, 40], [940, 150, 26], [880, 70, 30], [790, 128, 22], [700, 88, 34], [610, 150, 20], [540, 74, 24], [470, 124, 30], [380, 88, 18], [310, 148, 22], [230, 100, 16], [140, 128, 14], [70, 90, 12]];
      const fx = (x) => X0 + (x / LW) * W; pts.forEach(([x, y, r]) => estrella(g, fx(x), y, Math.min(r, 8 + r * 0.55), c, d)); g.fillStyle = l; for (const [x, y] of [[990, 150], [820, 98], [660, 130], [420, 70], [270, 120]]) g.fillRect(fx(x), y, 5, 5);
      break; }
    case 'velocidad': {   // estelas de velocidad que nacen en la cola y se desvanecen hacia delante
      [[56, 12, 1.0], [82, 18, 0.85], [114, 10, 0.95], [138, 20, 0.7], [170, 12, 0.9], [194, 14, 0.55]].forEach(([y, h, f]) => { const len = W * f * 1.15, x0 = X0 + W, gr = g.createLinearGradient(x0, 0, x0 - len, 0); gr.addColorStop(0, c); gr.addColorStop(0.7, c); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 - len, y + h / 2); g.lineTo(x0, y + h); g.closePath(); g.fill(); });
      break; }
    default: return null;
  }
  if (huecos.length) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const h of huecos) { g.beginPath(); if (h.r) g.arc(h.u, h.v, h.r, 0, 6.3); else g.rect(h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0); g.fill(); } g.globalCompositeOperation = 'source-over'; }
  return cv;
}
function dibujoCapo(tipo, hex) {
  const [cv, g] = lienzo(256, 512), c = '#' + new THREE.Color(hex).getHexString(), d = oscuro(hex);   // frente = parte baja del lienzo
  switch (tipo) {
    case 'doble': g.fillStyle = c; g.fillRect(84, 0, 28, 512); g.fillRect(144, 0, 28, 512); break;
    case 'completa': g.fillStyle = c; g.fillRect(64, 0, 128, 512); break;
    case 'llamas': for (const dx of [0, 1]) { g.save(); if (dx) { g.translate(256, 0); g.scale(-1, 1); } for (let i = 0; i < 4; i++) { g.save(); g.translate(20 + i * 18, 512 - i * 8); g.rotate(-Math.PI / 2); llamarada(g, 0, 0, 330 - i * 50, 110 - i * 12, c, '#ffd23a', d); g.restore(); } g.restore(); } break;
    case 'rayo': g.fillStyle = c; g.beginPath(); g.moveTo(128, 20); g.lineTo(200, 220); g.lineTo(150, 220); g.lineTo(190, 490); g.lineTo(70, 250); g.lineTo(120, 250); g.closePath(); g.fill(); break;
    case 'damero': { const s = 32; for (let r = 0; r < 16; r++) for (let k = 0; k < 3; k++) { g.fillStyle = (r + k) % 2 ? '#ffffff' : c; g.fillRect(80 + k * s, r * s, s, s); } break; }
    case 'tribal': g.fillStyle = c; g.beginPath(); g.moveTo(128, 20); g.bezierCurveTo(60, 150, 220, 250, 128, 500); g.bezierCurveTo(240, 250, 90, 120, 128, 20); g.fill(); break;
    case 'estrellas': g.fillStyle = c; for (const [x, y, r] of [[128, 420, 36], [70, 270, 24], [190, 180, 28], [110, 70, 20]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); } break;
    case 'velocidad': g.fillStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(60 + i * 40, 0); g.lineTo(70 + i * 40, 330 - i * 40); g.lineTo(80 + i * 40, 0); g.closePath(); g.fill(); } break;
    default: return null;
  }
  return cv;
}
const conTextura = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function crearCoche({ color = 0xffc21a, franja = 0x16161a, numero = '12', neon = null, acabado = 'brillante', estiloFranja = 'doble', llantas = 0xb98a3a, aleron = 'clasico', llama = 0xffaa28, modelo = 'rally', ligero = false, rines = 'clasica' } = {}) {
  const M = (VERSION.v2 && MODELOS2[modelo]) || MODELOS[modelo] || MODELOS.rally;
  const RUE = M.rueda, dN = M.dN ?? 0;
  const defRueda = (del) => { const r = del ? (RUE.rF ?? RUE.r) : (RUE.rT ?? RUE.r), w = del ? (RUE.wF ?? RUE.w) : (RUE.wT ?? RUE.w), z = del ? RUE.zF : RUE.zT; let x = del ? (RUE.xF ?? RUE.x) : (RUE.xT ?? RUE.x); if (x == null) x = anchoMax(M.cuerpo, z) - w / 2 + (M.rueda.sal ?? 0.05); return { r, w, z, x }; };
  const AC = ACABADOS[acabado] || ACABADOS.brillante;
  const { color: kc, blanco, ...PROP } = AC;
  const pintura = (c) => { const col = new THREE.Color(c); if (kc) col.multiplyScalar(kc); if (blanco) col.lerp(new THREE.Color(0xeef2f8), blanco); if (ligero && !PROP.iridescence) { const { clearcoat, clearcoatRoughness, ...basico } = PROP; return new THREE.MeshStandardMaterial({ ...basico, roughness: clearcoat ? Math.min(basico.roughness, 0.2) : basico.roughness, color: col, envMap: ENTORNO || null }); }   // en carrera: sin capa de barniz (mucho más barato de pintar)
    return new THREE.MeshPhysicalMaterial({ ...PROP, color: col, envMap: ENTORNO || null }); };
  const mPint = pintura(color);
  const mPintD = mPint.clone(); mPintD.side = THREE.DoubleSide;
  const mCristal = new (ligero ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color: 0x0d1822, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.94, envMap: ENTORNO || null, envMapIntensity: 0.45 });
  const mNegro = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55, metalness: 0.2 });
  const mCromo = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, roughness: 0.12, metalness: 1, envMap: ENTORNO || null, envMapIntensity: 1.6 });
  const raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
  const poner = (m, x, y, z, rx = 0) => { m.position.set(x, y, z); m.rotation.x = rx; cuerpo.add(m); return m; };
  const malla = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; cuerpo.add(m); return m; };
  const pc = (w, h, d, x, y, z, rx = 0) => poner(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mPint), x, y, z, rx);

  // medidas del costado para pegar adornos sobre la carrocería
  const mitad = M.cuerpo.reduce((a, s) => (Math.abs(s[0]) < Math.abs(a[0]) ? s : a), M.cuerpo[2]);
  const [, wb, yb, wh, ys] = mitad, inclina = Math.atan((wh - wb) / (ys - yb));
  const xLado = (y) => (wb + (wh - wb) * Math.min(1, Math.max(0, (y - yb) / (ys - yb)))) * 0.985 + 0.01;

  // carrocería, cristales y techo pintado
  cuerpo.add(loft(M.cuerpo, mPint, { sub: 7 }));
  for (const ex of (M.extra || [])) cuerpo.add(loft(ex, mPint, { sub: 6 }));
  if (M.sinCabina) { /* coche abierto */ }
  else if (M.opaca || M.cabPint) cuerpo.add(loft(M.cabina, mPint, { sub: 4, iter: M.cabIter ?? 2 }));
  else {
    cuerpo.add(loft(M.cabina, mCristal, { sub: 5 }));
    const ci = M.cabina.slice(1, -1).map((s) => [s[0], s[5] + 0.012, s[6] - 0.11, s[5] + 0.016, s[6] - 0.07, s[5] - 0.04, s[6] + 0.012]);
    if (ci.length > 1) cuerpo.add(loft(ci, mPint, { sub: 4, iter: 1 }));
  }
  if (M.opaca) { poner(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.05), mCristal), 0, 1.35, 1.0, -0.62); for (const l of [-1, 1]) poner(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 1.0), mCristal), l * 0.93, 1.45, 0.3); }
  if (M.aletas) for (const del of [true, false]) for (const sg of [-1, 1]) {   // pasos de rueda: un arco por tramos pegado a la superficie de la carrocería (no flota)
    const d = defRueda(del), R = d.r + (M.aletaR ?? 0.16), cy = d.r + 0.05, N = 16, mat = M.raptor ? mNegro : mPint;
    for (let k = 0; k < N; k++) {
      const a0 = k / N * Math.PI, a1 = (k + 1) / N * Math.PI;
      const y0 = cy + R * Math.sin(a0), z0 = d.z + R * Math.cos(a0), y1 = cy + R * Math.sin(a1), z1 = d.z + R * Math.cos(a1);
      const ym = (y0 + y1) / 2, zm = (z0 + z1) / 2, len = Math.hypot(y1 - y0, z1 - z0) + 0.02;
      if (ym > alturaTecho(M.cuerpo, zm) - 0.03) continue;                      // nunca por encima de la chapa: no puede flotar
      const m = new THREE.Mesh(new THREE.BoxGeometry(M.raptor ? 0.12 : 0.07, 0.07, len), mat);
      m.position.set(sg * (anchoCuerpo(M.cuerpo, zm, ym) + 0.014), ym, zm); m.rotation.x = Math.atan2(y1 - y0, z1 - z0) * -1; m.castShadow = true; cuerpo.add(m);
    }
  }
  if (M.caja) {
    const hT = alturaTecho(M.cuerpo, -1.4), W = M.cajaAuto ? anchoCuerpo(M.cuerpo, -1.4, hT) - 0.035 : 0.92, dY = M.cajaAuto ? hT - 1.0 : 0;   // v2: la caja es igual de ancha que la carrocería
    pc(2 * W, 0.07, 1.5, 0, 0.98 + dY, -1.4); pc(0.07, 0.34, 1.5, W, 1.12 + dY, -1.4); pc(0.07, 0.34, 1.5, -W, 1.12 + dY, -1.4); pc(2 * W, 0.34, 0.07, 0, 1.12 + dY, M.cajaAuto ? -2.1 : -2.12); pc(2 * W, 0.3, 0.07, 0, 1.1 + dY, -0.66);
    poner(new THREE.Mesh(new THREE.BoxGeometry(2 * W - 0.14, 0.03, 1.36), mNegro), 0, 1.02 + dY, -1.4);
  }
  // interior visible: salpicadero, asientos y volante
  if (!M.sinInterior) { const [az, ay] = M.asiento;
    poner(new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.5, 2 * (anchoCuerpo(M.cuerpo, az + 0.75, ay - 0.05) - 0.06)), 0.22, 0.4), mNegro), 0, ay - 0.05, az + 0.75);
    for (const l of [-0.36, 0.36]) { poner(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.14), mNegro), l, ay + 0.05, az - 0.35); poner(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.5), mNegro), l, ay - 0.2, az - 0.1); }
    const vol = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), mNegro); vol.position.set(0.36, ay + 0.12, az + 0.55); vol.rotation.x = 1.0; cuerpo.add(vol); }

  // pegatinas
  const esp = ['doble', 'lateral', 'completa', 'llamas', 'rayo', 'damero', 'tribal', 'garras', 'estrellas', 'velocidad'];
  if (esp.includes(estiloFranja)) {
    const [dy, dh] = M.decal, L = M.decalL || 3.3;
    const zc = M.decalZ ?? -0.05, hL = L * LH / LW, ruedasM = [defRueda(true), defRueda(false)];
    for (const lado of [1, -1]) {
      // huecos de las ruedas en el lienzo (el dibujo no pasa por la rueda ni su paso de rueda)
      const huecosR = (M.sinDecal || []).map(([z0, z1, y0, y1]) => { const ua = (0.5 + (lado > 0 ? zc - z0 : z0 - zc) / L) * LW, ub = (0.5 + (lado > 0 ? zc - z1 : z1 - zc) / L) * LW; return { u0: Math.min(ua, ub) - 8, u1: Math.max(ua, ub) + 8, v0: (0.5 - (y1 + 0.04 - dy) / hL) * LH, v1: (0.5 - (y0 - 0.04 - dy) / hL) * LH }; });
      const huecos = [...huecosR, ...ruedasM.map((d) => ({ u: (0.5 + (lado > 0 ? zc - d.z : d.z - zc) / L) * LW, v: (0.5 - (d.r + 0.05 - dy) / hL) * LH, r: (d.r + 0.2) * LW / L }))];
      if (M.num && M.num.lado !== false) { const sz = M.num.s ?? 0.44, yy = M.num.y ?? (M.decal[0] + 0.1), zz = M.num.z ?? -0.62; huecos.push({ u: (0.5 + (lado > 0 ? zc - zz : zz - zc) / L) * LW, v: (0.5 - (yy - dy) / hL) * LH, r: (sz / 2 + 0.04) * LW / L }); }   // la pegatina deja libre el dorsal
      const cs = ruedasM.map((d) => ({ u: (0.5 + (lado > 0 ? zc - d.z : d.z - zc) / L) * LW, r: (d.r + 0.2) * LW / L })).sort((p, q) => p.u - q.u);
      const vent = cs.length > 1 ? [cs[0].u + cs[0].r, cs[cs.length - 1].u - cs[cs.length - 1].r] : [0, LW];
      const cv = dibujoLado(estiloFranja, franja, lado < 0, huecos, vent); if (!cv) continue;
      const NZ = 48, NY = 8, pos = [], uv = [], idx = [];
      for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NY; j++) {
        const z = zc + L / 2 - L * i / NZ, y = dy - hL / 2 + hL * j / NY;      // z de delante (i = 0) hacia atrás
        pos.push(lado * (anchoCuerpo(M.cuerpo, z, y) + 0.006), y, z); uv.push(lado > 0 ? i / NZ : 1 - i / NZ, j / NY);
      }
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NY; j++) { const a0 = i * (NY + 1) + j, b0 = (i + 1) * (NY + 1) + j; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
      { const dm = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: conTextura(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); dm.renderOrder = 2; cuerpo.add(dm); }
    }
    const dc = dibujoCapo(estiloFranja, franja);
    if (dc) for (const [dat, ancho, rot] of [[M.capo, (M.anchoD || {}).capo ?? 0.95, 'capo'], [M.tejado, (M.anchoD || {}).techo ?? 0.95, 'techo'], [M.maletero, (M.anchoD || {}).cola ?? 0.95, 'cola']]) {
      const [y, z, len, rx = 0] = dat; if (!len) continue;
      const mat = new THREE.MeshBasicMaterial({ map: conTextura(dc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ancho, len), mat); p.position.set(0, y + 0.015, z); p.rotation.x = -Math.PI / 2 + rx; p.renderOrder = 2; cuerpo.add(p);
    }
  }
  // faldones, splitter, difusor
  if (!M.abierto) { poner(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.5), mNegro), 0.9, M.suelo ?? 0.33, 0); poner(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.5), mNegro), -0.9, M.suelo ?? 0.33, 0);
  poner(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.22), mNegro), 0, (M.suelo ?? 0.31) - 0.02, 2.1 + dN); if (M.extras2 !== 'rally' && M.extras2 !== 'cupe') poner(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.3), mNegro), 0, (M.suelo ?? 0.33) + 0.03, -2.2); }
  // toma de aire del capó, parrilla con lamas
  if (M.toma) poner(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.45), mNegro), 0, 0.97, 1.08, 0.22);
  if (!M.abierto && !M.raptor) { poner(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.05), mNegro), 0, M.fy - 0.12, 2.14 + dN);
  for (let i = 0; i < 3; i++) poner(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.012, 0.06), mCromo), 0, M.fy - 0.17 + i * 0.05, 2.15 + dN); }
  // matrículas
  if (!M.abierto) for (const [z, ry] of [[2.16 + dN, 0], [-2.16, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), new THREE.MeshBasicMaterial({ color: 0xf2f0e6 })); m.position.set(0, M.fy - 0.28 + (z < 0 ? 0.28 : 0), z); m.rotation.y = ry; cuerpo.add(m); }
  // puertas: junta y tirador
  if (!M.abierto) for (const lado of [-1, 1]) {
    const x = xLado(M.decal[0] + 0.1) + 0.003;
    for (const z of [0.78, -0.28, -0.98]) poner(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.62, 0.012), mNegro), lado * x, M.decal[0] + 0.18, z);
    poner(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.035, 0.2), mCromo), lado * (x + 0.002), M.decal[0] + 0.34, -0.12);
    // retrovisor
    poner(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.18), mNegro), lado * (x + 0.04), M.espY ?? (M.decal[0] + 0.52), M.espZ ?? 0.66);
    poner(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.09), mPint), lado * (x + 0.14), (M.espY ?? (M.decal[0] + 0.52)) + 0.06, M.espZ ?? 0.66);
  }
  // alerón con soportes (según el elegido)
  const alt = new THREE.Group(); const alaF1 = aleron === 'clasico' || aleron === 'ninguno';   // F1: el alerón elegido SUSTITUYE al de serie (solo 'clasico' deja el ala original)
  alt.position.set(0, M.alDy, M.alZ); cuerpo.add(alt);
  const ponerA = (m, x, y, z, rx = 0) => { m.position.set(x, y, z); m.rotation.x = rx; alt.add(m); return m; };
  const bx = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const mFr = new THREE.MeshStandardMaterial({ color: franja, roughness: 0.5 });
  const dY = M.cajaAuto ? alturaTecho(M.cuerpo, -1.4) + 0.45 : (M.deckY ?? 1.0), aZ = M.alZa ?? -1.95, aW = M.alW ?? 0.97;   // altura de la cubierta trasera, posición y semianchura del alerón
  if (M.f1) { /* el monoplaza lleva su propia ala trasera: el alerón del garaje la sustituye (más abajo) */ }
  else if (M.tubular) {   // buggy: alas sobre tubos que nacen de la tapa del motor; más anchas y bajas, con placas laterales
    const tubo = (x, y, z, h, rx) => ponerA(bx(0.045, h, 0.05, mNegro), x, y, z, rx);
    if (aleron === 'clasico') {
      for (const l of [-0.42, 0.42]) { tubo(l, dY + 0.22, aZ + 0.2, 0.55, -0.5); ponerA(bx(0.1, 0.05, 0.16, mNegro), l, dY - 0.02, aZ + 0.4); }
      ponerA(bx(aW * 1.9, 0.05, 0.4, mPint), 0, dY + 0.48, aZ - 0.06, 0.12); ponerA(bx(aW * 1.9, 0.035, 0.18, mNegro), 0, dY + 0.57, aZ - 0.2, 0.55);
      for (const l of [-aW * 0.95, aW * 0.95]) ponerA(bx(0.04, 0.3, 0.52, mFr), l, dY + 0.5, aZ - 0.06);
    } else if (aleron === 'gt') {
      for (const l of [-0.5, 0.5]) { tubo(l, dY + 0.24, aZ + 0.2, 0.6, -0.42); ponerA(bx(0.1, 0.05, 0.16, mNegro), l, dY - 0.02, aZ + 0.4); }
      ponerA(bx(aW * 2, 0.06, 0.5, mNegro), 0, dY + 0.54, aZ - 0.06, 0.1); ponerA(bx(aW * 2, 0.04, 0.26, mPint), 0, dY + 0.67, aZ - 0.2, 0.5);
      for (const l of [-aW, aW]) ponerA(bx(0.045, 0.38, 0.7, mFr), l, dY + 0.58, aZ - 0.08);
    } else if (aleron === 'ducktail') {
      ponerA(bx(aW * 1.5, 0.12, 0.3, mNegro), 0, dY - 0.04, aZ + 0.3); ponerA(bx(aW * 1.7, 0.07, 0.42, mPint), 0, dY + 0.08, aZ - 0.02, 0.5); for (const l of [-aW * 0.85, aW * 0.85]) ponerA(bx(0.04, 0.16, 0.34, mFr), l, dY + 0.12, aZ - 0.02);
    }
  }
  else if (aleron === 'clasico') {
    for (const l of [-aW * 0.5, aW * 0.5]) ponerA(bx(0.07, 0.52, 0.14, mNegro), l, dY + 0.1, aZ);
    ponerA(bx(aW * 1.96, 0.06, 0.52, mNegro), 0, dY + 0.38, aZ - 0.05, 0.1);
    for (const l of [-aW, aW]) ponerA(bx(0.05, 0.24, 0.58, mFr), l, dY + 0.42, aZ - 0.05);
  } else if (aleron === 'gt') {
    for (const l of [-aW * 0.55, aW * 0.55]) ponerA(bx(0.08, 0.72, 0.16, mNegro), l, dY + 0.2, aZ);
    ponerA(bx(aW * 2, 0.07, 0.62, mNegro), 0, dY + 0.55, aZ - 0.06, 0.08); ponerA(bx(aW * 2, 0.05, 0.3, mNegro), 0, dY + 0.67, aZ - 0.14, 0.5);
    for (const l of [-aW, aW]) ponerA(bx(0.05, 0.36, 0.7, mFr), l, dY + 0.6, aZ - 0.08);
  } else if (aleron === 'ducktail') ponerA(bx(aW * 1.6, 0.07, 0.4, mPint), 0, dY, aZ - 0.07, 0.32);
  // luces: faros con lente, focos, pilotos con barra
  const lente = (r, x, y, z, hex, em) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshStandardMaterial({ color: hex, emissive: em, emissiveIntensity: 1.5, roughness: 0.1, metalness: 0.2 })); m.scale.set(1, 0.72, 0.5); m.position.set(x, y, z); cuerpo.add(m); };
  const zf = M.frenteZ ?? (2.03 + dN), zc = M.colaZ ?? 2.15;
  if (!M.sinLuces && !M.raptor) { for (const l of [-0.62, 0.62]) { lente(0.17, l, M.fy, zf, 0xfff4cc, 0xfff0b0); lente(0.09, l * 0.5, M.fy - 0.14, zf + 0.09, 0xffffff, 0xffe9a0); poner(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.015, 0.1), mNegro), l, M.fy + 0.17, zf - 0.03); }
  poner(caja(1.3, 0.04, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), 0, M.fy + 0.05, zf + 0.07); }
  if (!M.sinLuces) { poner(caja(1.5, 0.07, 0.06, 0xff2a1a, { emissive: 0xff2010 }), 0, M.ty, -zc);
  for (const l of [-0.68, 0.68]) poner(caja(0.26, 0.15, 0.07, 0xff2a1a, { emissive: 0xff2010 }), l, M.ty - 0.02, -zc + 0.02); }
  // escapes cromados
  const escapes = [];
  for (const l of (M.escX || [-0.45, 0.45])) { const g = new THREE.CylinderGeometry(0.085, 0.07, 0.3, 14); g.rotateX(Math.PI / 2); const m = malla(g, mCromo, l, M.ey, M.escZ ?? -2.22); escapes.push(m); }
  // antena y piloto (con casco)
  if (M.antena) poner(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.35, 0.02), mNegro), 0.5, M.antena, -0.9, -0.2);
  { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3, metalness: 0.1 })); h.position.set(M.f1 ? 0 : 0.36, M.piloto, M.asiento[0] + 0.1); cuerpo.add(h);
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, 6.3, 0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.1 })); v.position.copy(h.position); v.position.z += 0.03; cuerpo.add(v); }
  // dorsales
  const tex = texturaNumero(numero, '#ffffff', '#16161a');
  const N = M.num || {};   // sitio del dorsal según el coche real: puertas, capó, techo, morro...
  const mNum = () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });   // el dorsal se dibuja siempre después (encima) de las pegatinas: renderOrder 6 > 2
  if (N.lado !== false) for (const lado of [-1, 1]) { const sz = N.s ?? 0.44, yy = N.y ?? (M.decal[0] + 0.1), d = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mNum()); const g = new THREE.Group(); g.position.set(lado * (N.x ?? xLado(yy)), yy, N.z ?? -0.62); d.renderOrder = 6; g.rotation.z = -lado * (N.x != null ? 0 : inclina); d.rotation.y = lado * Math.PI / 2; g.add(d); cuerpo.add(g); }
  for (const [yy, zz, sz, rx = 0] of (N.planos || [])) { const d = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mNum()); d.renderOrder = 6; d.position.set(0, yy, zz); d.rotation.x = -Math.PI / 2 + rx; cuerpo.add(d); }

  // ruedas: cada coche con su tamaño de neumático; la llanta queda hundida en el neumático
  const ruedas = [];
  const mNeum = new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.9 });
  const mLlanta = new THREE.MeshStandardMaterial({ color: llantas, roughness: 0.22, metalness: 0.9, envMap: ENTORNO || null, envMapIntensity: 1.4 });
  const mDisco = new THREE.MeshStandardMaterial({ color: 0x8a8d94, roughness: 0.35, metalness: 0.9 }), mDisco2 = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.7 });
  for (const [sg, delantera] of [[-1, true], [1, true], [-1, false], [1, false]]) {
    const d = defRueda(delantera);
    const pivote = new THREE.Group(); pivote.position.set(sg * d.x, d.r + 0.05, d.z);       // +0.05: el neumático nunca se hunde en el suelo
    const giro = new THREE.Group();
    construirRueda(giro, rines, d.r, d.w, sg, { mNeum, mLlanta, mDisco, mDisco2, mCromo });
    fusionar(giro); pivote.add(giro);
    const pinza = new THREE.Mesh(new THREE.BoxGeometry(0.05, d.r * 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.4 })); pinza.position.set(sg * (d.w / 2 - 0.15), d.r * 0.22, d.r * 0.42); pivote.add(pinza);
    raiz.add(pivote);
    ruedas.push({ pivote, giro, delantera, r: d.r, w: d.w });
  }
  if (M.f1) {   // brazos de suspensión que unen cada rueda con el chasis
    for (const rw of ruedas) { const br = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(rw.pivote.position.x) - 0.35, 0.03, 0.05), mNegro); br.position.set(Math.sign(rw.pivote.position.x) * (Math.abs(rw.pivote.position.x) + 0.35) / 2 * 0.98, rw.pivote.position.y + 0.02, rw.pivote.position.z); cuerpo.add(br); }
  }
  // suelo del coche (para que no se vea por debajo)
  poner(new THREE.Mesh(new THREE.BoxGeometry(M.f1 ? 0.7 : 1.6, 0.05, M.f1 ? 4.1 : M.abierto ? 3.7 : 4.2), mNegro), 0, M.suelo ?? 0.3, 0);
  // ---------- piezas propias de cada modelo ----------
  const bx2 = (w, h, d, x, y, z, mat = mNegro, rx = 0) => poner(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z, rx);
  const mGrafito = new THREE.MeshStandardMaterial({ color: 0x2a2c33, roughness: 0.45, metalness: 0.6 });
  const tubo = (x0, y0, z0, x1, y1, z1, rad = 0.035, mat = mNegro) => {
    const A = new THREE.Vector3(x0, y0, z0), B = new THREE.Vector3(x1, y1, z1), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 8), mat); m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; cuerpo.add(m);
  };
  // cristales encajados en una cabina pintada
  const mVidrio = new THREE.MeshStandardMaterial({ color: 0x0b141c, roughness: 0.3, metalness: 0.2, envMap: ENTORNO || null, envMapIntensity: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const quad = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mVidrio); cuerpo.add(m); };

  if (M.cabPint && M.raptor && M.vidriosManual) {   // cabina pintada (techo y pilares del color de la carrocería) con cristales encajados: queda integrada, no un domo de cristal
    const xw = (y) => 0.94 - (y - 1.3) / 0.44 * 0.08 + 0.008;
    for (const sg of [-1, 1]) {
      for (const [z0, z1] of [[0.56, 0.02], [-0.07, -0.6]]) quad([sg * xw(1.26), 1.26, z0], [sg * xw(1.26), 1.26, z1], [sg * xw(1.64), 1.64, z1 + 0.04], [sg * xw(1.64), 1.64, z0 - 0.04]);
      quad([sg * 0.91, 1.3, -0.72], [sg * 0.91, 1.3, -0.96], [sg * 0.85, 1.5, -0.92], [sg * 0.85, 1.5, -0.74]);
    }
    quad([-0.8, 1.35, 1.19], [0.8, 1.35, 1.19], [0.85, 1.79, 0.74], [-0.85, 1.79, 0.74]);   // parabrisas
    quad([-0.8, 1.76, -0.7], [0.8, 1.76, -0.7], [0.78, 1.615, -0.98], [-0.78, 1.615, -0.98]);   // luneta
  }
  if (M.vidrios) {   // rally / coupé: techo y pilares pintados y cristales encajados (generado a partir de las secciones de la cabina)
    const [c0, c1, c2, c3] = M.cabina, mix = (a, b, t) => a + (b - a) * t;
    const ancho = (c, y) => mix(c[3], c[5], Math.max(0, Math.min(1, (y - c[4]) / ((c[6] - c[4]) || 1))));
    const [fLo, fHi] = M.vidrioLado ?? [0.1, 0.9], vOff = M.vidrioOff ?? 0.012, vAn = M.vidrioAncho, yB = mix(c1[4], c1[6], fLo), yT = mix(c1[4], c1[6], fHi);
    for (const sg of [-1, 1]) {
      const zfB = mix(c1[0], c0[0], 0.5), zfT = mix(c1[0], c0[0], 0.12), zrT = mix(c2[0], c3[0], 0.16), zrB = mix(c2[0], c3[0], 0.46);
      quad([sg * (ancho(c1, yB) + vOff), yB, zfB], [sg * (ancho(c1, yB) + vOff), yB, zrB], [sg * (ancho(c1, yT) + vOff), yT, zrT], [sg * (ancho(c1, yT) + vOff), yT, zfT]);
    }
    const p0z = mix(c0[0], c1[0], M.vidrioAbajo ?? 0.14), fTop = M.vidrioArriba ?? 0.9, p1z = mix(c0[0], c1[0], fTop), y0 = mix(c0[6], c1[6], M.vidrioAbajo ?? 0.14) + (M.vidrioDy ?? 0.035), y1 = mix(c0[6], c1[6], fTop) + (M.vidrioDy ?? 0.035);
    const wP = vAn ?? 0.98, wA = mix(c0[5], c1[5], fTop), wB = mix(c0[5], c1[5], 0.14), mg = M.vidrioMargen;
    if (mg != null) quad([-(wB - mg), y0, p0z], [wB - mg, y0, p0z], [wA - mg, y1, p1z], [-(wA - mg), y1, p1z]);   // margen igual por los cuatro lados
    else quad([-c0[5] * wP, y0, p0z], [c0[5] * wP, y0, p0z], [wA * wP, y1, p1z], [-wA * wP, y1, p1z]);   // parabrisas
    const q0z = mix(c2[0], c3[0], 0.22), q1z = mix(c2[0], c3[0], 0.9), yr0 = mix(c2[6], c3[6], 0.22) + 0.035, yr1 = mix(c2[6], c3[6], 0.9) + 0.035;
    quad([-c2[5] * (vAn ?? 0.96), yr0, q0z], [c2[5] * (vAn ?? 0.96), yr0, q0z], [c3[5] * (vAn ?? 0.96), yr1, q1z], [-c3[5] * (vAn ?? 0.96), yr1, q1z]);   // luneta
  }
  if (M.pozos) for (const del of [true, false]) for (const sg of [-1, 1]) {   // paso de rueda oscuro: abanico que sigue la forma de la carrocería (deja un hueco visible entre neumático y chapa)
    const d = defRueda(del), Rw = d.r + (M.pozoR ?? 0.13), cy = d.r + 0.05, pos = [], idx = [], NP = 28;
    pos.push(sg * (anchoCuerpo(M.cuerpo, d.z, cy) + 0.008), cy, d.z);
    for (let k = 0; k <= NP; k++) { const an = k / NP * Math.PI * 1.9 - Math.PI * 0.45, zz = d.z + Rw * Math.cos(an), yy = Math.min(alturaTecho(M.cuerpo, zz) - 0.02, Math.max(0.06, cy + Rw * Math.sin(an))); pos.push(sg * (anchoCuerpo(M.cuerpo, zz, yy) + 0.008), yy, zz); }
    for (let k = 1; k <= NP; k++) idx.push(0, k, k + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    cuerpo.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x08090c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
  }
  if (M.raptor) {   // pickup de desierto: parrilla gigante, faros en C, paragolpes con placa, estribos
    const gy = VERSION.v2 ? 0.17 : 0, gw = VERSION.v2 ? 1.1 : 1, gz = VERSION.v2 ? 0.02 : 0;   // v2: carrocería más alta y ancha
    bx2(1.66 * gw, 0.46, 0.12, 0, 0.74 + gy, 2.2 + gz, mNegro);
    if (VERSION.v2) {   // parrilla con marco, 7 lamas, divisores, emblema, rejilla inferior y faros antiniebla
      const zz = 2.215 + gz;
      for (let i = 0; i < 7; i++) bx2(1.54 * gw, 0.03, 0.13, 0, 0.58 + gy + i * 0.062, zz, mGrafito);
      for (const x of [-0.62, -0.31, 0.31, 0.62]) bx2(0.035, 0.42, 0.135, x * gw, 0.76 + gy, zz, mGrafito);   // divisores verticales
      bx2(0.14, 0.4, 0.14, 0, 0.76 + gy, zz, mGrafito); bx2(0.3, 0.1, 0.05, 0, 0.77 + gy, zz + 0.08, mCromo);   // pilar central y emblema
      bx2(1.74 * gw, 0.04, 0.14, 0, 1.0 + gy, zz, mCromo); bx2(1.74 * gw, 0.03, 0.14, 0, 0.5 + gy, zz, mCromo);   // marco cromado arriba y abajo
      for (const l of [-1, 1]) { bx2(0.04, 0.5, 0.14, l * 0.87 * gw, 0.75 + gy, zz, mCromo); bx2(0.3, 0.1, 0.06, l * 0.7, 0.4, 2.3, mGrafito); poner(caja(0.2, 0.07, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), l * 0.7, 0.4, 2.33); }
      for (let i = 0; i < 5; i++) bx2(0.025, 0.14, 0.05, (i - 2) * 0.1, 0.4, 2.3, mNegro);   // rejilla baja
    } else {
    for (let i = 0; i < 5; i++) bx2(1.54 * gw, 0.025, 0.13, 0, 0.56 + gy + i * 0.085, 2.215 + gz, mGrafito);
    bx2(0.1, 0.4, 0.13, 0, 0.74 + gy, 2.215 + gz, mGrafito); }
    for (const l of [-1, 1]) {
      poner(caja(0.46 * gw, 0.05, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), l * 0.55 * gw, 0.96 + gy, 2.265 + gz); poner(caja(0.06, 0.3, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), l * 0.79 * gw, 0.81 + gy, 2.265 + gz); poner(caja(0.46 * gw, 0.05, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), l * 0.55 * gw, 0.66 + gy, 2.265 + gz);
      bx2(0.1, 0.07, 1.9, l * 1.0, 0.5, 0.15, mNegro);                    // estribos
      bx2(0.5, 0.2, 0.06, l * 0.4, 0.4, 2.28, mNegro);                     // tomas de aire del paragolpes
    }
    bx2(1.9, 0.2, 0.34, 0, 0.4, 2.12, mNegro); bx2(1.2, 0.05, 0.5, 0, 0.27, 2.1, mCromo);   // paragolpes + placa de protección
    for (const l of [-0.42, 0.42]) bx2(0.34, 0.05, 0.6, l, 1.1, 1.65, mNegro, 0.05);       // salidas de aire del capó
    if (M.barraV2) { const B = M.barraV2;   // v2: sobre la franja de techo que queda encima del parabrisas, a lo ancho del techo
      bx2(B.w, 0.1, 0.17, 0, B.y, B.z, mNegro, B.rx); poner(caja(B.w - 0.12, 0.05, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), 0, B.y + 0.01, B.z + 0.09, B.rx); for (const l of [-1, 1]) bx2(0.05, 0.14, 0.2, l * (B.w / 2 - 0.02), B.y - 0.02, B.z, mNegro, B.rx); }
    else { bx2(1.4, 0.08, 0.14, 0, 1.655, 0.8, mNegro, 0.12);                                      // barra de luces apoyada en el borde del techo
    poner(caja(1.2, 0.05, 0.05, 0xfff4cc, { emissive: 0xfff0b0 }), 0, 1.66, 0.88, 0.12); }
  }
  if (M.cubre) for (const del of [true, false]) for (const sg of [-1, 1]) {   // v2: cubre-ruedas: media caña sobre la rueda unida a la carrocería por una chapa
    const d = defRueda(del), R = d.r + M.cubre, ancho = d.w - 0.1;
    const gg = new THREE.CylinderGeometry(R, R, ancho, 20, 1, true, 0, Math.PI); gg.rotateZ(Math.PI / 2);
    const mm = new THREE.Mesh(gg, mPintD); mm.position.set(sg * d.x, d.r, d.z); mm.castShadow = true; cuerpo.add(mm);
  }
  if (M.extras2 === 'rally') {   // v2: paragolpes con tomas de aire, toma del capó y del techo, difusor
    bx2(1.62, 0.1, 0.34, 0, 0.3, 2.12, mNegro); bx2(0.72, 0.16, 0.06, 0, 0.48, 2.27, mNegro);
    for (const l of [-1, 1]) { bx2(0.4, 0.15, 0.06, l * 0.6, 0.5, 2.2, mNegro); bx2(0.07, 0.2, 0.3, l * 0.84, 0.5, 2.0, mNegro); }
    bx2(0.5, 0.1, 0.5, 0, 1.02, 0.95, mPint); bx2(0.42, 0.08, 0.05, 0, 1.03, 1.22, mNegro);
    bx2(0.34, 0.09, 0.4, 0, 1.55, 0.15, mPint); bx2(0.3, 0.06, 0.04, 0, 1.55, 0.36, mNegro);
    bx2(1.0, 0.08, 0.2, 0, 0.4, -2.03, mNegro, -0.2);
  }
  if (M.extras2 === 'cupe') {   // v2: splitter, tomas laterales, rejillas del capó y motor, difusor
    bx2(1.76, 0.04, 0.46, 0, 0.17, 2.5, mNegro); for (const l of [-1, 1]) bx2(0.05, 0.12, 0.4, l * 0.86, 0.26, 2.45, mNegro);
    for (const l of [-1, 1]) { bx2(0.07, 0.22, 0.75, l * 1.13, 0.54, -0.55, mNegro, 0); bx2(0.07, 0.14, 0.4, l * 1.1, 0.5, 0.95, mNegro); bx2(0.34, 0.025, 0.36, l * 0.34, 0.69, 1.5, mNegro, 0.14); }
    bx2(0.9, 0.03, 0.55, 0, 0.93, -1.25, mNegro, 0.08);
    bx2(1.15, 0.08, 0.26, 0, 0.32, -2.2, mNegro, -0.22); for (const x of [-0.36, -0.12, 0.12, 0.36]) bx2(0.03, 0.14, 0.24, x, 0.33, -2.2, mNegro);
  }
  if (M.jaula) {
    const JX = M.tubular ? 0.56 : 0.74;   // buggy: jaula antivuelco, barra de luces, guardabarros, motor al aire
    for (const l of [-1, 1]) {
      tubo(l * JX, 0.8, 0.55, l * JX, 1.55, 0.25); tubo(l * JX, 1.55, 0.25, l * JX, 1.55, -0.95);
      tubo(l * JX, 1.55, -0.95, l * JX, 0.85, -1.3); tubo(l * JX, 1.2, 0.4, l * JX, 1.2, -1.1, 0.025);
      tubo(l * JX, 1.55, 0.25, l * JX, 0.8, -0.3, 0.025);
    }
    tubo(-JX, 1.55, 0.25, JX, 1.55, 0.25); tubo(-JX, 1.55, -0.95, JX, 1.55, -0.95); tubo(-JX, 1.55, -0.35, JX, 1.55, -0.35, 0.025);
    poner(caja(1.3, 0.09, 0.1, 0xfff4cc, { emissive: 0xfff0b0 }), 0, 1.62, 0.3);
    if (M.tubular) for (const del of [true, false]) for (const sg of [-1, 1]) {   // v2: brazos de suspensión y amortiguador a la vista, sin guardabarros
      const d = defRueda(del), xi = sg * 0.5, xr = sg * (d.x - d.w / 2);
      tubo(xi, 0.5, d.z + 0.34, xr, d.r, d.z, 0.04, mNegro); tubo(xi, 0.5, d.z - 0.34, xr, d.r, d.z, 0.04, mNegro); tubo(sg * 0.42, 1.0, d.z, xr, d.r + 0.28, d.z, 0.05, mCromo);
      if (del) tubo(xi, 0.5, d.z + 0.34, sg * 0.3, 0.55, 2.1, 0.035, mNegro);
      malla(new THREE.CylinderGeometry(d.r * 0.5, d.r * 0.5, 0.05, 14).rotateZ(Math.PI / 2), mNegro, xr + sg * 0.03, d.r, d.z);
    }
    else for (const del of [true, false]) for (const sg of [-1, 1]) {   // guardabarros que abrazan la rueda y tocan la carrocería
      const d = defRueda(del), gg = new THREE.CylinderGeometry(d.r + 0.07, d.r + 0.07, d.w + 0.1, 22, 1, true, 0, Math.PI); gg.rotateZ(Math.PI / 2);
      const mm = new THREE.Mesh(gg, mPintD); mm.position.set(sg * d.x, d.r + 0.05, d.z); mm.castShadow = true; cuerpo.add(mm);
      const xb = anchoMax(M.cuerpo, d.z), x0 = sg * (d.x - d.w / 2 - 0.05), x1 = sg * xb; bx2(Math.abs(x1 - x0) + 0.1, 0.05, (d.r + 0.07) * 1.9, (x0 + x1) / 2, d.r + 0.05 + d.r * 0.55, d.z, mPintD);   // soporte hacia el costado
    }
    bx2(0.8, 0.42, 0.58, 0, 1.0, -1.6, mNegro); bx2(0.7, 0.1, 0.6, 0, 1.24, -1.55, mCromo);   // motor
    for (const l of [-1, 1]) lente(0.15, l * 0.5, 0.66, 1.93, 0xfff4cc, 0xfff0b0);
    bx2(1.0, 0.1, 0.1, 0, 0.5, 2.05, mNegro);                                                 // defensa delantera
    // carrocería de fibra: laterales, capó, aleta trasera y tapa del motor
    if (!M.tubular) for (const l of [-1, 1]) { bx2(0.07, 0.34, 1.7, l * 0.6, 0.72, 0.15, mPint); bx2(0.07, 0.2, 0.7, l * 0.6, 0.86, -1.0, mPint); bx2(0.3, 0.05, 1.0, l * 0.5, 0.92, 1.1, mPint, 0.12); }
    bx2(1.0, 0.06, 1.0, 0, 0.9, 1.3, mPint, 0.14); bx2(0.95, 0.4, 0.06, 0, 0.82, 0.62, mPint); bx2(0.66, 0.22, 0.62, 0, 1.05, -1.55, mPint);
    // piloto con cuerpo: mono, torso, hombros, brazos al volante y guantes
    const mono = new THREE.MeshStandardMaterial({ color: 0xe8e8ec, roughness: 0.7 }), mBot = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.8 });
    bx2(0.46, 0.52, 0.3, 0.36, 0.93, -0.12, mono).rotation.x = -0.18;
    bx2(0.52, 0.14, 0.24, 0.36, 1.12, -0.1, mono); bx2(0.4, 0.08, 0.5, 0.36, 0.7, 0.05, mono);
    for (const m of [-1, 1]) { tubo(0.36 + m * 0.26, 1.08, -0.1, 0.36 + m * 0.15, 0.98, 0.33, 0.055, mono); malla(new THREE.SphereGeometry(0.06, 10, 8), mBot, 0.36 + m * 0.15, 0.98, 0.35); tubo(0.36 + m * 0.12, 0.7, 0.2, 0.36 + m * 0.12, 0.52, 0.38, 0.06, mono); }
    { const v = new THREE.TorusGeometry(0.13, 0.02, 8, 18); v.rotateX(-1.1); malla(v, mNegro, 0.36, 0.99, 0.34); }
    bx2(0.5, 0.55, 0.08, 0.36, 0.95, -0.42, mNegro);                                          // respaldo del asiento
    poner(caja(0.9, 0.12, 0.05, 0xff2a1a, { emissive: 0xff2010 }), 0, 0.78, -1.93); for (const l of [-1, 1]) poner(caja(0.2, 0.16, 0.06, 0xff2a1a, { emissive: 0xff2010 }), l * 0.5, 0.74, -1.93);   // pilotos pegados al panel trasero
  }
  if (M.f1) {      // monoplaza: alerones, pontones, caja de aire, halo (todo apoyado en la carrocería)
    const mOsc = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 1 });
    bx2(2.0, 0.035, 0.5, 0, 0.1, 2.12, mNegro); bx2(1.9, 0.03, 0.22, 0, 0.17, 2.0, mPint); bx2(0.07, 0.05, 0.3, 0, 0.15, 2.3, mPint);   // alerón delantero y punta del morro
    for (const l of [-1, 1]) {
      bx2(0.03, 0.24, 0.66, l * 1.0, 0.18, 2.1, mFr); if (alaF1) bx2(0.03, 0.34, 0.5, l * 0.52, 0.96, -2.1, mFr);               // placas laterales
      bx2(0.18, 0.18, 0.05, l * 0.4, 0.2, 0.84, mOsc);                                                               // entrada de aire del pontón
      bx2(0.03, 0.05, 0.03, l * 0.35, 0.58, 0.55, mNegro); bx2(0.2, 0.07, 0.1, l * 0.43, 0.6, 0.58, mPint);        // espejos pegados al cockpit
      tubo(l * 0.14, 0.2, 1.15, l * 0.9, 0.34, 1.5, 0.018); tubo(l * 0.14, 0.14, 1.0, l * 0.9, 0.32, 1.5, 0.018);  // trapecios delanteros
      tubo(l * 0.2, 0.3, -1.2, l * 0.9, 0.4, -1.35, 0.018); tubo(l * 0.2, 0.24, -1.5, l * 0.9, 0.4, -1.35, 0.018); // y traseros
      tubo(l * 0.24, 0.58, -0.05, l * 0.2, 0.84, 0.42, 0.024); tubo(l * 0.2, 0.84, 0.42, 0, 0.88, 0.64, 0.024);   // halo
    }
    tubo(0, 0.88, 0.64, 0, 0.58, 0.98, 0.03);                                                                     // pilar central del halo
    if (alaF1) { bx2(1.04, 0.04, 0.42, 0, 0.98, -2.08, mNegro, 0.12); bx2(1.04, 0.03, 0.2, 0, 1.12, -2.14, mPint, 0.3); bx2(0.07, 0.72, 0.12, 0, 0.6, -2.0, mNegro); }   // alerón trasero
    bx2(M.extras2 ? 0.98 : 0.7, 0.07, M.extras2 ? 0.28 : 0.5, 0, 0.17, M.extras2 ? -1.98 : -2.05, mNegro, -0.12); bx2(0.7, 0.02, 3.4, 0, 0.07, -0.2, mNegro);              // difusor y plancha del fondo
    bx2(0.36, 0.03, 0.7, 0, 0.565, 0.35, mNegro);                                                                  // abertura del cockpit
    bx2(0.26, 0.26, 0.6, 0, 0.83, -0.55, mPint); bx2(0.18, 0.16, 0.04, 0, 0.85, -0.25, mOsc);                      // caja de aire y su toma
    bx2(0.03, 0.22, 1.25, 0, 0.65, -1.43, mPint, -0.41);                                                           // aleta dorsal que baja hasta el alerón
    for (let g = 0; g < 4; g++) bx2(0.3, 0.012, 0.05, 0, 0.64 - g * 0.04, -0.95 - g * 0.16, mNegro);              // branquias del capó motor
    poner(caja(0.14, 0.08, 0.05, 0xff2a1a, { emissive: 0xff2010 }), 0, 0.3, -2.13);
  }
  if (M.extras2 === 'f1') {   // v2: alerón delantero de varios elementos, morro más largo, deflectores, alerón trasero doble con ala inferior
    bx2(1.95, 0.03, 0.2, 0, 0.2, 2.2, mPint, 0.12); bx2(1.5, 0.03, 0.18, 0, 0.27, 2.12, mNegro, 0.22); bx2(0.9, 0.03, 0.16, 0, 0.34, 2.06, mPint, 0.3);
    for (const l of [-1, 1]) {
      bx2(0.04, 0.28, 0.58, l * 1.04, 0.16, 2.24, mFr); bx2(0.16, 0.02, 0.58, l * 0.97, 0.04, 2.24, mNegro);
      bx2(0.03, 0.24, 0.5, l * 0.5, 0.2, 1.2, mNegro, 0.15); bx2(0.03, 0.2, 0.4, l * 0.62, 0.18, 1.0, mNegro, 0.12);
      if (alaF1) bx2(0.04, 0.56, 0.7, l * 0.72, 1.0, -2.12, mFr); bx2(0.34, 0.03, 0.34, l * 0.46, 0.6, -2.3, mNegro, 0.1);
      bx2(0.42, 0.04, 0.9, l * 0.5, 0.27, -0.3, mNegro);
    }
    if (alaF1) { bx2(1.4, 0.04, 0.3, 0, 1.18, -2.14, mPint, 0.4); bx2(1.4, 0.05, 0.4, 0, 1.0, -2.1, mNegro, 0.14); } bx2(1.05, 0.03, 0.22, 0, 0.58, -2.34, mNegro, 0.1);
    bx2(0.92, 0.05, 0.26, 0, 0.19, -2.2, mNegro, -0.18);
  }
  if (M.f1) {   // alerón elegido en el monoplaza: GT = ala de tres elementos y placas altas; cola de pato = solo un gurney sobre la tapa del motor
    if (aleron === 'gt') { bx2(1.5, 0.05, 0.46, 0, 1.08, -2.14, mNegro, 0.16); bx2(1.5, 0.04, 0.3, 0, 1.3, -2.2, mPint, 0.5); for (const l of [-1, 1]) bx2(0.04, 0.74, 0.84, l * 0.78, 1.1, -2.16, mFr); bx2(0.08, 0.84, 0.14, 0, 0.62, -2.0, mNegro); }
    else if (aleron === 'ducktail') { bx2(0.9, 0.05, 0.32, 0, 0.62, -2.12, mPint, 0.3); bx2(0.08, 0.2, 0.12, 0, 0.5, -2.0, mNegro); }
  }
  fusionar(cuerpo);

  // --- luz de suelo (solo en estilos de neón) ---
  const haces = [];
  const rad = (rgb) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, rgb + '0.55)'); gr.addColorStop(0.45, rgb + '0.22)'); gr.addColorStop(1, rgb + '0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  if (neon !== null) {
    const c = new THREE.Color(neon), rgb = 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',';
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), new THREE.MeshBasicMaterial({ map: rad(rgb), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.1, 0); raiz.add(glow);
    if (!M.f1) for (const lado of [-1, 1]) { const tira = caja(0.06, 0.07, 3.3, neon, { emissive: neon }); tira.position.set(lado * 0.965, 0.46, 0); cuerpo.add(tira); }
  }

  // --- llamaradas del escape (boost): conos aditivos anidados que tiemblan y se alargan ---
  const lc = new THREE.Color(llama), lcClaro = lc.clone().lerp(new THREE.Color(0xffffff), 0.55), lcMedio = lc.clone().lerp(new THREE.Color(0xffe9a0), 0.35);
  const llamas = [];
  const mkCono = (r, h, col, op) => { const g = new THREE.ConeGeometry(r, h, 14, 1, true); g.translate(0, h / 2, 0); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); };
  for (const l of (M.escX || [-0.45, 0.45])) {
    const gr = new THREE.Group(); gr.position.set(l, M.ey, (M.escZ ?? -2.22) - 0.13); gr.visible = false;
    const capas = [mkCono(0.2, 3.4, lc, 0.45), mkCono(0.14, 2.7, lcMedio, 0.6), mkCono(0.075, 1.9, lcClaro, 0.85), mkCono(0.3, 1.5, lc, 0.18)];
    capas.forEach((c) => gr.add(c)); gr.userData.capas = capas; raiz.add(gr); llamas.push(gr);
    // chispas de la boca del escape
    const chis = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); gr.add(chis); gr.userData.chis = chis;
  }
  let largo = 0;
  function animar(t, activo, dt = 0.016) {
    largo += ((activo ? 1 : 0) - largo) * Math.min(1, dt * (activo ? 14 : 9));
    const v = largo > 0.03;
    for (let i = 0; i < llamas.length; i++) {
      const gr = llamas[i]; gr.visible = v; if (!v) continue;
      const ps = gr.userData.capas, f = 0.8 + Math.sin(t * 47 + i * 2.1) * 0.12 + Math.sin(t * 91 + i) * 0.1 + Math.random() * 0.08;
      ps.forEach((c, k) => { c.scale.set(1 + Math.sin(t * 60 + k * 1.7 + i) * 0.12, 1 + Math.cos(t * 73 + k) * 0.12, largo * f * (k === 3 ? 1 : 1)); c.rotation.z = t * (5 + k * 2); });
      gr.userData.chis.scale.setScalar(0.6 + Math.random() * 0.5);
    }
  }

  return { raiz, cuerpo, ruedas, llamas, haces, animar, modelo };
}
