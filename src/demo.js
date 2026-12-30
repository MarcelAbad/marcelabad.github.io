// Modo demo (?demo): enseña cómo se ve el juego con amigos añadidos, sus tiempos de hoy y sus fantasmas.
// No toca tus datos: el almacenamiento es temporal (se borra al cerrar la pestaña) y no puntúa.
import { nuevoCoche, pasoCoche, pilotoAuto, cruzaMeta } from './car.js';
import { GrabadoraTray, codificar, ponerFantasma, ponerActivos } from './fantasma.js';

export const DEMO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

if (DEMO) {   // almacenamiento falso en memoria: ni lee ni escribe el real
  const m = new Map();
  const falso = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
  Object.defineProperty(window, 'localStorage', { value: falso, configurable: true });
  window.__demoAlmacen = falso;
}

function correr(circuito, k) {
  const c = nuevoCoche(circuito); c.bloqueado = false; const g = new GrabadoraTray();
  for (let i = 0; i < 120 * 150; i++) {
    const e = pilotoAuto(c, circuito); e.gas = Math.min(1, e.gas * k);
    pasoCoche(c, e, circuito); g.paso(c);
    if (cruzaMeta(c, circuito)) return { tiempo: c.tiempo, pts: g.pts };
  }
  return null;
}

// Devuelve los datos de amigos que enseña la pestaña AMIGOS
export function prepararDemo(perfil, semilla, circuito) {
  const d = perfil.d;
  d.nombre = 'Marcel'; d.numero = '27'; d.equipo.avatar = d.equipo.avatar || 'piloto';
  d.stats.carreras = 23; d.stats.diasJugados = 9; d.stats.racha = 4; d.stats.mejorRacha = 6; d.stats.km = 21.4; d.stats.derrapeSeg = 410; d.stats.saltos = 12; d.stats.limpias = 3;
  const yo = correr(circuito, 0.6);
  const gente = [
    { id: 'a3f19c0de27b45d6e8f1a2b3', nombre: 'Lucía', avatar: '🦊', k: 1.0 },
    { id: 'b84e2d71c90a36f5d2e4c7a8', nombre: 'Dani', avatar: '🚀', k: 0.8 },
    { id: 'c07d5b3e8a1f49260b7d9e5c', nombre: 'Carlos', avatar: '🐺', k: 0.4 },
    { id: 'd51a9e44f2c8307b6a1e0d93', nombre: 'Nerea', avatar: '🔥', k: 0.25 }
  ];
  const datos = {};
  for (const g of gente) {
    const s = correr(circuito, g.k); if (!s) continue;
    datos[g.id] = { id: g.id, nombre: g.nombre, avatar: g.avatar, tiempo: s.tiempo };
    ponerFantasma(semilla, { id: 'o' + g.id.slice(0, 10), nombre: g.nombre, tiempo: s.tiempo, ...codificar(s.pts) });
  }
  d.amigos = gente.map((g) => ({ id: g.id, nombre: g.nombre }));
  if (yo) {
    d.dias[semilla] = { mejor: yo.tiempo, n: 3 };
    ponerFantasma(semilla, { id: 'yo', nombre: 'Marcel', tiempo: yo.tiempo, ...codificar(yo.pts) });
    try { localStorage.setItem('mejor-' + semilla, String(yo.tiempo)); } catch (e) {}
  }
  const primero = gente.find((g) => datos[g.id]); if (primero) ponerActivos(['o' + primero.id.slice(0, 10), 'yo']);
  // ranking de hoy y clasificación histórica de ejemplo (con jugadores inventados)
  const extra = [['Marta', '🐱', 43.9], ['Iker', '⚡', 44.2], ['Pau', '🐻', 44.9], ['Sofía', '🌟', 45.4], ['Hugo', '🦅', 45.8], ['Alba', '🦄', 46.6], ['Leo', '🐯', 47.3], ['Irene', '🎯', 48.1], ['Raúl', '🐢', 50.2]];
  const hoyLista = [...Object.values(datos).map((f) => ({ id: f.id, nombre: f.nombre, avatar: f.avatar, tiempo: f.tiempo })),
    ...extra.map(([nombre, avatar, tiempo], i) => ({ id: ('e' + i).repeat(12).slice(0, 24), nombre, avatar, tiempo })),
    { id: d.id, nombre: d.nombre, avatar: '🏎️', tiempo: yo ? yo.tiempo : 47 }].sort((a, b) => a.tiempo - b.tiempo).map((f, i) => ({ ...f, rango: i + 1 }));
  const me = hoyLista.find((f) => f.id === d.id);
  const histFilas = [
    ['Lucía', '🦊', 17, 24, 29, 'a3f19c0de27b45d6e8f1a2b3'], ['Dani', '🚀', 12, 22, 28, 'b84e2d71c90a36f5d2e4c7a8'], ['Iker', '⚡', 9, 18, 27, 'e1e1e1e1e1e1e1e1e1e1e1e1'],
    ['Marcel', '🏎️', 6, 15, 26, d.id], ['Marta', '🐱', 5, 14, 25, 'e0e0e0e0e0e0e0e0e0e0e0e0'], ['Carlos', '🐺', 3, 9, 22, 'c07d5b3e8a1f49260b7d9e5c'], ['Pau', '🐻', 2, 8, 24, 'e2e2e2e2e2e2e2e2e2e2e2e2'],
    ['Nerea', '🔥', 1, 5, 18, 'd51a9e44f2c8307b6a1e0d93'], ['Sofía', '🌟', 1, 4, 21, 'e3e3e3e3e3e3e3e3e3e3e3e3']
  ].map(([nombre, avatar, victorias, podios, dias, id], i) => ({ rango: i + 1, id, nombre, avatar, victorias, podios, dias }));
  return { amigos: datos, ranking: { hoy: { ok: true, semilla, total: hoyLista.length, top: hoyLista, yo: me ? { rango: me.rango, tiempo: me.tiempo, total: hoyLista.length } : null }, hist: { ok: true, total: histFilas.length, top: histFilas } } };
}
