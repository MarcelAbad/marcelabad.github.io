// Buggy de dunas (referencia: la lámina de Marcel): bañera de fibra baja, chasis y jaula de tubos a la vista,
// cuatro focos en el techo, motor trasero al aire y suspensión con muelles. Medidas en unidades del juego (delante = +z).
import * as THREE from 'three';
import { curva, perfil, tubo, espejo, viva, materiales } from './molde.js';

const ancho = curva([[-1.12, 0.46], [-0.72, 0.68], [-0.2, 0.73], [0.6, 0.72], [1.0, 0.62], [1.5, 0.43], [2.02, 0.28]]);
const alto = curva([[-1.12, 0.96], [-0.72, 0.95], [0.6, 0.95], [1.0, 0.97], [1.5, 0.87], [2.02, 0.74]]);
const bajo = curva([[-1.12, 0.62], [-0.72, 0.5], [0.6, 0.48], [1.0, 0.52], [1.5, 0.6], [2.02, 0.62]]);
const HUECO = [-0.66, 0.54];   // habitáculo abierto

function seccion(z) {
  const w = ancho(z), ys = alto(z), yb = bajo(z), h = ys - yb;
  const dentro = z > HUECO[0] && z < HUECO[1], yc = dentro ? ys - 0.36 : ys + 0.035;
  return [[0, yb], [w * 0.8, yb], [w * 0.99, yb + h * 0.26], [w, yb + h * 0.8], [w * 0.92, ys], [w * 0.76, ys + 0.006], [w * 0.68, yc], [0, yc]];
}

let CACHE = null;
const construir = () => {
  const zs = [2.02, 1.96, 1.75, 1.5, 1.25, 1.0, 0.8, 0.62, 0.56, 0.52, 0.2, -0.2, -0.64, -0.68, -0.72, -0.92, -1.12];
  return viva(tubo(zs.map((z) => espejo(perfil(seccion(z), 3), z))));
};

export function montarBuggy(cuerpo, { mPint, mCristal, mNegro, mCromo, env }) {
  CACHE ||= construir();
  const casco = new THREE.Mesh(CACHE, mPint); casco.castShadow = true; casco.userData.loft = true; cuerpo.add(casco);
  const mats = materiales({ mPint, mCristal, env });
  const chasis = mats.liso({ color: 0x23252c, roughness: 0.35, metalness: 0.75, envMap: env }), goma = mats.liso({ color: 0x101012, roughness: 0.95 });
  const muelle = mats.liso({ color: 0xe0231a, roughness: 0.35, metalness: 0.3 });
  const mono = mats.liso({ color: 0xe8e8ec, roughness: 0.7 }), forro = mats.liso({ color: 0x07080b, roughness: 1 });
  const P = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; cuerpo.add(m); return m; };
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => P(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const V = (p) => new THREE.Vector3(...p);
  // tubería: tramos rectos con codos redondeados por una esfera
  const tub = (pts, r = 0.042, mat = chasis) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const A = V(pts[i]), B = V(pts[i + 1]), m = P(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 10), mat);
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
    }
    for (const p of pts) P(new THREE.SphereGeometry(r * 1.08, 10, 8), mat, ...p);
  };
  const foco = (x, y, z, r) => { const c = new THREE.CylinderGeometry(r, r * 0.78, 0.11, 24); c.rotateX(Math.PI / 2); P(c, mNegro, x, y, z); P(new THREE.CircleGeometry(r * 0.82, 24), mats.lente, x, y, z + 0.057); P(new THREE.TorusGeometry(r * 0.9, r * 0.1, 8, 28), mNegro, x, y, z + 0.055); const c2 = new THREE.SphereGeometry(r * 0.78, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); c2.scale(1, 0.45, 1); c2.rotateX(Math.PI / 2); P(c2, mats.lente, x, y, z + 0.057); for (const d of [-0.34, 0.34]) P(new THREE.BoxGeometry(r * 1.6, r * 0.08, 0.012), mNegro, x, y + d * r, z + 0.057 + r * 0.38); };

  // jaula antivuelco
  for (const s of [1, -1]) {
    tub([[s * 0.64, 0.95, 0.78], [s * 0.52, 1.68, 0.28], [s * 0.52, 1.68, -0.6], [s * 0.6, 0.95, -1.05], [s * 0.46, 0.82, -1.98]], 0.05);
    tub([[s * 0.52, 1.68, -0.6], [s * 0.7, 0.95, -0.55]]);
    tub([[s * 0.52, 1.68, -0.6], [s * 0.46, 1.02, -1.75], [s * 0.46, 0.82, -1.98]], 0.036);
    tub([[s * 0.68, 0.95, 0.66], [s * 0.64, 1.3, -0.1], [s * 0.7, 0.95, -0.55]], 0.032);   // barra de puerta alta
    // estribo y protección lateral baja
    tub([[s * 0.52, 0.55, 1.05], [s * 0.86, 0.5, 0.8], [s * 0.86, 0.5, -0.55], [s * 0.55, 0.58, -0.8]], 0.045);
    for (const z of [0.55, -0.2]) tub([[s * 0.86, 0.5, z], [s * 0.66, 0.56, z]], 0.03);
    // bastidor delantero y trasero
    tub([[s * 0.62, 0.95, 0.85], [s * 0.34, 0.8, 2.06], [s * 0.34, 0.54, 2.2], [s * 0.34, 0.48, 1.05]]);
    tub([[s * 0.5, 0.55, -0.9], [s * 0.38, 0.5, -1.95], [s * 0.46, 0.82, -1.98]]);
  }
  for (const [y, z] of [[1.68, 0.28], [1.68, -0.6]]) tub([[-0.52, y, z], [0.52, y, z]], 0.046);
  tub([[-0.52, 1.68, -0.6], [0.52, 1.68, 0.28]], 0.028);
  tub([[-0.34, 0.54, 2.2], [0.34, 0.54, 2.2]], 0.05); tub([[-0.34, 0.8, 2.06], [0.34, 0.8, 2.06]], 0.038);
  tub([[-0.46, 0.82, -1.98], [0.46, 0.82, -1.98]], 0.048); tub([[-0.38, 0.5, -1.95], [0.38, 0.5, -1.95]], 0.04);
  caj(0.62, 0.03, 0.42, chasis, 0, 0.5, 2.05, -0.38);   // protector de bajos

  // techo y los cuatro focos
  caj(1.02, 0.035, 0.8, mPint, 0, 1.725, -0.16);
  tub([[-0.55, 1.77, 0.3], [0.55, 1.77, 0.3]], 0.03);
  for (const x of [-0.39, -0.13, 0.13, 0.39]) foco(x, 1.86, 0.32, 0.105);
  // faros del morro y tomas del capó
  for (const s of [1, -1]) foco(s * 0.17, 0.72, 2.05, 0.085);
  for (let i = 0; i < 3; i++) caj(0.3, 0.012, 0.045, forro, 0, 1.0 - i * 0.012, 1.02 + i * 0.13, 0.14);

  // habitáculo: dos asientos, piloto, volante y salpicadero
  caj(0.98, 0.02, 1.14, forro, 0, 0.6, -0.06);
  for (const x of [-0.3, 0.3]) { caj(0.42, 0.56, 0.11, mNegro, x, 0.92, -0.46, -0.16); caj(0.4, 0.09, 0.42, mNegro, x, 0.66, -0.22); caj(0.07, 0.46, 0.13, mPint, x, 0.93, -0.41, -0.16); }
  caj(0.92, 0.1, 0.1, mNegro, 0, 0.94, 0.5, -0.3);
  P(new THREE.TorusGeometry(0.14, 0.022, 8, 24), mNegro, 0.32, 0.97, 0.22, -0.45);

  // motor trasero al aire, filtro y escapes
  caj(0.62, 0.36, 0.5, mNegro, 0, 0.74, -1.45);
  for (const s of [1, -1]) {
    caj(0.2, 0.22, 0.46, chasis, s * 0.32, 0.9, -1.45, 0, 0, s * -0.4);
    for (let i = 0; i < 5; i++) caj(0.22, 0.012, 0.48, mCromo, s * 0.32, 0.84 + i * 0.034, -1.45, 0, 0, s * -0.4);
    tub([[s * 0.36, 0.82, -1.3], [s * 0.52, 0.66, -1.55], [s * 0.3, 0.72, -1.82], [s * 0.25, 0.8, -1.95]], 0.045, mCromo);
    caj(0.13, 0.08, 0.04, mats.rojo, s * 0.36, 0.9, -2.02);
    const filtro = new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20); filtro.rotateZ(Math.PI / 2); P(filtro, muelle, s * 0.14, 1.09, -1.4);
  }
  caj(0.16, 0.14, 0.34, mCromo, 0, 1.0, -1.45);
  const ventilador = new THREE.CylinderGeometry(0.17, 0.17, 0.07, 24); ventilador.rotateX(Math.PI / 2); P(ventilador, chasis, 0, 0.86, -1.74); P(new THREE.CircleGeometry(0.12, 20), forro, 0, 0.86, -1.78, 0, Math.PI);

  // suspensión: triángulos, mangueta, freno y amortiguador con muelle rojo
  for (const s of [1, -1]) for (const [z, r, x, xi] of [[1.5, 0.46, 0.73, 0.34], [-1.3, 0.55, 0.72, 0.4]]) {
    const hub = [s * x, r + 0.05, z];
    for (const dy of [0.12, -0.12]) for (const dz of [0.3, -0.3]) tub([[s * xi, 0.6 + dy, z + dz], [s * x, r + 0.05 + dy * 0.8, z]], 0.028);
    caj(0.06, 0.3, 0.14, mNegro, ...hub);
    const disco = new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.04, 24); disco.rotateZ(Math.PI / 2); P(disco, mCromo, ...hub);
    const A = V([s * (x - 0.07), r - 0.02, z]), B = V([s * (xi + 0.06), 1.16, z]), eje = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), eje.clone().normalize());
    tub([A.toArray(), B.toArray()], 0.026, mCromo);
    for (let i = 0; i < 8; i++) { const m = P(new THREE.TorusGeometry(0.062, 0.016, 8, 18), muelle); m.position.copy(A).addScaledVector(eje, 0.22 + i * 0.085); m.quaternion.copy(q); }
    tub([[s * xi, 1.16, z], [s * xi, 0.6, z]], 0.032);
  }
}
// ala sobre la jaula: la de serie es pequeña; la GT y la cola de pato las pone el juego
export function aleronBuggy(grupo, mPint, mNegro) {
  const P = (w, h, d, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; grupo.add(m); };
  for (const x of [-0.42, 0.42]) { P(0.045, 0.62, 0.05, mNegro, x, 1.26, -1.72, -0.45); }
  P(1.2, 0.04, 0.32, mPint, 0, 1.54, -1.87, 0.14);
  for (const x of [-0.62, 0.62]) P(0.035, 0.22, 0.42, mNegro, x, 1.54, -1.87);
}
