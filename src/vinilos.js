// Vinilos de carrocería entera (diseños propios): un dibujo del costado y otro de arriba, proyectados sobre toda la chapa.
import * as THREE from 'three';

const W = 1024, H = 320, HT = 420;
const azar = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
function lienzo(h, pintar) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = h; const g = cv.getContext('2d'); pintar(g, W, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const degradado = (g, x0, y0, x1, y1, paradas) => { const d = g.createLinearGradient(x0, y0, x1, y1); paradas.forEach((c, i) => d.addColorStop(i / (paradas.length - 1), c)); return d; };
const forma = (g, pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };

// en todos los dibujos el morro queda a la derecha; "arriba" = vista desde el techo
const DISENOS = {
  // grietas de lava sobre roca negra (mapa del volcán)
  lava: (g, w, h) => {
    g.fillStyle = '#17110f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) forma(g, [0, 1, 2, 3, 4].map((k) => [azar(i) * w + Math.cos(k * 1.26) * (20 + azar(i, k + 2) * 50), azar(i, 9) * h + Math.sin(k * 1.26) * (16 + azar(i, k + 7) * 34)]), i % 2 ? '#241a17' : '#100c0b');
    for (const [ancho, color] of [[20, 'rgba(255,60,0,.35)'], [9, '#ff5a10'], [3, '#ffd23a']]) {
      g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let v = 0; v < 6; v++) { let x = w + 20, y = h * (0.12 + v * 0.16); g.beginPath(); g.moveTo(x, y); const fin = w * (0.05 + azar(v, 4) * 0.4); for (let k = 0; x > fin; k++) { x -= 50 + azar(v, k) * 60; y += (azar(v, k + 20) - 0.5) * 90; g.lineTo(x, y); } g.stroke(); }
    }
  },
  // aurora sobre pinos nevados
  aurora: (g, w, h) => {
    g.fillStyle = degradado(g, 0, 0, 0, h, ['#050a24', '#0e2a4f', '#123c55']); g.fillRect(0, 0, w, h);
    for (let b = 0; b < 3; b++) for (let x = 0; x < w; x += 6) { const y = h * (0.18 + b * 0.16) + Math.sin(x * 0.011 + b * 2) * h * 0.11; g.fillStyle = degradado(g, x, y - 70, x, y + 50, ['rgba(0,0,0,0)', ['rgba(60,255,170,.75)', 'rgba(80,190,255,.6)', 'rgba(190,110,255,.55)'][b], 'rgba(0,0,0,0)']); g.fillRect(x, y - 70, 6, 120); }
    for (let i = 0; i < 90; i++) { g.fillStyle = '#fff'; g.fillRect(azar(i) * w, azar(i, 3) * h * 0.55, 3, 3); }
    for (let x = -20; x < w; x += 46) { const a = 50 + azar(x, 2) * 70; forma(g, [[x - 26, h], [x, h - a], [x + 26, h]], '#04101a'); forma(g, [[x - 8, h - a + 22], [x, h - a], [x + 8, h - a + 22]], '#dff3ff'); }
  },
  // atardecer del cañón con sol a franjas y cactus
  canon: (g, w, h) => {
    g.fillStyle = degradado(g, 0, 0, 0, h, ['#3b1a57', '#c9356b', '#ff8a3c', '#ffd56a']); g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff0a8'; g.beginPath(); g.arc(w * 0.62, h * 0.62, h * 0.34, 0, 6.3); g.fill();
    for (let k = 0; k < 5; k++) { g.fillStyle = '#ff8a3c'; g.fillRect(w * 0.45, h * (0.6 + k * 0.07), w * 0.34, 3 + k * 2); }
    forma(g, [[0, h], [0, h * 0.66], [90, h * 0.66], [130, h * 0.48], [230, h * 0.48], [270, h * 0.72], [420, h * 0.78], [520, h * 0.9], [700, h * 0.8], [790, h * 0.58], [890, h * 0.58], [930, h * 0.74], [w, h * 0.74], [w, h]], '#5a1f33');
    for (const [x, a] of [[60, 90], [360, 120], [640, 70], [965, 100]]) { g.strokeStyle = '#1c0b14'; g.lineCap = 'round'; g.lineWidth = 18; g.beginPath(); g.moveTo(x, h); g.lineTo(x, h - a); g.stroke(); g.lineWidth = 11; g.beginPath(); g.moveTo(x - 4, h - a * 0.45); g.lineTo(x - 26, h - a * 0.45); g.lineTo(x - 26, h - a * 0.75); g.moveTo(x + 4, h - a * 0.6); g.lineTo(x + 24, h - a * 0.6); g.lineTo(x + 24, h - a * 0.9); g.stroke(); }
  },
  // carpas koi: escamas rojas y negras sobre blanco
  koi: (g, w, h) => {
    g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, w, h);
    for (const [x, y, rx, ry, c] of [[880, 90, 190, 130, '#e0321c'], [560, 250, 150, 100, '#e0321c'], [300, 60, 170, 90, '#14141a'], [90, 230, 140, 120, '#e0321c'], [720, 40, 70, 50, '#14141a']]) {
      g.save(); g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.283, r = 0.75 + azar(k, x) * 0.45; const px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fillStyle = c; g.fill(); g.clip();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; for (let j = 0; j < 14; j++) for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(x - rx * 1.2 + i * 32 + (j % 2) * 16, y - ry * 1.2 + j * 22, 16, -1.57, 1.57); g.stroke(); } g.restore();
    }
  },
  // viñeta de cómic: explosión y trama de puntos
  comic: (g, w, h) => {
    g.fillStyle = '#ffd21a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b66d6'; forma(g, [[0, 0], [w * 0.42, 0], [w * 0.28, h], [0, h]], '#1b66d6');
    for (let y = 10; y < h; y += 22) for (let x = 10 + (y / 22 % 2) * 11; x < w; x += 22) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(x, y, 2 + 5 * x / w, 0, 6.3); g.fill(); }
    for (const [r1, r2, c] of [[200, 96, '#111'], [178, 84, '#ff3b2f'], [112, 56, '#fff']]) forma(g, Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 6.283, r = i % 2 ? r2 : r1; return [w * 0.62 + Math.cos(a) * r * 1.25, h * 0.52 + Math.sin(a) * r * 0.8]; }), c);
    g.fillStyle = '#111'; g.font = 'italic 900 62px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VROOM', w * 0.62, h * 0.53);
  }
};

const CACHE = {};
export const esVinilo = (v) => typeof v === 'string' && v.startsWith('v-') && !!DISENOS[v.slice(2)];
function texturas(v) {
  const id = v.slice(2);
  return CACHE[id] || (CACHE[id] = { lado: lienzo(H, DISENOS[id]), arriba: lienzo(HT, DISENOS[id]) });
}
function vestir(mat, tex) {
  const antes = mat.onBeforeCompile, propia = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r);
    sh.uniforms.vinLado = { value: tex.lado }; sh.uniforms.vinArriba = { value: tex.arriba };
    sh.vertexShader = 'attribute vec3 aCarro;\nvarying vec3 vVin;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vVin = aCarro;');
    sh.fragmentShader = 'uniform sampler2D vinLado;\nuniform sampler2D vinArriba;\nvarying vec3 vVin;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 nVin = abs(normalize(cross(dFdx(vVin), dFdy(vVin))));
  float largo = clamp((vVin.z + 2.3) / 4.6, 0.0, 1.0);
  vec3 cLado = texture2D(vinLado, vec2(largo, clamp((vVin.y - 0.2) / 1.2, 0.0, 1.0))).rgb;
  vec3 cArr = texture2D(vinArriba, vec2(largo, clamp((vVin.x + 1.15) / 2.3, 0.0, 1.0))).rgb;
  diffuseColor.rgb = mix(cLado, cArr, step(0.72, nVin.y));`);
  };
  mat.customProgramCacheKey = () => 'vinilo' + propia;
  mat.color.set(0xffffff);
}
// se llama al final de crearCoche: viste todas las piezas de chapa (las marcadas con userData.pintura)
export function ponerVinilo(cuerpo, v) {
  if (!esVinilo(v)) return;
  const tex = texturas(v), hechos = new Set();
  cuerpo.updateMatrixWorld(true);
  const inv = cuerpo.matrixWorld.clone().invert(), p3 = new THREE.Vector3();
  cuerpo.traverse((o) => {
    if (!o.isMesh || !o.material.userData?.pintura) return;
    if (!hechos.has(o.material)) { hechos.add(o.material); vestir(o.material, tex); }
    o.geometry = o.geometry.clone();
    const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3), m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i++) { p3.fromBufferAttribute(p, i).applyMatrix4(m); a.set([p3.x, p3.y, p3.z], i * 3); }
    o.geometry.setAttribute('aCarro', new THREE.BufferAttribute(a, 3));
  });
}
