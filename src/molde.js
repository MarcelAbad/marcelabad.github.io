// Herramientas comunes para los coches hechos a partir de un plano (skyline.js, huracan.js…):
// carrocería como tubo de secciones y piezas (cristales, juntas, faros) proyectadas sobre la chapa.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// interpolación suave sin rebotes (Hermite monótona) sobre puntos [x, y] con x creciente
export function curva(pts) {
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
// tramos rectos entre los puntos del contorno (aristas limpias)
export function perfil(P, sub) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sub; k++) out.push([0, 1].map((j) => P[i][j] + (P[i + 1][j] - P[i][j]) * k / sub));
  out.push(P[P.length - 1]); return out;
}
// une anillos en una malla cerrada con las caras hacia fuera
export function tubo(anillos) {
  const pos = [], idx = [], m = anillos[0].length;
  for (const a of anillos) for (const p of a) pos.push(...p);
  for (let k = 0; k < anillos.length - 1; k++) for (let e = 0; e < m; e++) { const e2 = (e + 1) % m, a = k * m + e, b = k * m + e2, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
  const tapa = (k, inv) => { let y = 0; for (let e = 0; e < m; e++) y += pos[(k * m + e) * 3 + 1]; const ci = pos.length / 3; pos.push(0, y / m, anillos[k][0][2]); for (let e = 0; e < m; e++) { const e2 = (e + 1) % m; inv ? idx.push(ci, k * m + e2, k * m + e) : idx.push(ci, k * m + e, k * m + e2); } };
  tapa(0, true); tapa(anillos.length - 1, false);
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const espejo = (media, z, dz) => { const a = media.map(([x, y]) => [x, y, z + (dz ? dz(x) : 0)]); for (let i = media.length - 2; i > 0; i--) { const [x, y] = media[i]; a.push([-x, y, z + (dz ? dz(x) : 0)]); } return a; };
// sombreado con aristas vivas, conservando índice (lo usa el sistema de pegatinas)
export const viva = (g) => { const n = toCreasedNormals(g, Math.PI / 6); n.setIndex([...Array(n.attributes.position.count).keys()]); return n; };

// proyector: coloca contornos 2D sobre la carrocería ya construida
export function proyector(chapa, cab) {
  // rejilla 2D por vista: proyectar un punto es mirar solo los pocos triángulos de su casilla
  const tris = [];
  for (const g of [chapa, cab]) { const p = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) tris.push([0, 1, 2].map((k) => [p[ix[i + k] * 3], p[ix[i + k] * 3 + 1], p[ix[i + k] * 3 + 2]])); }
  const C = 0.1, soloCab = tris.slice(tris.length - cab.index.array.length / 3);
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
  const VENT = { 1: vistaDe(2, 1, 0, 1, soloCab), '-1': vistaDe(2, 1, 0, -1, soloCab) }, LADOS = { 1: vistaDe(2, 1, 0, 1), '-1': vistaDe(2, 1, 0, -1) };
  const LUNAS = vistaDe(0, 2, 1, 1, soloCab);
  const VISTAS = { lado: (s) => LADOS[s], arriba: vistaDe(0, 2, 1, 1), morro: vistaDe(0, 1, 2, 1), zaga: vistaDe(0, 1, 2, -1) };
  const pieza = (vista, contorno, sobre = 0.006, lado = 0.05) => {
    let pts = contorno.map(([a, b]) => new THREE.Vector2(a, b)); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    let cortes = THREE.ShapeUtils.triangulateShape(pts, []).map((t) => t.map((i) => pts[i]));
    for (let it = 0; it < 7; it++) {   // se subdivide hasta que los triángulos siguen la curva
      const nuevos = []; let hecho = false;
      for (const t of cortes) {
        const l = [0, 1, 2].map((i) => t[i].distanceTo(t[(i + 1) % 3])), i = l.indexOf(Math.max(...l));
        if (l[i] <= lado) { nuevos.push(t); continue; }
        hecho = true; const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = a.clone().add(b).multiplyScalar(0.5); nuevos.push([a, m, c], [m, b, c]);
      }
      cortes = nuevos; if (!hecho) break;
    }
    const pos = [], memo = new Map(), nx = vista.n, ed = nx.findIndex((q) => q !== 0);
    const punto = (p) => { const k = p.x.toFixed(4) + ',' + p.y.toFixed(4); if (!memo.has(k)) { const h = vista.punto(p.x, p.y); memo.set(k, h ? [h[0] + nx[0] * sobre, h[1] + nx[1] * sobre, h[2] + nx[2] * sobre] : null); } return memo.get(k); };
    for (const t of cortes) { const v = t.map(punto); if (!v.every(Boolean)) continue; const d = v.map((q) => q[ed]); if (Math.max(...d) - Math.min(...d) > (ed === 1 ? 0.12 : ed === 2 ? 0.16 : 0.08)) continue; for (const q of v) pos.push(...q); }   // nada de triángulos que salten de una superficie a otra
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const liso = mergeVertices(g, 1e-4); liso.computeVertexNormals(); return liso;   // normales suaves: sin facetas en lunas y juntas
  };
  return { VISTAS, VENT, LUNAS, pieza };
}
export const suave = (pts, n = 6) => { const P = [...pts, pts[0], pts[1]], o = []; for (let i = 0; i < pts.length; i++) { const a = pts[(i - 1 + pts.length) % pts.length], b = P[i], c = P[i + 1], e = P[i + 2]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3))); } } return o; };
export const circulo = (cx, cy, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 6.2832), cy + r * Math.sin(i / n * 6.2832)]);
export const caja = (x0, y0, x1, y1, q = 0.015) => [[x0 + q, y0], [x1 - q, y0], [x1, y0 + q], [x1, y1 - q], [x1 - q, y1], [x0 + q, y1], [x0, y1 - q], [x0, y0 + q]];

// aletas con volumen: arco que sale de la chapa (x0) hasta `fuera` y tapa la parte alta de la rueda. Devuelve [derecha, izquierda]
export function aletas(radio, x0, fuera) {
  const d0 = fuera - x0;
  const P = [[x0 - 0.06, 0.004], [fuera - 0.02, -0.004], [fuera, 0.012], [fuera - 0.004, 0.038], [fuera - d0 * 0.35, 0.066], [x0 - 0.005, 0.1]];
  const N = 40, a0 = -0.42, a1 = Math.PI + 0.42, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, punta = Math.min(1, Math.min(i, N - i) / 5);
    for (const [x, d] of P) { const rad = radio + d * (0.55 + 0.45 * punta); pos.push(x0 + (x - x0) * (x > x0 ? 0.35 + 0.65 * punta : 1), Math.sin(a) * rad, Math.cos(a) * rad); } }
  const m = P.length;
  for (let i = 0; i < N; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const der = toCreasedNormals(g, Math.PI / 4), izq = der.clone().scale(-1, 1, 1);
  for (const at of Object.values(izq.attributes)) { const v = at.array, n = at.itemSize; for (let i = 0; i < at.count; i += 3) for (let k = 0; k < n; k++) { const a = (i + 1) * n + k, b = (i + 2) * n + k, t = v[a]; v[a] = v[b]; v[b] = t; } }
  return [der, izq];
}

export function materiales({ mPint, mCristal, env }) {
  const liso = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  const lunas = mCristal.clone(); lunas.side = THREE.DoubleSide; lunas.userData.luna = true;
  return {
    liso, cristal: lunas, negro: liso({ color: 0x14151a, roughness: 0.6 }), junta: Object.assign(liso({ color: 0x07080b, roughness: 1 }), { userData: { junta: true } }),
    lente: liso({ color: 0xeaf1ff, emissive: 0xbcc8dd, emissiveIntensity: 0.55, roughness: 0.04, metalness: 0.5, envMap: env, envMapIntensity: 2 }), cromo: liso({ color: 0xd4d9e2, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.5 }),
    rojo: liso({ color: 0xff2a1a, emissive: 0xd01008, emissiveIntensity: 0.9, roughness: 0.2 }), rojoOsc: liso({ color: 0x7a0c08, emissive: 0x4a0502, roughness: 0.2 }),
    ambar: liso({ color: 0xffa21a, emissive: 0xb96a00, roughness: 0.2 }), pintura: Object.assign(mPint.clone(), { side: THREE.DoubleSide })   // las piezas proyectadas pueden quedar del revés
  };
}
