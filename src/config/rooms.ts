/** Комнаты и их порядок. Раздел дизайна 6.5. */
export type RoomId = 'kitchen' | 'pantry' | 'attic';

export const ROOM_IDS: readonly RoomId[] = ['kitchen', 'pantry', 'attic'];

export const ROOM_NAMES: Record<RoomId, string> = {
  kitchen: 'Кухня',
  pantry: 'Кладовая',
  attic: 'Чердак',
};

/** Прямоугольник мебели в логических координатах стандартного экрана 540×960. */
export interface FurnitureRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Мебель комнат: её занимает пол, и на этом месте не может лежать предмет.
 * Числа — в логических координатах стандартного экрана 540×960; при другом
 * размере комнаты они масштабируются пропорционально.
 */
export const FURNITURE: Record<RoomId, readonly FurnitureRect[]> = {
  // Кухня: тумба с раковиной, полка с банками, плита, холодильник.
  kitchen: [
    { x: -24, y: -34, w: 330, h: 112 },
    { x: 374, y: -18, w: 182, h: 58 },
    { x: 462, y: 250, w: 100, h: 156 },
    { x: -20, y: 790, w: 110, h: 190 },
  ],
  // Кладовая: полка под верхним краем, ящики, бочка.
  pantry: [
    { x: -20, y: -20, w: 580, h: 86 },
    { x: -16, y: 810, w: 112, h: 150 },
    { x: 468, y: 574, w: 92, h: 92 },
  ],
  // Чердак: сундук, коробки у правого края, стопка досок.
  attic: [
    { x: -18, y: -18, w: 176, h: 96 },
    { x: 424, y: -16, w: 132, h: 74 },
    { x: 444, y: 58, w: 112, h: 66 },
    { x: -12, y: 894, w: 136, h: 39 },
  ],
};

/** Узор пола комнаты: вид и шаг. */
export interface FloorPattern {
  /** Вид узора. */
  kind: 'checker' | 'plain' | 'boards';
  /** Шаг узора, px. */
  tile: number;
}

/** Узор пола по комнатам. Дизайн 6.5: кухня — плитка, кладовая — бетон, чердак — доски. */
export const FLOOR_PATTERN: Record<RoomId, FloorPattern> = {
  kitchen: { kind: 'checker', tile: 45 },
  pantry: { kind: 'plain', tile: 0 },
  attic: { kind: 'boards', tile: 46 },
};
