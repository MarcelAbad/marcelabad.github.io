// Textos del juego en español e inglés. El idioma por defecto es el inglés; se elige en la pantalla de bienvenida y se puede cambiar en el perfil.
const T = {
  en: {
    fr_req_title: 'FRIEND REQUESTS', fr_accept: 'Accept', fr_reject: 'Reject', fr_sent: 'Request sent', fr_cancel: 'Cancel request', fr_req_toast: '👥 New friend request', fr_now: 'You are now friends', fr_sent_toast: 'Request sent', fr_wants: 'wants to be your friend', jg_loading: 'Loading profile…', jg_rank: 'RANK', jg_friend: 'Friend', jg_add: 'Add friend', jg_added: 'Friend added', decal_none: "You can't see the colour because you have no decals on.", decal_pick: 'Pick a decal', today_challenge: "TODAY'S CHALLENGE", my_car: 'MY CAR', my_car_hint: 'Drag to spin your car · pinch to zoom.', my_car_change: 'Change it in the garage', my_car_see: 'see it in 3D', gh_added: (n, t) => `${n}'s ghost added to your race · ${t}`, gh_title: 'GHOSTS', gh_hint: 'Race against a transparent car. Turn up to 3 on.', gh_you: 'You', gh_share: 'COPY MY GHOST', gh_paste: 'Paste a ghost code', gh_add: 'ADD', gh_ok: 'Ghost added', gh_bad: 'Not a valid ghost code', gh_old: 'That ghost is from another day', gh_none: 'No ghost yet: finish a race today.', gh_loading: 'Loading ghost…', gh_fail: 'Could not load that ghost', gh_max: 'Up to 3 ghosts at once',
    friends: 'FRIENDS', fr_remove: 'Remove', fr_today: 'TODAY', fr_vs: 'VS YOU', fr_race: 'RACE HIS GHOST', fr_board: 'FRIENDS BOARD', fr_share: 'SHARE', fr_msg: 'Add me on SIDEWAYS! My friend code:',
    fr_title: 'FRIENDS', fr_my: 'Your friend code', fr_copy: 'COPY CODE', fr_add: 'ADD FRIEND', fr_ph: 'Friend code', fr_bad: 'That code is not valid', fr_hint: 'Send your code to a friend and add theirs: you will see their time and their ghost every day.', fr_offline: 'Friends need the online ranking. Meanwhile, share your ghost code.', fr_none: 'Nobody yet.', fr_nodata: 'no time today',
    to_menu: '☰ MENU', pause: 'PAUSED', resume: 'RESUME', restart: 'RESTART', main_menu: 'MAIN MENU', snd_on: 'SOUND: ON', snd_off: 'SOUND: OFF',
    race: 'RACE', garage: 'GARAGE', shop: 'SHOP', ranking: 'RANKING', profile: 'PROFILE', daily: 'DAILY STAGE', today_twist: "TODAY'S TWIST",
    race_now: 'RACE NOW ➜', again: 'TRY AGAIN', stage_done: 'STAGE COMPLETE', best_you: 'YOUR BEST', no_time: 'NO TIME YET', new_pb: 'NEW PERSONAL BEST', best: 'BEST',
    to_finish: 'M TO FINISH', kmh: 'KM/H', drift_boost: 'DRIFT BOOST', boosting: 'BOOSTING!', tap_boost: 'TAP BOOST', tap_boost_kb: 'TAP SHIFT / E = BOOST', drift_charge: 'DRIFT TO CHARGE BOOST',
    checkpoint: 'CHECKPOINT', rk_nofin: 'Not finished', cp_missed: 'You missed a checkpoint! Go back and pass every gate', vs_best: 'vs your best', first_split: 'first run: this is your split', hit: 'HIT', go: 'GO!',
    help: 'W GAS · A D STEER · S BRAKE · SPACE DRIFT · TAP SHIFT / E / ENTER = BOOST · R RESTART · F RECOVER',
    tip: '<ul><li>In corners, hold <b>SPACE</b> to drift (DRIFT button on mobile)</li><li>Drifting fills the <b>BOOST bar</b></li><li>Tap <b>SHIFT</b>, E or ENTER to boost (BOOST button on mobile)</li><li>Save it for the straights!</li></ul>',
    stage_ends: 'THIS STAGE ENDS IN',
    tip_short: '💡 <b>Drift</b> (DRIFT button) to fill the <b>BOOST bar</b>, then tap BOOST on the straights!',
    brake: 'BRAKE', drift: 'DRIFT', gas: 'GAS', boost: 'BOOST',
    streak: 'day streak', streak_none: 'Race today to start a streak', daily_ready: 'Daily bonus ready', daily_done: 'Daily bonus claimed', coins: 'coins', level: 'LV',
    reward: 'REWARDS', r_stage: 'Daily stage', r_streak: 'Streak bonus', r_pb: 'Faster than your best', r_extra: 'Extra run', r_oldmap: 'First time on this map', level_up: 'LEVEL UP!', unlocked: 'Achievement unlocked', share: 'SHARE', copied: 'COPIED!',
    share_txt: (d, t, url) => `🏁 SIDEWAYS ${d} — ${t}\nCan you beat me? ${url}`,
    equip: 'EQUIP', equipped: 'EQUIPPED', buy: 'BUY', tap_again: 'TAP AGAIN TO BUY', owned: 'OWNED', locked_lv: 'LEVEL', not_enough: 'NOT ENOUGH COINS', free: 'FREE', go_shop: 'GET IT IN THE SHOP',
    offer: 'OFFER OF THE DAY', off: '30% OFF', number: 'Car number', garage_hint: 'Tap anything to see it on your car, even before buying. Everything is cosmetic. Drag the car to rotate it.', shop_hint: 'Earn coins by racing the daily stage.',
    name: 'Driver name', name_ph: 'Your name', title: 'Title', races: 'Races', tries: 'attempts', players: 'players', days: 'Days played', best_streak: 'Best streak', km: 'Driven', drift_time: 'Drift time', boost_time: 'Boost time', achievements: 'ACHIEVEMENTS', history: 'LAST DAYS',
    backup: 'BACKUP', backup_txt: 'Copy this code to keep your profile or move it to another device.', copy_code: 'COPY CODE', paste_code: 'Paste a code here', restore: 'RESTORE', restored: 'Profile restored', bad_code: 'That code is not valid',
    reset: 'RESET PROFILE', reset_sure: 'TAP AGAIN: THIS ERASES EVERYTHING', language: 'Language', glow: 'Glow effects', on: 'ON', off_: 'OFF',
    rk_daily: 'TODAY', rk_hist: 'ALL-TIME', rk_hist_title: 'ALL-TIME RANKING', rk_hist_hint: 'Wins and podiums, including today (live: it changes if someone improves their time). Only days with at least 2 drivers count.', rk_wins: 'Wins', rk_podiums: 'Podiums', rk_days: 'Days',
    maps: 'MAPS', maps_title: 'PAST MAPS', maps_hint: 'Replay any of the last 30 daily maps and beat your own record. Finish each past map once for a bonus (red dot = not played yet). They are not ranked: after that it is just you against your best time and your ghost.', maps_today: 'TODAY', maps_play: 'PLAY', maps_none: 'Not played yet', maps_rec: 'Record', maps_old: 'PAST MAP', maps_back: 'Back to today', maps_you: 'You', maps_times: 'Best times', maps_shortcuts: 'shortcuts', maps_offline: 'Online times appear when you are connected. Your record and ghost are saved on this device.', maps_nocoins: 'Past maps pay a bonus only the first time you finish each one, and do not count for the ranking.', maps_best: 'Your record', rk_oldmap: 'Past map · your record only',
    rk_today: "TODAY'S RANKING", rk_offline: 'The online ranking is not live yet. For now, your own best times:', rk_you: 'YOU', rk_loading: 'Loading…', rk_error: 'Could not reach the ranking. Try again later.', rk_sent: 'Time sent to the ranking', rk_rank: 'Rank', rk_invalid: 'Time not accepted by the ranking', rk_same: 'Your best time is already in the ranking', rk_tuned: 'Tuned settings: this run is not ranked', rk_practice: 'Practice stage: not ranked',
    rotate_big: 'TURN YOUR PHONE', rotate_txt: 'SIDEWAYS is played in landscape. Rotate your phone (and unlock screen rotation if it does not turn).', install: 'Add to home screen', rotate: 'Tip: turn your phone sideways for a wider view',
    cats: {}, rules: {}
  },
  es: {
    fr_req_title: 'SOLICITUDES DE AMISTAD', fr_accept: 'Aceptar', fr_reject: 'Rechazar', fr_sent: 'Solicitud enviada', fr_cancel: 'Cancelar solicitud', fr_req_toast: '👥 Nueva solicitud de amistad', fr_now: 'Ya sois amigos', fr_sent_toast: 'Solicitud enviada', fr_wants: 'quiere ser tu amigo', jg_loading: 'Cargando perfil…', jg_rank: 'PUESTO', jg_friend: 'Amigo', jg_add: 'Añadir amigo', jg_added: 'Amigo añadido', decal_none: 'No se ve el color porque llevas «Sin franjas».', decal_pick: 'Elegir pegatina', today_challenge: 'EL RETO DE HOY', my_car: 'MI COCHE', my_car_hint: 'Arrastra para girar tu coche · pellizca para acercar.', my_car_change: 'Cambiarlo en el garaje', my_car_see: 'míralo en 3D', gh_added: (n, t) => `Fantasma de ${n} añadido a tu carrera · ${t}`, gh_title: 'FANTASMAS', gh_hint: 'Corre contra un coche transparente. Puedes activar hasta 3.', gh_you: 'Tú', gh_share: 'COPIAR MI FANTASMA', gh_paste: 'Pega un código de fantasma', gh_add: 'AÑADIR', gh_ok: 'Fantasma añadido', gh_bad: 'Código de fantasma no válido', gh_old: 'Ese fantasma es de otro día', gh_none: 'Aún no tienes fantasma: termina una carrera hoy.', gh_loading: 'Cargando fantasma…', gh_fail: 'No se pudo cargar ese fantasma', gh_max: 'Hasta 3 fantasmas a la vez',
    friends: 'AMIGOS', fr_remove: 'Quitar', fr_today: 'HOY', fr_vs: 'VS TÚ', fr_race: 'CORRER CONTRA SU FANTASMA', fr_board: 'CLASIFICACIÓN DE AMIGOS', fr_share: 'COMPARTIR', fr_msg: '¡Añádeme en SIDEWAYS! Mi código de amigo:',
    fr_title: 'AMIGOS', fr_my: 'Tu código de amigo', fr_copy: 'COPIAR CÓDIGO', fr_add: 'AÑADIR AMIGO', fr_ph: 'Código de tu amigo', fr_bad: 'Ese código no es válido', fr_hint: 'Pásale tu código a un amigo y añade el suyo: verás su tiempo y su fantasma cada día.', fr_offline: 'Los amigos necesitan el ranking online. Mientras tanto, comparte el código de tu fantasma.', fr_none: 'Todavía nadie.', fr_nodata: 'sin tiempo hoy',
    to_menu: '☰ MENÚ', pause: 'PAUSA', resume: 'CONTINUAR', restart: 'REINICIAR', main_menu: 'MENÚ PRINCIPAL', snd_on: 'SONIDO: SÍ', snd_off: 'SONIDO: NO',
    race: 'CARRERA', garage: 'GARAJE', shop: 'TIENDA', ranking: 'RANKING', profile: 'PERFIL', daily: 'TRAMO DIARIO', today_twist: 'LA REGLA DE HOY',
    race_now: 'A CORRER ➜', again: 'OTRA VEZ', stage_done: 'TRAMO COMPLETADO', best_you: 'TU MEJOR', no_time: 'SIN TIEMPO AÚN', new_pb: 'NUEVA MARCA PERSONAL', best: 'MEJOR',
    to_finish: 'M PARA LA META', kmh: 'KM/H', drift_boost: 'BOOST DE DERRAPE', boosting: '¡BOOST!', tap_boost: 'TOCA BOOST', tap_boost_kb: 'PULSA MAYÚS / E = BOOST', drift_charge: 'DERRAPA PARA CARGAR EL BOOST',
    checkpoint: 'CONTROL', rk_nofin: 'No finalizado', cp_missed: '¡Te saltaste un control! Vuelve y pasa por todas las puertas', vs_best: 'frente a tu mejor', first_split: 'primera vez: este es tu parcial', hit: 'GOLPE', go: '¡YA!',
    help: 'W ACELERAR · A D GIRAR · S FRENO · ESPACIO DERRAPE · MAYÚS / E / ENTER = BOOST · R REINICIAR · F RECUPERAR',
    tip: '<ul><li>En las curvas, mantén <b>ESPACIO</b> para derrapar (botón DERRAPE en el móvil)</li><li>Derrapar llena la <b>barra de BOOST</b></li><li>Pulsa <b>MAYÚS</b>, E o ENTER para usar el boost (botón BOOST en el móvil)</li><li>¡Guárdalo para las rectas!</li></ul>',
    stage_ends: 'ESTE TRAMO ACABA EN',
    tip_short: '💡 <b>Derrapa</b> (botón DERRAPE) para llenar la <b>barra de BOOST</b> y púlsala en las rectas.',
    brake: 'FRENO', drift: 'DERRAPE', gas: 'GAS', boost: 'BOOST',
    streak: 'días seguidos', streak_none: 'Corre hoy para empezar una racha', daily_ready: 'Bonus diario disponible', daily_done: 'Bonus diario cobrado', coins: 'monedas', level: 'NV',
    reward: 'RECOMPENSAS', r_stage: 'Tramo del día', r_streak: 'Bonus de racha', r_pb: 'Más rápido que tu mejor', r_extra: 'Carrera extra', r_oldmap: 'Primera vez en este mapa', level_up: '¡SUBES DE NIVEL!', unlocked: 'Logro desbloqueado', share: 'COMPARTIR', copied: '¡COPIADO!',
    share_txt: (d, t, url) => `🏁 SIDEWAYS ${d} — ${t}\n¿Me ganas? ${url}`,
    equip: 'EQUIPAR', equipped: 'EQUIPADO', buy: 'COMPRAR', tap_again: 'TOCA OTRA VEZ PARA COMPRAR', owned: 'TUYO', locked_lv: 'NIVEL', not_enough: 'FALTAN MONEDAS', free: 'GRATIS', go_shop: 'CONSÍGUELO EN LA TIENDA',
    offer: 'OFERTA DEL DÍA', off: '-30 %', number: 'Número del coche', garage_hint: 'Toca cualquier cosa para verla puesta en tu coche, aunque no la tengas. Todo es estético. Arrastra el coche para girarlo.', shop_hint: 'Gana monedas corriendo el tramo diario.',
    name: 'Nombre de piloto', name_ph: 'Tu nombre', title: 'Título', tries: 'intentos', players: 'jugadores', races: 'Carreras', days: 'Días jugados', best_streak: 'Mejor racha', km: 'Recorridos', drift_time: 'Tiempo derrapando', boost_time: 'Tiempo de boost', achievements: 'LOGROS', history: 'ÚLTIMOS DÍAS',
    backup: 'COPIA DE SEGURIDAD', backup_txt: 'Copia este código para guardar tu perfil o llevarlo a otro dispositivo.', copy_code: 'COPIAR CÓDIGO', paste_code: 'Pega aquí un código', restore: 'RESTAURAR', restored: 'Perfil restaurado', bad_code: 'Ese código no es válido',
    reset: 'BORRAR PERFIL', reset_sure: 'TOCA OTRA VEZ: ESTO BORRA TODO', language: 'Idioma', glow: 'Efectos de brillo', on: 'SÍ', off_: 'NO',
    rk_daily: 'HOY', rk_hist: 'HISTÓRICO', rk_hist_title: 'CLASIFICACIÓN HISTÓRICA', rk_hist_hint: 'Victorias y podios, contando hoy (en vivo: cambia si alguien mejora su tiempo). Solo cuentan los días con al menos 2 pilotos.', rk_wins: 'Victorias', rk_podiums: 'Podios', rk_days: 'Días',
    maps: 'MAPAS', maps_title: 'MAPAS ANTERIORES', maps_hint: 'Vuelve a jugar cualquiera de los últimos 30 mapas diarios y supera tu récord. Termina cada mapa anterior una vez para llevarte un bonus (punto rojo = aún no jugado). No puntúan en el ranking: después eres tú contra tu mejor tiempo y tu fantasma.', maps_today: 'HOY', maps_play: 'JUGAR', maps_none: 'Sin jugar', maps_rec: 'Récord', maps_old: 'MAPA ANTERIOR', maps_back: 'Volver a hoy', maps_you: 'Tú', maps_times: 'Mejores tiempos', maps_shortcuts: 'atajos', maps_offline: 'Los tiempos online aparecen cuando hay conexión. Tu récord y tu fantasma se guardan en este dispositivo.', maps_nocoins: 'Los mapas anteriores dan un bonus solo la primera vez que terminas cada uno, y no cuentan para el ranking.', maps_best: 'Tu récord', rk_oldmap: 'Mapa anterior · solo tu récord',
    rk_today: 'RANKING DE HOY', rk_offline: 'El ranking online aún no está activo. De momento, tus mejores tiempos:', rk_you: 'TÚ', rk_loading: 'Cargando…', rk_error: 'No se pudo conectar con el ranking. Inténtalo más tarde.', rk_sent: 'Tiempo enviado al ranking', rk_rank: 'Puesto', rk_invalid: 'El ranking no aceptó este tiempo', rk_same: 'Tu mejor tiempo ya está en el ranking', rk_tuned: 'Ajustes modificados: esta carrera no puntúa', rk_practice: 'Tramo de práctica: no puntúa',
    rotate_big: 'GIRA EL MÓVIL', rotate_txt: 'SIDEWAYS se juega en horizontal. Gira el teléfono (y desbloquea la rotación de pantalla si no gira).', install: 'Añadir a la pantalla de inicio', rotate: 'Consejo: gira el móvil para ver más ancho',
    cats: {}, rules: {}
  }
};
// reglas del día (los nombres y descripciones vienen en inglés de reglas.js)
T.es.rules = {
  sinnitro: ['SIN NITRO', 'Nieve y sin nitro. Solo tú y el derrape.'],
  pura: ['DÍA PURO', 'Sin regla hoy. Conducción pura.'], hielo: ['CARRETERA DE HIELO', 'Todo resbala. El derrape es tu amigo.'], nitro: ['DÍA DE NITRO', 'Más potencia y más velocidad; menos tiempo para pensar.'],
  pequeno: ['COCHE PEQUEÑO', 'Tu coche es diminuto. Cuélate por donde nadie cabe.'], sinfreno: ['SIN FRENOS', 'Los frenos han desaparecido. Usa el freno de mano.'], derrape: ['DERRAPE O NADA', 'Vas lento en recta. Derrapa para cargar el turbo: es tu única velocidad.'], turbo: ['TURBO INFINITO', 'El turbo no se acaba nunca. Mantenlo y vuela.'], noche: ['CARRERA NOCTURNA', 'Sin luz. Solo los faros te enseñan el camino.'], gigante: ['COCHE GIGANTE', 'Tu coche es enorme. Cuélate por las curvas.']
};
T.en.rules = {};

let idioma = 'en';
// inglés por defecto (aunque el navegador esté en español); quien prefiera otro idioma lo elige en la bienvenida o en el perfil
export function detectar(pref) { return pref === 'es' ? 'es' : 'en'; }
export function ponerIdioma(l) { idioma = l === 'es' ? 'es' : 'en'; if (typeof document !== 'undefined') document.documentElement.lang = idioma; }
export const idiomaActual = () => idioma;
export function t(k, ...a) { const v = T[idioma][k] ?? T.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; }
export function regla(r) { const x = T[idioma].rules[r.id]; return x ? { nombre: x[0], desc: x[1] } : { nombre: r.nombre, desc: r.desc }; }
export const nombreDe = (n) => n[idioma] || n.en;
export function aplicar(raiz = document) {
  raiz.querySelectorAll('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t); });
  raiz.querySelectorAll('[data-tph]').forEach(el => { el.placeholder = t(el.dataset.tph); });
}
