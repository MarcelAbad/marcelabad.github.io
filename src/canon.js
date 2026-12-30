// Aspecto de cañón espectacular (circuito.canon): agujas y mesas de roca gigantes, arcos sobre la carretera, el esqueleto de
// una serpiente colosal (Sidewinder), postes junto al asfalto (dan sensación de velocidad), globos, sol enorme y polvo dorado.
// Solo se ve: no cambia la física ni las colisiones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANCHO, mulberry32 } from './track.js';

const CAPAS = [0x8e3424, 0xb4472c, 0xd0673a, 0xe2894a, 0xa83c2a, 0xf0ad6a];

function pintar(g, f) {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i), i); c.set([col.r, col.g, col.b], i * 3); }
  n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('uv'); n.computeVertexNormals(); return n;
}
const estratos = (g, base = 0, alto = 3.2) => pintar(g, (c, x, y) => c.setHex(CAPAS[((Math.floor((y + base) / alto) % CAPAS.length) + CAPAS.length) % CAPAS.length]));
const liso = (g, hex, var_ = 0.12) => pintar(g, (c, x, y, z) => c.setHex(hex).multiplyScalar(1 - var_ / 2 + var_ * Math.abs(Math.sin(x * 1.7 + y * 2.3 + z * 1.1))));

function texSuave() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
}

// aguja o mesa de roca: cilindro facetado y torcido, con estratos
function aguja(rnd, R, H) {
  const g = new THREE.CylinderGeometry(R * (0.45 + rnd() * 0.3), R, H, 9, Math.max(4, Math.round(H / 4)));
  const p = g.attributes.position, f = rnd() * 6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), an = Math.atan2(z, x), capa = Math.floor((y + H / 2) / 3.2);
    const k = 1 + 0.16 * Math.sin(an * 3 + f + y * 0.11) + 0.13 * Math.sin(capa * 2.7 + f);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.translate(0, H / 2, 0); return g;
}

export function decorarCanon(scene, circuito) {
  const rnd = mulberry32(circuito.semilla * 53 + 9), suave = texSuave();
  const alt = (x, z) => circuito.alturaTerreno(x, z);
  const rocas = [], huesos = [], postes = [], luces = [];
  const matRoca = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // ¿libre de carretera (cualquier piso y atajos) en un radio r?
  const libre = (x, z, r) => { for (const q of circuito.todos) { const dx = x - q.x, dz = z - q.z, m = r + (q.w || ANCHO); if (dx * dx + dz * dz < m * m) return false; } return true; };
  const punto = (s) => circuito.pts.find((q) => q.s >= s);
  const lado = (p, o) => [p.x + Math.cos(p.rumbo) * o, p.z - Math.sin(p.rumbo) * o];

  // ---------- agujas y mesas gigantes a los dos lados ----------
  const puestas = [];
  const roca = (x, z, R, H) => { const g = aguja(rnd, R, H); g.rotateY(rnd() * 6.28); g.translate(x, alt(x, z) - 2, z); rocas.push(estratos(g)); puestas.push({ x, z, R }); };
  for (let s = 0; s < circuito.largo + 60; s += 17) for (const l of [-1, 1]) {
    const p = punto(Math.min(s, circuito.largo)), R = 3.5 + rnd() * 6, d = 22 + rnd() * 34, [x, z] = lado(p, l * d);
    if (libre(x, z, R + 9) && !puestas.some((o) => Math.hypot(o.x - x, o.z - z) < o.R + R)) roca(x, z, R, 14 + rnd() * rnd() * 46);
  }
  const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2;
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.2832 + rnd() * 0.1, d = 420 + rnd() * 260, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; const g = aguja(rnd, 30 + rnd() * 55, 70 + rnd() * 130); g.translate(x, -12, z); rocas.push(estratos(g, 0, 11)); }

  // ---------- arcos naturales de roca sobre la carretera ----------
  const cabeArco = (p, medio) => !p.alto && [-1, 1].every((l) => { const [x, z] = lado(p, l * medio); return libre(x, z, 2.6); }) && (!circuito.cruce || (Math.abs(p.s - circuito.cruce.b) > 45 && Math.abs(p.s - circuito.cruce.a) > 45));
  const orientar = (g, p, y) => { g.rotateY(p.rumbo); g.translate(p.x, y, p.z); return g; };
  const arcos = [];
  for (const ideal of [95, 335, 790, 930, 1080]) for (let d = 0; d < 60; d += 4) {
    const s = ideal + (d % 8 ? -d : d), p = punto(Math.max(20, s)); if (!p || !cabeArco(p, 10.5) || arcos.some((a) => Math.abs(a - p.s) < 90) || circuito.checks.some((c) => Math.abs(c - p.s) < 25)) continue;
    const g = new THREE.TorusGeometry(10.5, 2.9, 8, 22, Math.PI);
    const v = g.attributes.position, f = rnd() * 6;
    for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), k = 1 + 0.1 * Math.sin(x * 0.9 + f) + 0.08 * Math.sin(y * 1.4 + f); v.setX(i, x * k); v.setY(i, y * k * 1.05); v.setZ(i, v.getZ(i) * (1.35 + 0.35 * Math.sin(x * 0.5 + y * 0.7))); }
    rocas.push(estratos(orientar(g, p, p.y - 0.8), 0, 1.7));
    for (const l of [-1, 1]) { const [x, z] = lado(p, l * 13); if (libre(x, z, 4)) roca(x, z, 4, 9 + rnd() * 7); }
    arcos.push(p.s); break;
  }

  // ---------- la serpiente de cascabel (Sidewinder): cabeza levantada junto a la carretera y el cuerpo pasando por encima ----------
  const p = punto(646);
  if (p && cabeArco(p, 9)) {
    const local = (x, y, z) => new THREE.Vector3(p.x + Math.cos(p.rumbo) * x + Math.sin(p.rumbo) * z, p.y + y, p.z - Math.sin(p.rumbo) * x + Math.cos(p.rumbo) * z);
    const VERDE = new THREE.Color(0x3f9e3a), OSCURO = new THREE.Color(0x143d1c), AMARILLO = new THREE.Color(0xffd23a), TRIPA = new THREE.Color(0xfff0b8);
    // cuerpo: tubo grueso con rombos a la espalda y tripa clara a rayas
    const curva = new THREE.CatmullRomCurve3([[10.8, 12.2, -2.2], [12.4, 8.6, -0.5], [13, 4, 2], [12.8, 3.6, 5.5], [11.6, 8.6, 8], [7.5, 11.4, 9], [0, 11.6, 10], [-8, 10.4, 12], [-11.5, 4, 14], [-12.5, -3, 17], [-11.5, 3, 21], [-7, 9.6, 23], [0, 10.6, 24.5], [7, 9.6, 26], [11, 3, 28], [12, -2.5, 31], [12, 1, 35], [13.5, 1, 39], [13, 4.5, 41]].map((v) => local(...v)), false, 'centripetal');
    const N = 220, L = 16, pos = [], cols = [], idx = [], marcos = curva.computeFrenetFrames(N, false), q = new THREE.Vector3(), nor = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const u = i / N, r = u < 0.06 ? 1.7 + u * 8 : u < 0.6 ? 2.2 : 2.2 - (u - 0.6) * 4.4; curva.getPointAt(u, q);
      for (let j = 0; j <= L; j++) {
        const an = j / L * Math.PI * 2; nor.copy(marcos.normals[i]).multiplyScalar(Math.cos(an)).addScaledVector(marcos.binormals[i], Math.sin(an));
        pos.push(q.x + nor.x * r, q.y + nor.y * r, q.z + nor.z * r);
        const banda = (i % 14) / 14, rombo = Math.abs(banda - 0.5) * 2 + (1 - Math.max(0, nor.y)) * 0.9;
        if (nor.y < -0.35) col.copy(TRIPA).multiplyScalar(i % 4 < 1 ? 0.72 : 1); else if (rombo < 0.55) col.copy(OSCURO); else if (rombo < 0.85) col.copy(AMARILLO); else col.copy(VERDE);
        cols.push(col.r, col.g, col.b);
        if (i < N && j < L) { const k = i * (L + 1) + j; idx.push(k, k + L + 1, k + 1, k + 1, k + L + 1, k + L + 2); }
      }
    }
    const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gc.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); gc.setIndex(idx); gc.computeVertexNormals();
    const cuerpo = new THREE.Mesh(gc, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0c2208 })); cuerpo.castShadow = true; scene.add(cuerpo);
    // cascabel en la punta de la cola
    const fin = curva.getPointAt(1), dir = curva.getTangentAt(1);
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.0 - k * 0.1, 8, 6), new THREE.MeshLambertMaterial({ color: k % 2 ? 0xc98a2e : 0xf2c14a })); m.position.copy(fin).addScaledVector(dir, k * 0.95); m.scale.y = 0.65; scene.add(m); }
    // cabeza: boca abierta mirando al que llega, ojos amarillos, colmillos, lengua partida y cuernos
    const cab = new THREE.Group();
    const pieza = (g, color, x, y, z, luz = 0) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, emissive: luz })); m.position.set(x, y, z); m.castShadow = true; cab.add(m); return m; };
    const bola = (rx, ry, rz, color, x, y, z, luz) => pieza(new THREE.SphereGeometry(1, 18, 12).scale(rx, ry, rz), color, x, y, z, luz);
    bola(4.3, 2.2, 4.6, 0x3f9e3a, 0, 0.9, 1.2, 0x0c2208);          // cráneo, ancho y triangular
    bola(2.9, 1.5, 3.6, 0x46ad40, 0, 0.6, 4.4, 0x0c2208);          // hocico
    bola(2.6, 0.55, 3.8, 0xd83a5a, 0, -0.55, 3.6, 0x3a0812);       // paladar
    const abajo = new THREE.Group(); abajo.position.set(0, -1.4, 0.6); abajo.rotation.x = 0.55; cab.add(abajo);
    const enBaja = (g, color, x, y, z, luz = 0) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, emissive: luz })); m.position.set(x, y, z); abajo.add(m); return m; };
    enBaja(new THREE.SphereGeometry(1, 18, 12).scale(2.9, 0.9, 4), 0xfff0b8, 0, -0.5, 2.8, 0x2a2410);   // mandíbula
    enBaja(new THREE.SphereGeometry(1, 18, 12).scale(2.4, 0.45, 3.5), 0xd83a5a, 0, 0.1, 2.9, 0x3a0812);
    enBaja(new THREE.BoxGeometry(0.55, 0.18, 4.2), 0xff1f3d, 0, 0.65, 6.6, 0x660010);                   // lengua
    for (const l of [-1, 1]) {
      const punta = enBaja(new THREE.ConeGeometry(0.3, 2.4, 6), 0xff1f3d, l * 0.6, 0.65, 9.4, 0x660010); punta.rotation.set(Math.PI / 2, 0, -l * 0.45);
      const colm = pieza(new THREE.ConeGeometry(0.42, 3.4, 8), 0xffffff, l * 1.8, -2.0, 6.3, 0x555555); colm.rotation.x = Math.PI - 0.15;
      bola(1.25, 1.25, 1.1, 0xffd21a, l * 2.7, 2.1, 4.1, 0x8a6a00);       // ojo
      bola(0.28, 1.0, 0.25, 0x100804, l * 2.95, 2.15, 5.1);               // pupila vertical
      const ceja = bola(1.6, 0.45, 1.5, 0x2c6f2a, l * 2.75, 3.35, 4.0); ceja.rotation.z = -l * 0.35;
      const cuerno = pieza(new THREE.ConeGeometry(0.6, 2.4, 6), 0xffd23a, l * 3.2, 4.3, 3.2); cuerno.rotation.z = -l * 0.45;
      bola(0.3, 0.3, 0.3, 0x0c1a08, l * 0.9, 1.3, 7.85);                  // nariz
    }
    cab.position.copy(local(10.6, 12.6, -3)); cab.rotation.set(0.22, p.rumbo + Math.PI + 0.42, 0, 'YXZ'); cab.scale.setScalar(1.15); scene.add(cab);
  }

  // ---------- postes reflectantes pegados al asfalto: pasan rápido y se nota la velocidad ----------
  for (let s = 8; s < circuito.largo + 20; s += 7) {
    const p = punto(Math.min(s, circuito.largo)); if (p.alto) continue;
    for (const l of [-1, 1]) {
      const [x, z] = lado(p, l * ((p.w || ANCHO) + 1.9)); if (!libre(x, z, 1) || circuito.enRama(x, z, 7)) continue;
      const palo = new THREE.BoxGeometry(0.2, 1.3, 0.2); palo.translate(x, p.y + 0.65, z); postes.push(liso(palo, 0xf4ead2, 0));
      const cab = new THREE.BoxGeometry(0.28, 0.34, 0.28); cab.translate(x, p.y + 1.42, z); postes.push(liso(cab, (Math.round(s / 7) % 2) ? 0xff3b1f : 0xffc21a, 0));
    }
  }

  const poner = (lista, mat, sombra) => { if (!lista.length) return; const m = new THREE.Mesh(mergeGeometries(lista), mat); m.castShadow = sombra; m.receiveShadow = true; scene.add(m); };
  for (let i = 0; i < rocas.length; i += 30) poner(rocas.slice(i, i + 30), matRoca, false);   // en lotes para que se descarten los que no se ven
  poner(huesos, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a2a18 }), true);
  for (let i = 0; i < postes.length; i += 40) poner(postes.slice(i, i + 40), new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  for (const [x, z, y] of luces) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color: 0xffa424, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); b.position.set(x, y, z); b.scale.set(3, 3, 1); scene.add(b); }

  // ---------- sol enorme al fondo ----------
  const p0 = circuito.pts[1], p1 = circuito.pts[circuito.pts.length - 1], hx = p1.x - p0.x, hz = p1.z - p0.z, hl = Math.hypot(hx, hz) || 1;
  for (const [esc, color, op] of [[330, 0xfff0b0, 1], [720, 0xff7a2a, 0.7], [1500, 0xff3d55, 0.28]]) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.set(cx + hx / hl * 1500, 170, cz + hz / hl * 1500); m.scale.set(esc, esc, 1); scene.add(m);
  }

  // ---------- globos aerostáticos ----------
  const globos = [];
  const COL = [[0xff3b52, 0xffd23a], [0x19c3d6, 0xfff3d0], [0x8a4dff, 0xff9a2a], [0x2fbf5a, 0xfff3d0], [0xff7a1a, 0x7a1f4a]];
  for (let i = 0; i < 9; i++) {
    const [a, b] = COL[i % COL.length], g = new THREE.Group();
    const tela = new THREE.SphereGeometry(7, 16, 12); tela.scale(1, 1.18, 1);
    const franjas = pintar(tela, (c, x, y, z) => c.setHex((Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) % 2) ? a : b));
    g.add(new THREE.Mesh(franjas, new THREE.MeshBasicMaterial({ vertexColors: true })));
    const cesta = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), new THREE.MeshBasicMaterial({ color: 0x5a3820 })); cesta.position.y = -11.5; g.add(cesta);
    const p = punto(circuito.largo * (i + 0.5) / 9), [x, z] = lado(p, (i % 2 ? 1 : -1) * (45 + rnd() * 70));
    g.position.set(x, 38 + rnd() * 45, z); scene.add(g); globos.push({ g, y: g.position.y, f: rnd() * 6 });
  }

  // ---------- polvo dorado alrededor de la cámara ----------
  const t = { value: 0 }, n = 600, pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = rnd() * 90;
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const polvo = new THREE.Points(gp, new THREE.ShaderMaterial({ uniforms: { t }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float t; varying float vA; void main() { float f = fract(position.x * 0.137 + position.z * 0.291); vec3 q = position + vec3(t * (1.5 + f * 2.0), sin(t * 0.8 + position.x) * 0.8, t * 0.7); q = mod(q - cameraPosition + 45.0, 90.0) - 45.0 + cameraPosition; vec4 v = viewMatrix * vec4(q, 1.0); float d = -v.z; vA = smoothstep(2.0, 8.0, d) * (1.0 - smoothstep(30.0, 45.0, d)); gl_PointSize = (0.05 + 0.06 * f) * projectionMatrix[1][1] * 500.0 / max(1.0, d); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 0.72, 0.36, 0.8 * vA * (1.0 - smoothstep(0.2, 0.5, d))); }' }));
  polvo.frustumCulled = false; polvo.renderOrder = 3; scene.add(polvo);

  return (seg) => { t.value = seg; for (const o of globos) o.g.position.y = o.y + Math.sin(seg * 0.35 + o.f) * 3; };
}
