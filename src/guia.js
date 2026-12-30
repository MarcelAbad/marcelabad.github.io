// Primera partida guiada: derrapa -> llena la barra -> usa el boost. Solo sale hasta completarla una vez.
const TXT = {
  en: { d: ['HOLD SPACE + TURN = DRIFT', 'HOLD DRIFT WHILE YOU TURN'], c: ['KEEP DRIFTING TO FILL THE BOOST', 'KEEP DRIFTING TO FILL THE BOOST'], b: ['TAP SHIFT = BOOST!', 'TAP BOOST!'], ok: ['NICE! SAVE IT FOR THE STRAIGHTS', 'NICE! SAVE IT FOR THE STRAIGHTS'] },
  es: { d: ['ESPACIO + GIRAR = DERRAPE', 'MANTÉN DERRAPE MIENTRAS GIRAS'], c: ['SIGUE DERRAPANDO PARA LLENAR EL BOOST', 'SIGUE DERRAPANDO PARA LLENAR EL BOOST'], b: ['PULSA MAYÚS = ¡BOOST!', '¡TOCA BOOST!'], ok: ['¡BIEN! GUÁRDALO PARA LAS RECTAS', '¡BIEN! GUÁRDALO PARA LAS RECTAS'] }
};
export function crearGuia() {
  let el = null, derrapado = 0, paso = 'd', fin = 0;
  const hecha = () => { try { return !!localStorage.getItem('sw-guia'); } catch (e) { return false; } };
  return {
    actualizar(estado, coche, regla, tactil, idioma, dt) {
      const activa = estado === 'carrera' && !hecha() && !regla.sinNitro && !regla.turboInf && !regla.regalos;
      if (!activa) { if (el) el.style.opacity = 0; if (estado !== 'carrera') { derrapado = 0; paso = 'd'; fin = 0; } return; }
      if (!el) {
        el = document.createElement('div'); el.id = 'guia'; el.className = 'it';
        el.style.cssText = 'position:fixed;left:50%;top:11%;transform:translateX(-50%);width:max-content;max-width:90vw;text-align:center;font-size:clamp(17px,2.8vw,32px);color:#14101a;background:#ffd23a;padding:.3em .9em;clip-path:polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%);pointer-events:none;z-index:6;transition:opacity .25s';
        document.body.appendChild(el);
      }
      if (coche.derrapando) derrapado += dt;
      if (paso === 'd' && derrapado > 0.5) paso = 'c';
      if (paso !== 'ok' && coche.turbo > 0) { paso = 'ok'; fin = 0; }
      else if ((paso === 'c' || paso === 'd') && coche.nitro > 0.35) paso = 'b';
      else if (paso === 'b' && coche.nitro <= 0.12) paso = 'c';
      if (paso === 'ok') { fin += dt; if (fin > 2.5) { try { localStorage.setItem('sw-guia', '1'); } catch (e) {} } }
      const texto = (TXT[idioma] || TXT.en)[paso][tactil ? 1 : 0];
      if (el.textContent !== texto) el.textContent = texto;
      el.style.opacity = 1;
    }
  };
}
