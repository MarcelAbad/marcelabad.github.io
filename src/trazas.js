// Guarda TODOS los intentos de los días señalados (las pulsaciones de cada salida, acabe o no) para enseñarlos en el vídeo.
// Se apuntan en una cola del navegador y se mandan al servidor; si no hay red, salen más tarde.
import { codificar } from './replay.js';
import * as online from './online.js';

export const guardaTraza = (semilla) => semilla === 20261228 || semilla >= 20261230;   // TODOS los días desde el 30-12
const COLA = 'trazas-cola';
const leer = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch (e) { return []; } };
const guardar = (l) => { try { localStorage.setItem(COLA, JSON.stringify(l.slice(-60))); } catch (e) {} };
let enviando = false;

export function apuntarTraza(semilla, grab, fin, perfil) {
  if (!guardaTraza(semilla) || grab.apuntada || grab.pasos < 120) return;   // menos de 1 s no es un intento
  grab.apuntada = true;
  const k = Math.random().toString(36).slice(2, 12).padEnd(8, '0');
  guardar(leer().concat({ semilla, k, pasos: grab.pasos, rec: grab.rec.slice(0, 40), datos: codificar(grab.rachas), fin: fin ?? null }));
  enviarTrazas(perfil);
}
export async function enviarTrazas(perfil) {
  if (enviando) return; enviando = true;
  try {
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      const l = leer(); if (!l.length) break;
      const semilla = l[0].semilla, lote = l.filter((x) => x.semilla === semilla).slice(0, 10);
      const r = await online.trazas(perfil, semilla, lote.map(({ semilla: s, ...t }) => t));
      if (!(r.ok || r.estado === 400 || r.estado === 403)) break;   // sin red o servidor sin preparar: se queda en la cola
      const hechas = new Set(lote.map((x) => x.k)); guardar(leer().filter((x) => !hechas.has(x.k)));
    }
  } catch (e) {} finally { enviando = false; }
}
