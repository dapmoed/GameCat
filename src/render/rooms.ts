/**
 * Комнаты и обманки: фон комнаты и детали пола. Раздел дизайна 6.4, 6.5.
 *
 * Комната рисуется сверху: пол во весь экран, обстановка — по краям, у самой
 * кромки. Середина остаётся свободной: там сидит кот, по полу ползут враги и
 * лежат скрытые предметы.
 *
 * Обманки лежат рядом со скрытыми предметами и нарисованы цветами пола,
 * поэтому настоящий предмет среди них теряется. У каждой комнаты свои три
 * вида обманок (дизайн 6.4): кухня — пятна на плитке, крошки, тени;
 * кладовая — трещины, камешки, пыль; чердак — сучки, пятна, пыль.
 *
 * Узор пола не дрожет: числа берутся из детерминированного шума. У каждого
 * элемента рисунка своё пространство шума, поэтому элементы не зависят друг
 * от друга — трещина не может выйти ровно из центра бетонного пятна.
 *
 * Как и спрайты кота и врагов, модуль не вызывает `save`, `restore`,
 * `translate`, `rotate` и `scale`: положение и поворот делает вызывающий код.
 * Оба входа — `drawRoom` и `drawDecoy` — задают одинаковое состояние контекста
 * (`lineCap = 'round'`, `lineJoin = 'round'`), и внутренние рисователи `lineCap`
 * и `lineJoin` не меняют.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля. Поэтому полупрозрачная комната остаётся полупрозрачной.
 */
import type { DrawCtx } from './draw';
import { TAU } from './draw';
import type { RoomId } from '../config/rooms';
import type { FurnitureRect } from '../config/rooms';
import { FURNITURE as ROOM_FURNITURE, FLOOR_PATTERN } from '../config/rooms';
import { SCREEN } from '../config/screen';
import type { RoomPalette } from '../config/palette';
import { PALETTE } from '../config/palette';

/** Полуразмер области, в которую помещается любая обманка, px. */
export const DECOY_BOX = 20;

/** Сколько видов обманок в комнате. Дизайн 6.4. */
export const DECOY_VARIANTS: Record<RoomId, number> = {
  kitchen: 3,
  pantry: 3,
  attic: 3,
};

/** Сторона плитки кухни, px. */
const TILE = FLOOR_PATTERN.kitchen.tile;

/** Ширина доски пола чердака, px. */
const BOARD = FLOOR_PATTERN.attic.tile;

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
] as const;

/** Пространство шума. */
export type NoiseScope = (typeof NOISE_SCOPES)[number];

/** Точка в локальных координатах. */
interface Point {
  x: number;
  y: number;
}

/**
 * Псевдослучайное число от 0 до 1 по пространству и индексу. Детерминированное:
 * узор пола не должен дрожать от кадра к кадру.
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

/** Заливает прямоугольник цветом. */
function fillRect(
  ctx: DrawCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Заливает многоугольник цветом. */
function fillPolygon(ctx: DrawCtx, pts: readonly Point[], color: string): void {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Обводит ломаную линию цветом. */
function strokePolyline(
  ctx: DrawCtx,
  pts: readonly Point[],
  color: string,
  width: number,
): void {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Заливает круг цветом. */
function fillCircle(ctx: DrawCtx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Пол кухни: клетчатая плитка со швами.
 */
function drawTileFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number): void {
  fillRect(ctx, 0, 0, w, h, pal.floor);
  const cols = Math.ceil(w / TILE);
  const rows = Math.ceil(h / TILE);
  ctx.fillStyle = pal.floorAlt;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if ((i + j) % 2 === 0) continue;
      ctx.fillRect(i * TILE, j * TILE, TILE, TILE);
    }
  }
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1;
  ctx.globalAlpha = base * 0.5;
  ctx.beginPath();
  for (let i = 1; i < cols; i++) {
    ctx.moveTo(i * TILE, 0);
    ctx.lineTo(i * TILE, h);
  }
  for (let j = 1; j < rows; j++) {
    ctx.moveTo(0, j * TILE);
    ctx.lineTo(w, j * TILE);
  }
  ctx.stroke();
  ctx.globalAlpha = base;
}

/**
 * Пол кладовой: бетон с пятнами и трещинами. Пятна не заходят в середину
 * комнаты — там стоит кот. Радиус пятна учитывается, поэтому под защищённую
 * зону не залезает и большое пятно.
 */
function drawConcreteFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number): void {
  fillRect(ctx, 0, 0, w, h, pal.floor);

  const cx = w / 2;
  const cy = h / 2;
  // Защищённая зона выводится от размера комнаты: кот в центре, вокруг него
  // пол должен остаться читаемым.
  const keepX = w * 0.16;
  const keepY = h * 0.12;
  ctx.fillStyle = pal.floorAlt;
  ctx.globalAlpha = base * 0.6;
  for (let k = 0; k < 12; k++) {
    const x = roomNoise('concretePatch', k * 6 + 0) * w;
    const y = roomNoise('concretePatch', k * 6 + 1) * h;
    const r = 26 + roomNoise('concretePatch', k * 6 + 2) * 46;
    // Пятно считается по всему размаху, а не по центру.
    const reach = r * 1.12;
    if (Math.abs(x - cx) < keepX + reach && Math.abs(y - cy) < keepY + reach) continue;
    const pts: Point[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const rr = r * (0.62 + roomNoise('concretePatch', 500 + k * 8 + i) * 0.5);
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    fillPolygon(ctx, pts, pal.floorAlt);
  }
  ctx.globalAlpha = base;

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = base * 0.55;
  for (let k = 0; k < 6; k++) {
    let x = roomNoise('concreteCrack', k * 6 + 0) * w;
    let y = roomNoise('concreteCrack', k * 6 + 1) * h;
    let a = roomNoise('concreteCrack', k * 6 + 2) * TAU;
    const pts: Point[] = [{ x, y }];
    for (let i = 0; i < 4; i++) {
      a += (roomNoise('concreteCrack', 200 + k * 8 + i) - 0.5) * 1.2;
      const step = 40 + roomNoise('concreteCrack', 300 + k * 8 + i) * 46;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      pts.push({ x, y });
    }
    strokePolyline(ctx, pts, pal.line, 2);
    // Ответвление от трещины.
    strokePolyline(
      ctx,
      [pts[1], { x: pts[1].x + 18, y: pts[1].y + 22 }],
      pal.line,
      1.5,
    );
  }
  ctx.globalAlpha = base;
}

/**
 * Пол чердака: длинные доски одинаковой ширины. Торцевые стыки редкие и
 * нерегулярные, рядом не стоят в одну линию — иначе пол читается как
 * кирпичная кладка.
 */
function drawBoardFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number): void {
  fillRect(ctx, 0, 0, w, h, pal.floor);
  const rows = Math.ceil(h / BOARD);

  // Тон досок: местами доска темнее соседней, без правильного чередования.
  ctx.globalAlpha = base * 0.5;
  for (let j = 0; j < rows; j++) {
    if (roomNoise('boardTone', j) >= 0.45) continue;
    fillRect(ctx, 0, j * BOARD, w, BOARD, pal.floorAlt);
  }
  ctx.globalAlpha = base;

  // Швы между досками: доска идёт во всю ширину.
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = base * 0.5;
  ctx.beginPath();
  for (let j = 1; j < rows; j++) {
    ctx.moveTo(0, j * BOARD);
    ctx.lineTo(w, j * BOARD);
  }
  ctx.stroke();

  // Торцевые стыки: их мало, и они не выровнены в столбцы.
  ctx.globalAlpha = base * 0.4;
  ctx.beginPath();
  let prevRow: number[] = [];
  for (let j = 0; j < rows; j++) {
    const count = roomNoise('boardJoint', j) < 0.45 ? 0 : 1;
    const row: number[] = [];
    for (let s = 0; s < count; s++) {
      let x = roomNoise('boardJoint', 100 + j * 3 + s) * w;
      // Стык не встаёт в одну линию со стыком соседней доски.
      for (let attempt = 0; attempt < 6; attempt++) {
        if (prevRow.every((p) => Math.abs(p - x) > 140)) break;
        x = roomNoise('boardJoint', 1000 + j * 12 + s * 4 + attempt) * w;
      }
      row.push(x);
      ctx.moveTo(x, j * BOARD);
      ctx.lineTo(x, (j + 1) * BOARD);
    }
    prevRow = row;
  }
  ctx.stroke();
  ctx.globalAlpha = base;

  // Волокна вдоль досок.
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1;
  ctx.globalAlpha = base * 0.3;
  for (let k = 0; k < 30; k++) {
    const x = roomNoise('boardGrain', k * 3 + 0) * w;
    const y = Math.floor(roomNoise('boardGrain', k * 3 + 1) * rows) * BOARD + BOARD * 0.5;
    const len = 60 + roomNoise('boardGrain', k * 3 + 2) * 170;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = base;
}

/**
 * Кухня: тумба с раковиной и полка с банками вдоль верхнего края, плита у
 * правого края и холодильник в левом нижнем углу. Всё срезано краем экрана —
 * так видно, что мебель стоит у стен.
 *
 * Прямоугольники мебели лежат в `src/config/rooms.ts`: ядру нужно знать, где
 * пол свободен. Здесь они переводятся в размер комнаты.
 */
function drawKitchenFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number): void {
  const [counter, shelf, stove, fridge] = ROOM_FURNITURE.kitchen.map((rect) => scaled(rect, w, h));

  // Тумба вдоль верхнего края.
  fillRect(ctx, counter.x, counter.y, counter.w, counter.h, pal.wall);
  fillRect(ctx, counter.x, counter.y + counter.h - 8, counter.w, 8, pal.line);
  // Мойка.
  fillRect(ctx, pxX(44, w), pxY(18, h), pxX(80, w), pxY(40, h), pal.floorAlt);
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pxX(44, w), pxY(18, h), pxX(80, w), pxY(40, h), 5);
  ctx.stroke();
  strokePolyline(
    ctx,
    [
      { x: pxX(84, w), y: pxY(4, h) },
      { x: pxX(84, w), y: pxY(16, h) },
    ],
    pal.line,
    3,
  );

  // Полка с банками у правого верхнего угла.
  fillRect(ctx, shelf.x, shelf.y, shelf.w, shelf.h, pal.wall);
  fillRect(ctx, shelf.x, shelf.y + shelf.h - 6, shelf.w, 6, pal.line);
  fillRect(ctx, pxX(400, w), pxY(2, h), pxX(26, w), pxY(36, h), pal.floorAlt);
  fillRect(ctx, pxX(444, w), pxY(6, h), pxX(22, w), pxY(32, h), pal.floorAlt);

  // Плита у правого края.
  fillRect(ctx, stove.x, stove.y, stove.w, stove.h, pal.wall);
  ctx.globalAlpha = base * 0.75;
  fillCircle(ctx, pxX(496, w), pxY(296, h), pxX(16, w), pal.line);
  fillCircle(ctx, pxX(496, w), pxY(358, h), pxX(16, w), pal.line);
  ctx.globalAlpha = base;
  strokePolyline(
    ctx,
    [
      { x: stove.x, y: pxY(330, h) },
      { x: stove.x + stove.w, y: pxY(330, h) },
    ],
    pal.line,
    3,
  );

  // Холодильник в левом нижнем углу.
  fillRect(ctx, fridge.x, fridge.y, fridge.w, fridge.h, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: pxX(74, w), y: pxY(812, h) },
      { x: pxX(74, w), y: pxY(852, h) },
    ],
    pal.line,
    4,
  );
}

/**
 * Кладовая: полка с банками под верхним краем, ящики в левом нижнем углу и
 * бочка у правого края.
 */
function drawPantryFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number): void {
  const [shelf, crates, barrel] = ROOM_FURNITURE.pantry.map((rect) => scaled(rect, w, h));

  // Полка под верхним краем.
  fillRect(ctx, shelf.x, shelf.y, shelf.w, shelf.h, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: 0, y: pxY(66, h) },
      { x: w, y: pxY(66, h) },
    ],
    pal.line,
    3,
  );
  // Банки на полке.
  for (let k = 0; k < 5; k++) {
    const x = pxX(30 + k * 96, w);
    fillRect(ctx, x, pxY(12, h), pxX(36, w), pxY(44, h), pal.line);
    fillRect(ctx, x + pxX(5, w), pxY(4, h), pxX(26, w), pxY(10, h), pal.floorAlt);
  }

  // Ящики в левом нижнем углу.
  fillRect(ctx, crates.x, crates.y, crates.w, crates.h, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: 0, y: pxY(884, h) },
      { x: pxX(96, w), y: pxY(884, h) },
    ],
    pal.line,
    3,
  );

  // Бочка у правого края.
  const cx = barrel.x + barrel.w / 2;
  const cy = barrel.y + barrel.h / 2;
  const r = barrel.w / 2;
  fillCircle(ctx, cx, cy, r, pal.wall);
  ctx.fillStyle = pal.floorAlt;
  ctx.beginPath();
  ctx.ellipse(cx, cy, (r / 46) * 30, (r / 46) * 30, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 3;
  ctx.globalAlpha = base * 0.8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -0.6, 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI - 0.6, Math.PI + 0.6);
  ctx.stroke();
  ctx.globalAlpha = base;
}

/**
 * Чердак: сундук в левом верхнем углу, коробки у правого края и стопка досок
 * в левом нижнем углу.
 */
function drawAtticFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  const [chest, boxesTop, boxesSide, planks] = ROOM_FURNITURE.attic.map((rect) => scaled(rect, w, h));

  // Сундук в левом верхнем углу.
  fillRect(ctx, chest.x, chest.y, chest.w, chest.h, pal.wall);
  fillRect(ctx, chest.x, chest.y, chest.w, 12, pal.line);
  fillRect(ctx, pxX(60, w), pxY(32, h), pxX(24, w), pxY(20, h), pal.line);

  // Коробки у правого края.
  fillRect(ctx, boxesTop.x, boxesTop.y, boxesTop.w, boxesTop.h, pal.wall);
  fillRect(ctx, boxesSide.x, boxesSide.y, boxesSide.w, boxesSide.h, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: boxesTop.x, y: pxY(22, h) },
      { x: w, y: pxY(22, h) },
    ],
    pal.line,
    3,
  );

  // Доски в левом нижнем углу: стопка лежит на прямоугольнике из конфига.
  for (let k = 0; k < 4; k++) {
    fillRect(
      ctx,
      planks.x + pxX(5 * k, w),
      planks.y + pxY(30 - 10 * k, h),
      planks.w - pxX(6 + 9 * k, w),
      pxY(9, h),
      pal.wall,
    );
  }
}

/** Прямоугольник мебели, переведённый в размер комнаты. */
function scaled(rect: FurnitureRect, w: number, h: number): FurnitureRect {
  return {
    x: (rect.x * w) / SCREEN.width,
    y: (rect.y * h) / SCREEN.height,
    w: (rect.w * w) / SCREEN.width,
    h: (rect.h * h) / SCREEN.height,
  };
}

/** Точка стандартного экрана по горизонтали. */
function pxX(value: number, w: number): number {
  return (value * w) / SCREEN.width;
}

/** Точка стандартного экрана по вертикали. */
function pxY(value: number, h: number): number {
  return (value * h) / SCREEN.height;
}

/**
 * Рисовалка части комнаты: пола или обстановки. `base` — альфа вызывающего
 * кода: все альфы рисовалки считаются от неё.
 */
type RoomPainter = (ctx: DrawCtx, pal: RoomPalette, w: number, h: number, base: number) => void;

/** Узор пола по комнатам. Дизайн 6.5: кухня — плитка, кладовая — бетон, чердак — доски. */
const FLOORS: Record<RoomId, RoomPainter> = {
  kitchen: drawTileFloor,
  pantry: drawConcreteFloor,
  attic: drawBoardFloor,
};

/** Обстановка по краям по комнатам. */
const FURNITURE: Record<RoomId, RoomPainter> = {
  kitchen: drawKitchenFurniture,
  pantry: drawPantryFurniture,
  attic: drawAtticFurniture,
};

/**
 * Рисует комнату от (0, 0) до (w, h): пол с узором и обстановку по краям.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё, на выходе она восстанавливается.
 */
export function drawRoom(ctx: DrawCtx, room: RoomId, w: number, h: number): void {
  const pal = PALETTE.rooms[room];
  const base = ctx.globalAlpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  FLOORS[room](ctx, pal, w, h, base);
  FURNITURE[room](ctx, pal, w, h, base);

  ctx.globalAlpha = base;
}

/** Пятно на плитке: неровное пятно с брызгами вокруг. */
function kitchenStain(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  const pts: Point[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = 6 + roomNoise('kitchenStain', i) * 6;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 });
  }
  ctx.globalAlpha = base * 0.35;
  fillPolygon(ctx, pts, pal.line);
  ctx.globalAlpha = base * 0.5;
  fillCircle(ctx, 9, -6, 2, pal.line);
  fillCircle(ctx, -10, 7, 1.6, pal.line);
  ctx.globalAlpha = base;
}

/** Крошки: россыпь мелких крупинок. */
function kitchenCrumbs(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  ctx.globalAlpha = base * 0.6;
  for (let k = 0; k < 7; k++) {
    const x = (roomNoise('kitchenCrumbs', k * 3 + 0) - 0.5) * 26;
    const y = (roomNoise('kitchenCrumbs', k * 3 + 1) - 0.5) * 26;
    const r = 1.2 + roomNoise('kitchenCrumbs', k * 3 + 2) * 1.1;
    fillCircle(ctx, x, y, r, k % 2 === 0 ? pal.line : pal.floorAlt);
  }
  ctx.globalAlpha = base;
}

/** Тень: мягкое вытянутое пятно. */
function kitchenShadow(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  ctx.globalAlpha = base * 0.22;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 7, 0.4, 0, TAU);
  ctx.fillStyle = pal.line;
  ctx.fill();
  ctx.globalAlpha = base * 0.14;
  ctx.beginPath();
  ctx.ellipse(3, 2, 9, 4, 0.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = base;
}

/** Трещина: ломаная линия с ответвлением. */
function pantryCrack(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  const pts: Point[] = [
    { x: -13, y: 7 },
    { x: -6, y: 2 },
    { x: -1, y: 4 },
    { x: 4, y: -2 },
    { x: 12, y: -6 },
  ];
  ctx.globalAlpha = base * 0.7;
  strokePolyline(ctx, pts, pal.line, 2);
  strokePolyline(
    ctx,
    [
      { x: -1, y: 4 },
      { x: 3, y: 10 },
    ],
    pal.line,
    1.5,
  );
  ctx.globalAlpha = base;
}

/** Камешки: округлые камешки на бетоне. */
function pantryPebbles(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  const stones: readonly Point[] = [
    { x: -8, y: -4 },
    { x: 5, y: -8 },
    { x: 9, y: 6 },
    { x: -4, y: 9 },
  ];
  ctx.globalAlpha = base * 0.85;
  for (let i = 0; i < stones.length; i++) {
    const s = stones[i];
    const r = 2.6 + roomNoise('pantryPebble', i * 2 + 0) * 1.8;
    const rot = roomNoise('pantryPebble', i * 2 + 1) * TAU;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r, r * 0.78, rot, 0, TAU);
    ctx.fillStyle = i % 2 === 0 ? pal.floorAlt : pal.line;
    ctx.fill();
  }
  ctx.globalAlpha = base;
}

/** Пыль: мелкая крупа и слабое пятно. */
function pantryDust(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  ctx.globalAlpha = base * 0.18;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0.3, 0, TAU);
  ctx.fillStyle = pal.floorAlt;
  ctx.fill();
  ctx.globalAlpha = base * 0.55;
  for (let k = 0; k < 9; k++) {
    const x = (roomNoise('pantryDust', k * 3 + 0) - 0.5) * 28;
    const y = (roomNoise('pantryDust', k * 3 + 1) - 0.5) * 28;
    const r = 0.9 + roomNoise('pantryDust', k * 3 + 2) * 0.8;
    fillCircle(ctx, x, y, r, pal.floorAlt);
  }
  ctx.globalAlpha = base;
}

/** Сучок: кольцо в доске с тёмной сердцевиной. */
function atticKnot(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = base * 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 7, 0.2, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 3.6, 0.2, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = base * 0.75;
  fillCircle(ctx, 0, 0, 2, pal.line);
  ctx.globalAlpha = base;
}

/** Пятно на досках: расплывчатое пятно с крапинами. */
function atticStain(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  const pts: Point[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const r = 7 + roomNoise('atticStain', i) * 5;
    pts.push({ x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.72 });
  }
  ctx.globalAlpha = base * 0.4;
  fillPolygon(ctx, pts, pal.floorAlt);
  ctx.globalAlpha = base * 0.5;
  fillCircle(ctx, -11, 5, 1.8, pal.line);
  fillCircle(ctx, 8, -6, 1.4, pal.line);
  ctx.globalAlpha = base;
}

/** Пыль на чердаке: крупа вдоль доски. */
function atticDust(ctx: DrawCtx, pal: RoomPalette, base: number): void {
  ctx.globalAlpha = base * 0.55;
  for (let k = 0; k < 8; k++) {
    const x = (roomNoise('atticDust', k * 3 + 0) - 0.5) * 26;
    const y = (roomNoise('atticDust', k * 3 + 1) - 0.5) * 14;
    const r = 0.9 + roomNoise('atticDust', k * 3 + 2) * 0.9;
    fillCircle(ctx, x, y, r, pal.floorAlt);
  }
  ctx.globalAlpha = base * 0.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 5, 0.1, 0, TAU);
  ctx.fillStyle = pal.floorAlt;
  ctx.fill();
  ctx.globalAlpha = base;
}

/** Рисует обманку комнаты: цвет пола, без контура. */
type DecoyPainter = (ctx: DrawCtx, pal: RoomPalette, base: number) => void;

/** Виды обманок по комнатам. Дизайн 6.4. */
const DECOYS: Record<RoomId, readonly DecoyPainter[]> = {
  kitchen: [kitchenStain, kitchenCrumbs, kitchenShadow],
  pantry: [pantryCrack, pantryPebbles, pantryDust],
  attic: [atticKnot, atticStain, atticDust],
};

/**
 * Приводит номер вида к целому числу от 0 до count - 1. Любое число —
 * включая дробное, отрицательное, NaN и Infinity — даёт номер вида, при
 * котором рисунок не ломается.
 */
function normalizeVariant(variant: number, count: number): number {
  if (!Number.isFinite(variant)) return 0;
  const rounded = Math.round(variant);
  return ((rounded % count) + count) % count;
}

/**
 * Рисует обманку с центром в (0, 0). Номер вида за пределами списка
 * оборачивается по кругу, чтобы рисунок не ломался.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё, на выходе она восстанавливается.
 */
export function drawDecoy(ctx: DrawCtx, room: RoomId, variant: number): void {
  const painters = DECOYS[room];
  const index = normalizeVariant(variant, painters.length);
  const base = ctx.globalAlpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  painters[index](ctx, PALETTE.rooms[room], base);
  ctx.globalAlpha = base;
}
