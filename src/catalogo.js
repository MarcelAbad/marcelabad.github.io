// Catálogo de la tienda y el garaje. Todo es cosmético: nada cambia la física ni da ventaja.
// Cada objeto: id, cat (categoría), n {es,en}, precio (0 = gratis desde el inicio), nivel mínimo, valor.
const N = (es, en) => ({ es, en });
// Los precios se multiplican por ESCALA_PRECIO: un jugador constante gana ~35-65 monedas al día: lo barato llega en unos días y los coches en semanas.
const ESCALA_PRECIO = 1.5;
const o = (cat, id, es, en, precio, nivel, valor) => ({ cat, id, n: N(es, en), precio: Math.round(precio * ESCALA_PRECIO / 5) * 5, nivel, valor });

// objeto exclusivo de fidelidad: precio 0 pero NO es de inicio: solo cuenta como tuyo cuando se cumple `ok(perfil.d)`
const ex = (cat, id, es, en, valor, reqEs, reqEn, ok, prog) => ({ cat, id, n: N(es, en), precio: 0, nivel: 1, valor, exclusivo: { req: N(reqEs, reqEn), ok, prog } });

export const CATEGORIAS = [
  { id: 'coche',        n: N('Coche', 'Car'),                vista: 'texto' },
  { id: 'pintura',      n: N('Pintura', 'Paint'),            vista: 'color' },
  { id: 'acabado',      n: N('Acabado', 'Finish'),           vista: 'texto' },
  { id: 'estiloFranja', n: N('Pegatinas', 'Decals'),          vista: 'texto' },
  { id: 'franja',       n: N('Color pegatina', 'Decal color'), vista: 'color' },
  { id: 'rines',        n: N('Diseño de llantas', 'Rim design'), vista: 'texto' },
  { id: 'llantas',      n: N('Color de llantas', 'Rim color'), vista: 'color' },
  { id: 'aleron',       n: N('Alerón', 'Spoiler'),           vista: 'texto' },
  { id: 'humo',         n: N('Humo de derrape', 'Drift smoke'), vista: 'color' },
  { id: 'llama',        n: N('Llama del boost', 'Boost flame'), vista: 'color' },
  { id: 'neon',         n: N('Neón', 'Underglow'),            vista: 'color' },
  { id: 'gorro',        n: N('Gorro', 'Hat'),                 vista: 'texto' },
  { id: 'luces',        n: N('Luces', 'Lights'),             vista: 'texto' },
  { id: 'avatar',       n: N('Avatar', 'Avatar'),            vista: 'emoji' }
];

export const OBJETOS = [
  // coche (modelo de carrocería)
  o('coche', 'rally', 'Rally clásico', 'Classic rally', 0, 1, 'rally'), o('coche', 'cupe', 'Hipercoche', 'Hypercar', 800, 3, 'cupe'),
  o('coche', 'pickup', 'Pickup 4x4', 'Pickup 4x4', 1000, 4, 'pickup'), o('coche', 'buggy', 'Buggy de dunas', 'Dune buggy', 1200, 5, 'buggy'),
  o('coche', 'f1', 'Monoplaza F1', 'F1 car', 2000, 8, 'f1'),
  o('coche', 'muscle', 'Muscle V8', 'Muscle V8', 1500, 6, 'muscle'),
  ex('coche', 'missile', 'Drift Missile', 'Drift Missile', 'missile', 'Derrapa 1 hora en total', 'Drift for 1 hour in total', (p) => (p.stats.derrapeSeg || 0) >= 3600, (p) => [Math.min(Math.floor((p.stats.derrapeSeg || 0) / 60), 60), 60]),
  ex('coche', 'skyline', 'Ronin GT', 'Ronin GT', 'skyline', 'Gana 5 días: sé el 1º del ranking', 'Win 5 days: finish #1 in the ranking', (p) => (p.stats.victorias || 0) >= 5, (p) => [Math.min(p.stats.victorias || 0, 5), 5]),
  // pintura
  o('pintura', 'blanco', 'Blanco perla', 'Pearl white', 0, 1, 0xf4f4f0), o('pintura', 'rojo', 'Rojo rally', 'Rally red', 0, 1, 0xd4261c),
  o('pintura', 'negro', 'Negro noche', 'Midnight', 0, 1, 0x1b1d24), o('pintura', 'azul', 'Azul cielo', 'Sky blue', 0, 1, 0x2f7fe0),
  o('pintura', 'lima', 'Lima', 'Lime', 150, 1, 0xa8e02a), o('pintura', 'naranja', 'Naranja atardecer', 'Sunset orange', 150, 1, 0xff7a1a),
  o('pintura', 'taxi', 'Amarillo taxi', 'Taxi yellow', 150, 1, 0xffc21a),
  o('pintura', 'violeta', 'Violeta', 'Violet', 250, 2, 0x7a3fe0), o('pintura', 'rosa', 'Rosa fucsia', 'Hot pink', 250, 2, 0xff4fa0),
  o('pintura', 'turquesa', 'Turquesa', 'Teal', 250, 2, 0x14b8a6), o('pintura', 'bosque', 'Verde bosque', 'Forest green', 250, 2, 0x2f6b3a),
  ex('pintura', 'baston', 'Bastón de caramelo', 'Candy cane', 0xfff1f1, 'Coge 1 regalo en el mapa del 24 o 25 de diciembre y termina', 'Grab 1 present on the Dec 24 or 25 map and finish', (p) => !!(p.poseidos && p.poseidos['pintura:baston']), (p) => [Math.min(p.regalosNav || 0, 1), 1]),
  ex('pintura', 'oro', 'Oro de campeón', 'Champion gold', 0xf0b41c, 'Gana un día: sé el 1º del ranking', 'Win a day: finish #1 in the ranking', (p) => (p.stats.victorias || 0) >= 1 || !!(p.poseidos && p.poseidos['pintura:oro']), (p) => [Math.min(1, p.stats.victorias || 0), 1]), o('pintura', 'plata', 'Plata cromada', 'Chrome silver', 400, 4, 0xb9c0cc),
  o('pintura', 'cobre', 'Cobre', 'Copper', 400, 4, 0xb8683a), o('pintura', 'burdeos', 'Burdeos', 'Bordeaux', 400, 4, 0x7a1230),
  // acabado
  o('acabado', 'brillante', 'Brillante', 'Gloss', 0, 1, 'brillante'), o('acabado', 'mate', 'Mate', 'Matte', 200, 2, 'mate'),
  o('acabado', 'metalico', 'Metalizado', 'Metallic', 300, 3, 'metalico'), o('acabado', 'perla', 'Perlado irisado', 'Pearlescent', 450, 5, 'perla'), o('acabado', 'cromado', 'Cromado espejo', 'Mirror chrome', 700, 8, 'cromado'),
  // franjas: estilo
  o('estiloFranja', 'doble', 'Doble', 'Twin', 0, 1, 'doble'), o('estiloFranja', 'ninguna', 'Sin franjas', 'None', 0, 1, 'ninguna'),
  o('estiloFranja', 'lateral', 'Lateral gruesa', 'Wide side', 100, 1, 'lateral'), o('estiloFranja', 'completa', 'Central ancha', 'Center wide', 150, 2, 'completa'),
  o('estiloFranja', 'v-lava', 'Lava', 'Lava', 600, 1, 'v-lava'), o('estiloFranja', 'v-aurora', 'Aurora', 'Aurora', 600, 1, 'v-aurora'), o('estiloFranja', 'v-canon', 'Atardecer', 'Canyon sunset', 600, 1, 'v-canon'),
  o('estiloFranja', 'v-koi', 'Koi', 'Koi', 600, 1, 'v-koi'), o('estiloFranja', 'v-comic', 'Cómic', 'Comic', 600, 1, 'v-comic'),
  o('estiloFranja', 'llamas', 'Llamarada', 'Flames', 200, 2, 'llamas'), o('estiloFranja', 'rayo', 'Rayo', 'Lightning', 200, 3, 'rayo'), o('estiloFranja', 'velocidad', 'Líneas de velocidad', 'Speed lines', 200, 3, 'velocidad'),
  o('estiloFranja', 'damero', 'Damero de meta', 'Checkered', 250, 4, 'damero'), o('estiloFranja', 'tribal', 'Tribal', 'Tribal', 250, 4, 'tribal'), o('estiloFranja', 'garras', 'Garras', 'Claw marks', 300, 5, 'garras'), o('estiloFranja', 'estrellas', 'Estrellas', 'Stars', 300, 6, 'estrellas'),
  // franjas: color
  o('franja', 'f-negro', 'Negro', 'Black', 0, 1, 0x1c1c1c), o('franja', 'f-blanco', 'Blanco', 'White', 0, 1, 0xf2f2f2), o('franja', 'f-rojo', 'Rojo', 'Red', 0, 1, 0xd4261c),
  o('franja', 'f-amarillo', 'Amarillo', 'Yellow', 100, 1, 0xffc21a), o('franja', 'f-cian', 'Cian', 'Cyan', 100, 1, 0x19c8e6), o('franja', 'f-naranja', 'Naranja', 'Orange', 100, 1, 0xff7a1a),
  o('franja', 'f-oro', 'Oro', 'Gold', 200, 3, 0xd9a52b),
  // diseño de llantas (se ve en todos los coches)
  o('rines', 'clasica', 'Clásica 5 radios', 'Classic 5-spoke', 0, 1, 'clasica'), o('rines', 'deportiva', 'Deportiva 10 radios', 'Sport 10-spoke', 150, 1, 'deportiva'),
  o('rines', 'turbina', 'Turbina', 'Turbofan', 250, 2, 'turbina'), o('rines', 'malla', 'Malla cruzada', 'Mesh', 300, 3, 'malla'),
  o('rines', 'tuerca', 'Tuerca central', 'Center-lock', 400, 4, 'tuerca'), o('rines', 'disco', 'Disco aerodinámico', 'Aero disc', 500, 5, 'disco'),
  // color de llantas
  o('llantas', 'oro', 'Oro', 'Gold', 0, 1, 0xb98a3a), o('llantas', 'plata', 'Plata', 'Silver', 0, 1, 0xc9ced6), o('llantas', 'negro', 'Negro', 'Black', 0, 1, 0x1c1c20),
  o('llantas', 'rojo', 'Rojo', 'Red', 100, 1, 0xd4261c), o('llantas', 'azul', 'Azul', 'Blue', 100, 1, 0x2f7fe0), o('llantas', 'blanco', 'Blanco', 'White', 150, 2, 0xf4f4f0),
  o('llantas', 'verde', 'Verde', 'Green', 150, 2, 0x3fd06a), o('llantas', 'bronce', 'Bronce', 'Bronze', 200, 3, 0x9a5a2a),
  // alerón
  o('aleron', 'clasico', 'Clásico', 'Classic', 0, 1, 'clasico'), o('aleron', 'ninguno', 'Sin alerón', 'None', 0, 1, 'ninguno'),
  o('aleron', 'ducktail', 'Cola de pato', 'Ducktail', 200, 2, 'ducktail'), o('aleron', 'gt', 'GT alto', 'GT wing', 350, 3, 'gt'),
  // humo de derrape
  o('humo', 'blanco', 'Blanco', 'White', 0, 1, 0xe9e9e4), o('humo', 'gris', 'Gris', 'Grey', 0, 1, 0x9a9aa0),
  o('humo', 'rojo', 'Rojo', 'Red', 150, 1, 0xff4a3a), o('humo', 'azul', 'Azul', 'Blue', 150, 1, 0x4fa8ff), o('humo', 'rosa', 'Rosa', 'Pink', 150, 2, 0xff7ac8),
  o('humo', 'verde', 'Verde', 'Green', 150, 2, 0x5dff9a), o('humo', 'morado', 'Morado', 'Purple', 200, 3, 0xa86bff), o('humo', 'dorado', 'Dorado', 'Golden', 300, 5, 0xffd24a),
  // gorro sobre el techo; el de Papá Noel solo se consigue terminando una carrera el 24-12-2026
  o('gorro', 'ninguno', 'Sin gorro', 'No hat', 0, 1, 'ninguno'),
  o('luces', 'ninguna', 'Sin luces', 'No lights', 0, 1, 'ninguna'),
  ex('luces', 'navidad', 'Luces de Navidad', 'Christmas lights', 'navidad', 'Junta 100 regalos en los mapas del 24 y 25 de diciembre', 'Grab 100 presents on the Dec 24-25 maps', (p) => !!(p.poseidos && p.poseidos['luces:navidad']), (p) => [p.regalosNav || 0, 100]),
  ex('gorro', 'papanoel', 'Gorro de Papá Noel', 'Santa hat', 'papanoel', 'Juega el 24 o el 25 de diciembre', 'Play on December 24 or 25', (p) => !!(p.poseidos && p.poseidos['gorro:papanoel']), (p) => [p.poseidos && p.poseidos['gorro:papanoel'] ? 1 : 0, 1]),
  // llama del boost
  { ...ex('llama', 'navidad', 'Turbo navideño', 'Christmas turbo', 0x25e86a, 'Junta 500 regalos en los mapas del 24 y 25 de diciembre', 'Grab 500 presents on the Dec 24-25 maps', (p) => !!(p.poseidos && p.poseidos['llama:navidad']), (p) => [p.regalosNav || 0, 500]), estilo: 'navidad' },
  o('llama', 'naranja', 'Naranja', 'Orange', 0, 1, 0xffaa28), o('llama', 'azul', 'Azul', 'Blue', 200, 2, 0x3aa0ff), o('llama', 'verde', 'Verde', 'Green', 200, 2, 0x5dff9a),
  o('llama', 'morada', 'Morada', 'Purple', 300, 4, 0xb44dff), o('llama', 'rosa', 'Rosa', 'Pink', 300, 4, 0xff5ac8), o('llama', 'blanca', 'Blanca', 'White', 400, 6, 0xffffff),
  // neón bajo el coche (brillo en el suelo y tiras laterales); 'ninguno' = sin neón
  o('neon', 'ninguno', 'Sin neón', 'No underglow', 0, 1, 0x2a2a32),
  o('neon', 'cian', 'Cian', 'Cyan', 250, 2, 0x35d0ff), o('neon', 'rosa', 'Rosa', 'Pink', 250, 2, 0xff4fc8), o('neon', 'lima', 'Lima', 'Lime', 250, 2, 0xb8ff2a),
  o('neon', 'morado', 'Morado', 'Purple', 300, 3, 0xa855ff), o('neon', 'rojo', 'Rojo', 'Red', 300, 3, 0xff2a3a), o('neon', 'naranja', 'Naranja', 'Orange', 300, 3, 0xff8a1a),
  o('neon', 'blanco', 'Blanco hielo', 'Ice white', 350, 3, 0xe8f4ff), o('neon', 'dorado', 'Dorado', 'Golden', 500, 5, 0xffd24a),
  // avatar (se ve en el perfil y en el ranking)
  o('avatar', 'coche', 'Coche', 'Car', 0, 1, '🏎️'), o('avatar', 'meta', 'Meta', 'Finish', 0, 1, '🏁'), o('avatar', 'fuego', 'Fuego', 'Fire', 100, 1, '🔥'),
  o('avatar', 'rayo', 'Rayo', 'Bolt', 100, 1, '⚡'), o('avatar', 'cactus', 'Cactus', 'Cactus', 100, 1, '🌵'), o('avatar', 'lobo', 'Lobo', 'Wolf', 150, 2, '🐺'),
  o('avatar', 'zorro', 'Zorro', 'Fox', 150, 2, '🦊'), o('avatar', 'calavera', 'Calavera', 'Skull', 200, 3, '💀'), o('avatar', 'cohete', 'Cohete', 'Rocket', 250, 4, '🚀'),
  o('avatar', 'corona', 'Corona', 'Crown', 500, 8, '👑')
  // EXCLUSIVOS DE FIDELIDAD: (aún ninguno; se diseñan con Marcel) usar ex(cat, id, es, en, valor, reqEs, reqEn, ok(perfil), prog(perfil))
];


export const POR_ID = Object.fromEntries(OBJETOS.map(x => [x.cat + ':' + x.id, x]));
export const clave = (cat, id) => cat + ':' + id;
export const delCat = (cat) => OBJETOS.filter(x => x.cat === cat);

// equipo inicial: todo lo gratis y, en cada categoría, la primera opción
export const EQUIPO_DEF = { coche: 'rally', pintura: 'blanco', acabado: 'brillante', estiloFranja: 'doble', franja: 'f-negro', llantas: 'oro', rines: 'clasica', aleron: 'clasico', humo: 'blanco', llama: 'naranja', gorro: 'ninguno', luces: 'ninguna', neon: 'ninguno', avatar: 'coche' };

// oferta del día: un objeto de pago con 30 % de descuento, igual para todos (según la semilla del día)
export function ofertaDelDia(semilla) {
  const pago = OBJETOS.filter(x => x.precio > 0);
  const i = Math.abs((semilla * 2654435761) >>> 0) % pago.length;
  const x = pago[i];
  return { objeto: x, precio: Math.max(5, Math.round(x.precio * 0.7 / 5) * 5) };
}

// títulos que se ganan con el nivel
export const TITULOS = [
  [1, N('NOVATO', 'ROOKIE')], [3, N('PILOTO', 'DRIVER')], [5, N('DERRAPADOR', 'DRIFTER')], [8, N('VETERANO', 'VETERAN')],
  [12, N('MAESTRO', 'MASTER')], [18, N('LEYENDA', 'LEGEND')]
];
export const tituloDe = (nivel) => { let t = TITULOS[0][1]; for (const [n, x] of TITULOS) if (nivel >= n) t = x; return t; };
