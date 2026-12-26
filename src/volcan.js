// Aspecto de volcán (circuito.volcan): río de lava que cruza bajo el salto, lagos y grietas al rojo, volcán con humo y ceniza en el aire.
import * as THREE from 'three';
import { ANCHO, mulberry32 } from './track.js';

const RUIDO = `
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

// material de lava: placas de costra oscura que flotan sobre roca fundida
function matLava(uT) {
  return new THREE.ShaderMaterial({
    uniforms: uT, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
    vertexShader: 'attribute float aB; varying float vB; varying vec3 w; void main() { vB = aB; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float t; varying float vB; varying vec3 w; ${RUIDO}
      void main() {
        vec2 p = w.xz * 0.22; float a = vn(p + vec2(t * 0.25, t * 0.1)), b = vn(p * 2.3 - vec2(t * 0.35, -t * 0.2));
        float n = a * 0.65 + b * 0.35 + 0.06 * sin(t * 2.0 + w.x * 0.3);
        vec3 c = mix(vec3(1.0, 0.86, 0.25), vec3(1.0, 0.36, 0.02), smoothstep(0.28, 0.48, n));
        c = mix(c, vec3(0.62, 0.07, 0.0), smoothstep(0.48, 0.60, n));
        c = mix(c, vec3(0.13, 0.05, 0.04), smoothstep(0.60, 0.68, n));
        c = mix(c, vec3(0.10, 0.04, 0.03), smoothstep(0.80, 0.98, vB));
        c += vec3(1.0, 0.45, 0.05) * smoothstep(0.66, 0.80, vB) * (1.0 - smoothstep(0.80, 0.90, vB)) * 0.7;
        gl_FragColor = vec4(c, 1.0 - smoothstep(0.93, 1.0, vB));
      }`
  });
}

function malla(scene, pos, borde, mat) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(borde, 1));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m;
}

function texSuave() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
}

// grietas al rojo en el suelo, lejos del asfalto: se añaden al material del terreno
export function grietas(mat, uT) {
  const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    antes(sh); sh.uniforms.tl = uT.t;
    sh.vertexShader = 'attribute float aCalor; varying float vCalor; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCalor = aCalor; vW = position;');
    sh.fragmentShader = 'uniform float tl; varying float vCalor; varying vec3 vW;\n' + RUIDO + '\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 p = vW.xz * 0.115 + vec2(vn(vW.xz * 0.21), vn(vW.xz * 0.19 + 7.0)) * 1.3; float g = abs(vn(p) - 0.5);
        float zona = smoothstep(0.42, 0.72, vn(vW.xz * 0.028 + 3.0)) * vCalor, late = 0.8 + 0.2 * sin(tl * 1.8 + vn(vW.xz * 0.05) * 9.0);
        totalEmissiveRadiance += (vec3(1.0, 0.34, 0.02) * (1.0 - smoothstep(0.008, 0.040, g)) * 1.5 + vec3(0.55, 0.08, 0.0) * (1.0 - smoothstep(0.02, 0.14, g)) * 0.6) * zona * late; }`);
  };
  mat.customProgramCacheKey = () => 'suelo-volcan';
}

export function decorarVolcan(scene, circuito, uT) {
  const rnd = mulberry32(circuito.semilla * 41 + 5), lava = matLava(uT), suave = texSuave();
  const brillo = (x, y, z, s, color, op) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.set(s, s, 1); scene.add(m); return m; };
  const alt = (x, z) => circuito.alturaTerreno(x, z);

  // ---------- río de lava bajo el salto ----------
  if (circuito.lava) {
    const { a, b } = circuito.lava, p = circuito.pts.find((q) => q.s >= (a + b) / 2), lx = Math.cos(p.rumbo), lz = -Math.sin(p.rumbo), ax = Math.sin(p.rumbo), az = Math.cos(p.rumbo);
    const semi = (b - a) / 2 + 1.2, cortes = [-1, -0.82, -0.5, 0, 0.5, 0.82, 1], filas = [];
    for (let l = -110; l <= 110; l += 2.5) {
      const serp = 11 * Math.sin(l * 0.05) * Math.min(1, Math.max(0, (Math.abs(l) - 11) / 24)), ancho = semi * (1 - Math.max(0, Math.abs(l) - 60) / 60);
      const cx = p.x + lx * l + ax * serp, cz = p.z + lz * l + az * serp, cerca = Math.max(0, Math.min(1, (26 - Math.abs(l)) / 16));
      filas.push(cortes.map((k) => { const x = cx + ax * ancho * k, z = cz + az * ancho * k, yt = alt(x, z) + 0.4; return [x, yt + (Math.max(yt, p.y + 0.26) - yt) * cerca, z, Math.abs(k)]; }));
    }
    const pos = [], borde = [];
    for (let i = 0; i < filas.length - 1; i++) for (let k = 0; k < cortes.length - 1; k++) {
      const v = [filas[i][k], filas[i][k + 1], filas[i + 1][k], filas[i + 1][k + 1]];
      for (const n of [0, 1, 2, 1, 3, 2]) { pos.push(v[n][0], v[n][1], v[n][2]); borde.push(v[n][3]); }
    }
    malla(scene, pos, borde, lava);
    for (let l = -48; l <= 48; l += 12) brillo(p.x + lx * l, p.y + 1.5, p.z + lz * l, 16, 0xff5a10, 0.28);
  }

  // ---------- lagos de lava lejos de la carretera ----------
  {
    let n = 0;
    for (let i = 0; i < 1200 && n < 46; i++) {
      const p = circuito.pts[Math.floor(rnd() * circuito.pts.length)], lado = rnd() < 0.5 ? -1 : 1, d = 17 + rnd() * 45;
      const x = p.x + Math.cos(p.rumbo) * lado * d, z = p.z - Math.sin(p.rumbo) * lado * d, R = 3 + rnd() * 6;
      if (circuito.cercano(x, z).d < R + ANCHO + 5) continue;
      let y = -1e9; for (let k = 0; k < 8; k++) y = Math.max(y, alt(x + Math.cos(k * 0.785) * R, z + Math.sin(k * 0.785) * R)); y += 0.25;
      if (y - alt(x, z) > 2.5) continue;
      const pos = [], borde = [], aro = [];
      for (let k = 0; k <= 16; k++) { const an = k / 16 * 6.2832, rr = R * (0.75 + 0.35 * circuito.noise(Math.cos(an) * 2 + n, Math.sin(an) * 2)); aro.push([x + Math.cos(an) * rr, z + Math.sin(an) * rr]); }
      for (let k = 0; k < 16; k++) { pos.push(x, y, z, aro[k][0], y - 0.15, aro[k][1], aro[k + 1][0], y - 0.15, aro[k + 1][1]); borde.push(0, 1, 1); }
      malla(scene, pos, borde, lava); n++;
      if (n % 3 === 0) brillo(x, y + 1.2, z, R * 3, 0xff4a08, 0.22);
    }
  }

  // ---------- el volcán ----------
  const cx = (circuito.minX + circuito.maxX) / 2, cz = (circuito.minZ + circuito.maxZ) / 2;
  const vx = cx - 160, vz = cz + 1080, H = 470, R0 = 620, Rc = 95;
  {
    const SEG = 48, ANI = 14, pos = [], col = [], c = new THREE.Color(), roca = new THREE.Color(0x3a1f24), pie = new THREE.Color(0x8a3626), fuego = new THREE.Color(0xff7a14), amar = new THREE.Color(0xffd23a);
    const punto = (i, j) => { const u = j / ANI, an = (i % SEG) / SEG * 6.2832, r = Rc + (R0 - Rc) * Math.pow(1 - u, 1.55), rug = 1 + 0.13 * (circuito.noise(an * 3.1 + 4, u * 5) - 0.5) * (1 - u * 0.5); return [vx + Math.cos(an) * r * rug, -30 + (H + 30) * u + (j === ANI ? 34 * circuito.noise(an * 4, 9) - 17 : 0), vz + Math.sin(an) * r * rug]; };
    const coladas = [34, 39, 30, 43, 25];
    for (let i = 0; i < SEG; i++) for (let j = 0; j < ANI; j++) {
      const q = [punto(i, j), punto(i + 1, j), punto(i + 1, j + 1), punto(i, j + 1)];
      for (const tri of [[0, 2, 1], [0, 3, 2]]) {
        const col_ = coladas.indexOf(i), largo = col_ < 0 ? 0 : [0.2, 0.45, 0.6, 0.35, 0.65][col_];
        if (col_ >= 0 && j / ANI > largo) c.copy(fuego).lerp(amar, (j / ANI - largo) / (1 - largo));
        else c.copy(pie).lerp(roca, Math.min(1, j / ANI * 1.6)).multiplyScalar(0.82 + 0.36 * circuito.noise(i * 0.9, j * 0.8));
        if (j === ANI - 1) c.copy(fuego).lerp(amar, (i % 3) / 3);
        for (const v of tri) { pos.push(...q[v]); col.push(c.r, c.g, c.b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m);
  }
  brillo(vx, H + 40, vz - Rc, 520, 0xff6a14, 0.85); brillo(vx, H + 10, vz - Rc, 230, 0xffc040, 0.9);
  const humo = [];
  for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, transparent: true, depthWrite: false, fog: false })); scene.add(m); humo.push({ m, f: i / 26, dx: rnd() - 0.5, dz: rnd() - 0.5 }); }
  const chispas = [];   // rocas incandescentes que escupe el cráter
  for (let i = 0; i < 22; i++) chispas.push({ m: brillo(vx, H, vz, 22 + rnd() * 26, 0xffa020, 1), f: rnd(), a: rnd() * 6.2832, v: 70 + rnd() * 170, h: 110 + rnd() * 230 });

  // ---------- ascuas y ceniza alrededor de la cámara ----------
  const nubes = (n, color, tam, sube, deriva, aditivo, op) => {
    const p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = rnd() * 90;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { t: uT.t, color: { value: new THREE.Color(color) }, tam: { value: tam }, sube: { value: sube }, deriva: { value: deriva }, op: { value: op } },
      transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `uniform float t; uniform float tam; uniform float sube; uniform float deriva; varying float vA;
        void main() { float f = fract(position.x * 0.137 + position.z * 0.291);
          vec3 q = position + vec3(t * deriva * (0.5 + f) + sin(t * 1.3 + position.z) * 1.2, t * sube * (0.6 + f), sin(t * 0.9 + position.x) * 1.2);
          q = mod(q - cameraPosition + 45.0, 90.0) - 45.0 + cameraPosition;
          vec4 v = viewMatrix * vec4(q, 1.0); float d = -v.z; vA = smoothstep(2.0, 7.0, d) * (1.0 - smoothstep(30.0, 45.0, d)) * (0.6 + 0.4 * sin(t * 6.0 * f + position.y));
          gl_PointSize = tam * (0.6 + f) * projectionMatrix[1][1] * 500.0 / max(1.0, d); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 color; uniform float op; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(color, op * vA * (1.0 - smoothstep(0.2, 0.5, d))); }'
    }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  };
  nubes(520, 0xff8a1e, 0.11, 2.6, 1.6, true, 1);
  nubes(700, 0x6f6266, 0.09, -1.1, 2.2, false, 0.75);

  const gris = new THREE.Color(0x2a1a22), naranja = new THREE.Color(0xc4542a);
  return (t) => {
    for (const h of humo) {
      const u = (h.f + t * 0.014) % 1;
      h.m.position.set(vx + u * u * 520 + h.dx * 90 * (1 + u), H + 30 + u * 520, vz + h.dz * 90);
      const s = 130 + u * 420; h.m.scale.set(s, s, 1); h.m.material.color.copy(naranja).lerp(gris, Math.min(1, u * 3)); h.m.material.opacity = 0.9 * Math.min(1, u * 8) * (1 - u * u);
    }
    for (const c of chispas) { const u = (c.f + t * 0.28) % 1, r = c.v * u; c.m.position.set(vx + Math.cos(c.a) * r, H + 20 + 4 * c.h * u * (1 - u) - 90 * u * u, vz - Rc * 0.4 + Math.sin(c.a) * r * 0.5); c.m.material.opacity = 1 - u * u; }
  };
}

// árbol calcinado (sustituye a pinos y hojas)
export function geoQuemado(juntar, semilla = 1) {
  const rnd = mulberry32(semilla), piezas = [], negro = new THREE.Color(0x1c1416), ascua = new THREE.Color(0xff6a14);
  const rama = (r0, r1, largo, inc, ang, y, punta) => {
    const g = new THREE.CylinderGeometry(r1, r0, largo, 5, 2, false).toNonIndexed(); g.translate(0, largo / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const col = punta && p.getY(i) > largo * 0.93 ? ascua : negro, k = 0.8 + 0.5 * (p.getY(i) / largo); c.set([col.r * k, col.g * k, col.b * k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.rotateZ(inc); g.rotateY(ang); g.translate(0, y, 0); piezas.push(g);
  };
  rama(0.3, 0.07, 4.4, 0.04, 0, 0, true);
  for (let i = 0; i < 5; i++) rama(0.11, 0.025, 1.1 + rnd() * 1.2, 0.6 + rnd() * 0.6, i * 2.4 + rnd(), 1.4 + i * 0.55, i % 2 === 0);
  return juntar(piezas);
}
