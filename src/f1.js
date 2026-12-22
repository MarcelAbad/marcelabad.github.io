// Monoplaza moderno (referencia: la lámina de Marcel): monocasco, pontones y tapa del motor como tubos de secciones,
// alerones con perfil de ala, halo, suspensión de triángulos y fondo plano. Medidas en unidades del juego (delante = +z).
import * as THREE from 'three';
import { curva, perfil, tubo, espejo, viva, materiales } from './molde.js';

const ancho = curva([[-2.18, 0.09], [-1.6, 0.17], [-0.9, 0.27], [-0.35, 0.34], [0.55, 0.34], [1.0, 0.27], [1.55, 0.2], [1.95, 0.14], [2.3, 0.1], [2.44, 0.06]]);
const borde = curva([[-2.18, 0.4], [-1.6, 0.44], [-0.9, 0.52], [-0.35, 0.64], [0.55, 0.64], [1.0, 0.59], [1.55, 0.51], [1.95, 0.42], [2.3, 0.33], [2.44, 0.28]]);
const bajo = curva([[-2.18, 0.3], [-1.6, 0.14], [-0.9, 0.1], [0.55, 0.1], [1.0, 0.14], [1.55, 0.24], [1.95, 0.25], [2.3, 0.23], [2.44, 0.22]]);
const HUECO = [-0.34, 0.54];   // abertura del cockpit

function seccion(z) {
  const w = ancho(z), ys = borde(z), yb = bajo(z), h = ys - yb;
  const dentro = z > HUECO[0] && z < HUECO[1], yc = dentro ? ys - 0.2 : ys + Math.min(0.035, w * 0.14);
  return [[0, yb], [w * 0.72, yb], [w * 0.98, yb + h * 0.26], [w, yb + h * 0.66], [w * 0.86, ys - 0.012], [w * 0.64, ys + 0.006], [w * 0.56, yc], [0, yc]];
}
// pontones: [z, semiancho, abajo, arriba]
const PONTON = [[0.62, 0.66, 0.22, 0.5], [0.46, 0.72, 0.15, 0.54], [-0.2, 0.73, 0.14, 0.52], [-0.75, 0.62, 0.13, 0.45], [-1.3, 0.4, 0.13, 0.37], [-1.75, 0.2, 0.16, 0.32]];
// tapa del motor con la toma de aire encima del piloto
const TAPA = [[-0.36, 0.15, 0.56, 0.99], [-0.55, 0.19, 0.52, 1.0], [-0.95, 0.19, 0.46, 0.84], [-1.45, 0.13, 0.4, 0.66], [-1.95, 0.07, 0.36, 0.52]];
const anillo = ([z, w, yb, yt], mitad) => espejo(perfil(mitad(w, yb, yt, yt - yb), 3), z);
const perfilPonton = (w, yb, yt, h) => [[0, yb], [w * 0.66, yb], [w * 0.82, yb + h * 0.34], [w, yb + h * 0.62], [w * 0.98, yt - h * 0.1], [w * 0.86, yt], [w * 0.4, yt + 0.012], [0, yt + 0.012]];
const perfilTapa = (w, yb, yt, h) => [[0, yb], [w * 0.95, yb], [w, yb + h * 0.3], [w * 0.74, yb + h * 0.68], [w * 0.52, yt - h * 0.06], [w * 0.25, yt], [0, yt]];

let CACHE = null;
function construir() {
  const zs = [2.44, 2.4, 2.3, 2.12, 1.95, 1.75, 1.55, 1.3, 1.0, 0.8, 0.62, 0.56, 0.52, 0.3, 0.05, -0.2, -0.32, -0.36, -0.6, -0.9, -1.25, -1.6, -1.9, -2.18];
  return {
    casco: viva(tubo(zs.map((z) => espejo(perfil(seccion(z), 3), z)))),
    pontones: viva(tubo(PONTON.map((s) => anillo(s, perfilPonton)))),
    tapa: viva(tubo(TAPA.map((s) => anillo(s, perfilTapa))))
  };
}

// pieza plana extruida: perfil [z, y] de grosor `g` en x
function lamina(pts, g) {
  const f = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(f, { depth: g, bevelEnabled: false }); geo.translate(0, 0, -g / 2); geo.rotateY(-Math.PI / 2); return geo;
}
// elemento de ala: perfil aerodinámico de cuerda `c` inclinado `ang`, de anchura `w`
function ala(w, c, ang, grosor = 0.028) {
  const P = [[0.5, 0], [0.3, 0.6], [0, 0.75], [-0.3, 0.55], [-0.5, 0.25], [-0.3, -0.25], [0.1, -0.3], [0.45, -0.2]].map(([a, b]) => [a * c, b * grosor]);
  const co = Math.cos(ang), se = Math.sin(ang);
  return lamina(P.map(([z, y]) => [z * co + y * se, -z * se + y * co]), w);
}
const poner = (grupo, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; grupo.add(m); return m; };
const barra = (grupo, mat, a, b, r) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = poner(grupo, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
};

const ALTO = 0.09;   // altura extra del alerón delantero sobre el suelo
export function montarF1(cuerpo, { mPint, mCristal, mNegro, env }) {
  CACHE ||= construir();
  for (const g of Object.values(CACHE)) { const m = new THREE.Mesh(g, mPint); m.castShadow = true; m.userData.loft = true; cuerpo.add(m); }
  const mats = materiales({ mPint, mCristal, env });
  const carbono = mats.liso({ color: 0x17181d, roughness: 0.5, metalness: 0.3 }), hueco = mats.liso({ color: 0x050507, roughness: 1 });
  const P = (...a) => poner(cuerpo, ...a);
  const caj = (w, h, d, mat, x, y, z, rx, ry, rz) => P(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);

  // fondo del cockpit, reposacabezas y volante
  caj(0.34, 0.02, 0.84, hueco, 0, 0.455, 0.1);
  caj(0.3, 0.12, 0.08, carbono, 0, 0.6, -0.27, -0.25);
  P(new THREE.TorusGeometry(0.085, 0.018, 8, 20), carbono, 0, 0.55, 0.4, -0.5);
  // bocas de los pontones, toma de aire y branquias
  const boca = (x, y, z, rx, ry) => { const m = P(new THREE.CircleGeometry(1, 24), hueco, x, y, z); m.scale.set(rx, ry, 1); return m; };
  for (const s of [1, -1]) { boca(s * 0.5, 0.39, 0.628, 0.15, 0.085); for (let i = 0; i < 4; i++) caj(0.2, 0.008, 0.04, hueco, s * 0.42, 0.55 - i * 0.012, -0.28 - i * 0.14, 0, s * 0.18); }
  boca(0, 0.87, -0.355, 0.085, 0.09);
  P(new THREE.TorusGeometry(0.09, 0.014, 8, 28), mNegro, 0, 0.87, -0.355);
  // cámara en T y aleta dorsal
  caj(0.24, 0.03, 0.08, carbono, 0, 1.05, -0.56); caj(0.04, 0.08, 0.05, carbono, 0, 1.01, -0.56);
  P(lamina([[-0.75, 0.88], [-1.15, 0.9], [-1.95, 0.7], [-1.9, 0.48], [-0.9, 0.75]], 0.024), mPint);
  // fondo plano con bordes, deflectores y difusor
  const planta = new THREE.Shape([[0.26, 1.05], [0.74, 0.7], [0.8, -0.2], [0.66, -0.95], [0.5, -1.0], [0.5, -1.95], [-0.5, -1.95], [-0.5, -1.0], [-0.66, -0.95], [-0.8, -0.2], [-0.74, 0.7], [-0.26, 1.05]].map(([x, z]) => new THREE.Vector2(x, -z)));
  const suelo = new THREE.ExtrudeGeometry(planta, { depth: 0.035, bevelEnabled: false }); suelo.rotateX(-Math.PI / 2); P(suelo, carbono, 0, 0.085, 0);
  for (const s of [1, -1]) {
    P(lamina([[0.95, 0.11], [0.9, 0.34], [0.72, 0.3], [0.66, 0.11]], 0.02), carbono, s * 0.66, 0, 0, 0, s * -0.12);
    P(lamina([[1.05, 0.11], [1.0, 0.26], [0.86, 0.22], [0.8, 0.11]], 0.02), mPint, s * 0.52, 0, 0, 0, s * -0.12);
    caj(0.03, 0.04, 0.85, mPint, s * 0.785, 0.135, -0.05, 0, s * 0.02);
  }
  caj(1.0, 0.025, 0.42, carbono, 0, 0.19, -2.1, -0.34);
  for (const x of [-0.5, -0.17, 0.17, 0.5]) P(lamina([[-1.85, 0.08], [-2.3, 0.26], [-2.3, 0.12], [-2.05, 0.06]], 0.018), carbono, x);
  caj(0.12, 0.09, 0.06, mats.rojo, 0, 0.34, -2.21);

  // alerón delantero: cuatro elementos, soportes del morro y derivas curvadas
  for (const s of [1, -1]) {
    const elem = [[2.4, 0.11, 0.3, 0.06], [2.22, 0.155, 0.2, 0.24], [2.09, 0.215, 0.16, 0.42], [1.99, 0.285, 0.13, 0.6]];
    elem.forEach(([z, y, c, a], i) => P(ala(i < 2 ? 1.0 : 0.86, c, a), i % 2 ? mPint : carbono, s * (i < 2 ? 0.5 : 0.57), y + ALTO, z - 0.03, 0, s * 0.09));
    P(lamina([[2.52, 0.07], [2.46, 0.2], [2.12, 0.37], [1.9, 0.36], [1.92, 0.07]], 0.03), mPint, s * 1.03, ALTO, -0.07, 0, s * 0.05);
    caj(0.14, 0.02, 0.56, carbono, s * 1.07, 0.075 + ALTO, 2.14);
    P(lamina([[2.34, 0.11], [2.3, 0.26], [2.18, 0.26], [2.2, 0.11]], 0.025), carbono, s * 0.09, ALTO);
  }
  // halo
  const halo = [[-0.26, 0.62, -0.34], [-0.27, 0.86, -0.08], [-0.2, 0.95, 0.3], [0, 0.96, 0.52], [0.2, 0.95, 0.3], [0.27, 0.86, -0.08], [0.26, 0.62, -0.34]];
  P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(halo.map((p) => new THREE.Vector3(...p))), 60, 0.033, 10, false), carbono);
  barra(cuerpo, carbono, [0, 0.96, 0.52], [0, 0.6, 0.72], 0.032);
  // retrovisores
  for (const s of [1, -1]) {
    barra(cuerpo, carbono, [s * 0.31, 0.62, 0.46], [s * 0.5, 0.71, 0.45], 0.016);
    P(new THREE.SphereGeometry(1, 18, 12), mPint, s * 0.55, 0.72, 0.45).scale.set(0.1, 0.045, 0.055);
    P(new THREE.SphereGeometry(1, 14, 10), hueco, s * 0.55, 0.72, 0.415).scale.set(0.082, 0.033, 0.03);
    // suspensión: dos triángulos y una bieleta por rueda (delanteras y traseras)
    for (const [x, y, z, a, b] of [[0.82, 0.35, 1.55, 1.78, 1.2], [0.74, 0.42, -1.38, -1.08, -1.68]]) {
      const cx = s * Math.max(0.1, ancho(a) * 0.8), cx2 = s * Math.max(0.1, ancho(b) * 0.8);
      for (const dy of [0.11, -0.11]) { barra(cuerpo, carbono, [cx, Math.min(borde(a) - 0.03, y + dy), a], [s * x, y + dy * 0.8, z], 0.017); barra(cuerpo, carbono, [cx2, Math.min(borde(b) - 0.03, y + dy), b], [s * x, y + dy * 0.8, z], 0.017); }
      barra(cuerpo, carbono, [s * ancho(z) * 0.8, borde(z) - 0.03, z + 0.08], [s * x, y - 0.1, z + 0.04], 0.015);
      caj(0.05, 0.3, 0.24, carbono, s * x, y, z);
    }
  }
}
// alerón trasero según el garaje: el de serie, uno GT más grande o solo un labio
export function aleronF1(grupo, mPint, mNegro, estilo) {
  const P = (...a) => poner(grupo, ...a);
  if (estilo === 'ducktail') { P(ala(0.9, 0.24, 0.45), mPint, 0, 0.6, -2.14); P(lamina([[-2.06, 0.36], [-2.16, 0.6], [-2.24, 0.6], [-2.2, 0.36]], 0.05), mNegro); return; }
  const gt = estilo === 'gt', w = gt ? 1.46 : 1.14, y = gt ? 1.14 : 0.96;
  P(ala(w, 0.36, 0.14, 0.036), mNegro, 0, y, -2.12);
  P(ala(w, 0.2, 0.58), mPint, 0, y + 0.13, -2.27);
  P(ala(w * 0.8, 0.18, 0.2), mNegro, 0, 0.56, -2.24);   // ala inferior
  for (const s of [1, -1]) P(lamina([[-1.86, y + 0.2], [-2.42, y + 0.24], [-2.42, y - 0.18], [-2.3, 0.44], [-2.12, 0.44], [-2.16, y - 0.22]], 0.035), mPint, s * (w / 2 + 0.018));
  P(lamina([[-1.98, 0.42], [-2.1, y], [-2.18, y], [-2.12, 0.42]], 0.05), mNegro);
}
