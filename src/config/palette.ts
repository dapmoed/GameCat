/**
 * Цвета игры. Раздел дизайна 6.3, 6.5, 10.
 *
 * Палитра выбранного стиля: контрастный аркадный (решение пользователя,
 * 2026-12-12). Чёрный контур в один пиксель сетки, насыщенные цвета
 * персонажей, холодный тёмный фон комнат.
 *
 * Правило: насыщенный цвет — только у объекта, который игрок должен ткнуть.
 * Пол, мебель и декор держатся в двух-трёх низких тонах.
 */
import type { RoomId } from './rooms';

/** Цвета одной комнаты: пол, узор, линии, стена и обстановка. */
export interface RoomPalette {
  /** Основной цвет пола. */
  floor: string;
  /** Чередование пола для узора. */
  floorAlt: string;
  /** Линии узора и плинтус. */
  line: string;
  /** Стыки плиток и досок. */
  grout: string;
  /** Стена и обстановка по краям. */
  wall: string;
  /** Тень стены. */
  wallShade: string;
  /** Мебель. */
  furniture: string;
  /** Тень мебели. */
  furnitureShade: string;
  /** Светлая кромка мебели. */
  furnitureLight: string;
  /** Металл: раковина, бочка. */
  metal: string;
  /** Техника и банки. */
  appliance: string;
  /** Тень техники. */
  applianceShade: string;
  /** Обманки: пятна, крошки, тени. */
  decoy: string;
  /** Тень обманки. */
  decoyDark: string;
  /** Светлая часть предмета. */
  itemLight: string;
  /** Основной цвет предmeта. */
  itemMid: string;
  /** Тень предмета. */
  itemDark: string;
  /** Затемнение по краям комнаты. */
  shadow: string;
}

export const PALETTE = {
  /** Кот: рыжий в полоску. */
  cat: {
    fur: '#ff9a3c',
    stripe: '#c4501a',
    belly: '#ffe0b0',
    /** Серая морда пожилого кота. */
    muzzle: '#9aa3ad',
    nose: '#ff6b7d',
    eye: '#5ce07a',
    pupil: '#0f1319',
  },
  /** Враги: серый и рыжий съедобные, зелёные ядовитые, светящиеся с баффом. */
  enemies: {
    mouse: '#c2ccd8',
    cockroach: '#b45a24',
    poison: '#62d13c',
    boost: '#ffd23a',
    full: '#3f8fff',
    gold: '#ffc93c',
    rat: '#5a5464',
  },
  /** Значки поверх врага: череп, молния, свечение. */
  badges: {
    skull: '#ffffff',
    bolt: '#ffd23a',
    glow: '#9ad8ff',
  },
  /** Комнаты: кухня холодная, кладовая тёплая, чердак серый. */
  rooms: {
    kitchen: {
      floor: '#3d4757',
      floorAlt: '#333d4c',
      line: '#262f3c',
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
      line: '#463626',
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
      itemLight: '#8d7350',
      itemMid: '#57432d',
      itemDark: '#38291b',
      shadow: '#000000',
    },
    attic: {
      floor: '#4a4654',
      floorAlt: '#403c4a',
      line: '#2f2c38',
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
  } satisfies Record<RoomId, RoomPalette>,
  /** Блик скрытого предмета. */
  items: {
    glint: '#fffbe0',
  },
  /** Интерфейс: полоски состояний, подпись и панель. */
  hud: {
    health: '#ff4d4d',
    hunger: '#ffb03a',
    xp: '#a06bff',
    text: '#1c222c',
    panel: '#f2f5fa',
  },
  /** Эффекты: укус, яд, бафф, промах. */
  effects: {
    bite: '#ff4d4d',
    poison: '#62d13c',
    buff: '#ffd23a',
    miss: '#8c939c',
  },
} as const;
