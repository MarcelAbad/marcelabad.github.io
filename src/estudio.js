// Expositor del garaje: el coche sobre un suelo oscuro que lo refleja, con sus propias luces.
import * as THREE from 'three';

function lienzo(w, h, pintar) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; pintar(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function crearEstudio() {
  const scene = new THREE.Scene();
  scene.background = lienzo(1024, 576, (g) => {
    const f = g.createRadialGradient(700, 250, 40, 620, 300, 700);
    f.addColorStop(0, '#5a2434'); f.addColorStop(0.45, '#24111d'); f.addColorStop(1, '#090810'); g.fillStyle = f; g.fillRect(0, 0, 1024, 576);
    g.globalAlpha = 0.07; g.fillStyle = '#ff6a3c';   // franjas inclinadas de la marca
    for (const x of [520, 640, 900]) { g.beginPath(); g.moveTo(x + 130, 0); g.lineTo(x + 190, 0); g.lineTo(x + 40, 420); g.lineTo(x - 20, 420); g.fill(); }
  });
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1a20, 1.1));
  const luz = (color, f, x, y, z) => { const l = new THREE.DirectionalLight(color, f); l.position.set(x, y, z); scene.add(l); };
  luz(0xfff1de, 2.2, 4, 7, 6); luz(0x9fc0ff, 1.2, -7, 3, 1); luz(0xff7a3c, 2.0, 2, 3, -7);

  const plano = (geo, mat, y, orden) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = orden; scene.add(m); return m; };
  // suelo semitransparente: deja ver la copia invertida del coche, que hace de reflejo
  const suelo = lienzo(512, 512, (g) => { const f = g.createRadialGradient(256, 256, 30, 256, 256, 256); f.addColorStop(0, 'rgba(28,18,28,.74)'); f.addColorStop(0.5, 'rgba(18,12,20,.93)'); f.addColorStop(0.85, 'rgba(10,8,15,.98)'); f.addColorStop(1, 'rgba(10,8,15,0)'); g.fillStyle = f; g.fillRect(0, 0, 512, 512); });
  plano(new THREE.CircleGeometry(13, 64), new THREE.MeshBasicMaterial({ map: suelo, transparent: true, depthWrite: false }), 0.001, 1);
  const sombra = lienzo(256, 256, (g) => { const f = g.createRadialGradient(128, 128, 20, 128, 128, 126); f.addColorStop(0, 'rgba(0,0,0,.85)'); f.addColorStop(0.6, 'rgba(0,0,0,.45)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 256); });
  plano(new THREE.PlaneGeometry(3.6, 6), new THREE.MeshBasicMaterial({ map: sombra, transparent: true, depthWrite: false }), 0.004, 2);
  plano(new THREE.RingGeometry(3.45, 3.49, 96), new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.85 }), 0.006, 3);
  plano(new THREE.RingGeometry(3.75, 3.762, 96), new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.3 }), 0.006, 3);

  let coche = null, reflejo = null;
  return {
    scene,
    meter(raiz) {
      if (raiz !== coche) {
        if (coche && coche.parent === scene) scene.remove(coche);
        if (reflejo) scene.remove(reflejo);
        coche = raiz; reflejo = raiz.clone(true); reflejo.scale.y *= -1; scene.add(reflejo);
        reflejo.traverse((o) => { if (o.name === 'neonSuelo') o.visible = false; });   // la luz del suelo no se refleja en sí misma
      }
      if (coche.parent !== scene) scene.add(coche);
      coche.position.set(0, 0, 0); coche.rotation.set(0, 0, 0); reflejo.position.set(0, 0, 0); reflejo.rotation.set(0, 0, 0);
    }
  };
}
