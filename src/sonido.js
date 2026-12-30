// Sonido del juego, sintetizado con WebAudio (sin archivos).
// Motor con marchas (el régimen sube y baja al cambiar), petardeos al soltar el gas, turbo y soplido del boost,
// chirrido de neumáticos al derrapar, viento, grava fuera de la carretera, cuenta atrás, checkpoints y meta.
// Los navegadores solo dejan sonar tras un gesto del usuario, así que se arranca con la primera tecla o toque.
let ctx = null, maestro = null, M = null, silencio = false;
try { silencio = localStorage.getItem('sw-mute') === '1'; } catch (e) {}

const BUF = new Map();   // un solo buffer de ruido por duración: crearlo y rellenarlo a cada petardo producía tirones
function ruido(c, seg = 2) {
  let b = BUF.get(seg);
  if (!b) { b = c.createBuffer(1, Math.floor(c.sampleRate * seg), c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; BUF.set(seg, b); }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; if (seg < 2) s.loopEnd = 0; return s;
}
function curvaDistorsion(k) { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }

export function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); maestro = ctx.createGain(); maestro.gain.value = silencio ? 0 : 0.6;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; maestro.connect(comp); comp.connect(ctx.destination);
  M = { marcha: 1, rpm: 900, ultGas: 0, corte: 0, ultPop: 0, turboAntes: false, t: 0 };

  // ---- motor: varias capas que se suman y pasan por un filtro y algo de distorsión ----
  const sal = ctx.createGain(); sal.gain.value = 0;
  const dist = ctx.createWaveShaper(); dist.curve = curvaDistorsion(6); dist.oversample = '2x';
  const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; filtro.Q.value = 3;
  const temblor = ctx.createGain(); temblor.gain.value = 1;                       // "brrrr": variación rápida de volumen al ritmo de las explosiones
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 30; lfoG.gain.value = 0.35; lfo.connect(lfoG); lfoG.connect(temblor.gain); lfo.start();
  const capa = (tipo, mult, vol) => { const o = ctx.createOscillator(); o.type = tipo; const g = ctx.createGain(); g.gain.value = vol; o.connect(g); g.connect(dist); o.start(); return { o, mult }; };
  const capas = [capa('sawtooth', 1, 0.5), capa('sawtooth', 1.012, 0.35), capa('square', 0.5, 0.45), capa('triangle', 2, 0.18), capa('sawtooth', 3.02, 0.08)];
  dist.connect(filtro); filtro.connect(temblor); temblor.connect(sal); sal.connect(maestro);
  M.motor = { capas, filtro, sal, lfo };

  // ---- ruidos continuos: derrape (chirrido + goma), boost (soplido), viento, grava ----
  const banda = (tipo, f, q) => { const n = ruido(ctx), b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; n.connect(b); b.connect(g); g.connect(maestro); n.start(); return { g, b }; };
  M.chirrido = banda('bandpass', 2600, 7); M.goma = banda('bandpass', 520, 1.6); M.soplo = banda('highpass', 700, 0.7); M.viento = banda('bandpass', 1100, 0.5); M.grava = banda('lowpass', 1400, 0.8);
  // silbido de neumático: dos senos que oscilan (la parte "chillona" del derrape)
  const sb = (f) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(maestro); o.start(); return { o, g }; };
  M.silbido = [sb(1180), sb(1730)];
  // turbo: silbido agudo que sube con el boost
  M.turbo = sb(1800); M.turbo.o.type = 'sine';
}

const MARCHAS = [0, 42, 78, 112, 146, 999];   // km/h en los que se cambia de marcha

// cambia un parámetro solo si el valor se ha movido (evita acumular miles de eventos de automatización)
function a(param, v, tc) { const u = param._u; if (u !== undefined && Math.abs(u - v) < 1e-3 + Math.abs(v) * 0.004) return; param._u = v; param.setTargetAtTime(v, ctx.currentTime, tc); }

// llamar cada fotograma
export function actualizar({ kmh = 0, gas = 0, derrape = 0, turbo = false, activo = false, ralenti = false, fuera = false, dt = 0.016 }) {
  if (!ctx || !M) return;
  M.acum = (M.acum || 0) + dt; M.t += dt; if (M.acum < 0.033) return; dt = M.acum; M.acum = 0;   // 30 veces por segundo basta
  const t = ctx.currentTime, e = M.motor;
  // marcha según la velocidad
  let g = 1; while (kmh > MARCHAS[g] && g < MARCHAS.length - 1) g++;
  if (g !== M.marcha) { if (activo) { M.corte = 0.09; if (g > M.marcha) petardo(0.5); } M.marcha = g; }
  const ini = MARCHAS[g - 1], fin = MARCHAS[g], frac = g >= MARCHAS.length - 1 ? 1 : Math.min(1, Math.max(0, (kmh - ini) / (fin - ini)));
  let rpm = 1100 + frac * 5600 + gas * 700 + (g === 1 ? 0 : 900);
  if (M.corte > 0) { M.corte -= dt; rpm -= 1800; }
  if (!activo && !ralenti) rpm = 900;
  M.rpm += (rpm - M.rpm) * Math.min(1, dt * 14);
  const hz = M.rpm / 60 * 2.2;                         // frecuencia fundamental
  for (const c of e.capas) a(c.o.frequency, hz * c.mult, 0.025);
  a(e.lfo.frequency, hz * 0.5, 0.05);
  a(e.filtro.frequency, 500 + M.rpm * 0.55 + gas * 1300, 0.05);
  const vol = activo ? 0.07 + gas * 0.11 + Math.min(1, M.rpm / 7000) * 0.05 : (ralenti ? 0.05 : 0);
  a(e.sal.gain, M.corte > 0 ? vol * 0.25 : vol, 0.03);
  // al soltar el gas con el motor alto: petardeo
  if (activo && M.ultGas > 0.5 && gas < 0.2 && M.rpm > 3800 && t - M.ultPop > 0.4) { petardo(1); M.ultPop = t; }
  M.ultGas = gas;
  // derrape: chirrido agudo que cambia con el ángulo + goma quemada + silbido oscilante
  const pat = activo && kmh > 18 && !fuera ? Math.min(1, Math.max(0, (derrape - 1.6) / 5)) : 0;
  a(M.chirrido.g.gain, pat * 0.34, 0.04); a(M.chirrido.b.frequency, 2200 + pat * 1500 + Math.sin(M.t * 23) * 160, 0.05);
  a(M.goma.g.gain, pat * 0.4, 0.05);
  a(M.silbido[0].g.gain, pat * 0.045, 0.06); a(M.silbido[1].g.gain, pat * 0.03, 0.06);
  a(M.silbido[0].o.frequency, 1050 + pat * 420 + Math.sin(M.t * 9) * 60, 0.05); a(M.silbido[1].o.frequency, 1620 + pat * 600 + Math.sin(M.t * 13) * 80, 0.05);
  // boost: soplido grave + turbo que silba
  a(M.soplo.g.gain, activo && turbo ? 0.2 : 0, 0.06);
  a(M.turbo.g.gain, activo && (turbo || gas > 0.6) ? (turbo ? 0.05 : 0.014 + frac * 0.012) : 0, 0.1);
  a(M.turbo.o.frequency, 1500 + M.rpm * 0.45 + (turbo ? 900 : 0), 0.1);
  if (M.turboAntes && !turbo && activo) soplido();   // al acabar el boost: "pssshh"
  M.turboAntes = turbo;
  // viento y grava
  a(M.viento.g.gain, activo || ralenti ? Math.min(0.2, kmh / 900) : 0, 0.1); a(M.viento.b.frequency, 700 + kmh * 7, 0.1);
  a(M.grava.g.gain, activo && fuera && kmh > 8 ? Math.min(0.32, 0.08 + kmh / 500) : 0, 0.08);
}

function petardo(n = 1) {
  if (!ctx) return;
  for (let i = 0; i < 1 + Math.round(n * 2); i++) {
    const t0 = ctx.currentTime + i * (0.04 + Math.random() * 0.06), s = ruido(ctx, 0.3), b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'bandpass'; b.frequency.value = 500 + Math.random() * 1100; b.Q.value = 1.1;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.38 * n, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09 + Math.random() * 0.05);
    s.connect(b); b.connect(g); g.connect(maestro); s.start(t0); s.stop(t0 + 0.2);
  }
}
function soplido() {
  if (!ctx) return;
  const t0 = ctx.currentTime, s = ruido(ctx, 1), b = ctx.createBiquadFilter(), g = ctx.createGain();
  b.type = 'highpass'; b.frequency.setValueAtTime(2500, t0); b.frequency.exponentialRampToValueAtTime(900, t0 + 0.5);
  g.gain.setValueAtTime(0.28, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
  s.connect(b); b.connect(g); g.connect(maestro); s.start(t0); s.stop(t0 + 0.7);
}

function tono(freq, dur, tipo = 'sine', vol = 0.25, desde = 0, hasta = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + desde, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(freq, t0); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(maestro); o.start(t0); o.stop(t0 + dur + 0.05);
}

export function pip(tipo) {
  if (!ctx) return;
  if (tipo === 'cuenta') tono(440, 0.18, 'square', 0.18);
  else if (tipo === 'ya') { tono(880, 0.5, 'square', 0.2); tono(1320, 0.5, 'sine', 0.12); }
  else if (tipo === 'check') { tono(988, 0.1, 'triangle', 0.25); tono(1319, 0.2, 'triangle', 0.25, 0.09); }
  else if (tipo === 'golpe') { tono(110, 0.25, 'sawtooth', 0.35, 0, 40); petardo(1.5); }
  else if (tipo === 'meta') [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.35, 'triangle', 0.25, i * 0.11));
  else if (tipo === 'compra') { tono(660, 0.12, 'triangle', 0.22); tono(990, 0.25, 'triangle', 0.22, 0.1); }
  else if (tipo === 'clic') tono(700, 0.05, 'square', 0.08);
  else if (tipo === 'error') tono(180, 0.2, 'sawtooth', 0.18, 0, 120);
}

export function silenciar(b) { silencio = b; try { localStorage.setItem('sw-mute', b ? '1' : '0'); } catch (e) {} if (maestro) maestro.gain.value = b ? 0 : 0.6; }
export const estaSilenciado = () => silencio;
