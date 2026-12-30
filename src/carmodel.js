// Coches "low-poly" suavizados, construidos con formas procedurales. +Z es el frente.
// Todo es estético: la física es la misma para todos los modelos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { construirRueda } from './llantas.js';
import { realismo } from './realismo.js';
import { montarConductor } from './conductor.js';
import { abrirCabina } from './interior.js';
import { alerones } from './alerones.js';
import { montarR34, aleronR34 } from './skyline.js';
import { montarHuracan, aleronHuracan } from './huracan.js';
import { montarSubaru, aleronSubaru } from './subaru.js';
import { montarMuscle, aleronMuscle } from './muscle.js';
import { ponerVinilo } from './vinilos.js';
import { montarMissile, aleronMissile } from './missile.js';
import { montarRaptor, aleronRaptor } from './raptor.js';
import { montarF1, aleronF1 } from './f1.js';
import { montarBuggy, aleronBuggy } from './buggy.js';

// pinza de freno: un arco que abraza el disco, siempre dentro de la llanta (nunca llega al neumático)
const MAT_PINZA = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.4 });
function pinzaFreno(d, sg) {
  const rr = d.r * 0.73, a0 = 0.6, a1 = 1.55, forma = new THREE.Shape();   // ángulos medidos desde arriba hacia el morro
  forma.absarc(0, 0, rr * 0.8, a0, a1, false); forma.absarc(0, 0, rr * 0.52, a1, a0, true);
  const g = new THREE.ExtrudeGeometry(forma, { depth: 0.04, bevelEnabled: false, curveSegments: 10 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), z = p.getZ(i); p.setXYZ(i, sg * (d.w / 2 - 0.155 + z), u, v); }
  if (sg < 0) for (const at of Object.values(g.attributes)) { const q = at.array, n = at.itemSize; for (let i = 0; i < at.count; i += 3) for (let k = 0; k < n; k++) { const x = (i + 1) * n + k, y = (i + 2) * n + k, t = q[x]; q[x] = q[y]; q[y] = t; } }
  g.computeVertexNormals(); return new THREE.Mesh(g, MAT_PINZA);
}

// Une todas las piezas fijas del cuerpo que comparten material en una sola malla: de ~140 llamadas de dibujo a ~40
const UNIDAS = new Map();
// huella de una pieza (vértices, coordenadas de textura y colocación): leerla cuesta mucho menos que volver a unirlas
function marca(g, m) {
  let a = 0, b = 0;
  for (const at of [g.attributes.position, g.attributes.uv, g.index]) { if (!at) continue; const v = at.array; for (let i = 0; i < v.length; i++) { a += v[i] * ((i % 13) + 1); b += v[i] * v[i]; } b += v.length; }
  for (let i = 0; i < 16; i++) a += m.elements[i] * (i + 3.7);
  return a.toFixed(4) + '/' + b.toFixed(4);
}
function fusionar(grupo) {
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert(), porMat = new Map(), resto = [];
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position) { return; }
    const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const clave = o.material.uuid + (o.castShadow ? 's' : 'n') + (o.receiveShadow ? 'r' : '') + o.renderOrder;
    if (!porMat.has(clave)) porMat.set(clave, { mat: o.material, cs: o.castShadow, rs: o.receiveShadow, ro: o.renderOrder, piezas: [], marcas: [] });
    const lote = porMat.get(clave); lote.piezas.push([o.geometry, rel]); lote.marcas.push(marca(o.geometry, rel)); resto.push(o);
  });
  const lotes = [...porMat.values()].map((l) => {
    const huella = l.marcas.join('|'); let geo = UNIDAS.get(huella);
    if (!geo) {
      const gs = l.piezas.map(([origen, rel]) => {
        const g = origen.index ? origen.toNonIndexed() : origen.clone();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        return g.applyMatrix4(rel);
      });
      geo = mergeGeometries(gs, false); for (const g of gs) g.dispose();
      UNIDAS.set(huella, geo); if (UNIDAS.size > 300) { const k = UNIDAS.keys().next().value; UNIDAS.get(k).dispose(); UNIDAS.delete(k); }
    }
    return { ...l, geo };
  });
  for (const o of resto) { o.parent.remove(o); o.geometry.dispose(); }
  for (const { mat, cs, rs, ro, geo } of lotes) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cs; m.receiveShadow = rs; m.renderOrder = ro; grupo.add(m);
  }
}

export const ORO_CAMPEON = 0xf0b41c;
let ENTORNO_ORO = null;
function texturaCampeon(num) {   // dorsal negro con corona de laurel dorada
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#121014'; g.beginPath(); g.arc(128, 128, 122, 0, 6.2832); g.fill(); g.lineWidth = 9; g.strokeStyle = '#ffd45a'; g.stroke(); g.fillStyle = '#ffd45a';
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const a = Math.PI / 2 + s * (0.35 + k * 0.29); g.save(); g.translate(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); g.rotate(a + s * 1.05); g.beginPath(); g.ellipse(0, 0, 19, 8, 0, 0, 6.2832); g.fill(); g.restore(); }
  g.font = 'italic 900 96px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 126, 134);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let MATRICULA = null;
function texturaMatricula() {
  if (MATRICULA) return MATRICULA;
  const cv = document.createElement('canvas'); cv.width = 368; cv.height = 112; const g = cv.getContext('2d');
  g.fillStyle = '#f6f4ea'; g.fillRect(0, 0, 368, 112); g.fillStyle = '#1d4fbf'; g.fillRect(0, 0, 40, 112);
  g.strokeStyle = '#16161a'; g.lineWidth = 8; g.strokeRect(4, 4, 360, 104);
  g.fillStyle = '#16161a'; g.font = 'italic 900 52px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SIDEWAYS', 204, 60, 300);
  MATRICULA = new THREE.CanvasTexture(cv); MATRICULA.colorSpace = THREE.SRGBColorSpace; MATRICULA.anisotropy = 8; return MATRICULA;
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
    for (const [x, y, w, h] of [[20, 34, 150, 26], [210, 12, 90, 44], [330, 50, 170, 12], [0, 96, 512, 7], [110, 70, 14, 56], [395, 66, 22, 62]]) { g.save(); g.shadowColor = '#fff'; g.shadowBlur = 10; g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.restore(); }   // cajas de luz: dan las líneas de brillo en la chapa
    g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(380, 120, 16, 0, 6.3); g.fill();
    const tx = new THREE.CanvasTexture(cv); tx.mapping = THREE.EquirectangularReflectionMapping; tx.colorSpace = THREE.SRGBColorSpace;
    ENTORNO = pm.fromEquirectangular(tx).texture; tx.dispose();
    const gr2 = g.createLinearGradient(0, 0, 0, 256);
    for (const [p, c] of [[0, '#fffdf2'], [0.22, '#f3e2a8'], [0.36, '#4a3a18'], [0.46, '#fff0c0'], [0.52, '#ffffff'], [0.6, '#8c7436'], [1, '#261f10']]) gr2.addColorStop(p, c);
    g.fillStyle = gr2; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; for (const [x, a] of [[30, 26], [150, 8], [262, 40], [420, 12]]) g.fillRect(x, 20, a, 130);
    const tx2 = new THREE.CanvasTexture(cv); tx2.mapping = THREE.EquirectangularReflectionMapping; tx2.colorSpace = THREE.SRGBColorSpace;
    ENTORNO_ORO = pm.fromEquirectangular(tx2).texture; tx2.dispose(); pm.dispose();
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
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = true; mesh.userData.loft = true; return mesh;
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
  // Skyline R34: la carrocería y los detalles salen de src/skyline.js (medidas de un plano de cuatro vistas); aquí quedan los huecos para ruedas, pegatinas y alerón
  skyline: {
    molde: { montar: montarR34, aleron: aleronR34 }, gtY: 0.9, abierto: true, sinInterior: true, sinLuces: true,
    cuerpo: [[2.2, 0.7, 0.28, 0.75, 0.6, 0.7, 0.7], [1.35, 0.91, 0.25, 0.93, 0.82, 0.85, 0.95], [0, 0.89, 0.25, 0.9, 0.86, 0.82, 0.98], [-1.35, 0.91, 0.25, 0.93, 0.92, 0.85, 1.04], [-2.25, 0.75, 0.35, 0.85, 0.92, 0.8, 1.02]],
    ventana: [-0.8, 0.8], banda: [0.36, 0.76], capo: [0.93, 1.5, 1.05, 0.1], tejado: [1.45, -0.42, 0.85, 0], maletero: [1.12, -1.95, 0.36, 0],
    num: { s: 0.4, planos: [[1.45, -0.42, 0.4, 0]] }, piloto: 1.0, antena: 0, alDy: 0, alZ: 0, deckY: 1.08, alZa: -2.02, alW: 0.76,
    fy: 0.65, ty: 0.85, ey: 0.33, escX: [0.36, 0.52], escZ: -2.2, asiento: [-0.3, 0.9], decal: [0.55, 0.45], suelo: 0.24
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
MODELOS.skyline.rueda = { r: 0.375, w: 0.36, x: 0.842, zF: 1.346, zT: -1.346 };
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
MODELOS2.cupe = {   // superdeportivo en cuña: carrocería de src/huracan.js (medidas de un plano); aquí los huecos para ruedas, pegatinas y alerón
  molde: { montar: montarHuracan, aleron: aleronHuracan }, gtY: 0.72, abierto: true, sinInterior: true, sinLuces: true,
  cuerpo: [[2.25, 0.6, 0.22, 0.7, 0.4, 0.55, 0.5], [1.23, 0.92, 0.22, 0.97, 0.7, 0.82, 0.85], [0, 0.88, 0.22, 0.92, 0.82, 0.8, 0.92], [-1.4, 0.93, 0.25, 0.98, 0.98, 0.82, 1.05], [-2.23, 0.8, 0.35, 0.85, 0.9, 0.75, 0.96]],
  ventana: [-0.78, 0.66], banda: [0.47, 0.76], capo: [0.72, 1.72, 0.7, 0.3], tejado: [1.26, -0.08, 0.62, 0], maletero: [1.0, -2.0, 0.22, 0],
  num: { s: 0.34, planos: [[1.26, -0.08, 0.34, 0]] }, piloto: 0.9, antena: 0, alDy: 0, alZ: 0, deckY: 0.98, alZa: -1.95, alW: 0.76,
  fy: 0.55, ty: 0.8, ey: 0.45, escX: [-0.63, 0.63], escZ: -2.16, asiento: [-0.1, 0.75], decal: [0.45, 0.4], suelo: 0.22,
  rueda: { rF: 0.36, wF: 0.34, xF: 0.872, zF: 1.231, rT: 0.372, wT: 0.42, xT: 0.838, zT: -1.399 }
};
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
  banda: [0.23, 0.46], ventana: [-0.75, 0.85],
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

MODELOS2.rally = {   // berlina de rally: src/subaru.js
  molde: { montar: montarSubaru, aleron: aleronSubaru }, gtY: 0.95, abierto: true, sinInterior: true, sinLuces: true,
  cuerpo: [[2.2, 0.65, 0.2, 0.75, 0.55, 0.6, 0.7], [1.36, 0.88, 0.25, 0.92, 0.85, 0.8, 1.0], [0, 0.85, 0.28, 0.88, 0.95, 0.8, 1.14], [-1.27, 0.88, 0.25, 0.92, 1.0, 0.8, 1.2], [-2.2, 0.75, 0.35, 0.82, 1.0, 0.7, 1.12]],
  ventana: [-0.76, 0.84], banda: [0.42, 0.82], capo: [1.1, 1.8, 0.46, 0.1], tejado: [1.63, -0.62, 0.6, 0], maletero: [1.22, -1.85, 0.3, 0],
  num: { s: 0.4, planos: [[1.63, -0.62, 0.38, 0]] }, piloto: 1.1, antena: 0, alDy: 0, alZ: 0, deckY: 1.16, alZa: -1.95, alW: 0.76,
  fy: 0.7, ty: 0.9, ey: 0.38, escX: [0.6], escZ: -2.15, asiento: [-0.1, 0.95], decal: [0.55, 0.45], suelo: 0.22,
  rueda: { r: 0.39, w: 0.33, x: 0.855, zF: 1.36, zT: -1.272 }
};
MODELOS2.muscle = {   // Muscle V8: src/muscle.js
  molde: { montar: montarMuscle, aleron: aleronMuscle }, gtY: 0.95, abierto: true, sinInterior: true, sinLuces: true,
  cuerpo: [[2.3, 0.75, 0.3, 0.86, 0.6, 0.7, 0.84], [1.45, 0.94, 0.3, 0.96, 0.9, 0.85, 1.0], [0, 0.88, 0.3, 0.92, 0.95, 0.85, 1.02], [-1.3, 0.96, 0.3, 0.99, 1.02, 0.85, 1.06], [-2.25, 0.8, 0.45, 0.82, 0.95, 0.7, 0.98]],
  ventana: [-1.14, 0.26], banda: [0.4, 0.85], capo: [1.02, 1.4, 0.9, 0.04], tejado: [1.45, -0.55, 0.6, 0], maletero: [1.06, -1.96, 0.3, 0],
  num: { s: 0.4, planos: [[1.455, -0.55, 0.4, 0]] }, piloto: 1.1, antena: 0, alDy: 0, alZ: 0, deckY: 1.05, alZa: -2.0, alW: 0.8,
  fy: 0.7, ty: 0.9, ey: 0.37, escX: [-0.56, 0.56], escZ: -2.21, asiento: [-0.4, 0.95], decal: [0.55, 0.45], suelo: 0.27,
  rueda: { rF: 0.39, wF: 0.33, xF: 0.875, zF: 1.45, rT: 0.4, wT: 0.38, xT: 0.875, zT: -1.3 }
};
MODELOS2.missile = {   // Drift Missile: src/missile.js
  molde: { montar: montarMissile, aleron: aleronMissile }, gtY: 0.95, abierto: true, sinInterior: true, sinLuces: true, caida: 0.05,   // caida: ruedas inclinadas
  cuerpo: [[2.25, 0.5, 0.24, 0.62, 0.38, 0.45, 0.48], [1.38, 0.88, 0.2, 0.91, 0.72, 0.8, 0.83], [0, 0.84, 0.2, 0.87, 0.82, 0.78, 0.92], [-1.25, 0.9, 0.2, 0.93, 0.92, 0.8, 0.95], [-2.2, 0.72, 0.4, 0.74, 0.88, 0.66, 0.91]],
  ventana: [-1.18, 0.6], banda: [0.3, 0.72], capo: [0.82, 1.45, 0.9, 0.2], tejado: [1.34, -0.3, 0.6, 0], maletero: [0.96, -1.9, 0.25, 0],
  num: { s: 0.4, planos: [[1.345, -0.3, 0.4, 0]] }, piloto: 1.02, antena: 0, alDy: 0, alZ: 0, deckY: 0.96, alZa: -1.95, alW: 0.8,
  fy: 0.5, ty: 0.75, ey: 0.36, escX: [0.5], escZ: -2.19, asiento: [-0.2, 0.9], decal: [0.55, 0.45], suelo: 0.2,
  rueda: { rF: 0.37, wF: 0.34, xF: 0.86, zF: 1.38, rT: 0.38, wT: 0.4, xT: 0.845, zT: -1.25 }
};
MODELOS2.pickup = {   // pickup de montaña: src/raptor.js
  molde: { montar: montarRaptor, aleron: aleronRaptor }, gtY: 1.1, abierto: true, sinInterior: true, sinLuces: true,
  cuerpo: [[2.35, 0.75, 0.62, 0.85, 1.0, 0.75, 1.15], [1.54, 0.9, 0.6, 0.92, 1.2, 0.85, 1.36], [0, 0.9, 0.6, 0.92, 1.32, 0.85, 1.4], [-1.26, 0.9, 0.6, 0.92, 1.36, 0.85, 1.36], [-2.35, 0.82, 0.65, 0.86, 1.34, 0.82, 1.36]],
  ventana: [-0.66, 0.9], banda: [0.86, 1.3], capo: [1.38, 1.55, 0.7, 0.05], tejado: [1.76, -0.55, 0.7, 0], maletero: [1.36, -1.8, 0, 0],
  num: { s: 0.44, planos: [[1.76, -0.55, 0.42, 0]] }, piloto: 1.4, antena: 0, alDy: 0, alZ: 0, deckY: 1.36, alZa: -2.2, alW: 0.82,
  fy: 1.1, ty: 1.2, ey: 0.66, escX: [-0.6, 0.6], escZ: -2.3, asiento: [0, 1.2], decal: [0.9, 0.5], suelo: 0.6,
  rueda: { r: 0.46, w: 0.42, x: 0.87, zF: 1.543, zT: -1.257 }
};
MODELOS2.f1 = {   // monoplaza: src/f1.js; el alerón del garaje sustituye al trasero
  molde: { montar: montarF1, aleron: aleronF1 }, f1: true, abierto: true, sinCabina: true, sinInterior: true, sinLuces: true, aletas: false, aroRojo: true, ruedaY: -0.05,   // ruedas apoyadas en el suelo, por debajo del alerón delantero
  cuerpo: [[2.44, 0.06, 0.22, 0.07, 0.28, 0.05, 0.3], [1.55, 0.2, 0.24, 0.21, 0.5, 0.18, 0.53], [0.55, 0.7, 0.14, 0.73, 0.52, 0.66, 0.56], [-0.3, 0.72, 0.14, 0.73, 0.52, 0.6, 0.56], [-1.3, 0.38, 0.13, 0.4, 0.37, 0.3, 0.4], [-2.18, 0.09, 0.3, 0.09, 0.4, 0.07, 0.44]],
  ventana: [-0.78, 0.58], banda: [0.22, 0.48], capo: [0.5, 1.4, 0.8, 0.05], tejado: [0, 0, 0], maletero: [0.6, -1.2, 0.8, 0.1], anchoD: { capo: 0.22, cola: 0.26 }, toma: false,
  num: { lado: false, planos: [[0.5, 1.6, 0.26, 0.12], [0.8, -0.95, 0.2, 0.3]] }, piloto: 0.72, antena: 0, alDy: 0, alZ: 0,
  fy: 0.4, ty: 0.58, ey: 0.46, asiento: [0.05, 0.5], decal: [0.34, 0.26], decalL: 1.7, decalZ: -0.3, suelo: 0.12, escX: [0], escZ: -2.05,
  rueda: { rF: 0.35, wF: 0.34, xF: 0.95, zF: 1.55, rT: 0.42, wT: 0.5, xT: 0.95, zT: -1.38 }
};
MODELOS2.buggy = {   // buggy de dunas: src/buggy.js
  molde: { montar: montarBuggy, aleron: aleronBuggy }, gtY: 1.05, tubular: true, abierto: true, sinCabina: true, sinInterior: true, sinLuces: true, sinPuertas: true, aletas: false, toma: false,
  cuerpo: [[2.02, 0.28, 0.62, 0.28, 0.74, 0.26, 0.77], [1.0, 0.62, 0.52, 0.62, 0.97, 0.57, 1.0], [0, 0.73, 0.48, 0.73, 0.95, 0.68, 0.96], [-1.12, 0.46, 0.62, 0.46, 0.96, 0.42, 0.99]],
  ventana: [-0.68, 0.96], banda: [0.6, 0.91], capo: [1.0, 1.5, 0.8, 0.14], tejado: [0, 0, 0], maletero: [1.0, -1.5, 0, 0], anchoD: { capo: 0.5, cola: 0.4 },
  num: { s: 0.34, planos: [[1.0, 1.3, 0.3, 0.14]] }, piloto: 1.26, antena: 0, alDy: 0, alZ: 0, deckY: 1.02, alZa: -1.85, alW: 0.72,
  fy: 0.66, ty: 0.86, ey: 0.8, escX: [-0.25, 0.25], escZ: -1.95, asiento: [-0.34, 0.86], decal: [0.7, 0.3], suelo: 0.5,
  rueda: { rF: 0.46, wF: 0.39, xF: 0.94, zF: 1.5, rT: 0.55, wT: 0.48, xT: 0.98, zT: -1.3 }
};
//V2-FIN

// ---------- acabados de pintura ----------
const ACABADOS = {
  brillante: { metalness: 0.32, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25 },
  mate:      { metalness: 0.0, roughness: 1, clearcoat: 0, envMapIntensity: 0.0, color: 0.82 },
  metalico:  { metalness: 0.95, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2.3 },
  perla:     { metalness: 0.4, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 760], envMapIntensity: 1.6 },
  metalicoAmarillo: { metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 },
  trofeo:    { metalness: 1.0, roughness: 0.17, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.9 },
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
// Las pegatinas se dibujan al tamaño real de cada hueco (PPM píxeles por metro) y luego se pegan a la chapa.
const PPM = 520;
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
// encaja un dibujo de medidas (x0, y0, w, h) en el lienzo sin deformarlo (como mucho un 35 % más ancho)
function encajar(g, W, H, x0, y0, w, h, ax = 0.5) {
  const k = Math.min(W / w, H / h) * 0.96, kx = Math.min(W / w * 0.96, k * 1.35);
  g.translate((W - w * kx) * ax, (H - h * k) / 2); g.scale(kx, k); g.translate(-x0, -y0);
}
function garra(g, x, y, len, ang, ancho, c, d) {
  g.save(); g.translate(x, y); g.rotate(ang); g.beginPath();
  g.moveTo(0, -ancho * 0.5); g.quadraticCurveTo(len * 0.45, -ancho * 0.95, len, 0); g.quadraticCurveTo(len * 0.55, ancho * 0.05, 0, ancho * 0.5); g.closePath();
  g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = d; g.stroke();
  g.beginPath(); g.moveTo(len * 0.1, -ancho * 0.1); g.quadraticCurveTo(len * 0.5, -ancho * 0.28, len * 0.9, 0); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke(); g.restore();
}
const CORRIDAS = ['doble', 'lateral', 'completa'];   // las franjas van de rueda a rueda (por debajo del dorsal); los dibujos, en el hueco libre
// Costado: u = 0 delante, u = W detrás (en el lado izquierdo queda en espejo, como en los coches de verdad)
function dibujoLado(tipo, hex, W, H) {
  const [cv, g] = lienzo(W, H), c = '#' + new THREE.Color(hex).getHexString(), d = oscuro(hex, 0.35), l = claro(hex, 0.6);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const banda = (y0, y1, col) => { g.fillStyle = col; g.fillRect(0, H * y0, W, H * (y1 - y0)); };
  switch (tipo) {
    case 'doble': banda(0.16, 0.42, c); banda(0.47, 0.53, '#ffffff'); banda(0.58, 0.84, c); banda(0.89, 0.93, d); break;
    case 'completa': banda(0.06, 0.11, '#ffffff'); banda(0.17, 0.76, c); banda(0.17, 0.22, l); banda(0.76, 0.84, d); break;
    case 'lateral': {
      const curva = (dy) => { g.moveTo(0, H * (0.76 + dy)); g.bezierCurveTo(W * 0.3, H * (0.7 + dy), W * 0.62, H * (0.5 + dy), W, H * (0.3 + dy)); };
      g.fillStyle = c; g.beginPath(); curva(0); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = H * 0.04; g.beginPath(); curva(-0.11); g.stroke(); g.strokeStyle = d; g.lineWidth = H * 0.025; g.beginPath(); curva(0); g.stroke();
      break; }
    case 'llamas': encajar(g, W, H, 14 * 0.62, 18, 912 * 0.62, 204, 0); g.scale(0.62, 1); {
      [[20, 214, 900, 190], [150, 214, 820, 150], [300, 214, 700, 118], [450, 214, 560, 88]].forEach(([x, y, len, h], i) => lengua(g, x, y, len, h, i % 2 ? '#ff6a1a' : c, i % 2 ? '#ffe45a' : '#ffd21a', d));
      [[60, 216, 660, 110], [220, 216, 560, 78], [380, 216, 430, 54]].forEach(([x, y, len, h]) => lengua(g, x, y, len, h, '#ffb01a', '#fff6c8', 'rgba(0,0,0,0)', 0));
    } break;
    case 'rayo': encajar(g, W, H, 184, 6, 602, 190); g.fillStyle = c; g.strokeStyle = d; g.lineWidth = 7; g.beginPath(); g.moveTo(230, 12); g.lineTo(640, 12); g.lineTo(520, 88); g.lineTo(780, 88); g.lineTo(330, 190); g.lineTo(450, 112); g.lineTo(190, 112); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = l; g.lineWidth = 4; g.beginPath(); g.moveTo(250, 28); g.lineTo(600, 28); g.stroke(); break;
    case 'tribal': encajar(g, W, H, 44 * 0.45, 34, 962 * 0.45, 152); g.scale(0.45, 1); g.fillStyle = c; g.strokeStyle = d; g.lineWidth = 6;
      for (const [y0, k, x1] of [[100, 1, 1000], [150, 0.75, 860]]) { g.beginPath(); g.moveTo(50, y0 + 10); g.bezierCurveTo(250, y0 - 100 * k, 520, y0 + 20, x1, y0 - 60 * k); g.bezierCurveTo(700, y0 + 10 * k, 420, y0 + 70 * k, 220, y0 + 40 * k); g.bezierCurveTo(160, y0 + 30, 100, y0 + 30, 50, y0 + 10); g.closePath(); g.fill(); g.stroke(); }
      break;
    case 'garras': encajar(g, W, H, -5, -18, 420, 215);
      [[25, 8, 190, 34], [105, 0, 215, 40], [190, 4, 210, 38], [280, 16, 170, 30]].forEach(([x, y, len, an]) => garra(g, x, y, len, 1.02, an, c, d));
      g.fillStyle = c; for (const [x, y, r] of [[95, 180, 8], [190, 160, 5], [345, 182, 7], [395, 130, 6]]) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 1.6, y + r); g.lineTo(x - r * 0.6, y + r * 0.6); g.closePath(); g.fill(); }
      break;
    case 'estrellas': encajar(g, W, H, 0, 0, 500, 200);
      for (const [x, y, r] of [[440, 72, 56], [350, 142, 40], [285, 60, 34], [212, 122, 29], [140, 68, 22], [88, 140, 18], [32, 90, 13]]) estrella(g, x, y, r, c, d);
      g.fillStyle = l; for (const [x, y] of [[480, 170], [380, 28], [245, 176], [176, 30], [56, 40]]) g.fillRect(x, y, 8, 8);
      break;
    case 'damero': { const s = H / 5.4, n = Math.ceil(W / s);
      for (let k = 0; k < n; k++) for (let r = 0; r < 4; r++) { g.globalAlpha = Math.max(0, Math.min(1, 1.25 - k / n)); g.fillStyle = (r + k) % 2 ? '#ffffff' : c; g.fillRect(W - (k + 1) * s, H * 0.06 + r * s, s + 0.5, s + 0.5); }
      g.globalAlpha = 1; g.fillStyle = d; g.fillRect(W * 0.25, H * 0.06 + 4 * s + H * 0.03, W * 0.75, H * 0.035); break; }
    case 'velocidad':
      [[0.06, 0.08, 1.0], [0.21, 0.12, 0.82], [0.39, 0.07, 0.95], [0.52, 0.13, 0.66], [0.71, 0.08, 0.88], [0.85, 0.09, 0.55]].forEach(([y, h, f]) => { const x0 = W - W * f, gr = g.createLinearGradient(W, 0, x0, 0); gr.addColorStop(0, c); gr.addColorStop(0.7, c); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(W, H * y); g.lineTo(x0, H * (y + h / 2)); g.lineTo(W, H * (y + h)); g.closePath(); g.fill(); });
      break;
    default: return null;
  }
  return cv;
}
// Capó, techo y cola: frente = parte baja del lienzo
// franjas del capó: van enteras del morro (abajo del dibujo) al parabrisas, afinándose hacia el morro y con un filete fino por fuera
const CAPO_LARGO = { rally: [0.8, 2.04], cupe: [1.3, 2.14], skyline: [0.88, 2.1], pickup: [1.02, 2.24], buggy: [0.56, 1.96], f1: [0.62, 2.12], muscle: [0.58, 2.2], missile: [0.9, 2.08] };   // [parabrisas, morro] en z
function dibujoCapo(tipo, hex, W, H, capo = false) {
  const [cv, g] = lienzo(W, H), c = '#' + new THREE.Color(hex).getHexString(), d = oscuro(hex);
  const tira = (x0, x1, col) => { g.fillStyle = col; g.fillRect(W * x0, 0, W * (x1 - x0), H); };
  const figura = () => { const k = Math.min(W / 256, H / 512); g.translate((W - 256 * k) / 2, (H - 512 * k) / 2); g.scale(k, k); };
  switch (tipo) {
    case 'doble':
      if (!capo) { tira(0.26, 0.42, c); tira(0.58, 0.74, c); break; }
      g.fillStyle = c;
      for (const espejo of [false, true]) for (const [a0, a1, b0, b1] of [[0.25, 0.435, 0.335, 0.455], [0.19, 0.215, 0.29, 0.31]]) {   // [izq, der] arriba y abajo
        const X = (u) => W * (espejo ? 1 - u : u);
        g.beginPath(); g.moveTo(X(a0), 0); g.lineTo(X(a1), 0); g.lineTo(X(b1), H); g.lineTo(X(b0), H); g.closePath(); g.fill();
      }
      break;
    case 'completa': tira(0.22, 0.78, c); tira(0.17, 0.2, '#ffffff'); tira(0.8, 0.83, '#ffffff'); break;
    case 'damero': { const s = W * 0.56 / 3; for (let r = 0; r * s < H; r++) for (let k = 0; k < 3; k++) { g.fillStyle = (r + k) % 2 ? '#ffffff' : c; g.fillRect(W * 0.22 + k * s, H - (r + 1) * s, s + 0.5, s + 0.5); } break; }
    case 'velocidad': g.fillStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(W * (0.23 + i * 0.16), 0); g.lineTo(W * (0.27 + i * 0.16), H * (0.95 - i * 0.1)); g.lineTo(W * (0.31 + i * 0.16), 0); g.closePath(); g.fill(); } break;
    case 'llamas': figura(); for (const dx of [0, 1]) { g.save(); if (dx) { g.translate(256, 0); g.scale(-1, 1); } for (let i = 0; i < 4; i++) { g.save(); g.translate(20 + i * 18, 512 - i * 8); g.rotate(-Math.PI / 2); llamarada(g, 0, 0, 330 - i * 50, 110 - i * 12, c, '#ffd23a', d); g.restore(); } g.restore(); } break;
    case 'rayo': figura(); g.fillStyle = c; g.strokeStyle = d; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 20); g.lineTo(200, 220); g.lineTo(150, 220); g.lineTo(190, 490); g.lineTo(70, 250); g.lineTo(120, 250); g.closePath(); g.fill(); g.stroke(); break;
    case 'tribal': figura(); g.translate(128, 0); g.scale(1.6, 1); g.translate(-128, 0); g.fillStyle = c; g.beginPath(); g.moveTo(128, 20); g.bezierCurveTo(60, 150, 220, 250, 128, 500); g.bezierCurveTo(240, 250, 90, 120, 128, 20); g.fill(); break;
    case 'estrellas': figura(); for (const [x, y, r] of [[128, 420, 62], [62, 285, 40], [196, 195, 48], [100, 80, 34]]) estrella(g, x, y, r, c, d); break;
    default: return null;
  }
  return cv;
}

// ---------- pegar a la chapa ----------
// Superficie exterior de la carrocería: dado (y, z) devuelve el costado y dado (x, z) la parte de arriba. Así nada flota ni se hunde.
const CHAPA = new Map();
function superficie(mallas, cristal, modelo) {
  let vistas = CHAPA.get(modelo); if (!vistas) CHAPA.set(modelo, vistas = new Map());
  const tris = [];
  for (const m of mallas) {
    const p = m.geometry.attributes.position, ix = m.geometry.index, cr = m.material === cristal;
    for (let i = 0; i < ix.count; i += 3) tris.push({ cr, v: [0, 1, 2].map((k) => { const j = ix.getX(i + k); return [p.getX(j), p.getY(j), p.getZ(j)]; }) });
  }
  // cada consulta mira solo los triángulos de su casilla (antes, todos los de su franja: era lo más lento de montar el coche en el móvil)
  const PASO = 0.08, rejillas = {}, casilla = (a, b) => (Math.floor(a / PASO) + 500) * 1000 + Math.floor(b / PASO) + 500;
  const rejilla = (i, j) => {
    const nombre = i * 3 + j; if (rejillas[nombre]) return rejillas[nombre];
    const g = rejillas[nombre] = new Map();
    for (const t of tris) {
      const [p, q, r] = t.v, a1 = Math.floor((Math.max(p[i], q[i], r[i]) + 0.001) / PASO), b1 = Math.floor((Math.max(p[j], q[j], r[j]) + 0.001) / PASO);
      for (let a = Math.floor((Math.min(p[i], q[i], r[i]) - 0.001) / PASO); a <= a1; a++) for (let b = Math.floor((Math.min(p[j], q[j], r[j]) - 0.001) / PASO); b <= b1; b++) { const k = (a + 500) * 1000 + b + 500; let l = g.get(k); if (!l) g.set(k, l = []); l.push(t); }
    }
    return g;
  };
  const rayo = (i, j, eje, s, a, b) => {   // ejes i, j del plano; busca el mayor s·v[eje]
    let mejor = null;
    const lista = rejilla(i, j).get(casilla(a, b)); if (!lista) return null;
    for (let n = 0; n < lista.length; n++) {
      const t = lista[n], p = t.v[0], q = t.v[1], r = t.v[2], den = (q[j] - r[j]) * (p[i] - r[i]) + (r[i] - q[i]) * (p[j] - r[j]);
      if (Math.abs(den) < 1e-9) continue;
      const u = ((q[j] - r[j]) * (a - r[i]) + (r[i] - q[i]) * (b - r[j])) / den, v = ((r[j] - p[j]) * (a - r[i]) + (p[i] - r[i]) * (b - r[j])) / den, w = 1 - u - v;
      if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue;
      const h = s * (u * p[eje] + v * q[eje] + w * r[eje]);
      if (!mejor || h > mejor.h) mejor = { h, cr: t.cr };
    }
    return mejor && !mejor.cr ? mejor.h : null;   // sobre cristal no se pega nada
  };
  const recordar = (i, j, eje, sg, a, b) => { const k = eje + ',' + sg + ',' + a + ',' + b; let h = vistas.get(k); if (h === undefined) { h = rayo(i, j, eje, sg, a, b); if (vistas.size < 60000) vistas.set(k, h); } return h; };
  return { lado: (s, y, z) => recordar(1, 2, 0, s, y, z), arriba: (x, z) => recordar(0, 2, 1, 1, x, z) };
}
// malla de una pegatina: punto(u, v) devuelve [x, y, z, alto] sobre la chapa, o null donde no hay chapa
function parche(nu, nv, punto, material) {
  const pos = [], uv = [], idx = [], h = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = punto(i / nu, j / nv); h.push(p ? p[3] : null); pos.push(...(p ? p.slice(0, 3) : [0, 0, 0])); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1, q = [h[a], h[a + 1], h[b], h[b + 1]];
    if (q.some((x) => x == null) || Math.max(...q) - Math.min(...q) > 0.09) continue;   // ni en el aire ni puenteando escalones
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}
const completo = (nu, nv, punto) => { for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) if (!punto(i / nu, j / nv)) return false; return true; };
// z aumenta hacia delante; en el costado u = 0 es delante; arriba v = 1 es detrás
const enCostado = (S, lado, zD, zT, y0, y1, sobre) => (u, v) => { const z = zD + (zT - zD) * u, y = y0 + (y1 - y0) * v, h = S.lado(lado, y, z); return h == null ? null : [lado * (h + sobre), y, z, h]; };
const encima = (S, ancho, zC, largo, sobre, xC = 0) => (u, v) => { const x = xC + (u - 0.5) * ancho, z = zC + largo / 2 - v * largo, h = S.arriba(x, z); return h == null ? null : [x, h + sobre, z, h]; };

const conTextura = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// TURBO NAVIDEÑO (premio de 500 regalos): fuego de verdad hecho con partículas (núcleo blanco, verde y rojo), chispas doradas con estela y escarcha que centellea
const matParticulas = (suma) => new THREE.ShaderMaterial({
  uniforms: { alto: { value: 720 } }, transparent: true, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: 'attribute vec4 aColor; attribute float aTam; uniform float alto; varying vec4 vColor; void main() { vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aTam * alto * projectionMatrix[1][1] * 0.5 / -mv.z, 220.0); }',
  fragmentShader: 'varying vec4 vColor; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vColor.rgb, vColor.a * a * a); }'
});
function turboNavidad(gr) {
  const nube = (n, suma, orden) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 4), tam = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4)); geo.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
    const mat = matParticulas(suma), p = new THREE.Points(geo, mat), v = new THREE.Vector2(); p.frustumCulled = false; p.renderOrder = orden; p.onBeforeRender = (r) => { mat.uniforms.alto.value = r.getRenderTarget() ? r.getRenderTarget().height : r.getDrawingBufferSize(v).y; }; gr.add(p);
    return { n, geo, pon: (i, x, y, z, c, a, t) => { pos.set([x, y, z], i * 3); col.set([c.r, c.g, c.b, a], i * 4); tam[i] = t; }, listo: () => { geo.attributes.position.needsUpdate = geo.attributes.aColor.needsUpdate = geo.attributes.aTam.needsUpdate = true; } };
  };
  const azar = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const BLANCO = new THREE.Color(1, 0.98, 0.9), VERDE = new THREE.Color(0.06, 0.95, 0.32), ROJO = new THREE.Color(1, 0.06, 0.04), BRASA = new THREE.Color(0.45, 0, 0.02), ORO = new THREE.Color(1, 0.72, 0.22), HIELO = new THREE.Color(0.85, 0.94, 1), c = new THREE.Color();
  const fuego = nube(240, false, 3), nucleo = nube(80, true, 4), polvo = nube(70, true, 5);
  const NCH = 34, chPos = new Float32Array(NCH * 6), chCol = new Float32Array(NCH * 8), chGeo = new THREE.BufferGeometry();
  chGeo.setAttribute('position', new THREE.BufferAttribute(chPos, 3)); chGeo.setAttribute('color', new THREE.BufferAttribute(chCol, 4));
  const chispas = new THREE.LineSegments(chGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })); chispas.frustumCulled = false; chispas.renderOrder = 6; gr.add(chispas);
  const reflejo = [0x16ff6a, 0xff1a14].map((color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, -gr.position.y / 1.3 + 0.06, k ? -2.3 : -0.6); gr.add(m); return m; });
  return (t, largo) => {
    reflejo.forEach((m, k) => { const p = 0.85 + 0.15 * Math.sin(t * 31 + k * 2); m.scale.set((k ? 2.6 : 2) * p, (k ? 3.4 : 2.4) * p, 1); m.material.opacity = (k ? 0.42 : 0.5) * largo * p; });
    for (let i = 0; i < fuego.n; i++) {   // cuerpo de la llama: verde vivo en la boca que vira a rojo y se apaga
      const u = (t * (2.6 + azar(i, 1)) + azar(i, 2)) % 1, a = azar(i, 3) * 6.2832, r = (0.05 + 0.42 * u) * azar(i, 4), ond = Math.sin(t * 23 + i) * 0.07 * u;
      if (u < 0.42) c.copy(VERDE).lerp(ROJO, Math.max(0, (u - 0.18) / 0.24)); else c.copy(ROJO).lerp(BRASA, (u - 0.42) / 0.58);
      fuego.pon(i, Math.cos(a) * r + ond, Math.sin(a) * r * 0.75 + u * u * 0.22, -u * 3.1 * largo, c, 0.9 * Math.pow(1 - u, 0.9) * largo, 0.34 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 0.9)));
    }
    for (let i = 0; i < nucleo.n; i++) {   // corazón incandescente
      const u = (t * (3.8 + azar(i, 5)) + azar(i, 6)) % 1, a = azar(i, 7) * 6.2832, r = 0.07 * azar(i, 8) * (0.4 + u);
      c.copy(BLANCO).lerp(VERDE, u); nucleo.pon(i, Math.cos(a) * r, Math.sin(a) * r, -u * 1.25 * largo, c, 0.7 * (1 - u) * largo, 0.42 * (1 - u * 0.6));
    }
    for (let i = 0; i < polvo.n; i++) {   // escarcha y purpurina dorada: puntos diminutos que centellean
      const u = (t * (0.9 + azar(i, 9) * 0.6) + azar(i, 10)) % 1, a = azar(i, 11) * 6.2832, r = 0.1 + u * (0.35 + 0.6 * azar(i, 12)), cent = Math.pow(0.5 + 0.5 * Math.sin(t * (9 + azar(i, 13) * 14) + i), 3);
      polvo.pon(i, Math.cos(a) * r, Math.abs(Math.sin(a)) * r * 0.8 + 0.05, -(0.3 + u * 3.4) * largo, i % 3 ? HIELO : ORO, (0.25 + 0.75 * cent) * (1 - u) * largo, 0.05 + 0.1 * cent);
    }
    for (let i = 0; i < NCH; i++) {   // chispas: saltan del escape, caen y dejan una raya
      const u = (t * (1.7 + azar(i, 14)) + azar(i, 15)) % 1, vx = (azar(i, 16) - 0.5) * 1.5, vy = azar(i, 17) * 1.1, vz = 2.4 + azar(i, 18) * 2;
      const en = (q, k) => { chPos.set([vx * q, Math.max(-0.3, vy * q - 1.5 * q * q), -vz * q * largo], k); };
      en(u, i * 6); en(Math.max(0, u - 0.07), i * 6 + 3);
      c.copy(ORO).lerp(i % 4 === 0 ? VERDE : ROJO, u * 0.7); chCol.set([1, 0.95, 0.7, (1 - u) * largo, c.r, c.g, c.b, 0], i * 8);
    }
    fuego.listo(); nucleo.listo(); polvo.listo(); chGeo.attributes.position.needsUpdate = chGeo.attributes.color.needsUpdate = true;
  };
}

// luces de Navidad: guirnalda con cable que cuelga en ondas por los costados y el techo, bombillas con casquillo y halo que corren de color
let HALO = null;
function halo() {
  if (HALO) return HALO;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (HALO = conTextura(cv));
}
function ponerLuces(cuerpo, yLado) {
  cuerpo.updateMatrixWorld(true);
  const rayo = new THREE.Raycaster(), mallas = []; cuerpo.traverse((o) => { if (o.isMesh) mallas.push(o); });
  const toca = (de, dir) => { rayo.set(cuerpo.localToWorld(de), dir); const h = rayo.intersectObjects(mallas, false)[0]; return h ? cuerpo.worldToLocal(h.point.clone()) : null; };
  const N = 49, Z0 = -1.95, Z1 = 1.95, zDe = (i) => Z0 + (Z1 - Z0) * i / (N - 1), tramos = [];
  // cada costado: 4 ondas colgando; la separación a la chapa se suaviza para que el cable no se meta en los pasos de rueda
  for (const lado of [1, -1]) {
    const onda = (i) => yLado + 0.16 - 0.2 * Math.abs(Math.sin(i / (N - 1) * Math.PI * 4));
    const x = []; for (let i = 0; i < N; i++) { const h = toca(new THREE.Vector3(lado * 6, onda(i), zDe(i)), new THREE.Vector3(-lado, 0, 0)); x.push(h && Math.abs(h.x) > 0.2 ? Math.abs(h.x) : 0); }
    const gordo = x.map((_, i) => Math.max(...x.slice(Math.max(0, i - 2), i + 3))), liso = gordo.map((_, i) => { const t = gordo.slice(Math.max(0, i - 2), i + 3).filter((v) => v); return t.length && gordo[i] ? t.reduce((a, b) => a + b, 0) / t.length : 0; });
    let tramo = [];
    for (let i = 0; i < N; i++) { if (liso[i]) tramo.push(new THREE.Vector3(lado * (liso[i] + 0.06), onda(i), zDe(i))); else if (tramo.length) { tramos.push(tramo); tramo = []; } }
    if (tramo.length) tramos.push(tramo);
  }
  // por arriba: dos hileras simétricas a los lados del techo y del capó, en ondas pequeñas
  for (const lado of [1, -1]) { let tramo = []; for (let i = 0; i < N; i++) { const z = zDe(i), h = toca(new THREE.Vector3(lado * 0.46, 6, z), new THREE.Vector3(0, -1, 0)); if (h) tramo.push(new THREE.Vector3(lado * 0.46, h.y + 0.07 + 0.035 * Math.abs(Math.sin(i / (N - 1) * Math.PI * 7)), z)); else if (tramo.length) { tramos.push(tramo); tramo = []; } } if (tramo.length) tramos.push(tramo); }
  const cable = new THREE.MeshStandardMaterial({ color: 0x0e3d22, roughness: 0.6 }), sitios = [];
  for (const t of tramos) {
    if (t.length < 3) continue;
    const c = new THREE.CatmullRomCurve3(t); cuerpo.add(new THREE.Mesh(new THREE.TubeGeometry(c, t.length * 3, 0.012, 5), cable));
    const n = Math.max(2, Math.round(c.getLength() / 0.34)); for (let k = 0; k <= n; k++) sitios.push(c.getPointAt(k / n));
  }
  const bases = [0xff2b36, 0xffc21a, 0x25e86a, 0x2fa8ff].map((c) => new THREE.Color(c));
  const bulbo = new THREE.SphereGeometry(0.066, 10, 8); bulbo.scale(1, 1.45, 1); const casq = new THREE.CylinderGeometry(0.028, 0.028, 0.045, 8), mCasq = new THREE.MeshStandardMaterial({ color: 0xd9a52b, metalness: 0.7, roughness: 0.35 });
  const m4 = new THREE.Matrix4();
  const casquillos = new THREE.InstancedMesh(casq, mCasq, sitios.length); sitios.forEach((p, i) => casquillos.setMatrixAt(i, m4.makeTranslation(p.x, p.y - 0.015, p.z))); cuerpo.add(casquillos);
  const grupos = bases.map((c, k) => {
    const mios = sitios.filter((_, i) => i % 4 === k), mat = new THREE.MeshBasicMaterial({ color: c.clone(), toneMapped: false });
    const inst = new THREE.InstancedMesh(bulbo, mat, mios.length); mios.forEach((p, i) => inst.setMatrixAt(i, m4.makeTranslation(p.x, p.y - 0.1, p.z))); cuerpo.add(inst);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(mios.flatMap((p) => [p.x, p.y - 0.1, p.z]), 3));
    const pm = new THREE.PointsMaterial({ color: c, map: halo(), size: 0.75, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9, toneMapped: false }); cuerpo.add(new THREE.Points(g, pm));
    return { mat, pm };
  });
  casquillos.onBeforeRender = () => { const t = performance.now() / 260; grupos.forEach((g, k) => { const v = 0.5 + 0.5 * Math.sin(t - k * Math.PI / 2); g.mat.color.copy(bases[k]).multiplyScalar(0.7 + 0.5 * v); g.pm.opacity = 0.35 + 0.65 * v; }); };
}
// gorro de Papá Noel: una sola pieza de tela que sube, se dobla y cae hacia atrás (la punta se balancea), con vuelta de pelo y pompón
function ponerGorro(cuerpo) {
  cuerpo.updateMatrixWorld(true);
  const rayo = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0); let alto = 0.9, z = -0.2;
  const mallas = []; cuerpo.traverse((o) => { if (o.isMesh) mallas.push(o); });
  for (const zz of [-0.5, -0.2, 0.1]) { rayo.set(cuerpo.localToWorld(new THREE.Vector3(0.12, 6, zz)), abajo); const h = rayo.intersectObjects(mallas, false)[0]; if (h) { const y = cuerpo.worldToLocal(h.point.clone()).y; if (y > alto) { alto = y; z = zz; } } }
  const rojo = new THREE.MeshStandardMaterial({ color: 0xd8141c, roughness: 0.75, emissive: 0x4a0407 }), blanco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0x555555 });
  const g = new THREE.Group(), U = 26, V = 24;
  const eje = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0.01, 0.42, -0.01], [0.1, 0.74, -0.08], [0.34, 0.86, -0.22], [0.6, 0.72, -0.36], [0.72, 0.46, -0.44]].map((p) => new THREE.Vector3(...p)));
  const radio = (u) => 0.46 * Math.pow(1 - u, 1.15) + 0.055;
  const pos = new Float32Array((U + 1) * (V + 1) * 3), idx = [];
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const puntos = eje.getSpacedPoints(U), tang = puntos.map((_, i) => eje.getTangentAt(i / U));
  // marco que se arrastra a lo largo del eje, para que la tela no se retuerza
  const N0 = new THREE.Vector3(1, 0, 0), marcos = []; { const n = N0.clone(), q = new THREE.Quaternion(); for (let i = 0; i <= U; i++) { if (i) n.applyQuaternion(q.setFromUnitVectors(tang[i - 1], tang[i])); marcos.push([n.clone(), new THREE.Vector3().crossVectors(tang[i], n).normalize()]); } }
  const pompon = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), blanco); pompon.castShadow = true;
  const c = new THREE.Vector3(), pliega = (t) => {
    for (let i = 0; i <= U; i++) {
      const u = i / U, bal = u * u; c.copy(puntos[i]); c.x += Math.sin(t * 3.1) * 0.05 * bal; c.z += Math.sin(t * 4.3 + 1) * 0.07 * bal; c.y += Math.sin(t * 5.2) * 0.035 * bal;
      const [n, b] = marcos[i], r = radio(u);
      for (let j = 0; j <= V; j++) { const a = j / V * Math.PI * 2, k = (i * (V + 1) + j) * 3, x = Math.cos(a) * r, y = -Math.sin(a) * r; pos[k] = c.x + n.x * x + b.x * y; pos[k + 1] = c.y + n.y * x + b.y * y; pos[k + 2] = c.z + n.z * x + b.z * y; }
      if (i === U) pompon.position.copy(c).addScaledVector(tang[U], 0.1);
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  pliega(0);
  const tela = new THREE.Mesh(geo, rojo); tela.castShadow = true; tela.frustumCulled = false; rojo.side = THREE.DoubleSide; tela.onBeforeRender = () => pliega(performance.now() / 1000);
  const vuelta = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.13, 14, 40), blanco); vuelta.rotation.x = Math.PI / 2; vuelta.position.y = 0.08; vuelta.castShadow = true;
  g.add(tela, vuelta, pompon);
  g.scale.setScalar(0.6); g.position.set(0, alto - 0.04, z); cuerpo.add(g);
}
// borde de luz: un reflejo en el contorno de la chapa que separa el coche del fondo; world.js pone el color y la fuerza de cada mapa
export const BORDE = { color: { value: new THREE.Color(0xdcecff) }, fuerza: { value: 0 } };
function conBorde(mat) {
  const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r);
    sh.uniforms.bordeColor = BORDE.color; sh.uniforms.bordeFuerza = BORDE.fuerza;
    sh.fragmentShader = 'uniform vec3 bordeColor;\nuniform float bordeFuerza;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'float canto = 1.0 - saturate(dot(normal, normalize(vViewPosition)));\n  outgoingLight += bordeColor * (canto * canto * canto) * bordeFuerza;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'borde' + clave;
}
// rayas rojas y blancas en diagonal sobre la pintura: se calculan con la posición de cada punto dentro del coche (aCarro), así siguen de una pieza a otra
export const CARAMELO = 0xfff1f1;
function rayar(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 aCarro;\nvarying vec3 vCarro;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCarro = aCarro;');
    sh.fragmentShader = 'varying vec3 vCarro;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float raya = fract((vCarro.z + vCarro.y * 1.1 + vCarro.x * 0.55) / 0.62);
  float borde = fwidth(raya) + 0.001;
  float roja = smoothstep(0.0, borde, raya) * (1.0 - smoothstep(0.5, 0.5 + borde, raya));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.004, 0.012), roja);`);
  };
  mat.customProgramCacheKey = () => 'caramelo';
}
function situarRayas(cuerpo, ...pinturas) {
  cuerpo.updateMatrixWorld(true);
  const inv = cuerpo.matrixWorld.clone().invert(), v = new THREE.Vector3();
  cuerpo.traverse((o) => {
    if (!o.isMesh || !pinturas.includes(o.material)) return;
    o.geometry = o.geometry.clone();
    const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3), m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); a.set([v.x, v.y, v.z], i * 3); }
    o.geometry.setAttribute('aCarro', new THREE.BufferAttribute(a, 3));
  });
}
// ---------- neón bajo el coche ----------
const NEON_ANCHO = 4.4, NEON_LARGO = 7.4, NEON_MAPAS = new Map();
// charco de luz en el suelo: fuerte junto a los faldones, se deshace hacia fuera y las ruedas le hacen sombra
function texturaNeon(neon, zD, zT) {
  const clave = [neon, zD.z, zD.r, zT.z, zT.r, zD.x].join('|');
  if (NEON_MAPAS.has(clave)) return NEON_MAPAS.get(clave);
  const W = 128, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), img = g.createImageData(W, H), c = new THREE.Color(neon).convertLinearToSRGB();
  const z0 = zT.z - 0.55, z1 = zD.z + 0.55, medio = (z0 + z1) / 2, hz = (z1 - z0) / 2, hx = 0.82, R = 0.35;
  const suave = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = ((i + 0.5) / W - 0.5) * NEON_ANCHO, z = (0.5 - (j + 0.5) / H) * NEON_LARGO;
    const qx = Math.abs(x) - (hx - R), qz = Math.abs(z - medio) - (hz - R);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R;   // distancia al contorno de los bajos
    let I = d > 0 ? Math.exp(-Math.pow(d / 0.56, 1.5)) : 1 - 0.4 * suave(0, 0.75, -d);
    for (const r of [zD, zT]) I *= 1 - 0.55 * Math.exp(-Math.pow((z - r.z) / (r.r * 0.85), 2)) * suave(0.7, 1.0, Math.abs(x)) * (1 - suave(1.35, 2.0, Math.abs(x)));
    I *= (1 - suave(1.6, 2.15, Math.abs(x))) * (1 - suave(2.7, 3.6, Math.abs(z - medio)));
    const p = (j * W + i) * 4, nucleo = Math.pow(I, 4) * 0.18;
    img.data[p] = 255 * (c.r + (1 - c.r) * nucleo); img.data[p + 1] = 255 * (c.g + (1 - c.g) * nucleo); img.data[p + 2] = 255 * (c.b + (1 - c.b) * nucleo);
    img.data[p + 3] = I < 0.01 ? 0 : 255 * I + (Math.random() - 0.5) * 3;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; NEON_MAPAS.set(clave, t); return t;
}
// lo que la luz rebota en los faldones, paragolpes y ruedas: solo la parte baja del coche se tiñe
function reflejoNeon(raiz, neon) {
  const uRaiz = { value: new THREE.Matrix4() }, uColor = { value: new THREE.Color(neon) }, vistos = new Set();
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    for (const mat of [].concat(o.material)) {
      if (!mat.isMeshStandardMaterial || vistos.has(mat) || mat.userData.neon) continue;   // los compartidos entre coches se quedan como están
      vistos.add(mat);
      if (mat === MAT_PINZA) continue;
      mat.userData.neon = true;
      const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : mat.customProgramCacheKey();
      mat.onBeforeCompile = (sh, r) => {
        antes.call(mat, sh, r);
        sh.uniforms.uNeonRaiz = uRaiz; sh.uniforms.uNeonColor = uColor;
        sh.vertexShader = 'uniform mat4 uNeonRaiz;\nvarying float vNeonAlto;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vNeonAlto = abs((uNeonRaiz * modelMatrix * vec4(transformed, 1.0)).y);');
        sh.fragmentShader = 'uniform vec3 uNeonColor;\nvarying float vNeonAlto;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uNeonColor * 0.07 * (1.0 - smoothstep(0.14, 0.42, vNeonAlto));');
      };
      mat.customProgramCacheKey = () => 'neon' + clave;
    }
  });
  return uRaiz;
}

export function crearCoche({ color = 0xffc21a, franja = 0x16161a, numero = '12', neon = null, acabado = 'brillante', estiloFranja = 'doble', llantas = 0xb98a3a, aleron = 'clasico', llama = 0xffaa28, llamaEstilo = null, gorro = 'ninguno', luces = 'ninguna', modelo = 'rally', ligero = false, interior = !ligero, rines = 'clasica' } = {}) {
  const M = (VERSION.v2 && MODELOS2[modelo]) || MODELOS[modelo] || MODELOS.rally;
  const RUE = M.rueda, dN = M.dN ?? 0;
  const defRueda = (del) => { const r = del ? (RUE.rF ?? RUE.r) : (RUE.rT ?? RUE.r), w = del ? (RUE.wF ?? RUE.w) : (RUE.wT ?? RUE.w), z = del ? RUE.zF : RUE.zT; let x = del ? (RUE.xF ?? RUE.x) : (RUE.xT ?? RUE.x); if (x == null) x = anchoMax(M.cuerpo, z) - w / 2 + (M.rueda.sal ?? 0.05); return { r, w, z, x }; };
  const caramelo = color === CARAMELO;   // skin bastón de caramelo: toda la chapa a rayas, sin pegatinas
  if (caramelo) { color = 0xffffff; estiloFranja = 'ninguna'; }
  const oro = color === ORO_CAMPEON;   // el oro del ganador es un trofeo: su acabado no se puede cambiar
  if (oro) { color = 0xf6cf6a; if (llantas === 0xb98a3a) llantas = 0xf0c455; }   // las llantas se pueden cambiar; con las de serie van en oro trofeo
  // el amarillo metalizado que se compra queda amarillo limón, para que no se pueda confundir con el oro
  else if (color === 0xffc21a && acabado === 'metalico') { color = 0xffe600; acabado = 'metalicoAmarillo'; }
  const AC = oro ? ACABADOS.trofeo : ACABADOS[acabado] || ACABADOS.brillante;
  const { color: kc, blanco, ...PROP } = AC;
  const pintura = (c) => { const col = new THREE.Color(c); if (kc) col.multiplyScalar(kc); if (blanco) col.lerp(new THREE.Color(0xeef2f8), blanco); if (ligero && !PROP.iridescence) { const { clearcoat, clearcoatRoughness, ...basico } = PROP; return new THREE.MeshStandardMaterial({ ...basico, roughness: clearcoat ? Math.min(basico.roughness, 0.2) : basico.roughness, color: col, envMap: ENTORNO || null }); }   // en carrera: sin capa de barniz (mucho más barato de pintar)
    return new THREE.MeshPhysicalMaterial({ ...PROP, color: col, envMap: (oro && ENTORNO_ORO) || ENTORNO || null }); };
  const mPint = pintura(color); mPint.userData.pintura = true;   // los clones heredan la marca
  const mPintD = mPint.clone(); mPintD.side = THREE.DoubleSide;
  if (caramelo) { rayar(mPint); rayar(mPintD); }
  conBorde(mPint); conBorde(mPintD);
  const mCristal = new (ligero ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color: 0x1b3348, metalness: 0.35, roughness: 0.03, transparent: true, opacity: 0.66, envMap: ENTORNO || null, envMapIntensity: 1.7 });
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
  if (M.molde) M.molde.montar(cuerpo, { mPint, mCristal, mNegro, mCromo, env: ENTORNO || null });
  else cuerpo.add(loft(M.cuerpo, mPint, { sub: 7 }));
  for (const ex of (M.extra || [])) cuerpo.add(loft(ex, mPint, { sub: 6 }));
  if (M.sinCabina || M.molde) { /* coche abierto, o habitáculo ya incluido */ }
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

  // pegatinas: pegadas a la chapa y al tamaño de cada coche; dorsales, juntas, tiradores y adornos quedan por encima
  const S = superficie(cuerpo.children.filter((m) => m.userData.loft), mCristal, modelo);
  const rF = defRueda(true), rT = defRueda(false), seccionEn = (z) => { let k = 0; while (k < M.cuerpo.length - 2 && M.cuerpo[k + 1][0] > z) k++; return M.cuerpo[k]; };
  const zRuedaD = M.ventana?.[1] ?? rF.z - rF.r - 0.17, zRuedaT = M.ventana?.[0] ?? rT.z + rT.r + 0.17;   // hueco libre entre las dos ruedas
  const sec = seccionEn((zRuedaD + zRuedaT) / 2);
  const yBajo = M.banda?.[0] ?? Math.max(sec[2] + 0.07, (M.suelo ?? 0.33) + 0.06), yAlto = M.banda?.[1] ?? sec[4] + 0.03, alto = yAlto - yBajo;
  const N = M.num || {};   // sitio del dorsal según el coche: puertas, capó, techo, morro...
  let dorsal = N.lado !== false ? { sz: Math.min(N.s ?? 0.44, alto * 1.04), y: (yBajo + yAlto) / 2 } : null;
  if (dorsal) dorsal.z = zRuedaD - dorsal.sz / 2 - 0.02;
  const matP = (map, capa) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -capa, polygonOffsetUnits: -capa });
  if (['doble', 'lateral', 'completa', 'llamas', 'rayo', 'damero', 'tribal', 'garras', 'estrellas', 'velocidad'].includes(estiloFranja)) {
    const zD = CORRIDAS.includes(estiloFranja) || !dorsal ? zRuedaD : dorsal.z - dorsal.sz / 2 - 0.03, zT = zRuedaT;
    const cv = dibujoLado(estiloFranja, franja, Math.max(64, Math.round((zD - zT) * PPM)), Math.round(alto * PPM));
    if (cv) { const tex = conTextura(cv);
      for (const lado of [1, -1]) { const dm = parche(64, 20, enCostado(S, lado, zD, zT, yBajo, yAlto, 0.006), matP(tex, 2)); dm.renderOrder = 2; cuerpo.add(dm); } }
    for (const [dat, anchoMx, es] of [[M.capo, (M.anchoD || {}).capo ?? 0.95, 'capo'], [M.tejado, (M.anchoD || {}).techo ?? 0.95, 'techo'], [M.maletero, (M.anchoD || {}).cola ?? 0.95, 'cola']]) {
      const tramo = es === 'capo' && estiloFranja === 'doble' && CAPO_LARGO[modelo];
      const z = tramo ? (tramo[0] + tramo[1]) / 2 : dat[1], largo = tramo ? tramo[1] - tramo[0] : dat[2]; if (!largo || (es === 'cola' && M.caja)) continue;   // en la pickup detrás va la caja abierta
      let ancho = anchoMx; while (ancho > 0.12 && (S.arriba(ancho * 0.56, z) == null || S.arriba(-ancho * 0.56, z) == null)) ancho *= 0.9;   // nunca más ancha que la chapa
      // si en ese panel va un dorsal, el rayo, el tribal, las estrellas y las estelas se ponen a los dos lados para que no los tape
      const num = ['rayo', 'tribal', 'estrellas', 'velocidad'].includes(estiloFranja) && (N.planos || []).find((q) => Math.abs(q[1] - z) < largo / 2);
      let total = num && !M.anchoD ? 1.5 : ancho; while (total > ancho && (S.arriba(total * 0.52, z) == null || S.arriba(-total * 0.52, z) == null)) total *= 0.93;   // para los lados se aprovecha todo el ancho de la chapa
      const col = num ? Math.min(0.46, (total - num[2] - 0.04) / 2) : 0, sep = col > 0.12 ? (num[2] + 0.04 + col) / 2 : 0;
      for (const [w, x] of col > 0.12 ? [[col, -sep], [col, sep]] : [[ancho, 0]]) {
        const dc = dibujoCapo(estiloFranja, franja, Math.round(w * PPM), Math.round(largo * PPM), !!tramo); if (!dc) continue;
        const p = parche(20, 40, encima(S, w, z, largo, 0.007, x), matP(conTextura(dc), 2)); p.renderOrder = 2; cuerpo.add(p);
      }
    }
  }
  // faldones, splitter, difusor
  if (!M.abierto) { poner(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.5), mNegro), 0.9, M.suelo ?? 0.33, 0); poner(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.5), mNegro), -0.9, M.suelo ?? 0.33, 0);
  if (!(M.molde && M.tubular)) poner(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.22), mNegro), 0, (M.suelo ?? 0.31) - 0.02, 2.1 + dN); if (M.extras2 !== 'rally' && M.extras2 !== 'cupe') poner(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.3), mNegro), 0, (M.suelo ?? 0.33) + 0.03, -2.2); }
  // toma de aire del capó, parrilla con lamas
  if (M.toma) poner(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.45), mNegro), 0, 0.97, 1.08, 0.22);
  if (!M.abierto && !M.raptor) { poner(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.05), mNegro), 0, M.fy - 0.12, 2.14 + dN);
  for (let i = 0; i < 3; i++) poner(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.012, 0.06), mCromo), 0, M.fy - 0.17 + i * 0.05, 2.15 + dN); }
  // matrículas
  if (!M.abierto) for (const [z, ry] of [[2.16 + dN, 0], [-2.16, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), new THREE.MeshBasicMaterial({ map: texturaMatricula() })); m.scale.set(1.3, 1.3, 1); m.position.set(0, M.fy - 0.28 + (z < 0 ? 0.28 : 0), z); m.rotation.y = ry; cuerpo.add(m); }
  if (modelo === 'rally' && M.molde) {   // la berlina trae su propia placa blanca detrás: la matrícula escrita va justo encima, pegada a la chapa
    cuerpo.updateMatrixWorld(true);
    const golpe = new THREE.Raycaster(new THREE.Vector3(0, 0.615, -4), new THREE.Vector3(0, 0, 1)).intersectObjects(cuerpo.children, true)[0];
    if (golpe) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), new THREE.MeshBasicMaterial({ map: texturaMatricula() })); m.position.set(0, 0.615, golpe.point.z - 0.006); m.rotation.y = Math.PI; cuerpo.add(m); }
  }
  // puertas: junta y tirador
  if (!M.abierto) for (const lado of [-1, 1]) {
    const x = xLado(M.decal[0] + 0.1) + 0.003;
    const mJunta = new THREE.MeshBasicMaterial({ color: 0x0b0c10, side: THREE.DoubleSide });
    for (const z of [0.78, -0.28, -0.98]) cuerpo.add(parche(1, 24, enCostado(S, lado, z + 0.006, z - 0.006, M.decal[0] - 0.13, M.decal[0] + 0.49, 0.009), mJunta));
    { const y = M.decal[0] + 0.34, h = S.lado(lado, y, -0.12); poner(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.035, 0.2), mCromo), lado * ((h ?? x) + 0.014), y, -0.12); }
    // retrovisor
    poner(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.18), mNegro), lado * (x + 0.04), M.espY ?? (M.decal[0] + 0.52), M.espZ ?? 0.66);
    poner(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.09), mPint), lado * (x + 0.14), (M.espY ?? (M.decal[0] + 0.52)) + 0.06, M.espZ ?? 0.66);
  }
  // tapa del depósito, con su aro, en la aleta trasera derecha
  if (!M.abierto && !M.caja && !M.f1) { const z = rT.z + 0.12, y = Math.max(rT.r * 2 + 0.2, yAlto + 0.12), h = S.lado(1, y, z);
    if (h != null) for (const [rad, mat, fuera] of [[0.078, mNegro, 0.006], [0.058, mCromo, 0.014]]) { const g = new THREE.CylinderGeometry(rad, rad, 0.012, 24); g.rotateZ(Math.PI / 2); poner(new THREE.Mesh(g, mat), h + fuera, y, z); } }
  // alerón con soportes (según el elegido)
  const alt = new THREE.Group(); const alaF1 = aleron === 'clasico' || aleron === 'ninguno';   // F1: el alerón elegido SUSTITUYE al de serie (solo 'clasico' deja el ala original)
  alt.position.set(0, M.alDy, M.alZ); cuerpo.add(alt);
  const ponerA = (m, x, y, z, rx = 0) => { m.position.set(x, y, z); m.rotation.x = rx; alt.add(m); return m; };
  const bx = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const mFr = new THREE.MeshStandardMaterial({ color: franja, roughness: 0.5 });
  const dY = M.molde && aleron === 'gt' ? M.gtY : M.cajaAuto ? alturaTecho(M.cuerpo, -1.4) + 0.45 : (M.deckY ?? 1.0), aZ = M.alZa ?? -1.95, aW = M.alW ?? 0.97;   // altura de la cubierta trasera, posición y semianchura del alerón
  if (M.f1) { if (M.molde) M.molde.aleron(alt, mPint, mNegro, aleron); /* en el monoplaza el alerón del garaje sustituye al trasero */ }
  else if (M.molde && aleron === 'clasico') M.molde.aleron(alt, mPint, mNegro);
  else if (M.molde && (aleron === 'gt' || (aleron === 'ducktail' && !M.tubular))) alerones(alt, cuerpo, aleron, { mPint, mNegro, mFr, ancho: aW });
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
  const mTubo = mCromo.clone(); mTubo.side = THREE.DoubleSide;
  const mHollin = new THREE.MeshStandardMaterial({ color: 0x0c0b0c, roughness: 0.9, metalness: 0.3, side: THREE.DoubleSide });
  const torno = (pts) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20); g.rotateX(-Math.PI / 2); return g; };   // +y del perfil = hacia atrás
  for (const l of (M.escX || [-0.45, 0.45])) {   // tubo hueco: camisa, labio grueso que sobresale y el interior negro de hollín
    const z = M.escZ ?? -2.22;
    escapes.push(malla(torno([[0.044, -0.16], [0.05, 0.09], [0.061, 0.1], [0.062, 0.14], [0.057, 0.153], [0.049, 0.152], [0.046, 0.138]]), mTubo, l, M.ey, z));
    malla(torno([[0.047, 0.139], [0.043, -0.1], [0.001, -0.1]]), mHollin, l, M.ey, z);
  }
  // antena y piloto (con casco)
  if (M.antena) poner(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.35, 0.02), mNegro), 0.5, M.antena, -0.9, -0.2);
  if (!montarConductor(cuerpo, modelo, { color: mPint.color, env: ENTORNO || null }) && (!interior || !M.molde))   // con interior a la vista ya hay piloto
  { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3, metalness: 0.1 })); h.position.set(M.f1 ? 0 : 0.36, M.piloto, M.asiento[0] + 0.1); cuerpo.add(h);
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, 6.3, 0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.1 })); v.position.copy(h.position); v.position.z += 0.03; cuerpo.add(v); }
  // dorsales
  const tex = oro ? texturaCampeon(numero) : texturaNumero(numero, '#ffffff', '#16161a');
  const mNum = () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });   // encima de las pegatinas
  const ponerNum = (geo) => { const d = geo; d.renderOrder = 6; cuerpo.add(d); };
  if (dorsal) for (const lado of [-1, 1]) {
    let { sz, y, z } = dorsal, p;
    for (;;) { p = enCostado(S, lado, z + lado * sz / 2, z - lado * sz / 2, y - sz / 2, y + sz / 2, 0.013); if (sz < 0.16 || completo(10, 10, p)) break; sz *= 0.92; }   // entero o más pequeño
    ponerNum(parche(14, 14, p, mNum()));
  }
  for (const [, zz, sz0] of (N.planos || [])) {
    let sz = sz0, p;
    for (;;) { p = encima(S, sz, zz, sz, 0.013); if (sz < 0.12 || completo(8, 8, p)) break; sz *= 0.92; }
    ponerNum(parche(12, 12, p, mNum()));
  }

  // ruedas: cada coche con su tamaño de neumático; la llanta queda hundida en el neumático
  const ruedas = [];
  const mNeum = new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.9, side: THREE.DoubleSide });
  const mLlanta = new THREE.MeshStandardMaterial({ color: llantas, roughness: 0.22, metalness: 0.9, envMap: ENTORNO || null, envMapIntensity: 1.4 });
  const mDisco = new THREE.MeshStandardMaterial({ color: 0x8a8d94, roughness: 0.35, metalness: 0.9 }), mDisco2 = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.7, side: THREE.DoubleSide });   // se ve el interior del barril en diagonal
  const mTuerca = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.3, metalness: 0.7, envMap: ENTORNO || null });
  for (const [sg, delantera] of [[-1, true], [1, true], [-1, false], [1, false]]) {
    const d = defRueda(delantera);
    const pivote = new THREE.Group(); pivote.position.set(sg * d.x, d.r + 0.05 + (M.ruedaY || 0), d.z); if (M.caida) pivote.rotation.z = sg * M.caida;       // +0.05: el neumático nunca se hunde en el suelo
    const giro = new THREE.Group();
    construirRueda(giro, rines, d.r, d.w, sg, { mNeum, mLlanta, mDisco, mDisco2, mCromo, mTuerca }, modelo === 'pickup' || modelo === 'buggy');
    fusionar(giro); pivote.add(giro);
    pivote.add(pinzaFreno(d, sg));
    if (M.aroRojo) { const aro = new THREE.Mesh(new THREE.TorusGeometry(d.r * 0.748, 0.01, 8, 64), new THREE.MeshStandardMaterial({ color: 0xe0231a, roughness: 0.6 })); aro.position.x = sg * (d.w / 2 + 0.003); aro.rotation.y = Math.PI / 2; pivote.add(aro); }
    raiz.add(pivote);
    ruedas.push({ pivote, giro, delantera, r: d.r, w: d.w });
  }
  if (M.f1 && !M.molde) {   // brazos de suspensión que unen cada rueda con el chasis
    for (const rw of ruedas) { const br = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(rw.pivote.position.x) - 0.35, 0.03, 0.05), mNegro); br.position.set(Math.sign(rw.pivote.position.x) * (Math.abs(rw.pivote.position.x) + 0.35) / 2 * 0.98, rw.pivote.position.y + 0.02, rw.pivote.position.z); cuerpo.add(br); }
  }
  // suelo del coche (para que no se vea por debajo)
  if (!M.molde) poner(new THREE.Mesh(new THREE.BoxGeometry(M.f1 ? 0.7 : 1.6, 0.05, M.f1 ? 4.1 : M.abierto ? 3.7 : 4.2), mNegro), 0, M.suelo ?? 0.3, 0);
  // faldillas rojas de rally detrás de las ruedas traseras
  if (modelo === 'rally' || modelo === 'pickup') { const d = defRueda(false), mF = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.7 }), mB = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.7 });
    for (const sg of [-1, 1]) { const z = d.z - d.r - 0.12; poner(new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.92, d.r * 0.8, 0.035), mF), sg * d.x, d.r * 0.68, z, 0.1); poner(new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.7, 0.045, 0.042), mB), sg * d.x, d.r * 0.56, z - 0.012, 0.1); } }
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
  if (M.f1 && !M.molde) {      // monoplaza: alerones, pontones, caja de aire, halo (todo apoyado en la carrocería)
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
  if (M.f1 && !M.molde) {   // alerón elegido en el monoplaza: GT = ala de tres elementos y placas altas; cola de pato = solo un gurney sobre la tapa del motor
    if (aleron === 'gt') { bx2(1.5, 0.05, 0.46, 0, 1.08, -2.14, mNegro, 0.16); bx2(1.5, 0.04, 0.3, 0, 1.3, -2.2, mPint, 0.5); for (const l of [-1, 1]) bx2(0.04, 0.74, 0.84, l * 0.78, 1.1, -2.16, mFr); bx2(0.08, 0.84, 0.14, 0, 0.62, -2.0, mNegro); }
    else if (aleron === 'ducktail') { bx2(0.9, 0.05, 0.32, 0, 0.62, -2.12, mPint, 0.3); bx2(0.08, 0.2, 0.12, 0, 0.5, -2.0, mNegro); }
  }
  if (interior && M.molde && !M.sinCabina) abrirCabina(cuerpo, { color: mPint.color, env: ENTORNO || null });   // interior a la vista
  fusionar(cuerpo);

  // --- luz de suelo (solo en estilos de neón): las tiras van escondidas bajo los faldones, así que solo se ve su luz ---
  const haces = [], luzSuelo = [];
  if (neon !== null) {
    const zD = defRueda(true), zT = defRueda(false), mapa = texturaNeon(neon, zD, zT);
    // la capa normal da color sobre asfalto claro; la aditiva, brillo
    for (const [y, mezcla, alfa] of [[0.035, THREE.NormalBlending, 0.65], [0.042, THREE.AdditiveBlending, 0.8]]) {
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(NEON_ANCHO, NEON_LARGO), new THREE.MeshBasicMaterial({ map: mapa, opacity: alfa, transparent: true, blending: mezcla, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12 }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = y; glow.renderOrder = 4; glow.name = 'neonSuelo'; raiz.add(glow); luzSuelo.push(glow);
    }
  }

  // --- llamaradas del escape (boost): conos aditivos anidados que tiemblan y se alargan ---
  const lc = new THREE.Color(llama), lcClaro = lc.clone().lerp(new THREE.Color(0xfff2c0), 0.6), lcMedio = lc.clone().lerp(new THREE.Color(0xffe9a0), 0.22), lcBoca = new THREE.Color(0xfffbe8);
  const llamas = [];
  // cada capa lleva un degradado a lo largo: caliente en la boca, el color elegido en el medio y la punta que se deshace
  const mkCono = (r, h, [boca, medio], op, normal = false) => {
    const g = new THREE.ConeGeometry(r, h, 14, 8, true); g.translate(0, h / 2, 0);
    const p = g.attributes.position, col = new Float32Array(p.count * 4), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const u = Math.min(1, Math.max(0, p.getY(i) / h)); c.copy(boca).lerp(medio, Math.min(1, u / 0.45)); col.set([c.r, c.g, c.b, u < 0.4 ? 1 : Math.pow(1 - (u - 0.4) / 0.6, 1.3)], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.rotateX(-Math.PI / 2);
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  };
  for (const l of (M.escX || [-0.45, 0.45])) {
    const gr = new THREE.Group(); gr.position.set(l, M.ey, (M.escZ ?? -2.22) - 0.13); gr.visible = false;
    const capas = [mkCono(0.22, 3.7, [lcMedio, lc], 0.75, true), mkCono(0.14, 2.8, [lcClaro, lc], 0.75), mkCono(0.08, 1.8, [lcBoca, lcClaro], 0.95), mkCono(0.3, 1.6, [lc, lc], 0.2)];
    const navidad = llamaEstilo === 'navidad';
    if (navidad) { const rojo = new THREE.Color(0xff1420), verde = new THREE.Color(0x16e05a); capas.forEach((c) => cuerpo.remove(c)); capas.splice(0, 4, mkCono(0.085, 0.95, [lcBoca, verde], 0.8)); gr.userData.navidad = turboNavidad(gr); }
    if (llamaEstilo && !navidad) {   // llamas de fidelidad: más grandes, con núcleo brillante y chispas que salen disparadas
      capas[2].material.opacity = 0.3; capas[1].material.opacity = 0.42; capas[0].material.opacity = 0.6; const extra = mkCono(0.17, llamaEstilo === 'arcoiris' ? 4.8 : 3.8, [lc, lc], 0.5); capas.push(extra); gr.add(extra);
      gr.userData.chispas = []; const nCh = llamaEstilo === 'arcoiris' ? 9 : 5;
      for (let j = 0; j < nCh; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: llamaEstilo === 'arcoiris' ? 0xffffff : lcClaro, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.userData.fase = j / nCh; s.userData.dx = (Math.random() - 0.5) * 0.9; s.userData.dy = (Math.random() - 0.3) * 0.7; gr.add(s); gr.userData.chispas.push(s); }
    }
    capas.forEach((c, k) => { c.renderOrder = k === 0 || k >= 3 ? 1 : k + 1; gr.add(c); }); gr.userData.capas = capas; cuerpo.add(gr); llamas.push(gr);
    // chispas de la boca del escape
    const chis = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); gr.add(chis); gr.userData.chis = chis;
  }
  // destellos de trofeo
  const destellos = [];
  if (oro) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.translate(32, 32);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, 'rgba(255,230,150,.55)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
    for (const [sx, sy] of [[1, 0.09], [0.09, 1], [0.3, 0.3]]) { g.save(); g.scale(sx, sy); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 6.2832); g.fill(); g.restore(); }
    const map = new THREE.CanvasTexture(cv);
    for (const [x, y, z] of [[0.86, 0.85, 1.2], [-0.6, 1.25, -0.3], [-0.9, 0.7, -1.4], [0.4, 1.0, -2.0], [-0.7, 0.75, 1.9], [0.92, 0.8, -0.7]]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sp.position.set(x, y, z); sp.scale.setScalar(0.001); raiz.add(sp); destellos.push(sp);
    }
  }
  const real = realismo(raiz, cuerpo, { mDisco, ligero, ancho: Math.max(rF.x + rF.w / 2, rT.x + rT.w / 2), zF: rF.z + rF.r, zT: rT.z - rT.r });
  let largo = 0;
  function animar(t, activo, dt = 0.016, frenando = false, vel = 0) {
    if (uRaiz) { raiz.updateWorldMatrix(true, false); uRaiz.value.copy(raiz.matrixWorld).invert(); }
    real.animar(dt, frenando, vel);
    destellos.forEach((sp, k) => { const u = (t * 0.55 + k * 0.37) % 1; sp.scale.setScalar(u < 0.3 ? Math.sin(u / 0.3 * Math.PI) * 0.5 + 0.001 : 0.001); });
    largo += ((activo ? 1 : 0) - largo) * Math.min(1, dt * (activo ? 14 : 9));
    const v = largo > 0.03;
    for (let i = 0; i < llamas.length; i++) {
      const gr = llamas[i]; gr.visible = v; if (!v) continue;
      const ps = gr.userData.capas, f = 0.8 + Math.sin(t * 47 + i * 2.1) * 0.12 + Math.sin(t * 91 + i) * 0.1 + Math.random() * 0.08;
      ps.forEach((c, k) => { c.scale.set(1 + Math.sin(t * 60 + k * 1.7 + i) * 0.12, 1 + Math.cos(t * 73 + k) * 0.12, largo * f * (k === 3 ? 1 : 1)); c.rotation.z = t * (5 + k * 2); });
      gr.userData.chis.scale.setScalar(0.6 + Math.random() * 0.5);
      if (gr.userData.navidad) { gr.scale.setScalar(1.3); gr.userData.chis.scale.multiplyScalar(0.8); gr.userData.chis.material.color.setRGB(0.8, 1, 0.82); gr.userData.navidad(t, largo); }
      else if (llamaEstilo) {
        gr.scale.setScalar(llamaEstilo === 'arcoiris' ? 1.45 : 1.25); gr.userData.chis.material.color.copy(llamaEstilo === 'arcoiris' ? ps[0].material.color : lcClaro);
        if (llamaEstilo === 'arcoiris') ps.forEach((c, k2) => c.material.color.setHSL((t * 0.9 + k2 * 0.22 + i * 0.5) % 1, 1, 0.5));
        for (const s of gr.userData.chispas) { const u = (t * 2.6 + s.userData.fase) % 1; s.position.set(s.userData.dx * u, s.userData.dy * u, -u * 4.2 * largo); s.scale.setScalar(Math.max(0.05, 1.2 - u)); s.material.opacity = 0.95 * (1 - u); if (llamaEstilo === 'arcoiris') s.material.color.setHSL((t * 0.9 + s.userData.fase) % 1, 1, 0.65); }
      }
    }
  }

  if (caramelo) situarRayas(cuerpo, mPint, mPintD);
  else ponerVinilo(cuerpo, estiloFranja);
  if (luces === 'navidad') ponerLuces(cuerpo, (yBajo + yAlto) / 2 + 0.08);
  if (gorro === 'papanoel') ponerGorro(cuerpo);
  const uRaiz = neon !== null ? reflejoNeon(raiz, neon) : null;
  return { raiz, cuerpo, ruedas, llamas, haces, luzSuelo, animar, modelo, sombra: real.sombra, ensuciar: real.ensuciar };
}
