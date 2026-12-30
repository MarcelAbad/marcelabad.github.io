// Detalles que hacen que el coche parezca de verdad (solo visual): sombra de contacto, luces de freno, discos al rojo y polvo en la carrocería.
import * as THREE from 'three';

let SOMBRA = null, HALO = null;
function textura(w, h, dibujar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'));
  return new THREE.CanvasTexture(c);
}
const texSombra = () => (SOMBRA ||= textura(128, 256, (g) => {
  g.shadowColor = '#000'; g.shadowBlur = 26; g.shadowOffsetY = 1000; g.fillStyle = '#000';
  g.beginPath(); g.roundRect(26, 30 - 1000, 76, 196, 26); g.fill();
}));
const texHalo = () => (HALO ||= textura(64, 64, (g) => {
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 31); d.addColorStop(0, 'rgba(255,150,120,1)'); d.addColorStop(0.3, 'rgba(255,40,20,.7)'); d.addColorStop(1, 'rgba(255,0,0,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
}));

// polvo: la pintura se va tiñendo de abajo arriba y de atrás adelante, con manchas; también pierde brillo
function conPolvo(mat, u) {
  const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r);
    sh.uniforms.uPolvo = u.cantidad; sh.uniforms.uPolvoColor = u.color;
    sh.vertexShader = 'varying vec3 vPolvoP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPolvoP = position;');
    sh.fragmentShader = 'uniform float uPolvo;\nuniform vec3 uPolvoColor;\nvarying vec3 vPolvoP;\nfloat polvoHash(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n'
      + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat mancha = 0.55 * polvoHash(vPolvoP * 9.0) + 0.45 * polvoHash(vPolvoP * 31.0);\nfloat sucio = uPolvo * clamp(smoothstep(1.15, 0.3, vPolvoP.y) * (0.75 + 0.25 * smoothstep(1.2, -2.0, vPolvoP.z)) * (0.55 + 0.9 * mancha), 0.0, 0.85);\ndiffuseColor.rgb = mix(diffuseColor.rgb, uPolvoColor, sucio);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, sucio);');
  };
  mat.customProgramCacheKey = () => 'polvo' + clave;
  mat.needsUpdate = true;
}

export function realismo(raiz, cuerpo, { mDisco, ligero, ancho, zF, zT }) {
  // sombra de contacto: mancha suave pegada al suelo, bajo el coche
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(ancho * 2.5, (zF - zT) * 1.22), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.set(0, 0.035, (zF + zT) / 2); sombra.renderOrder = 2; raiz.add(sombra);   // con renderOrder 2 los fantasmas la ocultan (igual que las pegatinas)

  // pilotos: se buscan las piezas rojas encendidas de la cola de cada modelo y se les pone un halo encima
  const rojos = new Set(), pintados = new Set(), lados = [[], []];
  cuerpo.traverse((o) => {
    const m = o.isMesh && o.material; if (!m || !m.isMeshStandardMaterial && !m.isMeshLambertMaterial) return;
    const e = m.emissive, roja = e && e.r > 0.3 && e.g < 0.12 && e.b < 0.12;
    if (roja) {
      const p = o.geometry.attributes.position; let detras = false;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) + o.position.z < -1.4) { detras = true; const x = p.getX(i) + o.position.x; if (Math.abs(x) > 0.3) lados[x > 0 ? 1 : 0].push([x, p.getY(i) + o.position.y, p.getZ(i) + o.position.z]); }
      if (detras) rojos.add(m);
    } else if (m.isMeshStandardMaterial && !m.userData.limpio && !m.transparent && (!e || e.getHex() === 0)) pintados.add(m);
  });
  const base = new Map([...rojos].map((m) => [m, m.emissiveIntensity]));
  const halos = lados.filter((l) => l.length).map((l) => {
    const med = (k) => l.reduce((a, p) => a + p[k], 0) / l.length, z = Math.min(...l.map((p) => p[2]));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    s.position.set(med(0), med(1), z - 0.09); s.visible = false; cuerpo.add(s); return s;
  });

  const polvo = { cantidad: { value: 0 }, color: { value: new THREE.Color(0x8a6a4a) } };
  if (!ligero) for (const m of pintados) conPolvo(m, polvo);

  let freno = 0, calor = 0;
  function animar(dt, frenando, vel) {
    freno += ((frenando ? 1 : 0) - freno) * Math.min(1, dt * 18);
    for (const [m, i] of base) m.emissiveIntensity = i * (1 + freno * 0.7);
    for (const s of halos) { s.visible = freno > 0.03; s.material.opacity = freno * 0.55; s.scale.set(0.52, 0.34, 1); }
    calor = Math.max(0, Math.min(1, calor + (frenando && vel > 12 ? dt * 1.6 : -dt * 0.6)));
    mDisco.emissive.setRGB(1, 0.22, 0.02); mDisco.emissiveIntensity = calor * 2.2;
  }
  // cantidad 0..1 y color del polvo según el suelo del día
  function ensuciar(cantidad, color) { polvo.cantidad.value = cantidad; if (color !== undefined) polvo.color.value.setHex(color); }
  return { sombra, animar, ensuciar };
}
