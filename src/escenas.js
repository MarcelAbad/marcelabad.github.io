// Piezas propias de cada mapa de los circuitos 31-12 a 3-1. Solo se ven: la física está en track.js y car.js.
import * as THREE from 'three';
import { ANCHO, mulberry32, alturaPeralte } from './track.js';
import { decorarTema } from './temas.js';
import { texCartel } from './ciudad.js';

const M = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
const B = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });

export function decorarEscena(scene, circuito) {
  const tema = circuito.tema; if (!tema) return null;
  const rnd = mulberry32(circuito.semilla * 53 + 9), pts = circuito.pts, L = circuito.largo, anim = [];
  const punto = (s) => pts.find((q) => q.s >= s) || pts[pts.length - 1];
  const lado = (p, o) => [p.x + Math.cos(p.rumbo) * o, p.z - Math.sin(p.rumbo) * o];
  const alt = (x, z) => circuito.alturaTerreno(x, z);
  const libre = (x, z, r) => { for (const q of circuito.todos) { const dx = x - q.x, dz = z - q.z, m = r + (q.w || ANCHO); if (dx * dx + dz * dz < m * m) return false; } return true; };
  const enSalto = (s) => (circuito.fosos || []).some((f) => s > f.a - 4 && s < f.b + 4);
  const enRama = (s) => circuito.ramas.some((r) => Math.abs(r.sA - s) < 14 || Math.abs(r.sB - s) < 14);
  const grupo = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  const en = (g, geo, mat, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const caja = (g, a, b, c, mat, x, y, z = 0) => en(g, new THREE.BoxGeometry(a, b, c), mat, x, y, z);
  const copias = (geo, mat, lista) => { if (!lista.length) return; const m = new THREE.InstancedMesh(geo, mat, lista.length), mt = new THREE.Matrix4(), c = new THREE.Color();
    lista.forEach((o, i) => { mt.makeRotationY(o.ry || 0); mt.setPosition(o.x, o.y, o.z); m.setMatrixAt(i, mt); if (o.c !== undefined) m.setColorAt(i, c.set(o.c)); }); m.frustumCulled = false; scene.add(m); };

  if (!circuito.ciudad) { const t = decorarTema(scene, circuito, { rnd: mulberry32(circuito.semilla * 97 + 3), alt, punto, lado, libre, texCartel }); anim.push(t.animar); }

  // balizas pegadas a la pista: lo que pasa rápido al lado es lo que da sensación de velocidad
  const BAL = { fiesta: { paso: 9, fuera: 2.3, h: 3.2, palo: 0x2a2030, luz: [0xffd23a, 0xff5a6a], r: 0.28 }, japon: { paso: 8, fuera: 2.7, h: 2.2, palo: 0x5b2a22, luz: [0xff6a3a, 0xffb04a], r: 0.3 },
    muelle: { paso: 6, fuera: 4.2, h: 1.3, palo: 0x23252c, luz: [0xffd23a, 0xf2f2f2], r: 0.24 }, luna: { paso: 7, fuera: 0.9, h: 1.7, palo: 0xb8bcc8, luz: [0x4ae0ff, 0x9a6bff], r: 0.26 } }[tema];
  if (BAL) { const palos = [], luces = [];
    for (let s = 14, i = 0; s < L + 40; s += BAL.paso, i++) { const p = punto(s); if ((p.alto && !circuito.borde) || p.barco || enSalto(p.s) || enRama(p.s) || (circuito.tunel && p.s > circuito.tunel[0] && p.s < circuito.tunel[1])) continue;
      for (const l of [-1, 1]) { const o = l * ((p.w || ANCHO) + BAL.fuera), [x, z] = lado(p, o); if (!libre(x, z, BAL.fuera * 0.5)) continue; const y = p.y + alturaPeralte(p, o);
        palos.push({ x, y: y + BAL.h / 2, z }); luces.push({ x, y: y + BAL.h, z, c: BAL.luz[(i >> 2) % 2] }); } }
    copias(new THREE.BoxGeometry(0.16, BAL.h, 0.16), M(BAL.palo), palos); copias(new THREE.SphereGeometry(BAL.r, 8, 6), B(0xffffff), luces); }

  // las 12 campanadas: arco dorado con su número
  for (const t of (circuito.turbos || []).filter((t) => t.n)) {
    const g = grupo(t.x, t.y, t.z, t.rumbo), w = t.semi + 0.4, col = t.n === 12 ? 0xff4a5a : 0xffc21a;
    const aro = en(g, new THREE.TorusGeometry(w, 0.45, 8, 40, Math.PI), B(col), 0, 0.2);
    en(g, new THREE.TorusGeometry(w + 0.8, 0.14, 6, 40, Math.PI), B(0xfff6c0), 0, 0.2);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = '#1a1030'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#ffd23a'; x.stroke(); x.fillStyle = '#ffffff'; x.font = '900 70px Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(t.n), 64, 69);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const num = en(g, new THREE.PlaneGeometry(3.2, 3.2), B(0xffffff, { map: tx, transparent: true, side: THREE.DoubleSide }), 0, w + 1.9); num.rotation.y = Math.PI;
    for (const l of [-1, 1]) en(g, new THREE.CylinderGeometry(0.6, 0.8, 1.2, 10), M(0x4a3526), l * w, 0.6);
    anim.push((s) => { aro.scale.setScalar(1 + 0.025 * Math.sin(s * 8 - t.n)); });
  }

  if (pts.some((p) => p.pk)) {
    // valla en lo alto de cada peralte: justo donde está el tope de la pared
    const pos = [], col = [], idx = [], postes = []; let v = 0;
    pts.forEach((p, i) => { const q = pts[i + 1]; if (!q || !(p.pk > 0.4) || !(q.pk > 0.4) || p.pl !== q.pl) return;
      const oa = p.pl * ((p.w || ANCHO) + 0.5), ob = q.pl * ((q.w || ANCHO) + 0.5), [x0, z0] = lado(p, oa), [x1, z1] = lado(q, ob), y0 = p.y + alturaPeralte(p, oa), y1 = q.y + alturaPeralte(q, ob);
      for (const [h0, h1, c] of [[0.35, 1.0, Math.floor(i / 3) % 2 ? [0.29, 0.88, 1] : [0.95, 0.96, 1]], [1.45, 1.7, [0.6, 0.42, 1]]]) { pos.push(x0, y0 + h0, z0, x0, y0 + h1, z0, x1, y1 + h0, z1, x1, y1 + h1, z1); for (let k = 0; k < 4; k++) col.push(...c); idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4; }
      if (i % 3 === 0) postes.push({ x: x0, y: y0 + 0.85, z: z0 }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const valla = new THREE.Mesh(g, B(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); valla.frustumCulled = false; scene.add(valla);
    copias(new THREE.BoxGeometry(0.22, 1.9, 0.22), M(0x8a8e9a), postes);
    let ant = false; for (const p of pts) { const dentro = !!p.pk && p.pk > 1; if (dentro && !ant) { const q0 = punto(p.s - 30), w = (q0.w || ANCHO) + 1.4, [x, z] = lado(q0, p.pl * w), gr = grupo(x, q0.y, z, q0.rumbo);
        caja(gr, 0.25, 4, 0.25, M(0xc8ccd8), 0, 2); const c = en(gr, new THREE.PlaneGeometry(5.5, 1.6), B(0xffffff, { map: texCartel(p.pl > 0 ? 'RIDE THE WALL \u27A4' : '\u2B05 RIDE THE WALL', 0xffd23a, false), side: THREE.DoubleSide }), 0, 4.6); c.rotation.y = Math.PI; }
      ant = dentro; }
  }

  // la Luna: la pista es polvo apisonado, sin asfalto, y sube por las paredes de los cráteres
  if (tema === 'luna') {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), r = mulberry32(7);
    g.fillStyle = '#5d564e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 60 + Math.floor(r() * 70); g.fillStyle = `rgba(${v + 12},${v + 4},${v - 6},0.55)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4); }
    for (const x of [70, 96, 160, 186]) { g.fillStyle = 'rgba(30,26,22,0.45)'; g.fillRect(x, 0, 10, 256); for (let y = 0; y < 256; y += 9) { g.fillStyle = 'rgba(150,140,128,0.35)'; g.fillRect(x, y, 10, 3); } }
    for (let i = 0; i < 14; i++) { const x = r() * 256, y = r() * 256, q = 4 + r() * 11; g.strokeStyle = 'rgba(160,152,140,0.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); g.fillStyle = 'rgba(30,28,26,0.35)'; g.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    const K = 12, pos = [], uv = [], idx = [];
    pts.forEach((p, i) => { const w = (p.w || ANCHO) + 0.8; for (let k = 0; k <= K; k++) { const o = (k / K * 2 - 1) * w, [x, z] = lado(p, o); pos.push(x, p.y + 0.13 + alturaPeralte(p, o), z); uv.push(k / K, p.s / 14); }
      if (i < pts.length - 1 && !(circuito.fosos || []).some((f) => pts[i + 1].s > f.a - 2 && p.s < f.b + 2)) { const a = i * (K + 1); for (let k = 0; k < K; k++) idx.push(a + k, a + k + K + 1, a + k + 1, a + k + 1, a + k + K + 1, a + k + K + 2); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const via = new THREE.Mesh(geo, M(0xffffff, { map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); via.receiveShadow = true; via.frustumCulled = false; scene.add(via);
    // talud del cráter: cierra el hueco entre lo alto de la pared y el suelo
    const tp = [], ti = []; let v = 0;
    pts.forEach((p, i) => { const q = pts[i + 1]; if (!p.pk || !q || !q.pk) return; for (const [a] of [[p]]) { const oa = a.pl * ((a.w || ANCHO) + 0.8), ob = q.pl * ((q.w || ANCHO) + 0.8), [x0, z0] = lado(a, oa), [x1, z1] = lado(q, ob), [x2, z2] = lado(a, oa + a.pl * 7), [x3, z3] = lado(q, ob + q.pl * 7);
      tp.push(x0, a.y + 0.13 + alturaPeralte(a, oa), z0, x1, q.y + 0.13 + alturaPeralte(q, ob), z1, x2, alt(x2, z2) - 0.2, z2, x3, alt(x3, z3) - 0.2, z3); ti.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4; } });
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setIndex(ti); tg.computeVertexNormals(); const talud = new THREE.Mesh(tg, M(0x7c7e88, { side: THREE.DoubleSide, flatShading: true })); talud.frustumCulled = false; scene.add(talud);
    for (const f of circuito.fosos || []) for (const [ds, txt] of [[-4, '\u26A0 JUMP \u26A0'], [-70, 'MOON JUMP']]) { const p = punto(f.a + ds), w = (p.w || ANCHO) + 1.6, gr = grupo(p.x, p.y, p.z, p.rumbo);
      for (const l of [-1, 1]) caja(gr, 0.5, 11, 0.5, M(0xc8ccd8), l * w, 5.5); const c = en(gr, new THREE.PlaneGeometry(w * 2, w / 2), B(0xffffff, { map: texCartel(txt, 0xffd23a, false), side: THREE.DoubleSide }), 0, 11); c.rotation.y = Math.PI; }
  }

  if (tema === 'muelle') {
    const aguaY = Math.min(...pts.map((p) => p.y)) - 2.6;
    const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), r = mulberry32(11);
    g.fillStyle = '#14607e'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { g.fillStyle = r() < 0.5 ? 'rgba(160,220,235,0.35)' : 'rgba(6,30,52,0.35)'; g.fillRect(r() * 256, r() * 256, 6 + r() * 22, 1.5 + r() * 2); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(60, 60);
    const mar = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), new THREE.MeshPhongMaterial({ map: tx, color: 0xffffff, specular: 0xffc890, shininess: 60 })); mar.rotation.x = -Math.PI / 2; mar.position.set(cx, aguaY, cz); scene.add(mar);
    anim.push((t) => { tx.offset.set(t * 0.012, t * 0.007); });
    const COL = [0xd8462e, 0x2f7ed8, 0xf2b632, 0x2ea86a, 0x8a4ac8, 0xe8e8e8, 0xf06a1e];
    // barcos amarrados y boyas
    let barcos = 0;
    for (let s = 40; s < L && barcos < 7; s += 70) for (const l of [-1, 1]) { const p = punto(s), [x, z] = lado(p, l * 62); if (rnd() < 0.45 || !libre(x, z, 40)) continue; barcos++;
      const gr = grupo(x, aguaY, z, p.rumbo); caja(gr, 16, 7, 62, M([0x7a2420, 0x1f3050, 0x23282c][barcos % 3]), 0, 2.5); caja(gr, 16.3, 0.9, 62.3, M(0xf0f0f0), 0, 5.6); caja(gr, 11, 10, 9, M(0xf4f4f4), 0, 11, -24); caja(gr, 3, 5, 3, M(0xd8462e), 0, 18, -24);
      for (let k = 0; k < 12; k++) caja(gr, 6, 3, 11, M(COL[Math.floor(rnd() * COL.length)]), (k % 2 ? 3.2 : -3.2), 7.5 + (k % 3 === 0 ? 3 : 0), -12 + Math.floor(k / 2) * 6.5); }
    const boyas = []; for (let i = 0; i < 60; i++) { const p = punto(rnd() * L), [x, z] = lado(p, (rnd() < 0.5 ? -1 : 1) * (34 + rnd() * 16)); if (libre(x, z, 30)) boyas.push({ x, y: aguaY + 0.5, z, c: rnd() < 0.5 ? 0xff4a30 : 0xf2f2f2 }); }
    copias(new THREE.SphereGeometry(0.9, 10, 8), M(0xffffff), boyas);
    // embarcadero de tablones sobre el agua: hasta donde llega la madera se puede pisar
    { const tc = document.createElement('canvas'); tc.width = tc.height = 128; const q = tc.getContext('2d'), r2 = mulberry32(19);
      for (let y = 0; y < 128; y += 16) { const v = 96 + Math.floor(r2() * 40); q.fillStyle = 'rgb(' + (v + 34) + ',' + v + ',' + (v - 34) + ')'; q.fillRect(0, y, 128, 15); q.fillStyle = 'rgba(30,18,8,0.6)'; q.fillRect(0, y + 15, 128, 1); for (const x of [6, 120]) q.fillRect(x, y + 6, 3, 3); }
      const tm = new THREE.CanvasTexture(tc); tm.colorSpace = THREE.SRGBColorSpace; tm.wrapS = tm.wrapT = THREE.RepeatWrapping; tm.anisotropy = 8;
      const cinta = (o0, o1, dy, mat, u) => { const pos = [], uv = [], idx = [];
        pts.forEach((p, i) => { const w = p.w || ANCHO; for (const [k, o] of [o0(w), o1(w)].entries()) { const [x, z] = lado(p, o); pos.push(x, p.y + dy, z); uv.push(k * u, p.s / 5); }
          if (i < pts.length - 1 && !p.barco && !(circuito.fosos || []).some((f) => pts[i + 1].s > f.a - 2 && p.s < f.b + 2)) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(idx); g2.computeVertexNormals(); const m = new THREE.Mesh(g2, mat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
      const E2 = circuito.borde;
      cinta((w) => -(w + E2), (w) => w + E2, 0.04, M(0xffffff, { map: tm, side: THREE.DoubleSide }), 3);
      for (const l of [-1, 1]) cinta((w) => l * (w + E2 - 0.55), (w) => l * (w + E2), 0.09, M(0xffd23a, { side: THREE.DoubleSide, emissive: 0x3a2c00 }), 1);
      const pilotes = [], cantos = []; for (let s = 4; s < L + 60; s += 9) { const p = punto(s); if (p.barco || enSalto(p.s)) continue; const w = (p.w || ANCHO) + E2;
        for (const l of [-1, 1]) { const [x, z] = lado(p, l * (w - 0.5)); pilotes.push({ x, y: (p.y + aguaY) / 2 - 0.8, z, sy: p.y - aguaY + 1.6 }); }
        cantos.push({ x: p.x, y: p.y - 0.45, z: p.z, ry: p.rumbo }); }
      for (const o of pilotes) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, o.sy, 7), M(0x4a2e1c)); m.position.set(o.x, o.y, o.z); scene.add(m); }
      for (const o of cantos) { const gr = grupo(o.x, o.y, o.z, o.ry); caja(gr, (punto(1).w + E2) * 2 - 0.4, 0.5, 0.6, M(0x5a3a26), 0, 0); }
    }
    // contenedores atravesados: hay que esquivarlos
    (circuito.bloques || []).forEach((o, i) => { const gr = grupo(o.x, o.y, o.z, o.rumbo), col = COL[i % COL.length]; caja(gr, 2.4, 2.6, 6, M(col, { emissive: col, emissiveIntensity: 0.3 }), 0, 1.3); caja(gr, 2.5, 0.3, 6.1, M(0x23252c), 0, 2.7); for (const z of [-3.03, 3.03]) for (let k = 0; k < 4; k++) caja(gr, 0.35, 2.2, 0.05, B(k % 2 ? 0x15151a : 0xffd23a), -0.75 + k * 0.5, 1.3, z); });
    // el contenedor secreto: dorado, abierto por los dos lados
    if (circuito.secreto) { const o = circuito.secreto, gr = grupo(o.x, o.y, o.z, o.rumbo), oro = M(0xd9a83a, { emissive: 0x4a3406 });
      for (const l of [-1, 1]) { caja(gr, 0.25, 3.2, 8.4, oro, l * 2.15, 1.6); caja(gr, 0.06, 0.18, 8, B(0x7dfff0), l * 1.98, 2.4); }
      caja(gr, 4.55, 0.25, 8.4, oro, 0, 3.3); for (const z of [-4.2, 4.2]) caja(gr, 4.8, 0.35, 0.35, M(0x23252c), 0, 3.45, z);
      const signo = en(gr, new THREE.PlaneGeometry(4, 1), B(0xffffff, { map: texCartel('? ? ?', 0x7dfff0, false), side: THREE.DoubleSide }), 0, 4.2, -4.25); signo.rotation.y = Math.PI; }
    // el carguero de la carrera: rampa, casco bajo la pista, carga a los lados y puente de mando
    const b = circuito.barco;
    if (b) { const rojo = M(0x8a2a24), blanco = M(0xeef0f2), cubierta = M(0x4a4e58);
      for (let s = b.a - b.rampa; s < b.b; s += 4) { const p = punto(s + 2), alto = p.alto || 0.1, base = p.y - alto, w = p.w || ANCHO, gr = grupo(p.x, 0, p.z, p.rumbo), enBarco = s >= b.a - 4;
        const ancho = enBarco ? w * 2 + 16 : w * 2 + 9;
        caja(gr, ancho, Math.max(0.2, p.y - 0.25 - (enBarco ? aguaY : base)), 4.2, enBarco ? rojo : cubierta, 0, (p.y - 0.25 + (enBarco ? aguaY : base)) / 2);
        for (const l of [-1, 1]) { caja(gr, 0.25, 0.9, 4.2, Math.floor(s / 8) % 2 ? blanco : M(0xf2b632), l * (w + 4.4), p.y - 0.05);
          if (enBarco && s < b.b - 14) { caja(gr, 0.5, 0.5, 4.2, blanco, l * (ancho / 2), p.y); if (Math.floor((s - b.a) / 12) % 3 !== 2) caja(gr, 2.6, 2.9, 3.9, M(COL[(Math.floor((s - b.a) / 12) + (l > 0 ? 3 : 0)) % COL.length]), l * (w + 6.4), p.y + 1.45); } } }
      const pm = punto((b.a + b.b) / 2), torre = grupo(pm.x, pm.y, pm.z, pm.rumbo);
      for (const l of [-1, 1]) caja(torre, 0.9, 11, 0.9, blanco, l * (pm.w + 5.2), 5.5); caja(torre, pm.w * 2 + 12, 3.4, 4, blanco, 0, 12.4); caja(torre, pm.w * 2 + 12.2, 1.1, 4.2, B(0x9fe8ff), 0, 12.8); caja(torre, 3, 5, 3, M(0xd8462e), 0, 16.5);
      const c = en(torre, new THREE.PlaneGeometry(12, 3), B(0xffffff, { map: texCartel('M/S SIDEWAYS', 0x4ae0ff, false), side: THREE.DoubleSide }), 0, 9.2, -2.1); c.rotation.y = Math.PI;
    }
    // el tramo por dentro de los contenedores
    if (circuito.tunel) { const [ta, tb] = circuito.tunel;
      const cc = document.createElement('canvas'); cc.width = cc.height = 64; const q = cc.getContext('2d'); q.fillStyle = '#d8d8d8'; q.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 8) { q.fillStyle = '#8e8e8e'; q.fillRect(x, 0, 3, 64); q.fillStyle = '#f6f6f6'; q.fillRect(x + 3, 0, 2, 64); }
      const chapa = new THREE.CanvasTexture(cc); chapa.colorSpace = THREE.SRGBColorSpace;
      for (let s = ta, i = 0; s < tb; s += 4, i++) { const p = punto(s + 2), w = (p.w || ANCHO) + 2.4, gr = grupo(p.x, p.y, p.z, p.rumbo), col = COL[Math.floor(i / 5) % 3], mat = M(col, { map: chapa, emissive: col, emissiveIntensity: 0.22 });
        for (const l of [-1, 1]) caja(gr, 0.35, 6.6, 4.1, mat, l * w, 3.3); caja(gr, w * 2 + 0.35, 0.35, 4.1, mat, 0, 6.7);
        if (i % 2 === 0) { caja(gr, 2.2, 0.12, 0.6, B(0xfff2c0), 0, 6.45); for (const l of [-1, 1]) caja(gr, 0.1, 4.6, 0.25, B(0xfff2c0), l * (w - 0.25), 2.8); } }
      for (const [s, txt] of [[ta - 0.5, 'CONTAINER RUN'], [tb + 0.5, 'FULL SPEED']]) { const p = punto(s), w = (p.w || ANCHO) + 2.6, gr = grupo(p.x, p.y, p.z, p.rumbo);
        for (const l of [-1, 1]) caja(gr, 0.7, 7.2, 0.7, M(0xf2b632), l * w, 3.6); caja(gr, w * 2 + 0.7, 0.8, 0.8, M(0xf2b632), 0, 7.2); const c = en(gr, new THREE.PlaneGeometry(10, 2.5), B(0xffffff, { map: texCartel(txt, 0xffd23a, false), side: THREE.DoubleSide }), 0, 8.9); c.rotation.y = Math.PI; }
    }
  }
  return (t) => { for (const f of anim) f(t); };
}
