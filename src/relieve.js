// Relieve para faros, pilotos y parrillas: marcos que sobresalen, lamas, rejillas y lentes abombadas apoyadas sobre la chapa.
// `vista` es la del proyector de cada carrocería: { n: dirección hacia fuera, punto(a, b) -> [x, y, z] sobre la chapa }.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const fuera = (vista, a, b, sobre) => { const p = vista.punto(a, b); return p && new THREE.Vector3(p[0] + vista.n[0] * sobre, p[1] + vista.n[1] * sobre, p[2] + vista.n[2] * sobre); };

// tubo que sigue una línea 2D pegada a la chapa (se corta donde no hay chapa o salta de una superficie a otra)
export function cordon(vista, puntos, sobre, radio, cerrado = false) {
  const P = cerrado ? puntos.concat([puntos[0]]) : puntos, trozos = [[]];
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b] = P[i], [c, d] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 0.025));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const q = fuera(vista, a + (c - a) * k / n, b + (d - b) * k / n, sobre), t = trozos[trozos.length - 1];
      if (!q) { if (t.length) trozos.push([]); continue; }
      if (t.length && t[t.length - 1].distanceTo(q) > 0.12) trozos.push([q]); else t.push(q);
    }
  }
  const tubos = trozos.filter((t) => t.length > 1).map((t) => {
    const camino = new THREE.CurvePath(); for (let i = 0; i < t.length - 1; i++) camino.add(new THREE.LineCurve3(t[i], t[i + 1]));
    return new THREE.TubeGeometry(camino, t.length - 1, radio, 5, false);
  });
  return tubos.length ? mergeGeometries(tubos) : new THREE.BufferGeometry().setFromPoints([]);
}
export const marco = (vista, contorno, sobre = 0.028, radio = 0.014) => cordon(vista, contorno, sobre, radio, true);

// rejilla en relieve dentro de un rectángulo (o trapecio: ancho arriba x1, abajo x0)
export function rejilla(vista, y0, y1, x0, x1, { filas = 3, columnas = 0, sobre = 0.026, radio = 0.007 } = {}) {
  const semi = (y) => x0 + (x1 - x0) * (y - y0) / (y1 - y0), g = [];
  for (let i = 1; i <= filas; i++) { const y = y0 + (y1 - y0) * i / (filas + 1); g.push(cordon(vista, [[-semi(y), y], [semi(y), y]], sobre, radio)); }
  for (let j = 1; j <= columnas; j++) { const u = j / (columnas + 1) * 2 - 1; g.push(cordon(vista, [[u * x0, y0], [u * x1, y1]], sobre - 0.003, radio * 0.8)); }
  return mergeGeometries(g.filter((q) => q.attributes.position && q.attributes.position.count));
}

// lente abombada y su aro
export function lupa(vista, a, b, r, sobre = 0.022) {
  const q = fuera(vista, a, b, sobre); if (!q) return null;
  const haciaZ = vista.n[2] >= 0 ? 1 : -1;
  const lente = new THREE.SphereGeometry(r * 0.86, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2); lente.scale(1, 0.55, 1); lente.rotateX(haciaZ * Math.PI / 2); lente.translate(q.x, q.y, q.z);
  const aro = new THREE.TorusGeometry(r, r * 0.17, 6, 22); aro.translate(q.x, q.y, q.z + haciaZ * 0.006);
  return { lente, aro };
}
