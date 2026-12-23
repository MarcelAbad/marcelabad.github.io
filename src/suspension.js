// Suspensión SOLO VISUAL: la carrocería va sobre muelles (balanceo en curva, cabeceo al acelerar y frenar, rebote al aterrizar)
// y las ruedas se quedan en el suelo. No toca la física: tiempos, fantasmas y validación del servidor no cambian.
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
const muelle = (s, meta, k, d, dt) => { s.v += (k * (meta - s.x) - d * s.v) * dt; s.x += s.v * dt; };
const ALTO = 0.55;   // la carrocería gira alrededor de un eje a esta altura, no a ras de suelo

// cada coche a su manera: cuánto se inclina al girar, cuánto cabecea, cuánto rebota y lo blandos que son los muelles (1 = rally)
export const COCHES = {
  rally:   { balanceo: 1,    cabeceo: 1,    rebote: 1,    muelle: 1 },
  skyline: { balanceo: 0.75, cabeceo: 0.8,  rebote: 0.8,  muelle: 1.2 },   // turismo deportivo
  cupe:    { balanceo: 0.45, cabeceo: 0.45, rebote: 0.55, muelle: 1.6 },   // hipercoche: bajo y duro
  pickup:  { balanceo: 1.35, cabeceo: 1.2,  rebote: 1.3,  muelle: 0.65 },  // alta y blanda: se mece
  buggy:   { balanceo: 1.15, cabeceo: 1.15, rebote: 1.6,  muelle: 0.75 },  // mucho recorrido: salta y rebota
  f1:      { balanceo: 0,    cabeceo: 0,    rebote: 0.15, muelle: 2 }      // monoplaza: no se inclina
};

export class Suspension {
  constructor() { this.coche = COCHES.rally; this.reiniciar(); }
  elegir(modelo) { this.coche = COCHES[modelo] || COCHES.rally; }
  reiniciar() { this.balanceo = { x: 0, v: 0 }; this.cabeceo = { x: 0, v: 0 }; this.altura = { x: 0, v: 0 }; this.vfAntes = 0; this.acel = 0; this.t = 0; }
  // una vez por paso de física
  paso(c, dt) {
    this.t += dt;
    const a = clamp((c.vf - this.vfAntes) / dt, 40); this.vfAntes = c.vf;
    this.acel += (a - this.acel) * Math.min(1, dt * 12);
    const aire = !!c.aire, r = this.coche.muelle, rd = Math.sqrt(r);
    muelle(this.balanceo, aire ? 0 : clamp(c.omega * c.vf * 0.0048, 0.115), 85 * r, 9.5 * rd, dt);   // hacia fuera de la curva
    muelle(this.cabeceo, aire ? 0 : clamp(-this.acel * 0.0032, 0.075), 95 * r, 10.5 * rd, dt);       // positivo = morro abajo (frenada)
    muelle(this.altura, aire ? 0.06 : 0, 150 * r, 11 * rd, dt);
    if (c.aterrizaje > 0) { const g = Math.min(9, c.aterrizaje); this.altura.v -= g * 0.3; this.cabeceo.v += g * 0.09; }
    if (c.fuera && !aire && c.kmh > 15) {   // fuera del asfalto la carrocería va traqueteando
      const f = Math.min(1, c.kmh / 90);
      this.altura.v += Math.sin(this.t * 53) * Math.sin(this.t * 31) * 5 * f * dt;
      this.balanceo.v += Math.sin(this.t * 41 + 2) * 3 * f * dt;
    }
  }
  aplicar(cuerpo) {
    const k = this.coche, z = this.balanceo.x * k.balanceo, x = this.cabeceo.x * k.cabeceo, y = Math.max(-0.17, Math.min(0.1, this.altura.x * k.rebote));
    cuerpo.rotation.set(x, 0, z);
    cuerpo.position.set(Math.sin(z) * ALTO, y + (1 - Math.cos(z)) * ALTO + (1 - Math.cos(x)) * ALTO, -Math.sin(x) * ALTO);
  }
}
