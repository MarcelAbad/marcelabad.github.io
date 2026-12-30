// Miniaturas de la tienda: fotos ya hechas (miniaturas/*.jpg). Dibujarlas en el móvil lo dejaba clavado.
// El pintor solo lo usa miniaturas.mjs, en el ordenador, para generarlas.
import * as THREE from 'three';

const CAMPO = { coche: 'modelo', pintura: 'color', acabado: 'acabado', estiloFranja: 'estiloFranja', franja: 'franja', rines: 'rines', llantas: 'llantas', aleron: 'aleron', gorro: 'gorro', luces: 'luces' };
const W = 220, H = 140;
// [posición de la cámara], [adónde mira], grados
const VISTAS = { rines: [[3.9, 0.75, 2.0], [0.9, 0.42, 1.3], 19], aleron: [[3.8, 2.6, -5], [0, 0.95, -1.3], 26], gorro: [[4.2, 3, 4.6], [0, 1.2, 0], 34], normal: [[5.2, 2.1, 4.9], [0, 0.6, 0.1], 27] };
VISTAS.llantas = VISTAS.rines;

// HTML de la miniatura, o null si esa categoría no la tiene
export function htmlMini(cat, id, coche = 'rally') {
  if (!CAMPO[cat]) return null;
  const base = `miniaturas/${cat}-${id}.jpg`, mia = cat !== 'coche' && coche !== 'rally' ? `miniaturas/${coche}/${cat}-${id}.jpg` : base;   // las opciones, sobre tu coche
  return `<img class="mini" alt="" loading="lazy" decoding="async" src="${mia}"${mia === base ? '' : ` onerror="this.onerror=null;this.src='${base}'"`}>`;
}
export const CATEGORIAS_MINI = Object.keys(CAMPO);

export function crearPintor({ renderer, opciones, crearCoche, valor, tam }) {
  const escena = new THREE.Scene(); escena.background = new THREE.Color(0x242136);
  escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1a20, 1.4));
  for (const [c, f, x, y, z] of [[0xfff1de, 2.2, 4, 7, 6], [0x9fc0ff, 1.2, -7, 3, 1], [0xff7a3c, 1.6, 2, 3, -7]]) { const l = new THREE.DirectionalLight(c, f); l.position.set(x, y, z); escena.add(l); }
  const camara = new THREE.PerspectiveCamera(33, W / H, 0.1, 60);
  const copia = document.createElement('canvas'); copia.width = W; copia.height = H; const g = copia.getContext('2d');

  function pintar(cat, id) {
    const o = Object.assign(opciones(), { ligero: false, [CAMPO[cat]]: valor(cat, id) });
    if (cat === 'franja' && o.estiloFranja === 'ninguna') o.estiloFranja = 'doble';
    if (cat === 'pintura' && String(o.estiloFranja).startsWith('v-')) o.estiloFranja = 'ninguna';   // un vinilo taparía la pintura
    const m = crearCoche(o); escena.add(m.raiz); for (const l of m.llamas) l.visible = false;
    const [pos, mira, fov] = VISTAS[cat] || VISTAS.normal; camara.position.set(...pos); camara.lookAt(...mira); camara.fov = fov; camara.updateProjectionMatrix();
    const pr = renderer.getPixelRatio(), [aw, ah] = tam(), cv = renderer.domElement;
    renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.render(escena, camara);
    g.drawImage(cv, 0, cv.height - H * pr, W * pr, H * pr, 0, 0, W, H);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, aw, ah);
    escena.remove(m.raiz); m.raiz.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); } });
    return copia.toDataURL('image/jpeg', 0.88);
  }
  return pintar;
}
