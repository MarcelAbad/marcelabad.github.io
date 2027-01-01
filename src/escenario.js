// Escenario 3D de los menús (ranking, mapas, amigos, perfil): podio, duelo y tu coche sobre la carretera del mapa de hoy.
import * as THREE from 'three';
import { crearCoche } from './carmodel.js';
import { POR_ID, clave, EQUIPO_DEF } from './catalogo.js';

const CAMPOS = [['modelo', 'coche'], ['color', 'pintura'], ['franja', 'franja'], ['estiloFranja', 'estiloFranja'], ['acabado', 'acabado'], ['llantas', 'llantas'], ['rines', 'rines'], ['aleron', 'aleron'], ['gorro', 'gorro'], ['luces', 'luces']];
// del "equipo" que guarda el servidor (identificadores) a las opciones del modelo 3D
export function opcionesDe(e) {
  const o = { numero: e?.numero || '12', interior: true };
  for (const [k, cat] of CAMPOS) { const x = POR_ID[clave(cat, e?.[cat])] || POR_ID[clave(cat, EQUIPO_DEF[cat])]; if (x) o[k] = x.valor; }
  return o;
}

const PODIO = [{ x: 0, alto: 1.7, color: 0xe8b52a, z: -0.6 }, { x: -4.3, alto: 0.95, color: 0xaeb8cc, z: 0.5 }, { x: 4.3, alto: 0.5, color: 0xc0743a, z: 0.5 }];

export function crearEscenario({ scene, circuito, renderer, tam }) {
  const sitio = circuito.pts.find((p) => p.s >= 40) || circuito.pts[0];
  const base = new THREE.Group(); base.position.set(sitio.x, (sitio.y || 0) + 0.45, sitio.z); base.rotation.y = sitio.rumbo + Math.PI; base.visible = false; scene.add(base); base.updateMatrixWorld();
  const coches = new Map();   // montar un coche cuesta en un móvil: los ya montados se reutilizan
  let spec = null, firma = '', girar = [], numeros = null;

  function coche(e) {
    const o = opcionesDe(e), f = JSON.stringify(o);
    let m = coches.get(f);
    if (!m) {
      m = crearCoche(o); for (const l of m.llamas) l.visible = false; for (const h of m.haces || []) h.visible = false;
      m.raiz.traverse((x) => { if (x.isMesh) x.castShadow = true; }); coches.set(f, m);
      if (coches.size > 10) { const [k, v] = coches.entries().next().value; if (!v.raiz.parent) { coches.delete(k); v.raiz.traverse((x) => { if (x.isMesh) x.geometry?.dispose?.(); }); } }
    }
    return m.raiz.parent ? m.raiz.clone() : m.raiz;
  }
  function peana(radio, alto, y, color, x = 0, z = 0) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(radio, radio + 0.1, alto + 2, 48), new THREE.MeshStandardMaterial({ color: 0x1d1a2c, roughness: 0.4, metalness: 0.6 }));
    b.position.set(x, y - (alto + 2) / 2, z); b.receiveShadow = true; base.add(b);
    const a = new THREE.Mesh(new THREE.TorusGeometry(radio, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color })); a.rotation.x = Math.PI / 2; a.position.set(x, y, z); base.add(a);
  }

  function lienzo(w, h, pinta) { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  const luz = (color, opacidad = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad === 1, toneMapped: false });
  function malla(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; base.add(m); return m; }
  function halo(x, y, z, radio, color, fuerza) {   // luz suave sobre el suelo
    const t = lienzo(128, 128, (g) => { const d = g.createRadialGradient(64, 64, 10, 64, 64, 64); d.addColorStop(0, '#fff'); d.addColorStop(1, '#0000'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
    malla(new THREE.PlaneGeometry(radio * 2, radio * 2), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity: fuerza, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), x, y, z).rotation.x = -Math.PI / 2;
  }
  function cifra(n, color, alto, x, y, z) {
    const t = lienzo(256, 256, (g) => { g.font = 'italic 900 200px Orbitron, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color; g.fillText(n, 124, 136); g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = '#ffffffcc'; g.strokeText(n, 124, 136); });
    malla(new THREE.PlaneGeometry(alto, alto), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), x, y, z);
  }
  const CSS = ['#ffd45a', '#dfe6f5', '#f0a066'];
  function cajon(i, p) {
    const alto = p.alto + 2;   // plataforma de exposición: disco pulido con aros de luz, como en el garaje
    halo(p.x, 0.03, p.z, 3.3, p.color, 0.5);
    malla(new THREE.CylinderGeometry(2.08, 2.22, alto, 72), new THREE.MeshStandardMaterial({ color: 0x17151f, roughness: 0.22, metalness: 0.85 }), p.x, p.alto - alto / 2, p.z);
    malla(new THREE.CylinderGeometry(2.02, 2.02, 0.03, 72), new THREE.MeshStandardMaterial({ color: 0x0b0a12, roughness: 0.06, metalness: 0.9 }), p.x, p.alto + 0.005, p.z);
    for (const [r, grosor, y] of [[2.08, 0.045, p.alto], [1.55, 0.015, p.alto + 0.025], [2.23, 0.035, 0.07]]) malla(new THREE.TorusGeometry(r, grosor, 8, 96), luz(p.color), p.x, y, p.z).rotation.x = Math.PI / 2;
    cifra(i + 1, CSS[i], Math.min(1.05, p.alto + 0.1), p.x, p.alto / 2, p.z + 2.24);
  }

  function montar() {
    base.clear(); girar = [];
    const pon = (e, x, y, z, angulo, balanceo, vueltas = 0) => { const m = coche(e); m.scale.setScalar(0.98); m.position.set(x, y, z); base.add(m); girar.push({ m, angulo, balanceo, vueltas }); };
    if (spec.tipo === 'podio') PODIO.forEach((p, i) => {
      if (i >= spec.equipos.length) return;
      cajon(i, p);
      if (spec.equipos[i] !== undefined) pon(spec.equipos[i], p.x, p.alto, p.z, 0.6, 0, 1);   // los tres giran a la vez
    });
    else if (spec.tipo === 'perfil') { peana(2.9, 0.2, 0.2, 0xffd23a); pon(spec.equipos[0], 0, 0.2, 0, 0.7, 0, 1); }
    else if (spec.tipo === 'duelo') spec.equipos.forEach((e, i) => { if (e !== undefined) pon(e, i ? 3.7 : -3.7, 0, 0, i ? -0.75 : 0.75, 0.12); });
  }

  return {
    get activo() { return !!spec; },
    posicion: base.position,
    poner(nuevo) {
      spec = nuevo; base.visible = !!nuevo;
      if (!nuevo) { firma = ''; base.clear(); girar = []; return; }
      const f = JSON.stringify([nuevo.tipo, nuevo.equipos && nuevo.equipos.map((e) => e === undefined ? 'espera' : opcionesDe(e))]);
      if (f !== firma) { firma = f; montar(); }
    },
    // coloca la cámara según lo que se esté enseñando y pega los carteles del podio bajo su coche
    camara(cam) {
      const [w, h] = tam(), tipo = spec.tipo, asp = w / h;
      let dist = 16, alto = 3.6, mira = 0.8, dx = 0, dy = 0, fov = 30;
      if (tipo === 'podio') { fov = 28; dist = Math.max(20, 13 / (0.58 * 2 * Math.tan(THREE.MathUtils.degToRad(14)) * asp)); alto = 1.4 + dist * 0.2; mira = 1.1; dx = -w * 0.205; }
      else if (tipo === 'duelo') { dist = Math.max(17, 12 / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * asp)); alto = dist * 0.2; dy = h * 0.13; }
      else if (tipo === 'perfil') { dist = 15.5; dy = h * 0.06; }
      cam.position.copy(base.localToWorld(new THREE.Vector3(0, alto, dist))); cam.lookAt(base.localToWorld(new THREE.Vector3(0, mira, 0)));
      cam.fov = fov; cam.setViewOffset(w, h, dx, dy, w, h); cam.updateMatrixWorld();
      const t = performance.now() / 1000;
      girar.forEach((g, i) => { g.m.rotation.y = g.vueltas ? t * 0.38 + g.angulo : g.angulo + Math.sin(t / 1.6 + i * 2) * g.balanceo; });
      if (tipo === 'podio' && spec.carteles) spec.carteles.forEach((el, i) => {
        if (!el || !el.isConnected) return; const p = PODIO[i], v = base.localToWorld(new THREE.Vector3(p.x, 0, p.z + 2.05)).project(cam);
        const medio = el.offsetWidth / 2, x = Math.round(Math.max(medio + 2, Math.min(w - medio - 2, (v.x + 1) / 2 * w))), y = Math.round(Math.min((1 - v.y) / 2 * h + 4, h - el.offsetHeight - 4));
        if (el._x !== x || el._y !== y) { el._x = x; el._y = y; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.visibility = 'visible'; }
      });
    },
    // foto del coche exacto de un jugador (para los carnés de amigos)
    foto(e) {
      const W = 240, H = 156, [aw, ah] = tam(), cv = renderer.domElement, pr = renderer.getPixelRatio();
      const escena = new THREE.Scene(); escena.background = new THREE.Color(0x2c2346);
      escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1a20, 1.5)); const l = new THREE.DirectionalLight(0xfff1de, 2.4); l.position.set(4, 7, 6); escena.add(l);
      const cam = new THREE.PerspectiveCamera(27, W / H, 0.1, 60); cam.position.set(5.4, 2.2, 5.1); cam.lookAt(0, 0.62, 0.1);
      const m = coche(e), padre = m.parent, antes = [m.position.clone(), m.rotation.y, m.scale.x]; m.position.set(0, 0, 0); m.rotation.y = 0; m.scale.setScalar(1); escena.add(m);
      renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.render(escena, cam);
      const copia = document.createElement('canvas'); copia.width = W; copia.height = H; copia.getContext('2d').drawImage(cv, 0, cv.height - H * pr, W * pr, H * pr, 0, 0, W, H);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, aw, ah);
      escena.remove(m); if (padre) { padre.add(m); m.position.copy(antes[0]); m.rotation.y = antes[1]; m.scale.setScalar(antes[2]); }
      return copia.toDataURL('image/jpeg', 0.86);
    }
  };
}
