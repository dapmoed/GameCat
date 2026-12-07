/**
 * Палитры двух вариантов стиля.
 *
 * Один и тот же набор символов спрайтов раскрашивается двумя палитрами, поэтому
 * композиция кадра не расходится между вариантами: меняются только цвет,
 * контраст и правило контура.
 */

/** Базовые цвета материалов: что означает каждый символ в картах спрайтов. */
export const SYMBOLS = {
  o: 'контур',
  f: 'шерсть кота, светлая',
  d: 'шерсть кота, тёмная (полоса)',
  b: 'шерсть кота, живот',
  m: 'шерсть кота, серая морда',
  n: 'нос кота',
  e: 'глаз кота',
  p: 'зрачок кота',
  g: 'тело обычной мыши',
  h: 'тень обычной мыши',
  G: 'тело ядовитой мыши',
  H: 'тень ядовитой мыши',
  c: 'тело таракана',
  k: 'тень таракана',
  Y: 'тело мыши-разгона',
  Z: 'тень мыши-разгона',
  F: 'тело таракана-сытости',
  K: 'тень таракана-сытости',
  r: 'тело золотой мыши',
  t: 'тень золотой мыши',
  R: 'тело крысы',
  T: 'тень крысы',
  w: 'белый знак',
  x: 'блик',
  b2: 'усы кота',
};

/**
 * Вариант А: тёплый уютный. Крупные цветовые пятна, мягкий контур в тон
 * сцены, спокойный фон.
 */
export const STYLE_A = {
  id: 'A',
  name: 'Тёплый уютный',
  colors: {
    o: '#8a6440', // мягкий тёплый контур вместо чёрного
    f: '#e5944f',
    d: '#c2672f',
    b: '#f7e7cd',
    m: '#b3aca2',
    n: '#e89aa5',
    e: '#4f9e58',
    p: '#2b2521',
    g: '#a9b0b8',
    h: '#7c848d',
    G: '#79b356',
    H: '#4d7a3d',
    c: '#a0552a',
    k: '#71391c',
    Y: '#e9c04a',
    Z: '#b58c26',
    F: '#3f7fd4',
    K: '#275a9c',
    r: '#e6b23c',
    t: '#a97f21',
    R: '#4a4550',
    T: '#2e2a33',
    w: '#f7f4ea',
    x: '#fffbe0',
    b2: '#f7e7cd',
  },
  room: {
    floor: '#e6d6b6',
    floorAlt: '#dbc9a4',
    grout: '#c4ad84',
    wall: '#c9a878',
    wallShade: '#b28f5f',
    furniture: '#d8b489',
    furnitureShade: '#b58a5f',
    furnitureLight: '#e8cba6',
    metal: '#c3b49a',
    appliance: '#dcd3c2',
    applianceShade: '#b3a78f',
    decoy: '#cbb894',
    decoyDark: '#b19c74',
    shadow: '#463422',
    itemLight: '#e8d8b8',
    itemMid: '#b59a6e',
    itemDark: '#8f7448',
  },
  hud: {
    panel: '#f6efe1',
    panelShade: '#d8cdb5',
    text: '#3d3227',
    health: '#d4553f',
    hunger: '#e08b3c',
    xp: '#7b61e0',
    buff: '#f2c53d',
  },
};

/**
 * Вариант Б: контрастный аркадный. Чёткий тёмный контур, насыщенные цвета,
 * холодный тёмный фон — враги читаются на нём мгновенно.
 */
export const STYLE_B = {
  id: 'B',
  name: 'Контрастный аркадный',
  colors: {
    o: '#12161d', // жёсткий контур
    f: '#ff9a3c',
    d: '#c4501a',
    b: '#ffe0b0',
    m: '#9aa3ad',
    n: '#ff6b7d',
    e: '#5ce07a',
    p: '#0f1319',
    g: '#c2ccd8',
    h: '#77828f',
    G: '#62d13c',
    H: '#2b7a2c',
    c: '#b45a24',
    k: '#5f2c0f',
    Y: '#ffd23a',
    Z: '#a8841a',
    F: '#3f8fff',
    K: '#1e4f9c',
    r: '#ffc93c',
    t: '#9c7418',
    R: '#5a5464',
    T: '#2b2632',
    w: '#ffffff',
    x: '#fffbe0',
    b2: '#ffe0b0',
  },
  room: {
    floor: '#3d4757',
    floorAlt: '#333d4c',
    grout: '#262f3c',
    wall: '#2a3240',
    wallShade: '#1e2531',
    furniture: '#7b8a9c',
    furnitureShade: '#4b5766',
    furnitureLight: '#a3b3c6',
    metal: '#8fa0b3',
    appliance: '#c3ccd8',
    applianceShade: '#7d8798',
    decoy: '#4a5464',
    decoyDark: '#39424f',
    shadow: '#000000',
    itemLight: '#6d7a8c',
    itemMid: '#4a5568',
    itemDark: '#2a323f',
  },
  hud: {
    panel: '#f2f5fa',
    panelShade: '#b9c2d0',
    text: '#1c222c',
    health: '#ff4d4d',
    hunger: '#ffb03a',
    xp: '#a06bff',
    buff: '#ffd23a',
  },
};

/** Все стили: по ним строится ведомость и превью. */
export const STYLES = { A: STYLE_A, B: STYLE_B };

/**
 * Раскрашивает цвета комнаты и интерфейса в готовые RGBA-массивы.
 *
 * @param {object} style стиль из STYLES
 * @returns {{room: Record<string, number[]>, hud: Record<string, number[]>}}
 */
export function roomAndHud(style) {
  const convert = (source) => {
    const out = {};
    for (const [key, hex] of Object.entries(source)) out[key] = hexToRgba(hex);
    return out;
  };
  return { room: convert(style.room), hud: convert(style.hud) };
}

/**
 * Раскрашивает карту символов в готовые цвета.
 *
 * @param {object} style стиль из STYLES
 * @returns {Record<string, number[]>} цвета по символам
 */
export function paletteOf(style) {
  const out = {};
  for (const [symbol, hex] of Object.entries(style.colors)) {
    out[symbol] = hexToRgba(hex);
  }
  return out;
}

/** '#rrggbb' → [r, g, b, 255]. */
export function hexToRgba(hex) {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
    255,
  ];
}
