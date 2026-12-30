// Flechas de turbo en el suelo (circuito.turbos). Solo se ven: el empujón está en car.js.
import * as THREE from 'three';

export function ponerFlechas(scene, circuito) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 192; const g = cv.getContext('2d');
  g.fillStyle = 'rgba(10,8,24,0.75)'; g.fillRect(0, 0, 128, 192);
  g.strokeStyle = '#19e6ff'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 184);
  ['#fff36b', '#ffd21a', '#ff9a1a'].forEach((c, i) => { const y = 26 + i * 50; g.fillStyle = c; g.beginPath(); g.moveTo(14, y + 40); g.lineTo(64, y); g.lineTo(114, y + 40); g.lineTo(114, y + 62); g.lineTo(64, y + 24); g.lineTo(14, y + 62); g.closePath(); g.fill(); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const placa = new THREE.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false });
  // flechas flotantes encima, para que se vean desde lejos (se atraviesan)
  const forma = new THREE.Shape([[-1.5, 0], [0, 1], [1.5, 0], [1.5, -0.55], [0, 0.45], [-1.5, -0.55]].map((v) => new THREE.Vector2(v[0], v[1])));
  const geoV = new THREE.ShapeGeometry(forma);
  const piezas = [];
  for (const t of circuito.turbos) {
    if (t.semi) continue;   // las campanadas se dibujan en escenas.js
    const grupo = new THREE.Group(); grupo.position.set(t.x, t.y + 0.19, t.z); grupo.rotation.order = 'YXZ'; grupo.rotation.y = t.rumbo;
    const sig = circuito.pts.find((p) => p.s >= t.s + 3); if (sig) grupo.rotation.x = -Math.atan2(sig.y - t.y, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.4), placa); m.rotation.set(-Math.PI / 2, 0, Math.PI); grupo.add(m);
    const flotan = [0, 1, 2].map((k) => { const f = new THREE.Mesh(geoV, new THREE.MeshBasicMaterial({ color: [0xfff36b, 0xffd21a, 0xff9a1a][k], side: THREE.DoubleSide, fog: false })); const borde = new THREE.Mesh(geoV, new THREE.MeshBasicMaterial({ color: 0x120c24, side: THREE.DoubleSide, fog: false })); borde.scale.set(1.16, 1.3, 1); borde.position.set(0, -0.03, 0.05); f.add(borde); f.position.set(0, 2.6 + k * 0.85, 0); grupo.add(f); return f; });
    scene.add(grupo); piezas.push(flotan);
  }
  return (t) => { piezas.forEach((f, i) => f.forEach((q, k) => { q.scale.setScalar(1 + 0.14 * Math.max(0, Math.sin(t * 7 - k * 1.4 + i))); q.position.y = 2.6 + k * 0.85 + Math.sin(t * 3 + i) * 0.15; })); };
}
