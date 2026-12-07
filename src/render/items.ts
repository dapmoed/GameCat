/**
 * Скрытые предметы: девять видов из таблицы дизайна 6.4.
 *
 * Предмет рисуется в локальных координатах, центр в (0, 0), цветами той
 * комнаты, где он лежит. Контура нет: предмет должен теряться среди
 * обманок, которые рисуются теми же цветами пола, и выдавать себя только
 * формой и плотностью заливки. Отличают предмет от обманки две вещи —
 * форма силуэта и то, что заливка предмета сплошная, а обманки полупрозрачные.
 *
 * Корпус предмета — цвет линий комнаты (`line`): тот же цвет, что и у
 * обманок, но без прозрачности, поэтому предмет залит сплошь, а обманка
 * полупрозрачна. Цвет корпуса отличается от обоих цветов пола (`floor` и
 * `floorAlt`) не меньше чем на 20 по каждому каналу, поэтому предмет виден и
 * на светлой, и на тёмной плитке: на половине кухонного пола корпус не
 * должен совпадать с плиткой. Детали поверх корпуса — цвет стены (`wall`),
 * светлые акценты (глаз, сметана, этикетка) — цвет пола (`floor`); деталь
 * отличается от корпуса не меньше чем на 15 по каждому каналу, иначе она в
 * корпусе пропадает.
 *
 * Раз в `SCREEN.itemGlintEvery` секунд на предмете проскакивает слабый блик:
 * маленькая светлая точка `PALETTE.items.glint`. Блик длится
 * `SCREEN.itemGlintDuration` секунд и начинается в моменты `SCREEN.itemGlintEvery`,
 * `2 × SCREEN.itemGlintEvery` и так далее.
 *
 * Как и спрайты кота, врагов и комнат, модуль не вызывает `save`, `restore`,
 * `translate`, `rotate` и `scale`: положение и поворот делает вызывающий код.
 * Прозрачность вызывающего кода модуль помнит и восстанавливает: все его
 * альфы — это альфа вызывающего кода, умноженная на множитель модуля.
 */
import type { DrawCtx } from './draw';
import { TAU } from './draw';
import type { ItemKind } from '../config/items';
import type { RoomId } from '../config/rooms';
import { SCREEN } from '../config/screen';
import type { RoomPalette } from '../config/palette';
import { PALETTE } from '../config/palette';

/** Полуразмер области, в которую помещается любой предмет, px. */
export const ITEM_BOX = 20;

/** Точка в локальных координатах. */
interface Point {
  x: number;
  y: number;
}

/** Рисовалка предмета: цвета пола, линий и стен комнаты. */
type ItemPainter = (ctx: DrawCtx, pal: RoomPalette) => void;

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

/** Заливает круг цветом. */
function fillCircle(ctx: DrawCtx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Заливает эллипс цветом. */
function fillEllipse(
  ctx: DrawCtx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rotation: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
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

/** Рыбка: овальное тело, хвост, плавник и глаз. */
function drawFish(ctx: DrawCtx, pal: RoomPalette): void {
  // Хвост.
  fillPolygon(
    ctx,
    [
      { x: -4.6, y: -0.7 },
      { x: -9, y: -3.6 },
      { x: -9, y: 3.6 },
      { x: -4.6, y: 0.7 },
    ],
    pal.wall,
  );
  // Тело.
  fillEllipse(ctx, 1, 0, 6.4, 3.9, 0, pal.line);
  // Плавник на спине.
  fillPolygon(
    ctx,
    [
      { x: -1.4, y: -3.3 },
      { x: 1.4, y: -6.4 },
      { x: 3.2, y: -3.1 },
    ],
    pal.wall,
  );
  // Глаз.
  fillCircle(ctx, 4.5, -0.9, 0.9, pal.floor);
}

/** Молоко: коробка с двускатной крышкой и горлышком. */
function drawMilk(ctx: DrawCtx, pal: RoomPalette): void {
  // Коробка.
  fillPolygon(
    ctx,
    [
      { x: -4.4, y: 6.2 },
      { x: 4.4, y: 6.2 },
      { x: 4.4, y: -3.4 },
      { x: 2, y: -6.6 },
      { x: -2, y: -6.6 },
      { x: -4.4, y: -3.4 },
    ],
    pal.line,
  );
  // Горлышко.
  fillRect(ctx, -1.6, -8.2, 3.2, 1.8, pal.wall);
  // Полоска на этикетке.
  fillRect(ctx, -4.4, 0.4, 8.8, 2.6, pal.floor);
}

/** Кошачья мята: стебель с листьями в стороны. */
function drawCatnip(ctx: DrawCtx, pal: RoomPalette): void {
  // Стебель.
  fillRect(ctx, -0.7, -6, 1.4, 12, pal.wall);
  // Листья: чуть шире, чтобы пятно блика целиком лежало на листе.
  fillEllipse(ctx, -2.7, -4.2, 3.4, 1.8, -0.6, pal.line);
  fillEllipse(ctx, 2.7, -2, 3.4, 1.8, 0.6, pal.line);
  fillEllipse(ctx, -2.7, 0.6, 3.2, 1.7, -0.6, pal.line);
  fillEllipse(ctx, 2.5, 3.2, 3.2, 1.7, 0.6, pal.line);
}

/** Витаминка: капсула с засечкой посередине. */
function drawVitamin(ctx: DrawCtx, pal: RoomPalette): void {
  // Капсула.
  ctx.beginPath();
  ctx.roundRect(-5.4, -3.2, 10.8, 6.4, 3.2);
  ctx.fillStyle = pal.line;
  ctx.fill();
  // Засечка.
  fillRect(ctx, -0.45, -3.05, 0.9, 6.1, pal.wall);
}

/** Сыр: клин с дырочками. */
function drawCheese(ctx: DrawCtx, pal: RoomPalette): void {
  // Клин.
  fillPolygon(
    ctx,
    [
      { x: -7.2, y: 3.4 },
      { x: 6.8, y: 3.4 },
      { x: 2.6, y: -4.6 },
    ],
    pal.line,
  );
  // Дырочки.
  fillCircle(ctx, -3.4, 1.4, 1.1, pal.wall);
  fillCircle(ctx, 1.4, 0.2, 0.9, pal.wall);
  fillCircle(ctx, 3.8, 2.1, 0.8, pal.wall);
}

/** Сушёная рыбка: тонкое изогнутое тело, хвост и глаз. */
function drawDriedFish(ctx: DrawCtx, pal: RoomPalette): void {
  // Тело.
  fillPolygon(
    ctx,
    [
      { x: -6.2, y: -1.2 },
      { x: -1, y: -3.2 },
      { x: 4.4, y: -2 },
      { x: 6, y: 0.6 },
      { x: 1.6, y: 3.4 },
      { x: -3.6, y: 2.4 },
    ],
    pal.line,
  );
  // Хвост.
  fillPolygon(
    ctx,
    [
      { x: -6, y: -1.4 },
      { x: -9, y: -3.8 },
      { x: -7.2, y: 0.4 },
    ],
    pal.wall,
  );
  // Глаз.
  fillCircle(ctx, 3.4, -1.3, 0.9, pal.floor);
}

/** Валерьянка: флакон с узким горлом, пробкой и каплей. */
function drawValerian(ctx: DrawCtx, pal: RoomPalette): void {
  // Флакон.
  fillPolygon(
    ctx,
    [
      { x: -4, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: -2.4 },
      { x: 1.8, y: -4.2 },
      { x: 1.8, y: -6.4 },
      { x: -1.8, y: -6.4 },
      { x: -1.8, y: -4.2 },
      { x: -4, y: -2.4 },
    ],
    pal.line,
  );
  // Пробка.
  fillRect(ctx, -1.8, -8.2, 3.6, 2, pal.wall);
  // Капля на бутылке.
  fillCircle(ctx, 0, 1.4, 1.3, pal.wall);
}

/** Колбаса: длинный батон с обвязкой на концах. */
function drawSausage(ctx: DrawCtx, pal: RoomPalette): void {
  // Тело.
  fillPolygon(
    ctx,
    [
      { x: -6.8, y: -2.6 },
      { x: 6.8, y: -1.4 },
      { x: 6.8, y: 1.4 },
      { x: -6.8, y: 2.6 },
    ],
    pal.line,
  );
  // Обвязка.
  fillRect(ctx, -4.8, -2, 0.9, 4, pal.wall);
  fillRect(ctx, 4.2, -1.8, 0.9, 3.8, pal.wall);
}

/** Сметана: горшочек с ободком и шариком сметаны сверху. */
function drawSourCream(ctx: DrawCtx, pal: RoomPalette): void {
  // Горшочек.
  fillPolygon(
    ctx,
    [
      { x: -5.4, y: -2.2 },
      { x: 5.4, y: -2.2 },
      { x: 4.2, y: 5.2 },
      { x: -4.2, y: 5.2 },
    ],
    pal.line,
  );
  // Ободок.
  fillEllipse(ctx, 0, -2.2, 5.4, 1.8, 0, pal.wall);
  // Шарик сметаны: самый светлый цвет комнаты.
  fillEllipse(ctx, 0, -4.2, 3, 1.6, 0, pal.floor);
}

/** Виды предметов по дизайну 6.4. */
const PAINTERS: Record<ItemKind, ItemPainter> = {
  fish: drawFish,
  milk: drawMilk,
  catnip: drawCatnip,
  vitamin: drawVitamin,
  cheese: drawCheese,
  driedFish: drawDriedFish,
  valerian: drawValerian,
  sausage: drawSausage,
  sourCream: drawSourCream,
};

/**
 * Есть ли блик в момент `t`. Блик начинается в моменты `SCREEN.itemGlintEvery`,
 * `2 × SCREEN.itemGlintEvery` и так далее и длится `SCREEN.itemGlintDuration`
 * секунды. Любое время — дробное, отрицательное, NaN или бесконечность — даёт
 * определённый ответ, и рисунок от этого не ломается.
 *
 * Фаза считается в целых миллисекундах: иначе на границе окна float решает
 * по-разному в зависимости от номера цикла (`3,3 % 3` и `9,3 % 3` — разные
 * числа), и конец блика то проскакивает, то нет.
 */
function hasGlint(t: number): boolean {
  if (!Number.isFinite(t)) return false;
  if (t < SCREEN.itemGlintEvery) return false;
  const everyMs = Math.round(SCREEN.itemGlintEvery * 1000);
  const durationMs = Math.round(SCREEN.itemGlintDuration * 1000);
  const ms = Math.round(t * 1000);
  const phase = ((ms % everyMs) + everyMs) % everyMs;
  return phase <= durationMs;
}

/**
 * Якорь блика: точка на силуэте предмета, где стоит пятно. Подобран измерением
 * покрытия: и ореол, и ядро целиком лежат на предмете.
 */
const GLINT_ANCHORS: Record<ItemKind, Point> = {
  fish: { x: -2.55, y: -1.4 },
  milk: { x: -1.65, y: -4.3 },
  catnip: { x: -2.4, y: -4.4 },
  vitamin: { x: -2.2, y: -1.5 },
  cheese: { x: -0.65, y: 0.2 },
  driedFish: { x: -3, y: -0.65 },
  valerian: { x: -0.2, y: -3.8 },
  sausage: { x: -3.35, y: -0.6 },
  sourCream: { x: -1.5, y: -2.9 },
};

/**
 * Слабый блик: мягкое пятно и яркая точка в центре. Альфы и радиусы пятна —
 * геометрия спрайта, а не число баланса, поэтому живут здесь; в `src/config/`
 * лежат только числа игры: период и длительность блика.
 *
 * `base` — альфа вызывающего кода: альфы блика считаются от неё.
 */
function drawGlint(ctx: DrawCtx, anchor: Point, base: number): void {
  ctx.globalAlpha = base * 0.3;
  fillCircle(ctx, anchor.x, anchor.y, 1.6, PALETTE.items.glint);
  ctx.globalAlpha = base * 0.75;
  fillCircle(ctx, anchor.x, anchor.y, 0.8, PALETTE.items.glint);
  ctx.globalAlpha = base;
}

/**
 * Рисует скрытый предмет с центром в (0, 0) цветами комнаты `room`.
 * Блик проскакивает раз в `SCREEN.itemGlintEvery` секунд.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё, на выходе она восстанавливается.
 */
export function drawItem(ctx: DrawCtx, kind: ItemKind, room: RoomId, t: number): void {
  const pal = PALETTE.rooms[room];
  const base = ctx.globalAlpha;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  PAINTERS[kind](ctx, pal);

  if (hasGlint(t)) drawGlint(ctx, GLINT_ANCHORS[kind], base);

  ctx.globalAlpha = base;
}
