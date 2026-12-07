/**
 * Комнаты на пиксельной сетке: пол, мебель, декор.
 *
 * Планировка взята из `src/config/rooms.ts` — те же прямоугольники мебели в
 * логических координатах. Поэтому спрайты и фон садятся на те же места, что и
 * в нынешней игре, и правила совпадения предметов с мебелью не меняются.
 */
import { PixelCanvas, scaleTo } from './pixel';
import type { Rgba } from './pixel';
import { px } from './palette';
import { PALETTE } from '../config/palette';

/** Комната. */
export type RoomId = 'kitchen' | 'pantry' | 'attic';

/** Все комнаты. */
export const ROOM_IDS: readonly RoomId[] = ['kitchen', 'pantry', 'attic'];

/** Прямоугольник мебели в логических координатах. */
export interface FurnitureRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Мебель комнат: из конфигурации игры. */
export const FURNITURE: Record<RoomId, readonly FurnitureRect[]> = {
  kitchen: [
    { x: -24, y: -34, w: 330, h: 112 },
    { x: 374, y: -18, w: 182, h: 58 },
    { x: 462, y: 250, w: 100, h: 156 },
    { x: -20, y: 790, w: 110, h: 190 },
  ],
  pantry: [
    { x: -20, y: -20, w: 580, h: 86 },
    { x: -16, y: 810, w: 112, h: 150 },
    { x: 468, y: 574, w: 92, h: 92 },
  ],
  attic: [
    { x: -18, y: -18, w: 176, h: 96 },
    { x: 424, y: -16, w: 132, h: 74 },
    { x: 444, y: 58, w: 112, h: 66 },
    { x: -12, y: 894, w: 136, h: 39 },
  ],
};

/** Узор пола: вид и шаг в логических пикселях. */
export const FLOOR_PATTERN: Record<RoomId, { kind: 'checker' | 'plain' | 'boards'; tile: number }> = {
  kitchen: { kind: 'checker', tile: 45 },
  pantry: { kind: 'plain', tile: 0 },
  attic: { kind: 'boards', tile: 46 },
};

/** Размер игрового поля в пикселях сетки. */
export const FIELD = { width: 270, height: 480 } as const;

/**
 * Пространства шума: по одному на элемент рисунка. Разные пространства дают
 * разные числа при одинаковом индексе, поэтому элементы рисунка не зависят
 * друг от друга.
 */
export const NOISE_SCOPES = [
  'concretePatch',
  'concreteCrack',
  'boardTone',
  'boardJoint',
  'boardGrain',
  'kitchenStain',
  'kitchenCrumbs',
  'pantryPebble',
  'pantryDust',
  'atticStain',
  'atticDust',
  'decoyPlace',
] as const;

/** Пространство шума. */
export type NoiseScope = (typeof NOISE_SCOPES)[number];

/**
 * Псевдослучайное число от 0 до 1 по пространству и индексу. Детерминированное:
 * узор пола не должен дрожать от кадра к кадру.
 *
 * @param scope пространство шума
 * @param index индекс числа
 */
export function roomNoise(scope: NoiseScope, index: number): number {
  let h = 2166136261;
  for (let i = 0; i < scope.length; i++) {
    h ^= scope.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = (h ^ Math.imul(index + 1, 0x9e3779b9)) | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** '#rrggbb' → [r, g, b, 255]. */
function toRgba(hex: string): Rgba {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
    255,
  ];
}

/**
 * Фон комнаты: пол.
 *
 * @param room комната
 */
export function floorSprite(room: RoomId): PixelCanvas {
  const palette = PALETTE.rooms[room];
  const canvas = new PixelCanvas(FIELD.width, FIELD.height);
  const floor = toRgba(palette.floor);
  const floorAlt = toRgba(palette.floorAlt);
  const grout = toRgba(palette.grout);
  const pattern = FLOOR_PATTERN[room];

  if (pattern.kind === 'checker') {
    // Плитка: шаг 45 логических px = 22 пикселя сетки.
    const tile = px(pattern.tile);
    for (let j = 0; j * tile < FIELD.height; j++) {
      for (let i = 0; i * tile < FIELD.width; i++) {
        const color = (i + j) % 2 === 0 ? floor : floorAlt;
        canvas.rect(i * tile, j * tile, tile, tile, color);
      }
    }
    // Шов: одна линия по краю тайла, не полная рамка.
    for (let j = 0; j * tile <= FIELD.height; j++) {
      canvas.rect(0, j * tile, FIELD.width, 1, grout);
    }
    for (let i = 0; i * tile <= FIELD.width; i++) {
      canvas.rect(i * tile, 0, 1, FIELD.height, grout);
    }
  }

  if (pattern.kind === 'plain') {
    // Бетон: ровная заливка плюс мягкие пятна, чтобы фон не был мёртвым.
    canvas.rect(0, 0, FIELD.width, FIELD.height, floor);
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 11; i++) {
        const x = ((i * 37 + j * 13) % 100) / 100;
        const y = ((j * 29 + i * 11) % 100) / 100;
        canvas.ellipse(
          Math.round(x * FIELD.width),
          Math.round(y * FIELD.height),
          px(14 + ((i * 7 + j * 5) % 22)),
          px(9 + ((i * 3 + j * 9) % 14)),
          floorAlt,
        );
      }
    }
  }

  if (pattern.kind === 'boards') {
    // Доски: горизонтальные, со сдвигом стыков через ряд.
    const board = px(pattern.tile);
    for (let j = 0; j * board < FIELD.height; j++) {
      canvas.rect(0, j * board, FIELD.width, board, j % 2 === 0 ? floor : floorAlt);
      canvas.rect(0, j * board, FIELD.width, 1, grout);
      const offset = (j % 2) * Math.round(board * 1.5);
      for (let i = 0; i < 4; i++) {
        canvas.rect(offset + i * Math.round(board * 3), j * board, 1, board, grout);
      }
    }
  }

  return canvas;
}

/**
 * Слой мебели: прозрачный холст, мебель на своих местах.
 *
 * Слой отдельный от фона, чтобы его можно было двигать и менять, не трогая
 * пол.
 *
 * @param room комната
 */
export function furnitureSprite(room: RoomId): PixelCanvas {
  const palette = PALETTE.rooms[room];
  const canvas = new PixelCanvas(FIELD.width, FIELD.height);
  const furniture = toRgba(palette.furniture);
  const shade = toRgba(palette.furnitureShade);
  const light = toRgba(palette.furnitureLight);
  const metal = toRgba(palette.metal);
  const appliance = toRgba(palette.appliance);
  const applianceShade = toRgba(palette.applianceShade);

  for (const rect of FURNITURE[room]) {
    const x = px(rect.x);
    const y = px(rect.y);
    const w = px(rect.w);
    const h = px(rect.h);
    canvas.rect(x, y, w, h, furniture);
    canvas.rect(x, y, w, 1, light);
    canvas.rect(x, y, 1, h, light);
    canvas.rect(x, y + h - 1, w, 1, shade);
    canvas.rect(x + w - 1, y, 1, h, shade);
  }

  if (room === 'kitchen') drawKitchen(canvas, metal, shade, appliance, applianceShade, light);
  if (room === 'pantry') drawPantry(canvas, metal, shade, appliance, applianceShade, light);
  if (room === 'attic') drawAttic(canvas, shade, light, furniture);

  return canvas;
}

/** Кухня: раковина, полка с банками, плита, холодильник. */
function drawKitchen(
  canvas: PixelCanvas,
  metal: Rgba,
  shade: Rgba,
  appliance: Rgba,
  applianceShade: Rgba,
  light: Rgba,
): void {
  // Тумба с раковиной: слева чаша, кран над ней.
  canvas.rect(px(-14), px(4), px(96), px(52), metal);
  canvas.rect(px(-4), px(14), px(76), px(32), shade);
  canvas.rect(px(18), px(-6), px(4), px(20), metal);
  canvas.rect(px(14), px(-8), px(12), px(4), applianceShade);

  // Полка с банками справа сверху.
  for (let i = 0; i < 4; i++) {
    const bx = px(392 + i * 42);
    canvas.rect(bx, px(8), px(22), px(30), i % 2 === 0 ? appliance : applianceShade);
    canvas.rect(bx + px(4), px(2), px(14), px(7), shade);
  }

  // Плита справа: четыре конфорки.
  canvas.rect(px(470), px(262), px(84), px(132), appliance);
  for (const [ox, oy] of [
    [486, 280],
    [520, 280],
    [486, 320],
    [520, 320],
  ]) {
    canvas.rect(px(ox), px(oy), px(20), px(20), shade);
  }

  // Холодильник слева снизу: дверца и ручка.
  canvas.rect(px(-16), px(800), px(96), px(170), appliance);
  canvas.rect(px(-16), px(870), px(96), px(2), applianceShade);
  canvas.rect(px(66), px(830), px(4), px(40), shade);
  canvas.rect(px(-16), px(800), px(96), px(3), light);
}

/** Кладовая: полка с банками, ящики, бочка. */
function drawPantry(
  canvas: PixelCanvas,
  metal: Rgba,
  shade: Rgba,
  appliance: Rgba,
  applianceShade: Rgba,
  light: Rgba,
): void {
  for (let i = 0; i < 7; i++) {
    const bx = px(20 + i * 80);
    canvas.rect(bx, px(4), px(44), px(44), i % 2 === 0 ? appliance : applianceShade);
    canvas.rect(bx + px(10), px(0), px(24), px(6), shade);
  }
  // Ящики слева снизу.
  canvas.rect(px(-10), px(820), px(96), px(130), shade);
  for (let i = 0; i < 3; i++) {
    canvas.rect(px(-6), px(828 + i * 40), px(88), px(32), light);
    canvas.rect(px(30), px(838 + i * 40), px(16), px(8), metal);
  }
  // Бочка справа снизу.
  canvas.rect(px(480), px(586), px(68), px(68), shade);
  canvas.rect(px(488), px(594), px(52), px(52), light);
  canvas.rect(px(488), px(594), px(52), px(2), metal);
}

/** Чердак: сундук, коробки, стопка досок. */
function drawAttic(canvas: PixelCanvas, shade: Rgba, light: Rgba, furniture: Rgba): void {
  // Сундук слева сверху.
  canvas.rect(px(-10), px(-8), px(160), px(76), furniture);
  canvas.rect(px(-10), px(20), px(160), px(2), shade);
  canvas.rect(px(60), px(-8), px(8), px(76), shade);
  canvas.rect(px(20), px(20), px(16), px(10), light);

  // Коробки у правого края.
  for (let i = 0; i < 3; i++) {
    const bx = px(436 + (i % 2) * 22);
    const by = px(-6 + i * 34);
    canvas.rect(bx, by, px(100 - (i % 2) * 20), px(30), i % 2 === 0 ? furniture : light);
    canvas.rect(bx, by + px(26), px(100 - (i % 2) * 20), px(2), shade);
  }

  // Доски вдоль нижнего края.
  for (let i = 0; i < 4; i++) {
    canvas.rect(px(-4), px(898 + i * 8), px(118), px(6), shade);
  }
}

/**
 * Слой декора: тени по краям комнаты, чтобы фон оставался спокойным.
 *
 * @param room комната
 */
export function decorSprite(room: RoomId): PixelCanvas {
  const palette = PALETTE.rooms[room];
  const canvas = new PixelCanvas(FIELD.width, FIELD.height);
  const shadow = toRgba(palette.shadow);
  const depth = 3;

  // Слой тени: он ложится поверх пола и мебели, поэтому тень здесь
  // полупрозрачная, а не залитая цветом.
  for (let i = 0; i < depth; i++) {
    const alpha = Math.round(0.24 * (1 - i / depth) * 255);
    const color: Rgba = [shadow[0], shadow[1], shadow[2], alpha];
    for (let x = 0; x < FIELD.width; x++) {
      canvas.set(x, i, color);
      canvas.set(x, FIELD.height - 1 - i, color);
    }
    for (let y = 0; y < FIELD.height; y++) {
      canvas.set(i, y, color);
      canvas.set(FIELD.width - 1 - i, y, color);
    }
  }

  return canvas;
}

/**
 * Вся комната одним холстом: пол, мебель, декор.
 *
 * Слои собираются в один буфер, чтобы игре не приходилось каждый кадр
 * обходить 130 тысяч пикселей. Готовый холст кэшируется вызывающим кодом.
 *
 * @param room комната
 * @param width ширина в пикселях сетки
 * @param height высота в пикселях сетки
 */
export function roomSprite(room: RoomId, width: number, height: number): PixelCanvas {
  const canvas = new PixelCanvas(width, height);
  canvas.drawOver(scaleTo(floorSprite(room), width, height));
  canvas.drawOver(scaleTo(furnitureSprite(room), width, height));
  canvas.drawOver(scaleTo(decorSprite(room), width, height));
  return canvas;
}
