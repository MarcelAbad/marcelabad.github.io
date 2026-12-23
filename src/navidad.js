// Nochebuena: decorado (guirnaldas, muñecos de nieve, árboles con luces) y las cajas de regalo que se recogen. Solo dibujo.
import * as THREE from 'three';
import { mulberry32, ANCHO } from './track.js';

const LUCES = [0xff2a2a, 0x22d94a, 0xffd21a, 0x2f8fff, 0xff4fd8];
const brillo = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false });
const mate = (c, emi = 0.25) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: emi });
const pieza = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };

function cajaRegalo(color, lazo, t = 1.5) {
  const g = new THREE.Group(), mc = mate(color, 0.45), ml = mate(lazo, 0.55);
  pieza(g, new THREE.BoxGeometry(t, t, t), mc);
  pieza(g, new THREE.BoxGeometry(t * 1.04, t * 1.04, t * 0.22), ml); pieza(g, new THREE.BoxGeometry(t * 0.22, t * 1.04, t * 1.04), ml);
  for (const s of [-1, 1]) { const a = pieza(g, new THREE.TorusGeometry(t * 0.2, t * 0.07, 8, 16), ml, s * t * 0.2, t * 0.66, 0); a.rotation.z = -s * 0.5; }
  return g;
}

function muneco() {
  const g = new THREE.Group(), nieve = mate(0xf6fbff, 0.18), negro = mate(0x17171b, 0);
  [[0.95, 0.85], [0.68, 2.1], [0.46, 3.05]].forEach(([r, y]) => pieza(g, new THREE.SphereGeometry(r, 14, 10), nieve, 0, y, 0));
  const nariz = pieza(g, new THREE.ConeGeometry(0.11, 0.55, 8), mate(0xff7a1a, 0.4), 0, 3.05, 0.6); nariz.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { pieza(g, new THREE.SphereGeometry(0.07, 8, 6), negro, s * 0.17, 3.2, 0.4); const b = pieza(g, new THREE.CylinderGeometry(0.05, 0.06, 1.3, 6), mate(0x5b4030, 0), s * 1.1, 2.2, 0); b.rotation.z = -s * 1.0; }
  pieza(g, new THREE.TorusGeometry(0.42, 0.13, 8, 18), mate(0xd4261c, 0.35), 0, 2.62, 0).rotation.x = Math.PI / 2;
  pieza(g, new THREE.CylinderGeometry(0.48, 0.48, 0.09, 16), negro, 0, 3.42, 0); pieza(g, new THREE.CylinderGeometry(0.3, 0.3, 0.5, 16), negro, 0, 3.7, 0);
  return g;
}

function abeto() {
  const g = new THREE.Group(), verde = mate(0x1f7a3a, 0.22), r = mulberry32(5);
  pieza(g, new THREE.CylinderGeometry(0.35, 0.45, 1.4, 8), mate(0x5b4030, 0), 0, 0.7, 0);
  const pisos = [[3.1, 3.0, 2.4], [2.4, 2.7, 4.1], [1.7, 2.4, 5.7]];
  pisos.forEach(([rad, h, y]) => { pieza(g, new THREE.ConeGeometry(rad, h, 14), verde, 0, y, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + r(), u = r() * 0.55 + 0.08, rr = rad * (1 - u) + 0.08; pieza(g, new THREE.SphereGeometry(0.17, 8, 6), brillo(LUCES[(i * 3) % 5]), Math.cos(a) * rr, y - h / 2 + u * h, Math.sin(a) * rr); } });
  const estrella = pieza(g, new THREE.OctahedronGeometry(0.62), brillo(0xffe27a), 0, 7.25, 0); estrella.scale.set(1, 1.3, 0.45);
  return g;
}

function reno(narizRoja) {
  const g = new THREE.Group(), piel = mate(0x8a5a33, 0.2), oscuro = mate(0x3a2618, 0.1), asta = mate(0xe6d2a8, 0.3);
  pieza(g, new THREE.CapsuleGeometry(0.34, 0.85, 4, 10), piel, 0, 1.15, 0).rotation.x = Math.PI / 2;
  for (const x of [-0.22, 0.22]) for (const z of [-0.45, 0.45]) pieza(g, new THREE.CylinderGeometry(0.07, 0.05, 0.85, 6), oscuro, x, 0.45, z).rotation.x = z * 0.45;
  pieza(g, new THREE.CylinderGeometry(0.14, 0.2, 0.7, 8), piel, 0, 1.55, 0.62).rotation.x = 0.55;
  pieza(g, new THREE.SphereGeometry(0.25, 10, 8), piel, 0, 1.9, 0.88).scale.z = 1.35;
  pieza(g, new THREE.SphereGeometry(narizRoja ? 0.13 : 0.08, 8, 6), narizRoja ? brillo(0xff2020) : oscuro, 0, 1.86, 1.23);
  for (const s of [-1, 1]) { pieza(g, new THREE.CylinderGeometry(0.035, 0.05, 0.7, 5), asta, s * 0.22, 2.35, 0.75).rotation.z = -s * 0.5; pieza(g, new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), asta, s * 0.47, 2.45, 0.8).rotation.z = -s * 1.3; }
  pieza(g, new THREE.TorusGeometry(0.22, 0.06, 6, 14), mate(0xd4261c, 0.5), 0, 1.55, 0.62).rotation.x = 2.1;
  return g;
}
function trineo() {
  const g = new THREE.Group(), rojo = mate(0xc8141c, 0.4), oro = mate(0xffc83d, 0.55), blanco = mate(0xf4f7fb, 0.4), piel = mate(0xf0b894, 0.3);
  pieza(g, new THREE.BoxGeometry(1.5, 0.5, 2.3), rojo, 0, 0.85, 0); pieza(g, new THREE.BoxGeometry(1.5, 0.9, 0.25), rojo, 0, 1.45, -1.1); pieza(g, new THREE.BoxGeometry(1.5, 0.6, 0.22), rojo, 0, 1.3, 1.1).rotation.x = -0.35;
  pieza(g, new THREE.BoxGeometry(1.58, 0.09, 2.36), oro, 0, 1.13, 0);
  for (const x of [-0.65, 0.65]) { pieza(g, new THREE.BoxGeometry(0.1, 0.1, 2.9), oro, x, 0.2, 0.1); pieza(g, new THREE.TorusGeometry(0.3, 0.05, 6, 16, Math.PI), oro, x, 0.48, 1.53).rotation.y = -Math.PI / 2; for (const z of [-0.7, 0.7]) pieza(g, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), oro, x, 0.43, z); }
  // Papá Noel
  pieza(g, new THREE.SphereGeometry(0.55, 14, 10), rojo, 0, 1.55, -0.3); pieza(g, new THREE.SphereGeometry(0.34, 12, 10), piel, 0, 2.25, -0.25);
  pieza(g, new THREE.SphereGeometry(0.3, 12, 10), blanco, 0, 2.07, -0.04).scale.set(1, 1.1, 0.7);
  pieza(g, new THREE.TorusGeometry(0.3, 0.08, 8, 18), blanco, 0, 2.48, -0.27).rotation.x = Math.PI / 2;
  pieza(g, new THREE.ConeGeometry(0.27, 0.65, 12), rojo, 0.08, 2.8, -0.3).rotation.z = -0.35; pieza(g, new THREE.SphereGeometry(0.11, 8, 6), blanco, 0.2, 3.12, -0.3);
  for (const s of [-1, 1]) pieza(g, new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), rojo, s * 0.5, 1.75, 0.1).rotation.set(1.1, 0, s * 0.2);
  pieza(g, new THREE.SphereGeometry(0.62, 12, 10), mate(0x8a5a33, 0.25), 0, 1.6, -0.95).scale.y = 1.15;
  return g;
}
// trineo completo: Papá Noel detrás y dos parejas de renos delante (mira hacia +z)
function trineoConRenos() {
  const g = new THREE.Group(); g.add(trineo());
  [[-0.6, 2.7, false], [0.6, 2.7, false], [-0.6, 4.6, false], [0.6, 4.6, false], [0, 6.4, true]].forEach(([x, z, roja]) => { const r = reno(roja); r.position.set(x, 0, z); g.add(r); });
  for (const x of [-0.45, 0.45]) pieza(g, new THREE.BoxGeometry(0.04, 0.04, 5.2), mate(0xffc83d, 0.55), x, 1.25, 3.7);
  return g;
}

// trineos que vuelan sobre la carretera: se añaden después de trocear el mundo porque se mueven
export function volarTrineos(scene, circuito) {
  const P = circuito.pts, lista = [0.2, 0.62].map((f, n) => {
    const i = Math.max(1, P.findIndex((p) => p.s >= circuito.largo * f)), o = trineoConRenos(); o.scale.setScalar(1.7); scene.add(o);
    return { o, c: P[i], n };
  });
  return (t) => lista.forEach(({ o, c, n }) => {
    const a = t * 0.42 + n * 2.4, R = 24;
    o.position.set(c.x + Math.cos(a) * R, c.y + 13 + Math.sin(t * 1.7 + n) * 1.2, c.z + Math.sin(a) * R);
    o.rotation.set(0, -a, Math.sin(t * 1.1 + n) * 0.08);
    let luz = 0; o.children.forEach((r, k) => { if (k && r.isGroup) r.position.y = Math.sin(t * 7 + luz++ * 1.3) * 0.18; });
  });
}

export function decorarNavidad(scene, circuito) {
  const P = circuito.pts, azar = mulberry32(circuito.semilla * 13 + 1);
  const en = (i, lat) => { const p = P[i]; return { x: p.x + Math.cos(p.rumbo) * lat, y: p.y, z: p.z - Math.sin(p.rumbo) * lat, r: p.rumbo }; };
  const idx = (s) => Math.max(1, Math.min(P.length - 2, P.findIndex((p) => p.s >= s)));
  const enRama = (s) => circuito.ramas.some((r) => s > r.sA - 20 && s < r.sB + 20);
  const suelo = (q) => circuito.alturaTerreno(q.x, q.z);
  // guirnaldas de luces que cruzan la carretera
  const bombillas = [], mPoste = mate(0xc8202a, 0.2), geoPoste = new THREE.CylinderGeometry(0.16, 0.2, 7, 8);
  for (let s = 85; s < circuito.largo - 30; s += 110) {
    const i = idx(s), w = (P[i].w || ANCHO) + 2.4; if (enRama(P[i].s)) continue;
    const a = en(i, -w), b = en(i, w), arriba = P[i].y + 6.6;
    for (const q of [a, b]) pieza(scene, geoPoste, mPoste, q.x, suelo(q) + 3.4, q.z);
    for (let k = 0; k <= 22; k++) { const u = k / 22; bombillas.push([a.x + (b.x - a.x) * u, arriba - Math.sin(Math.PI * u) * 1.1, a.z + (b.z - a.z) * u, LUCES[k % 5]]); }
  }
  // árboles de Navidad, muñecos de nieve y regalos de adorno a los lados
  const modelos = { a: abeto(), m: muneco() };
  for (let s = 30, n = 0; s < circuito.largo - 20; s += 34 + azar() * 18, n++) {
    const i = idx(s), lado = azar() < 0.5 ? -1 : 1; if (enRama(P[i].s)) continue;
    const q = en(i, lado * ((P[i].w || ANCHO) + 4.5 + azar() * 2.5));
    if (circuito.cercano(q.x, q.z).d < ANCHO + 3) continue;   // nunca sobre otro tramo de carretera
    const y = suelo(q);
    if (n % 3 === 2) { for (let k = 0; k < 3; k++) { const c = cajaRegalo(LUCES[(n + k) % 5], 0xffffff, 0.9 - k * 0.14); c.position.set(q.x + (k - 1) * 0.9, y + 0.4, q.z + (k % 2) * 0.7); c.rotation.y = azar() * 3; scene.add(c); } }
    else { const o = modelos[n % 3 === 0 ? 'a' : 'm'].clone(); o.position.set(q.x, y, q.z); o.rotation.y = q.r + (lado > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(o); }
  }
  // Papá Noel aparcado con su trineo junto a la salida
  { const i = idx(34), q = en(i, (P[i].w || ANCHO) + 4), o = trineoConRenos(); o.position.set(q.x, suelo(q), q.z); o.rotation.y = q.r; scene.add(o); }
  // y otro grande volando justo encima del arco de meta, centrado y de perfil: se ve toda la recta final (no estorba al coche)
  { const p = P[P.length - 1], o = trineoConRenos(), giro = p.rumbo + Math.PI / 2, E = 1.6, medio = 2.6 * E;
    o.position.set(p.x + Math.sin(p.rumbo) * 1.5 - Math.sin(giro) * medio, p.y + 8.6, p.z + Math.cos(p.rumbo) * 1.5 - Math.cos(giro) * medio); o.rotation.y = giro; o.scale.setScalar(E); scene.add(o); }
  // un árbol grande junto a la meta
  { const i = idx(circuito.largo - 6), q = en(i, -((P[i].w || ANCHO) + 8)), o = abeto(); o.scale.setScalar(1.7); o.position.set(q.x, suelo(q), q.z); scene.add(o); }
  const geo = new THREE.SphereGeometry(0.2, 8, 6), luz = new THREE.InstancedMesh(geo, brillo(0xffffff), Math.max(1, bombillas.length)), m = new THREE.Matrix4(), c = new THREE.Color();
  bombillas.forEach(([x, y, z, col], i) => { m.makeTranslation(x, y, z); luz.setMatrixAt(i, m); luz.setColorAt(i, c.set(col)); });
  luz.count = bombillas.length; luz.frustumCulled = false; scene.add(luz);
}

// Las cajas que se recogen: giran y flotan; desaparecen con un destello al cogerlas y vuelven al empezar otra carrera
export function crearRegalos(scene, circuito) {
  const geoAro = new THREE.RingGeometry(1.15, 1.55, 32), geoFogonazo = new THREE.SphereGeometry(1, 16, 12);
  const lista = circuito.regalos.map((r, i) => {
    const g = new THREE.Group(), caja = cajaRegalo([0xe0202a, 0x17a34a, 0x2563eb][i % 3], [0xffd21a, 0xffffff, 0xffd21a][i % 3]);
    const suelo = Math.max(r.y, circuito.alturaTerreno(r.x, r.z));
    g.position.set(r.x, suelo, r.z); g.add(caja);
    const aro = pieza(g, geoAro, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 0, 0.14, 0); aro.rotation.x = -Math.PI / 2;
    const flash = pieza(g, geoFogonazo, new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 1.3, 0);
    scene.add(g); return { caja, aro, flash, t0: null };
  });
  return (t, cogidos) => lista.forEach((o, i) => {
    const cogido = !!(cogidos && cogidos[i]);
    if (!cogido) o.t0 = null; else if (o.t0 === null) o.t0 = t;
    o.caja.visible = o.aro.visible = !cogido; o.flash.visible = cogido && t - o.t0 < 0.45;
    if (o.flash.visible) { const u = (t - o.t0) / 0.45; o.flash.scale.setScalar(0.8 + u * 2.6); o.flash.material.opacity = 0.85 * (1 - u); }
    o.caja.position.y = 1.35 + Math.sin(t * 3 + i) * 0.22; o.caja.rotation.y = t * 1.6 + i;
  });
}
