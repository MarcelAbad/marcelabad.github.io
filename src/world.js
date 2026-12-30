// Construye el mundo 3D (low-poly) a partir del circuito del día.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANCHO, CELDA, mulberry32 } from './track.js';
import { decorarNavidad, crearRegalos, volarTrineos } from './navidad.js';
import { BORDE } from './carmodel.js';
import { URL_JUEGO } from './config.js';
import { ponerFlechas } from './turbos.js';
import { PALETAS_TEMA } from './temas.js';
import { decorarCanon } from './canon.js';
import { decorarCiudad } from './ciudad.js';
import { decorarEscena } from './escenas.js';
import { decorarSelva, arbolesSelva } from './selva.js';
import { decorarVolcan, grietas, geoQuemado } from './volcan.js';
// ?clasico: aspecto anterior al 24-12 (para comparar)
const CLASICO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('clasico');

const col = (h) => new THREE.Color(h);
// colores de neón de cada regla del día
const ACENTOS = {
  regalos: { a: 0xff3b3b, b: 0x3dff7a },
  pura: { a: 0x19e6ff, b: 0xff2bd6 }, hielo: { a: 0x8fe8ff, b: 0xffffff }, nitro: { a: 0xff7a1a, b: 0xff2a55 },
  pequeno: { a: 0x3dff9a, b: 0x19e6ff }, derrape: { a: 0xff7a1a, b: 0xffe23a }, turbo: { a: 0x19e6ff, b: 0xff3df0 }, noche: { a: 0x6a7dff, b: 0xb04dff }, sinfreno: { a: 0xff2a2a, b: 0xffb300 }, gigante: { a: 0xb04dff, b: 0xffd21a }
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const PALETAS = {
  'Swiss Alps':     { a: 0x6dbb3a, b: 0x56a32e, pino: [0x1f7a3a, 0x17692f, 0x2a8a45], hoja: 0x93cf4a, cielo: 0x3d8fe8, horiz: 0xe2f0fa, mont: 0x8499bd, nieve: false, sol: 0xfff6dc },
  'Alpine Forest':  { a: 0x5d8f3c, b: 0x477a33, pino: [0x2a6b3c, 0x1f5a35, 0x2f7a40], hoja: 0x6fa83e, cielo: 0x4f9be0, horiz: 0xcfe6f5, mont: 0x6c7fa0, nieve: true, sol: 0xfff0d2 },
  'Pine Valley':    { a: 0x66a044, b: 0x4d8a37, pino: [0x2b7a3f, 0x216b38, 0x34894a], hoja: 0x7bb84a, cielo: 0x58a4e6, horiz: 0xd8ecf5, mont: 0x6f8ca8, nieve: false, sol: 0xfff3d6 },
  'Highland Moor':  { a: 0x8f9a4e, b: 0x6f8244, pino: [0x3d6b3a, 0x335f35, 0x487a42], hoja: 0x9aa84e, cielo: 0x6aa0cf, horiz: 0xe3e6dc, mont: 0x8a8f9c, nieve: false, sol: 0xffe8c4 },
  'Red Desert Rim': { a: 0xc78a52, b: 0xb36e3f, pino: [0x6e7f3b, 0x5f7034, 0x7d8e44], hoja: 0x8d9b45, cielo: 0x62a9e0, horiz: 0xf3dfc4, mont: 0xb0715a, nieve: false, sol: 0xffe0b0 },
  'Deep Jungle':    { a: 0x3f8f34, b: 0x2a6b2c, pino: [0x1f7a35, 0x2c8f3a, 0x18642e], hoja: 0x4fae3a, cielo: 0x3aa6d8, horiz: 0xbfe8c8, mont: 0x17503a, nieve: false, sol: 0xfff0c4 },
  'Neon City':      { a: 0x1c1d2e, b: 0x141524, pino: [0x1d2036, 0x181a2e, 0x232742], hoja: 0x2a2f52, cielo: 0x07041a, horiz: 0x3a1a55, mont: 0x140c2a, nieve: false, sol: 0x9fa8ff },
  'Coastal Hills':  { a: 0x7fb84e, b: 0x62a141, pino: [0x2f8248, 0x27733f, 0x3a9150], hoja: 0x8cc752, cielo: 0x4fb0ee, horiz: 0xdcf0f7, mont: 0x7c9bb4, nieve: false, sol: 0xfff5dc }
};

export function construirMundo(circuito, renderer) {
  let pal = PALETAS[circuito.zona] || PALETAS['Alpine Forest'];
  const NV = circuito.regla?.id === 'hielo' || !!circuito.nieve;   // nieve: día de hielo o aspecto nevado
  if (NV) pal = { ...PALETAS['Alpine Forest'], a: 0xe9f1f7, b: 0xcddce8, pino: [0x3a6f77, 0x2f6068, 0x457d86], hoja: 0x9ec7d4, cielo: 0x6fb6ea, horiz: 0xe8f3fb, mont: 0x8fa6c4, nieve: true, sol: 0xf4f8ff };
  if (circuito.regla?.id === 'nitro') pal = { ...pal, cielo: 0xd9733a, horiz: 0xffd9a0, sol: 0xffc27a };
  // ---------- estilo: carreras urbanas nocturnas con neón (por defecto); ?day lo quita ----------
  const EST = circuito.estilo || '';
  const NOCHE = EST ? EST === 'lluvia' : !circuito.dia;
  const NEON = NOCHE && EST !== 'lluvia';
  const AC = EST === 'atardecer' ? { a: 0xffb020, b: 0xff6a2a } : EST === 'lluvia' ? { a: 0xffa640, b: 0xff5a3c } : (ACENTOS[circuito.regla?.id] || ACENTOS.pura);
  if (EST === 'atardecer' && NV) pal = { ...pal, cielo: 0x2e4f9a, horiz: 0xffb78a, mont: 0x8a86b0, sol: 0xffc090 };
  else if (EST === 'atardecer') pal = { ...pal, a: 0x8b7b3a, b: 0x6a6a35, pino: [0x2b4a2c, 0x223f2a, 0x32573a], hoja: 0xb2762f, cielo: 0x2e4f9a, horiz: 0xffa866, mont: 0x7a4f6a, nieve: false, sol: 0xffb070 };
  // bioma de desierto (cañón rojo): sin árboles, cactus, mesetas rojas y suelo árido; no cambia nada de la física (mismos obstáculos)
  const DESIERTO = circuito.zona === 'Red Desert Rim' && !NV && (EST === '' || EST === 'atardecer');
  if (DESIERTO) pal = EST === 'atardecer'
    ? { ...pal, a: 0xc98d52, b: 0xb06d3c, hoja: 0x8c9448, pino: [0x4f7a45, 0x446b3c, 0x5a8a4c], cielo: 0x2e4f9a, horiz: 0xffa866, mont: 0xa8453a, nieve: false, sol: 0xffb070 }
    : { ...pal, a: 0xd9a465, b: 0xc17c49, hoja: 0x8c9448, pino: [0x5a8a4a, 0x4f7c42, 0x66964f], cielo: 0x3f93e6, horiz: 0xf7e3c6, mont: 0xb85a3a, nieve: false, sol: 0xffe6b8 };
  // costa (circuito.playa): arena, palmeras y el mar a un lado de la carretera
  const PLAYA = !!circuito.playa;
  if (PLAYA) pal = { ...pal, a: 0xf2dca4, b: 0xe2c483, pino: [0x2f9e4f, 0x278a45, 0x45bd62], hoja: 0x3fae55, cielo: 0x1c93e6, horiz: 0xcdf1fb, mont: 0x3f8f5a, nieve: false, sol: 0xfff3d0 };
  const SELVA = !!circuito.selva;
  const enBarranco = (s) => !!circuito.fosos && circuito.fosos.some((f) => s > f.a - 14 && s < f.b + 14);
  // volcán (circuito.volcan): basalto, cielo de ceniza y todo alumbrado desde abajo por la lava
  const VOLCAN = !!circuito.volcan, uLava = { t: { value: 0 } };
  if (VOLCAN) pal = { ...pal, a: 0x4a3a3c, b: 0x33282c, cielo: 0x331a30, horiz: 0xe8652e, mont: 0x1e0c14, nieve: false, sol: 0xffc596 };
  const via = circuito.pts, hx = via[via.length - 1].x - via[0].x, hz = via[via.length - 1].z - via[0].z, hl = Math.hypot(hx, hz) || 1, nx = hz / hl, nz = -hx / hl, muestra = via.filter((_, i) => i % 3 === 0);
  const aguaY = Math.min(...via.map((p) => p.y || 0)) - 1.4;
  const mar = (x, z) => {   // 0 = tierra, 1 = mar: más allá de ~25 m por el lado de la playa
    if (!PLAYA) return 0;
    let mejor = 1e18, q = muestra[0]; for (const p of muestra) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < mejor) { mejor = d; q = p; } }
    const k = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const pu = circuito.puente; if (pu && q.s > pu.a + 2 && q.s < pu.b - 2 && mejor < 45 * 45) return 1;
    const o = circuito.orilla; let cerca = 0; if (o) { const dentro = ((x - q.x) * Math.cos(q.rumbo) - (z - q.z) * Math.sin(q.rumbo)) * o.lado - o.agua; cerca = k(dentro, 0.5, 4 + 14 * (1 - k(q.s, o.a - 4, o.a + 14) * (1 - k(q.s, o.b - 14, o.b + 4)))) * k(q.s, o.a - 45, o.a - 8) * (1 - k(q.s, o.b + 8, o.b + 45)); }
    return Math.max(cerca, k(Math.sqrt(mejor), 17, 27) * k((x - q.x) * nx + (z - q.z) * nz, 2, 14));
  };
  if (EST === 'comic') pal = { ...pal, a: 0x59d36b, b: 0x3fb85a, pino: [0x1f9b5a, 0x16824b, 0x25b068], hoja: 0xffc83d, cielo: 0x2aa8ff, horiz: 0xbfeaff, mont: 0xff8a5c, nieve: false, sol: 0xffffff };
  if (EST === 'lluvia') pal = { ...pal, a: 0x1f2a30, b: 0x182126, pino: [0x14262a, 0x0f1f24, 0x1a2e32], hoja: 0x1d3a36, cielo: 0x070b14, horiz: 0x2a3446, mont: 0x1a2030, nieve: false, sol: 0x8899bb };
  else if (NOCHE) {
    const hielo = NV;
    pal = { ...pal,
      a: hielo ? 0x6c8bb0 : 0x1d3a3c, b: hielo ? 0x55739a : 0x14292f,
      pino: hielo ? [0x2c5a78, 0x234c68, 0x356a88] : [0x113a40, 0x0c2f36, 0x17484c], hoja: hielo ? 0x7fb3cf : 0x1a5a52,
      cielo: 0x050314, horiz: col(AC.a).multiplyScalar(circuito.regla?.id === 'noche' ? 0.07 : 0.22).getHex(), mont: hielo ? 0x3a4a78 : (circuito.regla?.id === 'noche' ? 0x07061a : 0x16143a), nieve: hielo, sol: 0x8fa3ff };
  }
  const CIUDAD = !!circuito.ciudad;   // ciudad de neón: suelo de hormigón, sin vegetación y horizonte violeta
  const TEMA = PALETAS_TEMA[circuito.tema];
  if (TEMA) pal = { ...pal, ...TEMA };
  else if (CIUDAD) pal = { ...pal, a: 0x1c1d2e, b: 0x141524, horiz: 0x3a1a55, mont: 0x140c2a };
  const SOLDIR = (EST === 'atardecer' ? new THREE.Vector3(-0.85, 0.3, 0.45) : new THREE.Vector3(-0.55, 0.78, 0.42)).normalize();
  const rnd = mulberry32(circuito.semilla * 13 + 1);
  const scene = new THREE.Scene();
  const uAguaRio = { t: { value: 0 } };
  const horiz = col(pal.horiz);
  scene.fog = EST === 'lluvia' ? new THREE.Fog(horiz, 30, 480) : EST === 'atardecer' ? new THREE.Fog(horiz, 120, 1500) : NOCHE ? (circuito.regla?.id === 'noche' ? new THREE.Fog(horiz, 20, 190) : new THREE.Fog(horiz, 70, 1100)) : new THREE.Fog(horiz, 200, 2300);

  if (!CLASICO && EST === 'atardecer') scene.fog = new THREE.Fog(horiz, 45, 1150);   // bruma de polvo: el fondo se separa del primer plano
  if (VOLCAN) scene.fog = new THREE.Fog(col(0x8a2c22), 130, 2700);
  if (SELVA) scene.fog = new THREE.Fog(col(pal.horiz), 35, 520);   // bochorno de selva: el fondo se pierde en una bruma verde clara
  BORDE.color.value.set(EST === 'atardecer' ? 0xffb066 : NOCHE ? 0x8fa8ff : 0xdcecff); BORDE.fuerza.value = CLASICO ? 0 : EST === 'atardecer' ? 1.15 : 0.6;

  // el río de la costa nace tierra adentro, cruza la carretera por el vado y desemboca en el mar
  const RIO = [];
  if (circuito.agua && PLAYA) {
    const sm = (circuito.agua.a + circuito.agua.b) / 2, p = circuito.pts.find((q) => q.s >= sm), lx = Math.cos(p.rumbo), lz = -Math.sin(p.rumbo), ax = Math.sin(p.rumbo), az = Math.cos(p.rumbo);
    const sg = lx * nx + lz * nz >= 0 ? 1 : -1, en = (l) => { const w = 9 * Math.sin(l * 0.055) * smooth(10, 30, Math.abs(l)); return [p.x + lx * l * sg + ax * w, p.z + lz * l * sg + az * w]; };
    let boca = 14; while (boca < 130 && mar(...en(boca)) < 0.25) boca += 2;   // la orilla
    const yr = p.y + 0.24;
    for (let l = -90; l <= boca + 24; l += 2) {
      const [x, z] = en(l), ancho = l < 0 ? 9 - 5 * smooth(12, 80, -l) : 8 + 5 * smooth(boca - 8, boca + 14, l);
      RIO.push({ x, z, l, ancho, y: l <= 10 ? yr : yr + (aguaY + 0.06 - yr) * smooth(8, boca, l), alfa: (1 - smooth(boca + 4, boca + 24, l)) * smooth(-90, -70, l), costa: 1 - smooth(boca * 0.55, boca + 2, l) });
    }
  }
  const enRio = (x, z) => { let mejor = 99, y = 0; for (const q of RIO) { const d = Math.hypot(x - q.x, z - q.z) - q.ancho; if (d < mejor) { mejor = d; y = q.y; } } return { d: mejor, y }; };
  if (RIO.length) {
    const pos = [], borde = [], alfa = [], costa = [], cr = [-1, -0.7, 0, 0.7, 1];
    const pt = (i, k) => { const q = RIO[i], a = RIO[Math.max(0, i - 1)], b = RIO[Math.min(RIO.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, m = Math.hypot(dx, dz) || 1; return [q.x - dz / m * q.ancho * cr[k], q.y, q.z + dx / m * q.ancho * cr[k]]; };
    for (let i = 0; i < RIO.length - 1; i++) for (let k = 0; k < cr.length - 1; k++) {
      const v = [[i, k], [i, k + 1], [i + 1, k], [i + 1, k + 1]];
      for (const n of [0, 1, 2, 1, 3, 2]) { const [a, b] = v[n]; pos.push(...pt(a, b)); borde.push(Math.abs(cr[b])); alfa.push(RIO[a].alfa); costa.push(RIO[a].costa); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aBorde', new THREE.Float32BufferAttribute(borde, 1)); g.setAttribute('aAlfa', new THREE.Float32BufferAttribute(alfa, 1)); g.setAttribute('aCosta', new THREE.Float32BufferAttribute(costa, 1));
    const rio = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uAguaRio, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7,
      vertexShader: 'attribute float aBorde; attribute float aAlfa; attribute float aCosta; varying float vC; varying float vB; varying float vA; varying vec3 w; void main() { vB = aBorde; vA = aAlfa; vC = aCosta; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      // mismo oleaje y colores que el mar abierto, para que en la desembocadura no se note dónde acaba uno y empieza otro
      fragmentShader: 'uniform float t; varying float vC; varying float vB; varying float vA; varying vec3 w; void main() { float d = distance(w, cameraPosition); float ola = sin(w.x * 0.21 + sin(w.z * 0.09 + t * 0.7) * 2.0 + t * 1.1) * sin(w.z * 0.17 - t * 0.9 + sin(w.x * 0.11) * 1.5); vec3 c = mix(vec3(0.02, 0.55, 0.72), vec3(0.12, 0.74, 0.80), 0.5 + 0.5 * ola); c = mix(c, vec3(0.92, 1.0, 1.0), smoothstep(0.82, 0.98, ola) * 0.7 * (1.0 - smoothstep(60.0, 260.0, d))); c = mix(c, vec3(0.55, 0.93, 0.88), smoothstep(0.55, 0.92, vB) * vC); float espuma = smoothstep(0.82, 0.93, vB + 0.05 * sin(w.x * 1.3 + w.z * 1.1 + t * 3.0)) * vC; c = mix(c, vec3(1.0), espuma); gl_FragColor = vec4(c, 0.95 * vA * (1.0 - smoothstep(0.93, 1.0, vB))); }' }));
    rio.frustumCulled = false; rio.renderOrder = 1; scene.add(rio);
  }
  if (circuito.agua && !RIO.length) {   // el vado sin playa: un canal que cruza la carretera
    const tramo = circuito.pts.filter((p) => p.s >= circuito.agua.a && p.s <= circuito.agua.b), pos = [], cols = [];
    const lats = [-16, -9, -5, 0, 5, 9, 16, 26, 36];
    const punto = (p, l) => [p.x + Math.cos(p.rumbo) * l, p.y + 0.24, p.z - Math.sin(p.rumbo) * l];
    for (let i = 0; i < tramo.length - 1; i++) for (let k = 0; k < lats.length - 1; k++) {
      const q = [punto(tramo[i], lats[k]), punto(tramo[i], lats[k + 1]), punto(tramo[i + 1], lats[k]), punto(tramo[i + 1], lats[k + 1])];
      const orilla = i === 0 || i === tramo.length - 2, c = new THREE.Color(orilla ? 0xd8fbff : (i + k) % 3 ? 0x0b8fb8 : 0x12a3c6);
      for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(...q[n]); cols.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    const rio = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xfff1c0, shininess: 70, transparent: true, opacity: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 }));
    rio.renderOrder = 1; scene.add(rio);
  }
  const uAgua = { t: { value: 0 }, W: { value: circuito.orilla ? circuito.orilla.agua : 0 }, a: { value: circuito.orilla ? circuito.orilla.a : 0 }, b: { value: circuito.orilla ? circuito.orilla.b : 0 } };
  if (circuito.playa) {   // playa con oleaje de verdad y puente de madera sobre el mar
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x2 = cv.getContext('2d'); x2.fillStyle = '#ecd49c'; x2.fillRect(0, 0, 256, 256);
    let sem = 7; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5200; i++) { x2.fillStyle = ['#e2c486', '#f6e4b4', '#d9b977', '#fff0c8'][Math.floor(az() * 4)]; x2.fillRect(az() * 256, az() * 256, 1 + az() * 2.5, 1 + az() * 2.5); }
    const arena = new THREE.CanvasTexture(cv); arena.colorSpace = THREE.SRGBColorSpace; arena.wrapS = arena.wrapT = THREE.RepeatWrapping;
    const malla = (pos, extra, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const [n, v, k] of extra) g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m; };
    const lado = (p, l, y) => [p.x + Math.cos(p.rumbo) * l, p.y + y, p.z - Math.sin(p.rumbo) * l];
    const o = circuito.orilla;
    if (o) {
      const tramo = circuito.pts.filter((p) => p.s >= o.a && p.s <= o.b), W = o.agua;
      {   // arena: textura de granos y rodadas suaves
        const FA = 18, largo = circuito.pts.filter((p) => p.s >= o.a - FA && p.s <= o.b + FA), fun = [];
        const pos = [], uv = [], cols = [], lats = [-(ANCHO + 2.2), -2.6, -1.9, -1.2, 1.2, 1.9, 2.6, W - 1.4, W + 2.4], tono = [1, 1, 0.84, 1, 1, 0.84, 1, 0.97, 0.7];
        for (let i = 0; i < largo.length - 1; i++) for (let k = 0; k < lats.length - 1; k++) {
          const v = [[i, k], [i, k + 1], [i + 1, k], [i + 1, k + 1]];
          for (const n of [0, 1, 2, 1, 3, 2]) { const [a, b] = v[n], p = largo[a]; fun.push(b === 0 ? 0 : smooth(o.a - FA, o.a + 8, p.s) * (1 - smooth(o.b - 8, o.b + FA, p.s))); pos.push(...lado(p, lats[b] * o.lado, b === lats.length - 1 ? 0.05 : 0.19)); uv.push(lats[b] / 6, p.s / 6); cols.push(tono[b], tono[b] * 0.99, tono[b] * 0.96); }
        }
        const mArena = new THREE.MeshLambertMaterial({ map: arena, vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
        mArena.onBeforeCompile = (sh) => {   // los extremos no acaban en línea recta: la arena se va deshaciendo en lenguas sobre el asfalto
          sh.vertexShader = 'attribute float aFun; varying float vFun; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFun = aFun; vW = position;');
          sh.fragmentShader = 'varying float vFun; varying vec3 vW;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  float grano = fract(sin(dot(floor(vW.xz * 7.0), vec2(12.9898, 78.233))) * 43758.5453);\n  float vetas = 0.5 * sin(vW.x * 1.1 + sin(vW.z * 0.7) * 2.0) * sin(vW.z * 0.9 + sin(vW.x * 0.5) * 2.0);\n  diffuseColor.a *= smoothstep(0.0, 1.0, vFun * 1.3 - 0.15 + (grano - 0.5) * 0.55 * (1.0 - vFun * vFun) + vetas * 0.35 * vFun * (1.0 - vFun));');
        };
        const m = malla(pos, [['uv', uv, 2], ['color', cols, 3], ['aFun', fun, 1]], mArena); m.receiveShadow = true;
      }
      {   // sombrillas, toallas y tablas de surf en el lado de tierra
        const colores = [0xff4d5e, 0xffc52e, 0x2f8cff, 0x19c37d, 0xff7ad0];
        for (let s = o.a + 8, n = 0; s < o.b - 6; s += 13, n++) {
          const p = tramo.find((q) => q.s >= s), g = new THREE.Group(), c = colores[n % 5];
          const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 })); palo.position.y = 1.2; g.add(palo);
          for (let k = 0; k < 8; k++) { const gajo = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 3, 1, true, k * Math.PI / 4, Math.PI / 4), new THREE.MeshLambertMaterial({ color: k % 2 ? 0xffffff : c, side: THREE.DoubleSide })); gajo.position.y = 2.5; g.add(gajo); }
          const toalla = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 2), new THREE.MeshLambertMaterial({ color: colores[(n + 2) % 5] })); toalla.position.set(1.5, 0.05, 0.4); g.add(toalla);
          if (n % 2) { const tabla = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshLambertMaterial({ color: colores[(n + 3) % 5] })); tabla.scale.set(0.55, 2.3, 0.14); tabla.position.set(-1.6, 1, -0.6); tabla.rotation.z = 0.12; g.add(tabla); }
          const l = -(ANCHO + 4.2 + (n % 3) * 1.6) * o.lado, q = lado(p, l, 0); g.position.set(q[0], circuito.alturaTerreno(q[0], q[2]), q[2]); g.rotation.y = p.rumbo + n; g.rotation.z = 0.06 * (n % 3 - 1); scene.add(g);
        }
      }
      {   // el mar de la orilla: la línea del agua avanza y retrocede (misma fórmula que la física, olaEn)
        const offs = [-1.6, 0, 0.5, 1.4, 2.6, 4.2, 6.5, 9.5, 14, 22, 34, 52], pos = [], dir = [], off = [], esse = [];
        const ola = circuito.pts.filter((p) => p.s >= o.a - 26 && p.s <= o.b + 26);
        for (let i = 0; i < ola.length - 1; i++) for (let k = 0; k < offs.length - 1; k++) {
          const v = [[i, k], [i, k + 1], [i + 1, k], [i + 1, k + 1]];
          for (const n of [0, 1, 2, 1, 3, 2]) { const [a, b] = v[n], p = ola[a]; pos.push(p.x, p.y + 0.23, p.z); dir.push(Math.cos(p.rumbo) * o.lado, b === offs.length - 1 ? aguaY + 0.02 - p.y - 0.23 : 0, -Math.sin(p.rumbo) * o.lado); off.push(offs[b]); esse.push(p.s); }
        }
        const fin = tramo.length, mat = new THREE.ShaderMaterial({ uniforms: uAgua, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8,
          vertexShader: `attribute vec3 aDir; attribute float aOff; attribute float aS; uniform float t; uniform float W; varying float vOff; varying float vS;
            void main() { float ola = 1.4 * sin(t * 1.6 + aS * 0.07) + 0.35 * sin(t * 2.9 + aS * 0.19); float l = W + ola + aOff;
              vec3 p = position + vec3(aDir.x * l, aDir.y, aDir.z * l);
              p.y += smoothstep(0.0, 1.0, aOff) * (0.05 + 0.09 * sin(aOff * 1.3 + t * 2.4 + aS * 0.25)) * (1.0 - smoothstep(14.0, 30.0, aOff));
              vOff = aOff; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
          fragmentShader: `uniform float t; uniform float a; uniform float b; varying float vOff; varying float vS;
            void main() {
              float borde = smoothstep(a - 26.0, a + 10.0, vS) * (1.0 - smoothstep(b - 10.0, b + 26.0, vS));
              if (vOff < 0.0) { gl_FragColor = vec4(0.45, 0.32, 0.16, 0.45 * smoothstep(-1.6, -0.2, vOff) * borde); return; }
              vec3 c = mix(vec3(0.55, 0.93, 0.88), vec3(0.04, 0.68, 0.76), smoothstep(0.2, 5.0, vOff)); c = mix(c, vec3(0.0, 0.42, 0.66), smoothstep(5.0, 24.0, vOff));
              float rizo = sin(vS * 0.31 + sin(vOff * 0.7 + t) * 2.0) * 0.9;
              float espuma = 1.0 - smoothstep(0.25, 0.9 + 0.3 * sin(vS * 1.3 + t * 3.0), vOff);
              float cresta = smoothstep(0.86, 1.0, sin(vOff * 1.05 + t * 2.2 + rizo)) * (1.0 - smoothstep(4.0, 17.0, vOff));
              float brillo = step(0.985, sin(vS * 2.1 + t * 1.7) * sin(vOff * 2.7 - t * 2.3)) * 0.8;
              c = mix(c, vec3(1.0), clamp(espuma + cresta * 0.85 + brillo, 0.0, 1.0));
              gl_FragColor = vec4(c, mix(0.72, 0.97, smoothstep(0.0, 4.0, vOff)) * borde * (1.0 - smoothstep(24.0, 50.0, vOff)));
            }` });
        malla(pos, [['aDir', dir, 3], ['aOff', off, 1], ['aS', esse, 1]], mat);
      }
    }
    const pu = circuito.puente;
    if (pu) {   // puente de madera: tablones, barandillas y pilotes hasta el agua
      const tramo = circuito.pts.filter((p) => p.s >= pu.a && p.s <= pu.b), A = ANCHO + 1.4, pos = [], cols = [], c = new THREE.Color();
      for (let i = 0; i < tramo.length - 1; i++) {
        const p = tramo[i], q = tramo[i + 1];
        for (const [u0, u1] of [[0, 0.46], [0.5, 0.96]]) {
          const mezcla = (u, l, y) => { const P = lado(p, l, y), Q = lado(q, l, y); return [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u]; };
          c.set([0xa9764a, 0x94653e, 0xb98658, 0x845935][(i * 2 + (u0 ? 1 : 0)) * 7 % 4]);
          const v = [mezcla(u0, -A, 0.21), mezcla(u0, A, 0.21), mezcla(u1, -A, 0.21), mezcla(u1, A, 0.21)];
          for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(...v[n]); cols.push(c.r, c.g, c.b); }
        }
        for (const l of [-A, A]) { const v = [lado(p, l, 0.21), lado(p, l, -0.55), lado(q, l, 0.21), lado(q, l, -0.55)]; c.set(0x6a4528); for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(...v[n]); cols.push(c.r, c.g, c.b); } }
      }
      const tabl = malla(pos, [['color', cols, 3]], new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 })); tabl.receiveShadow = true;
      const madera = new THREE.MeshLambertMaterial({ color: 0x7a5030 }), claro = new THREE.MeshLambertMaterial({ color: 0xd9b07a });
      const barra = (a, b, r, mat) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; scene.add(m); };
      for (const l of [-A + 0.15, A - 0.15]) for (let i = 0; i < tramo.length - 1; i += 2) {
        const p = tramo[i], q = tramo[Math.min(tramo.length - 1, i + 2)];
        barra(lado(p, l, 0.2), lado(p, l, 1.35), 0.13, madera);
        barra(lado(p, l, 1.3), lado(q, l, 1.3), 0.1, claro); barra(lado(p, l, 0.75), lado(q, l, 0.75), 0.06, claro);
        if (i % 4 === 0) barra(lado(p, l, -0.4), [lado(p, l, 0)[0], aguaY - 2, lado(p, l, 0)[2]], 0.3, madera);
      }
      for (const p of [tramo[0], tramo[tramo.length - 1]]) { for (const l of [-A, A]) barra(lado(p, l, 0), lado(p, l, 4.6), 0.28, madera); barra(lado(p, -A, 4.5), lado(p, A, 4.5), 0.2, claro); }
    }
  }
  // ---------- cielo (degradado) ----------
  const cielo = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { arriba: { value: col(pal.cielo) }, abajo: { value: horiz }, sol: { value: SOLDIR }, solc: { value: col(pal.sol) }, brillo: { value: EST === 'atardecer' ? 1 : 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 arriba; uniform vec3 abajo; uniform vec3 sol; uniform vec3 solc; uniform float brillo; varying vec3 vP; void main(){ float t = pow(clamp(vP.y*1.5,0.0,1.0),0.7); vec3 c = mix(abajo, arriba, t); float d = max(dot(normalize(vP), sol), 0.0); c += solc * brillo * (pow(d, 6.0) * 0.35 + pow(d, 90.0) * 0.8 + step(0.9993, d) * 1.2); gl_FragColor = vec4(c,1.0); }'
    })
  );
  cielo.renderOrder = -10;
  scene.add(cielo);
  if (NEON) { // estrellas
    const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rnd() * 6.2832, e = Math.acos(1 - rnd() * 0.95), r = 1700; p[i * 3] = Math.sin(e) * Math.cos(a) * r; p[i * 3 + 1] = Math.cos(e) * r; p[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    cielo.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.85 })));
  }

  // ---------- luces ----------
  scene.add(VOLCAN ? new THREE.HemisphereLight(0xc9a4b4, 0x8a3c22, 2.5) : NOCHE ? new THREE.HemisphereLight(0x7f8fe0, 0x24383c, circuito.regla?.id === 'noche' ? 0.18 : 1.7) : new THREE.HemisphereLight(col(pal.cielo).lerp(col(0xffffff), 0.6), col(pal.a).lerp(col(0xffffff), 0.25), 2.6));
  const sol = new THREE.DirectionalLight(col(pal.sol), NOCHE ? (circuito.regla?.id === 'noche' ? 0.12 : 1.6) : EST === 'atardecer' ? 3.0 : 3.4);
  const dirSol = (EST === 'atardecer' ? new THREE.Vector3(-0.85, 0.3, 0.45) : new THREE.Vector3(-0.55, 0.78, 0.42)).normalize();
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  const sc = sol.shadow.camera; sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 220;
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.35;
  scene.add(sol, sol.target);

  // ---------- terreno ----------
  const { ancho, alto, alt } = circuito.rej;
  const pos = new Float32Array(ancho * alto * 3), colv = new Float32Array(ancho * alto * 3);
  const cA = col(pal.a), cB = col(pal.b), cTierra = col(SELVA ? 0x7a5030 : VOLCAN ? 0x5a4644 : circuito.superficie === 'gravel' ? 0x8a7350 : 0x6f6a55), cRoca = col(VOLCAN ? 0x2e2226 : DESIERTO ? 0xa4573a : 0x7d776c), tmp = new THREE.Color();
  const NIEVE = NV;   // día de hielo: carretera y caminos de tierra casi cubiertos de nieve
  if (NIEVE) cTierra.set(NOCHE ? 0x8f9fb5 : 0xe6eef6);
  if (PLAYA) cTierra.set(0xcdb27c);
  if (NOCHE) { cTierra.multiplyScalar(0.5); cRoca.multiplyScalar(0.5); }
  if (CIUDAD) { cTierra.set(TEMA ? TEMA.tierra : 0x1a1b28); cRoca.set(TEMA ? TEMA.roca : 0x202234); }
  for (let gz = 0; gz < alto; gz++) {
    for (let gx = 0; gx < ancho; gx++) {
      const idx = gz * ancho + gx;
      const wx = circuito.minX + gx * CELDA, wz = circuito.minZ + gz * CELDA;
      pos[idx * 3] = wx; pos[idx * 3 + 1] = alt[idx]; pos[idx * 3 + 2] = wz;
      const c = circuito.cercano(wx, wz);
      // el terreno se hunde un poco bajo la carretera para que nunca la tape (ni parpadee a lo lejos)
      pos[idx * 3 + 1] = circuito.alturaMalla(gx, gz);   // nunca por encima de la carretera (ver test/terreno.mjs)
      const ruido = circuito.noise(wx / 24 + 7, wz / 24 + 3);
      tmp.copy(cA).lerp(cB, ruido);
      tmp.offsetHSL(0, 0, (circuito.noise(wx / 9, wz / 9) - 0.5) * 0.06);
      if (DESIERTO) { const banda = Math.floor(alt[idx] / 2.4) % 3; tmp.offsetHSL(0.006 * (banda - 1), 0, 0.035 * (banda - 1));   }   // estratos en bandas
      tmp.lerp(cTierra, 1 - smooth(ANCHO + 0.5, ANCHO + 6, c.d)); // arcén de tierra
      // pendiente → roca
      const ax = (gx < ancho - 1 ? alt[idx + 1] : alt[idx]) - (gx > 0 ? alt[idx - 1] : alt[idx]);
      const az = (gz < alto - 1 ? alt[idx + ancho] : alt[idx]) - (gz > 0 ? alt[idx - ancho] : alt[idx]);
      const pend = Math.hypot(ax, az) / (2 * CELDA);
      tmp.lerp(cRoca, smooth(0.55, 1.1, pend) * 0.8);
      if (circuito.tema === 'muelle') {   // muelles rodeados de mar: borde amarillo y más allá, agua
        pos[idx * 3 + 1] = Math.min(pos[idx * 3 + 1], circuito.aguaY - 5);
      }
      if (PLAYA) {
        const m = mar(wx, wz);
        if (m > 0) { const y = pos[idx * 3 + 1] + (aguaY - 3 - pos[idx * 3 + 1]) * m; pos[idx * 3 + 1] = y; if (y < aguaY + 1.3) tmp.set(y < aguaY + 0.5 ? 0xffffff : 0xc7a86c); }
      }
      if (RIO.length && c.d > ANCHO + 1.5) {   // el cauce: el terreno baja bajo el agua y la orilla queda de arena mojada
        const r = enRio(wx, wz);
        if (r.d < 7) { const k = 1 - smooth(1, 7, r.d); pos[idx * 3 + 1] = Math.min(pos[idx * 3 + 1], pos[idx * 3 + 1] + (r.y - 0.9 - pos[idx * 3 + 1]) * k); tmp.lerp(col(0xc7a86c), k); }
      }
      colv[idx * 3] = tmp.r; colv[idx * 3 + 1] = tmp.g; colv[idx * 3 + 2] = tmp.b;
    }
  }
  const calor = VOLCAN ? Float32Array.from({ length: ancho * alto }, (_, i) => smooth(ANCHO + 3, ANCHO + 12, circuito.cercano(pos[i * 3], pos[i * 3 + 2]).d)) : null;
  const indices = new Uint32Array((ancho - 1) * (alto - 1) * 6);
  let q = 0;
  for (let gz = 0; gz < alto - 1; gz++) for (let gx = 0; gx < ancho - 1; gx++) {
    const a = gz * ancho + gx, b = a + 1, c = a + ancho, d = c + 1;
    // la diagonal alterna para un aspecto menos "rejilla"
    if ((gx + gz) & 1) { indices.set([a, c, b, b, c, d], q); } else { indices.set([a, c, d, a, d, b], q); }
    q += 6;
  }
  const gt = new THREE.BufferGeometry();
  gt.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gt.setAttribute('color', new THREE.BufferAttribute(colv, 3));
  gt.setIndex(new THREE.BufferAttribute(indices, 1));
  gt.computeVertexNormals();
  {   // uv en metros del mundo: la textura de detalle (hierba, tierra, motas) se repite cada 7 m
    const uv = new Float32Array(ancho * alto * 2);
    for (let i = 0; i < ancho * alto; i++) { uv[i * 2] = pos[i * 3] / 7; uv[i * 2 + 1] = pos[i * 3 + 2] / 7; }
    gt.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  // relieve falso: se compara la textura con la de un paso hacia el sol (ladera iluminada o en sombra); en el desierto, además, ondas de arena
  const paso = `vec2(${(SOLDIR.x * 0.022).toFixed(4)}, ${(SOLDIR.z * 0.022).toFixed(4)})`;
  const RELIEVE = `\n  float relieve = dA.r - texture2D(map, vMapUv + ${paso}).r; diffuseColor.rgb *= 1.0 + relieve * 0.95;
  vec3 grano = texture2D(map, vMapUv * 3.7 + vec2(0.21, 0.63)).rgb; diffuseColor.rgb *= 0.55 + grano.r * 0.55;` + (DESIERTO && !NV ? `
  float fase = dot(vMapUv, vec2(19.0, 8.0)) + dB.r * 14.0 + dA.r * 2.0; float cerca = 1.0 - smoothstep(0.6, 2.4, fwidth(fase));
  float onda = sin(fase); diffuseColor.rgb *= 1.0 + (smoothstep(0.35, 1.0, onda) * 0.15 - smoothstep(0.45, 1.0, -onda) * 0.15) * cerca * smoothstep(0.9, 0.985, vLlano);` : '');
  const matTerreno = new THREE.MeshLambertMaterial({ vertexColors: true, map: texturaSuelo(renderer, EST === 'comic' ? 0.4 : DESIERTO ? 0.6 : 1) });
  matTerreno.onBeforeCompile = (sh) => {   // dos escalas de la misma textura multiplicadas: el detalle no se ve repetido
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
      'vec3 dA = texture2D(map, vMapUv).rgb; vec3 dB = texture2D(map, vMapUv * 0.19 + vec2(0.37, 0.11)).rgb; diffuseColor.rgb *= dA * dB * 1.55;' + (CLASICO ? '' : RELIEVE));
  };
  if (!CLASICO && DESIERTO && !NV) { const antes = matTerreno.onBeforeCompile; matTerreno.onBeforeCompile = (sh) => { antes(sh); sh.vertexShader = 'varying float vLlano;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLlano = normal.y;'); sh.fragmentShader = 'varying float vLlano;\n' + sh.fragmentShader; }; }
  matTerreno.customProgramCacheKey = () => 'suelo' + (CLASICO ? 0 : DESIERTO ? 2 : 1);
  if (VOLCAN) { gt.setAttribute('aCalor', new THREE.BufferAttribute(calor, 1)); grietas(matTerreno, uLava); }
  const terreno = new THREE.Mesh(gt, matTerreno);
  terreno.receiveShadow = true;
  scene.add(terreno);

  const uMar = { t: { value: 0 } };
  // suelo lejano que tapa el vacío fuera del terreno
  const lejos = new THREE.Mesh(new THREE.CircleGeometry(2400, 48), new THREE.MeshLambertMaterial({ color: col(pal.b) }));
  lejos.rotation.x = -Math.PI / 2; lejos.position.set((circuito.minX + circuito.maxX) / 2, circuito.nivelFondo, (circuito.minZ + circuito.maxZ) / 2);
  scene.add(lejos);
  if (PLAYA) { lejos.material = new THREE.ShaderMaterial({ uniforms: uMar,
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'uniform float t; varying vec3 w; void main() { float d = distance(w, cameraPosition); float ola = sin(w.x * 0.21 + sin(w.z * 0.09 + t * 0.7) * 2.0 + t * 1.1) * sin(w.z * 0.17 - t * 0.9 + sin(w.x * 0.11) * 1.5); vec3 c = mix(vec3(0.02, 0.55, 0.72), vec3(0.12, 0.74, 0.80), 0.5 + 0.5 * ola); c = mix(c, vec3(0.92, 1.0, 1.0), smoothstep(0.82, 0.98, ola) * 0.7 * (1.0 - smoothstep(60.0, 260.0, d))); c = mix(c, vec3(0.62, 0.88, 0.95), smoothstep(200.0, 1600.0, d)); gl_FragColor = vec4(c, 1.0); }' }); lejos.position.y = aguaY; }

  // ---------- montañas del horizonte ----------
  {
    const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2;
    const nieve = col(0xf4f7fb);
    // dos filas de picos anchos (la de atrás más alta y más clara) para que parezcan cordilleras
    const fila = (N, R, hMin, hAmp, colorHex, desfase, nieveDesde) => {
      const p = [], c = [], base = col(colorHex);
      const alturaMont = (i) => {
        const a = (i / N) * Math.PI * 2;
        return hMin + hAmp * Math.pow(circuito.noise(Math.cos(a) * 1.8 + 9 + desfase, Math.sin(a) * 1.8 + 9), 1.3);
      };
      for (let i = 0; i < N; i++) {
        const a1 = ((i + desfase) / N) * Math.PI * 2, a2 = ((i + 1 + desfase) / N) * Math.PI * 2, m = ((i + 0.5 + desfase + (rnd() - 0.5) * 0.35) / N) * Math.PI * 2;
        if (PLAYA && Math.cos(m) * nx + Math.sin(m) * nz > -0.15) continue;   // por el lado del mar, horizonte limpio
        const hm = alturaMont(i);
        const P = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
        const tri = [P(a1 - 0.02, R, -30), P(a2 + 0.02, R, -30), P(m, R - 30, hm)];
        for (const v of tri) {
          p.push(...v);
          const t = tmp.copy(base).lerp(col(0x2f3a4d), 0.3 * (1 - Math.min(1, (v[1] + 30) / hm)));
          if (pal.nieve && v[1] > nieveDesde) t.lerp(nieve, smooth(nieveDesde, nieveDesde + 90, v[1]));
          c.push(t.r, t.g, t.b);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true })));
    };
    const mesas = (N, R, hMin, hAmp, base, desfase) => {   // mesetas de cañón: bloques con estratos de colores
      const p = [], c = [], est = [0xb8573a, 0xcf6f43, 0xa84a32, 0xdc8b55, 0xb04e36, 0xc66a40], da = (Math.PI * 2) / N, cb = col(base);
      for (let i = 0; i < N; i++) {
        const m = ((i + 0.5 + desfase) / N) * Math.PI * 2;
        const nz = circuito.noise(Math.cos(m) * 1.7 + 5 + desfase, Math.sin(m) * 1.7 + 5);
        const h = nz < 0.28 ? hMin * 0.35 : hMin + hAmp * Math.pow(nz, 1.15);
        const K = Math.max(3, Math.round(h / 40)), paso = (h + 30) / K;
        for (let k = 0; k < K; k++) {
          const y0 = -30 + k * paso, y1 = y0 + paso, w0 = 0.5 * da * (1.02 - 0.045 * k), w1 = 0.5 * da * (1.02 - 0.045 * (k + 1));
          const P = (a, y) => [cx + Math.cos(a) * R, y, cz + Math.sin(a) * R];
          const cc = tmp.set(est[(k * 2 + i) % est.length]).lerp(cb, 0.22).multiplyScalar(0.85 + 0.25 * ((i * 7 + k * 3) % 5) / 4);
          const q = [P(m - w0, y0), P(m + w0, y0), P(m + w1, y1), P(m - w1, y1)];
          for (const t of [[0, 1, 2], [0, 2, 3]]) for (const v of t) { p.push(...q[v]); c.push(cc.r, cc.g, cc.b); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true })));
    };
    if (CIUDAD && !TEMA?.montes) { /* el horizonte son los rascacielos */ }
    else if (SELVA) { fila(26, 1500, 170, 220, 0x2a6a50, 0.5, 9999); fila(32, 1100, 90, 130, 0x17503a, 0, 9999); }
    else if (DESIERTO) { mesas(34, 1750, 140, 300, 0xd9a07a, 0.5); mesas(40, 1300, 90, 190, pal.mont, 0); }
    else {
    fila(26, 1700, 260, 360, col(pal.mont).lerp(col(0xffffff), 0.18).getHex(), 0.5, 330);
    fila(32, 1300, 130, 200, pal.mont, 0, 240);
    }
  }

  // ---------- carretera (y atajos) ----------
  const cinta = (pts, R, ARC, vPor, tex, emi, dy, off) => {
    const n = pts.length, pos2 = [], uv = [], idx2 = [];
    const perfilBase = [[-ARC, 0.07 + dy, 0], [-R, 0.12 + dy, 0.12], [R, 0.12 + dy, 0.88], [ARC, 0.07 + dy, 1]];
    for (let i = 0; i < n; i++) {
      const p = pts[i]; const rx = Math.cos(p.rumbo), rz = -Math.sin(p.rumbo);
      const R2 = p.w || R, A2 = R2 + (ARC - R), perfil0 = p.w ? [[-A2, 0.07 + dy, 0], [-R2, 0.12 + dy, 0.12], [R2, 0.12 + dy, 0.88], [A2, 0.07 + dy, 1]] : perfilBase;
      // atajos: perfil con más cortes, y lo que cae encima de la carretera principal queda por debajo del asfalto
      const atajo = pts !== circuito.pts && circuito.ramas.some((r) => r.pts === pts), perfil = atajo ? [0, 1, 2].flatMap((s) => [0, 1, 2, 3].map((t) => perfil0[s].map((v, c) => v + (perfil0[s + 1][c] - v) * t / 4))).concat([perfil0[3]]) : perfil0, K = perfil.length;
      for (const [o, dyy, u] of perfil) {
        const x = p.x + rx * o, z = p.z + rz * o; let y = p.y + dyy;
        if (atajo) for (const q of circuito.pts) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < ((q.w || ANCHO) + 0.9) ** 2) { y = Math.min(y, q.y + 0.02); break; } }
        pos2.push(x, y, z); uv.push(u, vPor(p) / 9);
      }
      if (i < n - 1 && !(pts === circuito.pts && circuito.fosos && circuito.fosos.some((f) => pts[i + 1].s > f.a - 2 && p.s < f.b + 2))) { const a = i * K; for (let k = 0; k < K - 1; k++) idx2.push(a + k, a + k + K, a + k + 1, a + k + 1, a + k + K, a + k + K + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx2); g.computeVertexNormals();
    tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (emi) { emi.wrapT = THREE.RepeatWrapping; emi.anisotropy = tex.anisotropy; }
    const Mat = EST === 'lluvia' ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial;
    const mat = new Mat({ map: tex, ...(EST === 'lluvia' ? { specular: 0xaab8d8, shininess: 110 } : {}), polygonOffset: true, polygonOffsetFactor: -2 - off, polygonOffsetUnits: -2 - off, ...(emi ? { emissive: 0xffffff, emissiveMap: emi, emissiveIntensity: 0.5 } : {}) });
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  {
    const { tex, emi } = texturaCarretera(SELVA ? 'tierra' : circuito.superficie, NEON, AC, NIEVE, !CLASICO, DESIERTO);
    if (circuito.tema !== 'luna') cinta(circuito.pts, ANCHO, ANCHO + 1.6, (p) => p.s, tex, emi, 0, 0);   // en la Luna la pista es de polvo (escenas.js)
    for (const r of circuito.ramas) {
      const t2 = texturaCarretera(circuito.ciudad ? 'asphalt' : 'gravel', NEON, { a: 0xffb000, b: 0xffb000 }, NIEVE);
      const w = r.pts[0].w;
      cinta(r.pts, w, w + 1.3, (p) => p.dist, t2.tex, t2.emi, 0.01, -1);   // por debajo del asfalto principal: en la unión no tapa la carretera
    }
  }

  // ---------- paso elevado (circuito.cruce): pretiles, muros de la rampa, losa y pilares sobre la carretera de abajo ----------
  if (circuito.cruce) {
    const alto = circuito.pts.filter((p) => p.alto), A = Math.min(...circuito.pts.filter((p) => p.alto).map((p) => p.w || ANCHO)), H = circuito.ciudad ? 18 : 13, hueco = (p) => Math.abs(p.s - circuito.cruce.a) < H;
    const tiras = (color, f) => {   // f(p, lado) -> [desplazamiento lateral, y de abajo, y de arriba] o null
      const pos = [];
      for (const lado of [-1, 1]) for (let i = 0; i < alto.length - 1; i++) {
        const p = alto[i], q = alto[i + 1], a = f(p, lado), b = f(q, lado); if (!a || !b) continue;
        const v = (r, o, y) => [r.x + Math.cos(r.rumbo) * o, y, r.z - Math.sin(r.rumbo) * o];
        const p0 = v(p, a[0], a[1]), p1 = v(p, a[0], a[2]), q0 = v(q, b[0], b[1]), q1 = v(q, b[0], b[2]);
        pos.push(...p0, ...q0, ...p1, ...p1, ...q0, ...q1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
    };
    const chapa = (color, y0, y1, fuera) => tiras(color, (p, l) => [l * ((p.w || A) + fuera), p.y + y0, p.y + y1]);   // bionda: chapa ondulada
    chapa(0xe8edf2, 0.82, 0.98, 0.22); chapa(0x7f8a96, 0.70, 0.82, 0.36); chapa(0xd5dce3, 0.54, 0.70, 0.22); chapa(0x6d7884, 0.46, 0.54, 0.34);
    { const postes = [], brillos = []; let ult = -9;
      for (const p of alto) { if (p.s - ult < 3.9) continue; ult = p.s;
        for (const l of [-1, 1]) { const o = l * ((p.w || A) + 0.48), x = p.x + Math.cos(p.rumbo) * o, z = p.z - Math.sin(p.rumbo) * o;
          const g = new THREE.BoxGeometry(0.16, 1.12, 0.22); g.rotateY(p.rumbo); g.translate(x, p.y + 0.56, z); postes.push(g);
          const r = new THREE.BoxGeometry(0.2, 0.14, 0.12); r.rotateY(p.rumbo); r.translate(x, p.y + 1.17, z); brillos.push(r); } }
      if (postes.length) { scene.add(new THREE.Mesh(mergeGeometries(postes), new THREE.MeshLambertMaterial({ color: 0x7a4a2c }))); scene.add(new THREE.Mesh(mergeGeometries(brillos), new THREE.MeshBasicMaterial({ color: 0xffb21a }))); } }
    tiras(circuito.ciudad ? 0x454a5c : 0x9c4f34, (p, l) => [l * ((p.w || A) + 0.5), p.y - 0.8, p.y + 0.12]);                        // canto de la losa
    tiras(circuito.ciudad ? 0x2e3242 : 0xb5603f, (p, l) => (hueco(p) ? null : [l * ((p.w || A) + 0.5), Math.min(p.y - 0.8, circuito.alturaTerreno(p.x, p.z) - 0.5), p.y - 0.8]));   // muro de piedra de las rampas
    const losa = [], v = (r, o) => [r.x + Math.cos(r.rumbo) * o, r.y - 0.8, r.z - Math.sin(r.rumbo) * o];
    for (let i = 0; i < alto.length - 1; i++) { const p = alto[i], q = alto[i + 1]; if (hueco(p)) losa.push(...v(p, -(p.w || A) - 0.5), ...v(p, (p.w || A) + 0.5), ...v(q, -(q.w || A) - 0.5), ...v(q, -(q.w || A) - 0.5), ...v(p, (p.w || A) + 0.5), ...v(q, (q.w || A) + 0.5)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(losa, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: circuito.ciudad ? 0x1d202c : 0x6b382a, side: THREE.DoubleSide })));
    for (const s of [circuito.cruce.a - H - (H > 13 ? 1 : 0), circuito.cruce.a + H + (H > 13 ? 1 : 0)]) {   // dos estribos gruesos a los lados de la carretera de abajo
      const p = circuito.pts.find((q) => q.s >= s), h = p.y - circuito.alturaTerreno(p.x, p.z) + 0.4;
      const m = new THREE.Mesh(new THREE.BoxGeometry((circuito.ciudad ? p.w || A : A) * 2 + (circuito.ciudad ? 1.2 : 2.2), h, 1.8), new THREE.MeshLambertMaterial({ color: circuito.ciudad ? 0x3a3f52 : 0xc9744a })); m.position.set(p.x, p.y - 0.8 - h / 2 + 0.4, p.z); m.rotation.y = p.rumbo; m.castShadow = true; scene.add(m);
    }
  }

  // ---------- árboles ----------
  const pinoGeo = (() => {
    const piezas = [];
    const tronco = new THREE.CylinderGeometry(0.16, 0.24, 1.6, 6); tronco.translate(0, 0.8, 0); pintar(tronco, 0x5b4030); piezas.push(tronco);
    const colores = [pal.pino[0], pal.pino[1], pal.pino[2]];
    const niveles = [[2.1, 1.7, 1.5], [1.7, 1.45, 3.0], [1.2, 1.25, 4.4]];
    niveles.forEach(([r, h, y], i) => { const c = new THREE.ConeGeometry(r, h * 1.25, 7); c.translate(0, y, 0); pintar(c, colores[i % 3]); piezas.push(c); });
    return mergeGeometries(piezas.map(g => g.toNonIndexed()));
  })();
  const hojaGeo = (() => {
    const piezas = [];
    const tronco = new THREE.CylinderGeometry(0.2, 0.3, 2.2, 6); tronco.translate(0, 1.1, 0); pintar(tronco, 0x6a4a34); piezas.push(tronco);
    const copa = new THREE.IcosahedronGeometry(1.9, 0); copa.scale(1, 0.9, 1); copa.translate(0, 3.5, 0); pintar(copa, pal.hoja); piezas.push(copa);
    const copa2 = new THREE.IcosahedronGeometry(1.2, 0); copa2.translate(0.8, 4.5, 0.3); pintar(copa2, col(pal.hoja).offsetHSL(0, 0, 0.05).getHex()); piezas.push(copa2);
    return mergeGeometries(piezas.map(g => g.toNonIndexed()));
  })();
  const matArbol = new THREE.MeshLambertMaterial({ vertexColors: true });
  const enTierra = PLAYA ? circuito.arboles.filter(a => mar(a.x, a.z) < 0.1) : circuito.arboles;
  const pinos = enTierra.filter(a => a.r < 0.78), hojas = enTierra.filter(a => a.r >= 0.78);
  const q1 = VOLCAN ? geoQuemado(mergeGeometries, 3) : null, q2 = VOLCAN ? geoQuemado(mergeGeometries, 11) : null;
  const palmera = (alto, lado) => {
    const piezas = []; let x = 0;
    for (let i = 0; i < 6; i++) { const t = new THREE.CylinderGeometry(0.15, 0.2, alto / 6 + 0.06, 6); x = lado * Math.pow((i + 0.5) / 6, 2) * 1.1; t.rotateZ(-lado * i * 0.07); t.translate(x, alto * (i + 0.5) / 6, 0); pintar(t, i % 2 ? 0x9a6f45 : 0x86603b); piezas.push(t); }
    for (let h = 0; h < 8; h++) {
      const ang = h * 0.785 + (h % 2) * 0.25;
      for (let k = 0; k < 3; k++) { const c = new THREE.ConeGeometry(0.46 - k * 0.11, 1.25, 4); c.rotateZ(-Math.PI / 2); c.scale(1, 0.14, 1); c.rotateZ(0.42 - k * 0.55); c.translate(0.55 + k * 1.0, alto + 0.2 - k * k * 0.2, 0); c.rotateY(ang); c.translate(x, 0, 0); pintar(c, pal.pino[(h + k) % 3]); piezas.push(c); }
    }
    for (let k = 0; k < 3; k++) { const n = new THREE.IcosahedronGeometry(0.2, 0); n.translate(x + Math.cos(k * 2.1) * 0.24, alto - 0.12, Math.sin(k * 2.1) * 0.24); pintar(n, 0x7a5228); piezas.push(n); }
    return mergeGeometries(piezas.map(g => g.toNonIndexed()));
  };
  const instanciar = (geo, lista, escala) => {
    const m = new THREE.InstancedMesh(geo, matArbol, Math.max(1, lista.length));
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color();
    lista.forEach((a, i) => {
      qq.setFromEuler(new THREE.Euler(0, a.r * 40, 0)); const s = a.e * escala;
      e.set(s, s * (0.9 + (a.r * 7 % 1) * 0.5), s); pp.set(a.x, a.y - 0.2, a.z);
      mt.compose(pp, qq, e); m.setMatrixAt(i, mt);
      cc.setScalar(0.82 + ((a.r * 13) % 1) * 0.3); m.setColorAt(i, cc);
    });
    m.count = lista.length; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
    scene.add(m); return m;
  };
  // los árboles cercanos (a menos de ~150 m) usan una malla mucho más detallada; los lejanos la sencilla de siempre
  const nevado = !!pal.nieve;
  const pinoAlto = geoPinoAlto(pal.pino, nevado), hojaAlta = geoHojaAlta(pal.hoja);
  const pinoBajo = mergeGeometries([[1.8, 2.6, 1.9, 0], [1.2, 2.2, 4.1, 1]].map(([r, h, y, i]) => { const c = new THREE.ConeGeometry(r, h, 6); c.translate(0, y, 0); pintar(c, pal.pino[i]); return c.toNonIndexed(); }).concat([(() => { const t = new THREE.CylinderGeometry(0.2, 0.24, 1.2, 4); t.translate(0, 0.6, 0); pintar(t, 0x5b4030); return t.toNonIndexed(); })()]));
  const hojaBaja = mergeGeometries([(() => { const t = new THREE.CylinderGeometry(0.25, 0.3, 2.2, 4); t.translate(0, 1.1, 0); pintar(t, 0x6a4a34); return t.toNonIndexed(); })(), (() => { const c = new THREE.IcosahedronGeometry(2.1, 0); c.scale(1, 0.9, 1); c.translate(0, 3.7, 0); pintar(c, pal.hoja); return c; })()]);
  const sagu = DESIERTO ? geoSaguaro() : null, seco = DESIERTO ? geoArbolSeco(pal.hoja) : null;
  const p1 = PLAYA ? palmera(5.6, 1) : null, p2 = PLAYA ? palmera(3.9, -1) : null;
  const AS = SELVA ? arbolesSelva() : null;
  const juegos = SELVA ? [[AS.gigante.lejos, AS.gigante.cerca, AS.gigante.muyLejos, pinos, 0.95], [AS.palma.lejos, AS.palma.cerca, AS.palma.muyLejos, hojas, 1.0]] : VOLCAN ? [[q1, q1, q1, pinos, 1.0], [q2, q2, q2, hojas, 0.85]] : PLAYA ? [[p1, p1, p1, pinos, 1.0], [p2, p2, p2, hojas, 1.0]] : DESIERTO ? [[sagu, sagu, sagu, pinos, 1.0], [seco, seco, seco, hojas, 1.0]] : [[pinoGeo, pinoAlto, pinoBajo, pinos, 1.25], [hojaGeo, hojaAlta, hojaBaja, hojas, 1.1]];
  for (const [geoLejos, geoCerca, geoMuyLejos, lista, esc] of juegos) {
    if (DESIERTO || PLAYA || VOLCAN) { const mm = instanciar(geoCerca, lista, esc); mm.userData.lod = 'cerca'; continue; }
    const muyLejos = instanciar(geoMuyLejos, lista, esc); muyLejos.castShadow = false; muyLejos.userData.lod = 'lejano';
    const lejos = instanciar(geoLejos, lista, esc); lejos.castShadow = false; lejos.userData.lod = 'lejos';
    const cerca = instanciar(geoCerca, lista, esc); cerca.userData.lod = 'cerca';
  }

  // ---------- rocas ----------
  {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: DESIERTO ? 0xffffff : VOLCAN ? 0x4a3a40 : 0x8c877d, flatShading: true }), Math.max(1, circuito.rocas.length));
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color();
    circuito.rocas.forEach((r, i) => {
      if (PLAYA && mar(r.x, r.z) > 0.1) { m.setMatrixAt(i, mt.makeScale(0, 0, 0)); return; }
      qq.setFromEuler(new THREE.Euler(r.r * 0.3, r.r, r.r * 0.2));
      if (DESIERTO) e.set(r.e * 1.1, r.e * (1.1 + (r.r * 5 % 1) * 1.1), r.e * 1.0); else e.set(r.e * 1.3, r.e * 0.85, r.e * 1.1);
      pp.set(r.x, r.y + r.e * 0.25, r.z);
      mt.compose(pp, qq, e); m.setMatrixAt(i, mt);
      if (DESIERTO) cc.set([0xb8573a, 0xcf6f43, 0xa84a32, 0xdc8b55][Math.floor((r.r * 11 % 1) * 4)]).multiplyScalar(0.85 + (r.r % 1) * 0.3); else cc.setScalar(0.8 + (r.r % 1) * 0.35);
      m.setColorAt(i, cc);
    });
    m.count = circuito.rocas.length; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    scene.add(m);
  }

  // ---------- vegetación del suelo: hierba, arbustos, flores y piedras pequeñas (solo decoración, sin colisión) ----------
  {
    const rv = mulberry32(circuito.semilla * 17 + 3), mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color(), eu = new THREE.Euler();
    const hierba = [], arbustos = [], flores = [], piedras = [];
    const pts = circuito.pts, paso = Math.max(1, Math.round(2.6 / Math.max(0.5, (pts[Math.min(5, pts.length - 1)].s - pts[0].s) / Math.min(5, pts.length - 1))));
    const base1 = DESIERTO ? col(0xcfae62) : col(pal.a).lerp(col(pal.hoja), 0.35), base2 = DESIERTO ? col(0x9a7f42) : col(pal.b).lerp(col(pal.pino[0]), 0.3), minis = [];
    const colFlor = nevado ? [0xdff3ff, 0xbfe6ff] : EST === 'atardecer' ? [0xffd27a, 0xff9a5a, 0xffe9c0] : [0xffffff, 0xffe14d, 0xff7ab8, 0xb58bff, 0xff6a4d];
    for (let j = 2; j < pts.length - 2; j += paso) {
      const p = pts[j], rx = Math.cos(p.rumbo), rz = -Math.sin(p.rumbo);
      for (const lado of [-1, 1]) for (let o = ANCHO + 1.9; o < 46; o += 1.5 + o * 0.03) {
        const off = o + (rv() - 0.5) * 2.4, along = (rv() - 0.5) * 2.6;
        const px = p.x + rx * lado * off + Math.sin(p.rumbo) * along, pz = p.z + rz * lado * off + Math.cos(p.rumbo) * along;
        if (circuito.cercano(px, pz).d < ANCHO + 1.9) continue;
        if (PLAYA && (mar(px, pz) > 0.05 || enRio(px, pz).d < 3 || rv() < 0.6)) continue;
        const parche = circuito.noise(px / 15 + 3, pz / 15 + 8), bosque = circuito.noise(px / 90 + 11, pz / 90 + 5);
        const f = 1 - smooth(14, 46, off), y = circuito.alturaTerreno(px, pz);
        const ang = rv() * 6.2832;
        if (rv() < (0.35 + 0.9 * parche) * (0.25 + 0.75 * f) * (DESIERTO ? 0.22 : 1)) {
          const s = 1.0 + rv() * 0.9; hierba.push({ x: px, y, z: pz, s, a: ang, t: rv() });
          if (!DESIERTO && rv() < 0.05 + 0.1 * parche * f) flores.push({ x: px + (rv() - 0.5), y, z: pz + (rv() - 0.5), s: 0.8 + rv() * 0.7, a: ang, t: rv() });
        }
        if (rv() < 0.045 + 0.07 * bosque * f && off > ANCHO + 3.2) arbustos.push({ x: px, y, z: pz, s: 0.7 + rv() * 1.1, a: ang, t: rv() });
        if (DESIERTO && rv() < 0.012 * f && off > ANCHO + 3.5) minis.push({ x: px, y, z: pz, s: 0.3 + rv() * 0.4, a: ang, t: rv() });
        if (rv() < 0.05 * f) piedras.push({ x: px, y, z: pz, s: 0.12 + rv() * 0.38, a: ang, t: rv() });
      }
    }
    const poner = (geo, mat, lista, { sombra = false, lod = 'det', rDet = 110, celda = 36, altoMin = 0, escala = (a) => [a.s, a.s, a.s], color = (a) => 0.85 + a.t * 0.3, hue = null, tope = 40000 } = {}) => {
      if (!lista.length) return;
      if (lista.length > tope) lista.length = tope;
      const m = new THREE.InstancedMesh(geo, mat, lista.length);
      lista.forEach((a, i) => {
        const [sx, sy, sz] = escala(a); qq.setFromEuler(eu.set(0, a.a, 0)); e.set(sx, sy, sz); pp.set(a.x, a.y - 0.03, a.z); mt.compose(pp, qq, e); m.setMatrixAt(i, mt);
        if (hue) cc.copy(hue(a)); else cc.setScalar(color(a)); m.setColorAt(i, cc);
      });
      m.count = lista.length; m.castShadow = sombra; m.receiveShadow = false; m.frustumCulled = false; m.userData.lod = lod; m.userData.rDet = rDet; m.userData.celda = celda;
      scene.add(m);
    };
    if (VOLCAN || circuito.tema === 'luna') { hierba.length = flores.length = arbustos.length = 0; }
    if (CIUDAD) { arbustos.length = 0; if (!TEMA?.hierba) hierba.length = flores.length = 0; if (!TEMA?.piedras) piedras.length = 0; }
    if (SELVA) colFlor.splice(0, colFlor.length, 0xff3b6b, 0xffb11f, 0xfff04a, 0xc45cff, 0xffffff);
    const mHierba = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    poner(geoHierba(), mHierba, hierba, { rDet: 100, celda: 30, hue: (a) => cc.copy(base1).lerp(base2, a.t).multiplyScalar(0.85 + a.t * 0.5) });
    poner(geoFlor(), mHierba, flores, { rDet: 95, celda: 30, escala: (a) => [a.s, a.s, a.s], hue: (a) => cc.set(colFlor[Math.floor(a.t * colFlor.length) % colFlor.length]) });
    poner(geoArbusto(), new THREE.MeshLambertMaterial({ vertexColors: true }), arbustos, { sombra: false, rDet: 130, celda: 45, escala: (a) => [a.s * 1.0, a.s * 0.75, a.s * 1.0], hue: (a) => DESIERTO ? cc.set(0xbfa468).lerp(col(0x9c8a4e), a.t * 0.7).multiplyScalar(0.9 + a.t * 0.3) : cc.set(pal.pino[Math.floor(a.t * 3) % 3]).lerp(col(pal.hoja), 0.05 + (a.t > 0.7 ? 0.25 : 0.08)).multiplyScalar(1.3 + a.t * 0.4) });
    if (DESIERTO) poner(geoSaguaro(), new THREE.MeshLambertMaterial({ vertexColors: true }), minis, { sombra: false, rDet: 120, celda: 45, escala: (a) => [a.s, a.s, a.s] });
    poner(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), piedras, { rDet: 100, celda: 36, escala: (a) => [a.s * 1.3, a.s * 0.75, a.s], hue: (a) => cc.set(VOLCAN ? 0x3a2c32 : DESIERTO ? 0xa4573a : 0x8c877d).multiplyScalar(0.75 + a.t * 0.5) });
  }

  // ---------- banderas de curva ----------
  {
    const lista = circuito.ciudad ? [] : circuito.banderas;
    const poste = new THREE.CylinderGeometry(0.06, 0.06, 3.4, 5); poste.translate(0, 1.7, 0);
    const mp = new THREE.InstancedMesh(poste, new THREE.MeshLambertMaterial({ color: 0x2a2a2e }), Math.max(1, lista.length));
    const tela = new THREE.BoxGeometry(0.06, 1.5, 0.95); tela.translate(0, 2.4, 0.5);
    const mt2 = new THREE.InstancedMesh(tela, NEON ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, lista.length));
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(), cc = new THREE.Color();
    lista.forEach((b, i) => {
      qq.setFromEuler(new THREE.Euler(0, b.rumbo + Math.PI / 2 * 0, 0)); pp.set(b.x, b.y, b.z);
      mt.compose(pp, qq, e); mp.setMatrixAt(i, mt); mt2.setMatrixAt(i, mt);
      cc.set(NEON ? (b.color ? AC.b : AC.a) : (b.color ? 0x1c1c22 : 0xe8402a)); mt2.setColorAt(i, cc);
    });
    mp.count = mt2.count = lista.length; mp.castShadow = mt2.castShadow = true; mp.frustumCulled = mt2.frustumCulled = false;
    scene.add(mp, mt2);
  }

  // ---------- arcos de salida y meta ----------
  const arco = (s, texto, color, esc = 1) => {
    const pts = circuito.pts, idx = Math.max(0, Math.min(pts.length - 1, Math.round(s / circuito.paso) + 1));
    const p = pts[idx];
    const g = new THREE.Group();
    const posteG = new THREE.BoxGeometry(0.5, 6.4, 0.5);
    const mpost = new THREE.MeshLambertMaterial({ color: 0x25262c });
    const w = (p.w || ANCHO) + 1.8;   // en las pistas anchas los postes van fuera
    for (const lado of [-1, 1]) { const m = new THREE.Mesh(posteG, mpost); m.position.set(lado * w, 3.2, 0); m.castShadow = true; g.add(m); }
    const cartel = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.5, 1.6, 0.35), new THREE.MeshBasicMaterial({ map: texturaCartel(texto, color) }));
    cartel.position.set(0, 6.4, 0); cartel.castShadow = true; g.add(cartel);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.rumbo; g.scale.set(1, esc, 1);
    scene.add(g);
  };
  // (los atajos no llevan pancarta: se descubren; en el puerto sí, con un arco naranja al inicio y flechas)
  if (circuito.puerto || circuito.ciudad) for (const r of circuito.ramas) {
    const p = r.pts[Math.min(circuito.tema ? 13 : 5, r.pts.length - 1)], g = new THREE.Group(), w = (p.w || 6.8) + 0.6, mpost = new THREE.MeshLambertMaterial({ color: 0x25262c });
    for (const lado of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.0, 0.5), mpost); m.position.set(lado * w, 3.0, 0); m.castShadow = true; g.add(m); }
    const cartel = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.5, 1.9, 0.35), new THREE.MeshBasicMaterial({ map: texturaCartel('SHORTCUT  \u27A4', '#ff7a00') })); cartel.position.set(0, 6.0, 0); cartel.castShadow = true; g.add(cartel);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.rumbo; scene.add(g);
    // dos carteles de flecha en la carretera principal, antes de la entrada
    const pm = circuito.pts[Math.max(2, Math.round(r.sA / circuito.paso) - 14)], pn = r.pts[Math.min(10, r.pts.length - 1)];
    const lado = ((pn.x - pm.x) * Math.cos(pm.rumbo) - (pn.z - pm.z) * Math.sin(pm.rumbo)) >= 0 ? 1 : -1;
    const gg = new THREE.Group(), tb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 0.25), new THREE.MeshBasicMaterial({ map: texturaCartel(lado > 0 ? 'SHORTCUT \u27A4' : '\u2B05 SHORTCUT', '#ff7a00') })); tb.position.y = 3.2; gg.add(tb);
    for (const dx of [-1.6, 1.6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.2, 0.2), mpost); m.position.set(dx, 1.6, 0); gg.add(m); }
    gg.position.set(pm.x + Math.cos(pm.rumbo) * lado * (Math.max(ANCHO, pm.w || 0) + 3.6), pm.y, pm.z - Math.sin(pm.rumbo) * lado * (Math.max(ANCHO, pm.w || 0) + 3.6)); gg.rotation.y = pm.rumbo; scene.add(gg);
  }
  circuito.checks.forEach((s, i) => arco(s, 'CHECKPOINT ' + (i + 1), '#e08a00', circuito.tema ? 1.08 : 0.72));
  if (!circuito.ciudad) arco(16, 'START', NEON ? '#' + AC.a.toString(16).padStart(6, '0') : '#ff5a1f');
  if (!circuito.ciudad) { const p = circuito.pts[Math.max(0, Math.round(16 / circuito.paso) + 1)], g = new THREE.Group();   // la dirección del juego encima de la salida: se lee en cada grabación
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 110; const x = cv.getContext('2d');
    x.fillStyle = '#14101a'; x.fillRect(0, 0, 1024, 110); x.fillStyle = '#ffd23a'; x.font = 'italic 900 70px Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(URL_JUEGO.replace('https://', '').toUpperCase(), 512, 58, 980);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const ancho = (ANCHO + 1.8) * 2 + 0.5, m = new THREE.Mesh(new THREE.BoxGeometry(ancho, ancho * 110 / 1024, 0.3), new THREE.MeshBasicMaterial({ map: tx }));
    m.position.y = 7.2 + ancho * 55 / 1024; g.add(m); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rumbo; scene.add(g); }
  if (!circuito.ciudad) arco(circuito.largo, 'FINISH', NEON ? '#' + AC.b.toString(16).padStart(6, '0') : '#1f1f24');

  // ---------- guardarraíl del puerto de montaña (estilo.barreras): banda rojiblanca a ambos lados con postes; la colisión son círculos en track.js ----------
  if (circuito.barreraLineas && circuito.barreraLineas.some((l) => l.length > 1)) {
    const pos = [], colr = [], idx = [], postes = []; let v = 0;
    const H0 = 0.4, H1 = 1.0;
    for (const linea of circuito.barreraLineas) {
      for (let i = 0; i < linea.length - 1; i++) {
        const a = linea[i], b = linea[i + 1]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 5) continue;
        const c = Math.floor(i / 4) % 2 ? [0.86, 0.13, 0.1] : [0.94, 0.94, 0.96];
        pos.push(a[0], a[1] + H0, a[2], a[0], a[1] + H1, a[2], b[0], b[1] + H0, b[2], b[0], b[1] + H1, b[2]);
        for (let q = 0; q < 4; q++) colr.push(...c);
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4;
        if (i % 2 === 0) postes.push(a);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    const banda = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); banda.frustumCulled = false; banda.castShadow = true; scene.add(banda);
    const pg = new THREE.BoxGeometry(0.16, 1.15, 0.16); pg.translate(0, 0.575 - 0.05, 0);
    const mp = new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ color: 0x3a3d45 }), Math.max(1, postes.length)), mt = new THREE.Matrix4();
    postes.forEach((p, i) => { mt.makeTranslation(p[0], p[1], p[2]); mp.setMatrixAt(i, mt); }); mp.count = postes.length; mp.frustumCulled = false; mp.castShadow = true; scene.add(mp);
  }

  // ---------- ambiente de rally: chevrones, neumáticos, público y vallas ----------
  if (!NEON && !circuito.tema) {
    const pts = circuito.pts, N = circuito.N;
    const rr = mulberry32(circuito.semilla * 17 + 3);
    const lado = (p, k) => (k > 0 ? -1 : 1);                  // exterior de la curva
    const sitio = (p, d, sg) => { const rx = Math.cos(p.rumbo) * sg, rz = -Math.sin(p.rumbo) * sg; const x = p.x + rx * d, z = p.z + rz * d; return { x, z, y: circuito.alturaTerreno(x, z), rx, rz }; };
    // chevrones amarillos en las curvas cerradas
    {
      const tex = (izq) => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const g = cv.getContext('2d');
        g.fillStyle = '#ffcf1f'; g.fillRect(0, 0, 128, 96); g.strokeStyle = '#15151a'; g.lineWidth = 7; g.strokeRect(4, 4, 120, 88);
        g.strokeStyle = '#15151a'; g.lineWidth = 15; g.lineJoin = 'miter'; g.beginPath(); const a = izq ? 1 : 0; g.moveTo(a ? 86 : 42, 18); g.lineTo(a ? 38 : 90, 48); g.lineTo(a ? 86 : 42, 78); g.stroke();
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
      const geo = new THREE.PlaneGeometry(1.9, 1.4);
      const mats = [new THREE.MeshLambertMaterial({ map: tex(false), side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ map: tex(true), side: THREE.DoubleSide })];
      const postG = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5); postG.translate(0, 0.8, 0);
      const lista = [[], []]; let ult = -99;
      for (let i = 4; i < N - 4; i += 2) {
        const p = pts[i]; if (enBarranco(p.s) || Math.abs(p.k) < 1 / 46 || p.s - ult < 9 || (circuito.puerto && circuito.enRama(p.x, p.z, 22))) continue;
        ult = p.s; lista[p.k > 0 ? 1 : 0].push({ p, sg: lado(p, p.k) });
      }
      lista.forEach((l, idx) => {
        const m = new THREE.InstancedMesh(geo, mats[idx], Math.max(1, l.length)), mp = new THREE.InstancedMesh(postG, new THREE.MeshLambertMaterial({ color: 0x23242a }), Math.max(1, l.length));
        const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(), eu = new THREE.Euler();
        l.forEach((o, i) => { const s = sitio(o.p, ANCHO + 3.2, o.sg); eu.set(0, o.p.rumbo + Math.PI + (idx ? 0.3 : -0.3) * o.sg * -1, 0); q.setFromEuler(eu);
          pp.set(s.x, s.y + 1.55, s.z); mt.compose(pp, q, sc); m.setMatrixAt(i, mt);
          pp.set(s.x, s.y, s.z); mt.compose(pp, q, sc); mp.setMatrixAt(i, mt); });
        m.count = mp.count = l.length; m.frustumCulled = mp.frustumCulled = false; m.castShadow = true; scene.add(m, mp);
      });
    }
    // pilas de neumáticos rojiblancos en el exterior de las curvas
    {
      const piezas = [];
      for (let k = 0; k < 3; k++) { const c = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 10); c.translate(k % 2 ? 0.08 : 0, 0.2 + k * 0.38, 0); pintar(c, k === 1 ? 0xf2f2f2 : 0xd0302a); piezas.push(c.toNonIndexed()); }
      const geo = mergeGeometries(piezas);
      const lista = [];
      for (let i = 4; i < N - 4; i += 3) { const p = pts[i]; if (!enBarranco(p.s) && Math.abs(p.k) > 1 / 60 && rr() < 0.55 && !(circuito.barreraLineas && circuito.barreraLineas.length) && !(circuito.puerto && circuito.enRama(p.x, p.z, 22))) lista.push({ p, sg: lado(p, p.k) }); }
      const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, lista.length));
      const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3();
      lista.forEach((o, i) => { const s = sitio(o.p, ANCHO + 1.9 + rr() * 0.4, o.sg); pp.set(s.x, s.y - 0.05, s.z); mt.compose(pp, q, sc); m.setMatrixAt(i, mt); });
      m.count = lista.length; m.castShadow = true; m.frustumCulled = false; scene.add(m);
    }
    // aficionados
    {
      const cuerpo = new THREE.BoxGeometry(0.42, 0.75, 0.26); cuerpo.translate(0, 0.78, 0);
      const cab = new THREE.IcosahedronGeometry(0.17, 0); cab.translate(0, 1.38, 0);
      const brazo = new THREE.BoxGeometry(0.1, 0.5, 0.1); brazo.rotateZ(0.5); brazo.translate(0.3, 1.25, 0);
      const pierna = new THREE.BoxGeometry(0.34, 0.5, 0.22); pierna.translate(0, 0.28, 0);
      const pie = [cuerpo, cab, brazo, pierna]; pintar(cuerpo, 0xffffff); pintar(cab, 0xe8b894); pintar(brazo, 0xe8b894); pintar(pierna, 0x2b3347);
      const geo = mergeGeometries(pie.map(g => g.toNonIndexed()));
      const grupos = [];
      const ponerGrupo = (p, sg, n) => { for (let k = 0; k < n; k++) grupos.push({ p, sg, d: ANCHO + 4.5 + rr() * 3.5, off: (rr() - 0.5) * 7, r: rr() }); };
      for (let i = 6; i < N - 6; i += 2) { const p = pts[i]; if (!enBarranco(p.s) && Math.abs(p.k) > 1 / 90 && rr() < 0.05 && !(circuito.puerto && circuito.enRama(p.x, p.z, 26))) ponerGrupo(p, lado(p, p.k), 4 + Math.floor(rr() * 5)); }
      for (const s of [16, ...circuito.checks, circuito.largo - 8]) { const p = pts[Math.round(s / circuito.paso) + 1]; if (!(circuito.puente && s > circuito.puente.a - 12 && s < circuito.puente.b + 12)) { ponerGrupo(p, 1, 7); ponerGrupo(p, -1, 6); } }
      const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, grupos.length));
      const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color(), eu = new THREE.Euler();
      const ropa = [0xe63946, 0x1d8fe0, 0xffc233, 0x2ec27e, 0xff7a1a, 0xf2f2f2, 0x8b5cf6];
      grupos.forEach((o, i) => { const along = Math.sin(o.p.rumbo), alongz = Math.cos(o.p.rumbo); const s = sitio(o.p, o.d, o.sg);
        const x = s.x + along * o.off, z = s.z + alongz * o.off, y = circuito.alturaTerreno(x, z);
        eu.set(0, o.p.rumbo + (o.sg > 0 ? -1 : 1) * Math.PI / 2 + (o.r - 0.5) * 0.6, 0); q.setFromEuler(eu); const e = 1.15 + o.r * 0.25; sc.set(e, e, e);
        pp.set(x, y, z); mt.compose(pp, q, sc); m.setMatrixAt(i, mt); cc.set(ropa[Math.floor(o.r * 97) % ropa.length]); m.setColorAt(i, cc); });
      m.count = grupos.length; m.frustumCulled = false; m.castShadow = true; scene.add(m);
    }
    // vallas publicitarias en las rectas
    {
      const textos = [['DAILY STAGE', '#e8431f'], ['NEW MAP EVERY DAY', '#1f6fe8'], ['DRIFT · BOOST · REPEAT', '#16161a'], ['ONE ROAD · ONE CLOCK', '#0e9f6e']];
      const mats = textos.map(([t, c]) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
        g.fillStyle = c; g.fillRect(0, 0, 512, 128); g.fillStyle = 'rgba(255,255,255,.18)'; for (let x = -128; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 40, 128); g.lineTo(x + 104, 0); g.lineTo(x + 64, 0); g.fill(); }
        g.fillStyle = '#fff'; g.font = 'italic 900 52px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 68, 470);
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
        const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide }); });
      const tabla = new THREE.PlaneGeometry(6.4, 1.6), pat = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 5); pat.translate(0, 0.6, 0);
      const mpost = new THREE.MeshLambertMaterial({ color: 0x23242a });
      let ult = -999, n = 0;
      for (let i = 10; i < N - 10; i += 2) {
        const p = pts[i]; if (enBarranco(p.s) || p.s - ult < 85 || p.s < 60 || Math.abs(p.k) > 1 / 130) continue;
        let aislado = true; for (let j = -10; j <= 10; j += 5) if (pts[Math.max(0, Math.min(N - 1, i + j))] && Math.abs(pts[Math.max(0, Math.min(N - 1, i + j))].k) > 1 / 80) aislado = false;
        if (!aislado) continue; ult = p.s;
        const sg = (n % 2) ? -1 : 1, s = sitio(p, ANCHO + 5.2, sg), g = new THREE.Group();
        const t = new THREE.Mesh(tabla, mats[n % mats.length]); t.position.y = 1.7; t.castShadow = true; g.add(t);
        for (const dx of [-2.6, 2.6]) { const q = new THREE.Mesh(pat, mpost); q.position.set(dx, 0, 0); g.add(q); }
        g.position.set(s.x, s.y, s.z); g.rotation.y = p.rumbo + (sg > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(g); n++;
      }
    }
  }

  // postes de neón a los dos lados de la carretera
  if (NEON) {
    const paso = 9, n = Math.floor((circuito.N - 2) / paso) * 2;
    const geo = new THREE.BoxGeometry(0.16, 1, 0.16), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, n));
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color(); let k = 0;
    for (let i = 3; i < circuito.N - 2; i += paso) {
      const p = circuito.pts[i], rx = Math.cos(p.rumbo), rz = -Math.sin(p.rumbo);
      for (const lado of [-1, 1]) {
        const o = Math.max(ANCHO, p.w || 0) + 2.6, x = p.x + rx * lado * o, z = p.z + rz * lado * o;
        if (circuito.ciudad && (p.alto > 0.8 || circuito.todos.some((q) => Math.abs(q.y - p.y) + Math.abs((q.s ?? 1e9) - p.s) > 0 && (q.s === undefined || Math.abs(q.s - p.s) > 40) && (q.x - x) ** 2 + (q.z - z) ** 2 < ((q.w || ANCHO) + 1) ** 2))) continue;   // ningún poste dentro de un callejón ni de otra calle (tampoco los de arriba del puente)
        e.set(1, 1.15, 1); pp.set(x, circuito.alturaTerreno(x, z) + 0.5, z); mt.compose(pp, qq, e); m.setMatrixAt(k, mt);
        cc.set(lado < 0 ? AC.a : AC.b); m.setColorAt(k, cc); k++;
      }
    }
    m.count = k; m.frustumCulled = false; scene.add(m);
  }

  // línea de salida / meta en el suelo (damero)
  const linea = (s) => {
    const pts = circuito.pts, p = pts[Math.round(s / circuito.paso) + 1];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(ANCHO, p.w || 0) * 2, circuito.ciudad ? 4.2 : 1.4), new THREE.MeshBasicMaterial({ map: texturaDamero(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = p.rumbo; m.position.set(p.x, p.y + 0.15, p.z); scene.add(m);
  };
  linea(0); linea(circuito.largo);

  // ---------- zona de llegada: gradas con público, vallas, banderas y un podio ----------
  if (!circuito.ciudad) {
    const pts = circuito.pts, F = pts[Math.min(pts.length - 1, Math.round(circuito.largo / circuito.paso) + 1)];
    const fx = Math.sin(F.rumbo), fz = Math.cos(F.rumbo), rx = Math.cos(F.rumbo), rz = -Math.sin(F.rumbo);
    const en = (a, l) => ({ x: F.x + fx * a + rx * l, z: F.z + fz * a + rz * l });     // a = metros hacia delante de la meta, l = metros a la derecha
    const rr = mulberry32(circuito.semilla * 31 + 7);
    const AF = Math.max(ANCHO, F.w || 0);
    const altoMax = (a0, a1, l0, l1) => { let h = -1e9, mn = 1e9; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const q = en(a0 + (a1 - a0) * i / 4, l0 + (l1 - l0) * j / 4), y = circuito.alturaTerreno(q.x, q.z); h = Math.max(h, y); mn = Math.min(mn, y); } return { h, mn }; };
    const bloque = (a0, a1, l0, l1, yArriba, yAbajo, mat) => {   // caja alineada con la carretera
      const g = new THREE.BoxGeometry(Math.abs(l1 - l0), yArriba - yAbajo, Math.abs(a1 - a0)), m = new THREE.Mesh(g, mat), c = en((a0 + a1) / 2, (l0 + l1) / 2);
      m.position.set(c.x, (yArriba + yAbajo) / 2, c.z); m.rotation.y = F.rumbo; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };
    const mHormigon = new THREE.MeshLambertMaterial({ color: NEON ? 0x2b2f3d : 0x9a9488 }), mMetal = new THREE.MeshLambertMaterial({ color: 0x3a3e48 });
    const mVallaR = new THREE.MeshLambertMaterial({ color: 0xe23a2e }), mVallaB = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
    // aficionado con los brazos en alto
    const cuerpo = new THREE.BoxGeometry(0.42, 0.7, 0.26); cuerpo.translate(0, 0.7, 0); pintar(cuerpo, 0xffffff);
    const cab = new THREE.IcosahedronGeometry(0.17, 0); cab.translate(0, 1.3, 0); pintar(cab, 0xe8b894);
    const brazoI = new THREE.BoxGeometry(0.1, 0.5, 0.1); brazoI.rotateZ(0.35); brazoI.translate(-0.3, 1.2, 0); pintar(brazoI, 0xe8b894);
    const brazoD = new THREE.BoxGeometry(0.1, 0.5, 0.1); brazoD.rotateZ(-0.35); brazoD.translate(0.3, 1.2, 0); pintar(brazoD, 0xe8b894);
    const pierna = new THREE.BoxGeometry(0.34, 0.45, 0.22); pierna.translate(0, 0.22, 0); pintar(pierna, 0x2b3347);
    const geoPersona = mergeGeometries([cuerpo, cab, brazoI, brazoD, pierna].map((g) => g.toNonIndexed()));
    const ropa = [0xe63946, 0x1d8fe0, 0xffc233, 0x2ec27e, 0xff7a1a, 0xf2f2f2, 0x8b5cf6, 0xff6fa5];
    const gente = [];   // { x, y, z, rumbo, r, e }
    const A0 = -20, A1 = 22, TIERS = 4, FONDO = 1.7, ALTO = 0.9, L0 = AF + 8;
    for (const sg of [1, -1]) {
      const lA = L0 * sg, lB = (L0 + TIERS * FONDO + 0.6) * sg, { h, mn } = altoMax(A0, A1, Math.min(lA, lB), Math.max(lA, lB));
      const y0 = Math.max(h, F.y) + 0.15;
      for (let k = 0; k < TIERS; k++) {   // gradas escalonadas con su zócalo hasta el terreno
        const l0 = (L0 + k * FONDO) * sg, l1 = (L0 + (k + 1) * FONDO + (k === TIERS - 1 ? 0.6 : 0)) * sg;
        bloque(A0, A1, l0, l1, y0 + (k + 1) * ALTO, mn - 1.2, mHormigon);
        const yTop = y0 + (k + 1) * ALTO;
        for (let a = A0 + 0.8; a < A1 - 0.5; a += 0.95) { if (rr() < 0.1) continue;
          const lat = (L0 + k * FONDO + FONDO * 0.5 + (rr() - 0.5) * 0.3) * sg, q = en(a + (rr() - 0.5) * 0.3, lat);
          gente.push({ x: q.x, y: yTop, z: q.z, rumbo: F.rumbo - sg * Math.PI / 2 + (rr() - 0.5) * 0.5, r: rr(), e: 1.05 + rr() * 0.2 }); }
      }
      // techo ligero de la grada y vallas del borde de la carretera
      bloque(A0, A1, (L0 + 1.2) * sg, (L0 + TIERS * FONDO + 0.6) * sg, y0 + TIERS * ALTO + 3.6, y0 + TIERS * ALTO + 3.45, mMetal);
      for (const lx of [(L0 + 1.2) * sg, (L0 + TIERS * FONDO + 0.5) * sg]) for (const a of [A0 + 0.4, (A0 + A1) / 2, A1 - 0.4]) bloque(a - 0.15, a + 0.15, lx - 0.15, lx + 0.15, y0 + TIERS * ALTO + 3.6, y0 + 1, mMetal);
      for (let a = A0; a < A1; a += 2) { const lat = (AF + 2.2) * sg, q = en(a + 1, lat), y = circuito.alturaTerreno(q.x, q.z);   // valla roja y blanca
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 1.9), ((a / 2) | 0) % 2 ? mVallaR : mVallaB); m.position.set(q.x, y + 0.45, q.z); m.rotation.y = F.rumbo; m.castShadow = true; scene.add(m); }
    }
    // banderas de colores a ambos lados de la línea
    {
      const cols = [0xe63946, 0xffc233, 0x1d8fe0, 0x2ec27e, 0xff7a1a, 0xf2f2f2];
      const mastil = new THREE.CylinderGeometry(0.05, 0.05, 6, 5); mastil.translate(0, 3, 0);
      const flameo = new THREE.PlaneGeometry(1.6, 0.9); flameo.translate(0.8, 5.4, 0);
      let i = 0;
      for (const sg of [1, -1]) for (let a = -16; a <= 18; a += 6) { const q = en(a, (AF + 3.2) * sg), y = circuito.alturaTerreno(q.x, q.z);
        const m = new THREE.Mesh(mastil, mMetal); m.position.set(q.x, y, q.z); scene.add(m);
        const f = new THREE.Mesh(flameo, new THREE.MeshLambertMaterial({ color: cols[i++ % cols.length], side: THREE.DoubleSide })); f.position.set(q.x, y, q.z); f.rotation.y = F.rumbo + (sg > 0 ? 0 : Math.PI); f.castShadow = true; scene.add(f); }
    }
    // podio de tres escalones con ganadores, a la derecha, pasada la meta
    {
      const aP = 9, lP = AF + 6.5 + 0 + 0, { h, mn } = altoMax(aP - 5, aP + 5, lP - 5.5, lP + 5.5), y0 = Math.max(h, F.y) + 0.2;
      const mazo = (txt, fondo, col) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, 128, 128);
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 0, 128, 10); g.fillStyle = col; g.font = 'italic 900 92px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t }); };
      const metal = (c) => new THREE.MeshLambertMaterial({ color: c });
      // plataforma general
      bloque(aP - 4.5, aP + 4.5, lP - 5, lP + 5, y0, mn - 1.2, mHormigon);
      const lados = [[-3, 1.15, '2', '#b9c0cc', '#26303d'], [0, 1.6, '1', '#f2c230', '#4a3200'], [3, 0.8, '3', '#c9833f', '#3a1f08']];   // [lateral, alto, número, color, tinta]
      lados.forEach(([dl, alto, n, fondo, tinta], i) => {
        const caras = mazo(n, fondo, tinta), tapa = metal(new THREE.Color(fondo));
        const g = new THREE.BoxGeometry(2.4, alto, 2.4), m = new THREE.Mesh(g, [tapa, tapa, tapa, tapa, caras, tapa]);   // la cara +z (hacia delante) lleva el número… la giramos hacia la carretera
        const c = en(aP, lP + dl); m.position.set(c.x, y0 + alto / 2, c.z); m.rotation.y = F.rumbo - Math.PI / 2; m.castShadow = true; scene.add(m);   // el número mira a la carretera (izquierda)
        // ganador con los brazos en alto
        gente.push({ x: c.x, y: y0 + alto, z: c.z, rumbo: F.rumbo - Math.PI / 2, r: [0.12, 0.55, 0.8][i], e: 1.25 });
      });
      // trofeo dorado delante del primero
      { const c = en(aP, lP), copa = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.5, 10), metal(0xffd23a)); copa.position.set(c.x - rx * 1.6 * -1 + 0, y0 + 0.25, c.z); scene.add(copa);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), metal(0x2b2f3d)); base.position.set(copa.position.x, y0 - 0.0, copa.position.z); scene.add(base); copa.position.y = y0 + 0.5; }
      // pancarta de fondo
      { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#16161a'; g.fillRect(0, 0, 512, 128);
        g.fillStyle = '#ff5a1f'; g.fillRect(0, 0, 512, 12); g.fillRect(0, 116, 512, 12); g.fillStyle = '#fff'; g.font = 'italic 900 64px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PODIUM', 256, 68);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        const c = en(aP, lP + 4.3), p = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); p.position.set(c.x, y0 + 3.4, c.z); p.rotation.y = F.rumbo - Math.PI / 2; scene.add(p);
        for (const dz of [-4.2, 4.2]) { const q = en(aP + dz, lP + 4.3), m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.6, 0.2), mMetal); m.position.set(q.x, y0 + 2.3, q.z); scene.add(m); } }
    }
    // todos los aficionados en una sola malla instanciada
    {
      const m = new THREE.InstancedMesh(geoPersona, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, gente.length));
      const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), cc = new THREE.Color(), eu = new THREE.Euler();
      gente.forEach((o, i) => { eu.set(0, o.rumbo, 0); q.setFromEuler(eu); sc.set(o.e, o.e, o.e); pp.set(o.x, o.y, o.z); mt.compose(pp, q, sc); m.setMatrixAt(i, mt); cc.set(ropa[Math.floor(o.r * 97) % ropa.length]); m.setColorAt(i, cc); });
      m.count = gente.length; m.frustumCulled = false; m.castShadow = true; scene.add(m);
    }
  }


  if (EST === 'lluvia') {   // farolas de sodio a un lado de la carretera
    const paso = 14, n = Math.floor((circuito.N - 2) / paso);
    const mp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 7, 5), new THREE.MeshLambertMaterial({ color: 0x1a1c22 }), n);
    const ml = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: 0xffb35a }), n);
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(); let k = 0;
    for (let i = 5; i < circuito.N - 2; i += paso) {
      const p = circuito.pts[i], rx = Math.cos(p.rumbo), rz = -Math.sin(p.rumbo), lado = (k % 2) ? -1 : 1;
      const x = p.x + rx * lado * (ANCHO + 3.2), z = p.z + rz * lado * (ANCHO + 3.2), y = circuito.alturaTerreno(x, z);
      pp.set(x, y + 3.5, z); mt.compose(pp, qq, e); mp.setMatrixAt(k, mt);
      pp.set(x - rx * lado * 0.6, y + 7, z - rz * lado * 0.6); mt.compose(pp, qq, e); ml.setMatrixAt(k, mt); k++;
    }
    mp.count = ml.count = k; mp.frustumCulled = ml.frustumCulled = false; scene.add(mp, ml);
  }
  if (EST === 'comic') {    // sombreado de dibujos animados: tres tonos
    const gm = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
    scene.traverse((o) => {
      const m = o.material; if (!m || !m.isMeshLambertMaterial) return;
      const t = new THREE.MeshToonMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, gradientMap: gm, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
      o.material = t;
    });
  }
  const animarVolcan = VOLCAN ? decorarVolcan(scene, circuito, uLava) : null;
  if (circuito.navidad) decorarNavidad(scene, circuito);
  const animarCanon = circuito.canon ? decorarCanon(scene, circuito) : null;
  const animarSelva = SELVA ? decorarSelva(scene, circuito) : null;
  const animarCiudad = CIUDAD ? decorarCiudad(scene, circuito) : null;
  const animarFlechas = circuito.turbos ? ponerFlechas(scene, circuito) : null;
  const animarEscena = decorarEscena(scene, circuito);
  const trozos = trocear(scene);
  const cajas = circuito.regalos ? crearRegalos(scene, circuito) : null, trineos = circuito.navidad ? volarTrineos(scene, circuito) : null;
  const animarAgua = circuito.playa ? (t) => { uAgua.t.value = t; uMar.t.value = uAguaRio.t.value = t; } : animarVolcan ? (t) => { uLava.t.value = t; animarVolcan(t); } : animarCanon || animarSelva || animarCiudad;
  const animarRegalos = cajas || trineos ? (t, cogidos) => { if (cajas) cajas(t, cogidos); if (trineos) trineos(t); } : null;   // después de trocear: se muestran y ocultan uno a uno
  const animarTodo = animarFlechas || animarEscena ? (t) => { if (animarAgua) animarAgua(t); if (animarFlechas) animarFlechas(t); if (animarEscena) animarEscena(t); } : animarAgua;
  return { scene, sol, dirSol, pal, cielo, AC, NOCHE, NEON, EST, trozos, animarRegalos, animarAgua: animarTodo };
}

function pintar(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// detalle del asfalto y la tierra: piedrecitas, goma en las rodadas, parches y arena que invade el borde (solo cambia el dibujo de la textura)
function detallarFirme(g, W, H, asfalto, noche, desierto) {
  const rr = mulberry32(4242), envuelto = (y, h, fn) => { fn(y); if (y + h > H) fn(y - H); };
  for (let i = 0; i < 16; i++) { const x = W * (0.14 + rr() * 0.62), y = rr() * H, w = 14 + rr() * 40, h = 12 + rr() * 46; g.fillStyle = rr() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.03)'; envuelto(y, h, (yy) => g.fillRect(x, yy, w, h)); }
  const n = asfalto ? 3200 : 2000;
  for (let i = 0; i < n; i++) { const x = W * 0.12 + rr() * W * 0.76, y = rr() * H, t = 0.7 + rr() * 0.8, claro = rr() < 0.45; g.fillStyle = claro ? (noche ? 'rgba(190,196,220,0.16)' : asfalto ? 'rgba(200,200,196,0.13)' : 'rgba(235,208,160,0.28)') : 'rgba(0,0,0,0.18)'; g.fillRect(x, y, t, t); }
  for (const c of [0.27, 0.39, 0.61, 0.73]) { const gr = g.createLinearGradient(W * c - 11, 0, W * c + 11, 0); gr.addColorStop(0, 'rgba(8,6,6,0)'); gr.addColorStop(0.5, asfalto ? 'rgba(8,6,6,0.24)' : 'rgba(60,40,24,0.32)'); gr.addColorStop(1, 'rgba(8,6,6,0)'); g.fillStyle = gr; g.fillRect(W * c - 11, 0, 22, H); }
  const arena = noche ? '70,58,48' : desierto ? '196,128,78' : '150,126,92';
  for (const lado of [0, 1]) for (let i = 0; i < 200; i++) { const d = rr() * rr() * W * 0.085, x = lado ? W * 0.9 - d : W * 0.1 + d, y = rr() * H, t = 0.8 + rr() * 2.4; g.fillStyle = `rgba(${arena},${0.3 + rr() * 0.35})`; g.beginPath(); g.arc(x, y, t * 0.7, 0, 6.2832); g.fill(); }
}
function texturaCarretera(sup, noche, AC, nieve = false, detalle = false, desierto = false) {
  const W = 256, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const asfalto = sup === 'asphalt';
  const hx = (n) => '#' + n.toString(16).padStart(6, '0');
  if (noche) g.fillStyle = asfalto ? '#1c1e26' : '#3a3228'; else g.fillStyle = asfalto ? '#3a3d42' : '#a58b63';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const v = (noche ? 22 : 40) + Math.random() * (noche ? 30 : 40);
    g.fillStyle = asfalto || noche ? `rgba(${v},${v},${v + 6},0.35)` : `rgba(${v * 3},${v * 2.4},${v * 1.6},0.4)`;
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  g.fillStyle = noche ? 'rgba(40,34,30,1)' : 'rgba(116,98,70,1)'; g.fillRect(0, 0, W * 0.12, H); g.fillRect(W * 0.88, 0, W * 0.12, H);
  if (nieve) {   // manto de nieve casi completo: solo asoman el asfalto o la tierra en las rodadas y en algún claro
    g.fillStyle = noche ? 'rgba(150,166,192,0.93)' : 'rgba(243,247,252,0.93)'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { g.fillStyle = noche ? 'rgba(120,136,164,0.35)' : 'rgba(214,226,240,0.5)'; g.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 5, 2 + Math.random() * 3); }
    g.fillStyle = asfalto ? 'rgba(52,56,64,0.5)' : 'rgba(110,92,70,0.45)'; g.fillRect(W * 0.31, 0, 20, H); g.fillRect(W * 0.6, 0, 20, H);
    for (let i = 0; i < 26; i++) { g.fillStyle = asfalto ? 'rgba(52,56,64,0.28)' : 'rgba(110,92,70,0.28)'; g.fillRect(W * (0.2 + Math.random() * 0.6), Math.random() * H, 8 + Math.random() * 18, 4 + Math.random() * 10); }
    g.globalAlpha = 0.55;
  }
  if (detalle && desierto) { g.fillStyle = noche ? 'rgba(70,44,34,1)' : 'rgba(146,96,64,1)'; g.fillRect(0, 0, W * 0.1, H); g.fillRect(W * 0.9, 0, W * 0.1, H); }
  if (detalle && !nieve) detallarFirme(g, W, H, asfalto, noche, desierto);
  let emi = null;
  if (noche) {
    const ce = document.createElement('canvas'); ce.width = W; ce.height = H; const e = ce.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    // bordes de neón (izquierdo y derecho de colores distintos) y discontinua central blanca
    g.fillStyle = hx(AC.a); g.fillRect(W * 0.135, 0, 6, H); e.fillStyle = hx(AC.a); e.fillRect(W * 0.135, 0, 6, H);
    g.fillStyle = hx(AC.b); g.fillRect(W * 0.865 - 6, 0, 6, H); e.fillStyle = hx(AC.b); e.fillRect(W * 0.865 - 6, 0, 6, H);
    g.fillStyle = '#b9bdd6'; e.fillStyle = '#4a4f70';
    for (let y = 0; y < H; y += 128) { g.fillRect(W * 0.5 - 2.5, y, 5, 64); e.fillRect(W * 0.5 - 2.5, y, 5, 64); }
    emi = new THREE.CanvasTexture(ce); emi.colorSpace = THREE.SRGBColorSpace;
  } else if (asfalto) {
    g.fillStyle = '#f0f0ea'; g.fillRect(W * 0.135, 0, 5, H); g.fillRect(W * 0.865 - 5, 0, 5, H);
    g.fillStyle = '#e8c53a'; for (let y = 0; y < H; y += 128) g.fillRect(W * 0.5 - 2.5, y, 5, 64);
  } else {
    g.fillStyle = 'rgba(70,52,34,0.45)'; g.fillRect(W * 0.34, 0, 14, H); g.fillRect(W * 0.6, 0, 14, H);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return { tex: t, emi };
}

function texturaCartel(texto, color) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const g = cv.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = 'rgba(255,255,255,0.14)'; for (let x = 0; x < 1024; x += 80) g.fillRect(x, 0, 40, 160);
  g.fillStyle = '#fff'; g.font = 'italic 900 112px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texto, 512, 86);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function texturaDamero() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) & 1 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Parte cada malla instanciada grande (árboles, rocas, público…) en trozos de 70 m con su propia esfera de recorte:
// así la cámara y la sombra solo dibujan lo que tienen delante, en vez de TODOS los árboles del mapa en cada fotograma.
function trocear(scene, celda = 70) {
  const trozos = [];
  const grandes = scene.children.filter((o) => o.isInstancedMesh && o.count > 24 && o.frustumCulled === false);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const im of grandes) {
    const cubos = new Map(), cel = im.userData.celda || celda;
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); const k = Math.floor(m4.elements[12] / cel) + ',' + Math.floor(m4.elements[14] / cel); let l = cubos.get(k); if (!l) cubos.set(k, l = []); l.push(i); }
    for (const idxs of cubos.values()) {
      const n = new THREE.InstancedMesh(im.geometry, im.material, idxs.length);
      idxs.forEach((src, j) => { im.getMatrixAt(src, m4); n.setMatrixAt(j, m4); if (im.instanceColor) { im.getColorAt(src, c); n.setColorAt(j, c); } });
      n.castShadow = im.castShadow; n.receiveShadow = im.receiveShadow; n.frustumCulled = true; n.computeBoundingSphere(); n.computeBoundingBox(); Object.assign(n.userData, im.userData);
      n.userData.cx = n.boundingSphere.center.x; n.userData.cz = n.boundingSphere.center.z; trozos.push(n);
      scene.add(n);
    }
    scene.remove(im); im.dispose();
  }
  return trozos;
}


// ---------- geometrías detalladas ----------
const hash3 = (x, y, z, s = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); };
const sinIdx = (g) => { const n = g.index ? g.toNonIndexed() : g; return n; };
function coloreaGradiente(g, hex, y0, y1, osc = 0.14, claro = 0.45, oscuro = 0.7) {
  const c = new THREE.Color(hex), p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0 || 1))), k = (oscuro + claro * t) * (1 - osc / 2 + hash3(p.getX(i), p.getY(i), p.getZ(i), 3) * osc); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function geoPinoAlto(colores, nevado) {
  const piezas = [];
  const tronco = new THREE.CylinderGeometry(0.13, 0.3, 2.3, 6, 2, true); tronco.translate(0, 1.15, 0);
  { const p = tronco.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash3(p.getX(i), p.getY(i), p.getZ(i)) - 0.5) * 0.25; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } tronco.computeVertexNormals(); }
  coloreaGradiente(tronco, 0x5b4030, 0, 2.3, 0.3, 0.5, 0.55); piezas.push(tronco);
  const radios = [2.15, 1.92, 1.66, 1.4, 1.12, 0.8], altos = [1.95, 1.75, 1.6, 1.45, 1.3, 1.15], ys = [1.55, 2.35, 3.1, 3.8, 4.4, 4.9];
  radios.forEach((r, i) => {
    const h = altos[i], y = ys[i], c = new THREE.ConeGeometry(r, h, 10, 2, true); c.translate(0, y, 0);
    const p = c.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const px = p.getX(k), py = p.getY(k), pz = p.getZ(k), ph = (py - (y - h / 2)) / h;
      if (ph > 0.97) continue;
      const ang = Math.atan2(pz, px), pico = 0.5 + 0.5 * Math.sin(ang * 5 + i * 1.7), f = 1 + ((hash3(px, py, pz, i) - 0.5) * 0.22 + (pico - 0.5) * 0.22) * (1 - ph * 0.6);
      p.setX(k, px * f); p.setZ(k, pz * f); p.setY(k, py + (hash3(pz, py, px, i) - 0.5) * 0.16 * (1 - ph) - (ph < 0.05 ? 0.12 * pico : 0));
    }
    c.computeVertexNormals();
    coloreaGradiente(c, colores[i % 3], y - h / 2, y + h / 2, 0.16, 0.5, 0.62);
    if (nevado) { const a = c.attributes.color, pp2 = c.attributes.position; for (let k = 0; k < a.count; k++) { const ph = (pp2.getY(k) - (y - h / 2)) / h, w = 0.18 + 0.3 * ph; a.setXYZ(k, a.getX(k) + (1 - a.getX(k)) * w, a.getY(k) + (1 - a.getY(k)) * w, a.getZ(k) + (1 - a.getZ(k)) * w); } }
    piezas.push(c);
  });
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function geoHojaAlta(hexHoja) {
  const piezas = [];
  const tronco = new THREE.CylinderGeometry(0.17, 0.34, 2.4, 8, 3, true); tronco.translate(0, 1.2, 0);
  { const p = tronco.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash3(p.getX(i), p.getY(i), p.getZ(i), 2) - 0.5) * 0.3, y = p.getY(i); p.setX(i, p.getX(i) * k + Math.sin(y * 1.3) * 0.08); p.setZ(i, p.getZ(i) * k); } tronco.computeVertexNormals(); }
  coloreaGradiente(tronco, 0x6a4a34, 0, 2.4, 0.3, 0.45, 0.55); piezas.push(tronco);
  for (const [ang, long, y] of [[0.4, 1.0, 2.1], [3.1, 0.9, 2.4]]) {   // dos ramas gruesas hacia la copa
    const r = new THREE.CylinderGeometry(0.07, 0.13, long, 5, 1, true); r.translate(0, long / 2, 0); r.rotateZ(-0.8); r.rotateY(ang); r.translate(0, y, 0); r.computeVertexNormals(); coloreaGradiente(r, 0x6a4a34, y, y + long, 0.2, 0.3, 0.6); piezas.push(r);
  }
  const copas = [[0, 3.55, 0, 1.95, 0.9], [0.95, 4.35, 0.3, 1.25, 1], [-0.95, 3.9, -0.5, 1.2, 1], [0.1, 4.8, -0.35, 1.0, 1]];
  copas.forEach(([x, y, z, r, sy], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = 0.84 + hash3(p.getX(k), p.getY(k), p.getZ(k), i) * 0.32; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * sy, p.getZ(k) * f); }
    g.translate(x, y, z); g.computeVertexNormals();
    const n = g.attributes.normal, pp2 = g.attributes.position, a = new Float32Array(p.count * 3), c0 = new THREE.Color(hexHoja).offsetHSL((hash3(i, 1, 2) - 0.5) * 0.04, 0, (i === 1 || i === 3) ? 0.05 : 0);
    for (let k = 0; k < p.count; k++) { const luz = 0.66 + 0.5 * Math.max(0, n.getY(k) * 0.5 + 0.5) + (pp2.getY(k) - 3.4) * 0.05; a[k * 3] = c0.r * luz; a[k * 3 + 1] = c0.g * luz; a[k * 3 + 2] = c0.b * luz; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    piezas.push(g);
  });
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function colorPlano(g, hex, luz = 1) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = luz * (0.85 + hash3(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), 4) * 0.3); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function geoSaguaro() {   // cactus saguaro: tronco acanalado con dos brazos en codo
  const piezas = [];
  const acanalar = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ang = Math.atan2(z, x), k = 0.88 + 0.12 * (Math.round(ang * 6 / Math.PI) & 1 ? 1 : 0); p.setX(i, x * k); p.setZ(i, z * k); } return g; };
  const verde = 0x5d8a4f;
  const tronco = acanalar(new THREE.CylinderGeometry(0.33, 0.4, 5.0, 12, 1, true)); tronco.translate(0, 2.5, 0); coloreaGradiente(tronco, verde, 0, 5, 0.12, 0.4, 0.7); piezas.push(tronco);
  const tapa = new THREE.SphereGeometry(0.33, 10, 6, 0, 6.2832, 0, 1.5708); tapa.translate(0, 5.0, 0); coloreaGradiente(tapa, verde, 4.9, 5.4, 0.1, 0.3, 1.0); piezas.push(tapa);
  for (const [ang, y0, sube, lado] of [[0.5, 2.0, 1.9, 1.05], [3.7, 2.9, 1.5, 0.9]]) {
    const arm = [];
    const h = acanalar(new THREE.CylinderGeometry(0.2, 0.22, lado, 8, 1, true)); h.rotateZ(Math.PI / 2); h.translate(lado / 2, 0, 0); arm.push(h);
    const v = acanalar(new THREE.CylinderGeometry(0.19, 0.2, sube, 8, 1, true)); v.translate(lado, sube / 2, 0); arm.push(v);
    const t2 = new THREE.SphereGeometry(0.19, 8, 5, 0, 6.2832, 0, 1.5708); t2.translate(lado, sube, 0); arm.push(t2);
    const codo = new THREE.SphereGeometry(0.21, 8, 6); codo.translate(lado, 0, 0); arm.push(codo);
    for (const g of arm) { g.rotateY(ang); g.translate(0, y0, 0); coloreaGradiente(g, verde, y0, y0 + sube, 0.12, 0.35, 0.8); piezas.push(g); }
  }
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function geoArbolSeco(hexHoja) {   // arbolillo seco de desierto: tronco torcido y copas ralas aplastadas
  const piezas = [];
  const tronco = new THREE.CylinderGeometry(0.12, 0.26, 2.2, 6, 3, true); tronco.translate(0, 1.1, 0);
  { const p = tronco.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 1.6) * 0.14); tronco.computeVertexNormals(); }
  coloreaGradiente(tronco, 0x7a5a3c, 0, 2.2, 0.3, 0.4, 0.6); piezas.push(tronco);
  for (const [ang, inc, y] of [[0.3, 0.9, 1.8], [2.4, 0.8, 2.0], [4.3, 1.0, 1.6]]) {
    const r = new THREE.CylinderGeometry(0.05, 0.1, 1.5, 5, 1, true); r.translate(0, 0.75, 0); r.rotateZ(-inc); r.rotateY(ang); r.translate(0, y, 0); coloreaGradiente(r, 0x7a5a3c, y, y + 1.4, 0.2, 0.3, 0.6); piezas.push(r);
    const tx = Math.sin(inc) * 1.5 * Math.cos(ang), tz = -Math.sin(inc) * 1.5 * Math.sin(ang), ty = y + Math.cos(inc) * 1.5;
    const c = new THREE.IcosahedronGeometry(0.95, 0); c.scale(1, 0.42, 1); c.translate(tx, ty + 0.1, tz); colorPlano(c, hexHoja, 0.9); piezas.push(c);
  }
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function geoHierba() {   // mata de 7 hojas de hierba curvadas: oscura en la base, clara en la punta
  const pos = [], col2 = [], nor = [];
  const R = (i) => hash3(i, 5.5, 1.3);
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * 6.2832 + R(k) * 0.6, alto = 0.4 + R(k + 10) * 0.4, ancho = 0.05 + R(k + 20) * 0.03, dist = 0.04 + R(k + 30) * 0.08, curva = 0.1 + R(k + 40) * 0.2;
    const bx = Math.cos(a) * dist, bz = Math.sin(a) * dist, tx = bx + Math.cos(a) * curva, tz = bz + Math.sin(a) * curva, px = -Math.sin(a) * ancho, pz = Math.cos(a) * ancho;
    const mx = (bx + tx) / 2 + Math.cos(a) * 0.02, mz = (bz + tz) / 2 + Math.sin(a) * 0.02;
    const v = [[bx - px * 1.4, 0, bz - pz * 1.4, 0.4], [bx + px * 1.4, 0, bz + pz * 1.4, 0.4], [tx, alto, tz, 1.3]];
    for (const i of [0, 1, 2]) { pos.push(v[i][0], v[i][1], v[i][2]); col2.push(v[i][3], v[i][3], v[i][3]); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col2, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}
function geoFlor() {   // tallo fino + cabeza de pétalos (la cabeza es blanca: se tiñe con el color de la instancia)
  const piezas = [];
  const tallo = new THREE.CylinderGeometry(0.008, 0.012, 0.36, 3, 1, true); tallo.translate(0, 0.18, 0); coloreaGradiente(tallo, 0x3f6a2e, 0, 0.36, 0, 0.1, 0.5); piezas.push(tallo);
  const cab = new THREE.OctahedronGeometry(0.075, 0); cab.scale(1, 0.55, 1); cab.translate(0, 0.38, 0); { const a = new Float32Array(cab.attributes.position.count * 3).fill(1.5); cab.setAttribute('color', new THREE.BufferAttribute(a, 3)); } piezas.push(cab);
  const cen = new THREE.OctahedronGeometry(0.03, 0); cen.translate(0, 0.42, 0); { const a = new Float32Array(cen.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = 0.9; a[i + 1] = 0.6; a[i + 2] = 0.1; } cen.setAttribute('color', new THREE.BufferAttribute(a, 3)); } piezas.push(cen);
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function geoArbusto() {   // arbusto redondo hecho de 3 bultos irregulares
  const piezas = [];
  [[0, 0.5, 0, 0.75], [0.5, 0.42, 0.25, 0.5], [-0.45, 0.4, -0.2, 0.52]].forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = 0.82 + hash3(p.getX(k), p.getY(k), p.getZ(k), 7 + i) * 0.36; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.9, p.getZ(k) * f); }
    g.translate(x, y, z); g.computeVertexNormals();
    const n = g.attributes.normal, a = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) { const luz = 0.62 + 0.5 * Math.max(0, n.getY(k) * 0.5 + 0.5) + (p.getY(k) - 0.2) * 0.18; a[k * 3] = a[k * 3 + 1] = a[k * 3 + 2] = luz; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); piezas.push(g);
  });
  return mergeGeometries(piezas.map((g) => sinIdx(g)));
}
function texturaSuelo(renderer, fuerza = 1) {   // textura de detalle del suelo: motas, hojitas de hierba y manchas (se multiplica por el color del terreno)
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const rr = mulberry32(1234);
  const v = (x) => Math.round(255 - (255 - x) * fuerza);
  g.fillStyle = 'rgb(' + v(214) + ',' + v(214) + ',' + v(214) + ')'; g.fillRect(0, 0, S, S);
  const envuelto = (fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(dx, dy); };
  for (let i = 0; i < 60; i++) { const x = rr() * S, y = rr() * S, r = 10 + rr() * 34, k = v(150 + rr() * 105); envuelto((dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, 'rgba(' + k + ',' + k + ',' + k + ',0.5)'); gr.addColorStop(1, 'rgba(' + k + ',' + k + ',' + k + ',0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); }); }
  for (let i = 0; i < 1300; i++) {
    const x = rr() * S, y = rr() * S, L = 3 + rr() * 8, a = -Math.PI / 2 + (rr() - 0.5) * 1.1, claro = rr() < 0.42, k = claro ? v(240 + rr() * 15) : v(110 + rr() * 50);
    g.strokeStyle = 'rgba(' + k + ',' + k + ',' + k + ',' + (0.35 + rr() * 0.35) + ')'; g.lineWidth = 1 + rr() * 0.8;
    envuelto((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * L, y + dy + Math.sin(a) * L); g.stroke(); });
  }
  for (let i = 0; i < 220; i++) { const x = rr() * S, y = rr() * S, k = v(rr() < 0.5 ? 140 + rr() * 40 : 245), r = 0.8 + rr() * 1.6; g.fillStyle = 'rgba(' + k + ',' + k + ',' + k + ',0.55)'; envuelto((dx, dy) => { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.2832); g.fill(); }); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
