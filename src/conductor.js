// Piloto de los coches sin techo (buggy y monoplaza): casco integral con visera, mono con los colores del coche,
// cinturones, brazos y guantes sobre el volante. Solo visual.
import * as THREE from 'three';

// posiciones de cada habitáculo: casco, hombros, codos y manos (x relativo al centro del asiento)
const SITIOS = {
  buggy: { x: 0.32, casco: [1.27, -0.23], pecho: 0.92, hombro: [1.04, -0.27, 0.18], codo: [0.9, -0.05, 0.25], mano: [0.98, 0.22, 0.13] },
  f1: { x: 0, casco: [0.74, 0.12], pecho: 0.48, hombro: [0.57, 0.08, 0.14], codo: [0.5, 0.24, 0.17], mano: [0.56, 0.39, 0.085] },
};

export function montarConductor(cuerpo, modelo, { color, env }) {
  const S = SITIOS[modelo]; if (!S) return false;
  return montarPiloto(cuerpo, S, modelo, { color, env });
}

export function montarPiloto(cuerpo, S, modelo, { color, env }) {
  const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); m.userData.limpio = true; return m; };   // limpio: sin polvo de la carrera
  const casco = mat({ color: 0xf4f5f7, roughness: 0.22, metalness: 0.15, envMap: env, envMapIntensity: 0.7 });
  const pintado = mat({ color: color.clone(), roughness: 0.28, metalness: 0.2, envMap: env, envMapIntensity: 0.6 });
  const mono = mat({ color: color.clone().multiplyScalar(0.85), roughness: 0.82 });
  const negro = mat({ color: 0x101116, roughness: 0.6 });
  const visera = mat({ color: 0x2f6fb8, roughness: 0.06, metalness: 0.95, envMap: env, envMapIntensity: 1.5 });
  const blanco = mat({ color: 0xe9ebef, roughness: 0.7 });
  const poner = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; cuerpo.add(o); return o; };
  const V = (a) => new THREE.Vector3(...a);
  const miembro = (a, b, r, m) => { const A = V(a), B = V(b), d = B.clone().sub(A), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 4, 12), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; cuerpo.add(o); };

  // ---------- casco ----------
  const R = 0.168, [yc, zc] = S.casco, x = S.x;
  const en = (g, m) => { g.scale(1, 1, 1.1); g.translate(x, yc, zc); return poner(g, m, 0, 0, 0); };
  en(new THREE.SphereGeometry(R, 36, 26), casco);
  // franja central del color del coche, de la frente a la nuca, con dos filetes negros
  const banda = (ancho, desv, sobre, m) => { const g = new THREE.SphereGeometry(R * sobre, 40, 6, 0, Math.PI * 2, Math.PI / 2 - ancho / 2 + desv, ancho); g.rotateZ(Math.PI / 2); en(g, m); };
  banda(0.42, 0, 1.008, pintado); banda(0.07, 0.3, 1.012, negro); banda(0.07, -0.3, 1.012, negro);
  // franja baja que rodea el casco
  en(new THREE.SphereGeometry(R * 1.01, 40, 4, 0, Math.PI * 2, Math.PI * 0.68, 0.2), pintado);
  // visera con su marco, y los tornillos laterales
  const arco = (sobre, ang, th0, th, m) => en(new THREE.SphereGeometry(R * sobre, 36, 8, Math.PI / 2 - ang, ang * 2, th0, th), m);
  arco(1.02, 1.2, Math.PI / 2 - 0.36, 0.66, negro);
  arco(1.038, 1.08, Math.PI / 2 - 0.29, 0.5, visera);
  arco(1.045, 1.06, Math.PI / 2 - 0.3, 0.08, blanco);   // tira superior de la visera
  for (const l of [-1, 1]) poner(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 16), negro, x + l * R * 1.02, yc, zc + 0.03, 0, 0, Math.PI / 2);
  // tomas de aire del mentón y alerón trasero del casco
  arco(1.025, 0.55, Math.PI * 0.69, 0.12, negro);
  poner(new THREE.BoxGeometry(0.17, 0.022, 0.07), pintado, x, yc + 0.05, zc - R * 1.1, -0.35);

  // ---------- cuello, protector HANS y cuerpo ----------
  const [yh, zh, ah] = S.hombro;
  poner(new THREE.CylinderGeometry(0.07, 0.08, 0.09, 16), negro, x, yc - R * 0.98, zc - 0.02);
  const hans = poner(new THREE.TorusGeometry(0.115, 0.022, 8, 24, Math.PI * 1.35), negro, x, yh + 0.045, zc - 0.02, Math.PI / 2); hans.rotation.z = Math.PI * 0.825;
  miembro([x - ah, yh, zh], [x + ah, yh, zh], 0.078, mono);                                      // hombros
  miembro([x, yh - 0.02, zh], [x, S.pecho, zh + 0.02], modelo === 'f1' ? 0.095 : 0.14, mono);   // pecho
  for (const l of [-1, 1]) {
    // cinturones y franja blanca del hombro
    miembro([x + l * 0.065, yh + 0.075, zh + 0.02], [x + l * 0.035, S.pecho + 0.02, zh + (modelo === 'f1' ? 0.1 : 0.155)], 0.018, negro);
    miembro([x + l * (ah - 0.02), yh + 0.07, zh], [x + l * (ah + 0.045), yh + 0.035, zh], 0.022, blanco);
    // brazos, puños y guantes sobre el volante
    const hombro = [x + l * ah, yh, zh], codo = [x + l * S.codo[2], S.codo[0], S.codo[1]], mano = [x + l * S.mano[2], S.mano[0], S.mano[1]];
    miembro(hombro, codo, 0.056, mono); miembro(codo, mano, 0.047, mono);
    const puno = V(mano).lerp(V(codo), 0.2);
    miembro(puno.toArray(), V(mano).lerp(V(codo), 0.12).toArray(), 0.052, blanco);
    poner(new THREE.SphereGeometry(0.052, 14, 10), negro, mano[0], mano[1], mano[2]).scale.set(1, 1.1, 1.15);
  }
  // volante de competición en el monoplaza: centro plano con pantalla y botones
  if (modelo === 'f1') {
    poner(new THREE.BoxGeometry(0.17, 0.085, 0.022), negro, 0, 0.56, 0.4, -0.45);
    poner(new THREE.BoxGeometry(0.065, 0.035, 0.008), visera, 0, 0.568, 0.387, -0.45);
    [0xe0231a, 0x2fd35a, 0xffc21a, 0x2f8cff].forEach((c, i) => poner(new THREE.SphereGeometry(0.008, 8, 6), mat({ color: c, emissive: 0x111111 }), (i < 2 ? -1 : 1) * (0.052 + (i % 2) * 0.004), 0.55 + (i % 2) * 0.03, 0.385));
  }
  return true;
}
