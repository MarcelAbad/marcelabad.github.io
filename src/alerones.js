// Alerones de garaje (GT y cola de pato) hechos a medida de cada carrocería: se miden con rayos sobre la chapa,
// así los soportes nacen de la superficie y la cola de pato sigue su forma. El 'clásico' es el de serie de cada coche.
import * as THREE from 'three';

export function alerones(grupo, cuerpo, estilo, { mPint, mNegro, mFr, ancho }) {
  cuerpo.updateMatrixWorld(true);
  const chapa = []; cuerpo.traverse((o) => { if (o.isMesh && o !== grupo) chapa.push(o); });
  const rayo = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
  const alto = (x, z) => { rayo.set(o.set(x, 6, z), abajo); const h = rayo.intersectObjects(chapa, false)[0]; return h ? h.point.y : null; };
  // borde trasero: el último punto hacia atrás en el que todavía hay chapa alta
  let zFin = -1.6; const ref = alto(0, -1.6) ?? alto(0.3, -1.6) ?? 0.9;
  for (let z = -1.6; z > -2.7; z -= 0.02) { const y = alto(0.25, z); if (y !== null && y > ref - 0.3) zFin = z; }
  const pon = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; grupo.add(m); return m; };
  const local = (v) => v - grupo.position.y;

  if (estilo === 'ducktail') {   // labio curvo que arranca pegado a la tapa y se levanta hacia atrás
    const N = 24, W = ancho * 0.84, sec = [], base = [];
    for (let i = 0; i <= N; i++) { const x = -W + 2 * W * i / N; base.push([x, alto(x * 0.98, zFin + 0.3), alto(x * 0.98, zFin + 0.06)]); }
    const centro = base[N / 2][2] ?? ref;
    for (const [x, ya, yb] of base) {
      const u = Math.abs(x) / W, a = Math.max(ya ?? centro, centro - 0.16), b = Math.max(yb ?? centro, centro - 0.16), sube = 0.17 * (1 - u * u * 0.45), zc = 0.07 * u * u;
      sec.push([[x, a - 0.012, zFin + 0.34], [x, b + sube * 0.55, zFin + 0.08 + zc], [x, b + sube, zFin - 0.07 + zc], [x, b + sube - 0.035, zFin - 0.07 + zc], [x, b - 0.04, zFin + 0.07 + zc]]);
    }
    const pos = [], M = 5, cara = (a, b, c) => pos.push(a[0], local(a[1]), a[2], b[0], local(b[1]), b[2], c[0], local(c[1]), c[2]);
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const k2 = (k + 1) % M, a = sec[i][k], b = sec[i + 1][k], c = sec[i][k2], d = sec[i + 1][k2]; cara(a, b, c); cara(b, d, c); }
    for (const [i, inv] of [[0, false], [N, true]]) for (let k = 1; k < M - 1; k++) inv ? cara(sec[i][0], sec[i][k + 1], sec[i][k]) : cara(sec[i][0], sec[i][k], sec[i][k + 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    pon(g, Object.assign(mPint.clone(), { side: THREE.DoubleSide, flatShading: true }));
    return;
  }

  // GT: ala de perfil aerodinámico, soportes de cuello de cisne y derivas recortadas
  const zAla = zFin + 0.04, W = ancho * 0.98;
  const yAla = Math.max(alto(0, zFin + 0.2) ?? ref, alto(0.45, zFin + 0.2) ?? ref) + 0.36;
  const extruir = (shape, grosor, b = 0.007) => { const g = new THREE.ExtrudeGeometry(shape, { depth: grosor, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 12 }); g.translate(0, 0, -grosor / 2); g.rotateY(-Math.PI / 2); return g; };   // forma en (z adelante, y)
  const perfil = (c) => { const s = new THREE.Shape(); s.moveTo(c * 0.5, 0); s.quadraticCurveTo(c * 0.42, c * 0.15, c * 0.05, c * 0.13); s.quadraticCurveTo(-c * 0.3, c * 0.09, -c * 0.5, c * 0.06); s.quadraticCurveTo(-c * 0.1, -c * 0.03, c * 0.3, -c * 0.05); s.quadraticCurveTo(c * 0.48, -c * 0.04, c * 0.5, 0); return s; };
  const ala = pon(extruir(perfil(0.4), W * 2, 0.005), mNegro); ala.position.set(0, local(yAla), zAla); ala.rotation.x = 0.1;
  const flap = pon(extruir(perfil(0.17), W * 2, 0.004), mPint); flap.position.set(0, local(yAla + 0.085), zAla - 0.21); flap.rotation.x = 0.45;
  for (const s of [-1, 1]) {
    const x = s * Math.min(0.46, W * 0.55), zPie = zFin + 0.3, yPie = (alto(x, zPie) ?? ref) - 0.03, H = yAla - yPie;
    const c = new THREE.Shape(); c.moveTo(0.09, 0); c.quadraticCurveTo(0.06, H * 0.7, -0.02, H + 0.06); c.quadraticCurveTo(-0.12, H + 0.13, -0.3, H + 0.07); c.lineTo(-0.29, H + 0.035); c.quadraticCurveTo(-0.14, H + 0.08, -0.1, H + 0.01); c.quadraticCurveTo(-0.04, H * 0.6, -0.06, 0); c.lineTo(0.09, 0);
    pon(extruir(c, 0.028, 0.006), mNegro).position.set(x, local(yPie), zPie);
    const d = new THREE.Shape(); d.moveTo(0.22, -0.02); d.lineTo(0.16, 0.05); d.lineTo(-0.25, 0.13); d.lineTo(-0.28, -0.04); d.lineTo(-0.2, -0.08); d.lineTo(0.14, -0.07); d.lineTo(0.22, -0.02);
    pon(extruir(d, 0.026, 0.006), mFr).position.set(s * (W + 0.018), local(yAla), zAla - 0.04);
  }
}
