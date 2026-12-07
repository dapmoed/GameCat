/**
 * Комнаты на пиксельной сетке: пол, мебель, декор.
 *
 * Планировка взята из `src/config/rooms.ts` — те же прямоугольники мебели в
 * логических координатах, поэтому спрайты и фон садятся на те же места, что и
 * в нынешней игре. Пол рисуется тайлами, а не заливкой: стыки тайлов
 * проверяются раскладкой 3×3.
 */
import { px } from './sprites.mjs';
import { ellipse, rect, poly, paint, fillEllipse, fillRect, thickLine } from './draw-pixel.mjs';

/** Логические прямоугольники мебели по комнатам: из конфигурации игры. */
export const FURNITURE = {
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
export const FLOOR_PATTERN = {
  kitchen: { kind: 'checker', tile: 45 },
  pantry: { kind: 'plain', tile: 0 },
  attic: { kind: 'boards', tile: 46 },
};

/**
 * Рисует пол комнаты.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {string} room комната
 * @param {number} w ширина поля в логических пикселях
 * @param {number} h высота поля в логических пикселях
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} pal цвета комнаты
 */
export function drawFloor(canvas, room, w, h, S, pal) {
  const pattern = FLOOR_PATTERN[room];

  if (pattern.kind === 'checker') {
    const tile = px(pattern.tile, S);
    const cols = Math.ceil(w / S / tile);
    const rows = Math.ceil(h / S / tile);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const color = (i + j) % 2 === 0 ? pal.floor : pal.floorAlt;
        fillRect(canvas, i * tile, j * tile, tile, tile, color);
      }
    }
    // Сетка швов: одна линия по краю тайла, не полная рамка.
    for (let j = 0; j <= rows; j++) {
      fillRect(canvas, 0, j * tile, cols * tile, 1, pal.grout);
    }
    for (let i = 0; i <= cols; i++) {
      fillRect(canvas, i * tile, 0, 1, rows * tile, pal.grout);
    }
  }

  if (pattern.kind === 'plain') {
    fillRect(canvas, 0, 0, Math.ceil(w / S), Math.ceil(h / S), pal.floor);
    // Мягкие пятна бетона, чтобы фон не был мёртвой заливкой.
    for (let j = 0; j < 14; j++) {
      for (let i = 0; i < 9; i++) {
        const x = ((i * 37 + j * 13) % 100) / 100;
        const y = ((j * 29 + i * 11) % 100) / 100;
        fillEllipse(
          canvas,
          Math.round(x * (w / S)),
          Math.round(y * (h / S)),
          px(14 + ((i * 7 + j * 5) % 22), S),
          px(9 + ((i * 3 + j * 9) % 14), S),
          pal.floorAlt,
        );
      }
    }
  }

  if (pattern.kind === 'boards') {
    const board = px(pattern.tile, S);
    const rows = Math.ceil(h / S / board);
    for (let j = 0; j < rows; j++) {
      fillRect(canvas, 0, j * board, Math.ceil(w / S), board, j % 2 === 0 ? pal.floor : pal.floorAlt);
      fillRect(canvas, 0, j * board, Math.ceil(w / S), 1, pal.grout);
      // Стык досок со сдвигом.
      const offset = (j % 2) * Math.round(board * 1.5);
      for (let i = 0; i < 3; i++) {
        fillRect(canvas, offset + i * Math.round(board * 3), j * board, 1, board, pal.grout);
      }
    }
  }
}

/**
 * Рисует мебель комнаты: тумбы, полки, холодильник.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {string} room комната
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} pal цвета комнаты
 */
export function drawFurniture(canvas, room, S, pal) {
  for (const rect of FURNITURE[room]) {
    const x = px(rect.x, S);
    const y = px(rect.y, S);
    const w = px(rect.w, S);
    const h = px(rect.h, S);

    fillRect(canvas, x, y, w, h, pal.furniture);
    // Тень-подложка снизу и край освещённого верха.
    fillRect(canvas, x, y + h - 1, w, 1, pal.furnitureShade);
    fillRect(canvas, x, y, w, 1, pal.furnitureLight);
    fillRect(canvas, x, y, 1, h, pal.furnitureLight);
    fillRect(canvas, x + w - 1, y, 1, h, pal.furnitureShade);
  }

  if (room === 'kitchen') drawKitchenDetails(canvas, S, pal);
  if (room === 'pantry') drawPantryDetails(canvas, S, pal);
  if (room === 'attic') drawAtticDetails(canvas, S, pal);
}

/** Кухня: раковина, плита, полка с банками, холодильник. */
function drawKitchenDetails(canvas, S, pal) {
  // Тумба с раковиной: слева тёмная раковина, справа полка с банками.
  fillRect(canvas, px(-14, S), px(4, S), px(96, S), px(52, S), pal.metal);
  fillRect(canvas, px(-4, S), px(14, S), px(76, S), px(32, S), pal.furnitureShade);
  thickLine(canvas, px(20, S), px(-4, S), px(20, S), px(12, S), Math.max(1, px(4, S)), pal.metal);

  // Полка с банками справа сверху.
  for (let i = 0; i < 4; i++) {
    const bx = px(392 + i * 42, S);
    fillRect(canvas, bx, px(8, S), px(22, S), px(30, S), i % 2 === 0 ? pal.appliance : pal.applianceShade);
    fillRect(canvas, bx + px(4, S), px(2, S), px(14, S), px(7, S), pal.furnitureShade);
  }

  // Плита справа: две конфорки.
  fillRect(canvas, px(470, S), px(262, S), px(84, S), px(132, S), pal.appliance);
  fillRect(canvas, px(486, S), px(280, S), px(20, S), px(20, S), pal.furnitureShade);
  fillRect(canvas, px(520, S), px(280, S), px(20, S), px(20, S), pal.furnitureShade);
  fillRect(canvas, px(486, S), px(320, S), px(20, S), px(20, S), pal.furnitureShade);
  fillRect(canvas, px(520, S), px(320, S), px(20, S), px(20, S), pal.furnitureShade);

  // Холодильник слева снизу.
  fillRect(canvas, px(-16, S), px(800, S), px(96, S), px(170, S), pal.appliance);
  fillRect(canvas, px(-16, S), px(870, S), px(96, S), px(2, S), pal.applianceShade);
  fillRect(canvas, px(66, S), px(830, S), px(4, S), px(40, S), pal.furnitureShade);
}

/** Кладовая: полка с банками, ящики, бочка. */
function drawPantryDetails(canvas, S, pal) {
  for (let i = 0; i < 7; i++) {
    const bx = px(20 + i * 80, S);
    fillRect(canvas, bx, px(4, S), px(44, S), px(44, S), i % 2 === 0 ? pal.appliance : pal.applianceShade);
    fillRect(canvas, bx + px(10, S), px(0, S), px(24, S), px(6, S), pal.furnitureShade);
  }
  fillRect(canvas, px(-10, S), px(820, S), px(96, S), px(130, S), pal.furniture);
  fillRect(canvas, px(480, S), px(586, S), px(68, S), px(68, S), pal.furnitureShade);
  fillRect(canvas, px(488, S), px(594, S), px(52, S), px(52, S), pal.furnitureLight);
}

/** Чердак: сундук, коробки, стопка досок. */
function drawAtticDetails(canvas, S, pal) {
  fillRect(canvas, px(-10, S), px(-8, S), px(160, S), px(76, S), pal.furniture);
  fillRect(canvas, px(-10, S), px(20, S), px(160, S), px(2, S), pal.furnitureShade);
  fillRect(canvas, px(60, S), px(-8, S), px(8, S), px(76, S), pal.furnitureShade);

  for (let i = 0; i < 3; i++) {
    fillRect(
      canvas,
      px(436 + (i % 2) * 22, S),
      px(-6 + i * 34, S),
      px(100 - (i % 2) * 20, S),
      px(30, S),
      i % 2 === 0 ? pal.furniture : pal.furnitureLight,
    );
  }

  for (let i = 0; i < 4; i++) {
    fillRect(canvas, px(-4, S), px(898 + i * 8, S), px(118, S), px(6, S), pal.furnitureShade);
  }
}

/**
 * Рисует декоративные детали: тени у мебели, пятна, крошки.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {string} room комната
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} pal цвета комнаты
 */
export function drawDecor(canvas, room, S, pal) {
  // Мягкая тень вдоль краёв комнаты: фон остаётся спокойным по контрасту.
  const w = Math.ceil(540 / S);
  const h = Math.ceil(960 / S);
  const depth = 3;

  for (let i = 0; i < depth; i++) {
    // Тень слабее у края поля: чем дальше от края, тем прозрачнее.
    const alpha = 0.22 * (1 - i / depth);
    for (let x = 0; x < w; x++) {
      blend(canvas, x, i, pal.shadow, alpha);
      blend(canvas, x, h - 1 - i, pal.shadow, alpha);
    }
    for (let y = 0; y < h; y++) {
      blend(canvas, i, y, pal.shadow, alpha);
      blend(canvas, w - 1 - i, y, pal.shadow, alpha);
    }
  }
}

/**
 * Смешивает цвет с пикселем холста, сохраняя прозрачность фона.
 *
 * @param {import('../tools/canvas.mjs').PixelCanvas} canvas холст
 * @param {number} x координата X
 * @param {number} y координата Y
 * @param {number[]} color цвет
 * @param {number} alpha доля цвета, 0..1
 */
function blend(canvas, x, y, color, alpha) {
  const base = canvas.get(x, y);
  if (!base) return;
  const out = [
    Math.round(base[0] * (1 - alpha) + color[0] * alpha),
    Math.round(base[1] * (1 - alpha) + color[1] * alpha),
    Math.round(base[2] * (1 - alpha) + color[2] * alpha),
    base[3],
  ];
  canvas.set(x, y, out);
}
