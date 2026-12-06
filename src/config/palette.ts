/** Цвета игры. Раздел дизайна 6.3, 6.5, 10. */
import type { RoomId } from './rooms';

/** Цвета одной комнаты: пол, клетка узора, линии и стена. */
export interface RoomPalette {
  /** Основной цвет пола. */
  floor: string;
  /** Чередование пола для узора. */
  floorAlt: string;
  /** Линии узора и плинтус. */
  line: string;
  /** Стена и обстановка по краям. */
  wall: string;
}

export const PALETTE = {
  /** Кот: рыжий в полоску. */
  cat: {
    fur: '#e08b4c',
    stripe: '#b9642f',
    belly: '#f6e3c6',
    /** Серая морда пожилого кота. */
    muzzle: '#a39c94',
    nose: '#e58f9a',
    eye: '#48a05a',
    pupil: '#241f1c',
  },
  /** Враги: серый и рыжий съедобные, зелёные ядовитые, светящиеся с баффом. */
  enemies: {
    mouse: '#9aa3ad',
    cockroach: '#a0552a',
    poison: '#4c9a45',
    boost: '#e8b93a',
    full: '#3f7fd4',
    gold: '#e0a92e',
    rat: '#4a4550',
  },
  /** Значки поверх врага: череп, молния, свечение. */
  badges: {
    skull: '#f5f2e8',
    bolt: '#ffd83d',
    glow: '#9ad8ff',
  },
  /** Комнаты: кухня светлая, кладовая деревянная, чердак серый. */
  rooms: {
    kitchen: {
      floor: '#e3d7bd',
      floorAlt: '#d4c5a4',
      line: '#bfae8b',
      wall: '#a08e6f',
    },
    pantry: {
      floor: '#8f6a48',
      floorAlt: '#7c5b3e',
      line: '#5f4630',
      wall: '#4b3826',
    },
    attic: {
      floor: '#6e6a78',
      floorAlt: '#615d6b',
      line: '#4c4956',
      wall: '#3b3945',
    },
  } satisfies Record<RoomId, RoomPalette>,
  /** Блик скрытого предмета. */
  items: {
    glint: '#fffbe0',
  },
  /** Интерфейс: полоски состояний, подпись и панель. */
  hud: {
    health: '#d9453d',
    hunger: '#e08b3c',
    xp: '#7b61e0',
    text: '#2f2a26',
    panel: '#f7f2e8',
  },
  /** Эффекты: укус, яд, бафф, промах. */
  effects: {
    bite: '#d63b30',
    poison: '#7bb23c',
    buff: '#ffd24a',
    miss: '#8c939c',
  },
} as const;
