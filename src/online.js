// Cliente del ranking online. Si API_URL está vacío, el juego funciona sin conexión y no pasa nada.
import { API_URL } from './config.js';

export const hayServidor = () => !!API_URL;
const base = () => API_URL.replace(/\/+$/, '');

async function pedir(ruta, opciones) {
  const ctrl = new AbortController(), id = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(base() + ruta, { ...opciones, signal: ctrl.signal, headers: { 'content-type': 'application/json' } });
    const j = await r.json().catch(() => ({}));
    return { estado: r.status, ...j };
  } finally { clearTimeout(id); }
}

export async function top(semilla, n = 50, id = '') {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/top?semilla=' + semilla + '&n=' + n + (id ? '&id=' + id : ''), { method: 'GET' }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

export async function enviar(perfil, semilla, paquete) {
  if (!hayServidor()) return { ok: false, offline: true };
  try {
    return await pedir('/run', { method: 'POST', body: JSON.stringify({ id: perfil.d.id, secreto: perfil.d.secreto, nombre: perfil.nombreSeguro(), avatar: perfil.d.equipo.avatar, pais: perfil.d.pais || '', paquete }) });
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// un intento = una carrera que empieza (cuenta aunque no llegue a meta). n = intentos pendientes de avisar.
export async function intento(perfil, semilla, n = 1) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/intento', { method: 'POST', body: JSON.stringify({ id: perfil.d.id, secreto: perfil.d.secreto, nombre: perfil.nombreSeguro(), avatar: perfil.d.equipo.avatar, pais: perfil.d.pais || '', semilla, n }) }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// todos los intentos (pulsaciones) de un día señalado, para el vídeo
export async function trazas(perfil, semilla, lista) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/traza', { method: 'POST', keepalive: true, body: JSON.stringify({ id: perfil.d.id, secreto: perfil.d.secreto, nombre: perfil.nombreSeguro(), pais: perfil.d.pais || '', equipo: { ...perfil.d.equipo, numero: perfil.d.numero }, semilla, trazas: lista }) }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// fantasma de otro jugador (su paquete de pulsaciones, que el navegador vuelve a simular)
export async function fantasma(semilla, id) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/ghost?semilla=' + semilla + '&id=' + id, { method: 'GET' }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
// tiempos de hoy de una lista de amigos (códigos)
export async function amigos(semilla, ids) {
  if (!hayServidor() || !ids.length) return { ok: false, offline: !hayServidor(), amigos: [] };
  try { return await pedir('/amigos?semilla=' + semilla + '&ids=' + ids.join(','), { method: 'GET' }); } catch (e) { return { ok: false, error: String(e.message || e), amigos: [] }; }
}

// clasificación histórica (victorias y podios)
export async function historico(n = 50) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/historico?n=' + n, { method: 'GET' }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// ---- cuentas con correo ----
export async function registrarCuenta(perfil, email, clave) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/registrar', { method: 'POST', body: JSON.stringify({ id: perfil.d.id, secreto: perfil.d.secreto, email, clave, nombre: perfil.d.nombre || 'Driver', avatar: perfil.d.equipo.avatar, pais: perfil.d.pais || '', perfil: perfil.d }) }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
export async function entrarCuenta(email, clave) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/entrar', { method: 'POST', body: JSON.stringify({ email, clave }) }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
export async function guardarCuenta(perfil) {
  if (!hayServidor() || !perfil.d.email) return { ok: false };
  try { return await pedir('/guardar', { method: 'POST', body: JSON.stringify({ id: perfil.d.id, secreto: perfil.d.secreto, perfil: perfil.d }) }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// ---- perfil público y amistades con solicitud ----
const ident = (perfil) => ({ id: perfil.d.id, secreto: perfil.d.secreto });
export async function subirPerfil(perfil, resumen) {
  if (!hayServidor()) return { ok: false };
  try { return await pedir('/perfil', { method: 'POST', body: JSON.stringify({ ...ident(perfil), nombre: perfil.nombreSeguro(), avatar: perfil.d.equipo.avatar, pais: perfil.d.pais || '', equipo: { ...perfil.d.equipo, numero: perfil.d.numero }, resumen }) }); } catch (e) { return { ok: false }; }
}
export async function jugador(id) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/jugador?id=' + id, { method: 'GET' }); } catch (e) { return { ok: false }; }
}
export async function amistad(perfil, para, accion) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/amistad', { method: 'POST', body: JSON.stringify({ ...ident(perfil), para, accion }) }); } catch (e) { return { ok: false }; }
}
export async function amistades(perfil) {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/amistades', { method: 'POST', body: JSON.stringify(ident(perfil)) }); } catch (e) { return { ok: false }; }
}

// recuento de regalos del evento
export async function regalos(semilla, id = '') {
  if (!hayServidor()) return { ok: false, offline: true };
  try { return await pedir('/regalos?semilla=' + semilla + '&n=50' + (id ? '&id=' + id : ''), { method: 'GET' }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
