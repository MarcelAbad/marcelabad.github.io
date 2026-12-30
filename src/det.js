// Matemáticas deterministas para la física y el circuito.
// Math.sin, cos, tan, atan2, exp, pow y hypot NO dan el mismo último decimal en todos los navegadores (Safari/iPhone frente a
// Chrome/servidor). Como el servidor repite cada carrera paso a paso, esa diferencia se acumula y la carrera buena acaba en
// "no llega a meta". Aquí están esas funciones escritas solo con + - * / y raíz cuadrada, que sí son idénticas en todas partes.
// (Port de fdlibm, (C) 1993 Sun Microsystems, uso libre conservando este aviso.)
// NORMA: en car.js y track.js no se usa Math.sin/cos/... ; test/determinismo.mjs lo comprueba.

const F = new Float64Array(1), U = new Uint32Array(F.buffer);   // [bajo, alto] (todos los navegadores actuales son little-endian)
const alto = (x) => { F[0] = x; return U[1] | 0; };
const bajo = (x) => { F[0] = x; return U[0] >>> 0; };
const conBajo = (x, lo) => { F[0] = x; U[0] = lo; return F[0]; };
const conAlto = (x, hi) => { F[0] = x; U[1] = hi; return F[0]; };

// ---------- seno, coseno y tangente ----------
function kSin(x, y, iy) {
  const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04, S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
  const z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return iy === 0 ? x + v * (S1 + z * r) : x - ((z * (0.5 * y - v * r) - y) - v * S1);
}
function kCos(x, y) {
  const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05, C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
  const ix = alto(x) & 0x7fffffff;
  if (ix < 0x3e400000) return 1;
  const z = x * x, r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  if (ix < 0x3fd33333) return 1 - (0.5 * z - (z * r - x * y));
  const qx = ix > 0x3fe90000 ? 0.28125 : conAlto(0, ix - 0x00200000), hz = 0.5 * z - qx, a = 1 - qx;
  return a - (hz - (z * r - x * y));
}
// reducción a [-pi/4, pi/4] (vale para |x| < 800.000 rad, de sobra para este juego)
let y0 = 0, y1 = 0;
function reducir(x) {
  const invpio2 = 6.36619772367581382433e-01, p1 = 1.57079632673412561417e+00, p1t = 6.07710050650619224932e-11,
    p2 = 6.07710050630396597660e-11, p2t = 2.02226624879595063154e-21, p3 = 2.02226624871116645580e-21, p3t = 8.47842766036889956997e-32;
  const ix = alto(x) & 0x7fffffff, fn = Math.floor(Math.abs(x) * invpio2 + 0.5), t0 = Math.abs(x);
  let r = t0 - fn * p1, w = fn * p1t;
  y0 = r - w;
  const j = ix >> 20;
  if (j - ((alto(y0) >>> 20) & 0x7ff) > 16) {
    let t = r; w = fn * p2; r = t - w; w = fn * p2t - ((t - r) - w); y0 = r - w;
    if (j - ((alto(y0) >>> 20) & 0x7ff) > 49) { t = r; w = fn * p3; r = t - w; w = fn * p3t - ((t - r) - w); y0 = r - w; }
  }
  y1 = (r - y0) - w;
  if (x < 0) { y0 = -y0; y1 = -y1; return -fn; }
  return fn;
}
export function sin(x) {
  const ix = alto(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return ix < 0x3e400000 ? x : kSin(x, 0, 0);
  if (ix >= 0x7ff00000) return NaN;
  const n = reducir(x) & 3;
  return n === 0 ? kSin(y0, y1, 1) : n === 1 ? kCos(y0, y1) : n === 2 ? -kSin(y0, y1, 1) : -kCos(y0, y1);
}
export function cos(x) {
  const ix = alto(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kCos(x, 0);
  if (ix >= 0x7ff00000) return NaN;
  const n = reducir(x) & 3;
  return n === 0 ? kCos(y0, y1) : n === 1 ? -kSin(y0, y1, 1) : n === 2 ? -kCos(y0, y1) : kSin(y0, y1, 1);
}
const T = [3.33333333333334091986e-01, 1.33333333333201242699e-01, 5.39682539762260521972e-02, 2.18694882948595424599e-02, 8.86323982359930005737e-03, 3.59207910759131235356e-03, 1.45620945432529025516e-03,
  5.88041240820264096874e-04, 2.46463134818469906812e-04, 7.81794442939557092300e-05, 7.14072491382608190305e-05, -1.85586374855275456654e-05, 2.59073051863633712884e-05];
function kTan(x, y, iy) {
  const pio4 = 7.85398163397448278999e-01, pio4lo = 3.06161699786838301793e-17;
  const hx = alto(x), ix = hx & 0x7fffffff;
  if (ix < 0x3e300000 && iy === 1) return x;
  const grande = ix >= 0x3fe59428;
  if (grande) { if (hx < 0) { x = -x; y = -y; } x = (pio4 - x) + (pio4lo - y); y = 0; }
  let z = x * x, w = z * z;
  let r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
  let v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
  let s = z * x;
  r = y + z * (s * (r + v) + y);
  r += T[0] * s;
  w = x + r;
  if (grande) { v = iy; return (1 - ((hx >> 30) & 2)) * (v - 2 * (x - (w * w / (w + v) - r))); }
  if (iy === 1) return w;
  z = conBajo(w, 0); v = r - (z - x);
  const a = -1 / w, t = conBajo(a, 0);
  s = 1 + t * z;
  return t + a * (s + t * v);
}
export function tan(x) {
  const ix = alto(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kTan(x, 0, 1);
  if (ix >= 0x7ff00000) return NaN;
  const n = reducir(x);
  return kTan(y0, y1, 1 - ((n & 1) << 1));
}

// ---------- arcotangente ----------
const ATHI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const ATLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01, 9.09088713343650656196e-02, -7.69187620504482999495e-02,
  6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
export function atan(x) {
  const hx = alto(x), ix = hx & 0x7fffffff;
  if (x !== x) return NaN;
  if (ix >= 0x44100000) return hx > 0 ? ATHI[3] + ATLO[3] : -ATHI[3] - ATLO[3];
  let id = -1;
  if (ix < 0x3fdc0000) { if (ix < 0x3e200000) return x; }
  else {
    x = Math.abs(x);
    if (ix < 0x3ff30000) { if (ix < 0x3fe60000) { id = 0; x = (2 * x - 1) / (2 + x); } else { id = 1; x = (x - 1) / (x + 1); } }
    else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { id = 3; x = -1 / x; }
  }
  const z = x * x, w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATHI[id] - ((x * (s1 + s2) - ATLO[id]) - x);
  return hx < 0 ? -r : r;
}
export function atan2(y, x) {
  const PI = 3.1415926535897931160e+00, PI_2 = 1.5707963267948965580e+00, PI_LO = 1.2246467991473531772e-16;
  if (x !== x || y !== y) return NaN;
  if (x === 1) return atan(y);
  const hx = alto(x), hy = alto(y), m = ((hy >>> 31) & 1) | ((hx >> 30) & 2);
  if (y === 0) return m < 2 ? y : m === 2 ? PI : -PI;
  if (x === 0) return hy < 0 ? -PI_2 : PI_2;
  const k = ((hy & 0x7fffffff) - (hx & 0x7fffffff)) >> 20;
  let z, mm = m;
  if (k > 60) { z = PI_2 + 0.5 * PI_LO; mm &= 1; }
  else if (hx < 0 && k < -60) z = 0;
  else z = atan(Math.abs(y / x));
  return mm === 0 ? z : mm === 1 ? -z : mm === 2 ? PI - (z - PI_LO) : (z - PI_LO) - PI;
}

// ---------- exponencial y potencia ----------
const P1 = 1.66666666666666019037e-01, P2 = -2.77777777770154933936e-03, P3 = 6.61375632143793436117e-05, P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
export function exp(x) {
  const ln2HI = 6.93147180369123816490e-01, ln2LO = 1.90821492927058770002e-10, invln2 = 1.44269504088896338700e+00;
  if (x !== x) return NaN;
  if (x > 7.09782712893383973877e+02) return Infinity;
  if (x < -7.45133219101941108420e+02) return 0;
  const hx = alto(x) & 0x7fffffff, neg = x < 0;
  let k = 0, hi = 0, lo = 0;
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) { if (x === 1) return Math.E; hi = x - (neg ? -ln2HI : ln2HI); lo = neg ? -ln2LO : ln2LO; k = neg ? -1 : 1; }
    else { k = Math.trunc(invln2 * x + (neg ? -0.5 : 0.5)); hi = x - k * ln2HI; lo = k * ln2LO; }
    x = hi - lo;
  } else if (hx < 0x3e300000) return 1 + x;
  const t = x * x, c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2) - x);
  const y = 1 - ((lo - (x * c) / (2 - c)) - hi);
  if (k >= -1021) { if (k === 1024) return y * 2 * Math.pow(2, 1023); return y * conAlto(0, 0x3ff00000 + (k << 20)); }
  return y * conAlto(0, 0x3ff00000 + ((k + 1000) << 20)) * 9.33263618503218878990e-302;
}
// potencia para base >= 0 (lo único que usa el juego)
export function pow(x, y) {
  const L1 = 5.99999999999994648725e-01, L2 = 4.28571428578550184252e-01, L3 = 3.33333329818377432918e-01, L4 = 2.72728123808534006489e-01, L5 = 2.30660745775561754067e-01, L6 = 2.06975017800338417784e-01;
  const lg2 = 6.93147180559945286227e-01, lg2_h = 6.93147182464599609375e-01, lg2_l = -1.90465429995776804525e-09,
    cp = 9.61796693925975554329e-01, cp_h = 9.61796700954437255859e-01, cp_l = -7.02846165095275826516e-09;
  if (y === 0) return 1;
  if (x !== x || y !== y || x < 0) return NaN;
  if (y === 1) return x;
  if (y === 2) return x * x;
  if (y === 0.5) return Math.sqrt(x);
  if (x === 0) return y < 0 ? Infinity : 0;
  if (x === 1) return 1;
  let ix = alto(x), n = 0;
  if (ix < 0x00100000) { x *= 9007199254740992; n -= 53; ix = alto(x); }
  n += (ix >> 20) - 0x3ff;
  const j = ix & 0x000fffff;
  ix = j | 0x3ff00000;
  let k;
  if (j <= 0x3988e) k = 0; else if (j < 0xbb67a) k = 1; else { k = 0; n += 1; ix -= 0x00100000; }
  let ax = conAlto(x, ix);
  const bp = k ? 1.5 : 1, dp_h = k ? 5.84962487220764160156e-01 : 0, dp_l = k ? 1.35003920212974897128e-08 : 0;
  let u = ax - bp, v = 1 / (ax + bp);
  const ss = u * v, s_h = conBajo(ss, 0);
  let t_h = conAlto(0, ((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18)), t_l = ax - (t_h - bp);
  const s_l = v * ((u - s_h * t_h) - s_h * t_l);
  let s2 = ss * ss;
  let r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
  r += s_l * (s_h + ss);
  s2 = s_h * s_h;
  t_h = conBajo(3 + s2 + r, 0);
  t_l = r - ((t_h - 3) - s2);
  u = s_h * t_h; v = s_l * t_h + t_l * ss;
  let p_h = conBajo(u + v, 0), p_l = v - (p_h - u);
  const z_h = cp_h * p_h, z_l = cp_l * p_h + p_l * cp + dp_l;
  const t = n;
  const t1 = conBajo(((z_h + z_l) + dp_h) + t, 0), t2 = z_l - (((t1 - t) - dp_h) - z_h);
  const yy = conBajo(y, 0);
  p_l = (y - yy) * t1 + y * t2;
  p_h = yy * t1;
  let z = p_l + p_h;
  const jj = alto(z);
  if (z >= 1024) return Infinity;
  if (z <= -1075) return 0;
  const i = jj & 0x7fffffff;
  let e = (i >> 20) - 0x3ff, m = 0;
  if (i > 0x3fe00000) {
    m = jj + (0x00100000 >> (e + 1));
    e = ((m & 0x7fffffff) >> 20) - 0x3ff;
    const tt = conAlto(0, m & ~(0x000fffff >> e));
    m = ((m & 0x000fffff) | 0x00100000) >> (20 - e);
    if (jj < 0) m = -m;
    p_h -= tt;
  }
  const t3 = conBajo(p_l + p_h, 0);
  u = t3 * lg2_h; v = (p_l - (t3 - p_h)) * lg2 + t3 * lg2_l;
  z = u + v;
  const w = v - (z - u), q = z * z, t4 = z - q * (P1 + q * (P2 + q * (P3 + q * (P4 + q * P5))));
  r = (z * t4) / (t4 - 2) - (w + z * w);
  z = 1 - (r - z);
  const fin = alto(z) + (m << 20);
  return (fin >> 20) <= 0 ? z * Math.pow(2, m) : conAlto(z, fin);
}

// ---------- hipotenusa (misma suma compensada que V8) ----------
export function hypot(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  const max = a > b ? a : b;
  if (max === 0) return 0;
  let suma = 0, comp = 0;
  for (const v of [a, b]) {
    const n = v / max, s = n * n - comp, pre = suma + s;
    comp = (pre - suma) - s; suma = pre;
  }
  return Math.sqrt(suma) * max;
}
