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
 * Как и спрайты кота и врагов, модуль не вызывает `save`, `restore`,
 * `translate`, `rotate` и `scale`: положение и поворот делает вызывающий код,
 * а состояние контекста модуль задаёт сам.
 */
import type { DrawCtx } from './draw';
import { TAU } from './draw';
import type { RoomId } from '../config/rooms';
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
const TILE = 45;

/** Высота доски пола чердака, px. */
const BOARD = 42;

/** Точка в локальных координатах. */
interface Point {
  x: number;
  y: number;
}

/**
 * Псевдослучайное число от 0 до 1 по индексу. Детерминированное, чтобы узор
 * пола не дрожал от кадра к кадру.
 */
function noise(index: number): number {
  const v = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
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
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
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
function drawTileFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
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
  ctx.globalAlpha = 0.5;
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
  ctx.globalAlpha = 1;
}

/**
 * Пол кладовой: бетон с пятнами и трещинами. Крупные пятна не заходят в
 * середину комнаты — там стоит кот.
 */
function drawConcreteFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  fillRect(ctx, 0, 0, w, h, pal.floor);

  const cx = w / 2;
  const cy = h / 2;
  ctx.fillStyle = pal.floorAlt;
  ctx.globalAlpha = 0.6;
  for (let k = 0; k < 9; k++) {
    const x = noise(k * 5 + 1) * w;
    const y = noise(k * 5 + 2) * h;
    if (Math.abs(x - cx) < 130 && Math.abs(y - cy) < 170) continue;
    const r = 26 + noise(k * 5 + 3) * 46;
    const pts: Point[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const rr = r * (0.62 + noise(k * 40 + i) * 0.5);
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    fillPolygon(ctx, pts, pal.floorAlt);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.55;
  for (let k = 0; k < 6; k++) {
    const startX = noise(k * 7 + 11) * w;
    const startY = noise(k * 7 + 12) * h;
    let x = startX;
    let y = startY;
    let a = noise(k * 7 + 13) * TAU;
    const pts: Point[] = [{ x, y }];
    for (let i = 0; i < 4; i++) {
      a += (noise(k * 90 + i) - 0.5) * 1.2;
      const step = 40 + noise(k * 90 + i + 20) * 46;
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
  ctx.globalAlpha = 1;
}

/**
 * Пол чердака: доски со швами вразброс.
 */
function drawBoardFloor(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  fillRect(ctx, 0, 0, w, h, pal.floor);
  const rows = Math.ceil(h / BOARD);
  ctx.fillStyle = pal.floorAlt;
  for (let j = 0; j < rows; j++) {
    if (j % 2 === 0) continue;
    ctx.fillRect(0, j * BOARD, w, BOARD);
  }
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let j = 1; j < rows; j++) {
    ctx.moveTo(0, j * BOARD);
    ctx.lineTo(w, j * BOARD);
  }
  // Стыки досок — вразброс, рядом не на одной линии.
  for (let j = 0; j < rows; j++) {
    const offset = j % 2 === 0 ? 70 : 160;
    for (let x = offset; x < w; x += 190) {
      ctx.moveTo(x, j * BOARD);
      ctx.lineTo(x, (j + 1) * BOARD);
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Волокна досок.
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.3;
  for (let k = 0; k < 26; k++) {
    const x = noise(k * 3 + 31) * w;
    const y = Math.floor(noise(k * 3 + 32) * rows) * BOARD + BOARD * 0.5;
    const len = 18 + noise(k * 3 + 33) * 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/**
 * Кухня: тумба с раковиной и полка с банками вдоль верхнего края, плита у
 * правого края и холодильник в левом нижнем углу. Всё срезано краем экрана —
 * так видно, что мебель стоит у стен.
 */
function drawKitchenFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  // Тумба вдоль верхнего края.
  fillRect(ctx, -24, -34, 330, 112, pal.wall);
  fillRect(ctx, -24, 70, 330, 8, pal.line);
  // Мойка.
  fillRect(ctx, 44, 18, 80, 40, pal.floorAlt);
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, 18, 80, 40, 5);
  ctx.stroke();
  strokePolyline(
    ctx,
    [
      { x: 84, y: 4 },
      { x: 84, y: 16 },
    ],
    pal.line,
    3,
  );

  // Полка с банками у правого верхнего угла.
  fillRect(ctx, w - 166, -18, 182, 58, pal.wall);
  fillRect(ctx, w - 166, 40, 182, 6, pal.line);
  fillRect(ctx, w - 140, 2, 26, 36, pal.floorAlt);
  fillRect(ctx, w - 96, 6, 22, 32, pal.floorAlt);

  // Плита у правого края.
  fillRect(ctx, w - 78, 250, 100, 156, pal.wall);
  ctx.globalAlpha = 0.75;
  fillCircle(ctx, w - 44, 296, 16, pal.line);
  fillCircle(ctx, w - 44, 358, 16, pal.line);
  ctx.globalAlpha = 1;
  strokePolyline(
    ctx,
    [
      { x: w - 78, y: 330 },
      { x: w - 78 + 100, y: 330 },
    ],
    pal.line,
    3,
  );

  // Холодильник в левом нижнем углу.
  fillRect(ctx, -20, h - 170, 110, 190, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: 74, y: h - 148 },
      { x: 74, y: h - 108 },
    ],
    pal.line,
    4,
  );
}

/**
 * Кладовая: полка с банками под верхним краем, ящики в левом нижнем углу и
 * бочка у правого края.
 */
function drawPantryFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  // Полка под верхним краем.
  fillRect(ctx, -20, -20, w + 40, 86, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: 0, y: 66 },
      { x: w, y: 66 },
    ],
    pal.line,
    3,
  );
  // Банки на полке.
  for (let k = 0; k < 5; k++) {
    const x = 30 + k * 96;
    fillRect(ctx, x, 12, 36, 44, pal.line);
    fillRect(ctx, x + 5, 4, 26, 10, pal.floorAlt);
  }

  // Ящики в левом нижнем углу.
  fillRect(ctx, -16, h - 150, 112, 150, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: 0, y: h - 76 },
      { x: 96, y: h - 76 },
    ],
    pal.line,
    3,
  );

  // Бочка у правого края.
  fillCircle(ctx, w - 26, 620, 46, pal.wall);
  ctx.fillStyle = pal.floorAlt;
  ctx.beginPath();
  ctx.ellipse(w - 26, 620, 30, 30, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(w - 26, 620, 46, -0.6, 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 26, 620, 46, Math.PI - 0.6, Math.PI + 0.6);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Чердак: сундук в левом верхнем углу, коробки у правого края и стопка досок
 * в левом нижнем углу.
 */
function drawAtticFurniture(ctx: DrawCtx, pal: RoomPalette, w: number, h: number): void {
  // Сундук в левом верхнем углу.
  fillRect(ctx, -18, -18, 176, 96, pal.wall);
  fillRect(ctx, -18, -18, 176, 12, pal.line);
  fillRect(ctx, 60, 32, 24, 20, pal.line);

  // Коробки у правого края.
  fillRect(ctx, w - 116, -16, 132, 74, pal.wall);
  fillRect(ctx, w - 96, 58, 112, 66, pal.wall);
  strokePolyline(
    ctx,
    [
      { x: w - 116, y: 22 },
      { x: w, y: 22 },
    ],
    pal.line,
    3,
  );

  // Доски в левом нижнем углу.
  for (let k = 0; k < 4; k++) {
    fillRect(ctx, -12 + k * 5, h - 36 - k * 10, 130 - k * 9, 9, pal.wall);
  }
}

/** Рисовалка части комнаты: пола или обстановки. */
type RoomPainter = (ctx: DrawCtx, pal: RoomPalette, w: number, h: number) => void;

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
 */
export function drawRoom(ctx: DrawCtx, room: RoomId, w: number, h: number): void {
  const pal = PALETTE.rooms[room];
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  FLOORS[room](ctx, pal, w, h);
  FURNITURE[room](ctx, pal, w, h);
}

/** Пятно на плитке: неровное пятно с брызгами вокруг. */
function kitchenStain(ctx: DrawCtx, pal: RoomPalette): void {
  const pts: Point[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = 6 + noise(i * 3 + 5) * 6;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 });
  }
  ctx.globalAlpha = 0.35;
  fillPolygon(ctx, pts, pal.line);
  ctx.globalAlpha = 0.5;
  fillCircle(ctx, 9, -6, 2, pal.line);
  fillCircle(ctx, -10, 7, 1.6, pal.line);
  ctx.globalAlpha = 1;
}

/** Крошки: россыпь мелких крупинок. */
function kitchenCrumbs(ctx: DrawCtx, pal: RoomPalette): void {
  ctx.globalAlpha = 0.6;
  for (let k = 0; k < 7; k++) {
    const x = (noise(k * 4 + 21) - 0.5) * 26;
    const y = (noise(k * 4 + 22) - 0.5) * 26;
    fillCircle(ctx, x, y, 1.2 + noise(k * 4 + 23) * 1.1, k % 2 === 0 ? pal.line : pal.floorAlt);
  }
  ctx.globalAlpha = 1;
}

/** Тень: мягкое вытянутое пятно. */
function kitchenShadow(ctx: DrawCtx, pal: RoomPalette): void {
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 7, 0.4, 0, TAU);
  ctx.fillStyle = pal.line;
  ctx.fill();
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.ellipse(3, 2, 9, 4, 0.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Трещина: ломаная линия с ответвлением. */
function pantryCrack(ctx: DrawCtx, pal: RoomPalette): void {
  const pts: Point[] = [
    { x: -13, y: 7 },
    { x: -6, y: 2 },
    { x: -1, y: 4 },
    { x: 4, y: -2 },
    { x: 12, y: -6 },
  ];
  ctx.globalAlpha = 0.7;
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
  ctx.globalAlpha = 1;
}

/** Камешки: округлые камешки на бетоне. */
function pantryPebbles(ctx: DrawCtx, pal: RoomPalette): void {
  const stones: readonly Point[] = [
    { x: -8, y: -4 },
    { x: 5, y: -8 },
    { x: 9, y: 6 },
    { x: -4, y: 9 },
  ];
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < stones.length; i++) {
    const s = stones[i];
    const r = 2.6 + noise(i * 7 + 41) * 1.8;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r, r * 0.78, noise(i * 7 + 42) * TAU, 0, TAU);
    ctx.fillStyle = i % 2 === 0 ? pal.floorAlt : pal.line;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Пыль: мелкая крупа и слабое пятно. */
function pantryDust(ctx: DrawCtx, pal: RoomPalette): void {
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0.3, 0, TAU);
  ctx.fillStyle = pal.floorAlt;
  ctx.fill();
  ctx.globalAlpha = 0.55;
  for (let k = 0; k < 9; k++) {
    const x = (noise(k * 5 + 61) - 0.5) * 28;
    const y = (noise(k * 5 + 62) - 0.5) * 28;
    fillCircle(ctx, x, y, 0.9 + noise(k * 5 + 63) * 0.8, pal.floorAlt);
  }
  ctx.globalAlpha = 1;
}

/** Сучок: кольцо в доске с тёмной сердцевиной. */
function atticKnot(ctx: DrawCtx, pal: RoomPalette): void {
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 7, 0.2, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 3.6, 0.2, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.75;
  fillCircle(ctx, 0, 0, 2, pal.line);
  ctx.globalAlpha = 1;
}

/** Пятно на досках: расплывчатое пятно с крапинами. */
function atticStain(ctx: DrawCtx, pal: RoomPalette): void {
  const pts: Point[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const r = 7 + noise(i * 5 + 71) * 5;
    pts.push({ x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.72 });
  }
  ctx.globalAlpha = 0.4;
  fillPolygon(ctx, pts, pal.floorAlt);
  ctx.globalAlpha = 0.5;
  fillCircle(ctx, -11, 5, 1.8, pal.line);
  fillCircle(ctx, 8, -6, 1.4, pal.line);
  ctx.globalAlpha = 1;
}

/** Пыль на чердаке: крупа вдоль доски. */
function atticDust(ctx: DrawCtx, pal: RoomPalette): void {
  ctx.globalAlpha = 0.55;
  for (let k = 0; k < 8; k++) {
    const x = (noise(k * 6 + 81) - 0.5) * 26;
    const y = (noise(k * 6 + 82) - 0.5) * 14;
    fillCircle(ctx, x, y, 0.9 + noise(k * 6 + 83) * 0.9, pal.floorAlt);
  }
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 5, 0.1, 0, TAU);
  ctx.fillStyle = pal.floorAlt;
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Рисует обманку комнаты: цвет пола, без контура. */
type DecoyPainter = (ctx: DrawCtx, pal: RoomPalette) => void;

/** Виды обманок по комнатам. Дизайн 6.4. */
const DECOYS: Record<RoomId, readonly DecoyPainter[]> = {
  kitchen: [kitchenStain, kitchenCrumbs, kitchenShadow],
  pantry: [pantryCrack, pantryPebbles, pantryDust],
  attic: [atticKnot, atticStain, atticDust],
};

/**
 * Рисует обманку с центром в (0, 0). Номер вида за пределами списка
 * оборачивается по кругу, чтобы рисунок не ломался.
 */
export function drawDecoy(ctx: DrawCtx, room: RoomId, variant: number): void {
  const painters = DECOYS[room];
  const index = ((variant % painters.length) + painters.length) % painters.length;
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  painters[index](ctx, PALETTE.rooms[room]);
}
