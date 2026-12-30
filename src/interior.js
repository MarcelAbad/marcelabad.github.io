// Interior a la vista en los coches cerrados: se abre la chapa que hay detrás de cada cristal y dentro van piloto, volante, asientos y jaula.
import * as THREE from 'three';
import { montarPiloto } from './conductor.js';

const CEL = 0.05, ABIERTAS = new WeakMap();
const clave = (i, j, k) => ((i + 100) * 1000 + j + 100) * 1000 + k + 100;

function rejillaDe(cristales) {
  const g = new Map(), tris = [];
  for (const m of cristales) {
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const t = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k)));
      const caja = new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(0.035); tris.push(t);
      for (let a = Math.floor(caja.min.x / CEL); a <= Math.floor(caja.max.x / CEL); a++) for (let b = Math.floor(caja.min.y / CEL); b <= Math.floor(caja.max.y / CEL); b++) for (let c = Math.floor(caja.min.z / CEL); c <= Math.floor(caja.max.z / CEL); c++) {
        const k = clave(a, b, c); let l = g.get(k); if (!l) g.set(k, l = []); l.push(t);
      }
    }
  }
  return { g, tris };
}

// Copia de la geometría sin lo que queda justo debajo de un cristal. Solo se tocan los triángulos cercanos a uno;
// en el borde se cortan por donde empieza el cristal, para que la ventana salga lisa.
function recortar(geo, g) {
  const nombres = Object.keys(geo.attributes), ats = nombres.map((n) => geo.attributes[n]), ix = geo.index, total = ix ? ix.count : ats[0].count;
  const ancho = ats.map((a) => a.itemSize), paso = ancho.reduce((a, b) => a + b, 0);
  let iPos = 0; for (let k = 0; nombres[k] !== 'position'; k++) iPos += ancho[k];
  const salida = [], rayo = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), toque = new THREE.Vector3();
  let cambiado = 0;
  const vertice = (j) => { const v = new Array(paso); let o = 0; for (let k = 0; k < ats.length; k++) for (let h = 0; h < ancho[k]; h++) v[o++] = ats[k].getComponent(j, h); return v; };
  const mezcla = (u, v, t) => u.map((x, i) => x + (v[i] - x) * t);
  const vistos = new Map();
  const tapado = (x, y, z) => {
    const firma = x.toFixed(4) + y.toFixed(4) + z.toFixed(4); let r = vistos.get(firma); if (r === undefined) vistos.set(firma, r = mirar(x, y, z)); return r;
  };
  const mirar = (x, y, z) => {
    const lista = g.get(clave(Math.floor(x / CEL), Math.floor(y / CEL), Math.floor(z / CEL))); if (!lista) return false;
    p.set(x, y, z); rayo.origin.copy(p).addScaledVector(n, -0.06); rayo.direction.copy(n);
    for (const t of lista) if (rayo.intersectTriangle(t.a, t.b, t.c, false, toque) && toque.distanceTo(p) < 0.06) return true;
    return false;
  };
  const cerca = (v) => {
    const lo = [0, 1, 2].map((h) => Math.floor(Math.min(v[0][iPos + h], v[1][iPos + h], v[2][iPos + h]) / CEL)), hi = [0, 1, 2].map((h) => Math.floor(Math.max(v[0][iPos + h], v[1][iPos + h], v[2][iPos + h]) / CEL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) if (g.has(clave(x, y, z))) return true;
    return false;
  };
  const poner = (u, v, w) => { for (let i = 0; i < paso; i++) salida.push(u[i]); for (let i = 0; i < paso; i++) salida.push(v[i]); for (let i = 0; i < paso; i++) salida.push(w[i]); };
  const pos = (v, o) => o.set(v[iPos], v[iPos + 1], v[iPos + 2]);
  const tratar = (v, hondo) => {
    if (!cerca(v)) { poner(...v); return; }
    pos(v[0], a); pos(v[1], b); pos(v[2], c);
    const largo = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const partir = () => { const m = [mezcla(v[0], v[1], 0.5), mezcla(v[1], v[2], 0.5), mezcla(v[2], v[0], 0.5)]; for (const t of [[v[0], m[0], m[2]], [m[0], v[1], m[1]], [m[2], m[1], v[2]], [m[0], m[1], m[2]]]) tratar(t, hondo + 1); };
    if (largo > 0.09 && hondo < 6) { partir(); return; }
    n.subVectors(b, a).cross(d.subVectors(c, a)).normalize();
    const dentro = v.map((u) => tapado(u[iPos], u[iPos + 1], u[iPos + 2])), cuantos = dentro.filter(Boolean).length;
    const medio = tapado((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
    if (cuantos === 0 && !medio) { poner(...v); return; }
    if (cuantos === 3 && medio) { cambiado++; return; }
    if (cuantos === 0 || cuantos === 3) { if (largo > 0.035 && hondo < 6) partir(); else if (!medio) poner(...v); else cambiado++; return; }
    cambiado++;
    // punto de cada lado donde empieza el cristal
    const corte = (u, w) => { let lo = 0, hi = 1; const de = tapado(u[iPos], u[iPos + 1], u[iPos + 2]); for (let k = 0; k < 5; k++) { const t = (lo + hi) / 2; if (tapado(u[iPos] + (w[iPos] - u[iPos]) * t, u[iPos + 1] + (w[iPos + 1] - u[iPos + 1]) * t, u[iPos + 2] + (w[iPos + 2] - u[iPos + 2]) * t) === de) lo = t; else hi = t; } return mezcla(u, w, (lo + hi) / 2); };
    const solo = cuantos === 1 ? dentro.indexOf(true) : dentro.indexOf(false), A = v[solo], B = v[(solo + 1) % 3], C = v[(solo + 2) % 3], ab = corte(A, B), ac = corte(A, C);
    if (cuantos === 1) { poner(ab, B, C); poner(ab, C, ac); } else poner(A, ab, ac);
  };
  for (let i = 0; i < total; i += 3) tratar([0, 1, 2].map((k) => vertice(ix ? ix.getX(i + k) : i + k)), 0);
  if (!cambiado) return geo;
  const r = new THREE.BufferGeometry(), num = salida.length / paso; let o = 0;
  nombres.forEach((nombre, k) => { const t = new Float32Array(num * ancho[k]); for (let i = 0; i < num; i++) for (let h = 0; h < ancho[k]; h++) t[i * ancho[k] + h] = salida[i * paso + o + h]; o += ancho[k]; r.setAttribute(nombre, new THREE.BufferAttribute(t, ancho[k])); });
  return r;
}

const VACIADAS = new WeakMap();
function vaciar(geo, ax, za, zb, ymin) {
  let hecha = VACIADAS.get(geo); if (hecha) return hecha;
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, fuera = [];
  let quitados = 0;
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    if (Math.abs(x) < ax && z > za && z < zb && y > ymin && y < ymin + 0.34) quitados++; else fuera.push(i);
  }
  if (!quitados) hecha = geo; else {
    hecha = new THREE.BufferGeometry();
    for (const [n, at] of Object.entries(g.attributes)) { const k = at.itemSize, t = new Float32Array(fuera.length * 3 * k); let o = 0; for (const i of fuera) for (let v = 0; v < 3; v++) for (let h = 0; h < k; h++) t[o++] = at.getComponent(i + v, h); hecha.setAttribute(n, new THREE.BufferAttribute(t, k)); }
  }
  VACIADAS.set(geo, hecha); return hecha;
}

export function abrirCabina(cuerpo, { color, env }) {
  const cristales = [], tapas = [];
  cuerpo.children.forEach((o) => { if (!o.isMesh) return; if (o.material.userData.luna) cristales.push(o); else if (o.userData.loft || o.material.userData.junta) tapas.push(o); });
  if (!cristales.length) return false;
  let rej = null;
  for (const o of tapas) {
    let hecha = ABIERTAS.get(o.geometry);
    if (!hecha) { rej ||= rejillaDe(cristales); hecha = recortar(o.geometry, rej.g); ABIERTAS.set(o.geometry, hecha); }
    o.geometry = hecha;
  }
  for (const o of cristales) { o.material.opacity = 0.32; o.material.depthWrite = false; o.renderOrder = 1; }

  // medidas del habitáculo, sacadas de los propios cristales
  const caja = new THREE.Box3(); for (const o of cristales) caja.union(new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position));
  const alto = caja.max.y, W = Math.min(caja.max.x, 0.95), z0 = caja.min.z, z1 = caja.max.z;
  let zA = Infinity, zB = -Infinity;   // largo del techo
  for (const o of cristales) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > alto - 0.08) { zA = Math.min(zA, p.getZ(i)); zB = Math.max(zB, p.getZ(i)); } }
  // bañera: se quita la tapa de la carrocería dentro de la cabina y el suelo baja, para que no se vea un bloque a ras de ventana
  const cintura = caja.min.y + 0.03, suelo = caja.min.y - 0.3, ax = W * 0.8, za = z0 + 0.22, zb = z1 - 0.24;
  for (const o of cuerpo.children) if (o.isMesh && (o.userData.loft || o.material.userData.junta)) o.geometry = vaciar(o.geometry, ax, za, zb, caja.min.y - 0.14);

  const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); m.userData.limpio = true; return m; };
  const oscuro = mat({ color: 0x16181d, roughness: 0.9, side: THREE.DoubleSide }), tela = mat({ color: 0x252830, roughness: 0.9 });
  const barra = mat({ color: 0xeef1f5, metalness: 0.35, roughness: 0.32, envMap: env }), asiento = mat({ color: 0xc4161c, roughness: 0.7 });
  const poner = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; cuerpo.add(o); return o; };
  poner(new THREE.BoxGeometry(2 * ax + 0.04, 0.02, zb - za + 0.04), oscuro, 0, suelo, (za + zb) / 2);
  const pared = cintura - suelo;
  for (const l of [-1, 1]) poner(new THREE.BoxGeometry(0.015, pared, zb - za + 0.04), oscuro, l * (ax + 0.012), suelo + pared / 2, (za + zb) / 2);
  for (const z of [za - 0.012, zb + 0.012]) poner(new THREE.BoxGeometry(2 * ax + 0.04, pared, 0.015), oscuro, 0, suelo + pared / 2, z);
  poner(new THREE.BoxGeometry(2 * ax * 0.96, 0.05, 0.14), tela, 0, cintura - 0.1, zb - 0.06);   // salpicadero, por debajo de la ventana

  const x = W * 0.42, yc = alto - 0.21, zc = Math.min(zB - 0.08, Math.max(zA + 0.14, (zA + zB) / 2 - 0.04));
  for (const l of [-1, 1]) {   // asientos de competición
    poner(new THREE.BoxGeometry(0.28, 0.52, 0.07), asiento, l * x, yc - 0.37, zc - 0.21, -0.14);
    poner(new THREE.BoxGeometry(0.3, 0.08, 0.32), asiento, l * x, yc - 0.63, zc - 0.08);
    for (const s of [-1, 1]) poner(new THREE.BoxGeometry(0.06, 0.34, 0.14), asiento, l * x + s * 0.16, yc - 0.32, zc - 0.17, -0.14);
  }
  montarPiloto(cuerpo, { x, casco: [yc, zc], pecho: yc - 0.5, hombro: [yc - 0.22, zc - 0.04, 0.17], codo: [yc - 0.33, zc + 0.14, 0.23], mano: [yc - 0.24, zc + 0.34, 0.12] }, 'cerrado', { color, env });
  poner(new THREE.TorusGeometry(0.13, 0.022, 8, 24), oscuro, x, yc - 0.25, zc + 0.36, -0.35);   // volante
  // columna de dirección y visera del cuadro: el volante sale del salpicadero en vez de flotar
  const desde = new THREE.Vector3(x, yc - 0.25, zc + 0.36), hasta = new THREE.Vector3(x, cintura - 0.09, zb - 0.04), eje = hasta.clone().sub(desde);
  const columna = poner(new THREE.CylinderGeometry(0.035, 0.045, eje.length(), 10), tela, ...desde.clone().addScaledVector(eje, 0.5).toArray()); columna.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eje.normalize());
  const zCuadro = Math.min(zb - 0.08, zc + 0.52), yCuadro = Math.min(cintura - 0.01, yc - 0.19);
  poner(new THREE.BoxGeometry(0.34, 0.11, zb - zCuadro), tela, x, yCuadro - 0.04, (zb + zCuadro) / 2);
  for (const [w, h] of [[0.25, 0.028], [0.028, 0.13]]) poner(new THREE.BoxGeometry(w, h, 0.02), barra, x, yc - (w > h ? 0.25 : 0.3), zc + 0.36, -0.35);

  // jaula antivuelco: arcos doblados de una pieza, nudos en las uniones, cruces atrás y en las puertas
  const R = 0.03, V = (p) => new THREE.Vector3(...p);
  const nudo = (p) => poner(new THREE.SphereGeometry(R * 1.35, 10, 8), barra, ...p);
  const tubo = (p, q, r = R) => { const A = V(p), B = V(q), d = B.clone().sub(A), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), barra); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); cuerpo.add(o); };
  const doblado = (pts) => { const t = new THREE.CurvePath(), P = pts.map(V); let de = P[0];
    for (let i = 1; i < P.length - 1; i++) { const q = P[i], a = q.clone().lerp(P[i - 1], Math.min(0.45, 0.11 / q.distanceTo(P[i - 1]))), b = q.clone().lerp(P[i + 1], Math.min(0.45, 0.11 / q.distanceTo(P[i + 1]))); t.add(new THREE.LineCurve3(de, a)); t.add(new THREE.QuadraticBezierCurve3(a, q, b)); de = b; }
    t.add(new THREE.LineCurve3(de, P[P.length - 1])); poner(new THREE.TubeGeometry(t, 60, R, 10, false), barra, 0, 0, 0); };
  const yT = alto - 0.07, wt = W * 0.6, wb = W * 0.76, zF = zB - 0.03, zR = zA + 0.03, zH = Math.max(zR, zc - 0.3);
  doblado([[-wb, suelo, zH], [-wt, yT, zH], [wt, yT, zH], [wb, suelo, zH]]);   // arco principal
  for (const l of [-1, 1]) {
    doblado([[l * wb, suelo, zb - 0.1], [l * wt, yT, zF], [l * wt, yT, zH]]);   // pilar delantero y barra de techo
    tubo([l * wt, yT, zH], [l * wb * 0.92, suelo, za + 0.06]); nudo([l * wt, yT, zH]);
    tubo([l * wb * 0.99, cintura + 0.06, zH], [l * wb * 0.99, suelo + 0.08, zb - 0.12], R * 0.85);   // cruz de la puerta
    tubo([l * wb * 0.99, suelo + 0.08, zH], [l * wb * 0.99, cintura + 0.06, zb - 0.16], R * 0.85);
  }
  tubo([-wt, yT, zF], [wt, yT, zF]); tubo([-wb, cintura, zH], [wb, cintura, zH], R * 0.85);
  tubo([-wb, suelo, zH - 0.03], [wt, yT, zH - 0.03], R * 0.85); tubo([wb, suelo, zH - 0.03], [-wt, yT, zH - 0.03], R * 0.85);
  return true;
}
