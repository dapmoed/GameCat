/**
 * Мост между пиксельными спрайтами и холстом игры.
 *
 * Игровой слой рисуется на сетке 270×480, а потом умножается на 2 — получается
 * ровно логическое поле 540×960. Рисование идёт целыми пикселями сетки, поэтому
 * картинка остаётся честным пиксель-артом, а не сглаженным вектором.
 *
 * Спрайт выводится не по одному пикселю, а горизонтальными отрезками одного
 * цвета: у пола это десятки прямоугольников вместо сотен тысяч. На экране это
 * выглядит точно так же — отрезки стыкуются без зазоров.
 *
 * Модуль чистый: ни одного обращения к DOM. Поэтому тот же код работает и в
 * браузере, и в тестах.
 */
import type { DrawCtx } from './draw';
import type { PixelCanvas, Rgba } from '../art/pixel';

/** Сетка игрового слоя: 270×480, ×2 к логическому полю. */
export const GRID_WIDTH = 270;
export const GRID_HEIGHT = 480;

/** Во сколько раз сетка умножается до логических координат. */
export const GRID_SCALE = 2;

/** Горизонтальный отрезок одного цвета в пикселях сетки. */
export interface Run {
  /** Левый край, пиксели сетки. */
  x: number;
  /** Верхний край, пиксели сетки. */
  y: number;
  /** Длина, пиксели сетки. */
  w: number;
  /** Цвет отрезка. */
  color: Rgba;
}

/**
 * Разбирает спрайт на горизонтальные отрезки одного цвета.
 *
 * Результат можно сохранить и рисовать много кадров подряд: обход пикселей
 * делается один раз.
 *
 * @param sprite спрайт
 */
export function spriteRuns(sprite: PixelCanvas): Run[] {
  const runs: Run[] = [];
  for (let j = 0; j < sprite.height; j++) {
    let start = -1;
    let color: Rgba | null = null;
    for (let i = 0; i <= sprite.width; i++) {
      const next = i < sprite.width ? sprite.get(i, j) : null;
      if (color && next && sameColor(color, next)) continue;
      if (color && start >= 0) runs.push({ x: start, y: j, w: i - start, color });
      start = next ? i : -1;
      color = next;
    }
  }
  return runs;
}

/** Одинаковый ли цвет у двух пикселей. */
function sameColor(a: Rgba, b: Rgba): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

/**
 * Рисует отрезки спрайта на холсте.
 *
 * Прозрачность вызывающего кода не теряется: альфа отрезка — это альфа
 * вызывающего кода, умноженная на прозрачность пикселя.
 *
 * @param ctx холст
 * @param runs отрезки
 * @param x смещение по X, пиксели сетки
 * @param y смещение по Y, пиксели сетки
 * @param scale увеличение
 */
export function drawRuns(
  ctx: DrawCtx,
  runs: readonly Run[],
  x: number,
  y: number,
  scale = GRID_SCALE,
): void {
  const base = ctx.globalAlpha;
  for (const run of runs) {
    ctx.fillStyle = `rgb(${run.color[0]}, ${run.color[1]}, ${run.color[2]})`;
    ctx.globalAlpha = base * (run.color[3] / 255);
    ctx.fillRect(
      Math.round((x + run.x) * scale),
      Math.round((y + run.y) * scale),
      Math.round(run.w * scale),
      Math.round(scale),
    );
  }
  ctx.globalAlpha = base;
}

/**
 * Рисует пиксельный спрайт на холсте.
 *
 * @param ctx холст
 * @param sprite спрайт
 * @param x левый край в пикселях сетки
 * @param y верхний край в пикселях сетки
 * @param scale увеличение: 1 — пиксель сетки равен пикселю холста
 */
export function drawSprite(
  ctx: DrawCtx,
  sprite: PixelCanvas,
  x: number,
  y: number,
  scale = GRID_SCALE,
): void {
  drawRuns(ctx, spriteRuns(sprite), x, y, scale);
}

/**
 * Рисует спрайт с центром в точке (cx, cy) логических координат.
 *
 * @param ctx холст
 * @param sprite спрайт
 * @param cx центр по X, логические px
 * @param cy центр по Y, логические px
 * @param scale увеличение
 */
export function drawSpriteCentered(
  ctx: DrawCtx,
  sprite: PixelCanvas,
  cx: number,
  cy: number,
  scale = GRID_SCALE,
): void {
  const x = Math.round(cx / scale - sprite.width / 2);
  const y = Math.round(cy / scale - sprite.height / 2);
  drawSprite(ctx, sprite, x, y, scale);
}

/**
 * Рисует спрайт по опорной точке.
 *
 * Опорная точка — место, за которое спрайт привязан к игровому объекту: у кота
 * и врага это центр тела, у предмета — его середина. Координаты опорной точки
 * заданы в пикселях сетки, а сама точка — в логических координатах.
 *
 * @param ctx холст
 * @param sprite спрайт
 * @param anchor опорная точка в пикселях сетки
 * @param cx опорная точка по X, логические px
 * @param cy опорная точка по Y, логические px
 * @param scale увеличение
 */
export function drawSpriteAnchored(
  ctx: DrawCtx,
  sprite: PixelCanvas,
  anchor: { x: number; y: number },
  cx: number,
  cy: number,
  scale = GRID_SCALE,
): void {
  const x = Math.round(cx / scale - anchor.x);
  const y = Math.round(cy / scale - anchor.y);
  drawSprite(ctx, sprite, x, y, scale);
}

/**
 * Рисует спрайт нижним краем в точке (cx, cy).
 *
 * @param ctx холст
 * @param sprite спрайт
 * @param cx опорная точка по X, логические px
 * @param cy низ спрайта, логические px
 * @param scale увеличение
 */
export function drawSpriteBottom(
  ctx: DrawCtx,
  sprite: PixelCanvas,
  cx: number,
  cy: number,
  scale = GRID_SCALE,
): void {
  const x = Math.round(cx / scale - sprite.width / 2);
  const y = Math.round(cy / scale - sprite.height);
  drawSprite(ctx, sprite, x, y, scale);
}
