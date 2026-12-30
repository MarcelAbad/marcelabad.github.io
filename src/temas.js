// Escenarios de los circuitos con muros que no son la ciudad de neón (circuito.tema): 'fiesta' (Nochevieja en la montaña),
// 'japon' (cerezos), 'muelle' (puerto de contenedores) y 'luna'. Solo se ven: la física es la de la pista.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANCHO } from './track.js';

export const PALETAS_TEMA = {
  fiesta: { a: 0x5b6b96, b: 0x46557c, pino: [0x1f4a5a, 0x183d4d, 0x265768], cielo: 0x060a22, horiz: 0x2a2458, mont: 0x39436e, nieve: true, sol: 0xaab8ff, tierra: 0x5a6488, roca: 0x2e3350, montes: true },
  japon:  { a: 0x86c25c, b: 0x6fae4c, cielo: 0x6fb4ee, horiz: 0xffe3ee, mont: 0x8f9cc8, nieve: true, sol: 0xfff0e2, tierra: 0x9a8262, roca: 0x6e6a72, montes: true, hierba: true },
  muelle: { a: 0x80848c, b: 0x6b7078, cielo: 0x3b62ad, horiz: 0xffb47a, mont: 0x6a4a68, nieve: false, sol: 0xffc08a, tierra: 0x5f636b, roca: 0x3c4048 },
  luna:   { a: 0x9a9ca6, b: 0x767884, cielo: 0x010105, horiz: 0x0b0b18, mont: 0x4a4c58, nieve: false, sol: 0xf2f4ff, tierra: 0x74767f, roca: 0x41434d, piedras: true },
};
export const AVISOS_TEMA = {
  fiesta: ['MOUNTAIN JUMP', 'GORGE AHEAD'], japon: ['RIVER JUMP', 'TAKE OFF'],
  muelle: ['CONTAINER JUMP', 'GAP AHEAD'], luna: ['MOON JUMP', 'LOW GRAVITY'],
};

const M = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
const B = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });

export function decorarTema(scene, circuito, h) {
  const { rnd, alt, punto, lado, libre, texCartel } = h, tema = circuito.tema, anim = [];
  const L = circuito.largo, fosos = circuito.fosos || [], puestas = [];
  const enSalto = (x, z) => fosos.some((f) => circuito.pts.some((q) => q.s > f.a - 6 && q.s < f.b + 6 && (x - q.x) ** 2 + (z - q.z) ** 2 < 34 * 34));
  const enBarco = (x, z, r) => !!circuito.barco && circuito.pts.some((q) => q.s > circuito.barco.a - circuito.barco.rampa && q.s < circuito.barco.b + 8 && (x - q.x) ** 2 + (z - q.z) ** 2 < (13 + r) ** 2);
  const bajoPuente = (x, z, r) => !!circuito.cruce && circuito.pts.some((q) => q.alto > 1.5 && (x - q.x) ** 2 + (z - q.z) ** 2 < (11 + r) ** 2);
  const cabe = (x, z, r) => { if (enSalto(x, z) || enBarco(x, z, r) || bajoPuente(x, z, r) || !libre(x, z, r + 2.5) || puestas.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)) return false; puestas.push({ x, z, r }); return true; };
  // sitios a los dos lados del circuito (y hasta pasada la meta)
  const orilla = (paso, dmin, dmax, r, prob, fn) => { for (let s = 6; s < L + 96; s += paso) for (const l of [-1, 1]) { if (rnd() > prob) continue; const p = punto(Math.max(1, s + (rnd() - 0.5) * paso * 0.6)), [x, z] = lado(p, l * ((p.w || ANCHO) + dmin + rnd() * (dmax - dmin))); if (cabe(x, z, r)) fn(x, alt(x, z), z, p, l); } };
  const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2, radio = Math.max(circuito.maxX - circuito.minX, circuito.maxZ - circuito.minZ) / 2;
  const lejos = (n, fn) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.2832, d = radio * 0.5 + rnd() * 330, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (libre(x, z, 24)) fn(x, alt(x, z), z); } };
  // puntos donde se puede cruzar algo por encima de la calle
  const sobreCalle = (cada, fn) => { for (let s = 95, i = 0; s < L - 45; s += cada, i++) {
    const p = punto(s); if (p.alto || p.barco || (circuito.tunel && s > circuito.tunel[0] - 30 && s < circuito.tunel[1] + 12) || circuito.checks.some((c) => Math.abs(c - s) < 20) || fosos.some((f) => s > f.a - 125 && s < f.b + 45)) continue;
    if (circuito.cruce && (Math.abs(s - circuito.cruce.a) < 60 || Math.abs(s - circuito.cruce.b) < 40)) continue;
    if (circuito.ramas.some((r) => Math.abs(r.sA - s) < 22 || Math.abs(r.sB - s) < 22)) continue;
    fn(p, i, (p.w || ANCHO) + 2.2);
  } };
  // muchas copias de una pieza en una sola malla
  const copias = (geo, mat, lista, sombra) => { if (!lista.length) return null; const m = new THREE.InstancedMesh(geo, mat, lista.length), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), eu = new THREE.Euler();
    lista.forEach((o, i) => { q.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0)); e.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); mt.compose(v.set(o.x, o.y, o.z), q, e); m.setMatrixAt(i, mt); if (o.c !== undefined) m.setColorAt(i, c.set(o.c)); });
    m.castShadow = !!sombra; m.frustumCulled = false; scene.add(m); return m; };
  const malla = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  const caja = (w, a, d, mat, x, y, z, ry) => malla(new THREE.BoxGeometry(w, a, d), mat, x, y, z, ry);
  const cartel = (texto, color, w, x, y, z, ry) => malla(new THREE.PlaneGeometry(w, w / 4), B(0xffffff, { map: texCartel(texto, color, false), side: THREE.DoubleSide }), x, y, z, ry);
  const lienzo = (w, a, pinta, rep) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = a; pinta(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const aguaEnSaltos = (color, prof) => { for (const f of fosos) { const p = punto((f.a + f.b) / 2), m = malla(new THREE.PlaneGeometry(120, f.b - f.a + 6), M(color, { emissive: color, emissiveIntensity: 0.25 }), p.x, p.y - prof, p.z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.rumbo, 0);
    const brillos = []; for (let i = 0; i < 60; i++) { const [x, z] = lado(punto(f.a + rnd() * (f.b - f.a)), (rnd() - 0.5) * 80); brillos.push({ x, y: p.y - prof + 0.08, z, ry: p.rumbo, sx: 1 + rnd() * 2.5 }); }
    copias(new THREE.BoxGeometry(1, 0.04, 0.18), B(0xdff6ff), brillos); } };
  let matCantil = M(0x565a66);

  if (tema === 'fiesta') {
    matCantil = M(0x3d466a);
    // pinos nevados
    const troncos = [], copas = [], nieves = [];
    const pino = (x, y, z, k) => { troncos.push({ x, y: y + 0.8 * k, z, s: k }); [[2.2, 2.6, 2.2], [1.7, 2.3, 3.7], [1.15, 2.0, 5.1]].forEach(([r, a, alto]) => { copas.push({ x, y: y + alto * k, z, sx: r * k, sy: a * k, sz: r * k }); nieves.push({ x, y: y + (alto + a * 0.29) * k, z, sx: r * 0.5 * k, sy: a * 0.45 * k, sz: r * 0.5 * k }); }); };
    orilla(9, 4, 22, 2.2, 0.8, (x, y, z) => pino(x, y, z, 0.8 + rnd() * 0.6)); lejos(260, (x, y, z) => pino(x, y, z, 1.4 + rnd() * 1.4));
    copias(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 6), M(0x4a3526), troncos); copias(new THREE.ConeGeometry(1, 1, 8), M(0x24566a), copas); copias(new THREE.ConeGeometry(1, 1, 8), M(0xe8f0ff, { emissive: 0x2a3560 }), nieves);
    // casas con las ventanas encendidas
    const ventanas = lienzo(128, 96, (g) => { g.fillStyle = '#6a4632'; g.fillRect(0, 0, 128, 96); for (const [x, y] of [[14, 18], [54, 18], [94, 18], [14, 56], [94, 56]]) { g.fillStyle = '#ffcf6a'; g.fillRect(x, y, 22, 24); g.fillStyle = '#6a4632'; g.fillRect(x + 10, y, 2, 24); g.fillRect(x, y + 11, 22, 2); } g.fillStyle = '#3a2214'; g.fillRect(52, 52, 26, 44); });
    const matCasa = new THREE.MeshLambertMaterial({ map: ventanas, emissive: 0xffffff, emissiveMap: ventanas, emissiveIntensity: 0.55 });
    let casas = 0; orilla(16, 6.5, 17, 5, 0.95, (x, y, z, p, l) => { const w = 6 + rnd() * 4, a = 4 + rnd() * 2, ry = p.rumbo + (l > 0 ? -Math.PI / 2 : Math.PI / 2); casas++;
      caja(w, a, 5.5, matCasa, x, y + a / 2, z, ry); const t = malla(new THREE.CylinderGeometry(3.7, 3.7, w + 1, 3, 1), M(0xdfe8fb, { emissive: 0x222c55, flatShading: true }), x, y + a + 1.7, z, ry); t.rotation.order = 'YXZ'; t.rotation.z = Math.PI / 2; t.rotation.x = -Math.PI / 2; });
    // guirnaldas de luces sobre la calle
    const COL = [0xffd23a, 0xff4a5a, 0x4ae0ff, 0x7dff6a, 0xff7ae0], bombillas = [], cuerdas = [];
    sobreCalle(22, (p, i, w) => { for (let k = 0; k <= 22; k++) { const u = k / 22 * 2 - 1, [x, z] = lado(p, u * w); bombillas.push({ x, y: p.y + 8.2 - (1 - u * u) * 1.5, z, c: COL[(i + k) % COL.length] }); }
      for (const l of [-1, 1]) { const [x, z] = lado(p, l * w); cuerdas.push({ x, y: p.y + 4.1, z }); } });
    copias(new THREE.SphereGeometry(0.2, 7, 6), B(0xffffff), bombillas); copias(new THREE.BoxGeometry(0.18, 8.2, 0.18), M(0x3a2c24), cuerdas);
    // torre del reloj con las doce casi dadas, dentro del giro y visible desde todas partes
    { const esfera = lienzo(256, 256, (g) => { g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#b8862a'; g.stroke(); g.fillStyle = '#2a1c10'; g.font = '900 30px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let h = 1; h <= 12; h++) g.fillText(String(h), 128 + Math.sin(h / 12 * 6.2832) * 98, 128 - Math.cos(h / 12 * 6.2832) * 98); g.lineCap = 'round'; g.strokeStyle = '#2a1c10'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 70); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(108, 46); g.stroke(); });
      let hecha = 0; for (const frac of [0.4, 0.15, 0.7]) { if (hecha >= 2) break; const p = punto(L * frac); for (const o of [28, -28, 42, -42]) { const [x, z] = lado(p, o); if (!libre(x, z, 8)) continue; const y = alt(x, z); hecha++;
        caja(9, 34, 9, M(0x8a5a48, { emissive: 0x2a1410 }), x, y + 17, z, p.rumbo); caja(11, 11, 11, M(0xe8d8b8, { emissive: 0x3a3020 }), x, y + 38, z, p.rumbo); malla(new THREE.ConeGeometry(8.6, 12, 4), M(0x2e5a6a, { emissive: 0x0a1a22 }), x, y + 49.5, z, p.rumbo + Math.PI / 4);
        for (let k = 0; k < 4; k++) { const a = p.rumbo + k * Math.PI / 2; malla(new THREE.CircleGeometry(4.6, 32), B(0xffffff, { map: esfera }), x + Math.sin(a) * 5.62, y + 38, z + Math.cos(a) * 5.62, a); } break; } } }
    // norias de luces
    { const norias = []; for (const [frac, o] of [[0.27, 46], [0.62, -46], [0.88, 40]]) { const p = punto(L * frac), [x, z] = lado(p, o); if (!libre(x, z, 14)) continue; const y = alt(x, z) + 17, g = new THREE.Group(), rueda = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = p.rumbo + Math.PI / 2 * 0.7; scene.add(g); g.add(rueda);
        for (const r of [14, 9]) rueda.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 6, 48), B(r > 10 ? 0xff5ad0 : 0x4ae0ff)));
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, radio = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 0.12), B(0xffd23a)); radio.position.set(Math.cos(a) * 7, Math.sin(a) * 7, 0); radio.rotation.z = a; rueda.add(radio); const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), B([0xff4a5a, 0x7dff6a, 0xffd23a][k % 3])); cab.position.set(Math.cos(a) * 14, Math.sin(a) * 14, 0); rueda.add(cab); }
        for (const l of [-1, 1]) { const pata = new THREE.Mesh(new THREE.BoxGeometry(0.6, 19, 0.6), M(0x55607a)); pata.position.set(l * 5, -8, 0); pata.rotation.z = l * 0.5; g.add(pata); }
        norias.push(rueda); } anim.push((t) => { for (const r of norias) r.rotation.z = t * 0.35; }); }
    // puestos de mercado con toldo de rayas
    { const toldo = (c) => new THREE.MeshLambertMaterial({ map: lienzo(64, 16, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f0e8' : c; g.fillRect(i * 8, 0, 8, 16); } }) }), T2 = [toldo('#d8362a'), toldo('#2f8a5a'), toldo('#2f6ad8')];
      orilla(21, 2.9, 4.2, 1.7, 0.7, (x, y, z, p) => { const ry = p.rumbo, k = Math.floor(rnd() * 3); caja(1.8, 1.1, 3, M(0x6a4632), x, y + 0.55, z, ry); caja(2.6, 0.35, 3.6, T2[k], x, y + 2.9, z, ry); caja(1.4, 0.25, 2.6, B(0xffd98a), x, y + 1.25, z, ry); }); }
    // árboles de Navidad enormes llenos de luces
    { const luces = []; let n = 0; orilla(120, 9, 16, 5, 1, (x, y, z) => { for (let k = 0; k < 4; k++) malla(new THREE.ConeGeometry(4.6 - k * 0.95, 4.2, 10), M(0x1f6a46, { emissive: 0x082014 }), x, y + 3 + k * 2.3, z); for (let i = 0; i < 70; i++) { const u = rnd(), a = rnd() * 6.2832, r = 4.6 * (1 - u) * 0.95 + 0.2; luces.push({ x: x + Math.cos(a) * r, y: y + 1.6 + u * 11, z: z + Math.sin(a) * r, c: [0xffd23a, 0xff4a5a, 0x4ae0ff, 0xffffff][n++ % 4] }); } malla(new THREE.OctahedronGeometry(1), B(0xffe06a), x, y + 13.6, z); });
      copias(new THREE.SphereGeometry(0.22, 6, 5), B(0xffffff), luces); }
    // público con bengalas detrás de las barreras
    { const cuerpos = [], cabezas = [], bengalas = [], ROPA = [0xd8362a, 0x2f6ad8, 0x2ea86a, 0xf2b632, 0x8a4ac8, 0xe8e8e8];
      orilla(4.2, 2.6, 3.6, 0.5, 0.55, (x, y, z) => { cuerpos.push({ x, y: y + 0.75, z, c: ROPA[Math.floor(rnd() * 6)] }); cabezas.push({ x, y: y + 1.75, z }); if (rnd() < 0.3) bengalas.push({ x: x + 0.4, y: y + 2.4, z }); });
      copias(new THREE.BoxGeometry(0.55, 1.5, 0.35), M(0xffffff), cuerpos); copias(new THREE.SphereGeometry(0.28, 7, 6), M(0xe8b48a), cabezas); const b = copias(new THREE.IcosahedronGeometry(0.16, 0), B(0xfff2a0), bengalas); if (b) anim.push((t) => { b.material.color.setHSL(0.13, 1, 0.65 + 0.3 * Math.sin(t * 22)); }); }
    // nieve cayendo
    { const copos = []; for (let i = 0; i < 2200; i++) { const p = punto(rnd() * (L + 40)), [x, z] = lado(p, (rnd() - 0.5) * 34); copos.push({ x, z, y: p.y, f: rnd() * 10, v: 1 + rnd() }); }
      const im = copias(new THREE.OctahedronGeometry(0.07), B(0xffffff), copos.map((o) => ({ x: o.x, y: o.y + o.f, z: o.z }))), mt = new THREE.Matrix4();
      anim.push((t) => { copos.forEach((o, i) => { mt.makeTranslation(o.x + Math.sin(t + i) * 0.5, o.y + ((o.f - t * o.v) % 10 + 10) % 10, o.z); im.setMatrixAt(i, mt); }); im.instanceMatrix.needsUpdate = true; }); }
    const TXT = ['HAPPY NEW YEAR', '3 · 2 · 1 · GO', 'LAST DRIFT OF THE YEAR', 'SEE YOU NEXT YEAR'];
    sobreCalle(260, (p, i, w) => { cartel(TXT[i % TXT.length], [0xffd23a, 0xff5ad0, 0x4ae0ff, 0x7dff6a][i % 4], 13, p.x, p.y + 11, p.z, p.rumbo + Math.PI); });
    // fuegos artificiales: cohetes que suben y estallan, uno tras otro, por todo el valle y junto a la calle
    const chispa = lienzo(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
    const N = 110, dirs = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996, v = 0.75 + rnd() * 0.25; dirs.push([Math.cos(a) * r * v, y * v, Math.sin(a) * r * v]); }
    const cohetes = [];
    for (let i = 0; i < 60; i++) {
      const p = punto((i / 60) * (L + 60) + 30), [x, z] = lado(p, (i % 2 ? 1 : -1) * (18 + rnd() * 55));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const mat = new THREE.PointsMaterial({ size: 3.4, map: chispa, color: COL[i % COL.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const puntos = new THREE.Points(g, mat); puntos.position.set(x, p.y + 26 + rnd() * 22, z); puntos.frustumCulled = false; scene.add(puntos);
      cohetes.push({ puntos, g, mat, fase: rnd() * 10, dur: 2.2 + rnd() * 1.2, r: 13 + rnd() * 12, y: puntos.position.y });
    }
    anim.push((t) => { for (const c of cohetes) {
      const u = ((t + c.fase) % c.dur) / c.dur, a = c.g.attributes.position, sube = u < 0.22, k = sube ? 0 : 1 - Math.pow(1 - (u - 0.22) / 0.78, 3);
      for (let i = 0; i < N; i++) { const d = dirs[i]; if (sube) a.setXYZ(i, 0, -22 * (1 - u / 0.22) - (i % 8) * 0.25, 0); else a.setXYZ(i, d[0] * c.r * k, d[1] * c.r * k - 7 * k * k, d[2] * c.r * k); }
      a.needsUpdate = true; c.mat.opacity = sube ? 0.9 : Math.max(0, 1 - Math.pow((u - 0.22) / 0.78, 2)); c.mat.size = sube ? 1.6 : 3.4;
    } });
  }

  if (tema === 'japon') {
    matCantil = M(0x8a8690);
    const troncos = [], flores = [], ROSAS = [0xffb3d1, 0xff9ec6, 0xffd0e2, 0xf58ab8];
    const cerezo = (x, y, z, k) => { troncos.push({ x, y: y + 1.5 * k, z, s: k, rz: (rnd() - 0.5) * 0.2 }); for (let j = 0; j < 5; j++) flores.push({ x: x + (rnd() - 0.5) * 3 * k, y: y + (3.4 + rnd() * 1.7) * k, z: z + (rnd() - 0.5) * 3 * k, sx: (1.2 + rnd()) * k, sy: (0.9 + rnd() * 0.5) * k, sz: (1.2 + rnd()) * k, c: ROSAS[Math.floor(rnd() * 4)] }); };
    orilla(7, 4.5, 15, 2, 0.9, (x, y, z) => cerezo(x, y, z, 0.85 + rnd() * 0.5)); orilla(14, 16, 40, 3, 0.8, (x, y, z) => cerezo(x, y, z, 1.1 + rnd() * 0.6)); lejos(200, (x, y, z) => cerezo(x, y, z, 1.6 + rnd() * 1.2));
    copias(new THREE.CylinderGeometry(0.18, 0.34, 3, 6), M(0x5b3a32), troncos, true); copias(new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { flatShading: true, emissive: 0x3a1424 }), flores, true);
    // toriis: túneles de puertas rojas, cada una en su punto de la carretera y girada con ella (postes fuera de las barreras)
    const rojo = M(0xd8362a, { emissive: 0x4a0c08 }), negro = M(0x22201f), postes = [], pies = [], nuki = [], kasagi = [], tejas = [], placas = [];
    for (let s0 = 70, i = 0; s0 < L - 90; s0 += 165, i++) { const n = i % 2 ? 7 : 16;
      for (let k = 0; k < n; k++) { const p = punto(s0 + k * 3.6); if (circuito.checks.some((c) => Math.abs(c - p.s) < 8)) continue; const w = (p.w || ANCHO) + 2.9, ry = p.rumbo;
        for (const l of [-1, 1]) { const [x, z] = lado(p, l * w); postes.push({ x, y: p.y + 4.5, z, ry }); pies.push({ x, y: p.y + 0.4, z, ry }); }
        nuki.push({ x: p.x, y: p.y + 8.0, z: p.z, ry, sx: w * 2 + 1.4 }); kasagi.push({ x: p.x, y: p.y + 9.4, z: p.z, ry, sx: w * 2 + 3 }); tejas.push({ x: p.x, y: p.y + 9.9, z: p.z, ry, sx: w * 2 + 3.8 });
        if (k === 0) placas.push({ x: p.x, y: p.y + 8.7, z: p.z, ry }); } }
    copias(new THREE.CylinderGeometry(0.34, 0.42, 9.8, 10), rojo, postes, true); copias(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 10), negro, pies);
    copias(new THREE.BoxGeometry(1, 0.42, 0.45), rojo, nuki); copias(new THREE.BoxGeometry(1, 0.6, 0.75), rojo, kasagi); copias(new THREE.BoxGeometry(1, 0.32, 1.05), negro, tejas); copias(new THREE.BoxGeometry(1.2, 1.3, 0.5), negro, placas);
    // banderas verticales con caracteres, pegadas a la pista
    const nobori = (txt, fondo) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: lienzo(64, 256, (g) => { g.fillStyle = fondo; g.fillRect(0, 0, 64, 256); g.fillStyle = '#fff'; g.font = '900 46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...txt].forEach((c, i) => g.fillText(c, 32, 46 + i * 56)); }) });
    const BAND = [['桜吹雪道', '#d8362a'], ['峠最速伝', '#20335f'], ['京都花見', '#8a2a6a'], ['富士山麓', '#1f6a4a']].map(([t, c]) => nobori(t, c)), banderas = [[], [], [], []];
    orilla(19, 3.4, 4.2, 0.7, 0.8, (x, y, z, p) => banderas[Math.floor(rnd() * 4)].push({ x, y: y + 3, z, ry: p.rumbo }));
    banderas.forEach((l, i) => copias(new THREE.PlaneGeometry(1.1, 4.4), BAND[i], l));
    // casas tradicionales: paredes claras, ventanas de papel encendidas y tejado oscuro curvado
    const papel = lienzo(128, 64, (g) => { g.fillStyle = '#efe3cc'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffd98a'; g.fillRect(10, 16, 46, 36); g.fillRect(72, 16, 46, 36); g.fillStyle = '#5a3a28'; for (let x = 10; x <= 118; x += 15.5) g.fillRect(x, 14, 3, 40); for (const y of [14, 33, 52]) g.fillRect(8, y, 112, 3); g.fillRect(0, 0, 128, 6); });
    const matPared = new THREE.MeshLambertMaterial({ map: papel, emissive: 0xffffff, emissiveMap: papel, emissiveIntensity: 0.25 }), teja = M(0x2e3448, { flatShading: true });
    orilla(27, 8, 15, 5.5, 0.85, (x, y, z, p, l) => { const w = 6 + rnd() * 3, ry = p.rumbo + (l > 0 ? -Math.PI / 2 : Math.PI / 2); caja(w, 3.6, 4.6, matPared, x, y + 1.8, z, ry);
      for (const [aw, h, fondo] of [[w + 2.6, 0.45, 6.6], [w + 0.8, 1.1, 3.4]]) caja(aw, h, fondo, teja, x, y + 3.8 + (h > 1 ? 0.8 : 0), z, ry); caja(w * 0.55, 0.35, 0.5, M(0xd8362a), x, y + 5.7, z, ry); });
    // bambú en matas altas
    const canas = [], hojas = [];
    orilla(23, 6, 12, 3, 0.75, (x, y, z) => { for (let k = 0; k < 11; k++) { const bx = x + (rnd() - 0.5) * 4, bz = z + (rnd() - 0.5) * 4, h = 7 + rnd() * 5; canas.push({ x: bx, y: y + h / 2, z: bz, sy: h }); hojas.push({ x: bx, y: y + h, z: bz, sx: 0.9, sy: 1.6, sz: 0.9 }); } });
    copias(new THREE.CylinderGeometry(0.11, 0.14, 1, 6), M(0x9ac24a), canas); copias(new THREE.IcosahedronGeometry(0.8, 0), M(0x4f9a3a, { flatShading: true }), hojas);
    // ristras de farolillos sobre la calle
    const faroles = [], cables = [];
    for (let s = 40; s < L - 30; s += 31) { const p = punto(s), w = (p.w || ANCHO) + 2.2; for (let k = 0; k <= 12; k++) { const u = k / 12 * 2 - 1, [x, z] = lado(p, u * w); faroles.push({ x, y: p.y + 7.4 - (1 - u * u) * 1.1, z, c: k % 2 ? 0xff5a3a : 0xffd8a0 }); }
      for (const l of [-1, 1]) { const [x, z] = lado(p, l * w); cables.push({ x, y: p.y + 3.7, z }); } }
    copias(new THREE.SphereGeometry(0.34, 8, 7).scale(1, 1.3, 1), B(0xffffff), faroles); copias(new THREE.BoxGeometry(0.2, 7.4, 0.2), M(0x3a2420), cables);
    // carpas koi ondeando
    const koi = [];
    orilla(47, 5, 9, 1.5, 0.9, (x, y, z, p) => { caja(0.22, 11, 0.22, M(0xdddddd), x, y + 5.5, z, 0); [0xd8362a, 0x2f6ad8, 0x222222].forEach((c, k) => { const m = malla(new THREE.ConeGeometry(0.55, 3.4, 8, 1, true), M(c, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.3 }), x + 1.8, y + 10.4 - k * 1.3, z); m.rotation.z = Math.PI / 2; koi.push({ m, f: rnd() * 6 }); }); });
    anim.push((t) => { for (const k of koi) k.m.rotation.y = Math.sin(t * 3 + k.f) * 0.25; });
    // linternas de piedra y pagodas
    const bases = [], luces = [], techos = [];
    orilla(17, 3.6, 4.6, 0.6, 0.75, (x, y, z) => { bases.push({ x, y: y + 0.7, z }); luces.push({ x, y: y + 1.65, z }); techos.push({ x, y: y + 2.25, z, ry: Math.PI / 4 }); });
    copias(new THREE.CylinderGeometry(0.2, 0.32, 1.4, 6), M(0x9a96a0), bases); copias(new THREE.BoxGeometry(0.6, 0.5, 0.6), B(0xffdf8a), luces); copias(new THREE.ConeGeometry(0.75, 0.6, 4), M(0x6a6672), techos);
    orilla(95, 14, 30, 8, 1, (x, y, z, p) => { for (let k = 0; k < 4; k++) { const w = 8 - k * 1.3, yk = y + k * 4; caja(w * 0.62, 2.8, w * 0.62, M(0xf4ead8), x, yk + 1.4, z, p.rumbo); malla(new THREE.ConeGeometry(w * 0.78, 1.7, 4), M(0x8a2a32), x, yk + 3.5, z, p.rumbo + Math.PI / 4); } caja(0.25, 4, 0.25, M(0xd9a83a), x, y + 18, z, 0); });
    // el monte Fuji al fondo, delante de la recta final
    const pf = punto(L - 10), fx = pf.x + Math.sin(pf.rumbo) * 1150, fz = pf.z + Math.cos(pf.rumbo) * 1150;
    malla(new THREE.ConeGeometry(520, 360, 48, 1, true), M(0x6f7fb8, { fog: false, emissive: 0x39467a }), fx, pf.y + 160, fz);
    malla(new THREE.ConeGeometry(173, 120, 48, 1, true), M(0xffffff, { fog: false, emissive: 0x9aa4c8 }), fx, pf.y + 281, fz);
    aguaEnSaltos(0x3a9fd8, 9);
    sobreCalle(300, (p, i) => cartel(['SAKURA DRIFT', 'HOLD THE SLIDE', 'BLOSSOM RUN'][i % 3], 0xff7ab8, 12, p.x, p.y + 12.2, p.z, p.rumbo + Math.PI));
    // pétalos cayendo a lo largo del circuito
    const petalos = []; for (let i = 0; i < 1400; i++) { const p = punto(rnd() * (L + 40)), [x, z] = lado(p, (rnd() - 0.5) * 26); petalos.push({ x, z, y: p.y, f: rnd() * 8, v: 0.6 + rnd() * 0.9 }); }
    const im = copias(new THREE.PlaneGeometry(0.2, 0.14), B(0xffc4dc, { side: THREE.DoubleSide }), petalos.map((o) => ({ x: o.x, y: o.y + o.f, z: o.z }))), mt = new THREE.Matrix4(), eu = new THREE.Euler();
    anim.push((t) => { petalos.forEach((o, i) => { mt.makeRotationFromEuler(eu.set(t * 2 + i, t * 1.3 + i, 0)); mt.setPosition(o.x + Math.sin(t + i) * 0.7, o.y + ((o.f - t * o.v) % 8 + 8) % 8, o.z + Math.cos(t * 0.8 + i) * 0.7); im.setMatrixAt(i, mt); }); im.instanceMatrix.needsUpdate = true; });
  }

  if (tema === 'muelle') {
    const chapa = lienzo(64, 64, (g) => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 8) { g.fillStyle = '#9a9a9a'; g.fillRect(x, 4, 3, 56); g.fillStyle = '#f4f4f4'; g.fillRect(x + 3, 4, 2, 56); } g.strokeStyle = '#666'; g.lineWidth = 4; g.strokeRect(0, 0, 64, 64); });
    const matCont = new THREE.MeshLambertMaterial({ map: chapa }), COL = [0xd8462e, 0x2f7ed8, 0xf2b632, 0x2ea86a, 0x8a4ac8, 0xe8e8e8, 0xf06a1e], conts = [];
    const bases = [], pila = (x, y, z, ry, alto) => { bases.push({ x, y: y - 3.2, z, ry }); for (let k = 0; k < alto; k++) conts.push({ x, y: y + 1.45 + k * 2.9, z, ry: ry + (rnd() - 0.5) * 0.06, c: COL[Math.floor(rnd() * COL.length)] }); };
    orilla(12.5, 8.5, 10.5, 3.2, 0.85, (x, y, z, p) => pila(x, y, z, p.rumbo, 1 + Math.floor(rnd() * 3))); orilla(13, 16, 30, 6, 0.85, (x, y, z, p) => pila(x, y, z, p.rumbo + (rnd() < 0.3 ? Math.PI / 2 : 0), 2 + Math.floor(rnd() * 4)));
    copias(new THREE.BoxGeometry(2.6, 2.9, 12), matCont, conts, true);
    copias(new THREE.BoxGeometry(5, 6.4, 14), M(0x4a2e22), bases);   // cada pila sobre su muelle de madera
    matCantil = new THREE.MeshLambertMaterial({ map: chapa, color: 0xb0522e });
    // grúas pórtico a caballo de la calle
    const amarillo = M(0xf2b632, { emissive: 0x2a1c04 }), oscuro = M(0x2a2c34);
    sobreCalle(120, (p, i, w) => { const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rumbo; scene.add(g);
      const pz = (a, b, c, mat, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
      for (const l of [-1, 1]) for (const z of [-3, 3]) pz(0.7, 17, 0.7, amarillo, l * (w + 5.8), 8.5, z);
      for (const z of [-3, 3]) pz(w * 2 + 16, 1.2, 0.8, amarillo, 2, 17, z); for (const l of [-1, 1]) pz(0.7, 0.7, 6.7, amarillo, l * (w + 5.8), 12);
      pz(2.4, 1.4, 6.6, oscuro, -2, 16); pz(0.12, 4.6, 0.12, oscuro, -2, 13); pz(2.6, 2.9, 11, M(COL[i % COL.length], { map: chapa }), -2, 9.4);
    });
    // grúas grandes en el horizonte (los barcos y el mar van en escenas.js)
    lejos(14, (x, y, z) => { const rojo = M(0xc8402a); for (const d of [-14, 14]) caja(3, 70, 3, rojo, x + d, y + 35, z, 0); caja(34, 5, 5, rojo, x, y + 70, z, 0); caja(70, 3, 3, rojo, x + 20, y + 76, z, 0); caja(2, 2, 2, B(0xff3030), x + 54, y + 79, z, 0); });
    // bidones y avisos
    const bidones = []; orilla(16, 3.2, 3.8, 0.6, 0.7, (x, y, z) => bidones.push({ x, y: y + 0.65, z, c: COL[Math.floor(rnd() * 3)] })); copias(new THREE.CylinderGeometry(0.45, 0.45, 1.3, 10), M(0xffffff), bidones, true);
    aguaEnSaltos(0x1f6f8a, 11);
    sobreCalle(290, (p, i) => cartel(['CARGO DOCKS', 'FULL SPEED', 'DRIFT ZONE'][i % 3], 0xffd23a, 12, p.x, p.y + 20, p.z, p.rumbo + Math.PI));
  }

  if (tema === 'luna') {
    matCantil = M(0x6a6c78);
    const rocas = [], crateres = [];
    orilla(4, 2.6, 30, 1.4, 0.8, (x, y, z) => rocas.push({ x, y: y + 0.3, z, sx: 0.5 + rnd() * 1.4, sy: 0.4 + rnd(), sz: 0.5 + rnd() * 1.4, rx: rnd() * 3, ry: rnd() * 3 }));
    lejos(420, (x, y, z) => rocas.push({ x, y, z, sx: 3 + rnd() * 9, sy: 2 + rnd() * 7, sz: 3 + rnd() * 9, ry: rnd() * 3 }));
    orilla(12, 6, 34, 5, 0.9, (x, y, z) => crateres.push({ x, y: y + 0.25, z, s: 2.5 + rnd() * 4.5, rx: -Math.PI / 2 })); lejos(280, (x, y, z) => crateres.push({ x, y: y + 0.3, z, s: 8 + rnd() * 16, rx: -Math.PI / 2 }));
    copias(new THREE.DodecahedronGeometry(1, 0), M(0x8a8c98, { flatShading: true }), rocas, true); copias(new THREE.TorusGeometry(1, 0.26, 7, 22), M(0xc4c6d2), crateres); copias(new THREE.CircleGeometry(0.92, 22), M(0x45464f), crateres.map((o) => ({ ...o, y: o.y - 0.08 })));
    // base lunar: cúpulas encendidas, antenas y módulos
    orilla(95, 14, 30, 8, 1, (x, y, z, p) => { const r = 5 + rnd() * 3; malla(new THREE.SphereGeometry(r, 20, 10, 0, 6.2832, 0, Math.PI / 2), M(0xdfe4f0, { emissive: 0x20263a }), x, y, z);
      const aro = malla(new THREE.TorusGeometry(r * 0.99, 0.22, 6, 32), B(0x4ae0ff), x, y + 0.9, z); aro.rotation.x = Math.PI / 2;
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.2832; caja(1.1, 0.8, 0.2, B(0xffd98a), x + Math.sin(a) * r * 0.93, y + r * 0.34, z + Math.cos(a) * r * 0.93, a); }
      caja(0.3, 9, 0.3, M(0xaab0c0), x + r + 1.5, y + 4.5, z, 0); const plato = malla(new THREE.SphereGeometry(2, 14, 8, 0, 6.2832, 0, 1.1), M(0xeef0f8, { side: THREE.DoubleSide }), x + r + 1.5, y + 10.4, z); plato.rotation.x = Math.PI - 0.7; plato.rotation.y = p.rumbo; });
    orilla(140, 6, 9, 3, 1, (x, y, z, p) => { const oro = M(0xd9a83a, { emissive: 0x3a2a08 }); caja(3, 2, 3, oro, x, y + 2.4, z, p.rumbo); malla(new THREE.ConeGeometry(1.4, 2, 8), M(0xdfe4f0), x, y + 4.4, z); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const pata = caja(0.18, 2.8, 0.18, M(0x9aa0b0), x + a * 2, y + 1.1, z + b * 2, 0); pata.rotation.z = a * 0.4; pata.rotation.x = -b * 0.4; }
      caja(0.12, 4, 0.12, M(0xdddddd), x + 4.5, y + 2, z, 0); cartel('SIDEWAYS', 0x4ae0ff, 3.4, x + 6.2, y + 3.6, z, p.rumbo + Math.PI); });
    // astronautas saludando, rovers, cohetes en su rampa, cristales, platillos, Saturno y estrellas fugaces
    { const blanco = M(0xf2f4fa, { emissive: 0x2a2e3a }), visor = B(0xffb83a), brazos = [];
      orilla(17, 2.8, 6, 1.2, 0.75, (x, y, z, p, l) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = p.rumbo + (l > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(g);
        const pz = (geo, mat, a, b, c) => { const m = new THREE.Mesh(geo, mat); m.position.set(a, b, c); g.add(m); return m; };
        pz(new THREE.BoxGeometry(0.8, 1, 0.55), blanco, 0, 1.25, 0); pz(new THREE.BoxGeometry(0.55, 0.75, 0.3), M(0xaab0c0), 0, 1.35, -0.42); pz(new THREE.SphereGeometry(0.42, 12, 10), blanco, 0, 2.05, 0); pz(new THREE.SphereGeometry(0.3, 10, 8), visor, 0, 2.05, 0.2);
        for (const k of [-0.22, 0.22]) pz(new THREE.BoxGeometry(0.3, 0.75, 0.32), blanco, k, 0.38, 0); pz(new THREE.BoxGeometry(0.24, 0.8, 0.24), blanco, -0.55, 1.2, 0);
        const b = pz(new THREE.BoxGeometry(0.24, 0.85, 0.24).translate(0, 0.4, 0), blanco, 0.52, 1.55, 0); b.rotation.z = -0.6; brazos.push({ b, f: rnd() * 6 }); });
      anim.push((t) => { for (const a of brazos) a.b.rotation.z = -0.6 + Math.sin(t * 6 + a.f) * 0.45; }); }
    orilla(70, 5, 9, 2.4, 0.85, (x, y, z, p) => { const ry = p.rumbo + rnd() * 2, gris = M(0xb8bcc8, { emissive: 0x1a1c24 }); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
      const pz = (geo, mat, a, b, c) => { const m = new THREE.Mesh(geo, mat); m.position.set(a, b, c); g.add(m); return m; };
      pz(new THREE.BoxGeometry(2, 0.6, 3.2), gris, 0, 1, 0); pz(new THREE.BoxGeometry(2.6, 0.08, 1.6), M(0x1f3a8a, { emissive: 0x0a1650 }), 0, 2.2, -0.8); pz(new THREE.BoxGeometry(0.12, 1.4, 0.12), gris, 0.6, 1.9, 1); pz(new THREE.BoxGeometry(0.5, 0.35, 0.4), B(0x4ae0ff), 0.6, 2.7, 1);
      for (const a of [-1.2, 1.2]) for (const c of [-1.2, 0, 1.2]) { const r = pz(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12), M(0x2a2c34), a, 0.45, c); r.rotation.z = Math.PI / 2; } });
    orilla(260, 24, 34, 10, 1, (x, y, z) => { const blanco = M(0xeef0f8, { emissive: 0x222636 }), rojo = M(0xd8462e, { emissive: 0x3a0a04 });
      malla(new THREE.CylinderGeometry(2.6, 2.6, 22, 16), blanco, x, y + 14, z); malla(new THREE.ConeGeometry(2.6, 7, 16), rojo, x, y + 28.5, z); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const al = caja(0.3, 6, 3, rojo, x + Math.sin(a) * 3.6, y + 5, z + Math.cos(a) * 3.6, a); al.rotation.order = 'YXZ'; }
      for (let k = 0; k < 9; k++) { caja(0.4, 3.6, 0.4, M(0x8a8e9a), x + 5.5, y + 1.8 + k * 3.4, z, 0); caja(3, 0.25, 0.25, M(0x8a8e9a), x + 4.1, y + 3.4 + k * 3.4, z, 0); } caja(0.6, 0.6, 0.6, B(0xff3030), x + 5.5, y + 32, z, 0); });
    { const cristales = []; orilla(15, 4, 18, 1.6, 0.5, (x, y, z) => { const c = rnd() < 0.5 ? 0x4ae0ff : 0xb06aff; for (let k = 0; k < 5; k++) cristales.push({ x: x + (rnd() - 0.5) * 1.6, y: y + 0.6, z: z + (rnd() - 0.5) * 1.6, sx: 0.25 + rnd() * 0.25, sy: 0.9 + rnd() * 1.6, sz: 0.25 + rnd() * 0.25, rz: (rnd() - 0.5) * 0.8, rx: (rnd() - 0.5) * 0.8, c }); });
      copias(new THREE.OctahedronGeometry(1, 0), B(0xffffff), cristales); }
    { const ovnis = []; for (let i = 0; i < 7; i++) { const p = punto((i + 0.5) / 7 * L), [x, z] = lado(p, (i % 2 ? 1 : -1) * (18 + rnd() * 22)), g = new THREE.Group(); scene.add(g);
        const disco = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 12), M(0x9aa0b4, { emissive: 0x20243a })); disco.scale.y = 0.28; g.add(disco); const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, 6.2832, 0, Math.PI / 2), B(0x7dfff0)); cupula.position.y = 0.6; g.add(cupula);
        const haz = new THREE.Mesh(new THREE.CylinderGeometry(1, 4.5, 16, 16, 1, true), B(0x7dff9a, { transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); haz.position.y = -8.5; g.add(haz);
        ovnis.push({ g, x, z, y: p.y + 17, f: rnd() * 6 }); }
      anim.push((t) => { for (const o of ovnis) { o.g.position.set(o.x + Math.sin(t * 0.5 + o.f) * 6, o.y + Math.sin(t * 1.7 + o.f) * 1.2, o.z + Math.cos(t * 0.4 + o.f) * 6); o.g.rotation.y = t * 1.5; } }); }
    { const pf = punto(L * 0.6), x = pf.x - 1100, z = pf.z + 900; malla(new THREE.SphereGeometry(110, 32, 24), B(0xe0b878, { fog: false }), x, 380, z); const aro = malla(new THREE.RingGeometry(140, 215, 64), B(0xc8a890, { fog: false, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }), x, 380, z); aro.rotation.x = 1.25; aro.rotation.y = 0.35; }
    { const fugaces = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(34, 0.7, 0.7), B(0xfff6d0, { fog: false, transparent: true })); m.rotation.z = -0.45; scene.add(m); fugaces.push({ m, a: rnd() * 6.2832, f: rnd() * 8, h: 120 + rnd() * 250 }); }
      anim.push((t) => { for (const s of fugaces) { const u = ((t + s.f) % 4) / 4; s.m.visible = u < 0.35; s.m.position.set(cx + Math.cos(s.a) * 800 + u * 700, s.h - u * 330, cz + Math.sin(s.a) * 800); s.m.material.opacity = 1 - u / 0.35; } }); }
    // arcos de energía sobre la calle
    const aros = []; sobreCalle(130, (p, i, w) => { for (let k = 0; k < 4; k++) { const q = punto(p.s + k * 8), m = malla(new THREE.TorusGeometry(w + 0.6, 0.22, 6, 40, Math.PI), B([0x4ae0ff, 0x9a6bff][(i + k) % 2]), q.x, q.y, q.z, q.rumbo); aros.push({ m, k }); } });
    anim.push((t) => { for (const a of aros) a.m.scale.setScalar(1 + 0.05 * Math.sin(t * 5 - a.k * 1.4)); });
    // la Tierra, enorme, delante de la salida, y las estrellas
    const tierra = lienzo(1024, 512, (g) => { g.fillStyle = '#1c5fd0'; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 260; i++) { const x = rnd() * 1024, y = 90 + rnd() * 330; g.fillStyle = rnd() < 0.7 ? '#2f9a54' : '#b59a5e'; g.beginPath(); g.ellipse(x, y, 8 + rnd() * 46, 6 + rnd() * 26, rnd() * 3, 0, 7); g.fill(); }
      g.fillStyle = '#eef4ff'; g.fillRect(0, 0, 1024, 34); g.fillRect(0, 478, 1024, 34); g.globalAlpha = 0.55; for (let i = 0; i < 150; i++) { g.beginPath(); g.ellipse(rnd() * 1024, rnd() * 512, 20 + rnd() * 80, 4 + rnd() * 12, rnd() * 0.6 - 0.3, 0, 7); g.fill(); } });
    const p0 = punto(1), globo = malla(new THREE.SphereGeometry(190, 48, 32), B(0xffffff, { map: tierra, fog: false }), p0.x + Math.sin(p0.rumbo) * 1500 + Math.cos(p0.rumbo) * 320, 430, p0.z + Math.cos(p0.rumbo) * 1500 - Math.sin(p0.rumbo) * 320);
    malla(new THREE.SphereGeometry(204, 32, 24), B(0x4aa8ff, { transparent: true, opacity: 0.22, fog: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }), globo.position.x, globo.position.y, globo.position.z);
    anim.push((t) => { globo.rotation.y = t * 0.03; });
    const est = new Float32Array(2400 * 3); for (let i = 0; i < 2400; i++) { const a = rnd() * 6.2832, e = rnd() * 1.4 + 0.03, r = 1900; est.set([cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r], i * 3); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(est, 3)); scene.add(new THREE.Points(ge, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffffff, fog: false })));
    // resplandor azul en el fondo de los cráteres que se saltan
    for (const f of fosos) { const p = punto((f.a + f.b) / 2), m = malla(new THREE.PlaneGeometry(90, f.b - f.a), B(0x3a6aff, { transparent: true, opacity: 0.5 }), p.x, p.y - 16, p.z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.rumbo, 0); }
    sobreCalle(310, (p, i) => cartel(['LOW GRAVITY', 'FLY HIGH', 'MOON BASE 1'][i % 3], 0x4ae0ff, 12, p.x, p.y + 11.5, p.z, p.rumbo + Math.PI));
  }

  return { matCantil, animar: (t) => { for (const f of anim) f(t); } };
}
