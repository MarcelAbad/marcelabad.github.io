// Ruedas de los coches nuevos: neumático con hombro redondo y dibujo, llanta cóncava con labio y radios biselados.
// El eje es X; la cara de fuera mira a sg*X. Todo queda dentro del ancho del neumático (a ras de la aleta).
import * as THREE from 'three';

// revolución alrededor del eje X: puntos [radio, x hacia fuera]
function torno(pts, sg, n = 40) {
  const P = pts.map(([r, x]) => new THREE.Vector2(r, x));
  if (sg < 0) P.reverse();   // al reflejar x hay que invertir el recorrido para que las caras sigan mirando fuera
  const g = new THREE.LatheGeometry(P, n); g.rotateZ(-Math.PI / 2 * sg); return g;
}

export function construirRueda(giro, dis, r, w, sg, M) {
  const hw = w / 2, rr = r * 0.73, xf = hw - 0.03, R = rr * 0.9;
  const poner = (g, mat, sombra = false) => { const m = new THREE.Mesh(g, mat); m.castShadow = sombra; giro.add(m); return m; };
  // neumático: flanco abombado, hombro redondo y tres canales en la banda
  const h = r - rr;
  poner(torno([[rr, -hw + 0.004], [rr + h * 0.45, -hw], [r - h * 0.22, -hw * 0.97], [r - 0.006, -hw * 0.8], [r, -hw * 0.56], [r - 0.022, -hw * 0.52], [r - 0.022, -hw * 0.42], [r, -hw * 0.38], [r, -hw * 0.07], [r - 0.022, -hw * 0.04], [r - 0.022, hw * 0.04], [r, hw * 0.07], [r, hw * 0.38], [r - 0.022, hw * 0.42], [r - 0.022, hw * 0.52], [r, hw * 0.56], [r - 0.006, hw * 0.8], [r - h * 0.22, hw * 0.97], [rr + h * 0.45, hw], [rr, hw - 0.004], [rr, -hw + 0.004]], sg), M.mNeum, true);   // cerrado también por dentro
  poner(torno([[rr + h * 0.52, hw - 0.004], [rr + h * 0.57, hw + 0.004], [rr + h * 0.62, hw - 0.004]], sg), M.mDisco2);   // nervio del flanco
  // barril, disco de freno ventilado y labio
  poner(torno([[0.001, -hw * 0.55], [rr * 0.96, -hw * 0.55], [rr * 0.995, xf - 0.02]], sg), M.mDisco2);
  poner(torno([[rr * 0.3, xf - 0.115], [rr * 0.74, xf - 0.11], [rr * 0.74, xf - 0.095], [rr * 0.3, xf - 0.09]], sg), M.mDisco);
  const labio = (mat) => poner(torno([[rr * 1.0, xf - 0.05], [rr * 1.02, xf + 0.016], [rr * 0.975, xf + 0.024], [rr * 0.94, xf + 0.012], [rr * 0.9, xf - 0.012], [rr * 0.89, xf - 0.05]], sg, 48), mat);

  // radio: recorre [radio 0..1, medio ancho, ángulo extra]; cóncavo (el centro queda más hundido).
  // Se construye por tramos: cara, biseles y costados en tiras separadas (suaves a lo largo, con arista entre ellas).
  const radio = (ang, perfil, { grosor = 0.03, hondo = 0.06, giroR = 0, recto = false, mat = M.mLlanta, fuera = 0 } = {}) => {
    const N = 12, u0 = perfil[0][0], u1 = perfil[perfil.length - 1][0];
    const en = (u) => { let i = 0; while (i < perfil.length - 2 && u > perfil[i + 1][0]) i++; const [a, wa] = perfil[i], [b, wb] = perfil[i + 1]; return wa + (wb - wa) * Math.min(1, Math.max(0, (u - a) / (b - a))); };
    const seccion = (k) => {
      const u = u0 + (u1 - u0) * k / N, d = u - u0, a = ang + giroR * (recto ? d : d * d), rad = u * R, t = en(u) * R, bis = Math.min(0.008, t * 0.45);
      const x = xf + fuera - hondo * (1 - Math.min(1, u)) ** 2;
      return [[-t, x - grosor], [-t, x - 0.008], [-t + bis, x], [t - bis, x], [t, x - 0.008], [t, x - grosor]].map(([v, xx]) => [sg * xx, rad * Math.cos(a) - v * Math.sin(a), rad * Math.sin(a) + v * Math.cos(a)]);
    };
    const S = Array.from({ length: N + 1 }, (_, k) => seccion(k));
    for (let c = 0; c < 5; c++) {
      const pos = [], idx = [];
      for (const sec of S) pos.push(...sec[c], ...sec[c + 1]);
      for (let k = 0; k < N; k++) { const a = k * 2, b = a + 1, d = a + 2, e = a + 3; sg > 0 ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); poner(g, mat);
    }
  };
  const vueltas = (n, f) => { for (let k = 0; k < n; k++) f(k * Math.PI * 2 / n, k); };
  // buje con tuercas
  const buje = (rad, hondo, mat = M.mLlanta, tuercas = 5) => {
    poner(torno([[rr * rad, xf - hondo - 0.03], [rr * rad * 0.94, xf - hondo + 0.012], [rr * rad * 0.45, xf - hondo + 0.02], [0.001, xf - hondo + 0.022]], sg, 28), mat);
    vueltas(tuercas, (a) => { const g = new THREE.CylinderGeometry(0.014, 0.017, 0.03, 8); g.rotateZ(Math.PI / 2); poner(g, M.mCromo).position.set(sg * (xf - hondo + 0.02), Math.cos(a) * rr * rad * 0.66, Math.sin(a) * rr * rad * 0.66); });
  };

  if (dis === 'deportiva') {          // cinco parejas de radios finos en Y
    labio(M.mLlanta); vueltas(5, (a) => { for (const s of [-1, 1]) radio(a + s * 0.13, [[0.18, 0.085], [0.55, 0.055], [1.02, 0.06]], { giroR: s * 0.22 }); }); buje(0.3, 0.052);
  } else if (dis === 'turbina') {     // once álabes curvados
    labio(M.mCromo); vueltas(11, (a) => radio(a, [[0.2, 0.07], [0.6, 0.12], [1.02, 0.16]], { giroR: 0.95 * sg, grosor: 0.018, hondo: 0.04 })); buje(0.32, 0.038, M.mLlanta);
  } else if (dis === 'malla') {       // malla cruzada: radios finos que se cruzan
    labio(M.mCromo); vueltas(10, (a) => { for (const s of [-1, 1]) radio(a, [[0.24, 0.032], [1.02, 0.028]], { giroR: s * 0.62, recto: true, grosor: 0.016, fuera: s > 0 ? 0 : -0.009, hondo: 0.045 }); }); buje(0.3, 0.04);
  } else if (dis === 'tuerca') {      // seis radios de competición y tuerca central roja
    labio(M.mDisco2); vueltas(6, (a) => radio(a, [[0.16, 0.19], [0.5, 0.095], [0.85, 0.1], [1.02, 0.19]], { grosor: 0.034, hondo: 0.07 }));
    poner(torno([[rr * 0.27, xf - 0.09], [rr * 0.25, xf - 0.05], [rr * 0.13, xf - 0.045]], sg, 24), M.mLlanta);
    const g = new THREE.CylinderGeometry(rr * 0.12, rr * 0.15, 0.04, 6); g.rotateZ(Math.PI / 2); poner(g, M.mTuerca).position.x = sg * (xf - 0.03);
  } else if (dis === 'disco') {       // tapa aerodinámica con ranuras
    labio(M.mCromo);
    poner(torno([[rr * 0.9, xf - 0.015], [rr * 0.82, xf + 0.008], [rr * 0.45, xf - 0.008], [rr * 0.2, xf - 0.014], [rr * 0.17, xf + 0.012], [0.001, xf + 0.016]], sg, 48), M.mLlanta);
    vueltas(7, (a) => radio(a, [[0.4, 0.012], [0.62, 0.065], [0.84, 0.03]], { giroR: 0.9 * sg, grosor: 0.012, hondo: 0, fuera: 0.01, mat: M.mDisco2 }));
  } else {                            // clásica: cinco radios anchos en estrella
    labio(M.mCromo); vueltas(5, (a) => radio(a, [[0.14, 0.27], [0.45, 0.15], [1.02, 0.1]], { grosor: 0.032, hondo: 0.065 })); buje(0.33, 0.062);
  }
}
