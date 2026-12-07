/**
 * Палитра выбранного стиля.
 *
 * Стиль пакета редизайна `art/redesign/`: тёплый, домашний, с кремовыми
 * панелями и коричневыми чернилами. Интерфейс и эффекты держатся той же
 * гаммы, что и комнаты, поэтому картинка читается как одно целое.
 *
 * Правило палитры: насыщенный цвет — только у объекта, который игрок должен
 * ткнуть. Пол, мебель и декор держатся в двух-трёх низких тонах.
 */

/** Сетка игрового слоя: 270×480, ×2 к логическому полю 540×960. */
export const GRID = { width: 270, height: 480, factor: 2 } as const;

/** Логический пиксель → пиксель сетки. */
export function px(value: number): number {
  return Math.round(value / GRID.factor);
}

/** Материалы спрайтов: символ → цвет. */
export const MATERIALS = {
  /** Контур: чёрный, один пиксель сетки. */
  o: '#12161d',
  /** Рыжая шерсть кота. */
  f: '#ff9a3c',
  /** Тёмная полоса на шерсти. */
  d: '#c4501a',
  /** Светлый живот. */
  b: '#ffe0b0',
  /** Серая морда пожилого кота. */
  m: '#9aa3ad',
  /** Нос. */
  n: '#ff6b7d',
  /** Глаз. */
  e: '#5ce07a',
  /** Зрачок. */
  p: '#0f1319',
  /** Обычная мышь. */
  g: '#c2ccd8',
  /** Тень обычной мыши. */
  h: '#77828f',
  /** Ядовитая мышь. */
  G: '#62d13c',
  /** Тень ядовитой мыши. */
  H: '#2b7a2c',
  /** Таракан. */
  c: '#b45a24',
  /** Тень таракана. */
  k: '#5f2c0f',
  /** Мышь-разгон. */
  Y: '#ffd23a',
  /** Тень мыши-разгона. */
  Z: '#a8841a',
  /** Таракан-сытость. */
  F: '#3f8fff',
  /** Тень таракана-сытости. */
  K: '#1e4f9c',
  /** Золотая мышь. */
  r: '#ffc93c',
  /** Тень золотой мыши. */
  t: '#9c7418',
  /** Крыса. */
  R: '#5a5464',
  /** Тень крысы. */
  T: '#2b2632',
  /** Знак: череп. */
  w: '#ffffff',
  /** Знак: молния, блик, искры. */
  x: '#fffbe0',
} as const;

/** Символ материала. */
export type Material = keyof typeof MATERIALS;

/** Цвета комнат. */
export const ROOM_COLORS = {
  kitchen: {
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
    itemLight: '#6d7a8c',
    itemMid: '#4a5568',
    itemDark: '#2a323f',
    shadow: '#000000',
  },
  pantry: {
    floor: '#6b5540',
    floorAlt: '#5e4a37',
    grout: '#463626',
    wall: '#4a3826',
    wallShade: '#38291b',
    furniture: '#9a7448',
    furnitureShade: '#6b4d2c',
    furnitureLight: '#bd9463',
    metal: '#8f8a7d',
    appliance: '#b9b3a4',
    applianceShade: '#7d7768',
    decoy: '#5d4c3a',
    decoyDark: '#463729',
    itemLight: '#7d6446',
    itemMid: '#57432d',
    itemDark: '#38291b',
    shadow: '#000000',
  },
  attic: {
    floor: '#4a4654',
    floorAlt: '#403c4a',
    grout: '#2f2c38',
    wall: '#33303c',
    wallShade: '#26232e',
    furniture: '#6d5a48',
    furnitureShade: '#4a3c2f',
    furnitureLight: '#8f7a62',
    metal: '#7d7a83',
    appliance: '#a6a3ac',
    applianceShade: '#706d77',
    decoy: '#4a4552',
    decoyDark: '#38343f',
    itemLight: '#5f5a68',
    itemMid: '#423e4a',
    itemDark: '#2b2833',
    shadow: '#000000',
  },
} as const;

/** Цвета интерфейса. */
export const HUD_COLORS = {
  /** Заливка панели: тёплый крем. */
  panel: '#f7efdd',
  /** Тень панели: тёплый песочный. */
  panelShade: '#d8c6a4',
  /** Чернила: тёплый тёмно-коричневый. */
  text: '#4a3428',
  /** Контур интерфейса и эффектов: тёмно-коричневый вместо чёрного. */
  outline: '#4a3428',
  health: '#e2554b',
  hunger: '#f2a53c',
  xp: '#2f9f92',
  buff: '#f2c14e',
} as const;

/** Цвет эффектов. */
export const EFFECT_COLORS = {
  bite: '#e2554b',
  poison: '#6fbf3f',
  buff: '#f2c14e',
  miss: '#a89a86',
} as const;

/** Знаки поверх врагов. */
export const BADGE_COLORS = {
  skull: '#ffffff',
  bolt: '#ffd23a',
  glow: '#9ad8ff',
} as const;
