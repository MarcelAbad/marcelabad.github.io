// Ciudad de neón (circuito.ciudad): rascacielos con ventanas encendidas, carteles luminosos, arcos de neón sobre la carretera,
// reflectores, dirigibles y una luna grande. Solo se ve: la física y las colisiones son las de la pista (muros incluidos).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANCHO, mulberry32 } from './track.js';
import { URL_JUEGO } from './config.js';
import { decorarTema, AVISOS_TEMA } from './temas.js';

const NEONES = [0x19e6ff, 0xff3df0, 0xffd23a, 0x7dff5a, 0xff5a3c, 0x9a6bff];
const hx = (n) => '#' + n.toString(16).padStart(6, '0');

// fachada: ventanas encendidas al azar sobre casi negro (el mismo dibujo sirve de color y de luz propia)
function texFachada(rnd, tono) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#0b0c18'; g.fillRect(0, 0, 128, 256);
  for (let y = 6; y < 250; y += 12) {
    const planta = rnd() < 0.12;   // alguna planta entera encendida
    for (let x = 6; x < 122; x += 14) {
      if (!planta && rnd() > 0.34) { g.fillStyle = '#15172a'; }
      else { g.fillStyle = rnd() < 0.82 ? tono : '#ffffff'; }
      g.fillRect(x, y, 9, 6);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function texCartel(texto, color, vertical) {
  const cv = document.createElement('canvas'); cv.width = vertical ? 128 : 512; cv.height = vertical ? 512 : 128; const g = cv.getContext('2d');
  g.fillStyle = '#0a0814'; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = hx(color); g.lineWidth = 10; g.strokeRect(8, 8, cv.width - 16, cv.height - 16);
  g.fillStyle = hx(color); g.shadowColor = hx(color); g.shadowBlur = 18; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (vertical) { const n = texto.length, alto = Math.min(110, 460 / n); g.font = `900 ${alto * 0.85}px Arial Black, Arial, sans-serif`; [...texto].forEach((c, i) => g.fillText(c, 64, 256 - (n - 1) * alto / 2 + i * alto)); }
  else { g.font = 'italic 900 78px Arial Black, Arial, sans-serif'; g.fillText(texto, 256, 68, 470); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// caja con las ventanas a escala real: la textura se repite según el tamaño de cada cara
function torre(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let c = 0; c < 6; c++) for (let i = 0; i < 4; i++) {
    const k = c * 4 + i;
    if (c === 2 || c === 3) uv.setXY(k, 0.001, 0.001);   // azotea oscura
    else uv.setXY(k, uv.getX(k) * caras[c][0] / 14, uv.getY(k) * caras[c][1] / 28);
  }
  g.translate(0, h / 2, 0); return g;
}

export function decorarCiudad(scene, circuito) {
  const rnd = mulberry32(circuito.semilla * 71 + 5);
  const alt = (x, z) => circuito.alturaTerreno(x, z);
  const enSalto = (x, z) => (circuito.fosos || []).some((f) => circuito.pts.some((q) => q.s > f.a - 6 && q.s < f.b + 6 && (x - q.x) ** 2 + (z - q.z) ** 2 < 40 * 40));   // el hueco queda despejado
  const libre = (x, z, r) => { for (const q of circuito.todos) { const dx = x - q.x, dz = z - q.z, m = r + (q.w || ANCHO); if (dx * dx + dz * dz < m * m) return false; } return true; };
  const punto = (s) => circuito.pts.find((q) => q.s >= s) || circuito.pts[circuito.pts.length - 1];
  const lado = (p, o) => [p.x + Math.cos(p.rumbo) * o, p.z - Math.sin(p.rumbo) * o];

  const tonos = ['#ffd9a0', '#9fe8ff', '#ff9ae6', '#c9b6ff'];
  const mats = tonos.map((t) => { const tx = texFachada(rnd, t); return new THREE.MeshLambertMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.75 }); });
  const lotes = mats.map(() => []), remates = [], puestas = [], carteles = [];
  const cabe = (x, z, r) => !enSalto(x, z) && libre(x, z, r + 4) && !puestas.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r);
  const edificio = (x, z, w, d, h, giro) => {
    const k = Math.floor(rnd() * mats.length), y = alt(x, z) - 3, g = torre(w, h, d);
    g.rotateY(giro); g.translate(x, y, z); lotes[k].push(g); puestas.push({ x, z, r: Math.hypot(w, d) / 2 });
    if (rnd() < 0.55) {   // filo de neón en la azotea
      const c = new THREE.Color(NEONES[Math.floor(rnd() * NEONES.length)]);
      for (const [ex, ez, lx, lz] of [[0, d / 2, w, 0.35], [0, -d / 2, w, 0.35], [w / 2, 0, 0.35, d], [-w / 2, 0, 0.35, d]]) {
        const f = new THREE.BoxGeometry(lx, 0.35, lz).toNonIndexed(); f.translate(ex, h, ez); f.rotateY(giro); f.translate(x, y, z);
        const n = f.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); f.setAttribute('color', new THREE.BufferAttribute(col, 3)); f.deleteAttribute('uv'); remates.push(f);
      }
    }
  };

  // con circuito.tema, los edificios, carteles y cielo de la ciudad se cambian por los de su escenario (temas.js); el salto, los pórticos y la llegada son comunes
  const anillos = [];
  const tema = circuito.tema ? decorarTema(scene, circuito, { rnd: mulberry32(circuito.semilla * 97 + 3), alt, punto, lado, libre, texCartel }) : null;

  const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2, radio = Math.max(circuito.maxX - circuito.minX, circuito.maxZ - circuito.minZ) / 2;

  // primera fila pegada a la calle, segunda más alta y horizonte lejano
  if (!tema) {
  for (let s = 0; s < circuito.largo + 180; s += 13) for (const l of [-1, 1]) {
    const p = punto(Math.min(s, circuito.largo + 96)), w = 8 + rnd() * 7, d = 8 + rnd() * 7, dist = ANCHO + 7 + Math.hypot(w, d) / 2 + rnd() * 5, [x, z] = lado(p, l * dist);
    if (!cabe(x, z, Math.hypot(w, d) / 2)) continue;
    const h = 11 + rnd() * rnd() * 30; edificio(x, z, w, d, h, p.rumbo);
    if (rnd() < 0.42) carteles.push({ p, l, dist: dist - w / 2 - 0.4, y: 5 + rnd() * Math.max(1, Math.min(h - 9, 9)) });
  }
  for (let s = 0; s < circuito.largo + 160; s += 21) for (const l of [-1, 1]) {
    const p = punto(Math.min(s, circuito.largo + 96)), w = 12 + rnd() * 12, [x, z] = lado(p, l * (38 + rnd() * 46));
    if (cabe(x, z, w * 0.7)) edificio(x, z, w, w, 28 + rnd() * rnd() * 70, p.rumbo + (rnd() - 0.5) * 0.3);
  }
  for (let i = 0; i < 170; i++) {
    const a = rnd() * 6.2832, dist = radio * 0.75 + rnd() * 420, x = cx + Math.cos(a) * dist, z = cz + Math.sin(a) * dist, w = 18 + rnd() * 34;
    if (cabe(x, z, w * 0.7)) edificio(x, z, w, w, 40 + rnd() * rnd() * 150, rnd() * 3);
  }
  lotes.forEach((l, i) => { if (!l.length) return; const m = new THREE.Mesh(mergeGeometries(l), mats[i]); m.receiveShadow = false; scene.add(m); });
  if (remates.length) scene.add(new THREE.Mesh(mergeGeometries(remates), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // carteles verticales en las fachadas, mirando a quien llega
  const TEXTOS = ['DRIFT', 'RAMEN', 'BOOST', 'SIDEWAYS', 'ARCADE', '24H', 'TURBO', 'NEON', 'KARAOKE', 'SUSHI', 'ドリフト', 'ネオン'];
  const matsCartel = TEXTOS.map((t, i) => new THREE.MeshBasicMaterial({ map: texCartel(t, NEONES[i % NEONES.length], true), side: THREE.DoubleSide }));
  const geoCartel = new THREE.PlaneGeometry(1.7, 6.8);
  carteles.forEach((c, i) => {
    const [x, z] = lado(c.p, c.l * (c.dist - 0.9)); if (!libre(x, z, 1.5)) return;
    const m = new THREE.Mesh(geoCartel, matsCartel[i % matsCartel.length]); m.position.set(x, c.p.y + c.y, z); m.rotation.y = c.p.rumbo + Math.PI; scene.add(m);
  });

  // arcos de neón sobre la calle y vallas gigantes
  const lejosDeCruce = (s) => !circuito.cruce || (Math.abs(s - circuito.cruce.a) > 60 && Math.abs(s - circuito.cruce.b) > 40);
  const lejosDePuerta = (s) => !circuito.checks.some((c) => Math.abs(c - s) < 24);
  for (let s = 120, i = 0; s < circuito.largo - 60; s += 150, i++) {
    const p = punto(s); if (p.alto || !lejosDeCruce(s) || !lejosDePuerta(s) || (circuito.fosos || []).some((f) => s > f.a - 140 && s < f.b + 40)) continue;
    for (let k = 0; k < 4; k++) {   // túnel corto de cuatro aros
      const q = punto(s + k * 7), m = new THREE.Mesh(new THREE.TorusGeometry(Math.max(ANCHO, q.w || 0) + 2.4, 0.22, 6, 32, Math.PI), new THREE.MeshBasicMaterial({ color: NEONES[(i + k) % NEONES.length] }));
      m.position.set(q.x, q.y, q.z); m.rotation.y = q.rumbo; scene.add(m); anillos.push({ m, k });
    }
  }
  const VALLAS = ['NEON OVERDRIVE', 'HOLD THE BOOST', 'PLAY FREE', 'SIDEWAYS', 'DRIFT HARD'];
  [60, 232, 470, 700, 1010].forEach((s, i) => {
    const p = punto(s); if (p.alto || !lejosDePuerta(s) || (circuito.fosos || []).some((f) => s > f.a - 140 && s < f.b + 40)) return;
    const c = NEONES[(i * 2 + 1) % NEONES.length], m = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: texCartel(VALLAS[i], c, false), side: THREE.DoubleSide }));
    m.position.set(p.x, p.y + 10.5, p.z); m.rotation.y = p.rumbo + Math.PI; scene.add(m);
    for (const l of [-1, 1]) { const [x, z] = lado(p, l * (ANCHO + 3)); if (libre(x, z, 0.5)) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.3, 12.2, 0.3), new THREE.MeshLambertMaterial({ color: 0x23252f })); q.position.set(x, p.y + 6.1, z); scene.add(q); } }
  });

  }

  // ---------- el salto entre azoteas (circuito.fosos): tiene que verse de lejos que ahí NO hay calle ----------
  const pulsos = [];
  for (const f of circuito.fosos || []) {
    const W = (ANCHO + 2.6) * 2;
    const azotea = (desde, hasta) => { for (let s = desde; s < hasta - 0.2; s += 3) {
      const fin = Math.min(hasta, s + 3), p = punto((s + fin) / 2), bajo = Math.min(punto(s).y, punto(fin).y) - 0.12, alto = 34;
      const g = tema ? new THREE.BoxGeometry(W, alto, fin - s + 0.3).translate(0, alto / 2, 0) : torre(W, alto, fin - s + 0.3); g.rotateY(p.rumbo); g.translate(p.x, bajo - alto, p.z); scene.add(new THREE.Mesh(g, tema ? tema.matCantil : mats[1]));
    } };
    azotea(f.a - 30, f.a); azotea(f.b, f.b + 30);
    // suelta en (s, lateral, altura sobre la calzada de ese punto) una malla orientada con la calle
    const en = (m, s, l, y) => { const p = punto(s), [x, z] = lado(p, l); m.position.set(x, p.y + y, z); m.rotation.y = p.rumbo; scene.add(m); return m; };
    const luz = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
    // filos de las dos azoteas: franja de peligro amarilla y negra
    for (const s of [f.a - 0.6, f.b + 0.6]) for (let k = -7; k < 7; k++) en(new THREE.Mesh(new THREE.BoxGeometry(W / 14, 0.5, 1.1), luz(k % 2 ? 0xffd21a : 0x14121c)), s, (k + 0.5) * W / 14, 0.05);
    // flechas que corren hacia el filo, pintadas en la rampa
    const chevron = new THREE.Shape([[-3.2, 0], [0, 2.2], [3.2, 0], [3.2, -1.1], [0, 1.1], [-3.2, -1.1]].map((v) => new THREE.Vector2(v[0], v[1])));
    for (let k = 0; k < 7; k++) {
      const s = f.a - 40 + k * 5.4, p = punto(s), q = punto(s + 2), g = new THREE.ShapeGeometry(chevron); g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, luz(0xffd23a, { side: THREE.DoubleSide, transparent: true })); g.rotateX(-Math.atan2(q.y - p.y, 2)); en(m, s, 0, 0.35); pulsos.push({ m, fase: -k * 0.7 });
    }
    // el vacío se deja limpio (sin luces a los lados) para que se vea la profundidad y los edificios; solo el tráfico allá abajo
    const ancho = f.b - f.a;
    for (let i = 0; i < 220; i++) {
      const s = f.a + rnd() * ancho, p = punto(s), l = (rnd() - 0.5) * 70, [x, z] = lado(p, l), m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.8), luz(rnd() < 0.5 ? 0xfff1b8 : 0xff4038, { fog: false }));
      m.position.set(x, alt(x, z) + 1, z); m.rotation.y = p.rumbo; scene.add(m);
    }
    // pórtico gigante en el filo y avisos antes
    for (const l of [-1, 1]) en(new THREE.Mesh(new THREE.BoxGeometry(0.8, 13, 0.8), luz(0xffd21a)), f.a - 2, l * (W / 2 + 0.6), 6.5);
    for (const [s, texto, color, y, w] of [[f.a - 2, '\u26A0 JUMP \u26A0', 0xffd23a, 12, W + 2], [f.a - 55, AVISOS_TEMA[circuito.tema]?.[1] || 'GAP AHEAD', 0xff3df0, 9, 14], [f.a - 110, AVISOS_TEMA[circuito.tema]?.[0] || 'ROOFTOP JUMP', 0xffd23a, 9, 14]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), luz(0xffffff, { map: texCartel(texto, color, false), side: THREE.DoubleSide })); en(m, s, 0, y); m.rotation.y += Math.PI;
    }
  }

  // ---------- bajos del paso elevado: vigas y tubos de neón bajo la losa ----------
  if (circuito.cruce) {
    const vigas = [], tubos = [[], []];
    for (let s = circuito.cruce.a - 18, n = 0; s <= circuito.cruce.a + 18; s += 3.2, n++) {
      const p = punto(s), w = (p.w || ANCHO) + 0.4;
      const g = new THREE.BoxGeometry(w * 2, 0.5, 0.6); g.rotateY(p.rumbo); g.translate(p.x, p.y - 1.05, p.z); vigas.push(g);
      if (n % 2 === 0) { const t = new THREE.BoxGeometry(w * 1.7, 0.1, 0.22); t.rotateY(p.rumbo); t.translate(p.x, p.y - 1.34, p.z); tubos[(n / 2) % 2].push(t); }
    }
    scene.add(new THREE.Mesh(mergeGeometries(vigas), new THREE.MeshLambertMaterial({ color: 0x343949 })));
    tubos.forEach((l, k) => l.length && scene.add(new THREE.Mesh(mergeGeometries(l), new THREE.MeshBasicMaterial({ color: k ? 0xff3df0 : 0x19e6ff }))));
  }

  // ---------- salida y meta: pórtico de celosía con marcador, luces y banderas ----------
  const luzB = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
  const lienzo = (w, h, pinta) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; pinta(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const damero = (g, x0, y0, c, nx, ny) => { for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) { g.fillStyle = (x + y) % 2 ? '#0c0c12' : '#ffffff'; g.fillRect(x0 + x * c, y0 + y * c, c, c); } };
  const confeti = [];
  const portico = (s, palabra, c1, c2, meta) => {
    const p = punto(s), W = Math.max(ANCHO, p.w || 0) + 2.3, g = new THREE.Group();
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.rumbo; scene.add(g);
    const acero = new THREE.MeshLambertMaterial({ color: 0x8b93a8, emissive: 0x1a1d2a });
    const barra = (x1, y1, z1, x2, y2, z2, gr, mat) => { const a = new THREE.Vector3(x1, y1, z1), d = new THREE.Vector3(x2, y2, z2).sub(a), m = new THREE.Mesh(new THREE.BoxGeometry(gr, d.length(), gr), mat); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); };
    for (const l of [-1, 1]) {   // torres de celosía con un tubo de neón por delante
      const x0 = l * W, x1 = l * (W + 1.1);
      for (const x of [x0, x1]) for (const z of [-0.5, 0.5]) barra(x, 0, z, x, 11, z, 0.16, acero);
      for (let y = 0; y < 11; y += 1.4) for (const z of [-0.5, 0.5]) { barra(x0, y, z, x1, y + 1.4 > 11 ? 11 : y + 1.4, z, 0.08, acero); barra(x0, y, z, x1, y, z, 0.08, acero); }
      barra(x0 - l * 0.12, 0, -0.62, x0 - l * 0.12, 11, -0.62, 0.14, luzB(c1));
      barra(x1 + l * 0.12, 0, -0.62, x1 + l * 0.12, 11, -0.62, 0.14, luzB(c2));
      const foco = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 2.4, 40, 12, 1, true), luzB(l > 0 ? c1 : c2, { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const eje = new THREE.Group(); eje.position.set(x1, 11, 0); foco.position.y = 20; eje.add(foco); eje.rotation.z = -l * 0.35; g.add(eje); focos.push({ eje, l, meta });
    }
    for (const y of [7.1, 11]) for (const z of [-0.5, 0.5]) barra(-W, y, z, W, y, z, 0.16, acero);
    const tx = lienzo(1024, 248, (c) => {
      c.fillStyle = '#08070f'; c.fillRect(0, 0, 1024, 248); damero(c, 0, 0, 31, 4, 8); damero(c, 900, 0, 31, 4, 8);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'italic 900 46px Arial Black, Arial, sans-serif'; c.fillStyle = '#ffffff'; c.fillText('SIDE', 512 - 62, 40); c.fillStyle = '#ff3df0'; c.fillText('WAYS', 512 + 72, 40);
      c.font = 'italic 900 132px Arial Black, Arial, sans-serif'; c.shadowColor = hx(c1); c.shadowBlur = 34; c.fillStyle = hx(c1); c.fillText(palabra, 512, 134, 700); c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.fillText(palabra, 512, 132, 680);
      c.font = 'italic 900 34px Arial Black, Arial, sans-serif'; c.fillStyle = '#ffd23a'; c.fillText(URL_JUEGO.replace('https://', '').toUpperCase(), 512, 222, 760);
      c.strokeStyle = hx(c2); c.lineWidth = 8; c.strokeRect(4, 4, 1016, 240);
    });
    const pant = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.2, 3.8), luzB(0xffffff, { map: tx })); pant.position.set(0, 9.05, -0.6); pant.rotation.y = Math.PI; g.add(pant);
    const detras = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.2, 3.8), new THREE.MeshLambertMaterial({ color: 0x14151f })); detras.position.set(0, 9.05, -0.55); g.add(detras);
    for (let k = -2; k <= 2; k++) {   // semáforo de salida / balizas de meta
      const caja = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 0.3), new THREE.MeshLambertMaterial({ color: 0x0d0e14 })); caja.position.set(k * 1.15, 6.6, -0.55); g.add(caja);
      const luz = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18), luzB(meta ? (k % 2 ? c1 : 0xffffff) : 0x35ff6a)); luz.position.set(k * 1.15, 6.6, -0.72); luz.rotation.y = Math.PI; g.add(luz); balizas.push({ m: luz, k, meta });
    }
    // banderas de damero a los dos lados, en los metros de alrededor
    const tb = lienzo(96, 64, (c) => damero(c, 0, 0, 16, 6, 4));
    for (let d = meta ? -60 : -6; d <= (meta ? -8 : 34); d += meta ? 8.5 : 9) {
      const q = punto(Math.max(1, Math.min(circuito.largo, s + d)));
      for (const l of [-1, 1]) {
        const [x, z] = lado(q, l * (Math.max(ANCHO, q.w || 0) + 2.2));
        const palo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.6, 0.1), acero); palo.position.set(x, q.y + 2.3, z); scene.add(palo);
        const tela = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1, 8, 1), luzB(0xdddddd, { map: tb, side: THREE.DoubleSide })); tela.position.set(x, q.y + 4, z); tela.rotation.y = q.rumbo; scene.add(tela); banderas.push({ tela, fase: d + l });
      }
    }
    if (meta) for (let i = 0; i < 160; i++) {   // confeti cayendo en la llegada
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), luzB(NEONES[i % NEONES.length], { side: THREE.DoubleSide })); m.position.set((rnd() - 0.5) * W * 2.4, rnd() * 11, (rnd() - 0.5) * 16); g.add(m); confeti.push({ m, y: m.position.y, v: 0.8 + rnd() * 1.4, giro: rnd() * 6 });
    }
  };
  const focos = [], balizas = [], banderas = [], saltan = [];
  portico(16, 'START', 0x19e6ff, 0xff3df0, false);
  portico(circuito.largo, 'FINISH', 0xff3df0, 0x19e6ff, true);

  // ---------- después de la meta: la calle sigue, con gradas de neón llenas de público y una pantalla gigante al fondo ----------
  {
    const fin = circuito.pts[circuito.pts.length - 2].s, gente = [], COL = [0x19e6ff, 0xff3df0, 0xffd23a, 0xffffff, 0x9a6bff];
    const hormigon = new THREE.MeshLambertMaterial({ color: 0x2a2e40 });
    const caja = (w, h, d, mat, x, y, z, giro) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = giro; scene.add(m); return m; };
    for (let s = circuito.largo + 8; s < fin - 14; s += 8) {
      const p = punto(s);
      for (const l of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const o = l * (ANCHO + 3.4 + k * 1.6), [x, z] = lado(p, o), y = p.y + 0.9 * (k + 1);
          caja(1.6, y - p.y + 3, 8.05, hormigon, x, (y + p.y - 3) / 2, z, p.rumbo);
          for (let a = -3.5; a <= 3.5; a += 1) { const q = punto(s + a), [gx, gz] = lado(q, o); if (rnd() < 0.85) gente.push([gx, y + 0.55, gz, COL[Math.floor(rnd() * COL.length)], rnd() * 6]); }
        }
        const [bx, bz] = lado(p, l * (ANCHO + 2.55)); caja(0.12, 0.3, 8.05, luzB(l > 0 ? 0x19e6ff : 0xff3df0), bx, p.y + 1.25, bz, p.rumbo);
        const [tx, tz] = lado(p, l * (ANCHO + 10)); caja(0.3, 0.3, 8.05, luzB(l > 0 ? 0xff3df0 : 0x19e6ff), tx, p.y + 5.2, tz, p.rumbo);
      }
    }
    const publico = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.1, 0.4), luzB(0xffffff), gente.length), mt = new THREE.Matrix4(), c = new THREE.Color();
    gente.forEach((o, i) => { mt.makeTranslation(o[0], o[1], o[2]); publico.setMatrixAt(i, mt); publico.setColorAt(i, c.set(o[3]).multiplyScalar(0.55)); });
    publico.frustumCulled = false; scene.add(publico); saltan.push({ publico, gente });
    const p = punto(fin - 4), tx = lienzo(1024, 512, (g) => {
      g.fillStyle = '#08070f'; g.fillRect(0, 0, 1024, 512); damero(g, 0, 0, 32, 32, 2); damero(g, 0, 448, 32, 32, 2);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 150px Arial Black, Arial, sans-serif'; g.shadowBlur = 30;
      g.shadowColor = '#19e6ff'; g.fillStyle = '#ffffff'; g.fillText('SIDE', 512 - 205, 195); g.shadowColor = '#ff3df0'; g.fillStyle = '#ff3df0'; g.fillText('WAYS', 512 + 225, 195);
      g.shadowBlur = 0; g.font = 'italic 900 70px Arial Black, Arial, sans-serif'; g.fillStyle = '#ffd23a'; g.fillText('NEW TRACK EVERY DAY', 512, 320, 940);
      g.font = 'italic 900 50px Arial Black, Arial, sans-serif'; g.fillStyle = '#19e6ff'; g.fillText(URL_JUEGO.replace('https://', '').toUpperCase(), 512, 400, 900);
    });
    const pant = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), luzB(0xffffff, { map: tx })); pant.position.set(p.x, p.y + 9, p.z); pant.rotation.y = p.rumbo + Math.PI; scene.add(pant);
    for (const l of [-13, 13]) { const [x, z] = lado(p, l); caja(0.7, 4, 0.7, hormigon, x, p.y + 0.5, z, p.rumbo); }
  }

  // luna, reflectores y dirigibles
  const haces = [], dirigibles = [];
  if (!tema) {
  const luna = new THREE.Mesh(new THREE.CircleGeometry(70, 40), new THREE.MeshBasicMaterial({ color: 0xf4e8ff, fog: false }));
  luna.position.set(cx - 500, 320, cz + 1300); luna.lookAt(cx, 0, cz); scene.add(luna);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(14, 1, 320, 10, 1, true); g.translate(0, 160, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: NEONES[i % NEONES.length], transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const a = i / 6 * 6.2832; m.position.set(cx + Math.cos(a) * (radio + 160), 0, cz + Math.sin(a) * (radio + 160)); scene.add(m); haces.push(m);
  }
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), cuerpo = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 10), new THREE.MeshLambertMaterial({ color: 0x3a3f5c, emissive: 0x151833 })); cuerpo.scale.set(1, 0.8, 2.4); g.add(cuerpo);
    for (const l of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), new THREE.MeshBasicMaterial({ map: texCartel('SIDEWAYS', NEONES[i], false) })); m.position.x = l * 6.1; m.rotation.y = l * Math.PI / 2; g.add(m); }
    g.userData = { a: i * 2.1, r: 90 + i * 60, y: 75 + i * 18 }; scene.add(g); dirigibles.push(g);
  }
  }
  const animar = (t) => {
    if (tema) tema.animar(t);
    for (const q of saltan) { const mt = animar.m || (animar.m = new THREE.Matrix4()); q.gente.forEach((o, i) => { mt.makeTranslation(o[0], o[1] + Math.max(0, Math.sin(t * 6 + o[4])) * 0.3, o[2]); q.publico.setMatrixAt(i, mt); }); q.publico.instanceMatrix.needsUpdate = true; }
    for (const q of confeti) { q.m.position.y = ((q.y - t * q.v) % 11 + 11) % 11; q.m.rotation.set(t * 3 + q.giro, t * 2 + q.giro, 0); }
    for (const q of focos) q.eje.rotation.z = -q.l * (0.35 + (q.meta ? 0.3 : 0.12) * Math.sin(t * 1.3 + q.l));
    for (const q of balizas) if (q.meta) q.m.visible = Math.sin(t * 10 + q.k * 1.3) > -0.3;
    for (const q of banderas) q.tela.rotation.x = Math.sin(t * 4 + q.fase) * 0.12;
    for (const q of pulsos) q.m.material.opacity = q.suave ? 0.45 + 0.2 * Math.sin(t * 3 + q.fase) : 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 + q.fase));
    haces.forEach((h, i) => { h.rotation.z = 0.45 * Math.sin(t * 0.35 + i * 1.3); h.rotation.x = 0.35 * Math.sin(t * 0.27 + i * 2.1); });
    for (const g of dirigibles) { const u = g.userData, a = u.a + t * 0.03; g.position.set(cx + Math.cos(a) * u.r, u.y, cz + Math.sin(a) * u.r); g.rotation.y = -a; }
    for (const q of anillos) q.m.scale.setScalar(1 + 0.035 * Math.sin(t * 5 - q.k * 1.3));
  };
  animar(0);
  return animar;
}
