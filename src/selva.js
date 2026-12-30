// Aspecto de selva (circuito.selva): árboles gigantes con contrafuertes, lianas, helechos y hojas grandes, ríos en el fondo de
// los barrancos, pasarelas de madera (puente colgante y tronco gigante), cascadas, ruinas, niebla, mariposas y guacamayos.
// Solo se ve: la física de las pasarelas y del río está en track.js y car.js (circuito.fosos).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANCHO, mulberry32 } from './track.js';

const color = new THREE.Color();
// pinta una geometría: más oscura abajo, más clara arriba, con un poco de variación
function tenir(g, hex, y0 = null, y1 = null, var_ = 0.16) {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = y0 === null ? 0.6 : Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0 || 1)));
    const h = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7) * 43758.5453, k = (0.72 + 0.46 * t) * (1 - var_ / 2 + var_ * (h - Math.floor(h)));
    color.set(hex).multiplyScalar(k); a[i * 3] = color.r; a[i * 3 + 1] = color.g; a[i * 3 + 2] = color.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv'); n.computeVertexNormals(); return n;
}
const juntar = (l) => mergeGeometries(l);

// hoja con nervio central y punta caída (para palmas, helechos y plataneras)
function hoja(largo, ancho, hex, caida = 0.5, subida = 0.35, tramos = 6) {
  const pos = [];
  const punto = (u, lado) => {
    const w = ancho * Math.sin(Math.PI * Math.min(0.97, u * 0.92 + 0.05)) * 0.5;
    return [u * largo, subida * largo * u - caida * largo * u * u - Math.abs(lado) * w * 0.18, lado * w];
  };
  for (let i = 0; i < tramos; i++) {
    const u = i / tramos, v = (i + 1) / tramos, diente = i % 2 ? 0.82 : 1;
    for (const l of [-1, 1]) {
      const a = punto(u, 0), b = punto(v, 0), c = punto(u, l * diente), d = punto(v, l);
      pos.push(...a, ...b, ...c, ...c, ...b, ...d);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return tenir(g, hex, -0.3, largo * 0.25, 0.22);
}
// tubo a lo largo de una curva (lianas, raíces, ramas, cuerdas)
const tubo = (pts, r, hex, seg = 14, lados = 5) => tenir(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, lados, false), hex, null, null, 0.3);

// liana que cuelga de (x,y,z), con curva suave y hojas
function liana(rnd, x, y, z, largo, piezas, hojas = true) {
  const dx = (rnd() - 0.5) * 1.6, dz = (rnd() - 0.5) * 1.6;
  const pts = [[x, y, z], [x + dx * 0.5, y - largo * 0.35, z + dz * 0.5], [x + dx, y - largo * 0.7, z + dz * 0.3], [x + dx * 0.6, y - largo, z + dz]];
  piezas.push(tubo(pts, 0.045 + rnd() * 0.03, 0x4f6b2a, 10, 4));
  if (!hojas) return;
  for (let i = 1; i < 9; i++) {
    const u = i / 9, k = Math.min(2, Math.floor(u * 3)), f = u * 3 - k, a = pts[k], b = pts[k + 1];
    const h = hoja(0.42 + rnd() * 0.25, 0.24, [0x4fae3a, 0x3c9434, 0x76c845][i % 3], 0.9, 0, 3);
    h.rotateY(rnd() * 6.28); h.translate(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); piezas.push(h);
  }
}

// ---------- árboles de la selva (los usa world.js en lugar de pinos y robles) ----------
// gigante: tronco alto con raíces en contrafuerte, ramas, copa plana en varias capas y lianas colgando
function gigante(detalle) {
  const rnd = mulberry32(71), piezas = [];
  const tronco = new THREE.CylinderGeometry(0.26, 0.5, 7.4, detalle ? 10 : 5, detalle ? 6 : 1, true); tronco.translate(0, 3.7, 0);
  if (detalle) { const p = tronco.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), an = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.12 * Math.sin(an * 5 + y * 0.9); p.setX(i, p.getX(i) * k + Math.sin(y * 0.55) * 0.14); p.setZ(i, p.getZ(i) * k); } }
  piezas.push(tenir(tronco, 0x8a6a4c, 0, 7.4, 0.3));
  if (detalle) {
    for (let k = 0; k < 6; k++) {   // contrafuertes: láminas que bajan en curva hasta el suelo
      const g = new THREE.BufferGeometry(), a = k / 6 * 6.283 + 0.3, c = Math.cos(a), s = Math.sin(a), L = 1.25 + rnd() * 0.5;
      const P = (r, y, o) => [c * r - s * o, y, s * r + c * o];
      const q = [P(0.35, 2.3, 0.07), P(0.62, 0.9, 0.09), P(L, -0.1, 0.05), P(0.35, -0.1, 0.16), P(0.35, 2.3, -0.07), P(0.62, 0.9, -0.09), P(L, -0.1, -0.05), P(0.35, -0.1, -0.16)];
      const pos = []; for (const t of [[0, 3, 1], [1, 3, 2], [4, 5, 7], [5, 6, 7], [0, 1, 4], [1, 5, 4], [1, 2, 5], [2, 6, 5]]) for (const v of t) pos.push(...q[v]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); piezas.push(tenir(g, 0x7a5a40, 0, 2.3, 0.3));
    }
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.4, c = Math.cos(a), s = Math.sin(a); piezas.push(tubo([[0, 6.0, 0], [c * 1.2, 7.1, s * 1.2], [c * 2.5, 7.6, s * 2.5]], 0.11, 0x7a5a40, 6, 5)); }
    piezas.push(tubo(Array.from({ length: 22 }, (_, i) => { const u = i / 21, a = u * 13; return [Math.cos(a) * (0.55 - 0.2 * u), u * 6.6, Math.sin(a) * (0.55 - 0.2 * u)]; }), 0.055, 0x3f7a2c, 60, 4));   // enredadera abrazando el tronco
  }
  const verdes = [0x2f8f3a, 0x3fa53f, 0x257a38, 0x57b83f, 0x1f6b34];
  const copas = [[0, 8.5, 0, 2.5], [2.3, 7.8, 0.6, 1.6], [-2.2, 7.9, -0.4, 1.7], [0.5, 7.7, 2.2, 1.5], [-0.6, 7.8, -2.3, 1.5], [0.9, 9.5, -0.7, 1.4], [-1.0, 9.4, 0.9, 1.3]];
  copas.slice(0, detalle ? 7 : 3).forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, detalle ? 1 : 0), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const h = Math.sin(p.getX(k) * 9.1 + p.getY(k) * 4.7 + p.getZ(k) * 7.3) * 43758.5, f = 0.82 + (h - Math.floor(h)) * 0.3; p.setXYZ(k, p.getX(k) * f * 1.15, p.getY(k) * f * 0.55, p.getZ(k) * f * 1.15); }
    g.translate(x, y, z); piezas.push(tenir(g, verdes[i % 5], y - r * 0.55, y + r * 0.55, 0.3));
    if (detalle) for (let j = 0; j < 5; j++) { const a = rnd() * 6.283, h = hoja(0.8 + rnd() * 0.5, 0.42, verdes[(i + j) % 5], 0.8, 0.25, 3); h.rotateY(-a); h.translate(x + Math.cos(a) * r, y + (rnd() - 0.5) * r * 0.6, z + Math.sin(a) * r); piezas.push(h); }
  });
  if (detalle) for (let i = 0; i < 6; i++) { const a = rnd() * 6.283, r = 1.2 + rnd() * 1.8; liana(rnd, Math.cos(a) * r, 7.6, Math.sin(a) * r, 2.2 + rnd() * 3.4, piezas, i % 3 !== 2); }
  return juntar(piezas);
}
// palmera de la selva: tronco anillado y curvado con corona de palmas largas
function palma(detalle) {
  const rnd = mulberry32(19), piezas = [], alto = 5.6, n = detalle ? 9 : 3;
  for (let i = 0; i < n; i++) {
    const t = new THREE.CylinderGeometry(0.15, 0.21, alto / n + 0.05, detalle ? 8 : 4, 1, true); t.translate(Math.pow((i + 0.5) / n, 2) * 0.8, alto * (i + 0.5) / n, 0);
    piezas.push(tenir(t, i % 2 ? 0x9b7a4e : 0x84653f, 0, alto, 0.2));
  }
  const k = detalle ? 11 : 6;
  for (let i = 0; i < k; i++) { const h = hoja(2.9 + rnd() * 0.8, 0.95, [0x3fa53c, 0x2f8a35, 0x63bd3f][i % 3], 0.75 + rnd() * 0.25, 0.55, detalle ? 8 : 3); h.rotateY(i / k * 6.283); h.translate(0.8, alto, 0); piezas.push(h); }
  return juntar(piezas);
}
export function arbolesSelva() {
  const g = [gigante(true), gigante(false)], p = [palma(true), palma(false)];
  return { gigante: { cerca: g[0], lejos: g[1], muyLejos: g[1] }, palma: { cerca: p[0], lejos: p[1], muyLejos: p[1] } };
}

function helecho() {
  const l = [];
  for (let i = 0; i < 9; i++) { const h = hoja(1.25 + (i % 3) * 0.25, 0.42, [0x3f9e3a, 0x57b446, 0x2c7d33][i % 3], 0.75, 0.95, 6); h.rotateY(i * 0.7); l.push(h); }
  return juntar(l);
}
function platanera() {
  const l = [];
  for (let i = 0; i < 6; i++) {
    const h = hoja(1.9 + (i % 2) * 0.4, 0.85, [0x4cb83f, 0x35993a, 0x79cb42][i % 3], 0.55, 1.05, 6); h.rotateY(i * 1.05); h.translate(0, 0.5, 0); l.push(h);
  }
  const t = new THREE.CylinderGeometry(0.09, 0.14, 0.9, 6); t.translate(0, 0.45, 0); l.push(tenir(t, 0x6f8a3c, 0, 0.9));
  for (let i = 0; i < 2; i++) { const f = new THREE.ConeGeometry(0.17, 0.5, 6); f.translate(i ? 0.35 : -0.25, 1.35 + i * 0.3, i * 0.2); l.push(tenir(f, i ? 0xff5a36 : 0xffb01f, 1, 2)); }
  return juntar(l);
}

export function decorarSelva(scene, circuito) {
  const rnd = mulberry32(circuito.semilla * 47 + 11);
  const alt = (x, z) => circuito.alturaTerreno(x, z), fosos = circuito.fosos || [];
  const punto = (s) => circuito.pts.find((q) => q.s >= s) || circuito.pts[circuito.pts.length - 1];
  const lado = (p, o, y = 0) => [p.x + Math.cos(p.rumbo) * o, p.y + y, p.z - Math.sin(p.rumbo) * o];
  const enBarranco = (s, m = 12) => fosos.some((f) => s > f.a - m && s < f.b + m);
  const libre = (x, z, r) => { for (const q of circuito.pts) { const dx = x - q.x, dz = z - q.z, m = r + (q.w || ANCHO); if (dx * dx + dz * dz < m * m) return false; } return true; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const fijo = (piezas, sombra = true) => { if (!piezas.length) return; const m = new THREE.Mesh(juntar(piezas), mat); m.castShadow = sombra; m.receiveShadow = true; scene.add(m); return m; };

  // ---------- plantas grandes junto a la pista ----------
  {
    const sitios = { helecho: [], platanera: [] };
    for (let s = 4; s < circuito.largo + 50; s += 2.6) for (const l of [-1, 1]) for (let n = 0; n < 2; n++) {
      if (rnd() > (n ? 0.4 : 0.6)) continue;
      const p = punto(Math.min(s, circuito.largo)), o = (p.w || ANCHO) + 3 + rnd() * (n ? 26 : 7), q = lado(p, l * o);
      const x = q[0] + (rnd() - 0.5) * 2, z = q[2] + (rnd() - 0.5) * 2;
      if (!libre(x, z, 2) || circuito.enMeta(x, z)) continue;
      sitios[rnd() < 0.68 ? 'helecho' : 'platanera'].push({ x, z, y: alt(x, z) - 0.1, a: rnd() * 6.28, e: 0.7 + rnd() * 0.8 });
    }
    for (const [nombre, geo] of [['helecho', helecho()], ['platanera', platanera()]]) {
      const l = sitios[nombre]; if (!l.length) continue;
      const m = new THREE.InstancedMesh(geo, mat, l.length), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), e = new THREE.Vector3(), pp = new THREE.Vector3();
      l.forEach((o, i) => { mt.compose(pp.set(o.x, o.y, o.z), q.setFromEuler(eu.set(0, o.a, 0)), e.setScalar(o.e)); m.setMatrixAt(i, mt); });
      m.frustumCulled = false; m.userData.lod = 'det'; m.userData.rDet = 120; m.userData.celda = 36; scene.add(m);
    }
  }

  // ---------- cañas de bambú al borde: pasan junto al coche y dan sensación de velocidad ----------
  {
    const piezas = [];
    for (let s = 24, i = 0; s < circuito.largo; s += 7, i++) {
      if (enBarranco(s, 8)) continue;
      const p = punto(s);
      for (const l of [-1, 1]) { const c = lado(p, l * ((p.w || ANCHO) + 2.1)), y = alt(c[0], c[2]);
        const g = new THREE.CylinderGeometry(0.1, 0.12, 1.3, 6); g.translate(c[0], y + 0.6, c[2]); piezas.push(tenir(g, 0xc9a85a, y, y + 1.3, 0.2));
        const t = new THREE.CylinderGeometry(0.135, 0.135, 0.26, 6); t.translate(c[0], y + 1.12, c[2]); piezas.push(tenir(t, i % 2 ? 0xffd21f : 0xf0512e)); }
      if (piezas.length > 60) fijo(piezas.splice(0), false);
    }
    fijo(piezas, false);
  }

  // ---------- arcos de ramas sobre la pista, con lianas colgando ----------
  for (const s of [55, 150, 228, 392, 470, 540, 690, 760, 815, 985, 1065]) {
    const p = punto(s); if (enBarranco(s, 6)) continue;
    const W = (p.w || ANCHO) + 3.2, piezas = [];
    const base = (o) => { const q = lado(p, o); return [q[0], alt(q[0], q[2]) - 1, q[2]]; };
    const arriba = (o, h) => lado(p, o, h);
    for (const l of [-1, 1]) piezas.push(tubo([base(l * (W + 1.2)), arriba(l * (W + 0.5), 4.5), arriba(l * W * 0.6, 8.4), arriba(l * -0.8, 9.2 + l * 0.35)], 0.42, 0x6f5138, 18, 7));
    piezas.push(tubo([arriba(-W * 0.8, 7.2), arriba(0, 8.3), arriba(W * 0.8, 7.4)], 0.16, 0x4f7a2c, 16, 5));
    for (let o = -W * 0.85; o <= W * 0.85; o += 0.95) {
      const h = 8.9 - Math.pow(o / W, 2) * 2.2, q = arriba(o, h);
      liana(rnd, q[0], q[1], q[2], Math.abs(o) < ANCHO * 0.7 ? 1.2 + rnd() * 2 : 2.4 + rnd() * 3.5, piezas, rnd() < 0.8);
      for (let j = 0; j < 4; j++) { const hj = hoja(1 + rnd() * 0.8, 0.55, [0x2f8f3a, 0x4cae3e, 0x236f33][j % 3], 0.8, 0.3, 4); hj.rotateY(rnd() * 6.28); hj.translate(q[0], q[1] + 0.3 + rnd() * 0.5, q[2]); piezas.push(hj); }
    }
    fijo(piezas);
  }

  // ---------- ríos en el fondo de los barrancos, rocas y niebla ----------
  const uAgua = { t: { value: 0 } }, nieblas = [];
  const suave = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
  const matAgua = new THREE.ShaderMaterial({ uniforms: uAgua, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aB; varying float vB; varying vec3 w; void main() { vB = aB; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float t; varying float vB; varying vec3 w;
      void main() {
        float a = sin(w.x * 0.55 + sin(w.z * 0.31 + t) * 2.0 + t * 2.2) * sin(w.z * 0.47 - t * 1.6 + sin(w.x * 0.23) * 1.7);
        vec3 c = mix(vec3(0.03, 0.34, 0.33), vec3(0.12, 0.66, 0.58), 0.5 + 0.5 * a);
        c = mix(c, vec3(0.9, 1.0, 0.97), smoothstep(0.82, 0.99, a) * 0.8 + smoothstep(0.62, 0.95, vB + 0.12 * a));
        gl_FragColor = vec4(c, 0.95 * (1.0 - smoothstep(0.94, 1.0, vB)));
      }` });
  const matLago = matAgua.clone(); matLago.uniforms = uAgua; matLago.transparent = false; matLago.depthWrite = true;   // opaco: en la curva las tiras se solapan sin notarse
  for (const f of fosos.filter((x) => x.tipo === 'pasarela')) {
    const tramo = circuito.pts.filter((p) => p.s >= f.a - 8 && p.s <= f.b + 8), yr = Math.min(...tramo.map((p) => p.y)) - 4.5;
    const pos = [], borde = [], lats = [-90, -60, -36, -18, 0, 18, 36, 60, 90];
    for (let i = 0; i < tramo.length - 1; i++) for (let k = 0; k < lats.length - 1; k++) {
      const v = [lado(tramo[i], lats[k]), lado(tramo[i], lats[k + 1]), lado(tramo[i + 1], lats[k]), lado(tramo[i + 1], lats[k + 1])];
      for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(v[n][0], yr, v[n][2]); borde.push(0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(borde, 1));
    const lago = new THREE.Mesh(g, matLago); scene.add(lago);
    for (const s of [f.a - 2.5, f.b + 2.5]) { const q = punto(s), an = (q.w || ANCHO) * 2 + 2, piezas = []; for (let o = -an / 2; o <= an / 2; o += 0.8) { const c = lado(q, o, -0.3); liana(rnd, c[0], c[1], c[2], 1.5 + rnd() * 3, piezas, rnd() < 0.6); } fijo(piezas, false); }
    for (const l of [-30, -16, 17, 31]) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color: 0xdff6e8, transparent: true, opacity: 0.12, depthWrite: false })); const p = punto((f.a + f.b) / 2), c = lado(p, l); m.position.set(c[0], yr + 2, c[2]); m.scale.set(22, 7, 1); scene.add(m); nieblas.push({ m, x: c[0], f: rnd() * 6 }); }
  }

  for (const f of fosos.filter((x) => x.tipo === 'rio')) {
    const sm = (f.a + f.b) / 2, p = punto(sm), lx = Math.cos(p.rumbo), lz = -Math.sin(p.rumbo), ax = Math.sin(p.rumbo), az = Math.cos(p.rumbo);
    const semi = f.tipo === 'rio' ? (f.b - f.a) / 2 + 3 : 11, yr = Math.max(alt(p.x, p.z) + 1.3, p.y - f.prof * 0.4), cortes = [-1, -0.65, 0, 0.65, 1], filas = [];
    for (let l = -72; l <= 72; l += 3) {
      const serp = 6 * Math.sin(l * 0.07) * Math.min(1, Math.abs(l) / 30), cx = p.x + lx * l + ax * serp, cz = p.z + lz * l + az * serp;
      filas.push(cortes.map((k) => [cx + ax * semi * k, yr, cz + az * semi * k, Math.abs(k)]));
    }
    const pos = [], borde = [];
    for (let i = 0; i < filas.length - 1; i++) for (let k = 0; k < cortes.length - 1; k++) {
      const v = [filas[i][k], filas[i][k + 1], filas[i + 1][k], filas[i + 1][k + 1]];
      for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(v[n][0], v[n][1], v[n][2]); borde.push(v[n][3]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(borde, 1));
    const agua = new THREE.Mesh(g, matAgua); agua.renderOrder = 1; scene.add(agua);
    const piezas = [];
    for (let i = 0; i < 70; i++) {   // rocas con musgo en las orillas y en mitad de la corriente
      const l = (rnd() - 0.5) * 130, a = (rnd() < 0.5 ? -1 : 1) * semi * (0.35 + rnd() * 0.8), R = 0.5 + rnd() * 1.8;
      const x = p.x + lx * l + ax * a, z = p.z + lz * l + az * a, r = new THREE.IcosahedronGeometry(R, 0); r.scale(1.2, 0.8, 1); r.rotateY(rnd() * 6); r.translate(x, Math.max(yr - R * 0.4, alt(x, z)), z);
      piezas.push(tenir(r, rnd() < 0.45 ? 0x5f7d3a : 0x6f746c, null, null, 0.35));
    }
    // cortados de piedra donde empieza y termina el piso firme
    for (const s of [f.a - 2.5, f.b + 2.5]) { const q = punto(s), an = (q.w || ANCHO) * 2 + 3, h = f.prof + 1;
      for (let k = 0; k < 14; k++) { const R = 0.8 + rnd() * 0.9, o = (rnd() - 0.5) * an, y = -1.6 - R - rnd() * (h - 5), r = new THREE.IcosahedronGeometry(R, 0); r.scale(1.15, 1.3, 0.9); r.rotateY(rnd() * 6); const c = lado(q, o, y); r.translate(c[0], c[1], c[2]); piezas.push(tenir(r, k % 4 ? 0x74685a : 0x56763a, null, null, 0.3)); }
      for (let o = -an / 2; o <= an / 2; o += 0.8) { const c = lado(q, o, -0.3); liana(rnd, c[0], c[1], c[2], 1.5 + rnd() * 4, piezas, rnd() < 0.6); } }
    fijo(piezas, false);
    for (let l = -44; l <= 44; l += 11) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color: 0xdff6e8, transparent: true, opacity: 0.17, depthWrite: false })); m.position.set(p.x + lx * l, yr + 2.5 + rnd() * 2, p.z + lz * l); m.scale.set(22, 9, 1); scene.add(m); nieblas.push({ m, x: m.position.x, f: rnd() * 6 }); }
  }

  // ---------- vallas de troncos a la entrada y la salida de las pasarelas (en los mismos sitios que las colisiones) ----------
  for (const f of fosos.filter((x) => x.tipo === 'pasarela')) {
    const piezas = [];
    for (const [s0, s1] of [[f.a - 24, f.a + 3], [f.b - 3, f.b + 24]]) for (const l of [-1, 1]) {
      const linea = []; for (let s = s0; s <= s1; s += 3) { const p = punto(s); linea.push(lado(p, l * ((p.w || ANCHO) + 1.35), 0.75)); }
      piezas.push(tubo(linea, 0.17, 0xb8854f, linea.length * 2, 6));
      for (const c of linea) { const g = new THREE.CylinderGeometry(0.19, 0.22, 2.4, 6); g.translate(c[0], c[1] - 0.95, c[2]); piezas.push(tenir(g, 0x7a5030, null, null, 0.25)); }
    }
    fijo(piezas);
  }

  // ---------- el piso de las pasarelas ----------
  const tablon = (p, o0, o1, y, grosor, fondo, hex) => {   // caja alineada con la pista entre los desplazamientos o0 y o1
    const g = new THREE.BoxGeometry(Math.abs(o1 - o0), grosor, fondo); g.rotateY(p.rumbo); const c = lado(p, (o0 + o1) / 2, y); g.translate(c[0], c[1], c[2]); return tenir(g, hex, null, null, 0.3);
  };
  fosos.filter((f) => f.tipo === 'pasarela').forEach((f, n) => {
    const piezas = [], tramo = circuito.pts.filter((p) => p.s >= f.a - 6 && p.s <= f.b + 6), maderas = [0xb07d4a, 0x96653a, 0xc08f58, 0x86592f, 0xa57444];
    const interp = (s) => { const i = Math.max(1, circuito.pts.findIndex((p) => p.s >= s)), a = circuito.pts[i - 1], b = circuito.pts[i], u = (s - a.s) / (b.s - a.s || 1); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, rumbo: a.rumbo + (b.rumbo - a.rumbo) * u, w: (a.w || ANCHO) + ((b.w || ANCHO) - (a.w || ANCHO)) * u }; };
    for (let s = f.a - 5, i = 0; s <= f.b + 5; s += 0.78, i++) {
      const p = interp(s), W = p.w + 0.35 + (rnd() - 0.5) * 0.3;
      piezas.push(tablon(p, -W, W, 0.04 - rnd() * 0.03, 0.16, 0.66, maderas[(i * 3 + Math.floor(rnd() * 2)) % 5]));
    }
    for (const l of [-1, 1]) {
      const borde = tramo.map((p) => lado(p, l * ((p.w || ANCHO) + 0.3), -0.2));
      if (n === 0) {   // puente colgante: dos sogas gruesas bajo el borde, torres en los extremos y cables que sujetan el piso
        piezas.push(tubo(borde, 0.26, 0xcaa76a, 60, 6));
        const A = punto(f.a - 3), B = punto(f.b + 3), mid = punto((f.a + f.b) / 2), o = l * (f.w + 2.4);
        const pa = lado(A, o, 10), pb = lado(B, o, 10), cm = lado(mid, l * (f.w + 0.5), 1.0);
        const cable = new THREE.CatmullRomCurve3([pa, lado(punto(f.a + 16), l * (f.w + 0.6), 3.0), cm, lado(punto(f.b - 16), l * (f.w + 0.6), 3.0), pb].map((v) => new THREE.Vector3(...v)));
        piezas.push(tubo(cable.getPoints(20).map((v) => [v.x, v.y, v.z]), 0.14, 0xd8b878, 40, 5));
        for (let u = 0.08; u < 0.95; u += 0.065) { const c = cable.getPoint(u), p = punto(f.a - 3 + (f.b - f.a + 6) * u), d = lado(p, l * ((p.w || ANCHO) + 0.3), 0); piezas.push(tubo([[c.x, c.y, c.z], d], 0.035, 0xb8975a, 1, 4)); }
        for (const [q, c] of [[A, pa], [B, pb]]) {
          const g = new THREE.CylinderGeometry(0.45, 0.65, 15, 8); g.translate(c[0], c[1] - 6.9, c[2]); piezas.push(tenir(g, 0x6e4a2c, null, null, 0.3));
          for (const y of [0.25, -1.3, -2.8]) { const t = new THREE.TorusGeometry(0.62, 0.13, 6, 10); t.rotateX(Math.PI / 2); t.translate(c[0], c[1] + y, c[2]); piezas.push(tenir(t, 0xd8b878)); }
          const antorcha = new THREE.ConeGeometry(0.34, 0.8, 7); antorcha.translate(c[0], c[1] + 1, c[2]); const llama = new THREE.Mesh(antorcha, new THREE.MeshBasicMaterial({ color: 0xffb327 })); scene.add(llama);
          const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color: 0xff8a20, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })); brillo.position.set(c[0], c[1] + 1, c[2]); brillo.scale.set(3.4, 3.4, 1); scene.add(brillo);
          void q;
        }
      } else {   // tronco gigante: dos troncos caídos bajo los tablones, con raíces y musgo
        piezas.push(tubo(tramo.map((p) => lado(p, l * ((p.w || ANCHO) - 0.8), -1.55)), 1.55, 0x6b4a30, 70, 9));
        for (let s = f.a; s <= f.b; s += 2.2) { const p = punto(s), c = lado(p, l * ((p.w || ANCHO) + 0.45), -0.45), m = new THREE.IcosahedronGeometry(0.35 + rnd() * 0.3, 0); m.scale(1.3, 0.6, 1.3); m.translate(c[0], c[1], c[2]); piezas.push(tenir(m, rnd() < 0.3 ? 0x86b13a : 0x4f8a2e)); if (rnd() < 0.55) liana(rnd, c[0], c[1], c[2], 2 + rnd() * 4.5, piezas, rnd() < 0.7); }
      }
      // estacas bajas de aviso en el borde, pintadas en amarillo y rojo (se ve dónde acaba el piso)
      for (let s = f.a, i = 0; s <= f.b; s += 4.4, i++) { const p = interp(s), c = lado(p, l * (p.w + 0.42), 0.22), g = new THREE.CylinderGeometry(0.09, 0.11, 0.55, 6); g.translate(c[0], c[1], c[2]); piezas.push(tenir(g, i % 2 ? 0xffd21f : 0xe8402a)); }
    }
    fijo(piezas);
  });

  // ---------- rampa de madera antes del salto del río ----------
  for (const f of fosos.filter((x) => x.tipo === 'rio')) {
    const piezas = [];
    for (let s = f.a - 16, i = 0; s <= f.a; s += 0.8, i++) { const p = punto(s), j = circuito.pts.indexOf(p), a = circuito.pts[j - 1], u = (s - a.s) / (p.s - a.s || 1), q = { x: a.x + (p.x - a.x) * u, y: a.y + (p.y - a.y) * u, z: a.z + (p.z - a.z) * u, rumbo: p.rumbo }; piezas.push(tablon(q, -ANCHO, ANCHO, 0.16, 0.1, 0.62, i % 2 ? 0xb8854f : 0x94653a)); }
    fijo(piezas, false);
  }

  // ---------- carteles de aviso ----------
  const cartel = (s, texto) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const g = cv.getContext('2d');
    g.fillStyle = '#ffcf1f'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#1c1208'; g.lineWidth = 12; g.strokeRect(6, 6, 500, 148);
    g.fillStyle = '#1c1208'; g.font = 'italic 900 62px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 256, 84, 470);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const p = punto(s);
    for (const l of [-1, 1]) {
      const c = lado(p, l * (ANCHO + 3.4)), y = alt(c[0], c[2]), m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.4), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
      m.position.set(c[0], y + 2.5, c[2]); m.rotation.y = p.rumbo + Math.PI; scene.add(m);
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2, 6), new THREE.MeshLambertMaterial({ color: 0x6e4a2c })); poste.position.set(c[0], y + 1, c[2]); scene.add(poste);
    }
  };
  if (fosos[0]) cartel(fosos[0].a - 34, 'ROPE BRIDGE');
  if (fosos[1]) cartel(fosos[1].a - 52, 'FULL SPEED!');
  if (fosos[2]) cartel(fosos[2].a - 30, 'LOG PATH');

  // ---------- ruinas: cabezas de piedra junto a la pista y un templo escalonado al fondo ----------
  {
    const piezas = [], piedra = 0x8d8f7e, musgo = 0x5f8a3a;
    const bloque = (w, h, d, x, y, z, giro, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); g.rotateY(giro); g.translate(x, y, z); piezas.push(tenir(g, hex, null, null, 0.22)); };
    const cabeza = (s, l) => {
      const p = punto(s); let o = 14, q = lado(p, l * o); while (!libre(q[0], q[2], 7) && o < 40) { o += 3; q = lado(p, l * o); }
      const [x, , z] = q, y = alt(x, z) - 0.6, giro = p.rumbo - l * Math.PI / 2;
      const en = (dx, dy, dz, w, h, d, hex = piedra) => bloque(w, h, d, x + Math.cos(giro) * dx + Math.sin(giro) * dz, y + dy, z - Math.sin(giro) * dx + Math.cos(giro) * dz, giro, hex);
      en(0, 0, 0, 5, 1.2, 4.6); en(0, 1.2, 0, 4, 4.6, 3.6); en(0, 4.3, 1.9, 4.2, 0.7, 0.6); en(0, 2.5, 2.1, 0.9, 1.9, 0.8); en(-1.1, 3.5, 1.85, 1, 0.6, 0.2, 0x2b2f26); en(1.1, 3.5, 1.85, 1, 0.6, 0.2, 0x2b2f26); en(0, 1.7, 1.85, 2.2, 0.45, 0.35, 0x4a4d40);
      en(0, 5.8, 0, 4.6, 0.8, 4, musgo); en(-2.3, 2.6, 0, 0.6, 2.2, 1.2); en(2.3, 2.6, 0, 0.6, 2.2, 1.2);
    };
    cabeza(100, 1); cabeza(440, -1); cabeza(730, 1); cabeza(1030, -1);
    const F = punto(circuito.largo), tx = F.x + Math.sin(F.rumbo) * 130, tz = F.z + Math.cos(F.rumbo) * 130, ty = alt(tx, tz) - 2;
    if (libre(tx, tz, 34)) {
      for (let k = 0; k < 7; k++) bloque(54 - k * 6.6, 5.4, 54 - k * 6.6, tx, ty + k * 5.4, tz, F.rumbo, k % 2 ? 0x8b8a74 : 0x9b9a82);
      bloque(12, 8, 12, tx, ty + 37.8, tz, F.rumbo, 0x8f8e78); bloque(4, 5.6, 1, tx - Math.sin(F.rumbo) * 6, ty + 37.8, tz - Math.cos(F.rumbo) * 6, F.rumbo, 0x1d1f18); bloque(14, 1.6, 14, tx, ty + 45.8, tz, F.rumbo, musgo);
      for (let k = 0; k < 34; k++) bloque(7, 1.1, 1.6, tx - Math.sin(F.rumbo) * (30 - k * 0.56), ty + k * 1.12, tz - Math.cos(F.rumbo) * (30 - k * 0.56), F.rumbo, 0xa9a78e);
    }
    fijo(piezas);
  }

  // ---------- cascada que cae desde un peñasco al río del salto ----------
  const uCae = { t: uAgua.t };
  const rio = fosos.find((f) => f.tipo === 'rio');
  if (rio) {
    const p = punto((rio.a + rio.b) / 2), l = -46, x = p.x + Math.cos(p.rumbo) * l, z = p.z - Math.sin(p.rumbo) * l, y0 = alt(x, z) + 1, H = 24;
    const piezas = [];
    for (let k = 0; k < 46; k++) { const R = 3 + rnd() * 4, o = (rnd() - 0.5) * 24, atras = 2 + rnd() * 7, r = new THREE.IcosahedronGeometry(R, 0); r.translate(x + Math.cos(p.rumbo) * -atras + Math.sin(p.rumbo) * o, y0 + rnd() * H * (1 - Math.abs(o) / 30), z - Math.sin(p.rumbo) * -atras + Math.cos(p.rumbo) * o); piezas.push(tenir(r, k % 3 ? 0x6c675c : 0x4d7a35, y0, y0 + H, 0.3)); }
    fijo(piezas, false);
    const caida = new THREE.Mesh(new THREE.PlaneGeometry(9, H, 1, 1), new THREE.ShaderMaterial({ uniforms: uCae, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; varying vec2 vU; void main() { float a = sin(vU.x * 41.0 + sin(vU.x * 13.0) * 3.0) * 0.5 + 0.5; float b = sin(vU.y * 22.0 + t * 9.0 + a * 6.0) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.45, 0.82, 0.82), vec3(1.0), b * 0.75 + a * 0.25); float borde = smoothstep(0.0, 0.18, vU.x) * smoothstep(1.0, 0.82, vU.x); gl_FragColor = vec4(c, borde * (0.72 + 0.28 * b)); }` }));
    caida.position.set(x, y0 + H / 2, z); caida.rotation.y = p.rumbo + Math.PI / 2; scene.add(caida);
    for (let i = 0; i < 6; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(x + (rnd() - 0.5) * 6, y0 + 1 + rnd() * 2, z + (rnd() - 0.5) * 6); m.scale.set(9, 6, 1); scene.add(m); nieblas.push({ m, x: m.position.x, f: rnd() * 6 }); }
  }

  // ---------- rayos de sol entre las copas ----------
  {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in'; const gv = g.createLinearGradient(0, 0, 0, 256); gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(0.45, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gv; g.fillRect(0, 0, 64, 256);
    const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xfff0a8, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let s = 30; s < circuito.largo; s += 47) { const p = punto(s), o = (rnd() < 0.5 ? -1 : 1) * (8 + rnd() * 10), c = lado(p, o, 9), r = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + rnd() * 3, 24), m); r.position.set(...c); r.rotation.set(0, p.rumbo, 0.42); scene.add(r); }
  }

  // ---------- mariposas y guacamayos ----------
  const volando = [];
  const bicho = (x, y, z, ala, cuerpoHex, alaHex, radio, vel, aleteo) => {
    const g = new THREE.Group(), matA = new THREE.MeshBasicMaterial({ color: alaHex, side: THREE.DoubleSide }), alas = [];
    for (const l of [-1, 1]) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, ala * 0.35, l * ala, 0, ala * 0.15, l * ala * 0.7, 0, -ala * 0.45, 0, 0, ala * 0.35, l * ala * 0.7, 0, -ala * 0.45, 0, 0, -ala * 0.25], 3)); const m = new THREE.Mesh(geo, matA); g.add(m); alas.push(m); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(ala * 0.16, 6, 5), new THREE.MeshBasicMaterial({ color: cuerpoHex })); c.scale.z = 3; g.add(c);
    scene.add(g); volando.push({ g, alas, x, y, z, radio, vel, aleteo, f: rnd() * 6.28 });
  };
  for (let s = 20; s < circuito.largo; s += 38) { const p = punto(s), c = lado(p, (rnd() - 0.5) * 14, 2 + rnd() * 2.5); bicho(c[0], c[1], c[2], 0.28, 0x14141c, [0x2fb8ff, 0xffa31f, 0xff4fa0, 0xfff04a][Math.floor(rnd() * 4)], 1.5 + rnd() * 2, 0.9 + rnd(), 17); }
  for (const s of [200, 323, 612, 909, 1100]) { const p = punto(s); for (let i = 0; i < 3; i++) bicho(p.x + i * 3, p.y + 12 + i * 1.2, p.z + i * 2, 1.15, i % 2 ? 0x1e63d8 : 0xd8281e, i % 2 ? 0xffc61f : 0xe8321f, 16 + i * 3, 0.45, 7); }

  return (t) => {
    uAgua.t.value = t;
    for (const n of nieblas) n.m.position.x = n.x + Math.sin(t * 0.25 + n.f) * 3;
    for (const b of volando) {
      const a = t * b.vel + b.f;
      b.g.position.set(b.x + Math.cos(a) * b.radio, b.y + Math.sin(a * 2.3) * 0.6, b.z + Math.sin(a) * b.radio);
      b.g.rotation.y = -a; const al = Math.sin(t * b.aleteo + b.f) * 0.9; b.alas[0].rotation.z = -al; b.alas[1].rotation.z = al;
    }
  };
}
